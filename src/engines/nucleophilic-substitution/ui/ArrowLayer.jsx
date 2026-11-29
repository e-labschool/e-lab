import { useEffect, useMemo, useRef, useState } from "react";
import { stepIndexAt, localT } from "../lib/geometry.js";
import { expectedArrows } from "../lib/arrows.js";
import { lonePairCount } from "../../../lib/reactions/chem.js";
import { useCtl } from "./Workspace.jsx";

// 2D overlay on the 3D stage: lone pairs, curly arrows that FOLLOW the molecule (positions are re-projected from the live coordinates every frame, so rotating
// the camera or the molecule never detaches them), and the Draw Arrows hot spots.  Arrows are electron-pushing notation, not motion paths.
const Z = [0, 0, 0];
export default function ArrowLayer({ ctl, apiRef, lonePairs, arrows }) {
  useCtl(ctl); const host = useRef(null); const [, tick] = useState(0); const last = useRef(""); const sys = ctl.sys; const path = ctl.path;
  const active = lonePairs || arrows;
  useEffect(() => { if (!active) return undefined; let raf = 0; const loop = () => { const api = apiRef.current; const el = host.current; if (api && el) { const r = el.getBoundingClientRect(); const c = ctl.frame.coords; let h = `${r.left | 0},${r.top | 0},${r.width | 0}`; for (const id of Object.keys(c)) { const p = api.screenOfFrame(c[id]); h += `|${p.clientX | 0},${p.clientY | 0}`; } if (h !== last.current) { last.current = h; tick((n) => (n + 1) % 1e6); } } raf = requestAnimationFrame(loop); }; raf = requestAnimationFrame(loop); return () => cancelAnimationFrame(raf); }, [active, apiRef, ctl]);
  const k = stepIndexAt(path, ctl.xi); const t = localT(path, ctl.xi, Math.min(k, path.N - 1)); const g = sys.states[Math.min(k, sys.states.length - 1)];
  const P = (frameP) => { const api = apiRef.current; const el = host.current; if (!api || !el || !frameP) return null; const r = el.getBoundingClientRect(); const s = api.screenOfFrame(frameP); return { x: s.clientX - r.left, y: s.clientY - r.top }; };
  const at = (id) => P(ctl.frame.coords[id]); const mid = (a, b) => { const p = at(a); const q = at(b); return p && q ? { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 } : null; };
  const near = (p, q, d) => { const dx = q.x - p.x; const dy = q.y - p.y; const L = Math.hypot(dx, dy) || 1; return { x: p.x + (dx / L) * d, y: p.y + (dy / L) * d }; };
  const endPoint = (e, from) => { if (e.type === "bond") return mid(e.a, e.b); const p = at(e.atom); if (!p) return null; return from ? near(p, from, 13) : p; };
  const tail = (e, toward) => { if (e.type === "bond") return mid(e.a, e.b); const p = at(e.atom); return p && toward ? near(p, toward, 15) : p; };
  const curve = (a, b, bend = 0.32) => { const dx = b.x - a.x; const dy = b.y - a.y; const cx = (a.x + b.x) / 2 - dy * bend; const cy = (a.y + b.y) / 2 + dx * bend; return `M${a.x.toFixed(1)},${a.y.toFixed(1)} Q${cx.toFixed(1)},${cy.toFixed(1)} ${b.x.toFixed(1)},${b.y.toFixed(1)}`; };
  const exp = useMemo(() => expectedArrows(sys, path, Math.min(k, path.N - 1)), [sys, path, k]);
  const shown = arrows && !(ctl.xi >= path.N - 1e-9) ? exp : [];
  const arrowPath = (e) => { const target = e.to.type === "atom" ? at(e.to.atom) : mid(e.to.a, e.to.b); const src = e.from.type === "lp" ? at(e.from.atom) : mid(e.from.a, e.from.b); if (!target || !src) return null;
    let a = tail(e.from, target); let b = e.to.type === "atom" ? near(target, src, 14) : target;
    if (e.from.type === "lp" && e.to.type === "atom" && e.to.atom === sys.C) { const c = at(sys.C); b = { x: (src.x + c.x) / 2 + (c.x - src.x) * 0.0, y: (src.y + c.y) / 2 }; b = near(c, src, Math.max(16, Math.hypot(c.x - src.x, c.y - src.y) / 2)); }
    return a && b ? curve(a, b) : null; };
  // lone pairs: n pairs spread around the atom, away from its bonded neighbours (screen space)
  const pairsFor = (id) => { const n = lonePairCount(g, id); if (!n) return []; const p = at(id); if (!p) return []; const nb = g.bonds.filter((b) => b.a === id || b.b === id).map((b) => at(b.a === id ? b.b : b.a)).filter(Boolean); let ax = 0; let ay = 0; for (const q of nb) { ax += q.x - p.x; ay += q.y - p.y; } const base = nb.length ? Math.atan2(-ay, -ax) : -Math.PI / 2; const spread = n === 1 ? 0 : Math.min(2.4, 0.8 * (n - 1)); const out = [];
    for (let i = 0; i < n; i += 1) { const a = base + (n === 1 ? 0 : -spread / 2 + (spread * i) / (n - 1)); const cx = p.x + Math.cos(a) * 19; const cy = p.y + Math.sin(a) * 19; const px = -Math.sin(a) * 3.2; const py = Math.cos(a) * 3.2; out.push([[cx - px, cy - py], [cx + px, cy + py]]); } return out; };
  const heavy = g.atoms.filter((a) => a.el !== "H" || (path.steps[k]?.kind === "proton" && path.steps[k].hydrogen === a.id));
  return (
    <div ref={host} className="ns-overlay" data-testid="ns-overlay" aria-hidden="true">
      <svg className="ns-arrows" width="100%" height="100%" aria-hidden="true">
        <defs><marker id="ns-ah" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="#b91c1c" /></marker></defs>
        {lonePairs && heavy.flatMap((a) => pairsFor(a.id).map((pr, i) => <g key={`${a.id}${i}`} className="ns-lp" data-testid="ns-lp" data-atom={a.id}><circle cx={pr[0][0]} cy={pr[0][1]} r="2.3" /><circle cx={pr[1][0]} cy={pr[1][1]} r="2.3" /></g>))}
        {shown.map((e) => { const d = arrowPath(e); return d ? <path key={e.id} d={d} className="ns-curly" markerEnd="url(#ns-ah)" data-testid="ns-curly" data-arrow={e.id} /> : null; })}
      </svg>
      <span className="ns-sr" aria-live="polite">{shown.length ? `Curly arrows: ${shown.map((e) => e.text).join("; ")}.` : ""}</span>
    </div>);
}
