import { useSyncExternalStore } from "react";
// A tiny observable store: leaf components subscribe to just the slice they draw, so a 60 fps torsion update re-renders a number, not the page.
export function createStore(initial) {
  let state = initial; const subs = new Set();
  return { get: () => state, set(patch) { const next = typeof patch === "function" ? patch(state) : { ...state, ...patch }; if (next === state) return; state = next; for (const f of [...subs]) f(); }, subscribe(f) { subs.add(f); return () => subs.delete(f); } };
}
export const useStore = (store, selector = (s) => s) => useSyncExternalStore(store.subscribe, () => selector(store.get()), () => selector(store.get()));
