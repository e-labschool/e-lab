import { useEffect, useRef, useState } from "react";

/** Smoothly moves atoms from their previous displayed position to the new coordinates (geometry changed after a bond-order change,
 *  ring closure, ...).  Atoms present in both coordinate sets are interpolated; new atoms appear at their target.  Disabled for
 *  reduced motion, when the molecule itself was swapped (`resetKey` changes) and by the test hook globalThis.__HC_NO_ANIM. */
export default function useTweenedCoords(coords, { enabled = true, resetKey = "", duration = 380 } = {}) {
  const [shown, setShown] = useState(coords);
  const cur = useRef(coords); const key = useRef(resetKey); const raf = useRef(0);
  useEffect(() => {
    cancelAnimationFrame(raf.current);
    const snap = !enabled || key.current !== resetKey || globalThis.__HC_NO_ANIM || typeof requestAnimationFrame === "undefined";
    key.current = resetKey;
    const from = cur.current; const ids = Object.keys(coords);
    const moving = !snap && ids.some((id) => from[id] && (Math.abs(from[id][0] - coords[id][0]) + Math.abs(from[id][1] - coords[id][1]) + Math.abs(from[id][2] - coords[id][2])) > 0.02);
    if (!moving) { cur.current = coords; setShown(coords); return undefined; }
    const t0 = performance.now();
    const step = (now) => {
      const t = Math.min(1, (now - t0) / duration); const e = t * t * (3 - 2 * t); const out = {};
      for (const id of ids) { const p = coords[id]; const q = from[id]; out[id] = q ? [q[0] + (p[0] - q[0]) * e, q[1] + (p[1] - q[1]) * e, q[2] + (p[2] - q[2]) * e] : p; }
      cur.current = t >= 1 ? coords : out; setShown(t >= 1 ? coords : out);
      if (t < 1) raf.current = requestAnimationFrame(step);
    };
    raf.current = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf.current);
  }, [coords, enabled, resetKey, duration]);
  return shown;
}
