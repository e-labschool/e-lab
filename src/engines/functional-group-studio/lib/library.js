// THE CURATED LIBRARY: 16 classes, each a SMILES generator (parameters = chain length, position ...) whose molecules are built into graphs and then NAMED, FORMULATED and
// RECOGNISED by the engines -- nothing about a molecule (name, formula, group) is stored here.  Default examples follow the owner's brief.
import { parseSmiles } from "./mol.js";

const C = (n) => "C".repeat(Math.max(0, n));
const sub = "ₙ₊₂₃₁₀₉₈₇₆₅₄"; void sub;
/** controls: stepper { id, label, min, max } (max may depend on params), choice { id, label, options }.  smiles(params) must be chemically valid for every parameter inside the limits. */
export const CLASSES = [
  { id: "alkanes", label: "Alkanes", feature: "C–C and C–H single bonds", types: [], defaults: { n: 3 },
    controls: [{ id: "n", label: "Carbons", min: 1, max: 8 }], smiles: ({ n }) => C(n), formula: "CₙH₂ₙ₊₂", formulaFor: (n) => ({ C: n, H: 2 * n + 2 }), formulaNote: "for acyclic saturated hydrocarbons (alkanes); not for cycloalkanes",
    note: "Alkanes have no characteristic functional group like –OH or C=O: they are made only of C–C and C–H single bonds, and the homologous series is the classification. Nothing is highlighted on purpose.", ending: "-ane", related: ["CC(C)C", "CCCC", "C1CCCCC1"] },
  { id: "alkenes", label: "Alkenes", feature: "C=C", types: ["alkene"], defaults: { n: 2, pos: 1 }, controls: [{ id: "n", label: "Carbons", min: 2, max: 8 }, { id: "pos", label: "C=C starts at carbon", min: 1, maxOf: (p) => Math.floor(p.n / 2) }],
    smiles: ({ n, pos }) => `${C(pos - 1)}C=C${C(n - pos - 1)}`, formula: "CₙH₂ₙ", formulaNote: "for acyclic molecules with ONE C=C and no other unsaturation or rings", formulaFor: (n) => ({ C: n, H: 2 * n }), ending: "-ene", related: ["CC=CC", "CC(C)=C", "C=CC"] },
  { id: "alkynes", label: "Alkynes", feature: "C≡C", types: ["alkyne"], defaults: { n: 2, pos: 1 }, controls: [{ id: "n", label: "Carbons", min: 2, max: 8 }, { id: "pos", label: "C≡C starts at carbon", min: 1, maxOf: (p) => Math.floor(p.n / 2) }],
    smiles: ({ n, pos }) => `${C(pos - 1)}C#C${C(n - pos - 1)}`, formula: "CₙH₂ₙ₋₂", formulaNote: "for acyclic molecules with ONE C≡C and no other unsaturation or rings", formulaFor: (n) => ({ C: n, H: 2 * n - 2 }), ending: "-yne", related: ["CC#CC", "C#CC"] },
  { id: "halogenoalkanes", label: "Halogenoalkanes", feature: "C–X", types: ["halogenoalkane"], defaults: { n: 2, pos: 1, x: "Cl" }, controls: [{ id: "n", label: "Carbons", min: 1, max: 8 }, { id: "pos", label: "Halogen on carbon", min: 1, maxOf: (p) => Math.ceil(p.n / 2) }, { id: "x", label: "Halogen", options: ["F", "Cl", "Br", "I"] }],
    smiles: ({ n, pos, x }) => (n === 1 ? `C${x}` : `${C(pos - 1)}C(${x})${C(n - pos)}`), formula: "CₙH₂ₙ₊₁X", formulaNote: "for acyclic saturated molecules with ONE halogen atom X", formulaFor: (n) => ({ C: n, H: 2 * n + 1, X: 1 }), prefix: "fluoro- / chloro- / bromo- / iodo-", related: ["CC(Br)C", "CC(C)(C)Br"] },
  { id: "alcohols", label: "Alcohols", feature: "–OH on a saturated carbon", types: ["alcohol"], defaults: { n: 2, pos: 1 }, controls: [{ id: "n", label: "Carbons", min: 1, max: 8 }, { id: "pos", label: "–OH on carbon", min: 1, maxOf: (p) => Math.ceil(p.n / 2) }],
    smiles: ({ n, pos }) => (n === 1 ? "CO" : `${C(pos - 1)}C(O)${C(n - pos)}`), formula: "CₙH₂ₙ₊₂O", formulaNote: "for acyclic saturated monohydric alcohols (one –OH, no rings, no other functional group)", formulaFor: (n) => ({ C: n, H: 2 * n + 2, O: 1 }), ending: "-ol", prefix: "hydroxy-", related: ["CC(C)O", "CC(C)(C)O", "OCCO"] },
  { id: "aldehydes", label: "Aldehydes", feature: "–CHO", types: ["aldehyde"], defaults: { n: 2 }, controls: [{ id: "n", label: "Carbons", min: 1, max: 8 }], smiles: ({ n }) => (n === 1 ? "C=O" : `${C(n - 1)}C=O`),
    formula: "CₙH₂ₙO", formulaNote: "for acyclic saturated molecules with ONE carbonyl group (aldehydes and ketones share it, so it does not tell them apart)", formulaFor: (n) => ({ C: n, H: 2 * n, O: 1 }), ending: "-al", carbonCount: true, related: ["CC(C)C=O", "O=CC=O"] },
  { id: "ketones", label: "Ketones", feature: ">C=O", types: ["ketone"], defaults: { n: 3, pos: 2 }, controls: [{ id: "n", label: "Carbons", min: 3, max: 8 }, { id: "pos", label: ">C=O on carbon", min: 2, maxOf: (p) => Math.floor((p.n + 1) / 2) }],
    smiles: ({ n, pos }) => `${C(pos - 1)}C(=O)${C(n - pos)}`, formula: "CₙH₂ₙO", formulaNote: "for acyclic saturated molecules with ONE carbonyl group (aldehydes and ketones share it)", formulaFor: (n) => ({ C: n, H: 2 * n, O: 1 }), ending: "-one", related: ["CC(=O)CC", "O=C1CCCCC1"] },
  { id: "acids", label: "Carboxylic acids", feature: "–COOH", types: ["carboxylic acid"], defaults: { n: 2 }, controls: [{ id: "n", label: "Carbons", min: 1, max: 8 }], smiles: ({ n }) => (n === 1 ? "OC=O" : `${C(n - 1)}C(=O)O`),
    formula: "CₙH₂ₙO₂", formulaNote: "for acyclic saturated monocarboxylic acids (one –COOH)", formulaFor: (n) => ({ C: n, H: 2 * n, O: 2 }), ending: "-oic acid", carbonCount: true, related: ["OC=O", "CC(C)C(=O)O", "OC(=O)C(=O)O"] },
  { id: "ethers", label: "Ethers", feature: "C–O–C ether linkage", types: ["ether"], defaults: { a: 1, b: 1 }, controls: [{ id: "a", label: "Carbons on one side", min: 1, max: 5 }, { id: "b", label: "Carbons on the other side", min: 1, max: 5 }], smiles: ({ a, b }) => `${C(a)}O${C(b)}`,
    formula: "CₙH₂ₙ₊₂O", formulaNote: "for acyclic saturated molecules with ONE ether oxygen and no other group (an alcohol with the same formula is a different class)", formulaFor: (n) => ({ C: n, H: 2 * n + 2, O: 1 }), prefix: "alkoxy- (e.g. methoxy-)", related: ["COCC", "CCOCC"] },
  { id: "esters", label: "Esters", feature: "–C(=O)–O–", types: ["ester"], defaults: { a: 2, b: 2 }, controls: [{ id: "a", label: "Carbons from the acid", min: 1, max: 5 }, { id: "b", label: "Carbons from the alcohol", min: 1, max: 5 }], smiles: ({ a, b }) => `${C(a - 1)}C(=O)O${C(b)}`,
    formula: "CₙH₂ₙO₂", formulaNote: "for acyclic saturated molecules with ONE ester group (a carboxylic acid with the same formula is a different class)", formulaFor: (n) => ({ C: n, H: 2 * n, O: 2 }), ending: "alkyl -oate", related: ["COC=O", "CCC(=O)OC", "CC(=O)OC(C)C"] },
  { id: "amines", label: "Amines", feature: "Amino functionality", types: ["amine"], defaults: { n: 2, pos: 1 }, controls: [{ id: "n", label: "Carbons", min: 1, max: 8 }, { id: "pos", label: "–NH₂ on carbon", min: 1, maxOf: (p) => Math.ceil(p.n / 2) }],
    smiles: ({ n, pos }) => (n === 1 ? "CN" : `${C(pos - 1)}C(N)${C(n - pos)}`), formula: "CₙH₂ₙ₊₃N", formulaNote: "for acyclic saturated PRIMARY amines (one –NH₂)", formulaFor: (n) => ({ C: n, H: 2 * n + 3, N: 1 }), ending: "-amine", prefix: "amino-", related: ["CNC", "CN(C)C", "CC(N)C"] },
  { id: "amides", label: "Amides", feature: "–C(=O)–N–", types: ["amide"], defaults: { n: 2 }, controls: [{ id: "n", label: "Carbons", min: 1, max: 8 }], smiles: ({ n }) => (n === 1 ? "NC=O" : `${C(n - 1)}C(N)=O`),
    formula: "CₙH₂ₙ₊₁NO", formulaNote: "for acyclic saturated PRIMARY amides (–CONH₂)", formulaFor: (n) => ({ C: n, H: 2 * n + 1, N: 1, O: 1 }), ending: "-amide", carbonCount: true, related: ["CC(=O)NC", "CC(=O)N(C)C", "NC=O"] },
  { id: "nitriles", label: "Nitriles", feature: "–C≡N", types: ["nitrile"], defaults: { n: 2 }, controls: [{ id: "n", label: "Carbons", min: 2, max: 8 }], smiles: ({ n }) => `${C(n - 1)}C#N`,
    formula: "CₙH₂ₙ₋₁N", formulaNote: "for acyclic saturated nitriles with ONE –C≡N (n counts the nitrile carbon)", formulaFor: (n) => ({ C: n, H: 2 * n - 1, N: 1 }), ending: "-nitrile", carbonCount: true, related: ["CCC#N", "N#CC#N"] },
  { id: "phenols", label: "Phenols", feature: "–OH directly on an aromatic ring", types: ["phenol"], defaults: {}, controls: [], smiles: () => "Oc1ccccc1",
    formula: null, formulaNote: "no single general formula is used for phenols: the –OH is on an aromatic ring (phenol itself is C₆H₅OH)", ending: "-ol (phenol)", prefix: "hydroxy-", related: ["Cc1ccccc1O", "Oc1ccc(Cl)cc1", "OC1CCCCC1"] },
  { id: "acyl-chlorides", label: "Acyl chlorides", feature: "–C(=O)Cl", types: ["acyl chloride"], defaults: { n: 2 }, controls: [{ id: "n", label: "Carbons", min: 2, max: 8 }], smiles: ({ n }) => `${C(n - 1)}C(=O)Cl`,
    formula: "CₙH₂ₙ₋₁ClO", formulaNote: "for acyclic saturated acyl chlorides (one –COCl)", formulaFor: (n) => ({ C: n, H: 2 * n - 1, Cl: 1, O: 1 }), ending: "-oyl chloride", carbonCount: true, related: ["CCC(=O)Cl", "CC(C)C(=O)Cl"] },
  { id: "arenes", label: "Aromatic hydrocarbons", feature: "Aromatic ring system", types: ["aromatic ring"], defaults: {}, controls: [], smiles: () => "c1ccccc1",
    formula: null, formulaNote: "no single general formula is used here (benzene is C₆H₆). Not every aromatic compound contains a phenyl substituent: benzene itself is the parent ring.", ending: "benzene (the ring is the parent)", related: ["Cc1ccccc1", "Cc1ccccc1C", "CCc1ccccc1"] },
];
export const classById = (id) => CLASSES.find((c) => c.id === id) ?? null;
export const classIndex = (id) => CLASSES.findIndex((c) => c.id === id);
/** Largest allowed value of a control for the given parameters. */
export const controlMax = (c, params) => (c.maxOf ? c.maxOf(params) : c.max);
/** Parameters clamped into their legal ranges (a position never exceeds what the chain length allows). */
export function clampParams(cls, params) {
  const p = { ...cls.defaults, ...params };
  for (const c of cls.controls) { if (c.options) { if (!c.options.includes(p[c.id])) p[c.id] = cls.defaults[c.id]; continue; } p[c.id] = Math.max(c.min, Math.min(controlMax(c, p), Math.round(p[c.id]))); }
  return p;
}
export const smilesFor = (cls, params) => cls.smiles(clampParams(cls, params));
export const graphFor = (cls, params) => parseSmiles(smilesFor(cls, params));
/** Is the CH2 step possible (carbon count)?  step = +1 / -1 on the first stepper whose id is "n" (or the only stepper). */
export function canStep(cls, params, id, d) {
  const c = cls.controls.find((x) => x.id === id); if (!c || c.options) return false; const p = clampParams(cls, params); const v = p[id] + d; return v >= c.min && v <= controlMax(c, p);
}
export function step(cls, params, id, d) { const p = clampParams(cls, params); if (!canStep(cls, p, id, d)) return p; return clampParams(cls, { ...p, [id]: p[id] + d }); }

/** The five comparison pairs of the brief.  Facts (same formula? same molecule?) are derived from the graphs, not stated here. */
export const COMPARES = [
  { id: "alcohol-ether", label: "Alcohol vs ether", a: "CCO", b: "COC", why: "Both have the same atoms but different connectivity: the ether has no O–H bond; its oxygen sits between two carbons." },
  { id: "aldehyde-ketone", label: "Aldehyde vs ketone", a: "CCC=O", b: "CC(C)=O", why: "The aldehyde carbonyl carbon is bonded to a hydrogen (it ends the chain); the ketone carbonyl carbon is bonded to two carbons." },
  { id: "acid-ester", label: "Acid vs ester", a: "CC(=O)O", b: "COC=O", why: "The acid has an O–H bond on the carbonyl carbon; in the ester that oxygen is bonded to a second carbon instead." },
  { id: "alcohol-phenol", label: "Alcohol vs phenol", a: "OC1CCCCC1", b: "Oc1ccccc1", why: "In the alcohol the –OH is on a saturated carbon; in the phenol it is bonded directly to an aromatic ring carbon." },
  { id: "amine-amide", label: "Amine vs amide", a: "CCN", b: "CC(N)=O", why: "In the amide the nitrogen is bonded to a carbonyl carbon (C=O); in the amine it is bonded only to carbon and hydrogen." },
];
/** Extra multifunctional examples (Build panel chips) of the brief, section 21. */
export const MULTI = [
  { label: "Ethane-1,2-diol", smiles: "OCCO" }, { label: "Propane-1,2,3-triol", smiles: "OCC(O)CO" }, { label: "2-Hydroxypropanoic acid", smiles: "CC(O)C(=O)O" }, { label: "2-Aminoethanoic acid", smiles: "NCC(=O)O" },
  { label: "Butanedioic acid", smiles: "OC(=O)CCC(=O)O" }, { label: "Hexane-1,6-diamine", smiles: "NCCCCCCN" }, { label: "2-Chloroethanol", smiles: "ClCCO" }, { label: "2-Aminoethanol", smiles: "NCCO" }, { label: "4-Hydroxybutan-2-one", smiles: "CC(=O)CCO" },
];
/** Skeletons offered in the Build tray (starting molecules). */
export const SKELETONS = [
  { id: "methane", label: "Methane", smiles: "C" }, { id: "ethane", label: "Ethane", smiles: "CC" }, { id: "propane", label: "Propane", smiles: "CCC" }, { id: "butane", label: "Butane", smiles: "CCCC" },
  { id: "methylpropane", label: "2-Methylpropane", smiles: "CC(C)C" }, { id: "pentane", label: "Pentane", smiles: "CCCCC" }, { id: "cyclohexane", label: "Cyclohexane", smiles: "C1CCCCC1" }, { id: "benzene", label: "Benzene", smiles: "c1ccccc1" },
];
