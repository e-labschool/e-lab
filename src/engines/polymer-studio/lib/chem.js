// POLYMER GRAPH BASICS for Polymer Studio.  The graph format is the one shared by every organic e-Lab simulation (Hydrocarbon Studio's molecularGraph.js):
//   graph = { atoms: [{ id, el, ...provenance }], bonds: [{ id, a, b, order, aromatic }], nextAtom, nextBond }       (explicit hydrogens; aromatic bonds order 1.5 + aromatic: true)
// Polymer-aware extensions (plain extra fields, ignored by the shared renderers):
//   atom.mono   id of the monomer MOLECULE the atom came from ("m3")          atom.mtype  library id of that monomer ("ethene")
//   atom.cap    true for a chain-end group atom (H cap or "*" port)           el "*"      an OPEN CONNECTION PORT: a continuation bond, NOT an unpaired electron, NOT a radical
// Atom and bond ids are unique across the whole session (module counters), so two graphs can always be merged without a clash and an atom keeps its id through every operation.
import { valenceOf, massOf } from "../../isomerism-explorer/lib/elements.js";

let AC = 0; let BC = 0; let MC = 0;
export const resetIds = () => { AC = 0; BC = 0; MC = 0; };
export const newAtomId = () => `a${++AC}`; export const newBondId = () => `b${++BC}`; export const newMonoId = () => `m${++MC}`;
export const PORT = "*";
export const valence = (el) => (el === PORT ? 1 : valenceOf(el));
export const mass = (el) => (el === PORT ? 0 : massOf(el));

/** Mutable builder for NEW graphs only (never use on a graph that has been queried: shared index caches are per graph object). */
export class Builder {
  constructor(g = null) { this.atoms = g ? g.atoms.map((a) => ({ ...a })) : []; this.bonds = g ? g.bonds.map((b) => ({ ...b })) : []; }
  atom(el, extra = {}) { const id = newAtomId(); this.atoms.push({ id, el, ...extra }); return id; }
  bond(a, b, order = 1, aromatic = false) { const id = newBondId(); this.bonds.push({ id, a, b, order: aromatic ? 1.5 : order, aromatic: !!aromatic }); return id; }
  get(id) { return this.atoms.find((a) => a.id === id); }
  bondsOf(id) { return this.bonds.filter((b) => b.a === id || b.b === id); }
  other(b, id) { return b.a === id ? b.b : b.a; }
  nbrs(id) { return this.bondsOf(id).map((b) => this.other(b, id)); }
  between(a, b) { return this.bonds.find((x) => (x.a === a && x.b === b) || (x.a === b && x.b === a)); }
  setOrder(bondId, order) { const b = this.bonds.find((x) => x.id === bondId); b.order = order; b.aromatic = false; }
  removeBond(id) { this.bonds = this.bonds.filter((b) => b.id !== id); }
  removeAtoms(ids) { const s = new Set(ids); this.atoms = this.atoms.filter((a) => !s.has(a.id)); this.bonds = this.bonds.filter((b) => !s.has(b.a) && !s.has(b.b)); }
  sum(id) { return this.bondsOf(id).reduce((s, b) => s + b.order, 0); }
  done() { return { atoms: this.atoms, bonds: this.bonds, nextAtom: AC + 1, nextBond: BC + 1 }; }
}
export const clone = (g) => ({ ...g, atoms: g.atoms.map((a) => ({ ...a })), bonds: g.bonds.map((b) => ({ ...b })) });
const cacheAdj = new WeakMap();
/** Adjacency index { atom: Map, adj: Map(id -> [{ bond, other }]) } for a FINISHED graph (cached). */
export function ix(g) {
  let c = cacheAdj.get(g); if (c) return c;
  const atom = new Map(g.atoms.map((a) => [a.id, a])); const bond = new Map(g.bonds.map((b) => [b.id, b])); const adj = new Map(g.atoms.map((a) => [a.id, []]));
  for (const b of g.bonds) { adj.get(b.a).push({ bond: b, other: b.b }); adj.get(b.b).push({ bond: b, other: b.a }); }
  c = { atom, bond, adj }; cacheAdj.set(g, c); return c;
}
export const atomOf = (g, id) => ix(g).atom.get(id); export const bondOfId = (g, id) => ix(g).bond.get(id);
export const nbrs = (g, id) => ix(g).adj.get(id) ?? [];
export const elOf = (g, id) => ix(g).atom.get(id)?.el;
export const hOn = (g, id) => nbrs(g, id).filter((n) => elOf(g, n.other) === "H").map((n) => n.other);
export const bondBetween = (g, a, b) => nbrs(g, a).find((n) => n.other === b)?.bond ?? null;
export const orderSum = (g, id) => nbrs(g, id).reduce((s, n) => s + n.bond.order, 0);

/** Add hydrogens until every heavy atom has its full valency (ports and hydrogens are never filled). */
export function fillH(b, onlyIds = null) {
  for (const a of [...b.atoms]) { if (a.el === "H" || a.el === PORT || (onlyIds && !onlyIds.includes(a.id))) continue; const need = Math.round(valence(a.el) - b.sum(a.id)); for (let i = 0; i < need; i += 1) { const h = b.atom("H", { mono: a.mono, mtype: a.mtype }); b.bond(a.id, h, 1); } }
}
/** SMILES subset: C N O F Cl Br I * c(aromatic) branches rings = # (hydrogens implied).  extra: provenance copied onto every atom. */
export function parse(src, extra = {}) {
  const b = new Builder(); const arom = new Map(); const stack = []; const rings = new Map(); let prev = null; let order = null;
  const link = (x, y, o) => { const ar = arom.get(x) && arom.get(y) && (o == null || o === 1); b.bond(x, y, ar ? 1.5 : (o ?? 1), !!ar); };
  const atom = (el, aromatic) => { const id = b.atom(el, extra); arom.set(id, aromatic); if (prev) link(prev, id, order); prev = id; order = null; };
  for (let i = 0; i < src.length; i += 1) {
    const ch = src[i];
    if (ch === "C" && src[i + 1] === "l") { atom("Cl", false); i += 1; } else if (ch === "B" && src[i + 1] === "r") { atom("Br", false); i += 1; }
    else if ("CNOFI".includes(ch)) atom(ch, false); else if (ch === "c") atom("C", true); else if (ch === "*") atom(PORT, false);
    else if (ch === "=") order = 2; else if (ch === "#") order = 3; else if (ch === "-") order = 1;
    else if (ch === "(") stack.push(prev); else if (ch === ")") prev = stack.pop();
    else if (/[1-9]/.test(ch)) { if (rings.has(ch)) { const o = rings.get(ch); link(o.atom, prev, o.order ?? order); rings.delete(ch); order = null; } else { rings.set(ch, { atom: prev, order }); order = null; } }
    else throw new Error(`smiles: unsupported "${ch}" in ${src}`);
  }
  if (rings.size) throw new Error(`smiles: unclosed ring in ${src}`);
  fillH(b); return b.done();
}
/** Kekulé drawing for the 3D ball-and-stick model: aromatic bonds become alternating single / double bonds, ids unchanged. */
export function kekule(g) {
  if (!g.bonds.some((b) => b.aromatic)) return g;
  const ab = g.bonds.filter((b) => b.aromatic); const adj = new Map(); for (const b of ab) { (adj.get(b.a) ?? adj.set(b.a, []).get(b.a)).push(b); (adj.get(b.b) ?? adj.set(b.b, []).get(b.b)).push(b); }
  const order = new Map(); const seen = new Set();
  for (const b0 of ab) { if (seen.has(b0.id)) continue; let cur = b0; let at = b0.b; const ring = []; while (cur && !seen.has(cur.id)) { seen.add(cur.id); ring.push(cur); const nx = (adj.get(at) ?? []).find((x) => x.id !== cur.id); at = nx ? (nx.a === at ? nx.b : nx.a) : at; cur = nx; } ring.forEach((b, i) => order.set(b.id, i % 2 === 0 ? 2 : 1)); }
  return { ...g, bonds: g.bonds.map((b) => (b.aromatic ? { ...b, order: order.get(b.id) ?? 1, aromatic: false, kekule: true } : b)) };
}
const dispCache = new WeakMap();
export const displayGraph = (g) => { let k = dispCache.get(g); if (!k) { k = kekule(g); dispCache.set(g, k); } return k; };

// ---- formula / mass ----------------------------------------------------------------------------------------------------------------------------------
const SUB = "₀₁₂₃₄₅₆₇₈₉"; export const sub = (n) => String(n).split("").map((d) => SUB[Number(d)]).join("");
export const counts = (g) => { const c = {}; for (const a of g.atoms) if (a.el !== PORT) c[a.el] = (c[a.el] ?? 0) + 1; return c; };
export const hill = (c) => Object.keys(c).sort((a, b) => (a === "C" ? -2 : a === "H" ? -1 : 0) - (b === "C" ? -2 : b === "H" ? -1 : 0) || a.localeCompare(b));
export const formula = (g) => { const c = counts(g); return hill(c).map((k) => (c[k] > 1 ? `${k}${c[k]}` : k)).join(""); };
export const formulaU = (g) => { const c = counts(g); return hill(c).map((k) => (c[k] > 1 ? `${k}${sub(c[k])}` : k)).join(""); };
export const molarMass = (g) => g.atoms.reduce((s, a) => s + mass(a.el), 0);
export const sameCounts = (a, b) => { const x = counts(a); const y = counts(b); const ks = new Set([...Object.keys(x), ...Object.keys(y)]); return [...ks].every((k) => (x[k] ?? 0) === (y[k] ?? 0)); };
/** Components as arrays of atom ids. */
export function components(g) { const seen = new Set(); const out = []; for (const a of g.atoms) { if (seen.has(a.id)) continue; const comp = []; const st = [a.id]; seen.add(a.id); while (st.length) { const x = st.pop(); comp.push(x); for (const n of nbrs(g, x)) if (!seen.has(n.other)) { seen.add(n.other); st.push(n.other); } } out.push(comp); } return out; }
export const subgraph = (g, ids) => { const s = new Set(ids); return { atoms: g.atoms.filter((a) => s.has(a.id)), bonds: g.bonds.filter((b) => s.has(b.a) && s.has(b.b)), nextAtom: g.nextAtom, nextBond: g.nextBond }; };
/** Every atom must have exactly its valency (a port counts as valence 1; the only other open thing would be a radical, which this simulation never creates in a finite model). */
export function validate(g) {
  const problems = []; for (const a of g.atoms) { const s = orderSum(g, a.id); if (Math.abs(s - valence(a.el)) > 1e-9) problems.push(`${a.el} ${a.id}: bond order sum ${s} (expected ${valence(a.el)})`); }
  return { ok: problems.length === 0, problems };
}
export const isAromaticAtom = (g, id) => nbrs(g, id).some((n) => n.bond.aromatic);
