// BOND-LEVEL ANIMATION SCENES (pure data, no React).  A transition (lib/transition.js) moves the same atoms from "before" to "after"; this module says where the ELECTRONS of the bonds that
// change are at every moment t, so the stage can draw dots on those bonds and arrows showing where they go.  Only the bonds that are involved are described.
//
//   addition, one growth step (a monomer joins the growing end of a chain)
//     "pair"     SIMPLIFIED CONSTRUCTION MODEL: the two pi electrons of the C=C (two dots on the bond) move to the new C–C sigma bond to the chain end.  Full-headed arrow (an electron PAIR moves).
//     "radical"  the free-radical chain-growth step: the chain end carbon carries one unpaired electron.  It and ONE pi electron pair up in the new sigma bond (half-headed "fishhook" arrow,
//                one electron each); the other pi electron stays on the far carbon, which becomes the new radical chain end.  Three single electrons in, three out.
//   addition, the first join of two free monomers: one pi electron of each C=C pairs up in the new bond between the monomers; the other pi electron of each pairs with the electron of an end group.
//   condensation (net transformation): the bond pair of C–OH (or C–Cl) goes to the leaving group, which takes the H of the nucleophile (O–H / Cl–H forms); the bond pair of X–H (X = O or N)
//     becomes the new C–X bond (ester / amide).  Two pairs in, two pairs out, and the small molecule (H2O or HCl) leaves.
//
// Everything is derived from the transition (atom ids, interpolated coordinates), so positions follow the atoms.  Conservation is checked in the tests: the number of electrons on the
// tokens at t = 0 equals the number at t = 1, and the bond-electron ledger of the whole before / after graphs balances (with end groups counted as one electron each).
import { T1, T2, smooth } from "./transition.js";
import { PORT } from "./chem.js";

const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
const lerp3 = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
/** 0 until the reacting atoms start to move, then 0..1 over the transition region, then 1. */
export const progress = (t) => (t <= T1 ? 0 : t >= T2 ? 1 : smooth((t - T1) / (T2 - T1)));
export const phaseOf = (t) => (t < T1 ? "approach" : t < T2 ? "transition" : "product");

/** Sum over every bond of 2 x order = the number of electrons held in bonds (aromatic bonds count 1.5 each, the same before and after). */
export const bondElectrons = (g) => g.bonds.reduce((s, b) => s + 2 * b.order, 0);
/** Atoms that are END GROUPS (H caps or open ports) of a graph. */
export const endGroupAtoms = (g) => g.atoms.filter((a) => a.cap).map((a) => a.id);
const key = (a, b) => (a < b ? `${a}|${b}` : `${b}|${a}`);
/** Which bonds are made / broken / changed in order between two graphs of the same atoms (atoms that exist only in `after` are new).  Electrons are 2 per bond order unit. */
export function bondChanges(before, after) {
  const B = new Map(before.bonds.map((b) => [key(b.a, b.b), b])); const A = new Map(after.bonds.map((b) => [key(b.a, b.b), b])); const out = { broken: [], formed: [], lowered: [], raised: [] };
  for (const [k, b] of B) { const x = A.get(k); if (!x) out.broken.push({ a: b.a, b: b.b, order: b.order }); else if (x.order < b.order) out.lowered.push({ a: b.a, b: b.b, from: b.order, to: x.order }); else if (x.order > b.order) out.raised.push({ a: b.a, b: b.b, from: b.order, to: x.order }); }
  for (const [k, b] of A) if (!B.has(k)) out.formed.push({ a: b.a, b: b.b, order: b.order });
  return out;
}
/** Electrons released by breaking / lowering bonds and electrons taken up by forming / raising bonds.  `balance` is formed - released: 0 when every electron is accounted for by bonds alone;
 *  it equals one electron per NEW end-group atom when end groups appear (they bring their own electron). */
export function electronBalance(before, after) {
  const c = bondChanges(before, after); const released = 2 * (c.broken.reduce((s, x) => s + x.order, 0) + c.lowered.reduce((s, x) => s + (x.from - x.to), 0)); const taken = 2 * (c.formed.reduce((s, x) => s + x.order, 0) + c.raised.reduce((s, x) => s + (x.to - x.from), 0));
  const had = new Set(before.atoms.map((a) => a.id)); const newEnd = after.atoms.filter((a) => a.cap && !had.has(a.id)).length;
  return { released, taken, newEndGroups: newEnd, balance: taken - released, ok: taken - released === newEnd, changes: c };
}
/** Electrons on the tokens of a scene (a pair counts 2, a single 1). */
export const sceneElectrons = (scene) => scene.dots.reduce((s, d) => s + d.n, 0);

const dot = (id, n, p, along, extra = {}) => ({ id, n, p, along, off: 0, lift: 0, ...extra });
const arrow = (id, kind, from, to, extra = {}) => ({ id, kind, from, to, ...extra });

/** Scene of one addition step at time t.  tr = additionTransition(...).transition or additionDimerTransition(...).transition.  radical: show the free-radical electron picture. */
export function additionScene(tr, t, { radical = false } = {}) {
  const f = tr.frameAt(t); const I = tr.info; const C = (id) => f.coords[id]; const w = progress(t); const phase = f.phase; const out = { phase, kind: I.kind, model: I.kind === "dimer" ? "single" : radical ? "radical" : "pair", dots: [], arrows: [], labels: [], hideAtoms: [] };
  if (I.kind === "dimer") {
    const link = mid(C(I.link[0]), C(I.link[1]));
    I.cc.forEach((ccId, i) => { void ccId; const tail = I.tails[i]; const head = I.heads[i]; const pi = mid(C(tail), C(head)); const capBond = I.caps[i]; const cap = mid(C(capBond[0]), C(capBond[1])); const toLink = i === 0; const dst = toLink ? link : link;
      out.dots.push(dot(`d${i}a`, 1, lerp3(pi, dst, w), [C(tail), C(head)], { off: -1 })); out.dots.push(dot(`d${i}b`, 1, lerp3(pi, cap, w), [C(tail), C(head)], { off: 1 }));
      if (w < 1) { out.arrows.push(arrow(`f${i}a`, "fishhook", pi, dst, { side: i ? -1 : 1 })); out.arrows.push(arrow(`f${i}b`, "fishhook", pi, cap, { side: i ? 1 : -1 })); } });
    if (t < T1 + 0.1) out.labels.push({ id: "pi", p: mid(C(I.heads[0]), C(I.tails[1])), text: "two π bonds", tone: "pi" });
    if (t >= T2 - 0.02) out.labels.push({ id: "new", p: link, text: "new σ bond", tone: "new" });
    return out;
  }
  const pi = mid(C(I.tail), C(I.head)); const dest = mid(C(I.oldHead), C(I.newStart)); const alongPi = [C(I.tail), C(I.head)];
  if (!radical) {
    out.dots.push(dot("pair", 2, lerp3(pi, dest, w), alongPi));
    if (w < 1) out.arrows.push(arrow("a1", "pair", pi, dest, { side: 1 }));
    if (t < T1 + 0.12) out.labels.push({ id: "pi", p: pi, text: "π bond: 2 electrons", tone: "pi" });
    if (t >= T2 - 0.02) out.labels.push({ id: "new", p: dest, text: "new σ bond", tone: "new" });
    return out;
  }
  // radical mechanism: the end group of the model chain is not drawn at the growing end (a real chain end is a radical, not an H)
  out.hideAtoms.push(I.cap);
  out.dots.push(dot("rad", 1, lerp3(C(I.oldHead), dest, w), [C(I.oldHead), C(I.newStart)], { off: -1, lift: w < 1 ? 22 * (1 - w) : 0 }));
  out.dots.push(dot("pi1", 1, lerp3(pi, dest, w), alongPi, { off: 1 }));
  out.dots.push(dot("pi2", 1, lerp3(pi, C(I.newEnd), w), alongPi, { off: 0, lift: 22 * w }));
  if (w < 1) { out.arrows.push(arrow("h1", "fishhook", C(I.oldHead), dest, { side: -1 })); out.arrows.push(arrow("h2", "fishhook", pi, C(I.newEnd), { side: 1 })); }
  if (t < T1 + 0.12) out.labels.push({ id: "rad", p: C(I.oldHead), text: "growing end: radical •", tone: "pi", lift: 44 });
  if (t >= T2 - 0.02) { out.labels.push({ id: "new", p: dest, text: "new σ bond", tone: "new" }); out.labels.push({ id: "newrad", p: C(I.newEnd), text: "new radical •", tone: "pi", lift: 44 }); }
  return out;
}

/** Scene of one condensation step at time t (transition = condensationTransition(...).transition). */
export function condensationScene(tr, t) {
  const f = tr.frameAt(t); const I = tr.info; const C = (id) => f.coords[id]; const w = progress(t);
  const out = { phase: f.phase, kind: "condensation", model: "pair", dots: [], arrows: [], labels: [], hideAtoms: [] };
  const src1 = mid(C(I.acyl), C(I.leaving)); const dst1 = mid(C(I.leaving), C(I.hx)); const src2 = mid(C(I.nuc), C(I.hx)); const dst2 = mid(C(I.acyl), C(I.nuc));
  out.dots.push(dot("p1", 2, lerp3(src1, dst1, w), [C(I.acyl), C(I.leaving)])); out.dots.push(dot("p2", 2, lerp3(src2, dst2, w), [C(I.nuc), C(I.hx)]));
  if (w < 1) { out.arrows.push(arrow("c1", "pair", src1, dst1, { side: 1 })); out.arrows.push(arrow("c2", "pair", src2, dst2, { side: -1 })); }
  if (t >= T2 - 0.02) { out.labels.push({ id: "new", p: dst2, text: I.rule === "ester" ? "new ester bond" : "new amide bond", tone: "new" });
    const sm = I.small.map((id) => C(id)); const c = [0, 1, 2].map((k) => sm.reduce((s, p) => s + p[k], 0) / sm.length); out.labels.push({ id: "small", p: c, text: I.byproduct === "water" ? "H₂O leaves" : "HCl leaves", tone: "leave", lift: 34 }); }
  return out;
}

/** One caption for the big text above the stage: what is happening in this phase, in one or two short sentences. */
export function captionOf(scene, t) {
  const ph = phaseOf(t);
  if (scene.kind === "condensation") return ({ approach: "The two reactive groups meet. Two bonds will break (amber): C–O of the –OH (or C–Cl) and X–H of the other molecule.", transition: "Each bond pair moves: one pair joins the leaving group to the H (a small molecule forms), the other becomes the new C–X bond.", product: "A new ester or amide bond has formed and the small molecule has left. Atoms in = atoms out." })[ph];
  if (scene.kind === "dimer") return ({ approach: "Two monomers meet. Each has a C=C: one σ bond and one π bond (two electrons).", transition: "One π electron from each monomer pairs up in the new bond between them. The other π electron of each pairs with an end group.", product: "Two units joined: both C=C bonds are now C–C and the carbons are tetrahedral. The σ bonds stayed." })[ph];
  if (scene.model === "radical") return ({ approach: "Free-radical growth: the chain end carries one unpaired electron (•). The monomer's C=C has two π electrons.", transition: "The • and one π electron pair up in the new C–C σ bond (half arrow = one electron). The other π electron stays on the far carbon.", product: "The chain is one unit longer and the new end is a radical again. C=C became C–C: planar sp² → tetrahedral sp³." })[ph];
  return ({ approach: "The monomer's C=C is one σ bond plus one π bond. The π bond holds two electrons (two dots).", transition: "The two π electrons move to make a new C–C σ bond to the chain end. The original σ bond stays.", product: "C=C has become C–C: the carbons are tetrahedral (sp³) and the chain is one unit longer." })[ph];
}
export const MODEL_NOTE = {
  pair: "Simplified construction model: the π pair makes the new bond. Real polymerisation starts from an initiator: switch on the radical mechanism to see it.",
  radical: "Radical mechanism (one step of the chain). The initiator is not shown; the end group of the model chain is hidden at the growing end.",
  single: "Simplified model: electrons are counted one at a time because each π bond gives one to each new bond.",
  condensation: "Net transformation: shows which bonds break and form, not every intermediate step of the real mechanism.",
};
export const noteFor = (scene) => (scene.kind === "condensation" ? MODEL_NOTE.condensation : MODEL_NOTE[scene.model]);
export { PORT };
