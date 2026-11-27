// A SMILES reader for the Isomerism Explorer's curated library and tests.  Supported: organic-subset atoms (C N O F Cl Br I),
// bracket atoms with chirality and hydrogen count ([C@H], [C@@H], [C@], [CH3]), bonds - = # / \, branches, single-digit ring closures.
// Output: the explicit-hydrogen molecular GRAPH (hydrocarbon-studio molecularGraph format) plus the STEREO TAGS that were written:
//   tetra[atomId] = { sign: "@" | "@@", order: [neighbour ids in SMILES order] }   ("@": looking from the first neighbour the rest run anticlockwise)
//   dbl[bondId]   = { a, b, sides: { substituentAtomId: +1 | -1 } }                 (same sign at both ends = same side = cis)
// A structure with no tags is a constitution only (geometry then picks a default).  Not a general SMILES reader (no aromatic lower case,
// charges, isotopes, % rings): the library writes Kekule forms.
import { addAtom, addBond, emptyGraph, bondOrderSum } from "../../hydrocarbon-studio/lib/molecularGraph.js";
import { valenceOf } from "./elements.js";

export function parseSmiles(src) {
  let g = emptyGraph(); const ord = new Map(); const tetra = {}; const dirs = []; const stack = []; const rings = new Map(); const implicit = [];
  let prev = null; let bondOrder = null; let bondDir = null;
  const push = (id, v) => { if (!ord.has(id)) ord.set(id, []); ord.get(id).push(v); };
  const bond = (a, b, o, dir) => { const r = addBond(g, a, b, o ?? 1); g = r.graph; if (dir) dirs.push({ from: a, to: b, dir }); };
  const atom = (el, info = {}) => {
    const r = addAtom(g, el); g = r.graph; const id = r.id; ord.set(id, []);
    if (prev) { bond(prev, id, bondOrder, bondDir); push(id, prev); push(prev, id); }
    for (let k = 0; k < (info.h ?? 0); k += 1) { const h = addAtom(g, "H"); g = h.graph; bond(id, h.id, 1); ord.set(h.id, [id]); push(id, h.id); }
    if (info.chiral) tetra[id] = { sign: info.chiral };
    if (!info.bracket) implicit.push(id);
    prev = id; bondOrder = null; bondDir = null; return id;
  };
  for (let i = 0; i < src.length; i += 1) {
    const ch = src[i];
    if (ch === "[") {
      const j = src.indexOf("]", i); const m = /^([A-Z][a-z]?)(@@?)?(?:H(\d?))?$/.exec(src.slice(i + 1, j)); if (!m) throw new Error(`smiles: bad bracket atom ${src.slice(i, j + 1)}`);
      atom(m[1], { bracket: true, chiral: m[2] || null, h: m[3] === undefined && !/H/.test(src.slice(i + 1, j)) ? 0 : (m[3] === "" ? 1 : Number(m[3])) }); i = j;
    } else if (ch === "C" && src[i + 1] === "l") { atom("Cl"); i += 1; } else if (ch === "B" && src[i + 1] === "r") { atom("Br"); i += 1; }
    else if ("CNOFI".includes(ch)) atom(ch);
    else if (ch === "=") bondOrder = 2; else if (ch === "#") bondOrder = 3; else if (ch === "-") bondOrder = 1; else if (ch === "/" || ch === "\\") bondDir = ch;
    else if (ch === "(") stack.push(prev); else if (ch === ")") prev = stack.pop();
    else if (/[1-9]/.test(ch)) {
      if (rings.has(ch)) { const o = rings.get(ch); bond(o.atom, prev, bondOrder ?? o.order, null); ord.get(o.atom)[o.idx] = prev; push(prev, o.atom); rings.delete(ch); }
      else { rings.set(ch, { atom: prev, idx: ord.get(prev).length, order: bondOrder }); push(prev, null); }
      bondOrder = null;
    } else throw new Error(`smiles: unsupported character "${ch}" in ${src}`);
  }
  if (rings.size) throw new Error(`smiles: unclosed ring in ${src}`);
  for (const id of implicit) { const need = valenceOf(g.atoms.find((a) => a.id === id).el) - bondOrderSum(g, id); for (let k = 0; k < need; k += 1) { const h = addAtom(g, "H"); g = h.graph; g = addBond(g, id, h.id, 1).graph; } }
  for (const id of Object.keys(tetra)) tetra[id].order = ord.get(id);
  const dbl = {};
  for (const b of g.bonds) if (b.order === 2) {
    const sides = {}; let any = false;
    for (const end of [b.a, b.b]) { const other = end === b.a ? b.b : b.a;
      for (const r of dirs) { if (r.to === end && r.from !== other) { sides[r.from] = r.dir === "/" ? -1 : 1; any = true; } else if (r.from === end && r.to !== other) { sides[r.to] = r.dir === "/" ? 1 : -1; any = true; } } }
    if (any) dbl[b.id] = { a: b.a, b: b.b, sides };
  }
  return { graph: g, tetra, dbl };
}
