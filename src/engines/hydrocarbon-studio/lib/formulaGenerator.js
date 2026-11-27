// Formulas and counts, always computed from the graph (never stored).
import { massOf } from "./elements.js";
import { countElement } from "./molecularGraph.js";

const SUB = "₀₁₂₃₄₅₆₇₈₉";
export const subscript = (n) => String(n).split("").map((d) => SUB[+d] ?? d).join("");
export const gcd = (a, b) => (b ? gcd(b, a % b) : Math.abs(a));

export function atomCounts(g) { return { C: countElement(g, "C"), H: countElement(g, "H") }; }
/** Hill order for hydrocarbons: C then H. Returns text like "C4H10" with Unicode subscripts, and the parts for JSX. */
export function formulaParts({ C, H }) { const p = []; if (C) p.push({ el: "C", n: C }); if (H) p.push({ el: "H", n: H }); return p; }
export const formulaText = (counts) => formulaParts(counts).map((p) => p.el + (p.n > 1 ? subscript(p.n) : "")).join("");
export const formulaPlain = (counts) => formulaParts(counts).map((p) => p.el + (p.n > 1 ? p.n : "")).join("");
export function empiricalCounts({ C, H }) { const d = gcd(C, H) || 1; return { C: C / d, H: H / d }; }
export const molecularFormula = (g) => { const c = atomCounts(g); return { counts: c, text: formulaText(c), plain: formulaPlain(c), parts: formulaParts(c) }; };
export const empiricalFormula = (g) => { const c = empiricalCounts(atomCounts(g)); return { counts: c, text: formulaText(c), plain: formulaPlain(c), parts: formulaParts(c) }; };
/** Molar mass g/mol = 12.011 x + 1.008 y (hydrocarbons). */
export const molarMass = (g) => { const c = atomCounts(g); return c.C * massOf("C") + c.H * massOf("H"); };

/** Sigma / pi bond counts for supported NON-aromatic structures: every bonded pair is one sigma bond, each extra order is one pi bond.
 *  Aromatic bonds contribute their sigma bond only; their pi electrons are delocalised and are reported separately, never as
 *  "three localised double bonds". */
export function bondCounts(g) {
  let sigma = 0; let pi = 0; let aromaticBonds = 0; const aromaticAtoms = new Set();
  for (const b of g.bonds) { sigma += 1; if (b.aromatic) { aromaticBonds += 1; aromaticAtoms.add(b.a); aromaticAtoms.add(b.b); } else pi += b.order - 1; }
  const single = g.bonds.filter((b) => !b.aromatic && b.order === 1).length; const dbl = g.bonds.filter((b) => !b.aromatic && b.order === 2).length; const tri = g.bonds.filter((b) => !b.aromatic && b.order === 3).length;
  return { sigma, pi, aromaticBonds, delocalisedPiElectrons: aromaticAtoms.size, single, double: dbl, triple: tri, hasAromatic: aromaticBonds > 0,
    cc: g.bonds.filter((b) => g.atoms.find((a) => a.id === b.a).el === "C" && g.atoms.find((a) => a.id === b.b).el === "C").length,
    ch: g.bonds.filter((b) => (g.atoms.find((a) => a.id === b.a).el === "H") !== (g.atoms.find((a) => a.id === b.b).el === "H")).length };
}
