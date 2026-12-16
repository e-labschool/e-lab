import { useEffect, useMemo, useRef, useState } from "react";
import { Shuffle } from "lucide-react";
import InteractiveFrame from "../../components/interactive-shell/InteractiveFrame.jsx";
import SimulationActions from "../../components/interactive-shell/SimulationActions.jsx";
import { useSimulationPresentation } from "../../components/interactive-shell/SimulationPresentation.js";
import { ModeSwitch, NextBar } from "../shared-learn-explore/index.js";
import { Chips, EqBox, PredictBar, Electrons, IonKey, useEcEnv } from "../electrochem-shared/ui.jsx";
import { REACTIONS, reactionById, analyse, osSum, equationText, fmtOs, HALVES, halfById, solve, combine, countSide, stateText, stateBalanced } from "./model.js";

// REDOX BASICS -- two tabs: oxidation states (follow the electrons) and half-equation balancer.  Docs: docs/REDOX_SIMS.md.
const COL = { Cu: "#c4713d", O: "#ef4444", H: "#38bdf8", Mg: "#14b8a6", Fe: "#78716c", C: "#374151", Mn: "#a855f7", Cl: "#22c55e", Br: "#b45309", K: "#8b5cf6" };
const radius = (el) => (el === "H" ? 26 : el === "O" ? 32 : 38);
const osCol = (v) => (v > 0 ? "#c2410c" : v < 0 ? "#475569" : "#94a3b8");
const ALL = { states: true, changes: true, flow: true, who: true };

function learnStates(rx) {
  const a = analyse(rx); const ox = a.oxidised.map((x) => x.el).join(", "); const re = a.reduced.map((x) => x.el).join(", ");
  return [
    { title: "The reaction", cap: `${equationText(rx)}. Predict: which element gives electrons away, and which takes them?`, reveal: {} },
    { title: "Give every atom a number", cap: "The oxidation state is the charge an atom would have if all its bonds were ionic. Uncombined elements are 0; O is usually −2; H is +1; the numbers in a compound add up to its charge.", reveal: { states: true } },
    { title: "Spot the changes", cap: `Compare each element before and after: ${a.changes.map((x) => `${x.el} ${fmtOs(x.from)} → ${fmtOs(x.to)}`).join("; ")}. Every other atom keeps its number.`, reveal: { states: true, changes: true } },
    { title: "Follow the electrons", cap: `${ox}: the oxidation state goes UP, so it LOSES ${a.electrons} electron${a.electrons > 1 ? "s" : ""} in total. ${re}: it goes DOWN, so it GAINS ${a.electronsGained}. The electrons lost equal the electrons gained.`, reveal: { states: true, changes: true, flow: true } },
    { title: "Name the agents", cap: `${a.oxidised.map((x) => x.el).join(", ")} is oxidised, so ${a.reducingAgent.join(", ")} is the REDUCING agent. ${re} is reduced, so ${a.oxidisingAgent.join(", ")} is the OXIDISING agent. OIL RIG: Oxidation Is Loss, Reduction Is Gain.`, reveal: ALL },
  ];
}
const nextAsk = (steps, i) => { let k = i; while (k < steps.length && steps[k].ask === null) k += 1; return k; };

function StatesStage({ rx, rev, env }) {
  const a = useMemo(() => analyse(rx), [rx]);
  const changed = (el) => a.changes.find((c) => c.el === el);
  const sides = [rx.left, rx.right]; const GAP = 22; const SP = 46; const ARROW = 100;
  const speciesW = ({ s }) => s.groups.reduce((t, x) => t + 2 * radius(x.el), 0) + GAP * (s.groups.length - 1);
  const total = sides.reduce((t, side) => t + side.reduce((u, x) => u + speciesW(x), 0) + SP * (side.length - 1), 0) + ARROW;
  const k = Math.min(1.35, 840 / total); const cy = 190; const pos = { left: [], right: [] };
  let x = (900 - total * k) / 2;
  const place = (side, key) => side.forEach((it, i) => { const w = speciesW(it); const gs = []; let gx = x; for (const gr of it.s.groups) { const r = radius(gr.el); gs.push({ ...gr, cx: gx + r * k, r: r * k }); gx += (2 * r + GAP) * k; } pos[key].push({ it, gs, mid: x + (w * k) / 2, plusAt: x + w * k + (SP * k) / 2 }); x += w * k + SP * k; });
  place(rx.left, "left"); const endLeft = x - SP * k; const arrowX = endLeft + (ARROW * k) / 2; x = endLeft + ARROW * k; place(rx.right, "right");
  const oxG = pos.left.flatMap((p) => p.gs).find((g) => a.oxidised.some((c) => c.el === g.el && c.from === g.os));
  const reG = pos.left.flatMap((p) => p.gs).find((g) => a.reduced.some((c) => c.el === g.el && c.from === g.os));
  const flowD = oxG && reG ? `M${oxG.cx} ${cy - oxG.r - 70} Q${(oxG.cx + reG.cx) / 2} ${cy - Math.max(oxG.r, reG.r) - 150} ${reG.cx} ${cy - reG.r - 70}` : null;
  const Atom = ({ g, key2 }) => {
    const c = changed(g.el); const hi = rev.changes && c; const ring = hi ? (c.dir === "ox" ? "#c2410c" : "#1d4ed8") : "#fff";
    return (<g key={key2} data-testid={`atom-${g.el}`} data-os={g.os}>
      <circle cx={g.cx} cy={cy} r={g.r} fill={COL[g.el] ?? "#64748b"} stroke={ring} strokeWidth={hi ? 7 : 3} />
      <text x={g.cx} y={cy + (g.n > 1 ? -2 : 8)} textAnchor="middle" style={{ fontSize: g.r * 0.8, fontWeight: 900 }} fill="#fff">{g.el}</text>
      {g.n > 1 && <text x={g.cx} y={cy + g.r * 0.62} textAnchor="middle" style={{ fontSize: g.r * 0.46, fontWeight: 800 }} fill="#fff">×{g.n}</text>}
      {rev.states && (<g data-testid={`os-${g.el}`}><rect x={g.cx - 30} y={cy - g.r - 40} width="60" height="30" rx="15" fill={osCol(g.os)} stroke={hi ? ring : "none"} strokeWidth="3" /><text x={g.cx} y={cy - g.r - 19} textAnchor="middle" style={{ fontSize: 18, fontWeight: 900 }} fill="#fff">{fmtOs(g.os)}</text></g>)}
      {hi && <g><rect x={g.cx - 62} y={cy + g.r + 8} width="124" height="26" rx="13" fill={c.dir === "ox" ? "#c2410c" : "#1d4ed8"} /><text x={g.cx} y={cy + g.r + 26} textAnchor="middle" style={{ fontSize: 13, fontWeight: 800 }} fill="#fff">{c.dir === "ox" ? "OXIDISED" : "REDUCED"}</text></g>}
    </g>);
  };
  return (
    <svg className="ec-svg" viewBox="0 0 900 540" role="img" aria-label={`${equationText(rx)}. ${a.changes.map((c) => `${c.el} goes from ${fmtOs(c.from)} to ${fmtOs(c.to)}`).join(", ")}.`} data-testid="stage-states">
      {[...pos.left, ...pos.right].map((p, i) => (<g key={i}>{p.it.s && p.gs.map((g, j) => <Atom key={j} g={g} />)}<text x={p.mid} y={cy + 110} textAnchor="middle" style={{ fontSize: 26, fontWeight: 800 }}>{p.it.c > 1 ? p.it.c : ""}{p.it.s.f}</text></g>))}
      {pos.left.slice(0, -1).map((p, i) => <text key={`pl${i}`} x={p.plusAt} y={cy + 8} textAnchor="middle" style={{ fontSize: 34, fontWeight: 800 }}>+</text>)}
      {pos.right.slice(0, -1).map((p, i) => <text key={`pr${i}`} x={p.plusAt} y={cy + 8} textAnchor="middle" style={{ fontSize: 34, fontWeight: 800 }}>+</text>)}
      <text x={arrowX} y={cy + 14} textAnchor="middle" style={{ fontSize: 56, fontWeight: 900 }} fill="#4338ca">→</text>
      {rev.flow && flowD && <><path d={flowD} fill="none" stroke="#f97316" strokeWidth="2" strokeDasharray="5 6" opacity="0.7" /><Electrons d={flowD} on dir={1} n={5} dur={3} reduced={env.reduced} /><text x={(oxG.cx + reG.cx) / 2} y={cy - Math.max(oxG.r, reG.r) - 112} textAnchor="middle" style={{ fontSize: 15, fontWeight: 800 }}>{a.electrons} e⁻ transferred</text></>}
      {rev.changes && a.changes.length > 0 && (<g data-testid="bookkeeping">{a.changes.map((c, i) => { const w = 410; const bx = 450 - (a.changes.length * w + (a.changes.length - 1) * 16) / 2 + i * (w + 16); return (<g key={c.el}><rect x={bx} y="372" width={w} height="118" rx="16" fill={c.dir === "ox" ? "rgba(194,65,12,0.12)" : "rgba(29,78,216,0.12)"} stroke={c.dir === "ox" ? "#c2410c" : "#1d4ed8"} strokeWidth="3" />
        <text x={bx + w / 2} y="402" textAnchor="middle" style={{ fontSize: 17, fontWeight: 900 }} fill={c.dir === "ox" ? "#c2410c" : "#1d4ed8"}>{c.el}: {fmtOs(c.from)} → {fmtOs(c.to)}   {c.dir === "ox" ? "OXIDATION" : "REDUCTION"}</text>
        <text x={bx + w / 2} y="436" textAnchor="middle" style={{ fontSize: 18, fontWeight: 700 }}>{c.perAtom} e⁻ per atom × {c.atoms} atom{c.atoms > 1 ? "s" : ""}</text>
        <text x={bx + w / 2} y="470" textAnchor="middle" style={{ fontSize: 22, fontWeight: 900 }}>{c.dir === "ox" ? `loses ${c.e} e⁻` : `gains ${c.e} e⁻`}</text></g>); })}</g>)}
      {!rev.changes && <text x="450" y="420" textAnchor="middle" style={{ fontSize: 16, fontWeight: 600 }} fill="#5a6192">{rev.states ? "Which atoms changed their oxidation state?" : ""}</text>}
      {!rev.states && <text x="450" y="60" textAnchor="middle" style={{ fontSize: 17, fontWeight: 700 }}>What is the oxidation state of each atom?</text>}
    </svg>);
}

function BalanceStage({ half, steps, idx, shown, value, setValue, onCheck, onShow, feedback, learn, combo }) {
  const cur = idx < steps.length ? steps[idx] : null; const doneState = steps[Math.min(idx, steps.length) - 1].state; const finished = idx >= steps.length;
  return (
    <div className="rb-stage" data-testid="stage-balance">
      <div className="rb-eq" data-testid="rb-eq" aria-live="polite">{stateText(doneState)}</div>
      <div className="rb-sub"><span className="ec-pill ec-pill--ok">{half.medium === "alkaline" ? "alkaline solution" : "acidic solution"}</span>{finished && <span className={"ec-pill " + (stateBalanced(doneState) ? "ec-pill--ok" : "ec-pill--bad")} data-testid="rb-done">{stateBalanced(doneState) ? "atoms and charge balanced" : "not balanced"}</span>}</div>
      <ol className="rb-steps">
        {steps.map((s, i) => {
          const done = i < idx; const now = i === idx;
          return (<li key={s.id} className={"rb-step" + (done ? " is-done" : now ? " is-now" : "")} data-testid={`rb-step-${s.id}`}>
            <span className="rb-n">{done ? "✓" : i + 1}</span>
            <div className="rb-body"><b>{s.title}</b>
              {done && <span className="rb-note">{s.note}</span>}
              {now && !learn && s.ask && (<div className="rb-ask"><span>{s.ask}</span>
                <div className="rb-stepper"><button type="button" aria-label="one fewer" onClick={() => setValue(Math.max(0, value - 1))} data-testid="rb-minus">−</button><output data-testid="rb-value">{value}</output><button type="button" aria-label="one more" onClick={() => setValue(Math.min(20, value + 1))} data-testid="rb-plus">+</button></div>
                <button type="button" className="ec-btn ec-btn--go" onClick={onCheck} data-testid="rb-check">Check</button><button type="button" className="ec-btn" onClick={onShow} data-testid="rb-show">Show me</button>
                {feedback && <p className={"rb-fb" + (feedback.ok ? " ok" : "")} role="status" data-testid="rb-feedback">{feedback.text}</p>}</div>)}
              {now && learn && <span className="rb-note">{s.note}</span>}
              {!done && !now && <span className="rb-note rb-lock">locked until the step before is done</span>}</div></li>);
        })}
      </ol>
      {finished && combo && (<div className="rb-combine" data-testid="rb-combine"><b>Combine with {halfById(half.partner).name}</b>
        <span>x{combo.reductionX} the reduction half, x{combo.oxidationX} the oxidation half: {combo.electrons} electrons each, so they cancel.</span>
        <span className="rb-overall" data-testid="rb-overall">{combo.text}</span></div>)}
    </div>);
}

function Shell() {
  const { frameRef, simulationId, isViewport } = useSimulationPresentation(); const env = useEcEnv();
  const [tab, setTab] = useState("states"); const [rid, setRid] = useState(REACTIONS[0].id); const [hid, setHid] = useState(HALVES[0].id);
  const [mode, setMode] = useState("explore"); const [step, setStep] = useState(-1); const [predict, setPredict] = useState(false);
  const [idx, setIdx] = useState(1); const [value, setValue] = useState(1); const [feedback, setFeedback] = useState(null);
  const rx = reactionById(rid); const half = halfById(hid); const steps = useMemo(() => solve(half), [half]);
  const a = useMemo(() => analyse(rx), [rx]); const lsteps = useMemo(() => learnStates(rx), [rx]);
  const combo = useMemo(() => combine(half, halfById(half.partner)), [half]);
  const restart = () => { setIdx(nextAsk(steps, 1)); setValue(1); setFeedback(null); };
  useEffect(() => { restart(); setStep(-1); setPredict(false); }, [hid, tab]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setStep(-1); setPredict(false); }, [rid, mode]);
  const sRef = useRef({}); sRef.current = { tab, rid, hid, idx };
  useEffect(() => { const h = { getState: () => sRef.current }; globalThis.__EC_REDOX = h; return () => { if (globalThis.__EC_REDOX === h) delete globalThis.__EC_REDOX; }; }, []);
  const learn = mode === "learn";
  const rev = tab === "states" ? (learn ? (lsteps[step]?.reveal ?? {}) : ALL) : {};
  const hint = (st) => { const prev = steps[idx - 1].state; const c = (side) => countSide(side); const l = c(prev.L); const r = c(prev.R);
    if (st.id === "atoms") return `Count the ${Object.keys(half.from.el).find((e) => e !== "O" && e !== "H")} atoms: left ${l.el[Object.keys(half.from.el).find((e) => e !== "O" && e !== "H")] ?? 0}, right ${r.el[Object.keys(half.from.el).find((e) => e !== "O" && e !== "H")] ?? 0}.`;
    if (st.id === "oxygen") return `Count the O atoms: left ${l.el.O ?? 0}, right ${r.el.O ?? 0}. Each H₂O supplies one O.`;
    if (st.id === "hydrogen") return `Count the H atoms: left ${l.el.H ?? 0}, right ${r.el.H ?? 0}. Each H⁺ supplies one H.`;
    if (st.id === "alkaline") return "Add the same number of OH⁻ as there are H⁺, to BOTH sides. Then H⁺ + OH⁻ → H₂O.";
    return `Count the charge: left ${l.q}, right ${r.q}. Each electron is −1.`; };
  const onCheck = () => { const st = steps[idx]; if (value === st.answer) { setFeedback({ ok: true, text: "Correct." }); setIdx(nextAsk(steps, idx + 1)); setValue(1); setTimeout(() => setFeedback(null), 0); } else setFeedback({ ok: false, text: `Not quite. ${hint(st)}` }); };
  const onShow = () => { setValue(steps[idx].answer); setFeedback({ ok: true, text: `${steps[idx].note}. Press Check.` }); };
  const applyLearn = (i) => { setStep(i); setIdx(i < 0 ? 1 : nextAsk(steps, 1) <= i + 1 ? i + 2 : 1); };
  const bsteps = steps.filter((s, i) => i > 0);
  const tabs = [["states", "Oxidation states", "follow the electrons"], ["balance", "Balance equations", "half-equations"]];
  const pr = tab === "states" ? { q: "Which atom is oxidised, and which is reduced?", a: `${a.oxidised.map((x) => `${x.el} (${fmtOs(x.from)} → ${fmtOs(x.to)})`).join(", ")} is oxidised: it loses ${a.electrons} e⁻. ${a.reduced.map((x) => `${x.el} (${fmtOs(x.from)} → ${fmtOs(x.to)})`).join(", ")} is reduced. Reducing agent: ${a.reducingAgent.join(", ")}. Oxidising agent: ${a.oxidisingAgent.join(", ")}.` } : { q: `How many electrons balance the charge in ${half.name}?`, a: `${steps[steps.length - 1].answer} electron${steps[steps.length - 1].answer > 1 ? "s" : ""}, on the ${steps[steps.length - 1].side}: ${stateText(steps[steps.length - 1].state)}.` };
  const keyItems = [{ c: "#c2410c", label: "positive oxidation state" }, { c: "#475569", label: "negative oxidation state" }, { c: "#94a3b8", label: "zero (free element)" }, { c: "#f97316", label: "electrons (e⁻)" }];
  const rules = useMemo(() => { const all = [...rx.left, ...rx.right].map((x) => x.s); const R = [];
    if (all.some((s) => s.groups.length === 1 && s.q === 0 && s.groups[0].os === 0)) R.push("An uncombined element is 0.");
    if (all.some((s) => s.groups.length === 1 && s.q !== 0)) R.push("A simple ion has an oxidation state equal to its charge.");
    if (all.some((s) => s.groups.length > 1 && s.groups.some((g) => g.el === "O" && g.os === -2))) R.push("Oxygen is −2 in oxides.");
    if (all.some((s) => s.groups.length > 1 && s.groups.some((g) => g.el === "H" && g.os === 1))) R.push("Hydrogen is +1 with non-metals.");
    if (all.some((s) => s.groups.some((g) => g.el === "K"))) R.push("Group 1 metals are +1; halides in a salt are −1.");
    R.push("In a compound the numbers add up to the charge (0 for a neutral compound)."); return R; }, [rx]);
  const sums = [...rx.left, ...rx.right].map((x) => x.s).filter((s, i, arr) => arr.findIndex((y) => y.f === s.f) === i && s.groups.length > 0);
  const dispState = steps[Math.min(idx, steps.length) - 1].state; const cnt = { L: countSide(dispState.L), R: countSide(dispState.R) };
  const rowsEl = [...new Set([...Object.keys(cnt.L.el), ...Object.keys(cnt.R.el)])];
  return (
    <div ref={env.rootRef} className="ec-root elab-sim" data-testid="redox-basics" data-layout={env.layout} data-theme={env.dark ? "dark" : "light"} data-viewport={isViewport ? "1" : "0"} data-tab={tab}>
      <header className="ec-header">
        <div className="ec-brand"><span className="ec-logo" aria-hidden="true"><Shuffle size={19} /></span><div><h2 className="ec-title">Redox Basics</h2><p className="ec-sub">Follow the electrons: oxidation states, oxidising and reducing agents, and balancing half-equations.</p></div></div>
        <div className="ec-tabs" role="tablist" aria-label="Redox topic">{tabs.map(([id, l, sm]) => (<button key={id} type="button" role="tab" aria-selected={tab === id} className={"ec-tab" + (tab === id ? " is-on" : "")} data-testid={`tab-${id}`} onClick={() => setTab(id)}>{l}<small>{sm}</small></button>))}</div>
        <div className="ec-actions"><ModeSwitch mode={mode} onChange={(m) => { setMode(m); setStep(-1); if (m === "learn") restart(); }} testId="ec-mode" /><SimulationActions targetRef={frameRef} simulationId={simulationId} iconOnly /></div>
      </header>
      <main className="ec-body ec-body--wide">
        <div className="ec-col ec-left">
          {tab === "states"
            ? <section className="ec-card"><h3 className="ec-h">Choose a reaction</h3><Chips items={REACTIONS.map((r) => ({ id: r.id, label: r.name, sub: r.sub }))} value={rid} onPick={setRid} label="Reaction" wide /></section>
            : <section className="ec-card"><h3 className="ec-h">Choose a half-equation</h3><Chips items={HALVES.map((h) => ({ id: h.id, label: h.name, sub: h.medium }))} value={hid} onPick={setHid} label="Half-equation" wide /></section>}
          <IonKey items={tab === "states" ? keyItems : [{ c: "#16a34a", label: "step done" }, { c: "#4338ca", label: "your turn" }, { c: "#9aa3c4", label: "locked" }]} />
        </div>
        <section className="ec-stagecard" aria-label="Redox diagram">
          {tab === "states" ? <StatesStage rx={rx} rev={rev} env={env} />
            : <BalanceStage half={half} steps={steps} idx={idx} value={value} setValue={setValue} onCheck={onCheck} onShow={onShow} feedback={feedback} learn={learn} combo={combo} />}
          {learn && <div className="ec-learnwrap"><NextBar index={step} total={tab === "states" ? lsteps.length : bsteps.length} title={tab === "states" ? lsteps[step]?.title : bsteps[step]?.title} caption={tab === "states" ? lsteps[step]?.cap : bsteps[step]?.note}
            onNext={() => { const n = Math.min(step + 1, (tab === "states" ? lsteps.length : bsteps.length) - 1); setStep(n); if (tab === "balance") setIdx(Math.min(steps.length, n + 2)); }}
            onBack={() => { const n = Math.max(step - 1, 0); setStep(n); if (tab === "balance") setIdx(Math.min(steps.length, n + 2)); }} onFinish={() => { setMode("explore"); setStep(-1); restart(); }} endHint="That is the whole method. Try Explore to do it yourself." /></div>}
        </section>
        <div className="ec-col ec-right">
          {tab === "states" ? (<>
            <section className="ec-card"><h3 className="ec-h">Who does what?</h3>
              {rev.who ? (<>{a.oxidised.map((x) => <EqBox key={x.el} kind="ox" label="Oxidised" text={`${x.el}: ${fmtOs(x.from)} → ${fmtOs(x.to)}, loses ${x.e} e⁻. ${a.reducingAgent[0]} is the REDUCING agent.`} testId="who-ox" />)}
                {a.reduced.map((x) => <EqBox key={x.el} kind="re" label="Reduced" text={`${x.el}: ${fmtOs(x.from)} → ${fmtOs(x.to)}, gains ${x.e} e⁻. ${a.oxidisingAgent[0]} is the OXIDISING agent.`} testId="who-re" />)}
                <EqBox kind="all" label="Electrons" text={`lost ${a.electrons} = gained ${a.electronsGained}`} testId="e-count" /></>) : <p className="ec-faint">Step through, or use Explore, to see who is oxidised and who is reduced.</p>}</section>
            <section className="ec-card"><h3 className="ec-h">Check the numbers</h3><ul className="rb-sums" data-testid="sums">{sums.map((s) => (<li key={s.f}><b>{s.f}</b>: {s.groups.map((g) => `${g.n > 1 ? `${g.n}×` : ""}(${fmtOs(g.os)})`).join(" + ")} = {osSum(s)} {osSum(s) === s.q ? "✓" : "✗"}</li>))}</ul></section>
            <section className="ec-card"><h3 className="ec-h">Rules used</h3><ul className="rb-rules">{rules.map((r) => <li key={r}>{r}</li>)}</ul></section></>)
          : (<>
            <section className="ec-card"><h3 className="ec-h">Atom and charge checker</h3>
              <table className="ec-table" data-testid="checker"><thead><tr><th></th><th>left</th><th>right</th><th></th></tr></thead><tbody>
                {rowsEl.map((e) => (<tr key={e}><td>{e}</td><td>{cnt.L.el[e] ?? 0}</td><td>{cnt.R.el[e] ?? 0}</td><td>{(cnt.L.el[e] ?? 0) === (cnt.R.el[e] ?? 0) ? "✓" : "✗"}</td></tr>))}
                <tr><td>charge</td><td>{cnt.L.q}</td><td>{cnt.R.q}</td><td>{cnt.L.q === cnt.R.q ? "✓" : "✗"}</td></tr></tbody></table></section>
            <section className="ec-card"><h3 className="ec-h">The method</h3><ol className="rb-rules"><li>Balance atoms other than O and H.</li><li>Balance O with H₂O.</li><li>Balance H with H⁺.</li><li>Alkali only: swap H⁺ for OH⁻.</li><li>Balance charge with e⁻.</li></ol>
              <p className="ec-faint" style={{ marginTop: 6 }}>Electrons on the LEFT: reduction. On the RIGHT: oxidation.</p></section></>)}
        </div>
      </main>
      <PredictBar question={pr.q} answer={pr.a} shown={predict} onToggle={() => setPredict((v) => !v)}>
        <div className="ec-actions"><button type="button" className="ec-btn" data-testid="reset" onClick={() => { restart(); setStep(-1); }}>Reset</button></div>
      </PredictBar>
    </div>);
}

export default function RedoxBasics({ compact = false, standalone = false }) {
  return (<InteractiveFrame title="Redox Basics" subtitle="Oxidation states and half-equations" compact={compact} standalone={standalone} dashboard><Shell /></InteractiveFrame>);
}
