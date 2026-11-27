// EXHAUSTIVE enumeration of the constitutional isomers of the acyclic alkanes CnH2n+2 by growing every smaller alkane by one carbon and removing
// duplicates with the canonical key.  Verified against the known counts 1, 1, 1, 2, 3, 5, 9, 18, 35, 75 (tests).  Pure; memoised per n.
import { addAtom, addBond, emptyGraph, neighbours } from "../../hydrocarbon-studio/lib/molecularGraph.js";
import { canonicalKey } from "./canon.js";
import { valenceOf } from "./elements.js";
const memo = new Map();
export function withHydrogens(g) { let out = g; for (const a of g.atoms) { if (a.el === "H") continue; const need = valenceOf(a.el) - neighbours(out, a.id).reduce((s, n) => s + n.bond.order, 0); for (let i = 0; i < need; i += 1) { const h = addAtom(out, "H"); out = addBond(h.graph, a.id, h.id, 1).graph; } } return out; }
export function enumerateAlkanes(n) {
  if (memo.has(n)) return memo.get(n);
  let list;
  if (n <= 1) { const r = addAtom(emptyGraph(), "C"); list = [r.graph]; }
  else { const seen = new Map(); for (const g of enumerateAlkanes(n - 1)) for (const a of g.atoms) { if (a.el !== "C") continue; const heavyDeg = neighbours(g, a.id).filter((x) => g.atoms.find((q) => q.id === x.other).el !== "H").length; if (heavyDeg >= 4) continue;
    const heavy = { ...g, atoms: g.atoms.filter((q) => q.el !== "H"), bonds: g.bonds.filter((b) => g.atoms.find((q) => q.id === b.a).el !== "H" && g.atoms.find((q) => q.id === b.b).el !== "H") };
    const r = addAtom(heavy, "C"); const gg = addBond(r.graph, a.id, r.id, 1).graph; const full = withHydrogens(gg); const k = canonicalKey(full); if (!seen.has(k)) seen.set(k, full); }
    list = [...seen.values()]; }
  if (n <= 1) list = [withHydrogens(list[0])];
  memo.set(n, list); return list;
}
export const ALKANE_COUNTS = Object.freeze({ 1: 1, 2: 1, 3: 1, 4: 2, 5: 3, 6: 5, 7: 9, 8: 18, 9: 35, 10: 75 });
