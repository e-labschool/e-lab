import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import InteractiveFrame from "../../components/interactive-shell/InteractiveFrame.jsx";
import { useSimulationPresentation } from "../../components/interactive-shell/SimulationPresentation.js";
import "../../lib/acidbase/acidbase-ui.css";
import "./BufferActionVisualizer.css";
import { COPYRIGHT_TEXT_COMPACT } from "../../data/copyright.js";
import BeakerGlass from "./components/BeakerGlass.jsx";
import DropperPair from "./components/DropperPair.jsx";
import BufferParticleDot from "./components/BufferParticleDot.jsx";
import { SYSTEMS, ADDITIONS, MAX_ADDITIONS, START_MMOL, bufferState, unbufferedState, targetCounts } from "./lib/bufferModel.js";
import { createSample, addSeeker, step, reconcile } from "./lib/particles.js";
import { formatPH, formatDelta, formatDecimal } from "../../lib/acidbase/format.js";

const FRESH = { sysId: "acid", size: "small", h: 0, oh: 0, count: 0, last: null, drop: null, history: [{ x: 0, buf: null, un: null }], prev: null };
const unTarget = (h, oh) => { const net = h - oh; const n = Math.min(10, Math.round(Math.abs(net) / 0.2)); return { acid: 0, base: 0, free: { H: net > 0 ? n : 0, OH: net < 0 ? n : 0 } }; };
function fresh(sysId, size = "small") {
  const sys = SYSTEMS[sysId]; const b = bufferState(sys, 0, 0); const u = unbufferedState(sys, 0, 0);
  return { ...FRESH, sysId, size, history: [{ x: 0, buf: b.pH, un: u.pH }], prev: { buf: b.pH, un: u.pH } };
}

function PHBar({ sys, buf, un }) {
  const lo = Math.min(0, Math.floor(buf), Math.floor(un)), hi = Math.max(14, Math.ceil(buf), Math.ceil(un)); const pos = (p) => `${Math.min(100, Math.max(0, ((p - lo) / (hi - lo)) * 100))}%`;
  return (
    <div className="buf-bar" role="img" aria-label={`Common pH scale ${lo} to ${hi}: buffer ${formatPH(buf)}, unbuffered ${formatPH(un)}`} data-testid="buffer-ph-scale" data-min={lo} data-max={hi}>
      <div className="buf-bar-range" style={{ left: pos(sys.pKa - 1), width: `${(2 / (hi - lo)) * 100}%` }}><span>pKa {"±"} 1</span></div>
      <div className="buf-bar-mark buf" style={{ left: pos(buf) }}><b>B</b></div>
      <div className="buf-bar-mark un" style={{ left: pos(un) }}><b>U</b></div>
      <div className="buf-bar-ticks"><span style={{ left: pos(lo) }}>{lo}</span><span style={{ left: pos(7) }}>7</span><span style={{ left: pos(hi) }}>{hi}</span></div>
    </div>
  );
}

function Trace({ history, sys }) {
  const W = 460, H = 215, L = 35, B = 38, T = 18, R = 16;
  const maxX = Math.ceil(Math.max(2, ...history.map((p) => Math.abs(p.x)))); const x = (v) => L + ((v + maxX) / (2 * maxX)) * (W - L - R); const y = (p) => T + ((14 - Math.min(14, Math.max(0, p))) / 14) * (H - T - B);
  const path = (k) => history.map((p, i) => `${i ? "L" : "M"}${x(p.x).toFixed(1)} ${y(p[k]).toFixed(1)}`).join("");
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="ab-svg buf-trace" role="img" aria-label={`pH against net acid added in mmol (negative means base). Buffer ends at pH ${formatPH(history[history.length - 1].buf)}, unbuffered at pH ${formatPH(history[history.length - 1].un)}.`}>
      <text x="6" y="12" fontSize="11" fill="#d3dcea">pH</text>
      <rect x={L} y={y(sys.pKa + 1)} width={W - L - R} height={y(sys.pKa - 1) - y(sys.pKa + 1)} fill="#f59e0b" fillOpacity="0.16" />
      {[0, 7, 14].map((p) => <g key={p}><line x1={L} x2={W - R} y1={y(p)} y2={y(p)} stroke="#2b3a50" /><text x={L - 4} y={y(p) + 4} textAnchor="end" fontSize="10" fill="#d3dcea">{p}</text></g>)}
      <line x1={x(0)} x2={x(0)} y1={T} y2={H - B} stroke="#2b3a50" />
      <text x={x(0)} y={H - 23} textAnchor="middle" fontSize="10" fill="#d3dcea">0</text><text x={L} y={H - 23} fontSize="10" fill="#d3dcea">{"−"}{maxX.toFixed(0)} (base)</text><text x={W - R} y={H - 23} textAnchor="end" fontSize="10" fill="#d3dcea">+{maxX.toFixed(0)}</text>
      <text x={(L+W-R)/2} y={H-5} fontSize="11" textAnchor="middle" fill="#d3dcea">Net acid added / mmol</text>
      <path d={path("un")} fill="none" stroke="#fda4af" strokeWidth="2" strokeDasharray="5 3" /><path d={path("buf")} fill="none" stroke="#5eead4" strokeWidth="2.5" />
      {history.map((p, i) => <g key={i}><circle cx={x(p.x)} cy={y(p.buf)} r={i === history.length - 1 ? 4.5 : 2.5} fill="#5eead4" /><rect x={x(p.x) - 2.5} y={y(p.un) - 2.5} width="5" height="5" fill="#fda4af" /></g>)}
    </svg>
  );
}

function Body() {
  const { isViewport } = useSimulationPresentation();
  const [st, setSt] = useState(() => fresh("acid"));
  const [paused, setPaused] = useState(() => !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
  const dropTimer = useRef(0);
  useEffect(() => () => clearTimeout(dropTimer.current), []);

  const sys = SYSTEMS[st.sysId];
  const stRef = useRef(st); stRef.current = st;
  const bufP = useRef(null); const unP = useRef(null);
  // AK-51: the quick-control bar is only needed once the real controls have scrolled out of view (no duplicate buttons on screen).
  const ctlRef = useRef(null); const [ctlVisible, setCtlVisible] = useState(true);
  useEffect(() => {
    const el = ctlRef.current; if (!el || typeof IntersectionObserver === "undefined") return undefined;
    const io = new IntersectionObserver(([e]) => setCtlVisible(e.isIntersecting), { threshold: 0.6 });
    io.observe(el); return () => io.disconnect();
  }, []);
  const [, tick] = useState(0);

  const b = useMemo(() => bufferState(sys, st.h, st.oh), [sys, st.h, st.oh]);
  const u = useMemo(() => unbufferedState(sys, st.h, st.oh), [sys, st.h, st.oh]);
  const rebuild = useCallback((s) => { const sy = SYSTEMS[s.sysId]; const t = targetCounts(sy, s.h, s.oh); bufP.current = createSample(t, 3, t.free); unP.current = createSample({ acid: 0, base: 0 }, 0, unTarget(s.h, s.oh).free); }, []);
  useEffect(() => { rebuild(stRef.current); tick(n => n + 1); }, [rebuild]);

  useEffect(() => {
    if (paused) return undefined;
    let raf = 0; let last = null; const reduced = () => window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const loop = (now) => {
      const dt = last == null ? 0 : Math.min(0.05, (now - last) / 1000); last = now;
      const s = stRef.current; const sy = SYSTEMS[s.sysId];
      if (bufP.current && unP.current) {
        const f1 = step(bufP.current, dt, reduced()); const f2 = step(unP.current, dt, reduced());
        if (!f1) reconcile(bufP.current, targetCounts(sy, s.h, s.oh));
        if (!f2) reconcile(unP.current, unTarget(s.h, s.oh));
      }
      tick((n) => (n + 1) % 1e9); raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop); return () => cancelAnimationFrame(raf);
  }, [paused]);

  const left = MAX_ADDITIONS - st.count;
  function add(type) {
    const s = stRef.current; if (s.count >= MAX_ADDITIONS) return;
    const a = ADDITIONS[s.size]; const h = s.h + (type === "H" ? a.mmol : 0); const oh = s.oh + (type === "OH" ? a.mmol : 0);
    const sy = SYSTEMS[s.sysId], oldB = bufferState(sy,s.h,s.oh), oldU = unbufferedState(sy,s.h,s.oh);
    const nb = bufferState(sy, h, oh), nu = unbufferedState(sy, h, oh);
    const available = type === "H" ? START_MMOL - (s.h - s.oh) : START_MMOL + (s.h - s.oh);
    const matched = Math.max(0, Math.min(a.mmol, available));
    const neutralizedExcess = Math.min(matched, Math.max(0, type === "H" ? -START_MMOL - (s.h-s.oh) : (s.h-s.oh)-START_MMOL));
    const next = {...s, h, oh, count:s.count+1, last:type, dose:a.mmol, matched, neutralizedExcess, drop:paused ? null : type, prev:{buf:oldB.pH, un:oldU.pH}, history:[...s.history,{x:h-oh,buf:nb.pH,un:nu.pH}]};
    stRef.current = next; setSt(next);
    clearTimeout(dropTimer.current);
    if (paused) { rebuild(next); return; }
    for (let i = 0; i < a.seekers; i += 1) { if (bufP.current && matched - neutralizedExcess > 1e-9) addSeeker(bufP.current, type); if (unP.current) { const sk = addSeeker(unP.current, type); sk.seek = null; } }
    dropTimer.current = window.setTimeout(() => setSt((x) => (x.drop ? { ...x, drop: null } : x)), 500);
  }
  const changeSys = (id) => { const s = fresh(id, stRef.current.size); clearTimeout(dropTimer.current); stRef.current = s; setSt(s); rebuild(s); };
  const reset = () => { const s = fresh("acid", "small"); clearTimeout(dropTimer.current); stRef.current = s; setSt(s); rebuild(s); };
  const toggleMotion = () => { if (!paused) { clearTimeout(dropTimer.current); const next = {...stRef.current,drop:null}; stRef.current=next; setSt(next); rebuild(next); } setPaused(p => !p); };
  const net = st.h-st.oh;
  const depleted = Math.abs(net) >= START_MMOL - 1e-9;
  const reaction = st.last == null ? null : sys.kind === "acid"
    ? (st.last === "H" ? "CH₃COO⁻ + H⁺ → CH₃COOH" : "CH₃COOH + OH⁻ → CH₃COO⁻ + H₂O")
    : (st.last === "H" ? "NH₃ + H⁺ → NH₄⁺" : "NH₄⁺ + OH⁻ → NH₃ + H₂O");
  const dB = formatDelta(b.pH - st.prev.buf), dU = formatDelta(u.pH - st.prev.un);
  const realFree = Math.abs(st.h - st.oh) / 0.2;

  return (
    <section className={"ab-root ab-fixed buf sim-surface-dark" + (isViewport ? " is-viewport" : "")}>
          <div className="ab-panel buf-ctl" ref={ctlRef}>
            <label className="ab-field">Buffer type<select value={st.sysId} onChange={(e) => changeSys(e.target.value)} aria-label="Buffer type"><option value="acid">Acid buffer: CH{"₃"}COOH / CH{"₃"}COO{"⁻"}</option><option value="basic">Basic buffer: NH{"₃"} / NH{"₄⁺"}</option></select></label>
            <label className="ab-field">Addition (1.00 mol dm{"⁻³"} reagent)<select value={st.size} onChange={(e) => setSt({ ...st, size: e.target.value })} aria-label="Addition size">{Object.values(ADDITIONS).map((a) => <option key={a.id} value={a.id}>{a.label}: {a.cm3.toFixed(1)} cm{"³"} = {a.mmol.toFixed(1)} mmol</option>)}</select></label>
            <div className="ab-btns">
              <button type="button" className="sim-btn ab-btn" disabled={left <= 0} onClick={() => add("H")}>Add H{"⁺"} (HCl)</button>
              <button type="button" className="sim-btn ab-btn" disabled={left <= 0} onClick={() => add("OH")}>Add OH{"⁻"} (NaOH)</button>
              <button type="button" className="sim-btn ab-btn" aria-pressed={paused} onClick={toggleMotion}>{paused ? "Resume particles" : "Pause particles"}</button>
              <button type="button" className="sim-btn ab-btn" onClick={reset}>Reset</button>
            </div>
            <p className="ab-note">Additions: {st.count} of {MAX_ADDITIONS}.{left <= 0 ? " Limit reached: press Reset." : ""} Volume change is included (25.0 {"→"} {b.totalCm3.toFixed(1)} cm{"³"}).</p>
          </div>
      <div className="buf-grid">
        <div className="buf-beakers">
          <div className="buf-col">
            <p className="buf-label">UNBUFFERED · initially {sys.unbuffered}</p>
            <DropperPair key={st.count} activeDrop={st.drop} />
            <BeakerGlass gradientId="unbuf">{unP.current && unP.current.map((p) => <BufferParticleDot key={p.id} particle={p} system={sys} />)}</BeakerGlass>
            <div className="buf-ph"><span>pH</span><strong data-testid="ph-unbuffered">{formatPH(u.pH)}</strong>{dU && <small>{"Δ"}pH {dU}</small>}</div>
            {realFree > 10 && <p className="ab-note">Showing at most 10 of about {Math.round(realFree)} {st.h > st.oh ? "H⁺" : "OH⁻"} units</p>}
          </div>
          <div className="buf-col">
            <p className="buf-label">BUFFER: {sys.pair}, 0.100 mol dm{"⁻³"} each</p>
            <DropperPair key={st.count} activeDrop={st.drop} />
            <BeakerGlass gradientId="buf">{bufP.current && bufP.current.map((p) => <BufferParticleDot key={p.id} particle={p} system={sys} />)}</BeakerGlass>
            <div className="buf-ph"><span>pH</span><strong data-testid="ph-buffer">{formatPH(b.pH)}</strong>{dB && <small>{"Δ"}pH {dB}</small>}</div>
            <div className="buf-composition" data-testid="buffer-composition" data-acid={b.nAcid} data-base={b.nBase}>
              <div className="buf-composition-track" aria-hidden="true"><i style={{width:`${b.acidFraction*100}%`,background:"#b0841f"}}/><i style={{width:`${b.baseFraction*100}%`,background:"#2f86b5"}}/></div>
              <div><span>{sys.acidLabel} <strong>{b.nAcid.toFixed(3)} mmol</strong></span><span>{sys.baseLabel} <strong>{b.nBase.toFixed(3)} mmol</strong></span></div>
              <p className="ab-note">Equilibrium composition</p>
            </div>
          </div>
        </div>
        <div className="buf-side">
          <div className="ab-panel buf-ratio" aria-live="polite" data-testid="ratio">
            <p><strong>{sys.ratioText} = {formatDecimal(b.ratio, 3)}</strong> {"·"} pKa = {sys.pKa.toFixed(2)} {"·"} buffer range pH {(sys.pKa - 1).toFixed(2)}{"–"}{(sys.pKa + 1).toFixed(2)} (ratio 1:10 to 10:1)</p>
            <p className={b.inRange ? "buf-ok" : "buf-bad"}>{b.inRange ? "Inside the effective buffer range." : "Outside the effective buffer range (ratio 1:10–10:1)."}</p>
            {depleted && <p className="buf-bad" data-testid="buffer-depletion">BUFFER CAPACITY EXCEEDED in the {net > 0 ? "acid" : "base"} direction: stoichiometric {net > 0 ? sys.baseLabel : sys.acidLabel} reserve used up.</p>}
            <PHBar sys={sys} buf={b.pH} un={u.pH} />
            <p className="ab-note">B = buffer, U = unbuffered, on a pH scale. Shaded: pKa {"±"} 1.</p>
          </div>
          <div className="ab-panel">
            <p className="buf-label">pH against net acid added</p>
            <Trace history={st.history} sys={sys} />
            <p className="ab-note"><span style={{ color: "#5eead4" }}>Solid</span> buffer, <span style={{ color: "#fda4af" }}>dashed</span> unbuffered. Shaded band: pKa {"±"} 1. Readings joined in addition order; reversing additions changes dilution.</p>
          </div>
          {reaction && <div className="buf-reaction" data-testid="reaction"><strong>{st.matched - st.neutralizedExcess > 1e-9 ? reaction : st.neutralizedExcess > 1e-9 ? "H⁺ + OH⁻ → H₂O" : "Stoichiometric reserve exhausted"}</strong><p className="ab-note">{st.dose.toFixed(2)} mmol dose · {(st.matched-st.neutralizedExcess).toFixed(2)} mmol converts buffer forms{st.neutralizedExcess > 1e-9 ? ` · ${st.neutralizedExcess.toFixed(2)} mmol neutralizes previous excess` : ""}.{st.matched < st.dose - 1e-9 ? ` ${(st.dose-st.matched).toFixed(2)} mmol adds to stoichiometric excess.` : ""}</p></div>}
        </div>
      </div>
      <div className="buf-legend">
        <span className="ab-chip"><i style={{ background: "#b0841f" }} />{sys.acidLabel} (acid form)</span><span className="ab-chip"><i style={{ background: "#2f86b5" }} />{sys.baseLabel} (base form)</span>
        <span className="ab-chip"><i style={{ background: "#6f7d90" }} />{sys.spectatorLabel} (spectator)</span><span className="ab-chip"><i style={{ background: "#c23b3b" }} />H{"⁺"}</span><span className="ab-chip"><i style={{ background: "#2f4bc4" }} />OH{"⁻"}</span>
        <span className="ab-note">Schematic sample: 10 buffer-form dots represent 5 mmol total (about 0.5 mmol per dot). Dot counts are rounded; the composition bar gives the calculated amounts. Excess strong reagent is shown schematically; spectators are representative in the buffer only, and water autoionization is not drawn.</span>
      </div>
      <p className="ab-note buf-copy">{COPYRIGHT_TEXT_COMPACT}</p>
      <div className={"buf-sticky" + (ctlVisible ? " is-off" : "")} role="group" aria-label="Quick controls" data-testid="buf-sticky">
        <span className="buf-sticky-ph" aria-hidden="true">pH <b>{formatPH(b.pH)}</b> <i>buffer</i> · <b>{formatPH(u.pH)}</b> <i>unbuffered</i></span>
        <button type="button" className="sim-btn ab-btn" disabled={left <= 0} onClick={() => add("H")}>Add H{"⁺"} (HCl)</button>
        <button type="button" className="sim-btn ab-btn" disabled={left <= 0} onClick={() => add("OH")}>Add OH{"⁻"} (NaOH)</button>
        <button type="button" className="sim-btn ab-btn" onClick={reset}>Reset</button>
      </div>
    </section>
  );
}

export default function BufferActionVisualizer({ compact = false, standalone = false }) {
  return (
    <InteractiveFrame title="Buffer Action Visualizer" subtitle={"See why a CH₃COOH/CH₃COO⁻ buffer resists pH change, and what happens when its capacity runs out"} compact={compact} standalone={standalone}>
      <Body />
    </InteractiveFrame>
  );
}
