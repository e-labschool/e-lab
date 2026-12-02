// MORPH: a smooth, bond-length-preserving transformation between two geometries of the SAME atoms, driven by ONE reaction coordinate xi (0..1).
// Every atom except the fixed root is positioned relative to its PARENT in a spanning tree: its relative vector goes from v0 (start) to v1 (end) -- the length is interpolated
// linearly, the direction by spherical interpolation, each atom on its own timing window.  Sub-trees that are not given a new vector turn rigidly with their parent (so a
// methyl group on a pyramidalising carbon keeps its tetrahedral shape).  Nothing here knows about chemistry: lib/steps.js decides the end vectors.
import { add, sub, scale, norm, len, dot, qFromTo, qRotate, qSlerp, qMul, qNorm } from "../../isomerism-explorer/lib/vec.js";

const QI = [0, 0, 0, 1];
export const sstep = (x) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };
export const win = (xi, w) => (w[1] <= w[0] ? (xi >= w[1] ? 1 : 0) : sstep((xi - w[0]) / (w[1] - w[0])));

/**
 * edges: [[a, b]] over the complex's atoms (union of reactant and product bonds).  X0: start coordinates.  parents: forced parents { atom: parentAtom }.
 * rules: { centre: (api) => { child: v1 } } where api = { X1, v1, v0, kids, parent }, called in tree order (a centre's rule runs after its own end vector is known).
 * windows: { atom: [t0, t1] } (children inherit their parent's window unless given one).
 */
export function buildMorph({ edges, root, X0, parents = {}, rules = {}, windows = {}, dflt = [0, 1] }) {
  const adj = new Map(); for (const [a, b] of edges) { if (!adj.has(a)) adj.set(a, []); if (!adj.has(b)) adj.set(b, []); adj.get(a).push(b); adj.get(b).push(a); }
  const parent = { [root]: null }; const q = [root]; for (let i = 0; i < q.length; i += 1) for (const n of adj.get(q[i]) ?? []) if (!(n in parent)) { parent[n] = n in parents ? parents[n] : q[i]; q.push(n); }
  for (const [a, p] of Object.entries(parents)) if (a in parent) parent[a] = p;
  const depth = {}; const dep = (a) => { if (a === root) return 0; if (depth[a] != null) return depth[a]; depth[a] = 1 + dep(parent[a]); return depth[a]; };
  const order = Object.keys(parent).sort((a, b) => dep(a) - dep(b)); const kids = {}; for (const a of order) if (parent[a] != null) (kids[parent[a]] ??= []).push(a);
  const v0 = {}; for (const a of order) if (parent[a] != null) v0[a] = sub(X0[a], X0[parent[a]]);
  const X1 = { [root]: X0[root] }; const v1 = {}; const R = { [root]: QI }; const win0 = {};
  for (const a of order) { win0[a] = windows[a] ?? (parent[a] != null ? win0[parent[a]] : null) ?? dflt; }
  for (const c of order) {
    const custom = rules[c] ? rules[c]({ X1, v1, v0, kids: kids[c] ?? [], parent: parent[c], X0 }) ?? {} : {};
    for (const k of kids[c] ?? []) {
      const rot = qRotate(R[c], v0[k]);
      if (custom[k]) { v1[k] = custom[k]; R[k] = qNorm(qMul(qFromTo(rot, custom[k]), R[c])); } else { v1[k] = rot; R[k] = R[c]; }
      X1[k] = add(X1[c], v1[k]);
    }
  }
  return { order, parent, kids, v0, v1, X0, X1, win: win0, root };
}
const interp = (a, b, s) => {
  const la = len(a); const lb = len(b); const L = la + (lb - la) * s; if (la < 1e-9 || lb < 1e-9) return scale(norm(len(b) > 0 ? b : a), L);
  const ua = scale(a, 1 / la); const ub = scale(b, 1 / lb); if (dot(ua, ub) > 0.999999) return scale(ua, L);
  const qq = qFromTo(ua, ub); return scale(qRotate(qSlerp(QI, qq, s), ua), L);
};
/** Coordinates of every atom at reaction coordinate xi.  `s` can be given to override the timing (e.g. xi = 1 for the end geometry). */
export function positionsAt(m, xi) {
  const P = { [m.root]: m.X0[m.root] };
  for (const a of m.order) { if (a === m.root) continue; const s = win(xi, m.win[a]); P[a] = add(P[m.parent[a]], interp(m.v0[a], m.v1[a], s)); }
  return P;
}
