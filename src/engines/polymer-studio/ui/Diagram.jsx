import { useMemo, useRef } from "react";
import { nbrs, elOf, PORT, sub } from "../lib/chem.js";

// 2D DIAGRAM of a (finite) chain, displayed or skeletal, drawn from the SAME graph as the 3D model.  The backbone is laid out along x in a zigzag from the ordered bridge bonds
// (analyseChain); side groups hang off their backbone atom; a ring on the backbone (terephthalate) sits inline, a ring side group (phenyl) hangs off its ipso atom.  Brackets sit on bridge
// bonds (cut k = bridge k) and can be dragged: the host receives the nearest cut index.
const INK = { O: "#dc2626", N: "#2563eb", F: "#16a34a", Cl: "#16a34a", Br: "#a16207", I: "#7c3aed", [PORT]: "#7c3aed" };
const D2R = Math.PI / 180;
function ringOrder(g, a0) { const ring = [a0]; let prev = null; let cur = a0; for (let k = 0; k < 8; k += 1) { const nx = nbrs(g, cur).find((n) => n.bond.aromatic && n.other !== prev && !ring.includes(n.other)); if (!nx) break; ring.push(nx.other); prev = cur; cur = nx.other; } return ring; }

/** Layout: { pos: Map id -> [x, y] (y up), rings: [{cx, cy, ids}], cuts: [{k, x, y}], bbox }. */
export function layoutChain(g, an, style) {
  const sk = style === "skeletal"; const pos = new Map(); const rings = []; const segs = an.segs;
  const showAtom = (id) => { const el = elOf(g, id); if (el === "H") return !sk || g.atoms.find((a) => a.id === id)?.cap === true; return true; };
  const isCap = (id) => g.atoms.find((a) => a.id === id)?.cap === true;
  const local = (seg, up) => { // positions relative to the entry atom; side groups point towards `up` (+1 / -1)
    const set = new Set(seg.atoms); const P = new Map(); const seen = new Set();
    const hidden = (id) => elOf(g, id) === "H" && sk && !isCap(id);
    const grow = (atom, from, ang) => {
      const [x, y] = P.get(atom); let kids = nbrs(g, atom).filter((n) => set.has(n.other) && !seen.has(n.other) && n.other !== from);
      const vis = kids.filter((n) => !hidden(n.other) || nbrs(g, n.other).length === 0); void vis;
      const ringKids = kids.filter((n) => n.bond.aromatic); kids = kids.filter((n) => !n.bond.aromatic);
      if (ringKids.length && !seen.has("ring" + atom)) { const ring = ringOrder(g, atom); if (ring.every((r) => set.has(r)) && !ring.some((r) => P.has(r) && r !== atom)) { seen.add("ring" + atom); const cx = x + Math.cos(ang); const cy = y + Math.sin(ang); ring.forEach((r, k) => { const th = ang + Math.PI + k * 60 * D2R * (up > 0 ? -1 : 1); P.set(r, [cx + Math.cos(th), cy + Math.sin(th)]); seen.add(r); }); rings.push({ cx, cy, ids: ring, local: true, seg: seg.i });
        ring.slice(1).forEach((r, k) => { const th = ang + Math.PI + (k + 1) * 60 * D2R * (up > 0 ? -1 : 1); grow(r, null, th); }); } }
      const list = kids.filter((n) => !seen.has(n.other)); const m = list.length; const spread = m <= 1 ? 0 : ringKids.length ? 150 : sk ? 60 : 90;
      list.forEach((n, i) => { const a = ang + (m === 1 ? 0 : (i - (m - 1) / 2) * spread * D2R * (up > 0 ? 1 : -1)); seen.add(n.other); P.set(n.other, [x + Math.cos(a), y + Math.sin(a)]); grow(n.other, atom, a); });
    };
    if (seg.ring && seg.entry !== seg.exit) { const ring = ringOrder(g, seg.entry); ring.forEach((r, k) => { const th = Math.PI - k * 60 * D2R * (up > 0 ? -1 : 1); P.set(r, [1 + Math.cos(th), Math.sin(th)]); seen.add(r); }); rings.push({ cx: 1, cy: 0, ids: ring, local: true, seg: seg.i, backbone: true });
      const ex = ring.indexOf(seg.exit); const exP = P.get(seg.exit); void ex;
      ring.forEach((r, k) => { const [rx, ry] = P.get(r); const out = Math.atan2(ry, rx - 1); const kids = nbrs(g, r).filter((n) => set.has(n.other) && !seen.has(n.other) && !n.bond.aromatic); kids.forEach((n, i) => { seen.add(n.other); P.set(n.other, [rx + Math.cos(out + (i - (kids.length - 1) / 2) * 0.5), ry + Math.sin(out + (i - (kids.length - 1) / 2) * 0.5)]); }); });
      return { P, exit: exP, width: 2 }; }
    const e0 = seg.entry ?? seg.exit; P.set(e0, [0, 0]); seen.add(e0); grow(e0, null, (up > 0 ? 90 : -90) * D2R); return { P, exit: [0, 0], width: 0 };
  };
  const spans = []; let x = 0; let prevExitY = 0; const BASE = sk ? 0.95 : 1.25;
  const locs = segs.map((s, k) => local(s, k % 2 === 0 ? 1 : -1));
  for (let k = 0; k < segs.length; k += 1) {
    const L = locs[k]; const xs = [...L.P.values()].map((p) => p[0]); const lo = Math.min(...xs); const hi = Math.max(...xs); spans.push({ lo, hi });
    const lvl = k % 2 === 0 ? 0.5 : 0; const ring = segs[k].ring && segs[k].entry !== segs[k].exit; const y = ring ? (k % 2 === 0 ? 0.25 : 0.25) : lvl;
    if (k > 0) { const prev = spans[k - 1]; const prevHi = locs[k - 1].width ? 2 : 0; void prevHi; const need = Math.max(BASE, (hi - lo > 1.6 ? 0.5 * (prev.hi - prev.lo + hi - lo) * 0.6 : 0)); x += need; }
    const ox = x - 0; for (const [id, p] of L.P) pos.set(id, [ox + p[0], y + p[1]]);
    for (const r of rings.filter((q) => q.seg === segs[k].i && q.local)) { r.cx += ox; r.cy += y; r.local = false; }
    x += L.exit[0]; prevExitY = y; void prevExitY;
  }
  // widen the spacing where two same-side side groups would touch: a second pass pushes every later segment right by the overlap found
  const xsAll = (ids) => ids.map((id) => pos.get(id)?.[0]).filter((v) => v != null);
  for (let k = 2; k < segs.length; k += 1) { const a = xsAll(segs[k - 2].atoms); const b = xsAll(segs[k].atoms); const over = Math.max(...a) + 0.62 - Math.min(...b); if (over > 0 && locs[k].P.size > 1 && locs[k - 2].P.size > 1) for (let m = k; m < segs.length; m += 1) for (const id of segs[m].atoms) { const p = pos.get(id); if (p) pos.set(id, [p[0] + over, p[1]]); } }
  for (const r of rings) if (!r.shifted) { const ids = r.ids.map((id) => pos.get(id)).filter(Boolean); if (ids.length) { r.cx = ids.reduce((s, p) => s + p[0], 0) / ids.length; r.cy = ids.reduce((s, p) => s + p[1], 0) / ids.length; r.shifted = true; } }
  const cuts = an.bridges.map((id, k) => { const b = g.bonds.find((q) => q.id === id); const A = pos.get(b.a); const B = pos.get(b.b); return A && B ? { k, id, x: (A[0] + B[0]) / 2, y: (A[1] + B[1]) / 2, a: A, b: B } : null; }).filter(Boolean);
  const all = [...pos.values()].filter((_, i) => showAtom([...pos.keys()][i])); let bbox = { minX: Math.min(...all.map((p) => p[0])) - 0.8, maxX: Math.max(...all.map((p) => p[0])) + 0.8, minY: Math.min(...all.map((p) => p[1])) - 2.3, maxY: Math.max(...all.map((p) => p[1])) + 1.0 };
  const wMin = 9; if (bbox.maxX - bbox.minX < wMin) { const c = (bbox.maxX + bbox.minX) / 2; bbox = { ...bbox, minX: c - wMin / 2, maxX: c + wMin / 2 }; }
  return { pos, rings, cuts, bbox, showAtom };
}
const labelOf = (g, id, pos) => {
  const el = elOf(g, id); if (el === PORT) return "~"; const a = g.atoms.find((x) => x.id === id); const hs = nbrs(g, id).filter((n) => elOf(g, n.other) === "H"); const nh = hs.length; const H = nh ? (nh === 1 ? "H" : `H${sub(nh)}`) : "";
  const me = pos.get(id); const nb = nbrs(g, id).filter((n) => elOf(g, n.other) !== "H").map((n) => pos.get(n.other)).filter(Boolean); const right = nb.length === 1 && me && nb[0][0] > me[0] + 0.2; void a;
  return right ? `${H}${el}` : `${el}${H}`;
};

export default function Diagram({ graph, an, style = "skeletal", brackets = [], tint = null, sel = null, onAtom = null, onBracketDrag = null, testId = "ps-2d", title, hideAtoms = null }) {
  const L = useMemo(() => layoutChain(graph, an, style), [graph, an, style]); const sk = style === "skeletal"; const svgRef = useRef(null); const drag = useRef(null);
  const bb = L.bbox; const vb = { x: bb.minX, y: -bb.maxY, w: bb.maxX - bb.minX, h: bb.maxY - bb.minY };
  const P = (id) => L.pos.get(id); const hidden = (id) => hideAtoms?.has(id);
  const labelled = (id) => { const el = elOf(graph, id); if (el === PORT) return true; if (!sk) return true; if (el === "C") return false; if (el === "H") return graph.atoms.find((a) => a.id === id)?.cap === true; return true; };
  const visibleAtom = (id) => P(id) && L.showAtom(id) && !hidden(id) && !(sk && elOf(graph, id) === "H" && !graph.atoms.find((a) => a.id === id)?.cap && nbrs(graph, id).every((n) => elOf(graph, n.other) === "C"));
  const hOnHetero = (id) => sk && elOf(graph, id) === "H" && !graph.atoms.find((a) => a.id === id)?.cap && nbrs(graph, id).some((n) => ["O", "N"].includes(elOf(graph, n.other)));
  const shown = (id) => visibleAtom(id) && !hOnHetero(id);
  const trim = (id) => (labelled(id) ? (sk ? 0.34 : 0.3) : 0); const rn = new Set(L.rings.flatMap((r) => r.ids));
  const pt = (e) => { const svg = svgRef.current; if (!svg?.getScreenCTM) return null; const m = svg.getScreenCTM(); if (!m) return null; const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse()); return { x: p.x, y: -p.y }; };
  const startDrag = (which) => (e) => { if (!onBracketDrag) return; e.preventDefault(); e.stopPropagation(); try { e.currentTarget.setPointerCapture?.(e.pointerId); } catch { /* synthetic */ } drag.current = { which, id: e.pointerId }; };
  const moveDrag = (e) => { const d = drag.current; if (!d || e.pointerId !== d.id) return; const p = pt(e); if (!p) return; const near = L.cuts.reduce((best, c) => (Math.abs(c.x - p.x) < Math.abs(best.x - p.x) ? c : best), L.cuts[0]); if (near) onBracketDrag(d.which, near.k); };
  const endDrag = (e) => { if (drag.current && e.pointerId === drag.current.id) drag.current = null; };
  const bracketAt = (cut, side) => { const c = L.cuts.find((q) => q.k === cut); if (!c) return null; const dir = side === "L" ? 1 : -1; const h = 1.05; const x = c.x; return { x, y: c.y, h, dir }; };
  return (
    <svg ref={svgRef} className="ps-2d" viewBox={`${vb.x} ${vb.y} ${vb.w} ${vb.h}`} preserveAspectRatio="xMidYMid meet" role="img" aria-label={title ?? `${style} formula of the chain`} data-testid={testId} data-style={style} data-atoms={L.pos.size}>
      <title>{title ?? `${style} formula of the chain`}</title>
      {tint && graph.atoms.map((a) => (tint.has(a.id) && shown(a.id) ? <circle key={`t${a.id}`} cx={P(a.id)[0]} cy={-P(a.id)[1]} r={sk ? 0.42 : 0.4} fill={tint.get(a.id)} opacity="0.42" /> : null))}
      {sel && graph.atoms.map((a) => (sel.has(a.id) && P(a.id) ? <circle key={`s${a.id}`} cx={P(a.id)[0]} cy={-P(a.id)[1]} r={0.5} fill="none" stroke="#2563eb" strokeWidth="0.07" /> : null))}
      {L.rings.map((r, i) => <circle key={`r${i}`} cx={r.cx} cy={-r.cy} r={0.62} fill="none" stroke="currentColor" strokeWidth="0.05" />)}
      {graph.bonds.map((b) => { if (!shown(b.a) || !shown(b.b) && !hOnHetero(b.b) || !P(b.a) || !P(b.b)) return null; if (hOnHetero(b.a) || hOnHetero(b.b)) return null; const A = P(b.a); const B = P(b.b); const dx = B[0] - A[0]; const dy = -(B[1] - A[1]); const len = Math.hypot(dx, dy) || 1; const ux = dx / len; const uy = dy / len; const tA = trim(b.a); const tB = trim(b.b);
        const d = 0.1; const offs = b.aromatic ? [0] : b.order === 3 ? [-d * 1.6, 0, d * 1.6] : b.order === 2 ? [-d, d] : [0]; const port = elOf(graph, b.a) === PORT || elOf(graph, b.b) === PORT;
        return <g key={b.id} data-bond={b.id}>{offs.map((o, i) => <line key={i} x1={A[0] + ux * tA - uy * o} y1={-A[1] + uy * tA + ux * o} x2={B[0] - ux * tB - uy * o} y2={-B[1] - uy * tB + ux * o} stroke={port ? "#7c3aed" : "currentColor"} strokeWidth="0.055" strokeLinecap="round" strokeDasharray={port ? "0.12 0.1" : undefined} />)}</g>; })}
      {graph.atoms.map((a) => (shown(a.id) && labelled(a.id) ? <text key={`l${a.id}`} x={P(a.id)[0]} y={-P(a.id)[1]} textAnchor="middle" dominantBaseline="central" fontSize={sk ? 0.55 : 0.5} fontWeight="700" fill={INK[a.el] ?? "currentColor"} style={{ paintOrder: "stroke", stroke: "var(--ps-paper, #fff)", strokeWidth: 0.12 }} pointerEvents="none">{sk ? labelOf(graph, a.id, L.pos) : a.el === PORT ? "~" : a.el}</text> : null))}
      {onAtom && graph.atoms.map((a) => (shown(a.id) ? <circle key={`c${a.id}`} cx={P(a.id)[0]} cy={-P(a.id)[1]} r={0.4} fill="transparent" style={{ cursor: "pointer" }} data-testid={`${testId}-atom-${a.id}`} role="button" aria-label={`${a.el} atom`} onClick={(e) => { e.stopPropagation(); onAtom(a.id); }} /> : null))}
      {brackets.map((br) => { const g = bracketAt(br.cut, br.side); if (!g) return null; const x = g.x; const y0 = -g.y - g.h; const y1 = -g.y + g.h; const s = g.dir * 0.32; const col = br.colour ?? "#0f766e";
        return (<g key={br.id} data-testid={`${testId}-bracket-${br.id}`} data-cut={br.cut} style={{ cursor: onBracketDrag ? "ew-resize" : "default", touchAction: "none" }} onPointerDown={startDrag(br.id)} onPointerMove={moveDrag} onPointerUp={endDrag} onPointerCancel={endDrag} role={onBracketDrag ? "slider" : "img"} aria-label={br.label} aria-valuenow={br.cut}>
          <rect x={x - 0.5} y={y0 - 0.3} width={1} height={y1 - y0 + 0.6} fill="transparent" />
          <path d={`M ${x + s} ${y0} L ${x} ${y0} L ${x} ${y1} L ${x + s} ${y1}`} fill="none" stroke={col} strokeWidth="0.12" strokeLinecap="round" strokeLinejoin="round" />
          {br.side === "R" && br.sub && <text x={x + 0.18} y={y1 + 0.2} fontSize="0.6" fontWeight="800" fill={col} fontStyle="italic" dominantBaseline="hanging">{br.sub}</text>}
        </g>); })}
    </svg>);
}
