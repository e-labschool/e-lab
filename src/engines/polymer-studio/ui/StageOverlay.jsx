import { useEffect, useRef, useState } from "react";
import { BE_COLORS } from "../../shared-3d/bondElectrons.js";

// ONE transparent SVG layer over the 3D stage.  It draws what is not an atom: electron dots on bonds, curly / half-headed ("fishhook") arrows, the repeat-unit brackets [ ]ₙ and a few labels.
// The host passes getItems(): primitives in WORLD coordinates (the layer projects them with the camera of the stage every frame, so it follows rotation, zoom and dragging).
//   { type: "dot",     p, n (1 | 2), along: [pA, pB] (the bond axis), off (-1 | 0 | 1), lift (px), tone }
//   { type: "arrow",   kind: "pair" | "fishhook", from, to, side (+1 | -1), tone }
//   { type: "label",   p, text, tone, lift (px) }
//   { type: "bracket", side: "L" | "R", a, b (the two atoms of the cut bond), inside (a point inside the unit), pts (unit atoms), sub (text), tone }
const TONES = { pi: "#7c3aed", new: "#16a34a", leave: "#2563eb", frag: "#0f8f86", unit: "#0f8f86", arrow: "#b91c1c" };
const R = (v) => Math.round(v * 2) / 2;
const sub2 = (a, b) => [a[0] - b[0], a[1] - b[1]]; const len2 = (v) => Math.hypot(v[0], v[1]) || 1; const unit2 = (v) => { const l = len2(v); return [v[0] / l, v[1] / l]; }; const rot = (v, a) => [v[0] * Math.cos(a) - v[1] * Math.sin(a), v[0] * Math.sin(a) + v[1] * Math.cos(a)];

function project(api, box, items) {
  const r = box.getBoundingClientRect(); const P = (w) => { const q = api.screenOfPoint(w); return q ? [q.clientX - r.left, q.clientY - r.top] : null; }; const out = [];
  for (const it of items) {
    if (it.type === "dot") { const p = P(it.p); const a = it.along && P(it.along[0]); const b = it.along && P(it.along[1]); if (p) out.push({ ...it, p, dir: a && b ? unit2(sub2(b, a)) : [1, 0] }); }
    else if (it.type === "arrow") { const f = P(it.from); const t = P(it.to); if (f && t) out.push({ ...it, from: f, to: t }); }
    else if (it.type === "label") { const p = P(it.p); if (p) out.push({ ...it, p }); }
    else if (it.type === "bracket") { const a = P(it.a); const b = P(it.b); const ins = P(it.inside); const pts = it.pts.map(P).filter(Boolean); if (a && b && ins) out.push({ ...it, a, b, inside: ins, pts }); }
  }
  return out;
}
const sig = (arr) => arr.map((q) => [q.type, q.id ?? "", ...(q.p ? [R(q.p[0]), R(q.p[1])] : []), ...(q.from ? [R(q.from[0]), R(q.from[1]), R(q.to[0]), R(q.to[1])] : []), ...(q.a ? [R(q.a[0]), R(q.a[1]), R(q.b[0]), R(q.b[1])] : []), q.text ?? "", q.n ?? "", q.off ?? "", q.lift ?? "", q.sub ?? ""].join(",")).join(";");

function Arrow({ it }) {
  const { from, to, kind } = it; const side = it.side ?? 1; const d = sub2(to, from); const L = len2(d); const nrm = [-d[1] / L, d[0] / L]; const bow = Math.max(24, L * 0.36) * side; const c = [(from[0] + to[0]) / 2 + nrm[0] * bow, (from[1] + to[1]) / 2 + nrm[1] * bow];
  const tan = unit2(sub2(to, c)); const col = TONES[it.tone ?? "arrow"];
  const head = kind === "fishhook"
    ? <path d={`M ${to[0]} ${to[1]} L ${to[0] - rot(tan, side * 0.5)[0] * 15} ${to[1] - rot(tan, side * 0.5)[1] * 15}`} stroke={col} strokeWidth="3.4" strokeLinecap="round" fill="none" />
    : <path d={`M ${to[0]} ${to[1]} L ${to[0] - rot(tan, 0.45)[0] * 15} ${to[1] - rot(tan, 0.45)[1] * 15} L ${to[0] - rot(tan, -0.45)[0] * 15} ${to[1] - rot(tan, -0.45)[1] * 15} Z`} fill={col} stroke={col} strokeWidth="1.5" strokeLinejoin="round" />;
  return <g className="ps-arrow" data-kind={kind}><path d={`M ${from[0]} ${from[1]} Q ${c[0]} ${c[1]} ${to[0]} ${to[1]}`} stroke={col} strokeWidth="3.2" strokeLinecap="round" fill="none" />{head}</g>;
}
function Dots({ it }) { // the shared BondElectrons look: LARGE amber and blue dots with a dark rim; a pair is one amber + one blue dot side by side, a single electron is amber or blue
  const perp = [-it.dir[1], it.dir[0]]; const base = [it.p[0], it.p[1] - (it.lift ?? 0)];
  const spots = it.n === 2 ? [[base[0] + perp[0] * 10, base[1] + perp[1] * 10], [base[0] - perp[0] * 10, base[1] - perp[1] * 10]] : [[base[0] + perp[0] * 10 * (it.off ?? 0), base[1] + perp[1] * 10 * (it.off ?? 0)]];
  const one = String(it.id ?? "").split("").reduce((a, c) => a + c.charCodeAt(0), 0) % 2;
  return <g className="ps-edots" data-n={it.n}>{spots.map((s2, i) => <circle key={i} cx={s2[0]} cy={s2[1]} r="9" fill={BE_COLORS[it.n === 2 ? i : one]} />)}</g>;
}
function Label({ it }) {
  const w = it.text.length * 8.6 + 18; const x = it.p[0]; const y = it.p[1] - (it.lift ?? 30); const col = TONES[it.tone] ?? "#334155";
  return <g className="ps-olabel"><rect x={x - w / 2} y={y - 15} width={w} height="28" rx="14" stroke={col} /><text x={x} y={y + 5} textAnchor="middle">{it.text}</text></g>;
}
function Bracket({ it }) {
  const m = [(it.a[0] + it.b[0]) / 2, (it.a[1] + it.b[1]) / 2]; const ax = unit2(sub2(it.b, it.a)); const nrm = [-ax[1], ax[0]]; const toIn = sub2(it.inside, m); const dir = toIn[0] * ax[0] + toIn[1] * ax[1] >= 0 ? 1 : -1;
  let h = 40; for (const p of it.pts) { const v = sub2(p, m); h = Math.max(h, Math.abs(v[0] * nrm[0] + v[1] * nrm[1]) + 26); }
  const top = [m[0] + nrm[0] * h, m[1] + nrm[1] * h]; const bot = [m[0] - nrm[0] * h, m[1] - nrm[1] * h]; const s = 16; const sx = [ax[0] * dir * s, ax[1] * dir * s]; const col = TONES.unit;
  return (<g className="ps-bracket" data-side={it.side}><path d={`M ${top[0] + sx[0]} ${top[1] + sx[1]} L ${top[0]} ${top[1]} L ${bot[0]} ${bot[1]} L ${bot[0] + sx[0]} ${bot[1] + sx[1]}`} stroke={col} strokeWidth="5" strokeLinejoin="round" strokeLinecap="round" fill="none" />
    {it.sub && <text x={bot[0] - sx[0] * 0.5 + 6} y={bot[1] + 28} className="ps-bracket-n">{it.sub}</text>}</g>);
}
export default function StageOverlay({ apiRef, boxRef, getItems, active = true }) {
  const [shapes, setShapes] = useState([]); const get = useRef(getItems); get.current = getItems; const last = useRef("");
  useEffect(() => {
    if (!active) { setShapes([]); last.current = ""; return undefined; } let raf = 0;
    const loop = () => { const api = apiRef.current; const box = boxRef.current; if (api && box && api.screenOfPoint) { const s = project(api, box, get.current() ?? []); const k = sig(s); if (k !== last.current) { last.current = k; setShapes(s); } } raf = requestAnimationFrame(loop); };
    raf = requestAnimationFrame(loop); return () => cancelAnimationFrame(raf);
  }, [active, apiRef, boxRef]);
  if (!active || !shapes.length) return null;
  return (<svg className="ps-bondsvg" aria-hidden="true" data-testid="ps-overlay" data-count={shapes.length}>
    {shapes.filter((s) => s.type === "bracket").map((s, i) => <Bracket key={`b${i}`} it={s} />)}
    {shapes.filter((s) => s.type === "arrow").map((s, i) => <Arrow key={`a${i}`} it={s} />)}
    {shapes.filter((s) => s.type === "dot").map((s, i) => <Dots key={`d${i}`} it={s} />)}
    {shapes.filter((s) => s.type === "label").map((s, i) => <Label key={`l${i}`} it={s} />)}
  </svg>);
}
