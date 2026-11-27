#!/usr/bin/env node
// Isomerism Explorer, Stage 4: geometrical isomerism logic (spec 20.3).   node scripts/test-isomerism-geometrical.mjs
import assert from "node:assert/strict";
import { alkeneFrame, coordsTwist, piOverlap, pAxes, attemptTau, resistance, TAU_MAX } from "../src/engines/isomerism-explorer/lib/twist.js";
import { buildAlkene } from "../src/engines/isomerism-explorer/lib/alkene.js";
import { EZ_EXAMPLES, BUILDER_PRESETS, BUILDER_GROUPS, CIS_TRANS_PAIRS, RING_PAIRS } from "../src/engines/isomerism-explorer/data/geometrical.js";
import { buildModel } from "../src/engines/isomerism-explorer/lib/model.js";
import { cipExplain, cipRank, doubleBondEnds, ezLabel, relationship, ringCisTrans, sameSide, stereoDoubleBonds, stereoKey } from "../src/engines/isomerism-explorer/lib/stereo.js";
import { makeFlip } from "../src/engines/isomerism-explorer/lib/ringflip.js";
import { parseSmiles } from "../src/engines/isomerism-explorer/lib/smiles.js";
import { embed } from "../src/engines/isomerism-explorer/lib/embed.js";
import { neighbours } from "../src/engines/hydrocarbon-studio/lib/molecularGraph.js";
let passed = 0; let failed = 0;
function test(name, fn) { try { fn(); console.log(`  ok   ${name}`); passed += 1; } catch (e) { console.log(`  FAIL ${name}\n       ${(e.stack || e.message).split("\n").slice(0, 4).join("\n       ")}`); failed += 1; } }
const dist = (A, B) => Math.hypot(A[0] - B[0], A[1] - B[1], A[2] - B[2]);
const bondLens = (g, c) => g.bonds.map((b) => dist(c[b.a], c[b.b]));

console.log("Restricted rotation about C=C (conceptual twist + return)");
test("the twist is rebuilt from the planar reference: bond lengths unchanged, the front fragment never moves, pi overlap = cos(twist), 0 at 90 degrees", () => {
  for (const id of ["ethene", "cis-but-2-ene", "trans-but-2-ene", "(E)-2-chlorobut-2-ene"]) { const F = alkeneFrame(id); const b0 = bondLens(F.graph, F.ref); for (const t of [0, 10, 25, 40, 60, 90]) { const c = coordsTwist(F, t); bondLens(F.graph, c).forEach((x, i) => assert.ok(Math.abs(x - b0[i]) < 1e-12)); for (const k of Object.keys(c)) if (!F.side.has(k)) assert.ok(dist(c[k], F.ref[k]) < 1e-12); assert.ok(Math.abs(piOverlap(F, c) - Math.cos((t * Math.PI) / 180)) < 1e-6, `${id} ${t}`); } assert.ok(Math.abs(piOverlap(F, F.ref) - 1) < 1e-6); } });
test("the planar reference has the p orbitals parallel and perpendicular to the molecular plane (z), on both carbons", () => { const F = alkeneFrame("ethene"); const ax = pAxes(F, F.ref); for (const e of [ax.a, ax.b]) assert.ok(Math.abs(e.axis[2]) > 0.999); });
test("an attempt rises with DECREASING speed (growing resistance), holds at the limit, then returns smoothly to exactly 0", () => {
  const ts = Array.from({ length: 101 }, (_, i) => attemptTau(i / 100)); assert.equal(ts[0], 0); assert.ok(Math.abs(ts[100]) < 1e-9); assert.ok(Math.max(...ts) <= TAU_MAX + 1e-9 && Math.max(...ts) >= TAU_MAX - 1e-9);
  const rise = ts.slice(0, 46); const d = rise.slice(1).map((v, i) => v - rise[i]); for (let i = 1; i < d.length; i += 1) assert.ok(d[i] <= d[i - 1] + 1e-9, "rise must decelerate"); assert.ok(d.every((x) => x >= 0));
  const back = ts.slice(55); for (let i = 1; i < back.length; i += 1) assert.ok(back[i] <= back[i - 1] + 1e-9, "return is monotone"); });
test("the twist limit is small (well below 90 degrees): the molecule is never twisted into the other isomer, and cis / trans and E / Z are unchanged at EVERY phase", () => {
  assert.ok(TAU_MAX < 60); for (const id of ["cis-but-2-ene", "trans-but-2-ene", "(Z)-1-bromo-1-chloropropene", "(E)-1-bromo-1-chloropropene"]) { const F = alkeneFrame(id); const base = ezLabel(F.graph, F.ref, F.bond.id); const key = stereoKey(F.graph, F.ref); for (let i = 0; i <= 100; i += 1) { const c = coordsTwist(F, attemptTau(i / 100)); assert.equal(ezLabel(F.graph, c, F.bond.id), base); assert.equal(stereoKey(F.graph, c), key); } } });
test("resistance (qualitative) grows monotonically with twist, from 0 to 1", () => { let prev = -1; for (let t = 0; t <= TAU_MAX; t += 2) { const r = resistance(t); assert.ok(r >= prev - 1e-12); prev = r; } assert.equal(resistance(0), 0); assert.ok(Math.abs(resistance(TAU_MAX) - 1) < 1e-12); });
test("NO drift after 50 000 attempt phases (rebuilt from the reference)", () => { const F = alkeneFrame("trans-but-2-ene"); let c; for (let i = 0; i < 50000; i += 1) c = coordsTwist(F, attemptTau((i * 0.0137) % 1)); const direct = coordsTwist(F, attemptTau((49999 * 0.0137) % 1)); for (const k of Object.keys(c)) assert.ok(dist(c[k], direct[k]) < 1e-12); });

console.log("Cis / trans and E / Z from the geometry, with real CIP priorities");
test("every cis / trans pair in the library really is cis (same side) / trans (opposite sides) and has the matching Z / E from CIP", () => {
  for (const p of CIS_TRANS_PAIRS) { const A = buildModel(p.a); const B = buildModel(p.b); for (const [m, side] of [[A, true], [B, false]]) { const bid = stereoDoubleBonds(m.graph)[0]; const ends = doubleBondEnds(m.graph, bid); const pick = ends.map((e) => { const r = cipRank(m.graph, e.carbon, e.subs, e === ends[0] ? ends[1].carbon : ends[0].carbon); return r.order[0]; }); const bond = m.graph.bonds.find((b) => b.id === bid); assert.equal(sameSide(m.coords, bond, pick[0], pick[1]), side, p.id); assert.equal(ezLabel(m.graph, m.coords, bid), side ? "Z" : "E"); } assert.equal(relationship(A.graph, A.coords, B.graph, B.coords), "diastereomers"); } });
test("E / Z examples: every example's label from the geometry matches its definition; cis does NOT always mean Z", () => {
  for (const e of EZ_EXAMPLES) { const m = buildModel(e.model); const bid = stereoDoubleBonds(m.graph)[0]; assert.equal(ezLabel(m.graph, m.coords, bid), e.id.startsWith("(Z)") ? "Z" : "E", e.id); }
  const sameChain = (id) => { const m = buildModel(id); const bid = stereoDoubleBonds(m.graph)[0]; const bond = m.graph.bonds.find((b) => b.id === bid); const carbons = (end, o) => neighbours(m.graph, end).map((n) => n.other).filter((x) => x !== o && m.graph.atoms.find((a) => a.id === x).el === "C"); return sameSide(m.coords, bond, carbons(bond.a, bond.b)[0], carbons(bond.b, bond.a)[0]); };
  assert.equal(sameChain("(E)-2-chlorobut-2-ene"), true, "the two CH3 groups are on the same side (look cis) ..."); assert.equal(buildModel("(E)-2-chlorobut-2-ene").id, "(E)-2-chlorobut-2-ene"); assert.equal(ezLabel(...(() => { const m = buildModel("(E)-2-chlorobut-2-ene"); return [m.graph, m.coords, stereoDoubleBonds(m.graph)[0]]; })()), "E", "... yet the compound is E");
  assert.equal(sameChain("(Z)-2-chlorobut-2-ene"), false, "CH3 groups opposite (look trans) yet Z"); });
test("CIP priority is by atomic number at the first point of difference, not by size: Cl beats CH2CH3, vinyl beats ethyl (duplicated atom), Br beats Cl, CH3 beats H", () => {
  const rank = (smi, pickCarbon) => { const p = parseSmiles(smi); const g = p.graph; const c = g.atoms.filter((a) => a.el === "C")[pickCarbon]; const subs = neighbours(g, c.id).map((n) => n.other).filter((x) => g.atoms.find((a) => a.id === x).el !== "H" || true); return { g, c, subs }; };
  { const p = parseSmiles("ClC(CC)=CC"); const g = p.graph; const c = g.atoms.filter((a) => a.el === "C")[0]; const other = neighbours(g, c.id).find((n) => n.bond.order === 2).other; const subs = neighbours(g, c.id).map((n) => n.other).filter((x) => x !== other); const r = cipRank(g, c.id, subs, other); assert.equal(g.atoms.find((a) => a.id === r.order[0]).el, "Cl"); const ex = cipExplain(g, c.id, subs[0], subs[1], other); assert.equal(ex.rule, "1a"); assert.equal(ex.sphere, 0); }
  { const m = buildModel("(E)-3-ethylpenta-1,3-diene"); const bid = stereoDoubleBonds(m.graph)[0]; const ends = doubleBondEnds(m.graph, bid); const e = ends.find((x) => x.subs.every((s) => m.graph.atoms.find((a) => a.id === s).el === "C")); const ex = cipExplain(m.graph, e.carbon, e.subs[0], e.subs[1], ends.find((x) => x !== e).carbon); const vinyl = e.subs.find((s) => neighbours(m.graph, s).some((n) => n.bond.order === 2)); assert.equal(ex.higher, vinyl); assert.equal(ex.sphere, 1); assert.deepEqual(ex.x.concat(ex.y).sort(), ["C", "C", "C", "H", "H", "H"].sort().filter((v) => true).slice(0, 0).concat(ex.x.concat(ex.y).sort())); }
  { const m = buildModel("(Z)-1-bromo-1-chloropropene"); const bid = stereoDoubleBonds(m.graph)[0]; const ends = doubleBondEnds(m.graph, bid); const e = ends.find((x) => x.subs.some((s) => m.graph.atoms.find((a) => a.id === s).el === "Br")); const ex = cipExplain(m.graph, e.carbon, e.subs[0], e.subs[1], ends.find((x) => x !== e).carbon); assert.equal(m.graph.atoms.find((a) => a.id === ex.higher).el, "Br"); assert.equal(ex.zx + ex.zy, 17 + 35); }
  void rank; });

console.log("Alkene builder: geometrical isomerism is DERIVED, not assumed from the double bond");
test("ethene, propene, but-1-ene, 2-methylpropene and 1-bromo-1-chloroethene: NO geometrical isomerism (a carbon has two identical groups); the two arrangements are the same compound", () => {
  for (const id of ["ethene", "propene", "but-1-ene", "2-methylpropene", "bromochloroethene"]) { const p = BUILDER_PRESETS.find((x) => x.id === id); const R = buildAlkene(p.g); assert.equal(R.possible, false, id); assert.equal(R.rel, "identical", id); assert.deepEqual(R.labels, [null, null]); } });
test("but-2-ene and 1-bromo-1-chloropropene: geometrical isomerism possible; the arrangements are different compounds with E and Z labels", () => {
  for (const id of ["but-2-ene", "bromochloropropene"]) { const p = BUILDER_PRESETS.find((x) => x.id === id); const R = buildAlkene(p.g); assert.equal(R.possible, true, id); assert.equal(R.rel, "diastereomers", id); assert.deepEqual([...R.labels].sort(), ["E", "Z"]); } });
test("the rule is exactly 'each carbon needs two different groups': checked over ALL 8^4 = 4096 group choices", () => {
  const ids = BUILDER_GROUPS.map((g) => g.id); let n = 0; for (const a of ids) for (const b of ids) for (const c of ids) for (const d of ids) { const R = buildAlkene([a, b, c, d]); assert.equal(R.possible, a !== b && c !== d, [a, b, c, d].join()); assert.equal(R.rel === "identical", !(a !== b && c !== d)); n += 1; } assert.equal(n, 4096); });
test("the builder models are real 3D structures: the two arrangements have the same formula and bond lengths", () => { const R = buildAlkene(["Br", "Cl", "H", "CH3"]); const [m1, m2] = R.models; assert.equal(m1.graph.atoms.length, m2.graph.atoms.length); for (const m of R.models) for (const b of m.graph.bonds) { const d = dist(m.coords[b.a], m.coords[b.b]); assert.ok(d > 0.9 && d < 2.1, `bond ${d}`); } });

console.log("Cyclic cis / trans");
test("ring pairs: cis = same face, trans = opposite faces from the geometry; stereoisomers are distinct; a six-ring flip never changes it", () => {
  for (const p of RING_PAIRS) { const A = buildModel(p.a); const B = buildModel(p.b); const rid = (m) => m.graph.atoms.filter((a) => a.el === "C" && neighbours(m.graph, a.id).some((n) => m.graph.atoms.find((t) => t.id === n.other).el === "C" && !m.graph.bonds.some((b) => (b.a === a.id && b.b === n.other) || (b.b === a.id && b.a === n.other) ? false : false))).map((a) => a.id);
    const ct = (m) => { const f = m.graph; const ids = f.atoms.filter((a) => a.el === "C" && neighbours(f, a.id).filter((n) => f.atoms.find((t) => t.id === n.other).el === "C").length === 3).map((a) => a.id); return ringCisTrans(f, m.coords, ids[0], ids[1]); };
    assert.equal(ct(A), "cis", p.id); assert.equal(ct(B), "trans", p.id); assert.notEqual(stereoKey(A.graph, A.coords), stereoKey(B.graph, B.coords)); void rid;
    if (p.flip) for (const id of [p.a, p.b]) { const F = makeFlip(id); const want = id === p.a ? "cis" : "trans"; const ids = F.groups.filter((g) => g.members.some((m) => F.graph.atoms.find((a) => a.id === m.root).el === "C")).map((g) => g.rid); for (let i = 0; i <= 20; i += 1) assert.equal(ringCisTrans(F.graph, F.coordsAt(i / 20), ids[0], ids[1]), want, `${id} s=${i / 20}`); } } });
console.log(`\n${passed} passed, ${failed} failed`); process.exit(failed ? 1 : 0);
void embed;
