// VIEW HELPERS (pure, no React): 3D model descriptors, halo maps, tray pictures, screen targeting maths.
import { kekule } from "./mol.js";
import { coordsFor, radiusOf } from "./geometry.js";
import { describe } from "./describe.js";
import { colourOf } from "../data/info.js";

const disp = new WeakMap();
/** The graph given to the 3D renderer: aromatic bonds are shown as alternating (Kekulé) bonds, ids unchanged. */
export const displayGraph = (g) => { let k = disp.get(g); if (!k) { k = kekule(g); disp.set(g, k); } return k; };
export const modelOf = (key, graph, pose) => ({ key, graph: displayGraph(graph), coords: coordsFor(graph), pose });
export const SEL = "#2563eb"; export const OKC = "#16a34a"; export const NOC = "#f59e0b"; export const REVEAL = "#7c3aed";
/** Halo maps for one molecule: functional groups coloured by type, plus extras (selection, drag target, naming step). */
export function halosFor(graph, { groups = false, extra = null } = {}) {
  const atomHalo = new Map(); const bondHalo = new Map();
  if (groups) for (const gr of describe(graph).groups) { const c = colourOf(gr.type); for (const a of gr.atoms) if (!atomHalo.has(a)) atomHalo.set(a, c); for (const b of gr.bonds ?? []) if (!bondHalo.has(b)) bondHalo.set(b, c); }
  if (extra) { for (const [id, c] of extra.atoms ?? []) atomHalo.set(id, c); for (const [id, c] of extra.bonds ?? []) bondHalo.set(id, c); }
  return { atomHalo, bondHalo };
}
/** Group highlight on a 2D drawing: atom id -> colour. */
export function colourMap(graph) { const m = new Map(); for (const gr of describe(graph).groups) for (const a of gr.atoms) if (!m.has(a)) m.set(a, colourOf(gr.type)); return m; }
/** A MiniPicture description of a graph's heavy atoms (tray tiles). */
export function pictureOf(graph) {
  const c = coordsFor(graph); const heavy = graph.atoms.filter((a) => a.el !== "H"); const ix = new Map(heavy.map((a, i) => [a.id, i]));
  return { atoms: heavy.map((a) => ({ el: a.el, x: c[a.id][0], y: c[a.id][1], z: c[a.id][2] })), bonds: graph.bonds.filter((b) => ix.has(b.a) && ix.has(b.b)).map((b) => [ix.get(b.a), ix.get(b.b)]) };
}
export const fitRadius = (graphs) => Math.max(2.6, ...graphs.map((g) => radiusOf(coordsFor(g)) + 0.9));
export const qmul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
export const qaxis = (axis, ang) => { const l = Math.hypot(...axis) || 1; const s = Math.sin(ang / 2) / l; return [axis[0] * s, axis[1] * s, axis[2] * s, Math.cos(ang / 2)]; };
export const qnorm = (q) => { const l = Math.hypot(...q) || 1; return q.map((x) => x / l); };
export const qrot = (q, v) => { const [x, y, z, w] = q; const [vx, vy, vz] = v; const tx = 2 * (y * vz - z * vy); const ty = 2 * (z * vx - x * vz); const tz = 2 * (x * vy - y * vx); return [vx + w * tx + (y * tz - z * ty), vy + w * ty + (z * tx - x * tz), vz + w * tz + (x * ty - y * tx)]; };
export function centroid(graph) { const c = coordsFor(graph); const v = Object.values(c); const n = v.length || 1; return [0, 1, 2].map((i) => v.reduce((s, p) => s + p[i], 0) / n); }
