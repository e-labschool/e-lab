import { useEffect, useRef, useState } from "react";
import { roleOf } from "../lib/steps.js";

// HTML/SVG overlay on the 3D stage, re-projected from the SAME live coordinates every frame (so turning the camera or a molecule never detaches it):
//   atom symbols (+ charge), partial-charge symbols (delta+ / delta-, symbols only: no numbers), curly arrows (full-headed = an electron PAIR) and the transition-state mark.
// Nothing here changes the 3D state.  Hints never go here: they go to the info line under the canvas.
const SUP = (q) => (q === 0 ? "" : `${Math.abs(q) > 1 ? Math.abs(q) : ""}${q > 0 ? "+" : "−"}`);
export function arrowPoints(scene, arrow, co) {
  const P = (id) => co[id]; const end = (e) => { if (e.type === "bond") { const a = P(e.a); const b = P(e.b); return a && b ? { p: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], dy: 0 } : null; } const p = P(e.atom); return p ? { p, dy: e.type === "lp" ? -16 : 0 } : null; };
  const a = end(arrow.from); const b = end(arrow.to); return a && b ? { a, b } : null;
}
export default function Overlay({ scene, apiRef, view }) {
  const [, tick] = useState(0); const last = useRef(""); const host = useRef(null); const sub = useRef(0);
  useEffect(() => scene.subscribe(() => { sub.current += 1; last.current = ""; }), [scene]);
  useEffect(() => { let raf = 0; const loop = () => { const api = apiRef.current; if (api) { const f = scene.frame; let h = `${sub.current}:`; for (const id in f.coords) { const s = api.screenOf(f.coords[id]); h += `${s.x | 0},${s.y | 0};`; } h += JSON.stringify(view.current); if (h !== last.current) { last.current = h; tick((n) => (n + 1) % 1e6); } } raf = requestAnimationFrame(loop); }; raf = requestAnimationFrame(loop); return () => cancelAnimationFrame(raf); }, [scene, apiRef, view]);
  const api = apiRef.current; const v = view.current; if (!api) return <div ref={host} className="ea-overlay" aria-hidden="true" />;
  const f = scene.frame; const g = scene.displayGraph(); const co = f.coords; const out = [];
  const scr = (id) => (co[id] ? api.screenOf(co[id]) : null);
  const dyn = new Map(); for (const [id, sign] of Object.entries(f.partials)) dyn.set(id, sign);
  const stat = new Map(); if (v.partial) for (const b of scene.bodies.values()) { const r = roleOf(g, b.atoms); if (r.type === "HX") { for (const id of b.atoms) stat.set(id, g.atoms.find((a) => a.id === id).el === "H" ? "+" : "−"); } }
  for (const a of g.atoms) { const s = scr(a.id); if (!s) continue; const q = a.charge ?? 0;
    if (a.el !== "H" && v.labels !== false) out.push(<span key={`l${a.id}`} className="ea-atomlbl" data-testid="ea-atomlbl" data-el={a.el} data-atom={a.id} data-ion={q !== 0 ? "1" : "0"} style={{ transform: `translate(${s.x}px, ${s.y}px) translate(-50%,-50%)` }}><b>{a.el}</b>{q !== 0 && <i>{SUP(q)}</i>}</span>);
    else if (a.el === "H" && q !== 0) out.push(<span key={`l${a.id}`} className="ea-atomlbl" data-el="H" data-atom={a.id} data-ion="1" style={{ transform: `translate(${s.x}px, ${s.y}px) translate(-50%,-50%)` }}><b>H</b><i>{SUP(q)}</i></span>);
    const sg = dyn.get(a.id) ?? stat.get(a.id); if (sg && v.partials !== false) out.push(<span key={`d${a.id}`} className="ea-delta" data-testid="ea-delta" data-sign={sg} data-atom={a.id} style={{ transform: `translate(${s.x}px, ${s.y}px) translate(10px,-30px)` }}>δ{sg === "+" ? "+" : "−"}</span>); }
  const ts = f.cxs.find((c) => c.ts); if (ts && v.ts !== false && co[ts.probe]) { const s = scr(ts.probe); out.push(<span key="ts" className="ea-ts" data-testid="ea-ts-mark" style={{ transform: `translate(${s.x}px, ${s.y}px) translate(-50%,-42px)` }}>‡ transition state</span>); }
  const arrows = []; if (v.arrows) f.cxs.forEach((c) => c.arrows.forEach((ar, i) => { const pts = arrowPoints(scene, ar, co); if (!pts) return; const p = api.screenOf(pts.a.p); const q = api.screenOf(pts.b.p); const P0 = { x: p.x, y: p.y + pts.a.dy }; const Q0 = { x: q.x, y: q.y + pts.b.dy };
    const dx = Q0.x - P0.x; const dy = Q0.y - P0.y; const L = Math.hypot(dx, dy) || 1; const E = { x: Q0.x - (dx / L) * 5, y: Q0.y - (dy / L) * 5 }; const bend = (i % 2 ? -0.3 : 0.3); const cx = (P0.x + E.x) / 2 - dy * bend; const cy = (P0.y + E.y) / 2 + dx * bend;
    arrows.push(<path key={`${c.index}${ar.id}`} d={`M${P0.x.toFixed(1)},${P0.y.toFixed(1)} Q${cx.toFixed(1)},${cy.toFixed(1)} ${E.x.toFixed(1)},${E.y.toFixed(1)}`} className="ea-curly" markerEnd="url(#ea-head)" data-testid="ea-curly" data-arrow={ar.id} />); }));
  return (
    <div ref={host} className="ea-overlay" data-testid="ea-overlay" aria-hidden="true">
      <svg className="ea-arrows" width="100%" height="100%" aria-hidden="true"><defs><marker id="ea-head" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="8" markerHeight="8" orient="auto"><path d="M0,0.5 L9,5 L0,9.5 z" fill="#b91c1c" /></marker></defs>{arrows}</svg>
      {out}
    </div>);
}
