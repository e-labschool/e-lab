// CONDENSED STRUCTURAL FORMULA generated from the graph for acyclic molecules and for a ring with at most one substituent.  Groups are collapsed in the usual way
// (–OH, –NH₂, –CHO, –COOH, –COOR, –CONH₂, –COCl, –CN, –OR); anything the writer does not understand returns { available:false, reason } -- never a misleading formula.
import { elementOf, neighbours, hydrogensOn, heavyNeighbours, ringCount, monocycle } from "../../hydrocarbon-studio/lib/molecularGraph.js";
import { subscript } from "./mol.js";

const SUBS = (n) => (n > 1 ? subscript(n) : "");
const isCO = (g, id) => elementOf(g, id) === "C" && neighbours(g, id).some((n) => n.bond.order === 2 && elementOf(g, n.other) === "O");
const dbO = (g, id) => neighbours(g, id).find((n) => n.bond.order === 2 && elementOf(g, n.other) === "O")?.other;
/** Token list [{ text, atoms: [ids] }] -- atoms let the UI tie a piece of text to the 3D selection. */
export function condensedFormula(g, naming = null) {
  if (!g.atoms.length) return { available: false, reason: "Nothing to show yet.", tokens: [], plain: "" };
  if (ringCount(g) > 1) return { available: false, reason: "Condensed formulas are not generated for molecules with more than one ring.", tokens: [], plain: "" };
  try {
    const ring = ringCount(g) === 1 ? monocycle(g) : null; let tokens;
    if (ring) tokens = ringTokens(g, ring); else tokens = chainTokens(g, naming);
    const plain = tokens.map((t) => t.text).join("");
    return { available: true, tokens, plain, note: ring ? "The ring is written as one unit; the skeletal and displayed formulas show the ring bonds." : null };
  } catch (e) { if (e instanceof Unavailable) return { available: false, reason: e.message, tokens: [], plain: "" }; throw e; }
}
class Unavailable extends Error {}
const cantDo = (m) => { throw new Unavailable(m); };

function ringTokens(g, ring) {
  const set = new Set(ring); const subs = []; for (const id of ring) for (const n of heavyNeighbours(g, id)) if (!set.has(n.other)) subs.push({ root: n.other, from: id });
  const ringH = ring.reduce((s, id) => s + hydrogensOn(g, id).length, 0); const arom = ring.every((id, i) => neighbours(g, id).find((x) => x.other === ring[(i + 1) % ring.length])?.bond.aromatic);
  if (subs.length > 1) cantDo("Condensed formulas of rings with two or more substituents are not generated (their positions need locants): use the displayed or skeletal formula.");
  const unit = { text: `C${SUBS(ring.length)}${ringH ? `H${SUBS(ringH)}` : ""}`, atoms: ring.flatMap((id) => [id, ...hydrogensOn(g, id)]) }; void arom;
  const out = [unit]; if (subs.length) out.push(...write(g, subs[0].root, subs[0].from, null)); return out;
}
function backboneOf(g, naming) {
  if (naming?.supported && naming.parent && !naming.parent.ring && naming.parent.atoms.length) { const p = naming.parent.atoms; return p; }
  const heavy = g.atoms.filter((a) => a.el !== "H").map((a) => a.id); if (heavy.length === 1) return heavy;
  const nb = (id) => heavyNeighbours(g, id).map((n) => n.other);
  const far = (s) => { const prev = new Map([[s, null]]); const q = [s]; let last = s; while (q.length) { const x = q.shift(); last = x; for (const y of nb(x)) if (!prev.has(y)) { prev.set(y, x); q.push(y); } } const p = []; for (let x = last; x !== null; x = prev.get(x)) p.push(x); return p.reverse(); };
  const a = far(heavy[0]); return far(a.at(-1));
}
function chainTokens(g, naming) {
  const heavy = g.atoms.filter((a) => a.el !== "H"); if (heavy.length === 1) return write(g, heavy[0].id, null, null);
  let path = backboneOf(g, naming);
  const hetero = (id) => neighbours(g, id).filter((n) => elementOf(g, n.other) !== "H" && elementOf(g, n.other) !== "C").length + (isCO(g, id) ? 3 : 0);
  if (path.length > 1 && hetero(path.at(-1)) < hetero(path[0])) path = [...path].reverse();
  // an ester / ether / amine written from the acid end: start at the terminal heavy atom of the parent path; for esters write acyl part then the alkoxy part
  if (!(naming?.supported && naming.parent?.atoms?.length)) { /* longest path */ }
  const first = path[0]; const next = path[1]; void next;
  return write(g, first, null, new Set(path));
}
/** Write the subtree rooted at `id` (coming from `from`).  `mainPath` = atoms of the backbone (continuation stays inline; other branches go in parentheses). */
function write(g, id, from, mainPath) {
  const el = elementOf(g, id); const kids = heavyNeighbours(g, id).filter((n) => n.other !== from);
  const H = hydrogensOn(g, id); const ids = [id, ...H];
  const isMain = (k) => mainPath?.has(k.other);
  const order = (list) => [...list].sort((a, b) => (isMain(b) ? 1 : 0) - (isMain(a) ? 1 : 0) || size(g, b.other, id) - size(g, a.other, id)); // main chain LAST
  const withBranches = (list, prefixTokens) => { const ks = order(list).reverse(); // branches first (shallow in parentheses), continuation last
    const cont = ks.length ? ks[ks.length - 1] : null; const brs = ks.slice(0, -1).reverse(); const out = [...prefixTokens];
    for (const b of brs) { out.push({ text: "(", atoms: [] }); out.push(...bondTokens(g, id, b)); out.push(...write(g, b.other, id, mainPath)); out.push({ text: ")", atoms: [] }); }
    if (cont) { out.push(...bondTokens(g, id, cont)); out.push(...write(g, cont.other, id, mainPath)); } return out; };
  if (el === "H") return [];
  if (["F", "Cl", "Br", "I"].includes(el)) return [{ text: el, atoms: ids }];
  if (el === "O") {
    if (H.length === 1 && !kids.length) return [{ text: from === null ? "OH" : "OH", atoms: ids }];
    if (H.length === 1 && kids.length) return withBranches(kids, [{ text: "HO", atoms: ids }]);
    if (!kids.length) return [{ text: "O", atoms: ids }]; return withBranches(kids, [{ text: "O", atoms: ids }]);
  }
  if (el === "N") {
    const nH = H.length; const t = `N${nH ? `H${SUBS(nH)}` : ""}`;
    if (!kids.length) return [{ text: t, atoms: ids }]; return withBranches(kids, [{ text: t, atoms: ids }]);
  }
  if (el !== "C") cantDo("An element outside the supported set.");
  // carbon
  if (isCO(g, id)) {
    const O = dbO(g, id); const others = kids.filter((k) => k.other !== O); const base = [O];
    const oSub = others.find((k) => elementOf(g, k.other) === "O"); const nSub = others.find((k) => elementOf(g, k.other) === "N"); const xSub = others.find((k) => ["F", "Cl", "Br", "I"].includes(elementOf(g, k.other)));
    const cKid = from === null ? others.find((k) => elementOf(g, k.other) === "C") : null; const rev = (text, atoms) => withBranches(others.filter((k) => elementOf(g, k.other) === "C"), [{ text, atoms }]);
    if (cKid && oSub && hydrogensOn(g, oSub.other).length) return rev("HOOC", [id, O, oSub.other, ...hydrogensOn(g, oSub.other)]);
    if (cKid && nSub && !heavyNeighbours(g, nSub.other).some((n) => n.other !== id)) return rev(`H${SUBS(hydrogensOn(g, nSub.other).length)}NOC`.replace("H₂", "H₂").replace(/^H$/, "H"), [id, O, nSub.other, ...hydrogensOn(g, nSub.other)]);
    if (cKid && xSub) return rev(`${elementOf(g, xSub.other)}OC`, [id, O, xSub.other]);
    if (cKid && !oSub && !nSub && !xSub && H.length) return rev("OHC", [id, O, ...H]);
    if (oSub && hydrogensOn(g, oSub.other).length) return [{ text: "COOH", atoms: [id, O, oSub.other, ...hydrogensOn(g, oSub.other)] }];
    if (oSub) { const rest = heavyNeighbours(g, oSub.other).filter((n) => n.other !== id); const head = { text: "COO", atoms: [id, O, oSub.other] }; const out = [head]; if (rest[0]) { out.push(...write(g, rest[0].other, oSub.other, mainPath)); } return out; }
    if (nSub) { const nid = nSub.other; const nH = hydrogensOn(g, nid); const rest = heavyNeighbours(g, nid).filter((n) => n.other !== id); const head = { text: `CON${nH.length ? `H${SUBS(nH.length)}` : ""}`, atoms: [id, O, nid, ...nH] };
      if (!rest.length) return [head]; const out = [head]; rest.forEach((r, i) => { if (i < rest.length - 1) { out.push({ text: "(", atoms: [] }, ...write(g, r.other, nid, mainPath), { text: ")", atoms: [] }); } else out.push(...write(g, r.other, nid, mainPath)); }); return out; }
    if (xSub) return [{ text: `CO${elementOf(g, xSub.other)}`, atoms: [id, O, xSub.other] }];
    const hs = H; if (hs.length) { const c = others.find((k) => elementOf(g, k.other) === "C"); return c ? withBranches([], [{ text: "CHO", atoms: [id, O, ...hs] }]) : [{ text: "CHO", atoms: [id, O, ...hs] }]; }
    return withBranches(others, [{ text: "CO", atoms: [id, O] }]);
  }
  const triple = kids.find((k) => k.bond.order === 3);
  if (triple && elementOf(g, triple.other) === "N") return from === null ? withBranches(kids.filter((k) => k !== triple), [{ text: "NC", atoms: [id, triple.other] }]) : [{ text: "CN", atoms: [id, triple.other] }];
  const head = { text: `C${H.length ? `H${SUBS(H.length)}` : ""}`, atoms: ids };
  return withBranches(kids, [head]);
}
function bondTokens(g, a, kid) { return kid.bond.order === 2 && !kid.bond.aromatic ? [{ text: "=", atoms: [], bond: kid.bond.id }] : kid.bond.order === 3 ? [{ text: "≡", atoms: [], bond: kid.bond.id }] : []; }
function size(g, id, from) { let n = 0; const seen = new Set([from, id]); const st = [id]; while (st.length) { const x = st.pop(); n += 1; for (const nb of heavyNeighbours(g, x)) if (!seen.has(nb.other)) { seen.add(nb.other); st.push(nb.other); } } return n; }
