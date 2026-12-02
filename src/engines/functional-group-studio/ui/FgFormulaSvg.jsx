import { useMemo } from "react";
import { layoutFormula } from "../../hydrocarbon-studio/lib/layout2D.js";
import { describe } from "../lib/describe.js";
import { hydrogensOn } from "../lib/mol.js";

// 2D DRAWINGS of ONE graph: fully displayed (every atom labelled) or skeletal (carbons implied, hydrogens omitted except on a heteroatom: OH, NH2).  Positions come from the shared
// placement engine; this file only draws.  `hl` is a Map atomId -> colour (group highlight), `sel` a Set of selected atom ids; clicking an atom calls onAtom(id).
const INK = { O: "#dc2626", N: "#2563eb", F: "#16a34a", Cl: "#16a34a", Br: "#a16207", I: "#7c3aed" };
const SUB = { 2: "₂", 3: "₃" };
function labelOf(g, a, at, layout) {
  const nh = hydrogensOn(g, a.id).length; const nb = g.bonds.filter((b) => b.a === a.id || b.b === a.id).map((b) => (b.a === a.id ? b.b : b.a)).map((id) => at.get(id)).filter(Boolean);
  const right = nb.length === 1 && nb[0].x > a.x + 0.2; const H = nh ? (nh === 1 ? "H" : `H${SUB[nh] ?? nh}`) : "";
  return right ? `${H}${a.el}` : `${a.el}${H}`; void layout;
}
export default function FgFormulaSvg({ graph, style = "skeletal", hl = null, sel = null, onAtom = null, testId = "fg-2d", title, naming = null, tint = null }) {
  const nm = naming ?? describe(graph).naming; const layout = useMemo(() => layoutFormula(graph, style, nm), [graph, style, nm]);
  const at = useMemo(() => new Map(layout.atoms.map((a) => [a.id, a])), [layout]); const sk = style === "skeletal"; const elOf = (id) => graph.atoms.find((x) => x.id === id)?.el;
  const labelled = (id) => (sk ? elOf(id) !== "C" : true);
  const bb = layout.bbox; const pad = 0.9; const vb = { x: bb.minX - pad, y: -(bb.maxY + pad), w: bb.maxX - bb.minX + 2 * pad, h: bb.maxY - bb.minY + 2 * pad };
  const geom = (b) => { const A = at.get(b.a); const B = at.get(b.b); const dx = B.x - A.x; const dy = -(B.y - A.y); const L = Math.hypot(dx, dy) || 1; const ux = dx / L; const uy = dy / L; const tA = labelled(b.a) ? (sk ? 0.34 : 0.28) : 0; const tB = labelled(b.b) ? (sk ? 0.34 : 0.28) : 0;
    return { x1: A.x + ux * tA, y1: -A.y + uy * tA, x2: B.x - ux * tB, y2: -B.y - uy * tB, nx: -uy, ny: ux }; };
  return (
    <svg className="fg-2d" viewBox={`${vb.x} ${vb.y} ${vb.w} ${vb.h}`} preserveAspectRatio="xMidYMid meet" role="img" aria-label={title ?? `${style} formula`} data-testid={testId} data-style={style} data-atoms={layout.atoms.length}>
      <title>{title ?? `${style} formula`}</title>
      {tint && layout.atoms.map((a) => (tint.has(a.id) ? <circle key={`t${a.id}`} cx={a.x} cy={-a.y} r={sk ? 0.4 : 0.38} fill={tint.get(a.id)} opacity="0.4" data-testid={`${testId}-hl-${a.id}`} /> : null))}
      {hl && layout.atoms.map((a) => (hl.has(a.id) ? <circle key={`h${a.id}`} cx={a.x} cy={-a.y} r={sk ? 0.46 : 0.42} fill={hl.get(a.id)} opacity="0.38" data-testid={`${testId}-hl-${a.id}`} /> : null))}
      {sel && layout.atoms.map((a) => (sel.has(a.id) ? <circle key={`s${a.id}`} cx={a.x} cy={-a.y} r={0.5} fill="none" stroke="#2563eb" strokeWidth="0.07" data-testid={`${testId}-sel-${a.id}`} /> : null))}
      {layout.rings.filter((r) => r.aromatic).map((r, i) => <circle key={`r${i}`} cx={r.cx} cy={-r.cy} r={r.r * 0.62} fill="none" stroke="currentColor" strokeWidth="0.05" />)}
      {layout.bonds.map((b) => { const g = geom(b); const d = 0.1; const offs = b.aromatic ? [0] : b.order === 3 ? [-d * 1.6, 0, d * 1.6] : b.order === 2 ? [-d, d] : [0];
        return <g key={b.id}>{offs.map((o, i) => <line key={i} x1={g.x1 + g.nx * o} y1={g.y1 + g.ny * o} x2={g.x2 + g.nx * o} y2={g.y2 + g.ny * o} stroke="currentColor" strokeWidth="0.055" strokeLinecap="round" />)}</g>; })}
      {layout.atoms.map((a) => (labelled(a.id) ? <text key={`l${a.id}`} x={a.x} y={-a.y} textAnchor="middle" dominantBaseline="central" fontSize={sk ? 0.55 : 0.5} fontWeight="700" fill={INK[a.el] ?? "currentColor"} style={{ paintOrder: "stroke", stroke: "var(--fg-paper, #fff)", strokeWidth: 0.12 }} pointerEvents="none">{sk ? labelOf(graph, graph.atoms.find((x) => x.id === a.id), at, layout) : a.el}</text> : null))}
      {onAtom && layout.atoms.map((a) => <circle key={`c${a.id}`} cx={a.x} cy={-a.y} r={0.42} fill="transparent" style={{ cursor: "pointer" }} data-testid={`${testId}-atom-${a.id}`} data-el={a.el} role="button" aria-label={`${a.el} atom`} onClick={(e) => { e.stopPropagation(); onAtom(a.id); }} />)}
    </svg>);
}
