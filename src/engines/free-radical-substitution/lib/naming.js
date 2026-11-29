// NAMES of the species met in radical substitution (derived from the graph, never typed in per example).
//  * acyclic alkanes: Hydrocarbon Studio's nomenclature engine;
//  * halogenoalkanes (halogen prefixes on an acyclic alkane skeleton, unbranched alkyl branches): the namer below (principal chain = longest, then most
//    substituents, then lowest locants, then alphabetical order, IUPAC prefix rules);  anything it cannot name returns null (a name is never invented);
//  * alkyl radicals: the corresponding "...yl radical" with the free valence on the chain (propyl, propan-2-yl, 2-methylpropan-2-yl ...).
import { nameMolecule, ROOTS, MULT } from "../../hydrocarbon-studio/lib/nomenclatureEngine.js";
import { neighbours } from "../../hydrocarbon-studio/lib/molecularGraph.js";

const PREFIX = { Cl: "chloro", Br: "bromo", F: "fluoro", I: "iodo" };
const cmp = (a, b) => { for (let i = 0; i < Math.max(a.length, b.length); i += 1) { const x = a[i] ?? Infinity; const y = b[i] ?? Infinity; if (x !== y) return x - y; } return 0; };
const carbonsOf = (g) => g.atoms.filter((a) => a.el === "C").map((a) => a.id);
const isAlkane = (g) => g.atoms.every((a) => a.el === "C" || a.el === "H") && !g.atoms.some((a) => (a.rad ?? 0) || (a.charge ?? 0));

function allPaths(g, cset) {
  const adj = new Map([...cset].map((c) => [c, neighbours(g, c).map((n) => n.other).filter((o) => cset.has(o))])); const out = [];
  const walk = (path) => { out.push([...path]); const last = path[path.length - 1]; for (const n of adj.get(last)) if (!path.includes(n)) { path.push(n); walk(path); path.pop(); } };
  for (const c of cset) walk([c]); return out;
}
function branchName(g, root, from, cset) { // unbranched, halogen-free alkyl branch only
  let n = 0; let prev = from; let cur = root;
  for (;;) { n += 1; const next = neighbours(g, cur).map((x) => x.other).filter((o) => o !== prev); const heavy = next.filter((o) => g.atoms.find((a) => a.id === o).el !== "H"); if (heavy.length === 0) return `${ROOTS[n]}yl`; if (heavy.length > 1 || !cset.has(heavy[0])) return null; prev = cur; cur = heavy[0]; }
}
/** Name of a neutral halogenoalkane graph, or of an alkyl radical when `free` (the radical carbon id) is given.  null when unsupported. */
export function nameHalo(g, free = null) {
  const cset = new Set(carbonsOf(g)); if (!cset.size) return null; let best = null;
  const isEl = (id) => g.atoms.find((a) => a.id === id).el;
  for (const p0 of allPaths(g, cset)) for (const path of p0.length === 1 ? [p0] : [p0, [...p0].reverse()]) {
    if (free && !path.includes(free)) continue;
    const subs = []; let ok = true;
    path.forEach((c, i) => { for (const n of neighbours(g, c)) { if (path.includes(n.other)) continue; const el = isEl(n.other); if (el === "H") continue; if (PREFIX[el]) subs.push({ loc: i + 1, name: PREFIX[el] }); else if (el === "C") { const nm = branchName(g, n.other, c, cset); if (!nm) ok = false; else subs.push({ loc: i + 1, name: nm }); } else ok = false; } });
    if (!ok) continue;
    const freeLoc = free ? path.indexOf(free) + 1 : 0; const alpha = [...subs].sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : a.loc - b.loc)).map((s) => s.loc);
    const key = [-path.length, -subs.length, freeLoc, ...subs.map((s) => s.loc).sort((a, b) => a - b), -1, ...alpha];
    if (!best || cmp(key, best.key) < 0) best = { key, path, subs, freeLoc };
  }
  if (!best) return null;
  const n = best.path.length; const groups = new Map(); for (const s of best.subs) { if (!groups.has(s.name)) groups.set(s.name, []); groups.get(s.name).push(s.loc); }
  const showLoc = n > 1 && !(n === 2 && best.subs.length === 1 && !free) && !(free && n === 2 && best.subs.length === 0);
  const prefix = [...groups.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([nm, locs]) => { locs.sort((x, y) => x - y); const mult = MULT[locs.length] ?? ""; return `${showLoc || (n > 1 && locs.length > 1) ? `${locs.join(",")}-` : ""}${mult}${nm}`; }).join("-");
  const stem = ROOTS[n];
  if (free) { const tail = best.freeLoc === 1 || n === 1 ? `${stem}yl` : `${stem}an-${best.freeLoc}-yl`; return `${prefix}${tail}`; }
  return `${prefix}${stem}ane`;
}
/** Name of a species graph (a connected component): { name, kind } or { name: null }. */
export function nameSpecies(g) {
  const radC = g.atoms.filter((a) => a.el === "C" && (a.rad ?? 0) > 0); const hetero = g.atoms.some((a) => a.el !== "C" && a.el !== "H" && !PREFIX[a.el]);
  if (hetero) return null; const q = g.atoms.reduce((s, a) => s + (a.charge ?? 0), 0); if (q !== 0) return null;
  if (radC.length > 1) return null;
  if (radC.length === 1) { const n = nameHalo(g, radC[0].id); return n ? `${n} radical` : null; }
  if (g.atoms.some((a) => (a.rad ?? 0) > 0)) return null;
  if (isAlkane(g)) { const r = nameMolecule(g); return r.supported ? r.name : null; }
  return nameHalo(g);
}
export { isAlkane };
