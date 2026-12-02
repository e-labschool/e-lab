// 3D GEOMETRY from the molecular graph (an idealised EDUCATIONAL model, not a quantum-chemical optimisation; the UI says so).
//  * local geometry from hybridisation: sp3 109.47 deg, sp2 120 deg, sp 180 deg (slot directions re-used from Hydrocarbon Studio's geometryEngine);
//  * rings: planar regular polygon (3, 4 and sp2 rings), cyclopentane envelope, six-rings from Cremer-Pople puckering coordinates (chair, boat,
//    twist-boat, half-chair) with EQUAL bond lengths; substituent slots are derived from the ring atoms, so they follow any ring pucker;
//  * STEREOCHEMISTRY is honoured: a tetrahedral tag (parseSmiles .tetra) or a cis/trans tag (.dbl) selects the permutation of substituents over the
//    ideal slots whose signed volume / dihedral matches the tag; chains are placed anti (zig-zag) and a last pass relieves hydrogen clashes
//    by turning acyclic single bonds through the other staggered positions (a rotation, so configuration cannot change).
// Connectivity is read-only here.
import { components, elementOf, getAtom, heavyNeighbours, monocycle, neighbours } from "../../hydrocarbon-studio/lib/molecularGraph.js";
import { slotDirections } from "../../hydrocarbon-studio/lib/geometryEngine.js";
import { D2R, add, centroid, cross, dist, dot, len, norm, scale, sub } from "./vec.js";
import { bondLengthFor } from "./elements.js";
import { rotorInfo, rotateFragment } from "./rotation.js";

export const hybOf = (g, id) => {
  const el = elementOf(g, id); if (el === "H" || ["F", "Cl", "Br", "I"].includes(el)) return "s";
  const bs = neighbours(g, id).map((n) => n.bond);
  if (bs.some((b) => b.order === 3) || bs.filter((b) => b.order === 2 && !b.aromatic).length >= 2) return "sp";
  if (bs.some((b) => b.order === 2 || b.aromatic)) return "sp2"; // a benzene ring drawn with aromatic bonds (order 1.5, aromatic: true) is planar sp2
  // an AMIDE nitrogen (bonded to a C=O carbon) is planar because its lone pair is delocalised into the carbonyl: trigonal planar, not pyramidal
  if (el === "N" && neighbours(g, id).some((n) => elementOf(g, n.other) === "C" && neighbours(g, n.other).some((m) => m.bond.order === 2 && elementOf(g, m.other) === "O"))) return "sp2";
  return "sp3";
};
const nDomains = (hyb) => (hyb === "sp" ? 2 : hyb === "sp2" ? 3 : 4);
export function lengthOf(g, bond) { if (bond.aromatic) return 1.40; const A = getAtom(g, bond.a).el; const B = getAtom(g, bond.b).el; const ha = hybOf(g, bond.a); const hb = hybOf(g, bond.b); return bondLengthFor(A, B, bond.order, { sp2: ha === "sp2" || hb === "sp2", sp: ha === "sp" || hb === "sp" }); }

/** Cremer-Pople ring: heights z_j for an N-ring (N = 5 or 6) and the in-plane polar angles giving EQUAL bond lengths L.  theta / phi in degrees. */
export function ringCP(n, L, theta, phi, Q = 0.57) {
  const t = theta * D2R; const f = phi * D2R; const z = [];
  for (let j = 0; j < n; j += 1) {
    if (n === 6) z.push(Math.sqrt(1 / 3) * Q * Math.sin(t) * Math.cos((4 * Math.PI * j) / 6 + f) + Math.sqrt(1 / 6) * Q * Math.cos(t) * (j % 2 ? -1 : 1));
    else if (n === 5) z.push(Math.sqrt(2 / 5) * Q * Math.cos((4 * Math.PI * j) / 5 + f));
    else z.push(0);
  }
  const d = (j) => Math.sqrt(Math.max(1e-6, L * L - (z[(j + 1) % n] - z[j]) ** 2));
  const total = (R) => { let s = 0; for (let j = 0; j < n; j += 1) s += 2 * Math.asin(Math.min(1, d(j) / (2 * R))); return s; };
  let lo = 0.3; let hi = 8; for (let i = 0; i < 80; i += 1) { const mid = (lo + hi) / 2; if (total(mid) > 2 * Math.PI) lo = mid; else hi = mid; }
  const R = (lo + hi) / 2; let ang = Math.PI / 2 + Math.PI / n; const out = [];
  for (let j = 0; j < n; j += 1) { out.push([R * Math.cos(ang), R * Math.sin(ang), z[j]]); ang += 2 * Math.asin(Math.min(1, d(j) / (2 * R))); }
  return out;
}
export const PUCKER = Object.freeze({ chair: { theta: 0, phi: 0 }, "inverted-chair": { theta: 180, phi: 0 }, boat: { theta: 90, phi: 0 }, "twist-boat": { theta: 90, phi: 30 }, "half-chair": { theta: 50.8, phi: 30 } });

function ringTemplate(g, ring, opts) {
  const n = ring.length; const bl = ring.map((id, i) => { const b = neighbours(g, id).find((x) => x.other === ring[(i + 1) % n]).bond; return lengthOf(g, b); }); const L = bl.reduce((a, b) => a + b, 0) / n;
  const planar = ring.some((id) => hybOf(g, id) !== "sp3") || n <= 4;
  if (planar) { const R = L / (2 * Math.sin(Math.PI / n)); return ring.map((_, j) => { const a = Math.PI / 2 + Math.PI / n + (2 * Math.PI * j) / n; return [R * Math.cos(a), R * Math.sin(a), 0]; }); }
  const p = opts.pucker ?? PUCKER.chair; const flip = opts.flip ? -1 : 1;
  return ringCP(n, L, n === 6 ? p.theta : 0, p.phi, n === 6 ? 0.57 : 0.45).map((c) => [c[0], c[1], c[2] * flip]);
}
const subtreeSize = (g, from, via) => { const seen = new Set([from, via]); const st = [via]; let n = 0; while (st.length) { const x = st.pop(); n += elementOf(g, x) === "H" ? 0.1 : 1; for (const nb of neighbours(g, x)) if (!seen.has(nb.other)) { seen.add(nb.other); st.push(nb.other); } } return n; };

function permutations(arr) { if (arr.length <= 1) return [arr]; const out = []; arr.forEach((x, i) => { for (const p of permutations([...arr.slice(0, i), ...arr.slice(i + 1)])) out.push([x, ...p]); }); return out; }

const T_OF = (c, o) => { const a = sub(o[1], c); const b = sub(o[2], c); const d = sub(o[3], c); return dot(a, cross(b, d)); };
/** Signed volume of the first three neighbours in a tag order (negative <=> "@"). */
export const tetraSign = (coords, centre, order) => { const T = T_OF(coords[centre], order.map((id) => coords[id])); return T < 0 ? "@" : "@@"; };

function placeOnce(parsed, opts) {
  const { graph: g, tetra = {}, dbl = {} } = parsed; const pos = new Map(); const queue = [];
  const ring = monocycle(g); const ringSet = new Set(ring ?? []); const order = new Map(g.atoms.map((a, i) => [a.id, i]));
  const heavyFirst = (ids) => [...ids].sort((a, b) => (elementOf(g, a) === "H") - (elementOf(g, b) === "H") || order.get(a) - order.get(b));
  const heavy = g.atoms.filter((a) => a.el !== "H"); if (!heavy.length) return {};
  if (ring) { ringTemplate(g, ring, opts).forEach((p, i) => pos.set(ring[i], p)); queue.push(...ring); }
  else { const start = heavy.find((a) => heavyNeighbours(g, a.id).length <= 1) ?? heavy[0]; pos.set(start.id, [0, 0, 0]); queue.push(start.id); }
  const sideOf = new Map(); // double bond tags: bondId -> sides
  const check = (centre, tmp) => {
    const at = (id) => tmp.get(id) ?? pos.get(id); const t = tetra[centre];
    if (t && t.order.every((x) => at(x))) { const c = at(centre); const T = T_OF(c, t.order.map(at)); if ((T < 0 ? "@" : "@@") !== t.sign) return false; }
    for (const nb of neighbours(g, centre)) {
      if (nb.bond.order !== 2) continue; const tag = dbl[nb.bond.id]; if (!tag) continue; const A = centre; const B = nb.other;
      const xs = neighbours(g, A).filter((n) => n.other !== B && tag.sides[n.other] != null); const ys = neighbours(g, B).filter((n) => n.other !== A && tag.sides[n.other] != null);
      for (const x of xs) for (const y of ys) { if (!at(x.other) || !at(y.other) || !at(B)) continue; const same = tag.sides[x.other] === tag.sides[y.other];
        const bAx = norm(sub(at(B), at(A))); const vx = sub(at(x.other), at(A)); const vy = sub(at(y.other), at(B)); const px = sub(vx, scale(bAx, dot(vx, bAx))); const py = sub(vy, scale(bAx, dot(vy, bAx)));
        if ((dot(px, py) > 0) !== same) return false; }
    }
    return true;
  };
  for (let qi = 0; qi < queue.length; qi += 1) {
    const id = queue[qi]; const p = pos.get(id); const nb = neighbours(g, id);
    const placed = heavyFirst(nb.map((n) => n.other).filter((o) => pos.has(o))); const todo = nb.map((n) => n.other).filter((o) => !pos.has(o));
    if (!todo.length) continue;
    const hyb = hybOf(g, id); const known = placed.map((o) => norm(sub(pos.get(o), p)));
    let ref = null; if (placed.length) { const par = placed[0]; const cands = heavyFirst(neighbours(g, par).map((n) => n.other).filter((o) => o !== id && pos.has(o))); if (cands.length) ref = sub(pos.get(cands[0]), pos.get(par)); }
    const slots = slotDirections(hyb === "s" ? "sp3" : hyb, nDomains(hyb === "s" ? "sp3" : hyb), known, ref, ringSet.has(id) ? [0, 0, 1] : null);
    const kids = [...todo].sort((a, b) => subtreeSize(g, id, b) - subtreeSize(g, id, a) || order.get(a) - order.get(b));
    const slotIdx = slots.map((_, i) => i); const useSlots = kids.length <= slots.length ? slotIdx : slotIdx;
    const lenTo = (o) => lengthOf(g, nb.find((n) => n.other === o).bond);
    let chosen = null;
    const candidates = permutations(useSlots).filter((pm) => pm.length >= kids.length).map((pm) => pm.slice(0, kids.length));
    const seen = new Set();
    for (const pm of candidates) { const key = pm.join(","); if (seen.has(key)) continue; seen.add(key);
      const tmp = new Map(); kids.forEach((k, i) => tmp.set(k, add(p, scale(slots[pm[i]], lenTo(k)))));
      if (check(id, tmp)) { chosen = tmp; break; } }
    if (!chosen) { chosen = new Map(); kids.forEach((k, i) => chosen.set(k, add(p, scale(slots[i] ?? [0.7, 0.7, 0.2 * i], lenTo(k))))); }
    for (const [k, v] of chosen) { pos.set(k, v); queue.push(k); }
  }
  const out = {}; for (const [k, v] of pos) out[k] = v; return out;
}

const SMALL = { "H-H": 2.2, H: 2.5, X: 2.9 };
function relieve(g, coords) {
  const ids = g.atoms.map((a) => a.id); const adjD = new Map(); // topological distance <=2 -> excluded
  for (const id of ids) { const d = new Map([[id, 0]]); let front = [id]; for (let k = 0; k < 2; k += 1) { const nx = []; for (const x of front) for (const n of neighbours(g, x)) if (!d.has(n.other)) { d.set(n.other, k + 1); nx.push(n.other); } front = nx; } adjD.set(id, d); }
  const pairs = []; for (let i = 0; i < ids.length; i += 1) for (let j = i + 1; j < ids.length; j += 1) if (!adjD.get(ids[i]).has(ids[j])) { const hi = elementOf(g, ids[i]) === "H"; const hj = elementOf(g, ids[j]) === "H"; pairs.push([ids[i], ids[j], hi && hj ? SMALL["H-H"] : hi || hj ? SMALL.H : SMALL.X]); }
  const energy = (c) => { let e = 0; for (const [a, b, d0] of pairs) { const d = dist(c[a], c[b]); if (d < d0) e += (d0 - d) ** 2; } return e; };
  let cur = coords; let e0 = energy(cur);
  for (let sweep = 0; sweep < 2 && e0 > 1e-6; sweep += 1) for (const bond of g.bonds) {
    const ri = rotorInfo(g, bond.a, bond.b); if (!ri.ok || ri.sizeA < 3 && ri.sizeB < 3) continue; const small = ri.sizeA <= ri.sizeB ? [ri.sideA, bond.b, bond.a] : [ri.sideB, bond.a, bond.b];
    let bestC = cur; let bestE = e0; for (const ang of [120, 240]) { const c2 = rotateFragment(cur, small[0], small[1], small[2], ang); const e = energy(c2); if (e < bestE - 1e-6) { bestE = e; bestC = c2; } }
    cur = bestC; e0 = bestE;
  }
  return cur;
}

const axialHeavy = (g, coords, ring) => { let n = 0; const c = centroid(ring.map((id) => coords[id])); const ys = ring.map((id) => coords[id]);
  const nrm = norm(cross(sub(ys[1], ys[0]), sub(ys[2], ys[0])));
  for (const id of ring) for (const nb of neighbours(g, id)) { if (ring.includes(nb.other) || elementOf(g, nb.other) === "H") continue; const v = norm(sub(coords[nb.other], coords[id])); if (Math.abs(dot(v, [0, 0, 1])) > 0.8) n += 1; } void c; void nrm; return n; };

/** parsed = { graph, tetra?, dbl? }  ->  { [atomId]: [x, y, z] } centred on the centroid.  opts: { pucker, flip, relax } */
export function embed(parsed, opts = {}) {
  const g = parsed.graph;
  const comps = components(g);
  if (comps.length > 1) { // incomplete intermediates (e.g. a cut bond): lay the separate pieces out side by side
    const out = {}; let x = 0;
    for (const comp of comps) { const set = new Set(comp); const part = { ...parsed, graph: { ...g, atoms: g.atoms.filter((a) => set.has(a.id)), bonds: g.bonds.filter((b) => set.has(b.a)) } };
      const c = embed(part, opts); const xs = Object.values(c).map((p) => p[0]); const lo = Math.min(...xs); const hi = Math.max(...xs); const ox = x - lo; for (const id of Object.keys(c)) out[id] = [c[id][0] + ox, c[id][1], c[id][2]]; x += hi - lo + 2.6; }
    const mx = Object.values(out).reduce((s, p) => s + p[0], 0) / Object.keys(out).length; for (const id of Object.keys(out)) out[id] = [out[id][0] - mx, out[id][1], out[id][2]]; return out;
  }
  const ring = monocycle(g);
  let coords;
  if (ring && g.atoms.length && ring.length === 6 && ring.every((id) => hybOf(g, id) === "sp3") && opts.flip === undefined) {
    const a = placeOnce(parsed, { ...opts, flip: false }); const b = placeOnce(parsed, { ...opts, flip: true });
    coords = axialHeavy(g, b, ring) < axialHeavy(g, a, ring) ? b : a;
  } else coords = placeOnce(parsed, opts);
  if (!ring && opts.relax !== false) coords = relieve(g, coords);
  if (ring) { const o = {}; for (const id of Object.keys(coords)) { const [x, y, z] = coords[id]; o[id] = [x, z, -y]; } coords = o; } // ring normal -> y: chairs are seen from the side
  const c = centroid(Object.values(coords)); const out = {}; for (const id of Object.keys(coords)) out[id] = sub(coords[id], c);
  return out;
}
export { len };
