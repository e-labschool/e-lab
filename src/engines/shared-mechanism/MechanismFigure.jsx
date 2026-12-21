import { useId } from "react";
import { pointOnCurve } from "./evidence.js";
import { labelRadius, DEG } from "./frame.js";
import { BE_COLORS, BE_NAMES, bondElectronState } from "../shared-3d/bondElectrons.js";

// SHARED (see frame.js for the frame schema; `frame.be` = [{ a, b, mode, to?, kind: "break" | "form" }] draws the two bonding electrons of a bond that breaks / forms: on the bond in the row where it exists, as amber / blue dots on the atoms in the other row).  ONE frame of the 2D mechanism as a large SVG (fully displayed formulas, curly arrows, lone pairs, charges, delta labels, bracket with the double dagger).
// Pure function of the frame produced by lib/mechanism2d.js: it draws exactly what the model says and decides nothing chemical.
const S = 100; const EL_COLOR = { C: "#1f2937", H: "#475569", O: "#c0261b", N: "#1d4ed8", Br: "#8a4b08", Cl: "#15803d", I: "#7c3aed", F: "#0f766e" };
const P = ([x, y]) => [x * S, -y * S]; const f1 = (v) => v.toFixed(1);
const rad = (deg) => deg * DEG; const dir = (deg) => [Math.cos(rad(deg)), Math.sin(rad(deg))];
const shorten = (a, b, ra, rb) => { const dx = b[0] - a[0]; const dy = b[1] - a[1]; const L = Math.hypot(dx, dy) || 1; return [[a[0] + (dx / L) * ra, a[1] + (dy / L) * ra], [b[0] - (dx / L) * rb, b[1] - (dy / L) * rb]]; };
const lr = (a) => (a.noLabel ? 4 : labelRadius(a.el) * S + 6); // noLabel = a skeletal ring vertex (no symbol drawn)

function Bond({ b, a, c, ink }) {
  const A = P([a.x, a.y]); const B = P([c.x, c.y]); const [p, q] = shorten(A, B, lr(a), lr(c)); const dx = q[0] - p[0]; const dy = q[1] - p[1]; const L = Math.hypot(dx, dy) || 1; const nx = -dy / L; const ny = dx / L;
  if (b.style === "wedge") { const w = 13; return <polygon points={`${f1(p[0])},${f1(p[1])} ${f1(q[0] + nx * w)},${f1(q[1] + ny * w)} ${f1(q[0] - nx * w)},${f1(q[1] - ny * w)}`} fill={ink} data-bond="wedge" />; }
  if (b.style === "hash") { const n = 7; const out = []; for (let i = 1; i <= n; i += 1) { const t = i / (n + 0.5); const cx = p[0] + dx * t; const cy = p[1] + dy * t; const w = 2 + 12 * t; out.push(<line key={i} x1={f1(cx + nx * w)} y1={f1(cy + ny * w)} x2={f1(cx - nx * w)} y2={f1(cy - ny * w)} stroke={ink} strokeWidth="4" />); } return <g data-bond="hash">{out}</g>; }
  if (b.style === "partial") return <line x1={f1(p[0])} y1={f1(p[1])} x2={f1(q[0])} y2={f1(q[1])} stroke={ink} strokeWidth="5" strokeDasharray="12 10" strokeLinecap="round" data-bond="partial" />;
  const offs = b.order === 3 ? [-9, 0, 9] : b.order === 2 ? [-5, 5] : [0];
  return <g data-bond="plain">{offs.map((o) => <line key={o} x1={f1(p[0] + nx * o)} y1={f1(p[1] + ny * o)} x2={f1(q[0] + nx * o)} y2={f1(q[1] + ny * o)} stroke={ink} strokeWidth="5" strokeLinecap="round" />)}</g>;
}

function Atom({ a, ink, tint }) {
  const [x, y] = P([a.x, a.y]); const r = a.noLabel ? 0 : labelRadius(a.el) * S; const fs = 50;
  return (<g data-atom={a.id}>
    {!a.noLabel && <circle cx={f1(x)} cy={f1(y)} r={f1(r + 3)} fill="#fff" />}
    {!a.noLabel && <text x={f1(x)} y={f1(y + 17)} textAnchor="middle" fontSize={fs} fontWeight="700" fill={EL_COLOR[a.el] ?? ink} fontFamily="Inter, system-ui, sans-serif">{a.el}</text>}
    {a.lp.map((deg, i) => { const d = dir(deg); const hot = tint?.lp === i; const c = [x + d[0] * (r + (hot ? 26 : 22)), y - d[1] * (r + (hot ? 26 : 22))]; const px = d[1] * (hot ? 13 : 9); const py = d[0] * (hot ? 13 : 9); return <g key={i} data-lp={a.id} data-be={hot ? "pair" : undefined}><circle cx={f1(c[0] - px)} cy={f1(c[1] - py)} r={hot ? 10.5 : 5.5} fill={hot ? BE_COLORS[0] : "#111827"} stroke={hot ? "#0f172a" : undefined} strokeWidth={hot ? 2.5 : undefined} /><circle cx={f1(c[0] + px)} cy={f1(c[1] + py)} r={hot ? 10.5 : 5.5} fill={hot ? BE_COLORS[1] : "#111827"} stroke={hot ? "#0f172a" : undefined} strokeWidth={hot ? 2.5 : undefined} /></g>; })}
    {(a.dots ?? []).map((deg, i) => { const d = dir(deg); const hot = tint?.dot != null && i === 0; const c = [x + d[0] * (r + (hot ? 26 : 22)), y - d[1] * (r + (hot ? 26 : 22))]; return <circle key={`d${i}`} cx={f1(c[0])} cy={f1(c[1])} r={hot ? 11 : 7.5} fill={hot ? BE_COLORS[tint.dot] : "#e11d48"} stroke={hot ? "#0f172a" : undefined} strokeWidth={hot ? 2.5 : undefined} data-dot={a.id} data-be={hot ? BE_NAMES[tint.dot] : undefined} />; })}
    {a.charge !== 0 && a.cDeg != null && (() => { const d = dir(a.cDeg); const c = [x + d[0] * (r + 30), y - d[1] * (r + 30)]; return <g data-charge={a.id} aria-label={a.charge > 0 ? "positive charge" : "negative charge"}><circle cx={f1(c[0])} cy={f1(c[1])} r="15" fill="#fff" stroke="#111827" strokeWidth="3" /><path d={`M${f1(c[0] - 8)},${f1(c[1])} H${f1(c[0] + 8)}${a.charge > 0 ? ` M${f1(c[0])},${f1(c[1] - 8)} V${f1(c[1] + 8)}` : ""}`} stroke="#111827" strokeWidth="3.4" fill="none" /></g>; })()}
    {a.partial && (() => { const d = dir(a.partial.deg ?? 60); const c = [x + d[0] * (r + 40), y - d[1] * (r + 40)]; return <text x={f1(c[0])} y={f1(c[1] + 12)} textAnchor="middle" fontSize="42" fontWeight="800" fontStyle="italic" fill="#b45309" data-partial={a.id}>{a.partial.text}</text>; })()}
  </g>);
}

function arrowEnd(end, idx, bidx, toward) {
  if (end.type === "bond") { const e = bidx[`${end.a}|${end.b}`] ?? bidx[`${end.b}|${end.a}`]; const A = idx[end.a]; const B = idx[end.b]; return [(A.x + B.x) / 2, (A.y + B.y) / 2]; }
  const a = idx[end.atom]; if (end.type === "dot") { const d = dir(end.deg ?? 0); const r = labelRadius(a.el) + 0.22; return [a.x + d[0] * r, a.y + d[1] * r]; }
  if (end.type === "lp") { const d = dir(end.deg ?? 0); const r = labelRadius(a.el) + 0.26; return [a.x + d[0] * r, a.y + d[1] * r]; }
  const d = dir(end.side ?? 0); const r = labelRadius(a.el) + 0.2; void toward; return [a.x + d[0] * r, a.y + d[1] * r];
}
function Curly({ ar, frame, color, markers, trace }) {
  const idx = frame.atomIndex; const bidx = frame.bondIndex; const from = arrowEnd(ar.from, idx, bidx); let to = arrowEnd(ar.to, idx, bidx);
  // A full electron-pair arrow creating a new bond aims at the accepting atom
  // when reactants are still separated; it must not stop mid-air between species.
  if (ar.kind !== "half" && ar.to.type === "bond" && !bidx[`${ar.to.a}|${ar.to.b}`] && !bidx[`${ar.to.b}|${ar.to.a}`]) {
    const sourceIds = ar.from.type === "bond" ? [ar.from.a,ar.from.b] : [ar.from.atom];
    const accept = [ar.to.a,ar.to.b].find(id=>!sourceIds.includes(id));
    if (accept) { const a=idx[accept]; const dx=from[0]-a.x,dy=from[1]-a.y; const L=Math.hypot(dx,dy)||1; const r=labelRadius(a.el)+.18; to=[a.x+dx/L*r,a.y+dy/L*r]; }
  }
  if (ar.from.type === "bond" && ar.to.type === "atom") { const a = idx[ar.to.atom]; const d = dir(ar.to.side ?? 0); to = [a.x + d[0] * (labelRadius(a.el) + 0.22), a.y + d[1] * (labelRadius(a.el) + 0.22)]; }
  const [x1, y1] = P(from); const [x2, y2] = P(to); const dx = x2 - x1; const dy = y2 - y1; const L = Math.hypot(dx, dy) || 1;
  let nx = dy / L; let ny = -dx / L; const wantUp = (ar.bend ?? 1) >= 0; if ((ny < 0) !== wantUp) { nx = -nx; ny = -ny; } // bulge upward (bend > 0) or downward (bend < 0) on the screen
  const h = Math.max(42, Math.min(120, L * 0.42)); const cx = (x1 + x2) / 2 + nx * h; const cy = (y1 + y2) / 2 + ny * h;
  const half = ar.kind === "half";
  const dot = trace == null ? null : pointOnCurve({ x1,y1,cx,cy,x2,y2 },trace);
  const len = dot ? Math.hypot(dot.dx,dot.dy) || 1 : 1;
  const nx2 = dot ? -dot.dy/len*10 : 0, ny2 = dot ? dot.dx/len*10 : 0;
  return <g>
    <path d={`M${f1(x1)},${f1(y1)} Q${f1(cx)},${f1(cy)} ${f1(x2)},${f1(y2)}`} fill="none" stroke={color} strokeWidth="6.5" strokeLinecap="round" markerEnd={`url(#${half ? markers.half : markers.full})`} data-testid={`mech-arrow-${ar.id}`} data-arrow={ar.id} data-kind={half ? "half" : "full"} />
    {dot && <g data-testid={`mech-trace-${ar.id}`} data-electrons={half ? 1 : 2} pointerEvents="none">
      {(half ? [0] : [-1,1]).map((side,i) => <circle key={i} cx={f1(dot.x+side*nx2)} cy={f1(dot.y+side*ny2)} r={half ? 10 : 8} fill="#0e7490" stroke="#fff" strokeWidth="3"/>)}
    </g>}
  </g>;
}

/** The two bonding electrons ON a bond (same maths as the 3D <BondElectrons/>): two big dots, amber and blue, side by side along the bond (t = 0), or the pair arriving at one atom (t = 1). */
function BondDots({ be, A, B, ra, rb, ink }) {
  const st = bondElectronState({ A: [A[0]/S, A[1]/S, 0], B: [B[0]/S, B[1]/S, 0], mode: be.mode, to: be.to === be.a ? "a" : "b", t: 0, rA: ra/S, rB: rb/S });
  return (<g data-be-bond={`${be.a}|${be.b}`} data-be-mode={be.mode} data-be-state="intact">{st.dots.map((d) => <circle key={d.id} cx={f1(d.pos[0]*S)} cy={f1(d.pos[1]*S)} r="9" fill={d.color} stroke={ink === "#fff" ? "#fff" : "#0f172a"} strokeWidth="2.5" data-be={BE_NAMES[d.id]} />)}</g>);
}
/** Per-atom tints for ONE row: which atoms hold the bonding electrons of a bond that has broken (after) / is about to form (before). */
function tintsFor(frame, ri, atomsOfRow) {
  const out = {}; const at = Object.fromEntries(atomsOfRow.map((a) => [a.id, a]));
  for (const be of frame.be ?? []) { const after = be.kind === "form" ? ri === 0 : ri === 1; if (!after) continue; const A = at[be.a]; const B = at[be.b];
    if (be.mode === "heterolytic" && be.to) { const T = at[be.to]; const O = at[be.to === be.a ? be.b : be.a]; if (T?.lp?.length) { const want = O ? ((Math.atan2(O.y - T.y, O.x - T.x) * 180) / Math.PI + 360) % 360 : 0; let best = 0; let bd = 1e9; T.lp.forEach((deg, i) => { const dd = Math.abs((((deg - want) % 360) + 540) % 360 - 180); if (dd < bd) { bd = dd; best = i; } }); out[T.id] = { ...(out[T.id] ?? {}), lp: best }; } }
    else { if (A) out[A.id] = { ...(out[A.id] ?? {}), dot: 0 }; if (B) out[B.id] = { ...(out[B.id] ?? {}), dot: 1 }; } }
  return out;
}
export default function MechanismFigure({ frame, ink = "#111827", arrowColor = "#c0261b", label, className = "mech-svg", phase = null, trace = null, hideProducts = false }) {
  const pad = 0.5; const W = frame.width; const H = frame.height; const x0 = -pad * S; const y0 = -pad * S; const vw = (W + pad * 2) * S; const vh = (H + pad * 2) * S;
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, ""); const markers = { full: `mech-ah-${uid}`, half: `mech-half-${uid}`, rx: `mech-rx-${uid}` };
  const rows = hideProducts ? frame.rows.slice(0,1) : frame.rows;
  const showH = hideProducts && rows[0]?.extent ? (-rows[0].extent.y0 + pad*2 + .35)*S : vh;
  return (
    <svg className={className} data-phase={phase ?? undefined} viewBox={`${x0} ${y0} ${vw} ${showH}`} role="img" aria-label={label ?? frame.title} data-testid="mech-figure" data-frame={frame.id} preserveAspectRatio="xMidYMid meet">
      <defs><marker id={markers.full} viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5.2" markerHeight="5.2" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill={arrowColor} /></marker><marker id={markers.half} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M1,1 L8,5" fill="none" stroke={arrowColor} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></marker><marker id={markers.rx} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="4.6" markerHeight="4.6" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill={ink} /></marker></defs>
      {rows.map((row, ri) => (<g key={ri} data-row={ri}>
        {row.map((it, i) => {
          if (it.type === "plus") { const [x, y] = P([(it.x0 + it.x1) / 2, it.y]); return <text key={i} x={f1(x)} y={f1(y + 16)} textAnchor="middle" fontSize="54" fontWeight="700" fill={ink}>+</text>; }
          const d = it.d; const idx = Object.fromEntries(d.atoms.map((a) => [a.id, a])); const rowAtoms = row.flatMap((x) => x.d?.atoms ?? []); const tints = tintsFor(frame, ri, rowAtoms);
          return (<g key={i} data-species={it.role} data-testid={`mech-${it.role}`}>
            {it.lobes && (() => { const c = d.atoms.find((a) => a.id === d.root); const [x, y] = P([c.x, c.y]); return <g data-lobes="1" aria-label="empty p orbital"><ellipse cx={f1(x - 62)} cy={f1(y)} rx="54" ry="30" fill="#a78bfa" fillOpacity="0.28" stroke="#7c3aed" strokeDasharray="7 6" strokeWidth="3" /><ellipse cx={f1(x + 62)} cy={f1(y)} rx="54" ry="30" fill="#a78bfa" fillOpacity="0.28" stroke="#7c3aed" strokeDasharray="7 6" strokeWidth="3" /></g>; })()}
            {d.bonds.map((b, bi) => <Bond key={bi} b={b} a={idx[b.a]} c={idx[b.b]} ink={ink} />)}
            {d.atoms.map((a) => <Atom key={a.id} a={a} ink={ink} tint={tints[a.id]} />)}
            {(frame.be ?? []).filter((be) => (be.kind === "form" ? ri === 1 : ri === 0) && idx[be.a] && idx[be.b]).map((be) => <BondDots key={`${be.a}${be.b}`} be={be} A={P([idx[be.a].x, idx[be.a].y])} B={P([idx[be.b].x, idx[be.b].y])} ra={lr(idx[be.a])} rb={lr(idx[be.b])} ink={ink} />)}
            {it.type === "ts" && (() => { const [bx0, by0] = P([it.bb.x0 - 0.25, it.bb.y1 + 0.1]); const [bx1, by1] = P([it.bb.x1 + 0.35, it.bb.y0 - 0.1]); const q = it.charge; return (<g data-testid="mech-ts-bracket"><path d={`M${f1(bx0 + 26)},${f1(by0)} H${f1(bx0)} V${f1(by1)} H${f1(bx0 + 26)}`} fill="none" stroke={ink} strokeWidth="6" /><path d={`M${f1(bx1 - 26)},${f1(by0)} H${f1(bx1)} V${f1(by1)} H${f1(bx1 - 26)}`} fill="none" stroke={ink} strokeWidth="6" /><text x={f1(bx1 + 10)} y={f1(by0 + 14)} fontSize="56" fontWeight="800" fill={ink} data-testid="mech-ts-dagger">‡{q ? (q < 0 ? (q < -1 ? `${-q}−` : "−") : (q > 1 ? `${q}+` : "+")) : ""}</text></g>); })()}
          </g>);
        })}
        {ri < rows.length - 1 && (() => { const [x, y] = P([frame.width / 2, (rows[ri].extent.y0 + rows[ri + 1].extent.y1) / 2]); return <line x1={f1(x)} y1={f1(y - 38)} x2={f1(x)} y2={f1(y + 38)} stroke={ink} strokeWidth="6" markerEnd={`url(#${markers.rx})`} data-testid="mech-reaction-arrow" />; })()}
      </g>))}
      {frame.arrows.map((ar) => <Curly key={ar.id} ar={ar} frame={frame} color={arrowColor} markers={markers} trace={trace} />)}
    </svg>);
}
