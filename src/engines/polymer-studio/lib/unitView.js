// REPEATING UNIT and MONOMER FINDER for a polymer that is on the canvas (no separate activity: two toggles on the same structure).
//   repeatUnitView(...)  chooses ONE conventional repeating unit of the chain (a window of consecutive backbone segments between two cuts) and describes it: its atoms, the two bonds the
//                        brackets cross, its formula and its text [–CH₂–CHCl–]ₙ.  The window is judged by the periodicity engine (lib/repeat.js classifySelection), and it is aligned to
//                        monomer boundaries using the PROVENANCE of the atoms (atom.mono): a cut bond joins atoms that came from different monomer molecules (or an end group).
//   splitView(...)       takes that unit apart again ON THE SAME STRUCTURE:  addition -> the two bonds to the neighbours are cleaved, the C–C sigma bond becomes C=C again (planar geometry);
//                        condensation -> every ester / amide linkage touching the unit is cleaved and H₂O is added (–OH on the carbonyl carbon, –H on the O or N).  The pieces are moved apart
//                        and each piece is named by comparison with the validated monomer library.  Returns frames t in [0, 1] like a transition.
import { Builder, atomOf, bondOfId, elOf, nbrs, subgraph, components, formulaU, counts, PORT, bondBetween } from "./chem.js";
import { analyseChain, classifySelection, selectionSegments, unitText, libraryName, classifyType } from "./repeat.js";
import { recogniseGroups } from "../../../lib/functional-groups/index.js";
import { embed3d } from "./embed3d.js";
import { superpose, applyRigid } from "./rigid.js";
import { smooth } from "./transition.js";

const sub3 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; const add3 = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; const mul3 = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const unit3 = (v) => { const l = Math.hypot(...v) || 1; return mul3(v, 1 / l); }; const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const anCache = new WeakMap();
export function analyse(chainLike) { let a = anCache.get(chainLike.graph); if (!a) { a = analyseChain(chainLike.graph, chainLike.bb, chainLike.ends ?? [chainLike.capS, chainLike.capE]); anCache.set(chainLike.graph, a); } return a; }

/** Does this bridge (index k) join atoms that came from DIFFERENT monomer molecules (or an end group)?  That is where a repeating unit may begin or end. */
function isBoundary(g, an, k) { const b = bondOfId(g, an.bridges[k]); if (!b) return false; return atomOf(g, b.a).mono !== atomOf(g, b.b).mono; }

/** Choose the unit.  kind "addition": the unit is one monomer unit (2 backbone positions).  kind "condensation": the smallest repeating pattern of the chain (a whole number of monomers).
 *  Returns { ok, message } or { ok, a, b, segs, atoms, cuts, text, formula, status, ... }. */
export function repeatUnitView(chainLike, kind) {
  const g = chainLike.graph; const an = analyse(chainLike); const S = an.segs.length; const nb = an.bridges.length;
  if (kind === "addition" && chainLike.units && chainLike.units.length < 2) return { ok: false, message: "Make the chain longer: at least two units are needed to see the pattern repeat." };
  if (!an.period) return { ok: false, message: kind === "addition" ? "Make the chain longer: at least two units are needed to see the pattern repeat." : "Join more monomers first: the pattern must repeat at least twice (for example diol + diacid + diol + diacid)." };
  const conv = kind === "addition" ? 2 : an.period; const cands = [];
  for (let a = 0; a + conv <= nb - 1 && a + conv <= S - 2; a += 1) { const b = a + conv; const r = classifySelection(g, an, a, b, { conv }); if (r.accepted) cands.push({ a, b, aligned: isBoundary(g, an, a) && isBoundary(g, an, b), r }); }
  if (!cands.length) return { ok: false, message: "No complete repeating unit fits between the end groups yet: make the chain a little longer." };
  const centre = (S - 1) / 2; const score = (c) => (c.aligned ? 0 : 100) + Math.abs((c.a + c.b) / 2 - centre);
  const best = cands.sort((p, q) => score(p) - score(q))[0]; const segs = selectionSegments(an, best.a, best.b); const atoms = segs.flatMap((s) => s.atoms); const ug = subgraph(g, atoms);
  return { ok: true, a: best.a, b: best.b, segs, atoms, cuts: [an.bridges[best.a], an.bridges[best.b]], aligned: best.aligned, status: best.r.status, text: unitText(g, segs), formula: formulaU(ug), counts: counts(ug), an, kind, conv, monos: [...new Set(atoms.map((id) => atomOf(g, id).mono).filter(Boolean))] };
}

const PALETTE_KEY = (name, i) => name ?? `piece ${i + 1}`;
/** Take the unit apart on the same structure.  chainLike = { graph, coords, bb, ends }; unit = repeatUnitView(...).  Returns { ok, frameAt, fragments, steps, waterAdded, beforeGraph, afterGraph, cutBonds }. */
export function splitView(chainLike, unit) {
  if (!unit?.ok) return { ok: false, message: unit?.message ?? "No repeating unit." };
  const { graph: g, coords } = chainLike; const an = unit.an; const type = classifyType(g, an).type; const inUnit = new Set(unit.atoms);
  const first = coords[an.ends[0]] ?? Object.values(coords)[0]; const last = coords[an.ends[1]] ?? Object.values(coords).at(-1); const axis = unit3(sub3(last, first));
  let up = sub3([0, 1, 0], mul3(axis, axis[1])); if (Math.hypot(...up) < 0.2) up = sub3([0, 0, 1], mul3(axis, axis[2])); up = unit3(up);
  const bld = new Builder(g); const base = { ...coords }; const synth = []; const cutBonds = []; const steps = []; let waterAdded = 0; let fromCoords = { ...coords }; const planar = {};
  if (type === "addition") {
    const left = unit.cuts[0]; const right = unit.cuts[1]; const sigma = an.bridges[unit.a + 1]; for (const id of [left, right]) { bld.removeBond(id); cutBonds.push(id); } bld.setOrder(sigma, 2);
    const ug = new Builder(subgraph(g, unit.atoms)); ug.setOrder(sigma, 2); const U = ug.done(); const tail = an.segs[unit.a + 1].entry ?? an.segs[unit.a + 1].atoms[0]; const emb = embed3d(U, { backbone: new Set([sigma]), start: tail });
    const m = superpose(unit.atoms.map((id) => emb[id]), unit.atoms.map((id) => coords[id])); for (const id of unit.atoms) planar[id] = applyRigid(m, emb[id]);
    steps.push("Cut the two continuation bonds that join this unit to its neighbours.", "Turn the C–C single bond between the two end carbons back into a C=C double bond (the σ bond stays, a π bond is restored).", "Keep every side group exactly as it is: this is the monomer.");
  } else {
    const bridgeIds = new Set(an.bridges.slice(unit.a, unit.b + 1)); const links = recogniseGroups(g).filter((x) => (x.type === "ester" || x.type === "amide") && bridgeIds.has(bondBetween(g, x.carbon, x.hetero)?.id));
    for (const L of links) { const bd = bondBetween(g, L.carbon, L.hetero); bld.removeBond(bd.id); cutBonds.push(bd.id); const u = unit3(sub3(coords[L.hetero], coords[L.carbon])); const n = unit3(cross(u, axis).some((v) => Math.abs(v) > 1e-6) ? cross(u, axis) : [0, 0, 1]);
      const o = bld.atom("O", { synth: true, mono: atomOf(g, L.carbon).mono }); bld.bond(L.carbon, o, 1); const h1 = bld.atom("H", { synth: true, mono: atomOf(g, L.carbon).mono }); bld.bond(o, h1, 1); const h2 = bld.atom("H", { synth: true, mono: atomOf(g, L.hetero).mono }); bld.bond(L.hetero, h2, 1);
      const pO = add3(coords[L.carbon], mul3(u, 1.3)); base[o] = pO; base[h1] = add3(pO, add3(mul3(u, 0.35), mul3(n, 0.9))); base[h2] = add3(coords[L.hetero], add3(mul3(u, -0.98), mul3(n, -0.25))); synth.push(o, h1, h2); waterAdded += 1; }
    fromCoords = { ...base };
    steps.push("Find the ester / amide linkages next to the repeating unit.", "Cut each linkage between the carbonyl carbon and the O (or N) atom.", `Add one H₂O to each cut: the –OH goes on the carbonyl carbon (a carboxylic acid), the –H goes on the O or N (an alcohol or an amine).`, "The pieces inside the brackets are the monomers: each has two reactive end groups.");
  }
  const all = bld.done(); const comps = components(all); const compOf = new Map(); comps.forEach((c, i) => c.forEach((id) => compOf.set(id, i)));
  const proj = (id) => { const p = base[id]; return p[0] * axis[0] + p[1] * axis[1] + p[2] * axis[2]; };
  const order = comps.map((c, i) => ({ i, s: c.reduce((s, id) => s + proj(id), 0) / c.length })).sort((p, q) => p.s - q.s).map((x) => x.i); const rank = new Map(order.map((i, r) => [i, r]));
  const unitComp = (i) => comps[i].some((id) => inUnit.has(id)); const K = comps.length; const SP = 2.3; const LIFT = 3.1;
  const disp = comps.map((_, i) => add3(mul3(axis, (rank.get(i) - (K - 1) / 2) * SP), unitComp(i) ? mul3(up, LIFT) : [0, 0, 0]));
  const to = {}; for (const a of all.atoms) { const p = (type === "addition" && planar[a.id]) ? planar[a.id] : base[a.id]; to[a.id] = add3(p, disp[compOf.get(a.id)]); }
  const from = {}; for (const a of all.atoms) from[a.id] = fromCoords[a.id] ?? base[a.id]; const T_CUT = 0.34;
  const fragments = comps.map((c, i) => ({ comp: i, atoms: c, inUnit: unitComp(i) })).filter((f) => f.inUnit && !(type === "addition" && false)).map((f, k) => { const sg = subgraph(all, f.atoms); const mono = f.atoms.map((id) => atomOf(all, id).mono).find(Boolean); return { atoms: f.atoms, name: libraryName(sg), mono, formula: formulaU(sg), index: k }; });
  // when a piece also holds atoms outside the unit (condensation chain ends) it is not a monomer: keep only pieces entirely inside the unit
  const pure = fragments.filter((f) => f.atoms.every((id) => inUnit.has(id) || synth.includes(id)));
  const byName = new Map(); for (const f of pure) { const k = PALETTE_KEY(f.name, f.index); byName.set(k, (byName.get(k) ?? 0) + 1); }
  const beforeGraph = g; const afterGraph = all;
  const pairs = cutBonds.map((id) => { const b = bondOfId(g, id); return [b.a, b.b]; });
  const frameAt = (t0) => { const t = Math.max(0, Math.min(1, t0)); const k = smooth(t); const cut = t >= T_CUT; const coordsT = {}; const ids = cut ? all.atoms : g.atoms; for (const a of ids) { const p = from[a.id]; const q = to[a.id]; coordsT[a.id] = [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k, p[2] + (q[2] - p[2]) * k]; }
    return { t, phase: cut ? "product" : "approach", graph: cut ? afterGraph : beforeGraph, coords: coordsT, ghosts: { forming: [], breaking: cut && t < 0.7 ? pairs.map((pair) => ({ pair, w: 1 - (t - T_CUT) / (0.7 - T_CUT) })) : [] } }; };
  return { ok: true, type, frameAt, beforeGraph, afterGraph, fragments: pure.map((f) => ({ ...f, name: f.name ?? "a molecule that is not in the library" })), count: Object.fromEntries(byName), steps, waterAdded, cutBonds, synth, unitAtoms: unit.atoms, to, from };
}
export { PORT, nbrs, elOf };
