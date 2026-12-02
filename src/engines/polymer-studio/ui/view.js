// VIEW HELPERS: 3D model descriptors, colour-by-monomer maps, quaternion helpers, and the small per-tab state store.
import { useCallback, useState } from "react";
import { displayGraph, PORT, subgraph } from "../lib/chem.js";
import { centroidOf, radiusOf } from "../lib/embed3d.js";
import { FILL, BALL_R } from "../../isomerism-explorer/scene/MolModel.jsx";

// An open connection PORT ("*") is a continuation bond, never a radical: drawn as a small pale-violet ball (labelled in the hint line and the legend).
FILL[PORT] = "#c4b5fd"; BALL_R[PORT] = 0.2;

export const modelOf = (key, graph, coords, pose) => ({ key, graph: displayGraph(graph), coords, pose });
export const SEL = "#2563eb"; export const OKC = "#16a34a"; export const NOC = "#f59e0b"; export const REVEAL = "#7c3aed"; export const FORM = "#16a34a"; export const BREAK = "#f59e0b";
export const MONO_COLOURS = ["#38bdf8", "#f472b6", "#a3e635", "#fb923c", "#a78bfa", "#facc15", "#2dd4bf", "#f87171"];
/** Colour by monomer: provenance (atom.mono) -> one colour per monomer molecule, in order of first appearance. */
export function monoColours(graphs) { const m = new Map(); const out = new Map(); for (const g of graphs) for (const a of g.atoms) if (a.mono) { if (!m.has(a.mono)) m.set(a.mono, MONO_COLOURS[m.size % MONO_COLOURS.length]); out.set(a.id, m.get(a.mono)); } return out; }
export const radiusOfCoords = (c) => Math.max(2.6, radiusOf(c) + 0.9);
export const centroid = centroidOf;
export const qmul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
export const qaxis = (axis, ang) => { const l = Math.hypot(...axis) || 1; const s = Math.sin(ang / 2) / l; return [axis[0] * s, axis[1] * s, axis[2] * s, Math.cos(ang / 2)]; };
export const qnorm = (q) => { const l = Math.hypot(...q) || 1; return q.map((x) => x / l); };
export const qrot = (q, v) => { const [x, y, z, w] = q; const [vx, vy, vz] = v; const tx = 2 * (y * vz - z * vy); const ty = 2 * (z * vx - x * vz); const tz = 2 * (x * vy - y * vx); return [vx + w * tx + (y * tz - z * ty), vy + w * ty + (z * tx - x * tz), vz + w * tz + (x * ty - y * tx)]; };
/** MiniPicture description of a graph (tray tiles): heavy atoms seen from the front. */
export function pictureOf(graph, coords) {
  const heavy = graph.atoms.filter((a) => a.el !== "H" && a.el !== PORT); const ix = new Map(heavy.map((a, i) => [a.id, i]));
  return { atoms: heavy.map((a) => ({ el: a.el, x: coords[a.id][0], y: coords[a.id][1], z: coords[a.id][2] })), bonds: graph.bonds.filter((b) => ix.has(b.a) && ix.has(b.b)).map((b) => [ix.get(b.a), ix.get(b.b)]) };
}
/** A small persistent store so every tab keeps its own state when the user moves between tabs (switching tabs never resets a workspace). */
export function useKept(store, key, init) {
  const [v, setV] = useState(() => (key in store ? store[key] : (store[key] = typeof init === "function" ? init() : init)));
  const set = useCallback((u) => { setV((p) => { const n = typeof u === "function" ? u(p) : u; store[key] = n; return n; }); }, [store, key]);
  return [v, set];
}

/** On-screen half-extents [x, y] of a body (its atoms rotated by the pose quaternion, then moved to the pose position), used only to frame the camera. */
export function screenExtent(b) {
  const [qx, qy, qz, qw] = b.pose.quat; let mx = 0; let my = 0;
  for (const p of Object.values(b.coords)) {
    const [x, y, z] = p; const tx = 2 * (qy * z - qz * y); const ty = 2 * (qz * x - qx * z); const tz = 2 * (qx * y - qy * x);
    const rx = x + qw * tx + (qy * tz - qz * ty); const ry = y + qw * ty + (qz * tx - qx * tz);
    mx = Math.max(mx, Math.abs(rx + b.pose.pos[0]) + 1.6); my = Math.max(my, Math.abs(ry + b.pose.pos[1]) + 1.6);
  }
  return [mx, my];
}

const dropCache = new WeakMap();
/** The same graph without some atoms (and their bonds); cached per graph so the 3D stage gets a stable object.  Used to hide the end group while the radical mechanism is shown. */
export function withoutAtoms(g, ids) { if (!ids?.length) return g; const key = ids.join("|"); let m = dropCache.get(g); if (!m) { m = new Map(); dropCache.set(g, m); } let r = m.get(key); if (!r) { const drop = new Set(ids); r = subgraph(g, g.atoms.filter((a) => !drop.has(a.id)).map((a) => a.id)); m.set(key, r); } return r; }
