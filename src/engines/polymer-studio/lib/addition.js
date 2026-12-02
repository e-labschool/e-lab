// ADDITION POLYMER CONSTRUCTION (a structural model, NOT a spontaneous reaction).
//   monomer  CH2=CHX  ->  repeat unit  –CH2–CHX–   : the C=C double bond becomes a single bond (the sigma bond keeps its id), no atom is lost, each ex-alkene carbon gains one new bond
//   (to the neighbouring unit or to a chain-end group).  Head-to-tail is the default arrangement; every unit is a copy of the monomer with new, persistent atom ids and its own provenance.
//   Chain ends: a finite chain carries END GROUPS: hydrogen caps (a saturated molecule) or open connection PORTS ("*", a continuation bond, never an unpaired electron).
// The finite chain (graph), the idealised repeat unit (repeatUnit) and the displayed count n are separate things; n is a number of units, never a fixed atom count.
import * as C from "./chem.js";
import { Builder, parse, newMonoId, formula, formulaU, molarMass, counts, sub, nbrs, elOf, validate, PORT, mass } from "./chem.js";
import { embed3d, alignPCA, minNonBonded } from "./embed3d.js";

export const ADDITION = [
  { id: "ethene", name: "Ethene", short: "ethene", smiles: "C=C", polymer: "Polyethene", polymerShort: "poly(ethene)", note: "poly(ethene), also called polythene" },
  { id: "propene", name: "Propene", short: "propene", smiles: "C=CC", polymer: "Polypropene", polymerShort: "poly(propene)", note: "poly(propene)" },
  { id: "chloroethene", name: "Chloroethene", short: "chloroethene", smiles: "C=CCl", polymer: "Polyvinyl chloride", polymerShort: "PVC", note: "poly(chloroethene), PVC" },
  { id: "tetrafluoroethene", name: "Tetrafluoroethene", short: "tetrafluoroethene", smiles: "FC(F)=C(F)F", polymer: "Polytetrafluoroethene", polymerShort: "PTFE", note: "poly(tetrafluoroethene), PTFE" },
  { id: "phenylethene", name: "Phenylethene", short: "phenylethene", smiles: "C=Cc1ccccc1", polymer: "Polystyrene", polymerShort: "polystyrene", note: "poly(phenylethene), polystyrene; phenylethene is also called styrene" },
  { id: "methyl-methacrylate", name: "Methyl methacrylate", short: "methyl methacrylate", smiles: "C=C(C)C(=O)OC", polymer: "Poly(methyl methacrylate)", polymerShort: "PMMA", note: "systematic name of the monomer: methyl 2-methylpropenoate" },
  { id: "acrylonitrile", name: "Acrylonitrile", short: "acrylonitrile", smiles: "C=CC#N", polymer: "Polyacrylonitrile", polymerShort: "PAN", note: "systematic name of the monomer: propenenitrile" },
];
export const additionById = (id) => ADDITION.find((m) => m.id === id) ?? ADDITION[0];
export const MAX_UNITS = 200; export const ATOMIC_MAX = 14; // longest chain drawn atom by atom in 3D; beyond it the 3D view switches to a labelled coarse-grained model

const tplCache = new Map();
/** Monomer template: { graph, tail, head, cc } -- the C=C bond is found from the graph; tail = the carbon with fewer heavy substituents (CH2 =), head = the other (CHX). */
export function template(id) {
  if (tplCache.has(id)) return tplCache.get(id);
  const m = additionById(id); const g = parse(m.smiles); const cc = g.bonds.find((b) => b.order === 2 && !b.aromatic && elOf(g, b.a) === "C" && elOf(g, b.b) === "C");
  const heavySubs = (c, other) => nbrs(g, c).filter((n) => n.other !== other && elOf(g, n.other) !== "H").length;
  const ha = heavySubs(cc.a, cc.b); const hb = heavySubs(cc.b, cc.a); const tail = ha <= hb ? cc.a : cc.b; const head = tail === cc.a ? cc.b : cc.a;
  const t = { graph: g, tail, head, cc: cc.id, m }; tplCache.set(id, t); return t;
}
/** A fresh monomer molecule (new atom ids, new monomer id): { graph, mono, tail, head, cc (the C=C bond id), coords }. */
export function monomerGraph(id) {
  const t = template(id); const mono = newMonoId(); const b = new Builder(); const map = new Map();
  for (const a of t.graph.atoms) map.set(a.id, b.atom(a.el, { mono, mtype: id }));
  let cc = null; for (const x of t.graph.bonds) { const nb = b.bond(map.get(x.a), map.get(x.b), x.order, x.aromatic); if (x.id === t.cc) cc = nb; }
  const graph = b.done(); const tail = map.get(t.tail); const head = map.get(t.head);
  return { graph, mono, mtype: id, tail, head, cc, coords: alignPCA(embed3d(graph, { backbone: new Set([cc]), start: tail })) };
}

function addUnit(b, id, flip) {
  const t = template(id); const mono = newMonoId(); const map = new Map(); const atoms = [];
  for (const a of t.graph.atoms) { const nid = b.atom(a.el, { mono, mtype: id }); map.set(a.id, nid); atoms.push(nid); }
  let sigma = null; for (const x of t.graph.bonds) { const nb = b.bond(map.get(x.a), map.get(x.b), x.order, x.aromatic); if (x.id === t.cc) { b.setOrder(nb, 1); sigma = nb; } }
  const tail = map.get(t.tail); const head = map.get(t.head);
  return { mono, atoms, tail, head, start: flip ? head : tail, end: flip ? tail : head, sigma, flip };
}
const capAtom = (b, mode) => b.atom(mode === "port" ? PORT : "H", { cap: true, role: "end group" });
const bbOrder = (units, capS, capE, bonds) => { const find = (x, y) => bonds.find((q) => (q.a === x && q.b === y) || (q.a === y && q.b === x))?.id; const out = [find(capS, units[0].start)]; units.forEach((u, i) => { out.push(u.sigma); if (i + 1 < units.length) out.push(find(u.end, units[i + 1].start)); }); out.push(find(units.at(-1).end, capE)); return out; };
const flips = (n, arrangement) => Array.from({ length: n }, (_, i) => arrangement === "alternating" && i % 2 === 1);

/** Build a finite chain of n units.  opts: { end: "H" | "port", arrangement: "head-to-tail" | "alternating", conf: "zigzag" | "coil", tact: null | "iso" | "syndio" | "atactic", seed }.  Returns a chain object (immutable by convention). */
export function buildChain(monId, n, opts = {}) {
  const end = opts.end ?? "H"; const arrangement = opts.arrangement ?? "head-to-tail"; const b = new Builder(); const units = [];
  const fl = flips(n, arrangement);
  for (let i = 0; i < n; i += 1) units.push(addUnit(b, monId, fl[i]));
  for (let i = 0; i + 1 < n; i += 1) b.bond(units[i].end, units[i + 1].start, 1);
  const capS = capAtom(b, end); b.bond(capS, units[0].start, 1); const capE = capAtom(b, end); b.bond(capE, units[n - 1].end, 1);
  const graph = b.done(); const chain = { kind: "addition", monId, n, graph, units, capS, capE, end, arrangement, conf: opts.conf ?? "zigzag", tact: opts.tact ?? null, seed: opts.seed ?? 5, bb: bbOrder(units, capS, capE, graph.bonds) };
  const flat = layout(chain, null); return { ...chain, coords: alignPCA(chain.conf === "coil" && chain.n <= COIL_MAX ? coilize(chain, flat) : flat) };
}
const COIL_MAX = 20; // atomistic coils are generated up to this many units (longer chains are drawn coarse-grained anyway)
/** A COIL: the zigzag chain with some backbone torsions turned from anti (180°) to gauche (±60°) by rigid rotations of the downstream part about the bond.  Bond lengths, bond angles and the
 *  configuration (tacticity) are untouched: a conformation change only.  A turn that makes two non-bonded atoms overlap is not made. */
function coilize(chain, coords) {
  let r = chain.seed * 7919 + 13; const rnd = () => { r = (r * 1103515245 + 12345) % 2147483648; return r / 2147483648; }; const g = chain.graph; const out = {}; for (const [k, v] of Object.entries(coords)) out[k] = [...v];
  const nodes = new Map(g.atoms.map((a) => [a.id, a])); void nodes;
  for (let k = 2; k < chain.bb.length - 2; k += 1) { const bond = g.bonds.find((q) => q.id === chain.bb[k]); const tipSide = new Set([chain.capE]); // atoms downstream: everything reachable from the end group without crossing this bond
    const down = (() => { const seen = new Set([bond.b]); const st = [bond.b]; while (st.length) { const x = st.pop(); for (const n of C.nbrs(g, x)) { if (n.bond.id === bond.id || seen.has(n.other)) continue; seen.add(n.other); st.push(n.other); } } return seen; })(); void tipSide;
    if (down.has(bond.a)) continue; if (rnd() < 0.45) continue; const sign = rnd() < 0.5 ? 1 : -1; const o = out[bond.a]; const ax = out[bond.b].map((v, i) => v - o[i]); const L = Math.hypot(...ax); const u = ax.map((v) => v / L); const th = sign * (2 * Math.PI) / 3; const cs = Math.cos(th); const sn = Math.sin(th);
    const saved = new Map(); for (const id of down) { saved.set(id, out[id]); const p = out[id].map((v, i) => v - o[i]); const d = p[0] * u[0] + p[1] * u[1] + p[2] * u[2]; const cr = [u[1] * p[2] - u[2] * p[1], u[2] * p[0] - u[0] * p[2], u[0] * p[1] - u[1] * p[0]]; out[id] = p.map((v, i) => v * cs + cr[i] * sn + u[i] * d * (1 - cs)).map((v, i) => v + o[i]); }
    if (minNonBonded(g, out) < 1.25) for (const [id, v] of saved) out[id] = v; }
  return out;
}
function layout(chain, fixed) {
  const bbSet = new Set(chain.bb); const o = { backbone: bbSet, conf: chain.conf, seed: chain.seed, fixed: fixed ?? undefined, start: chain.units[0].start };
  const cfg = cfgPlan(chain); if (cfg) o.cfg = cfg; return embed3d(chain.graph, o);
}
/** Stereo plan: tacticity is a CONFIGURATION: the chirality sign (triple product prev, next, substituent) of every stereogenic head carbon is fixed; conformation is separate. */
export function stereocentres(chain, strict = true) {
  const g = chain.graph; if (chain.arrangement !== "head-to-tail") return [];
  return chain.units.map((u, i) => { const subs = nbrs(g, u.head).filter((n) => n.other !== u.tail && elOf(g, n.other) !== "H"); const hs = nbrs(g, u.head).filter((n) => n.other !== u.tail && elOf(g, n.other) === "H");
    const links = nbrs(g, u.head).filter((n) => n.other === chain.units[i + 1]?.start || n.other === chain.capE);
    const next = links[0]?.other; const stereo = subs.filter((s) => s.other !== next); const distinct = stereo.length + hs.length === 2 && (stereo.length === 2 ? (stereo.length === 2) : stereo.length === 1);
    return stereo.length >= 1 && next && (distinct || !strict) ? { i, atom: u.head, prev: u.tail, next, x: stereo.sort((p, q) => (elOf(g, q.other) === "C" ? 1 : 0) - (elOf(g, p.other) === "C" ? 1 : 0) || p.other.localeCompare(q.other))[0].other } : null; }).filter(Boolean);
}
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export function tacticSigns(kind, count, seed = 3) { const r = rng(seed); const out = []; for (let k = 0; k < count; k += 1) out.push(kind === "iso" ? 1 : kind === "syndio" ? (k % 2 ? -1 : 1) : (r() < 0.5 ? 1 : -1)); if (kind === "atactic" && count > 2 && out.every((s) => s === out[0])) out[1] = -out[0]; return out; }
function cfgPlan(chain) {
  const kind = chain.tact ?? (chain.conf === "zigzag" ? "syndio" : null); if (!kind) return null; const sc = stereocentres(chain, false); if (!sc.length) return null; const signs = tacticSigns(kind, sc.length, chain.seed); const plan = {}; sc.forEach((s, k) => { plan[s.atom] = { prev: s.prev, next: s.next, x: s.x, sign: signs[k] }; }); return plan;
}
/** Read the configuration sequence back from the 3D coordinates: +1 / -1 chirality sign per stereogenic head carbon (independent of conformation), and the diads: m (meso, adjacent signs differ) / r (racemo). */
export function readTacticity(chain, coords = chain.coords) {
  const g = chain.graph; const sc = stereocentres(chain); const sig = sc.map((s) => { const c = coords[s.atom]; const a = coords[s.prev]; const bb = coords[s.next]; const x = coords[s.x]; const A = [a[0] - c[0], a[1] - c[1], a[2] - c[2]]; const B = [bb[0] - c[0], bb[1] - c[1], bb[2] - c[2]]; const X = [x[0] - c[0], x[1] - c[1], x[2] - c[2]];
    const cr = [B[1] * X[2] - B[2] * X[1], B[2] * X[0] - B[0] * X[2], B[0] * X[1] - B[1] * X[0]]; return Math.sign(A[0] * cr[0] + A[1] * cr[1] + A[2] * cr[2]); });
  const diads = []; for (let k = 0; k + 1 < sig.length; k += 1) diads.push(sig[k] === sig[k + 1] ? "m" : "r"); void g;
  const kind = !diads.length ? "undefined" : diads.every((d) => d === "m") ? "isotactic" : diads.every((d) => d === "r") ? "syndiotactic" : "atactic";
  return { signs: sig, diads, kind, centres: sc.map((s) => s.atom) };
}
/** A chain made of two EXISTING monomer molecules (their own atom ids and provenance): head of the first bonds to the tail of the second, both C=C become C–C, two end groups are added.
 *  This is the first join of two free monomers; end groups (H or open ports) are the model's bookkeeping, so the only atoms that are new are those end-group atoms. */
export function chainFromMonomers(mols, opts = {}) {
  const end = opts.end ?? "H"; const b = new Builder(); const units = [];
  for (const mol of mols) { for (const a of mol.graph.atoms) b.atoms.push({ ...a }); for (const x of mol.graph.bonds) b.bonds.push({ ...x }); b.setOrder(mol.cc, 1); units.push({ mono: mol.mono, atoms: mol.graph.atoms.map((a) => a.id), tail: mol.tail, head: mol.head, start: mol.tail, end: mol.head, sigma: mol.cc, flip: false }); }
  for (let i = 0; i + 1 < units.length; i += 1) b.bond(units[i].end, units[i + 1].start, 1);
  const capS = capAtom(b, end); b.bond(capS, units[0].start, 1); const capE = capAtom(b, end); b.bond(capE, units.at(-1).end, 1);
  const graph = b.done(); const chain = { kind: "addition", monId: mols[0].mtype, n: mols.length, graph, units, capS, capE, end, arrangement: "head-to-tail", conf: "zigzag", tact: opts.tact ?? null, seed: opts.seed ?? 5, bb: bbOrder(units, capS, capE, graph.bonds) };
  return { ...chain, coords: alignPCA(layout(chain, null)) };
}
/** Add one unit at the growing (head) end.  Every existing atom keeps its id and its coordinates; only the end group moves to the new end. */
export function extend(chain, count = 1) {
  let c = chain; for (let k = 0; k < count && c.n < MAX_UNITS; k += 1) c = extend1(c); return c;
}
/** Incorporate an EXISTING monomer molecule (its own atoms and bond ids) at the growing end of the chain. */
export const extendWith = (chain, mol) => extend1(chain, mol);
function extend1(chain, mol = null) {
  const b = new Builder(chain.graph); const last = chain.units.at(-1); const capBond = b.between(last.end, chain.capE); b.removeBond(capBond.id);
  const flip = chain.arrangement === "alternating" && chain.n % 2 === 1; let u;
  if (mol) { for (const a of mol.graph.atoms) b.atoms.push({ ...a }); for (const x of mol.graph.bonds) b.bonds.push({ ...x }); b.setOrder(mol.cc, 1); u = { mono: mol.mono, atoms: mol.graph.atoms.map((a) => a.id), tail: mol.tail, head: mol.head, start: flip ? mol.head : mol.tail, end: flip ? mol.tail : mol.head, sigma: mol.cc, flip }; } else u = addUnit(b, chain.monId, flip);
  const link = b.bond(last.end, u.start, 1); b.bond(chain.capE, u.end, 1);
  const graph = b.done(); const units = [...chain.units, u]; const next = { ...chain, n: chain.n + 1, graph, units, bb: [...chain.bb.slice(0, -1), link, u.sigma, graph.bonds.find((q) => (q.a === chain.capE && q.b === u.end) || (q.b === chain.capE && q.a === u.end)).id] };
  const fixed = {}; for (const [k, v] of Object.entries(chain.coords)) if (k !== chain.capE) fixed[k] = v;
  return { ...next, coords: { ...fixed, ...layout(next, fixed) } };
}
/** Remove the last unit (the end group moves back).  Returns a new chain (n >= 1). */
export function shrink(chain) {
  if (chain.n <= 1) return chain; const b = new Builder(chain.graph); const last = chain.units.at(-1); const prev = chain.units.at(-2);
  b.removeAtoms(last.atoms); const link = null; void link; b.bond(chain.capE, prev.end, 1); const graph = b.done(); const units = chain.units.slice(0, -1);
  const capB = graph.bonds.find((q) => (q.a === chain.capE && q.b === prev.end) || (q.b === chain.capE && q.a === prev.end));
  const next = { ...chain, n: chain.n - 1, graph, units, bb: [...chain.bb.slice(0, -3), capB.id] };
  const fixed = {}; for (const [k, v] of Object.entries(chain.coords)) if (graph.atoms.some((a) => a.id === k) && k !== chain.capE) fixed[k] = v;
  return { ...next, coords: { ...fixed, ...layout(next, fixed) } };
}
export function setUnits(chain, n) { const t = Math.max(1, Math.min(MAX_UNITS, Math.round(n))); let c = chain; while (c.n < t) c = extend1(c); while (c.n > t) c = shrink(c); return centred(c); }
/** Translate the coordinates so the chain's centroid is at the origin (a pure translation: shape and configuration are unchanged). */
function centred(c) { const ids = Object.keys(c.coords); if (!ids.length) return c; const m = [0, 1, 2].map((i) => ids.reduce((s, k) => s + c.coords[k][i], 0) / ids.length); const out = {}; for (const k of ids) out[k] = c.coords[k].map((v, i) => v - m[i]); return { ...c, coords: out }; }
/** Change the end groups (H <-> port) or the conformation / tacticity: rebuilds from scratch with the same number of units (new ids; a deliberate rebuild). */
export const rebuild = (chain, patch) => buildChain(chain.monId, chain.n, { end: chain.end, arrangement: chain.arrangement, conf: chain.conf, tact: chain.tact, seed: chain.seed, ...patch });

/** The idealised repeat unit: the monomer's atoms with the C=C turned into C–C and two open continuation ports (not radicals).  Separate from any finite chain. */
export function repeatUnit(monId) {
  const t = template(monId); const b = new Builder(); const map = new Map(); const mono = newMonoId();
  for (const a of t.graph.atoms) map.set(a.id, b.atom(a.el, { mono, mtype: monId }));
  const sig = []; for (const x of t.graph.bonds) { const id = b.bond(map.get(x.a), map.get(x.b), x.order, x.aromatic); if (x.id === t.cc) { b.setOrder(id, 1); sig.push(id); } }
  const pT = b.atom(PORT, { cap: true, role: "port" }); const bT = b.bond(pT, map.get(t.tail), 1); const pH = b.atom(PORT, { cap: true, role: "port" }); const bH = b.bond(map.get(t.head), pH, 1);
  const graph = b.done(); return { graph, tail: map.get(t.tail), head: map.get(t.head), sigma: sig[0], portTail: pT, portHead: pH, bb: [bT, sig[0], bH], monId };
}
/** Everything the information drawer shows, DERIVED from the graph. */
export function chainInfo(chain) {
  const m = additionById(chain.monId); const mono = parse(m.smiles); const ru = repeatUnit(chain.monId); const ruG = { atoms: ru.graph.atoms.filter((a) => a.el !== PORT), bonds: ru.graph.bonds.filter((x) => ![ru.portTail, ru.portHead].includes(x.a) && ![ru.portTail, ru.portHead].includes(x.b)) };
  const g = chain.graph; const ends = [chain.capS, chain.capE].map((id) => elOf(g, id)); const backbone = chain.units.length * 2; const unitMass = molarMass(ruG); const exact = molarMass(g);
  const endAtoms = g.atoms.filter((a) => a.cap && a.el !== PORT); const endMass = endAtoms.reduce((s, a) => s + mass(a.el), 0);
  return { monomer: m.name, monomerFormula: formulaU(mono), monomerMass: molarMass(mono), polymer: m.polymer, polymerShort: m.polymerShort, unitFormula: formulaU(ruG), unitMass, n: chain.n, backbone, ends, endMode: chain.end, endMass, finiteFormula: formulaU(g), finiteMass: exact, nTimesUnit: unitMass * chain.n, atoms: g.atoms.length, valid: validate(g).ok, conservation: counts(ruG) };
}
/** Condensed text of a chain: H–[CH₂–CHX]ₙ–H style with the real number of units (for display, not a fixed formula). */
export const unitCondensed = (monId) => ({ ethene: "CH₂–CH₂", propene: "CH₂–CH(CH₃)", chloroethene: "CH₂–CHCl", tetrafluoroethene: "CF₂–CF₂", phenylethene: "CH₂–CH(C₆H₅)", "methyl-methacrylate": "CH₂–C(CH₃)(COOCH₃)", acrylonitrile: "CH₂–CH(CN)" })[monId];
export { sub };
