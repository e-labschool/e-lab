// Layer 2 — the resource registry: every interactive e-Lab plans to offer,
// live or not. This is the ONLY place a component/engine is associated with
// a chemistry resourceType and lifecycle status. Concept<->resource joins
// live in coverage-map.js, not here and not in the concept files.
//
// resourceType is a free-form label describing what KIND of tool this is
// (simulation, calculator, molecule-builder, ...) — deliberately broader
// than the 5 fixed interaction "categories" below, since not every concept
// needs a full simulation to be taught well.
//
// categories draws from the fixed set: simulate | visualize | explore | practice | teach

const resources = [
  {
    id: "electron-configuration-explorer",
    title: "Electron Configuration Explorer",
    resourceType: "simulation",
    categories: ["simulate","visualize","practice","teach"],
    status: "live", // live | in-development | planned
    description: "Build and inspect the ground-state electron configuration of any of the 118 elements, shell by shell and orbital by orbital.",
    conceptIds: ["emission-spectra","discrete-energy-levels","electron-shells","electron-subshells","atomic-orbitals","aufbau-principle","hunds-rule","pauli-exclusion-principle","electron-configuration","ion-electron-configuration","ionization-energy"],
    component: () => import("../engines/electron-configuration/ElectronConfigurationExplorer.jsx"),
  },
  {
    id: "particle-model-visualizer",
    title: "Particle Model Visualizer",
    resourceType: "visualizer",
    categories: ["visualize","explore"],
    status: "live", // live | in-development | planned
    description: "An animated 3D particle view comparing the arrangement, movement and intermolecular attraction of particles in solids, liquids and gases.",
    conceptIds: ["states-of-matter","kinetic-molecular-theory","physical-vs-chemical-change"],
    component: () => import("../engines/particle-model-visualizer/ParticleModelVisualizer.jsx"),
  },
  {
    id: "phase-change-heating-curve",
    title: "Phase Change & Heating Curve",
    resourceType: "animation",
    categories: ["visualize","explore"],
    status: "live", // live | in-development | planned
    description: "A non-interactive teaching animation of the same particles heating from solid through liquid to gas, synchronized with a heating curve for water.",
    conceptIds: ["states-of-matter","kinetic-molecular-theory"],
    component: () => import("../engines/phase-change-heating-curve/PhaseChangeHeatingCurve.jsx"),
  },
  {
    id: "ph-calculator-visualizer",
    title: "pH Calculator & Visualizer",
    resourceType: "calculator",
    categories: ["visualize","practice"],
    status: "live", // live | in-development | planned
    description: "An interactive pH = -log10[H3O+] calculator with a logarithmic concentration slider, a labeled pH scale, and a compact factor-of-10 reference.",
    conceptIds: ["ph-scale"],
    component: () => import("../engines/ph-calculator-visualizer/PHCalculatorVisualizer.jsx"),
  },
  {
    id: "h-oh-balance",
    title: "H+ - OH- Balance in Water",
    resourceType: "visualizer",
    categories: ["visualize","explore"],
    status: "live", // live | in-development | planned
    description: "A compact simulation showing how adding HCl shifts [H+], [OH-] and pH together in water at 25\u00b0C, leading into the Kw relationship.",
    conceptIds: ["ph-scale"],
    component: () => import("../engines/h-oh-balance/HOHBalance.jsx"),
  },
  {
    id: "explore-matter-and-states",
    title: "Explore Matter & States",
    subtitle: "Teacher-led visual exploration",
    audience: "teacher",
    resourceType: "teacher-demonstration",
    categories: ["visualize","explore","teach"],
    status: "live", // live | in-development | planned
    description: "A full teacher-led walkthrough for the States of Matter classroom: test mass and volume experimentally, build the definition of matter, then explore solid/liquid/gas macroscopic behaviour and particle-level reasoning step by step on a projector.",
    conceptIds: ["states-of-matter","kinetic-molecular-theory"],
    component: () => import("../engines/explore-matter-and-states/ExploreMatterAndStates.jsx"),
  },
  {
    id: "mixture-separation-explorer",
    title: "Mixture Separation Explorer",
    resourceType: "guided-inquiry",
    categories: ["explore","teach"],
    status: "live", // live | in-development | planned
    description: "Choose a mixture and a separation method, assemble the apparatus step by step and watch filtration, distillation, chromatography and more separate it; then plan a multi-step separation or predict the outcome first.",
    conceptIds: ["pure-substances-and-mixtures","separation-techniques"],
    component: () => import("../engines/mixture-separation-explorer/MixtureSeparationExplorer.jsx"),
  },
  {
    id: "polarity-playground",
    title: "Polarity Playground",
    resourceType: "simulation",
    categories: ["simulate","visualize","explore","teach"],
    status: "live", // live | in-development | planned
    description: "Four tabs on bond and molecular polarity: an electron tug-of-war, a look inside a covalent bond, 3D molecules whose bond dipoles add or cancel, and a short challenge.",
    conceptIds: ["electronegativity","bond-polarity","molecular-polarity"],
    component: () => import("../engines/polarity-playground/PolarityPlayground.jsx"),
  },
  {
    id: "hydrocarbon-studio",
    title: "Hydrocarbon Studio",
    resourceType: "simulation",
    categories: ["simulate","visualize","explore","teach"],
    status: "live", // live | in-development | planned
    description: "Build hydrocarbons with a molecular model kit, see the 3D model with displayed, condensed and skeletal formulae side by side, and learn IUPAC naming step by step with a naming challenge.",
    conceptIds: ["homologous-series","naming-organic-compounds","structural-isomerism"],
    component: () => import("../engines/hydrocarbon-studio/HydrocarbonStudio.jsx"),
  },
  {
    id: "isomerism-explorer",
    title: "Isomerism Explorer",
    resourceType: "simulation",
    categories: ["simulate","visualize","explore","teach"],
    status: "live", // live | in-development | planned
    description: "Same formula, different structures: build and compare structural isomers, spin molecules about single bonds, see why a double bond cannot twist, and reflect, move and superimpose 3D mirror images.",
    conceptIds: ["structural-isomerism","stereoisomerism","naming-organic-compounds"],
    component: () => import("../engines/isomerism-explorer/IsomerismExplorer.jsx"),
  },
  {
    id: "nucleophilic-substitution",
    title: "Nucleophilic Substitution — Reactions & Mechanisms",
    resourceType: "simulation",
    categories: ["simulate","visualize","explore","teach"],
    status: "live", // live | in-development | planned
    description: "Drag a nucleophile onto a halogenoalkane and control the reaction yourself: SN2 backside attack and inversion, SN1 ionisation, the planar carbocation and attack on either face, with curly arrows, orbitals, energy profiles and kinetics on demand.",
    conceptIds: ["nucleophilic-substitution-mechanism","electrophiles-and-nucleophiles","reaction-mechanism-representation"],
    component: () => import("../engines/nucleophilic-substitution/NucleophilicSubstitution.jsx"),
  },
  {
    id: "free-radical-substitution",
    title: "Free Radical Substitution — Reactions & Mechanisms",
    resourceType: "simulation",
    categories: ["simulate","visualize","explore","teach"],
    status: "live", // live | in-development | planned
    description: "Break a bond homolytically or heterolytically, then follow free radical substitution of an alkane by chlorine or bromine: UV initiation, hydrogen abstraction, halogen transfer and termination, by dragging radicals together, with electron markers, fishhook arrows and a qualitative energy profile.",
    conceptIds: ["radical-substitution-mechanism","reaction-mechanism-representation","naming-organic-compounds"],
    component: () => import("../engines/free-radical-substitution/FreeRadicalSubstitution.jsx"),
  },
  {
    id: "electrophilic-addition",
    title: "Electrophilic Addition — Reactions & Mechanisms",
    resourceType: "simulation",
    categories: ["simulate","visualize","explore","teach"],
    status: "live", // live | in-development | planned
    description: "Drag H–Br, Br₂ or an acid catalyst onto an alkene and watch the π bond react: carbocations and Markovnikov's rule, bridged halonium ions and anti addition, and acid-catalysed hydration, with curly arrows, orbitals, a qualitative energy profile and the stereochemistry of the products on demand.",
    conceptIds: ["addition-reactions","electrophiles-and-nucleophiles","reaction-mechanism-representation"],
    component: () => import("../engines/electrophilic-addition/ElectrophilicAddition.jsx"),
  },
  {
    id: "functional-group-studio",
    title: "Functional Group Studio — Explore, Build & Identify",
    resourceType: "simulation",
    categories: ["simulate","visualize","explore","teach"],
    status: "live", // live | in-development | planned
    description: "Build, explore and identify the functional groups of organic molecules: 16 classes with graph-driven group highlighting, 3D / displayed / skeletal / condensed formulae, a blank canvas with a tray of groups to drag onto atoms and bonds, primary / secondary / tertiary classification, step-by-step IUPAC naming, and Identify, Classify, Name and Build-from-Name challenges.",
    conceptIds: ["homologous-series","naming-organic-compounds","structural-isomerism"],
    component: () => import("../engines/functional-group-studio/FunctionalGroupStudio.jsx"),
  },
  {
    id: "polymer-studio",
    title: "Polymer Studio — From Monomers to Materials",
    resourceType: "simulation",
    categories: ["simulate","visualize","explore","teach"],
    status: "live", // live | in-development | planned
    description: "Build addition and condensation polymers from monomers on a blank canvas and watch the bonds change: C=C opening in addition polymerisation, ester and amide links with real water or HCl released in condensation, chain length, end groups and six linked representations; find and validate repeating units with draggable brackets, and link chain structure to properties on a clearly labelled, qualitative coarse-grained model.",
    conceptIds: ["addition-reactions","condensation","functional-groups","intermolecular-forces"],
    component: () => import("../engines/polymer-studio/PolymerStudio.jsx"),
  },
  {
    id: "fuel-cell",
    title: "Fuel Cells — Hydrogen, Methanol & Solid Oxide",
    resourceType: "simulation",
    categories: ["simulate","visualize","explore","teach"],
    status: "live", // live | in-development | planned
    description: "Acidic and alkaline hydrogen, methanol and solid-oxide fuel cells with continuous fuel and oxygen supply, ion movement, half-equations, E⦵ computed from ΔG⦵ and maximum efficiency.",
    conceptIds: ["fuel-cells","electrochemical-cells","redox-half-equations"],
    component: () => import("../engines/fuel-cell/FuelCell.jsx"),
  },
  {
    id: "electrolytic-cell",
    title: "Electrolytic Cells — Electrolysis",
    resourceType: "simulation",
    categories: ["simulate","visualize","explore","teach"],
    status: "live", // live | in-development | planned
    description: "Electrolysis of molten and aqueous electrolytes with inert or active electrodes: the products and the reasons (competing reactions, concentration), copper refining and electroplating, the minimum voltage and Faraday amounts.",
    conceptIds: ["electrolysis","electrochemical-cells","redox-half-equations"],
    component: () => import("../engines/electrolytic-cell/ElectrolyticCell.jsx"),
  },
  {
    id: "voltaic-cell",
    title: "Voltaic Cells",
    resourceType: "simulation",
    categories: ["simulate","visualize","explore","teach"],
    status: "live", // live | in-development | planned
    description: "Three tabs: primary cells (two-beaker metal cells with a salt bridge, dry, alkaline, silver oxide, lithium) and secondary cells (lead–acid, Li-ion, Ni–Cd, Ni–MH) that can be discharged and charged, and electrode potentials of eight metals measured against the standard hydrogen electrode, with half-equations, E⦵cell and ΔG⦵ computed from data-booklet values.",
    conceptIds: ["electrochemical-cells","redox-half-equations","standard-electrode-potentials"],
    component: () => import("../engines/voltaic-cell/VoltaicCell.jsx"),
  },
  {
    id: "redox-basics",
    title: "Redox Basics",
    resourceType: "simulation",
    categories: ["simulate","visualize","explore","teach"],
    status: "live", // live | in-development | planned
    description: "Two tabs: oxidation states (follow the electrons in five reactions, with oxidising and reducing agents computed) and a step-by-step half-equation balancer for acid and alkaline solutions that combines two halves into a full equation.",
    conceptIds: ["redox-half-equations","oxidation-states"],
    component: () => import("../engines/redox-basics/RedoxBasics.jsx"),
  },
  {
    id: "displacement-lab",
    title: "Displacement & Reactivity Lab",
    resourceType: "simulation",
    categories: ["simulate","visualize","explore","teach"],
    status: "live", // live | in-development | planned
    description: "Two tabs: metal + salt solution (displacement in eight solutions, a results table and a reactivity series built from your own tests) and metal + dilute acid, with every result explained by E⦵, E⦵cell and ΔG⦵.",
    conceptIds: ["reactivity-series","standard-electrode-potentials"],
    component: () => import("../engines/displacement-lab/DisplacementLab.jsx"),
  },
  {
    id: "equilibrium-lab",
    title: "Equilibrium Lab — Dynamic Balance",
    resourceType: "simulation",
    categories: ["simulate","visualize","explore","teach"],
    status: "live", // live | in-development | planned
    description: "One simulation with three modes: an everyday two-cities, two-buses analogy, a chemical model of five reversible reactions with rates, K, Q and Le Chatelier controls, and a side-by-side comparison.",
    conceptIds: ["dynamic-equilibrium","equilibrium-constant","le-chateliers-principle","equilibrium-calculations"],
    component: () => import("../engines/equilibrium-lab/EquilibriumLab.jsx"),
  },
  {
    id: "atomic-structure-model",
    title: "Atomic Structure Model",
    resourceType: "interactive-model",
    categories: ["visualize","explore","teach"],
    status: "planned", // live | in-development | planned
    description: "A manipulable nuclear-atom model showing protons, neutrons and electrons, and how isotopes differ.",
    conceptIds: ["subatomic-particles","atomic-number-and-mass-number","isotopes"],
    component: null,
  },
  {
    id: "mass-spectrometer-simulator",
    title: "Mass Spectrometer Simulator",
    resourceType: "simulation",
    categories: ["simulate","visualize"],
    status: "planned", // live | in-development | planned
    description: "Simulates ionization, deflection and detection to build a mass spectrum and calculate relative atomic mass.",
    conceptIds: ["relative-atomic-mass","mass-spectrometry"],
    component: null,
  },
  {
    id: "mole-calculator",
    title: "Mole Calculator",
    resourceType: "calculator",
    categories: ["practice"],
    status: "planned", // live | in-development | planned
    description: "A guided calculator connecting mass, moles, particle count and concentration for any substance.",
    conceptIds: ["the-mole-and-avogadro-constant","molar-mass","empirical-and-molecular-formula","percentage-composition-and-yield","solution-concentration"],
    component: null,
  },
  {
    id: "stoichiometry-equation-builder",
    title: "Stoichiometry Equation Builder",
    resourceType: "equation-builder",
    categories: ["practice","teach"],
    status: "planned", // live | in-development | planned
    description: "Balances equations and steps through mole-ratio calculations, including limiting reagent and atom economy.",
    conceptIds: ["stoichiometric-calculations","reaction-stoichiometry","limiting-reagent","atom-economy"],
    component: null,
  },
  {
    id: "ideal-gas-simulator",
    title: "Ideal Gas Simulator",
    resourceType: "simulation",
    categories: ["simulate","visualize"],
    status: "planned", // live | in-development | planned
    description: "Manipulate pressure, volume, temperature and amount for a modelled gas and compare against real-gas behaviour.",
    conceptIds: ["gas-laws","ideal-gas-equation","real-gas-deviations"],
    component: null,
  },
  {
    id: "ionic-lattice-builder",
    title: "Ionic Lattice Builder",
    resourceType: "molecule-builder",
    categories: ["simulate","visualize","teach"],
    status: "planned", // live | in-development | planned
    description: "Construct an ionic lattice from cations and anions and explore how structure explains bulk properties.",
    conceptIds: ["ion-formation","ionic-bonding","ionic-lattice-structure","properties-of-ionic-compounds"],
    component: null,
  },
  {
    id: "lewis-structure-builder",
    title: "Lewis Structure Builder",
    resourceType: "molecule-builder",
    categories: ["practice","teach"],
    status: "planned", // live | in-development | planned
    description: "Draw Lewis structures interactively, with feedback on bond order and valid resonance forms.",
    conceptIds: ["lewis-structures","bond-order","resonance"],
    component: null,
  },
  {
    id: "molecular-geometry-explorer",
    title: "Molecular Geometry Explorer",
    resourceType: "interactive-model",
    categories: ["simulate","visualize","teach"],
    status: "in-development", // live | in-development | planned
    description: "Predict and rotate 3D molecular shapes from electron-domain geometry, including hybridization.",
    conceptIds: ["vsepr-theory","molecular-geometry","hybridization"],
    component: null,
  },
  {
    id: "molecular-polarity-explorer",
    title: "Molecular Polarity Explorer",
    resourceType: "visualizer",
    categories: ["visualize","explore"],
    status: "planned", // live | in-development | planned
    description: "Visualizes bond dipoles combining (or cancelling) into overall molecular polarity, linked to intermolecular forces.",
    conceptIds: ["electronegativity","bond-polarity","molecular-polarity","intermolecular-forces","physical-properties-of-covalent-substances","covalent-network-structures"],
    component: null,
  },
  {
    id: "metallic-bonding-model",
    title: "Metallic Bonding Model",
    resourceType: "interactive-model",
    categories: ["visualize","teach"],
    status: "planned", // live | in-development | planned
    description: "A delocalized-electron-sea model explaining metallic properties and how alloying changes them.",
    conceptIds: ["metallic-bonding","alloys","properties-of-metals"],
    component: null,
  },
  {
    id: "bonding-continuum-comparison-tool",
    title: "Bonding Continuum Comparison Tool",
    resourceType: "comparison-tool",
    categories: ["explore","teach"],
    status: "planned", // live | in-development | planned
    description: "Places compounds along the ionic–covalent–metallic continuum and links position to material properties.",
    conceptIds: ["bonding-continuum","material-properties-from-bonding"],
    component: null,
  },
  {
    id: "periodic-trends-explorer",
    title: "Periodic Trends Explorer",
    resourceType: "graph-explorer",
    categories: ["visualize","explore","teach"],
    status: "in-development", // live | in-development | planned
    description: "Plots atomic radius, ionization energy and electronegativity across the periodic table to reveal trends.",
    conceptIds: ["periodic-table-organization","periodic-trends-atomic-radius","periodic-trends-ionization-energy","periodic-trends-electronegativity","group-trends-reactivity","transition-elements-properties"],
    component: null,
  },
  {
    id: "organic-nomenclature-builder",
    title: "Organic Nomenclature Builder",
    resourceType: "classification-tool",
    categories: ["practice","teach"],
    status: "planned", // live | in-development | planned
    description: "Builds and names organic structures, and classifies isomers by structural or stereo relationship.",
    conceptIds: ["functional-groups","homologous-series","naming-organic-compounds","structural-isomerism","stereoisomerism"],
    component: null,
  },
  {
    id: "energy-cycle-builder",
    title: "Energy Cycle Builder",
    resourceType: "equation-builder",
    categories: ["practice","teach"],
    status: "planned", // live | in-development | planned
    description: "Constructs Hess's law and Born-Haber cycles interactively from given enthalpy data.",
    conceptIds: ["enthalpy-change","calorimetry","standard-enthalpy-of-reaction","hess-law","born-haber-cycle","bond-enthalpy-calculations"],
    component: null,
  },
  {
    id: "fuels-comparison-tool",
    title: "Fuels Comparison Tool",
    resourceType: "comparison-tool",
    categories: ["explore"],
    status: "planned", // live | in-development | planned
    description: "Compares fuels by energy density, combustion products and environmental impact.",
    conceptIds: ["fuels-and-combustion","energy-density","environmental-impact-of-fuels"],
    component: null,
  },
  {
    id: "entropy-spontaneity-explorer",
    title: "Entropy and Spontaneity Explorer",
    resourceType: "prediction-activity",
    categories: ["explore","practice"],
    status: "planned", // live | in-development | planned
    description: "Predicts reaction spontaneity from enthalpy and entropy changes at varying temperature.",
    conceptIds: ["entropy","gibbs-free-energy","spontaneity-of-reactions"],
    component: null,
  },
  {
    id: "collision-theory-lab",
    title: "Collision Theory Lab",
    resourceType: "simulation",
    categories: ["simulate","visualize","explore","teach"],
    status: "in-development", // live | in-development | planned
    description: "A particle-collision simulation showing how concentration, temperature and catalysts affect successful collision rate.",
    conceptIds: ["collision-theory","factors-affecting-rate","rate-expressions","activation-energy","catalysis","reaction-mechanisms-and-rate"],
    component: null,
  },
  {
    id: "equilibrium-simulator",
    title: "Equilibrium Simulator",
    resourceType: "simulation",
    categories: ["simulate","visualize","explore"],
    status: "in-development", // live | in-development | planned
    description: "Models a reversible reaction reaching dynamic equilibrium and responding to Le Chatelier-style disturbances.",
    conceptIds: ["dynamic-equilibrium","equilibrium-constant","le-chateliers-principle","equilibrium-calculations"],
    component: null,
  },
  {
    id: "titration-lab",
    title: "Titration Lab",
    resourceType: "virtual-practical",
    categories: ["simulate","practice","teach"],
    status: "in-development", // live | in-development | planned
    description: "A virtual acid-base titration with a live pH curve, usable for practice or live demonstration.",
    conceptIds: ["acid-base-titrations","buffer-solutions"],
    component: null,
  },
  {
    id: "acid-base-explorer",
    title: "Acid-Base Explorer",
    resourceType: "visualizer",
    categories: ["visualize","explore"],
    status: "planned", // live | in-development | planned
    description: "Compares strong and weak acids/bases on the pH scale and links pH to hydrogen ion concentration.",
    conceptIds: ["acid-base-definitions","ph-scale","strong-and-weak-acids-bases"],
    component: null,
  },
  {
    id: "redox-electrochemistry-explorer",
    title: "Redox and Electrochemistry Explorer",
    resourceType: "interactive-model",
    categories: ["simulate","visualize","teach"],
    status: "planned", // live | in-development | planned
    description: "Builds electrochemical cells and electrolysis setups from half-equations and predicts cell potential.",
    conceptIds: ["oxidation-states","redox-half-equations","electrochemical-cells","electrolysis"],
    component: null,
  },
  {
    id: "mechanism-builder",
    title: "Reaction Mechanism Builder",
    resourceType: "mechanism-builder",
    categories: ["practice","teach"],
    status: "planned", // live | in-development | planned
    description: "Steps through curly-arrow mechanisms for substitution, addition and elimination reactions.",
    conceptIds: ["radical-substitution-mechanism","electrophiles-and-nucleophiles","reaction-mechanism-representation","nucleophilic-substitution-mechanism","addition-reactions","elimination-reactions"],
    component: null,
  },
  {
    id: "vsepr-explorer-3d",
    title: "VSEPR Explorer (3D)",
    resourceType: "simulation",
    categories: ["simulate","visualize","explore","teach"],
    status: "live", // live | in-development | planned
    description: "A genuine rotatable 3D model of every VSEPR electron-domain geometry (linear through octahedral), with real, independently-verified bond angles — drag to rotate, scroll to zoom.",
    conceptIds: ["vsepr-theory","molecular-geometry"],
    component: () => import("../engines/vsepr-explorer-3d/VSEPRExplorer3D.jsx"),
  },
  {
    id: "hybridisation-explorer",
    title: "Hybridisation Explorer (3D)",
    resourceType: "simulation",
    categories: ["simulate","visualize","explore","teach"],
    status: "live", // live | in-development | planned
    description: "Examine an element's orbital box diagram, mix selected orbitals into sp, sp2 and sp3 hybrids (plus traditional sp3d / sp3d2 models), overlap orbitals by hand to form sigma and pi bonds, and step through the orbital model of common molecules.",
    conceptIds: ["hybridization"],
    component: () => import("../engines/hybridisation-explorer/HybridisationExplorer.jsx"),
  },
  {
    id: "intermolecular-forces-visualiser",
    title: "Intermolecular Forces Visualiser",
    resourceType: "simulation",
    categories: ["simulate","visualize","explore","teach"],
    status: "live", // live | in-development | planned
    description: "Drag molecules together and see London dispersion, dipole-induced dipole, dipole-dipole and hydrogen bonding on ball models or qualitative electron clouds, follow four guided lessons, and heat a substance through melting and boiling.",
    conceptIds: ["intermolecular-forces","physical-properties-of-covalent-substances"],
    component: () => import("../engines/intermolecular-forces-visualiser/IntermolecularForcesVisualiser.jsx"),
  },
  {
    id: "spectroscopy-studio",
    title: "Spectroscopy Simulation Lab",
    resourceType: "simulation",
    categories: ["simulate","visualize","explore","teach"],
    status: "in-development", // live | in-development | planned  (1H NMR is a six-step workspace and IR a nine-stage workspace; MS is a six-stage workspace; the Structure Investigation tab is a first version (eight unknowns over three levels, simulated spectra), so the lab stays in-development)
    description: "A single guided 1H NMR workspace in six steps: the proton as a tiny magnet, energy levels in a field, a simplified continuous-wave resonance, an illustrative spectrometer, the FID and its Fourier transform, then nine molecules with equivalence, chemical shift, integration and splitting. A second tab covers infrared spectroscopy in nine stages: molecular vibrations and normal modes, IR activity and absorption, an FTIR spectrometer, building a spectrum, functional-group ranges, guided interpretation and an unknown-compound challenge. A third tab covers mass spectrometry in six stages: ionisation, fragmentation, acceleration, magnetic-sector and time-of-flight separation, detection, representative EI spectra, isotope patterns, an unknown-compound challenge and a comparison with IR and NMR. A fourth tab, Structure Investigation, is a five-stage workspace (sample, mass spectrum, IR, 1H NMR, identify the structure) for identifying an unknown compound from simulated spectra at three difficulty levels, with an Evidence Notebook.",
    conceptIds: [],
    component: () => import("../engines/spectroscopy-studio/SpectroscopyStudio.jsx"),
  },
];

export const resourcesById = Object.fromEntries(resources.map((r) => [r.id, r]));

export function getResource(id) {
  return resourcesById[id] ?? null;
}

export function getAllResources() {
  return resources;
}

export function getResourcesByStatus(status) {
  return resources.filter((r) => r.status === status);
}

export default resources;
