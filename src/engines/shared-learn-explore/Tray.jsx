import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Eraser } from "lucide-react";

// THE TRAY (Explore): big (>= 44 px, in fact ~80 px) draggable tiles, each with a small picture and a label.  Drag a tile onto the canvas (a REAL pointer drag with a ghost that
// follows the finger) or tap / press Enter to add it.  The host decides what a drop means (onDrop); tiles that are already in use are ticked (tile.used).
//   sections  [{ id, title?, tiles: [{ id, label, name?, picture?: node, used?: bool, disabled?: bool, note?: string }] }]
//   hostDrag  optional (event, tile) => void: the HOST owns the drag (it needs live feedback while dragging, e.g. valid positions lighting up); the tray then draws no ghost.
//             A tap / keyboard / programmatic click is still reported through onDrop(tile, { tap: true }).
//   onDrop    (tile, { tap, clientX, clientY, overCanvas }) -> void.  The canvas is whatever element carries `data-le-drop` (see BlankCanvas), or `dropSelector`.
export default function Tray({ sections, open, onToggle, onDrop, onClear, title = "Tray", help, dropSelector = "[data-le-drop]", testId = "le-tray", clearLabel = "Clear", extra = null, ariaLabel, hostDrag = null, helpTestId }) {
  const [drag, setDrag] = useState(null); const state = useRef(null);
  useEffect(() => () => { state.current = null; }, []);
  const rectOk = (x, y) => { const el = document.querySelector(dropSelector); if (!el) return false; const r = el.getBoundingClientRect(); return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom; };
  const onDown = (tile) => (e) => {
    if (tile.disabled) return; if (hostDrag) { hostDrag(e, tile); return; } if (e.button !== undefined && e.button !== 0 && e.pointerType === "mouse") return; e.preventDefault(); try { e.currentTarget.setPointerCapture?.(e.pointerId); } catch { /* synthetic pointer ids */ }
    state.current = { tile, id: e.pointerId, x0: e.clientX, y0: e.clientY, moved: false }; setDrag({ tile, x: e.clientX, y: e.clientY, over: false });
  };
  const onMove = (e) => { const s = state.current; if (!s || e.pointerId !== s.id) return; if (Math.hypot(e.clientX - s.x0, e.clientY - s.y0) > 6) s.moved = true; setDrag({ tile: s.tile, x: e.clientX, y: e.clientY, over: s.moved && rectOk(e.clientX, e.clientY) }); };
  const end = (e, cancel) => {
    const s = state.current; if (!s || e.pointerId !== s.id) return; state.current = null; setDrag(null); if (cancel) return;
    if (s.moved) { if (rectOk(e.clientX, e.clientY)) onDrop(s.tile, { tap: false, clientX: e.clientX, clientY: e.clientY, overCanvas: true }); } else onDrop(s.tile, { tap: true, overCanvas: false });
  };
  const onKey = (tile) => (e) => { if (tile.disabled) return; if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onDrop(tile, { tap: true, overCanvas: false }); } };
  return (
    <aside className={"le-tray" + (open ? "" : " is-closed")} data-testid={testId} data-open={open ? "1" : "0"} aria-label={ariaLabel ?? `${title}: tiles to drag onto the canvas`}>
      <div className="le-tray-head">
        <button type="button" className="le-tray-toggle" onClick={onToggle} aria-expanded={open} aria-label={open ? "Hide the tray" : "Show the tray"} data-testid={`${testId}-toggle`}>{open ? <ChevronLeft size={22} aria-hidden="true" /> : <ChevronRight size={22} aria-hidden="true" />}{open ? <span>{title}</span> : <span className="le-sr">Show the tray</span>}</button>
      </div>
      {open && (<>
        {help && <p className="le-tray-help" data-testid={helpTestId}>{help}</p>}
        <div className="le-tray-scroll" data-testid={`${testId}-list`}>
          {sections.map((sec) => (
            <section key={sec.id} className="le-tray-sec" aria-label={sec.title}>
              {sec.title && <h4 className="le-tray-sech">{sec.title}</h4>}
              <ul className="le-tray-list">
                {sec.tiles.map((t) => (
                  <li key={t.id}><div role="button" tabIndex={t.disabled ? -1 : 0} aria-disabled={t.disabled ? "true" : undefined} className={"le-tile" + (t.used ? " is-on" : "") + (t.armed ? " is-armed" : "") + (t.disabled ? " is-off" : "")} aria-pressed={t.armed === undefined ? undefined : !!t.armed} data-on={t.used ? "1" : "0"} data-testid={`tile-${t.id}`} data-label={t.label} title={t.note}
                    aria-label={`${t.name || t.label}: drag onto the canvas, or press Enter to add it${t.used ? " (already on the canvas)" : ""}`}
                    onPointerDown={onDown(t)} onPointerMove={onMove} onPointerUp={(e) => end(e, false)} onPointerCancel={(e) => end(e, true)} onKeyDown={onKey(t)} onClick={(e) => { if (e.detail === 0 && !t.disabled) onDrop(t, { tap: true, overCanvas: false }); }}>
                    <span className="le-tile-pic">{t.picture}</span><span className="le-tile-label">{t.label}</span><span className="le-tile-name">{t.used ? "on canvas ✓" : t.name}</span></div></li>))}
              </ul>
            </section>))}
        </div>
        {extra}
        {onClear && <div className="le-tray-actions"><button type="button" className="le-btn le-big" onClick={onClear} data-testid="le-clear" aria-label="Clear the canvas: back to blank"><Eraser size={17} aria-hidden="true" /><span>{clearLabel}</span></button></div>}
      </>)}
      {drag && (<div className={"le-ghost" + (drag.over ? " is-over" : "")} style={{ left: drag.x, top: drag.y }} data-testid="tray-ghost" aria-hidden="true"><span className="le-ghost-pic">{drag.tile.picture}</span><span>{drag.tile.label}</span></div>)}
    </aside>);
}
