// GEOMETRY ENGINE (educational model).  Coordinates are separate from the graph: coords = { [atomId]: [x, y, z] } in angstrom.
//
// METHOD.  (1) Hybridisation from bond orders (sp: a triple or two double bonds; sp2: a double or aromatic bond; else sp3) fixes the
// ideal LOCAL geometry: tetrahedral 109.47 deg, trigonal planar 120 deg, linear 180 deg.  (2) A monocycle is placed first from a ring
// template: planar regular polygon for aromatic / sp2 rings and for 3- and 4-rings, a CHAIR for saturated six-rings (alternating
// z = +-0.23 A, giving C-C 1.53 A, C-C-C ~111 deg and ring torsions ~55 deg, as measured for cyclohexane), a puckered twist form for saturated 5-rings.  (3) Every
// other atom is placed from its parent with the ideal slot directions, chain bonds ANTI (staggered, zig-zag) and alkene substituents
// trans / cis in the plane.  (4) A light force-field style relaxation (bond-length and 1,3-distance springs, torsion restraints on
// double bonds and rings, soft non-bonded repulsion) removes overlaps.  There is NO quantum-chemical optimisation: the picture is an
// IDEALISED EDUCATIONAL MODEL, and the UI says so.  Connectivity is never touched here; the graph is read-only.
import { bondOrderSum, elementOf, getAtom, hydrogensOn, indexGraph, neighbours } from "./molecularGraph.js";
import { valenceOf } from "./elements.js";
import { add, angleDeg, cross, dist, dot, len, norm, perp, rotate, scale, sub } from "./vec3.js";

export const TETRA = 109.4712206;
const COS_T = -1 / 3; const SIN_T = Math.sqrt(8) / 3;

export function hybridisation(g, id) {
  const el = elementOf(g, id); if (el !== "C") return el === "H" ? "s" : "sp3";
  const bs = neighbours(g, id).map((n) => n.bond);
  if (bs.some((b) => !b.aromatic && b.order === 3) || bs.filter((b) => !b.aromatic && b.order === 2).length >= 2) return "sp";
  if (bs.some((b) => b.aromatic || b.order === 2)) return "sp2";
  return "sp3";
}
export const IDEAL_ANGLE = { sp: 180, sp2: 120, sp3: TETRA, s: null };
/** Number of electron-domain directions around an atom: neighbours plus unfilled valency (each unit counted as a potential single bond). */
export function domainCount(g, id) { const el = elementOf(g, id); const k = neighbours(g, id).length; return k + Math.max(0, valenceOf(el) - bondOrderSum(g, id)); }

export function bondLength(g, bond) {
  const A = getAtom(g, bond.a).el; const B = getAtom(g, bond.b).el;
  if (A === "H" || B === "H") return 1.09;
  if (bond.aromatic) return 1.40; if (bond.order === 3) return 1.20; if (bond.order === 2) return 1.34;
  const ha = hybridisation(g, bond.a); const hb = hybridisation(g, bond.b);
  if (ha === "sp" || hb === "sp") return 1.46; if (ha === "sp2" || hb === "sp2") return 1.50; return 1.54;
}

/** Slot directions (unit vectors from the centre) still free around an atom whose placed neighbours point along `known` (unit vectors).
 *  `ref` = vector from the parent to the parent's other neighbour (sets the anti / trans orientation) or null.
 *  `ringNormal` makes two-slot sp3 ring atoms list the more equatorial slot first. Returns slots in preference order. */
export function slotDirections(hyb, nDom, known, ref, ringNormal = null) {
  const k = known.length; const free = nDom - k; if (free <= 0) return [];
  if (hyb === "sp") { if (k === 0) return [[1, 0, 0], [-1, 0, 0]].slice(0, free); return [scale(known[0], -1)].slice(0, free); }
  const d1 = known[0];
  if (hyb === "sp2") {
    if (k >= 2) return [norm(scale(add(known[0], known[1]), -1))].slice(0, free);
    let u;
    if (k === 0) { return [[1, 0, 0], [-0.5, 0.866025, 0], [-0.5, -0.866025, 0]].slice(0, free); }
    if (ref) { const gp = sub(ref, scale(d1, dot(ref, d1))); u = len(gp) > 1e-6 ? norm(scale(gp, -1)) : perp(d1); } else u = perp(d1);
    const mk = (w) => norm(add(scale(d1, -0.5), scale(w, 0.866025)));
    return [mk(u), mk(scale(u, -1))].slice(0, free);
  }
  // sp3
  if (k === 0) { // virtual parent lower-left so the first chain is a zig-zag in the xy plane
    const v = [-0.816497, -0.577350, 0]; const s = slotDirections("sp3", 4, [v], [-0.816497, 0.577350, 0]); return [...s, v].slice(0, free);
  }
  if (k === 1) {
    let u; if (ref) { const gp = sub(ref, scale(d1, dot(ref, d1))); u = len(gp) > 1e-6 ? norm(scale(gp, -1)) : perp(d1); } else u = perp(d1);
    const out = [0, 1, 2].map((j) => { const w = rotate(u, d1, (j * 2 * Math.PI) / 3); return norm(add(scale(d1, COS_T), scale(w, SIN_T))); });
    return out.slice(0, free);
  }
  if (k === 2) {
    const u = norm(scale(add(known[0], known[1]), -1)); let w = norm(cross(known[0], known[1])); if (len(w) < 1e-9) w = perp(known[0]);
    const half = ((TETRA / 2) * Math.PI) / 180; const a = add(scale(u, Math.cos(half)), scale(w, Math.sin(half))); const b = add(scale(u, Math.cos(half)), scale(w, -Math.sin(half)));
    let pair = [norm(a), norm(b)];
    if (ringNormal) pair = pair.sort((p, q) => Math.abs(dot(p, ringNormal)) - Math.abs(dot(q, ringNormal)));
    return pair.slice(0, free);
  }
  if (k === 3) return [norm(scale(add(add(known[0], known[1]), known[2]), -1))].slice(0, free);
  return [];
}

// ---- ring templates ----
function ringTemplate(g, ring) {
  const n = ring.length; const planar = ring.some((id) => hybridisation(g, id) !== "sp3") || n <= 4;
  const bl = []; for (let i = 0; i < n; i += 1) { const b = neighbours(g, ring[i]).find((x) => x.other === ring[(i + 1) % n])?.bond; bl.push(b ? bondLength(g, b) : 1.54); }
  const L = bl.reduce((a, b) => a + b, 0) / n;
  let z = new Array(n).fill(0);
  if (!planar) {
    if (n === 6) z = z.map((_, j) => (j % 2 ? -0.23 : 0.23));
    else if (n === 5) z = z.map((_, j) => 0.28 * Math.cos((4 * Math.PI * j) / 5));
    else z = z.map((_, j) => 0.3 * Math.cos((2 * Math.PI * j * Math.floor(n / 2)) / n));
  }
  const edge = (R) => { let s = 0; for (let j = 0; j < n; j += 1) { const a = (2 * Math.PI * j) / n; const b = (2 * Math.PI * (j + 1)) / n; s += Math.hypot(R * (Math.cos(a) - Math.cos(b)), R * (Math.sin(a) - Math.sin(b)), z[j] - z[(j + 1) % n]); } return s / n; };
  let lo = 0.2; let hi = 20; for (let i = 0; i < 60; i += 1) { const mid = (lo + hi) / 2; if (edge(mid) < L) lo = mid; else hi = mid; }
  const R = (lo + hi) / 2; const start = Math.PI / 2 + Math.PI / n;
  return ring.map((_, j) => [R * Math.cos(start + (2 * Math.PI * j) / n), R * Math.sin(start + (2 * Math.PI * j) / n), z[j]]);
}
/** Ring atoms (ordered) of the monocycle inside `comp` or null. */
function ringIn(g, comp, coreAll) {
  const set = new Set(comp); const core = [...coreAll].filter((id) => set.has(id)); if (core.length < 3) return null;
  const cs = new Set(core); for (const id of core) if (neighbours(g, id).filter((n) => cs.has(n.other) && elementOf(g, n.other) !== "H").length !== 2) return null;
  const order = [core[0]]; let prev = null; let cur = core[0];
  for (;;) { const nx = neighbours(g, cur).map((n) => n.other).filter((o) => cs.has(o) && o !== prev).sort()[0]; if (nx === undefined || nx === core[0] || order.includes(nx)) break; order.push(nx); prev = cur; cur = nx; }
  return order.length === core.length ? order : null;
}
function coreOf(g) {
  const heavy = new Set(g.atoms.filter((a) => a.el !== "H").map((a) => a.id)); const deg = new Map();
  for (const id of heavy) deg.set(id, neighbours(g, id).filter((n) => heavy.has(n.other)).length);
  const q = [...heavy].filter((id) => deg.get(id) <= 1);
  while (q.length) { const x = q.pop(); if (!heavy.has(x)) continue; heavy.delete(x); for (const n of neighbours(g, x)) if (heavy.has(n.other)) { deg.set(n.other, deg.get(n.other) - 1); if (deg.get(n.other) <= 1) q.push(n.other); } }
  return heavy;
}

function placeComponent(g, comp, order) {
  const pos = new Map(); const ringNormal = [0, 0, 1];
  const orderOf = (id) => order.get(id) ?? 1e9;
  const heavyFirst = (ids) => [...ids].sort((a, b) => (elementOf(g, a) === "H") - (elementOf(g, b) === "H") || orderOf(a) - orderOf(b));
  const core = coreOf(g); const ring = ringIn(g, comp, core);
  let ringAtoms = new Set(); const queue = [];
  const compHeavy = comp.filter((id) => elementOf(g, id) !== "H");
  if (!compHeavy.length) { comp.forEach((id, i) => pos.set(id, [i * 1.0, 0, 0])); return { pos, ring: null }; }
  if (ring) {
    const tpl = ringTemplate(g, ring); ring.forEach((id, i) => pos.set(id, tpl[i])); ringAtoms = new Set(ring); queue.push(...ring);
  } else {
    const root = heavyFirst(compHeavy)[0]; pos.set(root, [0, 0, 0]); queue.push(root);
  }
  const refFor = (id, parent) => { // vector from parent to the parent's other placed neighbour (heavy preferred)
    const cands = heavyFirst(neighbours(g, parent).map((n) => n.other).filter((o) => o !== id && pos.has(o)));
    return cands.length ? sub(pos.get(cands[0]), pos.get(parent)) : null;
  };
  for (let qi = 0; qi < queue.length; qi += 1) {
    const id = queue[qi]; const p = pos.get(id); const nb = neighbours(g, id);
    const placedN = heavyFirst(nb.map((n) => n.other).filter((o) => pos.has(o)));
    const todo = heavyFirst(nb.map((n) => n.other).filter((o) => !pos.has(o)));
    if (!todo.length) continue;
    const hyb = hybridisation(g, id); const nDom = domainCount(g, id);
    const known = placedN.map((o) => norm(sub(pos.get(o), p)));
    const ref = placedN.length ? refFor(id, placedN[0]) : null;
    const slots = slotDirections(hyb, nDom, known, ref, ringAtoms.has(id) ? ringNormal : null);
    todo.forEach((o, i) => {
      const dir = slots[i]; if (!dir) { pos.set(o, add(p, [0.9 + 0.1 * i, 0.9, 0.4 * i])); queue.push(o); return; }
      const bond = nb.find((n) => n.other === o).bond; pos.set(o, add(p, scale(dir, bondLength(g, bond)))); queue.push(o);
    });
  }
  return { pos, ring };
}

/** Ideal 1,3 distance for an angle at a centre given the two bond lengths. */
const d13 = (l1, l2, deg) => Math.sqrt(l1 * l1 + l2 * l2 - 2 * l1 * l2 * Math.cos((deg * Math.PI) / 180));

function relax(g, coords, iterations, opts = {}) {
  const ids = g.atoms.map((a) => a.id); if (ids.length < 3) return coords;
  const idx = new Map(ids.map((id, i) => [id, i])); const P = ids.map((id) => [...coords[id]]);
  const ringBonds = opts.ringBonds ?? new Set(); const springs = []; const bondedPair = new Set(); const key = (i, j) => (i < j ? `${i}_${j}` : `${j}_${i}`);
  for (const b of g.bonds) { const i = idx.get(b.a); const j = idx.get(b.b); bondedPair.add(key(i, j)); const t = ringBonds.has(b.id) ? dist(P[i], P[j]) : bondLength(g, b); springs.push([i, j, t, 1.0]); }
  const isRing = (id) => opts.ringAtoms?.has(id);
  for (const a of g.atoms) {
    const nb = neighbours(g, a.id); const hyb = hybridisation(g, a.id); const ideal = IDEAL_ANGLE[hyb];
    for (let x = 0; x < nb.length; x += 1) for (let y = x + 1; y < nb.length; y += 1) {
      const i = idx.get(nb[x].other); const j = idx.get(nb[y].other); bondedPair.add(key(i, j));
      const bothRing = isRing(a.id) && ringBonds.has(nb[x].bond.id) && ringBonds.has(nb[y].bond.id);
      const t = bothRing ? dist(P[i], P[j]) : d13(bondLength(g, nb[x].bond), bondLength(g, nb[y].bond), ideal ?? 109.47);
      springs.push([i, j, t, bothRing ? 0.6 : 0.5]);
    }
  }
  for (const b of g.bonds) { // torsion restraints about double / triple / aromatic bonds: keep the planar arrangement
    if (!(b.aromatic || b.order >= 2)) continue;
    for (const x of neighbours(g, b.a)) { if (x.other === b.b) continue; for (const y of neighbours(g, b.b)) { if (y.other === b.a) continue; const i = idx.get(x.other); const j = idx.get(y.other); springs.push([i, j, dist(P[i], P[j]), 0.35]); } }
  }
  const el = ids.map((id) => elementOf(g, id)); const dmin = (i, j) => (el[i] === "H" && el[j] === "H" ? 2.05 : el[i] === "H" || el[j] === "H" ? 2.45 : 2.85);
  for (let it = 0; it < iterations; it += 1) {
    const F = P.map(() => [0, 0, 0]);
    for (const [i, j, t, k] of springs) { const d = sub(P[j], P[i]); const l = len(d) || 1e-9; const f = (k * (l - t)) / l; const fv = scale(d, f); F[i] = add(F[i], fv); F[j] = sub(F[j], fv); }
    for (let i = 0; i < P.length; i += 1) for (let j = i + 1; j < P.length; j += 1) {
      if (bondedPair.has(key(i, j))) continue; const d = sub(P[j], P[i]); const l = len(d) || 1e-9; const m = dmin(i, j); if (l >= m) continue;
      const fv = scale(d, (0.4 * (l - m)) / l); F[i] = add(F[i], fv); F[j] = sub(F[j], fv);
    }
    let maxMove = 0;
    for (let i = 0; i < P.length; i += 1) { let m = scale(F[i], 0.25); const l = len(m); if (l > 0.08) m = scale(m, 0.08 / l); P[i] = add(P[i], m); maxMove = Math.max(maxMove, len(m)); }
    if (maxMove < 1e-4) break;
  }
  const out = {}; ids.forEach((id, i) => { out[id] = P[i]; }); return out;
}

/** Full deterministic geometry for a graph. opts.iterations (default 120). Returns { [atomId]: [x, y, z] } centred on the centroid. */
export function generateCoords(g, opts = {}) {
  const coords = {}; if (!g.atoms.length) return coords;
  const order = new Map(g.atoms.map((a, i) => [a.id, i]));
  const comps = []; const seen = new Set();
  for (const a of g.atoms) { if (seen.has(a.id)) continue; const comp = []; const st = [a.id]; seen.add(a.id); while (st.length) { const x = st.pop(); comp.push(x); for (const n of neighbours(g, x)) if (!seen.has(n.other)) { seen.add(n.other); st.push(n.other); } } comps.push(comp.sort((p, q) => order.get(p) - order.get(q))); }
  let xOff = 0; const core = coreOf(g);
  for (const comp of comps) {
    const { pos, ring } = placeComponent(g, comp, order);
    let local = {}; for (const id of comp) local[id] = pos.get(id);
    const sg = { ...g, atoms: comp.map((id) => getAtom(g, id)), bonds: g.bonds.filter((b) => comp.includes(b.a)) };
    const ringBonds = new Set(); const ringAtoms = new Set();
    if (ring) { ring.forEach((id, i) => { ringAtoms.add(id); const nx = ring[(i + 1) % ring.length]; const b = neighbours(g, id).find((n) => n.other === nx)?.bond; if (b) ringBonds.add(b.id); }); }
    else for (const id of core) if (comp.includes(id)) ringAtoms.add(id);
    // relax on a sub-graph view that shares the same indexes
    const sub1 = { atoms: sg.atoms, bonds: sg.bonds, nextAtom: g.nextAtom, nextBond: g.nextBond };
    if (comp.length >= 3) local = relax(sub1, local, opts.iterations ?? 120, { ringBonds, ringAtoms });
    if (ring) { for (const id of comp) { const [x, y, z] = local[id]; local[id] = [x, z, -y]; } } // ring normal -> y so the chair is seen from the side
    const cs = comp.map((id) => local[id]); const cx = cs.reduce((a, p) => a + p[0], 0) / cs.length; const cy = cs.reduce((a, p) => a + p[1], 0) / cs.length; const cz = cs.reduce((a, p) => a + p[2], 0) / cs.length;
    const minX = Math.min(...cs.map((p) => p[0] - cx)); const maxX = Math.max(...cs.map((p) => p[0] - cx));
    const shift = xOff - minX; for (const id of comp) { const p = local[id]; coords[id] = [p[0] - cx + shift, p[1] - cy, p[2] - cz]; } xOff += maxX - minX + 3.2;
  }
  // centre everything
  const all = g.atoms.map((a) => coords[a.id]); const mx = all.reduce((s, p) => s + p[0], 0) / all.length;
  for (const id of Object.keys(coords)) coords[id] = [coords[id][0] - mx, coords[id][1], coords[id][2]];
  return coords;
}
/** "Optimize Geometry": rebuild the ideal local geometry and relax for longer. Never changes connectivity. */
export function optimiseCoords(g) { return generateCoords(g, { iterations: 400 }); }

/** Free valence directions (unit vectors) around an incomplete atom: where ghost connectors point in Manual mode. */
export function freeSlots(g, coords, id) {
  const el = elementOf(g, id); const rem = valenceOf(el) - bondOrderSum(g, id); if (rem <= 0 || !coords[id]) return [];
  const p = coords[id]; const nb = neighbours(g, id); const known = nb.map((n) => norm(sub(coords[n.other], p)));
  let ref = null; if (nb.length) { const par = nb[0].other; const o = neighbours(g, par).map((n) => n.other).find((x) => x !== id); if (o) ref = sub(coords[o], coords[par]); }
  return slotDirections(hybridisation(g, id), domainCount(g, id), known, ref).slice(0, rem);
}
export const boundingRadius = (coords) => { const v = Object.values(coords); if (!v.length) return 2; return Math.max(1.5, ...v.map((p) => len(p))); };
export const bondAngles = (g, coords, id) => { const nb = neighbours(g, id); const out = []; for (let i = 0; i < nb.length; i += 1) for (let j = i + 1; j < nb.length; j += 1) out.push({ a: nb[i].other, b: nb[j].other, deg: angleDeg(coords[nb[i].other], coords[id], coords[nb[j].other]) }); return out; };
export { hydrogensOn, indexGraph };
