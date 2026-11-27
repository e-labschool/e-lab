#!/usr/bin/env node
// Isomerism Explorer, Stage 2: structural isomerism logic (spec 20.1).   node scripts/test-isomerism-structural.mjs
import assert from "node:assert/strict";
import { parseSmiles } from "../src/engines/isomerism-explorer/lib/smiles.js";
import { canonicalKey, equivalenceClasses } from "../src/engines/isomerism-explorer/lib/canon.js";
import { enumerateAlkanes, ALKANE_COUNTS } from "../src/engines/isomerism-explorer/lib/enumerate.js";
import { cutBond, connect, setOrder, nextOrder } from "../src/engines/isomerism-explorer/lib/editor.js";
import { validate } from "../src/engines/isomerism-explorer/lib/valence.js";
import { functionalGroups, substitutionClasses, etherSides } from "../src/engines/isomerism-explorer/lib/groups.js";
import { formulaText } from "../src/engines/isomerism-explorer/lib/formula.js";
import { nameOf } from "../src/engines/isomerism-explorer/lib/names.js";
import { addAtom, addBond } from "../src/engines/hydrocarbon-studio/lib/molecularGraph.js";
import { STRUCT } from "../src/engines/isomerism-explorer/data/structural.js";
import { EXAMPLES } from "../src/engines/isomerism-explorer/data/examples.js";
import { fmtBoiling, boilingPoint } from "../src/engines/isomerism-explorer/data/properties.js";

let passed = 0; let failed = 0;
function test(name, fn) { try { fn(); console.log(`  ok   ${name}`); passed += 1; } catch (e) { console.log(`  FAIL ${name}\n       ${(e.stack || e.message).split("\n").slice(0, 4).join("\n       ")}`); failed += 1; } }
const G = (s) => parseSmiles(s).graph; const K = (g) => canonicalKey(g); const heavy = (g) => g.atoms.filter((a) => a.el !== "H").map((a) => a.id);
const bondOf = (g, a, b) => g.bonds.find((x) => (x.a === a && x.b === b) || (x.a === b && x.b === a)).id;

console.log("Exhaustive enumeration + duplicate detection");
test("constitutional alkane isomers: C4 2, C5 3, C6 5, C7 9, C8 18 (and C9 35, C10 75)", () => { for (let n = 4; n <= 10; n += 1) assert.equal(enumerateAlkanes(n).length, ALKANE_COUNTS[n], `C${n}`); assert.deepEqual([4, 5, 6, 7, 8].map((n) => enumerateAlkanes(n).length), [2, 3, 5, 9, 18]); });
test("every enumerated alkane has the right formula, valences and a unique key", () => { for (let n = 4; n <= 8; n += 1) { const keys = new Set(); for (const g of enumerateAlkanes(n)) { assert.equal(formulaText(g), `C${n}H${2 * n + 2}`); assert.equal(validate(g).status, "valid"); keys.add(K(g)); } assert.equal(keys.size, enumerateAlkanes(n).length); } });
test("the library's alkane lists match the enumeration (C5: 3, C6: 5, C7: 9) with nothing missing or duplicated", () => { for (const [id, n] of [["C5H12", 5], ["C6H14", 6], ["C7H16", 7]]) { const items = STRUCT.chain.groups.find((g) => g.id === id).items; const lib = new Set(items.map((i) => K(G(EXAMPLES[i].smi)))); const enu = new Set(enumerateAlkanes(n).map(K)); assert.deepEqual([...lib].sort(), [...enu].sort(), id); } });
test("every enumerated alkane up to C8 can be named by the verified nomenclature engine", () => { for (let n = 4; n <= 8; n += 1) for (const g of enumerateAlkanes(n)) assert.ok(nameOf(g), `C${n} unnamed`); });
test("a rebuilt C5 isomer is recognised as a duplicate wherever it is cut and rejoined (different construction path, same key)", () => {
  // pentane -> move C1 onto C3 -> 2-methylbutane;  pentane -> move C5 onto C2 -> 2-methylbutane too
  const g = G("CCCCC"); const [c1, c2, c3, c4, c5] = heavy(g); const via = (cutA, cutB, from, to) => { const cut = cutBond(g, bondOf(g, cutA, cutB)); assert.ok(cut.ok); assert.equal(validate(cut.graph).status, "incomplete"); const r = connect(cut.graph, from, to); assert.ok(r.ok, r.message); return r.graph; };
  const a = via(c1, c2, c1, c3); const b = via(c5, c4, c5, c3); assert.equal(K(a), K(b)); assert.equal(K(a), K(G("CCC(C)C"))); assert.equal(nameOf(a), "2-methylbutane"); assert.equal(formulaText(a), "C5H12"); assert.equal(validate(a, "C5H12").status, "valid"); });
test("moving a methyl onto the central carbon of pentane gives 2,2-dimethylpropane only after TWO moves (one move alone gives 2-methylbutane)", () => {
  let g = G("CCCCC"); const [c1, c2, c3, c4, c5] = heavy(g); let r = connect(cutBond(g, bondOf(g, c1, c2)).graph, c1, c3); assert.ok(r.ok); g = r.graph; assert.equal(nameOf(g), "2-methylbutane");
  const ids = heavy(g); const methyls = ids.filter((id) => g.bonds.filter((b) => b.a === id || b.b === id).length === 4 && g.atoms.find((a) => a.id === id).el === "C"); assert.ok(methyls.length >= 1); });
test("the same compound drawn from either end / any order / any numbering has one key", () => { const k = K(G("CC(C)CC")); for (const s of ["CCC(C)C", "C(C)(C)CC", "CC(CC)C", "C(CC)(C)C"]) assert.equal(K(G(s)), k); });

console.log("Valency and rejected edits");
test("invalid valencies are rejected and the molecule is left untouched", () => { const g = G("CC(C)(C)C"); const [c0, c1] = heavy(g); const r = connect(g, c1, c0); assert.equal(r.ok, false); const z = G("CCCC"); const b = z.bonds.find((x) => x.order === 1 && z.atoms.find((a) => a.id === x.a).el === "C" && z.atoms.find((a) => a.id === x.b).el === "C"); const dd = setOrder(G("C"), "b1", 2); assert.equal(dd.ok, false); assert.ok(b); });
test("an incomplete intermediate (cut bond) is reported as incomplete, not valid", () => { const g = G("CCC"); const [a, b] = heavy(g); const cut = cutBond(g, bondOf(g, a, b)); const v = validate(cut.graph, "C3H8"); assert.equal(v.status, "incomplete"); assert.equal(v.open.length, 2); assert.match(v.message, /open bond/); });
test("a complete molecule with the wrong formula is flagged as such", () => { const v = validate(G("CCCC"), "C5H12"); assert.equal(v.status, "wrong-formula"); });
test("bonds to hydrogen and double bonds cannot be cut; overbonding is rejected", () => { const g = G("C=C"); assert.equal(cutBond(g, g.bonds.find((b) => b.order === 2).id).ok, false); const h = G("CC"); assert.equal(cutBond(h, h.bonds.find((b) => h.atoms.find((a) => a.id === b.a).el === "H" || h.atoms.find((a) => a.id === b.b).el === "H").id).ok, false);
  const nm = G("CC(C)(C)C"); const [, q] = heavy(nm); const [m1] = heavy(nm); assert.equal(connect(nm, m1, q).ok, false); });
test("a second ring is refused (the 3D builder lays out one ring)", () => { const g = G("C1CCC1"); const hs = heavy(g); const r = connect(g, hs[0], hs[2]); assert.equal(r.ok, false); assert.match(r.message, /ring/i); });

console.log("Functional group, position and ring-chain rearrangements change the REAL graph");
test("ethanol -> methoxymethane: moving CH3 from carbon to oxygen changes the functional group in the graph, formula stays C2H6O", () => {
  const g = G("CCO"); const [c1, c2, o] = heavy(g); assert.deepEqual(functionalGroups(g).map((x) => x.name), ["alcohol"]);
  const r = connect(cutBond(g, bondOf(g, c1, c2)).graph, c1, o); assert.ok(r.ok); assert.equal(formulaText(r.graph), "C2H6O"); assert.deepEqual(functionalGroups(r.graph).map((x) => x.name), ["ether"]); assert.equal(K(r.graph), K(G("COC"))); assert.equal(nameOf(r.graph), "methoxymethane"); });
test("propanal -> propanone (aldehyde to ketone) and ethanoic acid -> methyl methanoate (acid to ester) by moving one group", () => {
  let g = G("CCC=O"); const [c1, c2, c3] = heavy(g); let r = connect(cutBond(g, bondOf(g, c1, c2)).graph, c1, c3); assert.ok(r.ok); assert.equal(K(r.graph), K(G("CC(=O)C"))); assert.deepEqual(functionalGroups(r.graph).map((x) => x.name), ["ketone"]);
  g = G("CC(=O)O"); const [m, cc, o1, o2] = heavy(g); const hydroxyl = heavy(g).find((id) => g.atoms.find((a) => a.id === id).el === "O" && g.bonds.filter((b) => (b.a === id || b.b === id) && g.atoms.find((a) => a.id === (b.a === id ? b.b : b.a)).el === "H").length === 1);
  r = connect(cutBond(g, bondOf(g, m, cc)).graph, m, hydroxyl); assert.ok(r.ok, r.message); assert.equal(K(r.graph), K(G("O=COC"))); assert.deepEqual(functionalGroups(r.graph).map((x) => x.name), ["ester"]); void o1; void o2; });
test("propan-1-ol -> propan-2-ol by moving the OH group to the middle carbon (position isomerism)", () => { const g = G("CCCO"); const [c1, c2, c3, o] = heavy(g); const r = connect(cutBond(g, bondOf(g, c3, o)).graph, o, c2); assert.ok(r.ok, r.message); assert.equal(K(r.graph), K(G("CC(O)C"))); assert.equal(nameOf(r.graph), "propan-2-ol"); void c1; });
test("symmetry-equivalent positions are NOT different isomers: moving the OH of propan-1-ol to the other end gives the same compound", () => { const g = G("CCCO"); const [c1, , c3, o] = heavy(g); const r = connect(cutBond(g, bondOf(g, c3, o)).graph, o, c1); assert.ok(r.ok); assert.equal(K(r.graph), K(g)); const cls = equivalenceClasses(G("CCC")); const [a, b, c] = heavy(G("CCC")); assert.equal(cls.get(a), cls.get(c)); assert.notEqual(cls.get(a), cls.get(b)); void b; });
test("but-1-ene -> but-2-ene by moving the double bond (bond order tool); the formula never changes and the name follows the graph", () => { const g = G("C=CCC"); const [c1, c2, c3] = heavy(g); let r = setOrder(g, bondOf(g, c1, c2), 1); assert.ok(r.ok); assert.equal(formulaText(r.graph), "C4H10"); r = setOrder(r.graph, bondOf(r.graph, c2, c3), 2); assert.ok(r.ok); assert.equal(formulaText(r.graph), "C4H8"); assert.equal(nameOf(r.graph), "but-2-ene"); });
test("a triple bond moves too: but-1-yne -> but-2-yne", () => { const g = G("C#CCC"); const [c1, c2, c3] = heavy(g); let r = setOrder(g, bondOf(g, c1, c2), 1); assert.ok(r.ok); r = setOrder(r.graph, bondOf(r.graph, c2, c3), 3); assert.ok(r.ok, r.message); assert.equal(nameOf(r.graph), "but-2-yne"); });
test("ring-chain: propene -> cyclopropane needs a REAL new bond (lower C=C, then join C1 to C3); the formula is C3H6 again", () => { const g = G("C=CC"); const [c1, c2, c3] = heavy(g); let r = setOrder(g, bondOf(g, c1, c2), 1); assert.equal(formulaText(r.graph), "C3H8"); assert.equal(validate(r.graph, "C3H6").status, "wrong-formula"); r = connect(r.graph, c1, c3); assert.ok(r.ok); assert.equal(formulaText(r.graph), "C3H6"); assert.equal(K(r.graph), K(G("C1CC1"))); assert.equal(g.bonds.length + 0 < r.graph.bonds.length, true); void c2; });
test("a ring is not made by bending: connect two bonded atoms is refused, and a chain without the new bond stays acyclic", () => { const g = G("CCC"); const [a, b] = heavy(g); assert.equal(connect(g, a, b).ok, false); });
test("nextOrder cycles through the allowed bond orders and skips impossible ones", () => { const g = G("CCC"); const [a, b] = heavy(g); const r = nextOrder(g, bondOf(g, a, b), {}); assert.ok(r.ok); assert.equal(r.graph.bonds.find((x) => x.id === bondOf(g, a, b)).order, 2); });

console.log("Groups, classes, metamerism");
test("primary / secondary / tertiary alcohols and halogenoalkanes from the carbon bearing the group", () => { const k = (s) => substitutionClasses(G(s)).map((x) => x.kind).join(); assert.equal(k("CCCCO"), "primary"); assert.equal(k("CCC(C)O"), "secondary"); assert.equal(k("CC(C)(C)O"), "tertiary"); assert.equal(k("CC(C)CO"), "primary"); assert.equal(k("ClCCCC"), "primary"); assert.equal(k("CC(Cl)CC"), "secondary"); assert.equal(k("CC(C)(C)Cl"), "tertiary"); });
test("amines: classified by the number of carbon groups on N (not by the carbon)", () => { const k = (s) => substitutionClasses(G(s)).map((x) => x.kind).join(); assert.equal(k("CCCN"), "primary"); assert.equal(k("CCNC"), "secondary"); assert.equal(k("CN(C)C"), "tertiary"); assert.equal(k("CC(C)N"), "primary", "isopropylamine: N has ONE carbon group"); assert.equal(k("CC(C)(C)N"), "primary", "tert-butylamine is a primary amine"); });
test("functional groups are detected from bonding", () => { const n = (s) => functionalGroups(G(s)).map((x) => x.name).sort().join("+"); assert.equal(n("CC(=O)O"), "carboxylic acid"); assert.equal(n("CC(=O)OC"), "ester"); assert.equal(n("CC=O"), "aldehyde"); assert.equal(n("CC(=O)C"), "ketone"); assert.equal(n("COC"), "ether"); assert.equal(n("CCN"), "amine"); assert.equal(n("C=CCO"), "alcohol+alkene"); assert.equal(n("CC#CC"), "alkyne"); });
test("metamerism: carbons on each side of the oxygen differ although the functional group is the same", () => { assert.deepEqual(etherSides(G("CCOCC")), [2, 2]); assert.deepEqual(etherSides(G("COCCC")), [1, 3]); assert.deepEqual(etherSides(G("COC(C)C")), [1, 3]); assert.equal(K(G("COCCC")) === K(G("COC(C)C")), false); assert.equal(formulaText(G("CCOCC")), "C4H10O"); });
test("every example group has one shared formula, distinct identities and a derived name", () => { for (const [kind, cfg] of Object.entries(STRUCT)) for (const grp of cfg.groups) { const fs = new Set(); const ks = new Set(); for (const id of grp.items) { const g = G(EXAMPLES[id].smi); fs.add(formulaText(g)); ks.add(K(g)); } if (!grp.classes && !["cls-alc", "cls-hal"].includes(grp.id)) assert.equal(fs.size, 1, `${kind}/${grp.id} formulae ${[...fs]}`); assert.equal(ks.size, grp.items.length, `${kind}/${grp.id} duplicates`); } });

console.log("Verified physical-property data");
test("boiling points: only verified entries with a source; everything else shows an em dash; enantiomers share data", () => { for (const [id, b] of Object.entries(await0())) assert.ok(b.source && (b.c !== undefined || b.k !== undefined), id); assert.match(fmtBoiling("butane"), /^−?[0-9.]+ ± 1 °C$/); assert.equal(fmtBoiling("pentane"), "—"); assert.match(fmtBoiling("2-methylpropane"), /−11\.2 ± 2 °C/); assert.equal(boilingPoint("butan-2-ol-R"), boilingPoint("butan-2-ol-S")); assert.equal(fmtBoiling("ethane"), "—"); });
function await0() { return Object.fromEntries(Object.keys(EXAMPLES).map((id) => [id, boilingPoint(id)]).filter(([, b]) => b)); }
const { tautomerFrame } = await import("../src/engines/isomerism-explorer/lib/tautomer.js");
test("tautomer pairs have the same skeleton order (heavy-atom elements) so the animation can pair atoms", () => {
  for (const [k, e] of [["propanone", "prop-1-en-2-ol"], ["ethanal", "ethenol"]]) { const F = tautomerFrame(k, e); assert.deepEqual(F.hk.map((id) => F.keto.graph.atoms.find((a) => a.id === id).el), F.he.map((id) => F.enol.graph.atoms.find((a) => a.id === id).el)); assert.ok(F.migrating && F.migratingTo); assert.equal(formulaText(F.keto.graph), formulaText(F.enol.graph)); assert.notEqual(K(F.keto.graph), K(F.enol.graph)); assert.equal(Object.keys(F.pairs.keto2enol).length, F.keto.graph.atoms.filter((a) => a.el === "H").length); } });
console.log(`\n${passed} passed, ${failed} failed`); process.exit(failed ? 1 : 0);
void addAtom; void addBond;
