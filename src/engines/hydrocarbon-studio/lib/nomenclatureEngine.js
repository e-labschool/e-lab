// IUPAC NOMENCLATURE ENGINE for hydrocarbons -- derived from the graph, never from a lookup of the answer.
//
// SUPPORTED (and nothing else): acyclic alkanes, alkenes (one C=C) and alkynes (one C#C) with saturated alkyl substituents of any
// branching; saturated monocyclic cycloalkanes with alkyl substituents; benzene and alkylbenzenes (one benzene ring, saturated
// alkyl substituents).  Anything else (dienes, enynes, cycloalkenes, alkenyl substituents, several rings, ...) returns
// { supported:false, reason } -- the engine NEVER guesses a name.
//
// RULES IMPLEMENTED (classic IUPAC 1979/1993 rules as taught in IB; differences to the 2013 recommendations are listed in
// docs/HYDROCARBON_STUDIO.md):
//   Parent chain (acyclic):  (1) it must contain the multiple bond if there is one, (2) longest such chain, (3) lowest locant for the
//                            multiple bond, (4) greatest number of substituents, (5) lowest locants for all substituents together
//                            (first point of difference, NOT the sum), (6) first-cited substituent in alphabetical order gets the
//                            lowest locant.  Numbering direction is decided by the same rules (3)-(6).
//   Ring:  a ring is the parent over any chain (2013 rule P-44.1.2.2);  numbered for the lowest locants of the substituents, then
//          alphabetical order; the locant is omitted for a single substituent (methylcyclohexane, methylbenzene).
//   Substituents:  alkyl groups named from the attachment carbon (C1); branched groups get locants ("1-methylethyl", "2-methylpropyl")
//          in parentheses; alphabetised on the first letter of the complete name; di/tri/tetra for simple, bis/tris for complex groups.
//   Punctuation: commas between locants, hyphens between locants and words, no space.
//   Locants of a multiple bond are omitted only where they cannot be ambiguous (parents of 2-3 carbons: ethene, propene,
//   2-methylpropene), as in the library.  nameExplicit gives the fully-locanted form (prop-1-ene, 2-methylprop-1-ene).
import { bondBetween, heavyNeighbours, indexGraph, monocycle, ringCount } from "./molecularGraph.js";
import { validateMolecule } from "./valencyValidator.js";

export const ROOTS = ["", "meth", "eth", "prop", "but", "pent", "hex", "hept", "oct", "non", "dec", "undec", "dodec", "tridec", "tetradec", "pentadec", "hexadec", "heptadec", "octadec", "nonadec", "icos"];
export const MULT = ["", "", "di", "tri", "tetra", "penta", "hexa", "hepta", "octa", "nona", "deca"];
const BIS = { 2: "bis", 3: "tris", 4: "tetrakis", 5: "pentakis", 6: "hexakis" };
const ALKYL = (n) => `${ROOTS[n]}yl`;

class Unsupported extends Error {}
const unsupported = (reason) => ({ supported: false, reason, name: null });

const cmpArr = (a, b) => { for (let i = 0; i < Math.max(a.length, b.length); i += 1) { const x = a[i] ?? Infinity; const y = b[i] ?? Infinity; if (x !== y) return x - y; } return 0; };
const alphaKey = (name) => name.replace(/^[^a-z]+/, "");
const capital = (s) => s.replace(/[a-z]/, (c) => c.toUpperCase());

/** Prefix text for a list of substituents [{locant, name, complex}]: alphabetical, grouped, with locants and multiplying prefixes. */
function prefixOf(subs) {
  if (!subs.length) return "";
  const groups = new Map(); for (const s of subs) { const k = s.name; if (!groups.has(k)) groups.set(k, { name: s.name, complex: s.complex, locants: [] }); groups.get(k).locants.push(s.locant); }
  const list = [...groups.values()].sort((a, b) => { const x = alphaKey(a.name); const y = alphaKey(b.name); return x < y ? -1 : x > y ? 1 : 0; });
  return list.map((g) => { const locs = g.locants.sort((a, b) => a - b).join(","); const n = g.locants.length;
    const body = g.complex ? (n > 1 ? `${BIS[n] ?? ""}(${g.name})` : `(${g.name})`) : `${MULT[n] ?? ""}${g.name}`; return `${locs}-${body}`; }).join("-");
}
/** Locants arranged in alphabetical order of their substituent names (so the first-cited substituent is compared first). */
const alphaLocants = (subs) => [...subs].sort((a, b) => { const x = alphaKey(a.name); const y = alphaKey(b.name); return x < y ? -1 : x > y ? 1 : a.locant - b.locant; }).map((s) => s.locant);

export function nameMolecule(g) {
  const v = validateMolecule(g);
  if (!v.complete) return unsupported("incomplete");
  try { return nameComplete(g); } catch (e) { if (e instanceof Unsupported) return unsupported(e.message); throw e; }
}

function nameComplete(g) {
  const carbons = g.atoms.filter((a) => a.el === "C").map((a) => a.id);
  const rings = ringCount(g);
  const multi = g.bonds.filter((b) => !b.aromatic && b.order > 1);
  const arom = g.bonds.filter((b) => b.aromatic);
  if (rings >= 2) throw new Unsupported("This structure has more than one ring (polycyclic). Automatic naming covers acyclic hydrocarbons, single rings and alkylbenzenes.");
  if (carbons.length > 20) throw new Unsupported("Too many carbon atoms for automatic naming.");
  const nbrs = (id) => heavyNeighbours(g, id).map((n) => n.other);
  const bondOf = (a, b) => bondBetween(g, a, b);

  // ---- substituent naming (recursive, memoised) ----
  const memo = new Map();
  function substituent(root, from) {
    const key = `${root}<${from}`; if (memo.has(key)) return memo.get(key);
    const paths = []; const walk = (id, prev, acc) => { const kids = nbrs(id).filter((x) => x !== prev); if (!kids.length) paths.push([...acc]); for (const k of kids) { acc.push(k); walk(k, id, acc); acc.pop(); } };
    walk(root, from, [root]);
    let best = null;
    for (const p of paths) {
      const onPath = new Set(p); const subs = [];
      p.forEach((id, i) => { const prevId = i === 0 ? from : p[i - 1]; for (const k of nbrs(id)) if (k !== prevId && !onPath.has(k)) subs.push({ locant: i + 1, root: k, from: id }); });
      const named = subs.map((s) => ({ ...s, ...substituent(s.root, s.from) }));
      const key2 = [-p.length, -named.length, ...named.map((s) => s.locant).sort((a, b) => a - b), -1, ...alphaLocants(named)];
      if (!best || cmpArr(key2, best.key) < 0) best = { key: key2, path: p, named };
    }
    const atoms = new Set(); const collect = (id, prev) => { atoms.add(id); for (const k of nbrs(id)) if (k !== prev) collect(k, id); }; collect(root, from);
    for (const id of atoms) for (const k of nbrs(id)) { const b = bondOf(id, k); if (atoms.has(k) && (b.order > 1 || b.aromatic)) throw new Unsupported("Unsaturated or aromatic substituents (for example vinyl or phenyl groups) are not covered by automatic naming."); }
    const prefix = prefixOf(best.named);
    const name = `${prefix}${ALKYL(best.path.length)}`; const complex = best.named.length > 0;
    const res = { name, complex, atoms: [...atoms] }; memo.set(key, res); return res;
  }

  // ---- ring parent ----
  if (rings === 1) {
    const ring = monocycle(g); if (!ring) throw new Unsupported("Ring structure not recognised.");
    const ringSet = new Set(ring);
    const n = ring.length; const ringBonds = ring.map((id, i) => bondOf(id, ring[(i + 1) % n]));
    const aromaticRing = ringBonds.every((b) => b.aromatic);
    if (!aromaticRing && ringBonds.some((b) => b.aromatic)) throw new Unsupported("Only a complete benzene ring is supported as an aromatic ring.");
    if (multi.length || (arom.length && !aromaticRing)) throw new Unsupported("Cycloalkenes, cycloalkynes and rings with unsaturated substituents are not covered by automatic naming.");
    if (aromaticRing && n !== 6) throw new Unsupported("Only benzene is supported as an aromatic ring.");
    const subs = []; ring.forEach((id, i) => { for (const k of nbrs(id)) if (!ringSet.has(k)) subs.push({ ringIndex: i, root: k, from: id, ...substituent(k, id) }); });
    let best = null; const tieSet = [];
    for (let start = 0; start < n; start += 1) for (const dir of [1, -1]) {
      const loc = (i) => ((((i - start) * dir) % n) + n) % n + 1;
      const named = subs.map((s) => ({ ...s, locant: loc(s.ringIndex) }));
      const key = [...named.map((s) => s.locant).sort((a, b) => a - b), -1, ...alphaLocants(named)];
      const c = best ? cmpArr(key, best.key) : -1; if (c < 0) { best = { key, named, start, dir }; tieSet.length = 0; tieSet.push({ start, dir }); } else if (c === 0) tieSet.push({ start, dir });
    }
    const order = ring.map((_, k) => ring[(((best.start + k * best.dir) % n) + n) % n]);
    const named = best.named; const single = named.length === 1;
    const prefix = single ? prefixOf(named.map((s) => ({ ...s, locant: 0 }))).replace(/^0-/, "") : prefixOf(named);
    const parentName = aromaticRing ? "benzene" : `cyclo${ROOTS[n]}ane`;
    const name = `${prefix}${parentName}`;
    // second numbering for the "compare directions" step: the best numbering reversed / other tie
    const alt = (() => { const a = { start: best.start, dir: -best.dir }; const loc = (i) => ((((i - a.start) * a.dir) % n) + n) % n + 1; const nm = subs.map((s) => ({ ...s, locant: loc(s.ringIndex) })); return { subLocants: nm.map((s) => s.locant).sort((p, q) => p - q), order: ring.map((_, k) => ring[(((a.start + k * a.dir) % n) + n) % n]) }; })();
    return finish({
      kind: aromaticRing ? "benzene" : "ring", name, nameExplicit: name, nameOld: name, parent: { atoms: order, length: n, root: ROOTS[n], rootName: aromaticRing ? "benzene" : `cyclo${ROOTS[n]}`, ring: true, aromatic: aromaticRing, suffix: aromaticRing ? "" : "ane" },
      substituents: named.map((s) => ({ locant: s.locant, name: s.name, complex: s.complex, rootAtom: s.root, attachAtom: s.from, atoms: s.atoms })), multi: null,
      numbering: { chosenLocants: named.map((s) => s.locant).sort((a, b) => a - b), alternative: alt, symmetric: tieSet.length > 1 && named.length > 0 && cmpArr(alt.subLocants, named.map((s) => s.locant).sort((a, b) => a - b)) === 0, decidedBy: named.length < 2 ? "none" : (tieSet.length > 1 ? "alphabetical-or-symmetry" : "lowest-locants"), omitLocants: single || named.length === 0 },
      allBestChains: [order], candidates: [], prefix, parentText: parentName,
    });
  }

  // ---- acyclic parent chain ----
  if (multi.length > 1) throw new Unsupported("This structure has more than one double or triple bond (diene, enyne, ...). Automatic naming covers one multiple bond.");
  if (carbons.length === 1) {
    return finish({ kind: "chain", name: "methane", nameExplicit: "methane", nameOld: "methane", parent: { atoms: [carbons[0]], length: 1, root: "meth", rootName: "meth", ring: false, suffix: "ane" }, substituents: [], multi: null,
      numbering: { chosenLocants: [], alternative: null, symmetric: true, decidedBy: "none" }, allBestChains: [[carbons[0]]], candidates: [{ length: 1, count: 1 }], prefix: "", parentText: "methane" });
  }
  const leaves = carbons.filter((c) => nbrs(c).length === 1);
  const paths = []; // every leaf-to-leaf path (the parent chain is always one of them: extending to a leaf never hurts)
  for (const s of leaves) { const parent = new Map([[s, null]]); const q = [s]; while (q.length) { const x = q.shift(); for (const y of nbrs(x)) if (!parent.has(y)) { parent.set(y, x); q.push(y); } }
    for (const t of leaves) if (t > s || (t !== s && leaves.indexOf(t) > leaves.indexOf(s))) { const p = []; for (let x = t; x !== null; x = parent.get(x)) p.push(x); p.reverse(); paths.push(p); } }
  const mb = multi[0] ?? null;
  const usable = mb ? paths.filter((p) => p.some((x, i) => i < p.length - 1 && ((x === mb.a && p[i + 1] === mb.b) || (x === mb.b && p[i + 1] === mb.a)))) : paths;
  const evaluated = [];
  for (const p0 of usable) for (const dirRev of [false, true]) {
    const p = dirRev ? [...p0].reverse() : p0; const onPath = new Set(p); const pos = new Map(p.map((id, i) => [id, i + 1]));
    const subs = []; p.forEach((id, i) => { for (const k of nbrs(id)) if (!onPath.has(k)) subs.push({ locant: i + 1, root: k, from: id }); });
    const named = subs.map((s) => ({ ...s, ...substituent(s.root, s.from) }));
    let multiLoc = 0; if (mb) multiLoc = Math.min(pos.get(mb.a), pos.get(mb.b));
    const locs = named.map((s) => s.locant).sort((a, b) => a - b);
    evaluated.push({ p, named, multiLoc, locs, key: [-p.length, mb ? multiLoc : 0, -named.length, ...locs, -1, ...alphaLocants(named)] });
  }
  evaluated.sort((x, y) => cmpArr(x.key, y.key)); const best = evaluated[0]; const ties = evaluated.filter((e) => cmpArr(e.key, best.key) === 0);
  const len = best.p.length; const root = ROOTS[len];
  const kind = mb ? (mb.order === 2 ? "ene" : "yne") : "ane";
  const omit = len <= 3; const loc = best.multiLoc;
  const parentText = mb ? (omit ? `${root}${kind}` : `${root}-${loc}-${kind}`) : `${root}ane`;
  const parentExplicit = mb ? (len <= 2 ? `${root}${kind}` : `${root}-${loc}-${kind}`) : `${root}ane`;
  const prefix = prefixOf(best.named); const name = `${prefix}${parentText}`;
  const nameExplicit = `${prefix}${parentExplicit}`;
  const nameOld = mb && len >= 3 ? `${prefix ? `${prefix}-` : ""}${loc}-${root}${kind}` : name;
  // other numbering direction of the SAME chain, for the "compare directions" step
  const rev = [...best.p].reverse(); const revEval = evaluated.find((e) => e.p.length === rev.length && e.p.every((x, i) => x === rev[i]) );
  // which rule decided the direction?
  let decidedBy = "symmetric";
  if (revEval && cmpArr(revEval.key, best.key) !== 0) { if (mb && revEval.multiLoc !== best.multiLoc) decidedBy = "multiple-bond"; else if (cmpArr(revEval.locs, best.locs) !== 0) decidedBy = "substituent-locants"; else decidedBy = "alphabetical"; }
  const lengths = [...new Set(paths.map((p) => p.length))].sort((a, b) => b - a);
  const chainChoice = (() => { const sameLen = usable.filter((p) => p.length === len); const uniq = new Set(sameLen.map((p) => [...p].sort().join())); return { sameLengthChains: uniq.size, longestOverall: lengths[0], forcedByMultipleBond: !!mb && lengths[0] > len }; })();
  return finish({
    kind: "chain", name, nameExplicit, nameOld, parent: { atoms: best.p, length: len, root, rootName: root, ring: false, suffix: kind },
    substituents: best.named.map((s) => ({ locant: s.locant, name: s.name, complex: s.complex, rootAtom: s.root, attachAtom: s.from, atoms: s.atoms })),
    multi: mb ? { type: mb.order === 2 ? "double" : "triple", suffix: kind, locant: loc, atoms: [mb.a, mb.b], bondId: mb.id, omitLocant: omit } : null,
    numbering: { chosenLocants: best.locs, multiLocant: mb ? best.multiLoc : null, alternative: revEval ? { subLocants: revEval.locs, multiLocant: mb ? revEval.multiLoc : null, order: rev } : null, symmetric: decidedBy === "symmetric", decidedBy },
    allBestChains: uniqueChains(ties.map((t) => t.p)), candidates: lengths.slice(0, 3).map((l) => ({ length: l })), chainChoice, prefix, parentText,
  });
}
const uniqueChains = (list) => { const seen = new Set(); const out = []; for (const p of list) { const k = [...p].sort().join(); if (!seen.has(k)) { seen.add(k); out.push(p); } } return out; };

function finish(r) {
  const res = { supported: true, ...r, display: capital(r.name), reason: null };
  res.numberOf = new Map(res.parent.atoms.map((id, i) => [id, i + 1]));
  res.steps = buildSteps(res);
  return res;
}

/** Student-facing derivation, one entry per naming step (used by the Naming guide and as the Name challenge explanation). */
function buildSteps(r) {
  const p = r.parent; const L = p.length; const subs = r.substituents; const sc = subs.length; const out = [];
  const listSubs = subs.map((s) => `${s.name} on C${s.locant}`).join(", ");
  if (r.kind === "benzene") out.push({ id: "parent", title: "Identify the parent", text: "The six-carbon aromatic ring is the parent: benzene. Its ring carbons all count as part of the parent." });
  else if (r.kind === "ring") out.push({ id: "parent", title: "Identify the parent", text: `The ring is the parent structure (a ring outranks a chain). It has ${L} carbons, so the parent is cyclo${p.root}ane.` });
  else out.push({ id: "parent", title: "Identify the parent chain", text: r.multi ? `The parent chain must contain the ${r.multi.type} bond. The longest chain that does has ${L} carbon${L === 1 ? "" : "s"}: ${p.root}-.` : `Find the longest continuous carbon chain: ${L} carbon${L === 1 ? "" : "s"}, so the root is ${p.root}-.` + (r.allBestChains.length > 1 ? " Several equal chains exist; they all lead to the same name." : "") });
  const n = r.numbering;
  if (r.kind === "chain" && L > 1) {
    const alt = n.alternative;
    let why;
    if (n.decidedBy === "symmetric") why = "Both directions give the same locants, so either end may be C1.";
    else if (n.decidedBy === "multiple-bond") why = `The ${r.multi.type} bond gets the lowest locant (${n.multiLocant} rather than ${alt.multiLocant}). The multiple bond is numbered before any substituent.`;
    else if (n.decidedBy === "substituent-locants") why = `Substituent locants {${n.chosenLocants.join(", ")}} beat {${alt.subLocants.join(", ")}}: compare the sets at the first point of difference (not by adding them up).`;
    else why = "The locant sets tie; the substituent that comes first alphabetically gets the lower number.";
    out.push({ id: "numbering", title: "Number the chain", text: why });
  } else if (r.kind !== "chain") {
    out.push({ id: "numbering", title: "Number the ring", text: sc < 2 ? (sc === 1 ? "With one substituent the ring carbon holding it is C1, so no locant is written." : "An unsubstituted ring needs no numbering.") : `Number around the ring so the substituents get the lowest locants {${n.chosenLocants.join(", ")}}; if there is a tie, the alphabetically first substituent gets the lower number.` });
  } else out.push({ id: "numbering", title: "Number the chain", text: "A one-carbon parent needs no numbering." });
  out.push({ id: "substituents", title: "Identify substituents", text: sc ? `${listSubs}. ${sc > 1 ? "List them alphabetically (ignoring di-, tri-); use di-, tri-, tetra- for repeats, commas between locants and hyphens between locants and words." : ""}`.trim() : "There are no substituents (no side chains)." });
  out.push({ id: "multiple", title: "Identify the multiple bond", text: r.multi ? `The ${r.multi.type} bond joins C${r.multi.locant} and C${r.multi.locant + 1}: locant ${r.multi.locant}, suffix -${r.multi.suffix}${r.multi.omitLocant ? " (the locant can be left out in a parent of only " + L + " carbons)" : ""}.` : r.kind === "benzene" ? "No localised double bonds are named: benzene's ring is aromatic (delocalised)." : `Only single bonds, so the suffix is -ane.` });
  out.push({ id: "name", title: "Assemble the name", text: `${r.prefix ? `${r.prefix} + ` : ""}${r.kind === "benzene" ? "benzene" : r.kind === "ring" ? `cyclo${p.root}ane` : r.parentText} = ${r.name}` });
  return out;
}

export const displayName = capital;
/** Fully-expanded accepted forms for an answer check: the taught name, the fully locanted form and the older locant-first style. */
export function acceptedNames(r) {
  if (!r?.supported) return [];
  const out = [{ name: r.name, note: null }];
  if (r.nameExplicit !== r.name) out.push({ name: r.nameExplicit, note: "This fully locanted form is the current IUPAC preferred style; the shorter form is also widely used." });
  if (r.nameOld !== r.name && r.nameOld !== r.nameExplicit) out.push({ name: r.nameOld, note: "The locant-first style is an older valid convention; current IUPAC puts the locant before the suffix (e.g. but-1-ene)." });
  return out;
}
export { indexGraph };
