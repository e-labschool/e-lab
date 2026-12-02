// CONSTRUCTION OPERATIONS (Smart mode): structural edits of ONE molecular graph.  Every operation is pure: it returns { ok:true, graph, kind, message, ... } or
// { ok:false, message } and a rejected edit never touches the molecule.  Different tools are DIFFERENT chemical operations (spec 17-18), shown to the student as:
//   replace   one hydrogen of the target atom is replaced by the fragment (no carbon is lost; a carbon-containing fragment ADDS carbons)
//   convert   an EXISTING terminal / chain carbon becomes the group (carbonyl, -CHO, -COOH, -CONH2, -COCl, -C≡N): the carbon count does not change
//   swap      an existing substituent (-Cl, -OH, -NH2, -CH3 ...) is replaced by the new fragment
//   remove    a terminal group is taken off and its carbon gets a hydrogen back
//   bond      a C-C bond becomes single / double / triple (hydrogens are recalculated)
// Hydrogens are recalculated for every affected atom; valency is never violated; unstable or unsupported arrangements are refused WITH a reason (a gem-diol, an enol ...).
// These are STRUCTURAL EDITS, not chemical reactions.
import { addAtom, addBond, removeAtom, setBondOrder, getAtom, neighbours, hydrogensOn, elementOf, bondBetween, ringCount, heavyNeighbours } from "../../hydrocarbon-studio/lib/molecularGraph.js";
import { parseSmiles, formulaText, carbonCount, remaining, canonicalKey } from "./mol.js";

export const MAX_CARBONS = 12;
export const SIZE_MESSAGE = `Construction limit: a molecule holds up to ${MAX_CARBONS} carbon atoms in this studio (tested for smooth teaching). Remove a group first.`;
/** The tray tools.  frag = SMILES of the fragment, ROOT ATOM FIRST (the atom that bonds to the molecule); hydrogens are added and one is taken off the root (an attachment port, not a radical). */
export const TOOLS = [
  { id: "oh", kind: "group", label: "–OH", name: "Hydroxyl", frag: "O", root: "O", carbons: 0, note: "Replaces a hydrogen. On a saturated carbon it makes an alcohol; on a benzene ring a phenol." },
  { id: "f", kind: "group", label: "–F", name: "Fluorine", frag: "F", root: "F", carbons: 0, note: "Replaces a hydrogen (a halogen)." },
  { id: "cl", kind: "group", label: "–Cl", name: "Chlorine", frag: "Cl", root: "Cl", carbons: 0, note: "Replaces a hydrogen (a halogen)." },
  { id: "br", kind: "group", label: "–Br", name: "Bromine", frag: "Br", root: "Br", carbons: 0, note: "Replaces a hydrogen (a halogen)." },
  { id: "i", kind: "group", label: "–I", name: "Iodine", frag: "I", root: "I", carbons: 0, note: "Replaces a hydrogen (a halogen)." },
  { id: "nh2", kind: "group", label: "–NH₂", name: "Amino", frag: "N", root: "N", carbons: 0, note: "Replaces a hydrogen with an amino group." },
  { id: "ch3", kind: "alkyl", label: "–CH₃", name: "Methyl", frag: "C", root: "C", carbons: 1, note: "Replaces a hydrogen: adds ONE carbon (makes a longer chain or a branch)." },
  { id: "c2h5", kind: "alkyl", label: "–C₂H₅", name: "Ethyl", frag: "CC", root: "C", carbons: 2, note: "Replaces a hydrogen: adds TWO carbons." },
  { id: "och3", kind: "group", label: "–OCH₃", name: "Methoxy", frag: "OC", root: "O", carbons: 1, note: "Replaces a hydrogen: an oxygen bridge to a methyl group (ether). Adds one carbon." },
  { id: "oc2h5", kind: "group", label: "–OC₂H₅", name: "Ethoxy", frag: "OCC", root: "O", carbons: 2, note: "Replaces a hydrogen: an oxygen bridge to an ethyl group (ether). Adds two carbons." },
  { id: "cho", kind: "group", label: "–CHO", name: "Aldehyde", frag: "C=O", root: "C", carbons: 1, convert: true, note: "On a hydrogen: ATTACHES a new –CHO (+1 carbon). On a terminal CH₃ carbon: CONVERTS that carbon (no new carbon)." },
  { id: "co", kind: "group", label: ">C=O", name: "Carbonyl", frag: null, root: "C", carbons: 0, convert: true, convertOnly: true, note: "Converts an existing carbon: a CH₂ in a chain becomes a ketone C=O, a terminal CH₃ becomes –CHO. No new carbon." },
  { id: "cooh", kind: "group", label: "–COOH", name: "Carboxyl", frag: "C(=O)O", root: "C", carbons: 1, convert: true, note: "On a hydrogen: ATTACHES –COOH (+1 carbon). On a terminal CH₃ carbon: CONVERTS it into –COOH (no new carbon)." },
  { id: "coch3", kind: "group", label: "–COCH₃", name: "Ethanoyl (acyl)", frag: "C(=O)C", root: "C", carbons: 2, note: "An acyl group (+2 carbons). On a carbon it makes a ketone, on an –OH hydrogen an ester, on an N–H an amide." },
  { id: "cooch3", kind: "group", label: "–COOCH₃", name: "Ester (–COO–)", frag: "C(=O)OC", root: "C", carbons: 2, note: "Attaches through the carbonyl carbon: –C(=O)–O–CH₃ (+2 carbons)." },
  { id: "oco", kind: "group", label: "–OCOCH₃", name: "Ester (–OCO–)", frag: "OC(=O)C", root: "O", carbons: 2, note: "Attaches through the single-bond oxygen: –O–C(=O)–CH₃ (+2 carbons)." },
  { id: "conh2", kind: "group", label: "–CONH₂", name: "Amide", frag: "C(=O)N", root: "C", carbons: 1, convert: true, note: "On a hydrogen: ATTACHES –CONH₂ (+1 carbon). On a terminal CH₃ carbon: CONVERTS it (no new carbon)." },
  { id: "cocl", kind: "group", label: "–COCl", name: "Acyl chloride", frag: "C(=O)Cl", root: "C", carbons: 1, convert: true, note: "On a hydrogen: ATTACHES –COCl (+1 carbon). On a terminal CH₃ carbon: CONVERTS it (no new carbon)." },
  { id: "cn", kind: "group", label: "–C≡N", name: "Cyano", frag: "C#N", root: "C", carbons: 1, convert: true, note: "Attaches THROUGH THE CARBON of the cyano group (+1 carbon) or converts a terminal CH₃ carbon (no new carbon). The nitrogen never bonds to the chain." },
  { id: "dbl", kind: "bond", label: "C=C", name: "Double bond", order: 2, note: "Drop on a C–C bond: it becomes a double bond (each carbon loses a hydrogen)." },
  { id: "tri", kind: "bond", label: "C≡C", name: "Triple bond", order: 3, note: "Drop on a C–C bond: it becomes a triple bond." },
  { id: "sgl", kind: "bond", label: "C–C", name: "Single bond", order: 1, note: "Drop on a double or triple bond: it becomes single (hydrogens are added back)." },
  { id: "rm", kind: "remove", label: "–H", name: "Remove group", note: "Drop on a terminal group (–OH, –Cl, –CH₃, –COOH ...): it comes off and a hydrogen takes its place." },
];
export const toolById = (id) => TOOLS.find((t) => t.id === id) ?? null;
const CONVERT_TO = { co: "co", cho: "cho", cooh: "cooh", conh2: "conh2", cocl: "cocl", cn: "cn" };
const frags = new Map();
/** Fragment as a graph with an open attachment port on its root: { graph, root }. */
export function fragmentOf(tool) {
  if (frags.has(tool.id)) return frags.get(tool.id);
  let g = parseSmiles(tool.frag); const root = g.atoms[0].id; const h = hydrogensOn(g, root)[0];
  if (h) g = removeAtom(g, h); const r = { graph: g, root }; frags.set(tool.id, r); return r;
}
const fail = (message) => ({ ok: false, message });
const isHalogenEl = (e) => e === "F" || e === "Cl" || e === "Br" || e === "I";
const hasBondOrder = (g, id, o) => neighbours(g, id).some((n) => n.bond.order === o && !n.bond.aromatic);
const arom = (g, id) => neighbours(g, id).some((n) => n.bond.aromatic);
const carbonylC = (g, id) => elementOf(g, id) === "C" && neighbours(g, id).some((n) => n.bond.order === 2 && elementOf(g, n.other) === "O");
const heteroNb = (g, id) => neighbours(g, id).filter((n) => ["O", "N", "F", "Cl", "Br", "I"].includes(elementOf(g, n.other)));
const label = (t) => t.label.replace(/^>/, "");
function summarise(g0, g1, kind, text, extra = {}) {
  const c0 = carbonCount(g0); const c1 = carbonCount(g1); const d = c1 - c0;
  const carbonText = d === 0 ? `Carbon count unchanged (${c1})` : d > 0 ? `+${d} carbon${d > 1 ? "s" : ""} (${c0} → ${c1})` : `${d} carbon${d < -1 ? "s" : ""} (${c0} → ${c1})`;
  return { ok: true, graph: g1, kind, carbonDelta: d, message: `${text} ${carbonText}. ${formulaText(g0)} → ${formulaText(g1)}.`, text, ...extra };
}
/** Can fragment `tool` replace a hydrogen of atom `host`?  { ok, reason } */
export function attachCheck(g, host, tool) {
  const E = elementOf(g, host); if (!tool.frag) return { ok: false, reason: `${tool.name} converts an existing carbon: drop it on a carbon atom.` };
  if (!hydrogensOn(g, host).length) return { ok: false, reason: "That atom has no hydrogen to replace." };
  const root = tool.root; const heteroRoot = root !== "C";
  if (E === "O" || E === "N") {
    if (!["ch3", "c2h5", "coch3"].includes(tool.id) && !(tool.id === "cho" && E === "O")) return { ok: false, reason: `${tool.name} cannot bond to ${E === "O" ? "an oxygen" : "a nitrogen"} here: only –CH₃, –C₂H₅ and acyl groups attach to the hydrogen of an –OH or N–H (ether, ester, N-alkyl amine, amide).` };
    return { ok: true };
  }
  if (E !== "C") return { ok: false, reason: "Groups attach to carbon (or to the hydrogen of an –OH / N–H)." };
  const nb = heteroNb(g, host); const dbl = hasBondOrder(g, host, 2) && !carbonylC(g, host); const carbonyl = carbonylC(g, host);
  if (hasBondOrder(g, host, 3) && (heteroRoot || tool.id === "cn")) return { ok: false, reason: "A carbon of a C≡C bond is not built here with that group." };
  if (heteroRoot) {
    if (carbonyl) return { ok: true };
    if (dbl) return isHalogenEl(root) ? { ok: true } : { ok: false, reason: `${root === "O" ? "An –OH or –OR" : "An –NH₂"} on a C=C carbon would be an ${root === "O" ? "enol" : "enamine"}, which is not built in this studio.` };
    if (arom(g, host)) return nb.length ? { ok: false, reason: "That ring carbon already carries a substituent." } : { ok: true };
    if (isHalogenEl(root) ? nb.some((n) => ["O", "N"].includes(elementOf(g, n.other))) : nb.length) return { ok: false, reason: `That carbon already carries ${nb.some((n) => isHalogenEl(elementOf(g, n.other))) ? "a halogen" : elementOf(g, nb[0].other) === "O" ? "an oxygen" : "a nitrogen"}: two heteroatoms on one carbon (a gem-diol, a hemiaminal ...) are unstable and not built.` };
  }
  return { ok: true };
}
/** Replace the hydrogen `h` (default: the first hydrogen of `host`) with the fragment. */
export function attachFragment(g, host, tool, h = null) {
  const chk = attachCheck(g, host, tool); if (!chk.ok) return fail(chk.reason);
  const H = h && hydrogensOn(g, host).includes(h) ? h : hydrogensOn(g, host)[0]; const f = fragmentOf(tool);
  let out = removeAtom(g, H); const map = new Map();
  for (const a of f.graph.atoms) { const r = addAtom(out, a.el); out = r.graph; map.set(a.id, r.id); }
  for (const b of f.graph.bonds) out = addBond(out, map.get(b.a), map.get(b.b), b.order, b.aromatic).graph;
  out = addBond(out, host, map.get(f.root), 1).graph;
  if (carbonCount(out) > MAX_CARBONS) return fail(SIZE_MESSAGE);
  const where = elementOf(g, host) === "C" ? "carbon" : elementOf(g, host) === "O" ? "oxygen" : "nitrogen";
  const res = summarise(g, out, "attach", `${label(tool)} replaces one hydrogen of the chosen ${where}.`, { host, added: [...map.values()], tool: tool.id });
  res.kindLabel = tool.carbons > 0 ? "Attach a new carbon-containing group" : "Replace a hydrogen"; return res;
}
/** Convert an existing sp3 carbon into the group of `tool` (carbonyl, -CHO, -COOH, -CONH2, -COCl, -C≡N). */
export function convertCarbon(g, c, tool) {
  if (elementOf(g, c) !== "C") return fail("Conversions act on a carbon atom.");
  const H = hydrogensOn(g, c); const heavy = heavyNeighbours(g, c); const sp3 = neighbours(g, c).every((n) => n.bond.order === 1 && !n.bond.aromatic);
  if (!sp3) return fail("Only a saturated (sp³) carbon can be converted this way.");
  const terminal = heavy.length <= 1 && heavy.every((n) => elementOf(g, n.other) === "C");
  const need = { co: 2, cho: 3, cooh: 3, conh2: 3, cocl: 3, cn: 3 }[tool.id];
  if (tool.id === "co" && H.length < 2) return fail("A carbonyl needs a carbon with two hydrogens (a CH₂ or a CH₃) to convert.");
  if (tool.id !== "co" && (!(terminal && (H.length === 3 || H.length === 4)))) return fail(`${tool.name} converts a TERMINAL CH₃ carbon. To put it on a chain carbon, drop it on one of its hydrogens (that attaches a new carbon).`);
  if (heavy.length === 0 && tool.id === "cn") return fail("HC≡N is hydrogen cyanide, not a nitrile: a nitrile needs a carbon group on the –C≡N.");
  if (heavy.length === 0 && tool.id === "cocl") return fail("Methanoyl chloride is not a stable compound: an acyl chloride needs a carbon group on the –COCl.");
  void need; let out = g;
  if (tool.id === "co" || tool.id === "cho") { for (const h of H.slice(0, 2)) out = removeAtom(out, h); const o = addAtom(out, "O"); out = addBond(o.graph, c, o.id, 2).graph; }
  else if (tool.id === "cn") { for (const h of H) out = removeAtom(out, h); const n = addAtom(out, "N"); out = addBond(n.graph, c, n.id, 3).graph; }
  else { const keep = H.length - 3 > 0 ? H.slice(0, H.length - 3) : []; void keep; for (const h of H.slice(0, 3)) out = removeAtom(out, h); const o = addAtom(out, "O"); out = addBond(o.graph, c, o.id, 2).graph;
    const el = tool.id === "cooh" ? "O" : tool.id === "conh2" ? "N" : "Cl"; const x = addAtom(out, el); out = addBond(x.graph, c, x.id, 1).graph;
    if (el !== "Cl") { const need2 = el === "O" ? 1 : 2; let cur = out; for (let i = 0; i < need2; i += 1) { const hh = addAtom(cur, "H"); cur = addBond(hh.graph, x.id, hh.id, 1).graph; } out = cur; } }
  const name = tool.id === "co" ? (terminal && H.length === 3 ? "–CHO (an aldehyde)" : "C=O") : label(tool);
  const res = summarise(g, out, "convert", `The chosen carbon is CONVERTED into ${name}: no new carbon is added.`, { host: c, tool: tool.id });
  res.kindLabel = "Convert an existing carbon"; return res;
}
/** The branch that a "remove" / "swap" on atom `x` would take off: { anchor, atoms } or { error }.  Only TERMINAL groups (small, joined to the rest by one bond) can be removed. */
export function branchOf(g, x) {
  if (elementOf(g, x) === "H") return { error: "Drop on the atom of a group (not on a hydrogen)." };
  const side = (cut) => { const seen = new Set([x]); const st = [x]; let closed = false; while (st.length) { const a = st.pop(); for (const n of neighbours(g, a)) { if (a === x && n.other === cut) continue; if (n.other === cut) { closed = true; continue; } if (!seen.has(n.other)) { seen.add(n.other); st.push(n.other); } } } return { seen, closed }; };
  let best = null;
  for (const n of heavyNeighbours(g, x)) { if (n.bond.order !== 1 || n.bond.aromatic) continue; const s = side(n.other); if (s.closed) continue; const heavy = [...s.seen].filter((i) => elementOf(g, i) !== "H"); if (!best || heavy.length < best.heavy.length) best = { anchor: n.other, atoms: [...s.seen], heavy }; }
  if (!best) return { error: "That atom is part of a ring or has no group to take off." };
  const other = g.atoms.filter((a) => !best.atoms.includes(a.id) && a.el === "C").length; if (!other) return { error: "Nothing would be left of the molecule." };
  if (elementOf(g, best.anchor) !== "C" || best.heavy.length > 4) return { error: "Select a terminal group (–OH, –Cl, –NH₂, –CH₃, –CHO, –COOH ...), not the middle of the skeleton." };
  const anchorHeavy = g.atoms.filter((a) => a.el !== "H").length - best.heavy.length; if (best.heavy.length > anchorHeavy) return { error: "That is the larger part of the molecule. Select the smaller, terminal group." };
  return best;
}
export function removeGroup(g, x) {
  const b = branchOf(g, x); if (b.error) return fail(b.error);
  let out = g; for (const id of b.atoms) out = removeAtom(out, id);
  let cur = out; const need = Math.round(remaining(cur, b.anchor)); for (let i = 0; i < need; i += 1) { const h = addAtom(cur, "H"); cur = addBond(h.graph, b.anchor, h.id, 1).graph; }
  const res = summarise(g, cur, "remove", "The group is taken off and the carbon gets its hydrogen back.", { anchor: b.anchor, removed: b.atoms }); res.kindLabel = "Remove a group"; return res;
}
/** Replace an existing terminal substituent (target atom x) by the fragment. */
export function swapSubstituent(g, x, tool) {
  const b = branchOf(g, x); if (b.error) return fail(b.error); if (!tool.frag) return fail(`${tool.name} converts an existing carbon: drop it on a carbon atom.`);
  const rm = removeGroup(g, x); if (!rm.ok) return rm; const at = attachFragment(rm.graph, b.anchor, tool);
  if (!at.ok) return at; if (canonicalKey(at.graph) === canonicalKey(g)) return fail("That group is already there: nothing would change.");
  const res = summarise(g, at.graph, "swap", `The existing group is REPLACED by ${label(tool)}.`, { host: b.anchor, added: at.added, tool: tool.id }); res.kindLabel = "Replace an existing substituent"; return res;
}
/** Change a C–C bond to single / double / triple. */
export function setBond(g, bondId, order) {
  const b = g.bonds.find((x) => x.id === bondId); if (!b) return fail("That bond no longer exists.");
  if (elementOf(g, b.a) !== "C" || elementOf(g, b.b) !== "C") return fail("Only carbon–carbon bonds change order here (a C=O or C≡N comes from converting a carbon).");
  if (b.aromatic) return fail("A bond of the benzene ring is part of the aromatic ring and cannot be changed.");
  if (b.order === order) return fail(`That bond is already ${["", "single", "double", "triple"][order]}.`);
  const inRing = (() => { const seen = new Set([b.a]); const st = [b.a]; while (st.length) { const x = st.pop(); for (const n of heavyNeighbours(g, x)) { if (n.bond.id === b.id) continue; if (n.other === b.b) return true; if (!seen.has(n.other)) { seen.add(n.other); st.push(n.other); } } } return false; })();
  if (inRing && order > 1) return fail("A double or triple bond inside a ring (a cycloalkene) is not built in this studio.");
  let out = g;
  if (order > b.order) { const extra = order - b.order; for (const id of [b.a, b.b]) { const hs = hydrogensOn(out, id); if (hs.length < extra) return fail(`That carbon has too few hydrogens for a ${order === 2 ? "double" : "triple"} bond (carbon forms four bonds in total).`);
      if (heteroNb(out, id).some((n) => ["O", "N"].includes(elementOf(out, n.other)) && n.bond.order === 1) || carbonylC(out, id)) return fail("A double bond next to an –OH, –NH₂ or carbonyl carbon would make an enol / enamine or a conjugated carbonyl that this studio does not build here.");
      for (const h of hs.slice(0, extra)) out = removeAtom(out, h); } }
  out = setBondOrder(out, bondId, order);
  if (order < b.order) for (const id of [b.a, b.b]) { let cur = out; const need = Math.round(remaining(cur, id)); for (let i = 0; i < need; i += 1) { const h = addAtom(cur, "H"); cur = addBond(h.graph, id, h.id, 1).graph; } out = cur; }
  const res = summarise(g, out, "bond", `The C–C bond becomes ${["", "single", "double", "triple"][order]}; hydrogens are recalculated.`, { bond: bondId }); res.kindLabel = "Change the bond order"; return res;
}
/** One entry point for the UI: apply `tool` to a target { atom } or { bond }.  Returns the same shape as the operations above. */
export function applyTool(g, tool, target) {
  if (tool.kind === "bond") { if (target.bond) return setBond(g, target.bond, tool.order); return fail("Drop a bond tool on a C–C bond (the line between two carbons)."); }
  if (!target.atom) return fail("Drop this group on an atom.");
  if (tool.kind === "remove") return removeGroup(g, target.atom);
  const E = elementOf(g, target.atom);
  if (E === "H") { const host = neighbours(g, target.atom)[0]?.other; if (!host) return fail("Stray hydrogen."); if (!tool.frag) return fail(`${tool.name} converts an existing carbon: drop it on a carbon atom.`); return attachFragment(g, host, tool, target.atom); }
  if (tool.convert && E === "C") return convertCarbon(g, target.atom, tool);
  const at = attachCheck(g, target.atom, tool);
  if (at.ok) return attachFragment(g, target.atom, tool);
  const swapOk = E !== "C" || !hydrogensOn(g, target.atom).length; const sw = swapOk ? branchOf(g, target.atom) : { error: true }; if (!sw.error && tool.frag) { const r = swapSubstituent(g, target.atom, tool); if (r.ok) return r; }
  return fail(at.reason);
}
/** Which atoms / bonds could take the tool?  [{ atom | bond, kind, preview }] (used to light up valid targets while dragging; previews are computed, not guessed). */
export function validTargets(g, tool) {
  const out = [];
  if (tool.kind === "bond") { for (const b of g.bonds) { const r = setBond(g, b.id, tool.order); if (r.ok) out.push({ bond: b.id, result: r }); } return out; }
  for (const a of g.atoms) { const r = applyTool(g, tool, { atom: a.id }); if (r.ok) out.push({ atom: a.id, result: r }); }
  return out;
}
/** Move a group between positions (structural editing, NOT a reaction): take the substituent at `atom` off and attach the same fragment to `carbon`. */
export function moveGroup(g, atom, carbon) {
  const el = elementOf(g, atom); const tool = el === "O" ? toolById("oh") : el === "N" ? toolById("nh2") : toolById({ F: "f", Cl: "cl", Br: "br", I: "i" }[el] ?? "oh");
  const b = branchOf(g, atom); if (b.error) return fail(b.error); if (b.anchor === carbon) return fail("The group is already on that carbon.");
  const rm = removeGroup(g, atom); if (!rm.ok) return rm; const r = attachFragment(rm.graph, carbon, tool); if (!r.ok) return r;
  return { ...r, kind: "move", message: `The ${label(tool)} group is built on a different carbon (structural editing, not a chemical reaction). ${formulaText(g)} → ${formulaText(r.graph)}.`, carbonDelta: 0 };
}
export const ringCountOf = ringCount; export { bondBetween, getAtom };
