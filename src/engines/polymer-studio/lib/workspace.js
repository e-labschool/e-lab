// WORKSPACE (pure state): several bodies on a blank canvas, one selected body, undo / redo.
//   body = { id, kind, ...payload, pose: { pos: [x, y, z], quat: [x, y, z, w] } }.  The pose is VIEW state (move / turn): it is not part of the undo history; every chemical change is.
//   Nothing here knows React or three.  The same module serves the addition and the condensation workspaces.
export const MAX_BODIES = 8;
export const newWorkspace = () => ({ bodies: [], selected: null, nextId: 1, past: [], future: [], version: 0, history: [] });
const snap = (ws) => ({ bodies: ws.bodies, selected: ws.selected, history: ws.history });
const commit = (ws, bodies, selected, extra = {}) => ({ ...ws, ...extra, bodies, selected, past: [...ws.past, snap(ws)].slice(-60), future: [], version: ws.version + 1 });
export const nextPoseId = (ws) => `w${ws.nextId}`;
const widthOf = (b) => { const xs = Object.values(b.coords ?? {}).map((p) => p[0]); return xs.length ? Math.max(...xs) - Math.min(...xs) : 3; };
export function freeSpot(ws, body) {
  const w = widthOf(body) / 2 + 1; const taken = ws.bodies.map((b) => ({ x: b.pose.pos[0], y: b.pose.pos[1], w: widthOf(b) / 2 + 1 }));
  for (const y of [0, 3.2, -3.2, 6, -6]) for (let k = 0; k < 41; k += 1) { const x = k === 0 ? 0 : (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.6; if (Math.abs(x) > 12) continue; if (taken.every((t) => Math.abs(t.y - y) >= 3 || Math.abs(t.x - x) >= t.w + w)) return [x, y, 0]; }
  return [0, 0, 0];
}
/** Add a body.  Returns { ok, ws, id } or { ok: false, message }. */
export function addBody(ws, body, pos = null) {
  if (ws.bodies.length >= MAX_BODIES) return { ok: false, message: `The canvas holds up to ${MAX_BODIES} molecules: remove one or press Clear.` };
  const id = body.id ?? `w${ws.nextId}`; const b = { ...body, id, pose: { pos: [...(pos ?? freeSpot(ws, body))], quat: [0, 0, 0, 1] } };
  return { ok: true, id, ws: commit(ws, [...ws.bodies, b], id, { nextId: ws.nextId + 1 }) };
}
/** Replace some bodies by others (a join, a hydrolysis, a chain growing): `remove` ids, `add` bodies (already carrying poses), optional history entry. */
export function replaceBodies(ws, remove, add, entry = null, selectId = null) {
  const keep = ws.bodies.filter((b) => !remove.includes(b.id)); return commit(ws, [...keep, ...add], selectId ?? add[0]?.id ?? null, { history: entry ? [...ws.history, entry] : ws.history, nextId: ws.nextId + add.length });
}
export const updateBody = (ws, id, patch) => commit(ws, ws.bodies.map((b) => (b.id === id ? { ...b, ...patch } : b)), id);
export const removeBody = (ws, id) => commit(ws, ws.bodies.filter((b) => b.id !== id), ws.selected === id ? null : ws.selected);
export const clearAll = (ws) => (ws.bodies.length ? commit(ws, [], null, { history: [] }) : ws);
export const select = (ws, id) => (ws.selected === id ? ws : { ...ws, selected: id, version: ws.version + 1 });
export function undo(ws) { if (!ws.past.length) return ws; const prev = ws.past.at(-1); return { ...ws, ...prev, past: ws.past.slice(0, -1), future: [snap(ws), ...ws.future], version: ws.version + 1 }; }
export function redo(ws) { if (!ws.future.length) return ws; const nx = ws.future[0]; return { ...ws, ...nx, past: [...ws.past, snap(ws)], future: ws.future.slice(1), version: ws.version + 1 }; }
export const selectedBody = (ws) => ws.bodies.find((b) => b.id === ws.selected) ?? null;
export const isBlank = (ws) => ws.bodies.length === 0;
