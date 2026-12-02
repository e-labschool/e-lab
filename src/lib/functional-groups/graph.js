// Minimal, dependency-free molecular-graph helpers for the functional-group library.  The graph format is the one shared by every organic
// simulation of e-Lab (Hydrocarbon Studio, Isomerism Explorer ...):
//   graph = { atoms: [{ id, el }], bonds: [{ id, a, b, order, aromatic? }] }      (hydrogens are ordinary atoms; aromatic bonds have order 1.5 and aromatic: true)
// Nothing here imports from an engine, so any simulation can use the library without another simulation being loaded.
const cache = new WeakMap();
export function indexGraph(g) {
  let ix = cache.get(g); if (ix) return ix;
  const atomById = new Map(g.atoms.map((a) => [a.id, a])); const bondById = new Map(g.bonds.map((b) => [b.id, b]));
  const adj = new Map(g.atoms.map((a) => [a.id, []]));
  for (const b of g.bonds) { adj.get(b.a)?.push({ bond: b, other: b.b }); adj.get(b.b)?.push({ bond: b, other: b.a }); }
  ix = { atomById, bondById, adj }; cache.set(g, ix); return ix;
}
export const elOf = (g, id) => indexGraph(g).atomById.get(id)?.el ?? null;
export const nbrs = (g, id) => indexGraph(g).adj.get(id) ?? [];
export const bondOf = (g, a, b) => nbrs(g, a).find((n) => n.other === b)?.bond ?? null;
export const hydrogensOn = (g, id) => nbrs(g, id).filter((n) => elOf(g, n.other) === "H").map((n) => n.other);
export const heavyNbrs = (g, id) => nbrs(g, id).filter((n) => elOf(g, n.other) !== "H");
export const isAromaticAtom = (g, id) => nbrs(g, id).some((n) => n.bond.aromatic);
export const isHalogen = (el) => el === "F" || el === "Cl" || el === "Br" || el === "I";
/** Sum of bond orders (aromatic bonds count 1.5). */
export const orderSum = (g, id) => nbrs(g, id).reduce((s, n) => s + n.bond.order, 0);
/** The oxygen of a C=O group (a double-bonded oxygen with no other bond) bonded to carbon `c`, or null. */
export const carbonylO = (g, c) => nbrs(g, c).find((n) => n.bond.order === 2 && !n.bond.aromatic && elOf(g, n.other) === "O")?.other ?? null;
export const isCarbonylC = (g, id) => elOf(g, id) === "C" && carbonylO(g, id) !== null;
/** Has a (non-aromatic) C=C double bond. */
export const hasCC2 = (g, id) => nbrs(g, id).some((n) => n.bond.order === 2 && !n.bond.aromatic && elOf(g, n.other) === "C");
export const bondIdsAmong = (g, ids) => { const s = new Set(ids); return g.bonds.filter((b) => s.has(b.a) && s.has(b.b)).map((b) => b.id); };
export const uniq = (a) => [...new Set(a)];
