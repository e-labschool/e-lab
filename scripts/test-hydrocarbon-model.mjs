#!/usr/bin/env node
// Hydrocarbon Studio: molecular-foundation tests (spec sections 58 + 59): graph, valency, formulas, sigma/pi, every library molecule's
// counts / bond orders / connectivity / displayed / condensed / skeletal / empirical consistency, geometry, canonical identity.
//   node scripts/test-hydrocarbon-model.mjs
import assert from "node:assert/strict";
import { principalRotation, applyRotation } from "../src/engines/hydrocarbon-studio/lib/viewAlign.js";
import { LIBRARY, libraryGraph, CATEGORIES, neighbourInList, libraryEntry } from "../src/engines/hydrocarbon-studio/data/hydrocarbonLibrary.js";
import { graphFromSpec, parseHeavy } from "../src/engines/hydrocarbon-studio/lib/smiles.js";
import { validateMolecule, canBond, MAX_CARBONS } from "../src/engines/hydrocarbon-studio/lib/valencyValidator.js";
import { addAtom, addBond, emptyGraph, shuffled, neighbours, components, ringCount, countElement, bondOrderSum } from "../src/engines/hydrocarbon-studio/lib/molecularGraph.js";
import { fillHydrogens } from "../src/engines/hydrocarbon-studio/lib/hydrogenCalculator.js";
import { atomCounts, bondCounts, empiricalFormula, molecularFormula, molarMass, gcd } from "../src/engines/hydrocarbon-studio/lib/formulaGenerator.js";
import { canonicalKey, sameMolecule } from "../src/engines/hydrocarbon-studio/lib/molecularIdentity.js";
import { condensedFormula } from "../src/engines/hydrocarbon-studio/lib/condensed.js";
import { layoutFormula, minAtomSeparation } from "../src/engines/hydrocarbon-studio/lib/layout2D.js";
import { generateCoords, hybridisation, bondLength } from "../src/engines/hydrocarbon-studio/lib/geometryEngine.js";
import { dist, angleDeg, dihedralDeg, sub, cross, dot, norm } from "../src/engines/hydrocarbon-studio/lib/vec3.js";
import { analyse } from "../src/engines/hydrocarbon-studio/lib/analysis.js";

let passed = 0; let failed = 0;
function test(name, fn) { try { fn(); console.log(`  ok   ${name}`); passed += 1; } catch (e) { console.log(`  FAIL ${name}\n       ${(e.stack || e.message).split("\n").slice(0, 4).join("\n       ")}`); failed += 1; } }
const G = (id) => libraryGraph(id);

console.log("Graph, valency and hydrogens");
test("a bond is ONE graph edge with an order (a double bond is not two edges)", () => {
  const g = G("ethene"); const cc = g.bonds.filter((b) => g.atoms.find((a) => a.id === b.a).el === "C" && g.atoms.find((a) => a.id === b.b).el === "C");
  assert.equal(cc.length, 1); assert.equal(cc[0].order, 2);
});
test("carbon valence: total bond order is exactly 4 on every carbon of every library molecule; hydrogen exactly 1", () => {
  for (const m of LIBRARY) { const g = G(m.id); for (const a of g.atoms) assert.equal(bondOrderSum(g, a.id), a.el === "C" ? 4 : 1, `${m.id} ${a.id}`); }
});
test("canBond: self-bond, duplicate bond, H multiple bond, H-H, overbonding all rejected with a reason; valid bond accepted", () => {
  const g = G("methane"); const c = g.atoms.find((a) => a.el === "C").id; const h = g.atoms.find((a) => a.el === "H").id;
  assert.equal(canBond(g, c, c, 1).ok, false); assert.match(canBond(g, c, h, 1).reason, /already bonded/);
  let g2 = addAtom(emptyGraph(), "C"); const c1 = g2.id; g2 = addAtom(g2.graph, "H"); const h1 = g2.id; g2 = g2.graph;
  assert.equal(canBond(g2, c1, h1, 2).ok, false); assert.match(canBond(g2, c1, h1, 2).reason, /only one bond/);
  const a = addAtom(g2, "H"); const b = addAtom(a.graph, "H"); assert.equal(canBond(b.graph, a.id, b.id, 1).ok, false);
  const full = G("methane"); const extra = addAtom(full, "C"); const r = canBond(extra.graph, c, extra.id, 1); assert.equal(r.ok, false); assert.match(r.reason, /no remaining valency/);
  assert.equal(canBond(g2, c1, h1, 1).ok, true);
});
test("validation distinguishes valid / incomplete (unsatisfied valency, disconnected fragments) / empty", () => {
  assert.equal(validateMolecule(emptyGraph()).status, "empty");
  assert.equal(validateMolecule(G("butane")).status, "valid");
  const bare = addAtom(emptyGraph(), "C").graph; const v = validateMolecule(bare); assert.equal(v.status, "incomplete"); assert.match(v.message, /unfilled valency/);
  const two = fillHydrogens(addAtom(addAtom(emptyGraph(), "C").graph, "C").graph).graph; const v2 = validateMolecule(two); assert.equal(v2.status, "incomplete"); assert.match(v2.message, /2 separate fragments/); assert.equal(components(two).length, 2);
  const lone = addAtom(emptyGraph(), "H").graph; assert.equal(validateMolecule(lone).status, "incomplete");
});
test("size limit is defined and communicated (20 carbons)", () => { assert.equal(MAX_CARBONS, 20); });

console.log("\nFormula, sigma and pi (spec 58 table)");
const TABLE = [["methane", "CH₄", 4, 0], ["ethane", "C₂H₆", 7, 0], ["ethene", "C₂H₄", 5, 1], ["ethyne", "C₂H₂", 3, 2], ["propane", "C₃H₈", 10, 0], ["propene", "C₃H₆", 8, 1], ["propyne", "C₃H₄", 6, 2], ["butane", "C₄H₁₀", 13, 0], ["2-methylpropane", "C₄H₁₀", 13, 0], ["cyclohexane", "C₆H₁₂", 18, 0]];
for (const [id, f, s, p] of TABLE) test(`${id}: ${f}, sigma ${s}, pi ${p}`, () => { const g = G(id); assert.equal(molecularFormula(g).text, f); const b = bondCounts(g); assert.equal(b.sigma, s); assert.equal(b.pi, p); });
test("benzene: C6H6, 6 C + 6 H, 12 sigma bonds, aromatic (delocalised) bonds, NOT three localised double bonds", () => {
  const g = G("benzene"); assert.equal(molecularFormula(g).text, "C₆H₆"); assert.deepEqual(atomCounts(g), { C: 6, H: 6 }); const b = bondCounts(g);
  assert.equal(b.sigma, 12); assert.equal(b.double, 0, "no localised double bonds"); assert.equal(b.pi, 0, "pi reported as delocalised, not as localised bonds"); assert.equal(b.hasAromatic, true); assert.equal(b.delocalisedPiElectrons, 6);
  assert.equal(g.bonds.filter((x) => x.aromatic).length, 6); assert.ok(g.bonds.filter((x) => x.aromatic).every((x) => x.order === 1.5));
});
test("benzene is planar (all 12 atoms in one plane) and every C-C is 1.40 A, C-C-C 120 degrees", () => {
  const g = G("benzene"); const c = generateCoords(g); const cs = g.atoms.filter((a) => a.el === "C").map((a) => c[a.id]);
  const n = norm(cross(sub(cs[1], cs[0]), sub(cs[2], cs[0]))); for (const a of g.atoms) assert.ok(Math.abs(dot(sub(c[a.id], cs[0]), n)) < 0.03, `${a.id} out of plane`);
  for (const b of g.bonds.filter((x) => x.aromatic)) assert.ok(Math.abs(dist(c[b.a], c[b.b]) - 1.4) < 0.03);
  for (const a of g.atoms.filter((x) => x.el === "C")) { const nb = neighbours(g, a.id).filter((x) => x.bond.aromatic); assert.ok(Math.abs(angleDeg(c[nb[0].other], c[a.id], c[nb[1].other]) - 120) < 1); }
});
test("molar mass = 12.011 x + 1.008 y for the library", () => { assert.ok(Math.abs(molarMass(G("butane")) - (4 * 12.011 + 10 * 1.008)) < 1e-9); assert.ok(Math.abs(molarMass(G("benzene")) - 78.114) < 1e-3); });
test("empirical formula = counts divided by the gcd: butane C2H5, ethene CH2, benzene CH, ethane CH3, methane CH4", () => {
  const e = (id) => empiricalFormula(G(id)).text; assert.equal(e("butane"), "C₂H₅"); assert.equal(e("ethene"), "CH₂"); assert.equal(e("benzene"), "CH"); assert.equal(e("ethane"), "CH₃"); assert.equal(e("methane"), "CH₄"); assert.equal(e("ethyne"), "CH"); assert.equal(gcd(12, 6), 6);
});

console.log("\nThe predefined library (spec section 7)");
const EXPECT_COUNT = { alkane: 10, branched: 9, alkene: 13, alkyne: 10, cycloalkane: 6, aromatic: 6 };
test("library has every molecule of section 7 in the right categories", () => {
  for (const [cat, n] of Object.entries(EXPECT_COUNT)) assert.equal(LIBRARY.filter((m) => m.category === cat).length, n, cat);
  assert.equal(LIBRARY.length, 54); assert.equal(new Set(LIBRARY.map((m) => m.id)).size, 54); assert.equal(CATEGORIES.length, 6);
});
// carbon count read independently from the verified NAME (root + substituents)
const ROOT_N = { meth: 1, eth: 2, prop: 3, but: 4, pent: 5, hex: 6, hept: 7, oct: 8, non: 9, dec: 10 }; const SUB_N = { methyl: 1, ethyl: 2 }; const MULT_N = { di: 2, tri: 3 };
function carbonsFromName(name) {
  const n = name.toLowerCase(); let total = 0; let rest = n;
  const m = n.match(/(cyclo)?(meth|eth|prop|but|pent|hex|hept|oct|non|dec)(?:-\d-)?(ane|ene|yne)$/); if (/benzene$/.test(n)) { total += 6; rest = n.slice(0, -7); } else { total += ROOT_N[m[2]]; rest = n.slice(0, m.index); }
  for (const part of rest.split("-").filter((x) => /[a-z]/.test(x))) { const mm = part.match(/^(di|tri)?(methyl|ethyl)$/); if (mm) total += (MULT_N[mm[1]] ?? 1) * SUB_N[mm[2]]; }
  return total;
}
const GENERAL = { alkane: (c) => 2 * c + 2, branched: (c) => 2 * c + 2, alkene: (c) => 2 * c, alkyne: (c) => 2 * c - 2, cycloalkane: (c) => 2 * c };
for (const m of LIBRARY) {
  test(`${m.name}: carbons from the name, general formula, valence, bond orders, ring count`, () => {
    const g = G(m.id); const c = carbonsFromName(m.name); const cnt = atomCounts(g); assert.equal(cnt.C, c, "carbon count matches the name");
    if (GENERAL[m.category]) assert.equal(cnt.H, GENERAL[m.category](c), "hydrogen count matches the general formula");
    if (m.category === "aromatic") assert.equal(cnt.H, 2 * c - 6 + 0 === 2 * c - 6 ? (c === 6 ? 6 : 2 * c - 6) : 0);
    const b = bondCounts(g); const wantDouble = /ene$/.test(m.id) && m.category === "alkene" ? 1 : 0; const wantTriple = m.category === "alkyne" ? 1 : 0;
    assert.equal(b.double, wantDouble); assert.equal(b.triple, wantTriple); assert.equal(ringCount(g), m.category === "cycloalkane" || m.category === "aromatic" ? 1 : 0);
    assert.equal(components(g).length, 1); assert.equal(validateMolecule(g).status, "valid");
    assert.equal(b.sigma, g.bonds.length); assert.equal(b.cc + b.ch, g.bonds.length);
  });
}
test("section 59 specifics: butane has 4 carbons / 10 H / 3 C-C / 10 C-H; pentane is C5H12; 3-methylpentane has 6 carbons (not 6 + a branch)", () => {
  const b = bondCounts(G("butane")); assert.deepEqual(atomCounts(G("butane")), { C: 4, H: 10 }); assert.equal(b.cc, 3); assert.equal(b.ch, 10);
  assert.equal(molecularFormula(G("pentane")).text, "C₅H₁₂"); assert.ok(!/C₃H₁₂/.test(molecularFormula(G("pentane")).text));
  assert.deepEqual(atomCounts(G("3-methylpentane")), { C: 6, H: 14 }); assert.equal(molecularFormula(G("3-methylpentane")).text, "C₆H₁₄");
});
test("series navigation: Previous / Next walk methane..decane, and ethene..hex-1-ene; branched molecules walk their category", () => {
  let id = "methane"; const seen = [id]; for (let i = 0; i < 9; i += 1) { id = neighbourInList(id, 1).id; seen.push(id); } assert.deepEqual(seen, ["methane", "ethane", "propane", "butane", "pentane", "hexane", "heptane", "octane", "nonane", "decane"]);
  assert.equal(neighbourInList("decane", 1).id, "methane"); assert.equal(neighbourInList("ethene", 1).id, "propene"); assert.equal(neighbourInList("but-1-ene", 1).id, "pent-1-ene"); assert.equal(neighbourInList("hex-1-yne", 1).id, "ethyne");
  assert.equal(neighbourInList("2-methylpropane", 1).id, "2-methylbutane");
});
test("common names are only where relevant (toluene, xylenes, neopentane, ...), never replacing the IUPAC name", () => { assert.equal(libraryEntry("methylbenzene").common, "toluene"); assert.equal(libraryEntry("butane").common, undefined); });

console.log("\nRepresentations derived from the graph (spec 59)");
// condensed-formula atom count evaluator (independent of the generator)
const SUBD = { "₀": 0, "₁": 1, "₂": 2, "₃": 3, "₄": 4, "₅": 5, "₆": 6, "₇": 7, "₈": 8, "₉": 9 };
const num = (s) => Number([...s].map((c) => SUBD[c]).join(""));
function countFormulaText(t) {
  t = t.replace(/^[\d,]+-/, ""); let i = 0; const stack = [{ C: 0, H: 0 }];
  const readNum = () => { let s = ""; while (i < t.length && t[i] in SUBD) { s += t[i]; i += 1; } return s ? num(s) : 1; };
  while (i < t.length) { const ch = t[i];
    if (ch === "C") { i += 1; const n = readNum(); stack.at(-1).C += n; } else if (ch === "H") { i += 1; const n = readNum(); stack.at(-1).H += n; }
    else if (ch === "(") { stack.push({ C: 0, H: 0 }); i += 1; } else if (ch === ")") { i += 1; const n = readNum(); const top = stack.pop(); stack.at(-1).C += top.C * n; stack.at(-1).H += top.H * n; } else i += 1; }
  return stack[0];
}
// parse an ACYCLIC condensed formula back into a graph (independent check of connectivity)
function graphFromCondensed(plain) {
  let i = 0; let g = emptyGraph(); const hCounts = new Map();
  const readNum = () => { let s = ""; while (i < plain.length && plain[i] in SUBD) { s += plain[i]; i += 1; } return s ? num(s) : 1; };
  function group() { let h = 0; if (plain[i] === "H") { i += 1; h = 1; } assert.equal(plain[i], "C", `expected C at ${i} in ${plain}`); i += 1; if (plain[i] === "H") { i += 1; h += readNum(); } const r = addAtom(g, "C"); g = r.graph; hCounts.set(r.id, h); return r.id; }
  const orderAt = () => { if (plain[i] === "=") { i += 1; return 2; } if (plain[i] === "≡") { i += 1; return 3; } return 1; };
  function chain() { const id = group(); while (i < plain.length && plain[i] !== ")") {
    if (plain[i] === "(") { const start = i; const reps = (() => { let depth = 0; let j = i; for (; j < plain.length; j += 1) { if (plain[j] === "(") depth += 1; if (plain[j] === ")") { depth -= 1; if (depth === 0) break; } } let k = j + 1; let s = ""; while (k < plain.length && plain[k] in SUBD) { s += plain[k]; k += 1; } return s ? num(s) : 1; })();
      for (let r = 0; r < reps; r += 1) { i = start + 1; const o = orderAt(); const child = chain(); g = addBond(g, id, child, o).graph; i += 1; } while (i < plain.length && plain[i] in SUBD) i += 1; }
    else { const o = orderAt(); const child = chain(); g = addBond(g, id, child, o).graph; return id; } } return id; }
  chain(); for (const [id, h] of hCounts) assert.equal(bondOrderSum(g, id) + h, 4, `valence of ${id} in ${plain}`);
  return g;
}
const SPEC_CONDENSED = { methane: "CH₄", ethane: "CH₃CH₃", propane: "CH₃CH₂CH₃", butane: "CH₃CH₂CH₂CH₃", "2-methylpropane": "CH₃CH(CH₃)CH₃", "2-methylbutane": "CH₃CH(CH₃)CH₂CH₃", "2,2-dimethylpropane": "C(CH₃)₄", "but-1-ene": "CH₂=CHCH₂CH₃", "but-2-ene": "CH₃CH=CHCH₃", "but-1-yne": "HC≡CCH₂CH₃", "3-methylpentane": "CH₃CH₂CH(CH₃)CH₂CH₃" };
for (const [id, want] of Object.entries(SPEC_CONDENSED)) test(`condensed ${id} = ${want} (spec text)`, () => assert.equal(condensedFormula(G(id)).plain, want));
const skelOf = (g) => layoutFormula(g, "skeletal"); const dispOf = (g) => layoutFormula(g, "displayed");
function segmentPointMin(layout) { const at = new Map(layout.atoms.map((a) => [a.id, a])); let worst = Infinity; for (const b of layout.bonds) { const A = at.get(b.a); const B = at.get(b.b); for (const p of layout.atoms) { if (p.id === b.a || p.id === b.b) continue; const dx = B.x - A.x; const dy = B.y - A.y; const t = Math.max(0, Math.min(1, ((p.x - A.x) * dx + (p.y - A.y) * dy) / (dx * dx + dy * dy))); worst = Math.min(worst, Math.hypot(p.x - A.x - t * dx, p.y - A.y - t * dy)); } } return worst; }
for (const m of LIBRARY) {
  test(`${m.name}: molecular / empirical / condensed / displayed / skeletal all agree with the graph`, () => {
    const g = G(m.id); const cnt = atomCounts(g); const f = molecularFormula(g);
    // empirical
    const d = gcd(cnt.C, cnt.H); assert.deepEqual(empiricalFormula(g).counts, { C: cnt.C / d, H: cnt.H / d });
    // condensed: atom counts equal the molecular formula; connectivity identical for acyclic molecules
    const c = condensedFormula(g); assert.ok(c.available, m.id); const cc = countFormulaText(c.plain); assert.deepEqual(cc, cnt, `condensed ${c.plain}`);
    assert.equal((c.plain.match(/=/g) ?? []).length, g.bonds.filter((b) => !b.aromatic && b.order === 2).length); assert.equal((c.plain.match(/≡/g) ?? []).length, g.bonds.filter((b) => b.order === 3).length);
    if (ringCount(g) === 0) { const back = fillHydrogens(graphFromCondensed(c.plain)).graph; assert.equal(canonicalKey(back), canonicalKey(g), `${c.plain} describes a different molecule`); }
    // displayed: every atom and bond, correct orders, no overlaps, no bond through a label
    const D = dispOf(g); assert.equal(D.atoms.length, g.atoms.length); assert.equal(D.bonds.length, g.bonds.length); assert.equal(D.atoms.filter((a) => a.el === "C").length, cnt.C); assert.equal(D.atoms.filter((a) => a.el === "H").length, cnt.H);
    for (const b of g.bonds) assert.equal(D.bonds.find((x) => x.id === b.id).order, b.order);
    assert.ok(minAtomSeparation(D) >= 0.84, `displayed labels too close (${minAtomSeparation(D).toFixed(2)})`); assert.ok(segmentPointMin(D) >= 0.3, `a bond passes through a label (${segmentPointMin(D).toFixed(2)})`);
    // skeletal: one vertex per carbon, one segment per C-C bond, no hydrogens
    const S = skelOf(g); if (cnt.C === 1) { assert.equal(S.singleCarbon, true); return; }
    assert.equal(S.atoms.length, cnt.C); assert.ok(S.atoms.every((a) => a.el === "C")); assert.equal(S.bonds.length, g.bonds.filter((b) => g.atoms.find((a) => a.id === b.a).el === "C" && g.atoms.find((a) => a.id === b.b).el === "C").length);
    assert.ok(minAtomSeparation(S) >= 0.55, `skeletal vertices too close (${minAtomSeparation(S).toFixed(2)})`); assert.ok(segmentPointMin(S) >= 0.18, "a skeletal line passes through a vertex");
    void f;
  });
}
test("butane skeletal: four implied carbon positions and exactly three line segments (no extra carbon)", () => { const S = skelOf(G("butane")); assert.equal(S.atoms.length, 4); assert.equal(S.bonds.length, 3); });
test("2-methylpropane skeletal: a central carbon joined to three terminal vertices", () => { const S = skelOf(G("2-methylpropane")); assert.equal(S.atoms.length, 4); const deg = new Map(); for (const b of S.bonds) { deg.set(b.a, (deg.get(b.a) ?? 0) + 1); deg.set(b.b, (deg.get(b.b) ?? 0) + 1); } assert.deepEqual([...deg.values()].sort(), [1, 1, 1, 3]); });
test("methane skeletal: an explicit labelled representation, not an empty diagram", () => { assert.equal(skelOf(G("methane")).singleCarbon, true); });
test("skeletal multiple bonds keep their order (but-1-ene one double bond; but-1-yne one triple bond); the aromatic ring is flagged", () => {
  assert.deepEqual(skelOf(G("but-1-ene")).bonds.map((b) => b.order).sort(), [1, 1, 2]); assert.deepEqual(skelOf(G("but-1-yne")).bonds.map((b) => b.order).sort(), [1, 1, 3]);
  const S = skelOf(G("methylbenzene")); assert.equal(S.rings.length, 1); assert.equal(S.rings[0].aromatic, true); assert.equal(S.atoms.length, 7);
});
test("skeletal alkyne atoms around a triple bond are collinear", () => { const S = skelOf(G("but-2-yne")); const [a, b, c, d] = ["a1", "a2", "a3", "a4"].map((id) => S.atoms.find((x) => x.id === id)); const area = (p, q, r) => Math.abs((q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x)); assert.ok(area(a, b, c) < 1e-9 && area(a, b, d) < 1e-9, "all four on one line"); });

console.log("\nCanonical identity (graph canonicalisation)");
test("every library molecule has a distinct key; 54 molecules -> 54 keys", () => { assert.equal(new Set(LIBRARY.map((m) => canonicalKey(G(m.id)))).size, 54); });
test("same key for any atom order / id relabelling (10 random shuffles of every library molecule)", () => {
  for (const m of LIBRARY) { const g = G(m.id); const k = canonicalKey(g); for (let s = 1; s <= 10; s += 1) assert.equal(canonicalKey(shuffled(g, s)), k, `${m.id} seed ${s}`); }
});
test("butane and 2-methylpropane share a formula but have different identity", () => { assert.equal(molecularFormula(G("butane")).text, molecularFormula(G("2-methylpropane")).text); assert.ok(!sameMolecule(G("butane"), G("2-methylpropane"))); });
test("cis/trans-independent: coordinates, rotation, camera never enter the identity (identity is computed from the graph only)", () => {
  const g = G("pent-2-ene"); const k = canonicalKey(g); generateCoords(g); assert.equal(canonicalKey(g), k);
});
test("the four double-bond positions of hexene, the three xylenes and every pentane isomer are told apart", () => {
  const ks = ["hex-1-ene", "hex-2-ene", "hex-3-ene", "1,2-dimethylbenzene", "1,3-dimethylbenzene", "1,4-dimethylbenzene", "pentane", "2-methylbutane", "2,2-dimethylpropane"].map((id) => canonicalKey(G(id))); assert.equal(new Set(ks).size, ks.length);
});
test("an equivalent construction made in a different order (ring built from a chain) has the same identity as the library entry", () => {
  const spec = "C1CCCCC1"; assert.equal(canonicalKey(graphFromSpec(spec)), canonicalKey(G("cyclohexane"))); assert.equal(canonicalKey(graphFromSpec("c1ccccc1C")), canonicalKey(G("methylbenzene")));
});
test("analysis().identity gives the verified library name for library structures and the same name for shuffled copies", () => { for (const m of LIBRARY) { const a = analyse(shuffled(G(m.id), 3)); assert.equal(a.identity.display, m.name); assert.equal(a.identity.source, "verified"); } });

console.log("\nGeometry (idealised educational model)");
const lens = (g, c, b) => dist(c[b.a], c[b.b]);
for (const m of LIBRARY) test(`${m.name}: bond lengths, local angles and non-overlap`, () => {
  const g = G(m.id); const c = generateCoords(g); const ring = ringCount(g) > 0;
  for (const b of g.bonds) assert.ok(Math.abs(lens(g, c, b) - bondLength(g, b)) < 0.06, `bond ${b.id} ${lens(g, c, b).toFixed(3)}`);
  for (const a of g.atoms) { const nb = neighbours(g, a.id); const hyb = hybridisation(g, a.id); const ideal = { sp: 180, sp2: 120, sp3: 109.47, s: 0 }[hyb];
    for (let i = 0; i < nb.length; i += 1) for (let j = i + 1; j < nb.length; j += 1) { const ang = angleDeg(c[nb[i].other], c[a.id], c[nb[j].other]); if (!ring) assert.ok(Math.abs(ang - ideal) < 6, `${a.id} ${hyb} angle ${ang.toFixed(1)}`); else assert.ok(ang > 55 && ang < 180.5); } }
  const near = new Set(); for (const b of g.bonds) { near.add(`${b.a}|${b.b}`); near.add(`${b.b}|${b.a}`); } for (const a of g.atoms) { const nb = neighbours(g, a.id); for (const x of nb) for (const y of nb) if (x.other !== y.other) near.add(`${x.other}|${y.other}`); }
  for (const a of g.atoms) for (const b of g.atoms) if (a.id < b.id && !near.has(`${a.id}|${b.id}`)) assert.ok(dist(c[a.id], c[b.id]) > (ring ? 1.6 : 1.9), `${a.id}-${b.id} overlap ${dist(c[a.id], c[b.id]).toFixed(2)}`);
});
test("cyclohexane is a CHAIR (alternating ring heights, C-C-C ~111 degrees, bonds 1.53), not a flat hexagon", () => {
  const g = G("cyclohexane"); const c = generateCoords(g); const ring = g.atoms.filter((a) => a.el === "C").map((a) => a.id);
  const order = [ring[0]]; while (order.length < 6) { const last = order.at(-1); order.push(neighbours(g, last).map((n) => n.other).find((o) => ring.includes(o) && !order.includes(o))); }
  const ys = order.map((id) => c[id][1]); const alt = ys.map((y, i) => Math.sign(y - ys.reduce((a, b) => a + b) / 6) === (i % 2 ? -1 : 1) || Math.sign(y - ys.reduce((a, b) => a + b) / 6) === (i % 2 ? 1 : -1)); assert.ok(alt.every(Boolean)); const mean = ys.reduce((a, b) => a + b) / 6;
  const hi = order.filter((_, i) => i % 2 === 0).map((id) => c[id][1] - mean); const lo = order.filter((_, i) => i % 2 === 1).map((id) => c[id][1] - mean); assert.ok(hi.every((v) => v * hi[0] > 0) && lo.every((v) => v * hi[0] < 0), "alternating up / down");
  assert.ok(Math.abs(hi[0]) > 0.2 && Math.abs(hi[0]) < 0.3, `pucker ${hi[0]}`);
  for (let i = 0; i < 6; i += 1) { const a = order[i]; const p = order[(i + 5) % 6]; const n = order[(i + 1) % 6]; assert.ok(Math.abs(dist(c[a], c[n]) - 1.53) < 0.02); assert.ok(Math.abs(angleDeg(c[p], c[a], c[n]) - 111) < 1.5, `angle ${angleDeg(c[p], c[a], c[n])}`); }
  const dh = dihedralDeg(c[order[0]], c[order[1]], c[order[2]], c[order[3]]); assert.ok(Math.abs(Math.abs(dh) - 55.5) < 2.5, `ring dihedral ${dh}`);
  // 6 axial hydrogens point along the ring axis (+-y), 6 equatorial are nearly in the mean plane
  const hs = order.map((id) => neighbours(g, id).filter((n) => g.atoms.find((a) => a.id === n.other).el === "H").map((n) => sub(c[n.other], c[id]))).flat(); const ax = hs.filter((v) => Math.abs(norm(v)[1]) > 0.9).length; assert.equal(ax, 6);
});
test("methylcyclohexane: the methyl group is equatorial (nearly in the ring plane), not axial", () => {
  const g = G("methylcyclohexane"); const c = generateCoords(g); const me = g.atoms.find((a) => a.el === "C" && neighbours(g, a.id).filter((n) => g.atoms.find((x) => x.id === n.other).el === "C").length === 1).id;
  const ringAtom = neighbours(g, me).find((n) => g.atoms.find((a) => a.id === n.other).el === "C").other; const v = norm(sub(c[me], c[ringAtom])); assert.ok(Math.abs(v[1]) < 0.45, `axis component ${v[1]}`);
});
test("sp3 / sp2 / sp local geometry: ethane H-C-H 109.5 and anti zig-zag butane (C-C-C-C 180); ethene 120 planar; ethyne 180 linear", () => {
  const b = G("butane"); const cb = generateCoords(b); const cs = b.atoms.filter((a) => a.el === "C"); const chain = [cs[0].id]; while (chain.length < 4) chain.push(neighbours(b, chain.at(-1)).map((n) => n.other).find((o) => b.atoms.find((a) => a.id === o).el === "C" && !chain.includes(o)));
  assert.ok(Math.abs(Math.abs(dihedralDeg(...chain.map((id) => cb[id]))) - 180) < 2, "anti");
  const e = G("ethene"); const ce = generateCoords(e); const cc = e.atoms.filter((a) => a.el === "C"); for (const c0 of cc) { const hs = neighbours(e, c0.id).filter((n) => e.atoms.find((a) => a.id === n.other).el === "H"); assert.ok(Math.abs(angleDeg(ce[hs[0].other], ce[c0.id], ce[hs[1].other]) - 120) < 1); }
  const y = G("ethyne"); const cy = generateCoords(y); const k = y.atoms.filter((a) => a.el === "C"); const h = (id) => neighbours(y, id).find((n) => y.atoms.find((a) => a.id === n.other).el === "H").other; assert.ok(Math.abs(angleDeg(cy[h(k[0].id)], cy[k[0].id], cy[k[1].id]) - 180) < 1);
});
test("alkene substituents are coplanar with the double bond (torsion 0 or 180 degrees) and but-2-ene is drawn trans (E)", () => {
  const g = G("but-2-ene"); const c = generateCoords(g); const cs = g.atoms.filter((a) => a.el === "C"); const dbl = g.bonds.find((b) => b.order === 2); const me = cs.filter((a) => a.id !== dbl.a && a.id !== dbl.b).map((a) => a.id); const ref = (db, m) => neighbours(g, db).find((n) => me.includes(n.other))?.other;
  const m1 = ref(dbl.a); const m2 = ref(dbl.b); const dh = dihedralDeg(c[m1], c[dbl.a], c[dbl.b], c[m2]); assert.ok(Math.abs(Math.abs(dh) - 180) < 2, `trans ${dh}`);
});
test("generation is deterministic (same graph -> identical coordinates)", () => { const g = G("3-ethylpentane"); assert.deepEqual(generateCoords(g), generateCoords(g)); });
test("generation time stays small: C20H42 (largest saturated molecule within the limit) in well under a second", () => {
  const spec = "C".repeat(20); const g = graphFromSpec(spec); const t0 = Date.now(); const c = generateCoords(g); const dt = Date.now() - t0; assert.equal(Object.keys(c).length, 62); assert.ok(dt < 1500, `took ${dt} ms`);
  const t1 = Date.now(); generateCoords(graphFromSpec("CC(C)(C)C(C)(C)C(C)(C)C(C)(C)C(C)(C)C(C)C")); assert.ok(Date.now() - t1 < 2500);
});
test("parseHeavy rejects unsupported characters (the spec parser is strict)", () => { assert.throws(() => parseHeavy("CO")); assert.throws(() => parseHeavy("C1CC")); });
test("countElement bookkeeping", () => { assert.equal(countElement(G("ethane"), "H"), 6); });
test("default view orientation: principal-axis rotation shows a zig-zag chain side-on (flat in z) and a ring face-on; it is a proper rotation", () => {
  for (const id of ["butane", "hexane", "decane", "but-2-ene", "cyclohexane", "benzene", "methylbenzene"]) {
    const g = G(id); const c = generateCoords(g); const R = principalRotation(g, c);
    const det = R[0][0] * (R[1][1] * R[2][2] - R[1][2] * R[2][1]) - R[0][1] * (R[1][0] * R[2][2] - R[1][2] * R[2][0]) + R[0][2] * (R[1][0] * R[2][1] - R[1][1] * R[2][0]);
    assert.ok(Math.abs(det - 1) < 1e-6, `${id}: right-handed rotation`);
    const C = g.atoms.filter((a) => a.el === "C").map((a) => applyRotation(R, c[a.id])); const spread = (k) => Math.max(...C.map((p) => p[k])) - Math.min(...C.map((p) => p[k]));
    assert.ok(spread(2) < 0.5, `${id}: carbon skeleton is flat towards the camera (z spread ${spread(2).toFixed(2)})`);
    if (!/cyclo|benz/.test(id)) assert.ok(spread(0) >= spread(1) - 1e-6, `${id}: longest extent runs left-right`);
  }
});

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
