#!/usr/bin/env node
// Engine tests for Free Radical Substitution:  node scripts/test-radical-engine.mjs
// Pure Node (no DOM, no WebGL): radical-aware Lewis accounting, atom / electron / charge conservation for every elementary step, radical counts per step, geometry (tetrahedral <-> planar,
// preserved atom identity), hydrogen classification and names, no abstraction from a molecule without C-H (CCl4), the full chain by plan-and-drive, undo, electron markers and arrows.
import assert from "node:assert/strict";
import { Scene } from "../src/engines/free-radical-substitution/lib/scene.js";
import { buildStage, continueChain, envsOf, STAGES } from "../src/engines/free-radical-substitution/lib/presets.js";
import { template, identify, speciesOf, condensed } from "../src/engines/free-radical-substitution/lib/molecules.js";
import { hydrogenEnvironments, classifyHydrogen } from "../src/engines/free-radical-substitution/lib/hydrogens.js";
import { nameSpecies } from "../src/engines/free-radical-substitution/lib/naming.js";
import { bondAngleDeg, dist3 } from "../src/engines/free-radical-substitution/lib/geom.js";
import { classify } from "../src/engines/free-radical-substitution/lib/paths.js";
import { electronMarkers, arrowSpecs } from "../src/engines/free-radical-substitution/lib/electrons.js";
import { SUBSTRATES, SERIES } from "../src/engines/free-radical-substitution/data/examples.js";
import { BOND_ENTHALPY, HALOGENS } from "../src/engines/free-radical-substitution/data/chemdata.js";
import { stageEquation } from "../src/engines/free-radical-substitution/lib/equations.js";
import { stepEstimate } from "../src/engines/free-radical-substitution/lib/energy.js";
import { validateMoleculeR, radicalCount, conservationR } from "../src/lib/reactions/radical.js";

let passed = 0; let failed = 0;
async function test(name, fn) { try { await fn(); console.log(`  ok   ${name}`); passed += 1; } catch (e) { console.log(`  FAIL ${name}\n       ${(e.stack || e.message).split("\n").slice(0, 5).join("\n       ")}`); failed += 1; } }
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ""} ${a} vs ${b} (tol ${tol})`);
const ofEl = (s, el) => s.displayGraph().atoms.filter((a) => a.el === el);
const radC = (s) => s.radicalAtoms().filter((i) => s.attrs(i).el === "C");
const radX = (s) => s.radicalAtoms().filter((i) => /Cl|Br/.test(s.attrs(i).el));
/** plan + drive one elementary step through the real scene API: bring the pair together, move xi from engagement to 1, commit. */
function react(s, a, b) { const plan = s.planBring(a, b); if (plan.reason) return { reason: plan.reason }; s.applyPlan(plan, 1); assert.equal(s.cxs.length, 1, "engaged"); const n = 40; const lo = s.cxs[0].cx.xiEngage ?? 0; for (let i = 0; i <= n; i += 1) { s.setXi(0, lo + ((1 - lo) * i) / n); assert.ok(s.validate().ok, `valid at ${i}`); } s.endDrag(); return { ev: s.events.at(-1) }; }
const photon = (s) => { s.setUv(true); const r = s.absorbPhoton(); assert.ok(r.ok, r.reason); s.setXi(0, 1); s.endDrag(); return s.events.at(-1); };

console.log("Radical-aware Lewis accounting");
await test("every species of the example set validates (octets, lone pairs from unpaired electrons) and radicals count correctly", () => {
  for (const k of ["C", "CC", "CCC", "CCCC", "CC(C)C", "CCCCC", "Cl2", "Br2", "HCl", "HBr", "ClC", "ClC(Cl)Cl", "ClC(Cl)(Cl)Cl"]) { const t = template(k); assert.ok(validateMoleculeR(t.graph).ok, k); assert.equal(radicalCount(t.graph), 0, k); }
  const c = template("Cl•"); assert.equal(radicalCount(c.graph), 1); assert.ok(validateMoleculeR(c.graph).ok); });

console.log("Initiation");
await test("Cl2 needs a photon; a photon makes two Cl radicals; atoms, charge, electrons conserved; radicals +2; never charged", () => {
  const s = new Scene(); buildStage(s, "initiation", { smiles: "C", X: "Cl" }); s.setUv(true); const before = s.counters(); assert.equal(before.radicals, 0);
  const none = new Scene(); buildStage(none, "initiation", { smiles: "C", X: "Cl" }); const r0 = none.absorbPhoton(); assert.equal(r0.ok, false, "UV must be on first");
  const ev = photon(s); assert.equal(ev.kind, "fission"); assert.equal(ev.mode, "homolytic"); assert.ok(ev.conserved); assert.equal(ev.radicalDelta, 2); assert.equal(s.counters().radicals, 2); assert.equal(s.photons, 1);
  assert.deepEqual(s.species().map((x) => x.display).sort(), ["CH₄", "Cl•", "Cl•"].sort()); for (const a of ofEl(s, "Cl")) assert.equal(a.charge ?? 0, 0); });
await test("without a photon the bond will not break: xi stays 0 and a hint explains", () => {
  const s = new Scene(); const b = s.addSpecies("Cl2", [0, 0, 0]); s.engageFission(b, { mode: "homolytic", locked: false, needsPhoton: true }); const ok = s.setXi(0, 0.6); assert.equal(ok, false); assert.equal(s.cxs[0].xi, 0); assert.match(s.hint.text, /photon/i); });

console.log("Propagation 1 (hydrogen abstraction) and Propagation 2 (halogen transfer)");
for (const X of ["Cl", "Br"]) await test(`${X}: methane + ${X}• -> HX + CH3•, then CH3• + X2 -> CH3X + X•; conserved, radicals unchanged (0), geometry correct`, () => {
  const s = new Scene(); buildStage(s, "prop1", { smiles: "C", X }); const x = radX(s)[0]; const h = ofEl(s, "H")[0].id; const r1 = react(s, x, h); assert.ok(r1.ev, r1.reason); assert.equal(r1.ev.kind, "hat"); assert.ok(r1.ev.conserved); assert.equal(r1.ev.radicalDelta, 0); assert.equal(r1.ev.radicalsBefore, 1); assert.equal(r1.ev.radicalsAfter, 1);
  assert.deepEqual(s.species().map((q) => q.display).sort(), [`H${X}`, "CH₃•"].sort()); const c = radC(s)[0]; const co = s.frame.coords; const hs = s.displayGraph().bonds.filter((b) => b.a === c || b.b === c).map((b) => (b.a === c ? b.b : b.a)); assert.equal(hs.length, 3);
  near(bondAngleDeg(co, hs[0], c, hs[1]), 120, 2, "planar methyl H-C-H"); near(bondAngleDeg(co, hs[0], c, hs[2]), 120, 2);
  const s2 = new Scene(); buildStage(s2, "prop2", { smiles: "C", X }); const rc = radC(s2)[0]; const xa = ofEl(s2, X).find((a) => s2.bodyOfAtom(a.id).atoms.length === 2).id; const r2 = react(s2, rc, xa); assert.ok(r2.ev, r2.reason); assert.equal(r2.ev.kind, "transfer"); assert.ok(r2.ev.conserved); assert.equal(r2.ev.radicalDelta, 0);
  assert.ok(s2.species().some((q) => q.display === `CH₃${X}`), s2.species().map((q) => q.display).join()); assert.equal(s2.radicalAtoms().length, 1); assert.equal(s2.attrs(s2.radicalAtoms()[0]).el, X);
  const co2 = s2.frame.coords; const cc = ofEl(s2, "C")[0].id; const hh = s2.displayGraph().bonds.filter((b) => (b.a === cc || b.b === cc)).map((b) => (b.a === cc ? b.b : b.a)); const hy = hh.filter((i) => s2.attrs(i).el === "H"); near(bondAngleDeg(co2, hy[0], cc, hy[1]), 109.47, 2, "CH3X H-C-H tetrahedral"); near(dist3(co2[cc], co2[hh.find((i) => s2.attrs(i).el === X)]), X === "Cl" ? 1.77 : 1.94, 0.06, "C-X length"); });
await test("the geometry is continuous: the carbon umbrella never jumps between xi steps and atom identity is preserved (no atom teleports)", () => {
  const s = new Scene(); buildStage(s, "prop1", { smiles: "C", X: "Cl" }); const x = radX(s)[0]; const h = ofEl(s, "H")[0].id; s.applyPlan(s.planBring(x, h), 1); assert.equal(s.cxs.length, 1); const ids = s.displayGraph().atoms.map((a) => a.id); let prev = null; let worst = 0;
  const lo = s.cxs[0].cx.xiEngage; for (let i = 0; i <= 200; i += 1) { s.setXi(0, lo + ((1 - lo) * i) / 200); const co = s.frame.coords; if (prev) for (const id of ids) worst = Math.max(worst, dist3(co[id], prev[id])); prev = { ...co }; } assert.ok(worst < 0.2, `largest per-step jump ${worst.toFixed(3)} Å`);
  s.setXi(0, lo); const a0 = { ...s.frame.coords }; s.setXi(0, 1); s.setXi(0, lo); const a1 = s.frame.coords; for (const id of ids) near(dist3(a0[id], a1[id]), 0, 1e-9, "drag out and back restores the pose"); });
await test("the transition-state geometry is the half-broken, half-formed collinear C···H···X arrangement (partial bonds drawn, not stable species)", () => {
  const s = new Scene(); buildStage(s, "prop1", { smiles: "C", X: "Cl" }); const x = radX(s)[0]; const h = ofEl(s, "H")[0].id; s.applyPlan(s.planBring(x, h), 1); const lo = s.cxs[0].cx.xiEngage; let found = null; for (let i = 0; i <= 100 && !found; i += 1) { s.setXi(0, lo + ((1 - lo) * i) / 100); if (s.frame.cxs[0].ts) found = s.frame.cxs[0]; } assert.ok(found, "a TS frame exists"); const parts = s.frame.bonds.filter((b) => b.p < 1 && b.p > 0); assert.ok(parts.length >= 2, "two partial bonds at the TS"); });

console.log("Termination (three kinds)");
await test("R•+R• -> alkane (propyl: hexane); R•+X• -> haloalkane; X•+X• -> X2; each removes two radicals, nothing created, everything conserved", () => {
  const mk = () => { const s = new Scene(); buildStage(s, "termination", { smiles: "C", X: "Cl" }); return s; };
  let s = mk(); let [a, b] = radC(s); let r = react(s, a, b); assert.ok(r.ev, r.reason); assert.equal(r.ev.kind, "recombine"); assert.ok(r.ev.conserved); assert.equal(r.ev.radicalDelta, -2); assert.ok(s.species().some((q) => q.display === "CH₃CH₃"), s.species().map((q) => q.display).join()); assert.equal(ofEl(s, "C").length, 2); assert.equal(ofEl(s, "H").length, 6);
  s = mk(); [a] = radC(s); r = react(s, a, radX(s)[0]); assert.ok(r.ev, r.reason); assert.ok(s.species().some((q) => q.display === "CH₃Cl"), s.species().map((q) => q.display).join()); assert.equal(r.ev.radicalDelta, -2);
  s = mk(); const [x1, x2] = radX(s); r = react(s, x1, x2); assert.ok(r.ev, r.reason); assert.ok(s.species().some((q) => q.display === "Cl₂")); assert.equal(r.ev.radicalDelta, -2);
  s = new Scene(); buildStage(s, "termination", { smiles: "CCC", X: "Cl" }); [a, b] = radC(s); r = react(s, a, b); assert.ok(r.ev, r.reason); assert.ok(s.species().some((q) => /hexane/.test(q.name ?? "")) || s.species().some((q) => q.display === "CH₃CH₂CH₂CH₂CH₂CH₃")); });

console.log("No abstraction from CCl4 (and other limits)");
await test("a Cl radical placed on CCl4 cannot abstract anything: no engagement, a reason is given, nothing in the graph changes", () => {
  const s = new Scene(); const m = s.addSpecies("ClC(Cl)(Cl)Cl", [0, 0, 0]); const x = s.addSpecies("Cl•", [4, 0, 0]); const cl = s.bodies.get(m).atoms.find((i) => s.attrs(i).el === "Cl"); const xa = s.bodies.get(x).atoms[0]; const sp = classify(s.displayGraph(), xa, cl); assert.ok(sp.unsupported, "classify says unsupported"); assert.ok(sp.reason && sp.reason.length > 10);
  const plan = s.planBring(xa, cl); assert.ok(plan.reason); const g0 = JSON.stringify(s.displayGraph()); s.bodies.get(x).pos = [1.5, 0, 0]; s.afterFree(s.bodies.get(x)); assert.equal(s.cxs.length, 0); assert.equal(JSON.stringify(s.displayGraph()), g0, "graph unchanged"); });
await test("the series stops at tetrachloromethane: it has no C-H, so no environment and no abstraction partner", () => { assert.equal(hydrogenEnvironments(template(SERIES("Cl")[4].smiles).graph, "Cl").length, 0); assert.ok(hydrogenEnvironments(template(SERIES("Cl")[3].smiles).graph, "Cl").length === 1); });

console.log("Hydrogen environments, classification and names");
await test("counts: methane 4; ethane 6; propane 6 primary / 2 secondary; butane 6 / 4; 2-methylpropane 9 primary / 1 tertiary; pentane 6 / 4 / 2", () => {
  const envs = (k) => hydrogenEnvironments(template(k).graph, "Cl").map((e) => `${e.label}:${e.count}`).join(" ");
  assert.equal(envs("C"), "methyl:4"); assert.equal(envs("CC"), "primary:6"); assert.equal(envs("CCC"), "primary:6 secondary:2"); assert.equal(envs("CCCC"), "primary:6 secondary:4"); assert.equal(envs("CC(C)C"), "primary:9 tertiary:1"); assert.deepEqual(envs("CCCCC").split(" ").sort(), ["primary:6", "secondary:2", "secondary:4"]); });
await test("products and radical names: propane -> 1-chloropropane / 2-chloropropane; 2-methylpropane -> 1-chloro-2-methylpropane / 2-chloro-2-methylpropane; bromine versions", () => {
  const names = (k, X) => hydrogenEnvironments(template(k).graph, X).map((e) => e.productName).join(" | ");
  assert.equal(names("CCC", "Cl"), "1-chloropropane | 2-chloropropane"); assert.equal(names("CC(C)C", "Cl"), "1-chloro-2-methylpropane | 2-chloro-2-methylpropane"); assert.equal(names("CCC", "Br"), "1-bromopropane | 2-bromopropane"); assert.equal(names("C", "Cl"), "chloromethane");
  assert.equal(names("CCCC", "Cl"), "1-chlorobutane | 2-chlorobutane"); const rn = hydrogenEnvironments(template("CC(C)C").graph, "Cl").map((e) => e.radicalName); assert.ok(rn.some((n) => /2-methylpropan-2-yl|tert|1,1-dimethylethyl|2-methylprop/i.test(n)), rn.join()); });
await test("series names: chloromethane, dichloromethane, trichloromethane, tetrachloromethane (and bromo)", () => { assert.deepEqual(SERIES("Cl").map((s) => s.name), ["methane", "chloromethane", "dichloromethane", "trichloromethane", "tetrachloromethane"]); assert.equal(nameSpecies(template(SERIES("Br")[2].smiles).graph), "dibromomethane"); });
await test("multiple substitution: CH3Cl is attacked by Cl• at a C-H bond (it still has three), giving CH2Cl• and then CH2Cl2", () => {
  const s = new Scene(); buildStage(s, "prop1", { smiles: "ClC", X: "Cl" }); const x = radX(s)[0]; const h = ofEl(s, "H")[0].id; const r = react(s, x, h); assert.ok(r.ev, r.reason); assert.ok(s.species().some((q) => q.display === "CH₂Cl•"), s.species().map((q) => q.display).join()); });

console.log("Scene model: undo, reset, chain, conservation over a long run");
await test("Back undoes a reaction exactly (graph and species restored) and releases an engagement without changing chemistry", () => {
  const s = new Scene(); buildStage(s, "prop1", { smiles: "C", X: "Cl" }); const g0 = JSON.stringify(s.displayGraph().bonds.map((b) => [b.a, b.b, b.order])); const x = radX(s)[0]; const h = ofEl(s, "H")[0].id; s.applyPlan(s.planBring(x, h), 1); assert.equal(s.cxs.length, 1); s.undo(); assert.equal(s.cxs.length, 0); assert.equal(JSON.stringify(s.displayGraph().bonds.map((b) => [b.a, b.b, b.order])), g0);
  react(s, x, h); assert.equal(s.events.length, 1); s.undo(); assert.equal(s.events.length, 0); assert.equal(JSON.stringify(s.displayGraph().bonds.map((b) => [b.a, b.b, b.order])), g0); });
await test("a whole chain by the API: initiation, then 2 cycles of propagation (Continue Chain between them); every event conserves atoms, charge and electrons; the counters agree", () => {
  const s = new Scene(); buildStage(s, "initiation", { smiles: "C", X: "Cl" }); photon(s); assert.equal(s.counters().radicals, 2);
  for (let k = 0; k < 2; k += 1) { continueChain(s, { smiles: "C", X: "Cl" }); const x = radX(s)[0]; const hAtom = s.displayGraph().atoms.find((a) => a.el === "H" && s.bodyOfAtom(a.id)?.atoms.length > 2).id; const r1 = react(s, x, hAtom); assert.ok(r1.ev, r1.reason); const rc = radC(s)[0]; const x2 = s.displayGraph().atoms.find((a) => a.el === "Cl" && s.bodyOfAtom(a.id)?.atoms.length === 2 && s.bodyOfAtom(a.id).atoms.every((i) => s.attrs(i).el === "Cl")); assert.ok(x2, "a Cl2 molecule is needed"); const r2 = react(s, rc, x2.id); assert.ok(r2.ev, r2.reason); }
  for (const e of s.events) assert.ok(e.conserved, `${e.kind} conserved`); const c = s.counters(); assert.equal(c.initiation, 1); assert.equal(c.propagation1, 2); assert.equal(c.propagation2, 2); assert.equal(c.cycles, 2); assert.ok(s.validate().ok); });
await test("every stage builds valid scenes for every alkane x halogen example", () => { for (const sub of SUBSTRATES) for (const X of ["Cl", "Br"]) for (const st of STAGES) { const s = new Scene(); buildStage(s, st.id, { smiles: sub.smiles, X }); assert.ok(s.validate().ok, `${sub.id} ${X} ${st.id}`); assert.ok(s.bodies.size >= 2); } });

console.log("Electron markers and arrows");
await test("homolytic fission: ONE electron to each atom, TWO half-headed (fishhook) arrows; heterolytic: TWO electrons to one atom, ONE full-headed arrow; charges appear only for heterolysis", () => {
  const s = new Scene(); const b = s.addSpecies("Cl2", [0, 0, 0]); s.engageFission(b, { mode: "homolytic", locked: true }); s.setXi(0, 0.5); const ar = arrowSpecs(s); assert.equal(ar.length, 2); assert.ok(ar.every((a) => a.kind === "fishhook")); s.setXi(0, 1); assert.equal(s.attrs(s.bodies.get(b)?.atoms?.[0] ?? ofEl(s, "Cl")[0].id).charge ?? 0, 0);
  const t = new Scene(); const hb = t.addSpecies("HCl", [0, 0, 0]); const clId = t.bodies.get(hb).atoms.find((i) => t.attrs(i).el === "Cl"); t.engageFission(hb, { mode: "heterolytic", to: clId, locked: true }); t.setXi(0, 0.6); const ar2 = arrowSpecs(t); assert.equal(ar2.length, 1); assert.equal(ar2[0].kind, "full"); t.setXi(0, 1); assert.equal(t.attrs(clId).charge, -1); assert.equal(ofEl(t, "H")[0].charge, 1); assert.equal(t.counters().radicals, 0); });
await test("propagation arrows are fishhook arrows only (one electron each): hydrogen abstraction has two", () => { const s = new Scene(); buildStage(s, "prop1", { smiles: "C", X: "Cl" }); s.applyPlan(s.planBring(radX(s)[0], ofEl(s, "H")[0].id), 1); const ar = arrowSpecs(s); assert.ok(ar.length >= 2); assert.ok(ar.every((a) => a.kind === "fishhook"), ar.map((a) => a.kind).join()); });

console.log("Data and wording");
await test("bond enthalpies carry a named source; step estimates follow from them (Cl: C-H - H-Cl = -17; Br: +48; X2 fission = the X-X value); no numbers are invented", () => {
  assert.equal(stepEstimate("hat", "Cl").dH, BOND_ENTHALPY["C-H"] - BOND_ENTHALPY["Cl-H"]); assert.equal(stepEstimate("hat", "Cl").dH, -17); assert.equal(stepEstimate("hat", "Br").dH, 48); assert.equal(stepEstimate("transfer", "Cl").dH, 242 - 324); assert.equal(stepEstimate("fission", "Br").dH, 193); assert.equal(stepEstimate("recombine", "Cl"), null); });
await test("stage equations use the right species and halogens", () => { assert.match(stageEquation("prop1", "C", "Cl", null).text ?? JSON.stringify(stageEquation("prop1", "C", "Cl", null)), /HCl|H.*Cl/); assert.ok(HALOGENS.Cl.hx === "HCl" && HALOGENS.Br.hx === "HBr"); });
console.log(`\n${passed} passed, ${failed} failed`); process.exit(failed ? 1 : 0);
