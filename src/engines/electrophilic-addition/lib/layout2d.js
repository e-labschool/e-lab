// 2D layouts for the mechanism drawer.  Acyclic species reuse the shared 90-degree displayed-formula layout; the two ring-like families this simulation needs are added here:
//   * the bridged halonium ion of an acyclic alkene (a triangle X+ over the C-C bond, substituents hanging below), and
//   * a six-membered carbocycle drawn SKELETALLY (a hexagon, ring carbons unlabelled, ring hydrogens not drawn), with wedge / hash bonds taken from the 3D coordinates.
// Generated from the graph: nothing is typed per molecule.
import { layoutDisplayed } from "../../free-radical-substitution/lib/layout2d.js";
import { neighbours, ringCore } from "../../hydrocarbon-studio/lib/molecularGraph.js";
import { lonePairsR } from "../../../lib/reactions/radical.js";
import { DEG } from "../../shared-mechanism/frame.js";
import { sub, dot, cross, norm, add } from "./geom.js";
import { subgraphOf } from "./chemgraph.js";

const A = (g, id) => g.atoms.find((a) => a.id === id);
const rotXY = (x, y, k) => { const c = Math.round(Math.cos(k * 90 * DEG)); const s = Math.round(Math.sin(k * 90 * DEG)); return [x * c - y * s, x * s + y * c]; };
/** Rotate a drawn species by k * 90 degrees about the origin (angles of lone pairs / dots / charges rotate with it). */
export function rotate(d, k) { const kk = ((k % 4) + 4) % 4; if (!kk) return d; return { ...d, atoms: d.atoms.map((a) => { const [x, y] = rotXY(a.x, a.y, kk); const r = (v) => (v + kk * 90) % 360; return { ...a, x, y, lp: a.lp.map(r), dots: (a.dots ?? []).map(r), cDeg: a.cDeg != null ? r(a.cDeg) : undefined }; }) }; }
const ang = (a, b) => ((Math.atan2(b.y - a.y, b.x - a.x) / DEG) + 360) % 360;
/** The grid direction (0 / 90 / 180 / 270) in which atom `id` of drawn species d has room: the free direction best opposite to its neighbours. */
export function openDir(d, id) {
  const idx = Object.fromEntries(d.atoms.map((a) => [a.id, a])); const me = idx[id]; const nb = d.bonds.filter((b) => b.a === id || b.b === id).map((b) => idx[b.a === id ? b.b : b.a]);
  const used = new Set(nb.map((n) => Math.round(ang(me, n) / 90) % 4 * 90)); const free = [0, 90, 180, 270].filter((q) => !used.has(q)); if (!free.length) return 0; if (!nb.length) return free[0];
  const mean = nb.reduce((m, n) => [m[0] + (n.x - me.x), m[1] + (n.y - me.y)], [0, 0]); const want = (Math.atan2(-mean[1], -mean[0]) / DEG + 360) % 360; const dd = (q) => Math.min(Math.abs(q - want), 360 - Math.abs(q - want)); return [...free].sort((p, q) => dd(p) - dd(q))[0];
}
/** Turn d so that atom `id` has its open direction facing `toDeg`. */
export const orient = (d, id, toDeg) => rotate(d, Math.round((toDeg - openDir(d, id)) / 90));
const hasCycle = (g, ids) => { const s = new Set(ids); return g.bonds.filter((b) => s.has(b.a) && s.has(b.b)).length >= ids.length; };

function subtreeOf(g, root, blocked, ids) { const set = new Set(ids); const out = [root]; const seen = new Set([root, ...blocked]); for (let i = 0; i < out.length; i += 1) for (const n of neighbours(g, out[i])) if (set.has(n.other) && !seen.has(n.other)) { seen.add(n.other); out.push(n.other); } return out; }
function branch(g, ids, core, root, dirDeg, at) { // the substituent subtree of `root` hanging from core atom `core`, drawn with its bond leaving at dirDeg
  const tree = subtreeOf(g, root, [core], ids); const lay = layoutDisplayed(g, [core, ...tree], { anchor: core, east: root }); const k = Math.round(dirDeg / 90); const r = rotate(lay, k);
  return { atoms: r.atoms.filter((a) => a.id !== core).map((a) => ({ ...a, x: a.x + at[0], y: a.y + at[1] })), bonds: r.bonds };
}
function coreAtom(g, id, x, y, extra = {}) { const a = A(g, id); const q = a.charge ?? 0; return { id, el: a.el, x, y, lp: [], dots: [], charge: q, cDeg: q !== 0 ? 90 : undefined, ...extra }; }
const bondsAmong = (g, set, style = "plain") => g.bonds.filter((b) => set.has(b.a) && set.has(b.b)).map((b) => ({ a: b.a, b: b.b, order: b.order, style }));

/** Bridged halonium of an ACYCLIC alkene: triangle X+ above the C-C bond. */
function layoutHalonium(g, ids, core) {
  const heteros = [...core].filter((id) => A(g, id).el !== "C"); const X = heteros[0]; const cs = [...core].filter((id) => id !== X); const [Ca, Cb] = cs; const W = 2.2;
  const atoms = [coreAtom(g, Ca, 0, 0), coreAtom(g, Cb, W, 0), coreAtom(g, X, W / 2, 1.05)]; const xa = atoms[2]; xa.lp = [150, 30].slice(0, lonePairsR(g, X)); xa.cDeg = 90; const bonds = bondsAmong(g, new Set([Ca, Cb, X]));
  for (const [c, x0, slots] of [[Ca, 0, [180, 270]], [Cb, W, [0, 270]]]) { const kids = neighbours(g, c).map((n) => n.other).filter((o) => ids.includes(o) && !core.has(o)); kids.sort((p, q) => Number(A(g, q).el !== "H") - Number(A(g, p).el !== "H")); kids.forEach((k, i) => { const dirDeg = slots[Math.min(i, slots.length - 1)]; const r = [Math.cos(dirDeg * DEG) * (A(g, k).el === "H" ? 0.85 : 1.1), Math.sin(dirDeg * DEG) * (A(g, k).el === "H" ? 0.85 : 1.1)];
      const b = branch(g, ids, c, k, dirDeg, [x0, 0]); atoms.push(...b.atoms); bonds.push(...b.bonds.filter((bd) => !(bd.a === c && bd.b === k) && !(bd.b === c && bd.a === k))); bonds.push({ a: c, b: k, order: g.bonds.find((bd) => (bd.a === c && bd.b === k) || (bd.a === k && bd.b === c)).order, style: "plain" }); void r; }); }
  const seen = new Set(); return { root: Ca, atoms: atoms.filter((a) => (seen.has(a.id) ? false : seen.add(a.id))), bonds: dedupeBonds(bonds) };
}
const dedupeBonds = (bs) => { const s = new Set(); return bs.filter((b) => { const k = [b.a, b.b].sort().join("|"); if (s.has(k)) return false; s.add(k); return true; }); };

/** Six-membered carbocycle drawn skeletally (hexagon).  X (optional) = 3D coordinates for the wedge / hash of substituents above / below the ring. */
function layoutHexagon(g, ids, core, X) {
  const carbons = [...core].filter((id) => A(g, id).el === "C"); const bridge = [...core].filter((id) => A(g, id).el !== "C");
  const order = [carbons[0]]; while (order.length < carbons.length) { const last = order[order.length - 1]; const nxt = neighbours(g, last).map((n) => n.other).find((o) => carbons.includes(o) && !order.includes(o)); if (!nxt) break; order.push(nxt); }
  const R = 1.1; const pos = {}; order.forEach((id, i) => { const t = (90 + 60 * i) * DEG; pos[id] = [R * Math.cos(t), R * Math.sin(t)]; });
  let nrm = null; if (X) { const c = order.reduce((m, id) => add(m, X[id]), [0, 0, 0]).map((v) => v / order.length); nrm = norm(cross(sub(X[order[0]], c), sub(X[order[2]], c))); }
  const side = (from, to) => { if (!X || !nrm) return "plain"; const s = dot(nrm, sub(X[to], X[from])); return s > 0.25 ? "wedge" : s < -0.25 ? "hash" : "plain"; };
  const atoms = order.map((id) => { const a = coreAtom(g, id, pos[id][0], pos[id][1], { noLabel: true }); const out = Math.atan2(pos[id][1], pos[id][0]) / DEG; a.cDeg = (a.charge ?? 0) !== 0 ? out : undefined; return a; }); const bonds = bondsAmong(g, new Set(order));
  for (const id of order) for (const n of neighbours(g, id)) { const o = n.other; if (core.has(o) || !ids.includes(o) || A(g, o).el === "H") continue; const t = Math.atan2(pos[id][1], pos[id][0]); const p = [pos[id][0] + Math.cos(t) * 1.1, pos[id][1] + Math.sin(t) * 1.1]; const at = coreAtom(g, o, p[0], p[1]); at.lp = Array.from({ length: Math.max(0, lonePairsR(g, o)) }, (_, i) => Math.round((t / DEG + [60, -60, 0, 180][i] + 360) % 360)); atoms.push(at); bonds.push({ a: id, b: o, order: n.bond?.order ?? 1, style: side(id, o) }); }
  for (const x of bridge) { const nbs = neighbours(g, x).map((n) => n.other).filter((o) => order.includes(o)); const m = [(pos[nbs[0]][0] + pos[nbs[1]][0]) / 2, (pos[nbs[0]][1] + pos[nbs[1]][1]) / 2]; const L = Math.hypot(...m) || 1; const p = [m[0] + (m[0] / L) * 1.15, m[1] + (m[1] / L) * 1.15]; const at = coreAtom(g, x, p[0], p[1]); at.lp = [Math.round((Math.atan2(m[1], m[0]) / DEG + 360) % 360)].concat([]); at.lp = lonePairsR(g, x) >= 2 ? [Math.round(Math.atan2(m[1], m[0]) / DEG + 40 + 360) % 360, Math.round(Math.atan2(m[1], m[0]) / DEG - 40 + 360) % 360] : []; at.cDeg = Math.round(Math.atan2(m[1], m[0]) / DEG + 360) % 360 + 0; atoms.push(at); for (const o of nbs) bonds.push({ a: x, b: o, order: 1, style: side(o, x) === "plain" ? "wedge" : side(o, x) }); }
  return { root: order[0], atoms, bonds: dedupeBonds(bonds) };
}

/** Layout of one species (ids) of graph g.  opts: { X } 3D coordinates (for ring wedge / hash), { anchor, east }. */
export function layoutSpecies(g, ids, opts = {}) {
  if (!hasCycle(g, ids)) return layoutDisplayed(g, ids, opts);
  const sg = subgraphOf(g, ids); const core = ringCore(sg); const carbons = [...core].filter((id) => A(g, id).el === "C");
  if (carbons.length >= 5) return layoutHexagon(g, ids, core, opts.X ?? null);
  return layoutHalonium(g, ids, core);
}
