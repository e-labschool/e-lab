import { elementStyle } from "../shared-3d/elementStyle.js";

/** Small ball-and-stick picture seen from the front.  atoms: [{ el, x, y, z?, rad? }], bonds: [[i, j, order?]].  `rad` > 0 draws a dot for an unpaired electron. */
export default function MiniPicture({ atoms, bonds = [], size = 66, testId = "tray-mini" }) {
  if (!atoms?.length) return null;
  const R = (el) => elementStyle(el).vdw * 0.27; const pts = atoms.map((a) => [a.x, -a.y, a.z ?? 0]);
  const x0 = Math.min(...atoms.map((a, i) => pts[i][0] - R(a.el))); const x1 = Math.max(...atoms.map((a, i) => pts[i][0] + R(a.el)));
  const y0 = Math.min(...atoms.map((a, i) => pts[i][1] - R(a.el))); const y1 = Math.max(...atoms.map((a, i) => pts[i][1] + R(a.el)));
  const pad = 0.18; const order = atoms.map((_, i) => i).sort((a, b) => pts[a][2] - pts[b][2]);
  return (
    <svg className="le-mini" width={size} height={size} viewBox={`${x0 - pad} ${y0 - pad} ${x1 - x0 + 2 * pad} ${y1 - y0 + 2 * pad}`} preserveAspectRatio="xMidYMid meet" aria-hidden="true" data-testid={testId}>
      {bonds.map(([i, j], k) => (<line key={k} x1={pts[i][0]} y1={pts[i][1]} x2={pts[j][0]} y2={pts[j][1]} stroke="#64748b" strokeWidth="0.2" strokeLinecap="round" />))}
      {order.map((i) => { const a = atoms[i]; const st = elementStyle(a.el); return (<g key={i}><circle cx={pts[i][0]} cy={pts[i][1]} r={R(a.el)} fill={st.color} stroke="#1f2937" strokeWidth="0.05" />{(a.rad ?? 0) > 0 && <circle cx={pts[i][0] + R(a.el) * 0.55} cy={pts[i][1] - R(a.el) * 0.75} r={R(a.el) * 0.26} fill="#111827" stroke="#fff" strokeWidth="0.04" />}</g>); })}
    </svg>);
}
