import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useElementSize, useIsDark } from "../mole-lab/ui/hooks.js";
import useReducedMotion from "../shared-3d/useReducedMotion.js";
import "../../components/simulation/SimulationDashboard.css"; // frame (.sd-frame*) rules shared by every dashboard-framed simulation
import "./electrochem.css";

// Shared pieces for the three electrochemistry simulations: layout shell, controls and SVG parts.  Animation is DECLARATIVE (SVG animateMotion), so the
// page re-renders only when state changes.  With reduced motion the moving dots are replaced by static arrows and a text label.
export const layoutOf = (w) => (w < 760 ? "narrow" : w < 1060 ? "medium" : "wide");
export function useEcEnv() {
  const rootRef = useRef(null); const size = useElementSize(rootRef); const dark = useIsDark(); const reduced = useReducedMotion();
  return { rootRef, layout: layoutOf(size.width), dark, reduced };
}
/** Simulated clock: while `on`, calls onTick(dtSeconds) about 10 times a second.  Tests may set globalThis.__EC_DT to fix the step. */
export function useTicker(on, onTick) {
  const cb = useRef(onTick); cb.current = onTick;
  useEffect(() => {
    if (!on) return undefined;
    let last = performance.now();
    const id = setInterval(() => { const now = performance.now(); const dt = globalThis.__EC_DT ?? Math.min((now - last) / 1000, 0.5); last = now; cb.current(dt); }, 100);
    return () => clearInterval(id);
  }, [on]);
}

export function Chips({ items, value, onPick, label, wide = false }) {
  return (
    <div className="ec-chips" role="radiogroup" aria-label={label}>
      {items.map((it) => (
        <button key={it.id} type="button" role="radio" aria-checked={value === it.id} disabled={it.disabled} data-testid={`chip-${it.id}`}
          className={"ec-chip" + (value === it.id ? " is-on" : "") + (wide ? " ec-chip--wide" : "") + (it.disabled ? " is-off" : "")} onClick={() => onPick(it.id)}>
          {it.label}{it.sub && <small>{it.sub}</small>}
        </button>))}
    </div>);
}
export function Segment({ items, value, onPick, label, testId }) {
  return (<div className="ec-seg" role="radiogroup" aria-label={label} data-testid={testId}>{items.map((it) => (<button key={it.id} type="button" role="radio" aria-checked={value === it.id} className={value === it.id ? "is-on" : ""} data-testid={`${testId}-${it.id}`} onClick={() => onPick(it.id)}>{it.label}</button>))}</div>);
}
export function Slider({ label, value, min, max, step = 1, onChange, text, testId }) {
  const id = useId();
  return (<label className="ec-field" htmlFor={id}><span>{label}: <output>{text ?? value}</output></span><input id={id} data-testid={testId} type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(+e.target.value)} /></label>);
}
export function EqBox({ kind, label, text, testId }) { return (<div className={`ec-eq ec-eq--${kind}`} data-testid={testId}><b>{label}</b><span>{text}</span></div>); }
export function Bar({ label, value, right, low }) { return (<div><div className="ec-bar-l"><span>{label}</span><span>{right ?? `${Math.round(value * 100)}%`}</span></div><div className={"ec-bar" + (low ? " ec-bar--low" : "")} role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(value * 100)}><i style={{ width: `${Math.round(value * 100)}%` }} /></div></div>); }

/** The footer: "Predict first" question (answer revealed on request) and the one big action button(s). */
export function PredictBar({ question, answer, shown, onToggle, children }) {
  return (
    <footer className="ec-foot" data-testid="predict-bar">
      <div className="ec-predict">
        <span className="ec-predtag">Predict first</span><p className="ec-predq" data-testid="predict-q">{question}</p>
        <button type="button" className="ec-btn ec-btn--small" onClick={onToggle} aria-expanded={shown} data-testid="predict-toggle">{shown ? "Hide answer" : "Check my prediction"}</button>
        {shown && <p className="ec-predans" role="status" data-testid="predict-a">{answer}</p>}
      </div>
      {children}
    </footer>);
}

/* ---------------------------- SVG parts ---------------------------- */
const uid = (id) => id.replace(/[^a-zA-Z0-9]/g, "");
/** Electron dots running along `d` (a path string). dir +1 follows the path, -1 runs it backwards.  `on` false -> nothing. */
export function Electrons({ d, on, dir = 1, n = 7, dur = 3, reduced, r = 5.5, color = "var(--ec-electron)", slow = false }) {
  const id = uid(useId());
  if (!on) return null;
  if (reduced) return (<g aria-hidden="true"><text className="ec-lbl--s" x="50%" y="26" textAnchor="middle">electrons flow {dir > 0 ? "→" : "←"}</text></g>);
  const D = slow ? dur * 6 : dur;
  return (
    <g aria-hidden="true" data-testid="electrons" data-dir={dir}>
      <path id={`p${id}`} d={d} fill="none" stroke="none" />
      {Array.from({ length: n }, (_, i) => (
        <g key={i}><circle r={r} fill={color} stroke="#fff" strokeWidth="1.5">
          <animateMotion dur={`${D}s`} repeatCount="indefinite" begin={`-${((i / n) * D).toFixed(2)}s`} keyPoints={dir > 0 ? "0;1" : "1;0"} keyTimes="0;1" calcMode="linear"><mpath href={`#p${id}`} /></animateMotion></circle>
          <text r="0" fontSize="9" fill="#fff" />
        </g>))}
    </g>);
}
/** Ions travelling along a path (e.g. through a salt bridge or across an electrolyte): small coloured dots with a label on the first. */
export function Stream({ d, on, dir = 1, n = 3, dur = 4, color, label, reduced, r = 7 }) {
  const id = uid(useId());
  if (!on || reduced) return null;
  return (
    <g aria-hidden="true">
      <path id={`s${id}`} d={d} fill="none" stroke="none" />
      {Array.from({ length: n }, (_, i) => (
        <g key={i}><circle r={r} fill={color} stroke="#fff" strokeWidth="1.2" opacity="0.95">
          <animateMotion dur={`${dur}s`} repeatCount="indefinite" begin={`-${((i / n) * dur).toFixed(2)}s`} keyPoints={dir > 0 ? "0;1" : "1;0"} keyTimes="0;1" calcMode="linear"><mpath href={`#s${id}`} /></animateMotion></circle>
        </g>))}
      {label && <text className="ec-lbl--s" x="0" y="0" opacity="0"><animateMotion dur={`${dur}s`} repeatCount="indefinite" keyPoints={dir > 0 ? "0;1" : "1;0"} keyTimes="0;1"><mpath href={`#s${id}`} /></animateMotion>{label}</text>}
    </g>);
}
/** Ions jiggling inside a box (random-looking but deterministic), each a coloured circle with an optional symbol. */
export function Drift({ x, y, w, h, n = 8, color, label, seed = 1, r = 9, reduced, still = false }) {
  const pts = useMemo(() => {
    let s = seed * 9301 + 49297; const rnd = () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
    return Array.from({ length: n }, () => ({ x: x + 12 + rnd() * (w - 24), y: y + 12 + rnd() * (h - 24), dx: (rnd() - 0.5) * 26, dy: (rnd() - 0.5) * 26, dur: 3 + rnd() * 3 }));
  }, [x, y, w, h, n, seed]);
  return (
    <g aria-hidden="true">{pts.map((p, i) => (
      <g key={i}><circle cx={p.x} cy={p.y} r={r} fill={color} stroke="#fff" strokeWidth="1.3" opacity="0.95">
        {!reduced && !still && <><animate attributeName="cx" values={`${p.x};${p.x + p.dx};${p.x - p.dx / 2};${p.x}`} dur={`${p.dur}s`} repeatCount="indefinite" /><animate attributeName="cy" values={`${p.y};${p.y - p.dy};${p.y + p.dy / 2};${p.y}`} dur={`${p.dur * 1.1}s`} repeatCount="indefinite" /></>}
      </circle>{label && i === 0 && <text x={p.x} y={p.y - r - 3} textAnchor="middle" className="ec-lbl--s">{label}</text>}</g>))}</g>);
}
/** Gas bubbles rising from (x, y0) to y1 (smaller y). */
export function Bubbles({ x, y0, y1, on, n = 7, color = "#ffffff", spread = 18, reduced, size = 6, speed = 1 }) {
  if (!on) return null;
  return (
    <g aria-hidden="true" data-testid="bubbles">{Array.from({ length: n }, (_, i) => {
      const dx = ((i * 37) % 5 - 2) * (spread / 2); const dur = (2.4 + (i % 3) * 0.5) / speed; const r = size - 1 + (i % 3);
      return (<circle key={i} cx={x + dx} cy={reduced ? y0 - (i / n) * (y0 - y1) : y0} r={r} fill={color} stroke="rgba(0,0,0,0.25)" strokeWidth="1" opacity="0.9">
        {!reduced && <><animate attributeName="cy" values={`${y0};${y1}`} dur={`${dur}s`} begin={`-${(i / n) * dur}s`} repeatCount="indefinite" /><animate attributeName="opacity" values="0;0.95;0.95;0" keyTimes="0;0.15;0.8;1" dur={`${dur}s`} begin={`-${(i / n) * dur}s`} repeatCount="indefinite" /></>}</circle>);
    })}</g>);
}
export function Tag({ x, y, text, kind = "ox", w }) {
  const width = w ?? Math.max(110, text.length * 8.6 + 22);
  return (<g className="ec-tag" transform={`translate(${x - width / 2} ${y - 15})`} data-testid={`tag-${kind}`}><rect width={width} height="30" rx="15" fill={kind === "ox" ? "#c2410c" : kind === "re" ? "#1d4ed8" : "#475569"} /><text x={width / 2} y="20" textAnchor="middle">{text}</text></g>);
}
export function Lamp({ x, y, level, label = "Lamp" }) {
  const on = level > 0.02; const o = Math.min(1, 0.25 + level * 0.9);
  return (
    <g data-testid="lamp" data-on={on ? "1" : "0"}>
      {on && <circle cx={x} cy={y} r={34 + level * 16} fill="#fde047" opacity={0.22 * o} />}
      <circle cx={x} cy={y} r="24" fill={on ? "#fde047" : "#e2e8f0"} fillOpacity={on ? 0.55 + level * 0.45 : 1} stroke="#64748b" strokeWidth="3" />
      <path d={`M${x - 9} ${y + 6} l5 -12 l4 9 l4 -9 l5 12`} fill="none" stroke={on ? "#b45309" : "#94a3b8"} strokeWidth="2.4" strokeLinejoin="round" />
      <rect x={x - 12} y={y + 22} width="24" height="12" rx="3" fill="#64748b" />
      {on && [0, 45, 90, 135, 180, 225, 270, 315].map((a) => (<line key={a} x1={x + Math.cos((a * Math.PI) / 180) * 32} y1={y + Math.sin((a * Math.PI) / 180) * 32} x2={x + Math.cos((a * Math.PI) / 180) * (40 + level * 8)} y2={y + Math.sin((a * Math.PI) / 180) * (40 + level * 8)} stroke="#f59e0b" strokeWidth="3" strokeLinecap="round" opacity={o} />))}
      <text className="ec-lbl--s" x={x} y={y + 52} textAnchor="middle">{label}</text>
    </g>);
}
export function Meter({ x, y, value, label = "V", testId = "meter" }) {
  return (
    <g data-testid={testId}>
      <circle cx={x} cy={y} r="40" fill="var(--ec-solid)" stroke="#64748b" strokeWidth="4" />
      <text x={x} y={y + 6} textAnchor="middle" style={{ fontSize: 22, fontWeight: 800 }} data-testid={`${testId}-value`}>{value}</text>
      <text x={x} y={y + 26} textAnchor="middle" className="ec-lbl--s">{label}</text>
      <text x={x} y={y - 22} textAnchor="middle" className="ec-lbl--s">voltmeter</text>
    </g>);
}
export function Beaker({ x, y, w, h, level = 0.72, liquid = "#cfe3f6", opacity = 0.6 }) {
  const top = y + h * (1 - level);
  return (
    <g>
      <rect x={x} y={top} width={w} height={y + h - top} fill={liquid} opacity={opacity} rx="6" />
      <path className="ec-glass" d={`M${x} ${y} V${y + h - 12} Q${x} ${y + h} ${x + 12} ${y + h} H${x + w - 12} Q${x + w} ${y + h} ${x + w} ${y + h - 12} V${y}`} />
      <line x1={x - 8} y1={y} x2={x + w + 8} y2={y} stroke="var(--ec-glassline)" strokeWidth="4" strokeLinecap="round" />
      <line x1={x + 6} y1={top} x2={x + w - 6} y2={top} stroke="#fff" strokeOpacity="0.7" strokeWidth="2" />
    </g>);
}
export const fmtNum = (v, d = 2) => (Math.abs(v) >= 100 ? v.toFixed(0) : v.toFixed(d));

/** Colour key for the particles drawn on the stage.  items: [{ c: colour, label }].  Colours are a code, not the real colours of the ions. */
export function IonKey({ items }) {
  return (
    <section className="ec-card" data-testid="ion-key" aria-label="Colour key for ions and electrons"><h3 className="ec-h">Colour key</h3>
      <ul className="ec-key">{items.map((it) => (<li key={it.label}><i style={{ background: it.c }} aria-hidden="true" /><span>{it.label}</span></li>))}</ul>
      <p className="ec-faint" style={{ marginTop: 6 }}>These colours are a code to tell the particles apart, not their real colours.</p></section>);
}

/** Slim strip under a cell diagram: E, dG, K and the spontaneity verdict.  The diagram keeps the space; this only gets a thin band. */
export function GibbsStrip({ g, kt, fv, reverse = false, running = false, nernstOn = false }) {
  const pos = (v, max) => `${Math.max(2, Math.min(98, 50 + (v / max) * 50))}%`;
  const verdict = { spontaneous: ["Spontaneous", "ok"], "not-spontaneous": ["Not spontaneous", "bad"], equilibrium: ["At equilibrium: flat", "eq"] }[g.verdict];
  const col = g.verdict === "spontaneous" ? "#16a34a" : g.verdict === "not-spontaneous" ? "#dc2626" : "#64748b";
  const Gauge = ({ label, text, v, max, flip }) => (
    <div className="ec-g"><div className="ec-g-l"><span>{label}</span><b>{text}</b></div>
      <div className={"ec-g-bar" + (flip ? " is-flip" : "")} role="img" aria-label={`${label}: ${text}`}><i className="ec-g-mid" /><i className="ec-g-dot" style={{ left: pos(v, max), background: col }} /></div></div>);
  return (
    <div className="ec-gibbs" data-testid="gibbs" data-verdict={g.verdict}>
      <div className="ec-g-gauges">
        <Gauge label="E⦵cell" text={`${fv(g.E)} V`} v={g.E} max={3.2} />
        <Gauge label="ΔG" text={`${g.dG > 0 ? "+" : g.dG < 0 ? "−" : ""}${Math.abs(g.dG).toFixed(0)} kJ mol⁻¹`} v={g.dG} max={800} flip />
      </div>
      <div className="ec-g-work">
        <b data-testid="gibbs-dg">ΔG⦵ = −nFE⦵ = −{g.n} × 96 485 × ({fv(g.E0)}) = {g.dG0 > 0 ? "+" : g.dG0 < 0 ? "−" : ""}{Math.abs(g.dG0).toFixed(0)} kJ mol⁻¹</b>
        <span data-testid="gibbs-k">ΔG⦵ = −RT ln K, so K ≈ {kt}</span>
        <span className="ec-faint">{reverse ? "The reverse reaction: it will not go by itself. Electrical energy must be put in (electrolysis)." : running ? "As the cell runs, ΔG slides towards 0 (schematic). At equilibrium E = 0 and the cell is flat." : nernstOn ? "Concentrations change Q, so E and ΔG change; E⦵ and K do not." : "Press Connect (lamp): watch ΔG slide towards 0 as the cell runs."}</span>
      </div>
      <div className={`ec-g-verdict ec-g-verdict--${verdict[1]}`} data-testid="verdict"><small>Verdict</small><b>{verdict[0]}</b></div>
    </div>);
}
