// Fixed teaching text.  Everything numeric on screen is derived from the structures; the strings here are labels, explanations and honest limits.
export const MONOMER_TEXT = { ethene: "CH₂=CH₂", propene: "CH₂=CH(CH₃)", chloroethene: "CH₂=CHCl", tetrafluoroethene: "CF₂=CF₂", phenylethene: "CH₂=CH(C₆H₅)", "methyl-methacrylate": "CH₂=C(CH₃)(COOCH₃)", acrylonitrile: "CH₂=CH(CN)" };
export const ADDITION_LEARN = [
  { id: "ethene", why: "Ethene is the simplest alkene. The C=C double bond is one σ bond plus one π bond; in the chain only a σ bond is left between the two carbons, each of which has formed one new σ bond to a neighbouring unit." },
  { id: "propene", why: "Propene carries a –CH₃ side group. Head-to-tail joining puts a –CH₃ on every second carbon of the backbone." },
  { id: "chloroethene", why: "Chloroethene gives a chain with a Cl on every second carbon: poly(chloroethene), PVC." },
  { id: "tetrafluoroethene", why: "Tetrafluoroethene has four F atoms: every backbone carbon carries two F. The chain is poly(tetrafluoroethene), PTFE." },
  { id: "phenylethene", why: "Phenylethene (styrene) has a benzene ring on one carbon; the ring is a side group and stays aromatic." },
  { id: "methyl-methacrylate", why: "Methyl methacrylate has two different groups on one carbon (–CH₃ and –COOCH₃), so each unit has a quaternary backbone carbon." },
  { id: "acrylonitrile", why: "Acrylonitrile carries a nitrile group –C≡N; the C≡N is a side group and is unchanged by the polymerisation." },
];
export const CONSTRUCTION_NOTE = "Structural construction model: it shows what the product looks like and where every atom goes. It is not a spontaneous reaction and no initiator or mechanism is shown.";
export const DISTRIBUTION_NOTE = "A real sample is a mixture of chains of many different lengths, so its molar mass is an average. The finite chain drawn here is one chain with a chosen number of units n.";
export const STRUCTURE_TEXT = {
  linear: { head: "Linear chains", text: "Long chains with no branches and no bonds between them. Separate chains can slide past each other and lie close together, so heating usually softens the material and it can be reshaped." },
  branched: { head: "Branched chains", text: "Side chains stick out of the backbone and keep neighbouring chains further apart. The chains pack less closely, so the material is usually less dense and softer than the linear form." },
  crosslinked: { head: "Cross-linked chains", text: "Covalent bonds join the chains into one network. The chains cannot slide past each other: the material is rigid (many links) or springy (few links), and it does not simply melt and re-shape." },
};
export const HELP = {
  use: [
    "Three tabs: Addition, Condensation and Structure. Addition and Condensation each have Learn and Explore.",
    "Learn: pick an example on the left and press the big Next button. It plays one step: you see the bonds break and form and the electrons move. Pause stops it and Fine moves it back and forth by hand.",
    "Explore starts blank. Drag a monomer from the tray onto the canvas (or tap it). Bring a second monomer to the first one, or to the end of a chain, then press Polymerise.",
    "Tap a molecule to select it: drag to move it, use the round handle to turn it, the bin removes it. Undo, Redo and Clear are always available.",
    "Repeating unit puts a bracket [ ]ₙ round one repeating unit of the polymer on the canvas. Find monomer takes that unit apart again into its monomer or monomers. Press the button again to go back.",
    "Drag empty space to turn the camera, use the wheel or pinch to zoom, and Reset view to start again.",
  ],
  about: [
    "Everything shown (formulae, counts, repeating units, names of monomers) is worked out from the structure on the canvas.",
    "Addition and condensation building here is a structural construction model, not a spontaneous reaction. The electron pictures show which bonds break and form. The radical mechanism picture is one step of a chain reaction; the initiator is not shown.",
    "The 3D geometry is an idealised teaching model. The pictures in Structure are coarse-grained and qualitative: they show tendencies, not measured values.",
  ],
};
// Learn examples of the Condensation tab.  `ids` is the order in which monomers are joined; `k` of them are already joined when the example opens, the next one approaches.
export const CONDENSATION_LEARN = [
  { id: "ester", label: "Ester: acid + alcohol", sub: "ethanoic acid + ethanol", ids: ["ethanoic-acid", "ethanol"], k: 1, why: "A carboxylic acid and an alcohol join to form an ester linkage –C(=O)–O–. The –OH of the acid and one H from the alcohol leave together as a molecule of water." },
  { id: "amide", label: "Amide: acid + amine", sub: "ethanoic acid + ethylamine", ids: ["ethanoic-acid", "ethylamine"], k: 1, why: "A carboxylic acid and an amine join to form an amide linkage –C(=O)–NH–. Water is released again (the net transformation; in the laboratory the acid and amine first make a salt and need heating)." },
  { id: "polyester", label: "Polyester: diol + diacid", sub: "ethane-1,2-diol + butanedioic acid", ids: ["ethane-1,2-diol", "butanedioic-acid", "ethane-1,2-diol", "butanedioic-acid"], k: 2, why: "Each monomer has two reactive ends, so after one join there is still a free –OH and a free –COOH: the chain can keep growing at both ends, releasing one water per new ester link." },
  { id: "pet", label: "PET", sub: "diol + benzene-1,4-dicarboxylic acid", ids: ["ethane-1,2-diol", "benzene-1,4-dicarboxylic-acid", "ethane-1,2-diol", "benzene-1,4-dicarboxylic-acid"], k: 2, why: "PET is a polyester of ethane-1,2-diol and benzene-1,4-dicarboxylic acid (terephthalic acid). The two –COOH groups are on opposite carbons of the ring (para)." },
  { id: "nylon", label: "Nylon-6,6", sub: "hexane-1,6-diamine + hexanedioic acid", ids: ["hexane-1,6-diamine", "hexanedioic-acid", "hexane-1,6-diamine", "hexanedioic-acid"], k: 2, why: "Nylon-6,6 is a polyamide. The diamine part has 6 CH₂ groups and the diacid part has 4 CH₂ groups plus the two carbonyl carbons: 6 carbons each, hence ‘6,6’." },
  { id: "acylcl", label: "Acyl chloride route", sub: "diamine + hexanedioyl dichloride", ids: ["hexane-1,6-diamine", "hexanedioyl-dichloride", "hexane-1,6-diamine", "hexanedioyl-dichloride"], k: 2, why: "An acyl chloride reacts with an amine more readily than the acid does and releases hydrogen chloride instead of water (the HCl is normally neutralised by a base, not modelled)." },
  { id: "stopper", label: "Chain stopper", sub: "a monofunctional alcohol caps a chain", ids: ["ethane-1,2-diol", "butanedioic-acid", "ethane-1,2-diol", "ethanoic-acid"], k: 3, why: "A monomer with only one reactive group can join a chain but leaves no new reactive end, so growth stops at that end. This is why pure bifunctional monomers are needed for long chains." },
  { id: "pla", label: "PLA", sub: "one monomer with –OH and –COOH", ids: ["2-hydroxypropanoic-acid", "2-hydroxypropanoic-acid", "2-hydroxypropanoic-acid", "2-hydroxypropanoic-acid"], k: 2, why: "Lactic acid has both an –OH and a –COOH, so it can condense with itself: the polyester has a repeat unit of three backbone atoms –O–CH(CH₃)–C(=O)–. This is the direct-condensation model of PLA." },
  { id: "peptide", label: "Peptide: amino acid", sub: "aminoethanoic acid (glycine)", ids: ["aminoethanoic-acid", "aminoethanoic-acid", "aminoethanoic-acid", "aminoethanoic-acid"], k: 2, why: "An amino acid has an –NH₂ and a –COOH. Joining them gives amide (peptide) links, releasing water each time. A short chain of glycine units is a simple model polypeptide." },
];
