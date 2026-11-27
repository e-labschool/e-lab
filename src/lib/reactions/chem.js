// REUSABLE REACTION-ENGINE CHEMISTRY CORE (pure JS, no React, no three).
// A MOLECULAR SYSTEM is the molecular graph format of Hydrocarbon Studio ({ atoms, bonds, nextAtom, nextBond }) extended with a FORMAL CHARGE per atom
// (`atom.charge`, default 0).  Atom ids are persistent for the whole reaction: the carbon of the substrate is the same carbon in the product.
// Lone pairs are DERIVED from the Lewis rule  nonbonding electrons = valence electrons - bonds - formal charge,  so a species can never carry a lone-pair
// count that disagrees with its charge and connectivity.  Nothing in here knows about SN1 / SN2: other mechanisms can reuse it.
import { neighbours, bondOrderSum } from "../../engines/hydrocarbon-studio/lib/molecularGraph.js";
import { formulaText, formulaUnicode } from "../../engines/isomerism-explorer/lib/formula.js";
import { massOf } from "../../engines/isomerism-explorer/lib/elements.js";

export const VALENCE_ELECTRONS = Object.freeze({ H: 1, C: 4, N: 5, O: 6, F: 7, Cl: 7, Br: 7, I: 7 });
export const chargeOf = (g, id) => g.atoms.find((a) => a.id === id)?.charge ?? 0;
export const atomOf = (g, id) => g.atoms.find((a) => a.id === id);
export const totalCharge = (g) => g.atoms.reduce((s, a) => s + (a.charge ?? 0), 0);
/** Number of lone pairs on an atom (may be fractional / negative for an invalid structure: callers check with `validateAtom`). */
export const lonePairCount = (g, id) => { const a = atomOf(g, id); return (VALENCE_ELECTRONS[a.el] - bondOrderSum(g, id) - (a.charge ?? 0)) / 2; };
/** Lewis validity of one atom: integer non-negative lone pairs and a filled shell (octet; duet for H; the carbocation sextet C+ with three bonds is allowed). */
export function validateAtom(g, id) {
  const a = atomOf(g, id); const lp = lonePairCount(g, id); const bonds = bondOrderSum(g, id);
  if (!Number.isInteger(lp) || lp < 0) return { ok: false, reason: `${a.el} ${id}: ${lp} lone pairs` };
  const shell = 2 * bonds + 2 * lp;
  if (a.el === "H") return shell === 2 || (bonds === 0 && a.charge === 1) ? { ok: true } : { ok: false, reason: `H ${id}: shell ${shell}` };
  if (shell === 8) return { ok: true };
  if (a.el === "C" && a.charge === 1 && bonds === 3 && lp === 0) return { ok: true, sextet: true };
  return { ok: false, reason: `${a.el} ${id}: ${shell} electrons around the atom` };
}
export function validateMolecule(g) { const bad = g.atoms.map((a) => validateAtom(g, a.id)).filter((r) => !r.ok); return { ok: bad.length === 0, problems: bad.map((b) => b.reason) }; }
/** Electron-pair census: every bond order unit and every lone pair is one pair. */
export function pairCount(g) { let n = 0; for (const b of g.bonds) n += b.order; for (const a of g.atoms) n += lonePairCount(g, a.id); return n; }
export const electronCount = (g) => g.atoms.reduce((s, a) => s + VALENCE_ELECTRONS[a.el] - (a.charge ?? 0), 0);
export const elementCounts = (g) => { const c = {}; for (const a of g.atoms) c[a.el] = (c[a.el] ?? 0) + 1; return c; };
/** Conservation of atoms (per element, per atom id), total charge, valence electrons and electron pairs between two states of the same system. */
export function conservation(a, b) {
  const ids = (g) => g.atoms.map((x) => x.id).sort().join(","); const ea = elementCounts(a); const eb = elementCounts(b);
  return { atoms: ids(a) === ids(b) && JSON.stringify(Object.entries(ea).sort()) === JSON.stringify(Object.entries(eb).sort()), charge: totalCharge(a) === totalCharge(b), electrons: electronCount(a) === electronCount(b), pairs: pairCount(a) === pairCount(b),
    elements: ea, charges: [totalCharge(a), totalCharge(b)] };
}
export const conserved = (a, b) => { const c = conservation(a, b); return c.atoms && c.charge && c.electrons && c.pairs; };

/** Immutable edit of a graph: { removeBonds: [[a, b]], addBonds: [[a, b, order]], charge: { id: newCharge }, addCharge: { id: delta }, removeAtoms, addAtoms: [{id, el, charge}] }. */
export function transform(g, ch = {}) {
  let atoms = g.atoms.map((a) => ({ ...a })); let bonds = g.bonds.map((b) => ({ ...b })); let nextBond = g.nextBond;
  for (const x of ch.addAtoms ?? []) atoms.push({ charge: 0, ...x });
  for (const [a, b] of ch.removeBonds ?? []) { const n = bonds.length; bonds = bonds.filter((x) => !((x.a === a && x.b === b) || (x.a === b && x.b === a))); if (bonds.length === n) throw new Error(`no bond ${a}-${b} to remove`); }
  for (const [a, b, order = 1] of ch.addBonds ?? []) { if (bonds.some((x) => (x.a === a && x.b === b) || (x.a === b && x.b === a))) throw new Error(`bond ${a}-${b} exists`); bonds.push({ id: `b${nextBond}`, a, b, order, aromatic: false }); nextBond += 1; }
  for (const [id, c] of Object.entries(ch.charge ?? {})) atoms.find((x) => x.id === id).charge = c;
  for (const [id, d] of Object.entries(ch.addCharge ?? {})) { const at = atoms.find((x) => x.id === id); at.charge = (at.charge ?? 0) + d; }
  for (const id of ch.removeAtoms ?? []) { atoms = atoms.filter((x) => x.id !== id); bonds = bonds.filter((x) => x.a !== id && x.b !== id); }
  return { ...g, atoms, bonds, nextBond };
}
export { formulaText, formulaUnicode, massOf, neighbours, bondOrderSum };
/** Charged formula text such as "OH-" is handled by the species table; this returns the Hill formula of a graph. */
export const hill = formulaText;
export const superscriptCharge = (q) => (q === 0 ? "" : `${Math.abs(q) > 1 ? Math.abs(q) : ""}${q > 0 ? "⁺" : "⁻"}`);
