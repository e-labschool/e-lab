// A tiny structure-spec parser used for the predefined library and the tests: a SMILES SUBSET (C, c, =, #, branches, ring digits).
// It produces the HEAVY-atom graph only; hydrogens are then added from valency (fillHydrogens).  Aromatic (lower-case c) atoms
// joined to each other get aromatic bonds (order 1.5).  Not a general SMILES reader: it exists so library structures are written
// as data, not as formulas, and every formula / representation is derived from the resulting graph.
import { addAtom, addBond, emptyGraph } from "./molecularGraph.js";
import { fillHydrogens } from "./hydrogenCalculator.js";

export function parseHeavy(spec) {
  let g = emptyGraph(); const aromatic = new Map(); const stack = []; const rings = new Map(); let prev = null; let order = null;
  const link = (a, b, o, ringAromatic = false) => {
    const arom = (aromatic.get(a) && aromatic.get(b) && (o == null || o === 1)) || ringAromatic;
    g = addBond(g, a, b, arom ? 1 : (o ?? 1), !!arom).graph;
  };
  for (const ch of spec) {
    if (ch === "C" || ch === "c") { const r = addAtom(g, "C"); g = r.graph; aromatic.set(r.id, ch === "c"); if (prev) link(prev, r.id, order); prev = r.id; order = null; }
    else if (ch === "=") order = 2; else if (ch === "#") order = 3; else if (ch === "-") order = 1;
    else if (ch === "(") stack.push(prev); else if (ch === ")") prev = stack.pop();
    else if (/[1-9]/.test(ch)) { if (rings.has(ch)) { const o = rings.get(ch); link(o.atom, prev, o.order ?? order); rings.delete(ch); order = null; } else { rings.set(ch, { atom: prev, order }); order = null; } }
    else throw new Error(`parseHeavy: unsupported character "${ch}" in ${spec}`);
  }
  if (rings.size) throw new Error(`parseHeavy: unclosed ring in ${spec}`);
  return g;
}
/** Heavy-atom spec -> complete hydrocarbon graph (hydrogens added from valency). */
export const graphFromSpec = (spec) => fillHydrogens(parseHeavy(spec)).graph;
