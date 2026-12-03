// "By topic" view of the IB DP Chemistry syllabus: teaching topics (e.g. Acids and bases) split into the smaller groups a teacher thinks in
// (e.g. Theories of acids and bases, pH, Titrations). Each group lists the guide's numbered statements it covers.
//   codes = the statements that belong here (every statement belongs to exactly one group);  also = statements from elsewhere that are shown here too.
// DRAFT grouping made from the guide's statements for the owner to review; it is only a way of picking, so changing it never changes how files are tagged.
export const THEMES = [
  { id: "matter", title: "States of matter and particles", section: "Structure", clusters: [
    { title: "Elements and matter", codes: ["S1.1.1"] }, { title: "Kinetic theory and temperature", codes: ["S1.1.2", "S1.1.3"] } ] },
  { id: "atom", title: "Atomic structure", section: "Structure", clusters: [
    { title: "The nuclear atom and isotopes", codes: ["S1.2.1", "S1.2.2"] }, { title: "Mass spectrometry", codes: ["S1.2.3"] },
    { title: "Emission spectra and energy levels", codes: ["S1.3.1", "S1.3.2", "S1.3.6"] }, { title: "Electron configuration", codes: ["S1.3.3", "S1.3.4", "S1.3.5"] },
    { title: "Ionization energy data", codes: ["S1.3.7"] } ] },
  { id: "mole", title: "The mole and amounts", section: "Structure", clusters: [
    { title: "The mole and molar mass", codes: ["S1.4.1", "S1.4.2", "S1.4.3"] }, { title: "Empirical formulas", codes: ["S1.4.4"] },
    { title: "Concentration of solutions", codes: ["S1.4.5"] }, { title: "Avogadro's law and gas volumes", codes: ["S1.4.6"] } ] },
  { id: "gases", title: "Ideal gases", section: "Structure", clusters: [
    { title: "The ideal gas model", codes: ["S1.5.1", "S1.5.2"] }, { title: "Gas calculations", codes: ["S1.5.3", "S1.5.4"] } ] },
  { id: "ionic", title: "Ionic bonding", section: "Structure", clusters: [
    { title: "Ions and the ionic bond", codes: ["S2.1.1", "S2.1.2"] }, { title: "Ionic lattices", codes: ["S2.1.3"] } ] },
  { id: "covalent", title: "Covalent bonding", section: "Structure", clusters: [
    { title: "Covalent bonds", codes: ["S2.2.1", "S2.2.2", "S2.2.3"] }, { title: "Shapes of molecules (VSEPR)", codes: ["S2.2.4"] },
    { title: "Polarity", codes: ["S2.2.5", "S2.2.6"] }, { title: "Network structures", codes: ["S2.2.7"] },
    { title: "Intermolecular forces", codes: ["S2.2.8", "S2.2.9"] }, { title: "Chromatography", codes: ["S2.2.10"] },
    { title: "Resonance, expanded octets, formal charge", codes: ["S2.2.11", "S2.2.12", "S2.2.13", "S2.2.14"] }, { title: "Orbitals and hybridization", codes: ["S2.2.15", "S2.2.16"] } ] },
  { id: "metallic", title: "Metallic bonding", section: "Structure", clusters: [
    { title: "The metallic bond", codes: ["S2.3.1", "S2.3.2"] }, { title: "Transition metals", codes: ["S2.3.3"] } ] },
  { id: "materials", title: "From models to materials", section: "Structure", clusters: [
    { title: "The bonding triangle", codes: ["S2.4.1", "S2.4.2"] }, { title: "Alloys", codes: ["S2.4.3"] }, { title: "Polymers", codes: ["S2.4.4", "S2.4.5", "S2.4.6"] } ] },
  { id: "periodic", title: "The periodic table", section: "Structure", clusters: [
    { title: "Layout of the table", codes: ["S3.1.1", "S3.1.2"] }, { title: "Periodic trends", codes: ["S3.1.3", "S3.1.4", "S3.1.5", "S3.1.7"] },
    { title: "Oxidation states", codes: ["S3.1.6"] }, { title: "Transition elements", codes: ["S3.1.8", "S3.1.9", "S3.1.10"] } ] },
  { id: "organic", title: "Organic compounds", section: "Structure", clusters: [
    { title: "Formulas and functional groups", codes: ["S3.2.1", "S3.2.2"] }, { title: "Homologous series", codes: ["S3.2.3", "S3.2.4"] },
    { title: "Naming organic compounds", codes: ["S3.2.5"] }, { title: "Isomers", codes: ["S3.2.6", "S3.2.7"] },
    { title: "Finding structures: MS, IR and NMR", codes: ["S3.2.8", "S3.2.9", "S3.2.10", "S3.2.11", "S3.2.12"] } ] },
  { id: "enthalpy", title: "Enthalpy changes", section: "Reactivity", clusters: [
    { title: "Energy transfer in reactions", codes: ["R1.1.1", "R1.1.2", "R1.1.3"] }, { title: "Standard enthalpy change", codes: ["R1.1.4"] } ] },
  { id: "cycles", title: "Energy cycles", section: "Reactivity", clusters: [
    { title: "Bond enthalpies", codes: ["R1.2.1"] }, { title: "Hess's law", codes: ["R1.2.2", "R1.2.4"] },
    { title: "Formation and combustion data", codes: ["R1.2.3"] }, { title: "Born–Haber cycles", codes: ["R1.2.5"] } ] },
  { id: "fuels", title: "Energy from fuels", section: "Reactivity", clusters: [
    { title: "Combustion", codes: ["R1.3.1", "R1.3.2"] }, { title: "Fossil fuels and biofuels", codes: ["R1.3.3", "R1.3.4"] }, { title: "Fuel cells", codes: ["R1.3.5"] } ] },
  { id: "entropy", title: "Entropy and spontaneity", section: "Reactivity", clusters: [
    { title: "Entropy", codes: ["R1.4.1"] }, { title: "Gibbs energy and spontaneity", codes: ["R1.4.2", "R1.4.3", "R1.4.4"] } ] },
  { id: "amount", title: "Amount of chemical change", section: "Reactivity", clusters: [
    { title: "Equations and mole ratios", codes: ["R2.1.1", "R2.1.2"] }, { title: "Limiting reactant and yield", codes: ["R2.1.3", "R2.1.4"] }, { title: "Atom economy", codes: ["R2.1.5"] } ] },
  { id: "rates", title: "Rates of reaction", section: "Reactivity", clusters: [
    { title: "Collision theory and rate", codes: ["R2.2.1", "R2.2.2"] }, { title: "Factors, activation energy and catalysts", codes: ["R2.2.3", "R2.2.4", "R2.2.5"] },
    { title: "Mechanisms and energy profiles", codes: ["R2.2.6", "R2.2.7", "R2.2.8"] }, { title: "Rate equations", codes: ["R2.2.9", "R2.2.10", "R2.2.11"] }, { title: "The Arrhenius equation", codes: ["R2.2.12", "R2.2.13"] } ] },
  { id: "equilibrium", title: "Equilibrium", section: "Reactivity", clusters: [
    { title: "Dynamic equilibrium", codes: ["R2.3.1"] }, { title: "The equilibrium constant", codes: ["R2.3.2", "R2.3.3"] },
    { title: "Le Châtelier's principle", codes: ["R2.3.4"] }, { title: "Equilibrium calculations", codes: ["R2.3.5", "R2.3.6", "R2.3.7"] } ] },
  { id: "acidbase", title: "Acids and bases", section: "Reactivity", clusters: [
    { title: "Theories of acids and bases", codes: ["R3.1.1", "R3.1.2", "R3.1.3"], also: ["R3.4.6"] },
    { title: "pH, pOH and Kw", codes: ["R3.1.4", "R3.1.5", "R3.1.9"] }, { title: "Strong and weak acids and bases", codes: ["R3.1.6", "R3.1.10", "R3.1.11", "R3.1.12"] },
    { title: "Properties and reactions of acids and bases", codes: ["R3.1.7"], also: ["R3.2.4"] }, { title: "Titrations and indicators", codes: ["R3.1.8", "R3.1.13", "R3.1.14", "R3.1.15"] },
    { title: "Buffer solutions", codes: ["R3.1.16", "R3.1.17"] } ] },
  { id: "redox", title: "Redox and electrochemistry", section: "Reactivity", clusters: [
    { title: "Oxidation and reduction", codes: ["R3.2.1", "R3.2.2", "R3.2.3", "R3.2.4"] }, { title: "Electrochemical cells", codes: ["R3.2.5", "R3.2.6", "R3.2.7", "R3.2.8"] },
    { title: "Redox in organic chemistry", codes: ["R3.2.9", "R3.2.10", "R3.2.11"] }, { title: "Standard electrode potentials", codes: ["R3.2.12", "R3.2.13", "R3.2.14"] }, { title: "Electrolysis", codes: ["R3.2.15", "R3.2.16"] } ] },
  { id: "radicals", title: "Radicals", section: "Reactivity", clusters: [
    { title: "Radicals and homolytic fission", codes: ["R3.3.1", "R3.3.2"] }, { title: "Radical substitution", codes: ["R3.3.3"] } ] },
  { id: "polar", title: "Nucleophiles and electrophiles", section: "Reactivity", clusters: [
    { title: "Nucleophiles and nucleophilic substitution", codes: ["R3.4.1", "R3.4.2", "R3.4.9", "R3.4.10"] }, { title: "Heterolytic fission", codes: ["R3.4.3"] },
    { title: "Electrophiles and electrophilic addition", codes: ["R3.4.4", "R3.4.5", "R3.4.11", "R3.4.12"] }, { title: "Lewis acids, bases and complexes", codes: ["R3.4.6", "R3.4.7", "R3.4.8"] },
    { title: "Electrophilic substitution of benzene", codes: ["R3.4.13"] } ] },
];
