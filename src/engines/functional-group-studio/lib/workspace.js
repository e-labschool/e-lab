// BUILD WORKSPACE (pure state): several molecules on a blank canvas, each with its own graph and pose, one selected molecule, undo / redo.
//   body = { id, graph, pose: { pos: [x, y, z], quat: [x, y, z, w] } }   the pose is VIEW state (move / turn) and is not part of the undo history;
//   every chemical edit goes through ws.apply(...) and is undoable.  Nothing here knows about React or three.
import { applyTool } from "./build.js";
import { coordsFor } from "./geometry.js";

export const MAX_BODIES = 6;
const widthOf = (g) => { const c = coordsFor(g); const xs = Object.values(c).map((p) => p[0]); return xs.length ? Math.max(...xs) - Math.min(...xs) : 2; };
export const newWorkspace = () => ({ bodies: [], selected: null, nextId: 1, past: [], future: [], version: 0 });
const snap = (ws) => ({ bodies: ws.bodies, selected: ws.selected });
const commit = (ws, bodies, selected, extra = {}) => ({ ...ws, ...extra, bodies, selected, past: [...ws.past, snap(ws)].slice(-60), future: [], version: ws.version + 1 });
export function freeSpot(ws, graph) {
  const w = widthOf(graph) / 2 + 0.8; const taken = ws.bodies.map((b) => ({ x: b.pose.pos[0], y: b.pose.pos[1], w: widthOf(b.graph) / 2 + 0.8 }));
  for (const y of [0, 2.7, -2.7]) for (let k = 0; k < 33; k += 1) { const x = k === 0 ? 0 : (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.5; if (Math.abs(x) > 8) continue; if (taken.every((t) => Math.abs(t.y - y) >= 2.6 || Math.abs(t.x - x) >= t.w + w)) return [x, y, 0]; }
  return [0, 0, 0];
}
/** Add a molecule (blank canvas -> first body).  Returns { ok, ws, id } or { ok:false, message }. */
export function addMolecule(ws, graph, pos = null) {
  if (ws.bodies.length >= MAX_BODIES) return { ok: false, message: `The canvas holds up to ${MAX_BODIES} molecules: remove one or press Clear.` };
  const id = `m${ws.nextId}`; const p = pos ?? freeSpot(ws, graph); const body = { id, graph, pose: { pos: [...p], quat: [0, 0, 0, 1] } };
  return { ok: true, id, ws: commit(ws, [...ws.bodies, body], id, { nextId: ws.nextId + 1 }) };
}
/** Apply a tray tool to a target ({ atom } or { bond }) of body `id`. */
export function applyToBody(ws, id, tool, target) {
  const b = ws.bodies.find((x) => x.id === id); if (!b) return { ok: false, message: "That molecule is no longer on the canvas." };
  const r = applyTool(b.graph, tool, target); if (!r.ok) return r;
  return { ...r, ws: commit(ws, ws.bodies.map((x) => (x.id === id ? { ...x, graph: r.graph } : x)), id) };
}
export function replaceGraph(ws, id, graph) { return commit(ws, ws.bodies.map((x) => (x.id === id ? { ...x, graph } : x)), id); }
export const removeBody = (ws, id) => commit(ws, ws.bodies.filter((b) => b.id !== id), ws.selected === id ? null : ws.selected);
export const clearAll = (ws) => (ws.bodies.length ? commit(ws, [], null) : ws);
export const select = (ws, id) => (ws.selected === id ? ws : { ...ws, selected: id, version: ws.version + 1 });
export function undo(ws) { if (!ws.past.length) return ws; const prev = ws.past.at(-1); return { ...ws, ...prev, past: ws.past.slice(0, -1), future: [snap(ws), ...ws.future], version: ws.version + 1 }; }
export function redo(ws) { if (!ws.future.length) return ws; const nx = ws.future[0]; return { ...ws, ...nx, past: [...ws.past, snap(ws)], future: ws.future.slice(1), version: ws.version + 1 }; }
export const selectedBody = (ws) => ws.bodies.find((b) => b.id === ws.selected) ?? null;
export const isBlank = (ws) => ws.bodies.length === 0;
