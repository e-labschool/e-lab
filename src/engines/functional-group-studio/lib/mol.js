// MOLECULE BASICS for Functional Group Studio: a SMILES-subset reader (C N O F Cl Br I, aromatic c), valency / hydrogen bookkeeping for the heteroatoms,
// formula, canonical identity and the Kekule drawing of aromatic rings.  The graph format and its basic operations are Hydrocarbon Studio's
// (molecularGraph.js, extended with the element table of the Isomerism Explorer, canon.js for identity).
import { addAtom, addBond, bondOrderSum, components, emptyGraph, getAtom, hydrogensOn, neighbours, removeAtom, heavyNeighbours } from "../../hydrocarbon-studio/lib/molecularGraph.js";
import { valenceOf, massOf } from "../../isomerism-explorer/lib/elements.js";
import { canonicalKey, sameConstitution, equivalenceClasses } from "../../isomerism-explorer/lib/canon.js";
import { formulaText, formulaUnicode, formulaParts, atomCounts, subscript } from "../../isomerism-explorer/lib/formula.js";
import { AROMATIC_ORDER } from "../../hydrocarbon-studio/lib/elements.js";

export { canonicalKey, sameConstitution, equivalenceClasses, formulaText, formulaUnicode, formulaParts, atomCounts, subscript, valenceOf, massOf, hydrogensOn, neighbours, getAtom, heavyNeighbours };
export const remaining = (g, id) => valenceOf(getAtom(g, id)?.el) - bondOrderSum(g, id);
export const molarMass = (g) => g.atoms.reduce((s, a) => s + massOf(a.el), 0);

/** Add hydrogens until every heavy atom has its full valency.  Returns a new graph. */
export function capWithHydrogen(g, onlyIds = null) {
  let out = g;
  for (const a of g.atoms) { if (a.el === "H" || (onlyIds && !onlyIds.includes(a.id))) continue; const need = Math.round(remaining(out, a.id)); for (let i = 0; i < need; i += 1) { const h = addAtom(out, "H"); out = addBond(h.graph, a.id, h.id, 1).graph; } }
  return out;
}
/** Parse a SMILES subset into a complete graph with explicit hydrogens.  Aromatic c...c bonds become aromatic bonds (order 1.5, aromatic: true). */
export function parseSmiles(src) {
  let g = emptyGraph(); const arom = new Map(); const stack = []; const rings = new Map(); let prev = null; let order = null;
  const link = (a, b, o) => { const ar = arom.get(a) && arom.get(b) && (o == null || o === 1); g = addBond(g, a, b, ar ? 1 : (o ?? 1), !!ar).graph; };
  const atom = (el, aromatic) => { const r = addAtom(g, el); g = r.graph; arom.set(r.id, aromatic); if (prev) link(prev, r.id, order); prev = r.id; order = null; };
  for (let i = 0; i < src.length; i += 1) {
    const ch = src[i];
    if (ch === "C" && src[i + 1] === "l") { atom("Cl", false); i += 1; } else if (ch === "B" && src[i + 1] === "r") { atom("Br", false); i += 1; }
    else if ("CNOFI".includes(ch)) atom(ch, false); else if (ch === "c") atom("C", true);
    else if (ch === "=") order = 2; else if (ch === "#") order = 3; else if (ch === "-") order = 1;
    else if (ch === "(") stack.push(prev); else if (ch === ")") prev = stack.pop();
    else if (/[1-9]/.test(ch)) { if (rings.has(ch)) { const o = rings.get(ch); link(o.atom, prev, o.order ?? order); rings.delete(ch); order = null; } else { rings.set(ch, { atom: prev, order }); order = null; } }
    else throw new Error(`smiles: unsupported character "${ch}" in ${src}`);
  }
  if (rings.size) throw new Error(`smiles: unclosed ring in ${src}`);
  return capWithHydrogen(g);
}
/** Valence check of a finished graph: { ok, message }.  Every atom must have exactly its valency and the molecule must be one piece. */
export function validateGraph(g) {
  if (!g.atoms.length) return { ok: false, message: "Empty." };
  for (const a of g.atoms) { const r = remaining(g, a.id); if (Math.abs(r) > 1e-9) return { ok: false, message: `${a.el} ${a.id} has ${r > 0 ? "open" : "too many"} bonds.` }; }
  if (components(g).length > 1) return { ok: false, message: "More than one piece." };
  return { ok: true, message: "Every atom has its full set of bonds." };
}
/** The same molecule drawn with a Kekule structure (alternating single / double bonds) for 3D ball-and-stick: ids are unchanged, aromatic bonds are replaced. */
export function kekule(g) {
  if (!g.bonds.some((b) => b.aromatic)) return g;
  const ab = g.bonds.filter((b) => b.aromatic); const order = new Map();
  const adj = new Map(); for (const b of ab) { (adj.get(b.a) ?? adj.set(b.a, []).get(b.a)).push(b); (adj.get(b.b) ?? adj.set(b.b, []).get(b.b)).push(b); }
  const seen = new Set();
  for (const b0 of ab) { if (seen.has(b0.id)) continue; // walk the ring from this bond
    let cur = b0; let at = b0.b; let k = 0; const ring = []; while (cur && !seen.has(cur.id)) { seen.add(cur.id); ring.push(cur); const nx = (adj.get(at) ?? []).find((x) => x.id !== cur.id); at = nx ? (nx.a === at ? nx.b : nx.a) : at; cur = nx; }
    ring.forEach((b, i) => order.set(b.id, i % 2 === 0 ? 2 : 1)); k += ring.length; void k; }
  return { ...g, bonds: g.bonds.map((b) => (b.aromatic ? { ...b, order: order.get(b.id) ?? 1, aromatic: false, kekule: true } : b)) };
}
export const heavyCount = (g, el) => g.atoms.filter((a) => a.el === el).length;
export const carbonCount = (g) => heavyCount(g, "C");
export { AROMATIC_ORDER, removeAtom };
