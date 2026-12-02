// Element table of the Isomerism Explorer.  The molecular GRAPH format (atoms / bonds / neighbours ...) is the one of
// Hydrocarbon Studio (src/engines/hydrocarbon-studio/lib/molecularGraph.js); only the element data is extended here
// (hydrocarbon's table has C and H only).  Pure data: no React, no three.
export const ELEMENTS = Object.freeze({
  H: { symbol: "H", z: 1, valence: 1, mass: 1.008, name: "hydrogen" },
  C: { symbol: "C", z: 6, valence: 4, mass: 12.011, name: "carbon" },
  N: { symbol: "N", z: 7, valence: 3, mass: 14.007, name: "nitrogen" },
  O: { symbol: "O", z: 8, valence: 2, mass: 15.999, name: "oxygen" },
  F: { symbol: "F", z: 9, valence: 1, mass: 18.998, name: "fluorine" },
  Cl: { symbol: "Cl", z: 17, valence: 1, mass: 35.45, name: "chlorine" },
  Br: { symbol: "Br", z: 35, valence: 1, mass: 79.904, name: "bromine" },
  I: { symbol: "I", z: 53, valence: 1, mass: 126.904, name: "iodine" },
});
export const valenceOf = (el) => ELEMENTS[el]?.valence ?? 0;
export const atomicNumber = (el) => ELEMENTS[el]?.z ?? 0;
export const massOf = (el) => ELEMENTS[el]?.mass ?? 0;
/** Typical single-bond lengths in angstrom (educational values from standard tables: C-C 1.54, C=C 1.34, C#C 1.20, C-H 1.09, C-O 1.43, C=O 1.21, C-N 1.47, O-H 0.96, N-H 1.01, C-F 1.35, C-Cl 1.77, C-Br 1.94, C-I 2.14). */
const SINGLE = { "C-C": 1.54, "C-H": 1.09, "C-O": 1.43, "C-N": 1.47, "O-H": 0.96, "N-H": 1.01, "C-F": 1.35, "C-Cl": 1.77, "C-Br": 1.94, "C-I": 2.14, "O-O": 1.47, "N-O": 1.40, "N-N": 1.45 };
export function bondLengthFor(elA, elB, order = 1, ctx = {}) {
  const k = [elA, elB].sort((a, b) => (a === "H") - (b === "H") || a.localeCompare(b)).join("-");
  const k2 = [elA, elB].sort().join("-");
  if (order === 3 && k2 === "C-C") return 1.20; if (order === 3 && k2 === "C-N") return 1.16;
  if (order === 2) { if (k2 === "C-C") return 1.34; if (k2 === "C-O") return 1.21; if (k2 === "C-N") return 1.28; }
  if (ctx.sp2 && k2 === "C-C") return 1.50; if (ctx.sp2 && k2 === "C-O") return 1.36; if (ctx.sp2 && k2 === "C-N") return 1.36;
  if (ctx.sp && k2 === "C-C") return 1.46;
  return SINGLE[k] ?? SINGLE[k2] ?? SINGLE[[elB, elA].join("-")] ?? 1.5;
}
