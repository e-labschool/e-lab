// REPEATING-UNIT RECOGNITION ENGINE.  A linear polymer molecule is cut at its BACKBONE BRIDGES (the ordered bonds on the path from one end group to the other; bonds inside a ring are not
// bridges, so a ring is one block).  Between two consecutive bridges lies one SEGMENT: a backbone atom (or ring) with every side group attached to it.  Each segment gets a canonical key
// (Weisfeiler–Lehman refinement over atom elements, bond orders and which atoms carry the entering / leaving backbone bond), so two segments have the same key only when atoms, bond orders,
// side groups, attachment points and (for rings) substitution pattern agree.  The chain is then a WORD of segment keys, and a selection of segments is judged by the periodicity of that word:
// connectivity and periodicity decide, never atom counts.  Supported scope: LINEAR chains whose backbone is known (every chain this simulation builds); branched / cyclic polymers are not analysed.
import { nbrs, elOf, atomOf, hOn, components, subgraph, bondBetween, newAtomId, newBondId, Builder, PORT } from "./chem.js";
import { recogniseGroups } from "../../../lib/functional-groups/index.js";

const SUBS = "₀₁₂₃₄₅₆₇₈₉"; const sb = (n) => (n > 1 ? String(n).split("").map((d) => SUBS[Number(d)]).join("") : "");
const intern = new Map(); const id = (s) => { let v = intern.get(s); if (v === undefined) { v = intern.size; intern.set(s, v); } return v; };

/** Canonical key of an atom set (WL).  marks: Map atomId -> extra label (entering / leaving backbone atom). */
function wl(g, atoms, marks = new Map(), rounds = 6) {
  const set = new Set(atoms); let lab = new Map(atoms.map((a) => [a, id(`${elOf(g, a)}|${marks.get(a) ?? ""}`)]));
  for (let r = 0; r < rounds; r += 1) { const next = new Map(); for (const a of atoms) { const nb = nbrs(g, a).filter((n) => set.has(n.other)).map((n) => `${n.bond.order}:${lab.get(n.other)}`).sort().join(","); next.set(a, id(`${lab.get(a)}[${nb}]`)); } lab = next; }
  return `${atoms.length}#${[...lab.values()].sort((a, b) => a - b).join(".")}`;
}
export const graphKey = (g) => wl(g, g.atoms.map((a) => a.id));

/** Split a backbone-annotated molecule into segments.  Returns { segs: [{ i, atoms, entry, exit, key, keyRev, ring }], bridges, ends } */
export function segmentize(g, bb, ends) {
  const bridgeSet = new Set(bb); const parent = new Map(g.atoms.map((a) => [a.id, a.id])); const find = (x) => { while (parent.get(x) !== x) { parent.set(x, parent.get(parent.get(x))); x = parent.get(x); } return x; };
  for (const b of g.bonds) if (!bridgeSet.has(b.id)) parent.set(find(b.a), find(b.b));
  const groups = new Map(); for (const a of g.atoms) { const r = find(a.id); if (!groups.has(r)) groups.set(r, []); groups.get(r).push(a.id); }
  const segOfAtom = (x) => find(x); const bonds = bb.map((idb) => g.bonds.find((b) => b.id === idb)); const startSeg = segOfAtom(ends[0]); const order = [startSeg]; let cur = startSeg; const entry = [null]; const exit = [];
  for (const b of bonds) { const sa = segOfAtom(b.a); const sbb = segOfAtom(b.b); let from; let to; let outAtom; let inAtom; if (sa === cur) { from = sa; to = sbb; outAtom = b.a; inAtom = b.b; } else if (sbb === cur) { from = sbb; to = sa; outAtom = b.b; inAtom = b.a; } else throw new Error("backbone bridges are not consecutive");
    exit.push(outAtom); entry.push(inAtom); order.push(to); cur = to; void from; }
  exit.push(null);
  const segs = order.map((root, i) => { const atoms = groups.get(root); const ring = !!(entry[i] && exit[i] && entry[i] !== exit[i]);
    const inO = i ? bonds[i - 1].order : 0; const outO = i < bonds.length ? bonds[i].order : 0;
    const mk = (en, ex, eo, xo) => { const marks = new Map(); if (en) marks.set(en, `in${eo}`); if (ex) marks.set(ex, `${marks.get(ex) ?? ""}out${xo}`); return wl(g, atoms, marks); };
    return { i, atoms, entry: entry[i], exit: exit[i], ring, key: mk(entry[i], exit[i], inO, outO), keyRev: mk(exit[i], entry[i], outO, inO), bondIn: i ? bb[i - 1] : null, bondOut: i < bb.length ? bb[i] : null }; });
  return { segs, bridges: bb, ends };
}

/** Smallest period of the interior word (each element is the key of a segment read in the chain direction), or null when the chain is too short to show a period (< 2 repeats). */
export function minimalPeriod(word) { const L = word.length; for (let p = 1; p <= Math.floor(L / 2); p += 1) { let ok = true; for (let t = 0; t + p < L; t += 1) if (word[t] !== word[t + p]) { ok = false; break; } if (ok) return p; } return null; }
/** Cyclic canonical form of a unit (list of segments): the least rotation of the key list, also over the reversed chain (reverse the order and swap each segment's direction). */
export function cyclicCanon(segs) { const f = segs.map((s) => s.key); const r = [...segs].reverse().map((s) => s.keyRev); const rots = (a) => a.map((_, i) => [...a.slice(i), ...a.slice(0, i)].join("|")); return [...rots(f), ...rots(r)].sort()[0]; }

/** Analyse a chain: { seg, interior (segments between the two end groups), word, period, ... }.  `conv` / `phase` come from the polymer definition. */
export function analyseChain(g, bb, ends) {
  const S = segmentize(g, bb, ends); const interior = S.segs.slice(1, -1); const word = interior.map((s) => s.key); const period = minimalPeriod(word);
  return { ...S, interior, word, period, terminal: [S.segs[0], S.segs.at(-1)] };
}
/** Cuts are numbered by bridge: cut k is the bridge k (k = 0 .. m-1); the selection between cuts a < b encloses segments a+1 .. b (interior index a .. b-1). */
export function selectionSegments(an, a, b) { return an.segs.slice(a + 1, b + 1); }
export function selectionAtoms(an, a, b) { return selectionSegments(an, a, b).flatMap((s) => s.atoms); }

/** Judge the brackets (cut a, cut b) against the chain.  def: { conv (conventional segments per unit), phase (conventional start, interior index mod conv) }. */
export function classifySelection(g, an, a, b, def = {}) {
  const L = b - a; const p0 = an.period; const conv = def.conv ?? p0; const m = an.interior.length;
  const tips = []; const seg = selectionSegments(an, a, b); const textOf = (s) => segText(g, s);
  const out = { a, b, L, p0, conv, accepted: false, status: "invalid", messages: [], units: null, equivalentStart: null };
  if (L <= 0) { out.status = "empty"; out.messages.push("Place the two brackets on different bonds: the selection is empty."); return out; }
  if (a < 0 || b > an.bridges.length - 1) { out.status = "invalid"; out.messages.push("The chain-end groups are not part of the repeating unit: keep both brackets inside the chain."); return out; }
  if (!p0) { out.status = "short"; out.messages.push("This chain is too short to show a repeating pattern: use a longer segment."); return out; }
  const inside = seg.map(textOf).join("–"); void tips; void m;
  if (L % p0 !== 0) {
    out.status = "incomplete"; const missing = L < p0 ? an.interior[(a + L) % p0 + (Math.floor(a / p0) * p0) > an.interior.length - 1 ? 0 : (a + L)] : null;
    if (L < p0) { const nxt = an.interior[a + L]; const nt = nxt ? textOf(nxt) : null; const hasSide = nxt && nxt.atoms.length > 1 && !nxt.ring; out.messages.push(`Your selection (${inside}) is only part of a repeating unit: the pattern repeats every ${p0} backbone position${p0 > 1 ? "s" : ""}, you have ${L}.`); if (nt) out.messages.push(hasSide ? `A side group is missing from your selection: the next part of the pattern is ${nt}, with everything attached to it.` : `The next part of the pattern is ${nt}.`); }
    else out.messages.push(`Your selection (${inside}) ends part-way through a repeating unit: it covers ${L} backbone positions but the pattern repeats every ${p0}.`);
    out.messages.push("The continuation bonds must connect to the neighbouring repeating units, so the brackets have to cut the chain where one complete unit ends and the next begins.");
    return out;
  }
  const k = L / p0; out.units = k; const phaseOk = def.phase == null || ((a - def.phase) % p0 + p0) % p0 === 0; out.equivalentStart = !phaseOk;
  if (L === p0) { out.accepted = true; out.status = p0 === conv ? "correct" : "smallest"; out.messages.push(p0 === conv ? "This is a complete repeating unit: repeated end to end it rebuilds the whole chain." : `This is the smallest repeating pattern of the chain (${inside}). The conventional, monomer-derived repeating unit contains ${conv / p0} of them.`);
    if (!phaseOk) out.messages.push("Your representation is chemically equivalent to the expected repeating unit: it starts at a different point of the same repeating pattern."); return out; }
  if (L === conv && conv % p0 === 0) { out.accepted = true; out.status = "conventional"; out.messages.push(`This is the conventional repeating unit derived from one monomer (${inside}). Note that the chain is also generated by a smaller pattern of ${p0} backbone position${p0 > 1 ? "s" : ""}: the smallest constitutional repeating unit.`); if (!phaseOk) out.messages.push("Your representation is chemically equivalent to the expected repeating unit: it starts at a different point of the same repeating pattern."); return out; }
  out.status = "multiple"; if (conv && L % conv === 0) out.messages.push(`Your selection contains ${L / conv} complete repeating units. Try identifying a smaller repeating pattern.`); else out.messages.push(`Your selection contains ${k} complete copies of the smallest repeating pattern (${p0} backbone positions each), but it does not correspond to whole monomer units. Try a smaller selection.`);
  return out;
}

// ---- text of a segment (condensed) ----------------------------------------------------------------------------------------------------------------------------
const hCount = (g, a, set = null) => hOn(g, a).filter((h) => !set || set.has(h)).length;
function sideText(g, atom, from) {
  const el = elOf(g, atom); const nb = nbrs(g, atom).filter((n) => n.other !== from && elOf(g, n.other) !== "H"); const h = hCount(g, atom);
  const dblO = nb.find((n) => n.bond.order === 2 && elOf(g, n.other) === "O"); const trip = nb.find((n) => n.bond.order === 3);
  if (el === "C" && nbrs(g, atom).some((n) => n.bond.aromatic)) { const ringAtoms = ringFrom(g, atom); const hs = ringAtoms.reduce((s, r) => s + hCount(g, r), 0); return `C₆H${sb(hs)}`.replace(/H$/, "H"); }
  if (el === "C" && trip && elOf(g, trip.other) === "N") return "CN";
  if (el === "C" && dblO) { const rest = nb.filter((n) => n !== dblO); if (!rest.length) return h ? "CHO" : "CO"; const r = rest[0]; const re = elOf(g, r.other); if (re === "O") { const tail = nbrs(g, r.other).filter((n) => n.other !== atom && elOf(g, n.other) !== "H"); return `COO${tail.length ? sideText(g, tail[0].other, r.other) : "H"}`; } if (re === "Cl") return "COCl"; return `CO${sideText(g, r.other, atom)}`; }
  const kids = nb.map((n) => sideText(g, n.other, atom)); const own = el + (h ? `H${sb(h)}` : "").replace("H₁", "H");
  if (!kids.length) return own; if (kids.length === 1) return own + kids[0]; return own + kids.slice(0, -1).map((k) => `(${k})`).join("") + kids.at(-1);
}
function ringFrom(g, a0) { const ring = [a0]; let cur = a0; let prev = null; for (;;) { const nx = nbrs(g, cur).filter((n) => n.bond.aromatic && n.other !== prev && !ring.includes(n.other))[0]; if (!nx) break; ring.push(nx.other); prev = cur; cur = nx.other; } return ring; }
/** Condensed text of one segment, e.g. CH₂, CHCl, C(CH₃)(COOCH₃), C(=O), O, NH, C₆H₄. */
export function segText(g, seg) {
  const set = new Set(seg.atoms);
  if (seg.ring) { const ring = ringFrom(g, seg.entry); const hs = ring.reduce((s, r) => s + hCount(g, r, set), 0); const sep = (() => { const i = ring.indexOf(seg.exit); return i === 3 ? "1,4" : i === 2 || i === 4 ? "1,3" : "1,2"; })(); return `C₆H${sb(hs)}`.replace("H₁", "H") + (sep === "1,4" ? "" : ""); void sep; }
  const a = seg.entry ?? seg.exit ?? seg.atoms[0]; const el = elOf(g, a); const kids = nbrs(g, a).filter((n) => set.has(n.other) && elOf(g, n.other) !== "H" && n.other !== a); const h = hCount(g, a, set);
  const dbl = kids.filter((n) => n.bond.order === 2 && elOf(g, n.other) === "O"); const rest = kids.filter((n) => !dbl.includes(n));
  const hal = rest.filter((n) => ["F", "Cl", "Br", "I"].includes(elOf(g, n.other))); const grp = rest.filter((n) => !hal.includes(n));
  let t = el + (h ? `H${sb(h)}` : "").replace("H₁", "H"); const halCount = {}; for (const n of hal) halCount[elOf(g, n.other)] = (halCount[elOf(g, n.other)] ?? 0) + 1; for (const [x, c] of Object.entries(halCount)) t += x + sb(c);
  const sides = [...grp.map((n) => sideText(g, n.other, a)), ...dbl.map(() => "=O")]; if (sides.length === 1 && !dbl.length && !hal.length && !h) return t + sides[0]; if (sides.length) t += sides.map((s) => `(${s})`).join("");
  return t;
}
export function condensedOf(g, an, { max = 30 } = {}) {
  const terminalText = (s) => { const a = s.entry ?? s.exit; const e = elOf(g, a); if (e === PORT) return "~"; if (e === "H") return "H"; return segText(g, s); };
  const t0 = terminalText(an.terminal[0]); const t1 = terminalText(an.terminal[1]); const body = an.interior.map((s) => segText(g, s));
  const grouped = []; for (const t of body) { const last = grouped.at(-1); if (last && last.t === t) last.n += 1; else grouped.push({ t, n: 1 }); }
  const txt = (arr) => arr.map((x) => (x.n > 1 ? `(${x.t})${sb(x.n)}` : x.t)).join("–");
  const left = ({ OH: "HO", "NH₂": "H₂N" })[t0] ?? t0; const right = t1;
  void max; return `${left}–${txt(grouped)}–${right}`;
}
/** Condensed text of the repeating unit (selected segments) with the brackets drawn as text: [–A–B–]ₙ. */
export const unitText = (g, segs) => `[–${segs.map((s) => segText(g, s)).join("–")}–]ₙ`;

// ---- the unit as a graph, monomer reconstruction, polymer type ---------------------------------------------------------------------------------------------------
/** The selected segments as a free-standing unit graph with two PORTS (continuation bonds) where the brackets cross the chain. */
export function unitGraph(g, an, a, b) {
  const segs = selectionSegments(an, a, b); const atoms = new Set(segs.flatMap((s) => s.atoms)); const bld = new Builder(subgraph(g, [...atoms]));
  const left = g.bonds.find((x) => x.id === an.bridges[a]); const right = g.bonds.find((x) => x.id === an.bridges[b]);
  const inL = atoms.has(left.a) ? left.a : left.b; const inR = atoms.has(right.a) ? right.a : right.b; const pL = bld.atom(PORT, { cap: true, role: "port" }); bld.bond(pL, inL, left.order); const pR = bld.atom(PORT, { cap: true, role: "port" }); bld.bond(inR, pR, right.order);
  return { graph: bld.done(), portL: pL, portR: pR, inL, inR, segs, bonds: [left.id, right.id] };
}
const LIB = new Map(); export function registerLibraryKey(name, g) { LIB.set(graphKey(g), name); }
export const libraryName = (g) => LIB.get(graphKey(g)) ?? null;
/** Polymer type from the CHAIN: condensation if an ester / amide linkage lies on the backbone, addition if the backbone is all carbon with single bonds. */
export function classifyType(g, an) {
  const bbSet = new Set(an.bridges); const links = recogniseGroups(g).filter((x) => (x.type === "ester" || x.type === "amide") && bbSet.has(bondBetween(g, x.carbon, x.hetero)?.id));
  if (links.length) { const kind = links.some((x) => x.type === "amide") ? "amide" : "ester"; return { type: "condensation", linkage: kind, small: "a small molecule (water, or HCl from an acyl chloride)", why: `The backbone contains ${kind} linkages –C(=O)–${kind === "ester" ? "O–" : "NH–"}, the kind formed when the functional groups of bifunctional monomers react.`, note: "A linkage of this kind is characteristic of condensation polymers; it does not by itself prove how one particular sample was manufactured.", count: links.length }; }
  const carbonBackbone = an.interior.every((s) => elOf(g, s.entry ?? s.exit) === "C" && !s.ring) && an.bridges.every((id) => (g.bonds.find((x) => x.id === id)?.order ?? 1) === 1);
  if (carbonBackbone) return { type: "addition", linkage: null, small: "none", why: "The backbone is a chain of carbon atoms joined by single bonds, as left when the C=C bonds of alkene monomers open; there is no linkage between functional groups.", note: "Other routes to a carbon-only backbone exist, so the structure alone cannot prove the mechanism." };
  return { type: "unknown", why: "This structure is outside the ones this model classifies." };
}
/** Reconstruct the monomer(s) of a chain.  Returns { ok, type, monomers: [{ graph, name, count }], steps }.  Names come from the library by canonical comparison, never by guesswork. */
export function reconstruct(g, an) {
  const t = classifyType(g, an);
  if (t.type === "addition") { const mid = Math.floor(an.interior.length / 2); const a0 = Math.max(0, mid - 1 - ((mid - 1) % 2)); const u = unitGraph(g, an, a0, a0 + 2); const b = new Builder(u.graph); const ports = b.atoms.filter((x) => x.el === PORT).map((x) => x.id); const sigma = b.between(u.inL, u.inR); b.removeAtoms(ports); b.setOrder(sigma.id, 2); const mg = b.done();
    return { ok: true, type: "addition", monomers: [{ graph: mg, name: libraryName(mg), count: 1 }], steps: ["Remove the two continuation bonds (they are not unpaired electrons: they only join this unit to its neighbours).", "Turn the C–C single bond between the two end carbons of the unit back into a C=C double bond.", "Keep every side group exactly as it is."] }; }
  if (t.type === "condensation") {
    const b = new Builder(g); const links = recogniseGroups(g).filter((x) => (x.type === "ester" || x.type === "amide") && an.bridges.includes(bondBetween(g, x.carbon, x.hetero)?.id));
    for (const L of links) { const bd = b.between(L.carbon, L.hetero); b.removeBond(bd.id); const o = b.atom("O", { synth: true }); b.bond(L.carbon, o, 1); const h = b.atom("H", { synth: true }); b.bond(o, h, 1); const h2 = b.atom("H", { synth: true }); b.bond(L.hetero, h2, 1); }
    const all = b.done(); const found = new Map(); for (const c of components(all)) { const sg = subgraph(all, c); const k = graphKey(sg); const e = found.get(k); if (e) e.count += 1; else found.set(k, { graph: sg, name: libraryName(sg), count: 1 }); }
    return { ok: true, type: "condensation", monomers: [...found.values()], steps: ["Find the ester / amide linkages on the backbone.", "Cut each linkage between the carbonyl carbon and the O (or N) atom.", "Restore –OH on the carbonyl carbon (a carboxylic acid) and –H on the O or N atom (an alcohol or an amine).", "The pieces are the monomers: each has two reactive end groups."] };
  }
  return { ok: false, message: "This structure is outside the ones this model reconstructs." };
}
export { newAtomId, newBondId, atomOf, bondBetween };
