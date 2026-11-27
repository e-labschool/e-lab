// A MODEL = one molecule with its derived data: graph + stereo tags + reference coordinates (cached per library id / SMILES).
import { parseSmiles } from "./smiles.js";
import { embed } from "./embed.js";
import { principalRotation, applyRotation } from "../../hydrocarbon-studio/lib/viewAlign.js";
import { monocycle } from "../../hydrocarbon-studio/lib/molecularGraph.js";
import { formulaText, formulaUnicode, molarMass } from "./formula.js";
import { condensedFormula } from "./condensed.js";
import { canonicalKey } from "./canon.js";
import { stereocentres, stereoDoubleBonds, rsLabel, ezLabel, chiralityOf } from "./stereo.js";
import { EXAMPLES } from "../data/examples.js";
import { neighbours } from "../../hydrocarbon-studio/lib/molecularGraph.js";

const cache = new Map();
/** Build (and cache) the model of a library id or a raw SMILES.  `opts` go to the embedder (pucker, relax ...). */
export function buildModel(idOrSmiles, opts = {}) {
  const key = `${idOrSmiles}|${JSON.stringify(opts)}`; if (cache.has(key)) return cache.get(key);
  const entry = EXAMPLES[idOrSmiles] ?? null; const parsed = parseSmiles(entry ? entry.smi : idOrSmiles); let coords = embed(parsed, opts);
  const ring = monocycle(parsed.graph);
  if (opts.align !== false && ring) { // ring plane faces the camera, tilted 30 degrees about the horizontal axis so the puckering / substituent faces read in depth
    const rs = new Set(ring); const R = principalRotation({ atoms: parsed.graph.atoms.filter((a) => rs.has(a.id)), bonds: [] }, coords); const t = Math.PI / 6; const c = Math.cos(t); const sn = Math.sin(t); const o = {};
    for (const id of Object.keys(coords)) { const q = applyRotation(R, coords[id]); o[id] = [q[0], q[1] * c - q[2] * sn, q[1] * sn + q[2] * c]; } coords = o; }
  if (opts.align !== false && !ring) { const R = principalRotation(parsed.graph, coords); const o = {}; for (const id of Object.keys(coords)) o[id] = applyRotation(R, coords[id]); coords = o; } // longest axis left-right, flattest side to the camera
  const m = { id: entry?.id ?? null, entry, ...parsed, coords }; cache.set(key, m); return m;
}
export const heavyIds = (g) => g.atoms.filter((a) => a.el !== "H").map((a) => a.id);
/** Facts derived from a graph (+ coordinates): formula, condensed formula, constitution key, M, stereo labels. */
export function describe(graph, coords = null) {
  return { formula: formulaText(graph), formulaUnicode: formulaUnicode(graph), condensed: condensedFormula(graph), key: canonicalKey(graph), mass: molarMass(graph),
    centres: coords ? stereocentres(graph).map((id) => ({ id, label: rsLabel(graph, coords, id) })) : [], doubleBonds: coords ? stereoDoubleBonds(graph).map((id) => ({ id, label: ezLabel(graph, coords, id) })) : [] };
}
/** Display name = curated base name, plus (when `stereo` is true) CIP descriptors DERIVED from the model's own coordinates: "(R)-butan-2-ol",
 *  "(Z)-but-2-ene", "(2R,3R)-2,3-dichlorobutane", "meso-2,3-dichlorobutane".  Structural investigations pass stereo = false: a constitution has no descriptor. */
export function displayName(model, { stereo = true } = {}) {
  const e = model.entry; if (!e) return null; if (!stereo) return e.name; const g = model.graph; const hv = heavyIds(g);
  const cent = stereocentres(g).map((id) => ({ id, l: rsLabel(g, model.coords, id) })).filter((c) => c.l); const dbs = stereoDoubleBonds(g).map((id) => ({ id, l: ezLabel(g, model.coords, id) })).filter((c) => c.l);
  if (dbs.length && !cent.length) return `(${dbs[0].l})-${e.name}`;
  if (!cent.length) return e.name;
  if (cent.length > 1 && chiralityOf(g, model.coords) === "meso") return `meso-${e.name}`;
  if (!e.loc) return e.name;
  const parts = cent.map((c) => ({ n: e.loc[hv.indexOf(c.id)], l: c.l })).sort((a, b) => (a.n ?? 0) - (b.n ?? 0));
  return `(${parts.length === 1 ? parts[0].l : parts.map((p) => `${p.n}${p.l}`).join(",")})-${e.name}`;
}
export { neighbours };

/** A model from an already-parsed structure (with stereo tags written programmatically, e.g. by the alkene builder).  Same alignment as buildModel. */
export function modelFromParsed(parsed, opts = {}) {
  let coords = embed(parsed, opts); const ring = monocycle(parsed.graph);
  if (opts.align !== false && !ring) { const R = principalRotation(parsed.graph, coords); const o = {}; for (const id of Object.keys(coords)) o[id] = applyRotation(R, coords[id]); coords = o; }
  return { id: null, entry: null, ...parsed, coords };
}
