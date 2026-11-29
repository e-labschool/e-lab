// ELEMENTARY-STEP PATHWAYS (data-driven).  ONE generic machine builds a "reaction complex" for every supported step and evaluates it from the single reaction
// coordinate xi:
//   * the reacting atoms lie on one AXIS (unit vector e, a chain of SITES: [C, T, Y] for atom transfer, [A, B] for recombination and bond fission);
//   * the separations of consecutive sites are smooth monotone functions of xi (lib/pchip) -- no atom is interpolated linearly;
//   * a carbon centre's three retained groups only change their POLAR angle from the axis (tetrahedral <-> planar), rigidly, keeping atom identity (lib/geom);
//   * xi < 0 is the APPROACH: the free pose (position, orientation, sideways offset) is blended continuously into the axis arrangement, so dragging a molecule into
//     a reaction never teleports anything.  `xiEngage` is the value of xi that reproduces the current free pose exactly.
// The graph changes (applyElementary) only when xi reaches 1; before that every atom keeps the reactant connectivity and the changing bonds are PARTIAL.
// All separations of the "transition state" are idealised educational numbers (data/chemdata.js), not computed geometries.
import { pchip, smoothstep, clamp } from "../../../lib/reactions/pchip.js";
import { applyElementary, electronMoves } from "../../../lib/reactions/radical.js";
import { neighbours, components } from "../../hydrocarbon-studio/lib/molecularGraph.js";
import { qFromTo, qSlerp, qRotate, qAxisAngle, qMul, add, sub, scale, norm, len, dot, cross } from "../../isomerism-explorer/lib/vec.js";
import { groupsAt, reshape, polarAngles, radicalAxis, angleBetween, TETRA, DEG } from "./geom.js";
import { bondLength, isHalogen, TS_MODEL, KAPPA, XI_MIN } from "../data/chemdata.js";

export const CONE_DEG = 40; // half-angle of the approach cone
const IDQ = [0, 0, 0, 1];
const atomOf = (g, id) => g.atoms.find((a) => a.id === id);
const nbIds = (g, id) => neighbours(g, id).map((n) => n.other);
const isXrad = (g, id) => { const a = atomOf(g, id); return isHalogen(a.el) && (a.rad ?? 0) === 1 && nbIds(g, id).length === 0; };
const isX2 = (g, id) => { const a = atomOf(g, id); if (!isHalogen(a.el) || (a.rad ?? 0) !== 0) return null; const n = nbIds(g, id); if (n.length !== 1) return null; const o = atomOf(g, n[0]); return o.el === a.el && nbIds(g, n[0]).length === 1 ? n[0] : null; };
const isCrad = (g, id) => { const a = atomOf(g, id); return a.el === "C" && (a.rad ?? 0) === 1 && nbIds(g, id).length === 3; };
const hostC = (g, id) => { const a = atomOf(g, id); if (a.el !== "H") return null; const n = nbIds(g, id); return n.length === 1 && atomOf(g, n[0]).el === "C" ? n[0] : null; };
const compOf = (g, id) => components(g).find((c) => c.includes(id)) ?? [id];
const closedShell = (g, id) => compOf(g, id).every((i) => (atomOf(g, i).rad ?? 0) === 0); // hydrogen is abstracted from a molecule, never from another radical
/** A supported substrate: acyclic, only C, H, Cl, Br (alkanes and their chloro / bromo derivatives). */
export function supportedSubstrate(g, id) { const ids = compOf(g, id); const els = ids.map((i) => atomOf(g, i).el); if (!els.every((e) => ["C", "H", "Cl", "Br"].includes(e))) return false; const set = new Set(ids); const nb = g.bonds.filter((b) => set.has(b.a) && set.has(b.b)).length; return nb === ids.length - 1; }

/** Which elementary step (if any) joins the reactive atoms a and b?  { kind, ... } or { unsupported: true, reason }. Symmetric in a / b. */
export function classify(g, a, b) {
  const A = atomOf(g, a); const B = atomOf(g, b);
  for (const [p, q] of [[a, b], [b, a]]) {
    if (isXrad(g, p) && hostC(g, q) && supportedSubstrate(g, q) && closedShell(g, q)) { const C = hostC(g, q); return { kind: "hat", Y: p, T: q, C, X: atomOf(g, p).el }; }
    if (isCrad(g, p) && isX2(g, q) && supportedSubstrate(g, p)) return { kind: "transfer", C: p, T: q, Y: isX2(g, q), X: atomOf(g, q).el };
  }
  const radical = (id) => isXrad(g, id) || (isCrad(g, id) && supportedSubstrate(g, id));
  if (radical(a) && radical(b)) { const xa = isXrad(g, a) ? A.el : null; const xb = isXrad(g, b) ? B.el : null; if (xa && xb && xa !== xb) return { unsupported: true, reason: "A chlorine radical and a bromine radical would form BrCl, an interhalogen molecule; this model keeps to one halogen at a time." }; return { kind: "recombine", A: a, B: b }; }
  const x = [a, b].find((i) => isXrad(g, i)); const o = x === a ? b : a;
  if (x) {
    if (!closedShell(g, o) && !isXrad(g, o)) return { unsupported: true, reason: `A ${atomOf(g, x).el} radical and an alkyl radical combine at the radical centre (the unpaired electron on carbon); bring the two radical atoms together, not a hydrogen.` };
    const O = atomOf(g, o); const C = O.el === "C" ? o : O.el === "H" ? hostC(g, o) : null;
    if (O.el === "H" && !hostC(g, o)) return { unsupported: true, reason: `A ${atomOf(g, x).el} radical meeting H–${nbIds(g, o).map((n) => atomOf(g, n).el)[0] ?? "X"} would only swap identical atoms; that exchange is not modelled.` };
    const comp = compOf(g, o); const hasH = comp.some((i) => hostC(g, i)); const els = comp.map((i) => atomOf(g, i).el);
    if (isX2(g, o)) return { unsupported: true, reason: "A halogen atom meeting a halogen molecule would only swap identical atoms; that exchange is not modelled." };
    if (!els.includes("C")) return { unsupported: true, reason: "No elementary step for this pair is included in this model." };
    if (!hasH) { const n = els.filter((e) => e === "Cl" || e === "Br").length; return { unsupported: true, reason: n === 4 && els.length === 5 ? "Tetrachloromethane has no carbon–hydrogen bond, so there is no hydrogen for a halogen radical to abstract; no further substitution is possible." : "This molecule has no carbon–hydrogen bond to abstract, so the radical cannot react with it by this step." }; }
    void C; return { unsupported: true, reason: "A halogen radical abstracts a hydrogen atom. Bring it towards one of the hydrogen atoms (not the carbon or a halogen)." };
  }
  if ((isCrad(g, a) || isCrad(g, b)) && (hostC(g, a) || hostC(g, b))) return { unsupported: true, reason: "A carbon radical taking a hydrogen from an alkane is not included in this model." };
  return { unsupported: true, reason: "No elementary step for this pair is included in this model (it is a curated set of pathways, not a general reaction predictor)." };
}

// ---- pathway parameters ---------------------------------------------------------------------------------------------------------------------------------
const sm = smoothstep;
function params(spec, r) { // r = { rCH } reactant bond length(s)
  const k = spec.kind;
  if (k === "hat") { const m = TS_MODEL.hat[spec.X]; const rHX = bondLength("H", spec.X); const d1 = pchip([0, m.at, 1], [r.d1, m.d1, TS_MODEL.hat.finalCH]); const d2 = pchip([0, m.at, 1], [TS_MODEL.hat.start, m.d2, rHX]);
    return { Z: (x) => { const a = x < 0 ? r.d1 : d1(x); const b = x < 0 ? TS_MODEL.hat.start - KAPPA * x : d2(x); return [0, a, a + b]; }, ts: m.at, g: (x) => sm((x - (m.at - 0.34)) / 0.68), wTheta: (x) => sm((x - 0.2) / 0.7), thetaTo: { 0: 90 } }; }
  if (k === "transfer") { const m = TS_MODEL.transfer[spec.X]; const rCX = bondLength("C", spec.X); const rXX = bondLength(spec.X, spec.X); const d1 = pchip([0, m.at, 1], [TS_MODEL.transfer.start, m.d1, rCX]); const d2 = pchip([0, m.at, 1], [rXX, m.d2, TS_MODEL.transfer.finalXX]);
    return { Z: (x) => { const a = x < 0 ? TS_MODEL.transfer.start - KAPPA * x : d1(x); const b = x < 0 ? rXX : d2(x); return [0, a, a + b]; }, ts: m.at, g: (x) => sm((x - (m.at - 0.34)) / 0.68), wTheta: (x) => sm((x - 0.2) / 0.75), thetaTo: { 0: TETRA } }; }
  if (k === "recombine") { const rAB = bondLength(spec.elA, spec.elB); const D = TS_MODEL.recombine.start; return { Z: (x) => [0, x < 0 ? D - KAPPA * x : D + (rAB - D) * Math.min(1, x)], ts: null, g: (x) => sm((x - 0.2) / 0.7), wTheta: (x) => sm((x - 0.2) / 0.75), thetaTo: { 0: TETRA, 1: TETRA } }; }
  // fission (homolytic or heterolytic): one bond lengthens and breaks
  const r0 = r.d1; const f = pchip([0, 0.3, 0.6, 1], [r0, r0 * 1.25, r0 * 1.8, Math.max(TS_MODEL.fission.final, r0 * 2.2)]);
  return { Z: (x) => [0, f(Math.max(0, x))], ts: null, g: (x) => sm((x - 0.05) / 0.65), wTheta: (x) => sm((x - 0.1) / 0.7), thetaTo: { 0: 90 } };
}
/** Progress of bond breaking / forming at xi (used by the bonds, the electron markers and the labels). */
export const progressAt = (cx, xi) => cx.P.g(xi);

/**
 * Build the reaction complex.
 *  spec        { kind: "hat" | "transfer" | "recombine" | "fission", ... } (see classify; fission: { kind: "fission", A, B, mode, to? })
 *  graph       the scene graph at engagement;  W0  world coordinates of EVERY atom of the involved molecules;  opts.target = index of the stationary fragment
 */
export function buildComplex(spec, graph, W0, opts = {}) {
  const k = spec.kind; let sites; let frags; let step;
  const frag = (ids, siteIds, centre = null) => ({ atoms: ids, sites: siteIds, centre });
  if (k === "hat") { sites = [spec.C, spec.T, spec.Y]; frags = [frag(compOf(graph, spec.C), [spec.C, spec.T], { atom: spec.C, facing: 1, mode: "donor", exclude: [spec.T] }), frag([spec.Y], [spec.Y])]; step = { breaking: [{ a: spec.C, b: spec.T, mode: "homolytic" }], forming: [[spec.T, spec.Y]] }; }
  else if (k === "transfer") { sites = [spec.C, spec.T, spec.Y]; frags = [frag(compOf(graph, spec.C), [spec.C], { atom: spec.C, facing: 1, mode: "acceptor", exclude: [] }), frag([spec.T, spec.Y], [spec.T, spec.Y])]; step = { breaking: [{ a: spec.T, b: spec.Y, mode: "homolytic" }], forming: [[spec.C, spec.T]] }; }
  else if (k === "recombine") { const mk = (id, f) => frag(compOf(graph, id), [id], atomOf(graph, id).el === "C" ? { atom: id, facing: f, mode: "acceptor", exclude: [] } : null); sites = [spec.A, spec.B]; frags = [mk(spec.A, 1), mk(spec.B, -1)]; step = { forming: [[spec.A, spec.B]] }; spec = { ...spec, elA: atomOf(graph, spec.A).el, elB: atomOf(graph, spec.B).el }; }
  else { sites = [spec.A, spec.B]; const isC = atomOf(graph, spec.A).el === "C"; frags = [frag(compOf(graph, spec.A), [spec.A, spec.B], isC ? { atom: spec.A, facing: 1, mode: "donor", exclude: [spec.B] } : null)]; step = { breaking: [{ a: spec.A, b: spec.B, mode: spec.mode, to: spec.to }] }; }
  const fragOfSite = (id) => frags.findIndex((f) => f.sites.includes(id));
  const target = opts.target ?? 0; const mover = frags.length > 1 ? 1 - target : 0;
  // axis of each centre fragment (world, at engagement)
  const partnerOf = (c) => (c.mode === "donor" ? sites[sites.indexOf(c.atom) + c.facing] : sites[sites.indexOf(c.atom) + c.facing]);
  for (const f of frags) if (f.centre) {
    const c = f.centre; const nb = nbIds(graph, c.atom).filter((n) => !c.exclude.includes(n)); const partner = partnerOf(c);
    if (c.mode === "donor") f.a = norm(sub(W0[partner], W0[c.atom])); else { let a = radicalAxis(W0, c.atom, nb); if (dot(a, sub(W0[partner], W0[c.atom])) < 0) a = scale(a, -1); f.a = a; }
    c.groups = groupsAt(graph, c.atom, c.exclude); c.theta0 = polarAngles(W0, c.groups, c.atom, f.a);
  }
  // the common axis e
  let e = null; for (const fi of [target, mover]) { const f = frags[fi]; if (f && f.centre && !e) e = scale(f.a, f.centre.facing); }
  if (!e) e = norm(sub(W0[sites[sites.length - 1]], W0[sites[0]]));
  const P = params(spec, { d1: len(sub(W0[sites[1]], W0[sites[0]])) });
  const midAnchor = k === "fission" && (opts.anchor ?? "mid") === "mid"; const anchorSite = midAnchor ? null : (opts.anchor && sites.includes(opts.anchor) ? opts.anchor : frags[target].sites[0]);
  const aIdx = anchorSite ? sites.indexOf(anchorSite) : -1; const anchorZ = (z) => (aIdx >= 0 ? z[aIdx] : (z[0] + z[z.length - 1]) / 2);
  const P0 = aIdx >= 0 ? W0[anchorSite] : scale(add(W0[sites[0]], W0[sites[sites.length - 1]]), 0.5);
  // engagement value of xi: reproduces the current pose of the approaching site
  let xiEngage = 0;
  if (k !== "fission") { const probe = frags[mover].sites[0]; const pIdx = sites.indexOf(probe); const z0 = P.Z(0); const sc = Math.abs(z0[pIdx] - anchorZ(z0)); const sAct = Math.abs(dot(sub(W0[probe], P0), e)); xiEngage = clamp((sc - sAct) / KAPPA, XI_MIN, 0.05); }
  const z1 = P.Z(xiEngage); const delta = sites.map((s, i) => sub(sub(W0[s], P0), scale(e, z1[i] - anchorZ(z1))));
  // centre schedule and alignment
  for (const f of frags) if (f.centre) { const c = f.centre; const dir = scale(e, c.facing); f.qAlign = qFromTo(f.a, dir); c.target = c.mode === "donor" ? 90 : TETRA; c.w = P.wTheta; c.wE = P.wTheta(xiEngage); }
  // stagger twist (recombination of two carbon centres): the mover turns about e so that the groups of the two centres are staggered
  let twist = 0;
  if (k === "recombine" && frags[0].centre && frags[1].centre) {
    const ref = norm(cross(e, Math.abs(e[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0])); const ref2 = cross(e, ref);
    const az = (v) => { const p = sub(v, scale(e, dot(v, e))); return Math.atan2(dot(p, ref2), dot(p, ref)); };
    const dirOf = (f) => { const c = f.centre; const q = f.qAlign; return qRotate(q, sub(W0[c.groups[0].root], W0[c.atom])); };
    const mv = frags[mover]; const st = frags[target]; const phiT = az(sub(W0[st.centre.groups[0].root], W0[st.centre.atom])); const phiM = az(dirOf(mv));
    let d = (phiT + Math.PI / 3 - phiM) % (2 * Math.PI / 3); if (d > Math.PI / 3) d -= (2 * Math.PI) / 3; if (d < -Math.PI / 3) d += (2 * Math.PI) / 3; twist = d;
  }
  const atomsAll = frags.flatMap((f) => f.atoms); const cx = { spec, kind: k, graph, step, sites, frags, e, P0, P, W0, aIdx, anchorSite, anchorZ, xiEngage, delta, target, mover, twist, atoms: atomsAll, ts: P.ts,
    moves: electronMoves(graph, step) };
  for (const f of frags) { const ownSites = new Set(f.sites); const cover = new Set(f.sites); if (f.centre) { cover.add(f.centre.atom); for (const g of f.centre.groups) for (const id of g.ids) cover.add(id); } const miss = f.atoms.filter((id) => !cover.has(id) && !ownSites.has(id)); if (miss.length) throw new Error(`atoms not covered by the pathway: ${miss.join()}`); }
  void fragOfSite; return cx;
}

/** Coordinates of every atom of the complex at xi, the bonds with their strengths, the transition-state flag and the stage. */
export function evaluate(cx, xiIn) {
  const xi = clamp(xiIn, cx.xiEngage, 1); const { P, e, sites } = cx; const z = P.Z(xi); const az = cx.anchorZ(z); const den = Math.max(0.05, 0.12 - cx.xiEngage); const beta = sm((xi - cx.xiEngage) / den);
  const sp = {}; sites.forEach((s, i) => { sp[s] = add(add(cx.P0, scale(e, z[i] - az)), scale(cx.delta[i], 1 - beta)); });
  const coords = {};
  cx.frags.forEach((f, fi) => {
    for (const s of f.sites) coords[s] = sp[s];
    if (!f.centre) return; const c = f.centre; const wN = c.wE >= 1 ? 1 : clamp((c.w(xi) - c.wE) / (1 - c.wE), 0, 1); const thetas = c.theta0.map((t0) => t0 + (c.target - t0) * wN);
    const W1 = reshape(cx.W0, c.groups, c.atom, f.a, thetas); let q = qSlerp(IDQ, f.qAlign, beta);
    if (cx.twist && fi === cx.mover) q = qMul(qAxisAngle(e, cx.twist * sm((xi - 0.4) / 0.5)), q);
    const piv = cx.W0[c.atom]; const base = sp[c.atom];
    for (const g of c.groups) for (const id of g.ids) coords[id] = add(base, qRotate(q, sub(W1[id], piv)));
    coords[c.atom] = base;
  });
  const gp = P.g(xi); const bonds = []; const set = new Set(cx.atoms); const brk = (cx.step.breaking ?? []); const frm = cx.step.forming ?? [];
  const same = (b, p, q) => (b.a === p && b.b === q) || (b.a === q && b.b === p);
  for (const b of cx.graph.bonds) { if (!set.has(b.a) || !set.has(b.b)) continue; const isB = brk.some((r) => same(b, r.a, r.b)); bonds.push({ a: b.a, b: b.b, order: b.order, p: isB ? (cx.kind === "fission" ? 1 - gp : 1 - gp) : 1, breaking: isB }); }
  for (const [a, b] of frm) bonds.push({ a, b, order: 1, p: gp, forming: true });
  const ts = P.ts != null && Math.abs(xi - P.ts) <= 0.07;
  return { xi, coords, bonds, ts, tsAtom: sites[1] ?? null, g: gp, beta, stage: stageOf(cx, xi) };
}
function stageOf(cx, xi) {
  if (cx.kind === "fission") return xi <= 0.001 ? "intact" : xi >= 0.999 ? "separated" : "breaking";
  if (xi >= 0.999) return "products"; if (xi <= 0.001) return xi < 0 ? "approach" : "reactants"; if (cx.ts != null && Math.abs(xi - cx.ts) <= 0.07) return "ts"; return "reacting";
}
/** The product graph (the authoritative connectivity once xi reaches 1). */
export const productGraph = (cx) => applyElementary(cx.graph, cx.step);

/** Approach test for a classified pair at engagement: returns { ok, sep, angle } using the world coordinates W. */
export function approachTest(g, spec, W) {
  const cone = CONE_DEG; const D = (v) => v;
  if (spec.kind === "hat") { const ax = norm(sub(W[spec.T], W[spec.C])); const u = sub(W[spec.Y], W[spec.T]); const ang = angleBetween(u, ax); const s = dot(sub(W[spec.Y], W[spec.C]), ax); const smax = len(sub(W[spec.T], W[spec.C])) + TS_MODEL.hat.start - KAPPA * XI_MIN; return { ok: ang <= cone && s <= smax && s > 0, sep: len(u), angle: ang }; }
  if (spec.kind === "transfer") { const nb = nbIds(g, spec.C); let a = radicalAxis(W, spec.C, nb); const v = sub(W[spec.T], W[spec.C]); const ang = Math.min(angleBetween(v, a), angleBetween(v, scale(a, -1))); const back = angleBetween(sub(W[spec.C], W[spec.T]), sub(W[spec.T], W[spec.Y])); const smax = TS_MODEL.transfer.start - KAPPA * XI_MIN; return { ok: ang <= cone && back <= cone && len(v) <= smax, sep: len(v), angle: ang }; }
  const ends = [spec.A, spec.B]; const v = sub(W[spec.B], W[spec.A]); const sep = len(v); let ok = sep <= TS_MODEL.recombine.start - KAPPA * XI_MIN; let ang = 0;
  for (const [id, sign] of [[spec.A, 1], [spec.B, -1]]) if (atomOf(g, id).el === "C") { const a = radicalAxis(W, id, nbIds(g, id)); const an = Math.min(angleBetween(scale(v, sign), a), angleBetween(scale(v, sign), scale(a, -1))); ang = Math.max(ang, an); if (an > cone) ok = false; }
  void ends; void D; return { ok, sep, angle: ang };
}
export { qFromTo, DEG };
