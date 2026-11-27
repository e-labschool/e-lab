import { useEffect, useMemo, useRef, useState } from "react";
import { stepIndexAt, localT } from "../lib/geometry.js";
import { expectedArrows, validateArrow, validateSet } from "../lib/arrows.js";
import { lonePairCount } from "../../../lib/reactions/chem.js";
import { useCtl } from "./Workspace.jsx";

// 2D overlay on the 3D stage: lone pairs, curly arrows that FOLLOW the molecule (positions are re-projected from the live coordinates every frame, so rotating
// the camera or the molecule never detaches them), and the Draw Arrows hot spots.  Arrows are electron-pushing notation, not motion paths.
const Z = [0, 0, 0];
export default function ArrowLayer({ ctl, apiRef, lonePairs, arrows, draw, reduced, onFeedback }) {
  useCtl(ctl); const host = useRef(null); const [, tick] = useState(0); const last = useRef(""); const sys = ctl.sys; const path = ctl.path;
  const [k0, setK0] = useState(0); const [drawn, setDrawn] = useState([]); const [pending, setPending] = useState(null); const [msg, setMsg] = useState(null);
  const active = lonePairs || arrows || draw;
  useEffect(() => { if (!active) return undefined; let raf = 0; const loop = () => { const api = apiRef.current; const el = host.current; if (api && el) { const r = el.getBoundingClientRect(); const c = ctl.frame.coords; let h = `${r.left | 0},${r.top | 0},${r.width | 0}`; for (const id of Object.keys(c)) { const p = api.screenOfFrame(c[id]); h += `|${p.clientX | 0},${p.clientY | 0}`; } if (h !== last.current) { last.current = h; tick((n) => (n + 1) % 1e6); } } raf = requestAnimationFrame(loop); }; raf = requestAnimationFrame(loop); return () => cancelAnimationFrame(raf); }, [active, apiRef, ctl]);
  const k = draw ? k0 : stepIndexAt(path, ctl.xi); const t = localT(path, ctl.xi, Math.min(k, path.N - 1)); const g = sys.states[Math.min(k, sys.states.length - 1)];
  const P = (frameP) => { const api = apiRef.current; const el = host.current; if (!api || !el || !frameP) return null; const r = el.getBoundingClientRect(); const s = api.screenOfFrame(frameP); return { x: s.clientX - r.left, y: s.clientY - r.top }; };
  const at = (id) => P(ctl.frame.coords[id]); const mid = (a, b) => { const p = at(a); const q = at(b); return p && q ? { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 } : null; };
  const near = (p, q, d) => { const dx = q.x - p.x; const dy = q.y - p.y; const L = Math.hypot(dx, dy) || 1; return { x: p.x + (dx / L) * d, y: p.y + (dy / L) * d }; };
  const endPoint = (e, from) => { if (e.type === "bond") return mid(e.a, e.b); const p = at(e.atom); if (!p) return null; return from ? near(p, from, 13) : p; };
  const tail = (e, toward) => { if (e.type === "bond") return mid(e.a, e.b); const p = at(e.atom); return p && toward ? near(p, toward, 15) : p; };
  const curve = (a, b, bend = 0.32) => { const dx = b.x - a.x; const dy = b.y - a.y; const cx = (a.x + b.x) / 2 - dy * bend; const cy = (a.y + b.y) / 2 + dx * bend; return `M${a.x.toFixed(1)},${a.y.toFixed(1)} Q${cx.toFixed(1)},${cy.toFixed(1)} ${b.x.toFixed(1)},${b.y.toFixed(1)}`; };
  const exp = useMemo(() => expectedArrows(sys, path, Math.min(k, path.N - 1)), [sys, path, k]);
  const shown = arrows && !draw && !(ctl.xi >= path.N - 1e-9) ? exp : [];
  const arrowPath = (e) => { const target = e.to.type === "atom" ? at(e.to.atom) : mid(e.to.a, e.to.b); const src = e.from.type === "lp" ? at(e.from.atom) : mid(e.from.a, e.from.b); if (!target || !src) return null;
    let a = tail(e.from, target); let b = e.to.type === "atom" ? near(target, src, 14) : target;
    if (e.from.type === "lp" && e.to.type === "atom" && e.to.atom === sys.C) { const c = at(sys.C); b = { x: (src.x + c.x) / 2 + (c.x - src.x) * 0.0, y: (src.y + c.y) / 2 }; b = near(c, src, Math.max(16, Math.hypot(c.x - src.x, c.y - src.y) / 2)); }
    return a && b ? curve(a, b) : null; };
  // lone pairs: n pairs spread around the atom, away from its bonded neighbours (screen space)
  const pairsFor = (id) => { const n = lonePairCount(g, id); if (!n) return []; const p = at(id); if (!p) return []; const nb = g.bonds.filter((b) => b.a === id || b.b === id).map((b) => at(b.a === id ? b.b : b.a)).filter(Boolean); let ax = 0; let ay = 0; for (const q of nb) { ax += q.x - p.x; ay += q.y - p.y; } const base = nb.length ? Math.atan2(-ay, -ax) : -Math.PI / 2; const spread = n === 1 ? 0 : Math.min(2.4, 0.8 * (n - 1)); const out = [];
    for (let i = 0; i < n; i += 1) { const a = base + (n === 1 ? 0 : -spread / 2 + (spread * i) / (n - 1)); const cx = p.x + Math.cos(a) * 19; const cy = p.y + Math.sin(a) * 19; const px = -Math.sin(a) * 3.2; const py = Math.cos(a) * 3.2; out.push([[cx - px, cy - py], [cx + px, cy + py]]); } return out; };
  const awayDir = (id) => { const p = at(id); if (!p) return null; let ax = 0; let ay = 0; for (const b of g.bonds) { if (b.a !== id && b.b !== id) continue; const q = at(b.a === id ? b.b : b.a); if (q) { ax += q.x - p.x; ay += q.y - p.y; } } const L = Math.hypot(ax, ay); return L < 1e-3 ? { x: 0, y: -1 } : { x: -ax / L, y: -ay / L }; };
  const heavy = g.atoms.filter((a) => a.el !== "H" || (path.steps[k]?.kind === "proton" && path.steps[k].hydrogen === a.id));
  const resetDraw = (kk) => { setDrawn([]); setPending(null); setMsg(null); onFeedback?.(null); if (kk !== undefined) { setK0(kk); ctl.setXi(kk + 0.12); } };
  useEffect(() => { if (draw) { ctl.setXi(k0 + 0.12); } /* hold the reactants of the chosen step so the electrons can be located */ }, [draw]); // eslint-disable-line react-hooks/exhaustive-deps
  const choose = (end, role) => { if (role === "tail") { setPending(end); setMsg({ ok: true, text: "Now choose where the electrons go (the arrow head)." }); return; }
    const arrow = { from: pending, to: end }; const v = validateArrow(sys, path, k0, arrow); const next = [...drawn.filter((d) => !(d.ok === false)), { ...arrow, ok: v.ok, matched: v.matched }]; setDrawn(next); setPending(null);
    const set = validateSet(sys, path, k0, next.filter((d) => d.ok)); const done = set.complete; setMsg({ ok: v.ok, text: v.ok ? (done ? `${v.message} All the arrows for this step are drawn.` : v.message) : v.message }); onFeedback?.({ ok: v.ok, done }); };
  const label = (e) => (e.type === "bond" ? `the ${g.atoms.find((a) => a.id === e.a)?.el}–${g.atoms.find((a) => a.id === e.b)?.el} bond` : `${g.atoms.find((a) => a.id === e.atom)?.el}`);
  const tails = []; const heads = [];
  if (draw) { for (const a of heavy) if (lonePairCount(g, a.id) > 0) tails.push({ key: `lp${a.id}`, end: { type: "lp", atom: a.id }, pos: (() => { const p = at(a.id); const d = awayDir(a.id); return p && d ? { x: p.x + d.x * 26, y: p.y + d.y * 26 } : null; })(), text: `lone pair on ${a.el}` });
    for (const b of g.bonds) { const m = mid(b.a, b.b); const el = (id) => g.atoms.find((a) => a.id === id)?.el; if (el(b.a) === "H" && el(b.b) === "H") continue; if (b.a.startsWith("n") !== b.b.startsWith("n") ) continue; tails.push({ key: `b${b.a}${b.b}`, end: { type: "bond", a: b.a, b: b.b }, pos: m, text: `${el(b.a)}–${el(b.b)} bond` }); }
    for (const a of heavy) heads.push({ key: `h${a.id}`, end: { type: "atom", atom: a.id }, pos: at(a.id), text: `${a.el}${a.charge ? (a.charge > 0 ? "⁺" : "⁻") : ""}` }); }
  const spots = pending ? heads : tails;
  return (
    <div ref={host} className="ns-overlay" data-testid="ns-overlay" aria-hidden={!draw}>
      <svg className="ns-arrows" width="100%" height="100%" aria-hidden="true">
        <defs><marker id="ns-ah" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="#b91c1c" /></marker><marker id="ns-ah2" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="#7c3aed" /></marker></defs>
        {lonePairs && heavy.flatMap((a) => pairsFor(a.id).map((pr, i) => <g key={`${a.id}${i}`} className="ns-lp" data-testid="ns-lp" data-atom={a.id}><circle cx={pr[0][0]} cy={pr[0][1]} r="2.3" /><circle cx={pr[1][0]} cy={pr[1][1]} r="2.3" /></g>))}
        {shown.map((e) => { const d = arrowPath(e); return d ? <path key={e.id} d={d} className="ns-curly" markerEnd="url(#ns-ah)" data-testid="ns-curly" data-arrow={e.id} /> : null; })}
        {draw && drawn.map((e, i) => { const target = e.to.type === "atom" ? at(e.to.atom) : mid(e.to.a, e.to.b); const src = e.from.type === "lp" ? at(e.from.atom) : mid(e.from.a, e.from.b); if (!target || !src) return null; const a = tail(e.from, target); const b = e.to.type === "atom" ? near(target, src, 14) : target; return <path key={i} d={curve(a, b)} className={"ns-curly ns-user" + (e.ok ? " is-ok" : " is-bad")} markerEnd="url(#ns-ah2)" data-testid="ns-user-arrow" />; })}
      </svg>
      {draw && (
        <div className="ns-drawbar" data-testid="ns-drawbar" role="group" aria-label="Draw curly arrows">
          {path.N > 1 && <label>Step <select value={k0} onChange={(e) => resetDraw(Number(e.target.value))} data-testid="ns-draw-step" aria-label="Which step to draw arrows for">{path.steps.map((s, i) => <option key={i} value={i}>{i + 1}: {s.kind === "sn2" ? "substitution" : s.kind === "ionise" ? "ionisation" : s.kind === "capture" ? "attack" : "proton transfer"}</option>)}</select></label>}
          <span className="ns-drawhint" role="status" data-testid="ns-draw-msg" data-ok={msg ? (msg.ok ? "1" : "0") : ""}>{msg ? msg.text : `Choose where an arrow starts: a lone pair or a bond. This step needs ${exp.length} arrow${exp.length > 1 ? "s" : ""}.`}</span>
          <button type="button" className="ns-mini ns-btn" onClick={() => resetDraw()} data-testid="ns-draw-clear">Clear arrows</button>
        </div>)}
      {draw && spots.map((s) => s.pos && (<button key={s.key} type="button" className={"ns-spot" + (pending ? " is-head" : " is-tail")} style={{ left: s.pos.x, top: s.pos.y }} aria-label={pending ? `Arrow head: ${s.text}` : `Arrow tail: ${s.text}`} data-testid={`ns-spot-${s.key}`} onClick={() => choose(s.end, pending ? "head" : "tail")}><span>{pending ? "" : ""}</span></button>))}
      {draw && pending && <button type="button" className="ns-mini ns-btn ns-cancel" data-testid="ns-draw-cancel" onClick={() => { setPending(null); setMsg(null); }}>Cancel this arrow</button>}
      <span className="ns-sr" aria-live="polite">{shown.length ? `Curly arrows: ${shown.map((e) => e.text).join("; ")}.` : ""}</span>
    </div>);
}
