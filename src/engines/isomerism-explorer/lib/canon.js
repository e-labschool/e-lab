// CANONICAL MOLECULAR IDENTITY (constitution).  Same key <=> same molecule (elements, bond orders, connectivity), independent of atom ids / order /
// drawing / coordinates / conformation.  Colour refinement (1-WL) on the heavy-atom graph with the hydrogen count folded into each atom's colour,
// then an individualisation-refinement search for the smallest labelled adjacency string (same method as Hydrocarbon Studio's
// molecularIdentity.canonicalKey, extended here to return EVERY canonical labelling: the images of one labelling under the molecule's automorphisms,
// which the stereo analysis needs).  A node budget guards pathological symmetry: if exceeded the result is null (no identity), never a wrong one.
import { elementOf, hydrogensOn, neighbours } from "../../hydrocarbon-studio/lib/molecularGraph.js";

const BUDGET = 60000;
export function canonical(g, { all = true } = {}) {
  const ids = g.atoms.filter((a) => a.el !== "H").map((a) => a.id); const n = ids.length;
  if (!n) return { key: "H", n: 0, ids, labelings: [[]] };
  const index = new Map(ids.map((id, i) => [id, i]));
  const label = ids.map((id) => `${elementOf(g, id)}${hydrogensOn(g, id).length}`);
  const adj = ids.map((id) => neighbours(g, id).filter((x) => index.has(x.other)).map((x) => ({ j: index.get(x.other), l: String(x.bond.order) })));
  let nodes = 0; let best = null; let leaves = [];
  const refine = (colour) => { let col = colour.slice(); let classes = new Set(col).size;
    for (;;) { const sig = col.map((c, i) => `${c}|${adj[i].map((e) => `${e.l}:${col[e.j]}`).sort().join(",")}`); const uniq = [...new Set(sig)].sort(); const rank = new Map(uniq.map((s, k) => [s, k])); const next = sig.map((s) => rank.get(s)); col = next; if (uniq.length === classes) break; classes = uniq.length; }
    return col; };
  const u0 = [...new Set(label)].sort(); const start = label.map((l) => u0.indexOf(l));
  const emit = (col) => { const order = Array.from({ length: n }, (_, i) => i).sort((p, q) => col[p] - col[q]); const pos = new Array(n); order.forEach((v, r) => { pos[v] = r; });
    const edges = []; for (let i = 0; i < n; i += 1) for (const e of adj[i]) if (i < e.j) { const a = pos[i]; const b = pos[e.j]; edges.push(a < b ? [a, b, e.l] : [b, a, e.l]); }
    edges.sort((x, y) => x[0] - y[0] || x[1] - y[1]); return { s: `${order.map((v) => label[v]).join(",")};${edges.map((e) => `${e[0]}-${e[1]}${e[2]}`).join(",")}`, pos }; };
  const search = (col) => {
    nodes += 1; if (nodes > BUDGET) return false;
    const c = refine(col); const count = new Map(); c.forEach((x) => count.set(x, (count.get(x) ?? 0) + 1));
    let target = null; let size = Infinity; for (const [colour, k] of [...count.entries()].sort((a, b) => a[0] - b[0])) if (k > 1 && k < size) { size = k; target = colour; }
    if (target === null) { const { s, pos } = emit(c); if (best === null || s < best) { best = s; leaves = [pos]; } else if (s === best && all) leaves.push(pos); return true; }
    const members = c.map((x, i) => (x === target ? i : -1)).filter((i) => i >= 0);
    for (const v of members) { const d = c.map((x) => x * 2 + 1); d[v] = c[v] * 2; if (!search(d)) return false; if (!all && best !== null && members.indexOf(v) === 0) break; }
    return true;
  };
  if (!search(start)) return { key: null, n, ids, labelings: [] };
  return { key: `${n}:${best}`, n, ids, labelings: leaves };
}
export const canonicalKey = (g) => canonical(g, { all: false }).key;
export const sameConstitution = (g1, g2) => { const a = canonicalKey(g1); return a !== null && a === canonicalKey(g2); };
/** Automorphism orbits of heavy atoms: Map atomId -> orbit id (the smallest canonical position inside the orbit).  Two atoms share an orbit iff
 *  some automorphism of the (hydrogen-folded) heavy-atom graph maps one onto the other. */
export function equivalenceClasses(g) {
  const c = canonical(g, { all: true }); const cls = new Map();
  c.ids.forEach((id, i) => { cls.set(id, c.labelings.length ? Math.min(...c.labelings.map((l) => l[i])) : i); });
  return cls;
}
