// EQUATION TEXT.  Every formula comes from identify() of a real graph, so the equation always matches the species in the scene.
import { template, radicalTemplate, identify } from "./molecules.js";
import { envOf } from "./presets.js";
import { HALOGENS } from "../data/chemdata.js";

const idOf = (t) => identify(t.graph, t.graph.atoms.map((a) => a.id));
const sup = (n, s) => (n > 1 ? `${n}${s}` : s);
export const eqText = (reactants, products) => `${reactants.map((r) => r.display ?? r).join(" + ")} → ${products.map((r) => r.display ?? r).join(" + ")}`;
/** The elementary equation of a stage for the current example (substrate smiles, halogen X, environment key). */
export function stageEquation(stage, smiles, X, envKey) {
  const H = HALOGENS[X]; const sub = idOf(template(smiles)); const env = envOf(smilesToId(smiles), X, envKey); void env;
  return build(stage, smiles, X, envKey, H, sub);
}
const smilesToId = (s) => ({ C: "methane", CC: "ethane", CCC: "propane", CCCC: "butane", "CC(C)C": "isobutane", CCCCC: "pentane" }[s] ?? "methane");
function build(stage, smiles, X, envKey, H, sub) {
  const t = template(smiles); const envs = envsFor(smiles, X); const env = envs.find((e) => e.key === envKey) ?? envs[0]; const hId = env.hydrogens[0]; const rad = idOf(radicalTemplate(smiles, hId)); const prod = identify(env.product, env.product.atoms.map((a) => a.id));
  const x = { display: `${X}•` }; const x2 = { display: H.molecule }; const hx = { display: H.hx }; void t;
  if (stage === "initiation") return { reactants: [x2], products: [{ display: `2${X}•` }], text: `${H.molecule} → 2${X}•` };
  if (stage === "prop1") return { reactants: [x, sub], products: [hx, rad], text: eqText([x, sub], [hx, rad]) };
  if (stage === "prop2") return { reactants: [rad, x2], products: [prod, x], text: eqText([rad, x2], [prod, x]) };
  return { reactants: [], products: [], text: `${rad.display} + ${X}• → ${prod.display};  ${X}• + ${X}• → ${H.molecule};  ${rad.display} + ${rad.display} → R–R` };
}
import { hydrogenEnvironments } from "./hydrogens.js";
const envsFor = (smiles, X) => hydrogenEnvironments(template(smiles).graph, X);
export function overallEquation(smiles, X, envKey) { const H = HALOGENS[X]; const sub = idOf(template(smiles)); const envs = envsFor(smiles, X); const env = envs.find((e) => e.key === envKey) ?? envs[0]; const prod = identify(env.product, env.product.atoms.map((a) => a.id)); return { text: `${sub.display} + ${H.molecule} → ${prod.display} + ${H.hx}`, product: prod, substrate: sub }; }
export { sup };
