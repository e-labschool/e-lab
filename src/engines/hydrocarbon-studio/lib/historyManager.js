// Undo / redo of CHEMICAL edits.  A snapshot is the complete relevant molecular state { graph, coords, mode }; camera moves and
// selection never create an entry.  Snapshots are immutable objects, so storing references is safe and cheap.
const LIMIT = 120;
export const emptyHistory = () => ({ past: [], future: [] });
export const pushHistory = (h, snap) => ({ past: [...h.past, snap].slice(-LIMIT), future: [] });
export const canUndo = (h) => h.past.length > 0; export const canRedo = (h) => h.future.length > 0;
export function undo(h, current) { if (!h.past.length) return null; const snap = h.past[h.past.length - 1]; return { snap, history: { past: h.past.slice(0, -1), future: [current, ...h.future] } }; }
export function redo(h, current) { if (!h.future.length) return null; const [snap, ...rest] = h.future; return { snap, history: { past: [...h.past, current], future: rest } }; }
