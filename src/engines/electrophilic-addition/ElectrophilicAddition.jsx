import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BookOpenCheck, FlaskConical, HelpCircle, Info, Presentation, Settings2, X } from "lucide-react";
import InteractiveFrame from "../../components/interactive-shell/InteractiveFrame.jsx";
import SimulationActions from "../../components/interactive-shell/SimulationActions.jsx";
import { useSimulationPresentation } from "../../components/interactive-shell/SimulationPresentation.js";
import { useSimulationSessionState } from "../../components/interactive-shell/simulationSession.js";
import "../../components/simulation/SimulationDashboard.css";
import useReducedMotion from "../shared-3d/useReducedMotion.js";
import { useElementSize, useIsDark, layoutClass } from "../mole-lab/ui/hooks.js";
import { ModeSwitch, Tray, LearnList, NextBar, MiniPicture } from "../shared-learn-explore/index.js";
import MechanismPanel from "../shared-mechanism/MechanismPanel.jsx";
import { stepClock } from "./lib/anim.js";
import { Scene, KIND_LABEL } from "./lib/scene.js";
import { template, TRAY } from "./lib/species.js";
import { LESSONS, lessonById, lessonsFor, runLesson, stageLesson, simulateLesson, lessonAt } from "./lib/lessons.js";
import { framesFromEvents, frameOfComplex } from "./lib/mechanism2d.js";
import { HELP, MARKOVNIKOV } from "./data/text.js";
import { Btn, Popover, Seg, Toggle } from "./ui/parts.jsx";
import Workspace from "./ui/Workspace.jsx";
import LessonCheckpoints from "./ui/LessonCheckpoints.jsx";
import EnergyProfile from "./ui/EnergyProfile.jsx";
import FineControl from "./ui/FineControl.jsx";
import { CompareRoutes, DiscoverRule, Stability, BromineNote, StereoCard } from "./ui/Panels.jsx";
import "./ElectrophilicAddition.css";

// ELECTROPHILIC ADDITION -- Reactions & Mechanisms (with Markovnikov's rule).  Learn | Explore in ONE simulation (docs/ELECTROPHILIC_ADDITION_STATUS.md).
//   EXPLORE (default, the teacher)  the canvas is BLANK; everything comes from the tray.  Drag (or tap) an alkene and a reagent onto the canvas, then drag the reagent to the C=C: the
//                                   carbon you drag to decides the route.  Per-molecule tools: select, turn, dustbin.
//   LEARN (the students)            a left list with ONE reaction per button in a fixed order (the next one is highlighted); a button puts ONLY that reaction's species on the canvas and plays it.
// The chemistry (graphs, geometry, steps, names, stereo) lives in ./lib (pure, tested); this file only presents it.  No curriculum labels appear anywhere in the UI.
const TABS = [{ id: "pi", label: "π Bond" }, { id: "add", label: "Electrophilic Addition" }, { id: "mark", label: "Markovnikov's Rule" }];
const CTX = [{ id: "hx", label: "Hydrogen halide" }, { id: "x2", label: "Halogen" }, { id: "hyd", label: "Hydration" }];
const REAG = { hx: ["HBr", "HCl", "HI"], x2: ["Br2", "Cl2"], hyd: ["H3O+", "H2O"] };
const UNSYM = ["propene", "but-1-ene", "2-methylpropene", "2-methylbut-2-ene"];
const DEFAULT_VIEW = { space: false, labels: true, orbitals: false, pi: false, partials: true, arrows: false, ts: true, energy: false, fine: false, stereo: false, compare: false, discover: false, stability: false, bromine: false, bondE: true };
const MODES_OK = (v) => v === "learn" || v === "explore"; const TABS_OK = (v) => TABS.some((t) => t.id === v); const CTX_OK = (v) => CTX.some((t) => t.id === v);
const pic = (key) => { const t = template(key); const ids = t.graph.atoms.map((a) => a.id); return { atoms: t.graph.atoms.map((a) => ({ el: a.el, x: t.coords[a.id][0], y: t.coords[a.id][2], z: t.coords[a.id][1] })), bonds: t.graph.bonds.map((b) => [ids.indexOf(b.a), ids.indexOf(b.b)]) }; };
const FIT_TIGHT = { radius: 2.5, halfW: 5 }; const FIT_WIDE = { radius: 3.2, halfW: 5.6 }; // module constants: a new object every render would re-run the camera effect

function Shell({ config }) {
  const { frameRef, simulationId, isViewport } = useSimulationPresentation(); const rootRef = useRef(null); const size = useElementSize(rootRef); const layout = layoutClass(size.width); const reduced = useReducedMotion(); const dark = useIsDark();
  const [lmode, setLmode] = useSimulationSessionState("mode", config?.mode === "learn" ? "learn" : "explore", MODES_OK);
  const [tab, setTab] = useSimulationSessionState("tab", "add", TABS_OK); const [ctx, setCtx] = useSimulationSessionState("ctx", "hx", CTX_OK);
  const [learnId, setLearnId] = useState(null); const [trayOpen, setTrayOpen] = useState(true); const [drawer, setDrawer] = useState(false); const [present, setPresent] = useState(false); const [pop, setPop] = useState(null); const [viewState, setViewState] = useState(DEFAULT_VIEW); const [exploreMsg, setExploreMsg] = useState(null);
  const learn = lmode === "learn"; const scenes = useRef(null); if (!scenes.current) scenes.current = { learn: new Scene(), explore: new Scene() }; const scene = learn ? scenes.current.learn : scenes.current.explore; const apiRef = useRef(null); const [, bump] = useState(0);
  const lesson = learn && learnId ? lessonById(learnId) : null; const list = useMemo(() => lessonsFor(tab, ctx), [tab, ctx]); const learnIx = lesson ? list.findIndex((l) => l.id === lesson.id) : -1;
  useEffect(() => scene.subscribe(() => bump((n) => n + 1)), [scene]);
  const view = useRef(DEFAULT_VIEW); const lv = lesson?.view ?? {}; view.current = { ...viewState, orbitals: viewState.orbitals || !!lv.porb, pi: viewState.pi || !!lv.pi, partial: !!lv.partial, density: !!lv.density, reduced };
  const play = useCallback((l) => { runLesson(scenes.current.learn, l, { instant: false }); }, []);
  const pickLearn = useCallback((i) => { const l = list[i]; if (!l) return; setLearnId(l.id); setPop(null); play(l); }, [list, play]);
  useEffect(() => { if (learn && learnId && !list.some((l) => l.id === learnId)) { scenes.current.learn.runId = (scenes.current.learn.runId ?? 0) + 1; scenes.current.learn.reset(); setLearnId(null); } }, [tab, ctx]); // eslint-disable-line react-hooks/exhaustive-deps -- a tab / choice change shows its own list (blank until a button is pressed)
  const startDone = useRef(false);
  useEffect(() => { // deck slides open a chosen example: config.start = lesson id
    const id = config?.start; if (!id || startDone.current) return; const l = lessonById(id); if (!l) { startDone.current = true; return; }
    if (lmode !== "learn") setLmode("learn"); if (tab !== l.tab) setTab(l.tab); if (l.ctx && ctx !== l.ctx) setCtx(l.ctx);
    if (lmode === "learn" && tab === l.tab && (!l.ctx || ctx === l.ctx)) { startDone.current = true; setLearnId(l.id); play(l); }
  }, [config?.start, lmode, tab, ctx, play]); // eslint-disable-line react-hooks/exhaustive-deps
  const setView = (patch) => setViewState((s) => ({ ...s, ...patch }));
  // ---- Explore: the tray --------------------------------------------------------------------------------------------------------------------------------
  const trayKeys = useMemo(() => { const alk = tab === "pi" ? ["ethene"] : tab === "mark" ? UNSYM : TRAY.alkenes.map((a) => a.key); const re = tab === "pi" ? ["HBr", "HCl", "HI"] : tab === "mark" ? [...REAG.hx, "H3O+", "H2O"] : REAG[ctx]; return { alk, re }; }, [tab, ctx]);
  const sections = useMemo(() => [
    { id: "alk", title: "Alkenes", tiles: trayKeys.alk.map((k) => { const a = TRAY.alkenes.find((x) => x.key === k); const p = pic(k); return { id: `alk-${k}`, data: { key: k }, label: a.label.replace(/^(cis|trans)-/, ""), name: a.name, picture: <MiniPicture atoms={p.atoms} bonds={p.bonds} size={46} /> }; }) },
    { id: "re", title: "Reagents", tiles: trayKeys.re.map((k) => { const a = TRAY.reagents.find((x) => x.key === k); const p = pic(k); return { id: `re-${k}`, data: { key: k }, label: a.label, name: a.name, picture: <MiniPicture atoms={p.atoms} bonds={p.bonds} size={46} /> }; }) },
  ], [trayKeys]);
  const onTile = (tile, ev) => {
    const sc = scenes.current.explore; setExploreMsg(null);
    const key = tile.data.key;
    if (!sc.canAdd(key)) { setExploreMsg("The canvas is full: delete a molecule or press Clear."); return; }
    const api = apiRef.current;
    const requested = ev?.overCanvas && api?.worldAt ? api.worldAt(ev.clientX, ev.clientY) : null;
    const pos = sc.findPlacement(key, requested);
    if (!pos) { setExploreMsg("No clear space for this molecule. Move or delete a molecule, or press Clear."); return; }
    const id = sc.addSpecies(key, pos); const body = sc.bodies.get(id); sc.selectMol(body.atoms[0]);
    // Reframe after insertion, not while the pupil is manipulating a reaction.
    api?.fitScene?.();
  };
  const clearAll = () => { const sc = scenes.current.explore; sc.runId = (sc.runId ?? 0) + 1; sc.reset(); apiRef.current?.fitScene?.(); setExploreMsg(null); setDrawer(false); };
  // ---- the mechanism drawer: follows the reaction shown ---------------------------------------------------------------------------------------------------------
  const evKey = `${scene.events.length}|${scene.cxs.map((c) => `${c.plan.kind}${c.plan.atoms.join()}`).join(";")}|${lesson?.id ?? ""}`;
  const frames = useMemo(() => { if (learn) { if (!lesson?.steps.length) return []; const r = simulateLesson(lesson); return r.ok ? framesFromEvents(r.events, lesson.steps.map((s) => s.note)) : []; }
    const fr = framesFromEvents(scene.events); scene.cxs.forEach((c, i) => fr.push(frameOfComplex(c, scene, i))); return fr; }, [evKey, learn]); // eslint-disable-line react-hooks/exhaustive-deps
  const live = Math.max(0, Math.min(frames.length - 1, scene.cxs.length ? scene.events.length : scene.events.length - 1));
  const canMech = frames.length > 0; useEffect(() => { if (drawer && !canMech) setDrawer(false); }, [canMech]); // eslint-disable-line react-hooks/exhaustive-deps
  // ---- energy profile ---------------------------------------------------------------------------------------------------------------------------------------------
  const kinds = learn ? (lesson?.steps ?? []).map((s) => s.kind) : [...scene.events.map((e) => e.kind), ...scene.cxs.map((c) => c.plan.kind)]; const progress = kinds.length ? (scene.events.length + (scene.cxs[0]?.xi ?? 0)) / kinds.length : 0;
  // ---- test / verification hook (never used by the UI) ------------------------------------------------------------------------------------------------------------------
  useEffect(() => { globalThis.__EA_TEST = { scenes: scenes.current, scene: () => scene, api: () => apiRef.current, advance: (ms) => stepClock(ms), setMode: setLmode, setTab, setCtx, pickLesson: (id) => { const l = lessonById(id); setLmode("learn"); setTab(l.tab); if (l.ctx) setCtx(l.ctx); setLearnId(id); return runLesson(scenes.current.learn, l, { instant: true }); }, lessons: LESSONS, lessonAt: (id, k, xi) => { const l = lessonById(id); setLmode("learn"); setTab(l.tab); if (l.ctx) setCtx(l.ctx); setLearnId(id); return lessonAt(scenes.current.learn, l, k, xi); }, setView, state: () => ({ mode: lmode, tab, ctx, learnId, drawer, present, pop, layout, view: { ...viewState }, frames: frames.length, live }), drawerOpen: () => drawer, setDrawer }; return () => { delete globalThis.__EA_TEST; }; });
  useEffect(() => { if (!present) return undefined; const esc = (e) => { if (e.key === "Escape") setPresent(false); }; document.addEventListener("keydown", esc, true); return () => document.removeEventListener("keydown", esc, true); }, [present]);
  useEffect(() => () => { scenes.current.learn.tween.cancel(); scenes.current.explore.tween.cancel(); }, []);
  // ---- the message line (hints live HERE, never over the canvas) ---------------------------------------------------------------------------------------------------
  const cx = scene.cxs[0]; const blank = scene.isBlank();
  const message = scene.hint?.text ?? (cx ? `${KIND_LABEL[cx.plan.kind]}: drag the reagent along the approach to carry the step forward, drag it back to release it. Release at the end to commit it.` : null) ?? (learn ? scene.liveNote : null)
    ?? (learn ? (lesson ? (scene.playing ? "Playing…" : lesson.steps.length ? "Replay to watch it again, or drag a molecule to try it yourself." : "Turn the view to look at it from any side.") : "Choose a reaction on the left: only that reaction appears on the canvas.") : (exploreMsg ?? (blank ? "Blank canvas: drag a tile from the tray (or tap it)." : "Drag the reagent to a carbon of the alkene. Tap a molecule to turn or delete it.")));
  const note = learn ? (scene.liveNote && !scene.hint ? scene.liveNote : null) : null; const msgText = note ?? message;
  const left = learn
    ? <LearnList title="Reactions" subtitle="one reaction per button" items={list.map((l) => ({ id: l.id, label: l.label, group: l.group }))} sel={learnIx} onPick={pickLearn} busy={!!scene.playing} />
    : <Tray title="Tray" sections={sections} open={trayOpen} onToggle={() => setTrayOpen(!trayOpen)} onDrop={onTile} onClear={clearAll} help="Drag a tile onto the canvas, or tap it." />;
  const goNext = () => pickLearn(Math.min(list.length - 1, learnIx + 1)); const goBack = () => pickLearn(Math.max(0, learnIx - 1));
  const nextbar = learn ? <NextBar index={learnIx} total={list.length} busy={!!scene.playing} title={lesson?.title} caption={scene.hint?.text ?? note ?? lesson?.caption} onNext={goNext} onBack={goBack} onReplay={lesson?.steps.length ? () => play(lesson) : null} replayDisabled={!lesson}
    onFinish={() => { setLmode("explore"); setPop(null); }} endHint="That was every reaction of this type. Choose another type above, or press Try Explore to run one yourself." testId="ea-nextbar" /> : null;
  const help = pop === "help" ? HELP.interact : HELP.info;
  const below = (<>
    {viewState.fine && <FineControl scene={scene} onClose={() => setView({ fine: false })} />}
    {viewState.energy && <EnergyProfile kinds={kinds} progress={progress} onClose={() => setView({ energy: false })} />}
    {viewState.stereo && <StereoCard scene={scene} onClose={() => setView({ stereo: false })} />}
    {viewState.compare && <CompareRoutes onClose={() => setView({ compare: false })} />}
    {viewState.discover && <DiscoverRule onClose={() => setView({ discover: false })} />}
    {viewState.stability && <Stability onClose={() => setView({ stability: false })} />}
    {viewState.bromine && <BromineNote onClose={() => setView({ bromine: false })} />}
  </>);
  const drawerNode = drawer && canMech ? <MechanismPanel frames={frames} live={live} onClose={() => setDrawer(false)} prefix="ea" Btn={Btn} title="Mechanism" /> : null;
  return (
    <div ref={rootRef} className="ea-root elab-sim" data-testid="electrophilic-addition" data-layout={layout} data-theme={dark ? "dark" : "light"} data-viewport={isViewport ? "1" : "0"} data-presenting={present ? "1" : "0"} data-tab={tab} data-mode={lmode}>
      <header className="ea-header">
        <div className="ea-brand"><span className="ea-logo" aria-hidden="true"><FlaskConical size={18} /></span><div><h2 className="ea-title">Electrophilic Addition</h2><p className="ea-subtitle">Reactions &amp; Mechanisms</p></div></div>
        <div className="ea-tabs" role="tablist" aria-label="Topic">{TABS.map((t) => <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} className={"ea-tab" + (tab === t.id ? " is-on" : "")} data-testid={`tab-${t.id}`} onClick={() => setTab(t.id)}>{t.label}</button>)}<ModeSwitch mode={lmode} onChange={(m) => { setLmode(m); setPop(null); }} /></div>
        <div className="ea-actions">
          <Btn icon={HelpCircle} onClick={() => setPop(pop === "help" ? null : "help")} on={pop === "help"} testId="help" label="Help">Help</Btn>
          <Btn icon={present ? X : Presentation} onClick={() => setPresent(!present)} on={present} testId="present" label={present ? "Exit presentation mode" : "Presentation mode"}>{present ? "Exit" : "Present"}</Btn>
          {present && <Btn icon={BookOpenCheck} on={drawer} disabled={!( canMech )} onClick={() => setDrawer(!drawer)} testId="mechanism" label="Toggle the mechanism diagram">Mechanism</Btn>}
          <SimulationActions targetRef={frameRef} simulationId={simulationId} iconOnly />
        </div>
        {(pop === "help" || pop === "info") && <Popover title={pop === "help" ? "How to use this simulation" : "About this model"} onClose={() => setPop(null)} testId={`${pop}-popover`}><ul>{help.map((t) => <li key={t}>{t}</li>)}</ul></Popover>}
      </header>
      {!present && (
        <div className="ea-toolbar" data-testid="toolbar">
          {tab === "add" && <Seg value={ctx} onChange={setCtx} label="Kind of reagent" testId="ctx" options={CTX} />}
          <Btn icon={BookOpenCheck} onClick={() => setDrawer(!drawer)} on={drawer} disabled={!canMech} testId="mechanism" label={canMech ? "Mechanism: the curly-arrow steps of this reaction" : "Mechanism: available once a reaction step is on the canvas"}>Mechanism</Btn>
          <span className="ea-spacer" />
          <div className="ea-menuwrap">
            <Btn icon={Settings2} onClick={() => setPop(pop === "options" ? null : "options")} on={pop === "options"} testId="options" label="Options">Options</Btn>
            {pop === "options" && (
              <Popover title="Options" onClose={() => setPop(null)} testId="options-menu" className="ea-optmenu">
                <fieldset><legend>View</legend>
                  <Toggle checked={viewState.space} onChange={(v) => setView({ space: v })} testId="opt-space">Space-filling</Toggle>
                  <Toggle checked={viewState.labels} onChange={(v) => setView({ labels: v })} testId="opt-labels">Atom labels</Toggle>
                  <Toggle checked={viewState.partials} onChange={(v) => setView({ partials: v })} testId="opt-partials">Partial charges (δ+ / δ−) during a step</Toggle>
                </fieldset>
                <fieldset><legend>Electrons</legend>
                  <Toggle checked={viewState.bondE} onChange={(v) => setView({ bondE: v })} testId="opt-bond-electrons">Bond electrons: the two electrons of a bond that breaks</Toggle>
                  <Toggle checked={viewState.orbitals} onChange={(v) => setView({ orbitals: v })} testId="opt-orbitals">p orbitals (qualitative sketch)</Toggle>
                  <Toggle checked={viewState.pi} onChange={(v) => setView({ pi: v })} testId="opt-pi">π electron density above and below the C=C</Toggle>
                  <Toggle checked={viewState.arrows} onChange={(v) => setView({ arrows: v })} testId="opt-arrows">Curly arrows (electron-pair movement)</Toggle>
                  <Toggle checked={viewState.ts} onChange={(v) => setView({ ts: v })} testId="opt-ts">Mark the transition state ‡</Toggle>
                </fieldset>
                <fieldset><legend>Analysis</legend>
                  <Toggle checked={viewState.energy} onChange={(v) => setView({ energy: v })} testId="opt-energy">Energy profile (qualitative)</Toggle>
                  <Toggle checked={viewState.stereo} onChange={(v) => setView({ stereo: v })} testId="opt-stereo">Stereochemistry of the products (R / S)</Toggle>
                  <Toggle checked={viewState.fine} onChange={(v) => setView({ fine: v })} testId="opt-fine">Fine control (slider, steps, tap to bring together)</Toggle>
                  {(tab === "mark" || tab === "add") && <Toggle checked={viewState.compare} onChange={(v) => setView({ compare: v })} testId="opt-compare">Compare the two routes (propene + HBr)</Toggle>}
                  {tab === "mark" && <Toggle checked={viewState.discover} onChange={(v) => setView({ discover: v })} testId="opt-discover">Discover the rule</Toggle>}
                  {tab === "mark" && <Toggle checked={viewState.stability} onChange={(v) => setView({ stability: v })} testId="opt-stability">Why the more substituted carbocation?</Toggle>}
                  {tab === "add" && ctx === "x2" && <Toggle checked={viewState.bromine} onChange={(v) => setView({ bromine: v })} testId="opt-bromine">Bromine water (note)</Toggle>}
                </fieldset>
                <fieldset><legend>More</legend><div className="ea-row"><Btn icon={Info} onClick={() => setPop("info")} testId="info" label="More information">About this model</Btn></div></fieldset>
              </Popover>)}
          </div>
        </div>)}
      <main className={"ea-main has-left" + (learn || trayOpen ? "" : " tray-closed")} data-testid="ea-main">
        {!present && left}
        <div className="ea-center le-center">
          <Workspace key={learn ? "learn" : "explore"} scene={scene} view={view} apiRef={apiRef} reduced={reduced} fit={learn && lesson && !lesson.steps.length ? FIT_TIGHT : FIT_WIDE} tools={!learn} message={learn ? null : msgText} nextbar={<>{learn && lesson?.steps.length > 0 && <LessonCheckpoints key={lesson.id} scene={scene} lesson={lesson}/>} {nextbar}</>} drawer={drawerNode} below={below} present={present} />
        </div>
      </main>
    </div>);
}

// Registered under the id "electrophilic-addition"; the title MUST equal the catalogue label (InteractiveFrame resolves "Open in New Tab" from it).
export default function ElectrophilicAddition({ compact = false, standalone = false, config = null }) {
  return (
    <InteractiveFrame title="Electrophilic Addition — Reactions & Mechanisms" subtitle="Drag the reagent to the π bond and follow the mechanism" compact={compact} standalone={standalone} dashboard>
      <Shell config={config} />
    </InteractiveFrame>);
}
void MARKOVNIKOV; void stageLesson;
