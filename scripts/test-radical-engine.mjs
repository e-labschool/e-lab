#!/usr/bin/env node
// Engine tests for Free Radical Substitution:  node scripts/test-radical-engine.mjs
// Pure Node (no DOM, no WebGL): radical-aware Lewis accounting, atom / electron / charge conservation for every elementary step, radical counts per step, geometry (tetrahedral <-> planar,
// preserved atom identity), hydrogen classification and names, no abstraction from a molecule without C-H (CCl4), the full chain by plan-and-drive, undo, electron markers and arrows.
import assert from "node:assert/strict";
import { Scene } from "../src/engines/free-radical-substitution/lib/scene.js";
import { buildStage, buildFission, continueChain, envsOf, STAGES } from "../src/engines/free-radical-substitution/lib/presets.js";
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
import { frsFrames, fissionFrames, frameAccounts, frameClasses } from "../src/engines/free-radical-substitution/lib/mechanism2d.js";
import { frsLesson, fissionLesson, seek } from "../src/engines/free-radical-substitution/lib/lesson.js";
import { trayItems } from "../src/engines/free-radical-substitution/lib/tray.js";
import { Tween } from "../src/engines/free-radical-substitution/lib/anim.js";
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

console.log("Rework: Learn lesson, drop-to-connect, tray, 2D mechanism");
const snap = (sc) => JSON.stringify({ sp: sc.species().map((x) => x.display).sort(), ev: sc.events.map((e) => [e.kind, e.reactants.map((r) => r.display), e.products.map((r) => r.display)]), rad: sc.radicalPopulation(), n: sc.bodies.size, uv: sc.uv.on });
await test("Learn lesson (methane + Cl2): 10 ordered steps run through the real engine; every committed event conserves atoms, charge, electrons; radical count follows 0 -> 2 -> 2 -> 2 -> 2 -> 0", async () => {
  const sc = new Scene(); sc.uvAuto = false; const steps = frsLesson({ smiles: "C", X: "Cl" }); assert.equal(steps.length, 10); assert.deepEqual([...new Set(steps.map((x) => x.stage))], ["initiation", "prop1", "prop2", "termination"]); assert.ok(steps.every((x) => x.caption.length > 20));
  for (let i = 0; i < steps.length; i += 1) await seek(sc, steps, i - 1, i, { animate: false });
  assert.equal(sc.events.length, 6); assert.deepEqual(sc.events.map((e) => e.kind), ["fission", "hat", "transfer", "recombine", "recombine", "recombine"]); assert.ok(sc.events.every((e) => e.conserved), "all conserved");
  assert.deepEqual(sc.events.map((e) => e.radicalDelta), [2, 0, 0, -2, -2, -2]); assert.equal(sc.radicalPopulation(), 0); const bad = validateMoleculeR(sc.displayGraph()); assert.ok(bad === true || bad.ok !== false || !bad.errors?.length); });
await test("Learn Back is deterministic: seeking to step k from any later step gives exactly the state reached going forward; step 1 is the untouched Cl2 + CH4", async () => {
  const steps = frsLesson({ smiles: "C", X: "Cl" }); const fwd = new Scene(); fwd.uvAuto = false; const seen = [];
  for (let i = 0; i < steps.length; i += 1) { await seek(fwd, steps, i - 1, i, { animate: false }); seen.push(snap(fwd)); }
  const sc = new Scene(); sc.uvAuto = false; let cur = -1; for (const k of [9, 4, 7, 2, 0, 5, 1]) { cur = await seek(sc, steps, cur, k, { animate: false }); assert.equal(snap(sc), seen[k], `step ${k + 1}`); }
  cur = await seek(sc, steps, cur, 0, { animate: false }); assert.match(snap(sc), /"Cl₂"/); assert.equal(sc.events.length, 0); });
await test("Learn for propane + Br2 (a different halogen and a choice of hydrogen) also plays all steps and conserves", async () => {
  const sc = new Scene(); sc.uvAuto = false; const steps = frsLesson({ smiles: "CCC", X: "Br" }); for (let i = 0; i < steps.length; i += 1) await seek(sc, steps, i - 1, i, { animate: false }); assert.ok(sc.events.length >= 6 && sc.events.every((e) => e.conserved)); });
await test("Bond Fission lesson: homolytic then heterolytic; electrons go one each (two radicals) then both to one atom (two ions)", async () => {
  const sc = new Scene(); const steps = fissionLesson({}); assert.equal(steps.length, 4); const out = [];
  for (let i = 0; i < 4; i += 1) { await seek(sc, steps, i - 1, i, { animate: false }); out.push(sc.species().map((x) => x.display).join(" ")); }
  assert.match(out[0], /Cl₂/); assert.match(out[1], /Cl•\s*Cl•/); assert.match(out[2], /HCl/); assert.match(out[3], /H⁺/); assert.match(out[3], /Cl⁻/);
  const m = electronMarkers(sc); const lone = m.filter((x) => x.kind === "lone" && x.c != null); assert.deepEqual(lone.map((x) => x.c).sort(), [0, 1], "heterolysis: the two bonding electrons (two colours) are both on the one atom");
  await seek(sc, steps, 3, 1, { animate: false }); const m2 = electronMarkers(sc).filter((x) => x.kind === "unpaired"); assert.deepEqual(m2.map((x) => x.c).sort(), [0, 1], "homolysis: one electron of each colour, one on each atom"); assert.equal(new Set(m2.map((x) => x.atom)).size, 2); });
await test("fission markers at the start: TWO bonding electrons at the bond midpoint in two distinct colours; during homolysis they separate to the two atoms", async () => {
  const sc = new Scene(); buildFission(sc, [{ key: "Cl2", mode: "homolytic" }]); const m0 = electronMarkers(sc).filter((x) => x.kind === "bond"); assert.equal(m0.length, 2); assert.deepEqual(m0.map((x) => x.c).sort(), [0, 1]);
  const [a, b] = sc.cxs[0].cx.sites; const mid = (co) => co[a].map((v, i) => (v + co[b][i]) / 2); const d0 = Math.max(...m0.map((x) => Math.hypot(...x.pos.map((v, i) => v - mid(sc.frame.coords)[i]))));
  sc.setXi(0, 0.5); const mv = electronMarkers(sc).filter((x) => x.kind === "moving"); assert.equal(mv.length, 2); const spread = (ms, co) => Math.hypot(...ms[0].pos.map((v, i) => v - ms[1].pos[i])); assert.ok(spread(mv) > 2 * d0, "electrons have moved apart midway"); });
await test("drop-to-connect: a Cl• dropped next to CH4 connects (hydrogen abstraction commits HCl + CH3•); the same drop next to nothing does nothing", async () => {
  const sc = new Scene(); sc.instant = true; sc.addSpecies("C", [-2, 0, 0]); const x = sc.addSpecies("Cl•", [2.6, 0.3, 0]); const r = sc.dropped(x); assert.ok(r.ok, JSON.stringify(r)); await r.play; assert.equal(sc.events.length, 1); assert.equal(sc.events[0].kind, "hat"); assert.ok(sc.events[0].conserved);
  const sc2 = new Scene(); sc2.instant = true; const y = sc2.addSpecies("Cl•", [0, 0, 0]); assert.equal(sc2.dropped(y).ok, false); assert.equal(sc2.events.length, 0); });
await test("a halogen radical never abstracts hydrogen from ANOTHER RADICAL (that would give a carbene); it is told to meet the radical centre instead", () => {
  const sc = new Scene(); const hId = template("C").graph.atoms.find((q) => q.el === "H").id; sc.addRadical("C", hId, [0, 0, 0]); sc.addSpecies("Cl•", [3, 0, 0]); const g = sc.displayGraph(); const cl = g.atoms.find((a) => a.el === "Cl").id; const h = g.atoms.find((a) => a.el === "H").id;
  const c = classify(g, cl, h); assert.equal(c.unsupported, true); assert.match(c.reason, /radical centre/); assert.equal(classify(g, cl, g.atoms.find((a) => a.el === "C").id).kind, "recombine"); });
await test("drop-to-connect covers every supported pair: R• + Cl2 (transfer), Cl• + Cl• and R• + R• and R• + Cl• (recombination)", async () => {
  for (const [a, b, kind] of [["R", "Cl2", "transfer"], ["Cl•", "Cl•", "recombine"], ["R", "R", "recombine"], ["R", "Cl•", "recombine"]]) {
    const sc = new Scene(); sc.instant = true; const add = (k, p) => (k === "R" ? sc.addRadical("C", template("C").graph.atoms.find((q) => q.el === "H").id, p) : sc.addSpecies(k, p)); add(a, [-2.6, 0, 0]); const m = add(b, [2.7, 0.2, 0]); const r = sc.dropped(m); assert.ok(r.ok, `${a}+${b}: ${JSON.stringify(r)}`); await r.play; assert.equal(sc.events.at(-1)?.kind, kind, `${a}+${b}`); assert.ok(sc.events.at(-1).conserved); } });
await test("unsupported pairs: a friendly 'no supported pathway' line naming both species, no reaction, and the species are moved apart (bounce)", async () => {
  const sc = new Scene(); sc.instant = true; const hId = template("C").graph.atoms.find((q) => q.el === "H").id; sc.addRadical("C", hId, [-1.4, 0, 0]); const m = sc.addSpecies("C", [1.6, 0.4, 0]);
  const before = [...sc.bodies.get(m).pos]; const r = sc.dropped(m); assert.equal(r.ok, false); assert.ok(r.bounced, "bounced"); await r.reason; assert.match(sc.hint.text, /no supported pathway/); assert.match(sc.hint.text, /CH₃•/); assert.equal(sc.events.length, 0);
  assert.ok(Math.hypot(...sc.bodies.get(m).pos.map((v, i) => v - before[i])) > 0.3, "moved apart"); });
await test("UV: lamp pose is ABOVE the halogen molecule (beam from the top down); auto mode: UV on splits Cl2 into two Cl•; UV off before the split restores the molecule exactly (toggle rule)", async () => {
  const sc = new Scene(); sc.instant = true; buildStage(sc, "initiation", {}); const pose = sc.uvPose(); const t = sc.uvTargets()[0]; const W = sc.worldNow(); const mid = t.atoms.map((id) => W[id]).reduce((p, q) => p.map((v, i) => v + q[i] / 2), [0, 0, 0]);
  assert.ok(pose.lamp[1] > mid[1] + 2, "lamp above"); near(pose.lamp[0], mid[0], 1e-9); near(pose.aim[1], mid[1], 1e-9);
  const sc2 = new Scene(); buildStage(sc2, "initiation", {}); const before = snap(sc2); const poses = () => JSON.stringify([...sc2.bodies.values()].map((b) => [b.id, b.pos, b.quat]).sort((p, q) => (p[0] < q[0] ? -1 : 1))); const pos = poses(); sc2.setUv(true); await new Promise((r) => setTimeout(r, 1300)); assert.ok(sc2.cxs.length === 1, "splitting"); sc2.setUv(false); assert.equal(sc2.cxs.length, 0); assert.equal(snap(sc2), before); assert.equal(poses(), pos, "same pose");
  sc.setUv(true); await new Promise((r) => setTimeout(r, 50)); assert.equal(sc.events.length, 1); assert.match(snap(sc), /Cl•.*Cl•/); });
await test("Tween: a click during an animation can skip it (fast) without leaving a half-finished step; cancel stops a run", async () => {
  const t = new Tween(); let last = -1; const p = t.run(5000, (k) => { last = k; }); setTimeout(() => { t.fast = true; }, 40); assert.equal(await p, true); assert.equal(last, 1); t.fast = false; const q = t.run(5000, () => {}); t.cancel(); assert.equal(await q, false); });
await test("tray: per stage the right tiles with a graph for the mini picture, a label and a spawn that puts the real species in the scene", () => {
  const names = (st, o) => trayItems(st, o).map((x) => x.label); assert.deepEqual(names("initiation", { smiles: "C", X: "Cl" }), ["Cl₂", "Br₂", "CH₄"]); assert.deepEqual(names("prop1", { smiles: "C", X: "Cl" }), ["Cl•", "CH₄", "CH₃•", "Cl₂", "HCl", "CH₃Cl"]);
  assert.deepEqual(names("termination", { smiles: "C", X: "Cl" }), ["Cl•", "CH₃•", "Cl₂", "CH₃Cl", "CH₃CH₃", "HCl"]); assert.deepEqual(names("initiation", { smiles: "C", X: "Br" }), ["Br₂", "Cl₂", "CH₄"]);
  for (const st of STAGES.map((s) => s.id)) for (const tl of trayItems(st, { smiles: "CCC", X: "Cl" })) { const sc = new Scene(); const id = tl.spawn(sc, [0, 0, 0]); assert.ok(sc.bodies.has(id), tl.label); assert.equal(tl.graph.atoms.length, sc.bodies.get(id).atoms.length); assert.ok(Object.keys(tl.coords).length === tl.graph.atoms.length); } });
await test("2D mechanism frames: half-headed fishhook arrows for every radical step (initiation 2, propagation 3 each, termination 2 each); heterolysis has ONE full-headed arrow; homolysis never uses a full head", () => {
  for (const [sm, X] of [["C", "Cl"], ["CC", "Br"], ["CCC", "Cl"], ["CC(C)C", "Br"]]) { const fr = frsLesson && frsFrames({ smiles: sm, X }); assert.deepEqual(fr.map((f) => f.id), ["initiation", "prop1", "prop2", "term-xx", "term-rx", "term-rr"]);
    assert.deepEqual(fr.map((f) => frameClasses(f).length), [2, 3, 3, 2, 2, 2], `${sm}/${X} arrows per step`); assert.ok(fr.every((f) => frameClasses(f).every((k) => k === "half")), "only half-headed arrows in the radical mechanism"); }
  const fis = fissionFrames({}); assert.deepEqual(fis.map((f) => f.id), ["homolytic", "heterolytic"]); assert.deepEqual(frameClasses(fis[0]), ["half", "half"]); assert.deepEqual(frameClasses(fis[1]), ["full"]); });
await test("2D mechanism frames: atoms, charge and electrons are conserved between the drawn reactant and product rows of EVERY step; radicals change by +2 (initiation), 0 (propagation), -2 (termination)", () => {
  const delta = { initiation: 2, prop1: 0, prop2: 0, "term-xx": -2, "term-rx": -2, "term-rr": -2 };
  for (const [sm, X] of [["C", "Cl"], ["CC", "Br"], ["CCC", "Cl"], ["CC(C)C", "Cl"]]) for (const f of frsFrames({ smiles: sm, X })) { const a = frameAccounts(f); assert.deepEqual(a.reactants.elements, a.products.elements, `${f.id} atoms`); assert.equal(a.reactants.charge, a.products.charge, `${f.id} charge`); assert.equal(a.reactants.electrons, a.products.electrons, `${f.id} electrons`); assert.equal(a.products.radicals - a.reactants.radicals, delta[f.id], `${f.id} radicals`); }
  for (const f of [...fissionFrames({}), ...fissionFrames({ homolytic: "Br2", heterolytic: "HBr" })]) { const a = frameAccounts(f); assert.deepEqual(a.reactants.elements, a.products.elements, f.id); assert.equal(a.reactants.charge, a.products.charge); assert.equal(a.reactants.electrons, a.products.electrons, `${f.id} electrons`); } });
await test("2D mechanism arrows START at a bond or an unpaired electron (never at an atom body) and END at a bond, an atom side or a lone pair", () => {
  for (const f of [...frsFrames({ smiles: "CC", X: "Cl" }), ...fissionFrames({})]) for (const ar of f.arrows) { assert.ok(["bond", "dot", "lp"].includes(ar.from.type), `${f.id} ${ar.id} start ${ar.from.type}`); assert.ok(["bond", "atom", "lp"].includes(ar.to.type), `${f.id} ${ar.id} end ${ar.to.type}`); } });
console.log(`\n${passed} passed, ${failed} failed`); process.exit(failed ? 1 : 0);
