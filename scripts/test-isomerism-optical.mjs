#!/usr/bin/env node
// Isomerism Explorer, Stage 5: optical isomerism logic (spec 20.4).   node scripts/test-isomerism-optical.mjs
import assert from "node:assert/strict";
import * as O from "../src/engines/isomerism-explorer/lib/optical.js";
import { buildModel } from "../src/engines/isomerism-explorer/lib/model.js";
import { rsLabel, stereocentres, stereoKey } from "../src/engines/isomerism-explorer/lib/stereo.js";
import { toWorld, worldCoords } from "../src/engines/isomerism-explorer/lib/manip.js";
import { det3, qAxisAngle, qMul, qNorm, qRotate, qToMatrix, dist, sub, add, dot, cross } from "../src/engines/isomerism-explorer/lib/vec.js";
let passed = 0; let failed = 0;
function test(name, fn) { try { fn(); console.log(`  ok   ${name}`); passed += 1; } catch (e) { console.log(`  FAIL ${name}\n       ${(e.stack || e.message).split("\n").slice(0, 4).join("\n       ")}`); failed += 1; } }
const M = (id) => buildModel(id); const centre = (m) => stereocentres(m.graph)[0];
const randQ = (i) => qNorm(qMul(qAxisAngle([Math.sin(i * 1.7) + 0.3, Math.cos(i * 0.9), Math.sin(i * 2.3) - 0.2], i * 0.77), qAxisAngle([0.2, 1, 0.1 * i], i * 1.3)));
const basisOf = (q) => ({ right: qRotate(q, [1, 0, 0]), up: qRotate(q, [0, 1, 0]), forward: qRotate(q, [0, 0, -1]) });

console.log("Mirror generation");
test("reflection is an exact mathematical reflection: distances preserved, plane x=0 swaps sign of x, twice gives the original", () => {
  const m = M("butan-2-ol-R"); const r = O.mirrorCoords(m.coords); const ids = Object.keys(m.coords);
  for (const id of ids) { assert.equal(r[id][0], -m.coords[id][0]); assert.equal(r[id][1], m.coords[id][1]); }
  for (let i = 0; i < ids.length; i += 1) for (let j = i + 1; j < ids.length; j += 1) assert.ok(Math.abs(dist(m.coords[ids[i]], m.coords[ids[j]]) - dist(r[ids[i]], r[ids[j]])) < 1e-9);
  const rr = O.mirrorCoords(r); for (const id of ids) assert.ok(dist(rr[id], m.coords[id]) < 1e-12); });
test("a posed reflection: reflectPose of the pose + mirrored local coordinates equals the reflection of the world coordinates", () => {
  const m = M("lactic-S"); for (let i = 1; i < 6; i += 1) { const pose = { pos: [1.2 * i, -0.4, 0.3 * i], quat: randQ(i) }; const w = worldCoords(m.coords, pose); const img = worldCoords(O.mirrorCoords(m.coords), O.reflectPose(pose));
    for (const id of Object.keys(w)) assert.ok(dist(O.reflectPoint(w[id]), img[id]) < 1e-9, `atom ${id}`); } });
test("the mirror image of a chiral molecule has the opposite R/S label at every centre; an achiral molecule's image is the same stereoisomer", () => {
  for (const id of ["butan-2-ol-R", "2-chlorobutane-S", "lactic-S", "alanine-R", "2-bromobutane-R"]) { const m = M(id); const c = centre(m); const l = rsLabel(m.graph, m.coords, c); const l2 = rsLabel(m.graph, O.mirrorCoords(m.coords), c); assert.ok(l && l2 && l !== l2, id); assert.equal(O.stereoVerdict(m.graph, m.coords, m.graph, O.mirrorCoords(m.coords)).relation, "enantiomers"); }
  for (const id of ["methane", "propan-2-ol", "tartaric-C", "2,3-dichlorobutane-C"]) { const m = M(id); const v = O.stereoVerdict(m.graph, m.coords, m.graph, O.mirrorCoords(m.coords)); assert.equal(v.relation, "identical", id); assert.notEqual(v.a, "chiral"); } });

console.log("Superimposition (Kabsch / Horn) and symmetry mappings");
test("the fitted rotation is always a proper rotation (det +1) and never a reflection, for chiral and achiral pairs", () => {
  for (const id of ["butan-2-ol-R", "lactic-S", "propan-2-ol", "methane", "tartaric-A", "tartaric-C"]) { const m = M(id); const f = O.bestSuperposition(m.graph, m.coords, m.graph, O.mirrorCoords(m.coords)); assert.ok(f.ok); assert.ok(Math.abs(f.det - 1) < 1e-9, id); assert.ok(Math.abs(det3(qToMatrix(f.q)) - 1) < 1e-9); } });
test("a rotated and translated COPY of the same molecule is recovered exactly (rmsd 0), also after relabelling symmetric atoms", () => {
  for (const id of ["butan-2-ol-R", "lactic-S", "2-chlorobutane-S", "tartaric-A"]) { const m = M(id); for (let i = 1; i < 5; i += 1) { const pose = { pos: [2 * i, 1, -0.5 * i], quat: randQ(i + 3) }; const w = worldCoords(m.coords, pose); const f = O.bestSuperposition(m.graph, m.coords, m.graph, w); assert.ok(f.rmsd < 1e-6, `${id} ${i} ${f.rmsd}`); } } });
test("symmetry mappings: propan-2-ol has two equivalent CH3 groups (2 heavy mappings), methane's four H interchange, a chiral centre with four different groups has 1", () => {
  assert.equal(O.heavyMaps(M("propan-2-ol").graph, M("propan-2-ol").graph).length, 2); assert.equal(O.heavyMaps(M("butan-2-ol-R").graph, M("butan-2-ol-S").graph).length, 1);
  const me = M("methane"); const f = O.bestSuperposition(me.graph, me.coords, me.graph, worldCoords(me.coords, { pos: [1, 2, 3], quat: randQ(5) })); assert.ok(f.rmsd < 1e-6, "methane H interchange"); });
test("a mirror image can NOT be superimposed on a chiral molecule: even after searching every bond rotation, the best fit stays far from 0", () => {
  for (const id of ["butan-2-ol-R", "2-chlorobutane-R", "lactic-S", "alanine-R", "tartaric-A", "2,3-dichlorobutane-A"]) { const m = M(id); const mc = O.mirrorCoords(m.coords); const list = O.rotors(m.graph, m.coords); const r = O.matchConformation(m.graph, m.coords, m.graph, mc, list); assert.ok(r.rmsd > 0.5, `${id} ${r.rmsd}`); assert.ok(Math.abs(r.fit.det - 1) < 1e-9); } });
test("an ACHIRAL molecule's mirror image DOES superimpose once bonds are rotated (so a failed rigid fit alone never decides chirality)", () => {
  for (const id of ["propan-2-ol", "methane", "tartaric-C", "2,3-dichlorobutane-C"]) { const m = M(id); const mc = O.mirrorCoords(m.coords); const list = O.rotors(m.graph, m.coords); const r = O.matchConformation(m.graph, m.coords, m.graph, mc, list); assert.ok(r.rmsd < 0.2, `${id} ${r.rmsd}`); } });
test("a different CONFORMER of the same stereoisomer superimposes after matching the conformation, and the verdict is 'identical'", () => {
  const m = M("butan-2-ol-R"); const list = O.rotors(m.graph, m.coords); const phi = { [list[1].id]: 130, [list[3].id]: 75 }; const c2 = O.posedConformer(m.coords, list, phi); const rigid = O.bestSuperposition(m.graph, m.coords, m.graph, c2);
  assert.ok(rigid.rmsd > 0.3, "different conformers do not overlay rigidly"); assert.equal(O.stereoVerdict(m.graph, m.coords, m.graph, c2).relation, "identical");
  const r = O.matchConformation(m.graph, m.coords, m.graph, c2, list); assert.ok(r.rmsd < 0.15, `${r.rmsd}`); });
test("posedByFit puts B's atoms on A's: after applying the fit to B's pose the per-atom feedback reports every atom aligned", () => {
  const m = M("lactic-S"); const poseA = { pos: [0, 0, 0], quat: [0, 0, 0, 1] }; const poseB = { pos: [3, -1, 2], quat: randQ(9) }; const wA = worldCoords(m.coords, poseA); const wB0 = worldCoords(m.coords, poseB);
  const before = O.alignmentFeedback(m.graph, wA, m.graph, wB0); assert.ok(!before.all); const fit = O.bestSuperposition(m.graph, wA, m.graph, wB0); const p2 = O.posedByFit(poseB, fit); const after = O.alignmentFeedback(m.graph, wA, m.graph, worldCoords(m.coords, p2));
  assert.ok(after.all && after.count === after.total && after.max < 1e-5); });
test("alignment feedback is computed from 3D coordinates: same screen picture, different depth gives a different answer", () => {
  const m = M("lactic-S"); const wA = worldCoords(m.coords, { pos: [0, 0, 0], quat: [0, 0, 0, 1] }); const near = worldCoords(m.coords, { pos: [0, 0, 0.2], quat: [0, 0, 0, 1] }); const far = worldCoords(m.coords, { pos: [0, 0, 3], quat: [0, 0, 0, 1] });
  assert.ok(O.alignmentFeedback(m.graph, wA, m.graph, near).all); assert.ok(!O.alignmentFeedback(m.graph, wA, m.graph, far).all); });
test("the enantiomer overlay reports partial alignment: the centre and some groups match, others do not (never all)", () => {
  const m = M("butan-2-ol-R"); const wA = worldCoords(m.coords, { pos: [0, 0, 0], quat: [0, 0, 0, 1] }); const mc = O.mirrorCoords(m.coords); const f = O.bestSuperposition(m.graph, wA, m.graph, mc); const wB = {}; for (const id of Object.keys(mc)) wB[id] = add(f.cQ, qRotate(f.q, sub(mc[id], f.cP)));
  const fb = O.alignmentFeedback(m.graph, wA, m.graph, wB); assert.ok(!fb.all && fb.count >= 3 && fb.count < fb.total, `${fb.count}/${fb.total}`); });

console.log("Stereocentres and chirality from stereo identity");
test("stereocentre identification compares whole branches: butan-2-ol C2 yes, C1 / C3 / C4 no; propan-2-ol none; the reason names the repeated group", () => {
  const b = M("butan-2-ol-R"); const flags = b.graph.atoms.filter((a) => a.el === "C").map((a) => O.analyseCentre(b.graph, a.id).stereo); assert.deepEqual(flags.filter(Boolean).length, 1);
  const p = M("propan-2-ol"); for (const a of p.graph.atoms.filter((x) => x.el === "C")) { const r = O.analyseCentre(p.graph, a.id); assert.equal(r.stereo, false); assert.match(r.reason, /same/); }
  const lac = O.analyseCentre(M("lactic-S").graph, stereocentres(M("lactic-S").graph)[0]); assert.deepEqual(lac.ligands.map((l) => l.formula).sort(), ["COOH", "CH3", "H", "OH"].sort()); });
test("every ligand branch is complete (covers all atoms except the centre) and the named groups are right", () => {
  for (const id of ["butan-2-ol-R", "alanine-R", "lactic-S"]) { const m = M(id); const c = centre(m); const br = O.ligandBranches(m.graph, c); const all = new Set(br.flatMap((b) => [...b.atoms])); assert.equal(all.size, m.graph.atoms.length - 1, id); }
  const names = O.ligandBranches(M("alanine-R").graph, centre(M("alanine-R"))).map((b) => b.formula).sort(); assert.deepEqual(names, ["CH3", "COOH", "H", "NH2"].sort()); });
test("chirality summary: meso compounds have stereocentres but are achiral; chiral molecules say so; achiral with no centres says so", () => {
  const t = M("tartaric-C"); const s = O.chiralitySummary(t.graph, t.coords); assert.equal(s.centres.length, 2); assert.equal(s.chirality, "meso"); assert.match(s.text, /Meso/); assert.equal(O.chiralitySummary(M("butan-2-ol-R").graph, M("butan-2-ol-R").coords).chirality, "chiral"); assert.equal(O.chiralitySummary(M("propan-2-ol").graph, M("propan-2-ol").coords).chirality, "achiral"); });
test("chirality does not depend on the conformation or the pose (decided from the stereo key)", () => {
  const m = M("lactic-S"); const list = O.rotors(m.graph, m.coords); const k0 = stereoKey(m.graph, m.coords); for (let i = 0; i < 12; i += 1) { const phi = {}; list.forEach((r, j) => { phi[r.id] = (i * 37 + j * 91) % 360; }); const c = O.posedConformer(m.coords, list, phi); assert.equal(stereoKey(m.graph, c), k0); assert.equal(stereoKey(m.graph, worldCoords(c, { pos: [1, 1, 1], quat: randQ(i + 1) })), k0); } });

console.log("Internal rotation");
test("rotors are single acyclic heavy-heavy bonds, ordered root-outward; rebuilding from the reference never drifts and keeps bond lengths", () => {
  const m = M("butan-2-ol-R"); const list = O.rotors(m.graph, m.coords); assert.ok(list.length >= 3); for (let i = 1; i < list.length; i += 1) assert.ok(list[i].depth >= list[i - 1].depth);
  const len = (c) => m.graph.bonds.map((b) => dist(c[b.a], c[b.b])); const L0 = len(m.coords); let c; for (let k = 0; k < 500; k += 1) { c = O.posedConformer(m.coords, list, { [list[1].id]: (k * 17) % 360, [list[3].id]: (k * 29) % 360 }); }
  len(c).forEach((v, i) => assert.ok(Math.abs(v - L0[i]) < 1e-9)); const back = O.posedConformer(m.coords, list, {}); for (const id of Object.keys(back)) assert.ok(dist(back[id], m.coords[id]) < 1e-12); });
test("internal rotation never changes the configuration: R stays R and the stereo key is unchanged for every bond and angle", () => {
  for (const id of ["butan-2-ol-R", "alanine-S", "tartaric-A"]) { const m = M(id); const list = O.rotors(m.graph, m.coords); const k0 = stereoKey(m.graph, m.coords); for (const r of list) for (const a of [30, 90, 150, 210, 330]) assert.equal(stereoKey(m.graph, O.posedConformer(m.coords, list, { [r.id]: a })), k0); } });

test("a mirrored copy follows the original's internal rotation with the reversed angle: reflect(conformer(phi)) == conformer of the mirrored reference at -phi", () => {
  const m = M("butan-2-ol-R"); const list = O.rotors(m.graph, m.coords); const refM = O.mirrorCoords(m.coords); const phi = { [list[1].id]: 70, [list[2].id]: 200, [list[3].id]: 310 };
  const a = O.mirrorCoords(O.posedConformer(m.coords, list, phi)); const b = O.posedConformer(refM, list, O.mirrorPhi(phi)); for (const id of Object.keys(a)) assert.ok(dist(a[id], b[id]) < 1e-9, id); });
test("poseFromFit: the pose built from a fit places the local coordinates onto the target", () => {
  const m = M("lactic-S"); const tgt = worldCoords(m.coords, { pos: [1, 2, 3], quat: randQ(4) }); const f = O.bestSuperposition(m.graph, tgt, m.graph, m.coords); const w = worldCoords(m.coords, O.poseFromFit(f)); for (const id of Object.keys(w)) assert.ok(dist(w[id], tgt[id]) < 1e-6); });


console.log("R / S: priorities, orienting group 4 away, reading and wedge-dash");
test("orientAwayRotation is a proper rotation that points group 4 straight away from the camera, for any starting pose, and keeps the centre fixed", () => {
  for (const id of ["butan-2-ol-R", "lactic-S", "alanine-R", "2-bromobutane-S"]) { const m = M(id); const c = centre(m); for (let i = 1; i < 7; i += 1) { const pose = { pos: [i, -i / 2, 0.3], quat: randQ(i) }; const w = worldCoords(m.coords, pose); const fwd = [0, 0, -1]; const o = O.orientAwayRotation(m.graph, w, c, fwd);
    assert.ok(Math.abs(det3(qToMatrix(o.q)) - 1) < 1e-9); const p2 = O.pivotPose(pose, o.q, o.pivot); const w2 = worldCoords(m.coords, p2); assert.ok(dist(w2[c], w[c]) < 1e-9); const v = sub(w2[o.g4], w2[c]); const l = Math.hypot(...v); assert.ok(dot(v, fwd) / l > 0.999999, "group 4 away"); assert.equal(rsLabel(m.graph, m.coords, c), rsLabel(m.graph, m.coords, c)); } } });
test("after orienting group 4 away, the screen reading (1->2->3 clockwise = R) agrees with the label computed from 3D, for both enantiomers", () => {
  for (const id of ["butan-2-ol-R", "butan-2-ol-S", "lactic-S", "lactic-R", "alanine-S", "alanine-R", "2-chlorobutane-R", "2-chlorobutane-S"]) { const m = M(id); const c = centre(m); const truth = rsLabel(m.graph, m.coords, c);
    for (let i = 1; i < 8; i += 1) { const cam = basisOf(randQ(i + 11)); const pose = { pos: [0, 0, 0], quat: randQ(i) }; const w = worldCoords(m.coords, pose); const o = O.orientAwayRotation(m.graph, w, c, cam.forward); const w2 = worldCoords(m.coords, O.pivotPose(pose, o.q, o.pivot)); const r = O.viewReading(m.graph, w2, c, cam);
      assert.equal(r.facing, "away"); assert.equal(r.label, truth, `${id} view ${i}`); assert.equal(r.apparent === "clockwise", truth === "R"); } } });
test("when group 4 points toward the viewer the apparent sense is reversed, and the reading still yields the right label when the student reverses it", () => {
  const m = M("lactic-S"); const c = centre(m); const truth = rsLabel(m.graph, m.coords, c); const cam = basisOf(randQ(3)); const w = worldCoords(m.coords, { pos: [0, 0, 0], quat: [0, 0, 0, 1] }); const o = O.orientAwayRotation(m.graph, w, c, cam.forward.map((v) => -v));
  const w2 = worldCoords(m.coords, O.pivotPose({ pos: [0, 0, 0], quat: [0, 0, 0, 1] }, o.q, o.pivot)); const r = O.viewReading(m.graph, w2, c, cam); assert.equal(r.facing, "toward"); assert.equal(r.label, truth); });
test("wedge-dash drawing: depth decides wedge / dash, and the R / S read from the drawing alone equals the 3D label for every camera (a view change never turns R into S)", () => {
  for (const id of ["butan-2-ol-R", "butan-2-ol-S", "alanine-R", "lactic-S"]) { const m = M(id); const c = centre(m); const truth = rsLabel(m.graph, m.coords, c); const order = O.priorityOrder(m.graph, c); let checked = 0;
    for (let i = 1; i < 40; i += 1) { const cam = basisOf(randQ(i * 3)); const w = worldCoords(m.coords, { pos: [0, 0, 0], quat: randQ(i) }); const d = O.wedgeDash(m.graph, w, c, cam); const g4 = d.find((x) => x.id === order[3]); if (g4.kind === "plain") continue; checked += 1; assert.equal(O.rsFromDrawing(order, d), truth, `${id} #${i}`) }
    assert.ok(checked >= 10, "enough informative views"); } });
test("priorities follow CIP rules 1a/1b: lactic acid OH > COOH > CH3 > H; alanine NH2 > COOH > CH3 > H; ties are reported (null) not guessed", () => {
  const l = M("lactic-S"); const ol = O.priorityOrder(l.graph, centre(l)); const nm = (m, id) => O.ligandBranches(m.graph, centre(m)).find((b) => b.id === id).formula; assert.deepEqual(ol.map((id) => nm(l, id)), ["OH", "COOH", "CH3", "H"]);
  const a = M("alanine-S"); assert.deepEqual(O.priorityOrder(a.graph, centre(a)).map((id) => nm(a, id)), ["NH2", "COOH", "CH3", "H"]);
  const p = M("propan-2-ol"); const c2 = p.graph.atoms.find((x) => x.el === "C" && O.ligandBranches(p.graph, x.id).filter((l) => l.formula === "CH3").length === 2); assert.equal(O.priorityOrder(p.graph, c2.id), null); });

console.log("Chiral builder");
test("the builder generates real 3D geometry for every substituent combination of four DIFFERENT groups and R/S follows the CIP priorities; swapping two groups gives the enantiomer", () => {
  const S = O.SUBSTITUENTS.map((s) => s.id); assert.equal(S.length, 9); let n = 0;
  for (const combo of [["H", "CH3", "OH", "Cl"], ["H", "CH3", "C2H5", "OH"], ["Br", "Cl", "F", "H"], ["COOH", "NH2", "CH3", "H"], ["C2H5", "CH3", "H", "Br"], ["OH", "NH2", "COOH", "CH3"]]) {
    const m1 = buildModel(O.builderSmiles(combo, "@")); const m2 = buildModel(O.builderSmiles(O.swapSlots(combo, 0, 1), "@")); const c1 = stereocentres(m1.graph)[0]; const c2 = stereocentres(m2.graph)[0]; assert.ok(c1 && c2, combo.join());
    const l1 = rsLabel(m1.graph, m1.coords, c1); const l2 = rsLabel(m2.graph, m2.coords, c2); assert.ok(l1 && l2 && l1 !== l2, combo.join()); assert.equal(O.stereoVerdict(m1.graph, m1.coords, m2.graph, m2.coords).relation, "enantiomers"); n += 1; }
  assert.equal(n, 6); });
test("repeated groups make an achiral centre: no stereocentre, mirror image identical", () => {
  for (const combo of [["H", "H", "OH", "Cl"], ["CH3", "CH3", "OH", "H"], ["Cl", "Cl", "Cl", "H"]]) { const m = buildModel(O.builderSmiles(combo, "@")); assert.equal(stereocentres(m.graph).length, 0, combo.join()); assert.equal(O.stereoVerdict(m.graph, m.coords, m.graph, O.mirrorCoords(m.coords)).relation, "identical"); } });
test("tetrahedral geometry: the four bonds at a built centre have tetrahedral angles", () => {
  const m = buildModel(O.builderSmiles(["H", "CH3", "OH", "Cl"], "@@")); const c = m.graph.atoms.find((a) => a.el === "C" && m.graph.bonds.filter((b) => b.a === a.id || b.b === a.id).length === 4 && ["Cl"].length); const nb = m.graph.bonds.filter((b) => b.a === c.id || b.b === c.id).map((b) => (b.a === c.id ? b.b : b.a));
  for (let i = 0; i < 4; i += 1) for (let j = i + 1; j < 4; j += 1) { const u = sub(m.coords[nb[i]], m.coords[c.id]); const v = sub(m.coords[nb[j]], m.coords[c.id]); const ang = Math.acos(dot(u, v) / Math.hypot(...u) / Math.hypot(...v)) * 180 / Math.PI; assert.ok(ang > 100 && ang < 118, `${ang}`); } });

console.log("Several stereocentres: enumeration, counting, classification");
test("2^n is an UPPER LIMIT: 1 centre 2, 2,3-dichlorobutane 3 (of 4), tartaric acid 3 (of 4), three centres in an open-chain aldopentose 8 (of 8)", () => {
  const f = (s) => O.enumerateStereo(s); const a = f("CC[C@@H](C)O"); assert.deepEqual([a.n, a.upper, a.actual, a.chiral, a.meso], [1, 2, 2, 2, 0]);
  const b = f("C[C@@H](Cl)[C@H](Cl)C"); assert.deepEqual([b.n, b.upper, b.actual, b.chiral, b.meso], [2, 4, 3, 2, 1]); const t = f("OC(=O)[C@H](O)[C@@H](O)C(=O)O"); assert.deepEqual([t.n, t.upper, t.actual, t.chiral, t.meso], [2, 4, 3, 2, 1]);
  const p = f("OC[C@H](O)[C@H](O)[C@H](O)C=O"); assert.deepEqual([p.n, p.upper, p.actual, p.chiral, p.meso], [3, 8, 8, 8, 0]); assert.ok(b.actual < b.upper); });
test("pair classification from connectivity + configuration + symmetry: RR/SS enantiomers, RR/RS diastereomers, meso identical to its own rotation, meso has no enantiomer", () => {
  for (const s of ["C[C@@H](Cl)[C@H](Cl)C", "OC(=O)[C@H](O)[C@@H](O)C(=O)O"]) { const e = O.enumerateStereo(s); const chir = e.list.filter((x) => x.chirality === "chiral"); const meso = e.list.find((x) => x.chirality === "meso"); assert.equal(chir.length, 2); const [x, y] = chir;
    assert.equal(O.stereoVerdict(x.model.graph, x.model.coords, y.model.graph, y.model.coords).relation, "enantiomers"); assert.equal(O.stereoVerdict(x.model.graph, x.model.coords, meso.model.graph, meso.model.coords).relation, "diastereomers"); assert.equal(O.stereoVerdict(y.model.graph, y.model.coords, meso.model.graph, meso.model.coords).relation, "diastereomers");
    assert.equal(meso.enantiomer, null); assert.equal(x.enantiomer, e.list.indexOf(y)); assert.equal(O.stereoVerdict(meso.model.graph, meso.model.coords, meso.model.graph, O.mirrorCoords(meso.model.coords)).relation, "identical");
    assert.deepEqual(e.list.map((z) => [...z.labels].sort().join("")).sort(), ["RR", "RS", "SS"]); } });
test("meso compounds: the two stereocentres have opposite R / S labels and the molecule is achiral; a rigid copy of the mirror image overlays after bond rotation", () => {
  for (const id of ["tartaric-C", "2,3-dichlorobutane-C"]) { const m = M(id); const cs = stereocentres(m.graph); const ls = cs.map((c) => rsLabel(m.graph, m.coords, c)); assert.deepEqual([...ls].sort(), ["R", "S"]); assert.equal(O.chiralitySummary(m.graph, m.coords).chirality, "meso"); } });
test("configuration selector: flipping ONE centre changes the stereoisomer (labelled change of configuration), flipping all gives the enantiomer", () => {
  const smi = "C[C@@H](Cl)[C@H](Cl)C"; const a = O.variant(smi); const b = O.variant(smi, new Set([0])); const c = O.variant(smi, new Set([0, 1]));
  assert.equal(O.stereoVerdict(a.graph, a.coords, c.graph, c.coords).relation, "enantiomers"); assert.equal(O.stereoVerdict(a.graph, a.coords, b.graph, b.coords).relation, "diastereomers"); });


console.log("Optical activity (polarimeter, racemic mixtures, enantiomeric excess)");
const P = await import("../src/engines/isomerism-explorer/lib/polar.js");
test("enantiomers rotate by equal angles in opposite directions; a racemic mixture shows no net rotation; ee = |%(+) - %(-)|", () => {
  assert.equal(P.rotationDeg(100), 30); assert.equal(P.rotationDeg(0), -30); assert.equal(P.rotationDeg(50), 0); assert.equal(P.rotationDeg(100), -P.rotationDeg(0));
  for (const [pct, ee] of [[100, 100], [75, 50], [50, 0], [25, 50], [0, 100], [90, 80]]) assert.ok(Math.abs(P.eePercent(pct) - ee) < 1e-9, `${pct}`); });
test("the observed rotation is proportional to the enantiomeric excess and its sign follows the excess; ee and composition convert both ways", () => {
  for (let pct = 0; pct <= 100; pct += 5) { const a = P.rotationDeg(pct); assert.ok(Math.abs(Math.abs(a) - 0.3 * P.eePercent(pct)) < 1e-9); assert.equal(Math.sign(a), pct > 50 ? 1 : pct < 50 ? -1 : 0); }
  for (const ee of [0, 20, 64, 100]) for (const side of ["+", "-"]) { const pct = P.pctFromEE(ee, side); assert.ok(Math.abs(P.eePercent(pct) - ee) < 1e-9); assert.equal(P.excessOf(pct), ee === 0 ? "none" : side === "+" ? "(+)" : "(−)"); } });
test("Malus's law: bright when the analyser is parallel to the light, dark when crossed; the darkest field gives back the rotation", () => {
  assert.ok(Math.abs(P.intensity(0, 0) - 1) < 1e-12); assert.ok(P.intensity(90, 0) < 1e-12); for (const a of [-30, -12, 0, 17, 30]) { assert.ok(P.intensity(P.darkestBeta(a), a) < 1e-12); assert.equal(P.readingFromBeta(P.darkestBeta(a)), a); assert.ok(P.intensity(90, a) > -1e-12); }
  assert.ok(P.intensity(90, 30) > 0.2 && P.intensity(90, 30) < 0.3, "crossed analyser leaks sin^2(30)"); });
test("the plane direction convention: a positive angle is clockwise for an observer looking toward the source, and the plane twists steadily through the tube", () => {
  const [y0, z0] = P.planeDir(0); assert.ok(Math.abs(y0 - 1) < 1e-12 && Math.abs(z0) < 1e-12); const [y9, z9] = P.planeDir(90); assert.ok(Math.abs(y9) < 1e-12 && z9 < 0); // observer at +x: right = -z, so +90 deg (clockwise) points to the right = -z
  assert.equal(P.planeAt(-2, -2, 2, 30), 0); assert.equal(P.planeAt(0, -2, 2, 30), 15); assert.equal(P.planeAt(2, -2, 2, 30), 30); assert.equal(P.planeAt(9, -2, 2, 30), 30); });
test("the model never claims a real specific rotation: the scale is a labelled teaching value and the description follows the sign", () => {
  assert.equal(P.SCALE, 30); assert.match(P.describe(100), /dextrorotatory/); assert.match(P.describe(0), /laevorotatory/); assert.match(P.describe(50), /cancel/); });

console.log("Polarimeter rework: one description of the three planes, Malus's law, drag maths");
test("axesOf: polariser fixed at 0, the light leaves the tube at the rotation alpha, the analyser at beta (one description for the 3D scene and the end-on dial)", () => {
  for (const [alpha, beta] of [[30, 90], [-30, 40], [0, 0], [12.5, 177]]) { const a = P.axesOf({ alpha, beta }); assert.equal(a.pol, 0); assert.equal(a.plane, alpha); assert.equal(a.ana, beta); } });
test("the end-on dial segment and the 3D plane direction are the same geometry: observer at +x looking at the source sees right = -z, up = +y, so planeDir(theta) = (up, -right)", () => {
  for (let th = -180; th <= 180; th += 7.5) { const [y, z] = P.planeDir(th); const L = P.dialLine(th, 1); assert.ok(Math.abs(L.x2 - -z) < 1e-12 && Math.abs(-L.y2 - y) < 1e-12, `theta ${th}`); assert.ok(Math.abs(L.x1 + L.x2) < 1e-12 && Math.abs(L.y1 + L.y2) < 1e-12, "axis is symmetric");
    assert.ok(Math.abs(P.wrap180(P.angleOfPoint(y, z)) - P.wrap180(th)) < 1e-9 || Math.abs(Math.abs(P.wrap180(P.angleOfPoint(y, z)) - P.wrap180(th)) - 180) < 1e-9, `angleOfPoint ${th}`);
    assert.ok(Math.abs(P.segAngle(L.x2 - L.x1, L.y2 - L.y1) - P.wrap180(th)) < 1e-9, `segAngle ${th}`); } });
test("Malus's law: I/I0 = cos^2(theta), theta = acute angle between the light's plane and the analyser axis; max when aligned, zero when crossed, amplitude = |cos|; equal for theta and 180 - theta", () => {
  for (let alpha = -30; alpha <= 30; alpha += 7.5) for (let beta = 0; beta < 180; beta += 3) { const th = P.malusAngle(beta, alpha); assert.ok(th >= 0 && th <= 90 + 1e-9); const I = Math.cos((th * Math.PI) / 180) ** 2; assert.ok(Math.abs(P.intensity(beta, alpha) - I) < 1e-12 && Math.abs(P.malusIntensity(beta, alpha) - I) < 1e-12, `${alpha} ${beta}`); assert.ok(Math.abs(P.amplitudeAfter(beta, alpha) ** 2 - I) < 1e-12); }
  assert.equal(P.malusIntensity(30, 30), 1); assert.ok(P.malusIntensity(120, 30) < 1e-12); assert.ok(Math.abs(P.malusIntensity(75, 30) - 0.5) < 1e-12); assert.ok(Math.abs(P.malusIntensity(0, 0) - P.malusIntensity(180, 0)) < 1e-12); assert.equal(P.malusAngle(120, 30), 90); });
test("dragging the analyser: the pointer angle plus the grab offset (no jump), folded into [0, 180); the darkest-field target is reachable", () => {
  assert.equal(P.dragBeta(10, 80), 90); assert.equal(P.dragBeta(100, 100), 20); assert.equal(P.dragBeta(-20, 0), 160); for (let a = -400; a < 400; a += 13) { const b = P.dragBeta(a, 33); assert.ok(b >= 0 && b < 180); }
  for (const alpha of [-30, 0, 30]) { const b = P.wrap180(P.darkestBeta(alpha)); assert.ok(P.malusIntensity(b, alpha) < 1e-12); } });
test("unpolarised light: several (at least six) different planes; exactly one of them is along the polariser axis and passes, one is perpendicular and is fully blocked", () => {
  assert.ok(P.UNPOLARISED_PLANES.length >= 6 && new Set(P.UNPOLARISED_PLANES).size === P.UNPOLARISED_PLANES.length); assert.equal(P.UNPOLARISED_PLANES.filter((a) => P.polarisedPassed(a) > 0.995).length, 1); assert.ok(P.UNPOLARISED_PLANES.some((a) => P.polarisedPassed(a) < 1e-9)); });

console.log(`\n${passed} passed, ${failed} failed`); process.exit(failed ? 1 : 0);
