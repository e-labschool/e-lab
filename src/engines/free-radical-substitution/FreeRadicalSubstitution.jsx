import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BookOpen, FlaskConical, HelpCircle, Info, Presentation, Settings2, X as XIcon } from "lucide-react";
import InteractiveFrame from "../../components/interactive-shell/InteractiveFrame.jsx";
import SimulationActions from "../../components/interactive-shell/SimulationActions.jsx";
import { useSimulationPresentation } from "../../components/interactive-shell/SimulationPresentation.js";
import { useSimulationSessionState } from "../../components/interactive-shell/simulationSession.js";
import "../../components/simulation/SimulationDashboard.css";
import useReducedMotion from "../shared-3d/useReducedMotion.js";
import { useElementSize, useIsDark, layoutClass } from "../mole-lab/ui/hooks.js";
import { stepClock } from "./lib/clock.js";
import { Scene } from "./lib/scene.js";
import { buildStage, blank, STAGES } from "./lib/presets.js";
import { SUBSTRATES, SERIES, getSubstrate, exampleLabel } from "./data/examples.js";
import { HALOGENS } from "./data/chemdata.js";
import { HELP, MORE_INFO, MODEL_NOTE } from "./data/text.js";
import { Btn, Popover, Toggle } from "./ui/parts.jsx";
import Workspace from "./ui/Workspace.jsx";
import FissionWorkspace from "./ui/FissionWorkspace.jsx";
import { FISSION_MOLECULES } from "./lib/presets.js";
import { Seg } from "./ui/parts.jsx";
import Selectivity from "./ui/Selectivity.jsx";
import { template } from "./lib/molecules.js";
import { electronMarkers } from "./lib/electrons.js";
import { hydrogenEnvironments } from "./lib/hydrogens.js";
import "./FreeRadicalSubstitution.css";

// FREE RADICAL SUBSTITUTION -- Reactions & Mechanisms.  Two tabs: Bond Fission | Free Radical Substitution.  The chemistry, the geometry and the drag maths live in ./lib
// (pure, tested); this file only presents them.  No curriculum labels appear anywhere in the UI (checked by the tests).
const TABS = [{ id: "fission", label: "Bond Fission" }, { id: "frs", label: "Free Radical Substitution" }];
const DEFAULT_VIEW = { space: false, electrons: false, arrows: false, labels: true, charges: true, orbitals: false, orbOpacity: 0.45, tsMark: true, bondE: true, mode: "move", depth: false, reduced: false, locked: false };
const MODES = [{ id: "learn", label: "Learn" }, { id: "explore", label: "Explore" }];
const hasCH = (smiles) => envsOf2(smiles).length > 0;
const envsOf2 = (smiles) => { try { return envsOfSmiles(smiles); } catch { return []; } };
const envsOfSmiles = (smiles, X = "Cl") => hydrogenEnvironments(template(smiles).graph, X);

function Shell({ config }) {
  const { frameRef, simulationId, isViewport } = useSimulationPresentation(); const rootRef = useRef(null); const size = useElementSize(rootRef); const layout = layoutClass(size.width); const reduced = useReducedMotion(); const dark = useIsDark();
  const [tab, setTab] = useSimulationSessionState("tab", TABS.some((t) => t.id === config?.tab) ? config.tab : "frs", (v) => TABS.some((t) => t.id === v));
  const [stage, setStage] = useSimulationSessionState("stage", "initiation", (v) => STAGES.some((s) => s.id === v));
  const [substrate, setSubstrate] = useSimulationSessionState("substrate", "methane", (v) => SUBSTRATES.some((s) => s.id === v));
  const [X, setX] = useSimulationSessionState("halogen", "Cl", (v) => !!HALOGENS[v]);
  const [mode, setMode] = useSimulationSessionState("mode", config?.mode === "learn" || config?.start ? "learn" : "explore", (v) => MODES.some((m) => m.id === v));
  const [mech, setMech] = useState(false); const [fine, setFine] = useState(false); const [trayOpen, setTrayOpen] = useState(true); const [fisEl, setFisEl] = useState(true);
  const [envKey, setEnvKey] = useState(null); const [series, setSeries] = useState(0); const [fmode, setFmode] = useState("homolytic"); const [molecule, setMolecule] = useState({ homolytic: "Cl2", heterolytic: "HCl", second: "HCl" });
  const [pop, setPop] = useState(null); const [present, setPresent] = useState(false); const [panel, setPanel] = useState({ selectivity: false, energy: false }); const [viewState, setViewState] = useState(DEFAULT_VIEW); const [, bump] = useState(0);
  const view = useRef(DEFAULT_VIEW); view.current = { ...view.current, ...viewState, electrons: tab === "fission" ? fisEl : viewState.electrons, mode: view.current.mode, depth: view.current.depth, locked: view.current.locked };
  const frs = useRef(null); const fis = useRef(null); if (!frs.current) frs.current = new Scene(); if (!fis.current) fis.current = new Scene();
  const apiRef = useRef(null); const sub = getSubstrate(substrate); const smiles = series > 0 ? SERIES(X)[series].smiles : sub.smiles; const noCH = !hasCH(smiles);
  const envs = useMemo(() => (noCH ? [] : envsOfSmiles(smiles, X)), [smiles, X, noCH]); const env = envs.find((e) => e.key === envKey) ?? envs[0]; const key = env?.key ?? null;
  const opts = { smiles, X, envKey: key }; const scene = frs.current;
  const label = series > 0 ? `${SERIES(X)[series].name} + ${HALOGENS[X].name}` : exampleLabel(substrate, X);
  const build = useCallback((st = stage) => { blank(scene, st); }, [scene, stage]); // the canvas is BLANK on every stage and tab: species come only from the tray (Explore) or from one reaction button (Learn)
  const built = useRef(""); const sig = `${smiles}|${X}|${key}`;
  useEffect(() => { if (built.current !== sig) { built.current = sig; build(); } }, [sig, build]);
  const onStage = (st) => { setStage(st); blank(scene, st); bump((n) => n + 1); }; // each stage starts clean (a jump never leaves earlier clutter in view); Continue Chain is what keeps products and radicals
  useEffect(() => { globalThis.__FRS_TEST = { markers: (which) => electronMarkers(which === "fission" ? fis.current : scene), scene: () => scene, fission: () => fis.current, api: () => apiRef.current, advance: (ms) => stepClock(ms), state: () => ({ tab, mode, mech, fine, trayOpen, stage, substrate, X, series, envKey: key, present, layout, pop, panel, view: { ...viewState } }), setTab, setMode, setMech, setStage: onStage, setSubstrate, setX, setSeries, setEnv: setEnvKey, setView: (v) => setViewState((s) => ({ ...s, ...v })), rebuild: () => build() }; return () => { delete globalThis.__FRS_TEST; }; });
  useEffect(() => { if (!present) return undefined; const esc = (e) => { if (e.key === "Escape") setPresent(false); }; document.addEventListener("keydown", esc, true); return () => document.removeEventListener("keydown", esc, true); }, [present]);
  const setView = (patch) => setViewState((s) => ({ ...s, ...patch })); const flip = (k) => setPanel((p) => ({ ...p, [k]: !p[k] }));
  const helpList = pop === "help" ? HELP.common.concat(tab === "fission" ? HELP.fission : HELP.frs) : null;
  const bondSel = (m, value, onChange, tid, lab) => (<label className="fr-select"><span>{lab}</span><select value={value} onChange={(e) => onChange(e.target.value)} data-testid={tid} aria-label={`Choose the ${lab.toLowerCase()} to break`}>{FISSION_MOLECULES[m].map((x) => <option key={x.key} value={x.key}>{x.label}</option>)}</select></label>);
  const pickSub = (id) => { setSeries(0); setEnvKey(null); setSubstrate(id); };
  return (
    <div ref={rootRef} className="fr-root elab-sim" data-testid="free-radical-substitution" data-layout={layout} data-theme={dark ? "dark" : "light"} data-viewport={isViewport ? "1" : "0"} data-presenting={present ? "1" : "0"} data-tab={tab}>
      <header className="fr-header">
        <div className="fr-brand"><span className="fr-logo" aria-hidden="true"><FlaskConical size={18} /></span><div><h2 className="fr-title">Free Radical Substitution</h2><p className="fr-subtitle">Reactions &amp; Mechanisms</p></div></div>
        <nav className="fr-tabs" role="tablist" aria-label="Topic" data-testid="tabs">
          {TABS.map((t) => (<button key={t.id} type="button" role="tab" aria-selected={tab === t.id} tabIndex={tab === t.id ? 0 : -1} className={"fr-tab" + (tab === t.id ? " is-on" : "")} data-testid={`tab-${t.id}`} onClick={() => { setTab(t.id); setPop(null); }}
            onKeyDown={(e) => { if (e.key === "ArrowRight" || e.key === "ArrowLeft") { e.preventDefault(); const i = TABS.findIndex((x) => x.id === t.id); setTab(TABS[(i + 1) % TABS.length].id); } }}>{t.label}</button>))}
        </nav>
        <Seg value={mode} onChange={(v) => { setMode(v); setPop(null); }} label="How to use this simulation" testId="fr-mode" options={MODES} />
        <div className="fr-actions">
          <div className="fr-menuwrap">
            <Btn icon={Settings2} onClick={() => setPop(pop === "options" ? null : "options")} on={pop === "options"} testId="options" label="Options">Options</Btn>
            {pop === "options" && (
              <Popover title="Options" onClose={() => setPop(null)} testId="options-menu" className="fr-optmenu">
                <fieldset><legend>View</legend>
                  <Toggle checked={viewState.space} onChange={(v) => setView({ space: v })} testId="opt-space">Space-filling</Toggle>
                  <Toggle checked={viewState.labels} onChange={(v) => setView({ labels: v })} testId="opt-labels">Atom labels</Toggle>
                  <Toggle checked={viewState.charges} onChange={(v) => setView({ charges: v })} testId="opt-charges">Charges and radical dots</Toggle>
                  {tab === "frs" && <Toggle checked={viewState.tsMark} onChange={(v) => setView({ tsMark: v })} testId="opt-ts">Mark the transition state ‡</Toggle>}
                </fieldset>
                <fieldset><legend>Electrons</legend>
                  <Toggle checked={viewState.bondE} onChange={(v) => setView({ bondE: v })} testId="opt-bond-electrons">Bond electrons: the two electrons of a bond that breaks or forms</Toggle>
                  <Toggle checked={tab === "fission" ? fisEl : viewState.electrons} onChange={(v) => (tab === "fission" ? setFisEl(v) : setView({ electrons: v }))} testId="opt-electrons">All electrons (bonding pairs, lone pairs, radical electrons)</Toggle>
                  <Toggle checked={viewState.arrows} onChange={(v) => setView({ arrows: v })} testId="opt-arrows">Curly arrows (fishhook = one electron)</Toggle>
                  <Toggle checked={viewState.orbitals} onChange={(v) => setView({ orbitals: v })} testId="opt-orbitals">Orbitals (qualitative sketch)</Toggle>
                </fieldset>
                <fieldset><legend>More</legend><div className="fr-row"><Btn icon={Info} onClick={() => setPop("info")} testId="info" label="More information">About this model</Btn></div></fieldset>
              </Popover>)}
          </div>
          <Btn icon={HelpCircle} onClick={() => setPop(pop === "help" ? null : "help")} on={pop === "help"} testId="help" label="Help">Help</Btn>
          <Btn icon={present ? XIcon : Presentation} onClick={() => setPresent(!present)} on={present} testId="present" label={present ? "Exit presentation mode" : "Presentation mode"}>{present ? "Exit" : "Present"}</Btn>
          {present && <Btn icon={BookOpen} on={mech} disabled={!( true )} onClick={() => setMech(m => !m)} testId="mechanism" label="Toggle the mechanism diagram">Mechanism</Btn>}
          <SimulationActions targetRef={frameRef} simulationId={simulationId} iconOnly />
        </div>
        {(pop === "help" || pop === "info") && (<Popover title={pop === "help" ? "How to use this simulation" : "About this model"} onClose={() => setPop(null)} testId={`${pop}-popover`}>
          {pop === "help" ? <ul>{helpList.map((t) => <li key={t}>{t}</li>)}</ul> : (<><p>{MODEL_NOTE}</p>{MORE_INFO.map((m) => (<section key={m.h}><h4>{m.h}</h4><p>{m.p}</p></section>))}</>)}</Popover>)}
      </header>
      {!present && (
        <div className="fr-toolbar" data-testid="toolbar">
          {tab === "fission" && (<>
            {mode !== "learn" && <Seg value={fmode} onChange={setFmode} label="Type of bond fission" testId="fr-fmode" options={[{ id: "homolytic", label: "Homolytic" }, { id: "heterolytic", label: "Heterolytic" }]} />}
            {mode === "learn" ? (<>{bondSel("homolytic", molecule.homolytic, (v) => setMolecule({ ...molecule, homolytic: v }), "fr-mol-h", "Homolytic bond")}{bondSel("heterolytic", molecule.second, (v) => setMolecule({ ...molecule, second: v }), "fr-mol-het", "Heterolytic bond")}</>) : null}
          </>)}
          {tab === "frs" && (<>
            <label className="fr-select"><span>Alkane</span><select value={substrate} onChange={(e) => pickSub(e.target.value)} data-testid="substrate" aria-label="Alkane">{SUBSTRATES.map((s) => <option key={s.id} value={s.id}>{s.label} ({s.formula})</option>)}</select></label>
            <label className="fr-select"><span>Halogen</span><select value={X} onChange={(e) => { setX(e.target.value); setEnvKey(null); }} data-testid="halogen" aria-label="Halogen">{Object.keys(HALOGENS).map((h) => <option key={h} value={h}>{HALOGENS[h].name} ({HALOGENS[h].molecule})</option>)}</select></label>
            {envs.length > 1 && (<label className="fr-select"><span>Hydrogen to replace</span><select value={key ?? ""} onChange={(e) => setEnvKey(e.target.value)} data-testid="env" aria-label="Which kind of hydrogen is replaced">{envs.map((e) => <option key={e.key} value={e.key}>{e.label} ({e.count} H) → {e.productName}</option>)}</select></label>)}
            {substrate === "methane" && (<div className="fr-seriesbar" role="group" aria-label="Further substitution: the product can react again" data-testid="series">
              {SERIES(X).map((s) => (<button key={s.n} type="button" className={"fr-chip-btn" + (series === s.n ? " is-on" : "")} aria-pressed={series === s.n} data-testid={`series-${s.n}`} onClick={() => { setSeries(series === s.n ? 0 : s.n); setEnvKey(null); }} title={s.name}>{s.formula}</button>))}</div>)}
          </>)}
          <span className="fr-spacer" />
          {tab === "frs" && <Btn on={panel.selectivity} onClick={() => flip("selectivity")} testId="opt-selectivity" label="Which hydrogen is replaced: classification and product shares" disabled={envs.length === 0}>Selectivity</Btn>}
          {tab === "frs" && <Btn on={panel.energy} onClick={() => flip("energy")} testId="opt-energy" label="Energy profile (qualitative)">Energy profile</Btn>}
          <Btn icon={BookOpen} on={mech} onClick={() => setMech((m) => !m)} testId="mechanism" label="Mechanism: show the 2D mechanism with electron arrows" className="fr-big">Mechanism</Btn>
        </div>)}
      <main className="fr-main">
        {tab === "fission" && <FissionWorkspace key="fission" scene={fis.current} view={view} apiRef={apiRef} reduced={reduced} fmode={fmode} molecule={molecule} present={present} mode={mode} onExplore={() => { setMode("explore"); setPop(null); }} mech={mech} onMech={() => setMech(false)} fine={fine} onFine={() => setFine((v) => !v)} trayOpen={trayOpen} onTray={() => setTrayOpen((v) => !v)} />}
        {tab === "frs" && (<Workspace key="frs" startStage={config?.start} scene={scene} view={view} apiRef={apiRef} reduced={reduced} stage={stage} X={X} opts={opts} substrateLabel={label} mode={mode} onStage={onStage} onExplore={() => { setMode("explore"); setPop(null); }} onBlank={() => blank(scene, stage)}
          present={present} energy={panel.energy} onEnergy={(v) => setPanel((p) => ({ ...p, energy: v }))} mech={mech} onMech={() => setMech(false)} fine={fine} onFine={() => setFine((v) => !v)} trayOpen={trayOpen} onTray={() => setTrayOpen((v) => !v)}
          panels={panel.selectivity && !present && envs.length > 0 ? <Selectivity substrateId={substrate} smiles={smiles} X={X} envKey={key} onPick={(k) => setEnvKey(k)} onClose={() => setPanel((p) => ({ ...p, selectivity: false }))} /> : null}>
          {noCH && <p className="fr-unsupported" role="status" data-testid="fr-noch">{label}: this molecule has no C–H bond, so a halogen radical has nothing to abstract: the series stops here. The molecule and the radical can still be moved, but no reaction is offered.</p>}
        </Workspace>)}
      </main>
    </div>);
}

// Registered under the id "free-radical-substitution"; the title MUST equal the catalogue label (InteractiveFrame resolves "Open in New Tab" from it).
export default function FreeRadicalSubstitution({ compact = false, standalone = false, config = null }) {
  return (
    <InteractiveFrame title="Free Radical Substitution — Reactions & Mechanisms" subtitle="Break bonds, drag radicals and follow the chain" compact={compact} standalone={standalone} dashboard>
      <Shell config={config} />
    </InteractiveFrame>);
}
