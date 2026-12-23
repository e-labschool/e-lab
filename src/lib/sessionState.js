import { useCallback, useEffect, useState } from "react";

// Small shared persistence layer for UI state that should survive a page
// reload or navigating away and back within the same browser tab (NOT a
// substitute for keeping components mounted: ordinary tab switches never
// reload the page, so live React state already survives them -- see
// docs/STATE_PERSISTENCE.md). Backed by sessionStorage, namespaced, and
// defensive: private mode / disabled storage degrade to plain useState.

const NS = "e-lab:ss:";

function store() {
  try { return typeof window !== "undefined" ? window.sessionStorage : null; } catch { return null; }
}

export function sessionKey(...parts) {
  return NS + parts.filter((p) => p !== undefined && p !== null && p !== "").join(":");
}

export function readSession(key, fallback, storage = store()) {
  if (!storage || !key) return fallback;
  try {
    const raw = storage.getItem(key);
    return raw == null ? fallback : JSON.parse(raw);
  } catch { return fallback; }
}

export function writeSession(key, value, storage = store()) {
  if (!storage || !key) return false;
  try {
    if (value === undefined) storage.removeItem(key); else storage.setItem(key, JSON.stringify(value));
    return true;
  } catch { return false; }
}

export function removeSession(key, storage = store()) {
  if (!storage || !key) return;
  try { storage.removeItem(key); } catch { /* storage unavailable */ }
}

/** useState whose value is mirrored to sessionStorage under `key`
 * (build it with sessionKey("sim", lessonId, blockId, "tab")). The key may
 * change (e.g. a different lesson): the stored value for the new key is
 * loaded. `validate(value)` can reject stale/foreign stored shapes. */
export function useSessionState(key, initial, { validate } = {}) {
  const defaultValue = () => typeof initial === "function" ? initial() : initial;
  const read = () => {
    const stored = readSession(key, undefined);
    try { if (stored !== undefined && (!validate || validate(stored))) return stored; } catch { /* stale shape */ }
    return defaultValue();
  };
  // Keep scope and value in ONE snapshot. A render-phase scope transition
  // prevents child effects or persistence from reading the previous account's
  // state under the new key. React retries this component before committing.
  const [entry, setEntry] = useState(() => ({ key, value: read(), persist: true }));
  const current = entry.key === key ? entry : { key, value: read(), persist: true };
  if (current !== entry) setEntry(current);
  useEffect(() => {
    if (current.key !== key) return;
    if (current.persist) writeSession(key, current.value);
    else removeSession(key);
  }, [key, current]);
  const setState = useCallback((update) => {
    setEntry(prev => {
      // A late callback belonging to the old scope cannot mutate the new one.
      if (prev.key !== key) return prev;
      const value = typeof update === "function" ? update(prev.value) : update;
      return Object.is(prev.value, value) && prev.persist ? prev : { key, value, persist: true };
    });
  }, [key]);
  const reset = useCallback(() => {
    setEntry(prev => prev.key === key ? { key, value: typeof initial === "function" ? initial() : initial, persist: false } : prev);
  }, [key, initial]);
  return [current.value, setState, reset];
}
