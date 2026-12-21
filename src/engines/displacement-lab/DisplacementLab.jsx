import { useEffect, useMemo, useReducer, useRef, useState } from "react";
import { FlaskConical, Maximize2, Minimize2 } from "lucide-react";
import InteractiveFrame from "../../components/interactive-shell/InteractiveFrame.jsx";
import SimulationActions from "../../components/interactive-shell/SimulationActions.jsx";
import { useSimulationPresentation } from "../../components/interactive-shell/SimulationPresentation.js";
import { ModeSwitch, NextBar } from "../shared-learn-explore/index.js";
import { metalById, sheCell, dGText, fmtV, ionLabel } from "../electrochem-shared/data.js";
import { Chips, EqBox, PredictBar, Bubbles, IonKey, useEcEnv, useTicker } from "../electrochem-shared/ui.jsx";
import { FocusedExperiment } from "./FocusedExperiment.jsx";
import "../electrochem-shared/classroom.css";
import { STRIPS, SOL_COL, DEPOSIT, DEPOSIT_WORDS, test, progress, seriesFrom, acidClass, ACID_NOTES } from "./model.js";

// DISPLACEMENT & REACTIVITY LAB -- tab 1: metal + salt solution (displacement); tab 2: metal + dilute acid.  Docs: docs/REDOX_SIMS.md.
const sheN = (id) => sheCell(id).n;
const COLOUR_NAME = { Cu: "blue", Fe: "pale green", Ni: "green" }; const cname = (id) => COLOUR_NAME[id] ?? "colourless";
const initial = { tab: "salt", strip: "Mg", starts: {}, results: {}, sel: "Cu", acidOn: false, acidT0: null, pop: false, clock: 0, selMetal: "Zn" };
const reduce = (s, a) => (a.type === "patch" ? { ...s, ...a.patch } : a.type === "tick" ? { ...s, clock: s.clock + a.dt } : s);
const X0 = 26; const DX = 108; const TW = 84;

function Tube({ i, tab, stripId, ionId, label, top, tag, tagKind, xi, dropped, react, selected, onPick, bubbles, speed, reduced, ariaLabel }) {
  const x = X0 + i * DX; const cx = x + TW / 2; const id = `tc-${tab}-${i}`;
  const shape = `M${x} 150 V420 a${TW / 2} ${TW / 2} 0 0 0 ${TW} 0 V150 Z`;
  const metal = metalById(stripId); const w = 22 - xi * 4; const base = SOL_COL[ionId]; const end = react ? SOL_COL[stripId] : base;
  return (
    <g data-testid={`tube-${i}`} data-xi={xi.toFixed(2)} data-react={react ? "1" : "0"}>
      {selected && <rect x={x - 12} y="84" width={TW + 24} height="478" rx="18" fill="rgba(99,102,241,0.10)" stroke="#4338ca" strokeWidth="3" />}
      <clipPath id={id}><path d={shape} /></clipPath>
      <g clipPath={`url(#${id})`}>
        <rect x={x} y="240" width={TW} height="240" fill={base} opacity="0.85" /><rect x={x} y="240" width={TW} height="240" fill={end} opacity={xi * 0.85} />
        <line x1={x} x2={x + TW} y1="240" y2="240" stroke="#fff" strokeOpacity="0.7" strokeWidth="2" />
      </g>
      <g style={{ transform: `translateY(${dropped ? 0 : -120}px)`, transition: reduced ? "none" : "transform 0.7s ease" }}>
        <rect x={cx - w / 2} y="156" width={w} height="264" rx="3" fill={metal.metal} stroke="#475569" strokeWidth="1.5" />
        {react && xi > 0 && dropped && <rect x={cx - w / 2 - xi * 4} y="240" width={w + xi * 8} height="180" rx="3" fill={DEPOSIT[ionId]} opacity={0.3 + xi * 0.65} />}
      </g>
      {bubbles > 0 && <Bubbles x={cx} y0={416} y1={250} on n={bubbles} spread={26} reduced={reduced} size={5} speed={speed} />}
      <path d={shape} fill="none" stroke="#8aa3c8" strokeWidth="4" /><line x1={x - 6} x2={x + TW + 6} y1="150" y2="150" stroke="#8aa3c8" strokeWidth="4" strokeLinecap="round" />
      <text x={cx} y="128" textAnchor="middle" style={{ fontSize: 19, fontWeight: 800 }}>{top}</text>
      <text x={cx} y="506" textAnchor="middle" className="ec-lbl--s">{label}</text>
      {tag && <g><rect x={cx - 48} y="520" width="96" height="30" rx="15" fill={tagKind === "ok" ? "#16a34a" : tagKind === "no" ? "#64748b" : "#c2410c"} /><text x={cx} y="540" textAnchor="middle" style={{ fontSize: 14, fontWeight: 800 }} fill="#fff">{tag}</text></g>}
      <rect x={x - 8} y="84" width={TW + 16} height="478" fill="transparent" role="button" tabIndex={0} aria-label={ariaLabel} style={{ cursor: "pointer" }} onClick={onPick} onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), onPick())} data-testid={`pick-${i}`} />
    </g>);
}

function Shell() {
  const { frameRef, simulationId, isViewport } = useSimulationPresentation(); const env = useEcEnv();
  const [s, dispatch] = useReducer(reduce, initial); const sRef = useRef(s); sRef.current = s;
  const [view, setView] = useState("selected"); const [phase, setPhase] = useState(0); const [focused, setFocused] = useState(false);
  const [mode, setMode] = useState("explore"); const [step, setStep] = useState(-1); const [predict, setPredict] = useState(false);
  const set = (patch) => dispatch({ type: "patch", patch });
  useEffect(() => { const h = { getState: () => sRef.current, set }; globalThis.__EC_DISPLACE = h; return () => { if (globalThis.__EC_DISPLACE === h) delete globalThis.__EC_DISPLACE; }; }, []);
  const stripM = metalById(s.strip);
  const xiOf = (ionId) => progress(test(s.strip, ionId), s.starts[ionId], s.clock);
  const running = s.tab === "salt" ? Object.keys(s.starts).some((k) => xiOf(k) < 1 && test(s.strip, k).react) : s.acidOn;
  useTicker(running, (dt) => dispatch({ type: "tick", dt }));
  const record = (ions, strip = s.strip) => { const res = { ...s.results, [strip]: { ...(s.results[strip] ?? {}) } }; const starts = { ...s.starts }; for (const ion of ions) { const r = test(strip, ion); if (r.same) continue; res[strip][ion] = r.react; if (starts[ion] == null) starts[ion] = s.clock; } set({ results: res, starts }); };
  const dropAll = () => { record(STRIPS.map((m) => m.id).filter((id) => id !== s.strip)); setView("comparison"); };
  const pickStrip = (id) => { setPhase(0); setPredict(false); set({ strip: id, starts: {}, sel: id === "Cu" ? "Zn" : "Cu", clock: 0 }); };
  const selR = s.sel !== s.strip ? test(s.strip, s.sel) : null;
  const selectSolution = (id) => { set({ sel: id }); setPhase(0); setStep(-1); setPredict(false); };
  const inspect = (i) => { setPhase(i); if (i > 0 && s.sel !== s.strip) record([s.sel]); };
  const series = useMemo(() => seriesFrom(s.results), [s.results]);
  const target = (() => { const o = STRIPS.map((m) => m.id).filter((id) => id !== s.strip); return s.sel !== s.strip ? s.sel : o[0]; })();
  const steps = useMemo(() => (s.tab === "salt" ? [
    { title: "A strip and the solutions", cap: `A strip of ${stripM.sym} and eight solutions. Predict: which solutions will ${stripM.sym} react with?`, reveal: {} },
    { title: "Drop it in", cap: `Drop the strip into ${metalById(target).salt}(aq) and watch the strip and the solution.`, run: [target], sel: target, reveal: {} },
    { title: "Look for evidence", cap: test(s.strip, target).react ? `${DEPOSIT_WORDS[target]}${cname(target) !== cname(s.strip) ? `; solution colour changes from ${cname(target)} to ${cname(s.strip)}` : ""}.` : "No observable displacement in this idealised test.", reveal: { evidence: true } },
    { title: "Write the equation", cap: "The more reactive metal gives electrons to the ions of the less reactive one: it is oxidised, and the other metal ion is reduced.", reveal: { evidence: true, eq: true } },
    { title: "Why? Use E⦵", cap: `The more negative E⦵ indicates a stronger reducing agent under standard conditions. E⦵cell > 0 means ΔG⦵ < 0; rates depend on kinetics.`, reveal: { evidence: true, eq: true, why: true } },
    { title: "Test them all", cap: "Now drop the strip in every solution, and repeat with more metals. The table and the reactivity series build themselves.", runAll: true, reveal: { evidence: true, eq: true, why: true, table: true } },
  ] : [
    { title: "Metals and dilute acid", cap: "Eight metal strips and dilute hydrochloric acid. Predict which will fizz.", reveal: {} },
    { title: "Add the acid", cap: "Bubbles indicate hydrogen production. Fizzing speed is illustrative; electrode potential alone does not predict the rate.", acid: true, reveal: { fizz: true } },
    { title: "The hydrogen test", cap: "A lit splint at the mouth of the tube gives a squeaky pop: the gas is hydrogen.", acid: true, pop: true, reveal: { fizz: true, pop: true } },
    { title: "Explain with E⦵", cap: "Metals with a NEGATIVE E⦵ (above hydrogen) reduce H⁺ to H₂. Copper and silver have positive E⦵: no reaction.", acid: true, reveal: { fizz: true, pop: true, why: true } },
  ]), [s.tab, s.strip, stripM, target, selR]);
  const rev = mode === "explore" ? { evidence: true, eq: true, why: true, table: true, fizz: true, pop: true } : (steps[step]?.reveal ?? {});
  const applyStep = (i) => {
    setStep(i); setPredict(false); const st = steps[i]; if (!st) return;
    if (s.tab === "salt") {
      if (!st.runAll) setView("selected");
      setPhase(i === 0 ? 0 : i === 1 ? 1 : 2);
      if (i > 0 && !st.runAll) {
        const r = test(s.strip, target);
        set({ sel: target, starts: { [target]: s.clock }, results: { ...s.results, [s.strip]: { ...s.results[s.strip], [target]: r.react } } });
      }
      if (st.runAll) dropAll();
    }
    if (st.acid) set({ acidOn: true, acidT0: s.clock, pop: !!st.pop && acidClass(s.selMetal).reacts });
    if (i === 0) set({ starts: {}, acidOn: false, pop: false, clock: 0 });
  };
  const changeMode = (m) => { setMode(m); setStep(-1); setPredict(false); setPhase(0); if (m === "learn") set({ starts: {}, acidOn: false, pop: false, clock: 0 }); };
  useEffect(() => { setStep(-1); setPredict(false); setPhase(0); }, [s.tab, s.strip]);
  const a = acidClass(s.selMetal);
  const pr = s.tab === "salt"
    ? { q: `Will ${stripM.sym} displace ${metalById(s.sel).sym} from ${metalById(s.sel).salt}(aq)?`, a: s.sel === s.strip ? "Same metal: nothing to test." : (selR.react ? `Yes. E⦵(${stripM.sym}) = ${fmtV(stripM.E)} V is more negative than E⦵(${metalById(s.sel).sym}) = ${fmtV(metalById(s.sel).E)} V, so ${stripM.sym} is oxidised. ${selR.cell.overall}.` : `No. ${stripM.sym} (${fmtV(stripM.E)} V) is less reactive than ${metalById(s.sel).sym} (${fmtV(metalById(s.sel).E)} V), so ${stripM.sym} cannot reduce ${metalById(s.sel).sym} ions.`) }
    : { q: `Will ${metalById(s.selMetal).sym} fizz in dilute acid?`, a: a.reacts ? `Yes: E⦵ = ${fmtV(a.E)} V is negative, so ${metalById(s.selMetal).sym} reduces H⁺. ${a.eq}.` : `No: E⦵ = ${fmtV(a.E)} V is positive (below hydrogen), so ${metalById(s.selMetal).sym} cannot reduce H⁺.` };
  const tabs = [["salt", "Metal + salt", "displacement"], ["acid", "Metal + acid", "fizzing and H₂"]];
  const tested = Object.keys(s.results);
  const keyItems = s.tab === "salt" ? [{ c: SOL_COL.Cu, label: "Cu²⁺(aq) is blue" }, { c: SOL_COL.Fe, label: "Fe²⁺(aq) is pale green" }, { c: SOL_COL.Ni, label: "Ni²⁺(aq) is green" }, { c: "#eef3fa", label: "other ions: colourless" }] : [{ c: "#ffffff", label: "H₂ gas bubbles" }, { c: "#9aa3b2", label: "metal strip" }];
  return (
    <div ref={env.rootRef} className="ec-root elab-sim" data-testid="displacement-lab" data-layout={env.layout} data-theme={env.dark ? "dark" : "light"} data-viewport={isViewport ? "1" : "0"} data-tab={s.tab} data-classroom-focus={focused ? "1" : "0"}>
      <header className="ec-header">
        <div className="ec-brand"><span className="ec-logo" aria-hidden="true"><FlaskConical size={19} /></span><div><h2 className="ec-title">Displacement &amp; Reactivity Lab</h2><p className="ec-sub">Which metal wins? Test it, then see why with E⦵ and ΔG⦵.</p></div></div>
        <div className="ec-tabs" role="tablist" aria-label="Experiment">{tabs.map(([id, l, sm]) => (<button key={id} type="button" role="tab" aria-selected={s.tab === id} className={"ec-tab" + (s.tab === id ? " is-on" : "")} data-testid={`tab-${id}`} onClick={() => { set({ tab: id, pop: false }); setView("selected"); }}>{l}<small>{sm}</small></button>))}</div>
        <div className="ec-actions"><ModeSwitch mode={mode} onChange={changeMode} testId="ec-mode" /><button className="ec-btn ec-btn--small ec-focusbtn" type="button" onClick={() => setFocused(x => !x)} aria-pressed={focused}>{focused ? <Minimize2 size={16} /> : <Maximize2 size={16} />}{focused ? "Exit focus" : "Focus"}</button><SimulationActions targetRef={frameRef} simulationId={simulationId} iconOnly /></div>
      </header>
      <main className="ec-body ec-body--wide">
        <div className="ec-col ec-left">
          {s.tab === "salt" ? (<>
            <section className="ec-card"><h3 className="ec-h">Pick a metal strip</h3><Chips items={STRIPS.map((m) => ({ id: m.id, label: m.sym }))} value={s.strip} onPick={pickStrip} label="Metal strip" /></section>
            <section className="ec-card"><button type="button" className="ec-btn ec-btn--go" style={{ width: "100%" }} onClick={dropAll} data-testid="drop-all">Drop into ALL tubes</button><p className="ec-faint" style={{ marginTop: 6 }}>Or tap one tube to drop the strip into just that solution.</p>
              <button type="button" className="ec-btn ec-btn--small" style={{ marginTop: 8 }} onClick={() => { set({ starts: {}, clock: 0 }); setPhase(0); }} data-testid="rinse">Rinse the strip</button></section></>)
          : (<>
            <section className="ec-card"><button type="button" className="ec-btn ec-btn--go" style={{ width: "100%" }} onClick={() => set({ acidOn: !s.acidOn, acidT0: s.clock, pop: false })} data-testid="acid-on" aria-pressed={s.acidOn}>{s.acidOn ? "Remove the acid" : "Add dilute HCl to all tubes"}</button>
              <button type="button" className="ec-btn" style={{ width: "100%", marginTop: 8 }} disabled={!s.acidOn || !a.reacts} onClick={() => set({ pop: !s.pop })} data-testid="pop">Hydrogen test (lit splint)</button>
              {s.pop && a.reacts && <p className="ec-note" role="status" style={{ marginTop: 8 }} data-testid="pop-note">Squeaky pop: the gas is hydrogen.</p>}</section>
            <section className="ec-card"><h3 className="ec-h">Selected metal</h3><p><b>{metalById(s.selMetal).sym}</b>: E⦵ {fmtV(metalById(s.selMetal).E)} V</p><p className="ec-faint">Select a metal in the main experiment, or tap a tube in the comparison.</p></section></>)}
          <IonKey items={keyItems} />
        </div>
        <section className="ec-stagecard" aria-label="Test tubes">
          <div className="dl-stage-toolbar">
            <div className="dl-view-switch" aria-label="Experiment view"><button type="button" className="ec-btn ec-btn--small" aria-pressed={view === "selected"} onClick={() => { setView("selected"); if (s.tab === "salt" && s.starts[s.sel] != null) setPhase(2); }} data-testid="view-selected">Selected experiment</button><button type="button" className="ec-btn ec-btn--small" aria-pressed={view === "comparison"} onClick={() => setView("comparison")} data-testid="view-comparison">Compare all eight</button></div>
            {focused && s.tab === "salt" && <label>Strip <select value={s.strip} onChange={e => pickStrip(e.target.value)} aria-label="Select metal strip">{STRIPS.map(m => <option key={m.id} value={m.id}>{m.sym}</option>)}</select></label>}{view === "selected" && <label>{s.tab === "salt" ? "Solution" : "Metal"} <select aria-label={s.tab === "salt" ? "Select solution" : "Select metal"} value={s.tab === "salt" ? s.sel : s.selMetal} onChange={e => s.tab === "salt" ? selectSolution(e.target.value) : (set({ selMetal:e.target.value, pop:false }), setPredict(false))} data-testid="focus-material">{STRIPS.map(m => <option key={m.id} value={m.id}>{s.tab === "salt" ? m.salt : m.sym}</option>)}</select></label>}
          </div>
          {view === "selected" ? <>
            <FocusedExperiment tab={s.tab} stripId={s.tab === "salt" ? s.strip : s.selMetal} ionId={s.sel} phase={phase} reduced={env.reduced} acidOn={s.acidOn} showObservation={s.tab === "salt" ? phase > 0 : rev.fizz} showEvidence={s.tab === "salt" ? rev.evidence : rev.fizz} showEquation={s.tab === "salt" ? rev.eq : rev.why}/>
            {s.tab === "salt" ? <div className="dl-checkpoints" aria-label="Inspect selected reaction">{["Before contact","Contact / exchange","Products"].map((label,i) => <button key={label} type="button" className="ec-btn ec-btn--small" aria-pressed={phase === i} onClick={() => inspect(i)} data-testid={`displacement-phase-${i}`}>{label}</button>)}</div> :
              <div className="dl-checkpoints"><button type="button" className="ec-btn ec-btn--go" onClick={() => set({acidOn: !s.acidOn, acidT0:s.clock, pop:false})}>{s.acidOn ? "Remove acid" : "Add dilute HCl"}</button><button type="button" className="ec-btn" disabled={!s.acidOn || !a.reacts} onClick={() => set({pop:!s.pop})}>Hydrogen test</button>{s.pop && a.reacts && <b role="status">Squeaky pop · hydrogen</b>}</div>}
          </> : <svg className="ec-svg" viewBox="0 0 900 590" role="img" aria-label={s.tab === "salt" ? `Eight test tubes of metal salt solutions with a ${stripM.sym} strip` : "Eight test tubes of dilute acid, each with a different metal strip"} data-testid="stage-tubes">
            <rect className="ec-bench" x="10" y="566" width="880" height="12" rx="6" />
            {s.tab === "salt" ? STRIPS.map((m, i) => { const r = test(s.strip, m.id); const started = s.starts[m.id] != null; const xi = xiOf(m.id); const tag = r.same ? "same metal" : started ? (r.react ? (xi >= 1 ? "reacts" : "reacting…") : "no reaction") : null;
              return (<Tube key={m.id} i={i} tab="salt" stripId={r.same ? m.id : s.strip} ionId={m.id} top={ionLabel(m.sym, m.z)} label={`${m.salt}(aq)`} tag={tag} tagKind={r.same ? "no" : started ? (r.react ? "ok" : "no") : null} xi={xi} dropped={started || r.same} react={r.react} selected={s.sel === m.id} reduced={env.reduced} ariaLabel={`${m.salt} solution: drop the ${stripM.sym} strip in`} onPick={() => !r.same && (set({ sel: m.id }), setPredict(false), record([m.id]))} />); })
              : STRIPS.map((m, i) => { const c = acidClass(m.id); const on = s.acidOn; const xi = on ? Math.min(1, (s.clock - (s.acidT0 ?? 0)) * 0.2) : 0;
                return (<Tube key={m.id} i={i} tab="acid" stripId={m.id} ionId="Ag" top={m.sym} label="dilute HCl" tag={on ? c.cls : null} tagKind={on ? (c.reacts ? "ok" : "no") : null} xi={0} dropped react={false} selected={s.selMetal === m.id} reduced={env.reduced} bubbles={on && c.reacts ? c.bubbles : 0} speed={c.speed} ariaLabel={`${m.sym} in dilute acid`} onPick={() => { set({ selMetal: m.id, pop: false }); setPredict(false); }} />); })}
          </svg>}
          {view === "comparison" && <small className="dl-comparison-note">Illustrative results under idealised conditions; animation speed is not a rate measurement.</small>}
          {mode === "learn" && <div className="ec-learnwrap"><NextBar index={step} total={steps.length} title={steps[step]?.title} caption={steps[step]?.cap} onNext={() => applyStep(Math.min(step + 1, steps.length - 1))} onBack={() => applyStep(Math.max(step - 1, 0))} onFinish={() => changeMode("explore")} endHint="That is the whole story. Try Explore to test every metal yourself." /></div>}
        </section>
        <div className="ec-col ec-right">
          {s.tab === "salt" ? (<>
            <section className="ec-card" data-testid="reaction-card"><h3 className="ec-h">{s.sel === s.strip ? "Reaction" : `${stripM.sym} in ${metalById(s.sel).salt}(aq)`}</h3>
              {(s.starts[s.sel] == null || (view === "selected" && phase === 0)) ? <p className="ec-faint">Select a solution and inspect Contact, or compare all eight tubes.</p> : selR?.react ? (<>
                {rev.evidence && <p data-testid="evidence"><b>Evidence:</b> {DEPOSIT_WORDS[s.sel]}{cname(s.sel) !== cname(s.strip) ? `; solution ${cname(s.sel)} → ${cname(s.strip)}` : ""}.</p>}
                {rev.eq && <><EqBox kind="ox" label={`Oxidised: ${stripM.sym}`} text={selR.cell.anodeEq} testId="eq-ox" /><EqBox kind="re" label={`Reduced: ${metalById(s.sel).sym} ion`} text={selR.cell.cathodeEq} testId="eq-re" /><EqBox kind="all" label="Displacement" text={selR.cell.overall} testId="eq-all" /></>}</>)
                : <p data-testid="no-reaction"><b>No reaction.</b> {stripM.sym} is less reactive than {metalById(s.sel).sym}, so it cannot give electrons to {ionLabel(metalById(s.sel).sym, metalById(s.sel).z)}.</p>}</section>
            {rev.why && s.starts[s.sel] != null && (view !== "selected" || phase > 0) && selR && (<section className="ec-card ec-calc" data-testid="why-card"><h3 className="ec-h">Why? From E⦵</h3>
              <p>E⦵({stripM.sym}) = {fmtV(stripM.E)} V &nbsp; E⦵({metalById(s.sel).sym}) = {fmtV(metalById(s.sel).E)} V</p>
              <div className="ec-readout"><span className="ec-big" data-testid="why-e">{fmtV(selR.react ? selR.E0 : -selR.E0)} V</span><span className={"ec-pill " + (selR.react ? "ec-pill--ok" : "ec-pill--bad")}>{selR.react ? "spontaneous" : "not spontaneous"}</span></div>
              <p>{dGText(selR.cell.n, selR.react ? selR.E0 : -selR.E0)}</p><p className="ec-faint">The more negative E⦵ indicates a stronger reducing agent under standard conditions. Passivation, concentrations and kinetics can affect observations.</p></section>)}
            {rev.table && tested.length > 0 && (<section className="ec-card"><h3 className="ec-h">Results so far</h3>
              <table className="ec-table ec-mx" data-testid="matrix"><thead><tr><th>strip</th>{STRIPS.map((m) => <th key={m.id}>{m.sym}</th>)}</tr></thead><tbody>
                {STRIPS.filter((m) => s.results[m.id]).map((m) => (<tr key={m.id}><th>{m.sym}</th>{STRIPS.map((o) => (<td key={o.id} className={m.id === o.id ? "" : s.results[m.id][o.id] === undefined ? "" : s.results[m.id][o.id] ? "yes" : "no"}>{m.id === o.id ? "–" : s.results[m.id][o.id] === undefined ? "" : s.results[m.id][o.id] ? "✓" : "✗"}</td>))}</tr>))}</tbody></table>
              <p className="ec-faint" style={{ marginTop: 4 }}>Columns: the metal ion in solution. ✓ = displaced.</p></section>)}
            {rev.table && (<section className="ec-card" data-testid="series-card"><h3 className="ec-h">Reactivity series from your tests</h3>
              {series.length >= 2 ? <p className="ec-series-line" data-testid="series">{series.map((r) => r.id).join(" > ")}</p> : <p className="ec-faint">Test at least two metals against ALL the tubes to build the model series.</p>}</section>)}</>)
          : (<>
            <section className="ec-card" data-testid="acid-card"><h3 className="ec-h">{metalById(s.selMetal).sym} + dilute acid</h3>
              {!s.acidOn ? <p className="ec-faint">Add the acid, then tap a tube.</p> : a.reacts ? <><p><b>{a.cls}</b> fizzing: H₂ gas.</p>{rev.why && <EqBox kind="all" label="Reaction" text={a.eq} testId="acid-eq" />}</> : <p data-testid="acid-none"><b>No reaction.</b> {metalById(s.selMetal).sym} is below hydrogen in the series.</p>}</section>
            {rev.why && (<section className="ec-card ec-calc"><h3 className="ec-h">Why? From E⦵</h3><p>E⦵({metalById(s.selMetal).sym}) = {fmtV(a.E)} V; E⦵(H⁺ | H₂) = 0.00 V.</p>
              {a.reacts ? <><p data-testid="acid-g">{dGText(sheN(s.selMetal), a.ecell)}</p><span className="ec-pill ec-pill--ok">spontaneous</span></> : <span className="ec-pill ec-pill--bad">not spontaneous</span>}
              <p className="ec-faint" style={{ marginTop: 6 }}>{ACID_NOTES[s.selMetal] ?? "E⦵ predicts standard thermodynamic favourability, not reaction speed."}</p></section>)}
            <section className="ec-card"><h3 className="ec-h">Illustrative fizzing comparison</h3><p className="ec-faint">Not measured rates; surface films, concentration and other factors matter.</p><ol className="rb-rules" data-testid="fizz-order">{[...STRIPS].sort((x, y) => x.E - y.E).map((m) => <li key={m.id}>{m.sym} ({fmtV(m.E)} V): {acidClass(m.id).cls}</li>)}</ol></section></>)}
        </div>
      </main>
      <PredictBar question={pr.q} answer={pr.a} shown={predict} onToggle={() => setPredict((v) => !v)}>
        <div className="ec-actions"><button type="button" className="ec-btn" data-testid="reset" onClick={() => { set({ ...initial, tab: s.tab }); setStep(-1); setPhase(0); setPredict(false); }}>Reset</button></div>
      </PredictBar>
    </div>);
}
export default function DisplacementLab({ compact = false, standalone = false }) {
  return (<InteractiveFrame title="Displacement & Reactivity Lab" subtitle="Metal displacement and metals with acid" compact={compact} standalone={standalone} dashboard><Shell /></InteractiveFrame>);
}
