// Configuration of the geometrical-isomerism investigations (what to show; everything chemical is derived from the graph and the geometry).
export const CIS_TRANS_PAIRS = [
  { id: "but-2-ene", label: "But-2-ene", a: "cis-but-2-ene", b: "trans-but-2-ene" },
  { id: "pent-2-ene", label: "Pent-2-ene", a: "cis-pent-2-ene", b: "trans-pent-2-ene" },
  { id: "dichloroethene", label: "1,2-Dichloroethene", a: "cis-1,2-dichloroethene", b: "trans-1,2-dichloroethene" },
];
/** E/Z guided examples.  `note` says why the example is included. */
export const EZ_EXAMPLES = [
  { id: "(Z)-but-2-ene", label: "But-2-ene, isomer 1", model: "cis-but-2-ene", note: "Here the two CH₃ groups are the higher-priority groups, so cis happens to be Z." },
  { id: "(E)-but-2-ene", label: "But-2-ene, isomer 2", model: "trans-but-2-ene", note: "Here trans happens to be E." },
  { id: "(Z)-1-bromo-1-chloropropene", label: "1-Bromo-1-chloropropene, isomer 1", model: "(Z)-1-bromo-1-chloropropene", note: "Each carbon has two different groups, but cis / trans does not say which groups to compare: E / Z does." },
  { id: "(E)-1-bromo-1-chloropropene", label: "1-Bromo-1-chloropropene, isomer 2", model: "(E)-1-bromo-1-chloropropene", note: "The CH₃ group is on the same side as Cl, yet the compound is E: priority is by atomic number (Br > Cl), not by size." },
  { id: "(Z)-2-chlorobut-2-ene", label: "2-Chlorobut-2-ene, isomer 1", model: "(Z)-2-chlorobut-2-ene", note: "The two CH₃ groups are on opposite sides (they look trans), yet the compound is Z, because Cl outranks CH₃." },
  { id: "(E)-2-chlorobut-2-ene", label: "2-Chlorobut-2-ene, isomer 2", model: "(E)-2-chlorobut-2-ene", note: "The two CH₃ groups are on the same side (they look cis), yet the compound is E. So cis does not always mean Z." },
  { id: "(E)-3-ethylpenta-1,3-diene", label: "3-Ethylpenta-1,3-diene", model: "(E)-3-ethylpenta-1,3-diene", note: "CH=CH₂ outranks CH₂CH₃: a double bond counts as if each atom were doubled, so its carbon carries (C, C, H) rather than (C, H, H)." },
];
/** Substituents offered by the alkene builder.  `smi` is the branch written in SMILES ("" = hydrogen). */
export const BUILDER_GROUPS = [
  { id: "H", label: "H", smi: "" }, { id: "CH3", label: "CH₃", smi: "C" }, { id: "C2H5", label: "CH₂CH₃", smi: "CC" }, { id: "F", label: "F", smi: "F" }, { id: "Cl", label: "Cl", smi: "Cl" }, { id: "Br", label: "Br", smi: "Br" }, { id: "OH", label: "OH", smi: "O" }, { id: "vinyl", label: "CH=CH₂", smi: "C=C" },
];
export const BUILDER_PRESETS = [
  { id: "ethene", label: "Ethene", g: ["H", "H", "H", "H"] }, { id: "propene", label: "Propene", g: ["H", "CH3", "H", "H"] }, { id: "but-1-ene", label: "But-1-ene", g: ["H", "C2H5", "H", "H"] }, { id: "2-methylpropene", label: "2-Methylpropene", g: ["CH3", "CH3", "H", "H"] },
  { id: "but-2-ene", label: "But-2-ene", g: ["H", "CH3", "H", "CH3"] }, { id: "bromochloroethene", label: "1-Bromo-1-chloroethene", g: ["Br", "Cl", "H", "H"] }, { id: "bromochloropropene", label: "1-Bromo-1-chloropropene", g: ["Br", "Cl", "H", "CH3"] },
];
/** Ring cis / trans pairs. `flip` = six-membered rings (ring flip available, cis and trans never interconvert). */
export const RING_PAIRS = [
  { id: "cyclopropane-12", label: "1,2-Dimethylcyclopropane", a: "cis-1,2-dimethylcyclopropane", b: "trans-1,2-dimethylcyclopropane", flip: false },
  { id: "cyclobutane-12", label: "1,2-Dimethylcyclobutane", a: "cis-1,2-dimethylcyclobutane", b: "trans-1,2-dimethylcyclobutane", flip: false },
  { id: "cyclohexane-12", label: "1,2-Dimethylcyclohexane", a: "cis-1,2-dimethylcyclohexane", b: "trans-1,2-dimethylcyclohexane", flip: true },
  { id: "cyclohexane-14", label: "1,4-Dimethylcyclohexane", a: "cis-1,4-dimethylcyclohexane", b: "trans-1,4-dimethylcyclohexane", flip: true },
];
