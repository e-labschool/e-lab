// RELATIVE initial rates (spec 23).  Only the proportionality of the rate law is encoded: SN2 rate = k[RX][Nu], SN1 rate = k[RX].  k is never given a value; the numbers
// shown are dimensionless multiples of the starting condition, so doubling a concentration visibly doubles (or does not change) the rate.
export function relativeRate(mech, { rx = 1, nu = 1 } = {}) { return mech === "sn2" ? rx * nu : rx; }
export const rateLaw = (mech) => (mech === "sn2" ? "rate = k[RX][Nu]" : "rate = k[RX]");
export const rateOrder = (mech) => (mech === "sn2" ? "second order overall: first order in each reactant" : "first order overall: the slow step involves only the substrate");
/** The doubling demonstration: returns { doubleRx, doubleNu } as multiples of the reference rate. */
export function doublingDemo(mech) { const r0 = relativeRate(mech); return { doubleRx: relativeRate(mech, { rx: 2 }) / r0, doubleNu: relativeRate(mech, { nu: 2 }) / r0, both: relativeRate(mech, { rx: 2, nu: 2 }) / r0 }; }
export const TAKEAWAYS = {
  sn2: ["One concerted step: the nucleophile attacks as the leaving group departs; there is no intermediate.", "The nucleophile approaches from the side opposite the leaving group (backside attack).", "The three other groups flip like an umbrella in the wind: the configuration at the carbon is inverted.", "The rate depends on both the substrate and the nucleophile.", "Bulky groups near the carbon block the backside, so the order is methyl > primary > secondary, and tertiary is not offered an SN2 pathway here."],
  sn1: ["Two steps: the leaving group departs first (slow), then the nucleophile attacks the carbocation.", "The carbocation is a real intermediate: planar, three σ bonds, an empty p orbital, a positive charge.", "The nucleophile can attack either face of the planar carbocation, so a chiral substrate is expected to give a mixture of configurations (not always an exact 50:50 split).", "The rate depends on the substrate only.", "A neutral nucleophile such as water ends up protonated, and a second molecule of base removes that proton."],
};
