// SHARED POINTER MODEL for every 3D organic simulation (pure maths + the OrbitControls settings; no React, no three.js import).
//
//   press ANYWHERE on a molecule (any atom, any bond, or inside its hit sphere)  -> drag moves THAT molecule in the camera plane
//   press on empty canvas                                                         -> drag orbits the whole view
//   wheel / pinch                                                                 -> zoom        (OrbitControls)
//   right-drag, middle-drag, Shift-drag, two-finger drag                          -> pan         (OrbitControls)
// The camera never touches reaction state; selecting / moving a molecule never advances a reaction by itself.
//
// Usage inside a stage's pointerdown handler:
//     const hit = pickMolecule({ origin, dir }, moleculesOf(scene));   // -> { molId, atom, kind: "atom" | "bond" | "body", depth } | null
//     if (!hit || !isGrabEvent(e)) return;   // leave the event to OrbitControls
//     controls.enabled = false; ... drag the molecule ...; controls.enabled = true;
// and give <OrbitControls {...ORBIT_PROPS}/> to the canvas so pan / zoom / touch behave the same in every simulation.

/** OrbitControls props shared by every organic stage (numbers = THREE.MOUSE / THREE.TOUCH enums: ROTATE 0, DOLLY 1, PAN 2; touch ROTATE 0, DOLLY_PAN 2). */
export const ORBIT_PROPS = {
  makeDefault: true, enableDamping: true, dampingFactor: 0.14, rotateSpeed: 0.85, zoomSpeed: 0.9, panSpeed: 0.9, screenSpacePanning: true, enablePan: true, enableZoom: true,
  mouseButtons: { LEFT: 0, MIDDLE: 2, RIGHT: 2 }, touches: { ONE: 0, TWO: 2 },
};

/** True when a pointerdown should GRAB a molecule (primary button / touch / pen, no Shift: Shift-drag is pan and is left to OrbitControls). */
export function isGrabEvent(e) {
  if (e.pointerType === "mouse" && e.button !== 0) return false;
  if (e.shiftKey || e.ctrlKey || e.metaKey) return false;
  return true;
}

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k]; const len = (a) => Math.hypot(a[0], a[1], a[2]);
const unit = (a) => { const l = len(a) || 1; return mul(a, 1 / l); };

/** Distance from point p to the ray (origin o, unit direction d) and the depth t of the closest point (t < 0 = behind the camera). */
export function rayPoint(ray, p) { const d = unit(ray.dir); const v = sub(p, ray.origin); const t = dot(v, d); return { dist: len(sub(v, mul(d, t))), t }; }
/** Distance between the ray and the segment a-b (closest approach, segment parameter clamped to [0, 1]) and the depth along the ray there. */
export function raySegment(ray, a, b) {
  const d = unit(ray.dir); const e = sub(b, a); const ee = dot(e, e); if (ee < 1e-12) return rayPoint(ray, a);
  const de = dot(d, e); const wr = sub(a, ray.origin); const bb = dot(d, wr); const cc = dot(e, wr); const den = ee - de * de;
  let s = den < 1e-9 ? 0 : (de * bb - cc) / den; s = Math.max(0, Math.min(1, s));
  return rayPoint(ray, add(a, mul(e, s)));
}

/** Bounding sphere of a molecule: { c, r } (centre = mean of the atoms, radius reaches the outside of the farthest atom + `pad`). */
export function boundingSphere(mol, pad = 0.2) {
  const n = mol.atoms.length || 1; let c = [0, 0, 0]; for (const a of mol.atoms) c = add(c, a.pos); c = mul(c, 1 / n);
  let r = 0; for (const a of mol.atoms) r = Math.max(r, len(sub(a.pos, c)) + (a.r ?? 0.4)); return { c, r: r + pad };
}

/**
 * Which molecule is under the pointer?  molecules: [{ id, atoms: [{ id, pos: [x,y,z], r }], bonds?: [[atomIndexOrId, atomIndexOrId]], bondR? }].
 * A DIRECT hit (the ray passes through an atom sphere or within bondR of a bond) wins, the nearest to the camera first; otherwise a hit inside the molecule's
 * bounding sphere (its "silhouette") counts, the molecule whose parts the ray passes closest to winning.  Returns { molId, atom, kind, depth } or null.
 */
export function pickMolecule(ray, molecules, { bondR = 0.16, pad = 0.2 } = {}) {
  let best = null;
  for (const m of molecules) {
    if (!m.atoms.length) continue; const idx = new Map(m.atoms.map((a, i) => [a.id, i]));
    let direct = null; let near = { score: Infinity, atom: m.atoms[0].id, depth: 0 };
    m.atoms.forEach((a) => { const { dist, t } = rayPoint(ray, a.pos); if (t <= 0) return; const s = dist - (a.r ?? 0.4); if (s <= 0 && (!direct || t < direct.depth)) direct = { kind: "atom", atom: a.id, depth: t }; if (s < near.score) near = { score: s, atom: a.id, depth: t }; });
    for (const [x, y] of m.bonds ?? []) { const ia = typeof x === "number" ? x : idx.get(x); const ib = typeof y === "number" ? y : idx.get(y); if (ia == null || ib == null) continue; const A = m.atoms[ia]; const B = m.atoms[ib]; const { dist, t } = raySegment(ray, A.pos, B.pos); if (t <= 0) continue;
      const nearer = rayPoint(ray, A.pos).dist <= rayPoint(ray, B.pos).dist ? A : B; const s = dist - (m.bondR ?? bondR); if (s <= 0 && (!direct || t < direct.depth)) direct = { kind: "bond", atom: nearer.id, depth: t }; if (s < near.score) near = { score: s, atom: nearer.id, depth: t }; }
    let cand = null; if (direct) cand = { molId: m.id, atom: direct.atom, kind: direct.kind, depth: direct.depth, rank: 0, score: -1 };
    else { const bs = boundingSphere(m, pad); const { dist, t } = rayPoint(ray, bs.c); if (t > 0 && dist <= bs.r) cand = { molId: m.id, atom: near.atom, kind: "body", depth: t, rank: 1, score: near.score }; }
    if (!cand) continue; if (!best || cand.rank < best.rank || (cand.rank === best.rank && (cand.rank === 0 ? cand.depth < best.depth : cand.score < best.score))) best = cand;
  }
  return best ? { molId: best.molId, atom: best.atom, kind: best.kind, depth: best.depth } : null;
}
