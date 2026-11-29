// CURATED REACTION EXAMPLES: alkane substrates (acyclic, validated by the tests: atom counts, names, hydrogen environments) x two halogens.
// Cyclic alkanes (cyclohexane) are deliberately NOT offered: the pathway engine turns acyclic substituent groups rigidly and a ring has no such groups.
import { HALOGENS } from "./chemdata.js";
export const SUBSTRATES = Object.freeze([
  { id: "methane", smiles: "C", label: "Methane", formula: "CH₄", cond: "CH₄" },
  { id: "ethane", smiles: "CC", label: "Ethane", formula: "C₂H₆", cond: "CH₃CH₃" },
  { id: "propane", smiles: "CCC", label: "Propane", formula: "C₃H₈", cond: "CH₃CH₂CH₃" },
  { id: "butane", smiles: "CCCC", label: "Butane", formula: "C₄H₁₀", cond: "CH₃CH₂CH₂CH₃" },
  { id: "isobutane", smiles: "CC(C)C", label: "2-Methylpropane", formula: "C₄H₁₀", cond: "(CH₃)₃CH" },
  { id: "pentane", smiles: "CCCCC", label: "Pentane", formula: "C₅H₁₂", cond: "CH₃CH₂CH₂CH₂CH₃" },
]);
export const getSubstrate = (id) => SUBSTRATES.find((s) => s.id === id) ?? SUBSTRATES[0];
/** The methane substitution series, for one halogen: CH4 -> CH3X -> CH2X2 -> CHX3 -> CX4 (SMILES + names are checked by the tests). */
export const SERIES = (X) => [
  { n: 0, smiles: "C", name: "methane", formula: "CH₄" },
  { n: 1, smiles: `${X}C`, name: `${HALOGENS[X].prefix}methane`, formula: `CH₃${X}` },
  { n: 2, smiles: `${X}C${X}`, name: `di${HALOGENS[X].prefix}methane`, formula: `CH₂${X}₂` },
  { n: 3, smiles: `${X}C(${X})${X}`, name: `tri${HALOGENS[X].prefix}methane`, formula: `CH${X}₃` },
  { n: 4, smiles: `${X}C(${X})(${X})${X}`, name: `tetra${HALOGENS[X].prefix}methane`, formula: `C${X}₄` },
];
export const exampleLabel = (sub, X) => `${getSubstrate(sub).label} + ${HALOGENS[X].name}`;
export const DEFAULT_EXAMPLE = { substrate: "methane", halogen: "Cl" };
