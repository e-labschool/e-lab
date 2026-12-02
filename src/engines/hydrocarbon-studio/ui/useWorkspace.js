import { useCallback, useRef, useState } from "react";
import { newWorkspace } from "../lib/builderOps.js";
import { canRedo, canUndo, emptyHistory, pushHistory, redo as hRedo, undo as hUndo } from "../lib/historyManager.js";

/** A molecule workspace with undo / redo, a selection and a status message.  `run(op)` applies a pure builderOps operation:
 *  accepted -> one undo step, selection moved to the new atom / bond; rejected -> the molecule is untouched and a message explains why. */
export const validWorkspace = (v) => !!v && Array.isArray(v.graph?.atoms) && Array.isArray(v.graph?.bonds) && typeof v.coords === "object" && (v.mode === "smart" || v.mode === "manual") && v.graph.atoms.every((a) => a.id === undefined || v.coords[a.id]);
const NONE = Object.freeze({ atom: null, bond: null });

export default function useWorkspace(initial, onChange) {
  const [state, setState] = useState(() => ({ ws: validWorkspace(initial) ? initial : newWorkspace("smart"), history: emptyHistory(), selection: NONE, message: null, rev: 0, epoch: 0 }));
  const ref = useRef(state);
  const commit = useCallback((next) => { ref.current = next; setState(next); onChange?.(next.ws); }, [onChange]);
  const say = useCallback((text, kind = "info") => { const s = ref.current; ref.current = { ...s, message: text ? { text, kind, n: (s.message?.n ?? 0) + 1 } : null }; setState(ref.current); }, []);
  const run = useCallback((op) => {
    const s = ref.current; const r = op(s.ws);
    if (!r.ok) { say(r.message, "error"); return r; }
    const selection = r.select && (r.select.atom || r.select.bond) ? { atom: r.select.atom ?? null, bond: r.select.bond ?? null } : NONE;
    commit({ ...s, ws: r.ws, history: r.ws === s.ws ? s.history : pushHistory(s.history, s.ws), selection, message: r.message ? { text: r.message, kind: "ok", n: (s.message?.n ?? 0) + 1 } : null, rev: s.rev + 1 });
    return r;
  }, [commit, say]);
  /** Replace the workspace (new molecule): undoable, keeps nothing selected, bumps the camera fit key. */
  const replace = useCallback((ws, text = "") => { const s = ref.current; commit({ ...s, ws, history: pushHistory(s.history, s.ws), selection: NONE, message: text ? { text, kind: "ok", n: (s.message?.n ?? 0) + 1 } : null, rev: s.rev + 1, epoch: s.epoch + 1 }); }, [commit]);
  const undo = useCallback(() => { const s = ref.current; const r = hUndo(s.history, s.ws); if (!r) return; commit({ ...s, ws: r.snap, history: r.history, selection: NONE, message: { text: "Undone.", kind: "info", n: (s.message?.n ?? 0) + 1 }, rev: s.rev + 1, epoch: s.epoch + 1 }); }, [commit]);
  const redo = useCallback(() => { const s = ref.current; const r = hRedo(s.history, s.ws); if (!r) return; commit({ ...s, ws: r.snap, history: r.history, selection: NONE, message: { text: "Redone.", kind: "info", n: (s.message?.n ?? 0) + 1 }, rev: s.rev + 1, epoch: s.epoch + 1 }); }, [commit]);
  /** A pose change of the whole molecule (turn): not an edit, so no undo step and no new revision; the graph and the identity are unchanged. */
  const turn = useCallback((f) => { const s = ref.current; commit({ ...s, ws: { ...s.ws, coords: f(s.ws.coords) } }); }, [commit]);
  const select = useCallback((sel) => { const s = ref.current; ref.current = { ...s, selection: sel ? { atom: sel.atom ?? null, bond: sel.bond ?? null } : NONE }; setState(ref.current); }, []);
  return { ws: state.ws, selection: state.selection, message: state.message, rev: state.rev, epoch: state.epoch, canUndo: canUndo(state.history), canRedo: canRedo(state.history), run, replace, turn, undo, redo, select, say, get: () => ref.current };
}
