// CANONICAL MOLECULAR IDENTITY.  Two graphs get the same key if and only if they are the same molecule (same elements, same bond
// orders, same connectivity) regardless of atom ids, atom order, drawing, coordinates or camera.  Method: colour refinement
// (1-WL / Morgan-style) on the heavy-atom graph, then individualisation-refinement search for the lexicographically smallest
// labelled adjacency string.  Hydrogens are folded into a per-atom hydrogen count (that is exact for a complete hydrocarbon and
// still deterministic for incomplete ones).  Stereochemistry is NOT part of the key (cis/trans is out of scope in this version).
// A node budget guards against pathological symmetry; if it is ever exceeded the function returns null (no identity) instead of a
// wrong one.
import { elementOf, hydrogensOn, neighbours } from "./molecularGraph.js";

const edgeLabel = (b) => (b.aromatic ? "a" : String(b.order));
const BUDGET = 40000;

export function canonicalKey(g) {
  const ids = g.atoms.filter((a) => a.el !== "H").map((a) => a.id);
  const loneH = g.atoms.filter((a) => a.el === "H" && neighbours(g, a.id).length === 0).length;
  const n = ids.length; if (!n) return `H${loneH}`;
  const index = new Map(ids.map((id, i) => [id, i]));
  const label = ids.map((id) => `${elementOf(g, id)}${hydrogensOn(g, id).length}`);
  const adj = ids.map((id) => neighbours(g, id).filter((x) => index.has(x.other)).map((x) => ({ j: index.get(x.other), l: edgeLabel(x.bond) })));
  let nodes = 0;

  const refine = (colour) => {
    let col = colour.slice(); let classes = new Set(col).size;
    for (;;) {
      const sig = col.map((c, i) => `${c}|${adj[i].map((e) => `${e.l}:${col[e.j]}`).sort().join(",")}`);
      const uniq = [...new Set(sig)].sort(); const rank = new Map(uniq.map((s, k) => [s, k]));
      const next = sig.map((s) => rank.get(s)); const k2 = uniq.length;
      col = next; if (k2 === classes) break; classes = k2;
    }
    return col;
  };
  const startCols = (() => { const u = [...new Set(label)].sort(); return label.map((l) => u.indexOf(l)); })();
  let best = null;
  const emit = (col) => {
    const order = Array.from({ length: n }, (_, i) => i).sort((p, q) => col[p] - col[q]); const pos = new Array(n); order.forEach((v, r) => { pos[v] = r; });
    const labels = order.map((v) => label[v]).join(",");
    const edges = []; for (let i = 0; i < n; i += 1) for (const e of adj[i]) if (i < e.j) { const a = pos[i], b = pos[e.j]; edges.push(a < b ? `${a}-${b}${e.l}` : `${b}-${a}${e.l}`); }
    edges.sort((x, y) => { const px = x.split(/[-]/); const py = y.split(/[-]/); return (parseInt(px[0]) - parseInt(py[0])) || (parseInt(px[1]) - parseInt(py[1])); });
    return `${labels};${edges.join(",")}${loneH ? `;H${loneH}` : ""}`;
  };
  const search = (col) => {
    nodes += 1; if (nodes > BUDGET) return false;
    const c = refine(col); const count = new Map(); c.forEach((x) => count.set(x, (count.get(x) ?? 0) + 1));
    let target = null; let size = Infinity;
    for (const [colour, k] of [...count.entries()].sort((a, b) => a[0] - b[0])) if (k > 1 && k < size) { size = k; target = colour; }
    if (target === null) { const s = emit(c); if (best === null || s < best) best = s; return true; }
    const members = c.map((x, i) => (x === target ? i : -1)).filter((i) => i >= 0);
    for (const v of members) { const d = c.map((x) => x * 2 + 1); d[v] = c[v] * 2; if (!search(d)) return false; }
    return true;
  };
  if (!search(startCols)) return null;
  return `${n}:${best}`;
}
/** True when both graphs are the same molecule (same canonical key). */
export const sameMolecule = (g1, g2) => { const a = canonicalKey(g1); return a !== null && a === canonicalKey(g2); };
