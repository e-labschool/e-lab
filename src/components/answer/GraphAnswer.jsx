import { useMemo, useRef, useState } from "react";
import { bestFit, clamp, gradient, makeScale, snap, tidy } from "../../lib/graphModel.js";

const W = 640, H = 420;
const TOOLS = [["plot", "Plot point"], ["line", "Draw line"], ["triangle", "Gradient triangle"], ["erase", "Erase"]];
const EMPTY = { points: [], line: null, triangle: null };
const fmt = (v) => (Math.abs(v) >= 1000 || (Math.abs(v) < 0.01 && v !== 0) ? v.toExponential(2).replace("e", " × 10^").replace("^+", "^") : String(tidy(Number(v.toPrecision(3)))));

/**
 * Answer tool for graph questions.  The student plots points, draws a line (two clicks), and reads a gradient with a
 * triangle (two clicks).  value = { points: [{x,y}], line: {a,b}|null, triangle: {a,b}|null }.
 * spec = { xLabel, yLabel, xMin, xMax, yMin, yMax, xStep, yStep }.  Points can also be typed in (keyboard and touch friendly).
 */
export default function GraphAnswer({ spec, value, onChange, ariaLabel = "Graph answer" }) {
  const v = value && typeof value === "object" ? { ...EMPTY, ...value } : EMPTY;
  const [tool, setTool] = useState("plot");
  const [pending, setPending] = useState(null);
  const [typed, setTyped] = useState({ x: "", y: "" });
  const history = useRef([]);
  const svgRef = useRef(null);
  const s = useMemo(() => makeScale(spec, { width: W, height: H }), [spec]);
  const xs = spec.xStep || (spec.xMax - spec.xMin) / 5, ys = spec.yStep || (spec.yMax - spec.yMin) / 6;
  const sx = (spec.xMax - spec.xMin) / 200, sy = (spec.yMax - spec.yMin) / 200;

  function update(next) { history.current.push(v); onChange(next); }
  function pointFromEvent(e) {
    const r = svgRef.current.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * W, py = ((e.clientY - r.top) / r.height) * H;
    return { x: tidy(snap(clamp(s.toX(px), spec.xMin, spec.xMax), sx)), y: tidy(snap(clamp(s.toY(py), spec.yMin, spec.yMax), sy)) };
  }
  function onClick(e) {
    const p = pointFromEvent(e);
    if (tool === "plot") update({ ...v, points: [...v.points, p] });
    else if (tool === "erase") {
      let best = -1, bd = 14 * 14;
      v.points.forEach((q, i) => { const d = (s.px(q.x) - s.px(p.x)) ** 2 + (s.py(q.y) - s.py(p.y)) ** 2; if (d < bd) { bd = d; best = i; } });
      if (best >= 0) update({ ...v, points: v.points.filter((_, i) => i !== best) });
      else if (v.triangle) update({ ...v, triangle: null });
      else if (v.line) update({ ...v, line: null });
    } else if (!pending) setPending(p);
    else {
      if (tool === "line") update({ ...v, line: { a: pending, b: p } });
      else update({ ...v, triangle: { a: pending, b: p } });
      setPending(null);
    }
  }
  function addTyped(e) {
    e.preventDefault();
    const x = parseFloat(typed.x), y = parseFloat(typed.y);
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    update({ ...v, points: [...v.points, { x: clamp(x, spec.xMin, spec.xMax), y: clamp(y, spec.yMin, spec.yMax) }] });
    setTyped({ x: "", y: "" });
  }
  function undo() { const prev = history.current.pop(); if (prev) onChange(prev); setPending(null); }
  function clear() { history.current = []; setPending(null); onChange(EMPTY); }

  const ticksX = [], ticksY = [];
  for (let x = spec.xMin; x <= spec.xMax + 1e-9; x += xs) ticksX.push(tidy(x));
  for (let y = spec.yMin; y <= spec.yMax + 1e-9; y += ys) ticksY.push(tidy(y));
  const tri = v.triangle ? { dx: v.triangle.b.x - v.triangle.a.x, dy: v.triangle.b.y - v.triangle.a.y } : null;
  const triGrad = v.triangle ? gradient(v.triangle.a, v.triangle.b) : null;
  const fit = v.points.length >= 2 ? bestFit(v.points) : null;

  return (
    <div data-graph-answer>
      <div className="mb-2 flex flex-wrap items-center gap-1.5" role="toolbar" aria-label="Graph tools">
        {TOOLS.map(([id, label]) => (
          <button key={id} type="button" aria-pressed={tool === id} onClick={() => { setTool(id); setPending(null); }}
            className={`rounded-md border px-3 py-1.5 text-xs font-semibold ${tool === id ? "border-[var(--color-indigo)] bg-[var(--color-action-indigo)] text-white" : "border-[var(--color-line)] text-[var(--color-ink-soft)] hover:bg-[var(--color-indigo-soft)]"}`}>{label}</button>
        ))}
        <span className="flex-1" />
        <button type="button" onClick={undo} className="rounded-md border border-[var(--color-line)] px-3 py-1.5 text-xs font-semibold text-[var(--color-ink-soft)] hover:bg-[var(--color-indigo-soft)]">Undo</button>
        <button type="button" onClick={clear} className="rounded-md border border-[var(--color-line)] px-3 py-1.5 text-xs font-semibold text-[var(--color-ink-soft)] hover:bg-[var(--color-indigo-soft)]">Clear</button>
      </div>
      <p className="mb-1.5 text-xs text-[var(--color-ink-faint)]">{tool === "plot" ? "Click the graph to plot a point." : tool === "erase" ? "Click a point to remove it (or click empty space to remove the last line or triangle)." : pending ? "Now click the second point." : tool === "line" ? "Click two points to draw a line." : "Click two points on your line to read the gradient."}</p>
      <svg ref={svgRef} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={ariaLabel} onClick={onClick} className="w-full cursor-crosshair rounded-lg border border-[var(--color-line)] bg-white" style={{ touchAction: "manipulation" }}>
        {ticksX.map((x) => <g key={`x${x}`}><line x1={s.px(x)} x2={s.px(x)} y1={s.plot.top} y2={s.plot.top + s.plot.height} stroke="#E4E8F6" /><text x={s.px(x)} y={H - 26} fontSize="12" textAnchor="middle" fill="#4A5160">{x}</text></g>)}
        {ticksY.map((y) => <g key={`y${y}`}><line x1={s.plot.left} x2={s.plot.left + s.plot.width} y1={s.py(y)} y2={s.py(y)} stroke="#E4E8F6" /><text x={s.plot.left - 8} y={s.py(y) + 4} fontSize="12" textAnchor="end" fill="#4A5160">{y}</text></g>)}
        <line x1={s.plot.left} x2={s.plot.left} y1={s.plot.top} y2={s.plot.top + s.plot.height} stroke="#12161C" />
        <line x1={s.plot.left} x2={s.plot.left + s.plot.width} y1={s.plot.top + s.plot.height} y2={s.plot.top + s.plot.height} stroke="#12161C" />
        <text x={s.plot.left + s.plot.width / 2} y={H - 6} fontSize="13" textAnchor="middle" fill="#12161C">{spec.xLabel}</text>
        <text transform={`rotate(-90 16 ${s.plot.top + s.plot.height / 2})`} x="16" y={s.plot.top + s.plot.height / 2} fontSize="13" textAnchor="middle" fill="#12161C">{spec.yLabel}</text>
        {v.line && <line x1={s.px(v.line.a.x)} y1={s.py(v.line.a.y)} x2={s.px(v.line.b.x)} y2={s.py(v.line.b.y)} stroke="#3654D6" strokeWidth="2.5" />}
        {v.triangle && <g><polyline points={`${s.px(v.triangle.a.x)},${s.py(v.triangle.a.y)} ${s.px(v.triangle.b.x)},${s.py(v.triangle.a.y)} ${s.px(v.triangle.b.x)},${s.py(v.triangle.b.y)}`} fill="none" stroke="#C96A21" strokeWidth="2" strokeDasharray="6 4" />
          <text x={(s.px(v.triangle.a.x) + s.px(v.triangle.b.x)) / 2} y={s.py(v.triangle.a.y) + (v.triangle.b.y > v.triangle.a.y ? -6 : 16)} fontSize="12" fill="#C96A21" textAnchor="middle" fontWeight="700">{"Δ"}x = {fmt(tri.dx)}</text>
          <text x={s.px(v.triangle.b.x) + (tri.dx < 0 ? 8 : -8)} y={(s.py(v.triangle.a.y) + s.py(v.triangle.b.y)) / 2} fontSize="12" fill="#C96A21" textAnchor={tri.dx < 0 ? "start" : "end"} fontWeight="700">{"Δ"}y = {fmt(tri.dy)}</text></g>}
        {v.points.map((p, i) => <circle key={i} cx={s.px(p.x)} cy={s.py(p.y)} r="6" fill="#3654D6" stroke="#fff" strokeWidth="2" />)}
        {pending && <circle cx={s.px(pending.x)} cy={s.py(pending.y)} r="5" fill="#C96A21" />}
      </svg>
      <form onSubmit={addTyped} className="mt-2 flex flex-wrap items-end gap-2">
        <label className="text-xs text-[var(--color-ink-soft)]">x<input inputMode="decimal" value={typed.x} onChange={(e) => setTyped({ ...typed, x: e.target.value })} className="mt-0.5 block w-24 rounded-md border border-[var(--color-line)] bg-[var(--color-paper)] px-2 py-1 text-sm" /></label>
        <label className="text-xs text-[var(--color-ink-soft)]">y<input inputMode="decimal" value={typed.y} onChange={(e) => setTyped({ ...typed, y: e.target.value })} className="mt-0.5 block w-24 rounded-md border border-[var(--color-line)] bg-[var(--color-paper)] px-2 py-1 text-sm" /></label>
        <button type="submit" className="rounded-md border border-[var(--color-line)] px-3 py-1.5 text-xs font-semibold text-[var(--color-ink-soft)] hover:bg-[var(--color-indigo-soft)]">Add point by typing</button>
      </form>
      <div className="mt-2 text-sm text-[var(--color-ink-soft)]" aria-live="polite">
        <span>{v.points.length} point{v.points.length === 1 ? "" : "s"} plotted</span>
        {fit && <span> &middot; trend gradient {fmt(fit.m)}</span>}
        {triGrad != null && <span className="font-semibold text-[var(--color-ink)]"> &middot; gradient from your triangle = {fmt(triGrad)}</span>}
      </div>
    </div>
  );
}
