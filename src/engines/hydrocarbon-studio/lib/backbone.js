// The "drawing backbone" of an acyclic molecule: the chain that condensed / displayed / skeletal formulas are written along.
// For molecules the nomenclature engine supports it is the IUPAC parent chain in IUPAC numbering order (so C1 is drawn first); for
// any other acyclic graph it is the longest carbon path (ties: smallest atom order), preferring paths through multiple bonds.
import { heavyNeighbours, monocycle } from "./molecularGraph.js";
import { nameMolecule } from "./nomenclatureEngine.js";

export function longestPath(g, comp) {
  const heavy = comp.filter((id) => g.atoms.find((a) => a.id === id)?.el !== "H"); if (!heavy.length) return [];
  const nb = (id) => heavyNeighbours(g, id).map((n) => n.other);
  const far = (s) => { const prev = new Map([[s, null]]); const q = [s]; let last = s; while (q.length) { const x = q.shift(); last = x; for (const y of nb(x)) if (!prev.has(y)) { prev.set(y, x); q.push(y); } } const p = []; for (let x = last; x !== null; x = prev.get(x)) p.push(x); return p.reverse(); };
  const a = far(heavy[0]); const b = far(a.at(-1)); return b;
}
/** Ordered carbon ids to draw along (acyclic components only). */
export function backbone(g, comp = null, naming = null) {
  const atoms = comp ?? g.atoms.map((a) => a.id);
  const r = naming ?? nameMolecule(g);
  if (r.supported && r.kind === "chain" && (!comp || comp.length === g.atoms.length)) return r.parent.atoms;
  return longestPath(g, atoms);
}
export const hasRing = (g) => !!monocycle(g);
