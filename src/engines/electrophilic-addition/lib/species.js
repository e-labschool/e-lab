// SPECIES of Electrophilic Addition: molecular graphs (hydrocarbon-studio format + formal charge) with reference 3D geometry.  Alkenes come from SMILES through the
// Isomerism Explorer's embedder (cis / trans tags honoured) and are oriented so that the C=C axis is x and the plane normal is y (the face of the alkene points up).
import { parseSmiles } from "../../isomerism-explorer/lib/smiles.js";
import { embed } from "../../isomerism-explorer/lib/embed.js";
import { qFromTo, qRotate, add, sub, scale, norm, centroid } from "../../isomerism-explorer/lib/vec.js";
import { alkenePlane, bl, DEG } from "./geom.js";

const cache = new Map();
const A = (i, el, charge = 0) => ({ id: `a${i}`, el, charge, rad: 0 });
const B = (i, a, b, order = 1) => ({ id: `b${i}`, a: `a${a}`, b: `a${b}`, order, aromatic: false });
const mk = (atoms, bonds, coords) => ({ graph: { atoms, bonds, nextBond: bonds.length + 1 }, coords: Object.fromEntries(atoms.map((a, i) => [a.id, coords[i]])) });
const centred = (t) => { const c = centroid(Object.values(t.coords)); for (const k of Object.keys(t.coords)) t.coords[k] = sub(t.coords[k], c); return t; };

export const ALKENE_LIST = Object.freeze([
  { id: "ethene", smiles: "C=C", label: "CH₂=CH₂", name: "ethene" },
  { id: "propene", smiles: "CC=C", label: "CH₃CH=CH₂", name: "propene" },
  { id: "but-1-ene", smiles: "C=CCC", label: "CH₂=CHCH₂CH₃", name: "but-1-ene" },
  { id: "cis-but-2-ene", smiles: "C/C=C\\C", label: "cis-CH₃CH=CHCH₃", name: "cis-but-2-ene (Z)" },
  { id: "trans-but-2-ene", smiles: "C/C=C/C", label: "trans-CH₃CH=CHCH₃", name: "trans-but-2-ene (E)" },
  { id: "2-methylpropene", smiles: "CC(C)=C", label: "(CH₃)₂C=CH₂", name: "2-methylpropene" },
  { id: "2-methylbut-2-ene", smiles: "CC=C(C)C", label: "(CH₃)₂C=CHCH₃", name: "2-methylbut-2-ene" },
  { id: "cyclohexene", smiles: "C1=CCCCC1", label: "C₆H₁₀", name: "cyclohexene" },
]);
export const alkeneById = (id) => ALKENE_LIST.find((a) => a.id === id);
/** The C=C bond of a graph: { bond, Ca, Cb } (Ca = the end with the lower id) or null. */
export function doubleBond(g) { const b = g.bonds.find((x) => x.order === 2 && g.atoms.find((a) => a.id === x.a).el === "C" && g.atoms.find((a) => a.id === x.b).el === "C"); return b ? { bond: b, Ca: b.a, Cb: b.b } : null; }

function alkeneTemplate(smiles) {
  const parsed = parseSmiles(smiles); const g = { ...parsed.graph, atoms: parsed.graph.atoms.map((a) => ({ ...a, charge: 0, rad: 0 })) };
  const co = embed({ ...parsed, graph: g }, { align: false }); const db = doubleBond(g); const { axis, n } = alkenePlane(g, co, db.Ca, db.Cb);
  const q1 = qFromTo(axis, [1, 0, 0]); const n1 = qRotate(q1, n); const q2 = qFromTo(n1, [0, 1, 0]); const rot = (p) => qRotate(q2, qRotate(q1, p)); const coords = {}; for (const id of Object.keys(co)) coords[id] = rot(co[id]);
  return centred({ graph: g, coords });
}
const hx = (X) => { const r = bl("H", X); return mk([A(1, "H"), A(2, X)], [B(1, 1, 2)], [[-r / 2, 0, 0], [r / 2, 0, 0]]); };
const x2 = (X) => { const r = bl(X, X); return mk([A(1, X), A(2, X)], [B(1, 1, 2)], [[-r / 2, 0, 0], [r / 2, 0, 0]]); };
const water = () => { const r = 0.96; const h = 52.25 * DEG; return centred(mk([A(1, "O"), A(2, "H"), A(3, "H")], [B(1, 1, 2), B(2, 1, 3)], [[0, 0, 0], [r * Math.sin(h), -r * Math.cos(h), 0], [-r * Math.sin(h), -r * Math.cos(h), 0]])); };
const hydronium = () => { const r = 0.98; const y = -0.30 * r; const rr = 0.954 * r; return centred(mk([A(1, "O", 1), A(2, "H"), A(3, "H"), A(4, "H")], [B(1, 1, 2), B(2, 1, 3), B(3, 1, 4)], [[0, 0, 0], ...[0, 1, 2].map((k) => [rr * Math.cos((k * 2 * Math.PI) / 3), y, rr * Math.sin((k * 2 * Math.PI) / 3)])])); };
const halide = (X) => mk([A(1, X, -1)], [], [[0, 0, 0]]);
/** Template of a species by key: an alkene id, "HBr" "HCl" "HI", "Br2" "Cl2", "H2O", "H3O+", "Br-" "Cl-" "I-". */
export function template(key) {
  if (cache.has(key)) return cache.get(key); let t; const al = alkeneById(key);
  if (al) t = alkeneTemplate(al.smiles); else if (/^H(Cl|Br|I)$/.test(key)) t = centred(hx(key.slice(1))); else if (/^(Cl|Br)2$/.test(key)) t = centred(x2(key.slice(0, -1)));
  else if (key === "H2O") t = water(); else if (key === "H3O+") t = hydronium(); else if (/^(Cl|Br|I)-$/.test(key)) t = halide(key.slice(0, -1)); else throw new Error(`unknown species ${key}`);
  cache.set(key, t); return t;
}
/** Put a template into a scene: atom ids get `prefix`; coordinates stay local to the body. */
export function instantiate(t, prefix) {
  const atoms = t.graph.atoms.map((a) => ({ id: prefix + a.id, el: a.el, charge: a.charge ?? 0, rad: 0 })); const bonds = t.graph.bonds.map((b) => ({ id: prefix + b.id, a: prefix + b.a, b: prefix + b.b, order: b.order, aromatic: false }));
  const local = {}; for (const id of Object.keys(t.coords)) local[prefix + id] = [...t.coords[id]]; return { atoms, bonds, local };
}
export const TRAY = Object.freeze({
  alkenes: ALKENE_LIST.map((a) => ({ key: a.id, label: a.label, name: a.name, group: "alkene" })),
  reagents: [{ key: "HBr", label: "HBr", name: "hydrogen bromide" }, { key: "HCl", label: "HCl", name: "hydrogen chloride" }, { key: "HI", label: "HI", name: "hydrogen iodide" }, { key: "Br2", label: "Br₂", name: "bromine" }, { key: "Cl2", label: "Cl₂", name: "chlorine" }, { key: "H3O+", label: "H₃O⁺", name: "acid catalyst (oxonium ion)" }, { key: "H2O", label: "H₂O", name: "water" }],
});
export { norm, add, scale };
