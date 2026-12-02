import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { RotateCw, Trash2 } from "lucide-react";

// FLOATING TOOLS beside the ONE selected molecule (Explore): a TURN handle (drag it, or use the arrow keys, to spin only this molecule about its own centre; the camera, the other
// molecules and every reaction coordinate stay where they are) and a small DUSTBIN (removes only this molecule; Back under Fine control brings it back).  Every control is >= 44 px.
// Selecting never reacts by itself: only dropping a molecule next to a compatible one does.
const MARGIN = 6;
export default function MolTools({ scene, apiRef }) {
  const box = useRef(null); const bar = useRef(null); const drag = useRef(null); const [, bump] = useState(0); const [note, setNote] = useState(null);
  useEffect(() => scene.subscribe(() => bump((n) => n + 1)), [scene]);
  const m = scene.selectedMol();
  const place = () => { const node = bar.current; const host = box.current; const sel = scene.selectedMol(); if (!node || !host || !sel) return; const p = apiRef.current?.screenOf?.(sel.center); const hr = host.getBoundingClientRect();
    let x; let y; if (p && Number.isFinite(p.clientX) && hr.width > 0) { x = p.clientX - hr.left + 52; y = p.clientY - hr.top - 74; } else { x = hr.width / 2; y = 16; }
    const w = node.offsetWidth || 120; const h = node.offsetHeight || 60; if (hr.width > 0) { x = Math.max(MARGIN, Math.min(hr.width - w - MARGIN, x)); y = Math.max(MARGIN + 40, Math.min(hr.height - h - MARGIN, y)); } node.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`; };
  useLayoutEffect(place); useEffect(() => scene.onView(place), [scene]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setNote(null); }, [scene.selMol]);
  if (!m) return null;
  const turn = (dx, dy) => { const api = apiRef.current; if (!api) return; scene.rotateMol(m.atom, dx, dy, api.basisAt(m.center)); };
  const down = (e) => { e.stopPropagation(); e.preventDefault(); if (!m.rotatable) { setNote(m.why || "A single atom looks the same from every side."); return; } try { e.currentTarget.setPointerCapture?.(e.pointerId); } catch { /* synthetic */ } drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY }; };
  const move = (e) => { const d = drag.current; if (!d || e.pointerId !== d.id) return; turn(e.clientX - d.x, e.clientY - d.y); d.x = e.clientX; d.y = e.clientY; };
  const up = (e) => { if (drag.current?.id === e.pointerId) drag.current = null; };
  const key = (e) => { const s = 12; const k = { ArrowLeft: [-s, 0], ArrowRight: [s, 0], ArrowUp: [0, -s], ArrowDown: [0, s] }[e.key]; if (k) { e.preventDefault(); if (m.rotatable) turn(k[0], k[1]); } };
  const del = () => { const r = scene.deleteMol(m.atom); if (!r.ok) setNote(r.reason); };
  return (
    <div ref={box} className="fr-float" data-testid="mol-layer">
      <div ref={bar} className="fr-floatbar" role="toolbar" aria-label={`Selected molecule ${m.label}`} data-testid="mol-bar" data-mol={m.label} onPointerDown={(e) => e.stopPropagation()}>
        <span className="fr-floatname" data-testid="mol-name">{m.label}</span>
        <button type="button" className="fr-floatbtn fr-floatturn" data-testid="mol-rotate" aria-disabled={!m.rotatable} aria-label={`Turn ${m.label}: drag this handle, or use the arrow keys`} title="Drag to turn only this molecule" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onKeyDown={key}><RotateCw size={22} aria-hidden="true" /></button>
        <button type="button" className="fr-floatbtn fr-floattrash" data-testid="mol-delete" aria-disabled={!m.deletable} aria-label={`Delete ${m.label}`} title="Delete this molecule (Back under Fine control restores it)" onClick={del}><Trash2 size={22} aria-hidden="true" /></button>
        {note && <span className="fr-floatnote" role="status" data-testid="mol-note">{note}</span>}
      </div>
    </div>);
}
