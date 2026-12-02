// CONTINUOUS TRANSFORMATIONS: the same atoms (same ids) move from a "before" arrangement to an "after" arrangement, and the bond changes are SHOWN, not hidden:
//   t < T1        the reactants approach (original bonds)
//   T1 <= t < T2  the transition region: partial bonds are dashed ghosts (forming = green, breaking = amber), the pi bond that is about to open is haloed; no atom is ever drawn with an extra full bond
//   t >= T2       the products (new bonds), the by-product (water / HCl) moving away
// Coordinates interpolate every atom from its "before" to its "after" position (sp2 -> sp3 geometry change comes out of the interpolation).  Pure data: the scene reads frameAt(t).
import { superpose, applyRigid } from "./rigid.js";
import { embed3d } from "./embed3d.js";
import { extendWith, chainFromMonomers } from "./addition.js";
import { join } from "./condensation.js";
import { nbrs, subgraph } from "./chem.js";

export const T1 = 0.3; export const T2 = 0.7;
export const smooth = (x) => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); };
const merge = (a, b) => ({ atoms: [...a.atoms, ...b.atoms], bonds: [...a.bonds, ...b.bonds], nextAtom: 0, nextBond: 0 });
const sub3 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; const add3 = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; const mul3 = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const unit3 = (v) => { const l = Math.hypot(...v) || 1; return mul3(v, 1 / l); };
const centroid = (ps) => [0, 1, 2].map((i) => ps.reduce((s, p) => s + p[i], 0) / (ps.length || 1));

function make({ beforeGraph, afterGraph, from, to, forming, breaking, pi, label, info = null, extra = {} }) {
  const ids = afterGraph.atoms.map((a) => a.id);
  const frameAt = (t0) => {
    const t = Math.max(0, Math.min(1, t0)); const k = smooth(t); const coords = {};
    for (const id of ids) { const a = from[id] ?? to[id]; const b = to[id] ?? a; coords[id] = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]; }
    const phase = t < T1 ? "approach" : t < T2 ? "transition" : "product";
    const w = phase === "transition" ? smooth((t - T1) / (T2 - T1)) : phase === "product" ? 1 : 0;
    return { t, phase, coords, graph: phase === "product" ? afterGraph : beforeGraph, ghosts: phase === "transition" ? { forming: forming.map((p) => ({ pair: p, w })), breaking: breaking.map((p) => ({ pair: p, w: 1 - w })) } : { forming: [], breaking: [] }, piBonds: phase === "transition" || phase === "approach" ? pi : [] };
  };
  return { beforeGraph, afterGraph, from, to, forming, breaking, pi, label, info, frameAt, ...extra };
}

/** One incorporation step of an addition polymer: a free monomer joins the growing end of `chain` (a structural construction model: no initiator is shown here).  Returns { transition, after (the new chain), mol }. */
export function additionTransition(chain, mol, { gap = 3.4 } = {}) {
  const after = extendWith(chain, mol); const oldHead = chain.units.at(-1).end; const unit = after.units.at(-1);
  const from = {}; const to = { ...after.coords };
  for (const [id, p] of Object.entries(chain.coords)) from[id] = p;
  // the monomer: fit its own (planar sp2) geometry onto where its atoms end up, then back it off along the new bond direction
  const ids = mol.graph.atoms.map((a) => a.id); const fit = superpose(ids.map((i) => mol.coords[i]), ids.map((i) => after.coords[i]));
  const dir = unit3(sub3(after.coords[unit.start], after.coords[oldHead])); const centre = centroid(ids.map((i) => after.coords[i]));
  for (const i of ids) from[i] = add3(applyRigid(fit, mol.coords[i]), mul3(dir, gap)); void centre;
  const cap = chain.capE; const newHead = unit.end; from[cap] = chain.coords[cap];
  const beforeGraph = merge(chain.graph, mol.graph);
  const tr = make({ beforeGraph, afterGraph: after.graph, from, to, forming: [[oldHead, unit.start], [cap, newHead]], breaking: [[cap, oldHead]], pi: [mol.cc], label: "addition", info: { kind: "growth", cc: mol.cc, tail: unit.start, head: unit.end, oldHead, newStart: unit.start, newEnd: unit.end, cap } });
  return { transition: tr, after, mol };
}

/** The FIRST join: two free monomers (both with a C=C) become a chain of two units.  The only new atoms are the two end groups (H or ports), which appear with the product. */
export function additionDimerTransition(mol1, mol2, opts = {}, { gap = 3.4 } = {}) {
  const after = chainFromMonomers([mol1, mol2], opts); const [u1, u2] = after.units; const to = { ...after.coords }; const from = {};
  const dir = unit3(sub3(after.coords[u2.start], after.coords[u1.end]));
  [[mol1, -1], [mol2, 1]].forEach(([mol, sgn]) => { const ids = mol.graph.atoms.map((a) => a.id); const fit = superpose(ids.map((i) => mol.coords[i]), ids.map((i) => after.coords[i])); for (const i of ids) from[i] = add3(applyRigid(fit, mol.coords[i]), mul3(dir, (sgn * gap) / 2)); });
  for (const cap of [after.capS, after.capE]) from[cap] = to[cap];
  const beforeGraph = merge(mol1.graph, mol2.graph);
  const tr = make({ beforeGraph, afterGraph: after.graph, from, to, forming: [[u1.end, u2.start]], breaking: [], pi: [mol1.cc, mol2.cc], label: "addition", info: { kind: "dimer", cc: [mol1.cc, mol2.cc], tails: [u1.start, u2.start], heads: [u1.end, u2.end], link: [u1.end, u2.start], caps: [[after.capS, u1.start], [after.capE, u2.end]] } });
  return { transition: tr, after, mol1, mol2 };
}

/** One condensation: sites sA of body A and sB of body B react.  Returns { ok, transition, result (the join result), message }. */
export function condensationTransition(A, sA, B, sB, { gap = 3.2 } = {}) {
  const r = join(A, sA, B, sB); if (!r.ok) return r;
  const prod = r.product; const small = r.byproduct; const from = {}; const to = { ...prod.coords, ...small.coords };
  const aIds = A.graph.atoms.map((a) => a.id); const bIds = B.graph.atoms.map((a) => a.id);
  const cA = centroid(aIds.map((i) => to[i])); const cB = centroid(bIds.map((i) => to[i])); const dir = unit3(sub3(cB, cA));
  const fitA = superpose(aIds.map((i) => A.coords[i]), aIds.map((i) => to[i])); const fitB = superpose(bIds.map((i) => B.coords[i]), bIds.map((i) => to[i]));
  for (const i of aIds) from[i] = add3(applyRigid(fitA, A.coords[i]), mul3(dir, -gap / 2)); for (const i of bIds) from[i] = add3(applyRigid(fitB, B.coords[i]), mul3(dir, gap / 2));
  const beforeGraph = merge(A.graph, B.graph); const afterGraph = merge(prod.graph, small.graph); const l = r.link; const [leaving, ...restSmall] = l.byproduct === "water" ? [l.smallAtoms[0], l.smallAtoms[1], l.smallAtoms[2]] : [l.smallAtoms[0], l.smallAtoms[1]];
  const Hx = l.smallAtoms.at(-1);
  const tr = make({ beforeGraph, afterGraph, from, to, forming: [[l.acylAtom, l.nucAtom], [leaving, Hx]], breaking: [[l.acylAtom, leaving], [l.nucAtom, Hx]], pi: [], label: "condensation", info: { kind: "condensation", rule: l.rule, acyl: l.acylAtom, nuc: l.nucAtom, leaving, hx: Hx, byproduct: l.byproduct, small: [...l.smallAtoms] }, extra: { link: l } }); void restSmall;
  return { ok: true, transition: tr, result: r, message: r.message };
}
export { embed3d, subgraph, nbrs };
