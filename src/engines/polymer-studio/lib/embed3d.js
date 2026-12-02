// 3D COORDINATES for polymers and their monomers (an idealised EDUCATIONAL model: ideal local geometry, typical bond lengths; not an optimised or measured structure).
// Built on the shared pieces of the organic simulations (isomerism-explorer/lib/embed.js hybridisation + bond lengths, hydrocarbon-studio slotDirections) and extended for chains:
//   * ring templates for ANY number of benzene rings (the shared embedder handles one ring only), planar, entered along the bond from the parent
//   * backbone torsions: "zigzag" (all-anti, extended) or "coil" (seeded random anti / gauche torsions, avoiding overlaps) -- a conformation, never a configuration
//   * optional configuration plan: for a stereocentre the chirality (sign of the triple product prev, next, substituent) is fixed, so tacticity is a real 3D configuration
//   * incremental growth: atoms in `fixed` keep their coordinates, so extending a chain never moves what is already built
import { hybOf, lengthOf } from "../../isomerism-explorer/lib/embed.js";
import { slotDirections } from "../../hydrocarbon-studio/lib/geometryEngine.js";
import { add, sub, scale, dot, cross, len, norm, rotate, perp } from "../../isomerism-explorer/lib/vec.js";
import { nbrs, elOf, components } from "./chem.js";

const mulberry = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const RING_R = 1.4;
const perms = (arr) => (arr.length <= 1 ? [arr] : arr.flatMap((x, i) => perms([...arr.slice(0, i), ...arr.slice(i + 1)]).map((p) => [x, ...p])));
const triple = (c, a, b, x) => dot(sub(a, c), cross(sub(b, c), sub(x, c)));

/** opts: { fixed: {id:[x,y,z]}, backbone: Set(bondId), conf: "zigzag"|"coil", seed, cfg: {atomId: {prev, next, x, sign}}, start, center } -> { id: [x, y, z] } */
export function embed3d(g, opts = {}) {
  const pos = new Map(Object.entries(opts.fixed ?? {}).map(([k, v]) => [k, [...v]])); const bb = opts.backbone ?? new Set(); const rnd = mulberry(opts.seed ?? 7); const coil = opts.conf === "coil"; const helix = opts.conf === "helix"; const bbIndex = new Map(); [...bb].forEach((id, i) => bbIndex.set(id, i)); const cfg = opts.cfg ?? {};
  const order = new Map(g.atoms.map((a, i) => [a.id, i])); const parentOf = new Map(); const heavy = (id) => elOf(g, id) !== "H";
  const sizeMemo = new Map(); const subtree = (from, via) => { const k = `${from}>${via}`; if (sizeMemo.has(k)) return sizeMemo.get(k); const seen = new Set([from, via]); const st = [via]; let n = 0; while (st.length) { const x = st.pop(); n += heavy(x) ? 1 : 0.1; for (const nb of nbrs(g, x)) if (!seen.has(nb.other)) { seen.add(nb.other); st.push(nb.other); } } sizeMemo.set(k, n); return n; };
  const nearSet = (id, depth) => { const d = new Map([[id, 0]]); let front = [id]; for (let k = 0; k < depth; k += 1) { const nx = []; for (const x of front) for (const n of nbrs(g, x)) if (!d.has(n.other)) { d.set(n.other, k + 1); nx.push(n.other); } front = nx; } return d; };
  const minDist = (cands, near) => { let m = 9; for (const [cid, cp] of cands) { if (!heavy(cid)) continue; for (const [oid, op] of pos) { if (near.has(oid) || !heavy(oid)) continue; const d = len(sub(cp, op)); if (d < m) m = d; } } return m; };
  const aromAtoms = (id) => nbrs(g, id).filter((n) => n.bond.aromatic);
  const ringOf = (r0) => { const ring = [r0]; let prev = null; let cur = r0; for (;;) { const nx = aromAtoms(cur).map((n) => n.other).filter((o) => o !== prev && !ring.includes(o))[0]; if (!nx) break; ring.push(nx); prev = cur; cur = nx; if (ring.length > 6) break; } return ring; };
  const queue = [];
  const placeRing = (r0, from) => { // r0 sits at pos; `from` is the atom it hangs from (or null)
    const ring = ringOf(r0); const p0 = pos.get(r0); let o; let refv = null;
    if (from) { o = norm(sub(p0, pos.get(from))); const gp = nbrs(g, from).find((n) => n.other !== r0 && pos.has(n.other) && heavy(n.other)); refv = gp ? sub(pos.get(gp.other), pos.get(from)) : null; } else { o = [1, 0, 0]; }
    let nrm = refv && len(cross(o, refv)) > 0.25 ? norm(cross(o, refv)) : norm(perp(o)); const candidates = from ? [0, 90, 180, 270] : [0];
    let best = null; for (const deg of candidates) { const n2 = rotate(nrm, o, (deg * Math.PI) / 180); const w = cross(n2, o); const centre = add(p0, scale(o, RING_R)); const c = ring.map((id, k) => [id, add(centre, add(scale(o, -RING_R * Math.cos((Math.PI / 3) * k)), scale(w, RING_R * Math.sin((Math.PI / 3) * k))))]);
      const near = nearSet(from ?? r0, 3); const m = from ? minDist(c.slice(1), near) : 9; if (!best || m > best.m + 1e-9) best = { m, c }; if (m > 2.6) break; }
    for (const [id, p] of best.c) if (!pos.has(id)) { pos.set(id, p); parentOf.set(id, ring[0]); queue.push(id); }
  };
  const refDir = (id, par) => { // direction from the parent towards ITS other placed neighbour: defines "anti"
    let gp = parentOf.get(par); if (gp === id || !pos.has(gp)) gp = null;
    if (!gp) { const c = nbrs(g, par).filter((n) => n.other !== id && pos.has(n.other)); const bbN = c.find((n) => bb.has(n.bond.id)); const hv = c.find((n) => heavy(n.other)); gp = (bbN ?? hv ?? c[0])?.other ?? null; }
    return gp ? sub(pos.get(gp), pos.get(par)) : null;
  };
  const startComp = (comp) => {
    const startId = (opts.start && comp.includes(opts.start) ? opts.start : null) ?? comp.find((id) => heavy(id) && !nbrs(g, id).some((n) => n.bond.aromatic) && nbrs(g, id).filter((n) => heavy(n.other)).length <= 1) ?? comp.find(heavy) ?? comp[0];
    pos.set(startId, [0, 0, 0]); queue.push(startId); if (nbrs(g, startId).some((n) => n.bond.aromatic)) { placeRing(startId, null); }
  };
  const comps = components(g);
  const offsetFor = new Map();
  for (const comp of comps) { if (comp.some((id) => pos.has(id))) { for (const id of comp.filter((i) => pos.has(i)).sort((a, b) => order.get(a) - order.get(b))) queue.push(id); } else { startComp(comp); const cmap = new Map(); void cmap; }
    while (queue.length) {
      const id = queue.shift(); const p = pos.get(id); const nb = nbrs(g, id); const todo = nb.filter((n) => !pos.has(n.other)); if (!todo.length) continue;
      const placed = nb.filter((n) => pos.has(n.other)); const par = parentOf.get(id) && pos.has(parentOf.get(id)) ? parentOf.get(id) : placed[0]?.other ?? null;
      const hyb = hybOf(g, id); const nDom = hyb === "sp" ? 2 : hyb === "sp2" ? 3 : 4; const known = placed.map((n) => norm(sub(pos.get(n.other), p)));
      const ref = known.length === 1 && par ? refDir(id, par) : null;
      let slots = slotDirections(hyb === "s" ? "sp3" : hyb, nDom, known, ref, null); if (!slots.length) continue;
      const kids = todo.map((n) => n).sort((a, b) => (bb.has(b.bond.id) ? 1 : 0) - (bb.has(a.bond.id) ? 1 : 0) || subtree(id, b.other) - subtree(id, a.other) || order.get(a.other) - order.get(b.other));
      const kidIds = kids.map((k) => k.other); const bbKid = kids.find((k) => bb.has(k.bond.id)); const lenOf = (k) => lengthOf(g, k.bond);
      const rule = cfg[id]; let assignments = [];
      const use = Math.min(slots.length, kids.length); const slotIdx = slots.map((_, i) => i);
      if (kids.length === 1 && !rule) assignments = [[0]];
      else { const all = perms(slotIdx).map((pm) => pm.slice(0, kids.length)); const seen = new Set(); for (const pm of all) { const k = pm.join(","); if (!seen.has(k)) { seen.add(k); assignments.push(pm); } }
        // preference: largest / backbone child on the lowest slot (anti), the others in order
        assignments.sort((a, b) => { const sa = a.reduce((s, v, i) => s + v * (kids.length - i) ** 3, 0); const sb = b.reduce((s, v, i) => s + v * (kids.length - i) ** 3, 0); return sa - sb; }); }
      if (rule) assignments = assignments.filter((pm) => { const at = (x) => { const i = kidIds.indexOf(x); return i >= 0 ? add(p, scale(slots[pm[i]], 1.5)) : pos.get(x) ?? null; }; const A = at(rule.prev); const B = at(rule.next); const X = at(rule.x); if (!A || !B || !X) return true; return Math.sign(triple(p, A, B, X)) === rule.sign; });
      if (!assignments.length) assignments = [slotIdx.slice(0, kids.length)];
      // candidate shortlist: zigzag takes the preferred one; coil tries a few and keeps the least crowded
      let cands = [assignments[0]];
      if (helix && bbKid && known.length === 1) { const want = (bbIndex.get(bbKid.bond.id) ?? 0) % 2 === 0 ? 0 : 1; const hit = assignments.find((pm) => pm[kidIds.indexOf(bbKid.other)] === want); if (hit) cands = [hit]; } if (coil && bbKid && known.length === 1) { const byBb = new Map(); for (const pm of assignments) { const s = pm[kidIds.indexOf(bbKid.other)]; if (!byBb.has(s)) byBb.set(s, pm); } cands = [...byBb.values()]; const w = [0, 1, 2].map(() => rnd()); cands.sort((a, b) => { const sa = a[kidIds.indexOf(bbKid.other)]; const sb = b[kidIds.indexOf(bbKid.other)]; return (sa === 0 ? 0.55 : 0) + w[sa] * 0.7 - ((sb === 0 ? 0.55 : 0) + w[sb] * 0.7); }).reverse(); }
      const near = nearSet(id, 3); let pick = null;
      for (const pm of cands) { const cs = kids.map((k, i) => [k.other, add(p, scale(slots[pm[i]], lenOf(k)))]); const m = minDist(cs, near); if (!pick || m > pick.m + 1e-9) pick = { m, cs }; if (m > 2.5 && !coil && !helix) break; if (m > 2.9) break; }
      for (const [cid, cp] of pick.cs) { pos.set(cid, cp); parentOf.set(cid, id); }
      for (const k of kids) { const cid = k.other; if (isRingEntry(g, id, k)) placeRing(cid, id); else queue.push(cid); }
    }
    void offsetFor;
  }
  // components placed independently overlap at the origin: lay them side by side
  if (comps.length > 1 && !opts.fixed) { let x = 0; for (const comp of comps) { const ps = comp.map((i) => pos.get(i)); const lo = Math.min(...ps.map((q) => q[0])); const hi = Math.max(...ps.map((q) => q[0])); for (const i of comp) { const q = pos.get(i); pos.set(i, [q[0] - lo + x, q[1], q[2]]); } x += hi - lo + 2.8; } }
  if (opts.relax !== false && g.atoms.length <= 400) relax(g, pos, bb, opts.fixed ? new Set(g.atoms.filter((a) => !opts.fixed[a.id]).map((a) => a.id)) : null);
  const out = {}; for (const [k, v] of pos) out[k] = v;
  if (opts.center !== false && !opts.fixed) { const vs = Object.values(out); const c = [0, 1, 2].map((i) => vs.reduce((s, q) => s + q[i], 0) / vs.length); for (const k of Object.keys(out)) out[k] = sub(out[k], c); }
  return out;
}
const isRingEntry = (g, from, k) => !k.bond.aromatic && nbrs(g, k.other).some((n) => n.bond.aromatic);
export const coordsArray = (coords, ids) => ids.map((i) => coords[i]);
export const centroidOf = (coords) => { const vs = Object.values(coords); return [0, 1, 2].map((i) => vs.reduce((s, q) => s + q[i], 0) / (vs.length || 1)); };
export const radiusOf = (coords) => { const vs = Object.values(coords); return vs.length ? Math.max(1.4, ...vs.map((q) => Math.hypot(q[0], q[1], q[2]))) : 2; };
/** Geometry self-check used by the tests and the info panel: every bond length and every bond angle at heavy atoms. */
export function geometryReport(g, coords) {
  const bonds = g.bonds.map((b) => ({ id: b.id, len: len(sub(coords[b.a], coords[b.b])), order: b.order })); const angles = [];
  for (const a of g.atoms) { const ns = nbrs(g, a.id); for (let i = 0; i < ns.length; i += 1) for (let j = i + 1; j < ns.length; j += 1) { const u = norm(sub(coords[ns[i].other], coords[a.id])); const v = norm(sub(coords[ns[j].other], coords[a.id])); angles.push({ at: a.id, el: a.el, a: ns[i].other, b: ns[j].other, deg: (Math.acos(Math.max(-1, Math.min(1, dot(u, v)))) * 180) / Math.PI }); } }
  return { bonds, angles };
}
export const minNonBonded = (g, coords) => { const ids = g.atoms.filter((a) => a.el !== "H").map((a) => a.id); let m = 99; const topo = new Map(); for (const id of ids) { const d = new Map([[id, 0]]); let f = [id]; for (let k = 0; k < 3; k += 1) { const nx = []; for (const x of f) for (const n of nbrs(g, x)) if (!d.has(n.other)) { d.set(n.other, k + 1); nx.push(n.other); } f = nx; } topo.set(id, d); }
  for (let i = 0; i < ids.length; i += 1) for (let j = i + 1; j < ids.length; j += 1) if (!topo.get(ids[i]).has(ids[j])) m = Math.min(m, len(sub(coords[ids[i]], coords[ids[j]]))); return m; };

// Side-group torsions: spin a small side group about a rotatable single bond (never a backbone bond, a ring, a double bond or an amide / ester C–X bond: those stay planar) to remove overlaps.
// Only torsions change, so no bond length, angle or configuration is altered.
function relax(g, pos, bb, movable) {
  const THR = (a, b) => (a === "H" && b === "H" ? 2.0 : a === "H" || b === "H" ? 2.4 : 2.9);
  const sp2 = (id) => hybOf(g, id) === "sp2"; const topo = new Map();
  const near = (id) => { let d = topo.get(id); if (!d) { d = new Map([[id, 0]]); let f = [id]; for (let k = 0; k < 3; k += 1) { const nx = []; for (const x of f) for (const n of nbrs(g, x)) if (!d.has(n.other)) { d.set(n.other, k + 1); nx.push(n.other); } f = nx; } topo.set(id, d); } return d; };
  const ids = g.atoms.map((a) => a.id); const el = (id) => elOf(g, id);
  const energyOf = (S, P) => { let e = 0; for (const a of S) { const pa = P.get(a); const na = near(a); for (const b of ids) { if (S.has(b) || na.has(b)) continue; const d = len(sub(pa, P.get(b))); const t = THR(el(a), el(b)); if (d < t) e += (t - d) ** 2; } } return e; };
  for (let sweep = 0; sweep < 2; sweep += 1) for (const bond of g.bonds) {
    if (bond.order !== 1 || bond.aromatic || bb.has(bond.id)) continue; const A = bond.a; const B = bond.b; if (movable && !movable.has(A) && !movable.has(B)) continue;
    if (sp2(A) && sp2(B)) continue; const isAcyl = (x, y) => el(x) === "C" && nbrs(g, x).some((n) => n.bond.order === 2 && elOf(g, n.other) === "O") && ["O", "N"].includes(el(y)); if (isAcyl(A, B) || isAcyl(B, A)) continue;
    const side = (from, block) => { const seen = new Set([block, from]); const st = [from]; while (st.length) { const x = st.pop(); for (const n of nbrs(g, x)) if (!seen.has(n.other)) { seen.add(n.other); st.push(n.other); } } seen.delete(block); return seen; };
    const sB = side(B, A); if (sB.has(A)) continue; const sA = side(A, B); if (sA.has(B)) continue; const [S, piv, tip] = sB.size <= sA.size ? [sB, A, B] : [sA, B, A]; if (S.size < 2 || S.size > 60) continue;
    if (movable && ![...S].every((x) => movable.has(x))) continue;
    const axis = norm(sub(pos.get(tip), pos.get(piv))); const o = pos.get(piv); let best = { e: energyOf(S, pos), ang: 0 };
    if (best.e < 1e-6) continue;
    for (let deg = 30; deg < 360; deg += 30) { const P2 = new Map(pos); for (const x of S) P2.set(x, add(o, rotate(sub(pos.get(x), o), axis, (deg * Math.PI) / 180))); const e = energyOf(S, P2); if (e < best.e - 1e-6) best = { e, ang: deg }; }
    if (best.ang) for (const x of S) pos.set(x, add(o, rotate(sub(pos.get(x), o), axis, (best.ang * Math.PI) / 180)));
  }
}

/** Rotate a coordinate set (a PROPER rotation: chirality is kept) so that its longest direction lies along x and its second longest along y: chains lie flat and horizontal in the default view. */
export function alignPCA(coords) {
  const ids = Object.keys(coords); if (ids.length < 3) return coords; const c = centroidOf(coords); const P = ids.map((k) => [coords[k][0] - c[0], coords[k][1] - c[1], coords[k][2] - c[2]]);
  const M = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]; for (const p of P) for (let i = 0; i < 3; i += 1) for (let j = 0; j < 3; j += 1) M[i][j] += p[i] * p[j];
  // Jacobi eigen-decomposition of the symmetric 3x3 covariance matrix
  const V = [[1, 0, 0], [0, 1, 0], [0, 0, 1]]; const A = M.map((r) => [...r]);
  for (let sweep = 0; sweep < 30; sweep += 1) { let off = 0; for (let i = 0; i < 3; i += 1) for (let j = i + 1; j < 3; j += 1) off += A[i][j] * A[i][j]; if (off < 1e-14) break;
    for (let p = 0; p < 2; p += 1) for (let q = p + 1; q < 3; q += 1) { if (Math.abs(A[p][q]) < 1e-15) continue; const th = (A[q][q] - A[p][p]) / (2 * A[p][q]); const t = Math.sign(th || 1) / (Math.abs(th) + Math.sqrt(th * th + 1)); const co = 1 / Math.sqrt(t * t + 1); const si = t * co;
      for (let k = 0; k < 3; k += 1) { const akp = A[k][p]; const akq = A[k][q]; A[k][p] = co * akp - si * akq; A[k][q] = si * akp + co * akq; }
      for (let k = 0; k < 3; k += 1) { const apk = A[p][k]; const aqk = A[q][k]; A[p][k] = co * apk - si * aqk; A[q][k] = si * apk + co * aqk; }
      for (let k = 0; k < 3; k += 1) { const vkp = V[k][p]; const vkq = V[k][q]; V[k][p] = co * vkp - si * vkq; V[k][q] = si * vkp + co * vkq; } } }
  const order = [0, 1, 2].sort((a, b) => A[b][b] - A[a][a]); const ax = order.map((i) => [V[0][i], V[1][i], V[2][i]]);
  const cr = [ax[0][1] * ax[1][2] - ax[0][2] * ax[1][1], ax[0][2] * ax[1][0] - ax[0][0] * ax[1][2], ax[0][0] * ax[1][1] - ax[0][1] * ax[1][0]]; if (cr[0] * ax[2][0] + cr[1] * ax[2][1] + cr[2] * ax[2][2] < 0) ax[2] = ax[2].map((v) => -v);
  const out = {}; ids.forEach((k, i) => { out[k] = ax.map((a) => a[0] * P[i][0] + a[1] * P[i][1] + a[2] * P[i][2]); }); return out;
}
