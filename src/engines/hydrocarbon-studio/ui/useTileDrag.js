import { useCallback, useEffect, useRef, useState } from "react";

/** Pointer-event drag of a palette tile (finger / pen / mouse; no HTML5 drag-and-drop, no hover).  Movement under `SLOP` px is a TAP.
 *  `resolve(x, y, tile)` maps a screen point to a drop target; `onDrop(tile, target)` / `onTap(tile)` act.  Returns { drag, start, cancel }. */
const SLOP = 8;
export default function useTileDrag({ resolve, onDrop, onTap }) {
  const [drag, setDrag] = useState(null); const st = useRef(null); const fns = useRef({ resolve, onDrop, onTap }); fns.current = { resolve, onDrop, onTap };
  const stop = useRef(() => {});
  const cancel = useCallback(() => { stop.current(); setDrag(null); }, []);
  const start = useCallback((e, tile) => {
    if (e.button != null && e.button > 0) return;
    stop.current();
    const s = { tile, x0: e.clientX, y0: e.clientY, active: false, id: e.pointerId }; st.current = s;
    const move = (ev) => {
      if (ev.pointerId != null && s.id != null && ev.pointerId !== s.id) return;
      if (!s.active && Math.hypot(ev.clientX - s.x0, ev.clientY - s.y0) < SLOP) return;
      s.active = true; if (ev.cancelable) ev.preventDefault();
      setDrag({ tile, x: ev.clientX, y: ev.clientY, target: fns.current.resolve(ev.clientX, ev.clientY, tile) });
    };
    const end = (ev) => {
      if (ev.pointerId != null && s.id != null && ev.pointerId !== s.id) return;
      const was = s.active; stop.current(); setDrag(null);
      if (ev.type === "pointercancel") return;
      if (was) fns.current.onDrop(tile, fns.current.resolve(ev.clientX, ev.clientY, tile), ev); else fns.current.onTap(tile);
    };
    const key = (ev) => { if (ev.key === "Escape") { stop.current(); setDrag(null); } };
    window.addEventListener("pointermove", move, { passive: false }); window.addEventListener("pointerup", end); window.addEventListener("pointercancel", end); window.addEventListener("keydown", key);
    stop.current = () => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", end); window.removeEventListener("pointercancel", end); window.removeEventListener("keydown", key); stop.current = () => {}; st.current = null; };
  }, []);
  useEffect(() => () => stop.current(), []);
  return { drag, start, cancel };
}
