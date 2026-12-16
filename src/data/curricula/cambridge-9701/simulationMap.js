// Which live simulations help with which Cambridge 9701 sub-topics.
// This is a SUGGESTED mapping made by matching each simulation's content to the sub-topic titles; a chemistry teacher should
// check it.  A simulation is only shown to AS & A Level students under the sub-topics listed here.
export const CIE_SIM_MAP = Object.freeze({
  "build-an-atom": ["C1.1", "C1.2"], "electron-configuration": ["C1.3"], "orbital-explorer": ["C1.3"], "atomic-spectra-lab": ["C1.3"], "ionization-energy-explorer": ["C1.4"],
  "mole-lab": ["C2.2", "C2.4"],
  "bonding-visualizer": ["C3.1", "C3.2", "C3.4"], "vsepr-explorer-3d": ["C3.5"], "intermolecular-forces-visualiser": ["C3.6"], "polarity-playground": ["C3.1", "C3.6"],
  "ideal-gas-simulation": ["C4.1"], "gas-laws-explorer": ["C4.1"], "explore-matter-and-states": ["C4.2"], "phase-change-heating-curve": ["C4.2"],
  "equilibrium-lab": ["C7.1"], "voltaic-cell": ["C24.2"], "redox-basics": ["C6.1"], "displacement-lab": ["C6.1"], "electrolytic-cell": ["C24.1"], "fuel-cell": ["C24.2"], "neutralization-particle-visualizer": ["C7.2"], "h-oh-balance": ["C7.2", "C25.1"],
  "ph-calculator-visualizer": ["C25.1"], "titration-ph-curve": ["C25.1"], "equivalence-point": ["C25.1"], "buffer-action-visualizer": ["C25.1"],
  "chocolate-wrapping-rate": ["C8.1"], "collision-theory-visualizer": ["C8.1", "C8.2"],
  "functional-group-studio": ["C13.1"], "hybridisation-explorer": ["C13.3"], "isomerism-explorer": ["C13.4"],
  "hydrocarbon-studio": ["C14.1", "C14.2"], "free-radical-substitution": ["C14.1"], "electrophilic-addition": ["C14.2"],
  "nucleophilic-substitution": ["C15.1"], "polymer-studio": ["C20.1"], "spectroscopy-studio": ["C22.1", "C22.2"],
});
export const CIE_CURRICULUM_ID = "cambridge-as-a-level";
/** Simulation ids that serve a sub-topic (or any code under a topic: pass "C7" to get everything in topic 7). */
export const simIdsForCode = (code) => Object.entries(CIE_SIM_MAP).filter(([, codes]) => codes.some((c) => c === code || c.startsWith(code + "."))).map(([id]) => id);
