// Hydrogen bookkeeping.  Hydrogens are ordinary atoms in the graph (the 3D model and every formula need them), so "Smart" mode
// keeps each carbon complete by ADDING hydrogens to unfilled carbons and REMOVING surplus ones when a new bond needs the valency.
import { addAtom, addBond, hydrogensOn, removeAtom, elementOf } from "./molecularGraph.js";
import { remainingValency } from "./valencyValidator.js";

/** Add hydrogens to every carbon (or just `onlyIds`) with unfilled valency. Returns { graph, added: [ids] }. */
export function fillHydrogens(g, onlyIds = null) {
  let graph = g; const added = [];
  for (const a of g.atoms) {
    if (a.el !== "C" || (onlyIds && !onlyIds.includes(a.id))) continue;
    const need = remainingValency(graph, a.id);
    for (let i = 0; i < need; i += 1) { const r = addAtom(graph, "H"); const b = addBond(r.graph, a.id, r.id, 1); graph = b.graph; added.push(r.id); }
  }
  return { graph, added };
}
/** Remove `n` hydrogens from carbon `id` (preferring `prefer` ids first). Returns { graph, removed } or null if not enough. */
export function takeHydrogens(g, id, n, prefer = []) {
  const hs = hydrogensOn(g, id); if (hs.length < n) return null;
  const order = [...prefer.filter((h) => hs.includes(h)), ...hs.filter((h) => !prefer.includes(h))].slice(0, n);
  let graph = g; for (const h of order) graph = removeAtom(graph, h);
  return { graph, removed: order };
}
export const hydrogenCount = (g, id) => hydrogensOn(g, id).length;
/** Smart-mode normalisation: every carbon ends with valence exactly 4 by adding hydrogens; over-bonded carbons lose surplus H.
 *  Returns { graph, added, removed } or { error } when a carbon is over-bonded by non-hydrogen bonds. */
export function normaliseSmart(g) {
  let graph = g; const removed = [];
  for (const a of g.atoms) {
    if (a.el !== "C") continue;
    const rem = remainingValency(graph, a.id);
    if (rem < 0) { const t = takeHydrogens(graph, a.id, -rem); if (!t) return { error: a.id }; graph = t.graph; removed.push(...t.removed); }
  }
  const f = fillHydrogens(graph); return { graph: f.graph, added: f.added, removed };
}
export { elementOf };
