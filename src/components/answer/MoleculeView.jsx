import { useId } from "react";
import { cleanMolecule, implicitH, viewBoxOf } from "../../lib/molecule.js";

const INK = "#3a3f4b", COLORS = { O: "#d94841", N: "#3654d6", S: "#a8820b", F: "#2a9d5c", Cl: "#2a9d5c", Br: "#9b4d1a", I: "#7a3fb0", P: "#c96a21" };
const sub = (n) => String.fromCharCode(...String(n).split("").map((d) => 0x2080 + Number(d)));

/** Text shown at an atom: carbon is a bare vertex (skeletal) unless it stands alone; everything else is labelled with its hydrogens, e.g. OH, NH₂. */
export function atomLabel(m, a) {
  const h = implicitH(m, a); const bonds = m.bonds.filter((b) => b.a === a.id || b.b === a.id).length;
  if (a.el === "C") return bonds === 0 ? `CH${h > 1 ? sub(h) : ""}`.replace(/^CH$/, "CH") : "";
  if (a.el === "H") return "H";
  return h > 0 ? `${a.el}H${h > 1 ? sub(h) : ""}` : a.el;
}

/** Read-only drawing of a molecule (the student's answer in the report, the model answer, or the drawing board's background). */
export default function MoleculeView({ molecule, className = "", maxHeight = 220, label = "Drawn structure" }) {
  const m = cleanMolecule(molecule); const uid = useId();
  if (!m || !m.atoms.length) return null;
  const vb = viewBoxOf(m); const at = new Map(m.atoms.map((a) => [a.id, a]));
  return (
    <svg role="img" aria-label={label} viewBox={`${vb.x} ${vb.y} ${vb.w} ${vb.h}`} className={className} style={{ maxHeight, width: "100%" }} data-testid="molecule-view">
      {m.bonds.map((b, i) => {
        const p = at.get(b.a), q = at.get(b.b); const dx = q.x - p.x, dy = q.y - p.y, L = Math.hypot(dx, dy) || 1; const nx = -dy / L, ny = dx / L;
        const trim = (a, s) => (atomLabel(m, a) ? 13 * s : 0);
        const x1 = p.x + (dx / L) * trim(p, 1), y1 = p.y + (dy / L) * trim(p, 1), x2 = q.x - (dx / L) * trim(q, 1), y2 = q.y - (dy / L) * trim(q, 1);
        const off = b.order === 1 ? [0] : b.order === 2 ? [-3.5, 3.5] : [-6, 0, 6];
        return <g key={`${uid}-b${i}`}>{off.map((o, k) => <line key={k} x1={x1 + nx * o} y1={y1 + ny * o} x2={x2 + nx * o} y2={y2 + ny * o} stroke={INK} strokeWidth="2.2" strokeLinecap="round" />)}</g>;
      })}
      {m.atoms.map((a) => { const t = atomLabel(m, a); return t ? <text key={a.id} x={a.x} y={a.y} textAnchor="middle" dominantBaseline="central" fontSize="19" fontWeight="600" fill={COLORS[a.el] ?? INK}>{t}</text> : null; })}
    </svg>
  );
}
