// 2D MECHANISM (textbook / exam-answer style), GENERATED from the reaction data -- the species, charges, lone pairs and electron-pair arrows come from the
// validated state graphs of the system (lib/system.js) and the expected-arrow model (lib/arrows.js); nothing is typed per reaction.
//
// Conventions of a fully DISPLAYED formula: every atom and every bond (including C-H) is drawn.  Coordinates are in "bond units" (one C-C bond = 1) with y UP;
// the renderer flips y.  The three groups on the reacting carbon are PROJECTED FROM THE SAME 3D GEOMETRY as the 3D scene (the C-X axis is horizontal, the carbon-leaving
// group on the right), so the wedge / hash pattern is the real configuration of the 3D model:
//    x2 = z (the reaction axis),  y2 = lateral component along e1,  depth = ẑ × e1 component (toward the viewer = wedge),  then a small tilt about y2 separates the wedge and hash groups.
//  reactant (gamma 109.5)  groups lean AWAY from the leaving group (left);  transition state / carbocation (gamma 90) flat;  SN2 product (gamma 70.5) groups lean right.
// The whole projection is a proper rotation (no reflection), so a drawing never silently turns one enantiomer into the other.
import { neighbours, components } from "../../hydrocarbon-studio/lib/molecularGraph.js";
import { lonePairCount } from "../../../lib/reactions/chem.js";
import { stepIndexAt, TETRA, DEG, complexCharge } from "./geometry.js";
import { expectedArrows } from "./arrows.js";
import { stereocentres } from "../../isomerism-explorer/lib/stereo.js";

const TAU = Math.PI * 2; const TILT = 30 * DEG;
const BOND_LEN = 1; const H_LEN = 0.8;
const norm360 = (a) => ((a % 360) + 360) % 360;
const angDiff = (a, b) => { const d = Math.abs(norm360(a) - norm360(b)); return d > 180 ? 360 - d : d; };
const polar = (deg, r) => [Math.cos(deg * DEG) * r, Math.sin(deg * DEG) * r];
/** Half-width of an atom label in bond units (used for lone-pair distance and arrow clearance). */
export const labelRadius = (el) => (el.length > 1 ? 0.3 : 0.22);
const GRID = Array.from({ length: 24 }, (_, i) => i * 15);
const axisPref = (a) => Math.abs(Math.sin(2 * a * DEG)); // 0 on the horizontal and vertical directions (preferred in a displayed formula)

/** Project a unit vector of the reaction frame (z = the C-X axis) to the drawing: { x, y, depth }.  alpha = azimuth of the group that is drawn straight up. */
export function project(v, alpha) {
  const e1 = [Math.cos(alpha), Math.sin(alpha)]; const e2 = [-Math.sin(alpha), Math.cos(alpha)];
  const x2 = v[2]; const y2 = v[0] * e1[0] + v[1] * e1[1]; const z2 = v[0] * e2[0] + v[1] * e2[1];
  return { x: x2 * Math.cos(TILT) + z2 * Math.sin(TILT), y: y2, depth: -x2 * Math.sin(TILT) + z2 * Math.cos(TILT), z2 };
}
const unit3 = (gammaDeg, phi) => { const g = gammaDeg * DEG; return [Math.sin(g) * Math.cos(phi), Math.sin(g) * Math.sin(phi), Math.cos(g)]; };

/** Directions (deg), wedge / hash style and depth of the retained groups of the reacting carbon for a polar angle gamma (109.47 tetrahedral, 90 flat, 70.53 inverted). */
export function retainedDirections(sys, gammaDeg, sizes) {
  const rg = sys.retained; const up = rg.reduce((best, r, i) => (sizes[r.id] > sizes[rg[best].id] ? i : best), 0); const alpha = rg[up].phi; const out = {};
  for (const r of rg) { const p = project(unit3(gammaDeg, r.phi), alpha); const angle = norm360(Math.atan2(p.y, p.x) / DEG); const style = Math.abs(p.z2) < 0.2 ? "plain" : p.z2 > 0 ? "wedge" : "hash"; out[r.id] = { angle, style, depth: p.z2 }; }
  return out;
}

// ------------------------------------------------------------------ species layout
/** Choose angles for `n` free domains around an atom so that they are as far apart as possible from the `taken` angles (greedy, 15 degree grid, axis-aligned preferred). */
function freeAngles(taken, n) { const used = taken.slice(); const out = []; for (let i = 0; i < n; i += 1) { let best = null; for (const a of GRID) { const sep = used.length ? Math.min(...used.map((u) => angDiff(a, u))) : 180; const sc = [sep, -axisPref(a), -a]; if (!best || sc[0] > best.sc[0] + 1e-9 || (Math.abs(sc[0] - best.sc[0]) < 1e-9 && (sc[1] > best.sc[1] + 1e-9 || (Math.abs(sc[1] - best.sc[1]) < 1e-9 && sc[2] > best.sc[2])))) best = { a, sc }; } used.push(best.a); out.push(best.a); } return out; }

/**
 * Lay out ONE connected species.  spec = { root, rootDirs: { neighbourId: { angle, style } }, lpFixed: { atomId: [angles] }, blockers: [[x, y]] }.
 * Returns { atoms: [{ id, el, x, y, charge, lp: [deg], cDeg, depth }], bonds: [{ a, b, order, style }], root }.
 */
export function layoutSpecies(g, ids, spec) {
  const idset = new Set(ids); const el = (id) => g.atoms.find((a) => a.id === id).el; const chg = (id) => g.atoms.find((a) => a.id === id).charge ?? 0;
  const pos = new Map([[spec.root, [0, 0]]]); const order = [spec.root]; const parent = new Map(); const dom = new Map(); const bonds = []; const seen = new Set([spec.root]); const placed = () => [...pos.entries()];
  const nbOf = (id) => neighbours(g, id).filter((n) => idset.has(n.other));
  for (let qi = 0; qi < order.length; qi += 1) {
    const a = order[qi]; const [ax, ay] = pos.get(a); const p = parent.get(a); const kids = nbOf(a).filter((n) => n.other !== p && !seen.has(n.other)); const domains = [];
    if (p) domains.push(norm360(Math.atan2(pos.get(p)[1] - ay, pos.get(p)[0] - ax) / DEG));
    const lpN = Math.max(0, Math.round(lonePairCount(g, a))); const lpFix = spec.lpFixed?.[a] ?? [];
    for (const f of lpFix) domains.push(f);
    const fixedKids = a === spec.root ? spec.rootDirs ?? {} : {};
    for (const k of kids) if (fixedKids[k.other]) domains.push(fixedKids[k.other].angle);
    const free = kids.filter((k) => !fixedKids[k.other]).sort((x, y) => subtreeSize(g, y.other, a, idset) - subtreeSize(g, x.other, a, idset));
    const angles = new Map(); for (const k of kids) if (fixedKids[k.other]) { const d = fixedKids[k.other]; const L = d.len ?? (el(k.other) === "H" ? H_LEN : BOND_LEN); angles.set(k.other, d); pos.set(k.other, [ax + Math.cos(d.angle * DEG) * L, ay + Math.sin(d.angle * DEG) * L]); }
    for (const k of free) { // collision-aware choice: keep the new atom as far as possible from everything already drawn
      const L = el(k.other) === "H" ? H_LEN : BOND_LEN; let best = null;
      for (const ang of GRID) { const q = [ax + Math.cos(ang * DEG) * L, ay + Math.sin(ang * DEG) * L]; let d = Math.min(...placed().filter(([id]) => id !== a).map(([, pp]) => Math.hypot(pp[0] - q[0], pp[1] - q[1])), 9); for (const b of spec.blockers ?? []) d = Math.min(d, Math.hypot(b[0] - q[0], b[1] - q[1]));
        const sep = domains.length ? Math.min(...domains.map((u) => angDiff(ang, u))) : 180; const score = Math.min(d, 1.35) + Math.min(sep, 120) / 400 - axisPref(ang) * 0.02; if (!best || score > best.score + 1e-9) best = { ang, score }; }
      angles.set(k.other, { angle: best.ang, style: "plain" }); domains.push(best.ang); pos.set(k.other, [ax + Math.cos(best.ang * DEG) * L, ay + Math.sin(best.ang * DEG) * L]);
    }
    for (const k of kids) { const d = angles.get(k.other);
      parent.set(k.other, a); seen.add(k.other); order.push(k.other); bonds.push({ a, b: k.other, order: k.bond.order ?? 1, style: d.style ?? "plain" }); }
    dom.set(a, { domains, lpN, lpFix });
  }
  // lone pairs and the charge label go in the largest angular gaps of every atom
  const atoms = order.map((id) => { const d = dom.get(id); const all = [...d.domains]; const nBondDirs = nbOf(id).map((n) => { const q = pos.get(n.other); const p0 = pos.get(id); return norm360(Math.atan2(q[1] - p0[1], q[0] - p0[0]) / DEG); }); const taken = [...new Set([...nBondDirs, ...d.lpFix])]; void all;
    const lp = [...d.lpFix]; if (d.lpN > d.lpFix.length) lp.push(...freeAngles(taken.concat(lp), d.lpN - d.lpFix.length)); const c = chg(id); const [x, y] = pos.get(id);
    return { id, el: el(id), x, y, charge: c, lp, cDeg: c ? chargeAngle(taken.concat(lp)) : null, depth: 0 }; });
  return { atoms, bonds, root: spec.root, ids: [...ids] };
}
function subtreeSize(g, id, from, idset) { const seen = new Set([from, id]); const st = [id]; let n = 0; while (st.length) { const x = st.pop(); n += 1; for (const nb of neighbours(g, x)) if (idset.has(nb.other) && !seen.has(nb.other)) { seen.add(nb.other); st.push(nb.other); } } return n; }
// the charge sign sits in the free direction closest to the upper right
function chargeAngle(taken) { let best = null; for (const a of GRID) { const sep = taken.length ? Math.min(...taken.map((u) => angDiff(a, u))) : 180; const sc = Math.min(sep, 50) - angDiff(a, 50) / 100; if (!best || sc > best.sc) best = { a, sc }; } return best.a; }

const shift = (d, dx, dy) => ({ ...d, atoms: d.atoms.map((a) => ({ ...a, x: a.x + dx, y: a.y + dy })) });
const bbox = (d, pad = 0.55) => { const xs = d.atoms.map((a) => a.x); const ys = d.atoms.map((a) => a.y); return { x0: Math.min(...xs) - pad, x1: Math.max(...xs) + pad, y0: Math.min(...ys) - pad, y1: Math.max(...ys) + pad }; };

// ------------------------------------------------------------------ frames
const isSub = (id) => !id.startsWith("n") && !id.startsWith("m");
const species = (g) => components(g).map((ids) => ({ ids }));
const specOfAtom = (g, id) => components(g).find((c) => c.includes(id));
const sizesOf = (sys) => { const g = sys.states[0]; const idset = new Set(g.atoms.filter((a) => isSub(a.id)).map((a) => a.id)); return Object.fromEntries(sys.retained.map((r) => [r.id, subtreeSize(g, r.id, sys.C, idset)])); };

/** The reacting carbon's species in state graph `g`: the nucleophile (if bonded) takes the slot on the `nuSide` (+1 right, -1 left). */
function carbonSpecies(sys, g, { gamma, xAt, nuAt, blockers }) {
  const ids = specOfAtom(g, sys.C); const sizes = sizesOf(sys); const dirs = retainedDirections(sys, gamma, sizes); const rootDirs = {};
  for (const r of sys.retained) rootDirs[r.id] = dirs[r.id];
  if (xAt != null) rootDirs[sys.X] = { angle: xAt, style: "plain", len: 1.7 }; if (nuAt != null) rootDirs[sys.Nu] = { angle: nuAt, style: "plain" };
  const d = layoutSpecies(g, ids, { root: sys.C, rootDirs, blockers }); for (const a of d.atoms) if (dirs[a.id]) a.depth = dirs[a.id].depth; return d;
}
/** A species laid out around `root` (a nucleophile or base): the donor lone pair points to `donorDeg`. */
function donorSpecies(g, ids, root, donorDeg) { return layoutSpecies(g, ids, { root, rootDirs: {}, lpFixed: donorDeg == null ? {} : { [root]: [donorDeg] } }); }
const ionSpecies = (g, ids) => layoutSpecies(g, ids, { root: ids[0], rootDirs: {} });

const polarLabels = (sys, d) => { for (const a of d.atoms) { if (a.id === sys.C) a.partial = { text: "δ+" }; if (a.id === sys.X) a.partial = { text: "δ−" }; } };
/** Where a delta label sits: the free direction most open around the atom. */
const partialAngle = (d, a) => { const dirs = [...d.bonds.filter((b) => b.a === a.id || b.b === a.id).map((b) => { const o = d.atoms.find((x) => x.id === (b.a === a.id ? b.b : b.a)); return norm360(Math.atan2(o.y - a.y, o.x - a.x) / DEG); }), ...a.lp]; let best = null; for (const g of GRID.filter((x) => x >= 15 && x <= 105)) { const sep = dirs.length ? Math.min(...dirs.map((u) => angDiff(g, u))) : 180; const sc = Math.min(sep, 70) - angDiff(g, 60) / 120; if (!best || sc > best.sc) best = { g, sc }; } return best.g; };
const finishPartials = (d) => { for (const a of d.atoms) if (a.partial) a.partial.deg = partialAngle(d, a); return d; };

const arrowText = (a) => a.text;
/** A curly arrow in drawing space: from a lone pair or bond to an atom or bond.  Control point on the `bend` side so it never runs through a label. */
function curly(id, from, to, bend, note) { return { id, from, to, bend, note }; }

/** Build the stepwise 2D mechanism of a system.  opts.face: SN1 attack face (+1 = the face the leaving group left, -1 = the opposite face). */
export function buildMechanism(sys, path, opts = {}) {
  const face = opts.face ?? 1; const frames = []; const st = sys.states; const N = path.steps.length; const lg = sys.lgEl; const nm = sys.nuc;
  const chiral = (() => { const p = st[Math.min(path.steps.findIndex((s) => s.kind === "sn2" || s.kind === "capture") + 1, st.length - 1)]; return stereocentres(p).includes(sys.C); })();
  const GAP = 2.7; const rowsOf = (...r) => r;
  const labelEl = (id, g) => g.atoms.find((a) => a.id === id).el;
  void labelEl; void arrowText; void species; void ionSpecies;
  if (sys.mech === "sn2") {
    const k = path.steps.findIndex((s) => s.kind === "sn2"); const g0 = st[k]; const g1 = st[k + 1];
    // ---- frame 1: reactants with curly arrows (the halogenoalkane is already polar)
    const corridor = [[-0.8, 0], [-1.6, 0], [-2.4, 0], [-3.1, 0]]; const sub0 = carbonSpecies(sys, g0, { gamma: TETRA, xAt: 0, nuAt: null, blockers: corridor }); polarLabels(sys, sub0); finishPartials(sub0);
    const nuIds = specOfAtom(g0, sys.Nu); const nu0 = donorSpecies(g0, nuIds, sys.Nu, 0); const nuShift = -(GAP + labelRadius("O") + 0.2);
    const nuD = shift(nu0, nuShift, 0);
    const arrows1 = [curly("lp-to-C", { type: "lp", atom: sys.Nu, deg: 0 }, { type: "atom", atom: sys.C, side: 180 }, +1, `A lone pair on ${nm.nucEl} forms the new ${nm.nucEl}–C bond`), curly("bond-to-X", { type: "bond", a: sys.C, b: sys.X }, { type: "atom", atom: sys.X, side: 125 }, +1, `The C–${lg} bonding pair moves onto ${lg}`)];
    frames.push({ id: "sn2-arrows", step: k, kind: "sn2", title: "Curly arrows on the reactants", note: `Carbon is δ+ because ${lg} is more electronegative. The nucleophile attacks from the side opposite ${lg}; all of this happens in one step.`, rows: [[{ type: "species", d: nuD, role: "nu" }, { type: "species", d: sub0, role: "substrate" }]], arrows: arrows1, step1: true, arrowRow: 0 });
    // ---- frame 2: transition state in brackets, then the products
    const tsD = tsDrawing(sys, path, k, g0, g1); const prod = carbonSpecies(sys, g1, { gamma: 90 - (TETRA - 90), xAt: null, nuAt: 180 });
    const xIon = ionSpecies(g1, specOfAtom(g1, sys.X)); const q = complexCharge(sys, path, k);
    frames.push({ id: "sn2-ts", step: k, kind: "sn2", title: "Transition state and products", note: `The transition state ‡ is a point on the path, not a stable species: both partial bonds are dashed, the three other groups lie in one plane and the charge is shared. In the product the groups have flipped to the other side (inversion).`, rows: [[{ type: "ts", d: tsD, charge: q }], [{ type: "species", d: prod, role: "product" }, { type: "plus", w: 0.8 }, { type: "species", d: xIon, role: "lg" }]], arrows: [], tsRow: 0 });
    if (path.steps[k + 1]?.kind === "proton") frames.push(protonFrame(sys, path, k + 1, nm));
  } else {
    const kI = path.steps.findIndex((s) => s.kind === "ionise"); const kC = path.steps.findIndex((s) => s.kind === "capture"); const g0 = st[kI]; const gI = st[kI + 1]; const gP = st[kC + 1];
    const sub0 = carbonSpecies(sys, g0, { gamma: TETRA, xAt: 0, nuAt: null }); polarLabels(sys, sub0); finishPartials(sub0);
    const lobeB = [[-0.9, 0], [0.9, 0], [-1.5, 0], [1.5, 0]]; const cat = carbonSpecies(sys, gI, { gamma: 90, xAt: null, nuAt: null, blockers: lobeB }); const xIon = ionSpecies(gI, specOfAtom(gI, sys.X));
    frames.push({ id: "sn1-ionise", step: kI, kind: "ionise", title: "Step 1: ionisation (slow)", note: `The C–${lg} bond is already polar. Its bonding pair leaves with ${lg}, giving a planar carbocation (three bonds, empty p orbital) and ${lg}⁻. The nucleophile is not involved in this step.`, rows: [[{ type: "species", d: sub0, role: "substrate" }], [{ type: "species", d: cat, role: "cation", lobes: true }, { type: "plus", w: 0.8 }, { type: "species", d: xIon, role: "lg" }]], arrows: [curly("bond-to-X", { type: "bond", a: sys.C, b: sys.X }, { type: "atom", atom: sys.X, side: 125 }, +1, `The C–${lg} bonding pair moves onto ${lg}`)], arrowRow: 0 });
    // step 2: the nucleophile attacks the planar carbocation: same face (default) or the opposite face
    const nuSide = face > 0 ? 0 : 180; const nuIds = specOfAtom(gI, sys.Nu); const nuDeg = face > 0 ? 180 : 0; const nu0 = donorSpecies(gI, nuIds, sys.Nu, nuDeg);
    const nuShift = (face > 0 ? 1 : -1) * (GAP + labelRadius("O") + 0.2); const cor = (n) => [0.8, 1.6, 2.4, 3.1].map((v) => [v * n, 0]); const cat2 = carbonSpecies(sys, gI, { gamma: 90, xAt: null, nuAt: null, blockers: [...cor(face > 0 ? 1 : -1), ...cor(face > 0 ? -1 : 1).slice(0, 2)] });
    const prod = carbonSpecies(sys, gP, { gamma: face > 0 ? TETRA : 90 - (TETRA - 90), xAt: null, nuAt: nuSide, blockers: [] });
    const faceNote = face > 0 ? "Here the nucleophile attacks the face the leaving group left from, so the product looks like the original molecule with the nucleophile where the leaving group was." : "Here the nucleophile attacks the opposite face; the three groups end up leaning the other way.";
    const items2 = face > 0 ? [{ type: "species", d: cat2, role: "cation", lobes: true }, { type: "species", d: shift(nu0, nuShift, 0), role: "nu" }] : [{ type: "species", d: shift(nu0, nuShift, 0), role: "nu" }, { type: "species", d: cat2, role: "cation", lobes: true }];
    const aTail = { type: "lp", atom: sys.Nu, deg: nuDeg };
    frames.push({ id: "sn1-attack", step: kC, kind: "capture", title: "Step 2: nucleophilic attack", note: `A lone pair on ${nm.nucEl} bonds to the empty p orbital of the carbocation. No inversion rule applies: either face can be attacked. ${faceNote} ${chiral ? "For a chiral substrate the two faces give the two enantiomers, so a mixture forms." : "This substrate is achiral, so both faces give the same product."}`, rows: [items2, [{ type: "species", d: prod, role: "product" }]], arrows: [curly("lp-to-C", aTail, { type: "atom", atom: sys.C, side: nuSide }, +1, `A lone pair on ${nm.nucEl} fills the empty p orbital on carbon`)], arrowRow: 0, face });
    if (path.steps[kC + 1]?.kind === "proton") frames.push(protonFrame(sys, path, kC + 1, nm, face));
  }
  // ---- placement into rows: each row is laid out left to right, centred on x = 0; arrows keep their atoms as anchors
  for (const f of frames) { f.rows = f.rows.map((row, ri) => { return placeRow(row, f, ri); }); }
  finalise(frames);
  return { frames, mech: sys.mech, chiral, face };
}
// species that must keep their given x offsets (SN1 / SN2 frame 1: the nucleophile is a fixed distance from carbon): shift whole row so that it is centred, not re-spaced
function placeRow(row, f, ri) {
  if ((f.id === "sn2-arrows" || f.id === "sn1-attack" || f.id === "proton") && ri === 0) return row.map((it) => (it.type === "species" ? { ...it, bb: bboxOf(it.d) } : it));
  let x = 0; const out = []; for (const it of row) { if (it.type === "plus") { out.push({ ...it, x0: x, x1: x + 0.5 }); x += 0.9; continue; } const bb = bboxOf(it.d); const dx = x - bb.x0; out.push({ ...it, d: shift(it.d, dx, 0), bb: { x0: bb.x0 + dx, x1: bb.x1 + dx, y0: bb.y0, y1: bb.y1 } }); x += bb.x1 - bb.x0 + 0.9; } return out;
}
const bboxOf = (d) => bbox(d);

/** The transition-state drawing of the SN2 step: nucleophile and leaving group on the axis, partial bonds, retained groups flat, delta labels from the real charge change. */
function tsDrawing(sys, path, k, g0, g1) {
  // use the PRODUCT graph (Nu bonded to C, X separated) as the layout skeleton so the nucleophile's own atoms are drawn, then put X back on the right at a partial bond
  const idsC = specOfAtom(g1, sys.C); const dirs = retainedDirections(sys, 90, sizesOf(sys)); const rootDirs = {}; for (const r of sys.retained) rootDirs[r.id] = dirs[r.id]; rootDirs[sys.Nu] = { angle: 180, style: "partial" };
  const d = layoutSpecies(g1, idsC, { root: sys.C, rootDirs }); for (const a of d.atoms) if (dirs[a.id]) a.depth = dirs[a.id].depth;
  // add the leaving group at the right
  const xr = 1.5; const x0 = g0.atoms.find((a) => a.id === sys.X); d.atoms.push({ id: sys.X, el: x0.el, x: xr, y: 0, charge: 0, lp: [], cDeg: null, depth: 0 }); d.bonds.push({ a: sys.C, b: sys.X, order: 1, style: "partial" });
  // shift the nucleophile group left a little: partial bond is long
  for (const a of d.atoms) { if (a.id.startsWith("n")) a.x -= 0.5; }
  const cOf = (id, g) => g.atoms.find((a) => a.id === id)?.charge ?? 0;
  for (const a of d.atoms) { if (a.id === sys.Nu || a.id === sys.X) { const avg = (cOf(a.id, g0) + cOf(a.id, g1)) / 2; if (avg !== 0) a.partial = { text: avg < 0 ? "δ−" : "δ+" }; a.lp = []; a.charge = 0; a.cDeg = null; } else { a.charge = 0; a.cDeg = null; a.lp = []; } }
  d.atoms.find((a) => a.id === sys.C).partial = null; for (const a of d.atoms) if (a.partial) a.partial.deg = a.id === sys.X ? 60 : 120;
  return d;
}

function protonFrame(sys, path, k, nm, face = 1) {
  const s = path.steps[k]; const g0 = sys.states[k]; const g1 = sys.states[k + 1]; const H = s.hydrogen; const D = s.donor; const B = s.base;
  // protonated product: root at the donor atom, the C-D bond to the left, the acidic hydrogen up-right; the base comes in from the right
  const dIds = specOfAtom(g0, D); const baseIds = specOfAtom(g0, B);
  const prot = layoutSpecies(g0, dIds, { root: D, rootDirs: { [H]: { angle: 30, style: "plain" }, [sys.C]: { angle: 180, style: "plain" } }, lpFixed: {} });
  // orient: put the carbon of the donor group on the left (angle 180)
  const cAtom = prot.atoms.find((a) => a.id === sys.C); void cAtom;
  const hAtom = prot.atoms.find((a) => a.id === H); const hAng = norm360(Math.atan2(hAtom.y, hAtom.x) / DEG);
  const base = donorSpecies(g0, baseIds, B, norm360(hAng + 180)); const hPos = [hAtom.x, hAtom.y]; const baseShift = [hPos[0] + Math.cos(hAng * DEG) * 1.8 + 0.2, hPos[1] + Math.sin(hAng * DEG) * 1.8];
  const baseD = shift(base, baseShift[0], baseShift[1]);
  const prodD = layoutSpecies(g1, specOfAtom(g1, D), { root: D, rootDirs: {} });
  const conj = layoutSpecies(g1, specOfAtom(g1, B), { root: B, rootDirs: {} });
  const first = (nm.charge === 0);
  return { id: "proton", step: k, kind: "proton", title: `Step ${path.steps.length}: deprotonation`, note: `The product of the attack is still positively charged because ${nm.nucEl} used a lone pair to bond. A second ${nm.name} molecule acts as a base: its lone pair takes the H⁺ and the ${nm.nucEl}–H bonding pair stays on ${nm.nucEl}.`, rows: [[{ type: "species", d: prot, role: "protonated", dyOffset: 0 }, { type: "species", d: baseD, role: "base" }], [{ type: "species", d: prodD, role: "product" }, { type: "plus", w: 0.8 }, { type: "species", d: conj, role: "conjugate acid" }]],
    arrows: [curly("lp-to-H", { type: "lp", atom: B, deg: norm360(hAng + 180) }, { type: "atom", atom: H, side: norm360(hAng) }, +1, "A lone pair on the base takes the hydrogen"), curly("bond-to-donor", { type: "bond", a: D, b: H }, { type: "atom", atom: D, side: norm360(hAng - 95) }, -1, `The ${nm.nucEl}–H bonding pair stays on ${nm.nucEl}`)], arrowRow: 0, first, face, rootless: true };
}

/** After placement: compute global coordinates of every atom per frame row, anchor points for the arrows, the frame extent. */
function finalise(frames) {
  for (const f of frames) {
    const rowH = []; let y = 0; const rowExt = [];
    f.rows.forEach((row) => { let x0 = Infinity; let x1 = -Infinity; let y0 = Infinity; let y1 = -Infinity; for (const it of row) { if (!it.bb) continue; x0 = Math.min(x0, it.bb.x0); x1 = Math.max(x1, it.bb.x1); y0 = Math.min(y0, it.bb.y0); y1 = Math.max(y1, it.bb.y1); } rowExt.push({ x0, x1, y0, y1, w: x1 - x0, h: y1 - y0 }); });
    const W = Math.max(...rowExt.map((r) => r.w)); let cursor = 0;
    f.rows.forEach((row, ri) => { const e = rowExt[ri]; const dx = (W - e.w) / 2 - e.x0; const dy = cursor - e.y1; // row top at `cursor` (y up: rows go DOWN, so y decreases)
      for (const it of row) { if (it.d) { it.d = shift(it.d, dx, dy); it.bb = { x0: it.bb.x0 + dx, x1: it.bb.x1 + dx, y0: it.bb.y0 + dy, y1: it.bb.y1 + dy }; } else if (it.type === "plus") { it.x0 += dx; it.x1 += dx; it.y = dy + (e.y1 - e.h / 2); } }
      f.rows[ri].yMid = dy + (e.y1 - e.h / 2); f.rows[ri].extent = { x0: e.x0 + dx, x1: e.x1 + dx, y0: e.y0 + dy, y1: e.y1 + dy }; rowH.push(e.h); cursor -= e.h + 1.1; y = cursor; });
    void y; f.width = W + 0.4; f.height = cursor + 1.1 < 0 ? -(cursor + 1.1) : 1; f.top = 0; f.rowGapMid = []; // gap arrows drawn by the renderer between rows
    // plus signs: align with the root of the species left of them
    for (const row of f.rows) for (let i = 0; i < row.length; i += 1) if (row[i].type === "plus") { const L = row[i - 1]; const rootY = L?.d ? L.d.atoms.find((a) => a.id === L.d.root).y : row.yMid; row[i].y = rootY; }
    // the point each arrow end refers to, in frame coordinates
    const ar = f.arrowRow ?? 0; f.atomIndex = {}; f.bondIndex = {}; for (const it of f.rows[ar]) if (it.d) { for (const a of it.d.atoms) f.atomIndex[a.id] = a; for (const b of it.d.bonds) f.bondIndex[`${b.a}|${b.b}`] = { b, d: it.d }; }
  }
  return frames;
}

/** Which frame of a mechanism matches the current 3D state (xi and the stage windows).  SN2: arrows while still Reactants, then TS / products; SN1: step by elementary step. */
export function frameForState(mech, sys, path, xi, stageId) {
  const ids = mech.frames.map((f) => f.id); void xi; void path; const proton = /^pt-|^final$/.test(stageId ?? "");
  if (proton && ids.includes("proton")) return ids.indexOf("proton");
  if (sys.mech === "sn2") return stageId === "reactants" ? 0 : 1;
  return ["reactants", "ts1", "separating"].includes(stageId) ? 0 : 1;
}
export const expectedArrowIds = (sys, path, k) => expectedArrows(sys, path, k).map((a) => a.id);
export { TAU, polar };
