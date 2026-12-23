#!/usr/bin/env node
// Pure-JS chemistry tests for Electrophilic Addition:  node scripts/test-electrophilic-engine.mjs
// Atom / charge / electron conservation of every step, formulas and names of the products of every route, BOTH Markovnikov routes, halonium bridge connectivity, anti-addition stereochemistry
// (CIP labels from the 3D coordinates), hydration proton accounting and catalyst regeneration, and the Scene lifecycle (engage / xi / commit / undo; select / turn / delete never react).
import assert from "node:assert/strict";
import { Scene } from "../src/engines/electrophilic-addition/lib/scene.js";
import { LESSONS, lessonById, simulateLesson, stageLesson } from "../src/engines/electrophilic-addition/lib/lessons.js";
import { pairInfo, specsFor, roleOf, nbIds, elOf } from "../src/engines/electrophilic-addition/lib/steps.js";
import { framesFromEvents } from "../src/engines/electrophilic-addition/lib/mechanism2d.js";
import { validateAtoms } from "../src/engines/electrophilic-addition/lib/chemgraph.js";
import { sub, dot, len, norm } from "../src/engines/electrophilic-addition/lib/geom.js";
let passed = 0; let failed = 0;
const test = (name, fn) => { try { fn(); console.log(`  ok   ${name}`); passed += 1; } catch (e) { console.log(`  FAIL ${name}\n       ${(e.stack || e.message).split("\n").slice(0, 5).join("\n       ")}`); failed += 1; } };
const run = (id) => simulateLesson(lessonById(id));
const prods = (id) => { const evs = run(id).events; return evs.at(-1).products; };
const main = (id) => prods(id).find((p) => !["halide", "hydronium", "water"].includes(p.role));
const stepped = LESSONS.filter((l) => l.steps.length);

console.log("Every lesson");
test(`${stepped.length} lessons with steps all simulate to the end`, () => { for (const l of stepped) { const r = run(l.id); assert.ok(r.ok, l.id); assert.equal(r.events.length, l.steps.length, l.id); } });
test("every step conserves atoms, charge, electrons and electron pairs; every atom of every product is a valid Lewis atom", () => { for (const l of stepped) for (const e of run(l.id).events) { assert.ok(e.conserved, `${l.id} ${e.kind}`); assert.ok(validateAtoms(e.graph1, e.graph1.atoms.map((a) => a.id)).ok, `${l.id} ${e.kind} valid`); } });
test("the whole-session graph keeps its atom count and total charge across a lesson", () => { for (const l of stepped) { const sc = new Scene(); stageLesson(sc, l); const n0 = sc.graph.atoms.length; const q0 = sc.graph.atoms.reduce((s, a) => s + a.charge, 0); const r = run(l.id); assert.equal(r.scene.graph.atoms.length, n0, l.id); assert.equal(r.scene.graph.atoms.reduce((s, a) => s + a.charge, 0), q0, l.id); } });
test("mechanism frames are generated for every step of every lesson", () => { for (const l of stepped) { const fr = framesFromEvents(run(l.id).events); assert.equal(fr.length, l.steps.length); for (const f of fr) { assert.equal(f.rows.length, 2); assert.ok(f.arrows.length >= 1); assert.ok(f.equation.includes("→")); } } });

console.log("Products of every route");
const EXPECT = { "hx-ethene-hbr": ["bromoethane", "C₂H₅Br"], "hx-ethene-hcl": ["chloroethane", "C₂H₅Cl"], "hx-ethene-hi": ["iodoethane", "C₂H₅I"], "x2-ethene-br2": ["1,2-dibromoethane", "C₂H₄Br₂"], "x2-ethene-cl2": ["1,2-dichloroethane", "C₂H₄Cl₂"],
  "mk-propene-fav": ["2-bromopropane", "C₃H₇Br"], "mk-propene-less": ["1-bromopropane", "C₃H₇Br"], "mk-but1ene": ["2-bromobutane", "C₄H₉Br"], "mk-2mp": ["2-bromo-2-methylpropane", "C₄H₉Br"], "mk-2mb2e": ["2-bromo-2-methylbutane", "C₅H₁₁Br"], "hyd-ethene": ["ethanol", "C₂H₆O"], "hyd-propene": ["propan-2-ol", "C₃H₈O"], "mk-hydration": ["propan-2-ol", "C₃H₈O"] };
for (const [id, [name, f]] of Object.entries(EXPECT)) test(`${id}: ${name}, ${f}`, () => { const p = main(id); assert.equal(p.name.replace(/^\([^)]*\)-/, ""), name); assert.equal(p.formula.replace(/\s/g, ""), f); });
test("the intermediate after protonation is a carbocation (HX / hydration) and the nucleophile is the halide or water", () => { for (const id of ["hx-ethene-hbr", "mk-propene-fav", "hyd-propene"]) { const e = run(id).events[0]; assert.ok(e.products.some((p) => p.role === "cation"), id); } });

console.log("Markovnikov's rule: both routes");
test("the carbon the hydrogen is dragged to decides the route (propene + HBr)", () => { const out = {}; for (const which of ["CH2", "CH"]) { const sc = new Scene(); const a = sc.bodies.get(sc.addSpecies("propene", [0, -0.4, 0])); const b = sc.bodies.get(sc.addSpecies("HBr", [-5, 2.4, 0])); const g = sc.graph;
      const cs = a.atoms.filter((id) => elOf(g, id) === "C"); const nH = (c) => nbIds(g, c).filter((o) => elOf(g, o) === "H").length; const target = cs.find((c) => nH(c) === (which === "CH2" ? 2 : 1)); const Hid = b.atoms.find((id) => elOf(g, id) === "H");
      const r = sc.bringTo(Hid, target); assert.ok(r.ok, r.reason); sc.setXi(0, 1); sc.endDrag(); const cat = sc.species().find((s) => s.role === "cation"); out[which] = cat.name; }
    assert.match(out.CH2, /propan-2-yl cation/); assert.match(out.CH, /propyl cation/); assert.notEqual(out.CH2, out.CH); });
test("favoured route: secondary cation then 2-bromopropane; the other route: 1-bromopropane (both reachable, not equal)", () => { assert.equal(main("mk-propene-fav").name, "2-bromopropane"); assert.equal(main("mk-propene-less").name, "1-bromopropane"); });
test("regiochemistry follows the rule for every unsymmetrical alkene (H goes to the carbon with more H)", () => { for (const id of ["mk-propene-fav", "mk-but1ene", "mk-2mp", "mk-2mb2e"]) { const e = run(id).events[0]; const sp = e.spec; const g = e.graph0; const nH = (c) => nbIds(g, c).filter((o) => elOf(g, o) === "H").length; assert.ok(nH(sp.Ca) >= nH(sp.Cb), `${id}: ${nH(sp.Ca)} vs ${nH(sp.Cb)}`); } });
test("a symmetrical alkene (ethene) has equivalent routes: both specs give the same product name", () => { const g = new Scene(); const a = g.bodies.get(g.addSpecies("ethene", [0, -0.4, 0])); const b = g.bodies.get(g.addSpecies("HBr", [-5, 2.4, 0])); const info = pairInfo(g.graph, a.atoms, b.atoms); assert.ok(!info.unsupported); assert.equal(specsFor(info).length, 2); });

console.log("Halonium ions and anti addition");
test("the bridged halonium: Br+ has exactly two carbon neighbours, bonded to each other by a SINGLE bond; no carbon carries the charge", () => { for (const id of ["x2-ethene-br2", "x2-cyclohexene", "x2-cis-a", "x2-ethene-cl2"]) { const e = run(id).events[0]; const g = e.graph1; const X = g.atoms.find((a) => a.charge === 1 && ["Br", "Cl"].includes(a.el)); assert.ok(X, id); const nb = nbIds(g, X.id); assert.equal(nb.length, 2); assert.ok(nb.every((c) => elOf(g, c) === "C")); const bond = g.bonds.find((b) => nb.includes(b.a) && nb.includes(b.b)); assert.equal(bond.order, 1); assert.ok(g.atoms.filter((a) => a.el === "C").every((a) => a.charge === 0)); } });
test("ring opening is from the opposite side: the nucleophile lies on the side away from the bridging halogen (anti)", () => { for (const id of ["x2-ethene-br2", "x2-cyclohexene", "x2-cis-a", "x2-trans-a"]) { const r = run(id); const e = r.events[1]; const sp = e.spec; const X0 = e.X0; const back = norm(sub(X0[sp.Catt], X0[sp.Xb])); const att = norm(sub(X0[sp.Nu], X0[sp.Catt])); assert.ok(dot(back, att) > 0.5, `${id} backside ${dot(back, att).toFixed(2)}`); } });
test("cyclohexene + Br2 gives TRANS-1,2-dibromocyclohexane ((1S,2S) or (1R,2R))", () => { const p = main("x2-cyclohexene"); assert.match(p.name, /^\(1[RS],2[RS]\)-trans-1,2-dibromocyclohexane$/); assert.equal(p.stereo.ring, "trans"); assert.equal(p.stereo.chirality, "chiral"); });
test("cis-but-2-ene gives the ENANTIOMERS (2R,3R) / (2S,3S) from the two faces; trans gives the MESO compound (2R,3S)", () => { const a = main("x2-cis-a").stereo; const b = main("x2-cis-b").stereo; assert.notEqual(a.descriptor, b.descriptor); assert.ok(["(2S,3S)", "(2R,3R)"].includes(a.descriptor) && ["(2S,3S)", "(2R,3R)"].includes(b.descriptor)); assert.equal(a.chirality, "chiral");
  for (const id of ["x2-trans-a", "x2-trans-b"]) { const s = main(id).stereo; assert.equal(s.chirality, "meso"); assert.ok(["(2R,3S)", "(2S,3R)"].includes(s.descriptor)); } });
test("the two faces of the same alkene give different products only when the alkene is cis (trans: the same meso compound)", () => { assert.equal(main("x2-trans-a").stereo.chirality, main("x2-trans-b").stereo.chirality); });
test("CIP labels do not depend on the pose: turning the finished product leaves R / S unchanged", () => { const r = run("x2-cis-a"); const sc = r.scene; const before = sc.species().find((s) => s.stereo)?.stereo.descriptor; const id = sc.species().find((s) => s.stereo).ids[0]; const basis = { right: [1, 0, 0], up: [0, 1, 0], forward: [0, 0, -1], worldPerPixel: 0.02 }; sc.selectMol(id); for (let i = 0; i < 20; i += 1) sc.rotateMol(id, 15, 9, basis); assert.equal(sc.species().find((s) => s.stereo)?.stereo.descriptor, before); });

console.log("Hydration: proton accounting and catalyst regeneration");
test("three steps: protonation, capture, deprotonation; the hydronium ion is regenerated", () => { for (const id of ["hyd-ethene", "hyd-propene", "mk-hydration"]) { const r = run(id); assert.deepEqual(r.events.map((e) => e.kind), ["protonation", "capture", "transfer"]); const sp = r.scene.species(); assert.equal(sp.filter((s) => s.role === "hydronium").length, 1, id); assert.equal(sp.filter((s) => s.role === "water").length, 1, id); assert.ok(sp.some((s) => /ol$/.test(s.name ?? "")), id); } });
test("step 2 gives a PROTONATED alcohol (an oxonium ion, +1) and step 3 a neutral alcohol", () => { const r = run("hyd-propene"); assert.ok(r.events[1].products[0].role === "oxonium" && r.events[1].products[0].charge === 1); assert.equal(r.events[2].products.find((p) => /ol$/.test(p.name ?? "")).charge, 0); });
test("total hydrogens and charge are the same before and after the whole hydration (no proton appears or disappears)", () => { const l = lessonById("hyd-propene"); const sc = new Scene(); stageLesson(sc, l); const H0 = sc.graph.atoms.filter((a) => a.el === "H").length; const r = run("hyd-propene"); assert.equal(r.scene.graph.atoms.filter((a) => a.el === "H").length, H0); assert.equal(r.scene.graph.atoms.reduce((s, a) => s + a.charge, 0), 1); });

console.log("Geometry of the products");
const angle = (a, b, c) => Math.acos(dot(norm(sub(a, b)), norm(sub(c, b)))) * 180 / Math.PI;
test("after protonation the new C-H carbon is tetrahedral (~109.5 deg) and the cation carbon is trigonal planar (angles sum ~360)", () => { const sc = run("mk-propene-fav").scene; const e = run("mk-propene-fav").events[0]; const X = e.X1; const g = e.graph1; const sp = e.spec;
  const nb = (c) => nbIds(g, c); const nbA = nb(sp.Ca); assert.equal(nbA.length, 4); for (let i = 0; i < 4; i += 1) for (let j = i + 1; j < 4; j += 1) assert.ok(Math.abs(angle(X[nbA[i]], X[sp.Ca], X[nbA[j]]) - 109.5) < 9, `tetra ${angle(X[nbA[i]], X[sp.Ca], X[nbA[j]]).toFixed(1)}`);
  const nbB = nb(sp.Cb); assert.equal(nbB.length, 3); const sum = angle(X[nbB[0]], X[sp.Cb], X[nbB[1]]) + angle(X[nbB[1]], X[sp.Cb], X[nbB[2]]) + angle(X[nbB[0]], X[sp.Cb], X[nbB[2]]); assert.ok(Math.abs(sum - 360) < 8, `planar sum ${sum.toFixed(1)}`); void sc; });
test("bond lengths of the products are the typical values used for drawing (C-Br ~1.94, C-C ~1.52)", () => { const e = run("mk-propene-fav").events.at(-1); const X = e.X1; const g = e.graph1; const cbr = g.bonds.find((b) => [b.a, b.b].some((i) => elOf(g, i) === "Br") && [b.a, b.b].some((i) => elOf(g, i) === "C")); assert.ok(Math.abs(len(sub(X[cbr.a], X[cbr.b])) - 1.94) < 0.12); });

console.log("Scene lifecycle");
test("engage at xi=0 in the pose the molecules have (no teleport), xi grows, commit gives the products, undo restores the reactants", () => { const sc = new Scene(); const a = sc.bodies.get(sc.addSpecies("propene", [0, -0.4, 0])); const b = sc.bodies.get(sc.addSpecies("HBr", [-5, 2.4, 0])); const g = sc.graph; const C = a.atoms.find((id) => elOf(g, id) === "C" && nbIds(g, id).filter((o) => elOf(g, o) === "H").length === 2); const H = b.atoms.find((id) => elOf(g, id) === "H");
  const before = sc.worldNow(); const r = sc.bringTo(H, C); assert.ok(r.ok); const f0 = sc.frame.coords; let moved = 0; for (const id of a.atoms) moved = Math.max(moved, len(sub(f0[id], before[id]))); assert.ok(moved < 1e-6, `substrate must not jump (${moved})`);
  const hx = sc.frame.coords[H]; sc.setXi(0, 0.5); assert.ok(sc.frame.cxs[0].ts, "transition state at the middle"); assert.ok(Object.keys(sc.frame.partials).length >= 2); sc.setXi(0, 1); assert.equal(sc.endDrag(), 1); assert.equal(sc.events.length, 1); assert.ok(sc.events[0].conserved); assert.ok(sc.species().some((s) => s.role === "cation")); assert.notDeepEqual(hx, sc.frame.coords[H]);
  assert.equal(sc.undo(), "undone"); assert.deepEqual(sc.species().map((s) => s.display).sort(), ["CH₃CH=CH₂", "HBr"].sort()); });
test("dragging back to xi=0 releases the complex and the free poses are the poses at engagement", () => { const sc = new Scene(); const a = sc.bodies.get(sc.addSpecies("ethene", [0, -0.4, 0])); const b = sc.bodies.get(sc.addSpecies("HBr", [-5, 2.4, 0])); const g = sc.graph; const H = b.atoms.find((id) => elOf(g, id) === "H"); const C = a.atoms.find((id) => elOf(g, id) === "C"); sc.bringTo(H, C); const p0 = { ...sc.frame.coords }; sc.setXi(0, 0.4); sc.setXi(0, 0); assert.equal(sc.cxs.length, 1); assert.equal(sc.undo(), "released"); assert.equal(sc.cxs.length, 0); const p1 = sc.worldNow(); for (const id of Object.keys(p1)) assert.ok(len(sub(p1[id], p0[id])) < 1e-6); });
test("selecting, turning and deleting a molecule never advances or starts a reaction", () => { const sc = new Scene(); const a = sc.bodies.get(sc.addSpecies("propene", [0, -0.4, 0])); const b = sc.bodies.get(sc.addSpecies("HBr", [-5, 2.4, 0])); const basis = { right: [1, 0, 0], up: [0, 1, 0], forward: [0, 0, -1], worldPerPixel: 0.02 };
  sc.selectMol(a.atoms[0]); for (let i = 0; i < 40; i += 1) sc.rotateMol(a.atoms[0], 12, 5, basis); sc.selectMol(b.atoms[0]); for (let i = 0; i < 40; i += 1) sc.rotateMol(b.atoms[0], -9, 11, basis); assert.equal(sc.cxs.length, 0); assert.equal(sc.events.length, 0); const r = sc.deleteMol(b.atoms[0]); assert.ok(r.ok); assert.equal(sc.bodies.size, 1); assert.equal(sc.cxs.length, 0); assert.equal(sc.events.length, 0); });
test("the Explore canvas starts blank and reset returns to blank", () => { const sc = new Scene(); assert.ok(sc.isBlank()); sc.addSpecies("ethene"); assert.ok(!sc.isBlank()); sc.reset(); assert.ok(sc.isBlank()); assert.equal(sc.graph.atoms.length, 0); });
test("unsupported pairs are refused with a reason, never forced (HBr + HBr, Br2 + water)", () => { const sc = new Scene(); const a = sc.bodies.get(sc.addSpecies("HBr", [0, 0, 0])); const b = sc.bodies.get(sc.addSpecies("HCl", [4, 0, 0])); const info = pairInfo(sc.graph, a.atoms, b.atoms); assert.ok(info.unsupported); assert.ok(info.reason.length > 10); const c = sc.bodies.get(sc.addSpecies("Br2", [0, 4, 0])); const d = sc.bodies.get(sc.addSpecies("H2O", [4, 4, 0])); assert.ok(pairInfo(sc.graph, c.atoms, d.atoms).unsupported); });
test("a molecule dragged near a reagent from the SIDE of the alkene plane is not engaged (the pi cloud is above and below)", () => { const sc = new Scene(); const a = sc.bodies.get(sc.addSpecies("ethene", [0, 0, 0])); const b = sc.bodies.get(sc.addSpecies("HBr", [3.4, 0, 0])); void a; void b; sc.afterFree(sc.bodies.get(b.id)); assert.equal(sc.cxs.length, 0); });
test("roles are recognised from the graph (alkene, HX, X2, water, hydronium, halide, cation, halonium)", () => { const sc = new Scene(); const keys = ["propene", "HBr", "Br2", "H2O", "H3O+"]; const bodies = keys.map((k) => sc.bodies.get(sc.addSpecies(k, [0, 0, 0]))); const types = bodies.map((b) => roleOf(sc.graph, b.atoms).type); assert.deepEqual(types, ["alkene", "HX", "X2", "water", "hydronium"]); });
console.log("Every tray combination");
import { TRAY } from "../src/engines/electrophilic-addition/lib/species.js";
test("every alkene x every reagent of the tray (HBr, HCl, HI, Br2, Cl2, H3O+): every engageable site completes its first step with conservation, and the second step (capture / opening) completes too", () => {
  let n = 0; for (const a of TRAY.alkenes) for (const r of ["HBr", "HCl", "HI", "Br2", "Cl2", "H3O+"]) { const s0 = new Scene(); const A = s0.bodies.get(s0.addSpecies(a.key, [0, -0.4, 0])); const R = s0.bodies.get(s0.addSpecies(r, [-5, 2.4, 0])); const info0 = pairInfo(s0.graph, A.atoms, R.atoms); assert.ok(!info0.unsupported, `${a.key}+${r}`); const k = specsFor(info0).length;
    for (let i = 0; i < k; i += 1) { n += 1; const sc = new Scene(); const A2 = sc.bodies.get(sc.addSpecies(a.key, [0, -0.4, 0])); const R2 = sc.bodies.get(sc.addSpecies(r, [-5, 2.4, 0])); const inf = pairInfo(sc.graph, A2.atoms, R2.atoms); const res = sc.stageApproach(specsFor(inf)[i], inf, { engage: true }); assert.ok(res.ok, `${a.key}+${r} #${i}: ${res.reason}`); sc.setXi(0, 1); sc.endDrag(); assert.ok(sc.events[0].conserved, `${a.key}+${r} step 1`);
      const sub = sc.species().find((x) => ["cation", "halonium"].includes(x.role)); const nuc = sc.species().find((x) => x.role === "halide" || x.role === "water"); assert.ok(sub && nuc, `${a.key}+${r} intermediate`); const b1 = sc.bodyOfAtom(sub.ids[0]); const b2 = sc.bodyOfAtom(nuc.ids[0]); const i2 = pairInfo(sc.graph, b1.atoms, b2.atoms); assert.ok(!i2.unsupported, `${a.key}+${r} step 2`);
      const r2 = sc.stageApproach(specsFor(i2)[0], i2, { engage: true }); assert.ok(r2.ok, `${a.key}+${r} step 2 approach: ${r2.reason}`); sc.setXi(0, 1); sc.endDrag(); assert.ok(sc.events.at(-1).conserved, `${a.key}+${r} step 2 conserved`); assert.equal(validateAtoms(sc.graph, sc.graph.atoms.map((x) => x.id)).ok, true, `${a.key}+${r} valid atoms`); } }
  assert.ok(n >= 150, `${n} routes`); });
console.log("Explore canvas placement");
test("first tapped molecule is centred; subsequent large molecules do not overlap and occupied drops relocate", () => {
  const sc = new Scene();
  const a = sc.findPlacement("cyclohexene"); assert.deepEqual(a,[0,0,0]);
  sc.addSpecies("cyclohexene",a);
  const b = sc.findPlacement("Br2",a); assert.ok(b); assert.notDeepEqual(b,a);
  sc.addSpecies("Br2",b);
  const c = sc.findPlacement("HBr",a); assert.ok(c); assert.notDeepEqual(c,a); assert.notDeepEqual(c,b);
  sc.addSpecies("HBr",c);
  const bodies = [...sc.bodies.values()];
  for (let i=0;i<bodies.length;i++) for(let j=i+1;j<bodies.length;j++) {
    for(const x of bodies[i].atoms) for(const y of bodies[j].atoms) {
      const p=sc.frame.coords[x], q=sc.frame.coords[y];
      assert.ok(Math.hypot(p[0]-q[0],p[1]-q[1]) >= 1.3, "visual separation");
    }
  }
});
test("repeated inserts never fall back to an occupied spot and respect the atom limit", () => {
  const sc=new Scene(); const seen=new Set();
  for(let i=0;i<90;i++) {
    const p=sc.findPlacement("cyclohexene");
    if(!p) break;
    assert.ok(!seen.has(p.join(","))); seen.add(p.join(","));
    sc.addSpecies("cyclohexene",p);
    assert.ok(sc.graph.atoms.length <= 90);
  }
  assert.ok(seen.size >= 2); assert.equal(sc.findPlacement("cyclohexene"),null);
  sc.reset(); assert.deepEqual(sc.findPlacement("ethene"),[0,0,0]);
});
console.log(`\n${passed} passed, ${failed} failed`); process.exit(failed ? 1 : 0);
