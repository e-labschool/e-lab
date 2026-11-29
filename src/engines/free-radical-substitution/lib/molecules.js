// SPECIES: build molecular graphs (with unpaired electrons) and reference geometry from SMILES, give every connected component an identity (name, Hill formula,
// condensed formula with its radical dot / charge) and instantiate species into a scene with persistent, prefixed atom ids.
import { parseSmiles } from "../../isomerism-explorer/lib/smiles.js";
import { embed } from "../../isomerism-explorer/lib/embed.js";
import { subscript } from "../../isomerism-explorer/lib/formula.js";
import { valenceOf } from "../../isomerism-explorer/lib/elements.js";
import { neighbours, bondOrderSum, components } from "../../hydrocarbon-studio/lib/molecularGraph.js";
import { planariseRadical, centroid, sub } from "./geom.js";
import { bondLength, HALOGENS } from "../data/chemdata.js";
import { nameSpecies, nameHalo } from "./naming.js";

const cache = new Map();
const atomsOnly = (els, rad = 0) => els.map((el, i) => ({ id: `a${i + 1}`, el, charge: 0, rad }));
/** A species template: { graph: { atoms:[{id,el,charge,rad}], bonds:[{id,a,b,order}] }, coords: { id: [x,y,z] } } centred on its centroid.  key = SMILES, "Cl2", "HCl", "Cl•" ... */
export function template(key) {
  if (cache.has(key)) return cache.get(key); let t;
  const di = /^(H|Cl|Br)(2|Cl|Br|H)$/.exec(key); const radAtom = /^(Cl|Br|H)•$/.exec(key);
  if (radAtom) t = { graph: { atoms: atomsOnly([radAtom[1]], 1), bonds: [], nextBond: 1 }, coords: { a1: [0, 0, 0] } };
  else if (di && ["H2", "Cl2", "Br2", "HCl", "HBr", "ClH", "BrH"].includes(key)) {
    const els = key === "H2" ? ["H", "H"] : key === "Cl2" ? ["Cl", "Cl"] : key === "Br2" ? ["Br", "Br"] : key === "HCl" ? ["H", "Cl"] : ["H", "Br"]; const r = bondLength(els[0], els[1]);
    t = { graph: { atoms: atomsOnly(els), bonds: [{ id: "b1", a: "a1", b: "a2", order: 1, aromatic: false }], nextBond: 2 }, coords: { a1: [-r / 2, 0, 0], a2: [r / 2, 0, 0] } };
  } else {
    const parsed = parseSmiles(key); const g = { ...parsed.graph, atoms: parsed.graph.atoms.map((a) => ({ ...a, charge: 0, rad: Math.max(0, valenceOf(a.el) - bondOrderSum(parsed.graph, a.id)) })) };
    let coords = embed({ ...parsed, graph: g }, { align: false });
    for (const a of g.atoms) if (a.rad > 0 && a.el === "C" && neighbours(g, a.id).length === 3) coords = planariseRadical(g, coords, a.id);
    const c = centroid(Object.values(coords)); for (const id of Object.keys(coords)) coords[id] = sub(coords[id], c);
    t = { graph: g, coords };
  }
  cache.set(key, t); return t;
}
/** The radical obtained by removing hydrogen `h` (an atom id of template(key)) from a substrate: its graph (rad = 1 on the carbon) and planar reference geometry. */
export function radicalTemplate(key, h) {
  const t = template(key); const host = neighbours(t.graph, h)[0].other; const g = { ...t.graph, atoms: t.graph.atoms.filter((a) => a.id !== h).map((a) => (a.id === host ? { ...a, rad: (a.rad ?? 0) + 1 } : a)), bonds: t.graph.bonds.filter((b) => b.a !== h && b.b !== h) };
  const co = { ...t.coords }; delete co[h]; let coords = co; if (neighbours(g, host).length === 3) coords = planariseRadical(g, coords, host);
  const c = centroid(Object.values(coords)); const out = {}; for (const id of Object.keys(coords)) out[id] = sub(coords[id], c); return { graph: g, coords: out };
}
/** Place a template into a scene: atom ids get `prefix`, bond ids too.  Returns { atoms, bonds, local } with local coordinates unchanged (the body pose positions them). */
export function instantiate(key, prefix) {
  const t = typeof key === "string" ? template(key) : key; const atoms = t.graph.atoms.map((a) => ({ id: prefix + a.id, el: a.el, charge: a.charge ?? 0, rad: a.rad ?? 0 }));
  const bonds = t.graph.bonds.map((b) => ({ id: prefix + b.id, a: prefix + b.a, b: prefix + b.b, order: b.order, aromatic: false })); const local = {}; for (const id of Object.keys(t.coords)) local[prefix + id] = [...t.coords[id]];
  return { atoms, bonds, local };
}

// ---- identity of a connected component ---------------------------------------------------------------------------------------------------------------
const sup = (q) => (q === 0 ? "" : `${Math.abs(q) > 1 ? Math.abs(q) : ""}${q > 0 ? "⁺" : "⁻"}`);
export function subgraph(g, ids) { const set = new Set(ids); return { atoms: g.atoms.filter((a) => set.has(a.id)), bonds: g.bonds.filter((b) => set.has(b.a) && set.has(b.b)), nextAtom: 1, nextBond: 1 }; }
const hillParts = (g) => { const c = {}; for (const a of g.atoms) c[a.el] = (c[a.el] ?? 0) + 1; return Object.keys(c).sort((a, b) => (a === "C" ? -2 : a === "H" ? -1 : 0) - (b === "C" ? -2 : b === "H" ? -1 : 0) || a.localeCompare(b)).map((k) => [k, c[k]]); };
const hillText = (g) => hillParts(g).map(([k, n]) => (n > 1 ? `${k}${n}` : k)).join("");
const hillUni = (g) => hillParts(g).map(([k, n]) => (n > 1 ? `${k}${subscript(n)}` : k)).join("");
const sub1 = (n) => (n > 1 ? subscript(n) : "");

/** Condensed formula text of a closed-shell / radical / ionic acyclic C-H-halogen species, e.g. CH₃CH₂CH₂Cl, CH₃C•HCH₃, (CH₃)₃CBr, CH₃•. */
export function condensed(g) {
  const cs = g.atoms.filter((a) => a.el === "C"); if (!cs.length) return null;
  const cset = new Set(cs.map((c) => c.id)); const at = (id) => g.atoms.find((a) => a.id === id); const nb = (id) => neighbours(g, id).map((n) => n.other);
  const hs = (id) => nb(id).filter((o) => at(o).el === "H").length; const hal = (id) => nb(id).filter((o) => at(o).el === "Cl" || at(o).el === "Br").map((o) => at(o).el);
  const cn = (id) => nb(id).filter((o) => cset.has(o));
  if (g.bonds.length !== g.atoms.length - 1) return null;
  const special = cs.find((c) => cn(c.id).length === 3 && cn(c.id).every((o) => hs(o) === 3 && cn(o).length === 1)); // (CH3)3C-
  const mark = (a, pre) => ((a.rad ?? 0) > 0 ? "•" : (a.charge ?? 0) !== 0 ? sup(a.charge) : pre ? "" : "");
  if (special && cs.length === 4) { const a = special; const h = hs(a.id); const x = hal(a.id); return `(CH${subscript(3)})${subscript(3)}C${mark(a)}${h ? `H${sub1(h)}` : ""}${x.map((e) => e).join("")}`; }
  // longest carbon path, radical / charged carbon preferred at an end
  const paths = []; const walk = (p) => { paths.push([...p]); for (const n of cn(p[p.length - 1])) if (!p.includes(n)) { p.push(n); walk(p); p.pop(); } }; for (const c of cs) walk([c.id]);
  const special2 = (p) => { const r = p.findIndex((id) => (at(id).rad ?? 0) > 0 || (at(id).charge ?? 0) !== 0); return r === 0 ? 2 : r === p.length - 1 ? 1 : 0; };
  paths.sort((a, b) => b.length - a.length || special2(b) - special2(a) || (a[0] < b[0] ? -1 : 1)); let path = paths[0];
  const noMark = (id) => !(at(id).rad ?? 0) && !(at(id).charge ?? 0);
  if (path.length > 1 && noMark(path[0]) && noMark(path[path.length - 1]) && hal(path[0]).length === 0 && hal(path[path.length - 1]).length > 0) path = [...path].reverse();
  const text = (id, parent, onPath, first = false) => { const a = at(id); const h = hs(id); const x = hal(id); const kids = cn(id).filter((o) => o !== parent && !onPath.includes(o)); const br = new Map();
    for (const k of kids) { const t = text(k, id, onPath); br.set(t, (br.get(t) ?? 0) + 1); }
    const radical = (a.rad ?? 0) > 0; const charged = (a.charge ?? 0) !== 0; const head = `C${radical ? "•" : ""}${h ? `H${sub1(h)}` : ""}`;
    const brText = [...br.entries()].map(([t, n]) => `(${t})${sub1(n)}`).join(""); const xText = [...new Set(x)].map((e) => `${e}${sub1(x.filter((y) => y === e).length)}`).join("");
    if (first && !radical && !charged && !brText && xText && path.length > 1) return `${xText}${head}`;
    return `${head}${brText}${xText}${charged ? sup(a.charge) : ""}`; };
  let out = path.map((id, i) => text(id, null, path.filter((o) => o !== id), i === 0)).join("");
  if (path.length === 1 && (at(path[0]).rad ?? 0) > 0) out = out.replace("C•", "C").concat("•");
  else if ((at(path[0]).rad ?? 0) > 0 && path.length > 1) out = `•${out.replace("C•", "C")}`; else if ((at(path[path.length - 1]).rad ?? 0) > 0) out = `${out.replace(/C•(H\S?)?(?!.*C•)/, (m) => m.replace("•", ""))}•`;
  return out.replace(/(\d)/g, (m) => m).replace(/H(\d)/g, (_, d) => `H${subscript(Number(d))}`).replace(/([A-Za-z])(\d)/g, (_, a, d) => `${a}${subscript(Number(d))}`).replace(/\)(\d)/g, (_, d) => `)${subscript(Number(d))}`);
}
const KIND_NAMES = { "H2": "hydrogen", "Cl2": "chlorine", "Br2": "bromine", "HCl": "hydrogen chloride", "HBr": "hydrogen bromide", "ClH": "hydrogen chloride", "BrH": "hydrogen bromide" };
/** Identity of a species given by its atoms (ids) inside the scene graph `g`. */
export function identify(g, ids) {
  const sg = subgraph(g, ids); const q = sg.atoms.reduce((s, a) => s + (a.charge ?? 0), 0); const rad = sg.atoms.reduce((s, a) => s + (a.rad ?? 0), 0); const formula = hillText(sg); let name = null;
  const pretty = hillUni(sg); const kind = q !== 0 ? "ion" : rad > 0 ? "radical" : "molecule";
  if (sg.atoms.length === 1) { const a = sg.atoms[0]; name = a.el === "H" ? (q > 0 ? "hydrogen ion (formal H⁺)" : q < 0 ? "hydride ion" : "hydrogen atom (radical)") : q < 0 ? `${a.el === "Cl" ? "chloride" : "bromide"} ion` : q === 0 && rad ? HALOGENS[a.el]?.radical ?? `${a.el} radical` : null; return { ids, formula, display: a.el === "H" && rad ? "H•" : `${a.el}${rad ? "•" : ""}${sup(q)}`, name, kind, charge: q, rad, atoms: sg.atoms.length }; }
  if (sg.atoms.length === 2 && sg.bonds.length === 1 && q === 0 && !rad) name = KIND_NAMES[formula] ?? null;
  else {
    const cationC = sg.atoms.find((a) => a.el === "C" && (a.charge ?? 0) > 0);
    if (cationC && q === 1) { const n = nameHalo(sg, cationC.id); name = n ? `${n.replace(/yl$/, "yl")} cation` : null; if (n === "2-methylpropan-2-yl") name = "2-methylpropan-2-yl cation (tert-butyl cation)"; }
    else name = nameSpecies(sg);
  }
  const cond = condensed(sg); const display = (sg.atoms.length === 2 && sg.bonds.length === 1 ? pretty : null) ?? cond ?? `${pretty}${rad ? "•" : ""}${sup(q)}`;
  return { ids, formula, display, name, kind, charge: q, rad, atoms: sg.atoms.length };
}
export function speciesOf(g) { return components(g).map((ids) => identify(g, ids)); }
export { components };
