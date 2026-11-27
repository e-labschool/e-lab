// Curly-arrow model (spec 18, 19).  An arrow = { from, to } with
//   from: { type: "lp", atom }  (a lone pair on an atom)  |  { type: "bond", a, b }  (a bonding pair)
//   to:   { type: "atom", atom } (becomes a new bond to / a lone pair on that atom)  |  { type: "bond", a, b }
// Expected arrows are derived from the elementary step's graphs, never typed in per example.  Validation checks the electron-pushing rules against the START
// graph of the step: the tail must hold electrons, the head must point to an atom/bond that can receive them, and the result must be the step's real product.
import { lonePairCount } from "../../../lib/reactions/chem.js";

const bondExists = (g, a, b) => g.bonds.some((x) => (x.a === a && x.b === b) || (x.a === b && x.b === a));
export const sameEnd = (p, q) => p.type === q.type && (p.type === "bond" ? ([p.a, p.b].sort().join() === [q.a, q.b].sort().join()) : (p.atom ?? p.a) === (q.atom ?? q.a));

/** The arrows that describe elementary step k, in the order they are described.  Each has a short text. */
export function expectedArrows(sys, path, k) {
  const s = path.steps[k]; if (!s) return [];
  const el = (id) => sys.states[k].atoms.find((a) => a.id === id)?.el ?? id;
  if (s.kind === "sn2") return [
    { id: "lp-to-C", from: { type: "lp", atom: sys.Nu }, to: { type: "atom", atom: sys.C }, text: `a lone pair on ${el(sys.Nu)} forms the new bond to carbon` },
    { id: "bond-to-X", from: { type: "bond", a: sys.C, b: sys.X }, to: { type: "atom", atom: sys.X }, text: `the C–${el(sys.X)} bonding pair leaves with ${el(sys.X)}` }];
  if (s.kind === "ionise") return [{ id: "bond-to-X", from: { type: "bond", a: sys.C, b: sys.X }, to: { type: "atom", atom: sys.X }, text: `the C–${el(sys.X)} bonding pair goes to ${el(sys.X)}: heterolytic fission` }];
  if (s.kind === "capture") return [{ id: "lp-to-C", from: { type: "lp", atom: sys.Nu }, to: { type: "atom", atom: sys.C }, text: `a lone pair on ${el(sys.Nu)} fills the empty p orbital on carbon` }];
  if (s.kind === "proton") return [
    { id: "lp-to-H", from: { type: "lp", atom: s.base }, to: { type: "atom", atom: s.hydrogen }, text: `a lone pair on the base takes the hydrogen` },
    { id: "bond-to-donor", from: { type: "bond", a: s.donor, b: s.hydrogen }, to: { type: "atom", atom: s.donor }, text: `the ${el(s.donor)}–H bonding pair stays on ${el(s.donor)}` }];
  return [];
}

/** Validate ONE drawn arrow for step k.  Returns { ok, matched: id | null, message }.  Messages explain the rule that was broken. */
export function validateArrow(sys, path, k, arrow) {
  const g = sys.states[k]; const exp = expectedArrows(sys, path, k); const { from, to } = arrow; const label = (id) => `${g.atoms.find((a) => a.id === id)?.el ?? id}`;
  if (!from || !to) return { ok: false, matched: null, message: "An arrow needs a tail and a head." };
  // tail rules
  if (from.type === "lp") { const n = lonePairCount(g, from.atom); if (!g.atoms.some((a) => a.id === from.atom)) return { ok: false, matched: null, message: "That atom is not part of the reacting species here." }; if (n < 1) return { ok: false, matched: null, message: `${label(from.atom)} has no lone pair at this point, so an arrow cannot start there. Arrows start from electrons: a lone pair or a bond.` }; }
  else if (from.type === "bond") { if (!bondExists(g, from.a, from.b)) return { ok: false, matched: null, message: "There is no such bond at this point, so an arrow cannot start there." }; }
  else return { ok: false, matched: null, message: "An arrow starts from a lone pair or a bond, not from an atom." };
  // reversed arrow: the head sits on a electron-rich source while the tail is on the electron-poor carbon
  if (to.type === "atom" && from.type === "bond" && to.atom === sys.C && (from.a === sys.C || from.b === sys.C)) return { ok: false, matched: null, message: "The pair of a bond moves towards the more electronegative atom that takes it, not towards carbon." };
  const hit = exp.find((e) => sameEnd(e.from, from) && sameEnd(e.to, to));
  if (hit) return { ok: true, matched: hit.id, message: `Correct: ${hit.text}.` };
  // head rules
  if (to.type === "atom" && g.atoms.find((a) => a.id === to.atom)?.charge < 0 && sys.nuc.charge < 0 && to.atom !== sys.X) return { ok: false, matched: null, message: "An arrow points towards an electron-poor atom or to the atom that takes the electrons. That atom is already electron-rich." };
  if (from.type === "lp" && exp.some((e) => e.from.type === "lp") && !exp.some((e) => sameEnd(e.from, from))) return { ok: false, matched: null, message: "That lone pair is not the one that reacts in this step. Think about which atom is the nucleophile." };
  return { ok: false, matched: null, message: "That arrow does not describe this step. Ask: which electrons move, and where do they end up?" };
}

/** Whole answer: { complete, missing: [ids], wrong: n } for the arrows a learner drew. */
export function validateSet(sys, path, k, drawn) {
  const exp = expectedArrows(sys, path, k); const hit = new Set(); let wrong = 0; for (const a of drawn) { const v = validateArrow(sys, path, k, a); if (v.ok) hit.add(v.matched); else wrong += 1; }
  return { complete: exp.every((e) => hit.has(e.id)) && wrong === 0, missing: exp.filter((e) => !hit.has(e.id)).map((e) => e.id), wrong, expected: exp.length };
}
