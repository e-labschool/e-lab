import { useRef } from "react";
import { RotateCw, Trash2 } from "lucide-react";

// Contextual tools of ONE selected molecule on the Explore canvas: a round "turn" handle (drag it to spin just that molecule; the camera and the other molecules do not move)
// and a small dustbin (removes only that molecule).  Both are >= 44 px.  The host projects the molecule to a point of the canvas (`at`, in px relative to the canvas box) and
// decides what rotate / delete mean; selecting or turning never advances a reaction.
//   at         { x, y } px inside the positioned canvas box (null hides the tools)
//   onRotate   (dx, dy) => void, called for every pointer move of the handle (px since the last move)
//   onDelete   () => void
export default function MoleculeTools({ at, name = "molecule", onRotate, onDelete, onRotateStart, onRotateEnd, testId = "mol-tools" }) {
  const st = useRef(null);
  if (!at || !Number.isFinite(at.x) || !Number.isFinite(at.y)) return null;
  const down = (e) => { e.preventDefault(); e.stopPropagation(); try { e.currentTarget.setPointerCapture?.(e.pointerId); } catch { /* synthetic */ } st.current = { id: e.pointerId, x: e.clientX, y: e.clientY }; onRotateStart?.(); };
  const move = (e) => { const s = st.current; if (!s || e.pointerId !== s.id) return; e.stopPropagation(); const dx = e.clientX - s.x; const dy = e.clientY - s.y; s.x = e.clientX; s.y = e.clientY; if (dx || dy) onRotate?.(dx, dy); };
  const up = (e) => { const s = st.current; if (!s || e.pointerId !== s.id) return; st.current = null; onRotateEnd?.(); };
  const key = (e) => { const k = { ArrowLeft: [-12, 0], ArrowRight: [12, 0], ArrowUp: [0, -12], ArrowDown: [0, 12] }[e.key]; if (k) { e.preventDefault(); onRotate?.(k[0], k[1]); } };
  return (
    <div className="le-moltools" style={{ left: at.x, top: at.y }} role="toolbar" aria-label={`Selected ${name}`} data-testid={testId} onPointerDown={(e) => e.stopPropagation()}>
      <button type="button" className="le-molbtn le-molturn" data-testid="mol-rotate" aria-label={`Turn the ${name}: drag this handle (or use the arrow keys)`} title={`Turn just this ${name}: drag`} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onKeyDown={key}><RotateCw size={24} aria-hidden="true" /></button>
      <button type="button" className="le-molbtn le-moltrash" data-testid="mol-delete" aria-label={`Remove the ${name} from the canvas`} title={`Remove this ${name}`} onClick={() => onDelete?.()}><Trash2 size={22} aria-hidden="true" /></button>
    </div>);
}
