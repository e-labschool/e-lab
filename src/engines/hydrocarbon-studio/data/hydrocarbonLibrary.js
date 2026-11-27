// The predefined molecular library (spec section 7).  Each entry is DATA: a heavy-atom structure spec (a SMILES subset, see
// lib/smiles.js).  Formulas, hydrogen counts, every representation, the identity key and the 3D geometry are all DERIVED from the
// graph built from `spec`; the only other facts stored here are the verified name, an optional common name and the category.
// `series` / `seriesIndex` mark straight-chain homologous series members (Previous / Next walks along them).
import { graphFromSpec } from "../lib/smiles.js";

export const CATEGORIES = Object.freeze([
  { id: "alkane", label: "Alkanes", general: "CₙH₂ₙ₊₂", generalPlain: "CnH2n+2", blurb: "Saturated, acyclic: only single bonds." },
  { id: "branched", label: "Branched alkanes", general: "CₙH₂ₙ₊₂", generalPlain: "CnH2n+2", blurb: "Saturated, acyclic, with side chains (structural isomers)." },
  { id: "alkene", label: "Alkenes", general: "CₙH₂ₙ", generalPlain: "CnH2n", blurb: "Acyclic, one C=C double bond." },
  { id: "alkyne", label: "Alkynes", general: "CₙH₂ₙ₋₂", generalPlain: "CnH2n-2", blurb: "Acyclic, one C≡C triple bond." },
  { id: "cycloalkane", label: "Cycloalkanes", general: "CₙH₂ₙ", generalPlain: "CnH2n", blurb: "Saturated, one ring of carbon atoms." },
  { id: "aromatic", label: "Aromatic hydrocarbons", general: null, generalPlain: null, blurb: "Benzene ring (structure and naming only)." },
]);
export const categoryById = (id) => CATEGORIES.find((c) => c.id === id) ?? null;

const alk = ["methane", "ethane", "propane", "butane", "pentane", "hexane", "heptane", "octane", "nonane", "decane"];
const M = (id, name, category, spec, extra = {}) => Object.freeze({ id, name, category, spec, ...extra });

const ENTRIES = [
  ...alk.map((n, i) => M(n, n[0].toUpperCase() + n.slice(1), "alkane", "C".repeat(i + 1), { series: "alkane", seriesIndex: i + 1 })),
  M("2-methylpropane", "2-Methylpropane", "branched", "CC(C)C", { common: "isobutane" }),
  M("2-methylbutane", "2-Methylbutane", "branched", "CC(C)CC", { common: "isopentane" }),
  M("2,2-dimethylpropane", "2,2-Dimethylpropane", "branched", "CC(C)(C)C", { common: "neopentane" }),
  M("2-methylpentane", "2-Methylpentane", "branched", "CC(C)CCC"),
  M("3-methylpentane", "3-Methylpentane", "branched", "CCC(C)CC"),
  M("2,2-dimethylbutane", "2,2-Dimethylbutane", "branched", "CC(C)(C)CC"),
  M("2,3-dimethylbutane", "2,3-Dimethylbutane", "branched", "CC(C)C(C)C"),
  M("3-ethylpentane", "3-Ethylpentane", "branched", "CCC(CC)CC"),
  M("2,2,3-trimethylbutane", "2,2,3-Trimethylbutane", "branched", "CC(C)(C)C(C)C"),

  M("ethene", "Ethene", "alkene", "C=C", { common: "ethylene", series: "alkene", seriesIndex: 2 }),
  M("propene", "Propene", "alkene", "C=CC", { common: "propylene", series: "alkene", seriesIndex: 3 }),
  M("but-1-ene", "But-1-ene", "alkene", "C=CCC", { series: "alkene", seriesIndex: 4 }),
  M("but-2-ene", "But-2-ene", "alkene", "CC=CC"),
  M("2-methylpropene", "2-Methylpropene", "alkene", "C=C(C)C", { common: "isobutylene" }),
  M("pent-1-ene", "Pent-1-ene", "alkene", "C=CCCC", { series: "alkene", seriesIndex: 5 }),
  M("pent-2-ene", "Pent-2-ene", "alkene", "CC=CCC"),
  M("2-methylbut-1-ene", "2-Methylbut-1-ene", "alkene", "C=C(C)CC"),
  M("3-methylbut-1-ene", "3-Methylbut-1-ene", "alkene", "C=CC(C)C"),
  M("2-methylbut-2-ene", "2-Methylbut-2-ene", "alkene", "CC=C(C)C"),
  M("hex-1-ene", "Hex-1-ene", "alkene", "C=CCCCC", { series: "alkene", seriesIndex: 6 }),
  M("hex-2-ene", "Hex-2-ene", "alkene", "CC=CCCC"),
  M("hex-3-ene", "Hex-3-ene", "alkene", "CCC=CCC"),

  M("ethyne", "Ethyne", "alkyne", "C#C", { common: "acetylene", series: "alkyne", seriesIndex: 2 }),
  M("propyne", "Propyne", "alkyne", "C#CC", { series: "alkyne", seriesIndex: 3 }),
  M("but-1-yne", "But-1-yne", "alkyne", "C#CCC", { series: "alkyne", seriesIndex: 4 }),
  M("but-2-yne", "But-2-yne", "alkyne", "CC#CC"),
  M("pent-1-yne", "Pent-1-yne", "alkyne", "C#CCCC", { series: "alkyne", seriesIndex: 5 }),
  M("pent-2-yne", "Pent-2-yne", "alkyne", "CC#CCC"),
  M("hex-1-yne", "Hex-1-yne", "alkyne", "C#CCCCC", { series: "alkyne", seriesIndex: 6 }),
  M("hex-2-yne", "Hex-2-yne", "alkyne", "CC#CCCC"),
  M("hex-3-yne", "Hex-3-yne", "alkyne", "CCC#CCC"),
  M("3-methylbut-1-yne", "3-Methylbut-1-yne", "alkyne", "C#CC(C)C"),

  M("cyclopropane", "Cyclopropane", "cycloalkane", "C1CC1"),
  M("cyclobutane", "Cyclobutane", "cycloalkane", "C1CCC1"),
  M("cyclopentane", "Cyclopentane", "cycloalkane", "C1CCCC1"),
  M("cyclohexane", "Cyclohexane", "cycloalkane", "C1CCCCC1"),
  M("methylcyclopentane", "Methylcyclopentane", "cycloalkane", "CC1CCCC1"),
  M("methylcyclohexane", "Methylcyclohexane", "cycloalkane", "CC1CCCCC1"),

  M("benzene", "Benzene", "aromatic", "c1ccccc1"),
  M("methylbenzene", "Methylbenzene", "aromatic", "Cc1ccccc1", { common: "toluene" }),
  M("ethylbenzene", "Ethylbenzene", "aromatic", "CCc1ccccc1"),
  M("1,2-dimethylbenzene", "1,2-Dimethylbenzene", "aromatic", "Cc1ccccc1C", { common: "o-xylene" }),
  M("1,3-dimethylbenzene", "1,3-Dimethylbenzene", "aromatic", "Cc1cccc(C)c1", { common: "m-xylene" }),
  M("1,4-dimethylbenzene", "1,4-Dimethylbenzene", "aromatic", "Cc1ccc(C)cc1", { common: "p-xylene" }),
];
export const LIBRARY = Object.freeze(ENTRIES);
export const LIBRARY_BY_ID = Object.freeze(Object.fromEntries(LIBRARY.map((m) => [m.id, m])));
export const libraryEntry = (id) => LIBRARY_BY_ID[id] ?? null;
export const libraryGraph = (id) => { const e = libraryEntry(id); return e ? graphFromSpec(e.spec) : null; };
/** Previous / next molecule: along the straight-chain homologous series when the molecule belongs to one, otherwise through its category. */
export function neighbourInList(id, dir) {
  const e = libraryEntry(id); if (!e) return null;
  const list = e.series ? LIBRARY.filter((m) => m.series === e.series) : LIBRARY.filter((m) => m.category === e.category);
  const i = list.findIndex((m) => m.id === id); const n = list.length; return list[(i + dir + n) % n];
}
export const seriesOf = (id) => { const e = libraryEntry(id); return e?.series ? LIBRARY.filter((m) => m.series === e.series) : null; };
