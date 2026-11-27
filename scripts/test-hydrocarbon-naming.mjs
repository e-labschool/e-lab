#!/usr/bin/env node
// Hydrocarbon Studio: nomenclature + challenge-validator tests (spec sections 61, 45-49).
//   node scripts/test-hydrocarbon-naming.mjs
import assert from "node:assert/strict";
import { LIBRARY, libraryGraph } from "../src/engines/hydrocarbon-studio/data/hydrocarbonLibrary.js";
import { graphFromSpec } from "../src/engines/hydrocarbon-studio/lib/smiles.js";
import { nameMolecule, acceptedNames } from "../src/engines/hydrocarbon-studio/lib/nomenclatureEngine.js";
import { shuffled, addAtom, addBond, emptyGraph } from "../src/engines/hydrocarbon-studio/lib/molecularGraph.js";
import { fillHydrogens } from "../src/engines/hydrocarbon-studio/lib/hydrogenCalculator.js";
import { analyse } from "../src/engines/hydrocarbon-studio/lib/analysis.js";
import { checkName, checkConstruction, normaliseAnswer, nameHints, buildHints, parseName } from "../src/engines/hydrocarbon-studio/lib/challengeValidator.js";
import { LEVELS, challengeItems } from "../src/engines/hydrocarbon-studio/data/challengeBank.js";
import { NAMING_UNAVAILABLE } from "../src/engines/hydrocarbon-studio/data/verifiedMolecularNames.js";

let passed = 0; let failed = 0;
function test(name, fn) { try { fn(); console.log(`  ok   ${name}`); passed += 1; } catch (e) { console.log(`  FAIL ${name}\n       ${(e.stack || e.message).split("\n").slice(0, 4).join("\n       ")}`); failed += 1; } }
const N = (spec) => nameMolecule(graphFromSpec(spec)); const NM = (spec) => { const r = N(spec); assert.ok(r.supported, `${spec}: ${r.reason}`); return r.name; };

console.log("Library round trip: every molecule names back to its own library name, in any atom order");
for (const m of LIBRARY) test(`${m.name}`, () => {
  const g = libraryGraph(m.id); const r = nameMolecule(g); assert.ok(r.supported, r.reason); assert.equal(r.display, m.name, "engine name");
  for (let s = 1; s <= 12; s += 1) assert.equal(nameMolecule(shuffled(g, s)).name, r.name, `shuffle ${s}`);
  assert.equal(analyse(g).identity.display, m.name);
});

console.log("\nSection 61 molecules: chain, numbering, substituents, prefixes, multiple-bond locants");
const SPEC61 = { butane: "butane", "2-methylpropane": "2-methylpropane", "2-methylbutane": "2-methylbutane", "2,2-dimethylpropane": "2,2-dimethylpropane", "3-methylpentane": "3-methylpentane", "2,2-dimethylbutane": "2,2-dimethylbutane", "2,3-dimethylbutane": "2,3-dimethylbutane", "3-ethylpentane": "3-ethylpentane", "but-1-ene": "but-1-ene", "but-2-ene": "but-2-ene", "3-methylbut-1-ene": "3-methylbut-1-ene", "but-1-yne": "but-1-yne", "but-2-yne": "but-2-yne", cyclohexane: "cyclohexane", methylcyclohexane: "methylcyclohexane", methylbenzene: "methylbenzene", "1,2-dimethylbenzene": "1,2-dimethylbenzene", "1,3-dimethylbenzene": "1,3-dimethylbenzene", "1,4-dimethylbenzene": "1,4-dimethylbenzene" };
for (const [id, want] of Object.entries(SPEC61)) test(`${want}`, () => { const r = nameMolecule(libraryGraph(id)); assert.equal(r.name, want); assert.ok(r.parent.length >= 1); });
test("parent chain: 2-methylbutane has a 4-carbon parent (not 5), methyl on C2; 3-methylpentane 5-carbon parent, methyl on C3; 2,2-dimethylbutane 4 + two methyls on C2", () => {
  let r = nameMolecule(libraryGraph("2-methylbutane")); assert.equal(r.parent.length, 4); assert.deepEqual(r.substituents.map((s) => [s.name, s.locant]), [["methyl", 2]]);
  r = nameMolecule(libraryGraph("3-methylpentane")); assert.equal(r.parent.length, 5); assert.deepEqual(r.substituents.map((s) => [s.name, s.locant]), [["methyl", 3]]);
  r = nameMolecule(libraryGraph("2,2-dimethylbutane")); assert.equal(r.parent.length, 4); assert.deepEqual(r.substituents.map((s) => s.locant), [2, 2]);
  r = nameMolecule(libraryGraph("3-ethylpentane")); assert.equal(r.parent.length, 5); assert.deepEqual(r.substituents.map((s) => [s.name, s.locant]), [["ethyl", 3]]);
});
test("naming guide data: numbering explains why (lowest locants, not the sum), parent chain atoms are ordered C1..Cn, substituents carry their atoms", () => {
  const r = nameMolecule(libraryGraph("2-methylbutane")); assert.equal(r.numbering.decidedBy, "substituent-locants"); assert.deepEqual(r.numbering.chosenLocants, [2]); assert.deepEqual(r.numbering.alternative.subLocants, [3]);
  assert.equal(r.parent.atoms.length, 4); assert.equal(r.numberOf.get(r.parent.atoms[0]), 1); assert.equal(r.substituents[0].atoms.length, 1);
  assert.match(r.steps.find((s) => s.id === "numbering").text, /first point of difference/); assert.equal(r.steps.length, 5);
  assert.equal(nameMolecule(libraryGraph("pentane")).numbering.decidedBy, "symmetric");
});
test("multiple bonds: the chain must CONTAIN the double bond; the double bond gets the lowest locant before substituents", () => {
  assert.equal(nameMolecule(libraryGraph("3-methylbut-1-ene")).multi.locant, 1);
  assert.equal(NM("CC(C)C=C"), "3-methylbut-1-ene"); // numbered from the double-bond end, not the nearest branch (which would give 2-methylbut-3-ene)
  assert.equal(NM("C=C(CC)CC"), "2-ethylbut-1-ene"); // longest chain that contains C=C is 4 carbons, even though a 5-carbon chain exists
  assert.equal(NM("CC(C)C=CC(C)C"), "2,5-dimethylhex-3-ene"); assert.equal(NM("CC=CC(C)C"), "4-methylpent-2-ene"); assert.equal(NM("C#CC(C)(C)C"), "3,3-dimethylbut-1-yne"); assert.equal(NM("CC(C)C#CC"), "4-methylpent-2-yne");
  assert.equal(NM("CC=C(C)C"), "2-methylbut-2-ene"); assert.equal(NM("C=C(C)CC"), "2-methylbut-1-ene"); assert.equal(NM("C=CCC(C)C"), "4-methylpent-1-ene");
});
test("locant comparison is at the first point of difference, not the sum", () => { assert.equal(NM("CC(C)CC(C)(C)C"), "2,2,4-trimethylpentane"); assert.equal(NM("CC(C)C(C)C(C)C"), "2,3,4-trimethylpentane"); assert.equal(NM("CC(C)(C)CC(C)(C)C"), "2,2,4,4-tetramethylpentane"); });
test("alphabetical order and tie-breaking: ethyl before methyl; the first-cited substituent gets the lower locant on a tie", () => {
  assert.equal(NM("CCC(C)C(C)CC".replace("CCC(C)C(C)CC", "CCC(CC)C(C)CC")), "3-ethyl-4-methylhexane"); assert.equal(NM("CC(C)C(CCC)CC"), "3-ethyl-2-methylhexane"); assert.equal(NM("CCC(CC)(C)C(C)C"), "3-ethyl-2,3-dimethylpentane"); assert.equal(NM("CCCC(C)(CC)CC"), "3-ethyl-3-methylhexane");
});
test("multiplicative prefixes di / tri / tetra, commas between locants and hyphens between locants and words", () => { assert.equal(NM("CC(C)(C)C(C)C"), "2,2,3-trimethylbutane"); assert.equal(NM("CC(C)(C)C(C)(C)C"), "2,2,3,3-tetramethylbutane"); assert.ok(/^\d(,\d)*-di/.test(NM("CC(C)(C)CC"))); });
test("longest-chain ties: the chain with more substituents wins (3-ethyl-2-methylhexane family) and all equal choices give one name", () => { assert.equal(NM("CCC(C(C)C)CCC"), "3-ethyl-2-methylhexane"); assert.equal(NM("CCCCC(CC)CCC"), "4-ethyloctane"); });
test("all nine heptane isomers and all five hexane isomers get their textbook names", () => {
  const hept = { CCCCCCC: "heptane", "CC(C)CCCC": "2-methylhexane", "CCC(C)CCC": "3-methylhexane", "CC(C)(C)CCC": "2,2-dimethylpentane", "CC(C)C(C)CC": "2,3-dimethylpentane", "CC(C)CC(C)C": "2,4-dimethylpentane", "CCC(C)(C)CC": "3,3-dimethylpentane", "CCC(CC)CC": "3-ethylpentane", "CC(C)(C)C(C)C": "2,2,3-trimethylbutane" };
  for (const [s, n] of Object.entries(hept)) assert.equal(NM(s), n);
  assert.equal(new Set(Object.keys(hept).map((s) => analyse(graphFromSpec(s)).key)).size, 9);
});
test("alkenes C5H10 and alkynes C5H8 isomers", () => {
  assert.deepEqual(["C=CCCC", "CC=CCC", "C=C(C)CC", "C=CC(C)C", "CC=C(C)C"].map(NM), ["pent-1-ene", "pent-2-ene", "2-methylbut-1-ene", "3-methylbut-1-ene", "2-methylbut-2-ene"]);
  assert.deepEqual(["C#CCCC", "CC#CCC", "C#CC(C)C"].map(NM), ["pent-1-yne", "pent-2-yne", "3-methylbut-1-yne"]);
});
test("locants of parents with 2-3 carbons are omitted only where unambiguous (ethene, propene, 2-methylpropene); the explicit forms are also offered", () => {
  assert.equal(NM("C=C"), "ethene"); assert.equal(NM("C=CC"), "propene"); assert.equal(nameMolecule(libraryGraph("propene")).nameExplicit, "prop-1-ene"); assert.equal(NM("C=C(C)C"), "2-methylpropene"); assert.equal(nameMolecule(libraryGraph("2-methylpropene")).nameExplicit, "2-methylprop-1-ene"); assert.equal(NM("C#CC"), "propyne");
  assert.deepEqual(acceptedNames(nameMolecule(libraryGraph("but-1-ene"))).map((x) => x.name), ["but-1-ene", "1-butene"]);
});
test("rings: ring is the parent; locant omitted for ONE substituent; lowest locants and alphabetical tie-break for several", () => {
  assert.equal(NM("CC1CCCC1"), "methylcyclopentane"); assert.equal(NM("CC1CCC(C)CC1"), "1,4-dimethylcyclohexane"); assert.equal(NM("CC1(C)CCCCC1"), "1,1-dimethylcyclohexane"); assert.equal(NM("CCC1CCCC(C)C1"), "1-ethyl-3-methylcyclohexane"); assert.equal(NM("CC1CC1"), "methylcyclopropane"); assert.equal(NM("CCCC1CCCCC1"), "propylcyclohexane");
  assert.equal(NM("CC1CCCCC1C"), "1,2-dimethylcyclohexane"); assert.equal(NM("CCc1ccccc1C"), "1-ethyl-2-methylbenzene"); assert.equal(NM("Cc1cc(C)cc(C)c1"), "1,3,5-trimethylbenzene"); assert.equal(NM("CCCCCCc1ccccc1"), "hexylbenzene");
});
test("branched substituents get systematic names with locants in parentheses (1-methylethyl, 2-methylpropyl, 1,1-dimethylethyl)", () => {
  assert.equal(NM("CC(C)c1ccccc1"), "(1-methylethyl)benzene"); assert.equal(NM("CC(C)CC1CCCC1"), "(2-methylpropyl)cyclopentane"); assert.equal(NM("CC(C)(C)C1CCCCC1"), "(1,1-dimethylethyl)cyclohexane");
  assert.equal(NM("CCCC(C(C)C)CCC"), "4-(1-methylethyl)heptane");
});
test("long chains (11-20 carbons) use the correct roots", () => { assert.equal(NM("C".repeat(12)), "dodecane"); assert.equal(NM("C".repeat(20)), "icosane"); assert.equal(NM("C".repeat(11)), "undecane"); });

console.log("\nUnsupported structures are never given a made-up name");
const UNSUP = { "buta-1,3-diene": "C=CC=C", "allene": "C=C=C", "cyclohexene": "C1=CCCCC1", "vinylcyclohexane": "C=CC1CCCCC1", "a naphthalene-like fused ring": "c1ccc2ccccc2c1", "bicyclobutane": "C1CC2C1C2", "styrene": "C=Cc1ccccc1", "a bis-substituent with a double bond in a branch (diene)": "C=CC(C)C=C" };
for (const [what, spec] of Object.entries(UNSUP)) test(`${what} -> automatic naming not available`, () => {
  let g; try { g = graphFromSpec(spec); } catch { return; } const r = nameMolecule(g); const a = analyse(g);
  if (a.validation.complete) { assert.equal(r.supported, false, `${what} should be unsupported`); assert.equal(a.identity.status, "unsupported"); assert.equal(a.identity.name, null); assert.equal(a.identity.message, NAMING_UNAVAILABLE); }
});
test("the exact unsupported message is used", () => { assert.equal(NAMING_UNAVAILABLE, "Valid construction — automatic naming is not available for this structure yet."); assert.equal(analyse(graphFromSpec("C=CC=C")).identity.message, NAMING_UNAVAILABLE); });
test("incomplete / disconnected structures are not named at all", () => { const bare = addAtom(emptyGraph(), "C").graph; assert.equal(nameMolecule(bare).supported, false); assert.equal(analyse(bare).identity.name, null); const two = fillHydrogens(addAtom(addAtom(emptyGraph(), "C").graph, "C").graph).graph; assert.equal(analyse(two).identity.name, null); });

console.log("\nNaming Challenge: Structure -> Name");
test("harmless differences are accepted: capitals, spaces, en/em dash, minus sign", () => { const g = libraryGraph("3-methylpentane"); for (const a of ["3-methylpentane", " 3-Methylpentane ", "3–methylpentane", "3—Methylpentane", "3−methylpentane", "3 - methyl pentane"]) assert.equal(checkName(a, g).correct, true, a); assert.equal(normaliseAnswer("A–B "), "a-b"); });
test("wrong locants / parents / suffixes are NOT accepted", () => {
  const g = libraryGraph("2-methylbutane"); for (const a of ["3-methylbutane", "2-methylpentane", "pentane", "2-methylbut-1-ene", "2,2-dimethylbutane", "methylbutane", "2-ethylbutane", "butane", "isopentane", ""]) assert.equal(checkName(a, g).correct, false, a);
  const h = libraryGraph("but-2-ene"); for (const a of ["but-1-ene", "but-3-ene", "butene", "butane", "but-2-yne"]) assert.equal(checkName(a, h).correct, false, a);
});
test("feedback is specific (spec examples)", () => {
  assert.match(checkName("3-methylbutane", libraryGraph("2-methylbutane")).feedback, /methyl substituent should receive locant 2 rather than 3/);
  assert.match(checkName("pentane", libraryGraph("2-methylbutane")).feedback, /correct number of carbon atoms.*longest eligible parent chain/);
  assert.match(checkName("but-2-yne", libraryGraph("but-1-yne")).feedback, /triple bond begins at carbon 1.*-1-yne/);
  assert.match(checkName("2methylbutane", libraryGraph("2-methylbutane")).feedback, /punctuation/);
  assert.match(checkName("2-methylbutane", libraryGraph("2-methylbutane")).feedback, /Correct/);
  assert.match(checkName("methylcyclohexane", libraryGraph("cyclohexane")).feedback, /no substituents|substituent/i);
  assert.match(checkName("hexane", libraryGraph("cyclohexane")).feedback, /ring/i);
  assert.match(checkName("2,2-dimethylbutane", libraryGraph("2,3-dimethylbutane")).feedback, /locants/);
  assert.match(checkName("2-methylbutane", libraryGraph("2,2-dimethylbutane")).feedback, /number of methyl groups is wrong/);
  assert.match(checkName("isopentane", libraryGraph("2-methylbutane")).feedback, /common \(trivial\) name/);
});
test("valid alternative forms are accepted with a note that distinguishes them from the taught name (1-butene, prop-1-ene)", () => {
  const a = checkName("1-butene", libraryGraph("but-1-ene")); assert.equal(a.correct, true); assert.match(a.note, /older/); const b = checkName("prop-1-ene", libraryGraph("propene")); assert.equal(b.correct, true); assert.match(b.note, /fully locanted/); assert.equal(checkName("propene", libraryGraph("propene")).note, null);
});
test("parseName reads substituents, multipliers, ring prefixes and suffix locants", () => {
  const p = parseName("2,2-Dimethylbut-1-ene"); assert.equal(p.parent.root, "but"); assert.equal(p.parent.loc, 1); assert.equal(p.parent.suffix, "ene"); assert.deepEqual(p.subs[0], { locants: [2, 2], name: "methyl", count: 2, mult: "di" });
  assert.equal(parseName("cyclohexane").parent.cyclo, true); assert.equal(parseName("1,2-dimethylbenzene").parent.benzene, true); assert.equal(parseName("gibberish"), null);
});
test("every challenge item has a verified, buildable answer; level contents match the spec", () => {
  assert.equal(LEVELS.length, 4); assert.deepEqual(LEVELS[0].ids, ["methane", "ethane", "propane", "butane", "pentane", "ethene", "ethyne"]); assert.deepEqual(LEVELS[1].ids, ["2-methylpropane", "2-methylbutane", "but-1-ene", "but-2-ene", "pent-2-yne"]);
  assert.deepEqual(LEVELS[2].ids, ["3-methylpentane", "2,2-dimethylbutane", "2,3-dimethylbutane", "3-ethylpentane", "3-methylbut-1-ene"]); assert.ok(["cyclopentane", "cyclohexane", "methylcyclohexane", "methylbenzene", "ethylbenzene", "1,2-dimethylbenzene", "1,3-dimethylbenzene", "1,4-dimethylbenzene"].every((x) => LEVELS[3].ids.includes(x)));
  for (const l of LEVELS) for (const it of challengeItems(l.id)) { const g = libraryGraph(it.id); assert.equal(checkName(it.name, g).correct, true, it.id); assert.equal(analyse(g).identity.display, it.name); }
});
test("hints are progressive: 4 levels, the first never contains the full name, the last asks the UI to highlight", () => {
  for (const it of challengeItems(3)) { const g = libraryGraph(it.id); const h = nameHints(g); assert.equal(h.length, 4); assert.deepEqual(h.map((x) => x.level), [1, 2, 3, 4]); assert.ok(!h[0].text.toLowerCase().includes(it.name.toLowerCase())); assert.ok(!h[1].text.toLowerCase().includes(it.name.toLowerCase())); assert.ok(h[3].reveal?.parent); }
  assert.equal(buildHints(libraryGraph("pent-2-yne")).length, 4);
});

console.log("\nNaming Challenge: Name -> Structure compares connectivity, not formula");
test("butane vs 2-methylpropane: same formula, different structure -> specific feedback", () => {
  const target = libraryGraph("2-methylpropane"); const r = checkConstruction(libraryGraph("butane"), target, "2-methylpropane"); assert.equal(r.correct, false); assert.match(r.feedback, /molecular formula is correct, but the carbon skeleton does not match 2-methylpropane/);
  const r2 = checkConstruction(libraryGraph("2-methylpropane"), libraryGraph("butane"), "butane"); assert.equal(r2.correct, false); assert.match(r2.feedback, /molecular formula is correct, but the carbon skeleton does not match butane/);
});
test("a correct construction in a DIFFERENT atom order is accepted; formula-only matches are not", () => {
  for (const id of ["2-methylbutane", "cyclohexane", "1,3-dimethylbenzene", "but-2-yne"]) { const t = libraryGraph(id); assert.equal(checkConstruction(shuffled(t, 4), t, id).correct, true, id); }
  assert.equal(checkConstruction(libraryGraph("pent-1-ene"), libraryGraph("pent-2-ene"), "pent-2-ene").correct, false); assert.equal(checkConstruction(libraryGraph("1,2-dimethylbenzene"), libraryGraph("1,4-dimethylbenzene"), "1,4-dimethylbenzene").correct, false);
  assert.equal(checkConstruction(libraryGraph("cyclohexane"), libraryGraph("hex-1-ene"), "hex-1-ene").correct, false);
});
test("incomplete / empty / wrong-size constructions get specific feedback", () => {
  const t = libraryGraph("pentane"); assert.match(checkConstruction(emptyGraph(), t, "pentane").feedback, /Build a molecule first/); assert.match(checkConstruction(addAtom(emptyGraph(), "C").graph, t, "pentane").feedback, /not complete yet/);
  assert.match(checkConstruction(libraryGraph("propane"), t, "pentane").feedback, /3 carbon atoms, but pentane needs 5/); assert.match(checkConstruction(libraryGraph("pentane"), libraryGraph("cyclopentane"), "cyclopentane").feedback, /contains a ring/);
  assert.match(checkConstruction(libraryGraph("butane"), libraryGraph("but-1-ene"), "but-1-ene").feedback, /double bond/);
});
test("the formula alone is never enough: all C4H10 / C6H12 / C6H14 pairs are distinguished", () => {
  const pairs = [["butane", "2-methylpropane"], ["hexane", "2-methylpentane"], ["2-methylpentane", "3-methylpentane"], ["2,2-dimethylbutane", "2,3-dimethylbutane"], ["cyclohexane", "hex-1-ene"], ["methylcyclopentane", "cyclohexane"]];
  for (const [a, b] of pairs) assert.equal(checkConstruction(libraryGraph(a), libraryGraph(b), b).correct, false, `${a} vs ${b}`);
});

void addBond;
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
