import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BookOpenCheck, FlaskConical, HelpCircle, Info, Presentation, Settings2, X } from "lucide-react";
import InteractiveFrame from "../../components/interactive-shell/InteractiveFrame.jsx";
import SimulationActions from "../../components/interactive-shell/SimulationActions.jsx";
import { useSimulationPresentation } from "../../components/interactive-shell/SimulationPresentation.js";
import { useSimulationSessionState } from "../../components/interactive-shell/simulationSession.js";
import "../../components/simulation/SimulationDashboard.css";
import useReducedMotion from "../shared-3d/useReducedMotion.js";
import { useElementSize, useIsDark, layoutClass } from "../mole-lab/ui/hooks.js";
import { stepClock } from "./lib/clock.js";
import { Controller } from "./lib/controller.js";
import { SN1_EXAMPLES, SN2_EXAMPLES, STERIC_EXAMPLES, getExample } from "./data/examples.js";
import { HELP } from "./data/help.js";
import { Btn, Popover, Seg, Toggle } from "./ui/parts.jsx";
import Workspace from "./ui/Workspace.jsx";
import MechanismDrawer from "./ui/MechanismDrawer.jsx";
import CompareTab from "./ui/CompareTab.jsx";
import { SUBSTRATES, SOLVENTS, TEMPS, NUC_IDS, LG_IDS, supportCheck, customId, adviceFor } from "./lib/conditions.js";
import { NUCLEOPHILES, LEAVING_GROUPS } from "./data/species.js";
import "./NucleophilicSubstitution.css";

// NUCLEOPHILIC SUBSTITUTION -- Reactions & Mechanisms.  Learn | Explore in ONE simulation (docs/NUCLEOPHILIC_SUBSTITUTION_STATUS.md).
//   EXPLORE (default, the teacher)  the canvas is BLANK; the left tray holds substrates, nucleophiles and leaving groups; a substrate tile puts the halogenoalkane on the canvas
//                                   ALONE, a nucleophile tile brings the nucleophile (drag it to the carbon: the existing drag-and-react); SN1 / SN2 follows the substrate.
//   LEARN (the students)            a left list with ONE example per button (SN2, steric series, SN1, Compare) in a fixed order; a button puts ONLY that example on the canvas.
// The chemistry and the drag-and-react maths live in ./lib (pure, tested); this file only presents them.  No curriculum labels appear anywhere in the UI (checked by the tests).
import { ModeSwitch, Tray, LearnList, NextBar, BlankCanvas, MiniPicture } from "../shared-learn-explore/index.js";
import { buildSubstrate } from "./lib/system.js";
import { equationText } from "./lib/text.js";

const EXAMPLES = { sn1: SN1_EXAMPLES, sn2: [...SN2_EXAMPLES, ...STERIC_EXAMPLES] };
const COMPARE_ITEM = { mech: { id: "compare-mech", label: "SN2 beside SN1", sub: "two mechanisms, side by side", kind: "compare", tab: "compare", cmp: "mech", caption: "Bromomethane + hydroxide (SN2, one step) beside 2-bromo-2-methylpropane + water (SN1, two steps). Each side has its own molecules; the table and the prediction questions are behind their buttons." },
  ba: { id: "compare-ba", label: "Before and after", sub: "one reaction: reactants, products", kind: "compare", tab: "compare", cmp: "ba", ba: "sn2-2-bromobutane-S", caption: "The same reaction shown at the reactants (left) and at the products (right): configuration at the reacting carbon is computed from the coordinates of each side." } };
const LEARN_ITEMS = [
  ...SN2_EXAMPLES.map((e) => ({ id: e.id, label: e.label, kind: "ex", tab: "sn2", group: "SN2 reactions" })),
  ...STERIC_EXAMPLES.map((e) => ({ id: e.id, label: e.label, kind: "ex", tab: "sn2", group: "SN2: steric hindrance series" })),
  ...SN1_EXAMPLES.map((e) => ({ id: e.id, label: e.label, kind: "ex", tab: "sn1", group: "SN1 reactions" })),
  { ...COMPARE_ITEM.mech, group: "Compare" }, { ...COMPARE_ITEM.ba, group: "Compare" },
];
const DEF_NUC = { sn1: "water", sn2: "hydroxide" }; const FORMULA = { methyl: (x) => `CH₃${x}`, ethyl: (x) => `CH₃CH₂${x}`, isopropyl: (x) => `(CH₃)₂CH${x}`, tbutyl: (x) => `(CH₃)₃C${x}`, sec2bu: (x) => `C₄H₉${x}`, chiral3: (x) => `C₇H₁₅${x}` };
const NAME2 = { methyl: "methyl halide", ethyl: "primary (ethyl)", isopropyl: "secondary (2-propyl)", tbutyl: "tertiary (tert-butyl)", sec2bu: "secondary, chiral (2-butyl)", chiral3: "tertiary, chiral (3-methylhexyl)" };
const BLANK_PLACED = { sub: null, lg: "Br", nuc: null, mech: null };
const idOfPlaced = (p) => (p.sub ? customId(p.mech, p.sub, p.nuc ?? DEF_NUC[p.mech], p.lg) : null);
/** Ball-and-stick picture data for the tray tiles (front view with the C-X axis horizontal). */
const subPicture = (sub, lg) => { const b = buildSubstrate(sub.smiles.replace("{X}", lg)); const ids = b.graph.atoms.map((a) => a.id); const at = ids.map((id) => ({ el: b.graph.atoms.find((a) => a.id === id).el, x: b.ref[id][2], y: b.ref[id][0], z: b.ref[id][1] }));
  return { atoms: at, bonds: b.graph.bonds.map((bd) => [ids.indexOf(bd.a), ids.indexOf(bd.b)]) }; };
const nucPicture = (n) => { const ids = n.atoms.map((a) => a.id); return { atoms: n.atoms.map((a) => ({ el: a.el, x: n.free[a.id][2], y: n.free[a.id][1], z: n.free[a.id][0] })), bonds: n.bonds.map(([a, b]) => [ids.indexOf(a), ids.indexOf(b)]) }; };
const DEFAULT_VIEW = { tryit: false, faces: false, stability: false, solvation: false, solventCls: "protic", orbitals: false, orbOpacity: 0.4, kinetics: false, takeaways: false, lonePairs: false, arrows: false, energy: false, plane: false, config: false, steric: false, space: false, showH: true, labels: true, roles: false, axis: false, measure: true, bondE: true, hideNu: false };
const MODES_OK = (v) => v === "learn" || v === "explore";

function Shell({ config }) {
  const { frameRef, simulationId, isViewport } = useSimulationPresentation(); const rootRef = useRef(null); const size = useElementSize(rootRef); const layout = layoutClass(size.width); const reduced = useReducedMotion(); const dark = useIsDark();
  const [lmode, setLmode] = useSimulationSessionState("mode", config?.mode === "learn" ? "learn" : "explore", MODES_OK);
  const [learnIx, setLearnIx] = useSimulationSessionState("learn-ix", -1, (v) => Number.isInteger(v) && v >= -1 && v < LEARN_ITEMS.length);
  const [exSn2, setExSn2] = useSimulationSessionState("ex-sn2", SN2_EXAMPLES[0].id, (v) => EXAMPLES.sn2.some((e) => e.id === v) || !!getExample(v)); // Compare sides only
  const [exSn1, setExSn1] = useSimulationSessionState("ex-sn1", SN1_EXAMPLES[0].id, (v) => SN1_EXAMPLES.some((e) => e.id === v) || !!getExample(v));
  const [placed, setPlaced] = useState(BLANK_PLACED); const [exploreMsg, setExploreMsg] = useState(null); const [trayOpen, setTrayOpen] = useState(true);
  const [selMol, setSelMol] = useState(null); const [cond, setCond] = useState({ solvent: "water", temp: "room" });
  const [drawer, setDrawer] = useState(false); const [camMode, setCamMode] = useState(null); const camSaved = useRef(null); const [present, setPresent] = useState(false); const [pop, setPop] = useState(null); const [viewState, setViewState] = useState(DEFAULT_VIEW);
  const learn = lmode === "learn"; const item = learn && learnIx >= 0 ? LEARN_ITEMS[learnIx] : null; const tab = learn ? (item?.tab ?? "sn2") : (placed.mech ?? "sn2");
  const [, bump] = useState(0); const ctls = useRef(new Map()); const apiRef = useRef(null); const pendingDrop = useRef(null);
  const getCtl = useCallback((id, tag = "") => { const key = tag ? `${id}#${tag}` : id; if (!ctls.current.has(key)) ctls.current.set(key, new Controller(getExample(id))); return ctls.current.get(key); }, []);
  const exId = learn ? (item?.kind === "ex" ? item.id : null) : idOfPlaced(placed); const ctl = exId ? getCtl(exId) : null; const hideNu = !learn && !!placed.sub && !placed.nuc;
  const view = useRef(DEFAULT_VIEW); view.current = { ...view.current, ...viewState, hideNu };
  useEffect(() => { ctl?.set({}); }, [hideNu]); // eslint-disable-line react-hooks/exhaustive-deps -- repaint the 3D scene when the nucleophile appears / disappears
  const startPlay = useCallback((c, ex) => { c.reset(); if (!ex.noPathway) c.tweenTo(c.path.N, { seconds: 3.5 * c.path.N, reduced, done: () => bump((n) => n + 1) }); bump((n) => n + 1); }, [reduced]);
  const pickLearn = useCallback((i, { play = true } = {}) => { if (i == null || i < 0 || i >= LEARN_ITEMS.length) return; const it = LEARN_ITEMS[i]; setLearnIx(i); setPop(null); if (it.kind === "ex") { const c = getCtl(it.id); if (play) startPlay(c, getExample(it.id)); else c.reset(); } else { for (const c of ctls.current.values()) c.cancelTween(); } bump((n) => n + 1); }, [getCtl, startPlay, setLearnIx]);
  const commit = useCallback((next, { keepPose = true } = {}) => {
    const oldId = idOfPlaced(placed); const newId = idOfPlaced(next); const old = oldId ? ctls.current.get(oldId) : null;
    if (newId && newId !== oldId) { const c = getCtl(newId); c.reset(); if (old && keepPose && next.sub === placed.sub && next.lg === placed.lg && next.mech === placed.mech) { c.sub = { pos: old.sub.pos.slice(), quat: old.sub.quat.slice() }; if (old.xi > 0 && old.xi <= c.lgStep + 1 + 1e-6 && c.lgStep >= 0 && !old.engaged) c.setXi(old.xi); else c.recompute(); c.emit(); } }
    else if (newId && next.sub !== placed.sub) getCtl(newId).reset();
    setPlaced(next); bump((n) => n + 1); }, [placed, getCtl]);
  const onTile = (tile, ev) => {
    const t = tile.data; setExploreMsg(null);
    if (t.kind === "sub") { const s = SUBSTRATES.find((x) => x.id === t.id); const mech = s.cls === "tertiary" ? "sn1" : "sn2"; commit({ ...placed, sub: t.id, mech, nuc: placed.nuc }, { keepPose: false }); pendingDrop.current = null; setCond((c) => ({ ...c })); return; }
    if (!placed.sub) { setExploreMsg(t.kind === "nuc" ? "Drop a halogenoalkane on the canvas first: a nucleophile needs a carbon to attack." : "Drop a halogenoalkane on the canvas first, then choose its leaving group."); return; }
    if (t.kind === "lg") { commit({ ...placed, lg: t.id }, { keepPose: false }); return; }
    if (t.kind === "nuc") { commit({ ...placed, nuc: t.id }); if (ev.overCanvas) pendingDrop.current = { x: ev.clientX, y: ev.clientY, t: Date.now() }; }
  };
  const deleteMol = (which) => { setSelMol(null); setDrawer(false); if (which === "nu") commit({ ...placed, nuc: null }, { keepPose: true }); else clearAll(); };
  const chooseMech = (m) => { if (!placed.sub || m === placed.mech) return; const chk = supportCheck(m, placed.sub); if (!chk.ok) { setExploreMsg(chk.reason); return; } setExploreMsg(chk.note ?? null); commit({ ...placed, mech: m }, { keepPose: false }); };
  const clearAll = () => { setSelMol(null); for (const c of ctls.current.values()) c.cancelTween(); ctls.current.clear(); setPlaced(BLANK_PLACED); setExploreMsg(null); setDrawer(false); setPop(null); setCamMode(null); camSaved.current = null; pendingDrop.current = null; bump((n) => n + 1); };
  // a nucleophile dropped ON the canvas lands under the pointer (the existing free drag, so contact repulsion and engagement behave exactly as in a manual drag)
  useEffect(() => { const d = pendingDrop.current; if (!d || !ctl || !placed.nuc) return undefined; let n = 0;
    const id = setInterval(() => { n += 1; const api = apiRef.current; if (api?.screenOfFrame && api.basisAt && !ctl.engaged) { clearInterval(id); pendingDrop.current = null; const nu = ctl.frame.coords[ctl.sys.Nu]; const sc = api.screenOfFrame(nu); if (sc) { ctl.dragFree(d.x - sc.clientX, d.y - sc.clientY, api.basisAt(ctl.worldOf(nu))); api.invalidate?.(); } } else if (n > 30) { clearInterval(id); pendingDrop.current = null; } }, 100); return () => clearInterval(id); }, [ctl, placed.nuc]); // eslint-disable-line react-hooks/exhaustive-deps
  const startDone = useRef(false);
  useEffect(() => { // deck slides open a chosen example: config.start = example id
    if (startDone.current || !config?.start) return; startDone.current = true;
    const ix = LEARN_ITEMS.findIndex((it) => it.id === config.start); if (ix < 0) return;
    setLmode("learn"); pickLearn(ix);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { globalThis.__NUC_TEST = { ctl: () => ctl, ctls: ctls.current, api: () => apiRef.current, advance: (ms) => stepClock(ms), state: () => ({ selMol, tab, exId, mode: lmode, present, layout, drawer, camMode, pop, learnIx, placed, hideNu, view: { ...viewState } }), setMode: setLmode, setTab: (t) => { setLmode("learn"); const i = LEARN_ITEMS.findIndex((x) => x.tab === t); pickLearn(i, { play: false }); }, setExample: (id, { play = false } = {}) => { const i = LEARN_ITEMS.findIndex((x) => x.id === id); if (i >= 0) { setLmode("learn"); pickLearn(i, { play }); } }, setView: (v) => setViewState((s) => ({ ...s, ...v })), items: LEARN_ITEMS }; return () => { delete globalThis.__NUC_TEST; }; }, [ctl, selMol, tab, exId, lmode, present, layout, drawer, camMode, pop, viewState, learnIx, placed, hideNu, pickLearn, setLmode]);
  useEffect(() => { if (!present) return undefined; const esc = (e) => { if (e.key === "Escape") setPresent(false); }; document.addEventListener("keydown", esc, true); return () => document.removeEventListener("keydown", esc, true); }, [present]);
  useEffect(() => () => { for (const c of ctls.current.values()) c.cancelTween(); }, []);
  const camToggle = (m) => { const api = apiRef.current; if (camMode === m) { if (camSaved.current) api?.restoreView(camSaved.current); camSaved.current = null; setCamMode(null); return; } if (!camMode) camSaved.current = api?.saveView() ?? null; if (m === "side") api?.viewSide(); else api?.viewAlongAxis(); setCamMode(m); };
  const setView = (patch) => setViewState((s) => ({ ...s, ...patch }));
  const help = pop === "help" ? HELP.interact.concat(tab === "sn1" ? HELP.sn1 : HELP.sn2) : HELP.info;
  // ---- the left panel ----------------------------------------------------------------------------------------------------------------------------------
  const pics = useMemo(() => { const o = {}; for (const s of SUBSTRATES) for (const x of LG_IDS) o[`${s.id}|${x}`] = subPicture(s, x); return o; }, []);
  const sections = useMemo(() => [
    { id: "sub", title: "Halogenoalkanes", tiles: SUBSTRATES.map((s) => { const p = pics[`${s.id}|${placed.lg}`]; return { id: `sub-${s.id}`, data: { kind: "sub", id: s.id }, label: FORMULA[s.id](placed.lg), name: NAME2[s.id], picture: <MiniPicture atoms={p.atoms} bonds={p.bonds} size={56} />, used: placed.sub === s.id }; }) },
    { id: "nuc", title: "Nucleophiles", tiles: NUC_IDS.map((n) => { const p = nucPicture(NUCLEOPHILES[n]); return { id: `nuc-${n}`, data: { kind: "nuc", id: n }, label: NUCLEOPHILES[n].formula, name: NUCLEOPHILES[n].name, picture: <MiniPicture atoms={p.atoms} bonds={p.bonds} size={56} />, used: placed.nuc === n }; }) },
    { id: "lg", title: "Leaving group (the halogen)", tiles: LG_IDS.map((x) => ({ id: `lg-${x}`, data: { kind: "lg", id: x }, label: x, name: LEAVING_GROUPS[x].name, picture: <MiniPicture atoms={[{ el: x, x: 0, y: 0 }]} size={50} />, used: !!placed.sub && placed.lg === x })) },
  ], [placed, pics]);
  const sol = SOLVENTS.find((x) => x.id === cond.solvent); const adv = adviceFor({ mech: tab === "sn1" ? "sn1" : "sn2", subId: placed.sub ?? "methyl", nuc: placed.nuc ?? DEF_NUC[placed.mech ?? "sn2"], solvent: cond.solvent, temp: cond.temp });
  const left = learn
    ? <LearnList title="Examples" subtitle="one example per button" items={LEARN_ITEMS} sel={learnIx} onPick={(i) => pickLearn(i)} busy={!!ctl?.tween} />
    : <Tray title="Tray" sections={sections} open={trayOpen} onToggle={() => setTrayOpen(!trayOpen)} onDrop={onTile} onClear={clearAll} help="Drag a tile onto the canvas, or tap it." />;
  const ex = ctl ? getExample(exId) : null; const sysNow = ctl?.sys;
  const nextbar = learn ? <NextBar index={learnIx} total={LEARN_ITEMS.length} busy={!!ctl?.tween} title={item ? (item.kind === "ex" ? equationText(sysNow) : item.label) : null} caption={item ? (item.kind === "ex" ? `${ex.label}. ${ex.note ?? ""}` : item.caption) : null}
    onNext={() => pickLearn(Math.min(LEARN_ITEMS.length - 1, learnIx + 1))} onBack={() => pickLearn(Math.max(0, learnIx - 1))} onReplay={item?.kind === "ex" ? () => startPlay(ctl, ex) : null} replayDisabled={!item || item.kind !== "ex" || !!ex?.noPathway}
    onFinish={() => { setLmode("explore"); setPop(null); }} endHint="That was every example. Now press Try Explore and build your own reaction from the tray." testId="ns-nextbar" /> : null;
  const blankMsg = learn ? "Choose an example on the left: only that one appears on the canvas" : (exploreMsg ?? "Blank canvas: drag a tile from the tray");
  return (
    <div ref={rootRef} className="ns-root elab-sim" data-testid="nucleophilic-substitution" data-layout={layout} data-theme={dark ? "dark" : "light"} data-viewport={isViewport ? "1" : "0"} data-presenting={present ? "1" : "0"} data-tab={tab} data-mode={lmode}>
      <header className="ns-header">
        <div className="ns-brand"><span className="ns-logo" aria-hidden="true"><FlaskConical size={18} /></span><div><h2 className="ns-title">Nucleophilic Substitution</h2><p className="ns-subtitle">Reactions &amp; Mechanisms</p></div></div>
        <div className="ns-tabs"><ModeSwitch mode={lmode} onChange={(m) => { setLmode(m); setPop(null); }} /></div>
        <div className="ns-actions">
          <Btn icon={HelpCircle} onClick={() => setPop(pop === "help" ? null : "help")} on={pop === "help"} testId="help" label="Help">Help</Btn>
          <Btn icon={present ? X : Presentation} onClick={() => setPresent(!present)} on={present} testId="present" label={present ? "Exit presentation mode" : "Presentation mode"}>{present ? "Exit" : "Present"}</Btn>
          {present && <Btn icon={BookOpenCheck} on={drawer} disabled={!( ctl && !hideNu )} onClick={() => setDrawer(!drawer)} testId="mechanism" label="Toggle the mechanism diagram">Mechanism</Btn>}
          <SimulationActions targetRef={frameRef} simulationId={simulationId} iconOnly />
        </div>
        {(pop === "help" || pop === "info") && <Popover title={pop === "help" ? "How to use this simulation" : "About this model"} onClose={() => setPop(null)} testId={`${pop}-popover`}><ul>{help.map((t) => <li key={t}>{t}</li>)}</ul></Popover>}
      </header>
      {!present && (
        <div className="ns-toolbar" data-testid="toolbar">
          {!learn && placed.sub && <Seg value={placed.mech} onChange={chooseMech} label="Mechanism shown for this substrate" testId="explore-mech" options={[{ id: "sn2", label: "SN2" }, { id: "sn1", label: "SN1" }]} />}
          {ctl && <Btn icon={BookOpenCheck} onClick={() => setDrawer(!drawer)} on={drawer} disabled={hideNu} testId="mechanism" label={hideNu ? "Mechanism: drop a nucleophile first" : "Mechanism: show how to write it, step by step"}>Mechanism</Btn>}
          <span className="ns-spacer" />
          {!learn && placed.sub && (<div className="ns-menuwrap"><Btn icon={FlaskConical} onClick={() => setPop(pop === "cond" ? null : "cond")} on={pop === "cond"} testId="conditions" label="Solvent and temperature (qualitative)">Conditions</Btn>
            {pop === "cond" && (() => { const Sel = ({ id, label, value, items }) => (<label className="ns-condrow"><span>{label}</span><select value={value} onChange={(e) => { const v = e.target.value; setCond((c) => ({ ...c, [id]: v })); if (id === "solvent") setView({ solventCls: SOLVENTS.find((x) => x.id === v).cls }); }} data-testid={`cond-${id}`} aria-label={label}>{items.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>);
              return (<Popover title="Reaction conditions" onClose={() => setPop(null)} testId="cond-menu" className="ns-condmenu">
                <Sel id="solvent" label="Solvent" value={cond.solvent} items={SOLVENTS.map((s) => [s.id, `${s.label} (polar ${s.cls})`])} /><Sel id="temp" label="Temperature (qualitative)" value={cond.temp} items={TEMPS.map((t) => [t.id, t.label])} />
                {exploreMsg && <p className="ns-unsupported" role="status" data-testid="cond-msg">{exploreMsg}</p>}
                <ul className="ns-advice" data-testid="cond-advice">{adv.notes.map((n) => <li key={n}>{n}</li>)}</ul>
                <Toggle checked={viewState.solvation} onChange={(v) => setView({ solvation: v, solventCls: sol.cls })} testId="opt-solvation">Show solvation{sol.cls === "aprotic" ? " (a polar aprotic solvent does not hydrogen-bond to the anion, so no shell is drawn)" : " (water-like molecules hydrogen-bonded to the anion)"}</Toggle>
                <p className="ns-fine">Substrate, nucleophile and leaving group come from the tray. Solvent and temperature are explained in words only; they do not change the geometry and no values are given.</p></Popover>); })()}</div>)}
          <div className="ns-menuwrap">
            <Btn icon={Settings2} onClick={() => setPop(pop === "options" ? null : "options")} on={pop === "options"} testId="options" label="Options">Options</Btn>
            {pop === "options" && (
              <Popover title="Options" onClose={() => setPop(null)} testId="options-menu" className="ns-optmenu">
                <fieldset><legend>View</legend>
                  <Toggle checked={viewState.space} onChange={(v) => setView({ space: v })} testId="opt-space">Space-filling</Toggle>
                  <Toggle checked={viewState.showH} onChange={(v) => setView({ showH: v })} testId="opt-hydrogens">Hydrogen atoms</Toggle>
                  <Toggle checked={viewState.labels} onChange={(v) => setView({ labels: v })} testId="opt-labels">Atom labels</Toggle>
                  <Toggle checked={viewState.roles} onChange={(v) => setView({ roles: v })} testId="opt-roles">Highlight nucleophile, carbon, leaving group</Toggle>
                  <Toggle checked={viewState.axis} onChange={(v) => setView({ axis: v })} testId="opt-axis">Approach axis guide</Toggle>
                  <Toggle checked={viewState.measure} onChange={(v) => setView({ measure: v })} testId="opt-measure">Distances and angle</Toggle>
                </fieldset>
                <fieldset><legend>Electrons</legend>
                  <Toggle checked={viewState.bondE} onChange={(v) => setView({ bondE: v })} testId="opt-bond-electrons">Bond electrons: the two electrons of the bond that breaks</Toggle>
                  <Toggle checked={viewState.lonePairs} onChange={(v) => setView({ lonePairs: v })} testId="opt-lonepairs">Lone pairs</Toggle>
                  <Toggle checked={viewState.orbitals} onChange={(v) => setView({ orbitals: v })} testId="opt-orbitals">Orbitals (qualitative sketch)</Toggle>
                  <Toggle checked={viewState.arrows} onChange={(v) => setView({ arrows: v })} testId="opt-arrows">Curly arrows (electron movement)</Toggle>
                </fieldset>
                <fieldset><legend>Analysis</legend>
                  <Toggle checked={viewState.energy} onChange={(v) => setView({ energy: v })} testId="opt-energy">Energy profile (qualitative)</Toggle>
                  <Toggle checked={viewState.kinetics} onChange={(v) => setView({ kinetics: v })} testId="opt-kinetics">Kinetics</Toggle>
                  <Toggle checked={!!ctl?.tween} onChange={(v) => { if (!ctl) return; if (v) { if (ctl.xi >= ctl.path.N - 1e-6) ctl.setXi(0); ctl.tweenTo(ctl.path.N, { seconds: 10, done: () => bump((n) => n + 1) }); } else ctl.cancelTween(); bump((n) => n + 1); }} testId="opt-demo">Slow demonstration (you can take over at any time)</Toggle>
                  <Toggle checked={viewState.tryit} onChange={(v) => setView({ tryit: v })} testId="opt-tryit">Try-it challenges</Toggle>
                  {tab === "sn1" && <Toggle checked={viewState.faces} onChange={(v) => setView({ faces: v })} testId="opt-faces">Which face attacks? (illustration)</Toggle>}
                  {tab === "sn1" && <Toggle checked={viewState.stability} onChange={(v) => setView({ stability: v })} testId="opt-stability">Carbocation stability</Toggle>}
                  <Toggle checked={viewState.takeaways} onChange={(v) => setView({ takeaways: v })} testId="opt-takeaways">Key takeaways</Toggle>
                </fieldset>
                <fieldset><legend>Stereochemistry and structure</legend>
                  <Toggle checked={viewState.config} onChange={(v) => setView({ config: v })} testId="opt-config">Show configuration (R/S) of the carbon</Toggle>
                  <Toggle checked={viewState.plane} onChange={(v) => setView({ plane: v })} testId="opt-plane">Show the plane of the three retained groups</Toggle>
                  {tab === "sn2" && <Toggle checked={viewState.steric} onChange={(v) => setView({ steric: v })} testId="opt-steric">Show backside accessibility</Toggle>}
                </fieldset>
                <fieldset><legend>Camera</legend>
                  <div className="ns-row"><Btn onClick={() => { apiRef.current?.resetView(); setCamMode(null); camSaved.current = null; }} testId="cam-reset">Reset</Btn><Btn on={camMode === "side"} onClick={() => camToggle("side")} testId="cam-side">Side view</Btn><Btn on={camMode === "axis"} onClick={() => camToggle("axis")} testId="cam-axis">Along the axis</Btn></div>
                </fieldset>
                <fieldset><legend>More</legend><div className="ns-row"><Btn icon={Info} onClick={() => setPop("info")} testId="info" label="More information">About this model</Btn></div></fieldset>
              </Popover>)}
          </div>
        </div>)}
      <main className={"ns-main has-left" + (learn || trayOpen ? "" : " tray-closed")} data-testid="ns-main">
        {!present && left}
        <div className="ns-center le-center">
          {item?.kind === "compare" && <CompareTab key={item.id} getCtl={getCtl} reduced={reduced} view={view} present={present} ids={{ sn1: exSn1, sn2: exSn2 }} startKind={item.cmp} startBa={item.ba ?? null} setIds={(v) => { if (v.sn1 !== exSn1) setExSn1(v.sn1); if (v.sn2 !== exSn2) setExSn2(v.sn2); }} />}
          {ctl && <Workspace key={exId} ctl={ctl} view={view} stageApi={apiRef} reduced={reduced} mode="interact" present={present} hideNu={hideNu} hintOverride={!learn ? exploreMsg : null} hideInfo={learn} learn={learn} onViewChange={setView} onAtom={(id) => { ctl.set({ lastPick: id }); if (!learn) setSelMol(ctl.sys.nuAtoms.includes(id) ? "nu" : ctl.sys.baseAtoms.includes(id) ? null : "sub"); }} selMol={!learn ? selMol : null} onDeleteMol={deleteMol} drawer={drawer && !hideNu ? <MechanismDrawer ctl={ctl} onClose={() => setDrawer(false)} /> : null} />}
          {!ctl && item?.kind !== "compare" && <BlankCanvas message={blankMsg} className="ns-stage ns-blankstage le-fill" />}
          {nextbar}
        </div>
      </main>
    </div>);
}

// Registered under the id "nucleophilic-substitution"; the title MUST equal the catalogue label (InteractiveFrame resolves "Open in New Tab" from it).
export default function NucleophilicSubstitution({ compact = false, standalone = false, config = null }) {
  return (
    <InteractiveFrame title="Nucleophilic Substitution — Reactions & Mechanisms" subtitle="Drag the nucleophile and control SN1 and SN2" compact={compact} standalone={standalone} dashboard>
      <Shell config={config} />
    </InteractiveFrame>);
}
