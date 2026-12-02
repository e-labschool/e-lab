// THE ELEMENTARY STEPS of electrophilic addition (pure JS).  Each step is described ONCE here and used by the 3D engine, the 2D mechanism drawer and the tests:
//   protonation   alkene + H-X or H3O+      pi bond -> new C-H bond, H-D bond -> D (heterolytic), the other carbon becomes the carbocation teaching intermediate
//   halonium      alkene + X2 (Br2, Cl2)    pi bond + a lone pair of the near halogen -> BRIDGED halonium ion; X-X breaks heterolytically; the far halogen leaves as X-
//   capture       carbocation + X- or H2O   a lone pair of the nucleophile forms the bond on the face it comes from (H2O gives the PROTONATED alcohol: it is not neutral yet)
//   opening       halonium + X-             backside (ANTI) attack on one bridge carbon; its C-X(bridge) bond breaks; the ring opens
//   transfer      protonated alcohol + H2O  proton transfer: the base takes H+, giving the alcohol and H3O+ (the acid catalyst is regenerated)
// A step is {kind, roles}.  roleOf / pairInfo decide what a pair of species can do; approachTest says whether the geometry is a valid approach; makePlan builds the graph edit, the
// curly arrows, the partial bonds and the MORPH (lib/morph.js) whose end geometry uses the new constraints (completeTetra).  The 3D scene only evaluates plans.
import { neighbours, editGraph, subgraphOf, validateAtoms, conservedStep } from "./chemgraph.js";
import { ringCore } from "../../hydrocarbon-studio/lib/molecularGraph.js";
import { buildMorph } from "./morph.js";
import { add, sub, scale, norm, len, dot, cross, completeTetra, alkenePlane, trigonalNormal, mid, angleBetween, bl, DEG } from "./geom.js";
import { qFromTo, qRotate } from "../../isomerism-explorer/lib/vec.js";
import { doubleBond } from "./species.js";

const HAL = ["Cl", "Br", "I"]; const elOf = (g, id) => g.atoms.find((a) => a.id === id).el; const chOf = (g, id) => g.atoms.find((a) => a.id === id).charge ?? 0;
const nbIds = (g, id) => neighbours(g, id).map((n) => n.other); const unit = (X, a, b) => norm(sub(X[b], X[a]));

// ---- what is this species? --------------------------------------------------------------------------------------------------------------------------------
export function roleOf(g, ids) {
  const sg = subgraphOf(g, ids); const els = {}; for (const a of sg.atoms) els[a.el] = (els[a.el] ?? 0) + 1; const q = sg.atoms.reduce((s, a) => s + (a.charge ?? 0), 0); const n = sg.atoms.length;
  if (n === 1) { const a = sg.atoms[0]; return HAL.includes(a.el) && q === -1 ? { type: "halide", X: a.el, atom: a.id, ids } : { type: "other", ids }; }
  if (n === 3 && els.O === 1 && els.H === 2 && q === 0) return { type: "water", O: sg.atoms.find((a) => a.el === "O").id, ids };
  if (n === 4 && els.O === 1 && els.H === 3 && q === 1) { const O = sg.atoms.find((a) => a.el === "O").id; return { type: "hydronium", O, Hs: nbIds(sg, O), ids }; }
  if (n === 2 && els.H === 1 && q === 0) { const X = sg.atoms.find((a) => HAL.includes(a.el)); if (X) return { type: "HX", H: sg.atoms.find((a) => a.el === "H").id, X: X.id, el: X.el, ids }; }
  if (n === 2 && q === 0 && els.Cl === 2) return { type: "X2", atoms: sg.atoms.map((a) => a.id), el: "Cl", ids };
  if (n === 2 && q === 0 && els.Br === 2) return { type: "X2", atoms: sg.atoms.map((a) => a.id), el: "Br", ids };
  const db = doubleBond(sg); if (db && q === 0) return { type: "alkene", Ca: db.Ca, Cb: db.Cb, ids };
  const cat = sg.atoms.find((a) => a.el === "C" && a.charge === 1 && nbIds(sg, a.id).length === 3); if (cat && q === 1) return { type: "cation", C: cat.id, ids };
  const hal = sg.atoms.find((a) => HAL.includes(a.el) && a.charge === 1 && nbIds(sg, a.id).length === 2 && nbIds(sg, a.id).every((o) => elOf(sg, o) === "C")); if (hal && q === 1) { const [c1, c2] = nbIds(sg, hal.id); return { type: "halonium", X: hal.id, el: hal.el, C1: c1, C2: c2, ids }; }
  const ox = sg.atoms.find((a) => a.el === "O" && a.charge === 1 && nbIds(sg, a.id).length === 3); if (ox && q === 1) { const nb = nbIds(sg, ox.id); const C = nb.find((o) => elOf(sg, o) === "C"); const Hs = nb.filter((o) => elOf(sg, o) === "H"); if (C && Hs.length === 2) return { type: "oxonium", O: ox.id, C, Hs, ids }; }
  return { type: "other", ids };
}
const NAME = { alkene: "an alkene", HX: "a hydrogen halide", hydronium: "H₃O⁺", water: "water", halide: "a halide ion", X2: "a halogen molecule", cation: "a carbocation", halonium: "a halonium ion", oxonium: "a protonated alcohol", other: "this species" };
/** What a pair of species can do: { kind, sub, reagent } or { unsupported: true, reason }. */
export function pairInfo(g, idsA, idsB) {
  const a = roleOf(g, idsA); const b = roleOf(g, idsB); const pair = (x, y, t1, t2) => (x.type === t1 && y.type === t2 ? [x, y] : y.type === t1 && x.type === t2 ? [y, x] : null);
  let m;
  if ((m = pair(a, b, "alkene", "HX")) || (m = pair(a, b, "alkene", "hydronium"))) return { kind: "protonation", sub: m[0], reagent: m[1] };
  if ((m = pair(a, b, "alkene", "X2"))) return { kind: "halonium", sub: m[0], reagent: m[1] };
  if ((m = pair(a, b, "cation", "halide")) || (m = pair(a, b, "cation", "water"))) return { kind: "capture", sub: m[0], reagent: m[1] };
  if ((m = pair(a, b, "halonium", "halide"))) return { kind: "opening", sub: m[0], reagent: m[1] };
  if ((m = pair(a, b, "oxonium", "water"))) return { kind: "transfer", sub: m[0], reagent: m[1] };
  const t = [a.type, b.type].sort().join("+"); const has = (x) => a.type === x || b.type === x; let reason;
  if (has("other") && !(has("water") && false)) reason = "This species is an addition product (or has no π bond, no positive centre to attack): nothing in this simulation reacts with it.";
  else if (has("alkene") && has("water")) reason = "Water alone is not electrophilic enough to attack the π bond: the acid catalyst H₃O⁺ is what starts hydration.";
  else if (has("alkene") && has("halide")) reason = "A halide ion is a nucleophile, and the π bond is electron-rich too: they repel. Electrophilic addition starts with an electrophile (H–X, X₂, H₃O⁺).";
  else if (has("alkene")) reason = "Two electron-rich or unrelated species: no electrophile is present to attack the π bond.";
  else if (has("halonium") && has("water")) reason = "Water attacking a halonium ion gives a bromohydrin (bromine water). That route is not built here: see the bromine-water note under More information.";
  else if (has("hydronium") && has("water")) reason = "H₃O⁺ and water swap protons all the time, with no net change.";
  else if (has("HX") && has("water")) reason = "H–X first transfers its proton to water (HX + H₂O → H₃O⁺ + X⁻). That acid–base step is not modelled: use H₃O⁺ as the acid.";
  else if (has("cation") && !has("halide") && !has("water")) reason = "A carbocation reacts with a nucleophile (a halide ion or water) in this simulation.";
  else if (has("halide") && has("water")) reason = "No reaction: a halide ion and water do not combine.";
  else reason = `No reaction between ${NAME[a.type]} and ${NAME[b.type]} is modelled here.`;
  void t; return { unsupported: true, reason, roles: [a.type, b.type] };
}

// ---- candidate steps of a supported pair and the approach test -------------------------------------------------------------------------------------------------
/** Every way the pair could react: protonation at Ca or Cb with each acidic H; bridging halogen choice; attacked bridge carbon; acidic H. */
export function specsFor(info) {
  const { kind, sub: s, reagent: r } = info; const out = [];
  if (kind === "protonation") { const Hs = r.type === "HX" ? [[r.H, r.X]] : r.Hs.map((h) => [h, r.O]); for (const [Ca, Cb] of [[s.Ca, s.Cb], [s.Cb, s.Ca]]) for (const [H, D] of Hs) out.push({ kind, Ca, Cb, H, D }); }
  else if (kind === "halonium") { for (const [Ca, Cb] of [[s.Ca, s.Cb], [s.Cb, s.Ca]]) for (const [Xn, Xf] of [[r.atoms[0], r.atoms[1]], [r.atoms[1], r.atoms[0]]]) out.push({ kind, Ca, Cb, Xn, Xf }); }
  else if (kind === "capture") out.push({ kind, C: s.C, Nu: r.type === "halide" ? r.atom : r.O, NuRole: r.type });
  else if (kind === "opening") { for (const [Catt, Co] of [[s.C1, s.C2], [s.C2, s.C1]]) out.push({ kind, Catt, Co, Xb: s.X, Nu: r.atom }); }
  else if (kind === "transfer") for (const H of s.Hs) out.push({ kind, Do: s.O, H, Oa: r.O });
  return out;
}
export const BULK = { maxEngage: { protonation: 3.2, halonium: 3.6, capture: 3.4, opening: 3.4, transfer: 3.0 }, cone: 50 };
/** { ok, d, hint } for one candidate spec at the coordinates X (world). */
export function approachTest(spec, g, X) {
  const k = spec.kind; const lim = BULK.maxEngage[k];
  if (k === "protonation") { const { n } = alkenePlane(g, X, spec.Ca, spec.Cb); const r = sub(X[spec.H], X[spec.Ca]); const d = len(r); const ang = Math.min(angleBetween(r, n), angleBetween(r, scale(n, -1))); const axis = angleBetween(sub(X[spec.Ca], X[spec.H]), sub(X[spec.H], X[spec.D]));
    if (d > 4.4) return { ok: false, d }; if (axis > 55) return { ok: false, d, hint: "Hydrogen first: the δ+ hydrogen is the electrophile, so the H end must point at the π bond." };
    if (ang > BULK.cone) return { ok: false, d, hint: "Come in from above or below the plane of the alkene: the π electron density is there, not at the side." };
    return d <= lim && d >= 1.6 ? { ok: true, d } : { ok: false, d, hint: d > lim ? "Closer to the π bond: the hydrogen has to be within about 3 Å of a carbon." : undefined }; }
  if (k === "halonium") { const { n } = alkenePlane(g, X, spec.Ca, spec.Cb); const M = mid(X[spec.Ca], X[spec.Cb]); const r = sub(X[spec.Xn], M); const d = len(r); const ang = Math.min(angleBetween(r, n), angleBetween(r, scale(n, -1))); const axis = angleBetween(r, sub(X[spec.Xf], X[spec.Xn]));
    const dc = len(sub(X[spec.Xn], X[spec.Ca])); const dcb = len(sub(X[spec.Xn], X[spec.Cb])); if (dc > dcb + 1e-6) return { ok: false, d, near: false };
    if (d > 4.6) return { ok: false, d }; if (axis > 60) return { ok: false, d, hint: "One halogen atom first: the Br–Br axis must point at the middle of the C=C bond." }; if (ang > BULK.cone) return { ok: false, d, hint: "Come in over the middle of the C=C bond, from above or below the plane of the alkene." };
    return d <= lim ? { ok: true, d } : { ok: false, d, hint: "Closer: the nearer halogen has to be within about 3.5 Å of the middle of the C=C bond." }; }
  if (k === "capture") { const n = trigonalNormal(g, X, spec.C); const r = sub(X[spec.Nu], X[spec.C]); const d = len(r); const ang = Math.min(angleBetween(r, n), angleBetween(r, scale(n, -1)));
    if (d > 4.4) return { ok: false, d }; if (ang > BULK.cone) return { ok: false, d, hint: "Attack the empty p orbital: come in from above or below the plane of the three groups, not from the side." };
    if (spec.NuRole === "water") { const hs = nbIds(g, spec.Nu).filter((o) => elOf(g, o) === "H"); const mh = scale(hs.reduce((m, h) => add(m, unit(X, spec.Nu, h)), [0, 0, 0]), 1 / (hs.length || 1)); if (dot(norm(mh), norm(sub(X[spec.C], X[spec.Nu]))) > 0.35) return { ok: false, d, hint: "Water attacks with a lone pair on oxygen: turn the molecule so its hydrogens point away from the carbocation." }; }
    return d <= lim ? { ok: true, d } : { ok: false, d, hint: "Closer to the positive carbon: within about 3.4 Å." }; }
  if (k === "opening") { const back = unit(X, spec.Xb, spec.Catt); const r = sub(X[spec.Nu], X[spec.Catt]); const d = len(r); const ang = angleBetween(r, back); const front = angleBetween(r, scale(back, -1));
    if (d > 4.4) return { ok: false, d, near: true }; if (front < 70) return { ok: false, d, hint: "That face is shielded by the bridging halogen. The halide has to attack from the opposite side of the ring: this is why addition is ANTI." };
    if (ang > 45) return { ok: false, d, hint: "Attack a bridge carbon from directly opposite the bridging halogen (backside)." }; return d <= lim ? { ok: true, d } : { ok: false, d, hint: "Closer to the bridge carbon: within about 3.4 Å." }; }
  if (k === "transfer") { const r = sub(X[spec.Oa], X[spec.H]); const d = len(r); const axis = angleBetween(sub(X[spec.H], X[spec.Do]), r); if (d > 4) return { ok: false, d }; if (axis > 45) return { ok: false, d, hint: "Bring the oxygen of water in line with the O–H bond that will give up its proton." }; return d <= lim ? { ok: true, d } : { ok: false, d, hint: "Closer to the acidic hydrogen." }; }
  return { ok: false, d: 99 };
}

// ---- face directions and ideal approach poses (also the tap / keyboard alternative to dragging) -------------------------------------------------------------------
export function faceDir(spec, g, X) {
  if (spec.kind === "protonation") { const { n } = alkenePlane(g, X, spec.Ca, spec.Cb); return scale(n, Math.sign(dot(n, sub(X[spec.H], X[spec.Ca]))) || 1); }
  if (spec.kind === "halonium") { const { n } = alkenePlane(g, X, spec.Ca, spec.Cb); return scale(n, Math.sign(dot(n, sub(X[spec.Xn], mid(X[spec.Ca], X[spec.Cb])))) || 1); }
  if (spec.kind === "capture") { const n = trigonalNormal(g, X, spec.C); return scale(n, Math.sign(dot(n, sub(X[spec.Nu], X[spec.C]))) || 1); }
  if (spec.kind === "opening") return unit(X, spec.Xb, spec.Catt);
  return unit(X, spec.Do, spec.H);
}
/** Rigid transform { q, t, about } of the MOVER body that puts it at the start of the approach (distance `dist`, default a comfortable engaged start) on face `dir` (default: the face it is on). */
export function idealApproach(spec, g, X, moverIds, { dir = null, dist = null } = {}) {
  const k = spec.kind; const d = dir ?? faceDir(spec, g, X); const c = scale(moverIds.reduce((m, id) => add(m, X[id]), [0, 0, 0]), 1 / moverIds.length); let q; let target; let probe;
  if (k === "protonation") { q = qFromTo(unit(X, spec.D, spec.H), scale(d, -1)); probe = spec.H; target = add(X[spec.Ca], scale(d, dist ?? 2.9)); }
  else if (k === "halonium") { q = qFromTo(unit(X, spec.Xn, spec.Xf), d); probe = spec.Xn; target = add(mid(X[spec.Ca], X[spec.Cb]), scale(d, dist ?? 3.1)); }
  else if (k === "capture") { const hs = nbIds(g, spec.Nu).filter((o) => elOf(g, o) === "H"); q = hs.length ? qFromTo(norm(hs.reduce((m, h) => add(m, unit(X, spec.Nu, h)), [0, 0, 0])), d) : [0, 0, 0, 1]; probe = spec.Nu; target = add(X[spec.C], scale(d, dist ?? 3.1)); }
  else if (k === "opening") { q = [0, 0, 0, 1]; probe = spec.Nu; target = add(X[spec.Catt], scale(d, dist ?? 3.1)); }
  else { const hs = nbIds(g, spec.Oa).filter((o) => elOf(g, o) === "H"); const u = unit(X, spec.Do, spec.H); q = hs.length ? qFromTo(norm(hs.reduce((m, h) => add(m, unit(X, spec.Oa, h)), [0, 0, 0])), u) : [0, 0, 0, 1]; probe = spec.Oa; target = add(X[spec.H], scale(u, dist ?? 2.5)); }
  const moved = (id) => add(c, qRotate(q, sub(X[id], c))); const t = sub(target, moved(probe)); return { q, about: c, t, apply: (id) => add(moved(id), t), face: d };
}

// ---- plans ----------------------------------------------------------------------------------------------------------------------------------------------------
const LCC1 = 1.52; const LCC_HAL = 1.50; const SEP = { HX: 2.9, O: 2.6, X: 3.3 };
const cLen = (X, el, charged) => (el === "O" ? (charged ? bl("C", "O+") : bl("C", "O")) : bl("C", el));
function ringNeighbours(g, ids, c) { const core = ringCore(subgraphOf(g, ids)); return core.has(c) ? nbIds(g, c).filter((o) => core.has(o) && elOf(g, o) === "C") : []; }
/** Build the plan of a step: the product graph, arrows, the bond schedule and the morph.  g: scene graph, X: world coordinates of its atoms. */
export function makePlan(spec, g, X, ids) {
  const k = spec.kind; const W = { move: [0, 0.7], reshape: [0.3, 1], leave: [0.35, 1] }; const bondWin = { formed: [0.3, 0.8], broken: [0.45, 1], pi: [0.3, 0.9] };
  let edit; let arrows; let partials; let root; let rules = {}; let windows = {}; let parents = {}; let extraEdges = []; let probe; let title; let tsWin = [0.42, 0.58];
  const el = (id) => elOf(g, id); const d = faceDir(spec, g, X);
  if (k === "protonation") {
    const { Ca, Cb, H, D } = spec; const ring = ringNeighbours(g, ids, Ca); const core0 = ringCore(subgraphOf(g, ids)); const inRing = core0.has(Ca) && core0.has(Cb);
    edit = { setOrder: [[Ca, Cb, 1]], remove: [[H, D]], add: [[Ca, H, 1]], charge: { [D]: -1, [Cb]: 1 } };
    arrows = [{ id: "a1", from: { type: "bond", a: Ca, b: Cb }, to: { type: "bond", a: Ca, b: H }, text: "the π bond electrons form the new C–H bond" }, { id: "a2", from: { type: "bond", a: H, b: D }, to: { type: "atom", atom: D }, text: `the H–${el(D)} bonding pair goes to ${el(D)}` }];
    partials = [{ atom: Cb, sign: "+" }, { atom: D, sign: "−" }]; root = Ca; extraEdges = [[Ca, H]]; title = "Protonation of the alkene";
    const sNb = nbIds(g, Ca).filter((o) => o !== Cb && o !== H); const sNbFree = sNb.filter((o) => !ring.includes(o)); const fixedRing = ring.filter((o) => o !== Cb);
    rules[Ca] = ({ v0 }) => { const ub = unit(X, Ca, Cb); const fixed = [ub, ...fixedRing.map((o) => unit(X, Ca, o))]; const groups = [...sNbFree.map((o) => ({ id: o, v0: norm(v0[o]) })), { id: H, v0: norm(v0[H]) }];
      const dirs = completeTetra(fixed, groups, { id: H, dir: d }); const out = { [H]: scale(dirs[H], bl("C", "H")) }; for (const o of sNbFree) out[o] = scale(dirs[o], len(v0[o])); if (!inRing) out[Cb] = scale(ub, LCC1); return out; };
    rules[H] = ({ X1 }) => ({ [D]: scale(norm(sub(X1[H], X1[Ca])), el(D) === "O" ? SEP.O : SEP.HX) });
    windows = { [H]: W.move, [Cb]: W.reshape, [D]: W.leave, ...Object.fromEntries(sNbFree.map((o) => [o, W.reshape])) }; probe = H;
  } else if (k === "halonium") {
    const { Ca, Cb, Xn, Xf } = spec; const core = ringCore(subgraphOf(g, ids)); const inRing = core.has(Ca) && core.has(Cb); const ringA = ringNeighbours(g, ids, Ca).filter((o) => o !== Cb); const ringB = ringNeighbours(g, ids, Cb).filter((o) => o !== Ca); const Xel = el(Xn);
    edit = { setOrder: [[Ca, Cb, 1]], remove: [[Xn, Xf]], add: [[Xn, Ca, 1], [Xn, Cb, 1]], charge: { [Xn]: 1, [Xf]: -1 } };
    arrows = [{ id: "a1", from: { type: "bond", a: Ca, b: Cb }, to: { type: "bond", a: Ca, b: Xn }, text: `the π bond electrons form a C–${Xel} bond to the nearer ${Xel}` }, { id: "a2", from: { type: "bond", a: Xn, b: Xf }, to: { type: "atom", atom: Xf }, text: `the ${Xel}–${Xel} bonding pair goes to the far ${Xel}` }, { id: "a3", from: { type: "lp", atom: Xn }, to: { type: "bond", a: Cb, b: Xn }, text: `a lone pair on ${Xel} forms the second C–${Xel} bond: the bridge` }];
    partials = [{ atom: Xn, sign: "+" }, { atom: Xf, sign: "−" }]; root = Ca; extraEdges = [[Ca, Xn], [Cb, Xn]]; title = "Formation of the bridged halonium ion";
    const subsA = nbIds(g, Ca).filter((o) => o !== Cb && !ringA.includes(o) && o !== Xn); const subsB = nbIds(g, Cb).filter((o) => o !== Ca && !ringB.includes(o) && o !== Xn); const Lx = bl("C", Xel);
    rules[Ca] = ({ v0 }) => { const ub = unit(X, Ca, Cb); const lcc = inRing ? len(v0[Cb]) : LCC_HAL; const vb = scale(ub, lcc); const M1 = scale(vb, 0.5); const h = Math.sqrt(Math.max(0.25, Lx * Lx - (lcc / 2) ** 2)); const vx = add(M1, scale(d, h));
      const fixed = [ub, norm(vx), ...ringA.map((o) => unit(X, Ca, o))]; const dirs = completeTetra(fixed, subsA.map((o) => ({ id: o, v0: norm(v0[o]) }))); const out = { [Cb]: vb, [Xn]: vx }; for (const o of subsA) out[o] = scale(dirs[o], len(v0[o])); return out; };
    rules[Cb] = ({ X1, v0 }) => { const fixed = [norm(sub(X1[Ca], X1[Cb])), norm(sub(X1[Xn], X1[Cb])), ...ringB.map((o) => unit(X, Cb, o))]; const dirs = completeTetra(fixed, subsB.map((o) => ({ id: o, v0: norm(v0[o]) }))); const out = {}; for (const o of subsB) out[o] = scale(dirs[o], len(v0[o])); return out; };
    rules[Xn] = ({ v0 }) => { const axis = unit(X, Ca, Cb); const t = norm(cross(axis, d)); const e = norm(add(scale(d, Math.cos(35 * DEG)), scale(t, Math.sin(35 * DEG)))); void v0; return { [Xf]: scale(e, SEP.X) }; };
    windows = { [Xn]: W.move, [Cb]: W.reshape, [Xf]: W.leave, ...Object.fromEntries([...subsA, ...subsB].map((o) => [o, W.reshape])) }; probe = Xn;
  } else if (k === "capture") {
    const { C, Nu } = spec; const Xel = el(Nu); const ring = ringNeighbours(g, ids, C); const free = nbIds(g, C).filter((o) => !ring.includes(o)); const nuH = nbIds(g, Nu).filter((o) => el(o) === "H"); const oxy = Xel === "O"; const L = cLen(X, Xel, oxy);
    edit = { add: [[C, Nu, 1]], charge: { [C]: -1, [Nu]: 1 } };
    arrows = [{ id: "a1", from: { type: "lp", atom: Nu }, to: { type: "bond", a: C, b: Nu }, text: `a lone pair on ${Xel} forms the new C–${Xel} bond` }]; partials = [{ atom: C, sign: "+" }]; root = C; extraEdges = [[C, Nu]]; title = oxy ? "Water attacks the carbocation" : "Halide attacks the carbocation";
    rules[C] = ({ v0 }) => { const fixed = ring.map((o) => unit(X, C, o)); const groups = [...free.map((o) => ({ id: o, v0: norm(v0[o]) })), { id: Nu, v0: norm(v0[Nu]) }]; const dirs = completeTetra(fixed, groups, { id: Nu, dir: d }); const out = { [Nu]: scale(dirs[Nu], L) }; for (const o of free) out[o] = scale(dirs[o], len(v0[o])); return out; };
    if (nuH.length) rules[Nu] = ({ v1, v0 }) => { const w = norm(scale(v1[Nu], -1)); const dirs = completeTetra([w], nuH.map((o) => ({ id: o, v0: norm(v0[o]) }))); return Object.fromEntries(nuH.map((o) => [o, scale(dirs[o], len(v0[o]))])); };
    windows = { [Nu]: W.move, ...Object.fromEntries(free.map((o) => [o, W.reshape])) }; probe = Nu;
  } else if (k === "opening") {
    const { Catt, Co, Xb, Nu } = spec; const Xel = el(Xb); const ringAtt = ringNeighbours(g, ids, Catt).filter((o) => o !== Co); const ringCo = ringNeighbours(g, ids, Co).filter((o) => o !== Catt); const L = bl("C", el(Nu));
    edit = { remove: [[Catt, Xb]], add: [[Catt, Nu, 1]], charge: { [Xb]: -1, [Nu]: 1 } }; parents = { [Xb]: Co }; const back = unit(X, Xb, Catt);
    arrows = [{ id: "a1", from: { type: "lp", atom: Nu }, to: { type: "bond", a: Catt, b: Nu }, text: `a lone pair of ${el(Nu)}⁻ forms the new C–${el(Nu)} bond, from the side OPPOSITE the bridge` }, { id: "a2", from: { type: "bond", a: Catt, b: Xb }, to: { type: "atom", atom: Xb }, text: `the C–${Xel} bond to the bridge breaks; its pair stays on ${Xel}, which is no longer positive` }];
    partials = [{ atom: Xb, sign: "+" }]; root = Catt; extraEdges = [[Catt, Nu]]; title = "Backside attack opens the bridge (anti addition)";
    const subsAtt = nbIds(g, Catt).filter((o) => o !== Co && o !== Xb && !ringAtt.includes(o)); const subsCo = nbIds(g, Co).filter((o) => o !== Catt && o !== Xb && !ringCo.includes(o));
    rules[Catt] = ({ v0 }) => { const fixed = [unit(X, Catt, Co), back, ...ringAtt.map((o) => unit(X, Catt, o))]; const dirs = completeTetra(fixed, subsAtt.map((o) => ({ id: o, v0: norm(v0[o]) }))); const out = { [Nu]: scale(back, L) }; for (const o of subsAtt) out[o] = scale(dirs[o], len(v0[o])); return out; };
    rules[Co] = ({ X1, v0 }) => { const groups = [{ id: Xb, v0: norm(v0[Xb]) }, ...subsCo.map((o) => ({ id: o, v0: norm(v0[o]) }))]; const fixed = [norm(sub(X1[Catt], X1[Co])), ...ringCo.map((o) => unit(X, Co, o))]; const dirs = completeTetra(fixed, groups); const out = {}; for (const gg of groups) out[gg.id] = scale(dirs[gg.id], gg.id === Xb ? bl("C", Xel) : len(v0[gg.id])); return out; };
    windows = { [Nu]: W.move, [Xb]: W.reshape, ...Object.fromEntries([...subsAtt, ...subsCo].map((o) => [o, W.reshape])) }; probe = Nu; bondWin.broken = [0.4, 1];
  } else if (k === "transfer") {
    const { Do, H, Oa } = spec; const u = unit(X, Do, Oa); const oaH = nbIds(g, Oa).filter((o) => el(o) === "H");
    edit = { remove: [[Do, H]], add: [[Oa, H, 1]], charge: { [Do]: -1, [Oa]: 1 } };
    arrows = [{ id: "a1", from: { type: "lp", atom: Oa }, to: { type: "bond", a: Oa, b: H }, text: "a lone pair on the water oxygen forms the new O–H bond" }, { id: "a2", from: { type: "bond", a: Do, b: H }, to: { type: "atom", atom: Do }, text: "the O–H bonding pair stays on the alcohol oxygen: it is neutral again" }];
    partials = [{ atom: Oa, sign: "+" }]; root = Do; extraEdges = [[Do, H], [H, Oa]]; title = "Deprotonation: the acid catalyst is regenerated"; parents = { [Oa]: H };
    rules[Do] = () => ({ [H]: scale(u, 1.77) }); rules[H] = () => ({ [Oa]: scale(u, 0.98) });
    rules[Oa] = ({ v1, v0 }) => { const w = norm(scale(v1[Oa], -1)); const dirs = completeTetra([w], oaH.map((o) => ({ id: o, v0: norm(v0[o]) }))); return Object.fromEntries(oaH.map((o) => [o, scale(dirs[o], 0.98)])); };
    windows = { [H]: [0.15, 0.7], [Oa]: [0, 0.8] }; probe = Oa; bondWin.formed = [0.3, 0.8]; bondWin.broken = [0.45, 1];
  }
  const product = editGraph(g, edit); const atoms = ids; const sub0 = subgraphOf(g, atoms); const sub1 = subgraphOf(product, atoms);
  const edges = [...sub0.bonds.map((b) => [b.a, b.b]), ...extraEdges];
  const morph = buildMorph({ edges, root, X0: X, parents, rules, windows, dflt: [0, 1] });
  const bonds = bondSchedule(g, product, atoms, bondWin);
  return { ...spec, atoms, root, edit, product, arrows, partials, morph, bonds, probe, title, tsWin, validity: validateAtoms(product, atoms), conserved: conservedStep(sub0, sub1), ring: ringCore(sub0).size > 0 };
}
/** Bond table of a plan: every bond of the reactants and the products with its schedule: { a, b, from, to, w } (order before / after, window of the change). */
function bondSchedule(g0, g1, ids, bw) {
  const set = new Set(ids); const key = (b) => (b.a < b.b ? `${b.a}|${b.b}` : `${b.b}|${b.a}`); const m = new Map();
  for (const b of g0.bonds) if (set.has(b.a) && set.has(b.b)) m.set(key(b), { a: b.a, b: b.b, from: b.order, to: 0 });
  for (const b of g1.bonds) if (set.has(b.a) && set.has(b.b)) { const e = m.get(key(b)); if (e) e.to = b.order; else m.set(key(b), { a: b.a, b: b.b, from: 0, to: b.order }); }
  return [...m.values()].map((e) => ({ ...e, w: e.from === e.to ? null : e.from === 0 ? bw.formed : e.to === 0 ? bw.broken : bw.pi }));
}
export { elOf, nbIds };
