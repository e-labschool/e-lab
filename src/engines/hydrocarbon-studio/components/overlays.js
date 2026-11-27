// Naming overlays: which atoms / bonds are the parent chain (blue), substituents (orange), the multiple bond (purple) and the
// carbon numbering.  Pure data derived from the nomenclature result; the molecule itself is never recoloured.
import { neighbours, elementOf } from "../lib/molecularGraph.js";

export const OVERLAY_COLOURS = Object.freeze({ parent: "#2563eb", parentSoft: "#bfdbfe", sub: "#f97316", subSoft: "#fed7aa", multi: "#8b5cf6", multiSoft: "#ddd6fe", select: "#3b82f6", selectSoft: "#bfdbfe", added: "#14b8a6", addedSoft: "#99f6e4" });

/** @param naming result of nameMolecule()   @param show { parent, subs, multi, numbering }   @param flip show the alternative numbering direction */
export function buildOverlay(graph, naming, show, flip = false) {
  const empty = { parentAtoms: new Set(), parentBonds: new Set(), subAtoms: new Set(), subBonds: new Set(), multiBonds: new Set(), numbering: null, active: false };
  if (!naming?.supported) return empty;
  const o = { ...empty, parentAtoms: new Set(), parentBonds: new Set(), subAtoms: new Set(), subBonds: new Set(), multiBonds: new Set() };
  const chain = naming.parent.atoms; const inChain = new Set(chain);
  if (show.parent) {
    for (const id of chain) o.parentAtoms.add(id);
    chain.forEach((id, i) => { const nx = chain[(i + 1) % chain.length]; if (naming.parent.ring || i < chain.length - 1) { const b = neighbours(graph, id).find((n) => n.other === nx)?.bond; if (b) o.parentBonds.add(b.id); } });
  }
  if (show.subs) for (const s of naming.substituents) {
    const set = new Set(s.atoms); for (const id of s.atoms) o.subAtoms.add(id);
    for (const id of [...s.atoms, s.attachAtom]) for (const n of neighbours(graph, id)) { if (elementOf(graph, n.other) === "H") continue; if ((set.has(id) && set.has(n.other)) || (id === s.attachAtom && n.other === s.rootAtom)) o.subBonds.add(n.bond.id); }
  }
  if (show.multi && naming.multi) o.multiBonds.add(naming.multi.bondId);
  if (show.numbering) {
    let order = chain;
    if (flip && naming.numbering.alternative?.order) order = naming.numbering.alternative.order; else if (flip && naming.parent.ring) order = naming.numbering.alternative?.order ?? chain;
    o.numbering = new Map(order.map((id, i) => [id, i + 1]));
  }
  void inChain;
  o.active = !!(show.parent || show.subs || show.multi || show.numbering);
  return o;
}
export const EMPTY_OVERLAY = Object.freeze({ parentAtoms: new Set(), parentBonds: new Set(), subAtoms: new Set(), subBonds: new Set(), multiBonds: new Set(), numbering: null, active: false });
/** Carbon that an atom belongs to (a hydrogen belongs to the carbon it is bonded to). */
export function carbonOf(graph, id) { if (elementOf(graph, id) !== "H") return id; return neighbours(graph, id)[0]?.other ?? id; }
