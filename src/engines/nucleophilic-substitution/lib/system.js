// SYSTEM BUILDER: turns an example (substrate SMILES + nucleophile id) into ONE molecular system with persistent atom ids and the validated sequence of
// STATES (graphs) the reaction passes through.  Substrate atoms keep the ids a1.. of the SMILES reader, the nucleophile is n1.., the proton acceptor m1...
// The reaction FRAME has the reacting carbon C at the origin and the carbon-leaving-group axis along +z (the leaving group at +z).
import { parseSmiles } from "../../isomerism-explorer/lib/smiles.js";
import { embed } from "../../isomerism-explorer/lib/embed.js";
import { qFromTo, qRotate, sub, norm, dot, cross, len } from "../../isomerism-explorer/lib/vec.js";
import { neighbours } from "../../hydrocarbon-studio/lib/molecularGraph.js";
import { transform, validateMolecule, conserved } from "../../../lib/reactions/chem.js";
import { NUCLEOPHILES, PROTON_ACCEPTOR, LEAVING_GROUPS } from "../data/species.js";

const HALOGENS = new Set(["F", "Cl", "Br", "I"]);
const mergeSpecies = (g, spec, prefix, offset) => {
  const ids = spec.atoms.map((a) => ({ ...a, id: prefix + a.id.slice(1) })); const bonds = spec.bonds.map(([a, b, o], i) => ({ id: `${prefix}b${i + 1}`, a: prefix + a.slice(1), b: prefix + b.slice(1), order: o, aromatic: false }));
  void offset; return { ...g, atoms: [...g.atoms, ...ids], bonds: [...g.bonds, ...bonds] };
};
const subtree = (g, start, block) => { const seen = new Set([block, start]); const st = [start]; while (st.length) { const x = st.pop(); for (const n of neighbours(g, x)) if (!seen.has(n.other)) { seen.add(n.other); st.push(n.other); } } seen.delete(block); return [...seen]; };

/** Reference geometry of the substrate in the reaction frame + the roles of every atom.  Pure and deterministic. */
export function buildSubstrate(smiles) {
  const parsed = parseSmiles(smiles); const g0 = { ...parsed.graph, atoms: parsed.graph.atoms.map((a) => ({ ...a, charge: 0 })) };
  const coords0 = embed(parsed, { align: false });
  const X = g0.atoms.find((a) => HALOGENS.has(a.el)); if (!X) throw new Error("substrate has no halogen");
  const C = neighbours(g0, X.id).find((n) => g0.atoms.find((a) => a.id === n.other).el === "C").other;
  const q = qFromTo(sub(coords0[X.id], coords0[C]), [0, 0, 1]); const o = coords0[C]; const ref = {};
  for (const a of g0.atoms) ref[a.id] = qRotate(q, sub(coords0[a.id], o));
  // The isomerism embedder has no carbon-halogen entry in its length table; the reacting bond uses the educational standard length (C-Cl 1.77, C-Br 1.94, C-I 2.14 A).
  ref[X.id] = [0, 0, LEAVING_GROUPS[X.el].bondLength];
  const retained = neighbours(g0, C).filter((n) => n.other !== X.id).map((n) => { const p = ref[n.other]; const l = len(p); return { id: n.other, group: subtree(g0, n.other, C), phi: Math.atan2(p[1], p[0]), gamma0: Math.acos(Math.max(-1, Math.min(1, p[2] / l))), len: l, el: g0.atoms.find((a) => a.id === n.other).el }; });
  return { graph: g0, ref, C, X: X.id, lgEl: X.el, retained, tetra: parsed.tetra };
}

/** The full system for an example.  `states` are the graphs at the start of every elementary step plus the final one. */
export function buildSystem(ex) {
  const sub0 = buildSubstrate(ex.substrate); const nuc = NUCLEOPHILES[ex.nuc]; if (!nuc) throw new Error(`unknown nucleophile ${ex.nuc}`);
  let g = mergeSpecies(sub0.graph, nuc, "n"); g = { ...g, nextBond: 1000 };
  const neutralNu = nuc.charge === 0; const base = neutralNu ? PROTON_ACCEPTOR[nuc.id] : null;
  if (base) g = mergeSpecies(g, nuc, "m");
  const Nu = "n1"; const C = sub0.C; const X = sub0.X; const mech = ex.mech;
  const R = g; const states = [R]; const steps = [];
  if (mech === "sn2") {
    const P = transform(R, { removeBonds: [[C, X]], addBonds: [[Nu, C, 1]], addCharge: { [Nu]: 1, [X]: -1 } }); states.push(P);
    steps.push({ kind: "sn2", breaking: [C, X], forming: [Nu, C], handle: "nu", arrows: "sn2" });
  } else {
    const I = transform(R, { removeBonds: [[C, X]], addCharge: { [C]: 1, [X]: -1 } }); const P = transform(I, { addBonds: [[Nu, C, 1]], addCharge: { [C]: -1, [Nu]: 1 } });
    states.push(I, P); steps.push({ kind: "ionise", breaking: [C, X], handle: "lg", arrows: "ionise" }, { kind: "capture", forming: [Nu, C], handle: "nu", arrows: "capture" });
  }
  if (base) {
    const last = states[states.length - 1]; const H = nuc.atoms.filter((a) => a.el === "H")[0].id; const donorH = "n" + H.slice(1); const B = "m1";
    const T = transform(last, { removeBonds: [[Nu, donorH]], addBonds: [[B, donorH, 1]], addCharge: { [Nu]: -1, [B]: 1 } }); states.push(T);
    steps.push({ kind: "proton", donor: Nu, hydrogen: donorH, base: B, handle: "base", arrows: "proton" });
  }
  return { ...sub0, ex, mech, lgName: LEAVING_GROUPS[sub0.lgEl].name, graph: R, states, steps, nuc, Nu, nuAtoms: nuc.atoms.map((a) => "n" + a.id.slice(1)), baseAtoms: base ? nuc.atoms.map((a) => "m" + a.id.slice(1)) : [], baseSpec: base ? nuc : null, baseName: base };
}

/** Validation used by the tests AND at runtime (an invalid system is never rendered). */
export function validateSystem(sys) {
  const problems = []; sys.states.forEach((s, i) => { const v = validateMolecule(s); if (!v.ok) problems.push(`state ${i}: ${v.problems.join("; ")}`); });
  for (let i = 0; i + 1 < sys.states.length; i += 1) if (!conserved(sys.states[i], sys.states[i + 1])) problems.push(`state ${i} -> ${i + 1} does not conserve atoms / charge / electron pairs`);
  return { ok: problems.length === 0, problems };
}
export { sub, norm, dot, cross, len };
