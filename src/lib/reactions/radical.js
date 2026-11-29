// RADICAL-AWARE EXTENSION of the reusable reaction-engine chemistry core (pure JS, no React, no three).  chem.js treats every species as closed shell: lone
// pairs are DERIVED from  valence electrons - bonds - charge.  Here an atom may also carry UNPAIRED electrons (`atom.rad`, 0 | 1 | 2), and the Lewis rule becomes
//   nonbonding electrons = valence electrons - bond order sum - formal charge        (these are lone-pair electrons + unpaired electrons)
//   lone pairs           = (nonbonding electrons - rad) / 2                          (must be a non-negative integer)
// so a radical is NEVER "a closed-shell molecule with a decorative dot": CH3 with three bonds and rad = 1 is valid, CH3 with rad = 0 is not.
// Elementary steps are described by the bonds they break and make; the single-electron accounting (which electron goes where) and the electron-pushing
// arrows (fishhook for one electron, full-headed for a pair) are DERIVED from the step, never typed in per example.
import { neighbours, bondOrderSum } from "../../engines/hydrocarbon-studio/lib/molecularGraph.js";
import { VALENCE_ELECTRONS, atomOf, elementCounts, totalCharge } from "./chem.js";

export const radOf = (g, id) => atomOf(g, id)?.rad ?? 0;
export const radicalCount = (g) => g.atoms.reduce((s, a) => s + (a.rad ?? 0), 0);
export const lonePairsR = (g, id) => { const a = atomOf(g, id); return (VALENCE_ELECTRONS[a.el] - bondOrderSum(g, id) - (a.charge ?? 0) - (a.rad ?? 0)) / 2; };
/** Lewis validity of one atom (octet, duet for H, the sextet of a carbocation, the 7-electron shell of a one-electron radical). */
export function validateAtomR(g, id) {
  const a = atomOf(g, id); const lp = lonePairsR(g, id); const bonds = bondOrderSum(g, id); const rad = a.rad ?? 0; const q = a.charge ?? 0;
  if (!Number.isInteger(lp) || lp < 0) return { ok: false, reason: `${a.el} ${id}: ${lp} lone pairs` };
  const shell = 2 * bonds + 2 * lp + rad;
  if (a.el === "H") { if (shell === 2) return { ok: true }; if (bonds === 0 && q === 1 && rad === 0) return { ok: true, proton: true }; if (bonds === 0 && q === 0 && rad === 1) return { ok: true, atom: true }; return { ok: false, reason: `H ${id}: shell ${shell}` }; }
  if (rad === 0 && shell === 8) return { ok: true };
  if (rad === 1 && shell === 7) return { ok: true, radical: true };
  if (a.el === "C" && q === 1 && rad === 0 && bonds === 3 && lp === 0) return { ok: true, sextet: true };
  return { ok: false, reason: `${a.el} ${id}: ${shell} electrons around the atom (rad ${rad}, charge ${q})` };
}
export function validateMoleculeR(g) { const bad = g.atoms.map((a) => validateAtomR(g, a.id)).filter((r) => !r.ok); return { ok: bad.length === 0, problems: bad.map((b) => b.reason) }; }
/** Electron census.  bonding + lone-pair + unpaired electrons always add up to the valence electrons minus the net charge. */
export function electronAccount(g) {
  let bonding = 0; let lone = 0; let unpaired = 0; for (const b of g.bonds) bonding += 2 * b.order; for (const a of g.atoms) { lone += 2 * lonePairsR(g, a.id); unpaired += a.rad ?? 0; }
  const total = g.atoms.reduce((s, a) => s + VALENCE_ELECTRONS[a.el] - (a.charge ?? 0), 0);
  return { bonding, lone, unpaired, total, consistent: bonding + lone + unpaired === total };
}
/** Conservation between two states of the same system: atoms (ids + elements), charge and valence electrons.  `radicals` is the change in radical count. */
export function conservationR(a, b) {
  const ids = (g) => g.atoms.map((x) => x.id).sort().join(","); const ea = elementCounts(a); const eb = elementCounts(b); const ta = electronAccount(a).total; const tb = electronAccount(b).total;
  return { atoms: ids(a) === ids(b) && JSON.stringify(Object.entries(ea).sort()) === JSON.stringify(Object.entries(eb).sort()), charge: totalCharge(a) === totalCharge(b), electrons: ta === tb, radicals: radicalCount(b) - radicalCount(a), electronTotals: [ta, tb] };
}
export const conservedR = (a, b) => { const c = conservationR(a, b); return c.atoms && c.charge && c.electrons; };

const hasBond = (g, a, b) => g.bonds.some((x) => (x.a === a && x.b === b) || (x.a === b && x.b === a));
/**
 * Apply ONE elementary step to a graph (immutable).  step = { breaking: [{ a, b, mode: "homolytic" | "heterolytic", to? }], forming: [[a, b]] }
 *   homolytic: the bonding pair splits, ONE electron to each atom (each atom gains one unpaired electron).
 *   heterolytic: BOTH electrons go to `to` (it gains a unit of negative charge and a lone pair); the other atom gains a unit of positive charge.
 *   forming: a new single bond; each atom must have an unpaired electron available (its own, or one just released by a homolytic break) and uses one.
 * Throws when the step is not electron-consistent.
 */
export function applyElementary(g, step) {
  const atoms = g.atoms.map((a) => ({ ...a, charge: a.charge ?? 0, rad: a.rad ?? 0 })); let bonds = g.bonds.map((b) => ({ ...b })); let nextBond = g.nextBond ?? bonds.length + 1000; const at = (id) => atoms.find((a) => a.id === id);
  for (const br of step.breaking ?? []) {
    if (!hasBond(g, br.a, br.b)) throw new Error(`no bond ${br.a}-${br.b} to break`);
    const b = bonds.find((x) => (x.a === br.a && x.b === br.b) || (x.a === br.b && x.b === br.a)); if (b.order !== 1) throw new Error("only single bonds are broken in this model");
    bonds = bonds.filter((x) => x !== b);
    if ((br.mode ?? "homolytic") === "homolytic") { at(br.a).rad += 1; at(br.b).rad += 1; } else { const other = br.to === br.a ? br.b : br.a; if (br.to !== br.a && br.to !== br.b) throw new Error("heterolytic fission needs a recipient atom of the pair"); at(br.to).charge -= 1; at(other).charge += 1; }
  }
  for (const [a, b] of step.forming ?? []) {
    if (hasBond({ bonds }, a, b)) throw new Error(`bond ${a}-${b} already exists`); if (at(a).rad < 1 || at(b).rad < 1) throw new Error(`cannot form ${a}-${b}: each atom needs an unpaired electron`);
    at(a).rad -= 1; at(b).rad -= 1; bonds.push({ id: `b${nextBond}`, a, b, order: 1, aromatic: false }); nextBond += 1;
  }
  return { ...g, atoms, bonds, nextBond };
}

/**
 * The electron movements of an elementary step, derived from it.  Each movement:
 *   { kind: "fishhook" | "full", electrons: 1 | 2, from: { type: "bond", a, b } | { type: "radical", atom }, to: { type: "bond", a, b } (a bond being formed) | { type: "atom", atom }, text }
 * Rules (single-electron accounting): every NEW bond end takes the electron released by a broken bond it belongs to, otherwise its own unpaired electron;
 * every other released electron stays on its atom (that atom becomes a radical).  A heterolytic break is ONE full-headed arrow from the bond to `to`.
 */
export function electronMoves(g, step) {
  const moves = []; const el = (id) => atomOf(g, id)?.el ?? id; const broken = step.breaking ?? []; const used = new Set();
  for (const br of broken) if ((br.mode ?? "homolytic") === "heterolytic") { moves.push({ kind: "full", electrons: 2, from: { type: "bond", a: br.a, b: br.b }, to: { type: "atom", atom: br.to }, text: `both bonding electrons go to ${el(br.to)}` }); used.add(`${br.a}|${br.b}`); }
  for (const [a, b] of step.forming ?? []) for (const end of [a, b]) {
    const br = broken.find((x) => (x.mode ?? "homolytic") === "homolytic" && (x.a === end || x.b === end));
    if (br) { used.add(`${br.a}|${br.b}|${end}`); moves.push({ kind: "fishhook", electrons: 1, from: { type: "bond", a: br.a, b: br.b }, to: { type: "bond", a, b }, end, text: `one electron of the ${el(br.a)}–${el(br.b)} bond goes to the new ${el(a)}–${el(b)} bond` }); }
    else moves.push({ kind: "fishhook", electrons: 1, from: { type: "radical", atom: end }, to: { type: "bond", a, b }, end, text: `the unpaired electron on ${el(end)} goes to the new ${el(a)}–${el(b)} bond` });
  }
  for (const br of broken) if ((br.mode ?? "homolytic") === "homolytic") for (const end of [br.a, br.b]) if (!used.has(`${br.a}|${br.b}|${end}`)) moves.push({ kind: "fishhook", electrons: 1, from: { type: "bond", a: br.a, b: br.b }, to: { type: "atom", atom: end }, end, text: `one electron of the ${el(br.a)}–${el(br.b)} bond stays on ${el(end)} (it becomes a radical)` });
  return moves;
}
export const radicalSites = (g) => g.atoms.filter((a) => (a.rad ?? 0) > 0).map((a) => a.id);
export { neighbours, bondOrderSum };
