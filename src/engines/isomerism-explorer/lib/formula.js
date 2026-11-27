// Molecular formula, molar mass, atom counts: all DERIVED from the graph (never typed in).
import { massOf } from "./elements.js";
export const atomCounts = (g) => { const c = {}; for (const a of g.atoms) c[a.el] = (c[a.el] ?? 0) + 1; return c; };
/** Hill order: C, H, then the other elements alphabetically. */
export function formulaParts(g) { const c = atomCounts(g); const keys = Object.keys(c).sort((a, b) => (a === "C" ? -2 : a === "H" ? -1 : 0) - (b === "C" ? -2 : b === "H" ? -1 : 0) || a.localeCompare(b)); return keys.map((k) => [k, c[k]]); }
export const formulaText = (g) => formulaParts(g).map(([k, n]) => (n > 1 ? `${k}${n}` : k)).join("");
const SUB = "₀₁₂₃₄₅₆₇₈₉";
export const subscript = (n) => String(n).split("").map((d) => SUB[Number(d)]).join("");
export const formulaUnicode = (g) => formulaParts(g).map(([k, n]) => (n > 1 ? `${k}${subscript(n)}` : k)).join("");
export const molarMass = (g) => g.atoms.reduce((s, a) => s + massOf(a.el), 0);
/** Unicode formula for a formula string like "C4H10". */
export const prettyFormula = (f) => f.replace(/(\d+)/g, (m) => subscript(m));
