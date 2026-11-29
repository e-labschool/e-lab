// Qualitative SN1 / SN2 comparison and the "Predict the mechanism" scenarios (spec 22-24).  Everything is qualified ("usually", "tends to"); no percentages, rate
// constants or yields.  Elimination and other mechanisms are out of scope for this simulation and are named as such where they matter.
export const COMPARE_ROWS = [
  ["Number of steps", "One concerted step", "Two steps (three with a neutral nucleophile that must lose a proton)"],
  ["Intermediate", "None: a transition state only", "A carbocation intermediate (a real minimum on the energy profile)"],
  ["What the rate depends on", "Both the substrate and the nucleophile (second order overall)", "The substrate only, because ionisation is the slow step (first order)"],
  ["Substrate trend", "Methyl > primary > secondary; tertiary is very slow because the backside is blocked", "Tertiary > secondary; primary and methyl are very slow because the carbocation is unstable"],
  ["Nucleophile", "A stronger, more reactive nucleophile speeds it up", "Little effect on the rate; often a weak nucleophile such as water"],
  ["Stereochemistry at a stereocentre", "Inversion of configuration at the reacting carbon", "No inversion rule: either face of the planar carbocation can be attacked, so a chiral substrate gives a mixture of configurations (not always exactly equal)"],
  ["Solvent (qualitative)", "Polar aprotic solvents tend to favour it", "Polar protic solvents tend to favour it by stabilising the ions"],
  ["Rearrangement", "Not expected", "Possible if a more stable carbocation can form by a hydride or methyl shift (not modelled here)"],
];

export const SCENARIOS = [
  { id: "p1", substrate: "bromomethane", nuc: "cyanide ion", solvent: "a polar aprotic solvent", answer: "sn2", why: "A methyl carbon is easy to approach from the back, a methyl carbocation would be very unstable, and cyanide is a strong nucleophile. This points to SN2." },
  { id: "p2", substrate: "2-bromo-2-methylpropane", nuc: "water", solvent: "water (polar protic)", answer: "sn1", why: "The tertiary carbon is crowded, so backside attack is blocked, while the tertiary carbocation is relatively stable. Water is a weak nucleophile and a polar protic solvent stabilises the ions. This points to SN1." },
  { id: "p3", substrate: "(S)-2-bromobutane", nuc: "iodide ion", solvent: "acetone (polar aprotic)", answer: "sn2", why: "A secondary carbon with a good nucleophile in a polar aprotic solvent usually reacts by SN2, with inversion of configuration." },
  { id: "p4", substrate: "2-bromopropane", nuc: "water", solvent: "a water and ethanol mixture", answer: "either", why: "A secondary substrate with a weak nucleophile in a polar protic solvent sits between the two cases. Both mechanisms can contribute, and the balance depends on the conditions. (Elimination also competes, but it is outside this simulation.)" },
  { id: "p5", substrate: "1-bromo-2,2-dimethylpropane (neopentyl bromide)", nuc: "hydroxide ion", solvent: "a polar solvent", answer: "neither", why: "The carbon is primary, but the neighbouring tertiary carbon blocks the backside, so SN2 is very slow; a primary carbocation would be very unstable, so SN1 is slow as well. Neither is fast under ordinary conditions." },
];
export const CHOICES = [{ id: "sn1", label: "SN1" }, { id: "sn2", label: "SN2" }, { id: "either", label: "Both can compete" }, { id: "neither", label: "Neither is fast" }];
