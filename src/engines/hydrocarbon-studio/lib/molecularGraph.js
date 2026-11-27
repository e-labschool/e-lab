// THE molecular graph: single source of truth for connectivity.  Plain JSON-able, immutable-by-convention objects:
//   graph  = { atoms: [{ id, el }], bonds: [{ id, a, b, order, aromatic }], nextAtom, nextBond }
// Geometry (coordinates), camera, selection and UI state live elsewhere (see geometryEngine.js / the studio state), so rotating
// the camera or moving atoms can never change a molecule's chemical identity.  Every operation returns a NEW graph.
import { AROMATIC_ORDER } from "./elements.js";

export const emptyGraph = () => ({ atoms: [], bonds: [], nextAtom: 1, nextBond: 1 });

export function addAtom(g, el) {
  const id = `a${g.nextAtom}`;
  return { graph: { ...g, atoms: [...g.atoms, { id, el }], nextAtom: g.nextAtom + 1 }, id };
}
/** Low-level: no validation (see valencyValidator.canBond for the rules). */
export function addBond(g, a, b, order = 1, aromatic = false) {
  const id = `b${g.nextBond}`;
  const o = aromatic ? AROMATIC_ORDER : order;
  return { graph: { ...g, bonds: [...g.bonds, { id, a, b, order: o, aromatic: !!aromatic }], nextBond: g.nextBond + 1 }, id };
}
export const removeBond = (g, bondId) => ({ ...g, bonds: g.bonds.filter((b) => b.id !== bondId) });
export const removeAtom = (g, atomId) => ({ ...g, atoms: g.atoms.filter((a) => a.id !== atomId), bonds: g.bonds.filter((b) => b.a !== atomId && b.b !== atomId) });
export const setBondOrder = (g, bondId, order) => ({ ...g, bonds: g.bonds.map((b) => (b.id === bondId ? { ...b, order, aromatic: false } : b)) });

const cache = new WeakMap();
/** Adjacency / lookup indexes, cached per graph object. */
export function indexGraph(g) {
  let ix = cache.get(g); if (ix) return ix;
  const atomById = new Map(g.atoms.map((a) => [a.id, a])); const bondById = new Map(g.bonds.map((b) => [b.id, b]));
  const adj = new Map(g.atoms.map((a) => [a.id, []]));
  for (const b of g.bonds) { adj.get(b.a)?.push({ bond: b, other: b.b }); adj.get(b.b)?.push({ bond: b, other: b.a }); }
  ix = { atomById, bondById, adj }; cache.set(g, ix); return ix;
}
export const getAtom = (g, id) => indexGraph(g).atomById.get(id) ?? null;
export const getBond = (g, id) => indexGraph(g).bondById.get(id) ?? null;
export const neighbours = (g, id) => indexGraph(g).adj.get(id) ?? [];
export const bondBetween = (g, a, b) => neighbours(g, a).find((n) => n.other === b)?.bond ?? null;
export const elementOf = (g, id) => getAtom(g, id)?.el ?? null;
export const isCarbon = (g, id) => elementOf(g, id) === "C";
export const heavyNeighbours = (g, id) => neighbours(g, id).filter((n) => elementOf(g, n.other) !== "H");
export const hydrogensOn = (g, id) => neighbours(g, id).filter((n) => elementOf(g, n.other) === "H").map((n) => n.other);
/** Sum of bond orders at an atom (aromatic bonds 1.5). Exact in binary floating point for halves. */
export const bondOrderSum = (g, id) => neighbours(g, id).reduce((s, n) => s + n.bond.order, 0);
export const countElement = (g, el) => g.atoms.reduce((n, a) => n + (a.el === el ? 1 : 0), 0);

/** Connected components as arrays of atom ids (stable order: by first atom id appearance). */
export function components(g) {
  const seen = new Set(); const out = [];
  for (const a of g.atoms) {
    if (seen.has(a.id)) continue;
    const comp = []; const stack = [a.id]; seen.add(a.id);
    while (stack.length) { const x = stack.pop(); comp.push(x); for (const n of neighbours(g, x)) if (!seen.has(n.other)) { seen.add(n.other); stack.push(n.other); } }
    comp.sort((p, q) => g.atoms.findIndex((z) => z.id === p) - g.atoms.findIndex((z) => z.id === q));
    out.push(comp);
  }
  return out;
}
export const componentOf = (g, id) => components(g).find((c) => c.includes(id)) ?? [];

/** Atoms of the 2-core (repeatedly strip degree<=1 heavy atoms): for a monocyclic molecule this is exactly the ring. */
export function ringCore(g) {
  const heavy = new Set(g.atoms.filter((a) => a.el !== "H").map((a) => a.id));
  const deg = new Map(); for (const id of heavy) deg.set(id, heavyNeighbours(g, id).length);
  const queue = [...heavy].filter((id) => deg.get(id) <= 1);
  while (queue.length) { const x = queue.pop(); if (!heavy.has(x)) continue; heavy.delete(x); for (const n of heavyNeighbours(g, x)) if (heavy.has(n.other)) { deg.set(n.other, deg.get(n.other) - 1); if (deg.get(n.other) <= 1) queue.push(n.other); } }
  return heavy;
}
/** Cyclomatic number of the heavy-atom graph (number of independent rings). */
export function ringCount(g) {
  const heavy = g.atoms.filter((a) => a.el !== "H"); if (!heavy.length) return 0;
  const ids = new Set(heavy.map((a) => a.id)); const e = g.bonds.filter((b) => ids.has(b.a) && ids.has(b.b)).length;
  return e - heavy.length + components({ ...g, atoms: heavy, bonds: g.bonds.filter((b) => ids.has(b.a) && ids.has(b.b)) }).length;
}
/** Ring atoms of a MONOCYCLIC component in walking order, or null when the graph is acyclic / polycyclic. */
export function monocycle(g) {
  const core = ringCore(g); if (core.size < 3) return null;
  const list = [...core]; for (const id of list) if (heavyNeighbours(g, id).filter((n) => core.has(n.other)).length !== 2) return null;
  const order = [list[0]]; let prev = null; let cur = list[0];
  for (;;) { const nx = heavyNeighbours(g, cur).map((n) => n.other).filter((o) => core.has(o) && o !== prev).sort()[0]; if (nx === undefined || nx === list[0]) break; if (order.includes(nx)) break; order.push(nx); prev = cur; cur = nx; }
  return order.length === core.size ? order : null;
}
export const cloneGraph = (g) => ({ ...g, atoms: g.atoms.map((a) => ({ ...a })), bonds: g.bonds.map((b) => ({ ...b })) });
/** Relabel atom ids in a given (shuffled) order: used by tests to prove identity / naming do not depend on atom placement order. */
export function shuffled(g, seed = 1) {
  let s = seed >>> 0; const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const atoms = g.atoms.map((a) => ({ ...a })); for (let i = atoms.length - 1; i > 0; i -= 1) { const j = Math.floor(rnd() * (i + 1)); [atoms[i], atoms[j]] = [atoms[j], atoms[i]]; }
  const bonds = g.bonds.map((b) => ({ ...b })); for (let i = bonds.length - 1; i > 0; i -= 1) { const j = Math.floor(rnd() * (i + 1)); [bonds[i], bonds[j]] = [bonds[j], bonds[i]]; }
  const ren = new Map(atoms.map((a, i) => [a.id, `s${i + 1}`]));
  return { atoms: atoms.map((a) => ({ ...a, id: ren.get(a.id) })), bonds: bonds.map((b, i) => ({ ...b, id: `sb${i + 1}`, a: ren.get(b.a), b: ren.get(b.b) })), nextAtom: atoms.length + 1, nextBond: bonds.length + 1 };
}
