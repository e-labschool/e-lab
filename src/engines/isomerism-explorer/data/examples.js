// CURATED MOLECULE LIBRARY.  Every molecule is DATA: a SMILES string (the molecular graph + the stereo tags are derived from it by lib/smiles.js)
// and its verified IUPAC base name.  Formulae, condensed formulae, geometry, CIP labels, R/S, E/Z and cis/trans are all DERIVED, never typed in.
// `loc` maps a heavy-atom ordinal (0-based, order of appearance in the SMILES) to the IUPAC locant used for CIP descriptors in the display name.
// Names of constitutional isomers are cross-checked against Hydrocarbon Studio's nomenclature engine (alkanes, alkenes, alkynes) in the tests.
const E = (id, smi, name, extra = {}) => [id, { id, smi, name, ...extra }];
export const EXAMPLES = Object.fromEntries([
  // ---- chain isomerism ----
  E("butane", "CCCC", "butane"), E("2-methylpropane", "CC(C)C", "2-methylpropane"),
  E("pentane", "CCCCC", "pentane"), E("2-methylbutane", "CCC(C)C", "2-methylbutane"), E("2,2-dimethylpropane", "CC(C)(C)C", "2,2-dimethylpropane"),
  E("hexane", "CCCCCC", "hexane"), E("2-methylpentane", "CCCC(C)C", "2-methylpentane"), E("3-methylpentane", "CCC(C)CC", "3-methylpentane"),
  E("2,2-dimethylbutane", "CCC(C)(C)C", "2,2-dimethylbutane"), E("2,3-dimethylbutane", "CC(C)C(C)C", "2,3-dimethylbutane"),
  E("heptane", "CCCCCCC", "heptane"), E("2-methylhexane", "CCCCC(C)C", "2-methylhexane"), E("3-methylhexane", "CCCC(C)CC", "3-methylhexane"),
  E("2,2-dimethylpentane", "CCCC(C)(C)C", "2,2-dimethylpentane"), E("2,3-dimethylpentane", "CCC(C)C(C)C", "2,3-dimethylpentane"), E("2,4-dimethylpentane", "CC(C)CC(C)C", "2,4-dimethylpentane"),
  E("3,3-dimethylpentane", "CCC(C)(C)CC", "3,3-dimethylpentane"), E("3-ethylpentane", "CCC(CC)CC", "3-ethylpentane"), E("2,2,3-trimethylbutane", "CC(C)C(C)(C)C", "2,2,3-trimethylbutane"),
  // ---- position isomerism ----
  E("propan-1-ol", "CCCO", "propan-1-ol"), E("propan-2-ol", "CC(O)C", "propan-2-ol"), E("butan-1-ol", "CCCCO", "butan-1-ol"), E("butan-2-ol", "CCC(C)O", "butan-2-ol"),
  E("but-1-ene", "C=CCC", "but-1-ene"), E("but-2-ene", "C/C=C/C", "but-2-ene"), E("pent-1-ene", "C=CCCC", "pent-1-ene"), E("pent-2-ene", "C/C=C/CC", "pent-2-ene"),
  E("but-1-yne", "C#CCC", "but-1-yne"), E("but-2-yne", "CC#CC", "but-2-yne"),
  E("1-chloropropane", "ClCCC", "1-chloropropane"), E("2-chloropropane", "CC(Cl)C", "2-chloropropane"), E("1-bromobutane", "BrCCCC", "1-bromobutane"), E("2-bromobutane", "CC(Br)CC", "2-bromobutane"),
  E("1,2-dibromobenzene", "BrC1=C(Br)C=CC=C1", "1,2-dibromobenzene"), E("1,3-dibromobenzene", "BrC1=CC(Br)=CC=C1", "1,3-dibromobenzene"), E("1,4-dibromobenzene", "BrC1=CC=C(Br)C=C1", "1,4-dibromobenzene"),
  // ---- functional group isomerism ----
  E("ethanol", "CCO", "ethanol"), E("methoxymethane", "COC", "methoxymethane"),
  E("propanal", "CCC=O", "propanal"), E("propanone", "CC(=O)C", "propanone"),
  E("ethanoic acid", "CC(=O)O", "ethanoic acid"), E("methyl methanoate", "O=COC", "methyl methanoate"),
  E("propanoic acid", "CCC(=O)O", "propanoic acid"), E("methyl ethanoate", "CC(=O)OC", "methyl ethanoate"), E("ethyl methanoate", "O=COCC", "ethyl methanoate"),
  E("ethylamine", "CCN", "ethanamine"), E("dimethylamine", "CNC", "N-methylmethanamine"),
  E("propylamine", "CCCN", "propan-1-amine"), E("ethylmethylamine", "CCNC", "N-methylethanamine"), E("trimethylamine", "CN(C)C", "N,N-dimethylmethanamine"),
  // ---- primary / secondary / tertiary ----
  E("2-methylpropan-1-ol", "CC(C)CO", "2-methylpropan-1-ol"), E("2-methylpropan-2-ol", "CC(C)(C)O", "2-methylpropan-2-ol"),
  E("1-chlorobutane", "ClCCCC", "1-chlorobutane"), E("2-chlorobutane-c", "CC(Cl)CC", "2-chlorobutane"), E("2-chloro-2-methylpropane", "CC(C)(C)Cl", "2-chloro-2-methylpropane"),
  E("butylamine", "CCCCN", "butan-1-amine"), E("diethylamine", "CCNCC", "N-ethylethanamine"), E("ethyldimethylamine", "CCN(C)C", "N,N-dimethylethanamine"),
  // ---- ring-chain ----
  E("propene", "C=CC", "propene"), E("cyclopropane", "C1CC1", "cyclopropane"), E("cyclobutane", "C1CCC1", "cyclobutane"), E("methylcyclopropane", "CC1CC1", "methylcyclopropane"),
  E("2-methylpropene", "C=C(C)C", "2-methylpropene"), E("hex-1-ene", "C=CCCCC", "hex-1-ene"), E("cyclohexane", "C1CCCCC1", "cyclohexane"),
  // ---- metamerism / tautomerism ----
  E("ethoxyethane", "CCOCC", "ethoxyethane"), E("1-methoxypropane", "COCCC", "1-methoxypropane"), E("2-methoxypropane", "COC(C)C", "2-methoxypropane"),
  E("ethanal", "CC=O", "ethanal"), E("ethenol", "C=CO", "ethenol"), E("prop-1-en-2-ol", "C=C(O)C", "prop-1-en-2-ol"),
  // ---- stereo: conformational / geometrical / optical ----
  E("ethane", "CC", "ethane"), E("ethene", "C=C", "ethene"), E("methane", "C", "methane"),
  E("methylcyclohexane", "CC1CCCCC1", "methylcyclohexane"),
  E("cis-but-2-ene", "C/C=C\\C", "but-2-ene"), E("trans-but-2-ene", "C/C=C/C", "but-2-ene"), E("cis-pent-2-ene", "C/C=C\\CC", "pent-2-ene"), E("trans-pent-2-ene", "C/C=C/CC", "pent-2-ene"),
  E("cis-1,2-dimethylcyclopropane", "C[C@H]1C[C@H]1C", "1,2-dimethylcyclopropane"), E("trans-1,2-dimethylcyclopropane", "C[C@H]1C[C@@H]1C", "1,2-dimethylcyclopropane"),
  E("cis-1,2-dimethylcyclobutane", "C[C@H]1CC[C@H]1C", "1,2-dimethylcyclobutane"), E("trans-1,2-dimethylcyclobutane", "C[C@H]1CC[C@@H]1C", "1,2-dimethylcyclobutane"),
  E("cis-1,2-dimethylcyclohexane", "C[C@H]1CCCC[C@H]1C", "1,2-dimethylcyclohexane"), E("trans-1,2-dimethylcyclohexane", "C[C@H]1CCCC[C@@H]1C", "1,2-dimethylcyclohexane"),
  E("cis-1,4-dimethylcyclohexane", "C[C@H]1CC[C@@H](C)CC1", "1,4-dimethylcyclohexane"), E("trans-1,4-dimethylcyclohexane", "C[C@H]1CC[C@H](C)CC1", "1,4-dimethylcyclohexane"),
  E("(Z)-1-bromo-1-chloropropene", "Cl/C(Br)=C/C", "1-bromo-1-chloropropene"), E("(E)-1-bromo-1-chloropropene", "Cl/C(Br)=C\\C", "1-bromo-1-chloropropene"),
  E("cis-1,2-dichloroethene", "Cl/C=C\\Cl", "1,2-dichloroethene"), E("trans-1,2-dichloroethene", "Cl/C=C/Cl", "1,2-dichloroethene"),
  E("(Z)-2-chlorobut-2-ene", "C/C(Cl)=C/C", "2-chlorobut-2-ene"), E("(E)-2-chlorobut-2-ene", "C/C(Cl)=C\\C", "2-chlorobut-2-ene"),
  E("(E)-3-ethylpenta-1,3-diene", "C/C=C(/C=C)CC", "3-ethylpenta-1,3-diene"),
  E("butan-2-ol-R", "CC[C@@H](C)O", "butan-2-ol", { loc: { 2: 2 } }), E("butan-2-ol-S", "CC[C@H](C)O", "butan-2-ol", { loc: { 2: 2 } }),
  E("2-chlorobutane-R", "CC[C@@H](C)Cl", "2-chlorobutane", { loc: { 2: 2 } }), E("2-chlorobutane-S", "CC[C@H](C)Cl", "2-chlorobutane", { loc: { 2: 2 } }),
  E("2-bromobutane-R", "CC[C@@H](C)Br", "2-bromobutane", { loc: { 2: 2 } }), E("2-bromobutane-S", "CC[C@H](C)Br", "2-bromobutane", { loc: { 2: 2 } }),
  E("lactic-S", "C[C@H](O)C(=O)O", "2-hydroxypropanoic acid (lactic acid)", { loc: { 1: 2 } }), E("lactic-R", "C[C@@H](O)C(=O)O", "2-hydroxypropanoic acid (lactic acid)", { loc: { 1: 2 } }),
  E("alanine-S", "N[C@@H](C)C(=O)O", "2-aminopropanoic acid (alanine)", { loc: { 1: 2 } }), E("alanine-R", "N[C@H](C)C(=O)O", "2-aminopropanoic acid (alanine)", { loc: { 1: 2 } }),
  E("2,3-dichlorobutane-A", "C[C@@H](Cl)[C@H](Cl)C", "2,3-dichlorobutane", { loc: { 1: 2, 3: 3 } }), E("2,3-dichlorobutane-B", "C[C@H](Cl)[C@@H](Cl)C", "2,3-dichlorobutane", { loc: { 1: 2, 3: 3 } }), E("2,3-dichlorobutane-C", "C[C@H](Cl)[C@H](Cl)C", "2,3-dichlorobutane", { loc: { 1: 2, 3: 3 } }),
  E("tartaric-A", "OC(=O)[C@H](O)[C@@H](O)C(=O)O", "2,3-dihydroxybutanedioic acid (tartaric acid)", { loc: { 3: 2, 5: 3 } }), E("tartaric-B", "OC(=O)[C@@H](O)[C@H](O)C(=O)O", "2,3-dihydroxybutanedioic acid (tartaric acid)", { loc: { 3: 2, 5: 3 } }),
  E("dichloromethane", "ClCCl", "dichloromethane"), E("CHFClBr-R", "[C@@H](F)(Cl)Br", "bromochlorofluoromethane", { loc: { 0: 1 } }), E("CHFClBr-S", "[C@H](F)(Cl)Br", "bromochlorofluoromethane", { loc: { 0: 1 } }),
  E("tetra-different", "[C@](F)(Cl)(Br)I", "tetrahedral model: four different groups (F, Cl, Br, I)"), E("tetra-repeated", "C(F)(F)(Cl)Br", "tetrahedral model: two identical groups (F, F, Cl, Br)"),
  E("aldopentose", "OC[C@H](O)[C@H](O)[C@H](O)C=O", "2,3,4,5-tetrahydroxypentanal (an open-chain aldopentose)", { loc: { 6: 2, 4: 3, 2: 4 } }),
  E("tartaric-C", "OC(=O)[C@H](O)[C@H](O)C(=O)O", "2,3-dihydroxybutanedioic acid (tartaric acid)", { loc: { 3: 2, 5: 3 } }),
]);
export const ex = (id) => { const e = EXAMPLES[id]; if (!e) throw new Error(`unknown example ${id}`); return e; };
