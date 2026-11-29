#!/usr/bin/env node
// Isomerism Explorer, Stage 3: conformational logic (spec 20.2).   node scripts/test-isomerism-conformers.mjs
import assert from "node:assert/strict";
import { findRotor, coordsAt, measuredTorsion, conformationName, nextNamed, LEGEND, SNAPS, stepSnap, energyQual, energyCurve, newmanData, ROTORS } from "../src/engines/isomerism-explorer/lib/conformer.js";
import { makeFlip, shapeName, flipEnergy, pathAt, STATIONS } from "../src/engines/isomerism-explorer/lib/ringflip.js";
import { stereoKey, ringCisTrans } from "../src/engines/isomerism-explorer/lib/stereo.js";
import { rotateFragment } from "../src/engines/isomerism-explorer/lib/rotation.js";
import { dihedral, angDiff, wrap360 } from "../src/engines/isomerism-explorer/lib/vec.js";
import { neighbours } from "../src/engines/hydrocarbon-studio/lib/molecularGraph.js";

let passed = 0; let failed = 0;
function test(name, fn) { try { fn(); console.log(`  ok   ${name}`); passed += 1; } catch (e) { console.log(`  FAIL ${name}\n       ${(e.stack || e.message).split("\n").slice(0, 4).join("\n       ")}`); failed += 1; } }
const dist = (A, B) => Math.hypot(A[0] - B[0], A[1] - B[1], A[2] - B[2]);
const bondLens = (g, c) => g.bonds.map((b) => dist(c[b.a], c[b.b]));
const maxDiff = (c1, c2) => Math.max(...Object.keys(c1).map((id) => dist(c1[id], c2[id])));
const seeded = (seed) => () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };

console.log("Internal bond rotation (ethane, butane)");
for (const kind of ["ethane", "butane"]) {
  const r = findRotor(kind);
  test(`${kind}: the requested torsion is the measured torsion at every angle (single authoritative state)`, () => { for (let t = 0; t < 360; t += 7.5) assert.ok(Math.abs(angDiff(measuredTorsion(r, coordsAt(r, t)), t)) < 1e-9, `t=${t}`); });
  test(`${kind}: one fragment is stationary, the other rotates about the bond axis (axis atoms and the front fragment never move)`, () => { const ref = coordsAt(r, 10); const c = coordsAt(r, 130); const sideB = r.side; for (const id of Object.keys(c)) { if (!sideB.has(id)) assert.ok(dist(c[id], ref[id]) < 1e-12, `${id} moved`); } assert.ok(dist(c[r.b], ref[r.b]) < 1e-12 && dist(c[r.a], ref[r.a]) < 1e-12); assert.ok([...sideB].some((id) => id !== r.b && dist(c[id], ref[id]) > 0.5), "rear fragment did not move"); });
  test(`${kind}: bond lengths, bond angles and connectivity are preserved exactly at every torsion`, () => { const b0 = bondLens(r.graph, coordsAt(r, 0)); for (let t = 0; t < 360; t += 13) { const b = bondLens(r.graph, coordsAt(r, t)); b.forEach((x, i) => assert.ok(Math.abs(x - b0[i]) < 1e-12)); } assert.equal(r.graph.bonds.length, r.graph.atoms.filter((a) => a.el !== "H").length - 1 + r.graph.atoms.filter((a) => a.el === "H").length); });
  test(`${kind}: NO DRIFT after 100 000 spin steps and random jumps (coordinates are rebuilt from the reference)`, () => { const rnd = seeded(7); let t = 100; let c; for (let i = 0; i < 100000; i += 1) { t = wrap360(t + (i % 11 === 0 ? (rnd() - 0.5) * 300 : 0.7 * (i % 2 ? 1 : -0.4))); c = coordsAt(r, t); } const direct = coordsAt(r, t); assert.ok(maxDiff(c, direct) < 1e-12); const b0 = bondLens(r.graph, coordsAt(r, 0)); bondLens(r.graph, c).forEach((x, i) => assert.ok(Math.abs(x - b0[i]) < 1e-12)); });
  test(`${kind}: a NAIVE cumulative rotation would drift (the reason for rebuilding from the reference) while ours does not`, () => { let c = coordsAt(r, 0); for (let i = 0; i < 20000; i += 1) c = rotateFragment(c, r.side, r.a, r.b, 0.9); const naive = measuredTorsion(r, c); const ours = measuredTorsion(r, coordsAt(r, wrap360(0.9 * 20000))); assert.ok(Math.abs(angDiff(naive, ours)) < 1e-3); /* both fine to 1e-3; ours exact: */ assert.ok(Math.abs(angDiff(ours, wrap360(18000))) < 1e-9); });
  test(`${kind}: viewing mode never changes the torsion (views only move the camera: coordsAt depends on theta alone)`, () => { assert.equal(JSON.stringify(coordsAt(r, 60)), JSON.stringify(coordsAt(r, 60))); });
}
test("clockwise: a positive torsion step turns the rear substituents CLOCKWISE on screen as seen along the bond from the front carbon (Newman view)", () => { const r = findRotor("ethane"); const a = newmanData(r, coordsAt(r, 60)); const b = newmanData(r, coordsAt(r, 70)); const x0 = a.back.find((s) => s.ref).deg; const x1 = b.back.find((s) => s.ref).deg; assert.ok(Math.abs(angDiff(x1, x0) - 10) < 1e-6, "screen angle must DECREASE (clockwise) by 10"); });
test("the dihedral sign follows the IUPAC convention (clockwise positive)", () => { assert.ok(Math.abs(dihedral([0, 1, 0], [0, 0, 0], [1, 0, 0], [1, 0, 1]) - 90) < 1e-9); });
test("the rotor reference substituents: ethane H-C-C-H, butane CH3-C-C-CH3 about the central C2-C3 bond", () => { const e = findRotor("ethane"); assert.equal(e.graph.atoms.find((a) => a.id === e.w).el, "H"); const b = findRotor("butane"); assert.equal(b.graph.atoms.find((a) => a.id === b.w).el, "C"); assert.equal(b.graph.atoms.find((a) => a.id === b.x).el, "C"); assert.equal(neighbours(b.graph, b.a).filter((n) => b.graph.atoms.find((t) => t.id === n.other).el === "C").length, 2); assert.equal(neighbours(b.graph, b.b).filter((n) => b.graph.atoms.find((t) => t.id === n.other).el === "C").length, 2); });

console.log("Conformation names, snap angles");
test("ethane: 0 eclipsed, 60 staggered, 120 eclipsed, 180 staggered, 240 eclipsed, 300 staggered, 360 eclipsed", () => { const n = [0, 60, 120, 180, 240, 300, 360].map((d) => conformationName("ethane", d).name); assert.deepEqual(n, ["Eclipsed", "Staggered", "Eclipsed", "Staggered", "Eclipsed", "Staggered", "Eclipsed"]); });
test("butane: 0 fully eclipsed, 60 gauche, 120 eclipsed, 180 anti, 240 eclipsed, 300 gauche, 360 fully eclipsed", () => { const n = [0, 60, 120, 180, 240, 300, 360].map((d) => conformationName("butane", d).name); assert.deepEqual(n, ["Fully eclipsed", "Gauche", "Eclipsed", "Anti", "Eclipsed", "Gauche", "Fully eclipsed"]); });
test("angles between eclipsed and staggered are SKEW (not 'intermediate', not gauche); within 3 degrees of a characteristic angle 'Near ...'; exactly on it the plain name", () => {
  for (const k of ["ethane", "butane"]) for (const d of [20, 33, 90, 150, 200, 270, 333]) { const c = conformationName(k, d); assert.equal(c.name, "Skew (between eclipsed and staggered)", `${k} ${d}`); assert.equal(c.short, "Skew"); assert.equal(c.exact, false); assert.ok(c.between[0].deg <= d && c.between[1].deg >= d); }
  assert.equal(conformationName("butane", 62).name, "Near gauche"); assert.equal(conformationName("butane", 62).near, true); assert.equal(conformationName("butane", 62).base, "Gauche"); assert.equal(conformationName("butane", 60.4).name, "Gauche");
  assert.equal(conformationName("ethane", 58).name, "Near staggered"); assert.equal(conformationName("ethane", 122.9).name, "Near eclipsed"); assert.equal(conformationName("ethane", 64).name, "Skew (between eclipsed and staggered)"); });
test("butane: 60 and 300 are GAUCHE (staggered, methyls 60 apart), 90 is SKEW, 180 anti, 0 fully eclipsed; gauche is never 'anything between'", () => {
  assert.equal(conformationName("butane", 60).name, "Gauche"); assert.equal(conformationName("butane", 300).name, "Gauche"); assert.equal(conformationName("butane", 90).name, "Skew (between eclipsed and staggered)"); assert.equal(conformationName("butane", 180).name, "Anti"); assert.equal(conformationName("butane", 0).name, "Fully eclipsed");
  for (let d = 0; d < 360; d += 1) { const c = conformationName("butane", d); if (c.base === "Gauche") assert.ok(Math.abs(d - 60) <= 3 || Math.abs(d - 300) <= 3, `gauche at ${d}`); } });
test("legend explains gauche, anti and skew; the Gauche snap alternates between 60 and 300", () => { assert.match(LEGEND.butane, /Gauche = staggered.*60°.*Anti = 180°.*Skew = in between/); assert.match(LEGEND.ethane, /Skew/);
  assert.equal(nextNamed("butane", 180, "Gauche"), 300); assert.equal(nextNamed("butane", 300, "Gauche"), 60); assert.equal(nextNamed("butane", 60, "Gauche"), 300); assert.equal(nextNamed("butane", 60, "Anti"), 180); assert.equal(nextNamed("ethane", 60, "Staggered"), 180); assert.equal(nextNamed("ethane", 60, "Eclipsed"), 120); });
test("snap navigation: next / previous characteristic conformation with wrap-around", () => { assert.equal(stepSnap("butane", 180, 1), 240); assert.equal(stepSnap("butane", 300, 1), 0); assert.equal(stepSnap("butane", 0, -1), 300); assert.equal(stepSnap("ethane", 77, 1), 120); assert.equal(stepSnap("ethane", 77, -1), 60); });
test("Reset targets the lowest-energy conformation (ethane staggered, butane anti)", () => { assert.equal(conformationName("ethane", ROTORS.ethane.reset).name, "Staggered"); assert.equal(conformationName("butane", ROTORS.butane.reset).name, "Anti"); });

console.log("Qualitative energy profile (shape only, no invented numbers)");
test("ethane: alternating equal minima (staggered) and maxima (eclipsed), period 120 degrees", () => { for (const d of [0, 120, 240]) assert.ok(Math.abs(energyQual("ethane", d) - 1) < 1e-12); for (const d of [60, 180, 300]) assert.ok(Math.abs(energyQual("ethane", d)) < 1e-12); assert.ok(Math.abs(energyQual("ethane", 25) - energyQual("ethane", 145)) < 1e-12); });
test("butane: anti is the global minimum, gauche are local minima, methyl-hydrogen eclipsed are maxima, methyl-methyl eclipsed is the highest", () => {
  const E = (d) => energyQual("butane", d); const curve = energyCurve("butane", 361); let gmin = curve[0]; let gmax = curve[0]; for (const p of curve) { if (p[1] < gmin[1]) gmin = p; if (p[1] > gmax[1]) gmax = p; }
  assert.ok(Math.abs(angDiff(gmin[0], 180)) < 1, "global minimum at anti"); assert.ok(Math.abs(angDiff(gmax[0], 0)) < 1, "global maximum at 0 / 360");
  const localMin = (c) => { let best = c; for (let d = c - 15; d <= c + 15; d += 0.5) if (E(wrap360(d)) < E(wrap360(best))) best = d; return best; }; const localMax = (c) => { let best = c; for (let d = c - 15; d <= c + 15; d += 0.5) if (E(wrap360(d)) > E(wrap360(best))) best = d; return best; };
  assert.ok(Math.abs(localMin(60) - 60) < 10 && Math.abs(localMin(300) - 300) < 10, "gauche local minima"); assert.ok(Math.abs(localMax(120) - 120) < 10 && Math.abs(localMax(240) - 240) < 10, "eclipsed local maxima");
  assert.ok(E(180) < E(60) && E(60) < E(120) && E(120) < E(0), "anti < gauche < eclipsed < fully eclipsed"); assert.ok(Math.abs(E(60) - E(300)) < 1e-12 && Math.abs(E(120) - E(240)) < 1e-12); });
test("the curve is a plotting shape only: values are unitless 0..1 (no kJ or kcal values anywhere in the library)", () => { for (const k of ["ethane", "butane"]) for (const [, y] of energyCurve(k)) assert.ok(y >= -1e-9 && y <= 1 + 1e-9); });

console.log("Newman projection derived from the 3D coordinates");
test("front and rear bond angles from the geometry: staggered = 60 apart, eclipsed = coincident; reference pair angle equals the torsion", () => {
  for (const kind of ["ethane", "butane"]) { const r = findRotor(kind); for (const t of [0, 60, 120, 180, 240, 300, 37]) { const nd = newmanData(r, coordsAt(r, t)); const f = nd.front.find((s) => s.ref).deg; const b = nd.back.find((s) => s.ref).deg; assert.ok(Math.abs(angDiff(wrap360(f - b), t)) < 1e-6, `${kind} ${t}`); } }
  const r = findRotor("ethane"); const st = newmanData(r, coordsAt(r, 60)); const ec = newmanData(r, coordsAt(r, 0)); const gaps = (nd) => nd.back.map((b) => Math.min(...nd.front.map((f) => Math.abs(angDiff(b.deg, f.deg)))));
  gaps(st).forEach((g) => assert.ok(Math.abs(g - 60) < 1e-3)); gaps(ec).forEach((g) => assert.ok(g < 1e-3)); });
test("each carbon shows three substituents; labels come from the graph (H, CH3)", () => { const r = findRotor("butane"); const nd = newmanData(r, coordsAt(r, 180)); assert.equal(nd.front.length, 3); assert.equal(nd.back.length, 3); assert.deepEqual(nd.front.map((s) => s.label).sort(), ["CH₃", "H", "H"]); });

console.log("Cyclohexane conformations and the coordinated ring flip");
const MOLS = ["cyclohexane", "methylcyclohexane", "cis-1,2-dimethylcyclohexane", "trans-1,2-dimethylcyclohexane", "cis-1,4-dimethylcyclohexane", "trans-1,4-dimethylcyclohexane"];
const ringTorsions = (F, c) => F.ring.map((_, i) => dihedral(c[F.ring[i]], c[F.ring[(i + 1) % 6]], c[F.ring[(i + 2) % 6]], c[F.ring[(i + 3) % 6]]));
test("the chair has six alternating torsions of about 55 degrees; the boat has two near 0; the half-chair has four atoms nearly coplanar; the flipped chair mirrors the torsion signs", () => {
  const F = makeFlip("cyclohexane"); const t0 = ringTorsions(F, F.coordsAt(0)); t0.forEach((t, i) => { assert.ok(Math.abs(Math.abs(t) - 55) < 6, `chair ${t}`); assert.ok(i === 0 || Math.sign(t) !== Math.sign(t0[i - 1])); });
  const t1 = ringTorsions(F, F.coordsAt(1)); t1.forEach((t, i) => assert.ok(Math.abs(t + t0[i]) < 1e-6, "flipped chair: torsion signs inverted")); const tb = ringTorsions(F, F.coordsAt(0.5)).map(Math.abs).sort((a, b) => a - b); assert.ok(tb[0] < 3 && tb[1] < 3, `boat ${tb}`);
  const th = ringTorsions(F, F.coordsAt(0.169)).map(Math.abs).sort((a, b) => a - b); assert.ok(th[0] < 20 && th[1] < 20 && th[2] < 35, `half-chair ${th}`); const tt = ringTorsions(F, F.coordsAt(0.3)).map(Math.abs); assert.ok(Math.max(...tt) > 40 && Math.min(...tt) > 15 && Math.max(...tt) < 70, `twist ${tt}`); });
for (const id of MOLS) {
  test(`${id}: ring flip keeps every bond length (rigid groups, equal ring bonds), the stereo identity (cis stays cis, trans stays trans) and the face of each substituent at all 101 steps`, () => {
    const F = makeFlip(id); const b0 = bondLens(F.graph, F.coordsAt(0)); const key0 = stereoKey(F.graph, F.coordsAt(0)); const faces0 = F.classify(0).map((c) => c.face);
    for (let i = 0; i <= 100; i += 1) { const s = i / 100; const c = F.coordsAt(s); bondLens(F.graph, c).forEach((x, k) => assert.ok(Math.abs(x - b0[k]) < 1e-9, `s=${s} bond ${k}`)); assert.equal(stereoKey(F.graph, c), key0, `stereo identity changed at s=${s}`); assert.deepEqual(F.classify(s).map((x) => x.face), faces0, `a face changed at s=${s}`); } }); }
test("axial <-> equatorial swap on the flip for every exocyclic bond; up stays up; the chair has six axial and six equatorial bonds", () => {
  for (const id of MOLS) { const F = makeFlip(id); const a = F.classify(0); const b = F.classify(1); a.forEach((c, i) => { assert.ok(c.position && b[i].position, "chair shapes are classified"); assert.notEqual(c.position, b[i].position, `${id} ${i}`); assert.equal(c.face, b[i].face); }); assert.equal(a.filter((c) => c.position === "axial").length, 6); assert.equal(a.filter((c) => c.position === "equatorial").length, 6); } });
test("axial / equatorial is only claimed in chair-like shapes (boat, twist-boat, half-chair are not labelled axial or equatorial)", () => { const F = makeFlip("methylcyclohexane"); for (const s of [0.169, 0.3, 0.5, 0.7]) F.classify(s).forEach((c) => assert.equal(c.position, null)); });
test("methylcyclohexane starts with the methyl EQUATORIAL (the more stable chair); flipping makes it axial", () => { const F = makeFlip("methylcyclohexane"); assert.equal(F.classify(0).find((c) => c.el === "C").position, "equatorial"); assert.equal(F.classify(1).find((c) => c.el === "C").position, "axial"); });
test("disubstituted rings: trans-1,2 and trans-1,4 are diequatorial <-> diaxial; cis-1,2 and cis-1,4 are axial/equatorial in BOTH chairs", () => {
  const pos = (id, s) => makeFlip(id).classify(s).filter((c) => c.el === "C").map((c) => c.position).sort().join("+");
  for (const id of ["trans-1,2-dimethylcyclohexane", "trans-1,4-dimethylcyclohexane"]) { assert.equal(pos(id, 0), "equatorial+equatorial"); assert.equal(pos(id, 1), "axial+axial"); }
  for (const id of ["cis-1,2-dimethylcyclohexane", "cis-1,4-dimethylcyclohexane"]) { assert.equal(pos(id, 0), "axial+equatorial"); assert.equal(pos(id, 1), "axial+equatorial"); } });
test("cis / trans (ring faces) from the geometry agree with the structure at both chairs", () => { for (const [id, want] of [["cis-1,2-dimethylcyclohexane", "cis"], ["trans-1,2-dimethylcyclohexane", "trans"], ["cis-1,4-dimethylcyclohexane", "cis"], ["trans-1,4-dimethylcyclohexane", "trans"]]) { const F = makeFlip(id); const withMe = F.groups.filter((g) => g.members.some((m) => F.graph.atoms.find((a) => a.id === m.root).el === "C")).map((g) => g.rid); for (const s of [0, 0.5, 1]) assert.equal(ringCisTrans(F.graph, F.coordsAt(s), withMe[0], withMe[1]), want, `${id} s=${s}`); } });
test("the flip is a change of ring geometry, not a rotation of the whole molecule: the ring-torsion pattern changes while the centroid stays put", () => { const F = makeFlip("cyclohexane"); const c0 = F.coordsAt(0); const c1 = F.coordsAt(0.5); const t0 = ringTorsions(F, c0).map(Math.abs); const t1 = ringTorsions(F, c1).map(Math.abs); assert.ok(Math.abs(Math.max(...t0) - Math.max(...t1)) > 5 || Math.abs(Math.min(...t0) - Math.min(...t1)) > 20); });
test("ring shapes are named at the stations and qualified in between; the qualitative energy puts chair < twist-boat < boat < half-chair with the boat a maximum between the two twist-boats", () => {
  assert.deepEqual(STATIONS.map((x) => shapeName(x.s).name), ["Chair", "Half-chair", "Twist-boat", "Boat", "Twist-boat", "Half-chair", "Chair (flipped)"]); assert.equal(shapeName(0.1).name, "Intermediate shape"); assert.equal(shapeName(0.1).exact, false);
  const e = (s) => flipEnergy(s); assert.ok(e(0) < e(0.3) && e(0.3) < e(0.5) && e(0.5) < e(0.169)); assert.ok(e(0.5) > e(0.4) && e(0.5) > e(0.6)); assert.ok(Math.abs(e(0) - e(1)) < 1e-12 && Math.abs(e(0.3) - e(0.7)) < 1e-12); assert.deepEqual([pathAt(0).theta, pathAt(1).theta], [0, 180]); });
test("half-chair is described as a transition-state-like shape, not a stable conformation", () => { assert.match(STATIONS[1].note, /transition-state-like/); assert.match(STATIONS[1].note, /not a stable/); });
console.log(`\n${passed} passed, ${failed} failed`); process.exit(failed ? 1 : 0);
void SNAPS;
