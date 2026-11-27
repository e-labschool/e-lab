import { useMemo } from "react";
import { OVERLAY_COLOURS as COL, carbonOf } from "./overlays.js";
import { neighbours } from "../lib/molecularGraph.js";

const LABEL_R = 0.3;
/** Shared SVG drawing of a 2D formula layout (fully displayed or skeletal).  Everything is data from layout2D + the graph; atoms and
 *  bonds carry stable ids so the 3D model, the condensed formula and this diagram highlight together. */
export default function FormulaSvg({ layout, graph, hl, onAtom, onBond, testPrefix, title, labelled, pad = 0.9 }) {
  const { atoms, bonds, rings, stubs, bbox } = layout;
  const at = useMemo(() => new Map(atoms.map((a) => [a.id, a])), [atoms]);
  const sel = hl?.atom ?? null; const selBond = hl?.bond ?? null; const ov = hl?.overlay; const extra = hl?.atoms ?? null;
  const selCarbon = sel ? carbonOf(graph, sel) : null;
  const isSel = (id) => id === sel || (!labelled && id === selCarbon);
  const vb = { x: bbox.minX - pad, y: -(bbox.maxY + pad), w: bbox.maxX - bbox.minX + 2 * pad, h: bbox.maxY - bbox.minY + 2 * pad };
  const P = (a) => [a.x, -a.y];
  const bondGeom = (b) => {
    const A = at.get(b.a); const B = at.get(b.b); const [ax, ay] = P(A); const [bx, by] = P(B); const dx = bx - ax; const dy = by - ay; const L = Math.hypot(dx, dy) || 1; const ux = dx / L; const uy = dy / L;
    const tA = labelled ? LABEL_R : 0; const tB = labelled ? LABEL_R : 0;
    return { x1: ax + ux * tA, y1: ay + uy * tA, x2: bx - ux * tB, y2: by - uy * tB, nx: -uy, ny: ux, ux, uy };
  };
  const bondColour = (b) => (selBond === b.id ? { c: COL.select, o: 0.5 } : ov?.multiBonds.has(b.id) ? { c: COL.multi, o: 0.55 } : ov?.subBonds.has(b.id) ? { c: COL.sub, o: 0.5 } : ov?.parentBonds.has(b.id) ? { c: COL.parent, o: 0.4 } : null);
  const atomFill = (id) => (isSel(id) ? { f: COL.selectSoft, s: COL.select } : extra?.has(id) ? { f: COL.addedSoft, s: COL.added } : ov?.subAtoms.has(id) ? { f: COL.subSoft, s: COL.sub } : ov?.parentAtoms.has(id) ? { f: "#dbeafe", s: COL.parent } : null);
  const badge = (a) => {
    const nb = neighbours(graph, a.id).map((n) => at.get(n.other)).filter(Boolean); let dx = 0; let dy = 0; for (const n of nb) { dx += a.x - n.x; dy += a.y - n.y; }
    const l = Math.hypot(dx, dy); if (l < 0.2) { dx = -0.7; dy = 0.7; } else { dx /= l; dy /= l; } return [a.x + dx * 0.46, -(a.y + dy * 0.46)];
  };
  return (
    <svg className="hc-svg" viewBox={`${vb.x} ${vb.y} ${vb.w} ${vb.h}`} preserveAspectRatio="xMidYMid meet" role="img" aria-label={title} data-testid={`${testPrefix}-svg`} data-atoms={atoms.length} data-bonds={bonds.length}
      onClick={(e) => { if (e.target === e.currentTarget) onAtom?.(null); }}>
      <title>{title}</title>
      {bonds.map((b) => { const c = bondColour(b); if (!c) return null; const g = bondGeom(b); return <line key={`u${b.id}`} x1={g.x1} y1={g.y1} x2={g.x2} y2={g.y2} stroke={c.c} strokeOpacity={c.o} strokeWidth={0.3} strokeLinecap="round" data-hl={selBond === b.id ? "sel" : "overlay"} />; })}
      {atoms.map((a) => { const f = atomFill(a.id); if (!f) return null; const [x, y] = P(a); return <circle key={`h${a.id}`} cx={x} cy={y} r={labelled ? 0.36 : 0.22} fill={f.f} stroke={f.s} strokeWidth={0.05} data-hl={isSel(a.id) ? "sel" : "overlay"} />; })}
      {rings.filter((r) => r.aromatic).map((r, i) => <circle key={`r${i}`} cx={r.cx} cy={-r.cy} r={r.r} fill="none" stroke="currentColor" strokeWidth={0.05} data-testid={`${testPrefix}-aromatic-ring`} />)}
      {stubs.map((s, i) => <line key={`s${i}`} x1={s.x1} y1={-s.y1} x2={s.x2} y2={-s.y2} stroke="#e11d48" strokeWidth={0.05} strokeDasharray="0.1 0.1" data-testid={`${testPrefix}-open-valence`} />)}
      {bonds.map((b) => {
        const g = bondGeom(b); const d = labelled ? 0.085 : 0.1; const offs = b.aromatic ? [0] : b.order === 3 ? [-2 * d, 0, 2 * d] : b.order === 2 ? [-d, d] : [0];
        return (
          <g key={b.id} data-bond-id={b.id} data-order={b.order} data-testid={`${testPrefix}-bond-${b.id}`} role="button" aria-label={`Bond ${b.aromatic ? "aromatic" : ["", "single", "double", "triple"][b.order]}`} style={{ cursor: "pointer" }} onClick={(e) => { e.stopPropagation(); onBond?.(b.id); }}>
            {offs.map((o, i) => <line key={i} x1={g.x1 + g.nx * o} y1={g.y1 + g.ny * o} x2={g.x2 + g.nx * o} y2={g.y2 + g.ny * o} stroke="currentColor" strokeWidth={0.052} strokeLinecap="round" />)}
            <line x1={g.x1} y1={g.y1} x2={g.x2} y2={g.y2} stroke="transparent" strokeWidth={0.34} pointerEvents="stroke" />
          </g>
        );
      })}
      {atoms.map((a) => { const [x, y] = P(a); return (
        <g key={a.id} data-atom-id={a.id} data-el={a.el} data-testid={`${testPrefix}-atom-${a.id}`} role="button" aria-label={a.el === "C" ? "Carbon atom" : "Hydrogen atom"} style={{ cursor: "pointer" }} onClick={(e) => { e.stopPropagation(); onAtom?.(a.id); }}>
          {labelled && <text x={x} y={y} textAnchor="middle" dominantBaseline="central" fontSize={0.5} fontWeight={a.el === "C" ? 700 : 500} fill="currentColor" style={{ paintOrder: "stroke", stroke: "var(--hc-paper, #fff)", strokeWidth: 0.11 }}>{a.el}</text>}
          <circle cx={x} cy={y} r={labelled ? 0.36 : 0.26} fill="transparent" />
        </g>); })}
      {ov?.numbering && atoms.filter((a) => ov.numbering.has(a.id)).map((a) => { const [x, y] = badge(a); return (
        <g key={`n${a.id}`} pointerEvents="none" data-testid={`${testPrefix}-number-${a.id}`}><circle cx={x} cy={y} r={0.2} fill="#1e293b" /><text x={x} y={y} textAnchor="middle" dominantBaseline="central" fontSize={0.24} fontWeight={800} fill="#fff">{ov.numbering.get(a.id)}</text></g>); })}
    </svg>
  );
}
