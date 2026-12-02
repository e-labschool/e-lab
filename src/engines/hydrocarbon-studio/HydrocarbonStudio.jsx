import { useCallback, useEffect, useRef, useState } from "react";
import { FlaskConical } from "lucide-react";
import InteractiveFrame from "../../components/interactive-shell/InteractiveFrame.jsx";
import SimulationActions from "../../components/interactive-shell/SimulationActions.jsx";
import { useSimulationPresentation } from "../../components/interactive-shell/SimulationPresentation.js";
import { useSimulationSessionState } from "../../components/interactive-shell/simulationSession.js";
import "../../components/simulation/SimulationDashboard.css"; // frame (.sd-frame*) rules shared by every dashboard-framed simulation
import useReducedMotion from "../shared-3d/useReducedMotion.js";
import { useElementSize, useIsDark, layoutClass } from "../mole-lab/ui/hooks.js";
import LearnTab, { LearnLeft, LearnNext, useLearnMolecule } from "./ui/LearnTab.jsx";
import { ModeSwitch } from "../shared-learn-explore/index.js";
import BuildTab from "./ui/BuildTab.jsx";
import ChallengeTab, { freshChallenge } from "./ui/ChallengeTab.jsx";
import PresentationView from "./ui/PresentationView.jsx";
import { MINE, CHALLENGE } from "./ui/learnItems.js";
import useWorkspace, { validWorkspace } from "./ui/useWorkspace.js";
import useGuide from "./ui/useGuide.js";
import { DEFAULT_REPS, validReps } from "./ui/RepCards.jsx";
import { DEFAULT_DISPLAY, validDisplay } from "./ui/ModelStage.jsx";
import { loadGraph, newWorkspace, deleteAtom, deleteBond } from "./lib/builderOps.js";
import { libraryEntry, libraryGraph, neighbourInList } from "./data/hydrocarbonLibrary.js";
import "./HydrocarbonStudio.css";

// HYDROCARBON STUDIO (build, visualise and name hydrocarbons).  Learn | Explore (one segmented control):
//   EXPLORE (default, the teacher)  a BLANK builder canvas; the left tray holds the model-kit pieces (carbon / hydrogen ball-and-stick); everything on the canvas comes from the tray.
//   LEARN (the students)            one library molecule per button (grouped by class, fixed order), shown alone with its name and formula; the naming challenge is the last button.
// The chemistry lives in ./lib (pure, tested): molecular graph, valency, hydrogens, canonical identity, IUPAC nomenclature, geometry, 2D layouts.  The UI only presents it.
// Architecture, nomenclature rules, geometry method, limits: docs/HYDROCARBON_STUDIO.md.
const MODES_OK = (v) => v === "learn" || v === "explore";
const NONE = { atom: null, bond: null };

function Shell({ config }) {
  const { frameRef, simulationId, isViewport } = useSimulationPresentation();
  const rootRef = useRef(null); const size = useElementSize(rootRef); const layout = layoutClass(size.width);
  const reduced = useReducedMotion(); const dark = useIsDark();
  const startMol = config?.molecule && libraryEntry(config.molecule) ? config.molecule : "butane";
  const [lmode, setLmode] = useSimulationSessionState("mode", config?.tab === "learn" || config?.tab === "challenge" || config?.molecule ? "learn" : "explore", MODES_OK);
  const [learnId, setLearnId] = useSimulationSessionState("molecule", config?.tab === "challenge" ? CHALLENGE : config?.molecule ? startMol : null, (v) => v === null || v === MINE || v === CHALLENGE || !!libraryEntry(v));
  const tab = lmode === "explore" ? "build" : learnId === CHALLENGE ? "challenge" : "learn"; // the panels below are the same three as before; only the way to reach them changed
  const setTab = useCallback((t) => { if (t === "build") setLmode("explore"); else { setLmode("learn"); if (t === "challenge") setLearnId(CHALLENGE); } }, [setLmode, setLearnId]);
  const [display, setDisplay] = useSimulationSessionState("display", DEFAULT_DISPLAY, validDisplay);
  const [rep, setRep] = useSimulationSessionState("rep", "displayed", (v) => v === "displayed" || v === "condensed" || v === "skeletal");
  const [reps, setReps] = useSimulationSessionState("reps", DEFAULT_REPS, validReps);
  const [saved, setSaved] = useSimulationSessionState("workspace", null, (v) => v === null || validWorkspace(v));
  const studio = useWorkspace(saved, setSaved);
  const buildStudio = useWorkspace(newWorkspace("smart"));
  const [custom, setCustom] = useState(null); const [learnSel, setLearnSel] = useState(NONE);
  const [ch, setCh] = useState(freshChallenge); const [present, setPresent] = useState(false); const [editRet, setEditRet] = useState(null); const poseRef = useRef(null); const wasPresenting = useRef(false);
  const learnGuide = useGuide(); const buildGuide = useGuide(); const viewerApi = useRef(null);
  const mol = useLearnMolecule(learnId === MINE && !custom ? "butane" : learnId === CHALLENGE ? null : learnId, custom);

  const openInBuilder = useCallback(() => {
    const g = learnId === MINE ? custom?.graph : libraryGraph(learnId); if (!g) return;
    const r = loadGraph(studio.ws, g, "Opened in the builder. Edit it freely: the library entry is unchanged (Undo restores your previous structure).");
    const from = learnId; studio.replace(r.ws, r.message); setEditRet({ learnId: from, rev: studio.get().rev }); setLmode("explore"); setPresent(false);
  }, [learnId, custom, studio, setLmode]);
  // Toggle partner of "Edit in Builder": back to Learn on the same molecule.  If nothing was edited since, the builder gets its previous structure back too.
  const returnToLearn = useCallback(() => {
    const r = editRet; if (!r) return;
    if (studio.get().rev === r.rev) studio.undo();
    setEditRet(null); setLearnId(r.learnId); setLearnSel(NONE); setLmode("learn");
  }, [editRet, studio, setLearnId, setLmode]);
  const openInLearn = useCallback(() => {
    const ws = studio.ws; if (!ws.graph.atoms.length) return;
    setEditRet(null); setCustom({ graph: ws.graph, coords: ws.coords }); setLearnId(MINE); setLearnSel(NONE); learnGuide.close(); setLmode("learn");
  }, [studio.ws, setLearnId, setLmode, learnGuide]);
  const pickLearn = useCallback((id) => { setLearnId(id); setLearnSel(NONE); learnGuide.close(); }, [setLearnId, learnGuide]);

  // Presentation Mode shows the molecule of the Learn or Explore & Build tab (never the challenge: that would reveal the answer).
  const enterPresent = useCallback(() => { poseRef.current = viewerApi.current?.pose?.() ?? null; setPresent(true); }, []);
  const exitPresent = useCallback(() => setPresent(false), []);
  const presentable = (tab === "learn" && !!learnId) || tab === "build";
  const presenting = present && presentable;
  const pres = tab === "learn" ? { graph: mol.graph, coords: mol.coords, selection: learnSel, setSelection: setLearnSel, guide: learnGuide, fitKey: learnId }
    : { graph: studio.ws.graph, coords: studio.ws.coords, selection: studio.selection, setSelection: (s) => studio.select(s), guide: buildGuide, fitKey: `${studio.epoch}:${studio.ws.graph.atoms.length ? "m" : "e"}` };
  const libNav = tab === "learn" && learnId && learnId !== MINE ? (d) => pickLearn(neighbourInList(learnId, d).id) : null;

  useEffect(() => { globalThis.__HC_HOOKS = { learn: () => mol, api: () => viewerApi.current, workspace: () => studio.get().ws, selection: () => studio.get().selection, tab: () => tab, setTab, mode: () => lmode, ch: () => ch, studio, buildStudio }; return () => { delete globalThis.__HC_HOOKS; }; });

  // Leaving Presentation Mode puts the camera back exactly where it was before entering (the stage is a new viewer, so re-apply the saved pose).
  useEffect(() => {
    const was = wasPresenting.current; wasPresenting.current = presenting;
    if (!was || presenting || !poseRef.current) return undefined;
    const pose = poseRef.current; poseRef.current = null; let n = 0;
    const t = setInterval(() => { const api = viewerApi.current; if (api?.setPose) { api.setPose(pose); clearInterval(t); } else if ((n += 1) > 30) clearInterval(t); }, 150);
    return () => clearInterval(t);
  }, [presenting]);
  useEffect(() => {
    if (!presenting) return undefined;
    const esc = (e) => { if (e.key === "Escape") setPresent(false); };
    document.addEventListener("keydown", esc); return () => document.removeEventListener("keydown", esc);
  }, [presenting]);
  const onKeyDown = (e) => {
    const t = e.target; if (t && /^(INPUT|SELECT|TEXTAREA)$/.test(t.tagName)) return;
    const st = tab === "build" ? studio : tab === "challenge" && ch.direction === "build" ? buildStudio : null; if (!st) return;
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === "z") { e.preventDefault(); st.undo(); }
    else if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === "y" || (e.shiftKey && e.key.toLowerCase() === "z"))) { e.preventDefault(); st.redo(); }
    else if (e.key === "Delete") { const s = st.get().selection; if (s.bond) st.run((w) => deleteBond(w, s.bond)); else if (s.atom) st.run((w) => deleteAtom(w, s.atom)); }
  };
  const common = { display, setDisplay, reps, setReps, reducedMotion: reduced, viewerApi, onPresent: enterPresent, presenting: false };

  return (
    <div ref={rootRef} className="hc-root elab-sim" data-testid="hydrocarbon-studio" data-layout={layout} data-theme={dark ? "dark" : "light"} data-viewport={isViewport ? "1" : "0"} data-tab={tab} data-presenting={presenting ? "1" : "0"} onKeyDown={onKeyDown}>
      <header className="hc-header">
        <div className="hc-brand"><span className="hc-logo" aria-hidden="true"><FlaskConical size={18} /></span><div><h2 className="hc-title">Hydrocarbon Studio</h2><p className="hc-subtitle">Build, visualize &amp; name</p></div></div>
        <div className="hc-tabs"><ModeSwitch mode={lmode} onChange={(m) => { setPresent(false); setLmode(m); }} /></div>
        <div className="hc-actions"><SimulationActions targetRef={frameRef} simulationId={simulationId} iconOnly /></div>
      </header>
      <main className="hc-body" role="tabpanel" aria-labelledby={`hc-tab-${tab}`}>
        {presenting ? (
          <PresentationView {...pres} display={display} setDisplay={setDisplay} rep={rep} setRep={setRep} onExit={exitPresent} onPrev={libNav ? () => libNav(-1) : null} onNext={libNav ? () => libNav(1) : null} reducedMotion={reduced} viewerApi={viewerApi} />
        ) : tab === "learn" ? (
          <LearnTab {...common} learnId={learnId} setLearnId={pickLearn} mol={mol} hasMine={!!custom} guide={learnGuide} selection={learnSel} setSelection={setLearnSel} onEdit={openInBuilder} onExplore={() => setLmode("explore")} />
        ) : tab === "build" ? (
          <BuildTab {...common} studio={studio} guide={buildGuide} onOpenInLearn={openInLearn} onReturn={editRet ? returnToLearn : null} />
        ) : (
          <div className="hc-tab hc-tab-lm" data-testid="tab-challenge-wrap">
            <LearnLeft learnId={learnId} hasMine={!!custom} onPick={pickLearn} />
            <div className="hc-chwrap"><ChallengeTab ch={ch} setCh={setCh} buildStudio={buildStudio} display={display} setDisplay={setDisplay} reps={reps} setReps={setReps} reducedMotion={reduced} viewerApi={viewerApi} />
              <LearnNext learnId={learnId} hasMine={!!custom} onPick={pickLearn} onExplore={() => setLmode("explore")} title="Naming challenge" caption="Name a molecule, or build one from its name." /></div>
          </div>
        )}
      </main>
    </div>
  );
}

// Registered under the id "hydrocarbon-studio"; the title MUST equal the catalogue label (InteractiveFrame resolves "Open in New Tab" from it).
export default function HydrocarbonStudio({ compact = false, standalone = false, config = null }) {
  return (
    <InteractiveFrame title="Hydrocarbon Studio" subtitle="Build, visualize and name hydrocarbons" compact={compact} standalone={standalone} dashboard>
      <Shell config={config} />
    </InteractiveFrame>
  );
}
