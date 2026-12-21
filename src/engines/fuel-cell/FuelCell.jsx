import { CellFocus, CellLens, CellReadout, ChargePath, lensReveal } from "../electrochem-shared/CellTeaching.jsx";
import { useEffect, useMemo, useReducer, useRef, useState } from "react";
import { Fuel } from "lucide-react";
import InteractiveFrame from "../../components/interactive-shell/InteractiveFrame.jsx";
import SimulationActions from "../../components/interactive-shell/SimulationActions.jsx";
import { useSimulationPresentation } from "../../components/interactive-shell/SimulationPresentation.js";
import { ModeSwitch, NextBar } from "../shared-learn-explore/index.js";
import { Chips, Slider, EqBox, Bar, PredictBar, Electrons, Stream, Drift, Tag, Lamp, IonKey, useEcEnv, useTicker } from "../electrochem-shared/ui.jsx";
import { FUEL_TYPES, fuelById, standardE, maxEfficiency, equations, output, createState, tick } from "./model.js";

// FUEL CELLS -- reactants are supplied continuously, so the cell never runs flat while they flow.  See docs/ELECTROCHEMISTRY_SIMS.md.
const reduce = (s, a) => {
  switch (a.type) {
    case "patch": return { ...s, ...a.patch };
    case "type": return { ...s, id: a.id, water: 0, tank:1, t:0 };
    case "tick": return tick(s, a.dt);
    case "reset": return { ...createState(), id: s.id };
    default: return s;
  }
};
const FUEL_COL = { "H₂": "#3b82f6", "CH₃OH": "#a855f7" };

function learnSteps(t, e) {
  const on = { fuelOn: true, o2On: true, loadOn: true, fuelFlow: 70, o2Flow: 70, tank:1 };
  const off = { ...on, loadOn: false, water:0, t:0, tank:1 };
  return [
    { title: "The parts", cap: `Two electrodes either side of ${t.electrolyte}. Fuel goes to the anode and oxygen to the cathode. Predict where the electrons will go.`, patch: off, reveal: {} },
    { title: "Fuel and oxygen in", cap: `${t.fuel} is fed to the anode and O₂ (from air) to the cathode. Unlike a battery, they are supplied continuously from outside.`, patch: off, reveal: { gases: true } },
    { title: "Oxidation at the anode", cap: `${e.anode}. The fuel gives up electrons at the anode (negative).`, patch: on, reveal: { gases: true, anode: true } },
    { title: "Ions cross, electrons cannot", cap: `${t.carrier} ions pass through the ${t.electrolyte}. The electrolyte blocks electrons, so they must go round the wire.`, patch: on, reveal: { gases: true, anode: true, ions: true, flow: true } },
    { title: "Reduction at the cathode", cap: `${e.cathode}. ${t.water === "cathode" ? "Water forms at the cathode." : "Water forms at the anode, where the ions arrive."}`, patch: on, reveal: { gases: true, anode: true, cathode: true, ions: true, flow: true } },
    { title: "The cell voltage", cap: t.dG == null ? `About 1 V at its working temperature (${t.temp}).` : `E⦵cell = −ΔG⦵ ÷ (nF) = ${standardE(t).toFixed(2)} V. Maximum efficiency = ΔG⦵ ÷ ΔH⦵ = ${maxEfficiency(t)}%.`, patch: on, reveal: { gases: true, anode: true, cathode: true, ions: true, flow: true, calc: true } },
    { title: "Cut the oxygen", cap: "With no O₂ there is nothing to reduce at the cathode, so no electrons can flow and the lamp goes out, even though fuel is still arriving.", patch: { ...on, o2On: false }, reveal: { gases: true, anode: true, cathode: true, ions: true, flow: true, calc: true } },
  ];
}
const ALL = { gases: true, anode: true, cathode: true, ions: true, flow: true, calc: true, compare: true };

function Stage({ s, t, env, rev, out }) {
  const { reduced } = env; const level = out.level; const run = out.current > 0;
  const e = equations(t); const fuelCol = FUEL_COL[t.fuel] ?? "#3b82f6"; const ion = t.ions[0];
  const nFuel = s.fuelOn && s.tank>0 && s.fuelFlow>0 ? Math.max(1, Math.round((s.fuelFlow / 100) * 6)) : 0; const nO2 = s.o2On && s.o2Flow>0 ? Math.max(1, Math.round((s.o2Flow / 100) * 6)) : 0;
  const right = t.dir === "toCathode"; const waterAtCathode = t.water === "cathode";
  const dur = 4.2 - 2.6 * level;
  const lampLevel = out.lit ? Math.min(1, 0.25 + level * 0.9) : 0;
  return (
    <svg className="ec-svg" viewBox="20 14 760 512" role="img" aria-label={`${t.name} fuel cell. ${run ? "Running: the lamp is lit." : "Not running: the lamp is off."} ${t.fuel} enters the anode and oxygen the cathode.`} data-testid="stage-fuel">
      <rect className="ec-bench" x="40" y="470" width="720" height="14" rx="7" />
      {/* chambers */}
      <rect x="150" y="200" width="180" height="250" rx="10" fill="#dbeafe" stroke="#64748b" strokeWidth="4" opacity="0.9" />
      <rect x="470" y="200" width="180" height="250" rx="10" fill="#fee2e2" stroke="#64748b" strokeWidth="4" opacity="0.9" />
      <rect x="350" y="200" width="100" height="250" fill="#fde68a" stroke="#b45309" strokeWidth="2" data-testid="membrane" /><text className="ec-lbl--s" x="400" y="466" textAnchor="middle">{t.id === "sofc" ? "ceramic" : t.id === "h2-alk" ? "KOH(aq)" : "membrane"}</text>
      <rect x="330" y="200" width="20" height="250" fill="#334155" /><rect x="450" y="200" width="20" height="250" fill="#334155" />
      <text className="ec-lbl--s ec13-on-liquid" x="240" y="222" textAnchor="middle">ANODE chamber</text><text className="ec-lbl--s ec13-on-liquid" x="560" y="222" textAnchor="middle">CATHODE chamber</text>
      <text className="ec-lbl--s ec13-on-liquid" x="400" y="222" textAnchor="middle">{t.id === "sofc" ? "O²⁻ conductor" : t.id === "h2-alk" ? "OH⁻ conductor" : "H⁺ conductor"}</text>
      {/* pipes in */}
      <rect x="60" y="262" width="92" height="28" fill="#60a5fa" stroke="#1d4ed8" strokeWidth="2" rx="4" /><rect x="648" y="262" width="92" height="28" fill="#f87171" stroke="#b91c1c" strokeWidth="2" rx="4" />
      <text className="ec-lbl" x="100" y="252" textAnchor="middle">{t.fuel}{t.co2 ? " + H₂O" : ""} in</text><text className="ec-lbl" x="700" y="252" textAnchor="middle">O₂{t.id==="h2-alk" ? " + H₂O" : ""} in</text>
      <path d="M70 276 h58 m-10 -8 l10 8 l-10 8" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" opacity={nFuel && rev.gases ? 1 : 0.2} /><path d="M730 276 h-58 m10 -8 l-10 8 l10 8" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" opacity={nO2 && rev.gases ? 1 : 0.2} />
      {!nFuel && <text className="ec-lbl--s" x="100" y="312" textAnchor="middle" fill="#b91c1c">supply OFF</text>}{!nO2 && <text className="ec-lbl--s" x="700" y="312" textAnchor="middle">supply OFF</text>}
      {/* pipes out */}
      <rect x="648" y="400" width="92" height="26" fill="#bae6fd" stroke="#0369a1" strokeWidth="2" rx="4" /><text className="ec-lbl" x="700" y="440" textAnchor="middle">{waterAtCathode ? (t.co2 ? "H₂O out" : "H₂O out") : "unused O₂"}</text>
      <rect x="60" y="400" width="92" height="26" fill="#bae6fd" stroke="#0369a1" strokeWidth="2" rx="4" /><text className="ec-lbl" x="100" y="440" textAnchor="middle">{t.co2 ? "CO₂ out" : waterAtCathode ? "unused fuel" : "H₂O out"}</text>
      {/* tank */}
      <g aria-hidden="true"><rect x="62" y="150" width="60" height="84" rx="14" fill="#e2e8f0" stroke="#64748b" strokeWidth="3" /><rect x="68" y={226 - 70 * s.tank} width="48" height={70 * s.tank} rx="8" fill={fuelCol} opacity="0.85" /><text className="ec-lbl--s" x="92" y="144" textAnchor="middle">{t.fuel} tank</text></g>
      {/* gases */}
      {rev.gases && <>
        <Drift x={156} y={236} w={168} h={206} n={nFuel} color={fuelCol} label={t.fuel} seed={2} r={11} reduced={reduced} still={!s.fuelOn} />
        <Drift x={476} y={236} w={168} h={206} n={nO2} color="#ef4444" label="O₂" seed={5} r={11} reduced={reduced} still={!s.o2On} />
        {run && (rev.products ?? rev.cathode) && (waterAtCathode ? <Drift x={476} y={330} w={168} h={110} n={2} color="#38bdf8" label="H₂O" seed={9} r={8} reduced={reduced} /> : <Drift x={156} y={330} w={168} h={110} n={2} color="#38bdf8" label="H₂O" seed={9} r={8} reduced={reduced} />)}
        {run && (rev.products ?? rev.anode) && t.co2 && <Drift x={156} y={300} w={168} h={120} n={2} color="#94a3b8" label="CO₂" seed={11} r={9} reduced={reduced} />}</>}
      {/* ions across the electrolyte */}
      {rev.ions && run && [300, 340, 390].map((y, i) => (<ChargePath key={y} d={right ? `M356 ${y} H444` : `M444 ${y} H356`} on dir={1} n={2} dur={dur} color={ion.c} reduced={reduced} r={8} />))}
      {rev.ions && <text className="ec-lbl ec13-on-liquid" x="400" y="274" textAnchor="middle" fill="#7c2d12">{t.carrier} {right ? "→" : "←"}</text>}
      {/* tags */}
      <Tag x={240} y={504} kind="ox" text="Anode (−) oxidation" w={190} /><Tag x={560} y={504} kind="re" text="Cathode (+) reduction" w={200} />
      {rev.anode && <text className="ec-lbl--s ec13-on-liquid" x="240" y="244" textAnchor="middle" data-testid="anode-eq">{e.anode.length > 30 ? "" : e.anode}</text>}
      {/* circuit */}
      <path className="ec-wire" d="M340 200 V110 H358" /><path className="ec-wire" d="M442 200 V110 H460" /><path className="ec-wire" d="M358 110 H442" opacity={s.loadOn ? 0 : 0.35} strokeDasharray="4 8" />
      {s.loadOn && <><path className="ec-wire" d="M340 110 H372" /><path className="ec-wire" d="M428 110 H460 V200" /></>}
      {!s.loadOn && <path className="ec-wire" d="M460 110 V200" />}
      <Lamp x={400} y={108} level={s.loadOn ? lampLevel : 0} label={s.loadOn ? "Lamp" : "Lamp (disconnected)"} />
      <ChargePath electron d="M340 200 V110 H460 V200" on={run && rev.flow} dir={1} n={7} dur={dur} reduced={reduced} />
      <text className="ec-lbl--s" x="334" y="150" textAnchor="end">e⁻</text><text className="ec-lbl--s" x="466" y="150">e⁻</text>
      <text className="ec-lbl--s" x="400" y="40" textAnchor="middle">{run ? "Running: electrons flow through the lamp" : out.reason + " · no current"}</text>
    </svg>);
}

function Shell() {
  const { frameRef, simulationId, isViewport } = useSimulationPresentation();
  const env = useEcEnv();
  const [s, dispatch] = useReducer(reduce, undefined, createState);
  const sRef = useRef(s); sRef.current = s;
  const [mode, setMode] = useState("explore"); const [step, setStep] = useState(-1); const [predict, setPredict] = useState(false);
  const [focus, setFocus] = useState(false); const [lens,setLens] = useState("all");
  const out = output(s);
  useEffect(() => { const h = { getState: () => sRef.current, dispatch, setMode, setStep }; globalThis.__EC_FUEL = h; return () => { if (globalThis.__EC_FUEL === h) delete globalThis.__EC_FUEL; }; }, []);
  useTicker(out.current > 0, (dt) => dispatch({ type: "tick", dt }));
  const t = fuelById(s.id); const eq = useMemo(() => equations(t), [t]);
  const steps = useMemo(() => (mode === "learn" ? learnSteps(t, eq) : []), [mode, t, eq]);
  const rev = mode === "explore" ? ALL : (steps[step]?.reveal ?? {});
  const visual = lensReveal(rev,lens,mode);
  useEffect(() => { setStep(-1); setPredict(false); }, [s.id, mode]);
  const applyStep = (i) => { setStep(i); const p = steps[i]?.patch; if (p) dispatch({ type: "patch", patch: p }); };
  const changeMode = (m) => { setMode(m); setStep(-1); if (m === "learn") dispatch({ type: "patch", patch: { loadOn: false, fuelOn: true, o2On: true, water:0, t:0, tank:1 } }); };
  const set = (patch) => dispatch({ type: "patch", patch });
  const E = standardE(t); const eff = maxEfficiency(t);
  const answer = `With no O₂ there is nothing to reduce at the cathode, so no electrons can flow and the lamp goes out. With no ${t.fuel} there is nothing to oxidise at the anode, so the result is the same. A fuel cell works only while BOTH are supplied, and it never "runs flat" while they are.`;

  return (
    <div ref={env.rootRef} className="ec-root elab-sim" data-ec13="true" data-focus={focus ? "1" : "0"} data-testid="fuel-cell" data-layout={env.layout} data-theme={env.dark ? "dark" : "light"} data-viewport={isViewport ? "1" : "0"} data-type={s.id} data-lit={out.lit ? "1" : "0"}>
      <header className="ec-header">
        <div className="ec-brand"><span className="ec-logo" aria-hidden="true"><Fuel size={19} /></span>
          <div><h2 className="ec-title">Fuel Cells — Hydrogen, Methanol &amp; Solid Oxide</h2><p className="ec-sub">A voltaic cell fed continuously with fuel and oxygen. Cut a supply and watch the lamp.</p></div></div>
        <div className="ec-actions"><CellFocus focus={focus} setFocus={setFocus} /><ModeSwitch mode={mode} onChange={changeMode} testId="ec-mode" /><SimulationActions targetRef={frameRef} simulationId={simulationId} iconOnly /></div>
      </header>

      <main className="ec-body">
        <div className="ec-col ec-left">
          <section className="ec-card"><h3 className="ec-h">Choose a fuel cell</h3>
            <Chips items={FUEL_TYPES.map((x) => ({ id: x.id, label: x.name, sub: x.use }))} value={s.id} onPick={(id) => dispatch({ type: "type", id })} label="Fuel cell type" wide /></section>
          <section className="ec-card"><h3 className="ec-h">Supplies</h3>
            <label className="ec-check"><input type="checkbox" checked={s.fuelOn} onChange={(e) => set({ fuelOn: e.target.checked })} data-testid="fuel-on" /> {t.fuel} supply on</label>
            <Slider label={`${t.fuel} supply (relative)`} value={s.fuelFlow} min={0} max={100} step={5} onChange={(v) => set({ fuelFlow: v })} text={`${s.fuelFlow}%`} testId="fuel-flow" />
            <label className="ec-check"><input type="checkbox" checked={s.o2On} onChange={(e) => set({ o2On: e.target.checked })} data-testid="o2-on" /> Oxygen (air) supply on</label>
            <Slider label="O₂ supply (relative)" value={s.o2Flow} min={0} max={100} step={5} onChange={(v) => set({ o2Flow: v })} text={`${s.o2Flow}%`} testId="o2-flow" />
            <label className="ec-check"><input type="checkbox" checked={s.loadOn} onChange={(e) => set({ loadOn: e.target.checked })} data-testid="load-on" /> Lamp connected</label></section>
          <IonKey items={[{ c: FUEL_COL[t.fuel] ?? "#3b82f6", label: t.fuel }, { c: "#ef4444", label: "O₂" }, { c: t.ions[0].c, label: `${t.carrier} (crosses over)` }, { c: "#38bdf8", label: "H₂O" }, ...(t.co2 ? [{ c: "#94a3b8", label: "CO₂" }] : []), { c: "#f97316", label: "electrons (e⁻)" }]} />
          <section className="ec-card"><button type="button" className="ec-btn ec-btn--small" onClick={() => set({ tank: 1 })} data-testid="refill">Refill the tank</button></section>
        </div>

        <section className="ec-stagecard" aria-label="Fuel cell diagram">
          <CellLens value={lens} onChange={setLens} status={out.lit ? (out.limiting==="none"?"Both supplies available":out.limiting+" limits output") : out.reason} learn={mode==="learn"}>{mode==="explore" && <button type="button" className="ec-btn ec-btn--small" data-testid="stage-refill" onClick={()=>set({tank:1})}>Refill fuel</button>}</CellLens>
          <Stage s={s} t={t} env={env} rev={visual} out={out} />
          {focus && <CellReadout>{mode==="explore" && <><label>Cell <select value={s.id} onChange={e=>dispatch({type:"type",id:e.target.value})}>{FUEL_TYPES.map(x=><option key={x.id} value={x.id}>{x.short}</option>)}</select></label><label>{t.fuel} {s.fuelFlow}% <input type="range" min="0" max="100" step="5" value={s.fuelFlow} onChange={e=>set({fuelFlow:+e.target.value})}/></label><label>O₂ {s.o2Flow}% <input type="range" min="0" max="100" step="5" value={s.o2Flow} onChange={e=>set({o2Flow:+e.target.value})}/></label><label><input type="checkbox" checked={s.loadOn} onChange={e=>set({loadOn:e.target.checked})}/>Load connected</label></>}{rev.anode && <b>{eq.anode}</b>}{rev.cathode && <b>{eq.cathode}</b>}<span>Fuel: {Math.round(s.tank*100)}% · Output: {Math.round(out.current*100)}%</span></CellReadout>}
          {mode === "learn" && <div className="ec-learnwrap"><NextBar index={step} total={steps.length} title={steps[step]?.title} caption={steps[step]?.cap} onNext={() => applyStep(Math.min(step + 1, steps.length - 1))} onBack={() => applyStep(Math.max(step - 1, 0))} onFinish={() => changeMode("explore")} endHint="That is how a fuel cell works. Try Explore: change the supplies and the type." /></div>}
        </section>

        <div className="ec-col ec-right">
          <section className="ec-card"><h3 className="ec-h">Half-equations</h3>
            {rev.anode ? <EqBox kind="ox" label="Anode (−): oxidation" text={eq.anode} testId="eq-anode" /> : <p className="ec-faint">Step through, or use Explore.</p>}
            {rev.cathode && <EqBox kind="re" label="Cathode (+): reduction" text={eq.cathode} testId="eq-cathode" />}
            {rev.cathode && <EqBox kind="all" label="Overall" text={t.overall} testId="eq-overall" />}</section>
          <section className="ec-card"><h3 className="ec-h">Output</h3>
            <Bar label="Relative output" value={out.level * (s.loadOn ? 1 : 0)} low={out.level < 0.15} />
            <p className="ec-why" data-testid="limiting">{out.lit ? `Running · products: ${t.product}. ${out.limiting==="none"?"Supplies balanced.":out.limiting+" limits output."}` : out.reason + " · no current."}</p>
            <p>Fuel tank: <b data-testid="tank">{Math.round(s.tank * 100)}%</b> · Water (relative): <b data-testid="water">{s.water.toFixed(1)}</b> units</p></section>
          {rev.calc && (
            <section className="ec-card ec-calc" data-testid="calc"><h3 className="ec-h">Voltage and efficiency</h3>
              {E != null ? <><div className="ec-readout"><span className="ec-big" data-testid="ecell">+{E.toFixed(2)} V</span><span className="ec-pill ec-pill--ok">spontaneous</span></div>
                <p>ΔG⦵ = {(t.dG).toFixed(1)} kJ mol⁻¹ (for {t.overall.replace(" → ", " → ")})</p><p>E⦵cell = −ΔG⦵ ÷ (nF) = {Math.abs(t.dG * 1000).toFixed(0)} ÷ ({t.n} × 96 485) = {E.toFixed(2)} V</p>
                <p>Maximum efficiency = ΔG⦵ ÷ ΔH⦵ = {t.dG.toFixed(1)} ÷ {t.dH.toFixed(1)} = <b data-testid="eff">{eff}%</b></p></> : <p>{t.fixedE}. Thermodynamic data at 298 K does not apply to a cell working at {t.temp}.</p>}
              <p className="ec-faint">Working temperature: {t.temp}. Used in {t.use}.</p></section>)}
          <section className="ec-card"><h3 className="ec-h">About this cell</h3><p className="ec-why">{t.fact}</p></section>
          <section className="ec-card"><h3 className="ec-h">Fuel cell or battery?</h3><p className="ec-why">A battery stores its reactants inside and runs flat. A fuel cell is fed from outside, so it keeps going while fuel and oxygen keep arriving.</p></section>
        </div>
      </main>

      <PredictBar question="What happens to the lamp if the oxygen supply stops? What if the fuel stops?" answer={answer} shown={predict} onToggle={() => setPredict((v) => !v)}>
        <div className="ec-actions">
          <button type="button" className="ec-btn" onClick={() => dispatch({ type: "reset" })} data-testid="reset">Reset</button>
          <button type="button" className={"ec-btn ec-btn--go" + (s.o2On ? "" : " is-on")} data-testid="cut-o2" aria-pressed={!s.o2On} onClick={() => set({ o2On: !s.o2On })}>{s.o2On ? "Cut the oxygen" : "Restore the oxygen"}</button>
        </div>
      </PredictBar>
    </div>
  );
}
// Registered under the id "fuel-cell"; the title MUST equal the catalogue label.
export default function FuelCell({ compact = false, standalone = false }) {
  return (
    <InteractiveFrame title="Fuel Cells — Hydrogen, Methanol & Solid Oxide" subtitle="Hydrogen, methanol and solid-oxide fuel cells" compact={compact} standalone={standalone} dashboard>
      <Shell />
    </InteractiveFrame>
  );
}
