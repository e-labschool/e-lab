// Element table of the Hydrocarbon Studio graph engine.  Only C and H are exposed in the current toolkit, but the graph
// engine is element-agnostic (valence per element) so later organic simulations (O, N, halogens) can extend this table.
export const ELEMENTS = Object.freeze({
  H: Object.freeze({ symbol: "H", z: 1, valence: 1, mass: 1.008, name: "hydrogen" }),
  C: Object.freeze({ symbol: "C", z: 6, valence: 4, mass: 12.011, name: "carbon" }),
});
export const TOOLKIT_ELEMENTS = Object.freeze(["C", "H"]);
export const valenceOf = (el) => ELEMENTS[el]?.valence ?? 0;
export const massOf = (el) => ELEMENTS[el]?.mass ?? 0;
export const atomicNumber = (el) => ELEMENTS[el]?.z ?? 0;
/** Bond orders: aromatic bonds carry order 1.5 so that the plain "sum of bond orders = valence" rule also holds for benzene
 *  (two aromatic bonds + one single bond = 4).  They are flagged `aromatic: true` and never counted as localised pi bonds. */
export const AROMATIC_ORDER = 1.5;
