// Valency rules for neutral closed-shell hydrocarbons.  C needs a total bond order of 4, H of 1.  Three distinct outcomes:
//   VALID            completed supported hydrocarbon (one connected molecule, every valence satisfied)
//   INCOMPLETE       unsatisfied valences or disconnected fragments (a normal state while building in Manual mode)
//   INVALID OPERATION an attempted edit that would break the rules (canBond below: the molecule itself is never left over-bonded)
// "Graph-valid" is NOT "stable / experimentally known" -- the UI says so (see HydrocarbonStudio docs).
import { valenceOf } from "./elements.js";
import { bondOrderSum, components, countElement, elementOf, getAtom, bondBetween } from "./molecularGraph.js";

export const MAX_CARBONS = 20; // tested construction limit (see docs/HYDROCARBON_STUDIO.md "Limits")
export const MAX_ATOMS = MAX_CARBONS * 3 + 2; // C20H42 = 62 atoms is the largest saturated molecule within the limit

export const remainingValency = (g, id) => valenceOf(elementOf(g, id)) - bondOrderSum(g, id);

/** Can a NEW bond of `order` join atoms a and b?  Returns { ok, reason }. */
export function canBond(g, a, b, order = 1) {
  if (a === b) return { ok: false, reason: "An atom cannot bond to itself." };
  const A = getAtom(g, a); const B = getAtom(g, b); if (!A || !B) return { ok: false, reason: "That atom no longer exists." };
  if (![1, 2, 3].includes(order)) return { ok: false, reason: "Only single, double and triple bonds are supported." };
  if (bondBetween(g, a, b)) return { ok: false, reason: "These two atoms are already bonded. To change the bond, select it and choose single, double or triple." };
  if (A.el === "H" && B.el === "H") return { ok: false, reason: "Two hydrogen atoms would form H₂, which is not a hydrocarbon." };
  if ((A.el === "H" || B.el === "H") && order > 1) return { ok: false, reason: "Hydrogen can form only one bond, so it cannot take part in a double or triple bond." };
  for (const x of [A, B]) {
    const rem = remainingValency(g, x.id);
    if (rem < order) return { ok: false, reason: x.el === "H" ? "This hydrogen already has its one bond." : rem <= 0 ? "This carbon has no remaining valency for another bond." : `This carbon has only ${rem} valency unit${rem === 1 ? "" : "s"} left, but a ${order === 2 ? "double" : "triple"} bond needs ${order}.` };
  }
  return { ok: true };
}

/** Could an EXISTING bond change to `order`? (checks the extra valency at both atoms) */
export function canSetOrder(g, bondId, order) {
  const bond = g.bonds.find((x) => x.id === bondId); if (!bond) return { ok: false, reason: "That bond no longer exists." };
  if (bond.aromatic) return { ok: false, reason: "Aromatic ring bonds are part of the benzene template. Delete the ring to change it." };
  const A = getAtom(g, bond.a); const B = getAtom(g, bond.b);
  if (A.el === "H" || B.el === "H") return { ok: false, reason: "A bond to hydrogen is always a single bond." };
  if (order === bond.order) return { ok: false, reason: `This bond is already ${["", "single", "double", "triple"][order]}.` };
  const extra = order - bond.order;
  if (extra > 0) for (const x of [A, B]) if (remainingValency(g, x.id) < extra) return { ok: false, reason: "no-valency", atom: x.id, need: extra - remainingValency(g, x.id) };
  return { ok: true };
}

/** Whole-molecule status. */
export function validateMolecule(g) {
  const carbons = countElement(g, "C");
  if (!g.atoms.length) return { status: "empty", complete: false, issues: [], message: "Empty workspace.", fragments: 0 };
  const issues = [];
  for (const a of g.atoms) {
    const rem = remainingValency(g, a.id);
    if (rem > 0) issues.push({ kind: "unsatisfied", atom: a.id, remaining: rem });
    else if (rem < 0) issues.push({ kind: "overbonded", atom: a.id, remaining: rem });
  }
  const comps = components(g);
  const hOnly = carbons === 0;
  if (comps.length > 1) issues.push({ kind: "disconnected", fragments: comps.length });
  if (hOnly) issues.push({ kind: "no-carbon" });
  if (carbons > MAX_CARBONS) issues.push({ kind: "too-large" });
  const unsat = issues.filter((i) => i.kind === "unsatisfied");
  let message;
  if (issues.some((i) => i.kind === "overbonded")) message = "Some atom has more bonds than its valency allows.";
  else if (hOnly) message = "A hydrocarbon needs at least one carbon atom.";
  else if (unsat.length) message = `Incomplete: ${unsat.length} atom${unsat.length === 1 ? " has" : "s have"} unfilled valency (open bonds).`;
  else if (comps.length > 1) message = `Incomplete: the workspace holds ${comps.length} separate fragments, not one molecule.`;
  else message = "Valid hydrocarbon: every atom has its full set of bonds.";
  const complete = !issues.length;
  return { status: complete ? "valid" : "incomplete", complete, issues, message, fragments: comps.length };
}
