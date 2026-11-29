import { useEffect, useMemo, useRef, useState } from "react";
import { RotateCcw, RotateCw, ChevronUp, ChevronDown } from "lucide-react";
import { elementStyle } from "../../shared-3d/elementStyle.js";
import { elementOf } from "../lib/molecularGraph.js";
import { OVERLAY_COLOURS as COL } from "./overlays.js";

// USABLE 2D FALLBACK when WebGL is unavailable: the same coordinates, projected orthographically with a yaw / pitch the user can change
// (arrow keys or the buttons).  Same selection, same attachment slots, same click-to-build: the whole simulation still works.
const R_BALL = { C: 0.38, H: 0.24 };
const rotate = (p, yaw, pitch) => { const cy = Math.cos(yaw); const sy = Math.sin(yaw); const cp = Math.cos(pitch); const sp = Math.sin(pitch); const x1 = p[0] * cy + p[2] * sy; const z1 = -p[0] * sy + p[2] * cy; return [x1, p[1] * cp - z1 * sp, p[1] * sp + z1 * cp]; };

export default function Viewer2D({ graph, coords, model, showH, labels, numbering, overlay, selection, ghosts, hoverSlot, onAtom, onBond, onSlot, onEmpty, apiRef, camRef, angles, onView, previewEl }) {
  const [view, setView] = useState({ yaw: 0.35, pitch: 0.28, zoom: 1 }); const svgRef = useRef(null);
  const space = model === "space"; const sel = selection?.atom; const selBond = selection?.bond; const extra = selection?.atoms;
  const proj = useMemo(() => { const m = new Map(); for (const a of graph.atoms) { const c = coords[a.id]; if (c && (showH || a.el !== "H")) m.set(a.id, rotate(c, view.yaw, view.pitch)); } return m; }, [graph, coords, showH, view.yaw, view.pitch]);
  const slotProj = (s) => rotate(s.pos, view.yaw, view.pitch);
  const bbox = useMemo(() => { const pts = [...proj.values(), ...(ghosts ?? []).map(slotProj)]; if (!pts.length) return { x: -3, y: -3, w: 6, h: 6 }; const rr = space ? 2 : 0.7; const xs = pts.map((p) => p[0]); const ys = pts.map((p) => p[1]); const minX = Math.min(...xs) - rr; const maxX = Math.max(...xs) + rr; const minY = Math.min(...ys) - rr; const maxY = Math.max(...ys) + rr; const w = Math.max(maxX - minX, 5); const h = Math.max(maxY - minY, 4); return { x: (minX + maxX) / 2 - w / 2, y: -(maxY + minY) / 2 - h / 2, w, h }; }, [proj, ghosts, space]); // eslint-disable-line react-hooks/exhaustive-deps
  const api = useMemo(() => ({
    fit() { setView((v) => ({ ...v, zoom: 1 })); }, reset() { setView({ yaw: 0.35, pitch: 0.28, zoom: 1 }); },
    orbit(az, pol) { setView((v) => ({ ...v, yaw: v.yaw + az, pitch: Math.max(-1.45, Math.min(1.45, v.pitch + pol)) })); },
    zoom(f) { setView((v) => ({ ...v, zoom: Math.max(0.4, Math.min(4, v.zoom / f)) })); },
    distance() { return 10 / view.zoom; },
    screenOf(p) { const svg = svgRef.current; const q = rotate(p, view.yaw, view.pitch); const ctm = svg?.getScreenCTM?.(); if (!ctm) return null; const pt = svg.createSVGPoint(); pt.x = q[0]; pt.y = -q[1]; const s = pt.matrixTransform(ctm); const r = svg.getBoundingClientRect(); return { x: s.x - r.left, y: s.y - r.top, clientX: s.x, clientY: s.y }; },
    direction() { return [Math.sin(view.yaw), view.pitch, Math.cos(view.yaw)]; },
    pose() { return { twoD: true, ...view }; }, setPose(p) { if (p?.twoD) setView({ yaw: p.yaw, pitch: p.pitch, zoom: p.zoom }); },
  }), [view]);
  useEffect(() => { if (apiRef) apiRef.current = api; if (camRef) camRef.current = api; return () => { if (apiRef) apiRef.current = null; if (camRef) camRef.current = null; }; }, [api, apiRef, camRef]);
  useEffect(() => { onView?.(); }, [view, proj, onView]);
  const order = useMemo(() => [...proj.entries()].sort((a, b) => a[1][2] - b[1][2]), [proj]);
  const rOf = (el) => (space ? elementStyle(el).vdw * 0.9 : R_BALL[el] ?? 0.35); const fill = (el) => (el === "C" ? "#2b2f36" : elementStyle(el).color);
  const cx = (p) => p[0]; const cy = (p) => -p[1];
  const bonds = graph.bonds.filter((b) => proj.has(b.a) && proj.has(b.b));
  const haloOf = (id) => (id === sel ? COL.select : extra?.has(id) ? COL.added : overlay?.subAtoms.has(id) ? COL.sub : overlay?.parentAtoms.has(id) ? COL.parent : null);
  const bondHalo = (b) => (selBond === b.id ? COL.select : overlay?.multiBonds.has(b.id) ? COL.multi : overlay?.subBonds.has(b.id) ? COL.sub : overlay?.parentBonds.has(b.id) ? COL.parent : null);
  const downRef = useRef([0, 0]);
  return (
    <div className="hc-v2d" data-testid="viewer-2d" data-yaw={view.yaw.toFixed(3)} data-zoom={view.zoom.toFixed(2)}>
      <div className="hc-v2d-note" role="status" data-testid="webgl-fallback-note">3D is unavailable on this device, so this is a 2D projection of the same model. Rotate it with the arrow keys or the buttons.</div>
      <svg ref={svgRef} className="hc-v2d-svg" viewBox={`${bbox.x + bbox.w * (1 - 1 / view.zoom) / 2} ${bbox.y + bbox.h * (1 - 1 / view.zoom) / 2} ${bbox.w / view.zoom} ${bbox.h / view.zoom}`} preserveAspectRatio="xMidYMid meet" role="img" aria-label="2D projection of the molecular model"
        onPointerDown={(e) => { downRef.current = [e.clientX, e.clientY]; }}
        onClick={(e) => { if (e.target === e.currentTarget && Math.hypot(e.clientX - downRef.current[0], e.clientY - downRef.current[1]) < 6) onEmpty?.(); }}>
        {bonds.map((b) => {
          const A = proj.get(b.a); const B = proj.get(b.b); const dx = B[0] - A[0]; const dy = -(B[1] - A[1]); const L = Math.hypot(dx, dy) || 1; const nx = -dy / L; const ny = dx / L; const offs = b.aromatic ? [0] : b.order === 3 ? [-0.15, 0, 0.15] : b.order === 2 ? [-0.09, 0.09] : [0];
          const halo = bondHalo(b); const hb = elementOf(graph, b.a) === "H" || elementOf(graph, b.b) === "H";
          return (
            <g key={b.id} data-bond-id={b.id} data-testid={`v2d-bond-${b.id}`} role="button" aria-label="Bond" style={{ cursor: "pointer" }} onClick={(e) => { e.stopPropagation(); onBond?.(b.id); }}>
              {halo && <line x1={cx(A)} y1={cy(A)} x2={cx(B)} y2={cy(B)} stroke={halo} strokeOpacity={0.45} strokeWidth={0.34} strokeLinecap="round" />}
              {!space && offs.map((o, i) => <line key={i} x1={cx(A) + nx * o} y1={cy(A) + ny * o} x2={cx(B) + nx * o} y2={cy(B) + ny * o} stroke="#98a2b6" strokeWidth={hb ? 0.11 : 0.13} strokeLinecap="round" />)}
              <line x1={cx(A)} y1={cy(A)} x2={cx(B)} y2={cy(B)} stroke="transparent" strokeWidth={0.4} pointerEvents="stroke" />
            </g>);
        })}
        {ghosts?.map((s) => { const q = slotProj(s); const a = proj.get(s.atom); const hover = hoverSlot === s.key; return (
          <g key={s.key} data-testid={`slot-${s.key}`} data-slot={s.key} role="button" aria-label="Available bonding position" style={{ cursor: "copy" }} onClick={(e) => { e.stopPropagation(); onSlot?.(s); }}>
            {s.kind !== "h" && a && <line x1={cx(a)} y1={cy(a)} x2={cx(q)} y2={cy(q)} stroke="#38bdf8" strokeWidth={0.06} strokeDasharray="0.12 0.1" />}
            <circle cx={cx(q)} cy={cy(q)} r={s.kind === "h" ? 0.46 : 0.32} fill="#38bdf8" fillOpacity={hover ? 0.6 : 0.35} stroke="#0ea5e9" strokeWidth={0.05} strokeDasharray={s.kind === "h" ? "0" : "0.1 0.07"} />
            {hover && previewEl && <circle cx={cx(q)} cy={cy(q)} r={R_BALL[previewEl] ?? 0.35} fill={fill(previewEl)} fillOpacity={0.8} stroke="#222831" strokeWidth={0.03} pointerEvents="none" />}
          </g>); })}
        {order.map(([id, p]) => { const el = elementOf(graph, id); const r = rOf(el); const halo = haloOf(id); return (
          <g key={id} data-atom-id={id} data-el={el} data-testid={`v2d-atom-${id}`} role="button" aria-label={el === "C" ? "Carbon atom" : "Hydrogen atom"} style={{ cursor: "pointer" }} onClick={(e) => { e.stopPropagation(); onAtom?.(id); }}>
            {halo && <circle cx={cx(p)} cy={cy(p)} r={r * 1.45} fill={halo} fillOpacity={0.4} />}
            <circle cx={cx(p)} cy={cy(p)} r={r} fill={fill(el)} stroke={el === "H" ? "#8d97b0" : "#222831"} strokeWidth={0.035} />
            {labels && <text x={cx(p)} y={cy(p)} textAnchor="middle" dominantBaseline="central" fontSize={r * 1.2} fill={el === "C" ? "#fff" : "#1e2a44"} pointerEvents="none">{el}</text>}
          </g>); })}
        {numbering && order.filter(([id]) => numbering.has(id)).map(([id, p]) => <g key={`n${id}`} pointerEvents="none"><circle cx={cx(p)} cy={cy(p) - 0.62} r={0.24} fill="#1e293b" /><text x={cx(p)} y={cy(p) - 0.62} textAnchor="middle" dominantBaseline="central" fontSize={0.3} fontWeight={800} fill="#fff" data-testid={`num2d-${id}`}>{numbering.get(id)}</text></g>)}
        {angles?.map((an, i) => { const q = rotate(an.pos, view.yaw, view.pitch); return <text key={i} x={cx(q)} y={cy(q)} fontSize={0.3} textAnchor="middle" fill="#334155" pointerEvents="none">{an.text}</text>; })}
      </svg>
      <div className="hc-v2d-rot" role="group" aria-label="Rotate the 2D projection">
        <button type="button" className="hc-iconbtn" onClick={() => api.orbit(-0.2, 0)} aria-label="Rotate left" data-testid="v2d-left"><RotateCcw size={15} aria-hidden="true" /></button>
        <button type="button" className="hc-iconbtn" onClick={() => api.orbit(0.2, 0)} aria-label="Rotate right" data-testid="v2d-right"><RotateCw size={15} aria-hidden="true" /></button>
        <button type="button" className="hc-iconbtn" onClick={() => api.orbit(0, -0.2)} aria-label="Tilt up" data-testid="v2d-up"><ChevronUp size={15} aria-hidden="true" /></button>
        <button type="button" className="hc-iconbtn" onClick={() => api.orbit(0, 0.2)} aria-label="Tilt down" data-testid="v2d-down"><ChevronDown size={15} aria-hidden="true" /></button>
      </div>
    </div>
  );
}
