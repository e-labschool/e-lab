// OPTICAL ACTIVITY (illustrative model).  A polarimeter measures how far a sample turns the plane of plane-polarised light.
//   pct      percentage of the (+) enantiomer in an enantiomer mixture (0..100); the rest is (-)
//   ee       enantiomeric excess = |%(+) - %(-)| = |2 pct - 100|  (percent)
//   alpha    observed rotation in degrees: ILLUSTRATIVE scale of +/-30 degrees for a pure enantiomer, proportional to the excess.  The real specific rotation of a
//            compound is a measured property that cannot be predicted from R / S and is NOT given here (SCALE is a teaching value, labelled as such).
// Sign convention: positive = clockwise as seen by an observer looking toward the light source = dextrorotatory (+).
// Instrument: analyser angle beta (degrees, same sign convention) measured from the polariser axis.  beta = 90 is the CROSSED position (dark with an empty tube).
export const SCALE = 30;
export const clampPct = (p) => Math.min(100, Math.max(0, p));
export const fractions = (pct) => ({ plus: clampPct(pct) / 100, minus: 1 - clampPct(pct) / 100 });
export const eePercent = (pct) => Math.abs(2 * clampPct(pct) - 100);
export const excessOf = (pct) => (pct > 50 ? "(+)" : pct < 50 ? "(−)" : "none");
export const rotationDeg = (pct, scale = SCALE) => scale * (2 * clampPct(pct) / 100 - 1);
/** Percent (+) for a given enantiomeric excess in favour of "+" or "-". */
export const pctFromEE = (ee, side = "+") => (side === "+" ? 50 + ee / 2 : 50 - ee / 2);
/** Malus's law: relative transmitted intensity of light polarised at `alpha` through an analyser at `beta`. */
export const intensity = (beta, alpha) => Math.cos(((beta - alpha) * Math.PI) / 180) ** 2;
/** Analyser angle of the darkest field (the reading position): crossed (90) turned by alpha. */
export const darkestBeta = (alpha) => 90 + alpha;
/** Rotation read from an analyser setting at extinction. */
export const readingFromBeta = (beta) => beta - 90;
/** Direction (in the plane perpendicular to the beam along +x) of light polarised at `theta` degrees clockwise from vertical, seen by an observer at +x looking at the source: [y, z]. */
export const planeDir = (theta) => { const t = (theta * Math.PI) / 180; return [Math.cos(t), -Math.sin(t)]; };
/** Plane angle of the light at position x along the tube (tube from x0 to x1): the plane turns steadily through the sample. */
export const planeAt = (x, x0, x1, alpha) => alpha * Math.min(1, Math.max(0, (x - x0) / (x1 - x0)));
export const describe = (pct) => { const a = rotationDeg(pct); if (Math.abs(a) < 1e-9) return pct === 50 ? "no net rotation: a racemic mixture, the rotations of the two enantiomers cancel" : "no rotation"; return a > 0 ? "dextrorotatory (+): turns the plane clockwise" : "laevorotatory (−): turns the plane anticlockwise"; };
export const PRESETS = [{ id: "plus", label: "Pure (+) enantiomer", pct: 100 }, { id: "racemic", label: "Racemic mixture", pct: 50 }, { id: "minus", label: "Pure (−) enantiomer", pct: 0 }, { id: "achiral", label: "Achiral compound", pct: null }];
