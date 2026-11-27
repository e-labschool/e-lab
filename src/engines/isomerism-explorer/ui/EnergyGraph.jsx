// A compact graph of QUALITATIVE relative energy.  The curve is a plotting shape that reproduces only the ordering of the characteristic points; the
// y axis has no numbers on purpose.  The marker is driven by the same single state as the 3D model.  Clicking the graph (or a labelled point) moves it.
export default function EnergyGraph({ curve, xMax, marker, markerY, points, xTicks, xLabel, onPick, ariaLabel, testId = "energy-graph", activeName }) {
  const W = 300; const H = 150; const L = 30; const R = 8; const T = 12; const B = 34; const iw = W - L - R; const ih = H - T - B;
  const X = (x) => L + (x / xMax) * iw; const Y = (y) => T + (1 - y) * ih;
  const d = curve.map(([x, y], i) => `${i ? "L" : "M"}${X(x).toFixed(1)},${Y(y).toFixed(1)}`).join(" ");
  const pick = (e) => { if (!onPick) return; const r = e.currentTarget.getBoundingClientRect(); const x = ((e.clientX - r.left) / r.width) * W; onPick(Math.min(xMax, Math.max(0, ((x - L) / iw) * xMax))); };
  return (
    <figure className="iso-graph" data-testid={testId}>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={ariaLabel} onClick={pick} style={{ cursor: onPick ? "pointer" : "default" }}>
        <title>{ariaLabel}</title>
        <line x1={L} y1={T} x2={L} y2={T + ih} className="iso-ax" /><line x1={L} y1={T + ih} x2={L + iw} y2={T + ih} className="iso-ax" />
        {xTicks.map((t) => (<g key={t}><line x1={X(t)} y1={T + ih} x2={X(t)} y2={T + ih + 3} className="iso-ax" /><text x={X(t)} y={T + ih + 13} textAnchor="middle" className="iso-gt">{t}</text></g>))}
        <text x={L + iw / 2} y={H - 4} textAnchor="middle" className="iso-gt">{xLabel}</text>
        <text transform={`translate(8 ${T + ih / 2}) rotate(-90)`} textAnchor="middle" className="iso-gt">Relative energy (qualitative)</text>
        <path d={d} className="iso-curve" fill="none" />
        {points.map((p) => (<g key={p.x + p.label}><circle cx={X(p.x)} cy={Y(p.y)} r="3" className="iso-pt" /><text x={X(p.x) + (p.x <= 0 ? -2 : p.x >= xMax ? 2 : 0)} y={Y(p.y) + (p.y > 0.7 ? 11 : -6)} textAnchor={p.x <= 0 ? "start" : p.x >= xMax ? "end" : "middle"} className="iso-gl">{p.label}</text></g>))}
        <line x1={X(marker)} y1={T} x2={X(marker)} y2={T + ih} className="iso-cursor" />
        <circle cx={X(marker)} cy={Y(markerY)} r="5" className="iso-mark" data-testid={`${testId}-marker`} />
      </svg>
      <figcaption className="iso-gcap">Qualitative relative energy: the shape shows which conformations are higher or lower, not measured values.{activeName ? ` Now: ${activeName}.` : ""}</figcaption>
    </figure>);
}
