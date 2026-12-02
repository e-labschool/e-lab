// The curated library: canonical keys of every monomer (so a reconstructed structure is NAMED by comparison with a validated structure, never guessed) and the polymers of the
// Repeating Unit Explorer.  Every polymer here is built by the same code as the interactive builders (buildChain / buildPolymer), so the diagrams, the 3D models and the tests agree.
import { parse } from "./chem.js";
import { ADDITION, buildChain } from "./addition.js";
import { CONDENSATION, CONDENSATION_POLYMERS, buildPolymer } from "./condensation.js";
import { registerLibraryKey, analyseChain } from "./repeat.js";

let done = false;
export function ensureLibrary() { if (done) return; done = true; for (const m of ADDITION) registerLibraryKey(m.name, parse(m.smiles)); for (const m of CONDENSATION) registerLibraryKey(m.name, parse(m.smiles)); }
ensureLibrary();

/** Polymers of the Repeating Unit Explorer.  conv = backbone positions of the conventional (monomer-derived) unit; phase = where that unit conventionally starts (interior index). */
export const EXPLORER = [
  { id: "polyethene", kind: "addition", mon: "ethene", name: "Polyethene", level: "foundation", conv: 2, phase: 0, monomers: ["Ethene"], unit: "[–CH₂–CH₂–]ₙ", smallest: "–CH₂–" },
  { id: "polypropene", kind: "addition", mon: "propene", name: "Polypropene", level: "foundation", conv: 2, phase: 0, monomers: ["Propene"], unit: "[–CH₂–CH(CH₃)–]ₙ" },
  { id: "pvc", kind: "addition", mon: "chloroethene", name: "Polyvinyl chloride (PVC)", level: "foundation", conv: 2, phase: 0, monomers: ["Chloroethene"], unit: "[–CH₂–CHCl–]ₙ" },
  { id: "ptfe", kind: "addition", mon: "tetrafluoroethene", name: "Polytetrafluoroethene (PTFE)", level: "intermediate", conv: 2, phase: 0, monomers: ["Tetrafluoroethene"], unit: "[–CF₂–CF₂–]ₙ", smallest: "–CF₂–" },
  { id: "polystyrene", kind: "addition", mon: "phenylethene", name: "Polystyrene", level: "intermediate", conv: 2, phase: 0, monomers: ["Phenylethene"], unit: "[–CH₂–CH(C₆H₅)–]ₙ" },
  { id: "pmma", kind: "addition", mon: "methyl-methacrylate", name: "Poly(methyl methacrylate) (PMMA)", level: "intermediate", conv: 2, phase: 0, monomers: ["Methyl methacrylate"], unit: "[–CH₂–C(CH₃)(COOCH₃)–]ₙ" },
  { id: "pan", kind: "addition", mon: "acrylonitrile", name: "Polyacrylonitrile (PAN)", level: "intermediate", conv: 2, phase: 0, monomers: ["Acrylonitrile"], unit: "[–CH₂–CH(CN)–]ₙ" },
  { id: "pet", kind: "condensation", poly: "pet", name: "Poly(ethylene terephthalate) (PET)", level: "advanced", conv: 7, phase: 6, monomers: ["Ethane-1,2-diol", "Benzene-1,4-dicarboxylic acid"], linkage: "ester", small: "water", unit: "[–O–CH₂–CH₂–O–C(=O)–C₆H₄–C(=O)–]ₙ" },
  { id: "nylon-66", kind: "condensation", poly: "nylon-66", name: "Nylon-6,6", level: "advanced", conv: 14, phase: 6, monomers: ["Hexane-1,6-diamine", "Hexanedioic acid"], linkage: "amide", small: "water", unit: "[–NH–(CH₂)₆–NH–C(=O)–(CH₂)₄–C(=O)–]ₙ" },
  { id: "pla", kind: "condensation", poly: "pla", name: "Poly(lactic acid) (PLA)", level: "advanced", conv: 3, phase: 2, monomers: ["2-Hydroxypropanoic acid (lactic acid)"], linkage: "ester", small: "water", unit: "[–O–CH(CH₃)–C(=O)–]ₙ" },
];
export const explorerById = (id) => EXPLORER.find((p) => p.id === id) ?? EXPLORER[0];
const cache = new Map();
/** The chain shown for a polymer: { graph, bb, ends, coords, an (analysis) }.  Addition: 5 units; condensation: 3 units (diol-terminated for PET, with the amine / acid ends of the monomers). */
export function explorerChain(id, units = null) {
  const key = `${id}|${units}`; if (cache.has(key)) return cache.get(key); const P = explorerById(id); let out;
  if (P.kind === "addition") { const c = buildChain(P.mon, units ?? 5); out = { graph: c.graph, bb: c.bb, ends: [c.capS, c.capE], coords: c.coords, chain: c }; }
  else { const r = buildPolymer(P.poly, units ?? (P.id === "pla" ? 6 : 3), { endWith: P.id === "pet" ? "first" : null }); out = { graph: r.body.graph, bb: r.body.bb, ends: r.body.ends, coords: r.body.coords, body: r.body, polymer: r.polymer }; }
  out.an = analyseChain(out.graph, out.bb, out.ends); out.def = P; cache.set(key, out); return out;
}
export { CONDENSATION_POLYMERS };
