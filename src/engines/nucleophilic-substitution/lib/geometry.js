// GEOMETRY ENGINE of the reaction pathways.  ONE function, `evaluate(system, pathway, ctx)`, turns the single authoritative reaction coordinate xi
// (0 .. number of elementary steps) plus the nucleophile's free pose into coordinates for EVERY atom, the bonds with their strengths (full / partial),
// the charge labels and the stage.  No atom position is stored per frame: everything is recomputed from the reference geometry, so nothing drifts
// and rotating the camera or the molecule can never change xi.
//
// CONSTRAINED INTERNAL-COORDINATE INTERPOLATION (spec 30.4), not linear atom interpolation:
//  * the reacting carbon C is the origin, the carbon-leaving-group axis is +z;
//  * the three RETAINED substituents keep their AZIMUTH about the axis and change only their POLAR ANGLE gamma (the "umbrella" angle): tetrahedral 109.47 ->
//    90 (planar, ~120 degrees between them) -> 70.53 (inverted tetrahedron).  Each retained group (the substituent atom and everything beyond it) is
//    turned RIGIDLY about C, so bond lengths and the groups' own geometry never change.  The inversion therefore IS a local geometry change; nothing is
//    mirrored, scaled negatively or rotated as a whole;
//  * leaving group and nucleophile move along the axis with monotone smooth curves (lib/pchip) so their distance can be inverted for drag mapping;
//  * nucleophile groups interpolate DIRECTION and LENGTH of each substituent between their free and bonded geometries.
//  All numbers are idealised EDUCATIONAL values (labelled as such in the UI), not measured or computed transition-state geometries.
import { pchip, smoothstep, clamp } from "../../../lib/reactions/pchip.js";
import { qAxisAngle, qFromTo, qMul, qRotate, qSlerp, add, scale, sub, norm, len, dot, cross, qNorm } from "../../isomerism-explorer/lib/vec.js";
import { LEAVING_GROUPS } from "../data/species.js";

export const DEG = Math.PI / 180;
export const TETRA = 109.4712206;
export const R_START = 3.2; // nucleophile - carbon distance at which the reaction pathway is entered (start of the approach region), angstrom
export const R_ALIGN = 2.7; // the nucleophile has finished turning onto the axis at this distance
export const LG_FINAL_Z = 3.5; export const LG_FINAL_LAT = 3.0; // the separated leaving group (ion pair) drifts aside so that BOTH faces of the carbocation stay open
const Z = [0, 0, 1];
const sm01 = (x) => smoothstep(x);

/** Per-step parameter curves.  Every curve is a function of the LOCAL step coordinate t in [0, 1]. */
export function buildPathway(sys) {
  const r0 = len(sys.ref[sys.X]); const nuc = sys.nuc; const psi = (sys.retained[0]?.phi ?? 0) + (60 * DEG); const steps = [];
  sys.steps.forEach((s, k) => {
    const st = { ...s, index: k };
    if (s.kind === "sn2") {
      const rts = nuc.bondLength + 0.65; st.rNu = pchip([0, 0.5, 1], [R_START, rts, nuc.bondLength]); st.rX = pchip([0, 0.15, 0.5, 0.85, 1], [r0, r0 + 0.05, r0 + 0.42, r0 + 1.5, r0 + 1.9]);
      st.gammaDeg = (t) => TETRA - 2 * (TETRA - 90) * sm01((t - 0.15) / 0.7); st.pBreak = (t) => 1 - sm01((t - 0.18) / 0.64); st.pForm = (t) => sm01((t - 0.18) / 0.64); st.face = -1; st.handleKind = "nu";
    } else if (s.kind === "ionise") {
      st.rX = pchip([0, 0.5, 1], [r0, r0 + 0.8, LG_FINAL_Z]); st.gammaDeg = pchip([0, 0.5, 1], [TETRA, 97, 90]); st.pBreak = (t) => 1 - sm01((t - 0.1) / 0.8); st.lat = (t) => LG_FINAL_LAT * sm01((t - 0.7) / 0.3); st.psi = psi; st.handleKind = "lg";
    } else if (s.kind === "capture") {
      st.rNu = pchip([0, 0.5, 1], [R_START, 2.25, nuc.bondLength]); st.pyr = pchip([0, 0.5, 1], [0, 0.28, 1]); st.pForm = (t) => sm01((t - 0.1) / 0.8); st.handleKind = "nu";
    } else if (s.kind === "proton") {
      st.dDB = pchip([0, 0.25, 0.6, 1], [6.4, 3.4, 2.62, 2.5]); st.dDH = pchip([0, 0.25, 0.6, 1], [0.97, 0.97, 1.31, 1.5]); st.pBreak = (t) => 1 - sm01((t - 0.3) / 0.6); st.pForm = (t) => sm01((t - 0.3) / 0.6); st.handleKind = "base";
    }
    steps.push(st);
  });
  return { steps, N: steps.length, r0, psi, protonCache: {} };
}
/** The elementary step a coordinate value belongs to (a boundary value belongs to the step that ends there). */
export const stepIndexAt = (path, xi) => Math.min(path.N - 1, Math.max(0, Math.ceil(xi - 1e-9) - 1));
export const localT = (path, xi, k) => clamp(xi - k, 0, 1);
const nuStepIndex = (path) => path.steps.findIndex((s) => s.handleKind === "nu");

/** Local coordinates of a species' atoms between its `free` and `bonded` geometries: direction and length interpolated separately (m: 0 free .. 1 bonded). */
export function groupLocal(spec, m) {
  const out = {}; for (const id of Object.keys(spec.free)) {
    const f = spec.free[id]; const b = spec.bonded[id]; const lf = len(f); const lb = len(b);
    if (lf < 1e-9 && lb < 1e-9) { out[id] = [0, 0, 0]; continue; }
    const df = lf < 1e-9 ? norm(b) : norm(f); const db = lb < 1e-9 ? df : norm(b); const d = norm(add(scale(df, 1 - m), scale(db, m)));
    out[id] = scale(d.every((v) => v === 0) ? df : d, lf + (lb - lf) * m);
  }
  return out;
}
const idMap = (spec, prefix) => Object.fromEntries(Object.keys(spec.free).map((id) => [id, prefix + id.slice(1)]));
export const nuMap = (sys) => idMap(sys.nuc, "n"); export const baseMap = (sys) => (sys.baseSpec ? idMap(sys.baseSpec, "m") : null);
const placeGroup = (coords, spec, map, pos, quat, m) => { const L = groupLocal(spec, m); for (const id of Object.keys(L)) coords[map[id]] = add(pos, qRotate(quat, L[id])); };

/** The orientation of the nucleophile once it has been turned onto the axis: its donor direction (body +z) faces the carbon and the group takes the STAGGERED
 *  conformation (the hydrogens in the gaps between the retained substituents).  Face s = +1 is the leaving-group side, -1 the backside. */
export function alignedQuat(sys, path, face) {
  if (path.steps.some((s) => s.kind === "proton") && path.rollOf?.[String(face)] === undefined) protonFrame(sys, path, face);
  const roll = path.rollOf?.[String(face)] ?? 0; const q = alignedBase(sys, path, face); return roll ? qMul(qAxisAngle(Z, roll), q) : q;
}
function alignedBase(sys, path, face) {
  const q0 = face < 0 ? [0, 0, 0, 1] : qAxisAngle([1, 0, 0], Math.PI); const first = sys.nuc.atoms.find((a) => a.el === "H"); if (!first) return q0;
  const b = sys.nuc.bonded[first.id]; const w = qRotate(q0, b); const az = Math.atan2(w[1], w[0]); const target = path.psi; return qMul(qAxisAngle(Z, target - az), q0);
}
/** A pose is { pos: [x,y,z], quat: [x,y,z,w] } in the reaction frame. */
export function homeFreePose(sys) { return { pos: [-1.4, 1.9, -3.9], quat: qAxisAngle(norm([1, 1, 0.3]), 1.2) }; }

/** Engagement snapshot: taken at the moment the nucleophilic atom enters the approach region.  `lat` = lateral offset (perpendicular to the axis) and q = the
 *  orientation at that moment; the engaged pose blends smoothly onto the axis between rEng and R_ALIGN, so nothing teleports (spec 5.1, 30.5). */
export function makeEngagement(sys, path, pose, face) {
  const r = Math.abs(pose.pos[2]); return { lat: [pose.pos[0], pose.pos[1]], q: pose.quat.slice(), rEng: Math.max(r, R_ALIGN + 0.01), face };
}
export function engagedPose(sys, path, step, t, eng) {
  const r = step.rNu(t); const b = sm01((r - R_ALIGN) / Math.max(1e-6, eng.rEng - R_ALIGN)); const qa = alignedQuat(sys, path, eng.face);
  return { pos: [eng.lat[0] * b, eng.lat[1] * b, eng.face * r], quat: qNorm(qSlerp(eng.q, qa, 1 - b)), r, b };
}

/** Strength -> bond style: "full" (ordinary bond), "partial" (dashed, transparent), "none". */
export const styleOf = (p) => (p >= 0.985 ? "full" : p <= 0.03 ? "none" : "partial");

/** Static information about the proton-transfer axis for a given attack face (needs the captured product geometry). */
export function protonFrame(sys, path, face) {
  const key = String(face); if (path.protonCache[key]) return path.protonCache[key];
  const k = path.steps.findIndex((s) => s.kind === "proton"); if (k < 0) return null;
  const st = path.steps[k]; const base = alignedBase(sys, path, face); const elOf = (id) => sys.states[0].atoms.find((a) => a.id === id).el;
  const others = sys.states[0].atoms.filter((a) => !a.id.startsWith("n") && !a.id.startsWith("m"));
  // The donor hydrogen can point anywhere about the axis (a free rotation of the nucleophile group): choose the roll for which the incoming base has the most room.
  let bestRoll = 0; let bestClear = -1; let ev = null;
  for (let i = 0; i < 24; i += 1) { const roll = (i / 24) * 2 * Math.PI; path.rollOf = { ...(path.rollOf ?? {}), [key]: roll }; const e = evaluate(sys, path, { xi: k, engaged: true, eng: { lat: [0, 0], q: qMul(qAxisAngle(Z, roll), base), rEng: 3.2, face }, free: homeFreePose(sys), faceHint: face, skipBase: true });
    const VDW = { H: 1.1, C: 1.7, N: 1.55, O: 1.52, Br: 1.85, Cl: 1.75, I: 1.98 }; const D0 = e.coords[st.donor]; const u0 = norm(sub(e.coords[st.hydrogen], D0)); let clear = 9; const baseEl = elOf(st.base);
    for (let d = 2.5; d <= 6.4; d += 0.3) { const B = add(D0, scale(u0, d)); for (const a of others) clear = Math.min(clear, len(sub(B, e.coords[a.id])) / (VDW[baseEl] + VDW[a.el])); }
    const score = clear >= 0.9 ? 10 + Math.abs(u0[1]) : clear; // enough room: prefer the base to arrive from above or below, away from the default line of sight
    if (score > bestClear + 1e-9) { bestClear = score; bestRoll = roll; ev = e; } }
  path.rollOf = { ...(path.rollOf ?? {}), [key]: bestRoll };
  const D = ev.coords[st.donor]; const H = ev.coords[st.hydrogen]; const u = norm(sub(H, D));
  const f = { D, H, u, step: st }; path.protonCache[key] = f; return f;
}

/** THE evaluator.  ctx = { xi, engaged, eng, free: pose, faceHint, baseFree? }.  Returns { coords, bonds, labels, stage, step, t, ... }. */
export function evaluate(sys, path, ctx) {
  const xi = clamp(ctx.xi, 0, path.N); const coords = {}; const cs = { rX: path.r0, gamma: TETRA, lat: 0, psi: path.psi };
  const kn = nuStepIndex(path); const bonds = []; const status = new Map(); // bond key -> strength
  const key = (a, b) => (a < b ? `${a}|${b}` : `${b}|${a}`); const setS = (a, b, p) => status.set(key(a, b), p);
  const kAt = stepIndexAt(path, xi);
  let nuFace = kn >= 0 && path.steps[kn].kind === "sn2" ? -1 : (ctx.eng?.face ?? ctx.faceHint ?? -1);
  // ---- apply the steps in order (steps already complete at t = 1, later steps at t = 0) ----
  for (let k = 0; k < path.N; k += 1) {
    const s = path.steps[k]; const t = localT(path, xi, k); if (k > 0 && xi <= k) continue; // a later step has not started: it changes nothing yet
    if (s.kind === "sn2") { cs.rX = s.rX(t); cs.gamma = s.gammaDeg(t); setS(...s.breaking, s.pBreak(t)); setS(...s.forming, s.pForm(t)); }
    else if (s.kind === "ionise") { cs.rX = s.rX(t); cs.gamma = s.gammaDeg(t); cs.lat = s.lat(t); setS(...s.breaking, s.pBreak(t)); }
    else if (s.kind === "capture") { cs.gamma = 90 + nuFace * (TETRA - 90) * s.pyr(t); setS(...s.forming, s.pForm(t)); }
  }
  // substrate: carbon, leaving group, retained groups (rigid tilt by the umbrella change)
  coords[sys.C] = [0, 0, 0]; const lx = cs.lat; const psi = path.psi;
  coords[sys.X] = [lx * Math.cos(psi), lx * Math.sin(psi), cs.rX]; const dg = (cs.gamma - TETRA) * DEG;
  for (const rg of sys.retained) { const q = qAxisAngle([-Math.sin(rg.phi), Math.cos(rg.phi), 0], dg); for (const id of rg.group) coords[id] = qRotate(q, sys.ref[id]); }
  // nucleophile
  let nuInfo = null; const nm = nuMap(sys); const nuStep = kn >= 0 ? path.steps[kn] : null;
  if (nuStep) {
    const t = localT(path, xi, kn); const engaged = !!ctx.engaged || xi > kn + 1e-9;
    if (!engaged) placeGroup(coords, sys.nuc, nm, ctx.free.pos, ctx.free.quat, 0);
    else { const eng = ctx.eng ?? makeEngagement(sys, path, { pos: [0, 0, nuFace * R_START], quat: alignedQuat(sys, path, nuFace) }, nuFace); const pose = engagedPose(sys, path, nuStep, t, eng); const m = sm01((t - 0.3) / 0.7);
      placeGroup(coords, sys.nuc, nm, pose.pos, pose.quat, m); nuInfo = { pose, m, face: eng.face }; }
  }
  // proton transfer step: the base molecule and the moving hydrogen
  const kp = path.steps.findIndex((s) => s.kind === "proton"); let protonInfo = null;
  if (kp >= 0 && !ctx.skipBase && xi >= kp - 1e-9) {
    const s = path.steps[kp]; const t = localT(path, xi, kp); const pf = protonFrame(sys, path, nuFace); const bm = baseMap(sys);
    const dDB = s.dDB(t); const B = add(pf.D, scale(pf.u, dDB)); const q = qFromTo(Z, scale(pf.u, -1)); placeGroup(coords, sys.baseSpec, bm, B, q, sm01((t - 0.3) / 0.7));
    const dH = s.dDH(t); coords[s.hydrogen] = add(pf.D, scale(pf.u, dH)); protonInfo = { t, dDB, dH, B };
    setS(s.donor, s.hydrogen, s.pBreak(t)); setS(s.base, s.hydrogen, s.pForm(t));
  }
  // ---- bonds: the graph at the START of the current step, with the changing bonds taking the strengths set above ----
  const g0 = sys.states[0]; const seen = new Set();
  for (const b of g0.bonds) { const kk = key(b.a, b.b); const p = status.has(kk) ? status.get(kk) : 1; seen.add(kk); bonds.push({ a: b.a, b: b.b, order: b.order, p, style: styleOf(p) }); }
  for (const [kk, p] of status) if (!seen.has(kk)) { const [a, b] = kk.split("|"); bonds.push({ a, b, order: 1, p, style: styleOf(p) }); }
  // bonds of the nucleophile / base molecules that are NOT in states[0] cannot occur: the proton stays bonded to the donor until its strength falls
  const stage = stageAt(sys, path, xi, ctx);
  return { coords, bonds: bonds.filter((b) => b.style !== "none"), allBonds: bonds, stage, xi, k: kAt, cs, nuInfo, protonInfo, face: nuFace, labels: chargeLabels(sys, path, xi, nuFace) };
}

// ---- stages: COARSE and derived from the one coordinate xi.  Each window is a labelled interval of xi.  `nav` names the navigation chip the window belongs to (or null:
// the short transitional windows -- transition-state markers, leaving group departing, nucleophile attacking -- have no chip of their own, so the chip list stays short).
// SN2: Reactants | Transition state | Products;  SN1: Reactants | Carbocation intermediate | Product (| Deprotonation for a neutral nucleophile).
export function stageList(sys, path) {
  const out = []; const navs = []; const add1 = (a, b, id, label, extra = {}) => out.push({ id, from: a, to: b, label, nav: null, ...extra });
  const nav = (id, label, target, extra = {}) => navs.push({ id, label, target, ...extra });
  const hasBase = path.steps.some((s) => s.kind === "proton"); const prodLabel = nucProductLabel(sys, hasBase);
  path.steps.forEach((s, k) => {
    if (s.kind === "sn2") {
      nav("reactants", "Reactants", k); nav("ts", "Transition state", k + 0.5, { ts: true }); nav("products", prodLabel, k + 1);
      add1(k, k + 0.44, "reactants", "Reactants", { nav: "reactants" }); add1(k + 0.44, k + 0.56, "ts", "Transition state", { ts: true, nav: "ts" }); add1(k + 0.56, k + 1, "products", prodLabel, { nav: "products" });
    }
    if (s.kind === "ionise") {
      nav("reactants", "Reactants", k); add1(k, k + 0.44, "reactants", "Reactants", { nav: "reactants" }); add1(k + 0.44, k + 0.56, "ts1", "First transition state", { ts: true }); add1(k + 0.56, k + 0.94, "separating", "Leaving group departing");
    }
    if (s.kind === "capture") {
      nav("intermediate", "Carbocation intermediate", k); nav("captured", prodLabel, k + 1);
      add1(k - 0.06, k + 0.44, "intermediate", "Carbocation intermediate", { intermediate: true, nav: "intermediate" }); add1(k + 0.44, k + 0.56, "ts2", "Second transition state", { ts: true }); add1(k + 0.56, k + 0.94, "attacking", "Nucleophile attacking");
      add1(k + 0.94, hasBase ? k + 1.06 : k + 1, "captured", prodLabel, { nav: "captured" });
    }
    if (s.kind === "proton") {
      if (!navs.some((n) => n.id === "captured") && sys.mech === "sn2") add1(k, k + 0.06, "products", prodLabel, { nav: "products" });
      nav("deprot", "Deprotonation", k + 1);
      add1(k + 0.06, k + 0.4, "pt-approach", "Deprotonation", { nav: "deprot" }); add1(k + 0.4, k + 0.6, "pt-ts", "Proton-transfer transition state", { ts: true, nav: "deprot" }); add1(k + 0.6, k + 0.94, "pt-transfer", "Deprotonation", { nav: "deprot" }); add1(k + 0.94, k + 1, "final", "Final products", { nav: "deprot" });
    }
  });
  out.sort((a, b) => a.from - b.from); path.navList = navs; return out;
}
function nucProductLabel(sys, hasBase) { return sys.mech === "sn2" ? (hasBase ? "Alkylammonium ion" : "Products") : (hasBase ? "Protonated product" : "Product"); }
export function stageAt(sys, path, xi, ctx = {}) {
  const list = path.stageList ?? (path.stageList = stageList(sys, path)); const x = clamp(xi, 0, path.N); void ctx;
  let hit = list.findIndex((s, i) => x >= s.from - 1e-9 && (x < s.to - 1e-9 || (i === list.length - 1 && x <= s.to + 1e-9))); if (hit < 0) hit = list.length - 1;
  const s = list[hit]; return { ...s, index: s.nav ? path.navList.findIndex((n) => n.id === s.nav) : -1, stageIndex: hit };
}

/** Charge labels: formal charges in defined states, delta labels inside the partial-bond windows.  Returns { atomId: { text, kind: "formal" | "partial" } }. */
export function chargeLabels(sys, path, xi, face) {
  const L = {}; const graphAt = (k) => sys.states[Math.min(k, sys.states.length - 1)]; void face;
  const stepNow = stepIndexAt(path, xi); const s = path.steps[stepNow]; const t = localT(path, xi, stepNow);
  const state = t <= 0.2 ? graphAt(stepNow) : t >= 0.8 ? graphAt(stepNow + 1) : null; const sgn = (c) => (c > 0 ? (c > 1 ? `${c}+` : "+") : c < 0 ? (c < -1 ? `${-c}−` : "−") : "");
  const ref = graphAt(stepNow); const nxt = graphAt(stepNow + 1);
  for (const a of ref.atoms) { const c0 = a.charge ?? 0; const c1 = nxt.atoms.find((x) => x.id === a.id).charge ?? 0;
    if (state) { const c = state.atoms.find((x) => x.id === a.id).charge ?? 0; if (c) L[a.id] = { text: sgn(c), kind: "formal" }; }
    else if (c0 !== c1) { const avg = (c0 + c1) / 2; L[a.id] = { text: avg > 0 ? "δ+" : "δ−", kind: "partial" }; }
    else if (c0 && !state) L[a.id] = { text: sgn(c0), kind: "formal" }; }
  // The halogenoalkane is polar BEFORE anything attacks it: delta+ on carbon, delta- on the halogen, while the C-X bond is still intact and neither atom carries a formal charge.
  if (state && s && (s.kind === "sn2" || s.kind === "ionise") && t <= 0.2) { const cOk = !(state.atoms.find((x) => x.id === sys.C).charge); const xOk = !(state.atoms.find((x) => x.id === sys.X).charge); if (cOk && xOk) { L[sys.C] = { text: "δ+", kind: "polar" }; L[sys.X] = { text: "δ−", kind: "polar" }; } }
  return L;
}
/** Overall charge of the reacting complex inside a transition-state window (for the optional bracket: [HO...CH3...Br]‡⁻). */
export function complexCharge(sys, path, k) {
  const st = path.steps[k]; const ids = new Set([...sys.graph.atoms.filter((a) => !a.id.startsWith("n") && !a.id.startsWith("m")).map((a) => a.id)]);
  if (st.kind !== "ionise") for (const id of sys.nuAtoms) ids.add(id); if (st.kind === "proton") for (const id of sys.baseAtoms) ids.add(id);
  return sys.states[k].atoms.filter((a) => ids.has(a.id)).reduce((q, a) => q + (a.charge ?? 0), 0);
}
export { LEAVING_GROUPS };
