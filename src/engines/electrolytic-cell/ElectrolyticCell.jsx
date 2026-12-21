import { CellFocus, CellLens, CellReadout, ChargePath, lensReveal } from "../electrochem-shared/CellTeaching.jsx";
import { useEffect, useMemo, useReducer, useRef, useState } from "react";
import { Zap } from "lucide-react";
import InteractiveFrame from "../../components/interactive-shell/InteractiveFrame.jsx";
import SimulationActions from "../../components/interactive-shell/SimulationActions.jsx";
import { useSimulationPresentation } from "../../components/interactive-shell/SimulationPresentation.js";
import { ModeSwitch, NextBar } from "../shared-learn-explore/index.js";
import { fmtV, ionLabel, dGText } from "../electrochem-shared/data.js";
import { Chips, Slider, Segment, EqBox, PredictBar, Electrons, Stream, Drift, Bubbles, Tag, Beaker, IonKey, useEcEnv, useTicker } from "../electrochem-shared/ui.jsx";
import { ELECTROLYTES, APPLICATIONS, createState, tick, currentOutcome, runAmounts, fmtAmount, competition, electrolyteById, applicationById } from "./model.js";

// ELECTROLYTIC CELLS -- electrical energy drives a NON-spontaneous reaction.  See docs/ELECTROCHEMISTRY_SIMS.md.
const reduce = (s, a) => {
  switch (a.type) {
    case "patch": { const next={...s,...a.patch}; const before=currentOutcome(s), after=currentOutcome(next); return before.anode.product!==after.anode.product || before.cathode.product!==after.cathode.product || before.active!==after.active ? {...next,t:0,charge:0,on:false} : next; }
    case "pick": return { ...s, id: a.id, app: null, active: false, on: false, t: 0, charge: 0, showAmounts: s.showAmounts };
    case "app": return { ...s, app: a.id, on: false, t: 0, charge: 0 };
    case "tick": return tick(s, a.dt);
    case "reset": return { ...createState(), id: s.id, app: s.app, conc: s.conc, active: s.active, I: s.I };
    default: return s;
  }
};
const LIQUID = { "molten-nacl": "#fdba74", "molten-pbbr2": "#fdba74", "molten-al2o3": "#fcd9a8", "aq-nacl": "#dbeafe", "aq-ki": "#e5e7eb", "aq-cuso4": "#8fcdf2", "aq-agno3": "#eef3fa", "aq-h2so4": "#e6f0fa" };
const ION_COL = { Na: "#f59e0b", Cl: "#16a34a", Pb: "#64748b", Br: "#b45309", Al: "#94a3b8", O: "#dc2626", K: "#a855f7", I: "#7c2d12", Cu: "#2f9bd8", "SO₄": "#16a34a", Ag: "#94a3b8", "NO₃": "#16a34a", H: "#f59e0b" };
const fill = (mass) => 1 - Math.exp(-mass / 0.9);
const mmss = (sec) => `${Math.floor(sec / 60)} min ${String(Math.floor(sec % 60)).padStart(2, "0")} s`;

function learnSteps(s, res) {
  const e = res.electrolyte; const wet = e.state === "aq"; const C = res.cathode; const A = res.anode;
  const setup = { on: false, t:0, charge:0, showAmounts: false };
  return [
    { title: "The set-up", cap: `${e.name}${res.active ? " with active electrodes" : wet ? " with inert graphite electrodes" : ""}, joined to a power supply. Predict what forms at each electrode.`, patch: setup, reveal: {} },
    { title: "Which ions are present?", cap: wet ? `${ionLabel(e.cation.sym, e.cation.z)} and the anion from the salt, PLUS H⁺ and OH⁻ from water. They will compete.` : `Only ${ionLabel(e.cation.sym, e.cation.z)} and the anion are present: the ions are free to move because the salt is molten.`, patch: setup, reveal: { ions: true } },
    { title: "Switch on", cap: "The supply pushes electrons to the CATHODE (negative). Cations move to the cathode, anions to the anode.", patch: { on: true, showAmounts: false }, reveal: { ions: true, flow: true } },
    { title: "Reduction at the cathode", cap: `${C.eq}. ${res.whyCathode}`, patch: { on: true }, reveal: { ions: true, flow: true, cathode: true } },
    { title: "Oxidation at the anode", cap: `${A.eq}. ${res.whyAnode}`, patch: { on: true }, reveal: { ions: true, flow: true, cathode: true, anode: true } },
    { title: "Why it needs a supply", cap: res.Emin == null ? "This reaction is not spontaneous, so the supply must drive it." : res.Emin === 0 ? "With matching active electrodes the ideal reaction voltage is zero; practical resistance and overpotential still require a supply." : `${res.workings}. Negative, so NOT spontaneous: the supply must provide more than ${Math.abs(res.Emin).toFixed(2)} V.`, patch: { on: true }, reveal: { ions: true, flow: true, cathode: true, anode: true, calc: true } },
    { title: "How much is made?", cap: "Charge Q = It at constant current (or add I × Δt over each interval), moles of electrons = Q ÷ 96 485, then use the half-equations. Change the current and watch.", patch: { on: true, showAmounts: true }, reveal: { ions: true, flow: true, cathode: true, anode: true, calc: true, amounts: true } },
  ];
}
const ALL = { ions: true, flow: true, cathode: true, anode: true, calc: true, amounts: true };

function Stage({ s, res, env, rev }) {
  const { reduced } = env; const e = res.electrolyte; const wet = e.state === "aq"; const on = s.on; const app = applicationById(s.app);
  const am = runAmounts(res, s); const cMass = am.cathode.mass ?? 0; const aMass = am.anode.mass ?? 0;
  const cFill = (rev.products ?? rev.cathode) && res.cathode.kind === "metal" ? fill(cMass) : 0; const aFill = (rev.products ?? rev.anode) && res.anode.kind === "dissolve" ? fill(aMass) : 0;
  const liquid = LIQUID[e.id] ?? "#dbeafe"; const cationC = ION_COL[e.cation.sym] ?? "#2563eb"; const anionC = ION_COL[e.anion.sym] ?? "#16a34a";
  const pool = !wet && res.cathode.kind === "metal";
  const cw = 30 + (wet ? cFill * 26 : 0); const aw = res.anode.kind === "dissolve" ? Math.max(10, 30 - aFill * 20) : 30;
  const anodeCol = res.active ? (e.cation.col ?? "#c4713d") : "#374151"; const cathCol = res.active ? (e.cation.col ?? "#c4713d") : "#374151";
  const gasA = res.anode.kind === "gas"; const gasC = res.cathode.kind === "gas";
  const speed = 0.7 + s.I * 0.35; const nb = Math.round(3 + s.I * 1.2);
  const aLabel = app?.anodeLabel; const cLabel = app?.cathodeLabel;
  return (
    <svg className="ec-svg" viewBox="20 14 760 512" role="img" aria-label={`Electrolytic cell containing ${e.name}. Cathode (negative) on the left, anode (positive) on the right. ${on ? "Switched on." : "Switched off."}`} data-testid="stage-electrolytic">
      <rect className="ec-bench" x="40" y="470" width="720" height="14" rx="7" />
      {/* heat for molten */}
      {!wet && <g aria-hidden="true">{[260, 330, 400, 470, 540].map((x, i) => (<path key={x} d={`M${x} 500 q8 -14 0 -24 q-6 12 0 24`} fill="#f97316" opacity="0.9" transform={`translate(${i % 2 ? 6 : 0} 0)`}>{!reduced && <animate attributeName="opacity" values="0.9;0.4;0.9" dur={`${1.2 + i * 0.2}s`} repeatCount="indefinite" />}</path>))}</g>}
      <Beaker x={190} y={250} w={420} h={215} level={0.78} liquid={liquid} opacity={wet ? 0.6 : 0.85} />
      {pool && cFill>0 && <rect x={e.id==="molten-nacl"?210:196} y={e.id==="molten-nacl"?297:455 - cFill * 60} width={e.id==="molten-nacl"?150:408} height={cFill * 60} fill={e.cation.col ?? "#94a3b8"} opacity="0.95" data-testid="pool" />}
      {pool && cFill > 0.1 && <text className="ec-lbl--s" x={e.id==="molten-nacl"?280:400} y={e.id==="molten-nacl"?292:450 - cFill * 30} textAnchor="middle" fill="#0f172a">liquid {e.cation.sym}</text>}
      {/* electrodes */}
      <rect x={315 - cw / 2} y={150} width={cw} height={280} rx="3" fill={cathCol} stroke="#1f2937" strokeWidth="1.5" data-testid="cathode" />
      {wet && cFill > 0 && <rect x={315 - cw / 2 - 1} y={298} width={cw + 2} height={132} rx="3" fill={res.cathode.col ?? "#c4713d"} opacity={0.25 + cFill * 0.7} />}
      <rect x={485 - aw / 2} y={150} width={aw} height={280} rx="3" fill={anodeCol} stroke="#1f2937" strokeWidth="1.5" data-testid="anode" />
      {!res.active && <><text className="ec-lbl--s" x="300" y="216" textAnchor="end">{wet ? "graphite" : e.carbon ? "carbon" : "inert"}</text>{!e.carbon && <text className="ec-lbl--s" x="500" y="216">{wet ? "graphite" : "inert"}</text>}{e.carbon && <text className="ec-lbl--s" x="500" y="216">carbon</text>}</>}
      {res.active && <><text className="ec-lbl--s" x="300" y="216" textAnchor="end">{cLabel ?? `pure ${e.cation.sym}`}</text><text className="ec-lbl--s" x="500" y="216">{aLabel ?? `${e.cation.sym} anode`}</text></>}
      {/* ions */}
      {rev.ions && <>
        <Drift x={200} y={305} w={400} h={140} n={5} color={cationC} label={ionLabel(e.cation.sym, e.cation.z)} seed={4} r={9} reduced={reduced} still={!on} />
        <Drift x={200} y={305} w={400} h={140} n={5} color={anionC} label={`${e.anion.sym}${e.anion.z === 1 ? "⁻" : "²⁻"}`} seed={9} r={9} reduced={reduced} still={!on} />
        {wet && <><Drift x={200} y={305} w={400} h={140} n={2} color="#fbbf24" label="H⁺" seed={13} r={6} reduced={reduced} still={!on} /><Drift x={200} y={305} w={400} h={140} n={2} color="#34d399" label="OH⁻" seed={17} r={6} reduced={reduced} still={!on} /></>}</>}
      {on && rev.ions && <><ChargePath d="M560 340 H345" on dir={1} n={3} dur={5} color={cationC} reduced={reduced} r={8} /><ChargePath d="M250 395 H455" on dir={1} n={3} dur={5} color={anionC} reduced={reduced} r={8} /></>}
      {/* products */}
      <Bubbles x={315} y0={430} y1={300} on={on && gasC && (rev.products ?? rev.cathode)} n={nb} color={res.cathode.col ?? "#fff"} reduced={reduced} speed={speed} />
      <Bubbles x={485} y0={430} y1={300} on={on && gasA && !e.carbon && (rev.products ?? rev.anode)} n={nb} color={res.anode.col ?? "#fff"} reduced={reduced} speed={speed} />
      {on && (rev.products ?? rev.anode) && e.carbon && <Bubbles x={485} y0={430} y1={300} on n={nb} color="#fecaca" reduced={reduced} speed={speed} />}
      {on && (rev.products ?? rev.anode) && res.anode.product === "I₂" && <ellipse cx="485" cy="380" rx={34 + Math.min(40, am.anode.mol * 400)} ry="60" fill="#92400e" opacity={Math.min(0.55, 0.12 + am.anode.mol * 8)} />}
      {on && (rev.products ?? rev.anode) && res.anode.product === "Br₂" && <ellipse cx="485" cy="330" rx="46" ry="70" fill="#ea580c" opacity="0.28" />}
      {on && (rev.products ?? rev.anode) && res.anode.product === "Cl₂" && <ellipse cx="485" cy="330" rx="40" ry="60" fill="#bef264" opacity="0.28" />}
      {/* tags */}
      <Tag x={185} y={128} kind="re" text="Cathode (−) reduction" w={196} /><Tag x={615} y={128} kind="ox" text="Anode (+) oxidation" w={190} />
      {rev.cathode && <g data-testid="prod-cathode"><text className="ec-lbl" x="185" y="160" textAnchor="middle">{res.cathode.product}{gasC ? " ↑" : ""}</text></g>}
      {rev.anode && <g data-testid="prod-anode"><text className="ec-lbl" x="615" y="160" textAnchor="middle">{res.anode.kind === "dissolve" ? `${res.anode.product} (dissolves)` : `${res.anode.product}${res.anode.kind === "gas" && res.anode.product !== "I₂" ? " ↑" : ""}`}</text></g>}
      <text className="ec-lbl--s ec13-on-liquid" x="400" y="462" textAnchor="middle">{e.name}{e.id === "aq-nacl" ? `  ${s.conc.toFixed(1)} mol dm⁻³` : ""}{!wet ? "  (no water)" : ""}</text>
      {/* spoon for plating */}
      {app?.spoon && <g aria-hidden="true"><ellipse cx="315" cy="390" rx="22" ry="12" fill="#c7cdd8" stroke="#64748b" strokeWidth="2" /><text className="ec-lbl--s" x="270" y="392" textAnchor="end">spoon</text></g>}
      {/* supply */}
      <rect x="325" y="22" width="150" height="54" rx="10" fill="#1d4ed8" stroke="#1e3a8a" strokeWidth="3" data-testid="supply" />
      <text x="400" y="45" textAnchor="middle" style={{ fontSize: 13, fontWeight: 800 }} fill="#fff">POWER SUPPLY</text><text x="352" y="68" textAnchor="middle" style={{ fontSize: 20, fontWeight: 900 }} fill="#fff">−</text><text x="448" y="68" textAnchor="middle" style={{ fontSize: 20, fontWeight: 900 }} fill="#fff">+</text>
      <path className="ec-wire" d="M352 76 V112 H315 V150" /><path className="ec-wire" d="M448 76 V112 H485 V150" />
      <ChargePath electron d="M352 76 V112 H315 V150" on={on && rev.flow} dir={1} n={4} dur={2.4 / speed} reduced={reduced} r={5} />
      <ChargePath electron d="M485 150 V112 H448 V76" on={on && rev.flow} dir={1} n={4} dur={2.4 / speed} reduced={reduced} r={5} />
      <text className="ec-lbl--s" x="334" y="104" textAnchor="end">e⁻</text><text className="ec-lbl--s" x="466" y="104">e⁻</text>
    </svg>);
}

function Shell() {
  const { frameRef, simulationId, isViewport } = useSimulationPresentation();
  const env = useEcEnv();
  const [s, dispatch] = useReducer(reduce, undefined, createState);
  const sRef = useRef(s); sRef.current = s;
  const [mode, setMode] = useState("explore"); const [step, setStep] = useState(-1); const [predict, setPredict] = useState(false);
  const [focus, setFocus] = useState(false); const [lens,setLens] = useState("all");
  useEffect(() => { const h = { getState: () => sRef.current, dispatch, setMode, setStep }; globalThis.__EC_ELECTROLYTIC = h; return () => { if (globalThis.__EC_ELECTROLYTIC === h) delete globalThis.__EC_ELECTROLYTIC; }; }, []);
  useTicker(s.on, (dt) => dispatch({ type: "tick", dt }));
  const res = useMemo(() => currentOutcome(s), [s.id, s.app, s.conc, s.active]);
  const comp = useMemo(() => competition(res), [res]);
  const steps = useMemo(() => (mode === "learn" ? learnSteps(s, res) : []), [mode, res, s.id, s.app, s.conc, s.active]);
  const rev = mode === "explore" ? ALL : (steps[step]?.reveal ?? {});
  const visual = lensReveal(rev,lens,mode);
  const e = res.electrolyte; const wet = e.state === "aq"; const app = applicationById(s.app);
  useEffect(() => { setStep(-1); setPredict(false); }, [s.id, s.app, s.active, res.anode.product, mode]);
  const applyStep = (i) => { setStep(i); const p = steps[i]?.patch; if (p) dispatch({ type: "patch", patch: p }); };
  const changeMode = (m) => { setMode(m); setStep(-1); if (m === "learn") dispatch({ type: "patch", patch: { on: false, t: 0, charge: 0, showAmounts: false } }); };
  const am = runAmounts(res, s);
  const set = (patch) => dispatch({ type: "patch", patch });
  const items = (list, extra = {}) => list.map((x) => ({ id: x.id, label: x.name, ...extra }));
  const answer = `Cathode (−): ${res.cathode.product}${res.cathode.kind === "gas" ? " gas" : ""}. Anode (+): ${res.anode.kind === "dissolve" ? "the electrode dissolves as " + res.anode.product : res.anode.product + (res.anode.kind === "gas" ? " gas" : "")}. ${res.whyCathode} ${res.whyAnode}`;

  return (
    <div ref={env.rootRef} className="ec-root elab-sim" data-ec13="true" data-focus={focus ? "1" : "0"} data-testid="electrolytic-cell" data-layout={env.layout} data-theme={env.dark ? "dark" : "light"} data-viewport={isViewport ? "1" : "0"} data-electrolyte={s.id} data-on={s.on ? "1" : "0"}>
      <header className="ec-header">
        <div className="ec-brand"><span className="ec-logo" aria-hidden="true"><Zap size={19} /></span>
          <div><h2 className="ec-title">Electrolytic Cells — Electrolysis</h2><p className="ec-sub">Electrical energy drives a reaction that would not happen by itself. Predict the products, then check the reasons.</p></div></div>
        <div className="ec-actions"><CellFocus focus={focus} setFocus={setFocus} /><ModeSwitch mode={mode} onChange={changeMode} testId="ec-mode" /><SimulationActions targetRef={frameRef} simulationId={simulationId} iconOnly /></div>
      </header>

      <main className="ec-body">
        <div className="ec-col ec-left">
          <section className="ec-card"><h3 className="ec-h">Electrolyte</h3>
            <div className="ec-grouph">Molten (no water)</div><Chips items={items(ELECTROLYTES.filter((x) => x.state === "molten")).map((x) => ({ ...x, id: x.id }))} value={s.app ? "" : s.id} onPick={(id) => dispatch({ type: "pick", id })} label="Molten electrolytes" wide />
            <div className="ec-grouph">Aqueous solutions</div><Chips items={items(ELECTROLYTES.filter((x) => x.state === "aq"))} value={s.app ? "" : s.id} onPick={(id) => dispatch({ type: "pick", id })} label="Aqueous electrolytes" />
            <div className="ec-grouph">Uses of electrolysis</div><Chips items={APPLICATIONS.map((a) => ({ id: a.id, label: a.name, sub: a.tag }))} value={s.app ?? ""} onPick={(id) => dispatch({ type: "app", id })} label="Applications" wide /></section>
          <section className="ec-card"><h3 className="ec-h">Conditions</h3>
            {e.concSlider && !app && <Slider label="Concentration (illustrative threshold)" value={s.conc} min={0.1} max={5} step={0.1} onChange={(v) => set({ conc: v })} text={`${s.conc.toFixed(1)} mol dm⁻³`} testId="conc" />}
            {e.concSlider && !app && <p className="ec-faint">Concentrated (≥ 1 mol dm⁻³) or dilute (&lt; 1)?</p>}
            {e.activeOK && !app && <div><div className="ec-h" style={{ marginTop: 8 }}>Electrodes</div><Segment items={[{ id: "inert", label: "Graphite (inert)" }, { id: "active", label: `${e.cation.sym} (active)` }]} value={s.active ? "active" : "inert"} onPick={(v) => set({ active: v === "active", on: false, t: 0 })} label="Electrode material" testId="electrodes" /></div>}
            {!e.concSlider && !(e.activeOK && !app) && <p className="ec-faint">{app ? app.tag : e.note}</p>}
            <Slider label="Current" value={s.I} min={0.5} max={5} step={0.5} onChange={(v) => set({ I: v })} text={`${s.I.toFixed(1)} A`} testId="current" />
            <p className="ec-faint">1 second on screen = 1 minute of electrolysis.</p></section>
          <IonKey items={[{ c: ION_COL[e.cation.sym] ?? "#2563eb", label: ionLabel(e.cation.sym, e.cation.z) }, { c: ION_COL[e.anion.sym] ?? "#16a34a", label: `${e.anion.sym}${e.anion.z === 1 ? "⁻" : "²⁻"}` }, ...(wet ? [{ c: "#fbbf24", label: "H⁺ (water)" }, { c: "#34d399", label: "OH⁻ (water)" }] : []), { c: "#f97316", label: "electrons (e⁻)" }]} />
          <section className="ec-card"><p className="ec-why" data-testid="note">{app ? app.tag : e.note}</p></section>
        </div>

        <section className="ec-stagecard" aria-label="Electrolytic cell diagram">
          <CellLens value={lens} onChange={setLens} status={s.on ? "DC supply on · reduction (−), oxidation (+)" : "Supply off · no charge transfer"} learn={mode==="learn"}></CellLens>
          <Stage s={s} res={res} env={env} rev={visual} />
          {focus && <CellReadout>{mode==="explore" && <><label>Electrolyte <select value={s.app ?? s.id} onChange={e=>dispatch({type:APPLICATIONS.some(x=>x.id===e.target.value)?"app":"pick",id:e.target.value})}>{[...ELECTROLYTES,...APPLICATIONS].map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label>{e.concSlider && !app && <label>Concentration {s.conc.toFixed(1)} M <input type="range" min=".1" max="5" step=".1" value={s.conc} onChange={e=>set({conc:+e.target.value})}/></label>}{e.activeOK && !app && <label><input type="checkbox" checked={s.active} onChange={e=>set({active:e.target.checked})}/>Active electrodes</label>}<label>Current {s.I.toFixed(1)} A <input type="range" min=".5" max="5" step=".5" value={s.I} onChange={e=>set({I:+e.target.value})}/></label></>}{rev.cathode && <b>{res.cathode.eq}</b>}{rev.anode && <b>{res.anode.eq}</b>}{(rev.amounts||s.showAmounts) && <span>Q = {am.Q.toFixed(0)} C · {res.cathode.product}: {fmtAmount(am.cathode)} · {res.anode.product}: {fmtAmount(am.anode)}</span>}</CellReadout>}
          {mode === "learn" && <div className="ec-learnwrap"><NextBar index={step} total={steps.length} title={steps[step]?.title} caption={steps[step]?.cap} onNext={() => applyStep(Math.min(step + 1, steps.length - 1))} onBack={() => applyStep(Math.max(step - 1, 0))} onFinish={() => changeMode("explore")} endHint="That is electrolysis. Try Explore: change the electrolyte, concentration and electrodes." /></div>}
        </section>

        <div className="ec-col ec-right">
          <section className="ec-card"><h3 className="ec-h">Half-equations</h3>
            {rev.cathode ? <EqBox kind="re" label="Cathode (−): reduction" text={res.cathode.eq} testId="eq-cathode" /> : <p className="ec-faint">Switch on, then reveal the products.</p>}
            {rev.anode && <EqBox kind="ox" label="Anode (+): oxidation" text={res.anode.eq} testId="eq-anode" />}
            {rev.anode && rev.cathode && <p className="ec-faint" data-testid="observe">Look for: {res.cathode.look ?? "a product at the cathode"}; at the anode, {res.anode.look}.</p>}</section>
          {rev.cathode && rev.anode && (
            <section className="ec-card" data-testid="competition"><h3 className="ec-h">Why these products?</h3>
              <p className="ec-why"><b>Cathode:</b> {res.whyCathode}</p><p className="ec-why"><b>Anode:</b> {res.whyAnode}</p>
              {wet && <table className="ec-table" style={{ marginTop: 8 }}><thead><tr><th>Competing reaction</th><th>E⦵ / V</th></tr></thead><tbody>
                {[...comp.cathode, ...comp.anode].map((r, i) => (<tr key={i} style={r.wins ? { fontWeight: 800, background: "var(--ec-ok)" } : undefined}><td>{r.label}{r.wins ? "  ✓" : ""}</td><td>{r.E == null ? "–" : fmtV(r.E)}</td></tr>))}</tbody></table>}</section>)}
          {rev.calc && (
            <section className="ec-card ec-calc" data-testid="calc"><h3 className="ec-h">Voltage needed</h3>
              {res.Emin == null ? <p>Not given for this melt. The supply must exceed the cell's reverse EMF.</p> : <>
                <div className="ec-readout"><span className="ec-big" data-testid="emin">{Math.abs(res.Emin).toFixed(2)} V</span><span className={"ec-pill " + (res.spontaneous ? "ec-pill--ok" : "ec-pill--warn")}>{res.Emin === 0 ? "ideal threshold only" : "not spontaneous"}</span></div>
                <p>{res.workings}</p>{res.Emin !== 0 && <p>ΔG⦵ = −nFE⦵ = −{res.nE} × 96 485 × ({res.Emin.toFixed(2)}) = +{Math.round(res.dG)} kJ mol⁻¹</p>}
                <p className="ec-faint">Ideal standard-state threshold. Real cells need additional voltage for resistance and overpotential.</p></>}</section>)}
          {(rev.amounts || s.showAmounts) && (
            <section className="ec-card ec-calc" data-testid="amounts"><h3 className="ec-h">How much? (Faraday)</h3>
              <p>Time: <b data-testid="time">{mmss(s.t)}</b> at <b>{s.I.toFixed(1)} A</b></p>
              <p>Total charge Σ(I × Δt) = <b data-testid="q">{am.Q.toFixed(0)} C</b></p><p>n(e⁻) = Q ÷ 96 485 = <b data-testid="ne">{am.ne.toFixed(4)} mol</b></p>
              <p>Cathode: <b data-testid="amt-cathode">{res.cathode.product} {fmtAmount(am.cathode) || "—"}</b></p><p>Anode: <b data-testid="amt-anode">{res.anode.kind === "dissolve" ? "lost " : ""}{res.anode.product} {fmtAmount(am.anode) || "—"}</b></p>
              <p className="ec-faint">Gas volumes at STP, 22.7 dm³ mol⁻¹. Assumes 100% current efficiency and unlimited electrolyte.</p></section>)}
          {!rev.amounts && !s.showAmounts && <section className="ec-card"><button type="button" className="ec-btn ec-btn--small" data-testid="show-amounts" onClick={() => set({ showAmounts: true })}>Show amounts</button></section>}
        </div>
      </main>

      <PredictBar question="What forms at each electrode, and why?" answer={answer} shown={predict} onToggle={() => setPredict((v) => !v)}>
        <div className="ec-actions">
          <button type="button" className="ec-btn" onClick={() => dispatch({ type: "reset" })} data-testid="reset">Reset</button>
          <button type="button" className={"ec-btn ec-btn--go" + (s.on ? " is-on" : "")} data-testid="switch" aria-pressed={s.on} onClick={() => set({ on: !s.on })}>{s.on ? "Switch off" : "Switch on"}</button>
        </div>
      </PredictBar>
    </div>
  );
}
// Registered under the id "electrolytic-cell"; the title MUST equal the catalogue label.
export default function ElectrolyticCell({ compact = false, standalone = false }) {
  return (
    <InteractiveFrame title="Electrolytic Cells — Electrolysis" subtitle="Electrolysis of molten and aqueous electrolytes" compact={compact} standalone={standalone} dashboard>
      <Shell />
    </InteractiveFrame>
  );
}
