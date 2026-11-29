// 2D DISPLAYED-FORMULA LAYOUT for small acyclic species (alkanes, haloalkanes, radicals, halogens, HX, ions).  Every atom and bond is drawn; carbon and hydrogens sit on a
// 90 degree grid (bond units, y UP).  Lone pairs, unpaired-electron dots and charges are placed in the free directions of each atom.  Generated from the graph: nothing is typed per molecule.
import { neighbours } from "../../hydrocarbon-studio/lib/molecularGraph.js";
import { lonePairsR } from "../../../lib/reactions/radical.js";
import { DEG } from "../../shared-mechanism/frame.js";

const DIRS = [0, 90, 180, 270];
const bondLen = (a, b) => (a.el === "H" || b.el === "H" ? 0.85 : 1.1);
/**
 * g, ids: the species.  opts: { anchor, east, dotDeg }.  anchor = the atom drawn at the origin; east = the neighbour of the anchor that must lie to its EAST;
 * dotDeg = direction in which the anchor's unpaired electron points (default: first free direction).
 */
export function layoutDisplayed(g, ids, { anchor = null, east = null, dotDeg = null } = {}) {
  const set = new Set(ids); const A = (id) => g.atoms.find((a) => a.id === id); const nbr = (id) => neighbours(g, id).map((n) => n.other).filter((o) => set.has(o));
  const heavy = (id) => A(id).el !== "H";
  const size = {}; const sz = (id, parent) => { let n = 1; for (const o of nbr(id)) if (o !== parent) n += sz(o, id); size[id] = n; return n; };
  const root = anchor ?? ids.find((i) => heavy(i) && nbr(i).filter(heavy).length >= 1) ?? ids[0]; sz(root, null);
  const pos = {}; const used = {}; const parentOf = {};
  const free = (p) => !Object.values(pos).some((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < 0.55);
  const place = (id, p, parentDeg, parentId) => {
    pos[id] = p; used[id] = new Set(parentDeg == null ? [] : [parentDeg]); parentOf[id] = parentId;
    const kids = nbr(id).filter((o) => o !== parentId).sort((x, y) => (Number(heavy(y)) - Number(heavy(x))) || size[y] - size[x]);
    const a = A(id); let cands;
    if (parentDeg == null) { cands = [0, 180, 90, 270]; if (east) kids.sort((x, y) => (y === east) - (x === east)); } else { const opp = (parentDeg + 180) % 360; cands = [opp, (opp + 90) % 360, (opp + 270) % 360]; }
    if (parentDeg == null && dotDeg != null && (a.rad ?? 0) > 0) cands = cands.filter((d) => d !== dotDeg);
    for (const k of kids) {
      const order = parentDeg == null && east && k === east ? [0] : cands;
      let d = order.find((c) => !used[id].has(c) && free([p[0] + Math.cos(c * DEG) * bondLen(a, A(k)), p[1] + Math.sin(c * DEG) * bondLen(a, A(k))]));
      if (d == null) d = order.find((c) => !used[id].has(c)) ?? 0; const L = bondLen(a, A(k)); used[id].add(d); place(k, [p[0] + Math.cos(d * DEG) * L, p[1] + Math.sin(d * DEG) * L], (d + 180) % 360, id);
    }
  };
  place(root, [0, 0], null, null);
  const atoms = ids.map((id) => { const a = A(id); const u = used[id]; const freeDirs = DIRS.filter((d) => !u.has(d)); const lp = a.el === "H" ? 0 : lonePairsR(g, id); const dots = [];
    const radN = a.rad ?? 0; const slots = [...freeDirs]; for (let r = 0; r < radN; r += 1) { const d = id === root && dotDeg != null && slots.includes(dotDeg) ? dotDeg : slots[0]; if (d == null) break; dots.push(d); slots.splice(slots.indexOf(d), 1); }
    const lpDirs = []; for (let k = 0; k < lp && slots.length; k += 1) { lpDirs.push(slots.shift()); }
    return { id, el: a.el, x: pos[id][0], y: pos[id][1], lp: lpDirs, dots, charge: a.charge ?? 0, cDeg: (a.charge ?? 0) !== 0 ? 45 : undefined }; });
  const bonds = g.bonds.filter((b) => set.has(b.a) && set.has(b.b)).map((b) => ({ a: b.a, b: b.b, order: b.order, style: "plain" }));
  return { root, atoms, bonds };
}
/** Account of a drawn species (for the conservation checks): atoms by element, charge, bonding + lone + unpaired electrons. */
export function drawnAccount(items) {
  const el = {}; let charge = 0; let electrons = 0; let rad = 0;
  for (const d of items) { for (const a of d.atoms) { el[a.el] = (el[a.el] ?? 0) + 1; charge += a.charge; electrons += 2 * a.lp.length + (a.dots?.length ?? 0); rad += a.dots?.length ?? 0; } for (const b of d.bonds) electrons += 2 * b.order; }
  return { elements: el, charge, electrons, radicals: rad };
}
