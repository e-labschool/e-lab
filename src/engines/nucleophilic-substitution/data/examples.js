// CURATED REACTION LIBRARY.  Every entry is DATA: a substrate SMILES (graph + stereochemistry are derived from it), a nucleophile id and the mechanism the
// entry is allowed to demonstrate.  Names and formulae shown in the UI are derived or checked against the graph (tests).  Nothing here is a measured value.
// `supported: false` entries are kept so that the UI can say transparently WHY a combination is not offered (spec 7.6, 22.5) instead of hiding it.
export const SN2_EXAMPLES = [
  { id: "sn2-bromomethane-hydroxide", mech: "sn2", label: "Bromomethane + hydroxide", substrate: "CBr", nuc: "hydroxide", lg: "Br", substrateName: "bromomethane", productName: "methanol", note: "Introductory example: a methyl halide has no bulky groups near carbon, so backside attack is easy." },
  { id: "sn2-bromoethane-cyanide", mech: "sn2", label: "Bromoethane + cyanide", substrate: "CCBr", nuc: "cyanide", lg: "Br", substrateName: "bromoethane", productName: "propanenitrile", note: "Carbon of cyanide attacks, so the carbon chain grows by one carbon." },
  { id: "sn2-bromomethane-ammonia", mech: "sn2", label: "Bromomethane + ammonia", substrate: "CBr", nuc: "ammonia", lg: "Br", substrateName: "bromomethane", productName: "methylamine", note: "A neutral nucleophile: the first product is an alkylammonium ion, so a second ammonia molecule must remove a proton." },
  { id: "sn2-2-bromobutane-S", mech: "sn2", label: "(S)-2-Bromobutane + hydroxide", substrate: "C[C@H](Br)CC", nuc: "hydroxide", lg: "Br", substrateName: "(S)-2-bromobutane", productName: "butan-2-ol", chiral: true, note: "A stereogenic centre inverts: the three retained groups pass through a planar arrangement." },
  { id: "sn2-2-bromobutane-R", mech: "sn2", label: "(R)-2-Bromobutane + hydroxide", substrate: "C[C@@H](Br)CC", nuc: "hydroxide", lg: "Br", substrateName: "(R)-2-bromobutane", productName: "butan-2-ol", chiral: true, note: "The enantiomer of the previous example: the product is the other enantiomer of butan-2-ol." },
  { id: "sn2-bromochloropropane-cyanide", mech: "sn2", label: "2-Bromo-1-chloropropane + cyanide (CIP demo)", substrate: "C[C@H](Br)CCl", nuc: "cyanide", lg: "Br", substrateName: "2-bromo-1-chloropropane (one enantiomer)", productName: "3-chloro-2-methylpropanenitrile", chiral: true, note: "Inversion of the arrangement does NOT always change R into S: here the incoming CN ranks below the retained CH₂Cl group, whereas Br ranked above it, so the descriptor is recomputed from the new priorities." },
  { id: "sn2-iodomethane-hydroxide", mech: "sn2", label: "Iodomethane + hydroxide", substrate: "CI", nuc: "hydroxide", lg: "I", substrateName: "iodomethane", productName: "methanol", note: "Same pathway with a different leaving group: the C-I bond is longer and weaker." },
  { id: "sn2-chloromethane-hydroxide", mech: "sn2", label: "Chloromethane + hydroxide", substrate: "CCl", nuc: "hydroxide", lg: "Cl", substrateName: "chloromethane", productName: "methanol", note: "Same pathway with a different leaving group: the C-Cl bond is shorter and stronger." },
];
/** The steric series (spec 7.6).  `sn2: false` for the tertiary substrate: no ordinary SN2 pathway is offered, and the geometry shows why. */
export const STERIC_SERIES = [
  { id: "st-bromomethane", smiles: "CBr", name: "bromomethane", cls: "methyl", sn2: true },
  { id: "st-bromoethane", smiles: "CCBr", name: "bromoethane", cls: "primary", sn2: true },
  { id: "st-1-bromopropane", smiles: "CCCBr", name: "1-bromopropane", cls: "primary", sn2: true },
  { id: "st-2-bromopropane", smiles: "CC(C)Br", name: "2-bromopropane", cls: "secondary", sn2: true },
  { id: "st-2-bromobutane", smiles: "CC(Br)CC", name: "2-bromobutane", cls: "secondary", sn2: true },
  { id: "st-2-bromo-2-methylpropane", smiles: "CC(C)(C)Br", name: "2-bromo-2-methylpropane", cls: "tertiary", sn2: false },
  { id: "st-neopentyl", smiles: "CC(C)(C)CBr", name: "1-bromo-2,2-dimethylpropane (neopentyl bromide)", cls: "primary (hindered)", sn2: true, advanced: true },
];
/** The steric series as SN2 examples (hydroxide).  The tertiary substrate carries `noPathway`: the nucleophile can be dragged around it but ordinary SN2 is not offered. */
export const STERIC_EXAMPLES = STERIC_SERIES.map((s) => ({ id: s.id, mech: "sn2", label: `${s.name.replace(/ \(.*\)/, "")} + hydroxide`, group: "Steric series", substrate: s.smiles, nuc: "hydroxide", lg: "Br", substrateName: s.name, productName: "the alcohol", noPathway: !s.sn2, steric: true, cls: s.cls, advanced: !!s.advanced,
  note: s.cls === "tertiary" ? "Three alkyl groups surround the carbon: the backside is blocked, so ordinary SN2 is not shown. This substrate reacts by SN1 under ionising conditions." : s.advanced ? "A primary carbon whose neighbour is a quaternary carbon: still strongly hindered, so primary does not automatically mean fast." : "Compare how much of the backside is open." }));
export const SN1_EXAMPLES = [
  { id: "sn1-tbuBr-water", mech: "sn1", label: "2-Bromo-2-methylpropane + water", substrate: "CC(C)(C)Br", nuc: "water", lg: "Br", substrateName: "2-bromo-2-methylpropane", productName: "2-methylpropan-2-ol", note: "Solvolysis: ionisation, attack by water, then a second water removes a proton." },
  { id: "sn1-tbuBr-hydroxide", mech: "sn1", label: "2-Bromo-2-methylpropane + hydroxide (conceptual)", substrate: "CC(C)(C)Br", nuc: "hydroxide", lg: "Br", substrateName: "2-bromo-2-methylpropane", productName: "2-methylpropan-2-ol", conceptual: true, note: "A two-step carbocation model with an anionic nucleophile. In real strongly basic conditions elimination competes strongly, so this is a conceptual investigation of the steps only." },
  { id: "sn1-3-bromo-3-methylhexane-S", mech: "sn1", label: "3-Bromo-3-methylhexane + water", substrate: "CCC[C@](C)(Br)CC", nuc: "water", lg: "Br", substrateName: "3-bromo-3-methylhexane (one enantiomer)", productName: "3-methylhexan-3-ol", chiral: true, note: "Four different groups on the reacting carbon: attack on either face of the planar carbocation gives the two enantiomers of the alcohol." },
  { id: "sn1-3-bromo-3-methylhexane-R", mech: "sn1", label: "3-Bromo-3-methylhexane (other enantiomer) + water", substrate: "CCC[C@@](C)(Br)CC", nuc: "water", lg: "Br", substrateName: "3-bromo-3-methylhexane (other enantiomer)", productName: "3-methylhexan-3-ol", chiral: true, note: "The mirror-image substrate gives the same pair of products." },
];
export const ALL_EXAMPLES = [...SN2_EXAMPLES, ...STERIC_EXAMPLES, ...SN1_EXAMPLES];
import { customExample } from "../lib/conditions.js";
export const getExample = (id) => ALL_EXAMPLES.find((e) => e.id === id) ?? (typeof id === "string" && id.startsWith("custom|") ? customExample(id) : null);
export const defaultExample = (mech) => (mech === "sn1" ? SN1_EXAMPLES[0] : SN2_EXAMPLES[0]);
