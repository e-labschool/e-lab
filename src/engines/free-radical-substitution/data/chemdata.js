// REFERENCE DATA of the Free Radical Substitution simulation.  Every number has a stated source or is explicitly marked "illustrative".  NOTHING here is a computed
// transition-state geometry, an activation energy, a rate constant or a product ratio.
//
// BOND LENGTHS (angstrom, used only to DRAW ball-and-stick models): standard tables / NIST CCCBDB experimental values for the free molecules.
//   C-H 1.09, C-C 1.54, C-Cl 1.77, C-Br 1.94 (standard organic tables, as in the Isomerism Explorer); H-H 0.74, H-Cl 1.27, H-Br 1.41, Cl-Cl 1.99, Br-Br 2.28 (NIST CCCBDB, rounded).
// ILLUSTRATIVE geometry parameters (the separations of the "idealised educational transition state" and of the start of the approach) are teaching choices, labelled
// as such in the interface.  They are not measurements and not computed.
//
// AVERAGE BOND ENTHALPIES (kJ mol^-1, standard data-booklet table; AVERAGES over many molecules, so only rough estimates for a particular bond):
//   C-H 414, C-C 346, H-H 436, Cl-Cl 242, Br-Br 193, H-Cl 431, H-Br 366, C-Cl 324, C-Br 285.
export const BOND_LENGTH = Object.freeze({ "C-H": 1.09, "C-C": 1.54, "C-Cl": 1.77, "Br-C": 1.94, "H-H": 0.74, "Cl-H": 1.27, "Br-H": 1.41, "Cl-Cl": 1.99, "Br-Br": 2.28 });
export const bondLength = (a, b) => BOND_LENGTH[[a, b].sort().join("-")] ?? 1.5;
export const BOND_ENTHALPY = Object.freeze({ "C-H": 414, "C-C": 346, "H-H": 436, "Cl-Cl": 242, "Br-Br": 193, "Cl-H": 431, "Br-H": 366, "C-Cl": 324, "Br-C": 285 });
export const bondEnthalpy = (a, b) => BOND_ENTHALPY[[a, b].sort().join("-")] ?? null;
export const ENTHALPY_SOURCE = "average bond enthalpies from a standard data-booklet table (kJ mol⁻¹)";
export const HALOGENS = Object.freeze({
  Cl: { el: "Cl", name: "chlorine", radical: "chlorine radical", hydride: "hydrogen chloride", prefix: "chloro", molecule: "Cl₂", hx: "HCl" },
  Br: { el: "Br", name: "bromine", radical: "bromine radical", hydride: "hydrogen bromide", prefix: "bromo", molecule: "Br₂", hx: "HBr" },
});
export const isHalogen = (el) => el === "Cl" || el === "Br";
/** ILLUSTRATIVE idealised separations (angstrom) of the transition-state geometry and the start of the approach; see the note above. */
export const TS_MODEL = Object.freeze({
  hat: { Cl: { at: 0.42, d1: 1.35, d2: 1.55 }, Br: { at: 0.58, d1: 1.55, d2: 1.5 }, start: 3.2, finalCH: 3.0 },
  transfer: { Cl: { at: 0.4, d1: 2.45, d2: 2.15 }, Br: { at: 0.4, d1: 2.6, d2: 2.45 }, start: 3.6, finalXX: 3.3 },
  recombine: { start: 3.6 },
  fission: { final: 3.8 },
});
export const KAPPA = 5; // angstrom of approach per unit of the reaction coordinate in the approach region (xi < 0)
export const XI_MIN = -0.3;
/** Ball radii of the ball-and-stick model (scene units = angstrom; the same table as the Isomerism Explorer). */
export const BALL_R = Object.freeze({ H: 0.24, C: 0.38, N: 0.37, O: 0.36, F: 0.32, Cl: 0.46, Br: 0.5, I: 0.56 });
