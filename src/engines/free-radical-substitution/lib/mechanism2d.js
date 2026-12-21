// 2D MECHANISM of the radical substitution steps, GENERATED from the same elementary-step descriptions the 3D engine uses (lib/paths.js, radical.js): reactant row and product row of
// fully displayed formulas, with the arrows of electronMoves().  Half-headed fishhook arrows (ONE electron) for every homolytic movement; a full-headed arrow (an electron PAIR) only for
// heterolysis.  Frame schema: src/engines/shared-mechanism/frame.js.  Atom ids are shared by both rows, so a conservation check can compare them atom for atom.
import { components } from "./molecules.js";
import { identify, instantiate, template, radicalTemplate } from "./molecules.js";
import { applyElementary, electronMoves, conservedR } from "../../../lib/reactions/radical.js";
import { finalise, bboxOfSpecies, shift } from "../../shared-mechanism/frame.js";
import { layoutDisplayed, drawnAccount } from "./layout2d.js";
import { hydrogenEnvironments } from "./hydrogens.js";
import { classify } from "./paths.js";
import { HALOGENS } from "../data/chemdata.js";

/** Merge species into ONE graph with distinct atom ids (prefix p0., p1., ...). */
function combine(keys) {
  const atoms = []; const bonds = []; const groups = [];
  keys.forEach((k, i) => { const inst = instantiate(k, `p${i}.`); atoms.push(...inst.atoms); bonds.push(...inst.bonds); groups.push(inst.atoms.map((a) => a.id)); });
  return { graph: { atoms, bonds, nextBond: 100000 }, groups };
}
const GAP = 1.35;
function placeRow(items, role) { // items: [{ d }] left to right with plus signs between
  let x = 0; const out = [];
  items.forEach((it, i) => { if (i > 0) { out.push({ type: "plus", x0: x + (GAP + 0.6)/2 - .25, x1: x + (GAP + 0.6)/2 + .25, y: 0 }); x += GAP + 0.6; } const bb = bboxOfSpecies(it.d); const dx = x - bb.x0; out.push({ type: "species", role, d: shift(it.d, dx, 0), bb: { x0: bb.x0 + dx, x1: bb.x1 + dx, y0: bb.y0, y1: bb.y1 } }); x += bb.x1 - bb.x0; });
  return out;
}
const atomEl = (g, id) => g.atoms.find((a) => a.id === id).el;
const side = (from, to) => ((Math.atan2(to.y - from.y, to.x - from.x) * 180) / Math.PI + 360) % 360;
const eqOf = (g, groups, g2) => `${groups.map((ids) => identify(g, ids).display).join(" + ")} → ${components(g2).map((ids) => identify(g2, ids).display).join(" + ")}`;

/** One frame from combined species + an elementary step.  ports: layout options per reactant group index; productPorts per product atom-set (by a probe atom id). */
function buildFrame({ id, title, note, keys, step, ports, prodPorts = {}, bends }) {
  const { graph, groups } = combine(keys); const prod = applyElementary(graph, step);
  const reactD = groups.map((ids, i) => ({ d: layoutDisplayed(graph, ids, ports[i] ?? {}) }));
  const prodComps = components(prod); const order = (ids) => Math.min(...ids.map((x) => groups.findIndex((gr) => gr.includes(x))));
  const prodD = prodComps.slice().sort((a, b) => order(a) - order(b) || 0).map((ids) => { const probe = ids.find((x) => prodPorts[x]) ?? null; return { d: layoutDisplayed(prod, ids, probe ? { anchor: probe, ...prodPorts[probe] } : prodPorts.default ?? {}) }; });
  const rows = [placeRow(reactD, "reactant"), placeRow(prodD, "product")];
  // arrows from the electron movements (positions come from the reactant layout)
  const pos = {}; for (const r of reactD) for (const a of r.d.atoms) pos[a.id] = a; const moves = electronMoves(graph, step);
  const dotOf = (idA) => pos[idA].dots?.[0] ?? 0;
  const arrows = moves.map((m, i) => {
    const half = m.kind !== "full"; let from; let to;
    if (m.from.type === "bond") from = { type: "bond", a: m.from.a, b: m.from.b }; else from = { type: "dot", atom: m.from.atom, deg: dotOf(m.from.atom) };
    if (m.to.type === "bond") to = { type: "bond", a: m.to.a, b: m.to.b };
    else { const other = m.from.type === "bond" ? (m.from.a === m.to.atom ? m.from.b : m.from.a) : m.to.atom; const base = side(pos[other], pos[m.to.atom]); const c0 = (base + 40) % 360; const c1 = (base + 320) % 360; const up = Math.sin(c0 * Math.PI / 180) >= Math.sin(c1 * Math.PI / 180) ? c0 : c1; to = half ? { type: "atom", atom: m.to.atom, side: up } : { type: "lp", atom: m.to.atom, deg: up }; }
    return { id: `a${i + 1}`, kind: half ? "half" : "full", from, to, bend: bends?.[i] ?? (i % 2 ? -1 : 1), text: m.text, electrons: m.electrons };
  });
  const be = [...(step.breaking ?? []).map((b) => ({ a: b.a, b: b.b, mode: b.mode ?? "homolytic", to: b.to, kind: "break" })), ...(step.breaking?.length ? [] : (step.forming ?? []).map(([a, b]) => ({ a, b, mode: "homolytic", kind: "form" })))];
  const f = { id, title, note, be, equation: eqOf(graph, groups, prod), rows, arrows, arrowRow: 0, graph, prod, step, groups, conserved: conservedR(graph, prod) };
  return finalise([f])[0];
}

/** The frames for a halogen X, a substrate (SMILES) and the kind of hydrogen replaced (envKey), in the order of the mechanism. */
export function frsFrames({ smiles = "C", X = "Cl", envKey = null } = {}) {
  const H = HALOGENS[X]; const t = template(smiles); const envs = hydrogenEnvironments(t.graph, X); const env = envs.find((e) => e.key === envKey) ?? envs[0]; const hId = env.hydrogens[0];
  const rKey = radicalTemplate(smiles, hId); const xr = `${X}•`; const x2 = `${X}${X}`;
  const frames = [];
  { const { graph } = combine([x2]); const [a, b] = graph.atoms.map((q) => q.id);
    frames.push(buildFrame({ id: "initiation", title: "Initiation: homolytic fission of X–X", note: `UV energy is supplied to ${H.molecule}. The bond breaks so that each atom keeps ONE of the two bonding electrons: two ${H.radical}s. Each fishhook (half-headed) arrow shows ONE electron moving.`, keys: [x2], step: { breaking: [{ a, b, mode: "homolytic" }] }, ports: [{ anchor: a, east: b }], prodPorts: { [a]: { dotDeg: 0 }, [b]: { dotDeg: 180 } }, bends: [1, 1] })); }
  {
    const s0 = instantiate(smiles, "p0."); const Hid = `p0.${hId}`; const Cid = s0.bonds.map((b) => (b.a === Hid ? b.b : b.b === Hid ? b.a : null)).find(Boolean); const Y = "p1.a1";
    frames.push(buildFrame({ id: "prop1", title: "Propagation 1: hydrogen abstraction", note: `The ${H.radical} takes a hydrogen ATOM: one electron of the C–H bond and the radical's unpaired electron make the H–${X} bond; the other C–H electron stays on carbon as the unpaired electron of the alkyl radical.`, keys: [smiles, xr], step: { breaking: [{ a: Cid, b: Hid, mode: "homolytic" }], forming: [[Hid, Y]] }, ports: [{ anchor: Cid, east: Hid }, { dotDeg: 180 }], prodPorts: { [Cid]: { dotDeg: 0 }, [Hid]: { east: Y } } })); }
  { const s0 = instantiate(smiles, "p0."); const Hid = `p0.${hId}`; const Cid = s0.bonds.map((b) => (b.a === Hid ? b.b : b.b === Hid ? b.a : null)).find(Boolean);
    const { graph } = combine([rKey, x2]); const C = graph.atoms.find((a) => a.rad > 0 && a.el === "C").id; const T = graph.atoms.find((a) => a.id.startsWith("p1.")).id; const Y = graph.atoms.filter((a) => a.id.startsWith("p1."))[1].id; void Cid;
    frames.push(buildFrame({ id: "prop2", title: "Propagation 2: halogen transfer", note: `The alkyl radical takes one halogen ATOM from ${H.molecule}: its unpaired electron and one electron of the ${X}–${X} bond make the new C–${X} bond; the other electron stays on the departing ${X} atom, which is now a ${H.radical} again (regenerated).`, keys: [rKey, x2], step: { breaking: [{ a: T, b: Y, mode: "homolytic" }], forming: [[C, T]] }, ports: [{ anchor: C, dotDeg: 0 }, { anchor: T, east: Y }], prodPorts: { [C]: { east: T }, [Y]: { dotDeg: 180 } } })); }
  { const { graph } = combine([xr, xr]); const [A, B] = graph.atoms.map((a) => a.id);
    frames.push(buildFrame({ id: "term-xx", title: "Termination 1: X• + X•", note: `Two ${H.radical}s combine: the two unpaired electrons form one ${X}–${X} bond. Two radicals are removed and none is made.`, keys: [xr, xr], step: { forming: [[A, B]] }, ports: [{ dotDeg: 0 }, { dotDeg: 180 }], prodPorts: { [A]: { east: B } } })); }
  { const { graph } = combine([rKey, xr]); const C = graph.atoms.find((a) => a.el === "C" && a.rad > 0).id; const Y = "p1.a1";
    frames.push(buildFrame({ id: "term-rx", title: "Termination 2: R• + X•", note: `An alkyl radical and a ${H.radical} combine: the two unpaired electrons form the C–${X} bond of the haloalkane.`, keys: [rKey, xr], step: { forming: [[C, Y]] }, ports: [{ anchor: C, dotDeg: 0 }, { dotDeg: 180 }], prodPorts: { [C]: { east: Y } } })); }
  { const { graph } = combine([rKey, rKey]); const cs = graph.atoms.filter((a) => a.el === "C" && a.rad > 0).map((a) => a.id);
    frames.push(buildFrame({ id: "term-rr", title: "Termination 3: R• + R•", note: "Two alkyl radicals combine: the two unpaired electrons form a new C–C bond, giving a larger alkane (for methyl radicals, ethane). Another product mixture component, so the chain products are not pure.", keys: [rKey, rKey], step: { forming: [[cs[0], cs[1]]] }, ports: [{ anchor: cs[0], dotDeg: 0 }, { anchor: cs[1], dotDeg: 180 }], prodPorts: { [cs[0]]: { east: cs[1] } } })); }
  return frames;
}
/** Bond Fission frames: one homolytic, one heterolytic example (keys: "Cl2", "HCl", ...). */
export function fissionFrames({ homolytic = "Cl2", heterolytic = "HCl" } = {}) {
  const out = [];
  { const { graph } = combine([homolytic]); const [a, b] = graph.atoms.filter((x) => x.el !== "H" || graph.atoms.length === 2).map((x) => x.id);
    out.push(buildFrame({ id: "homolytic", title: "Homolytic fission", note: "The bonding pair is split ONE electron to each atom: two neutral radicals. Two half-headed (fishhook) arrows, one for each electron.", keys: [homolytic], step: { breaking: [{ a, b, mode: "homolytic" }] }, ports: [{ anchor: a, east: b }], prodPorts: { [a]: { dotDeg: 0 }, [b]: { dotDeg: 180 } }, bends: [1, 1] })); }
  { const { graph } = combine([heterolytic]); const ids = graph.atoms.map((x) => x.id); const h = graph.atoms.find((x) => x.el === "H"); const other = graph.atoms.find((x) => x.el !== "H"); const a = h ? h.id : ids[0]; const b = other ? other.id : ids[1];
    out.push(buildFrame({ id: "heterolytic", title: "Heterolytic fission", note: "BOTH bonding electrons go to the same atom: it becomes a negative ion with a lone pair and the other atom a positive ion. One full-headed curly arrow for the electron pair.", keys: [heterolytic], step: { breaking: [{ a, b, mode: "heterolytic", to: b }] }, ports: [{ anchor: a, east: b }], prodPorts: {} })); }
  return out;
}
/** Conservation of the DRAWN 2D rows: atoms by element, charge, electrons (bonding + lone pairs + unpaired) and radicals must match between the reactant and product rows. */
export function frameAccounts(frame) { const acc = (row) => drawnAccount(row.filter((it) => it.type === "species").map((it) => it.d)); return { reactants: acc(frame.rows[0]), products: acc(frame.rows[1]) }; }
export const frameClasses = (frame) => frame.arrows.map((a) => a.kind);
export { classify };
