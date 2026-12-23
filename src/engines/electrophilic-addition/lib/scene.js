// SCENE CONTROLLER: the ONE authoritative state of a workspace and every way of changing it.  Plain JS (no React, no three) so the whole drag-and-react system is testable in Node
// with a synthetic camera basis.
//   graph    every atom of the scene (persistent ids, element, formal charge) and every bond.  It changes ONLY when a step is committed.
//   bodies   free molecules: a rigid pose (pos, quat) + local coordinates.  They move and turn independently; the camera is not part of this state.
//   cxs      engaged reaction complexes (lib/steps.js plans): while engaged, the atoms of the complex are a function of that complex's xi and nothing else.
// Two phases join continuously (no teleport): FREE EXPLORATION (bodies) and CONSTRAINED PROGRESSION (xi).  A valid approach engages the complex at xi = 0 in EXACTLY the
// pose it has; dragging back to xi = 0 releases it in that same pose.  Selecting, turning or deleting a free molecule never touches a reaction coordinate.
import { add, sub, scale, norm, len, dot, qAxisAngle, qMul, qNorm, qRotate, qFromTo } from "../../isomerism-explorer/lib/vec.js";
import { components } from "../../hydrocarbon-studio/lib/molecularGraph.js";
import { elementStyle } from "../../shared-3d/elementStyle.js";
import { template, instantiate } from "./species.js";
import { pairInfo, specsFor, approachTest, makePlan, idealApproach } from "./steps.js";
import { alkenePlane, trigonalNormal } from "./geom.js";
import { positionsAt, win } from "./morph.js";
import { editGraph, subgraphOf, conservedStep } from "./chemgraph.js";
import { describe } from "./naming.js";
import { Tween } from "./anim.js";

const SNAP = 0.92; // a release this close to the end completes the step (a drag cannot be expected to land on exactly 1)
const QI = [0, 0, 0, 1]; const BOUNDS = [9, 5, 5]; const YLO = -3.6; const MAX_ATOMS = 90;
const clampV = (p) => [Math.max(-BOUNDS[0], Math.min(BOUNDS[0], p[0])), Math.max(YLO, Math.min(BOUNDS[1], p[1])), Math.max(-BOUNDS[2], Math.min(BOUNDS[2], p[2]))];
const clone = (x) => JSON.parse(JSON.stringify(x));
// Conservative visual footprint, including the rendered atom radius. Use
// connected/engaged groups rather than only molecule origin points.
const footprint = (points) => {
  const centre = [0, 1, 2].map((i) => (Math.min(...points.map(p => p[i])) + Math.max(...points.map(p => p[i]))) / 2);
  return { centre, radius: Math.max(...points.map(p => Math.hypot(...sub(p, centre)))) + 0.65 };
};
const placementCandidates = [[0, 0, 0]];
for (let x = -7; x <= 7; x += 0.5) for (let y = -3.5; y <= 3.5; y += 0.5) {
  if (x || y) placementCandidates.push([x, y, 0]);
}
placementCandidates.sort((a, b) => Math.hypot(a[0], a[1]) - Math.hypot(b[0], b[1]) || b[1] - a[1] || b[0] - a[0]);
export const KIND_LABEL = { protonation: "Protonation of the alkene", halonium: "Halonium ion formation", capture: "Attack on the carbocation", opening: "Ring opening (anti attack)", transfer: "Proton transfer" };

export class Scene {
  constructor() { this.tween = new Tween(); this.listeners = new Set(); this.version = 0; this.uid = 0; this.reset(); }
  subscribe(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  onView(fn) { (this._viewFns ??= new Set()).add(fn); return () => this._viewFns.delete(fn); }
  viewTick() { if (this._viewFns) for (const f of [...this._viewFns]) f(); }
  notify() { this.version += 1; for (const f of [...this.listeners]) f(); }
  reset() { this.tween.cancel(); this.graph = { atoms: [], bonds: [], nextBond: 100000 }; this.bodies = new Map(); this.cxs = []; this.history = []; this.events = []; this.hint = null; this.selection = []; this.selMol = null; this._f = null; this._dg = null; this.lessonId = null; this.notify(); }
  // ---- building --------------------------------------------------------------------------------------------------------------------------------------
  /** Add a species (key: an alkene id, "HBr", "Br2", "H3O+", "H2O" ...).  Returns the body id. */
  addSpecies(key, pos = [0, 0, 0], quat = QI, tag = null) {
    const prefix = `m${++this.uid}.`; const inst = instantiate(template(key), prefix); this.graph = { ...this.graph, atoms: [...this.graph.atoms, ...inst.atoms], bonds: [...this.graph.bonds, ...inst.bonds] };
    const body = { id: `body${this.uid}`, atoms: inst.atoms.map((a) => a.id), pos: [...pos], quat: [...quat], local: inst.local, tag: tag ?? key }; this.bodies.set(body.id, body); this._f = null; this._dg = null; this.notify(); return body.id;
  }
  /** Place a new species without colliding with existing visual footprints.
   * A first tap uses the centre. Drops are honoured if clear; later taps
   * search outward from the centre. Engaged complexes count as occupied too.
   * Return null rather than falling back to an already occupied point. */
  findPlacement(key, requested = null) {
    if (!this.canAdd(key)) return null;
    const shape = footprint(Object.values(template(key).coords));
    const co = this.frame.coords;
    const groups = [...this.bodies.values()].map(b => b.atoms).concat(this.cxs.map(cx => cx.plan.atoms));
    const occupied = groups.map(ids => ids.map(id => co[id]).filter(Boolean)).filter(ps => ps.length).map(footprint);
    const safe = (p) => {
      const c = add(p, shape.centre);
      return occupied.every(o => Math.hypot(c[0] - o.centre[0], c[1] - o.centre[1]) >= shape.radius + o.radius + 0.35);
    };
    if (requested?.length === 3 && requested.every(Number.isFinite)) {
      const p = [Math.max(-7, Math.min(7, requested[0])), Math.max(-3.5, Math.min(3.5, requested[1])), 0];
      if (safe(p)) return p;
    }
    return placementCandidates.find(safe)?.slice() ?? null;
  }
  canAdd(key) { return this.graph.atoms.length + (key ? template(key).graph.atoms.length : 1) <= MAX_ATOMS; }
  bodyOfAtom(id) { for (const b of this.bodies.values()) if (b.atoms.includes(id)) return b; return null; }
  entryOfAtom(id) { return this.cxs.findIndex((e) => e.plan.atoms.includes(id)); }
  removeBody(id) { const b = this.bodies.get(id); if (!b) return; const s = new Set(b.atoms); this.graph = { ...this.graph, atoms: this.graph.atoms.filter((a) => !s.has(a.id)), bonds: this.graph.bonds.filter((x) => !s.has(x.a) && !s.has(x.b)) }; this.bodies.delete(id); this._f = null; this._dg = null; this.notify(); }
  // ---- one molecule at a time: select, turn, delete -----------------------------------------------------------------------------------------------------
  selectMol(id) { const v = id && this.graph.atoms.some((a) => a.id === id) ? id : null; if (v === this.selMol) return; this.selMol = v; this.notify(); }
  selectedMol() {
    const id = this.selMol; if (!id) return null; const g = this.displayGraph(); if (!g.atoms.some((a) => a.id === id)) return null; const ids = components(g).find((c) => c.includes(id)); if (!ids) return null; const body = this.bodyOfAtom(id); const co = this.frame.coords; const info = describe(g, ids, co);
    const kind = body ? "free" : "busy"; const pts = ids.map((a) => co[a]).filter(Boolean); const center = pts.length ? scale(pts.reduce((m, p) => add(m, p), [0, 0, 0]), 1 / pts.length) : [0, 0, 0];
    return { atom: id, atoms: ids, kind, rotatable: kind === "free" && ids.length > 1, deletable: kind === "free", label: info.display, name: info.name ?? "", center, why: kind === "busy" ? "This species is part of a step that is running: take the step back first." : "" };
  }
  /** Turn ONLY the molecule that owns `id` about its own centre (basis = the camera).  Never touches a reaction coordinate. */
  rotateMol(id, dx, dy, basis, k = 0.014) { const m = this.selectedMol(); if (!m || !m.atoms.includes(id) || !m.rotatable) return false; const b = this.bodyOfAtom(id); const c = this._centreOf(b);
    const q = qMul(qAxisAngle(basis.up, dx * k), qAxisAngle(basis.right, dy * k)); b.pos = add(c, qRotate(q, sub(b.pos, c))); b.quat = qNorm(qMul(q, b.quat)); this._f = null; this.hint = null; this.notify(); return true; }
  _centreOf(b) { const pts = b.atoms.map((a) => add(b.pos, qRotate(b.quat, b.local[a]))); return scale(pts.reduce((m, p) => add(m, p), [0, 0, 0]), 1 / pts.length); }
  deleteMol(id = this.selMol) { const m = this.selectedMol(); if (!m || !m.atoms.includes(id)) return { ok: false, reason: "Nothing selected." }; if (!m.deletable) return { ok: false, reason: m.why }; this.history.push(this.snapshot()); this.removeBody(this.bodyOfAtom(id).id); this.selMol = null; this.hint = null; this.notify(); return { ok: true }; }
  // ---- snapshots / history ----------------------------------------------------------------------------------------------------------------------------
  snapshot() { return clone({ graph: this.graph, bodies: [...this.bodies.values()], events: this.events, uid: this.uid }); }
  restore(s) { const c = clone(s); this.graph = c.graph; this.bodies = new Map(c.bodies.map((b) => [b.id, b])); this.events = c.events; this.uid = c.uid; this.cxs = []; this.hint = null; this.selMol = null; this._f = null; this._dg = null; this.notify(); }
  /** Back: take an engaged step back to where it started (free pose restored) or return to the state before the last committed step / deletion. */
  undo() { if (this.cxs.length) { for (const e of [...this.cxs]) this.release(e, true); this.hint = null; this.notify(); return "released"; } const s = this.history.pop(); if (s) { this.restore(s); return "undone"; } return null; }
  // ---- frame ------------------------------------------------------------------------------------------------------------------------------------------
  displayGraph() { if (this._dg && this._dgv === this.version) return this._dg; let g = this.graph; for (const e of this.cxs) if (e.xi >= 0.999) g = editGraph(g, e.plan.edit); this._dg = g; this._dgv = this.version; return g; }
  /** Coordinates, bonds ({a,b,n lines,p strength,pi second-line strength}), partial charges and complex state for the renderer and the info row (cached per version). */
  get frame() {
    if (this._f && this._fv === this.version) return this._f; const coords = {}; const bonds = []; const inCx = new Set(); const partials = {};
    for (const b of this.bodies.values()) for (const id of b.atoms) coords[id] = add(b.pos, qRotate(b.quat, b.local[id]));
    const cxs = this.cxs.map((e, i) => { const P = positionsAt(e.plan.morph, e.xi); for (const id of e.plan.atoms) { coords[id] = P[id]; inCx.add(id); }
      for (const bd of e.plan.bonds) { if (bd.w == null) { bonds.push({ a: bd.a, b: bd.b, n: bd.to, p: 1, pi: 0 }); continue; } const s = win(e.xi, bd.w);
        if (bd.from === 0) bonds.push({ a: bd.a, b: bd.b, n: bd.to, p: s, pi: 0 }); else if (bd.to === 0) bonds.push({ a: bd.a, b: bd.b, n: bd.from, p: 1 - s, pi: 0 }); else bonds.push({ a: bd.a, b: bd.b, n: Math.min(bd.from, bd.to), p: 1, pi: 1 - s }); }
      const mid = e.xi > 0.02 && e.xi < 0.999; if (mid) for (const pt of e.plan.partials) partials[pt.atom] = pt.sign; const ts = e.xi >= e.plan.tsWin[0] && e.xi <= e.plan.tsWin[1];
      return { index: i, xi: e.xi, kind: e.plan.kind, title: e.plan.title, ts, arrows: e.plan.arrows, atoms: e.plan.atoms, probe: e.plan.probe, spec: e.plan }; });
    for (const b of this.graph.bonds) if (!inCx.has(b.a) && !inCx.has(b.b)) bonds.push({ a: b.a, b: b.b, n: b.order, p: 1, pi: 0 });
    this._f = { coords, bonds, cxs, partials }; this._fv = this.version; return this._f;
  }
  worldNow() { const w = {}; for (const b of this.bodies.values()) for (const id of b.atoms) w[id] = add(b.pos, qRotate(b.quat, b.local[id])); return w; }
  attrs(id) { const g = this.displayGraph(); const a = g.atoms.find((x) => x.id === id); return a ? { el: a.el, charge: a.charge ?? 0 } : null; }
  /** Connected components of the DISPLAYED graph with their identity. */
  species() { const g = this.displayGraph(); const co = this.frame.coords; return components(g).map((ids) => { const body = [...this.bodies.values()].find((b) => b.atoms.includes(ids[0])); const cxi = this.entryOfAtom(ids[0]); return { ...describe(g, ids, co), ids, bodyId: body?.id ?? null, cx: cxi >= 0 ? cxi : null }; }); }
  isBlank() { return this.bodies.size === 0 && this.cxs.length === 0; }
  // ---- complexes ----------------------------------------------------------------------------------------------------------------------------------------
  /** Engage the step `spec` of the pair `info` (from pairInfo) at xi = 0 in the poses the two free bodies have right now. */
  engage(spec, info, opts = {}) {
    const bodyA = this.bodyOfAtom(info.sub.ids[0]); const bodyB = this.bodyOfAtom(info.reagent.ids[0]); if (!bodyA || !bodyB) return null; const X = this.worldNow(); const ids = [...bodyA.atoms, ...bodyB.atoms];
    const plan = makePlan(spec, this.graph, X, ids); if (!plan.validity.ok || !plan.conserved.all) throw new Error(`invalid step: ${plan.validity.problems.join("; ")}`);
    const entry = { plan, xi: 0, saved: [bodyA, bodyB], pre: this.snapshot(), reagent: info.reagent.ids, substrate: info.sub.ids, before: describeAll(this.graph, [info.sub.ids, info.reagent.ids], X) };
    this.bodies.delete(bodyA.id); this.bodies.delete(bodyB.id); this.cxs.push(entry); this.hint = null; this._f = null; this._dg = null; this.notify(); void opts; return entry;
  }
  release(entry, quiet = false) { const i = this.cxs.indexOf(entry); if (i < 0) return; this.cxs.splice(i, 1); for (const b of entry.saved) this.bodies.set(b.id, b); this._f = null; this._dg = null; if (!quiet) this.notify(); }
  /** Commit a complex that reached xi = 1: the graph takes the product connectivity; every product species becomes a free body from the REAL coordinates (no jump). */
  commit(entry) {
    const P = positionsAt(entry.plan.morph, 1); const before = this.graph; this.history.push(entry.pre); if (this.history.length > 60) this.history.shift(); const prod = editGraph(before, entry.plan.edit); this.graph = prod; this.cxs.splice(this.cxs.indexOf(entry), 1);
    const set = new Set(entry.plan.atoms); const comps = components(prod).filter((c) => c.some((id) => set.has(id)));
    for (const ids of comps) { const pts = ids.map((id) => P[id]); const c = scale(pts.reduce((m, p) => add(m, p), [0, 0, 0]), 1 / pts.length); const local = {}; for (const id of ids) local[id] = sub(P[id], c); const id = `body${++this.uid}`; this.bodies.set(id, { id, atoms: ids, pos: c, quat: QI, local, tag: null }); }
    const X0 = positionsAt(entry.plan.morph, 0); const sg0 = subgraphOf(before, entry.plan.atoms); const sg1 = subgraphOf(prod, entry.plan.atoms); const cons = conservedStep(sg0, sg1);
    const rec = { seq: this.events.length + 1, kind: entry.plan.kind, title: entry.plan.title, arrows: entry.plan.arrows, spec: entry.plan, reactants: entry.before, products: describeAll(prod, comps, P), conserved: cons.all, atomsN: entry.plan.atoms.length, graph0: sg0, graph1: sg1, X0, X1: P, face: null };
    this.events.push(rec); this.hint = null; this._f = null; this._dg = null; this.notify(); return rec;
  }
  /** Pointer released / key confirmed: every complex that has been carried (almost) to the end is committed; one left part-way stays where it is. */
  endDrag() { let n = 0; for (const e of [...this.cxs]) if (e.xi >= SNAP) { e.xi = 1; this._f = null; this._dg = null; this.commit(e); n += 1; } return n; }
  setXi(i, xi, { commitAtOne = false } = {}) { const e = this.cxs[i]; if (!e) return false; e.xi = Math.max(0, Math.min(1, xi)); this._f = null; this._dg = null; this.notify(); if (commitAtOne && e.xi >= 0.999) this.endDrag(); return true; }
  nudgeXi(i, d) { const e = this.cxs[i]; return e ? this.setXi(i, e.xi + d) : false; }
  // ---- gestures ---------------------------------------------------------------------------------------------------------------------------------------
  /** One drag step on atom `id`.  basis = { right, up, forward, worldPerPixel }.  A free body moves in the camera plane; an engaged atom drives xi. */
  dragAtom(id, dx, dy, basis) {
    const ci = this.entryOfAtom(id); if (ci >= 0) return this.dragComplex(ci, id, dx, dy, basis);
    const body = this.bodyOfAtom(id); if (!body) return { kind: "none" };
    body.pos = clampV(add(body.pos, add(scale(basis.right, dx * basis.worldPerPixel), scale(basis.up, -dy * basis.worldPerPixel)))); this._f = null; this.afterFree(body); this.notify(); return { kind: "free", body: body.id };
  }
  /** The world direction and length (angstrom per unit xi) the reaction moves the probe atom: dragging maps the pointer to xi along it. */
  axisOf(e) { const P0 = positionsAt(e.plan.morph, 0); const P1 = positionsAt(e.plan.morph, 1); const d = sub(P1[e.plan.probe], P0[e.plan.probe]); const L = len(d); return { u: L > 1e-6 ? scale(d, 1 / L) : [0, 1, 0], L: Math.max(0.8, L) }; }
  dragComplex(ci, id, dx, dy, basis) {
    const e = this.cxs[ci]; const { u: u0, L } = this.axisOf(e); const inMover = e.reagent.includes(id); const u = inMover ? u0 : scale(u0, -1);
    const ux = dot(u, basis.right); const uy = dot(u, basis.up); let sl = Math.hypot(ux, uy); let sx = ux / (sl || 1); let sy = uy / (sl || 1); let viewAxis = false; if (sl < 0.25) { sx = 0; sy = 1; sl = 1; viewAxis = true; }
    const along = (dx * sx + dy * -sy) * basis.worldPerPixel; const dxi = along / L; this.setXi(ci, e.xi + dxi);
    this.hint = viewAxis ? { kind: "axis", text: "This step runs along your line of sight: drag up or down to advance it, or rotate the view (drag the background) to see it from the side." } : null;
    if (e.xi <= 1e-9 && dxi < 0) { this.release(e); return { kind: "released" }; } return { kind: "complex", index: ci, xi: e.xi };
  }
  /** After a free move: look for a valid engagement; else a contact push and a hint. */
  afterFree(body) {
    this.hint = null; if (this.cxs.length) { this._contact(body); return; }
    const W = this.worldNow(); const g = this.graph; let best = null; let near = null;
    for (const other of this.bodies.values()) { if (other.id === body.id) continue; const info = pairInfo(g, body.atoms, other.atoms);
      if (info.unsupported) { let d = 99; for (const a of body.atoms) for (const b of other.atoms) d = Math.min(d, len(sub(W[a], W[b]))); if (d < 4.4 && (!near || d < near.d)) near = { d, text: info.reason }; continue; }
      for (const spec of specsFor(info)) { const t = approachTest(spec, g, W); if (t.ok) { if (!best || t.d < best.d) best = { spec, info, d: t.d }; } else if (t.hint && (!near || t.d < near.d)) near = { d: t.d, text: t.hint }; } }
    if (best) { this.engage(best.spec, best.info); return; }
    if (near) this.hint = { kind: "approach", text: near.text }; this._contact(body);
  }
  _contact(body) { // soft contact repulsion between free bodies (vdW-like radii): overlapping atoms never create chemistry
    const W = this.worldNow(); const g = this.graph; const el = (id) => g.atoms.find((a) => a.id === id).el;
    for (let it = 0; it < 4; it += 1) { let moved = false;
      for (const other of this.bodies.values()) { if (other.id === body.id) continue; let worst = null;
        for (const a of body.atoms) for (const b of other.atoms) { const min = 0.8 * (elementStyle(el(a)).vdw + elementStyle(el(b)).vdw); const d = len(sub(W[a], W[b])); if (d < min && (!worst || min - d > worst.def)) worst = { a, b, def: min - d }; }
        if (worst) { let n = sub(W[worst.a], W[worst.b]); n = len(n) < 1e-6 ? [0, 1, 0] : norm(n); body.pos = clampV(add(body.pos, scale(n, worst.def))); for (const a of body.atoms) W[a] = add(body.pos, qRotate(body.quat, body.local[a])); moved = true; } }
      if (!moved) break; }
    this._f = null;
  }
  // ---- alternative to precise dragging (tap / keyboard) and Learn staging --------------------------------------------------------------------------------------
  /** The supported step of two species at a chosen site: { spec, info } or { reason }.  site = an atom id that must be the protonated / attacked / bridged carbon (optional). */
  findStep(idsA, idsB, { site = null, face = null } = {}) {
    const info = pairInfo(this.graph, idsA, idsB); if (info.unsupported) return { reason: info.reason }; let specs = specsFor(info); const X = this.worldNow();
    if (site) specs = specs.filter((s) => s.Ca === site || s.C === site || s.Catt === site); if (!specs.length) return { reason: "That atom is not a reacting site for this pair." };
    const d = (s) => { const k = s.kind; const p = k === "protonation" ? s.H : k === "halonium" ? s.Xn : k === "capture" ? s.Nu : k === "opening" ? s.Nu : s.Oa; const q = k === "halonium" ? scale(add(X[s.Ca], X[s.Cb]), 0.5) : X[s.Ca ?? s.C ?? s.Catt ?? s.Do]; return len(sub(X[p], q)); };
    specs.sort((a, b) => d(a) - d(b)); void face; return { spec: specs[0], info };
  }
  /** Move the reagent body to the start of the approach for `spec` (instantly) and engage.  dir = the face to come from (unit vector) or null for the face it is on. */
  stageApproach(spec, info, { dir = null, dist = null, engage = true } = {}) {
    const mover = this.bodyOfAtom(info.reagent.ids[0]); if (!mover) return { ok: false, reason: "The reagent is no longer free." }; const X = this.worldNow(); const ap = idealApproach(spec, this.graph, X, mover.atoms, { dir, dist });
    mover.pos = add(ap.about, add(qRotate(ap.q, sub(mover.pos, ap.about)), ap.t)); mover.quat = qNorm(qMul(ap.q, mover.quat)); this._f = null; this.hint = null;
    if (engage) { const t = approachTest(spec, this.graph, this.worldNow()); if (!t.ok) { this.notify(); return { ok: false, reason: t.hint ?? "The approach is not valid." }; } this.engage(spec, info); } else this.notify(); return { ok: true };
  }
  /** Tap alternative: bring the reagent to the site of the chosen atom (the carbon to protonate / attack), on the face given or the face it is on. */
  bringTo(reagentAtom, siteAtom, { dir = null, face = null } = {}) {
    const rb = this.bodyOfAtom(reagentAtom); const sb = this.bodyOfAtom(siteAtom); if (!rb || !sb || rb === sb) return { ok: false, reason: "Choose a reagent molecule and an atom of the other molecule." };
    const f = this.findStep(sb.atoms, rb.atoms, { site: siteAtom }); if (f.reason) return { ok: false, reason: f.reason };
    if (face && !dir) { const X = this.worldNow(); const sp = f.spec; const n = sp.kind === "capture" ? trigonalNormal(this.graph, X, sp.C) : ["protonation", "halonium"].includes(sp.kind) ? alkenePlane(this.graph, X, sp.Ca, sp.Cb).n : null; if (n) { const up = Math.sign(dot(n, [0, 1, 0])) || 1; dir = scale(n, up * face); } }
    return this.stageApproach(f.spec, f.info, { dir });
  }
  /** Animate one engaged complex from its xi to `to` (seconds scaled), then commit when it reaches 1. */
  async playTo(entry, to = 1, ms = 2400, { instant = false } = {}) { const from = entry.xi; const ok = await this.tween.run(ms * Math.abs(to - from), (k) => { if (this.cxs.includes(entry)) this.setXi(this.cxs.indexOf(entry), from + (to - from) * k); }, { instant }); if (ok && to >= 0.999 && this.cxs.includes(entry)) this.commit(entry); return ok; }
  cancelAnim() { this.tween.cancel(); }
  counters() { const c = { protonation: 0, halonium: 0, capture: 0, opening: 0, transfer: 0 }; for (const e of this.events) c[e.kind] += 1; return c; }
}
function describeAll(g, groups, X) { return groups.map((ids) => describe(g, ids, X)); }
export { describe };
