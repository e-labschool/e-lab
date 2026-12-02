import { isGrabEvent } from "./pointerModel.js";

/**
 * SHARED POINTER GESTURES of every 3D organic stage (see pointerModel.js for the rules).  Call inside an effect and return the result as the cleanup:
 *     useEffect(() => attachMoleculeGestures({ el: gl.domElement, getControls: () => controls.current, pick, isLocked, onStart, onDrag, onEnd, onBackgroundTap, invalidate }), [...]);
 *   pick(clientX, clientY)  -> hit | null      the molecule (or atom) under the pointer; anything non-null GRABS it
 *   onStart(hit, e)         a molecule was pressed (selecting; never advances a reaction)
 *   onDrag(dx, dy, hit, e)  pointer px since the last call, only after the pointer travelled a few px (a tap is not a drag)
 *   onEnd({ moved, hit }, e)  released (moved = total px travelled; < 4 means it was a tap)
 *   onBackgroundTap(e)      pressed and released on empty canvas without moving (de-select)
 *   isLocked()              true -> molecules cannot be grabbed (the press falls through to the camera)
 * Right / middle button, Shift / Ctrl / Meta, and a second finger are NEVER molecule grabs: they stay with OrbitControls (pan, pan, pinch-pan-zoom).  A second finger arriving during a
 * molecule drag ends that drag and hands the view back.  OrbitControls is disabled only while a molecule is being dragged.
 */
export function attachMoleculeGestures({ el, getControls, pick, isLocked, onStart, onDrag, onEnd, onBackgroundTap, canEnableControls, invalidate }) {
  let active = null; const setControls = (on) => { const c = getControls?.(); if (c) c.enabled = on && (canEnableControls ? canEnableControls() : true); };
  const finish = (ev, cancelled = false) => {
    if (!active) return; const a = active; active = null; el.removeEventListener("pointermove", move); el.removeEventListener("pointerup", up); el.removeEventListener("pointercancel", up);
    try { el.releasePointerCapture?.(a.pid); } catch { /* synthetic pointer ids */ } setControls(true); onEnd?.({ moved: a.moved, hit: a.hit, cancelled }, ev); invalidate?.();
  };
  function move(ev) { const a = active; if (!a || ev.pointerId !== a.pid) return; const dx = ev.clientX - a.lx; const dy = ev.clientY - a.ly; a.lx = ev.clientX; a.ly = ev.clientY; a.moved += Math.abs(dx) + Math.abs(dy); if (a.moved < 3) return; onDrag?.(dx, dy, a.hit, ev); invalidate?.(); }
  function up(ev) { if (active && ev.pointerId !== undefined && ev.pointerId !== active.pid) return; finish(ev); }
  const down = (e) => {
    if (active) { finish(e, true); return; }
    const grab = isGrabEvent(e); const hit = grab && !isLocked?.() ? pick(e.clientX, e.clientY) : null;
    if (!hit) { if (grab && onBackgroundTap) { const x0 = e.clientX; const y0 = e.clientY; const pid = e.pointerId; const bgUp = (ev) => { if (ev.pointerId !== pid) return; el.removeEventListener("pointerup", bgUp); if (Math.hypot(ev.clientX - x0, ev.clientY - y0) < 4) onBackgroundTap(ev); }; el.addEventListener("pointerup", bgUp); } return; }
    const c = getControls?.(); if (c) c.enabled = false; try { el.setPointerCapture?.(e.pointerId); } catch { /* synthetic pointer ids */ }
    active = { pid: e.pointerId, lx: e.clientX, ly: e.clientY, moved: 0, hit }; onStart?.(hit, e); invalidate?.();
    el.addEventListener("pointermove", move); el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up);
  };
  el.addEventListener("pointerdown", down, true);
  return () => { el.removeEventListener("pointerdown", down, true); if (active) finish(null, true); };
}
