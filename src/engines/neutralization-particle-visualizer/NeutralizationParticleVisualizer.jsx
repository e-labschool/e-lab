import { useEffect, useMemo, useReducer, useRef, useState, useId } from "react";
import InteractiveFrame from "../../components/interactive-shell/InteractiveFrame.jsx";
import { useSimulationPresentation } from "../../components/interactive-shell/SimulationPresentation.js";
import "../../lib/acidbase/acidbase-ui.css";
import "./Neutralization.css";
import { formatPH } from "../../lib/acidbase/format.js";
import { strongPH } from "../../lib/acidbase/solver.js";
import { neutralisation, MIN_PARTICLES, MAX_PARTICLES, BEAKER_CM3 } from "./lib/model.js";
import { createWorld, startMix, stepWorld, stepPair, nextPair, TYPES, BEAKERS } from "./lib/sim.js";

const DEFAULT_N = 4;
const prefersReduced = () => typeof window !== "undefined" && window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function Beaker({ b, label, sub, sub2, fillColour }) {
  const id = useId().replace(/:/g,"");
  const top = b.y - 22; // meniscus a little above the particle area
  return (
    <g>
      <defs><linearGradient id={`neu-liquid-${id}`} x1="0" y1="0" x2="0" y2="1"><stop stopColor={fillColour} stopOpacity=".40"/><stop offset="1" stopColor={fillColour} stopOpacity=".18"/></linearGradient></defs>
      <path d={`M${b.x - 8} ${top - 30} V${b.y + b.h + 4} Q${b.x - 8} ${b.y + b.h + 16} ${b.x + 6} ${b.y + b.h + 16} H${b.x + b.w - 6} Q${b.x + b.w + 8} ${b.y + b.h + 16} ${b.x + b.w + 8} ${b.y + b.h + 4} V${top - 30}`} fill="none" stroke="#94a3b8" strokeWidth="3" />
      <path d={`M${b.x - 12} ${top - 30} h-6 M${b.x + b.w + 12} ${top - 30} h6`} stroke="#94a3b8" strokeWidth="3" />
      <path d={`M${b.x - 5} ${top} H${b.x + b.w + 5} V${b.y + b.h + 4} Q${b.x + b.w + 5} ${b.y + b.h + 13} ${b.x + b.w - 6} ${b.y + b.h + 13} H${b.x + 6} Q${b.x - 5} ${b.y + b.h + 13} ${b.x - 5} ${b.y + b.h + 4} Z`} fill={`url(#neu-liquid-${id})`} />
      <path d={`M${b.x - 1} ${top-19} V${b.y+b.h-5}`} stroke="#d1e1f5" strokeOpacity=".16" strokeWidth="4" strokeLinecap="round"/>
      <line x1={b.x - 5} x2={b.x + b.w + 5} y1={top} y2={top} stroke="#cbd5e1" strokeWidth="1.5" />
      <text x={b.x + b.w / 2} y={b.y + b.h + 38} textAnchor="middle" fontSize="15" fontWeight="700" fill="#f1f5f9">{label}</text>
      {sub && <text x={b.x + b.w / 2} y={b.y + b.h + 55} textAnchor="middle" fontSize="12" fill="#b9c4d4">{sub}</text>}
      {sub2 && <text x={b.x + b.w / 2} y={b.y + b.h + 73} textAnchor="middle" fontSize="12.5" fontWeight="700" fill="#5eead4">{sub2}</text>}
    </g>
  );
}

function Body() {
  const { isViewport } = useSimulationPresentation();
  const [nA, setNA] = useState(DEFAULT_N);
  const [nB, setNB] = useState(DEFAULT_N);
  const worldRef = useRef(null);
  const [, redraw] = useReducer((x) => x + 1, 0);
  const [stage, setStage] = useState("separate");
  const [paused, setPaused] = useState(false);
  const pauseRef = useRef(false);
  const setMotionPaused = value => { pauseRef.current = value; setPaused(value); };
  const [emphasis, setEmphasis] = useState("all");
  const rafRef = useRef(0);
  const m = useMemo(() => neutralisation(nA, nB), [nA, nB]);

  function build(a, b) { worldRef.current = createWorld(a, b); setStage("separate"); setMotionPaused(false); redraw(); }
  useEffect(() => { build(nA, nB); return () => cancelAnimationFrame(rafRef.current); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Animation loop runs ONLY while particles are moving (separate beakers drift; mixing runs; stops at "done").
  useEffect(() => {
    if (paused || stage === "done" || (stage === "separate" && prefersReduced())) return;
    let last = null; let alive = true;
    function tick(now) {
      if (!alive || pauseRef.current) return;
      const dt = last == null ? 0 : Math.min(0.05, (now - last) / 1000); last = now;
      const w = worldRef.current; if (!w) { rafRef.current = requestAnimationFrame(tick); return; }
      if (w.stage !== "done") stepWorld(w, dt, false);
      if (w.stage === "done" && stage !== "done") setStage("done");
      redraw();
      if (w.stage !== "done") rafRef.current = requestAnimationFrame(tick);
    }
    rafRef.current = requestAnimationFrame(tick);
    return () => { alive = false; cancelAnimationFrame(rafRef.current); };
  }, [stage, paused]);

  function changeCounts(a, b) { setNA(a); setNB(b); build(a, b); }
  function mix(stepwise = false) {
    const w = worldRef.current; if (!w || w.stage !== "separate") return;
    startMix(w); setStage("mixing"); setMotionPaused(stepwise); redraw();
    if (prefersReduced() && !stepwise) { stepWorld(w, 0.01, true); while (w.stage !== "done") stepWorld(w, 0.01, true); setStage("done"); redraw(); }
  }
  function reactOne() {
    const w = worldRef.current;
    if (!w || w.stage !== "mixing") return;
    setMotionPaused(true); stepPair(w); setStage(w.stage); redraw();
  }
  function playPause() {
    if (stage !== "mixing") return;
    if (paused && prefersReduced()) { const w = worldRef.current; if (w) { stepWorld(w, 0.01, true); setStage(w.stage); redraw(); } }
    setMotionPaused(!paused);
  }
  const replay = () => build(nA, nB);
  const reset = () => { setEmphasis("all"); setNA(DEFAULT_N); setNB(DEFAULT_N); build(DEFAULT_N, DEFAULT_N); };

  const w = worldRef.current;
  const done = stage === "done";
  const separate = stage === "separate";
  const activePair = paused && !done ? nextPair(w) : null;
  const reacted = w?.reacted ?? 0;
  const counts = Object.fromEntries(Object.keys(TYPES).map(type => [type, w?.particles.filter(p => p.type === type).length ?? (type === "H" || type === "CL" ? nA : type === "NA" || type === "OH" ? nB : 0)]));
  const phase = separate ? "Separate solutions" : done ? "Reaction complete" : paused ? "Paused — inspect the next pair" : "Reacting";
  const status = separate ? "Two solutions, not yet mixed." : done
    ? (m.result === "neutral" ? `All ${m.reacted} H\u207A and OH\u207B pairs reacted: no stoichiometric excess remains, so the solution is neutral (pH ${formatPH(m.pH)}).` : `${m.reacted} pairs reacted. ${m.limiting} was the limiting reagent; ${m.result === "acidic" ? `${m.excessH} H\u207A` : `${m.excessOH} OH\u207B`} left over, so the solution is ${m.result} (pH ${formatPH(m.pH)}).`)
    : `Mixing: ${w ? w.reacted : 0} of ${m.reacted} pairs have reacted.`;

  return (
    <section className={"ab-root neu sim-surface-dark" + (isViewport ? " is-viewport" : "")}>
      <div className="neu-main">
        <div className="ab-panel neu-stage">
          <div className="neu-stage-head"><strong data-testid="neu-phase">{phase}</strong><span data-testid="neu-progress">{reacted} / {m.reacted} pairs reacted</span>{paused && <small className="neu-pair-key">{!done && "Amber: next pair"}{!done && reacted > 0 && " · "}{reacted > 0 && "Teal: newest water"}</small>}</div>
          <svg viewBox={separate ? "0 82 600 346" : "80 82 440 346"} className="ab-svg neu-svg" role="img" aria-label={`Particle diagram: ${nA} HCl formula units and ${nNaOHText(nB)} ${separate ? "in separate beakers" : done ? "after mixing" : "mixing"}. ${status}`}>
            {separate ? (<>
              <Beaker b={BEAKERS.left} label="HCl(aq)" sub={`${m.cHCl.toFixed(3)} mol dm\u207B\u00B3, ${BEAKER_CM3.toFixed(1)} cm\u00B3`} sub2={`pH ${formatPH(strongPH(m.cHCl))}`} fillColour="#a85b50" />
              <Beaker b={BEAKERS.right} label="NaOH(aq)" sub={`${m.cNaOH.toFixed(3)} mol dm\u207B\u00B3, ${BEAKER_CM3.toFixed(1)} cm\u00B3`} sub2={`pH ${formatPH(strongPH(-m.cNaOH))}`} fillColour="#5367c3" />
            </>) : (
              <Beaker b={BEAKERS.mixed} label={done ? "Final solution" : "Mixed solution"} sub={`${2 * BEAKER_CM3} cm\u00B3`} sub2={done ? `pH ${formatPH(m.pH)} (${m.result})` : null} fillColour="#628cae" />
            )}
            {activePair?.h && activePair?.o && <line x1={activePair.h.x} y1={activePair.h.y} x2={activePair.o.x} y2={activePair.o.y} stroke="#fbbf24" strokeWidth="1.8" strokeDasharray="5 4" data-testid="neu-next-pair" />}
            {w && w.particles.map((p) => { const t = TYPES[p.type]; return (
              <g key={p.id} data-ion={p.type} data-particle={p.id} opacity={emphasis === "spectators" && !["NA","CL"].includes(p.type) ? .32 : emphasis === "reactive" && ["NA","CL"].includes(p.type) ? .32 : 1}>
                {(p.state === "pairing" || p.id === activePair?.h?.id || p.id === activePair?.o?.id) && <circle cx={p.x} cy={p.y} r={t.r+4} fill="none" stroke="#fbbf24" strokeWidth="1.9"/>}
                {paused && p.id === w.lastProductId && <circle cx={p.x} cy={p.y} r={t.r+4} fill="none" stroke="#5eead4" strokeWidth="2" data-testid="neu-new-water"/>}
                <circle cx={p.x} cy={p.y} r={t.r} fill={t.colour} stroke="#0e1520" strokeWidth="1"/>
                <text x={p.x} y={p.y+3.5} textAnchor="middle" fontSize={p.type === "OH" || p.type === "W" ? 8.5 : 9.5} fontWeight="700" fill="#fff">{t.label}</text>
              </g>); })}
          </svg>
          <div className="neu-counts" aria-label="Current representative particle counts" data-testid="neu-counts">
            {Object.entries(TYPES).map(([key,t]) => <div key={key} data-count-type={key} data-count={counts[key]}><span><i style={{background:t.colour}}/>{key === "W" ? "H₂O formed" : t.label}</span><b>{counts[key]}</b><small>{key === "W" ? "Net product" : key === "NA" || key === "CL" ? "Spectator" : "Reactive"}</small></div>)}
          </div>
          <div className="neu-focus" role="group" aria-label="Highlight particles">
            {[["all","All particles"],["reactive","Reactive ions"],["spectators","Spectators"]].map(([id,label]) => <button key={id} type="button" className="sim-btn ab-btn" onClick={() => setEmphasis(id)} aria-pressed={emphasis === id}>{label}</button>)}
          </div>
        </div>
        <div className="neu-side">
          <div className="ab-panel neu-ctl">
            <label className="ab-field">Amount of HCl: {nA} particles ({nA} mmol)
              <input type="range" min={MIN_PARTICLES} max={MAX_PARTICLES} value={nA} disabled={!separate} aria-label="Amount of HCl in particles" onChange={(e) => changeCounts(Number(e.target.value), nB)} /></label>
            <label className="ab-field">Amount of NaOH: {nB} particles ({nB} mmol)
              <input type="range" min={MIN_PARTICLES} max={MAX_PARTICLES} value={nB} disabled={!separate} aria-label="Amount of NaOH in particles" onChange={(e) => changeCounts(nA, Number(e.target.value))} /></label>
            <p className="ab-note">1 particle = 1.0 mmol in 25.0 cm{"\u00B3"}. {separate ? "Choose the amounts, then mix." : "Press Replay to change the amounts."}</p>
            <div className="ab-btns">
              <button type="button" className="sim-btn sim-btn--primary ab-btn" disabled={!separate} onClick={() => mix(false)}>Mix</button>
              <button type="button" className="sim-btn ab-btn" disabled={!separate} onClick={() => mix(true)} data-testid="neu-stepwise">Mix stepwise</button>
              <button type="button" className="sim-btn ab-btn" disabled={separate || done} onClick={playPause} data-testid="neu-pause">{paused ? "Resume" : "Pause"}</button>
              <button type="button" className="sim-btn ab-btn" disabled={separate || done} onClick={reactOne} data-testid="neu-step-pair">React 1 pair</button>
              <button type="button" className="sim-btn ab-btn" disabled={separate} onClick={replay}>Replay</button>
              <button type="button" className="sim-btn ab-btn" onClick={reset}>Reset</button>
            </div>
          </div>
          <div className="ab-panel neu-out" aria-live="polite">
            <p className="neu-status" data-testid="status">{status}</p>
            {done ? <table className="ab-table"><tbody>
              <tr><th scope="row">Limiting reagent</th><td>{m.limiting === "none" ? "none (equal amounts)" : m.limiting}</td></tr>
              <tr><th scope="row">Left over</th><td>{m.excessH ? `${m.excessH} mmol H\u207A` : m.excessOH ? `${m.excessOH} mmol OH\u207B` : "nothing"}</td></tr>
              <tr><th scope="row">Final pH (50 cm{"\u00B3"})</th><td>{formatPH(m.pH)} ({m.result})</td></tr>
            </tbody></table> : <p className="ab-note">Predict the limiting reagent and final pH. The final result appears when all possible pairs have reacted.</p>}
          </div>
          <div className="ab-panel neu-eqs" data-testid="equations">
            <details className="neu-equation-detail"><summary>Formula and full ionic equations</summary><p><span className="neu-k">Formula</span> HCl(aq) + NaOH(aq) {"\u2192"} NaCl(aq) + H{"\u2082"}O(l)</p>
            <p><span className="neu-k">Ionic</span> H{"\u207A"}(aq) + <s className="neu-spec">Cl{"\u207B"}(aq)</s> + <s className="neu-spec">Na{"\u207A"}(aq)</s> + OH{"\u207B"}(aq) {"\u2192"} <s className="neu-spec">Na{"\u207A"}(aq)</s> + <s className="neu-spec">Cl{"\u207B"}(aq)</s> + H{"\u2082"}O(l)</p></details>
            <p><span className="neu-k">Net ionic</span> <strong>H{"\u207A"}(aq) + OH{"\u207B"}(aq) {"\u2192"} H{"\u2082"}O(l)</strong></p>
            <p className="ab-note">Crossed-out ions are spectator ions: they are present before and after and do not take part. H{"\u207A"} is shorthand for hydrated H₃O⁺. With H₃O⁺ the net ionic equation is H₃O⁺ + OH⁻ → 2H₂O. Only net water formed is counted; bulk solvent water and trace ions from water autoionisation are not drawn. Illustrative sequence, not actual reaction kinetics.</p>
          </div>
        </div>
      </div>
    </section>
  );
}
const nNaOHText = (n) => `${n} NaOH formula units`;

export default function NeutralizationParticleVisualizer({ compact = false, standalone = false }) {
  return (
    <InteractiveFrame title="Neutralization Particle Visualizer" subtitle="What happens when HCl and NaOH solutions mix?" compact={compact} standalone={standalone}>
      <Body />
    </InteractiveFrame>
  );
}
