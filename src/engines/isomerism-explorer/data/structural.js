// Structural-isomerism investigations as DATA: which molecules to compare, which highlights make sense, the guiding question and the conclusion.
// Nothing here states a fact about a molecule that the graph does not already determine (formulae, groups, classes are derived).
export const STRUCT = {
  chain: {
    title: "Chain isomerism", highlights: ["skeleton"], build: "alkane",
    groups: [
      { id: "C4H10", label: "C₄H₁₀", items: ["butane", "2-methylpropane"] },
      { id: "C5H12", label: "C₅H₁₂", items: ["pentane", "2-methylbutane", "2,2-dimethylpropane"] },
      { id: "C6H14", label: "C₆H₁₄", items: ["hexane", "2-methylpentane", "3-methylpentane", "2,2-dimethylbutane", "2,3-dimethylbutane"] },
      { id: "C7H16", label: "C₇H₁₆", items: ["heptane", "2-methylhexane", "3-methylhexane", "2,2-dimethylpentane", "2,3-dimethylpentane", "2,4-dimethylpentane", "3,3-dimethylpentane", "3-ethylpentane", "2,2,3-trimethylbutane"] },
    ],
    question: "Can you identify the difference between these carbon skeletons?",
    conclusion: "Chain isomers have the same molecular formula and the same functional group, but the carbon atoms are joined in a different skeleton (straight or branched). Branching changes the shape and so the physical properties; each skeleton is a different compound.",
  },
  position: {
    title: "Position isomerism", highlights: ["group", "class"], build: "free",
    groups: [
      { id: "alc3", label: "Propanols", items: ["propan-1-ol", "propan-2-ol"] }, { id: "alc4", label: "Butanols", items: ["butan-1-ol", "butan-2-ol"] },
      { id: "ene4", label: "Butenes", items: ["but-1-ene", "but-2-ene"] }, { id: "ene5", label: "Pentenes", items: ["pent-1-ene", "pent-2-ene"] },
      { id: "yne4", label: "Butynes", items: ["but-1-yne", "but-2-yne"] },
      { id: "hal3", label: "Chloropropanes", items: ["1-chloropropane", "2-chloropropane"] }, { id: "hal4", label: "Bromobutanes", items: ["1-bromobutane", "2-bromobutane"] },
      { id: "arom", label: "Dibromobenzenes", items: ["1,2-dibromobenzene", "1,3-dibromobenzene", "1,4-dibromobenzene"] },
      { id: "cls-alc", label: "Alcohols: 1°, 2°, 3°", items: ["butan-1-ol", "butan-2-ol", "2-methylpropan-1-ol", "2-methylpropan-2-ol"], classes: true },
      { id: "cls-hal", label: "Halogenoalkanes: 1°, 2°, 3°", items: ["1-chlorobutane", "2-chlorobutane-c", "2-chloro-2-methylpropane"], classes: true },
    ],
    question: "The carbon skeleton and the functional group are the same. What has moved?",
    conclusion: "Position isomers keep the same carbon skeleton and functional-group class; the group, substituent or multiple bond sits on a different carbon. Primary, secondary and tertiary describe where a group sits (how many carbons are bonded to the carbon carrying it): a classification of structures, not a separate kind of isomerism.",
  },
  functional: {
    title: "Functional group isomerism", highlights: ["group", "class"], build: "free",
    groups: [
      { id: "C2H6O", label: "C₂H₆O", items: ["ethanol", "methoxymethane"] }, { id: "C3H6O", label: "C₃H₆O", items: ["propanal", "propanone"] },
      { id: "C2H4O2", label: "C₂H₄O₂", items: ["ethanoic acid", "methyl methanoate"] }, { id: "C3H6O2", label: "C₃H₆O₂", items: ["propanoic acid", "methyl ethanoate", "ethyl methanoate"] },
      { id: "C2H7N", label: "C₂H₇N", items: ["ethylamine", "dimethylamine"], classes: true }, { id: "C3H9N", label: "C₃H₉N", items: ["propylamine", "ethylmethylamine", "trimethylamine"], classes: true },
    ],
    question: "Same atoms, different functional group: which atoms are joined differently?",
    conclusion: "Functional-group isomers have the same molecular formula but different functional groups, so the atoms are joined in a different pattern (alcohol and ether, aldehyde and ketone, acid and ester). Their chemical and physical properties differ.",
  },
  ring: {
    title: "Ring-chain isomerism", highlights: ["group"], build: "free",
    groups: [
      { id: "C3H6", label: "C₃H₆", items: ["propene", "cyclopropane"] },
      { id: "C4H8", label: "C₄H₈", items: ["but-1-ene", "but-2-ene", "2-methylpropene", "cyclobutane", "methylcyclopropane"] },
      { id: "C6H12", label: "C₆H₁₂", items: ["hex-1-ene", "cyclohexane"] },
    ],
    question: "Both have the same formula. Where did the double bond go?",
    conclusion: "Ring-chain isomers have the same molecular formula, but one is an open chain with a double bond and the other a ring of single bonds: forming the ring uses the C=C pair's bonding and joins two carbons, so the connectivity (and the hydrogen count per carbon) changes.",
  },
  metamerism: {
    title: "Metamerism", highlights: ["group"], build: "free", metamers: true,
    groups: [{ id: "C4H10O", label: "C₄H₁₀O ethers", items: ["ethoxyethane", "1-methoxypropane", "2-methoxypropane"] }],
    question: "Count the carbons on each side of the oxygen. How do the three ethers differ?",
    conclusion: "Metamerism is a traditional name for isomers of the same functional group in which the carbon atoms are shared out differently on either side of the central atom (here oxygen). Modern chemistry treats it as a subdivision of constitutional isomerism, not a separate phenomenon.",
  },
};
