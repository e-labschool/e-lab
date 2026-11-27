import { buildModel } from "./model.js";
import { neighbours } from "../../hydrocarbon-studio/lib/molecularGraph.js";
import { superimpose, applySuperposition } from "./align.js";

const heavyIds = (g) => g.atoms.filter((a) => a.el !== "H").map((a) => a.id);
/** Both tautomers in ONE frame (the enol is rotated onto the keto by a proper rotation fitted on the shared heavy skeleton), and a hydrogen pairing:
 *  every H is paired with the H on the same heavy atom; the migrating H (left over) is paired with the leftover H of the other form. */
export function tautomerFrame(ketoId, enolId) {
  const k = buildModel(ketoId, { relax: false }); const e = buildModel(enolId, { relax: false }); const hk = heavyIds(k.graph); const he = heavyIds(e.graph);
  const t = superimpose(he.map((id) => e.coords[id]), hk.map((id) => k.coords[id])); const ec = {}; for (const id of Object.keys(e.coords)) ec[id] = applySuperposition(t, e.coords[id]);
  const Hof = (m, h) => m.graph.atoms.filter((a) => a.el === "H" && neighbours(m.graph, a.id)[0].other === h).map((a) => a.id);
  const pairs = { keto2enol: {}, enol2keto: {} }; const leftK = []; const leftE = [];
  hk.forEach((hid, i) => { const A = Hof(k, hid); const B = Hof(e, he[i]); const m = Math.min(A.length, B.length); for (let q = 0; q < m; q += 1) { pairs.keto2enol[A[q]] = B[q]; pairs.enol2keto[B[q]] = A[q]; } leftK.push(...A.slice(m)); leftE.push(...B.slice(m)); });
  leftK.forEach((a, q) => { pairs.keto2enol[a] = leftE[q]; pairs.enol2keto[leftE[q]] = a; });
  return { keto: { graph: k.graph, coords: k.coords, entry: k.entry }, enol: { graph: e.graph, coords: ec, entry: e.entry }, hk, he, pairs, migrating: leftK[0], migratingTo: leftE[0] };
}
