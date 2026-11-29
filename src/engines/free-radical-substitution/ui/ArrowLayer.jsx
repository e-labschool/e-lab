import { useEffect, useRef, useState } from "react";
import { arrowSpecs } from "../lib/electrons.js";
import { useScene } from "./hooks.js";

// 2D overlay on the 3D stage: curly arrows that FOLLOW the molecules (re-projected from the live coordinates every frame, so rotating the camera or a molecule never
// detaches them).  Fishhook arrow = HALF arrow head = ONE electron; full-headed arrow = an electron PAIR (heterolytic fission only).  Arrows are electron-pushing
// notation, not paths that electrons travel along.
export default function ArrowLayer({ scene, apiRef, show, extra = null }) {
  useScene(scene); const host = useRef(null); const [, tick] = useState(0); const last = useRef("");
  useEffect(() => { if (!show) return undefined; let raf = 0; const loop = () => { const api = apiRef.current; const el = host.current; if (api && el) { const r = el.getBoundingClientRect(); let h = `${r.left | 0},${r.width | 0}`; for (const a of arrowSpecs(scene)) { const p = api.screenOf(a.from); const q = api.screenOf(a.to); h += `|${p.x | 0},${p.y | 0},${q.x | 0},${q.y | 0}`; } if (h !== last.current) { last.current = h; tick((n) => (n + 1) % 1e6); } } raf = requestAnimationFrame(loop); }; raf = requestAnimationFrame(loop); return () => cancelAnimationFrame(raf); }, [show, apiRef, scene]);
  const api = apiRef.current; const arrows = show && api ? arrowSpecs(scene) : [];
  const curve = (a, b, bend) => { const dx = b.x - a.x; const dy = b.y - a.y; const cx = (a.x + b.x) / 2 - dy * bend; const cy = (a.y + b.y) / 2 + dx * bend; return `M${a.x.toFixed(1)},${a.y.toFixed(1)} Q${cx.toFixed(1)},${cy.toFixed(1)} ${b.x.toFixed(1)},${b.y.toFixed(1)}`; };
  const shorten = (p, q, d) => { const dx = q.x - p.x; const dy = q.y - p.y; const L = Math.hypot(dx, dy) || 1; return { x: q.x - (dx / L) * d, y: q.y - (dy / L) * d }; };
  return (
    <div ref={host} className="fr-overlay" data-testid="fr-overlay" aria-hidden="true">
      <svg className="fr-arrows" width="100%" height="100%" aria-hidden="true">
        <defs>
          <marker id="fr-half" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="9" markerHeight="9" orient="auto"><path d="M0,5 L9,5 L1.5,0.6" fill="#b91c1c" stroke="#b91c1c" strokeWidth="1.2" strokeLinejoin="round" /></marker>
          <marker id="fr-full" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="8" markerHeight="8" orient="auto"><path d="M0,0.5 L9,5 L0,9.5 z" fill="#b91c1c" /></marker>
        </defs>
        {arrows.map((a, i) => { const p = api.screenOf(a.from); const q = api.screenOf(a.to); const e = shorten(p, q, 4); const bend = (i % 2 ? -0.32 : 0.32); return <path key={a.id} d={curve(p, e, bend)} className={`fr-curly ${a.kind}`} markerEnd={`url(#fr-${a.kind === "full" ? "full" : "half"})`} data-testid="fr-curly" data-kind={a.kind} data-electrons={a.electrons} data-arrow={a.id} />; })}
        {extra}
      </svg>
      <span className="fr-sr" aria-live="polite">{arrows.length ? `Electron arrows: ${arrows.map((a) => `${a.kind === "full" ? "full-headed arrow, a pair" : "fishhook arrow, one electron"}: ${a.text}`).join("; ")}.` : ""}</span>
    </div>);
}
