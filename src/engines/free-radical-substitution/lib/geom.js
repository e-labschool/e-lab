// GEOMETRY PRIMITIVES (pure).  The one local geometry change of every radical step is the UMBRELLA of the three retained groups of a carbon centre:
// the groups keep their AZIMUTH about the reaction axis and only change their POLAR angle from that axis (tetrahedral 109.47 <-> planar 90).  Each group
// (the substituent and everything beyond it) turns RIGIDLY about the carbon, so bond lengths and the groups' own geometry never change and atom identity is kept.
import { neighbours } from "../../hydrocarbon-studio/lib/molecularGraph.js";
import { qFromTo, qRotate, add, sub, scale, norm, len, dot, cross } from "../../isomerism-explorer/lib/vec.js";

export const DEG = Math.PI / 180;
export const TETRA = 109.4712206;
export const angleBetween = (u, v) => Math.acos(Math.max(-1, Math.min(1, dot(norm(u), norm(v))))) / DEG;

/** Atoms reachable from `start` without passing `block` (an acyclic substituent subtree). */
export function subtree(g, start, block) {
  const seen = new Set([block, start]); const st = [start];
  while (st.length) { const x = st.pop(); for (const n of neighbours(g, x)) if (!seen.has(n.other)) { seen.add(n.other); st.push(n.other); } }
  seen.delete(block); return [...seen];
}
/** The rigid groups hanging on `centre` (one per neighbour not in `exclude`).  Throws for rings (groups would overlap). */
export function groupsAt(g, centre, exclude = []) {
  const out = []; const all = new Set();
  for (const n of neighbours(g, centre)) { if (exclude.includes(n.other)) continue; const ids = subtree(g, n.other, centre); for (const id of ids) { if (all.has(id)) throw new Error("ring: groups overlap"); all.add(id); } out.push({ root: n.other, ids }); }
  return out;
}
/** Polar angle (degrees) of each group's root from `axis`, and its unit direction. */
export function polarAngles(coords, groups, centre, axis) { return groups.map((gr) => angleBetween(sub(coords[gr.root], coords[centre]), axis)); }
/** Turn every group about `centre` so its polar angle from `axis` becomes thetas[i] (degrees), keeping the azimuth.  Returns NEW coordinates for the centre and the groups. */
export function reshape(coords, groups, centre, axis, thetas) {
  const out = {}; const c = coords[centre]; const a = norm(axis); out[centre] = c;
  groups.forEach((gr, i) => {
    const u = norm(sub(coords[gr.root], c)); const cs = dot(u, a); let p = sub(u, scale(a, cs)); let pl = len(p);
    if (pl < 1e-6) { p = norm(cross(a, Math.abs(a[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0])); pl = 1; } else p = scale(p, 1 / pl);
    const th = thetas[i] * DEG; const u2 = add(scale(a, Math.cos(th)), scale(p, Math.sin(th))); const q = qFromTo(u, u2);
    for (const id of gr.ids) out[id] = add(c, qRotate(q, sub(coords[id], c)));
  });
  return out;
}
/** The axis of a radical carbon: unit normal of the plane of its three neighbours (the singly occupied p orbital), or, when pyramidal, the missing-slot direction. */
export function radicalAxis(coords, centre, nbrIds) {
  const c = coords[centre]; const u = nbrIds.map((id) => norm(sub(coords[id], c))); let s = [0, 0, 0]; for (const v of u) s = add(s, v);
  if (len(s) > 0.25 || u.length < 3) return len(s) > 1e-6 ? norm(scale(s, -1)) : [0, 0, 1];
  let n = [0, 0, 0]; for (let i = 0; i < u.length; i += 1) n = add(n, cross(u[i], u[(i + 1) % u.length])); return len(n) > 1e-9 ? norm(n) : [0, 0, 1];
}
/** Flatten a pyramidal radical carbon (three groups) into the trigonal-planar geometry: polar angle 90 degrees from its axis. */
export function planariseRadical(g, coords, centre) {
  const nb = neighbours(g, centre).map((n) => n.other); const groups = groupsAt(g, centre); const axis = radicalAxis(coords, centre, nb);
  return { ...coords, ...reshape(coords, groups, centre, axis, groups.map(() => 90)) };
}
export const centroid = (pts) => { const n = pts.length || 1; return pts.reduce((s, p) => add(s, p), [0, 0, 0]).map((v) => v / n); };
export const bondAngleDeg = (coords, a, c, b) => angleBetween(sub(coords[a], coords[c]), sub(coords[b], coords[c]));
export const dist3 = (p, q) => len(sub(p, q));
export { add, sub, scale, norm, len, dot, cross };
