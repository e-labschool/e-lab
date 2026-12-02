// THE TRAY (Explore mode): the species the teacher can drag into the workspace, per stage.  Each tile carries its own graph + coordinates for the mini picture and a spawn()
// that puts the real species (the same templates the engine uses) into the scene.
import { template, radicalTemplate, identify } from "./molecules.js";
import { hydrogenEnvironments } from "./hydrogens.js";
import { addFissionItem } from "./presets.js";
import { HALOGENS } from "../data/chemdata.js";
import { getSubstrate } from "../data/examples.js";

const heavyTokens = /Cl|Br|[CNOSPFI]/g;
/** SMILES of the haloalkane made when the hydrogen on heavy atom number k (1-based, SMILES order) is replaced by X. */
export function productSmiles(smiles, X, k) { let n = 0; return smiles.replace(heavyTokens, (m) => { n += 1; return n === k ? `${m}(${X})` : m; }); }
const idOf = (graph) => identify(graph, graph.atoms.map((a) => a.id));
const tile = (id, key, t, spawn, extra = {}) => { const info = idOf(t.graph); return { id, key, label: info.display, name: info.name ?? "", graph: t.graph, coords: t.coords, radicals: info.rad ?? 0, spawn, ...extra }; };
const DIMERS = { "C|methyl": "CC", "CC|primary": "CCCC", "CCC|primary": "CCCCCC" };

export function trayItems(stage, { smiles = "C", X = "Cl", envKey = null } = {}) {
  const sub = template(smiles); const envs = hydrogenEnvironments(sub.graph, X); const env = envs.find((e) => e.key === envKey) ?? envs[0]; const other = X === "Cl" ? "Br" : "Cl";
  const mk = {
    halogen: (h) => tile(`${h}2`, `${h}${h}`, template(`${h}${h}`), (s, p) => s.addSpecies(`${h}${h}`, p)),
    radX: () => tile(`${X}rad`, `${X}•`, template(`${X}•`), (s, p) => s.addSpecies(`${X}•`, p)),
    alkane: () => tile("alkane", smiles, sub, (s, p) => s.addSpecies(smiles, p)),
    radR: () => { if (!env) return null; const hId = env.hydrogens[0]; return tile("radR", "R•", radicalTemplate(smiles, hId), (s, p) => s.addRadical(smiles, hId, p)); },
    hx: () => tile("hx", `H${X}`, template(`H${X}`), (s, p) => s.addSpecies(`H${X}`, p)),
    rx: () => { if (!env) return null; const k = Number(env.carbons[0].slice(1)); const sm = productSmiles(smiles, X, k); return tile("rx", sm, template(sm), (s, p) => s.addSpecies(sm, p)); },
    rr: () => { if (!env) return null; const sm = DIMERS[`${smiles}|${env.label}`]; return sm ? tile("rr", sm, template(sm), (s, p) => s.addSpecies(sm, p)) : null; },
  };
  const lists = { initiation: ["halogen:" + X, "halogen:" + other, "alkane"], prop1: ["radX", "alkane", "radR", "halogen:" + X, "hx", "rx"], prop2: ["radX", "alkane", "radR", "halogen:" + X, "hx", "rx"], termination: ["radX", "radR", "halogen:" + X, "rx", "rr", "hx"] };
  return (lists[stage] ?? []).map((k) => { const [name, arg] = k.split(":"); return name === "halogen" ? mk.halogen(arg) : mk[name](); }).filter(Boolean);
}
export const trayTitle = { initiation: "Molecules", prop1: "Species", prop2: "Species", termination: "Radicals and products" };
export { HALOGENS, getSubstrate };

/** Bond Fission tray: molecules whose bond can be dropped on the canvas and broken.  heteroOk: the bond is polar, so a heterolytic fission is offered for it. */
export function fissionTiles() {
  return [["Cl2", false], ["Br2", false], ["H2", false], ["HCl", true], ["HBr", true], ["CC(C)(C)Br", true]].map(([key, heteroOk]) => { const t = template(key); const info = idOf(t.graph);
    return { id: key === "CC(C)(C)Br" ? "tBuBr" : key, key, label: key === "CC(C)(C)Br" ? "(CH₃)₃CBr" : info.display, name: key === "CC(C)(C)Br" ? "2-bromo-2-methylpropane" : info.name ?? "", graph: t.graph, coords: t.coords, radicals: 0, heteroOk, spawn: (sc, p, { mode = "homolytic" } = {}) => addFissionItem(sc, { key, mode }, p) }; });
}
