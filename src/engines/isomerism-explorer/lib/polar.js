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

// ---- Stage 6 rework: ONE description of the three planes, shared by the 3D scene, the end-on dial and the readouts ---------------------------------------------------
/** The polariser's transmission axis (degrees, same sign convention as alpha and beta).  Fixed at 0 = vertical; the analyser angle beta is measured from it. */
export const POL_ANGLE = 0;
/** The three planes of the instrument for a state: the polariser axis, the plane of the light LEAVING THE TUBE (polariser axis turned by the sample rotation alpha) and the analyser axis. */
export const axesOf = ({ alpha = 0, beta = 90 }) => ({ pol: POL_ANGLE, plane: POL_ANGLE + alpha, ana: beta });
/** Wrap any angle to the half-turn [0, 180): axes have no arrow head, so theta and theta + 180 are the same axis. */
export const wrap180 = (a) => ((a % 180) + 180) % 180;
/** Acute angle (0..90 degrees) between the plane of the light and the analyser axis: the theta of Malus's law. */
export const malusAngle = (beta, alpha) => Math.abs(wrap180(beta - alpha + 90) - 90);
/** Malus's law written with that acute angle: I / I0 = cos^2(theta).  Identical to intensity(); used to label the readout. */
export const malusIntensity = (beta, alpha) => Math.cos((malusAngle(beta, alpha) * Math.PI) / 180) ** 2;
/** Electric-field amplitude that continues beyond the analyser relative to the light entering it: |cos theta| (intensity goes with the square). */
export const amplitudeAfter = (beta, alpha) => Math.abs(Math.cos(((beta - alpha) * Math.PI) / 180));
/** End-on dial: the axis at `theta` as an SVG segment centred on the origin (x right, y DOWN).  Observer at +x looking at the source: right = -z, up = +y. */
export const dialLine = (theta, R = 46) => { const t = (theta * Math.PI) / 180; return { x1: -R * Math.sin(t), y1: R * Math.cos(t), x2: R * Math.sin(t), y2: -R * Math.cos(t) }; };
/** Inverse of the dial / planeDir convention: angle (degrees, clockwise from vertical, observer at +x) of the point (y, z) in the plane perpendicular to the beam. */
export const angleOfPoint = (y, z) => (Math.atan2(-z, y) * 180) / Math.PI;
/** Dragging the analyser: `pointerAngle` is the angle of the pointer about the analyser centre; `offset` = beta - pointerAngle at the moment the drag started (no jump).  Result in [0, 180). */
export const dragBeta = (pointerAngle, offset) => wrap180(pointerAngle + offset);
/** Angle of a dial / axis segment measured from vertical clockwise (screen y down), folded to [0, 180).  Used by the tests to read the DOM and projected 3D axes alike. */
export const segAngle = (dx, dy) => wrap180((Math.atan2(dx, -dy) * 180) / Math.PI);
/** Fraction (0..1) of the unpolarised waves' energy passed by the polariser is 1/2 on average; per wave of plane `a` the passed amplitude is |cos(a - POL_ANGLE)|. */
export const polarisedPassed = (a) => Math.abs(Math.cos(((a - POL_ANGLE) * Math.PI) / 180));
export const UNPOLARISED_PLANES = [0, 22.5, 45, 67.5, 90, 112.5, 135, 157.5];
