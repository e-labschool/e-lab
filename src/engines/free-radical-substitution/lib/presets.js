// SCENE PRESETS: which species the workspace holds for each stage, and how a stage reuses what is already in the scene (the methyl radical made in
// Propagation 1 IS the radical used in Propagation 2: stages never swap in an unrelated molecule when the real one is available).
import { qFromTo, norm, sub } from "../../isomerism-explorer/lib/vec.js";
import { neighbours } from "../../hydrocarbon-studio/lib/molecularGraph.js";
import { template } from "./molecules.js";
import { hydrogenEnvironments } from "./hydrogens.js";
import { radicalAxis } from "./geom.js";
import { getSubstrate } from "../data/examples.js";

export const STAGES = [{ id: "initiation", label: "Initiation" }, { id: "prop1", label: "Propagation 1" }, { id: "prop2", label: "Propagation 2" }, { id: "termination", label: "Termination" }];
const SPOTS = [[-4.2, 0, 0], [4.2, 0, 0], [-4.2, 2.8, 0], [4.2, 2.8, 0], [0, 3.2, 0], [0, -3.1, 0], [-4.2, -2.8, 0], [4.2, -2.8, 0], [-7.2, 0, 0], [7.2, 0, 0], [-7.2, 2.8, 0], [7.2, 2.8, 0]];
const center = (scene, body) => body.pos;
export function freeSpot(scene, avoid = []) { const pts = [...scene.bodies.values()].map((b) => b.pos).concat(avoid); for (const s of SPOTS) if (pts.every((p) => Math.hypot(p[0] - s[0], p[1] - s[1], p[2] - s[2]) > 3.3)) return [...s]; return [(scene.bodies.size % 5) * 2 - 4, -3.2 - Math.floor(scene.bodies.size / 5) * 2.2, 0]; }
const prefixOf = (body) => `${body.atoms[0].split(".")[0]}.`;
/** Rotate a freshly added body so that local direction `dir` points along world `to`. */
export function orient(scene, bodyId, localDir, to) { const b = scene.bodies.get(bodyId); b.quat = qFromTo(norm(localDir), norm(to)); scene._f = null; }
/** Turn the substrate so a hydrogen of environment `env` (a template atom id) faces +x (towards a radical coming from the right). */
function faceHydrogen(scene, bodyId, smiles, hId, to = [1, 0, 0]) { const t = template(smiles); const host = neighbours(t.graph, hId)[0].other; const b = scene.bodies.get(bodyId); const pre = prefixOf(b); orient(scene, bodyId, sub(b.local[pre + hId], b.local[pre + host]), to); }
function radicalFacing(scene, bodyId, to) { const b = scene.bodies.get(bodyId); const g = scene.graph; const c = b.atoms.find((id) => { const a = g.atoms.find((x) => x.id === id); return a.el === "C" && (a.rad ?? 0) > 0; }); if (!c) return; const nb = neighbours(g, c).map((n) => n.other); orient(scene, bodyId, radicalAxis(b.local, c, nb), to); }

export const envOf = (substrateId, X, envKey) => { const sub = getSubstrate(substrateId); const envs = hydrogenEnvironments(template(sub.smiles).graph, X); return envs.find((e) => e.key === envKey) ?? envs[0]; };
export const envsOf = (substrateId, X) => hydrogenEnvironments(template(getSubstrate(substrateId).smiles).graph, X);

/** Species keys for the current example.  `smiles` = the substrate (any acyclic C/H/Cl/Br molecule), X = "Cl" | "Br", `hId` = hydrogen (template atom id) that the radical comes from. */
function radicalFromEnv(smiles, X, envKey) { const envs = hydrogenEnvironments(template(smiles).graph, X); return envs.find((e) => e.key === envKey) ?? envs[0]; }

/** Build a stage from scratch.  opts: { smiles, X, envKey, uv }. */
export function buildStage(scene, stage, { smiles = "C", X = "Cl", envKey = null } = {}) {
  scene.reset(); scene.stage = stage; const env = radicalFromEnv(smiles, X, envKey); const hId = env.hydrogens[0];
  if (stage === "initiation") { const m = scene.addSpecies(`${X}${X}`, [-3.2, -1.1, 0]); orient(scene, m, [1, 0, 0], [1, 0, 0]); const s = scene.addSpecies(smiles, [3.8, -1.1, 0]); faceHydrogen(scene, s, smiles, hId, [-1, 0, 0]); scene.uv = { on: false, lamp: [-7.4, 0.4, 0], aim: [-4.7, 0.4, 0] }; }
  else if (stage === "prop1") { const s = scene.addSpecies(smiles, [-2.2, 0, 0]); faceHydrogen(scene, s, smiles, hId); scene.addSpecies(`${X}•`, [4.6, 0.5, 0]); scene.highlight = null; }
  else if (stage === "prop2") { const r = scene.addRadical(smiles, hId, [-2.4, 0, 0]); radicalFacing(scene, r, [1, 0, 0]); const x2 = scene.addSpecies(`${X}${X}`, [3.4, 0.4, 0]); orient(scene, x2, [1, 0, 0], [1, 0, 0]); scene.addSpecies(`H${X}`, [0.5, -2.2, 0]); }
  else if (stage === "termination") { const r1 = scene.addRadical(smiles, hId, [-4.2, 1.6, 0]); radicalFacing(scene, r1, [1, -0.3, 0]); const r2 = scene.addRadical(smiles, hId, [4.2, 1.6, 0]); radicalFacing(scene, r2, [-1, -0.3, 0]); scene.addSpecies(`${X}•`, [-2.2, -1.9, 0]); scene.addSpecies(`${X}•`, [2.2, -1.9, 0]); }
  scene.notify(); return scene;
}
const bodyKinds = (scene) => { const g = scene.displayGraph(); const out = { X: [], R: [], X2: [], sub: [], hx: [] };
  for (const b of scene.bodies.values()) { const els = b.atoms.map((id) => g.atoms.find((a) => a.id === id)); const rad = els.filter((a) => (a.rad ?? 0) > 0).length;
    if (els.length === 1 && rad) out.X.push(b); else if (rad && els.some((a) => a.el === "C")) out.R.push(b); else if (els.length === 2 && els[0].el === els[1].el && ["Cl", "Br"].includes(els[0].el)) out.X2.push(b); else if (els.length === 2 && els.some((a) => a.el === "H")) out.hx.push(b); else if (els.some((a) => a.el === "C") && els.some((a) => a.el === "H")) out.sub.push(b); }
  return out; };
/**
 * Move to a stage KEEPING what is already in the scene when it fits (so identities are preserved), adding only what is missing; otherwise rebuild.
 * Returns "kept" | "added" | "rebuilt".
 */
export function goStage(scene, stage, opts) {
  const k = bodyKinds(scene); const { smiles = "C", X = "Cl", envKey = null } = opts; const sameX = (b) => scene.displayGraph().atoms.find((a) => a.id === b.atoms[0]).el === X;
  if (scene.cxs.length || (stage === "initiation") || scene.bodies.size === 0) { buildStage(scene, stage, opts); return "rebuilt"; }
  const env = radicalFromEnv(smiles, X, envKey); const hId = env.hydrogens[0]; let added = false; scene.stage = stage;
  if (stage === "prop1") { if (!k.X.filter(sameX).length) { buildStage(scene, stage, opts); return "rebuilt"; } if (!k.sub.length) { const s = scene.addSpecies(smiles, freeSpot(scene)); faceHydrogen(scene, s, smiles, hId, [1, 0, 0]); added = true; } }
  else if (stage === "prop2") { if (!k.R.length) { buildStage(scene, stage, opts); return "rebuilt"; } if (!k.X2.length) { const x2 = scene.addSpecies(`${X}${X}`, freeSpot(scene)); added = true; void x2; } }
  else if (stage === "termination") { const need = (n, have, make) => { for (let i = have; i < n; i += 1) { make(); added = true; } }; need(2, k.R.length, () => { const r = scene.addRadical(smiles, hId, freeSpot(scene)); void r; }); need(2, k.X.length, () => { scene.addSpecies(`${X}•`, freeSpot(scene)); }); }
  scene.notify(); return added ? "added" : "kept";
}
/** Continue Chain: another substrate + halogen molecule come into the scene; the regenerated halogen radical (and any radical) stays. */
export function continueChain(scene, { smiles = "C", X = "Cl", envKey = null, useProduct = null } = {}) {
  const k = bodyKinds(scene); const env = radicalFromEnv(smiles, X, envKey); const hId = env.hydrogens[0]; const out = { added: [] };
  if (!k.X.length) { const x = scene.addSpecies(`${X}•`, freeSpot(scene)); out.added.push("radical"); scene.highlight = scene.bodies.get(x).atoms[0]; scene.highlightUntil = null; }
  else { scene.highlight = k.X[0].atoms[0]; scene.highlightUntil = null; }
  if (!k.sub.length || useProduct == null) { const s = scene.addSpecies(useProduct ?? smiles, freeSpot(scene)); const sm = useProduct ?? smiles; const t = template(sm); const h = hydrogenEnvironments(t.graph, X)[0]?.hydrogens[0]; if (h) faceHydrogen(scene, s, sm, h, [1, 0, 0]); out.added.push("substrate"); }
  if (!k.X2.length) { const x2 = scene.addSpecies(`${X}${X}`, freeSpot(scene)); orient(scene, x2, [1, 0, 0], [1, 0, 0]); out.added.push("halogen"); }
  scene.notify(); return out;
}
/** One molecule on the Bond Fission canvas: its bond with the two bonding electrons, ready to break (homolytic or heterolytic).  Returns the body id. */
export function addFissionItem(scene, it, pos = [0, 0, 0]) {
  const b = scene.addSpecies(it.key, pos); const body = scene.bodies.get(b);
  const g = scene.graph; const els = body.atoms.map((id) => g.atoms.find((a) => a.id === id).el); let A = body.atoms[0]; let B = body.atoms[1]; let to = null;
  if (it.key === "CC(C)(C)Br") { A = body.atoms.find((id) => g.atoms.find((a) => a.id === id).el === "C" && neighbours(g, id).length === 4 && neighbours(g, id).every((nb) => g.atoms.find((a) => a.id === nb.other).el !== "H")); B = body.atoms.find((id) => g.atoms.find((a) => a.id === id).el === "Br"); body.quat = qFromTo(norm(sub(body.local[B], body.local[A])), [1, 0, 0]); }
  if (it.mode === "heterolytic") to = els.includes("H") && body.atoms.length === 2 ? body.atoms[els.indexOf(els.find((e) => e !== "H"))] : B;
  scene.engageFission(b, { a: A, b: B, mode: it.mode, to, locked: true }); scene.lastFission = it.mode; scene.lastFissionKeys = { ...(scene.lastFissionKeys ?? {}), [it.mode]: it.key }; return b;
}
/** Bond Fission tab. `items`: [{ key, mode, to }] placed left to right. */
export function buildFission(scene, items) {
  scene.reset(); scene.stage = "fission"; const n = items.length; items.forEach((it, i) => addFissionItem(scene, it, [n === 1 ? 0 : (i - (n - 1) / 2) * 7.6, 0, 0])); scene.notify(); return scene;
}
/** A BLANK canvas for a stage (Explore starts here on every stage and tab: species come only from the tray). */
export function blank(scene, stage) { scene.reset(); scene.stage = stage; scene.notify(); return scene; }
/** Learn: the species of ONE reaction only.  id: "init" | "prop1" | "prop2" | "term-xx" | "term-rx" | "term-rr". */
export function buildReaction(scene, id, { smiles = "C", X = "Cl", envKey = null } = {}) {
  scene.reset(); scene.stage = id === "init" ? "initiation" : id === "prop1" || id === "prop2" ? id : "termination"; const hId = radicalFromEnv(smiles, X, envKey).hydrogens[0];
  if (id === "init") { const m = scene.addSpecies(`${X}${X}`, [0, -1.1, 0]); orient(scene, m, [1, 0, 0], [1, 0, 0]); }
  else if (id === "prop1") { const s = scene.addSpecies(smiles, [-2.2, 0, 0]); faceHydrogen(scene, s, smiles, hId); scene.addSpecies(`${X}•`, [4.6, 0.5, 0]); }
  else if (id === "prop2") { const r = scene.addRadical(smiles, hId, [-2.4, 0, 0]); radicalFacing(scene, r, [1, 0, 0]); const x2 = scene.addSpecies(`${X}${X}`, [3.4, 0.4, 0]); orient(scene, x2, [1, 0, 0], [1, 0, 0]); }
  else if (id === "term-xx") { scene.addSpecies(`${X}•`, [-3, 0, 0]); scene.addSpecies(`${X}•`, [3, 0, 0]); }
  else if (id === "term-rx") { const r = scene.addRadical(smiles, hId, [-3.2, 0, 0]); radicalFacing(scene, r, [1, 0, 0]); scene.addSpecies(`${X}•`, [3.4, 0, 0]); }
  else { const r1 = scene.addRadical(smiles, hId, [-3.4, 0, 0]); radicalFacing(scene, r1, [1, 0, 0]); const r2 = scene.addRadical(smiles, hId, [3.4, 0, 0]); radicalFacing(scene, r2, [-1, 0, 0]); }
  if (id !== "init") for (const b of scene.bodies.values()) b.pos = [b.pos[0], b.pos[1] - 0.9, b.pos[2]]; // sit a little below the equation and caption laid over the top of the canvas
  scene.notify(); return scene;
}
export const FISSION_MOLECULES = {
  homolytic: [{ key: "Cl2", label: "Cl–Cl (chlorine)", note: "Cl₂ → 2Cl•" }, { key: "Br2", label: "Br–Br (bromine)", note: "Br₂ → 2Br•" }, { key: "H2", label: "H–H (hydrogen)", note: "H₂ → 2H•" }, { key: "HCl", label: "H–Cl (hydrogen chloride)", note: "HCl → H• + Cl•" }, { key: "CC(C)(C)Br", label: "C–Br in (CH₃)₃CBr", note: "(CH₃)₃CBr → (CH₃)₃C• + Br•" }],
  heterolytic: [{ key: "HCl", label: "H–Cl (hydrogen chloride)", note: "HCl → H⁺ + Cl⁻" }, { key: "HBr", label: "H–Br (hydrogen bromide)", note: "HBr → H⁺ + Br⁻" }, { key: "CC(C)(C)Br", label: "C–Br in (CH₃)₃CBr", note: "(CH₃)₃CBr → (CH₃)₃C⁺ + Br⁻" }],
};

/** Learn mode, Termination: one more alkyl radical and one more halogen radical, so all three termination kinds can be shown in the same flask. */
export function addTerminationExtras(scene, { smiles = "C", X = "Cl", envKey = null } = {}) {
  const env = radicalFromEnv(smiles, X, envKey); const hId = env.hydrogens[0]; scene.addRadical(smiles, hId, freeSpot(scene)); scene.addSpecies(`${X}•`, freeSpot(scene)); scene.notify();
}
