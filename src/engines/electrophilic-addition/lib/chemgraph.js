// Graph edits for one elementary step (immutable) on top of lib/reactions/chem.js (formal charges, derived lone pairs, conservation).
import { neighbours } from "../../hydrocarbon-studio/lib/molecularGraph.js";
import { validateAtom, conservation, electronCount, pairCount, totalCharge, elementCounts, lonePairCount } from "../../../lib/reactions/chem.js";
export { neighbours, validateAtom, conservation, electronCount, pairCount, totalCharge, elementCounts, lonePairCount };
const sameBond = (x, a, b) => (x.a === a && x.b === b) || (x.a === b && x.b === a);
/** edit = { setOrder: [[a, b, order]], remove: [[a, b]], add: [[a, b, order]], charge: { id: delta } } */
export function editGraph(g, edit) {
  const atoms = g.atoms.map((a) => ({ ...a })); let bonds = g.bonds.map((b) => ({ ...b })); let next = g.nextBond ?? 100000;
  for (const [a, b, o] of edit.setOrder ?? []) { const x = bonds.find((y) => sameBond(y, a, b)); if (!x) throw new Error(`no bond ${a}-${b}`); x.order = o; }
  for (const [a, b] of edit.remove ?? []) { const n = bonds.length; bonds = bonds.filter((y) => !sameBond(y, a, b)); if (bonds.length === n) throw new Error(`no bond ${a}-${b} to remove`); }
  for (const [a, b, o = 1] of edit.add ?? []) { if (bonds.some((y) => sameBond(y, a, b))) throw new Error(`bond ${a}-${b} exists`); bonds.push({ id: `e${next}`, a, b, order: o, aromatic: false }); next += 1; }
  for (const [id, d] of Object.entries(edit.charge ?? {})) { const at = atoms.find((x) => x.id === id); at.charge = (at.charge ?? 0) + d; }
  return { ...g, atoms, bonds, nextBond: next };
}
export const subgraphOf = (g, ids) => { const s = new Set(ids); return { atoms: g.atoms.filter((a) => s.has(a.id)), bonds: g.bonds.filter((b) => s.has(b.a) && s.has(b.b)), nextAtom: 1, nextBond: g.nextBond ?? 1 }; };
export const validateAtoms = (g, ids) => { const bad = ids.map((id) => validateAtom(g, id)).filter((r) => !r.ok); return { ok: !bad.length, problems: bad.map((b) => b.reason) }; };
/** Conservation of atoms (ids and elements), charge, valence electrons and electron pairs between two states of the same atoms. */
export function conservedStep(a, b) { const c = conservation(a, b); return { ...c, all: c.atoms && c.charge && c.electrons && c.pairs }; }
