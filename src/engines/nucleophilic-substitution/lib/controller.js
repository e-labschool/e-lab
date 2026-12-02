// REACTION CONTROLLER: the ONE authoritative reaction state of a workspace and every way of changing it.  Plain JS (no React, no three) so the whole
// drag-and-react system is testable in Node with a synthetic camera basis.
//   xi            the single reaction coordinate, 0 .. number of elementary steps.  Only the user's input (drag / keys / slider / stage buttons / demo) changes it.
//   engaged       false = PHASE A (free 3D exploration: the nucleophile has a free pose, contact repulsion explains blocked approaches)
//                 true  = PHASE B (the nucleophile is on the reaction pathway: its position is a function of xi, nothing else)
//   sub           the substrate's pose in the world; the camera is NOT part of this state, so rotating the camera can never move xi.
// All coordinates handled here are in the reaction FRAME (reacting carbon at the origin, leaving group on +z); the substrate pose maps frame -> world.
import { buildSystem, validateSystem } from "./system.js";
import { components } from "../../hydrocarbon-studio/lib/molecularGraph.js";
import { rsLabel, stereocentres, relationship } from "../../isomerism-explorer/lib/stereo.js";
import { buildPathway, evaluate, makeEngagement, engagedPose, homeFreePose, localT, stepIndexAt, protonFrame, R_START, groupLocal, nuMap, alignedQuat } from "./geometry.js";
import { approachOf, inApproachRegion, resolveContacts, stericAccessibility } from "./analysis.js";
import { invertMonotone, clamp } from "../../../lib/reactions/pchip.js";
import { qAxisAngle, qMul, qRotate, qConj, qNorm, qSlerp, add, sub, scale, norm, dot, len, lerp } from "../../isomerism-explorer/lib/vec.js";
import { addTicker, ease } from "./clock.js";

const SUB_HOME = { pos: [0, 0, 0], quat: qAxisAngle([0, 1, 0], Math.PI / 2) }; // frame +z (the leaving group) points to the world's right (+x)
const FREE_HOME = [-1.4, 1.9, -3.9]; // frame coordinates: behind the carbon, above and off-axis, so the student has to find the backside

export const MESSAGES = {
  start: "Drag the nucleophile towards the carbon that bears the leaving group. Rotate the view (drag the background) to judge the direction.",
  far: "The nucleophile is far from the carbon. Move it closer.",
  oblique: "Not yet opposite the leaving group. Move the nucleophile so that Nu, C and the leaving group are in a straight line.",
  side: "From the side, the carbon is shielded by its own substituents and the nucleophile cannot reach it. Look for the approach opposite the leaving group.",
  frontside: "Frontside approach: the nucleophile meets the electron-rich leaving group and the occupied C–X bonding region, and the lobe of the C–X antibonding orbital that can accept electrons points to the opposite side. The conventional SN2 pathway is strongly disfavoured from here.",
  blocked: "The atoms of the substrate block this direction (their electron clouds overlap). Contact repulsion pushes the nucleophile away; no bond forms by proximity alone.",
  noPathway: "Ordinary SN2 substitution is not offered at this carbon: three alkyl groups surround it and block the backside. The real geometry is measured in the accessibility meter. (The same substrate can react by SN1 under ionising conditions.)",
  engaged: "On the reaction pathway: keep dragging along the axis to advance, drag back to retreat. Rotating the view does not change the reaction.",
};

export class Controller {
  constructor(example, { onChange } = {}) {
    this.example = example; this.sys = buildSystem(example); this.path = buildPathway(this.sys); const v = validateSystem(this.sys); if (!v.ok) throw new Error(`invalid system: ${v.problems.join("; ")}`);
    this.listeners = new Set(); if (onChange) this.listeners.add(onChange); this.tween = null; this.version = 0; this.sterics = null; this.saved = [];
    this.reset(false);
  }
  // ---------------------------------------------------------------- state
  reset(animate = false) {
    this.cancelTween(); this.xi = 0; this.engaged = false; this.eng = null; this.sub = { pos: SUB_HOME.pos.slice(), quat: SUB_HOME.quat.slice() }; this.face = this.defaultFace; this.contact = null; this.msg = "start"; this.hint = null; this.cueDone = { nu: false, lg: false, base: false };
    const pose = { pos: this.freeHome(this.face, 3.9), quat: homeFreePose(this.sys).quat }; this.free = pose; this.touched = false; this.recompute(); this.emit();
    void animate;
  }
  /** SN2: the nucleophile can only attack from the backside (-1).  SN1: the default is the SAME face the leaving group leaves from (+1): the nucleophile simply takes the place of the leaving group.
   *  The opposite face is equally open for a planar carbocation; for a chiral substrate it gives the other enantiomer, for an achiral one the same compound. */
  get defaultFace() { return this.sys.mech === "sn1" ? 1 : -1; }
  /** A free-nucleophile start position on the given face, off the axis and on the side away from the departing leaving group. */
  freeHome(face, z = 3.9) { const psi = this.path.psi; const u = [Math.cos(psi), Math.sin(psi)]; if (this.sys.mech === "sn1") return [-u[0] * 2.6, -u[1] * 2.6, face * (z + 1.0)]; return [FREE_HOME[0], FREE_HOME[1], face * z]; }
  /** Which atom group carries the "grab me" cue next: the first handle the learner has not used yet (leaving group in SN1 step 1, then the nucleophile, then the base). */
  cueTarget() { if (this.engaged) return null; const m = this.sys.mech; if (m === "sn1" && this.xi < this.lgStep + 1 - 1e-6) return this.cueDone.lg ? null : "lg"; if (this.nuStep >= 0 && Math.abs(this.xi - this.nuStep) < 1e-6) return this.cueDone.nu ? null : "nu"; return null; }
  /** Save the substitution product of the current attack (SN1 racemisation workspace).  Only once the nucleophile has bonded; stereo identity comes from the coordinates. */
  canSave() { const k = this.nuStep; return this.sys.mech === "sn1" && k > 0 && this.engaged && this.xi >= k + 1 - 1e-6; }
  saveProduct() {
    if (!this.canSave()) return null; const k = this.nuStep; const g = this.sys.states[k + 1]; const comp = components(g).find((x) => x.includes(this.sys.C)); const ids = new Set(comp);
    const graph = { ...g, atoms: g.atoms.filter((a) => ids.has(a.id)), bonds: g.bonds.filter((b) => ids.has(b.a) && ids.has(b.b)) }; const coords = {}; for (const id of ids) coords[id] = this.frame.coords[id].slice();
    const centre = stereocentres(graph).includes(this.sys.C) ? rsLabel(graph, coords, this.sys.C) : null; const rec = { n: this.saved.length + 1, face: this.face, label: centre, graph, coords }; this.saved = [...this.saved, rec]; this.version += 1; this.emit(); return rec;
  }
  clearSaved() { this.saved = []; this.version += 1; this.emit(); }
  /** How two saved products relate (computed from their coordinates). */
  savedRelation(i, j) { const a = this.saved[i]; const b = this.saved[j]; if (!a || !b) return null; return relationship(a.graph, a.coords, b.graph, b.coords); }
  get nuStep() { return this.path.steps.findIndex((s) => s.handleKind === "nu"); }
  get lgStep() { return this.path.steps.findIndex((s) => s.handleKind === "lg"); }
  get baseStep() { return this.path.steps.findIndex((s) => s.handleKind === "base"); }
  recompute() { this.frame = evaluate(this.sys, this.path, { xi: this.xi, engaged: this.engaged, eng: this.eng, free: this.free, faceHint: this.face }); this.version += 1; }
  emit() { for (const f of this.listeners) f(this); }
  subscribe(f) { this.listeners.add(f); return () => this.listeners.delete(f); }
  set(patch) { Object.assign(this, patch); this.recompute(); this.emit(); }
  cancelTween() { if (this.tween) { this.tween(); this.tween = null; } }
  worldOf(p) { return add(this.sub.pos, qRotate(this.sub.quat, p)); }
  frameOf(w) { return qRotate(qConj(this.sub.quat), sub(w, this.sub.pos)); }
  dirFrame(w) { return qRotate(qConj(this.sub.quat), w); }
  nuAtomFrame() { return this.frame.coords[this.sys.Nu]; }
  get stage() { return this.frame.stage; }
  /** Read-only snapshot for the UI / tests. */
  readout() {
    const f = this.frame; const c = f.coords; const a = approachOf(c[this.sys.Nu]); const sp = this.stericsNow();
    return { xi: this.xi, step: stepIndexAt(this.path, this.xi), engaged: this.engaged, stage: f.stage.id, stageLabel: f.stage.label, ts: !!f.stage.ts, intermediate: !!f.stage.intermediate, face: this.face, msg: this.msg, contact: !!this.contact,
      rNuC: len(c[this.sys.Nu]), rCX: len(sub(c[this.sys.X], c[this.sys.C])), angle: a.angle, approachClass: a.cls, steric: sp };
  }
  stericsNow() { if (this.sterics === null) this.sterics = stericAccessibility(this.sys); return this.sterics; }

  // ---------------------------------------------------------------- Phase A: free exploration
  moveFree(deltaFrame) { // translate the free nucleophile; contact repulsion, then the approach-region test
    if (this.engaged) return;
    const nm = this.sys.nuc; const L = groupLocal(nm, 0); const q = this.free.quat; const nuLocal = Object.keys(L).map((id) => ({ el: nm.atoms.find((x) => "n" + x.id.slice(1) === "n" + id.slice(1)).el, local: L[id] }));
    const subAtoms = this.sys.graph.atoms.filter((x) => !this.sys.nuAtoms.includes(x.id) && !this.sys.baseAtoms.includes(x.id)).map((x) => ({ id: x.id, el: x.el, pos: this.frame.coords[x.id] }));
    let pos = add(this.free.pos, deltaFrame); const res = resolveContacts(subAtoms, nuLocal, pos, (v) => qRotate(q, v)); pos = res.pos;
    this.free = { pos, quat: q }; this.contact = res.contacts.length ? res.contacts[0] : null; this.touched = true; this.cueDone.nu = true;
    this.recompute(); this.classify(); this.tryEngage(); this.emit();
  }
  classify() {
    if (this.engaged) { this.msg = "engaged"; return; }
    const k = this.nuStep; if (k < 0 || this.xi < k - 1e-6) { this.msg = this.xi < 1e-6 ? "start" : "far"; return; }
    const a = approachOf(this.nuAtomFrame()); const either = this.path.steps[k].kind === "capture";
    if (a.r > 4.4) this.msg = this.touched ? "far" : "start"; else if (this.contact && a.r < 3.6) this.msg = a.cls === "backside" || (either && a.cls === "frontside") ? "blocked" : (a.angle < 100 ? "frontside" : "blocked");
    else if (a.cls === "frontside" && a.r < 4.0) this.msg = either ? "far" : "frontside"; else if (a.cls === "side" && a.r < 3.8) this.msg = "side"; else if (a.cls === "oblique" && a.r < 4.0) this.msg = "oblique"; else this.msg = this.touched ? "far" : "start";
  }
  tryEngage() {
    const k = this.nuStep; if (k < 0 || this.engaged) return false; if (this.xi < k - 1e-6 || this.xi > k + 1e-6) return false;
    if (this.example.noPathway) { const a = approachOf(this.nuAtomFrame()); if (a.r < 4 && a.cls === "backside") this.msg = "noPathway"; return false; }
    const reg = inApproachRegion(this.nuAtomFrame(), { either: this.path.steps[k].kind === "capture" }); if (!reg) return false;
    const sgn = this.path.steps[k].kind === "sn2" ? -1 : reg.face; const p = this.nuAtomFrame(); if (Math.sign(p[2]) !== sgn && Math.abs(p[2]) > 1e-9) return false;
    const eng = makeEngagement(this.sys, this.path, { pos: p, quat: this.free.quat }, sgn); const t = invertMonotone(this.path.steps[k].rNu, Math.abs(p[2]), 0, 1);
    this.eng = eng; this.engaged = true; this.face = sgn; this.xi = k + t; this.msg = "engaged"; this.contact = null; this.recompute(); return true;
  }
  release() { // leave the pathway at xi = k: the nucleophile keeps the exact pose it has there (no jump)
    const k = this.nuStep; const pose = engagedPose(this.sys, this.path, this.path.steps[k], 0, this.eng); this.free = { pos: pose.pos, quat: pose.quat }; this.engaged = false; this.eng = null; this.xi = k; this.msg = "far"; this.recompute();
  }

  // ---------------------------------------------------------------- Phase B: reaction-coordinate mapping
  /** Axial coordinate of the handle for the step (the quantity the pointer controls) and its inverse; axis in the frame. */
  handle(kind) {
    if (kind === "nu") { const k = this.nuStep; const s = this.path.steps[k]; const face = this.engaged ? this.eng.face : this.face; return { k, axis: [0, 0, face], coord: (t) => s.rNu(t), t: (r) => invertMonotone(s.rNu, r, 0, 1), sign: face, name: "nu" }; }
    if (kind === "lg") { const k = this.lgStep; const s = this.path.steps[k]; return { k, axis: [0, 0, 1], coord: (t) => s.rX(t), t: (r) => invertMonotone(s.rX, r, 0, 1), sign: 1, name: "lg" }; }
    const k = this.baseStep; const s = this.path.steps[k]; const pf = protonFrame(this.sys, this.path, this.face); return { k, axis: pf.u, coord: (t) => s.dDB(t), t: (r) => invertMonotone(s.dDB, r, 0, 1), sign: 1, name: "base" };
  }
  /** Move the handle by `dAxial` angstrom ALONG ITS AXIS (positive = away from the carbon / the donor).  Stable: only the current xi and dAxial matter. */
  stepAxial(kind, dAxial) {
    const h = this.handle(kind); if (h.k < 0) return; if (kind === "nu" && !this.engaged) return; if (kind === "lg" && this.xi > h.k + 1 + 1e-6) return;
    const t0 = localT(this.path, this.xi, h.k); const r0 = h.coord(t0); const r1 = r0 + dAxial; const t1 = clamp(h.t(r1), 0, 1);
    if (kind === "nu" && this.engaged && dAxial > 0 && t1 <= 1e-9 && t0 <= 1e-9) { this.release(); this.emit(); return; }
    if (kind === "nu" && this.engaged && h.coord(t0) + dAxial > R_START + 1e-6 && t0 <= 1e-6) { this.release(); this.emit(); return; }
    this.xi = h.k + t1; this.cancelTween(); this.recompute(); this.emit();
  }
  /** Pointer drag mapped to the axis.  basis = { right, up, forward, worldPerPixel } in WORLD space; dx, dy in pixels (y down).  The projection of the axis on the screen
   *  gives the pixels-per-angstrom; when the axis points at the viewer (projection short) a vertical drag is used instead, so the mapping never blows up. */
  dragAxial(kind, dx, dy, basis) {
    const h = this.handle(kind); const aw = qRotate(this.sub.quat, h.axis); const sx = dot(aw, basis.right); const sy = -dot(aw, basis.up); const proj = Math.hypot(sx, sy); let d;
    if (proj >= 0.22) d = ((dx * sx + dy * sy) / (proj * proj)) * basis.worldPerPixel; else d = -dy * basis.worldPerPixel * 0.6 * (dot(aw, basis.forward) > 0 ? 1 : -1);
    // d is the displacement along the WORLD axis direction (frame axis * sign); convert to displacement of the coordinate (away from carbon = positive)
    this.stepAxial(kind, d); // the frame axis of every handle points AWAY from the carbon / donor, so d is already the outward displacement
  }
  /** Free nucleophile drag in the camera plane (+ optional depth along the view direction); basis in world space. */
  dragFree(dx, dy, basis, depth = 0) {
    const w = add(add(scale(basis.right, dx * basis.worldPerPixel), scale(basis.up, -dy * basis.worldPerPixel)), scale(basis.forward, depth)); this.moveFree(this.dirFrame(w));
  }
  dragNu(dx, dy, basis, depth = 0) { if (this.engaged) this.dragAxial("nu", dx, dy, basis); else this.dragFree(dx, dy, basis, depth); }
  /** The leaving group (SN1 ionisation) or the base (proton transfer) is dragged along its constrained coordinate. */
  dragHandle(kind, dx, dy, basis) { this.dragAxial(kind, dx, dy, basis); }
  depthNu(dÅ, basis) { if (!this.engaged) this.moveFree(this.dirFrame(scale(basis.forward, dÅ))); else this.stepAxial("nu", -dÅ * 0.5); }
  nudgeNu(dirName, basis, step = 0.25) {
    if (this.engaged) { const s = dirName === "forward" || dirName === "right" || dirName === "up" ? -1 : 1; this.stepAxial("nu", s * step * 0.5); return; }
    const v = { left: scale(basis.right, -step), right: scale(basis.right, step), up: scale(basis.up, step), down: scale(basis.up, -step), forward: scale(basis.forward, step), back: scale(basis.forward, -step) }[dirName]; if (v) this.moveFree(this.dirFrame(v));
  }
  /** Turn just the FREE nucleophile about its own atom (screen-plane drag via the camera basis).  It never changes xi and does nothing once the nucleophile is on the pathway. */
  rotateNu(dx, dy, basis, k = 0.011) {
    if (this.engaged) return false; const q = qMul(qAxisAngle(this.dirFrame(basis.up), dx * k), qMul(qAxisAngle(this.dirFrame(basis.right), dy * k), this.free.quat));
    this.free = { pos: this.free.pos, quat: qNorm(q) }; this.recompute(); this.emit(); return true;
  }
  rollNu(rad) { if (this.engaged) return; this.free = { pos: this.free.pos, quat: qNorm(qMul(qAxisAngle([0, 0, 1], rad), this.free.quat)) }; this.recompute(); this.emit(); }

  // ---------------------------------------------------------------- the substrate (separate from the camera and from the nucleophile)
  rotateSub(dx, dy, basis, k = 0.011) {
    const old = { ...this.sub }; const q = qMul(qAxisAngle(basis.up, dx * k), qMul(qAxisAngle(basis.right, dy * k), this.sub.quat)); this.sub = { pos: this.sub.pos, quat: qNorm(q) }; this.keepNuInWorld(old);
  }
  moveSub(dx, dy, basis) { const old = { ...this.sub }; const w = add(scale(basis.right, dx * basis.worldPerPixel), scale(basis.up, -dy * basis.worldPerPixel)); this.sub = { pos: add(this.sub.pos, w), quat: this.sub.quat }; this.keepNuInWorld(old); }
  keepNuInWorld(old) { // while the nucleophile is free it stays where it is in the WORLD; engaged, the complex moves as one
    if (!this.engaged && this.free) { const wp = add(old.pos, qRotate(old.quat, this.free.pos)); const wq = qMul(old.quat, this.free.quat); this.free = { pos: this.frameOf(wp), quat: qNorm(qMul(qConj(this.sub.quat), wq)) }; this.recompute(); this.classify(); this.tryEngage(); }
    this.version += 1; this.emit();
  }
  resetSubstratePose() { const old = { ...this.sub }; this.sub = { pos: SUB_HOME.pos.slice(), quat: SUB_HOME.quat.slice() }; this.keepNuInWorld(old); }

  // ---------------------------------------------------------------- programmatic navigation (slider, stage buttons, snap, demo): same state, same geometry
  /** Set xi directly (slider).  If the nucleophile is free and the target lies inside its step, it is engaged FIRST on the canonical axis position (animated by tweenTo). */
  setXi(x) {
    x = clamp(x, 0, this.path.N); this.cancelTween(); const k = this.nuStep;
    if (k >= 0 && x > k + 1e-9 && !this.engaged) { this.eng = makeEngagement(this.sys, this.path, { pos: [0, 0, this.face * R_START], quat: alignedQuat(this.sys, this.path, this.face) }, this.face); this.engaged = true; }
    if (k >= 0 && this.engaged && x <= k + 1e-9) { this.xi = k + Math.max(0, x - k); if (x <= k + 1e-9) { this.xi = x; this.release(); this.xi = x; } }
    else this.xi = x;
    this.msg = this.engaged ? "engaged" : this.msg; this.recompute(); this.emit();
  }
  /** Smoothly bring the free nucleophile onto the axis (so that setXi never teleports), then ease xi to the target.  `done` is called at the end. */
  tweenTo(target, { seconds = 1.2, reduced = false, face = this.face, done } = {}) {
    this.cancelTween(); target = clamp(target, 0, this.path.N); const k = this.nuStep; const needsNu = k >= 0 && target > k + 1e-9 && !this.engaged;
    if (reduced) { this.face = face; this.setXi(target); done?.(); return; }
    const run = () => { const from = this.xi; const dur = Math.max(0.2, seconds * Math.min(1, Math.abs(target - from) + 0.3)); let t = 0; this.tween = addTicker((dt) => { t += dt / dur; const e = ease(t); this.setXiKeepTween(from + (target - from) * e); if (t >= 1) { this.cancelTween(); this.setXi(target); done?.(); } }); };
    if (!needsNu) { run(); return; }
    this.face = face; const p0 = this.free; const p1 = { pos: [0, 0, face * R_START], quat: alignedQuat(this.sys, this.path, face) }; let t = 0;
    this.tween = addTicker((dt) => { t += dt / 0.6; const e = ease(t); this.free = { pos: lerp(p0.pos, p1.pos, e), quat: qSlerp(p0.quat, p1.quat, e) }; this.recompute(); this.emit(); if (t >= 1) { this.cancelTween(); this.eng = makeEngagement(this.sys, this.path, { pos: p1.pos, quat: p1.quat }, face); this.engaged = true; this.msg = "engaged"; this.recompute(); run(); } });
  }
  setXiKeepTween(x) { const k = this.nuStep; if (k >= 0 && this.engaged && x <= k + 1e-9) { this.xi = x; this.recompute(); this.emit(); return; } this.xi = x; this.recompute(); this.emit(); }
  /** Return the carbocation (or any SN1 state) to the intermediate and let the student attack again (spec 13.2). */
  returnToIntermediate() {
    const k = this.nuStep; if (k <= 0) return; this.cancelTween(); const from = this.engaged ? engagedPose(this.sys, this.path, this.path.steps[k], localT(this.path, this.xi, k), this.eng) : this.free; this.engaged = false; this.eng = null; this.xi = k;
    this.free = { pos: from.pos, quat: from.quat }; this.recompute(); this.emit(); this.glideFreeTo({ pos: this.freeHome(this.face, 3.9), quat: homeFreePose(this.sys).quat });
  }
  glideFreeTo(p1, seconds = 0.7) { const p0 = this.free; let t = 0; this.cancelTween(); this.tween = addTicker((dt) => { t += dt / seconds; const e = ease(t); this.free = { pos: lerp(p0.pos, p1.pos, e), quat: qSlerp(p0.quat, p1.quat, e) }; this.recompute(); this.emit(); if (t >= 1) this.cancelTween(); }); }
  /** The navigation chips: SN2 = Reactants | Transition state | Products; SN1 = Reactants | Carbocation intermediate | Product (| Deprotonation).  Transition-state windows inside SN1 are NOT chips. */
  stageTargets() { if (!this.path.stageList) evaluate(this.sys, this.path, { xi: 0, free: this.free }); const L = this.path.stageList; return this.path.navList.map((n) => { const wins = L.filter((w) => w.nav === n.id); return { id: n.id, label: n.label, xi: n.target, ts: !!n.ts, from: Math.min(...wins.map((w) => w.from)), to: Math.max(...wins.map((w) => w.to)) }; }); }
  /** One chip forward / back from wherever xi is (also from a transitional window that has no chip). */
  stageNeighbour(dir) { const t = this.stageTargets(); const e = 1e-6; if (dir > 0) return t.find((s) => s.xi > this.xi + e) ?? null; return [...t].reverse().find((s) => s.xi < this.xi - e) ?? null; }
  stepStage(dir, opts = {}) { const n = this.stageNeighbour(dir); if (n) this.tweenTo(n.xi, opts); }
  snapToTransitionState(opts = {}) { const st = this.path.stageList.filter((s) => s.ts); if (!st.length) return; const k = stepIndexAt(this.path, this.xi); const pick = st.find((s) => s.from >= k - 1e-9 && s.to <= k + 1 + 1e-9) ?? st[0]; this.tweenTo((pick.from + pick.to) / 2, opts); }
  /** SN1 investigation: choose the face the nucleophile will attack from (+1 = the face the leaving group left, -1 = the opposite face).  Returns the carbocation and glides the free nucleophile there. */
  attackFace(face, { reduced = false } = {}) { if (this.sys.mech !== "sn1") return; const k = this.nuStep; if (k < 0) return; this.cancelTween(); this.face = face; this.engaged = false; this.eng = null; this.xi = k; const to = { pos: this.freeHome(face, 3.9), quat: homeFreePose(this.sys).quat }; if (reduced) { this.free = to; this.recompute(); this.emit(); return; } this.free = { ...this.free }; this.recompute(); this.emit(); this.glideFreeTo(to); }
}
export { evaluate, buildPathway };
