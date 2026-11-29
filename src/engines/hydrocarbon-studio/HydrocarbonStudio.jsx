import { useCallback, useEffect, useRef, useState } from "react";
import { BookOpen, FlaskConical, Hammer, Trophy } from "lucide-react";
import InteractiveFrame from "../../components/interactive-shell/InteractiveFrame.jsx";
import SimulationActions from "../../components/interactive-shell/SimulationActions.jsx";
import { useSimulationPresentation } from "../../components/interactive-shell/SimulationPresentation.js";
import { useSimulationSessionState } from "../../components/interactive-shell/simulationSession.js";
import "../../components/simulation/SimulationDashboard.css"; // frame (.sd-frame*) rules shared by every dashboard-framed simulation
import useReducedMotion from "../shared-3d/useReducedMotion.js";
import { useElementSize, useIsDark, layoutClass } from "../mole-lab/ui/hooks.js";
import LearnTab, { useLearnMolecule } from "./ui/LearnTab.jsx";
import BuildTab from "./ui/BuildTab.jsx";
import ChallengeTab, { freshChallenge } from "./ui/ChallengeTab.jsx";
import PresentationView from "./ui/PresentationView.jsx";
import { MINE } from "./ui/LibraryPanel.jsx";
import useWorkspace, { validWorkspace } from "./ui/useWorkspace.js";
import useGuide from "./ui/useGuide.js";
import { DEFAULT_REPS, validReps } from "./ui/RepCards.jsx";
import { DEFAULT_DISPLAY, validDisplay } from "./ui/ModelStage.jsx";
import { loadGraph, newWorkspace, deleteAtom, deleteBond } from "./lib/builderOps.js";
import { libraryEntry, libraryGraph, neighbourInList } from "./data/hydrocarbonLibrary.js";
import "./HydrocarbonStudio.css";

// HYDROCARBON STUDIO (build, visualise and name hydrocarbons).  Three tabs: Learn, Explore & Build, Naming Challenge.  The chemistry lives in
// ./lib (pure, tested): molecular graph, valency, hydrogens, canonical identity, IUPAC nomenclature, geometry, 2D layouts.  The UI only presents it.
// Architecture, nomenclature rules, geometry method, limits: docs/HYDROCARBON_STUDIO.md.
const TABS = [
  { id: "learn", label: "Learn", icon: BookOpen },
  { id: "build", label: "Explore & Build", icon: Hammer },
  { id: "challenge", label: "Naming Challenge", icon: Trophy },
];
const TAB_IDS = TABS.map((t) => t.id);
const NONE = { atom: null, bond: null };

function Shell({ config }) {
  const { frameRef, simulationId, isViewport } = useSimulationPresentation();
  const rootRef = useRef(null); const size = useElementSize(rootRef); const layout = layoutClass(size.width);
  const reduced = useReducedMotion(); const dark = useIsDark();
  const startMol = config?.molecule && libraryEntry(config.molecule) ? config.molecule : "butane";
  const [tab, setTab] = useSimulationSessionState("tab", TAB_IDS.includes(config?.tab) ? config.tab : "learn", (v) => TAB_IDS.includes(v));
  const [learnId, setLearnId] = useSimulationSessionState("molecule", startMol, (v) => v === MINE || !!libraryEntry(v));
  const [display, setDisplay] = useSimulationSessionState("display", DEFAULT_DISPLAY, validDisplay);
  const [rep, setRep] = useSimulationSessionState("rep", "displayed", (v) => v === "displayed" || v === "condensed" || v === "skeletal");
  const [reps, setReps] = useSimulationSessionState("reps", DEFAULT_REPS, validReps);
  const [saved, setSaved] = useSimulationSessionState("workspace", null, (v) => v === null || validWorkspace(v));
  const studio = useWorkspace(saved, setSaved);
  const buildStudio = useWorkspace(newWorkspace("smart"));
  const [custom, setCustom] = useState(null); const [learnSel, setLearnSel] = useState(NONE);
  const [ch, setCh] = useState(freshChallenge); const [present, setPresent] = useState(false); const [editRet, setEditRet] = useState(null); const poseRef = useRef(null); const wasPresenting = useRef(false);
  const learnGuide = useGuide(); const buildGuide = useGuide(); const viewerApi = useRef(null);
  const mol = useLearnMolecule(learnId === MINE && !custom ? "butane" : learnId, custom);

  const openInBuilder = useCallback(() => {
    const g = learnId === MINE ? custom?.graph : libraryGraph(learnId); if (!g) return;
    const r = loadGraph(studio.ws, g, "Opened in the builder. Edit it freely: the library entry is unchanged (Undo restores your previous structure).");
    const from = learnId; studio.replace(r.ws, r.message); setEditRet({ learnId: from, rev: studio.get().rev }); setTab("build"); setPresent(false);
  }, [learnId, custom, studio, setTab]);
  // Toggle partner of "Edit in Builder": back to Learn on the same molecule.  If nothing was edited since, the builder gets its previous structure back too.
  const returnToLearn = useCallback(() => {
    const r = editRet; if (!r) return;
    if (studio.get().rev === r.rev) studio.undo();
    setEditRet(null); setLearnId(r.learnId); setLearnSel(NONE); setTab("learn");
  }, [editRet, studio, setLearnId, setTab]);
  const openInLearn = useCallback(() => {
    const ws = studio.ws; if (!ws.graph.atoms.length) return;
    setEditRet(null); setCustom({ graph: ws.graph, coords: ws.coords }); setLearnId(MINE); setLearnSel(NONE); learnGuide.close(); setTab("learn");
  }, [studio.ws, setLearnId, setTab, learnGuide]);
  const pickLearn = useCallback((id) => { setLearnId(id); setLearnSel(NONE); learnGuide.close(); }, [setLearnId, learnGuide]);

  // Presentation Mode shows the molecule of the Learn or Explore & Build tab (never the challenge: that would reveal the answer).
  const enterPresent = useCallback(() => { poseRef.current = viewerApi.current?.pose?.() ?? null; setPresent(true); }, []);
  const exitPresent = useCallback(() => setPresent(false), []);
  const presentable = tab === "learn" || tab === "build";
  const presenting = present && presentable;
  const pres = tab === "learn" ? { graph: mol.graph, coords: mol.coords, selection: learnSel, setSelection: setLearnSel, guide: learnGuide, fitKey: learnId }
    : { graph: studio.ws.graph, coords: studio.ws.coords, selection: studio.selection, setSelection: (s) => studio.select(s), guide: buildGuide, fitKey: `${studio.epoch}:${studio.ws.graph.atoms.length ? "m" : "e"}` };
  const libNav = tab === "learn" && learnId !== MINE ? (d) => pickLearn(neighbourInList(learnId, d).id) : null;

  useEffect(() => { globalThis.__HC_HOOKS = { learn: () => mol, api: () => viewerApi.current, workspace: () => studio.get().ws, selection: () => studio.get().selection, tab: () => tab, ch: () => ch, studio, buildStudio }; return () => { delete globalThis.__HC_HOOKS; }; });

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
  const selectTab = (t) => { setPresent(false); setTab(t); };
  const go = (i, d) => { const n = TABS[(i + d + TABS.length) % TABS.length].id; selectTab(n); requestAnimationFrame(() => document.getElementById(`hc-tab-${n}`)?.focus()); };
  const common = { display, setDisplay, reps, setReps, reducedMotion: reduced, viewerApi, onPresent: enterPresent, presenting: false };

  return (
    <div ref={rootRef} className="hc-root elab-sim" data-testid="hydrocarbon-studio" data-layout={layout} data-theme={dark ? "dark" : "light"} data-viewport={isViewport ? "1" : "0"} data-tab={tab} data-presenting={presenting ? "1" : "0"} onKeyDown={onKeyDown}>
      <header className="hc-header">
        <div className="hc-brand"><span className="hc-logo" aria-hidden="true"><FlaskConical size={18} /></span><div><h2 className="hc-title">Hydrocarbon Studio</h2><p className="hc-subtitle">Build, visualize &amp; name</p></div></div>
        <nav className="hc-tabs" role="tablist" aria-label="Hydrocarbon Studio tabs" data-testid="hc-tabs">
          {TABS.map((t, i) => { const Icon = t.icon; return (
            <button key={t.id} type="button" role="tab" id={`hc-tab-${t.id}`} aria-selected={tab === t.id} tabIndex={tab === t.id ? 0 : -1} className={"hc-tab-btn" + (tab === t.id ? " is-on" : "")} data-testid={`tab-btn-${t.id}`}
              onClick={() => selectTab(t.id)} onKeyDown={(e) => { if (e.key === "ArrowRight") { e.preventDefault(); go(i, 1); } else if (e.key === "ArrowLeft") { e.preventDefault(); go(i, -1); } else if (e.key === "Home") { e.preventDefault(); go(i, -i); } else if (e.key === "End") { e.preventDefault(); go(i, TABS.length - 1 - i); } }}>
              <Icon size={16} aria-hidden="true" /><span>{t.label}</span>
            </button>); })}
        </nav>
        <div className="hc-actions"><SimulationActions targetRef={frameRef} simulationId={simulationId} iconOnly /></div>
      </header>
      <main className="hc-body" role="tabpanel" aria-labelledby={`hc-tab-${tab}`}>
        {presenting ? (
          <PresentationView {...pres} display={display} setDisplay={setDisplay} rep={rep} setRep={setRep} onExit={exitPresent} onPrev={libNav ? () => libNav(-1) : null} onNext={libNav ? () => libNav(1) : null} reducedMotion={reduced} viewerApi={viewerApi} />
        ) : tab === "learn" ? (
          <LearnTab {...common} learnId={learnId} setLearnId={pickLearn} mol={mol} hasMine={!!custom} layout={layout} guide={learnGuide} selection={learnSel} setSelection={setLearnSel} onEdit={openInBuilder} />
        ) : tab === "build" ? (
          <BuildTab {...common} studio={studio} guide={buildGuide} onOpenInLearn={openInLearn} onReturn={editRet ? returnToLearn : null} />
        ) : (
          <ChallengeTab ch={ch} setCh={setCh} buildStudio={buildStudio} display={display} setDisplay={setDisplay} reps={reps} setReps={setReps} reducedMotion={reduced} viewerApi={viewerApi} />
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
