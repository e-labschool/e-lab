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

// NUCLEOPHILIC SUBSTITUTION -- Reactions & Mechanisms.  SN1 | SN2 | Compare in ONE simulation.  The chemistry and the drag-and-react maths live in ./lib (pure,
// tested); this file only presents them.  See docs/NUCLEOPHILIC_SUBSTITUTION.md.  No curriculum labels appear anywhere in the UI (checked by the tests).
const TABS = [{ id: "sn1", label: "SN1 Mechanism" }, { id: "sn2", label: "SN2 Mechanism" }, { id: "compare", label: "Compare" }]; // the Compare tab is appended when its stage is built
const EXAMPLES = { sn1: SN1_EXAMPLES, sn2: [...SN2_EXAMPLES, ...STERIC_EXAMPLES] };
const DEFAULT_VIEW = { tryit: false, faces: false, stability: false, solvation: false, solventCls: "protic", orbitals: false, orbOpacity: 0.4, kinetics: false, takeaways: false, lonePairs: false, arrows: false, energy: false, plane: false, config: false, steric: false, space: false, showH: true, labels: true, roles: false, axis: false, measure: true, depthMode: false, moveMode: false };

function Shell({ config }) {
  const { frameRef, simulationId, isViewport } = useSimulationPresentation(); const rootRef = useRef(null); const size = useElementSize(rootRef); const layout = layoutClass(size.width); const reduced = useReducedMotion(); const dark = useIsDark();
  const [tab, setTab] = useSimulationSessionState("tab", TABS.some((t) => t.id === config?.tab) ? config.tab : "sn2", (v) => TABS.some((t) => t.id === v));
  const [exSn2, setExSn2] = useSimulationSessionState("ex-sn2", SN2_EXAMPLES[0].id, (v) => EXAMPLES.sn2.some((e) => e.id === v) || !!getExample(v));
  const [exSn1, setExSn1] = useSimulationSessionState("ex-sn1", SN1_EXAMPLES[0].id, (v) => SN1_EXAMPLES.some((e) => e.id === v) || !!getExample(v));
  const [cond, setCond] = useState({ sub: "methyl", nuc: "hydroxide", lg: "Br", solvent: "water", temp: "room" }); const [condMsg, setCondMsg] = useState(null);
  const [mode, setMode] = useState("interact"); const [drawer, setDrawer] = useState(false); const [camMode, setCamMode] = useState(null); const camSaved = useRef(null); const [present, setPresent] = useState(false); const [pop, setPop] = useState(null); const [viewState, setViewState] = useState(DEFAULT_VIEW);
  const view = useRef(DEFAULT_VIEW); view.current = { ...view.current, ...viewState, depthMode: view.current.depthMode, moveMode: view.current.moveMode };
  const ctls = useRef(new Map()); const apiRef = useRef(null); const [, bump] = useState(0);
  const getCtl = useCallback((id, tag = "") => { const key = tag ? `${id}#${tag}` : id; if (!ctls.current.has(key)) ctls.current.set(key, new Controller(getExample(id))); return ctls.current.get(key); }, []);
  const exId = tab === "sn1" ? exSn1 : exSn2; const ctl = tab === "compare" ? null : getCtl(exId);
  useEffect(() => { globalThis.__NUC_TEST = { ctl: () => ctl, ctls: ctls.current, api: () => apiRef.current, advance: (ms) => stepClock(ms), state: () => ({ tab, exId, mode, present, layout, drawer, camMode, pop, view: { ...viewState } }), setTab, setView: (v) => setViewState((s) => ({ ...s, ...v })) }; return () => { delete globalThis.__NUC_TEST; }; }, [ctl, tab, exId, mode, present, layout, setTab, drawer, camMode, pop, viewState]);
  useEffect(() => { if (!present) return undefined; const esc = (e) => { if (e.key === "Escape") setPresent(false); }; document.addEventListener("keydown", esc, true); return () => document.removeEventListener("keydown", esc, true); }, [present]);
  useEffect(() => () => { for (const c of ctls.current.values()) c.cancelTween(); }, []);
  const camToggle = (m) => { const api = apiRef.current; if (camMode === m) { if (camSaved.current) api?.restoreView(camSaved.current); camSaved.current = null; setCamMode(null); return; } if (!camMode) camSaved.current = api?.saveView() ?? null; if (m === "side") api?.viewSide(); else api?.viewAlongAxis(); setCamMode(m); };
  const setView = (patch) => setViewState((s) => ({ ...s, ...patch }));
  useEffect(() => { if (tab === "sn1") setCond((c) => ({ ...c, sub: "tbutyl", nuc: "water" })); else if (tab === "sn2") setCond((c) => ({ ...c, sub: "methyl", nuc: "hydroxide" })); setCondMsg(null); }, [tab]);
  const applyCond = (patch) => { const nx = { ...cond, ...patch }; setCond(nx); if (patch.solvent) setView({ solventCls: SOLVENTS.find((x) => x.id === nx.solvent).cls });
    if (patch.sub || patch.nuc || patch.lg) { const chk = supportCheck(tab, nx.sub); if (!chk.ok) { setCondMsg(chk.reason); return; } setCondMsg(chk.note ?? null); pickExample(customId(tab, nx.sub, nx.nuc, nx.lg), true); } };
  const pickExample = (id, keepPop) => { (tab === "sn1" ? setExSn1 : setExSn2)(id); if (!keepPop) setPop(null); bump((n) => n + 1); };
  const help = pop === "help" ? HELP.interact.concat(tab === "sn1" ? HELP.sn1 : HELP.sn2) : HELP.info;
  return (
    <div ref={rootRef} className="ns-root elab-sim" data-testid="nucleophilic-substitution" data-layout={layout} data-theme={dark ? "dark" : "light"} data-viewport={isViewport ? "1" : "0"} data-presenting={present ? "1" : "0"} data-tab={tab}>
      <header className="ns-header">
        <div className="ns-brand"><span className="ns-logo" aria-hidden="true"><FlaskConical size={18} /></span><div><h2 className="ns-title">Nucleophilic Substitution</h2><p className="ns-subtitle">Reactions &amp; Mechanisms</p></div></div>
        <nav className="ns-tabs" role="tablist" aria-label="Mechanism" data-testid="tabs">
          {TABS.map((t) => (<button key={t.id} type="button" role="tab" aria-selected={tab === t.id} tabIndex={tab === t.id ? 0 : -1} className={"ns-tab" + (tab === t.id ? " is-on" : "")} data-testid={`tab-${t.id}`} onClick={() => { setTab(t.id); setPop(null); }}
            onKeyDown={(e) => { if (e.key === "ArrowRight" || e.key === "ArrowLeft") { e.preventDefault(); const i = TABS.findIndex((x) => x.id === t.id); const n = TABS[(i + (e.key === "ArrowRight" ? 1 : TABS.length - 1)) % TABS.length]; setTab(n.id); requestAnimationFrame(() => document.querySelector(`[data-testid="tab-${n.id}"]`)?.focus()); } }}>{t.label}</button>))}
        </nav>
        <div className="ns-actions">
          <Btn icon={HelpCircle} onClick={() => setPop(pop === "help" ? null : "help")} on={pop === "help"} testId="help" label="Help">Help</Btn>
          <Btn icon={present ? X : Presentation} onClick={() => setPresent(!present)} on={present} testId="present" label={present ? "Exit presentation mode" : "Presentation mode"}>{present ? "Exit" : "Present"}</Btn>
          <SimulationActions targetRef={frameRef} simulationId={simulationId} iconOnly />
        </div>
        {(pop === "help" || pop === "info") && <Popover title={pop === "help" ? "How to use this simulation" : "About this model"} onClose={() => setPop(null)} testId={`${pop}-popover`}><ul>{help.map((t) => <li key={t}>{t}</li>)}</ul></Popover>}
      </header>
      {!present && (
        <div className="ns-toolbar" data-testid="toolbar">
          {ctl && (<label className="ns-select"><span>Example</span><select value={exId} onChange={(e) => pickExample(e.target.value)} data-testid="example" aria-label="Reaction example">{tab === "sn2" ? (<><optgroup label="Reactions">{SN2_EXAMPLES.map((e) => <option key={e.id} value={e.id}>{e.label}</option>)}</optgroup><optgroup label="Steric hindrance series">{STERIC_EXAMPLES.map((e) => <option key={e.id} value={e.id}>{e.label}</option>)}</optgroup>{exId.startsWith("custom|") && <option value={exId}>Custom (from Conditions)</option>}</>) : (<>{EXAMPLES[tab].map((e) => <option key={e.id} value={e.id}>{e.label}</option>)}{exId.startsWith("custom|") && <option value={exId}>Custom (from Conditions)</option>}</>)}</select></label>)}
          {ctl && <Seg value={mode} onChange={setMode} toggleOff label="Interaction mode" testId="mode" options={[{ id: "interact", label: "Interact" }, { id: "steps", label: "Mechanism Steps" }]} />}
          {ctl && <Btn icon={BookOpenCheck} onClick={() => setDrawer(!drawer)} on={drawer} testId="mechanism" label="Mechanism: show how to write it, step by step">Mechanism</Btn>}
          <span className="ns-spacer" />
          {tab !== "compare" && (<div className="ns-menuwrap"><Btn icon={FlaskConical} onClick={() => setPop(pop === "cond" ? null : "cond")} on={pop === "cond"} testId="conditions" label="Reaction conditions">Conditions</Btn>
            {pop === "cond" && (() => { const adv = adviceFor({ mech: tab, subId: cond.sub, nuc: cond.nuc, solvent: cond.solvent, temp: cond.temp }); const Sel = ({ id, label, value, items }) => (<label className="ns-condrow"><span>{label}</span><select value={value} onChange={(e) => applyCond({ [id]: e.target.value })} data-testid={`cond-${id}`} aria-label={label}>{items.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>);
              return (<Popover title="Reaction conditions" onClose={() => setPop(null)} testId="cond-menu" className="ns-condmenu">
                <Sel id="sub" label="Substrate" value={cond.sub} items={SUBSTRATES.map((s) => [s.id, s.label])} /><Sel id="nuc" label="Nucleophile" value={cond.nuc} items={NUC_IDS.map((n) => [n, NUCLEOPHILES[n].name])} /><Sel id="lg" label="Leaving group" value={cond.lg} items={LG_IDS.map((l) => [l, LEAVING_GROUPS[l].name])} />
                <Sel id="solvent" label="Solvent" value={cond.solvent} items={SOLVENTS.map((s) => [s.id, `${s.label} (polar ${s.cls})`])} /><Sel id="temp" label="Temperature (qualitative)" value={cond.temp} items={TEMPS.map((t) => [t.id, t.label])} />
                {condMsg && <p className="ns-unsupported" role="status" data-testid="cond-msg">{condMsg}</p>}
                <ul className="ns-advice" data-testid="cond-advice">{adv.notes.map((n) => <li key={n}>{n}</li>)}</ul>
                <Toggle checked={viewState.solvation} onChange={(v) => setView({ solvation: v, solventCls: SOLVENTS.find((x) => x.id === cond.solvent).cls })} testId="opt-solvation">Show solvation{SOLVENTS.find((x) => x.id === cond.solvent).cls === "aprotic" ? " (a polar aprotic solvent does not hydrogen-bond to the anion, so no shell is drawn)" : " (water-like molecules hydrogen-bonded to the anion)"}</Toggle>
                <p className="ns-fine">Solvent and temperature are explained in words only; they do not change the geometry and no values are given.</p></Popover>); })()}</div>)}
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
      <main className="ns-main">
        {tab === "compare" && <CompareTab getCtl={getCtl} reduced={reduced} view={view} present={present} ids={{ sn1: exSn1, sn2: exSn2 }} setIds={(v) => { if (v.sn1 !== exSn1) setExSn1(v.sn1); if (v.sn2 !== exSn2) setExSn2(v.sn2); }} />}
        {ctl && <Workspace key={exId} ctl={ctl} view={view} stageApi={apiRef} reduced={reduced} mode={mode} present={present} onViewChange={setView} onAtom={(id) => ctl.set({ lastPick: id })} drawer={drawer ? <MechanismDrawer ctl={ctl} onClose={() => setDrawer(false)} /> : null} />}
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
