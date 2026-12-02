import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Eraser } from "lucide-react";
import { elementStyle } from "../../shared-3d/elementStyle.js";
import { trayItems, trayTitle, fissionTiles } from "../lib/tray.js";
import { useScene } from "./hooks.js";
import { freeSpot } from "../lib/presets.js";
import { Btn } from "./parts.jsx";

// THE TRAY (Explore mode): big tiles with a mini picture and a label.  Drag one into the workspace (a real pointer drag with a ghost that follows the finger) or tap it to
// put it in a free place.  The species is created by the same engine call as every other molecule; if it is dropped close to a species it can react with, they connect
// (scene.dropped); if the pair has no supported pathway the scene says so and bounces it away.
const MAX_BODIES = 9;

/** Mini picture of a species: balls (CPK colours) and sticks seen from the front, with a dot for each unpaired electron. */
export function MiniPicture({ tile, size = 74 }) {
  const { graph, coords } = tile; const ids = graph.atoms.map((a) => a.id); const pts = ids.map((id) => coords[id]); const R = (el) => elementStyle(el).vdw * 0.27;
  const x0 = Math.min(...graph.atoms.map((a, i) => pts[i][0] - R(a.el))); const x1 = Math.max(...graph.atoms.map((a, i) => pts[i][0] + R(a.el)));
  const y0 = Math.min(...graph.atoms.map((a, i) => -pts[i][1] - R(a.el))); const y1 = Math.max(...graph.atoms.map((a, i) => -pts[i][1] + R(a.el)));
  const w = x1 - x0; const h = y1 - y0; const pad = 0.18; const order = ids.map((id, i) => i).sort((a, b) => pts[a][2] - pts[b][2]); const at = (id) => coords[id];
  return (
    <svg className="fr-mini" width={size} height={size} viewBox={`${x0 - pad} ${y0 - pad} ${w + 2 * pad} ${h + 2 * pad}`} preserveAspectRatio="xMidYMid meet" aria-hidden="true" data-testid="tray-mini">
      {graph.bonds.map((b) => (<line key={b.id} x1={at(b.a)[0]} y1={-at(b.a)[1]} x2={at(b.b)[0]} y2={-at(b.b)[1]} stroke="#64748b" strokeWidth="0.2" strokeLinecap="round" />))}
      {order.map((i) => { const a = graph.atoms[i]; const st = elementStyle(a.el); return (<g key={a.id}><circle cx={pts[i][0]} cy={-pts[i][1]} r={R(a.el)} fill={st.color} stroke="#1f2937" strokeWidth="0.05" />
        {(a.rad ?? 0) > 0 && <circle cx={pts[i][0] + R(a.el) * 0.55} cy={-pts[i][1] - R(a.el) * 0.75} r={R(a.el) * 0.26} fill="#111827" stroke="#fff" strokeWidth="0.04" data-testid="tray-dot" />}</g>); })}
    </svg>);
}

export default function Tray({ scene, api, stage, opts, open, onToggle, onClear, fission = false, mode = "homolytic", title }) {
  useScene(scene); const tiles = useMemo(() => (fission ? fissionTiles() : trayItems(stage, opts)), [fission, stage, opts.smiles, opts.X, opts.envKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const onCanvas = new Set(scene.species().map((x) => x.display));
  const [drag, setDrag] = useState(null); const state = useRef(null);
  useEffect(() => () => { state.current = null; }, []);
  const spawn = (tile, pos) => {
    if (scene.bodies.size + scene.cxs.length >= MAX_BODIES) { scene.hint = { kind: "full", text: "The flask is full: press Clear, or drag something out of the way." }; scene.notify(); return; }
    scene.cancelAnim(); scene.endDrag(); scene.hint = null; const at = [Math.max(-8, Math.min(8, pos[0])), Math.max(-4.6, Math.min(4.6, pos[1])), 0]; if (fission && mode === "heterolytic" && !tile.heteroOk) { scene.hint = { kind: "nopath", text: `${tile.label} is non-polar: its bond can only break homolytically. Switch to Homolytic.` }; scene.notify(); return; }
    const id = tile.spawn(scene, at, { mode }); if (fission) { scene.notify(); return; } const body = scene.bodies.get(id); if (!body) return; body.pos[2] = Math.min(body.pos[2], 0.01);
    scene._contact(body); scene.notify(); scene.dropped(id);
  };
  const onDown = (tile) => (e) => {
    if (e.button !== undefined && e.button !== 0 && e.pointerType === "mouse") return; e.preventDefault(); try { e.currentTarget.setPointerCapture?.(e.pointerId); } catch { /* synthetic */ }
    state.current = { tile, id: e.pointerId, x0: e.clientX, y0: e.clientY, moved: false }; setDrag({ tile, x: e.clientX, y: e.clientY, over: false });
  };
  const overStage = (x, y) => { const c = document.querySelector(".fr-stage canvas"); if (!c) return false; const r = c.getBoundingClientRect(); return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom; };
  const onMove = (e) => { const s = state.current; if (!s || e.pointerId !== s.id) return; if (Math.hypot(e.clientX - s.x0, e.clientY - s.y0) > 6) s.moved = true; setDrag({ tile: s.tile, x: e.clientX, y: e.clientY, over: s.moved && overStage(e.clientX, e.clientY) }); };
  const end = (e, cancel) => {
    const s = state.current; if (!s || e.pointerId !== s.id) return; state.current = null; setDrag(null); if (cancel) return;
    if (s.moved) { if (overStage(e.clientX, e.clientY) && api.current) spawn(s.tile, api.current.worldAt(e.clientX, e.clientY)); }
    else spawn(s.tile, freeSpot(scene));
  };
  const onKey = (tile) => (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); spawn(tile, freeSpot(scene)); } };
  return (
    <aside className={"fr-tray" + (open ? "" : " is-closed")} data-testid="fr-tray" data-open={open ? "1" : "0"} aria-label="Tray of molecules and radicals">
      <div className="fr-tray-head">
        <button type="button" className="fr-tray-toggle" onClick={onToggle} aria-expanded={open} aria-label={open ? "Hide the tray" : "Show the tray"} data-testid="tray-toggle">{open ? <ChevronLeft size={22} aria-hidden="true" /> : <ChevronRight size={22} aria-hidden="true" />}{open ? <span>{title ?? trayTitle[stage] ?? "Species"}</span> : <span className="fr-sr">Show the tray</span>}</button>
      </div>
      {open && (<>
        <ul className="fr-tray-list" data-testid="tray-list">
          {tiles.map((t) => (
            <li key={t.id}><div role="button" tabIndex={0} className={"fr-tile" + (onCanvas.has(t.label) ? " is-on" : "")} data-on={onCanvas.has(t.label) ? "1" : "0"} data-testid={`tile-${t.id}`} data-label={t.label} aria-label={`${t.name || t.label}: drag into the workspace, or press Enter to add it`}
              onPointerDown={onDown(t)} onPointerMove={onMove} onPointerUp={(e) => end(e, false)} onPointerCancel={(e) => end(e, true)} onKeyDown={onKey(t)}>
              <MiniPicture tile={t} /><span className="fr-tile-label">{t.label}{t.radicals > 0 && <span className="fr-tile-rad"> radical</span>}</span><span className="fr-tile-name">{onCanvas.has(t.label) ? "on canvas ✓" : t.name}</span></div></li>))}
        </ul>
        <div className="fr-tray-actions">
          <Btn icon={Eraser} onClick={onClear} testId="tray-clear" label="Clear the workspace" className="fr-big">Clear</Btn>
        </div>
      </>)}
      {drag && (<div className={"fr-ghost" + (drag.over ? " is-over" : "")} style={{ left: drag.x, top: drag.y }} data-testid="tray-ghost" aria-hidden="true"><MiniPicture tile={drag.tile} size={96} /><span>{drag.tile.label}</span></div>)}
    </aside>);
}
