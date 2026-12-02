// SCENE CONTROLLER: the ONE authoritative state of a workspace and every way of changing it.  Plain JS (no React, no three) so the whole drag-and-react system is
// testable in Node with a synthetic camera basis.
//   graph    every atom of the scene (persistent ids, element, formal charge, unpaired electrons) and every bond.  It changes ONLY when a step is committed.
//   bodies   free molecules: a rigid pose (pos, quat) + local coordinates.  Free exploration: bodies move and spin independently, the camera is not part of this state.
//   cxs      engaged reaction complexes (lib/paths.js): while engaged, the positions of their atoms are a function of that complex's xi and nothing else.
// Two interaction phases (spec 31.6): FREE EXPLORATION (bodies) and CONSTRAINED PROGRESSION (xi).  They join continuously: a body that is dragged into a valid approach
// cone is ENGAGED at the xi that reproduces its current pose exactly (no teleport); dragging back out releases it at that same pose.
import { qAxisAngle, qMul, qNorm, qRotate, qFromTo, qSlerp, add, sub, scale, norm, len, dot, cross } from "../../isomerism-explorer/lib/vec.js";
import { components, neighbours } from "../../hydrocarbon-studio/lib/molecularGraph.js";
import { applyElementary, radicalCount, validateMoleculeR, conservationR } from "../../../lib/reactions/radical.js";
import { elementStyle } from "../../shared-3d/elementStyle.js";
import { instantiate, identify, subgraph, radicalTemplate, template } from "./molecules.js";
import { classify, buildComplex, evaluate, productGraph, approachTest } from "./paths.js";
import { XI_MIN } from "../data/chemdata.js";
import { centroid, radicalAxis, dist3 } from "./geom.js";
import { Tween } from "./anim.js";

const QI = [0, 0, 0, 1]; const BOUNDS = [9, 5.2, 5];
const clampV = (p) => [Math.max(-BOUNDS[0], Math.min(BOUNDS[0], p[0])), Math.max(-BOUNDS[1], Math.min(BOUNDS[1], p[1])), Math.max(-BOUNDS[2], Math.min(BOUNDS[2], p[2]))];
const clone = (x) => JSON.parse(JSON.stringify(x));
export const SXI = 3.0; // angstrom of on-screen drag per unit of xi
export const STAGE_OF_KIND = { hat: "propagation-1", transfer: "propagation-2", recombine: "termination", fission: "initiation" };
export const KIND_LABEL = { hat: "Hydrogen abstraction", transfer: "Halogen transfer", recombine: "Radical recombination", fission: "Bond fission" };

export class Scene {
  constructor() { this.tween = new Tween(); this.instant = false; this.uvAuto = true; this.mechFrame = null; this.listeners = new Set(); this.version = 0; this.uid = 0; this.reset(); }
  subscribe(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  /** Floating tools beside the selected molecule follow the camera: the 3D view pings this after every rendered frame (it is NOT a state change). */
  onView(fn) { (this._viewFns ??= new Set()).add(fn); return () => this._viewFns.delete(fn); }
  viewTick() { if (this._viewFns) for (const f of [...this._viewFns]) f(); }
  notify() { this.version += 1; for (const f of [...this.listeners]) f(); }
  reset() { this.graph = { atoms: [], bonds: [], nextBond: 100000 }; this.bodies = new Map(); this.cxs = []; this.history = []; this.events = []; this.hint = null; this.selection = []; this.selMol = null; this.uv = { on: false, lamp: [-7, 0.6, 0], aim: [-3.4, 0.6, 0] }; this.photons = 0; this._uvPose = null; this.lastFission = null; this.lastFissionKeys = null; this.stage = null; this._f = null; this._dg = null; this.notify(); }
  // ---- building --------------------------------------------------------------------------------------------------------------------------------
  /** Add a species.  key: SMILES / "Cl2" / "Cl•" / template object.  Returns the body id. */
  addSpecies(key, pos = [0, 0, 0], quat = QI, tag = null) {
    const prefix = `m${++this.uid}.`; const inst = instantiate(key, prefix); this.graph = { ...this.graph, atoms: [...this.graph.atoms, ...inst.atoms], bonds: [...this.graph.bonds, ...inst.bonds] };
    const body = { id: `body${this.uid}`, atoms: inst.atoms.map((a) => a.id), pos: [...pos], quat: [...quat], local: inst.local, tag }; this.bodies.set(body.id, body); this._f = null; this._dg = null; this.notify(); return body.id;
  }
  /** The radical formed by removing hydrogen `hId` (an atom id of template(smiles)) from the substrate. */
  addRadical(smiles, hId, pos, quat, tag) { return this.addSpecies(radicalTemplate(smiles, hId), pos, quat ?? QI, tag); }
  bodyOfAtom(id) { for (const b of this.bodies.values()) if (b.atoms.includes(id)) return b; return null; }
  entryOfAtom(id) { return this.cxs.findIndex((e) => e.cx.atoms.includes(id)); }
  removeBody(id) { const b = this.bodies.get(id); if (!b) return; const s = new Set(b.atoms); this.graph = { ...this.graph, atoms: this.graph.atoms.filter((a) => !s.has(a.id)), bonds: this.graph.bonds.filter((x) => !s.has(x.a) && !s.has(x.b)) }; this.bodies.delete(id); this._f = null; this._dg = null; this.notify(); }
  // ---- one MOLECULE at a time: select (tap), turn about its own centre, delete (the floating tools beside it) -----------------------------------------------
  /** Select the molecule that owns atom `id` (null clears).  Selecting never engages or advances anything. */
  selectMol(id) { const v = id && this.graph.atoms.some((a) => a.id === id) ? id : null; if (v === this.selMol) return; this.selMol = v; this.notify(); }
  /** The selected species with what can be done to it, or null.  free: a free body; fission: an unbroken Bond Fission molecule; otherwise it is part of a running reaction. */
  selectedMol() {
    const id = this.selMol; if (!id) return null; const g = this.displayGraph(); if (!g.atoms.some((a) => a.id === id)) return null; const ids = components(g).find((c) => c.includes(id)); if (!ids) return null;
    const co = this.frame.coords; const info = identify(g, ids); const body = this.bodyOfAtom(id); const ci = this.entryOfAtom(id); const e = ci >= 0 ? this.cxs[ci] : null;
    const kind = body ? "free" : e && e.cx.kind === "fission" && e.cx.atoms.length === ids.length && e.xi <= 0.001 && e.locked ? "fission" : "busy";
    const pts = ids.map((a) => co[a]).filter(Boolean); const center = pts.length ? scale(pts.reduce((m, p) => add(m, p), [0, 0, 0]), 1 / pts.length) : [0, 0, 0];
    return { atom: id, atoms: ids, kind, rotatable: kind !== "busy" && ids.length > 1, deletable: kind !== "busy", label: info.display, name: info.name ?? "", center,
      why: kind === "busy" ? (e && e.cx.kind === "fission" ? "Rejoin the bond first; then this molecule can be turned or deleted." : "This species is part of a reaction that is running; separate it first.") : "" };
  }
  /** Turn ONLY the molecule that owns `id` about its own centre (basis = the camera: dx turns about the view's up axis, dy about its right axis).  Never touches a reaction coordinate. */
  rotateMol(id, dx, dy, basis, k = 0.014) {
    const m = this.selectedMol(); if (!m || m.atom !== id && !m.atoms.includes(id) || !m.rotatable) return false;
    const turn = (q) => qNorm(qMul(qAxisAngle(basis.up, dx * k), qMul(qAxisAngle(basis.right, dy * k), q)));
    if (m.kind === "free") { const b = this.bodyOfAtom(id); b.quat = turn(b.quat); }
    else { const i = this.entryOfAtom(id); const e = this.cxs[i]; const sp = e.cx.spec; const body = e.saved[0]; this.release(e, true); body.quat = turn(body.quat); const n = this.engageFission(body.id, { a: sp.A, b: sp.B, mode: sp.mode, to: sp.to, locked: e.locked, anchor: "mid" }); this.cxs.splice(i, 0, this.cxs.pop()); if (e.tag) n.tag = e.tag; }
    this._f = null; this._dg = null; this.hint = null; this.notify(); return true;
  }
  /** Delete ONLY the selected molecule (the other species keep their atoms, bonds and poses).  Back (Fine control) brings it back. */
  deleteMol(id = this.selMol) {
    const m = this.selectedMol(); if (!m || !m.atoms.includes(id)) return { ok: false, reason: "Nothing selected." }; if (!m.deletable) return { ok: false, reason: m.why };
    if (!this.cxs.length) this.history.push(this.snapshot());
    if (m.kind === "free") this.removeBody(this.bodyOfAtom(id).id);
    else { const i = this.entryOfAtom(id); const e = this.cxs[i]; this.release(e, true); for (const b of e.saved) this.removeBody(b.id); }
    this.selection = this.selection.filter((a) => this.graph.atoms.some((x) => x.id === a)); this.selMol = null; this.hint = null; this.tween.cancel();
    if (!this.uvTargets().length && !this.cxs.some((c) => c.cx.kind === "fission" && !c.locked)) { this._uvPose = null; this.uv = { ...this.uv, on: false }; }
    this._f = null; this._dg = null; this.notify(); return { ok: true };
  }
  get selected() { return this.selection[this.selection.length - 1] ?? null; }
  /** Select / deselect an atom (at most two at a time: the pair a "Bring together" acts on). */
  toggleSelect(id) { const i = this.selection.indexOf(id); if (i >= 0) this.selection.splice(i, 1); else { this.selection.push(id); if (this.selection.length > 2) this.selection.shift(); } this.notify(); }
  // ---- snapshots / history ----------------------------------------------------------------------------------------------------------------------
  snapshot() { return clone({ graph: this.graph, bodies: [...this.bodies.values()], events: this.events, uv: this.uv, stage: this.stage, uid: this.uid }); }
  restore(s) { const c = clone(s); this.graph = c.graph; this.bodies = new Map(c.bodies.map((b) => [b.id, b])); this.events = c.events; this.uv = c.uv; this.stage = c.stage; this.uid = c.uid; this.cxs = []; this.hint = null; this._f = null; this._dg = null; this.notify(); }
  /** Back: disengage a complex (free pose restored) or return to the state before the last committed step. */
  undo() { if (this.cxs.length) { for (const e of [...this.cxs]) if (!e.locked) this.release(e, true); this.hint = null; this.notify(); return "released"; } const s = this.history.pop(); if (s) { this.restore(s); return "undone"; } return null; }
  // ---- frame -----------------------------------------------------------------------------------------------------------------------------------
  displayGraph() {
    if (this._dg && this._dgv === this.version) return this._dg; let g = this.graph;
    for (const e of this.cxs) if (e.xi >= 0.999) g = applyElementary(g, e.cx.step); this._dg = g; this._dgv = this.version; return g;
  }
  /** Everything the renderer and the info row need, recomputed only when the version changes: world coordinates, bonds (full / partial), complexes' state. */
  get frame() {
    if (this._f && this._fv === this.version) return this._f; const coords = {}; const bonds = []; const inCx = new Set();
    for (const b of this.bodies.values()) for (const id of b.atoms) coords[id] = add(b.pos, qRotate(b.quat, b.local[id]));
    const cxs = this.cxs.map((e, i) => { const ev = evaluate(e.cx, e.xi); Object.assign(coords, ev.coords); for (const id of e.cx.atoms) inCx.add(id); for (const b of ev.bonds) bonds.push(b); return { index: i, xi: ev.xi, stage: ev.stage, ts: ev.ts, tsAtom: ev.tsAtom, kind: e.cx.kind, g: ev.g, beta: ev.beta, excited: !!e.excited, needsPhoton: !!e.needsPhoton, locked: !!e.locked, mode: e.cx.spec.mode ?? null, sites: e.cx.sites, e: e.cx.e, xiEngage: e.cx.xiEngage }; });
    for (const b of this.graph.bonds) if (!inCx.has(b.a) && !inCx.has(b.b)) bonds.push({ a: b.a, b: b.b, order: b.order, p: 1 });
    this._f = { coords, bonds, cxs }; this._fv = this.version; return this._f;
  }
  worldOf(id) { return this.frame.coords[id]; }
  attrs(id) { const g = this.displayGraph(); const a = g.atoms.find((x) => x.id === id); return a ? { el: a.el, charge: a.charge ?? 0, rad: a.rad ?? 0 } : null; }
  /** Connected components of the DISPLAYED graph with their identity, the body (free) or complex they belong to. */
  species() {
    const g = this.displayGraph(); return components(g).map((ids) => { const info = identify(g, ids); const body = [...this.bodies.values()].find((b) => b.atoms.includes(ids[0])); const cxi = this.entryOfAtom(ids[0]); return { ...info, bodyId: body?.id ?? null, cx: cxi >= 0 ? cxi : null }; });
  }
  radicalPopulation() { const g = this.displayGraph(); return components(g).filter((ids) => ids.some((id) => (g.atoms.find((a) => a.id === id).rad ?? 0) > 0)).length; }
  radicalAtoms() { return this.displayGraph().atoms.filter((a) => (a.rad ?? 0) > 0).map((a) => a.id); }
  // ---- complexes -------------------------------------------------------------------------------------------------------------------------------
  worldNow() { const w = {}; for (const b of this.bodies.values()) for (const id of b.atoms) w[id] = add(b.pos, qRotate(b.quat, b.local[id])); return w; }
  /** Engage a reaction complex for `spec` between free bodies.  opts.target = index of the stationary fragment, opts.extra = flags. */
  engage(spec, opts = {}) {
    const W = this.worldNow(); const pre = this.snapshot(); const involved = [...new Set(Object.values(spec).filter((v) => typeof v === "string" && this.bodyOfAtom(v)).map((v) => this.bodyOfAtom(v).id))];
    const cx = buildComplex(spec, this.graph, W, { target: opts.target ?? 0, anchor: opts.anchor });
    const compsOf = (g) => components(g).filter((c) => c.some((id) => cx.atoms.includes(id))); const prodG = productGraph(cx);
    const entry = { cx, eq: { reactants: compsOf(this.graph).map((ids) => identify(this.graph, ids)), products: compsOf(prodG).map((ids) => identify(prodG, ids)) }, xi: cx.xiEngage, saved: involved.map((id) => this.bodies.get(id)), pre, locked: !!opts.locked, needsPhoton: !!opts.needsPhoton, excited: !!opts.excited, product: productGraph(cx), tag: opts.tag ?? null };
    for (const id of involved) this.bodies.delete(id); this.cxs.push(entry); this.hint = null; this._f = null; this._dg = null; this.notify(); return entry;
  }
  /** Fission complex (Bond Fission tab / Initiation): the bond between atoms a and b of one free molecule. */
  engageFission(bodyId, { a, b, mode = "homolytic", to = null, locked = true, needsPhoton = false, excited = false, anchor = "mid" }) {
    const body = this.bodies.get(bodyId); const ids = body.atoms; const A = a ?? ids[0]; const B = b ?? ids[1];
    return this.engage({ kind: "fission", A, B, mode, to }, { locked, needsPhoton, excited, anchor, target: 0 });
  }
  release(entry, quiet = false) { // disengage at the engagement pose: the saved bodies come back unchanged
    const i = this.cxs.indexOf(entry); if (i < 0) return; this.cxs.splice(i, 1); for (const b of entry.saved) this.bodies.set(b.id, b); this._f = null; this._dg = null; if (!quiet) this.notify();
  }
  /** Commit a complex that reached xi = 1: the graph takes the product connectivity, new free bodies are made from the real coordinates (no jump). */
  commit(entry) {
    const ev = evaluate(entry.cx, 1); const before = this.graph; const prod = entry.product; const compsBefore = components(before).filter((c) => c.some((id) => entry.cx.atoms.includes(id)));
    const reactants = compsBefore.map((ids) => identify(before, ids)); const afterComps = components(prod).filter((c) => c.some((id) => entry.cx.atoms.includes(id))); const products = afterComps.map((ids) => identify(prod, ids));
    this.history.push(entry.pre); if (this.history.length > 60) this.history.shift();
    this.graph = prod; this.cxs.splice(this.cxs.indexOf(entry), 1);
    for (const ids of afterComps) { const pts = ids.map((id) => ev.coords[id]); const c = centroid(pts); const local = {}; for (const id of ids) local[id] = sub(ev.coords[id], c); const id = `body${++this.uid}`; this.bodies.set(id, { id, atoms: ids, pos: c, quat: QI, local, tag: null }); }
    const cons = conservationR(before, prod); const ev2 = { seq: this.events.length + 1, kind: entry.cx.kind, mode: entry.cx.spec.mode ?? null, stage: STAGE_OF_KIND[entry.cx.kind], spec: entry.cx.spec, step: entry.cx.step, reactants, products, radicalsBefore: radicalCount(before), radicalsAfter: radicalCount(prod), radicalDelta: cons.radicals, conserved: cons.atoms && cons.charge && cons.electrons, atoms: entry.cx.atoms.length };
    this.events.push(ev2); this.hint = null; this._f = null; this._dg = null; this.notify(); return ev2;
  }
  /** Pointer released / key confirmed: every complex sitting at xi = 1 is committed. */
  endDrag() { let n = 0; for (const e of [...this.cxs]) if (e.xi >= 0.999 && !e.locked) { this.commit(e); n += 1; } return n; }
  setXi(i, xi, { commitAtOne = false } = {}) {
    const e = this.cxs[i]; if (!e) return false; if (e.needsPhoton && xi > 0) { this.hint = { kind: "photon", text: "This bond only breaks after it absorbs a photon: switch the UV on, aim it at the molecule and press Absorb a photon." }; this.notify(); return false; }
    const lo = e.cx.kind === "fission" ? 0 : e.cx.xiEngage; e.xi = Math.max(lo, Math.min(1, xi)); this._f = null; this._dg = null; this.notify(); if (commitAtOne && e.xi >= 0.999) this.endDrag(); return true;
  }
  nudgeXi(i, d) { const e = this.cxs[i]; return e ? this.setXi(i, e.xi + d) : false; }
  /** Progress towards the end of the pathway (0..1) of the first complex, for "Next stage" style controls. */
  // ---- gestures --------------------------------------------------------------------------------------------------------------------------------
  /** One drag step on atom `id`.  basis = { right, up, forward, worldPerPixel }.  Free body: move / spin; complex: xi.  Returns what happened. */
  dragAtom(id, dx, dy, basis, { mode = "move", depth = false } = {}) {
    const ci = this.entryOfAtom(id);
    if (ci >= 0) return this.dragComplex(ci, id, dx, dy, basis);
    const body = this.bodyOfAtom(id); if (!body) return { kind: "none" };
    if (depth) body.pos = clampV(add(body.pos, scale(basis.forward, -dy * basis.worldPerPixel * 1.2)));
    else if (mode === "spin" && body.atoms.length > 1) { const k = 0.012; const qx = qAxisAngle(basis.up, dx * k); const qy = qAxisAngle(basis.right, dy * k); body.quat = qNorm(qMul(qx, qMul(qy, body.quat))); }
    else body.pos = clampV(add(body.pos, add(scale(basis.right, dx * basis.worldPerPixel), scale(basis.up, -dy * basis.worldPerPixel))));
    this._f = null; this.afterFree(body); this.notify(); return { kind: "free", body: body.id };
  }
  /** Dragging an atom of an engaged complex maps the pointer to xi (the on-screen direction of the reaction axis is the drag direction). */
  dragComplex(ci, id, dx, dy, basis) {
    const e = this.cxs[ci]; const cx = e.cx; if (e.needsPhoton) { this.hint = { kind: "photon", text: "This bond only breaks after it absorbs a photon: switch the UV on, aim it at the molecule and press Absorb a photon." }; this.notify(); return { kind: "locked" }; }
    const f = this.frame.cxs[ci]; const co = this.frame.coords; let u; // world unit vector: the direction that increases xi for the dragged atom
    if (cx.kind === "fission") { const other = cx.sites.find((s) => s !== id) ?? cx.sites[1]; const d = sub(co[id], co[other]); u = len(d) > 1e-6 ? norm(d) : cx.e; if (cx.sites[0] === id && dot(u, cx.e) > 0 && len(d) < 1e-6) u = scale(cx.e, -1); }
    else { const k = cx.sites.indexOf(id); const probe = cx.frags[cx.mover].sites[0]; const pIdx = cx.sites.indexOf(probe); const anchor = cx.aIdx >= 0 ? cx.aIdx : 0; const z = cx.P.Z(f.xi); const sgn = Math.sign(z[pIdx] - z[anchor]) || 1; const inMover = cx.frags[cx.mover].atoms.includes(id); u = scale(cx.e, inMover ? -sgn : sgn); void k; }
    // project u on the screen plane
    const ux = dot(u, basis.right); const uy = dot(u, basis.up); let sl = Math.hypot(ux, uy); let sx = ux / (sl || 1); let sy = uy / (sl || 1); if (sl < 0.2) { sx = 0; sy = 1; sl = 1; }
    const along = (dx * sx + dy * -sy) * basis.worldPerPixel; // screen y grows downwards
    const dxi = along / SXI; const before = e.xi; const ok = this.setXi(ci, e.xi + dxi); const e2 = this.cxs[ci];
    if (ok && e2 && e2.xi <= e2.cx.xiEngage + 1e-9 && e2.cx.kind !== "fission" && dxi < 0 && !e2.locked) { this.release(e2); return { kind: "released", body: e2.saved[e2.cx.mover]?.id ?? null }; }
    return { kind: "complex", index: ci, xi: e2?.xi ?? before };
  }
  /** After a free move: look for a valid engagement, else apply contact repulsion and compute the hint. */
  afterFree(body) {
    this.hint = null; if (this.cxs.length) { this._contact(body); return; }
    const W = this.worldNow(); const g = this.graph; let best = null; let near = null;
    const reactive = (id) => { const a = g.atoms.find((x) => x.id === id); return (a.rad ?? 0) > 0 || a.el === "H" || ["Cl", "Br"].includes(a.el); };
    for (const other of this.bodies.values()) { if (other.id === body.id) continue;
      for (const a of body.atoms) for (const b of other.atoms) {
        if (this._only && !(this._only.includes(a) && this._only.includes(b))) continue; const d = len(sub(W[a], W[b])); if (d > 7) continue; const A = g.atoms.find((x) => x.id === a); const B = g.atoms.find((x) => x.id === b);
        if (!((A.rad ?? 0) > 0 || (B.rad ?? 0) > 0)) continue; if (!reactive(a) || !reactive(b)) continue;
        const spec = classify(g, a, b);
        if (spec.unsupported) { if (d < 4.6 && (!near || d < near.d)) near = { d, text: spec.reason }; continue; }
        if (this.stage === "initiation" && spec.kind !== "hat") { /* the initiation stage still allows every pathway */ }
        const t = approachTest(g, spec, W);
        if (t.ok) { const tgtFrag = this._targetFor(spec, body, other); if (!best || t.sep < best.sep) best = { spec, sep: t.sep, target: tgtFrag }; } else if (d < 4.3 && (!near || d < near.d)) near = { d, text: spec.kind === "hat" ? "Come in along the line of the C–H bond: a radical abstracts a hydrogen atom from the side away from carbon." : spec.kind === "transfer" ? "Approach along the axis of the Cl–Cl bond from outside it, towards the lobe of the singly occupied p orbital (perpendicular to the plane of the radical)." : "Bring the two radical centres together end-on: along the axis of the singly occupied orbital." };
      } }
    if (best) { this.engage(best.spec, { target: best.target }); return; }
    if (near) this.hint = { kind: "approach", text: near.text }; this._contact(body);
  }
  _targetFor(spec, mover, other) { // index of the stationary fragment in the complex: the fragment that belongs to the body that is NOT being dragged
    const tmp = buildComplexFragments(spec, this.graph); const inOther = (f) => f.atoms.some((id) => other.atoms.includes(id)); const i = tmp.findIndex(inOther); void mover; return i >= 0 ? i : 0;
  }
  _contact(body) { // soft contact repulsion between free bodies (vdW-like radii): overlapping atoms never create chemistry
    const W = this.worldNow(); const g = this.graph; const el = (id) => g.atoms.find((a) => a.id === id).el;
    for (let it = 0; it < 4; it += 1) { let moved = false;
      for (const other of this.bodies.values()) { if (other.id === body.id) continue;
        let worst = null; for (const a of body.atoms) for (const b of other.atoms) { const min = 0.8 * (elementStyle(el(a)).vdw + elementStyle(el(b)).vdw); const d = len(sub(W[a], W[b])); if (d < min && (!worst || min - d > worst.def)) worst = { a, b, def: min - d, d }; }
        if (worst) { let n = sub(W[worst.a], W[worst.b]); n = len(n) < 1e-6 ? [0, 1, 0] : norm(n); body.pos = clampV(add(body.pos, scale(n, worst.def))); for (const a of body.atoms) W[a] = add(body.pos, qRotate(body.quat, body.local[a])); moved = true; } }
      if (!moved) break; }
    this._f = null;
  }
  // ---- an alternative to precise dragging: bring a chosen (or the default) supported pair together ---------------------------------------------------------
  /** Plan the move that puts the pair (a, b) at the start of its approach cone: { id, from, to } poses of the mover, or { reason }. */
  planBring(a, b, swap = false, _inner = false) {
    if (!_inner) { const p1 = this.planBring(a, b, false, true); if (p1.reason) return p1; const p2 = this.planBring(a, b, true, true); if (p2.reason) return p1;
      const spec = classify(this.graph, a, b); const valid = (pl) => { const bd = this.bodies.get(pl.id); const W = this.worldNow(); for (const id of bd.atoms) W[id] = add(pl.to.pos, qRotate(pl.to.quat, bd.local[id])); try { return approachTest(this.graph, spec, W).ok; } catch { return false; } };
      const v1 = valid(p1); const v2 = valid(p2); if (v1 !== v2) return v1 ? p1 : p2; return (p1.clear ?? 0) >= (p2.clear ?? 0) ? p1 : p2; }
    const g = this.graph; const spec = classify(g, a, b); if (spec.unsupported) return { reason: spec.reason }; const W = this.worldNow(); const A = this.bodyOfAtom(a); const B = this.bodyOfAtom(b); if (!A || !B) return { reason: "Both species must be free molecules." };
    if (A.id === B.id) return { reason: "Those two atoms belong to the same molecule." };
    const mover = swap ? (A.atoms.length <= B.atoms.length ? B : A) : (A.atoms.length <= B.atoms.length ? A : B); const stay = mover === A ? B : A; const mAtom = mover === A ? a : b; const sAtom = mover === A ? b : a; const D = 3.7; let axisMover = null; let dir; // dir: unit vector from the stationary reacting atom towards where the mover should be
    const nb = (id) => neighbours(g, id).map((n) => n.other);
    if (spec.kind === "hat") { const C = spec.C; const T = spec.T; if (mover.atoms.includes(spec.Y)) dir = norm(sub(W[T], W[C])); else { dir = norm(sub(W[spec.Y], W[T])); } }
    else if (spec.kind === "transfer") { if (mover.atoms.includes(spec.Y)) { const n = radicalAxis(W, spec.C, nb(spec.C)); const toT = sub(W[spec.T], W[spec.C]); dir = dot(n, toT) >= 0 ? scale(n, -1) : n; } else { dir = norm(sub(W[spec.T], W[spec.Y])); axisMover = { atom: spec.C, to: scale(dir, -1) }; } }
    else { const stayIsC = g.atoms.find((x) => x.id === sAtom).el === "C"; if (stayIsC) { const n = radicalAxis(W, sAtom, nb(sAtom)); dir = dot(n, sub(W[mAtom], W[sAtom])) >= 0 ? n : scale(n, -1); } else dir = norm(sub(W[mAtom], W[sAtom])); if (g.atoms.find((x) => x.id === mAtom).el === "C") axisMover = { atom: mAtom, to: scale(dir, -1) }; }
    if (spec.kind === "transfer" && mover.atoms.includes(spec.Y)) axisMover = { atom: spec.Y, line: true }; if (spec.kind === "hat" && mover.atoms.includes(spec.Y)) axisMover = null;
    let q = [...mover.quat];
    if (axisMover?.to) { const ax = radicalAxis(W, axisMover.atom, nb(axisMover.atom)); const cur = dot(ax, axisMover.to) >= 0 ? ax : scale(ax, -1); q = qNorm(qMul(qFromTo(cur, axisMover.to), q)); }
    else if (spec.kind === "transfer" && mover.atoms.includes(spec.Y)) { const along = norm(sub(W[spec.Y], W[spec.T])); q = qNorm(qMul(qFromTo(along, dir), q)); }
    const place = (dv, qq) => { const Wr = {}; for (const id of mover.atoms) Wr[id] = add(mover.pos, qRotate(qq, mover.local[id])); const target = add(W[sAtom], scale(dv, D)); const posNew = add(mover.pos, sub(target, Wr[mAtom])); let clear = 9; for (const id of mover.atoms) { const p = add(posNew, qRotate(qq, mover.local[id])); for (const o of g.atoms) if (!mover.atoms.includes(o.id) && o.id !== sAtom) clear = Math.min(clear, dist3(p, W[o.id])); } return { posNew, clear }; };
    let pl = place(dir, q);
    if (spec.kind === "recombine" && axisMover?.to && g.atoms.find((x) => x.id === sAtom).el === "C") { const dir2 = scale(dir, -1); const ax = radicalAxis(W, axisMover.atom, nb(axisMover.atom)); const cur = dot(ax, dir2) <= 0 ? ax : scale(ax, -1); const q2 = qNorm(qMul(qFromTo(cur, dir2 && scale(dir2, -1)), mover.quat)); const pl2 = place(dir2, q2); if (pl2.clear > pl.clear + 0.3) { dir = dir2; q = q2; pl = pl2; } }
    const posNew = pl.posNew;
    void stay; return { pair: [a, b], clear: pl.clear, id: mover.id, from: { pos: [...mover.pos], quat: [...mover.quat] }, to: { pos: clampV(posNew), quat: q } };
  }
  applyPlan(plan, t) { const b = this.bodies.get(plan.id); if (!b) return false; b.pos = [0, 1, 2].map((i) => plan.from.pos[i] + (plan.to.pos[i] - plan.from.pos[i]) * t); b.quat = t >= 1 ? [...plan.to.quat] : qSlerp(plan.from.quat, plan.to.quat, t); this._f = null; this._only = plan.pair ?? null; try { this.afterFree(b); } finally { this._only = null; } this.notify(); return true; }
  // ---- drag-and-drop connection: bring two compatible species close and they connect ------------------------------------------------------------------------------
  /** The nearest SUPPORTED reacting pair between `body` and the other free bodies within `range` angstrom, or the nearest unsupported one (for the friendly message). */
  findPair(body, range = 6.2) {
    const W = this.worldNow(); const g = this.graph; let best = null; let bad = null;
    for (const other of this.bodies.values()) { if (other.id === body.id) continue;
      for (const a of body.atoms) for (const b of other.atoms) { const A = g.atoms.find((x) => x.id === a); const B = g.atoms.find((x) => x.id === b); if (!((A.rad ?? 0) > 0 || (B.rad ?? 0) > 0)) continue;
        const d = len(sub(W[a], W[b])); if (d > range) continue; const spec = classify(g, a, b);
        if (spec.unsupported) { if (!bad || d < bad.d) bad = { a, b, d, reason: spec.reason, other: other.id }; continue; } if (!best || d < best.d) best = { a, b, d, spec, other: other.id }; } }
    return { best, bad };
  }
  /** After a free body is dropped (or released): connect it to a compatible partner (engage, then play the reaction through), or say why not and bounce it away. */
  dropped(bodyId, { play = true } = {}) {
    const body = this.bodies.get(bodyId); if (!body || this.cxs.length) return { ok: false };
    const { best, bad } = this.findPair(body); const name = (id) => this.species().find((s) => s.ids.includes(id))?.display ?? "this species";
    if (best) { const plan = this.planBring(best.a, best.b); if (plan.reason) { this.hint = { kind: "nopath", text: plan.reason }; this.notify(); return { ok: false, reason: plan.reason }; }
      this.hint = null; return { ok: true, pair: [best.a, best.b], plan, play: play ? this.connect(plan) : null }; }
    if (bad && bad.d < 4.8) { const text = `${name(bad.a)} and ${name(bad.b)}: no supported pathway here.`; this.hint = { kind: "nopath", text }; this.bounce(body, bad); this.notify(); return { ok: false, reason: text, bounced: true }; }
    return { ok: false };
  }
  /** Move the body away from the partner it cannot react with (animated). */
  bounce(body, bad) { const W = this.worldNow(); let n = sub(W[bad.a], W[bad.b]); n = len(n) < 1e-6 ? [0, 1, 0] : norm(n); const from = [...body.pos]; const to = clampV(add(from, scale(n, Math.max(0.6, 4.8 - bad.d)))); return this.tween.run(450, (k) => { body.pos = [0, 1, 2].map((i) => from[i] + (to[i] - from[i]) * k); this._f = null; this.notify(); }, { instant: this.instant }); }
  /** Animate the planned approach, then play the reaction coordinate through to the products and commit them.  Resolves true when committed; a grab (cancel) stops it. */
  async connect(plan) {
    const inst = this.instant; const ok = await this.tween.run(650, (k) => this.applyPlan(plan, k), { instant: inst }); if (!ok || !this.cxs.length) return false;
    const e = this.cxs[0]; const lo = e.xi; const done = await this.tween.run(2400, (k) => this.setXi(0, lo + (1 - lo) * k), { instant: inst }); if (!done) return false; this.endDrag(); return true;
  }
  cancelAnim() { this.tween.cancel(); }
  // ---- UV (initiation) -------------------------------------------------------------------------------------------------------------------------
  setUv(on) { const was = this.uv.on; this.uv = { ...this.uv, on: !!on }; if (!on && was) { this.tween.cancel(); for (const e of [...this.cxs]) if (e.cx.kind === "fission" && !e.locked && e.xi < 0.999) this.release(e, true); } /* UV off before the bond has gone: the molecule is exactly as it was */ this.notify(); if (on && !was && this.uvAuto !== false) this.uvRun(); }
  /** UV on: for each halogen molecule the light reaches, a photon is absorbed (conceptual), the molecule is excited, then the bond splits homolytically over a couple of seconds. */
  async uvRun() {
    if (this._uvBusy) return; this._uvBusy = true;
    try { while (this.uv.on && !this.cxs.length && this.uvTargets().length) {
      if (!this.instant) { const ok = await this.tween.run(900, () => {}, {}); if (!ok || !this.uv.on) break; }
      const r = this.absorbPhoton(); if (!r.ok) break; const ok2 = await this.tween.run(2300, (k) => this.setXi(0, k), { instant: this.instant }); if (!ok2) { break; } this.endDrag(); }
    } finally { this._uvBusy = false; }
  }
  _dragUvUnused(which, dx, dy, basis) { const p = which === "lamp" ? this.uv.lamp : this.uv.aim; const np = clampV(add(p, add(scale(basis.right, dx * basis.worldPerPixel), scale(basis.up, -dy * basis.worldPerPixel)))); this.uv = { ...this.uv, [which]: np }; this.notify(); }
  /** Halogen molecules (X2) in the scene: the UV light acts on them (a photon is a conceptual energy input, not a cutter). */
  uvTargets() { const g = this.graph; return [...this.bodies.values()].filter((b) => { if (b.atoms.length !== 2) return false; const [x, y] = b.atoms.map((id) => g.atoms.find((a) => a.id === id)); return x.el === y.el && ["Cl", "Br"].includes(x.el); }); }
  /** Lamp ABOVE the first halogen molecule, beam straight down onto it; null when there is no halogen molecule. */
  uvPose() { const t = this.uvTargets()[0]; const W = this.worldNow(); let m = null; let target = null;
    if (t) { m = scale(add(W[t.atoms[0]], W[t.atoms[1]]), 0.5); target = t.id; } else { const e = this.cxs.find((c) => c.cx.kind === "fission" && !c.locked); if (e) { const co = this.frame.coords; const [a, b] = e.cx.sites; m = scale(add(co[a], co[b]), 0.5); } }
    if (m) this._uvPose = { lamp: [m[0], m[1] + 3.1, m[2]], aim: m, target }; return this._uvPose ?? null; } // the lamp stays where it was once the molecule has split
  /** A conceptual photon absorption: allowed only while the UV is on and aimed at a halogen molecule.  The bond is then "excited" and its fission coordinate unlocks. */
  absorbPhoton() {
    if (!this.uv.on) return { ok: false, reason: "Switch the UV on first." }; const t = this.uvTargets()[0]; if (!t) return { ok: false, reason: "There is no halogen molecule for the light to act on." };
    this.photons += 1; const entry = this.engageFission(t.id, { mode: "homolytic", locked: false, needsPhoton: false, excited: true, anchor: "mid" }); return { ok: true, entry };
  }
  // ---- helpers ----------------------------------------------------------------------------------------------------------------------------------
  validate() { const v = validateMoleculeR(this.displayGraph()); return v; }
  counters() {
    const ev = this.events; const hat = ev.filter((e) => e.kind === "hat").length; const transfer = ev.filter((e) => e.kind === "transfer").length; const term = ev.filter((e) => e.kind === "recombine").length; const init = ev.filter((e) => e.kind === "fission").length;
    return { initiation: init, propagation1: hat, propagation2: transfer, termination: term, cycles: Math.min(hat, transfer), hydrogenHalide: hat, halogenoalkane: transfer + ev.filter((e) => e.kind === "recombine" && e.products.some((p) => /Cl|Br/.test(p.formula) && /C/.test(p.formula))).length, radicals: this.radicalPopulation() };
  }
}
// small helper used by _targetFor without building the full complex: the fragments' atom sets of a spec
function buildComplexFragments(spec, g) {
  const comp = (id) => components(g).find((c) => c.includes(id)) ?? [id];
  if (spec.kind === "hat") return [{ atoms: comp(spec.C) }, { atoms: [spec.Y] }]; if (spec.kind === "transfer") return [{ atoms: comp(spec.C) }, { atoms: [spec.T, spec.Y] }]; if (spec.kind === "recombine") return [{ atoms: comp(spec.A) }, { atoms: comp(spec.B) }]; return [{ atoms: comp(spec.A) }];
}
export { subgraph, XI_MIN, cross };
