// STRUCTURAL EDITOR: real changes of connectivity on the molecular graph (never a relabelling).  Every function is pure: it returns
// { ok: true, graph, message } or { ok: false, message } and a rejected edit leaves the molecule untouched.
//   cutBond      remove a single bond -> an INCOMPLETE intermediate (two open bonds); the UI marks it as not a finished molecule
//   connect      join two atoms (an atom that has no free valence gives up one hydrogen); with "smart hydrogens" the remaining open bonds are capped with H,
//                so "move a group" = cut + connect keeps the molecular formula
//   setOrder     single <-> double <-> triple; hydrogens are removed / added so valences stay full (the formula then changes and the UI says so)
// One ring at most (3..6 members) because that is what the geometry builder can lay out in 3D.
import { addAtom, addBond, bondBetween, hydrogensOn, removeAtom, removeBond, ringCount, setBondOrder, getAtom, neighbours, monocycle } from "../../hydrocarbon-studio/lib/molecularGraph.js";
import { remaining } from "./valence.js";

const isH = (g, id) => getAtom(g, id)?.el === "H";
const fail = (message) => ({ ok: false, message });
export function capOpen(g) { let out = g; for (const a of g.atoms) { if (a.el === "H") continue; const need = remaining(out, a.id); for (let i = 0; i < need; i += 1) { const h = addAtom(out, "H"); out = addBond(h.graph, a.id, h.id, 1).graph; } } return out; }
function takeH(g, id, n) { const hs = hydrogensOn(g, id); if (hs.length < n) return null; let out = g; for (const h of hs.slice(0, n)) out = removeAtom(out, h); return out; }
function ringOk(g) { if (ringCount(g) > 1) return "Only one ring at a time is supported in this builder."; if (ringCount(g) === 1) { const r = monocycle(g); if (!r) return "Only one simple ring is supported."; if (r.length < 3 || r.length > 6) return "Rings of three to six atoms are supported."; } return null; }

export function cutBond(g, bondId) {
  const b = g.bonds.find((x) => x.id === bondId); if (!b) return fail("That bond no longer exists.");
  if (isH(g, b.a) || isH(g, b.b)) return fail("Bonds to hydrogen are not cut in this activity: choose a bond between two heavy atoms.");
  if (b.order !== 1) return fail("Only single bonds can be cut. Use the bond-order tool to change a double or triple bond.");
  return { ok: true, graph: removeBond(g, bondId), message: "Bond cut: each end now has an open bond, so this is NOT a finished molecule. Click an open atom, then the atom to attach it to." };
}
export function connect(g, a, b, { smart = true } = {}) {
  if (a === b) return fail("Choose two different atoms."); if (isH(g, a) || isH(g, b)) return fail("Choose heavy atoms (not hydrogen).");
  if (bondBetween(g, a, b)) return fail("Those atoms are already bonded.");
  let out = g;
  for (const id of [a, b]) { if (remaining(out, id) >= 1) continue; const t = takeH(out, id, 1); if (!t) return fail(`${getAtom(g, id).el} has no free bond and no hydrogen to give up.`); out = t; }
  out = addBond(out, a, b, 1).graph; if (smart) out = capOpen(out);
  const why = ringOk(out); if (why) return fail(why);
  return { ok: true, graph: out, message: "Atoms joined." };
}
export function setOrder(g, bondId, order, { smart = true } = {}) {
  const b = g.bonds.find((x) => x.id === bondId); if (!b) return fail("That bond no longer exists."); if (isH(g, b.a) || isH(g, b.b)) return fail("A bond to hydrogen is always single.");
  if (![1, 2, 3].includes(order) || order === b.order) return fail("Choose a different bond order (single, double or triple).");
  const d = order - b.order; let out = g;
  if (d > 0) for (const id of [b.a, b.b]) { const free = remaining(out, id); if (free >= d) continue; const t = takeH(out, id, d - free); if (!t) return fail(`${getAtom(g, id).el} cannot form a ${order === 2 ? "double" : "triple"} bond: it has no spare valency and not enough hydrogens to give up.`); out = t; }
  out = setBondOrder(out, bondId, order); if (smart || d < 0) out = capOpen(out);
  return { ok: true, graph: out, message: `Bond is now ${["", "single", "double", "triple"][order]}; hydrogens were ${d > 0 ? "removed" : "added"} so every valency stays full.` };
}
/** Cycle a bond's order 1 -> 2 -> 3 -> 1 (first allowed). */
export function nextOrder(g, bondId, opts) { const b = g.bonds.find((x) => x.id === bondId); if (!b) return fail("That bond no longer exists."); let last = fail("No other bond order is possible here."); for (let k = 1; k <= 3; k += 1) { const o = ((b.order - 1 + k) % 3) + 1; const r = setOrder(g, bondId, o, opts); if (r.ok) return r; last = r; } return last; }
export const heavyAtoms = (g) => g.atoms.filter((a) => a.el !== "H");
export { neighbours };
