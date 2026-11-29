import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Cable, Trash2 } from "lucide-react";
import { elementOf } from "../lib/molecularGraph.js";
import { ORDER_WORD } from "./builderTiles.js";

// Small contextual controls that float right next to the selected atom or bond: a trash button (one tap deletes, Undo restores) and, for a
// bond, single / double / triple.  Every control is a >= 44px touch target.  Position = the projected 3D point, kept in step with the camera
// through `subscribe` (the viewer pings it whenever it renders a frame); when the viewer cannot say where the point is (no layout) the tools
// sit at the top centre of the stage so they are still reachable.
const MARGIN = 6;
export default function FloatingTools({ graph, coords, selection, apiRef, subscribe, onDelete, onOrder, onConnect, connecting, bondOrder, aromatic }) {
  const box = useRef(null); const el = useRef(null); const [, bump] = useState(0);
  const atomId = selection.atom; const bondId = selection.bond;
  const bond = bondId ? graph.bonds.find((b) => b.id === bondId) : null; const atom = atomId ? graph.atoms.find((a) => a.id === atomId) : null;
  useEffect(() => subscribe?.(() => bump((n) => n + 1)), [subscribe]);
  const anchor = bond ? (coords[bond.a] && coords[bond.b] ? coords[bond.a].map((v, i) => (v + coords[bond.b][i]) / 2) : null) : atom ? coords[atom.id] : null;
  useLayoutEffect(() => {
    const node = el.current; const host = box.current; if (!node || !host || !anchor) return;
    const api = apiRef.current; const p = api?.screenOf?.(anchor); const hr = host.getBoundingClientRect();
    let x; let y;
    if (p && Number.isFinite(p.clientX) && hr.width > 0) { x = p.clientX - hr.left + 34; y = p.clientY - hr.top - 46 - (bond ? 8 : 0); } else { x = hr.width / 2; y = 16; }
    const w = node.offsetWidth || 52; const h = node.offsetHeight || 52;
    if (hr.width > 0) { x = Math.max(MARGIN, Math.min(hr.width - w - MARGIN, x)); y = Math.max(MARGIN + 44, Math.min(hr.height - h - MARGIN, y)); }
    node.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
  });
  if (!anchor || (!bond && !atom)) return null;
  const isC = atom && elementOf(graph, atom.id) === "C";
  return (
    <div ref={box} className="hc-float" data-testid="float-layer">
      <div ref={el} className={"hc-floatbar" + (bond ? " is-bond" : "")} role="toolbar" aria-label={bond ? "Selected bond" : "Selected atom"} data-testid={bond ? "bond-bar" : "atom-bar"} onPointerDown={(e) => e.stopPropagation()}>
        {bond && [1, 2, 3].map((o) => (
          <button key={o} type="button" className={"hc-floatbtn hc-floatord" + (bondOrder === o ? " is-on" : "")} aria-pressed={bondOrder === o} disabled={aromatic} onClick={() => bondOrder !== o && onOrder(o)} data-testid={`bond-${o}`} aria-label={`${ORDER_WORD[o]} bond`} title={aromatic ? "Aromatic ring bonds belong to the benzene template" : `Make this bond ${ORDER_WORD[o]}`}>
            <svg viewBox="0 0 28 18" width="26" height="18" aria-hidden="true">{(o === 1 ? [9] : o === 2 ? [6, 12] : [3, 9, 15]).map((y) => <line key={y} x1="3" x2="25" y1={y} y2={y} stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />)}</svg>
          </button>
        ))}
        {isC && onConnect && <button type="button" className={"hc-floatbtn hc-floatjoin" + (connecting ? " is-on" : "")} aria-pressed={!!connecting} onClick={onConnect} data-testid="connect" aria-label={connecting ? "Cancel joining" : "Join to another carbon (for example to close a ring)"} title={connecting ? "Tap again to cancel" : "Join to another carbon (e.g. close a ring)"}><Cable size={20} aria-hidden="true" /><span>{connecting ? "Cancel" : "Join"}</span></button>}
        <button type="button" className="hc-floatbtn hc-floattrash" onClick={onDelete} data-testid={bond ? "bond-delete" : "atom-delete"} aria-label={bond ? "Delete this bond" : "Delete this atom"} title="Delete (Undo brings it back)"><Trash2 size={22} aria-hidden="true" /></button>
      </div>
    </div>
  );
}
