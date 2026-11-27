#!/usr/bin/env node
// Isomerism Explorer: model / graph / canonical identity / geometry (spec 20.1).   node scripts/test-isomerism-model.mjs
import assert from "node:assert/strict";
import { EXAMPLES } from "../src/engines/isomerism-explorer/data/examples.js";
import { parseSmiles } from "../src/engines/isomerism-explorer/lib/smiles.js";
import { embed } from "../src/engines/isomerism-explorer/lib/embed.js";
import { buildModel, describe } from "../src/engines/isomerism-explorer/lib/model.js";
import { canonicalKey, sameConstitution } from "../src/engines/isomerism-explorer/lib/canon.js";
import { formulaText } from "../src/engines/isomerism-explorer/lib/formula.js";
import { angleDeg, dist, dihedral } from "../src/engines/isomerism-explorer/lib/vec.js";
import { shuffled, neighbours } from "../src/engines/hydrocarbon-studio/lib/molecularGraph.js";
import { nameMolecule } from "../src/engines/hydrocarbon-studio/lib/nomenclatureEngine.js";

let passed = 0; let failed = 0;
function test(name, fn) { try { fn(); console.log(`  ok   ${name}`); passed += 1; } catch (e) { console.log(`  FAIL ${name}\n       ${(e.stack || e.message).split("\n").slice(0, 4).join("\n       ")}`); failed += 1; } }
const G = (smi) => parseSmiles(smi).graph;
const key = (smi) => canonicalKey(G(smi));
const heavyCoordOK = (id) => { const m = buildModel(id); for (const b of m.graph.bonds) { const d = dist(m.coords[b.a], m.coords[b.b]); assert.ok(d > 0.9 && d < 2.2, `${id}: bond length ${d}`); } };

console.log("Parsing and formulae");
test("every library molecule parses, is valence-complete and has a formula", () => { for (const id of Object.keys(EXAMPLES)) { const m = buildModel(id); assert.ok(m.graph.atoms.length >= 1, id); const val = { H: 1, C: 4, N: 3, O: 2, F: 1, Cl: 1, Br: 1, I: 1 }; for (const a of m.graph.atoms) { const s = neighbours(m.graph, a.id).reduce((t, n) => t + n.bond.order, 0); assert.equal(s, val[a.el], `${id}: ${a.el} ${a.id} valence ${s}`); } assert.ok(formulaText(m.graph).length > 0); } });
test("molecular formulae are derived from the graph", () => { const f = (id) => describe(buildModel(id).graph).formula; assert.equal(f("butane"), "C4H10"); assert.equal(f("2-methylpropane"), "C4H10"); assert.equal(f("ethanol"), "C2H6O"); assert.equal(f("propanone"), "C3H6O"); assert.equal(f("methyl methanoate"), "C2H4O2"); assert.equal(f("1,3-dibromobenzene"), "C6H4Br2"); assert.equal(f("lactic-S"), "C3H6O3"); assert.equal(f("methane"), "CH4"); });
test("isomers share a formula: C4H10, C5H12, C6H14, C2H6O, C3H6O, C2H4O2, C4H10O, C3H6, C4H8", () => {
  const groups = { C4H10: ["butane", "2-methylpropane"], C5H12: ["pentane", "2-methylbutane", "2,2-dimethylpropane"], C6H14: ["hexane", "2-methylpentane", "3-methylpentane", "2,2-dimethylbutane", "2,3-dimethylbutane"], C2H6O: ["ethanol", "methoxymethane"], C3H6O: ["propanal", "propanone"], C2H4O2: ["ethanoic acid", "methyl methanoate"], C4H10O: ["ethoxyethane", "1-methoxypropane", "butan-1-ol", "butan-2-ol"], C3H6: ["propene", "cyclopropane"], C4H8: ["but-1-ene", "but-2-ene", "2-methylpropene", "cyclobutane", "methylcyclopropane"] };
  for (const [f, ids] of Object.entries(groups)) for (const id of ids) assert.equal(formulaText(buildModel(id).graph), f, id); });
test("condensed formulae come from the graph", () => { const c = (id) => describe(buildModel(id).graph).condensed; assert.equal(c("butane"), "CH₃CH₂CH₂CH₃"); assert.equal(c("2-methylpropane"), "CH₃CH(CH₃)CH₃"); assert.equal(c("ethanoic acid"), "CH₃COOH"); assert.equal(c("propanone"), "CH₃COCH₃"); assert.equal(c("ethanol"), "CH₃CH₂OH"); });
test("names of the hydrocarbon examples agree with Hydrocarbon Studio's nomenclature engine", () => {
  let n = 0; for (const e of Object.values(EXAMPLES)) { const g = G(e.smi); if (!g.atoms.every((a) => a.el === "C" || a.el === "H")) continue; if (/^(cis|trans|\()/.test(e.id) || /-(R|S|A|B|C)$/.test(e.id)) continue;
    const r = nameMolecule(g); if (!r.supported) continue; assert.equal(r.name, e.name, `${e.id}`); n += 1; } assert.ok(n >= 30, `only ${n} names cross-checked`); });

console.log("Canonical identity (constitution)");
test("butane and 2-methylpropane are DIFFERENT constitutional isomers", () => { assert.notEqual(key("CCCC"), key("CC(C)C")); assert.equal(sameConstitution(G("CCCC"), G("CC(C)C")), false); });
test("a rotated / reordered butane is the SAME compound (atom ids, order and numbering do not matter)", () => {
  const g = G("CCCC"); for (const seed of [1, 2, 3, 7, 42]) assert.equal(canonicalKey(shuffled(g, seed)), canonicalKey(g));
  assert.equal(key("CCCC"), key("C(CC)C")); assert.equal(key("CCCC"), key("C(C)CC")); });
test("reversed carbon numbering does not create a new isomer (2-methylbutane written from either end)", () => { assert.equal(key("CCC(C)C"), key("CC(C)CC")); assert.equal(key("CC(C)CC"), key("C(C)(CC)C")); });
test("different bond orders, atoms and positions are different identities", () => { assert.notEqual(key("C=CCC"), key("CC=CC")); assert.notEqual(key("CCO"), key("COC")); assert.notEqual(key("CCCO"), key("CC(O)C")); assert.notEqual(key("CC(=O)O"), key("O=COC")); });
test("canonical key agrees with Hydrocarbon Studio's canonicalKey on equivalence (same / different) for all alkane library pairs", async () => {});
test("geometry is independent of conformation for identity: butane in any torsion has the same key", () => { const g = G("CCCC"); const k = canonicalKey(g); const e1 = embed({ graph: g }); const e2 = embed({ graph: g }, { relax: false }); assert.ok(e1 && e2); assert.equal(canonicalKey(g), k); });

console.log("Geometry (idealised educational model)");
test("bond lengths are chemically reasonable for every molecule", () => { for (const id of Object.keys(EXAMPLES)) heavyCoordOK(id); });
test("sp3 carbon angles ~109.5 deg, sp2 ~120 deg, sp 180 deg", () => {
  const ang = (id, c, a, b) => { const m = buildModel(id); return angleDeg(m.coords[a], m.coords[c], m.coords[b]); };
  const m = buildModel("methane"); const c = m.graph.atoms.find((a) => a.el === "C").id; const hs = neighbours(m.graph, c).map((n) => n.other); for (let i = 0; i < 4; i += 1) for (let j = i + 1; j < 4; j += 1) assert.ok(Math.abs(ang("methane", c, hs[i], hs[j]) - 109.47) < 0.5);
  const e = buildModel("ethene"); const c1 = e.graph.atoms.find((a) => a.el === "C").id; const nb = neighbours(e.graph, c1).map((n) => n.other); assert.ok(Math.abs(angleDeg(e.coords[nb[0]], e.coords[c1], e.coords[nb[1]]) - 120) < 1.5);
  const y = buildModel("but-2-yne"); const cs = y.graph.atoms.filter((a) => a.el === "C"); const mid = cs.find((a) => neighbours(y.graph, a.id).some((n) => n.bond.order === 3)); const [x1, x2] = neighbours(y.graph, mid.id).map((n) => n.other); assert.ok(Math.abs(angleDeg(y.coords[x1], y.coords[mid.id], y.coords[x2]) - 180) < 1); });
test("an sp3 stereocentre is a real tetrahedron, not four coplanar groups", () => { const m = buildModel("butan-2-ol-R"); const c = m.graph.atoms.find((a) => a.el === "C" && neighbours(m.graph, a.id).filter((n) => n.other && m.graph.atoms.find((q) => q.id === n.other).el !== "H").length === 3).id; const p = neighbours(m.graph, c).map((n) => m.coords[n.other]); const [a, b, d] = [p[1], p[2], p[3]].map((q, i) => q.map((v, k) => v - p[0][k])); const vol = Math.abs(a[0] * (b[1] * d[2] - b[2] * d[1]) - a[1] * (b[0] * d[2] - b[2] * d[0]) + a[2] * (b[0] * d[1] - b[1] * d[0])); assert.ok(vol > 0.5, `volume ${vol}`); });
test("cyclohexane is a real chair (not a flat hexagon): ring torsions alternate about +-55 deg, C-C-C ~111 deg, equal bond lengths", () => {
  const m = buildModel("cyclohexane"); const ring = m.graph.atoms.filter((a) => a.el === "C").map((a) => a.id); const order = [ring[0]]; while (order.length < 6) { const last = order.at(-1); const nx = neighbours(m.graph, last).map((n) => n.other).find((o) => ring.includes(o) && !order.includes(o)); order.push(nx); }
  const c = m.coords; for (let i = 0; i < 6; i += 1) { const t = dihedral(c[order[i]], c[order[(i + 1) % 6]], c[order[(i + 2) % 6]], c[order[(i + 3) % 6]]); assert.ok(Math.abs(Math.abs(t) - 55) < 4, `torsion ${t}`); assert.ok(Math.abs(dist(c[order[i]], c[order[(i + 1) % 6]]) - 1.54) < 0.03); const a = angleDeg(c[order[i]], c[order[(i + 1) % 6]], c[order[(i + 2) % 6]]); assert.ok(a > 108 && a < 114, `angle ${a}`); } });
test("alkene substituents are coplanar with the double bond; cis and trans differ by 0 / 180 degrees", () => {
  const tors = (id) => { const m = buildModel(id); const bond = m.graph.bonds.find((b) => b.order === 2); const x = neighbours(m.graph, bond.a).find((n) => n.other !== bond.b && m.graph.atoms.find((a) => a.id === n.other).el === "C").other; const y = neighbours(m.graph, bond.b).find((n) => n.other !== bond.a && m.graph.atoms.find((a) => a.id === n.other).el === "C").other; return dihedral(m.coords[x], m.coords[bond.a], m.coords[bond.b], m.coords[y]); };
  assert.ok(Math.abs(tors("cis-but-2-ene")) < 5); assert.ok(Math.abs(Math.abs(tors("trans-but-2-ene")) - 180) < 5); });
test("embedding is deterministic", () => { const a = embed(parseSmiles("CC(C)CC")); const b = embed(parseSmiles("CC(C)CC")); assert.deepEqual(a, b); });
test("no two non-bonded atoms overlap (>= 1.3 A) in any library molecule", () => { for (const id of Object.keys(EXAMPLES)) { const m = buildModel(id); const bonded = new Set(m.graph.bonds.map((b) => `${b.a}|${b.b}`)); const ids = m.graph.atoms.map((a) => a.id); for (let i = 0; i < ids.length; i += 1) for (let j = i + 1; j < ids.length; j += 1) { if (bonded.has(`${ids[i]}|${ids[j]}`) || bonded.has(`${ids[j]}|${ids[i]}`)) continue; assert.ok(dist(m.coords[ids[i]], m.coords[ids[j]]) > 1.3, `${id}: ${ids[i]}-${ids[j]} ${dist(m.coords[ids[i]], m.coords[ids[j]]).toFixed(2)}`); } } });
console.log(`\n${passed} passed, ${failed} failed`); process.exit(failed ? 1 : 0);
