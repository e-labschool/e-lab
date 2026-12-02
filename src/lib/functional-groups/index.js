// FUNCTIONAL-GROUP RECOGNITION LIBRARY (standalone: no engine, no React, no three).  Reusable by any simulation (Functional Group Studio, Polymer Studio ...).
//   import { analyseMolecule, recogniseGroups, structuralFeatures, principalGroups, classifyGroup, classifyAll, GROUP_TYPES } from "src/lib/functional-groups/index.js";
// Input: a molecular graph { atoms: [{ id, el }], bonds: [{ id, a, b, order, aromatic? }] } with explicit hydrogens (aromatic bonds: order 1.5 + aromatic: true).
export { recogniseGroups, structuralFeatures, analyseMolecule, principalGroups, hasRing, GROUP_TYPES, GROUP_ORDER } from "./recognise.js";
export { classifyGroup, classifyAll } from "./classify.js";
export { indexGraph, nbrs, elOf, hydrogensOn, heavyNbrs } from "./graph.js";
