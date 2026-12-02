// CONDENSATION POLYMERISATION (a net-transformation model, NOT an elementary mechanism and NOT spontaneous: it needs suitable conditions).
//   acid + alcohol -> ester + H2O      acid + amine -> amide + H2O      acyl chloride + alcohol -> ester + HCl      acyl chloride + amine -> amide + HCl
// The small molecule is a REAL molecule made of atoms taken from the reactants (their ids and monomer provenance are kept): the acid's –OH oxygen and hydrogen plus one hydrogen of the
// alcohol / amine (or the chlorine plus that hydrogen).  Nothing is deleted.  Hydrolysis is the exact reverse with a real water molecule.
// Sites are found from the graph with the shared functional-group library (src/lib/functional-groups), never from names.
import { recogniseGroups } from "../../../lib/functional-groups/index.js";
import { Builder, parse, newMonoId, nbrs, elOf, hOn, bondBetween, counts, formulaU, molarMass, subgraph, components, validate, mass } from "./chem.js";
import { embed3d, alignPCA } from "./embed3d.js";
import { superpose, applyRigid } from "./rigid.js";

export const CONDENSATION = [
  { id: "ethane-1,2-diol", name: "Ethane-1,2-diol", smiles: "OCCO", family: "diol", fn: 2, tag: "diol" },
  { id: "butanedioic-acid", name: "Butanedioic acid", smiles: "OC(=O)CCC(=O)O", family: "dicarboxylic acid", fn: 2, tag: "diacid" },
  { id: "benzene-1,4-dicarboxylic-acid", name: "Benzene-1,4-dicarboxylic acid", smiles: "OC(=O)c1ccc(cc1)C(=O)O", family: "dicarboxylic acid", fn: 2, tag: "diacid" },
  { id: "hexane-1,6-diamine", name: "Hexane-1,6-diamine", smiles: "NCCCCCCN", family: "diamine", fn: 2, tag: "diamine" },
  { id: "hexanedioic-acid", name: "Hexanedioic acid", smiles: "OC(=O)CCCCC(=O)O", family: "dicarboxylic acid", fn: 2, tag: "diacid" },
  { id: "hexanedioyl-dichloride", name: "Hexanedioyl dichloride", smiles: "ClC(=O)CCCCC(=O)Cl", family: "diacyl chloride", fn: 2, tag: "diacyl" },
  { id: "benzene-1,4-dicarbonyl-dichloride", name: "Benzene-1,4-dicarbonyl dichloride", smiles: "ClC(=O)c1ccc(cc1)C(=O)Cl", family: "diacyl chloride", fn: 2, tag: "diacyl" },
  { id: "2-hydroxypropanoic-acid", name: "2-Hydroxypropanoic acid (lactic acid)", smiles: "CC(O)C(=O)O", family: "hydroxycarboxylic acid", fn: 2, tag: "hydroxyacid" },
  { id: "aminoethanoic-acid", name: "Aminoethanoic acid (glycine)", smiles: "NCC(=O)O", family: "amino acid", fn: 2, tag: "aminoacid" },
  { id: "ethanol", name: "Ethanol", smiles: "CCO", family: "monofunctional alcohol", fn: 1, tag: "mono-alcohol" },
  { id: "ethanoic-acid", name: "Ethanoic acid", smiles: "CC(=O)O", family: "monocarboxylic acid", fn: 1, tag: "mono-acid" },
  { id: "ethylamine", name: "Ethylamine", smiles: "CCN", family: "monofunctional amine", fn: 1, tag: "mono-amine" },
];
export const condensationById = (id) => CONDENSATION.find((m) => m.id === id);
/** Polymers built from two monomers; `unit` is the conventional repeating unit written as segments (used to compare with the structure built from the graph). */
export const CONDENSATION_POLYMERS = [
  { id: "polyester-aliphatic", name: "Poly(ethylene butanedioate) — a simple aliphatic polyester", monomers: ["ethane-1,2-diol", "butanedioic-acid"], linkage: "ester", unitText: "[–O–CH₂–CH₂–O–C(=O)–CH₂–CH₂–C(=O)–]ₙ", period: 7, byproduct: "water" },
  { id: "pet", name: "Poly(ethylene terephthalate), PET", monomers: ["ethane-1,2-diol", "benzene-1,4-dicarboxylic-acid"], linkage: "ester", unitText: "[–O–CH₂–CH₂–O–C(=O)–C₆H₄–C(=O)–]ₙ", period: 7, byproduct: "water", para: true },
  { id: "nylon-66", name: "Nylon-6,6", monomers: ["hexane-1,6-diamine", "hexanedioic-acid"], linkage: "amide", unitText: "[–NH–(CH₂)₆–NH–C(=O)–(CH₂)₄–C(=O)–]ₙ", period: 14, byproduct: "water" },
  { id: "nylon-66-cl", name: "Nylon-6,6 from the diacyl chloride (HCl released)", monomers: ["hexane-1,6-diamine", "hexanedioyl-dichloride"], linkage: "amide", unitText: "[–NH–(CH₂)₆–NH–C(=O)–(CH₂)₄–C(=O)–]ₙ", period: 14, byproduct: "hydrogen chloride" },
  { id: "pla", name: "Poly(lactic acid), PLA — direct condensation model", monomers: ["2-hydroxypropanoic-acid"], linkage: "ester", unitText: "[–O–CH(CH₃)–C(=O)–]ₙ", period: 3, byproduct: "water" },
  { id: "polypeptide", name: "A simple model polypeptide (poly-glycine)", monomers: ["aminoethanoic-acid"], linkage: "amide", unitText: "[–NH–CH₂–C(=O)–]ₙ", period: 3, byproduct: "water" },
];

// ---- sites ---------------------------------------------------------------------------------------------------------------------------------------------------
export const SITE_LABEL = { acid: "carboxyl –COOH", alcohol: "hydroxyl –OH", amine: "amine –NH₂", "acyl-chloride": "acyl chloride –COCl" };
/** Reactive sites of a graph: [{ type, atoms (all atoms of the group), end (the atom at the end of the backbone path), anchor, acyl, leaving, ... }] */
export function findSites(g) {
  const out = []; const groups = recogniseGroups(g);
  for (const gr of groups) {
    if (gr.type === "carboxylic acid") { const Ca = gr.carbon; const Oa = gr.hetero; const Oc = gr.atoms.find((a) => a !== Ca && a !== Oa && elOf(g, a) === "O"); const Ha = hOn(g, Oa)[0]; out.push({ type: "acid", atoms: [Ca, Oc, Oa, Ha], acyl: Ca, leaving: [Oa, Ha], end: Oa, anchor: Ca }); }
    else if (gr.type === "acyl chloride") { const Ca = gr.carbon; const Cl = gr.hetero; const Oc = gr.atoms.find((a) => elOf(g, a) === "O"); out.push({ type: "acyl-chloride", atoms: [Ca, Oc, Cl], acyl: Ca, leaving: [Cl], end: Cl, anchor: Ca }); }
    else if (gr.type === "alcohol") { const O = gr.hetero; const H = hOn(g, O)[0]; out.push({ type: "alcohol", atoms: [O, H], nuc: O, hydrogen: H, end: O, anchor: O }); }
    else if (gr.type === "amine" && hOn(g, gr.hetero).length === 2 && gr.subtype !== undefined) { const N = gr.hetero; const hs = hOn(g, N); out.push({ type: "amine", atoms: [N, ...hs], nuc: N, hydrogen: hs[0], end: N, anchor: N }); }
  }
  return out;
}
export const siteOfAtom = (g, atomId, sites = findSites(g)) => sites.find((s) => s.atoms.includes(atomId)) ?? null;
const ACYL = new Set(["acid", "acyl-chloride"]); const NUC = new Set(["alcohol", "amine"]);
/** Is this proposed connection a supported net transformation?  { ok, rule, byproduct, message, note } */
export function checkJoin(sA, sB, sameMolecule = false) {
  if (sameMolecule) return { ok: false, message: "Both groups are on the same molecule: joining them would close a ring (a cyclic molecule), which this chain-building model does not make." };
  const [a, b] = ACYL.has(sA.type) ? [sA, sB] : [sB, sA];
  if (ACYL.has(a.type) && NUC.has(b.type)) {
    const ester = b.type === "alcohol"; const hcl = a.type === "acyl-chloride";
    return { ok: true, rule: ester ? "ester" : "amide", byproduct: hcl ? "hydrogen chloride" : "water", acyl: a, nuc: b,
      message: `${SITE_LABEL[a.type]} + ${SITE_LABEL[b.type]} → ${ester ? "ester" : "amide"} linkage + ${hcl ? "HCl" : "H₂O"}`,
      note: hcl ? "Acyl chlorides react readily with alcohols and amines; the hydrogen chloride that is released is normally neutralised by a base (not modelled)." : ester ? "Net condensation model: in practice esterification needs heat and an acid catalyst, and the water is removed to drive it." : "Net condensation model: an acid and an amine first tend to form an ammonium carboxylate salt; heating (with water removed) is needed to make the amide." };
  }
  if (ACYL.has(sA.type) && ACYL.has(sB.type)) return { ok: false, message: sA.type === "acid" && sB.type === "acid" ? "Two carboxyl groups would form an acid anhydride, which is not a polyester or polyamide linkage: not modelled." : "Two acyl groups do not link to each other in this model: one partner must be an –OH or –NH₂ group." };
  if (sA.type === "alcohol" && sB.type === "alcohol") return { ok: false, message: "Two –OH groups would form an ether, which is not a condensation-polymer linkage in this model." };
  return { ok: false, message: `${SITE_LABEL[sA.type]} and ${SITE_LABEL[sB.type]} do not form a polyester or polyamide linkage: a carboxyl (or acyl chloride) group needs an –OH or –NH₂ partner.` };
}

// ---- backbone (the ordered bridge bonds) ----------------------------------------------------------------------------------------------------------------------
function isBridge(g, bond) { const seen = new Set([bond.a]); const st = [bond.a]; while (st.length) { const x = st.pop(); for (const n of nbrs(g, x)) { if (n.bond.id === bond.id) continue; if (!seen.has(n.other)) { seen.add(n.other); st.push(n.other); } } } return !seen.has(bond.b); }
function shortestPath(g, from, to) { const prev = new Map([[from, null]]); const q = [from]; while (q.length) { const x = q.shift(); if (x === to) break; for (const n of nbrs(g, x).filter((n) => elOf(g, n.other) !== "H").sort((p, r) => p.other.localeCompare(r.other, undefined, { numeric: true }))) if (!prev.has(n.other)) { prev.set(n.other, { x, bond: n.bond }); q.push(n.other); } } const bonds = []; let c = to; while (prev.get(c)) { bonds.push(prev.get(c).bond); c = prev.get(c).x; } return bonds.reverse(); }
function farthest(g, from) { const d = new Map([[from, 0]]); const q = [from]; let best = from; while (q.length) { const x = q.shift(); for (const n of nbrs(g, x)) if (elOf(g, n.other) !== "H" && !d.has(n.other)) { d.set(n.other, d.get(x) + 1); q.push(n.other); if (d.get(n.other) > d.get(best)) best = n.other; } } return best; }
/** Backbone of a molecule: the bridge bonds on the path between two end atoms (ring bonds are not bridges, so a ring is one block between its two attachments). */
export function backboneBetween(g, e0, e1) { return shortestPath(g, e0, e1).filter((b) => isBridge(g, b)).map((b) => b.id); }
const orientBb = (body, endAtom, last = true) => ((last ? body.ends[1] === endAtom : body.ends[0] === endAtom) ? { bb: [...body.bb], ends: [...body.ends] } : { bb: [...body.bb].reverse(), ends: [...body.ends].reverse() });

let BC = 0; export const resetBodyIds = () => { BC = 0; };
export const newBodyId = () => `p${++BC}`;
/** A fresh monomer molecule as a body: { id, kind: "mol", name, graph, coords, bb, ends, mono, mtype, history } */
export function makeMonomer(id) {
  const def = condensationById(id); const mono = newMonoId(); const g = parse(def.smiles, { mono, mtype: id }); const sites = findSites(g);
  const ends = sites.length >= 2 ? [sites[0].end, sites[1].end] : [sites[0].end, farthest(g, sites[0].end)]; const bb = backboneBetween(g, ends[0], ends[1]);
  return { id: newBodyId(), kind: "mol", name: def.name, graph: g, coords: alignPCA(embed3d(g, { backbone: new Set(bb), start: ends[0] })), bb, ends, mono, mtype: id, links: [] };
}
export function makeSmall(kind) { // water or hydrogen chloride as a stand-alone molecule
  const g = parse(kind === "hcl" ? "Cl" : "O", {}); return { id: newBodyId(), kind, name: kind === "hcl" ? "Hydrogen chloride" : "Water", graph: g, coords: embed3d(g), bb: [], ends: [null, null], links: [] };
}

// ---- join (condensation) -------------------------------------------------------------------------------------------------------------------------------------
/** Join body A (site sA) with body B (site sB).  Returns { ok, message } or { ok, product, byproduct, link, rule, note }.  Atom ids and provenance of every atom are kept; the product keeps A's orientation. */
export function join(A, sA, B, sB) {
  const chk = checkJoin(sA, sB, A.id === B.id); if (!chk.ok) return chk;
  const [acylBody, acylSite, nucBody, nucSite] = chk.acyl === sA ? [A, sA, B, sB] : [B, sB, A, sA];
  const b = new Builder(); b.atoms = [...acylBody.graph.atoms, ...nucBody.graph.atoms].map((a) => ({ ...a })); b.bonds = [...acylBody.graph.bonds, ...nucBody.graph.bonds].map((x) => ({ ...x }));
  const Ca = acylSite.acyl; const X = nucSite.nuc; const Hx = nucSite.hydrogen; const leavingO = acylSite.leaving[0]; // Oa or Cl
  b.removeBond(b.between(Ca, leavingO).id); b.removeBond(b.between(X, Hx).id); const linkId = b.bond(Ca, X, 1);
  const byId = chk.byproduct === "hydrogen chloride"; // the leaving group takes the hydrogen: water = Oa + Ha + Hx, HCl = Cl + Hx
  b.bond(leavingO, Hx, 1);
  const smallAtoms = byId ? [leavingO, Hx] : [leavingO, acylSite.leaving[1], Hx]; const all = b.done(); const comps = components(all);
  const smallComp = comps.find((c) => c.includes(leavingO)); const prodAtoms = comps.find((c) => c.includes(Ca));
  if (smallComp === prodAtoms) return { ok: false, message: "Internal error: the by-product stayed attached." };
  const productGraph = subgraph(all, prodAtoms); const smallGraph = subgraph(all, smallComp);
  const o1 = orientBb(acylBody, acylSite.end); const o2 = orientBb(nucBody, nucSite.end, false);
  const bb = [...o1.bb.slice(0, -1), linkId, ...o2.bb]; const ends = [o1.ends[0], o2.ends[1]];
  // geometry: re-embed the product, then give it the orientation of body A (superposition on A's atoms) so the model does not tumble
  const cA = A.coords; const prodRaw = embed3d(productGraph, { backbone: new Set(bb), start: ends[0] }); const keepA = A.graph.atoms.map((a) => a.id).filter((id) => prodRaw[id]);
  const m = superpose(keepA.map((id) => prodRaw[id]), keepA.map((id) => cA[id])); const prodCoords = {}; for (const [id, p] of Object.entries(prodRaw)) prodCoords[id] = applyRigid(m, p);
  const mid = [0, 1, 2].map((i) => (prodCoords[Ca][i] + prodCoords[X][i]) / 2); const vs = Object.values(prodCoords); const cen = [0, 1, 2].map((i) => vs.reduce((s, q) => s + q[i], 0) / vs.length);
  const away = (() => { const d = [mid[0] - cen[0], mid[1] - cen[1], mid[2] - cen[2]]; const l = Math.hypot(...d) || 1; return d.map((x) => x / l); })();
  const small = { id: newBodyId(), kind: byId ? "hcl" : "water", name: byId ? "Hydrogen chloride" : "Water", graph: smallGraph, coords: embed3d(smallGraph), bb: [], ends: [null, null], links: [] };
  const smallOffset = [0, 1, 2].map((i) => mid[i] + away[i] * 3.4);
  const link = { rule: chk.rule, bond: linkId, acylAtom: Ca, nucAtom: X, byproduct: chk.byproduct, smallAtoms, acylMono: elOf(all, Ca) && all.atoms.find((a) => a.id === Ca).mono, nucMono: all.atoms.find((a) => a.id === X).mono };
  const product = { id: newBodyId(), kind: "mol", name: A.kind === "mol" && B.kind === "mol" ? "oligomer" : "molecule", graph: productGraph, coords: prodCoords, bb, ends, links: [...(A.links ?? []), ...(B.links ?? []), link] };
  // the small molecule is drawn near the new linkage: coordinates of its own geometry centred on smallOffset
  const sc = small.coords; const scc = Object.values(sc); const sm = [0, 1, 2].map((i) => scc.reduce((s, q) => s + q[i], 0) / scc.length); const smallWorld = {}; for (const [id, p] of Object.entries(sc)) smallWorld[id] = [p[0] - sm[0] + smallOffset[0], p[1] - sm[1] + smallOffset[1], p[2] - sm[2] + smallOffset[2]];
  // before-frame of the second body for animation: where its atoms were, expressed by the caller; here only the A frame is given
  return { ok: true, rule: chk.rule, byproductName: chk.byproduct, note: chk.note, message: chk.message, product, byproduct: { ...small, coords: smallWorld, coordsLocal: sc }, link, acylBody, nucBody, before: { A, B } };
}
// ---- hydrolysis (net model, the reverse of the join with a real water molecule) --------------------------------------------------------------------------------
/** Linkages of a body that can be hydrolysed: ester and amide bonds on the backbone. */
export function linkagesOf(body) {
  const g = body.graph; const out = [];
  for (const gr of recogniseGroups(g)) if (gr.type === "ester" || gr.type === "amide") { const Ca = gr.carbon; const X = gr.hetero; const bond = bondBetween(g, Ca, X); if (bond && body.bb.includes(bond.id)) out.push({ type: gr.type, bond: bond.id, acyl: Ca, nuc: X, atoms: gr.atoms }); }
  return out;
}
/** Hydrolyse the linkage `bondId` of `body` with the water molecule `water`: the water oxygen becomes the acid's –OH oxygen, one water hydrogen goes to the alcohol / amine.  Returns { ok, products: [acidSide, nucSide], consumed } or { ok: false }. */
export function hydrolyse(body, bondId, water) {
  const L = linkagesOf(body).find((x) => x.bond === bondId); if (!L) return { ok: false, message: "Select an ester or amide linkage in the backbone of a molecule." };
  if (!water || water.kind !== "water") return { ok: false, message: "Hydrolysis needs a water molecule." };
  const Ow = water.graph.atoms.find((a) => a.el === "O").id; const Hs = water.graph.atoms.filter((a) => a.el === "H").map((a) => a.id); const [H1, H2] = Hs;
  const b = new Builder(); b.atoms = [...body.graph.atoms, ...water.graph.atoms].map((a) => ({ ...a })); b.bonds = [...body.graph.bonds, ...water.graph.bonds].map((x) => ({ ...x }));
  b.removeBond(L.bond); b.removeBond(b.between(Ow, H2).id); const newBond = b.bond(L.acyl, Ow, 1); b.bond(L.nuc, H2, 1);
  const all = b.done(); const comps = components(all); const acidAtoms = comps.find((c) => c.includes(L.acyl)); const nucAtoms = comps.find((c) => c.includes(L.nuc)); if (acidAtoms === nucAtoms) return { ok: false, message: "The linkage is in a ring: not modelled." };
  const idx = body.bb.indexOf(L.bond); const left = body.bb.slice(0, idx); const right = body.bb.slice(idx + 1); const acidLeft = acidAtoms.some((id) => body.ends[0] === id || left.some((bid) => { const bd = body.graph.bonds.find((x) => x.id === bid); return bd && (acidAtoms.includes(bd.a) && acidAtoms.includes(bd.b)); }));
  const mk = (atoms, bb, ends, name) => { const gr = subgraph(all, atoms); return { id: newBodyId(), kind: "mol", name, graph: gr, coords: null, bb, ends, links: (body.links ?? []).filter((l) => l.bond !== L.bond && atoms.includes(l.acylAtom) && atoms.includes(l.nucAtom)) }; };
  const acid = mk(acidAtoms, acidLeft ? [...left, newBond] : [newBond, ...right], acidLeft ? [body.ends[0], Ow] : [Ow, body.ends[1]], "acid-ended fragment");
  const nuc = mk(nucAtoms, acidLeft ? right : left, acidLeft ? [L.nuc, body.ends[1]] : [body.ends[0], L.nuc], L.type === "ester" ? "alcohol-ended fragment" : "amine-ended fragment");
  const fix = {}; for (const [id, p] of Object.entries(body.coords)) fix[id] = p;
  for (const part of [acid, nuc]) { const f = {}; for (const a of part.graph.atoms) if (fix[a.id] && a.id !== Ow && a.id !== H2) f[a.id] = fix[a.id]; part.coords = embed3d(part.graph, { backbone: new Set(part.bb), fixed: f, center: false, start: part.ends[0] }); }
  void H1; return { ok: true, products: [acid, nuc], consumed: water, linkType: L.type, message: `${L.type === "ester" ? "Ester" : "Amide"} linkage cleaved: the water oxygen becomes the –OH of a carboxylic acid end, one water hydrogen goes to the ${L.type === "ester" ? "alcohol" : "amine"} end.` };
}

// ---- counters (derived from the graphs and the history, never typed in) ------------------------------------------------------------------------------------------
/** bodies: every molecule on the canvas; history: list of join / hydrolysis records. */
export function counter(bodies, history = []) {
  const mols = bodies.filter((b) => b.kind === "mol"); const smalls = bodies.filter((b) => b.kind !== "mol");
  const joins = history.filter((h) => h.type === "join"); const hyd = history.filter((h) => h.type === "hydrolysis");
  const incorporated = new Set(); for (const j of joins) { incorporated.add(j.acylMono); incorporated.add(j.nucMono); }
  const monomerIds = new Set(); for (const b of mols) for (const a of b.graph.atoms) if (a.mono) monomerIds.add(a.mono);
  let ester = 0; let amide = 0; const remaining = { acid: 0, alcohol: 0, amine: 0, "acyl-chloride": 0 };
  for (const b of mols) { for (const gr of recogniseGroups(b.graph)) { if (gr.type === "ester") ester += 1; if (gr.type === "amide") amide += 1; } for (const s of findSites(b.graph)) remaining[s.type] += 1; }
  const water = joins.filter((j) => j.byproduct === "water").length; const hcl = joins.filter((j) => j.byproduct === "hydrogen chloride").length;
  const linkagesHistory = joins.length - hyd.length;
  const chains = mols.length; const m = monomerIds.size;
  return { monomers: m, incorporated: incorporated.size, linkagesGraph: ester + amide, ester, amide, linkagesHistory, waterReleased: water, hclReleased: hcl, waterConsumed: hyd.length, waterBodies: smalls.filter((s) => s.kind === "water").length, hclBodies: smalls.filter((s) => s.kind === "hcl").length, remaining, molecules: chains,
    acyclicRule: m - chains, consistent: ester + amide === linkagesHistory };
}
/** Build an alternating oligomer of a two-monomer polymer through the SAME join() used by the interactive builder.  units = number of repeat units (diol + diacid pairs); ends: which monomer terminates the chain. */
export function buildPolymer(polyId, units, { endWith = null } = {}) {
  const P = CONDENSATION_POLYMERS.find((p) => p.id === polyId); const ms = P.monomers; let cur = makeMonomer(ms[0]); const history = []; const smalls = [];
  const seq = []; const total = P.monomers.length === 1 ? units : units * 2 + (endWith === "first" ? 1 : 0);
  for (let i = 1; i < total; i += 1) seq.push(ms.length === 1 ? ms[0] : ms[i % 2]);
  for (const mid of seq) { const nxt = makeMonomer(mid); const sa = findSites(cur.graph); const sb = findSites(nxt.graph);
    let pair = null; for (const x of sa) { for (const y of sb) { const c = checkJoin(x, y); if (c.ok) { pair = [x, y]; break; } } if (pair) break; }
    if (!pair) throw new Error(`no compatible sites between ${cur.name} and ${nxt.name}`);
    const r = join(cur, pair[0], nxt, pair[1]); if (!r.ok) throw new Error(r.message); history.push({ type: "join", rule: r.rule, byproduct: r.byproductName, bond: r.link.bond, acylMono: r.link.acylMono, nucMono: r.link.nucMono }); smalls.push(r.byproduct); cur = r.product; }
  return { body: cur, history, smalls, polymer: P };
}
export const bodyInfo = (b) => ({ formula: formulaU(b.graph), mass: molarMass(b.graph), valid: validate(b.graph).ok, atoms: b.graph.atoms.length, counts: counts(b.graph) });
export { mass };
