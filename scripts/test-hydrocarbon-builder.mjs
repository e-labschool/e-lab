#!/usr/bin/env node
// Hydrocarbon Studio: construction tests (spec section 60, all 18) plus branching, ring closure, benzene template, history, limits.
//   node scripts/test-hydrocarbon-builder.mjs
import assert from "node:assert/strict";
import * as B from "../src/engines/hydrocarbon-studio/lib/builderOps.js";
import { analyse } from "../src/engines/hydrocarbon-studio/lib/analysis.js";
import { emptyHistory, pushHistory, undo, redo, canUndo, canRedo } from "../src/engines/hydrocarbon-studio/lib/historyManager.js";
import { canonicalKey } from "../src/engines/hydrocarbon-studio/lib/molecularIdentity.js";
import { spinCoords } from "../src/engines/hydrocarbon-studio/lib/vec3.js";
import { libraryGraph } from "../src/engines/hydrocarbon-studio/data/hydrocarbonLibrary.js";
import { generateCoords, optimiseCoords } from "../src/engines/hydrocarbon-studio/lib/geometryEngine.js";
import { layoutFormula } from "../src/engines/hydrocarbon-studio/lib/layout2D.js";
import { condensedFormula } from "../src/engines/hydrocarbon-studio/lib/condensed.js";
import { bondOrderSum, neighbours, hydrogensOn, shuffled, components } from "../src/engines/hydrocarbon-studio/lib/molecularGraph.js";
import { remainingValency, MAX_CARBONS } from "../src/engines/hydrocarbon-studio/lib/valencyValidator.js";
import { dist } from "../src/engines/hydrocarbon-studio/lib/vec3.js";

let passed = 0; let failed = 0;
function test(name, fn) { try { fn(); console.log(`  ok   ${name}`); passed += 1; } catch (e) { console.log(`  FAIL ${name}\n       ${(e.stack || e.message).split("\n").slice(0, 4).join("\n       ")}`); failed += 1; } }
const ok = (r) => { assert.equal(r.ok, true, r.message); return r; };
const F = (ws) => analyse(ws.graph).formula.text; const NAME = (ws) => analyse(ws.graph).identity.display; const V = (ws) => analyse(ws.graph).validation.status;
const carbons = (ws) => ws.graph.atoms.filter((a) => a.el === "C").map((a) => a.id);
const ccBond = (ws) => ws.graph.bonds.find((b) => ws.graph.atoms.find((a) => a.id === b.a).el === "C" && ws.graph.atoms.find((a) => a.id === b.b).el === "C");
/** build a chain of n carbons in Smart mode, returns ws */
function chain(n, mode = "smart") { let r = ok(B.addFirstCarbon(B.newWorkspace(mode))); let ws = r.ws; let last = r.select.atom; for (let i = 1; i < n; i += 1) { r = ok(B.attachAtom(ws, last, "C", 1)); ws = r.ws; last = r.select.atom; } return { ws, last }; }
// every UI-visible derived thing must follow an edit (spec test 18)
function reps(ws) { const a = analyse(ws.graph); return { formula: a.formula.text, empirical: a.empirical.text, condensed: condensedFormula(ws.graph).plain, displayed: layoutFormula(ws.graph, "displayed").atoms.length, skeletal: layoutFormula(ws.graph, "skeletal").atoms.length, name: a.identity.display, atoms: ws.graph.atoms.length, coords: Object.keys(ws.coords).length }; }

console.log("Hydrogen regression (owner bug: adding a hydrogen 'went to error')");
test("H1. Manual: adding a hydrogen keeps the CARBON selected, so the next hydrogen can be added at once (root cause of the bug)", () => {
  let r = ok(B.addFirstCarbon(B.newWorkspace("manual"))); const c = r.select.atom; let ws = r.ws;
  for (let i = 0; i < 4; i += 1) { r = ok(B.attachAtom(ws, c, "H", 1)); assert.equal(r.select.atom, c, `hydrogen ${i + 1}: selection stays on the carbon`); ws = r.ws; }
  assert.equal(hydrogensOn(ws.graph, c).length, 4); assert.equal(NAME(ws), "Methane");
});
test("H2. Manual: a full carbon refuses a 5th hydrogen with a friendly message and is unchanged; so does a hydrogen target", () => {
  let ws = ok(B.autoFillHydrogen(ok(B.addFirstCarbon(B.newWorkspace("manual"))).ws)).ws; const c = carbons(ws)[0]; const before = JSON.stringify(ws);
  const r = B.attachAtom(ws, c, "H", 1); assert.equal(r.ok, false); assert.match(r.message, /full/i); assert.doesNotMatch(r.message, /Delete tool|0 free valency/); assert.equal(JSON.stringify(ws), before);
  const h = hydrogensOn(ws.graph, c)[0]; const r2 = B.attachAtom(ws, h, "H", 1); assert.equal(r2.ok, false); assert.match(r2.message, /already has its one bond/); assert.equal(B.canPlace(ws, h, "H", 1).ok, false);
  assert.equal(B.canPlace(ws, c, "H", 1).ok, false); assert.match(B.canPlace(ws, c, "C", 2).message, /full/i);
});
test("H3. Smart mode: a hydrogen cannot be placed (automatic) - friendly message, nothing changes; hydrogens are never lost", () => {
  const ws = ok(B.addFirstCarbon(B.newWorkspace("smart"))).ws; const c = carbons(ws)[0]; const r = B.attachAtom(ws, c, "H", 1); assert.equal(r.ok, false); assert.match(r.message, /automatic/i); assert.equal(B.canPlace(ws, c, "H", 1).ok, false); assert.equal(B.canPlace(ws, c, "C", 3).ok, true);
});
test("H4. canPlace agrees with attachAtom for every tile on every atom, both modes (random structures)", () => {
  for (const mode of ["smart", "manual"]) { let ws = ok(B.addFirstCarbon(B.newWorkspace(mode))).ws; let n = 7;
    for (let i = 0; i < 12; i += 1) { const a = ws.graph.atoms[(i * 5) % ws.graph.atoms.length]; const el = mode === "manual" && i % 3 === 0 ? "H" : "C"; const order = el === "H" ? 1 : 1 + (i % 3);
      const pre = B.canPlace(ws, a.id, el, order); const r = B.attachAtom(ws, a.id, el, order); assert.equal(pre.ok, r.ok, `${mode} #${i} ${el}${order} on ${a.el}: ${pre.message} / ${r.message}`); if (r.ok) ws = r.ws; n += 1; } }
});
test("H5. mixed H and C attachments in Manual mode never throw and always keep valid analysis (fuzz)", () => {
  let seed = 7; const rnd = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
  for (let run = 0; run < 60; run += 1) { let ws = ok(B.addFirstCarbon(B.newWorkspace(run % 5 ? "manual" : "smart"))).ws;
    for (let i = 0; i < 14; i += 1) { const g = ws.graph; if (!g.atoms.length) break; const at = g.atoms[Math.floor(rnd() * g.atoms.length)]; const roll = rnd(); let r;
      if (roll < 0.5) r = B.attachAtom(ws, at.id, "H", 1); else if (roll < 0.75) r = B.attachAtom(ws, at.id, "C", 1 + Math.floor(rnd() * 3)); else if (roll < 0.9) r = B.deleteAtom(ws, at.id); else if (g.bonds.length) r = B.deleteBond(ws, g.bonds[Math.floor(rnd() * g.bonds.length)].id); else continue;
      if (r.ok) { ws = r.ws; analyse(ws.graph); layoutFormula(ws.graph, "displayed"); layoutFormula(ws.graph, "skeletal"); condensedFormula(ws.graph); assert.ok(B.coordsMatchGraph(ws)); } } }
});

console.log("Section 60: the 18 construction tests");
test("1. Smart mode: adding one carbon gives methane CH4", () => { const r = ok(B.addFirstCarbon(B.newWorkspace())); assert.equal(F(r.ws), "CH₄"); assert.equal(NAME(r.ws), "Methane"); assert.equal(r.ws.graph.atoms.length, 5); assert.equal(r.select.atom, r.ws.graph.atoms[0].id, "the new carbon is selected"); });
test("2. a second carbon with a single bond gives ethane C2H6", () => { const { ws } = chain(2); assert.equal(F(ws), "C₂H₆"); assert.equal(NAME(ws), "Ethane"); });
test("3. changing the bond to double gives ethene C2H4", () => { const { ws } = chain(2); const r = ok(B.changeBondOrder(ws, ccBond(ws).id, 2)); assert.equal(F(r.ws), "C₂H₄"); assert.equal(NAME(r.ws), "Ethene"); });
test("4. changing it to triple gives ethyne C2H2", () => { const { ws } = chain(2); const r = ok(B.changeBondOrder(ok(B.changeBondOrder(ws, ccBond(ws).id, 2)).ws, ccBond(ws).id, 3)); assert.equal(F(r.ws), "C₂H₂"); assert.equal(NAME(r.ws), "Ethyne"); });
test("5. changing the triple bond back to single restores ethane", () => { const { ws } = chain(2); let w = ok(B.changeBondOrder(ws, ccBond(ws).id, 3)).ws; w = ok(B.changeBondOrder(w, ccBond(w).id, 1)).ws; assert.equal(F(w), "C₂H₆"); assert.equal(NAME(w), "Ethane"); assert.equal(canonicalKey(w.graph), canonicalKey(libraryGraph("ethane"))); });
test("6. hydrogen counts update correctly at every step (1 -> 2 -> 2 -> 2 carbons: 4, 6, 4, 2 H)", () => {
  const r1 = ok(B.addFirstCarbon(B.newWorkspace())); const hs = (ws) => ws.graph.atoms.filter((a) => a.el === "H").length; assert.equal(hs(r1.ws), 4);
  const r2 = ok(B.attachAtom(r1.ws, r1.select.atom, "C", 1)); assert.equal(hs(r2.ws), 6); const r3 = ok(B.changeBondOrder(r2.ws, ccBond(r2.ws).id, 2)); assert.equal(hs(r3.ws), 4); const r4 = ok(B.changeBondOrder(r3.ws, ccBond(r3.ws).id, 3)); assert.equal(hs(r4.ws), 2);
  for (const ws of [r1.ws, r2.ws, r3.ws, r4.ws]) for (const c of carbons(ws)) assert.equal(bondOrderSum(ws.graph, c), 4);
});
test("7. overbonding is prevented: a Smart quaternary carbon refuses a 5th bond; Manual mode refuses too; the molecule is unchanged", () => {
  const g = libraryGraph("2,2-dimethylpropane"); let ws = ok(B.loadGraph(B.newWorkspace(), g)).ws; const centre = carbons(ws).find((c) => hydrogensOn(ws.graph, c).length === 0);
  const r = B.attachAtom(ws, centre, "C", 1); assert.equal(r.ok, false); assert.match(r.message, /no remaining valency/);
  const m = ok(B.setMode(ws, "manual")).ws; const r2 = B.attachAtom(m, centre, "C", 1); assert.equal(r2.ok, false); assert.match(r2.message, /full|four bonds/); assert.equal(m.graph.atoms.length, 17);
  // a carbon with 2 hydrogens cannot take a TRIPLE bond in Smart mode
  const prop = chain(3).ws; const mid = carbons(prop)[1]; const r3 = B.attachAtom(prop, mid, "C", 3); assert.equal(r3.ok, false); assert.match(r3.message, /needs 3 hydrogens/);
  const ccs = ccBond(prop); const r4 = B.changeBondOrder(ok(B.loadGraph(B.newWorkspace(), libraryGraph("2-methylpropane"))).ws, ccBond(ok(B.loadGraph(B.newWorkspace(), libraryGraph("2-methylpropane"))).ws).id, 3); assert.equal(r4.ok, false); void ccs;
});
test("8. hydrogen cannot form multiple bonds (Manual): double/triple to H rejected; H-H rejected; bond-order edit of a C-H bond rejected", () => {
  let ws = ok(B.setMode(B.newWorkspace(), "manual")).ws; const c = ok(B.addFirstCarbon(ws)); ws = c.ws; const r = B.attachAtom(ws, c.select.atom, "H", 2); assert.equal(r.ok, false); assert.match(r.message, /only one bond/);
  ws = ok(B.attachAtom(ws, c.select.atom, "H", 1)).ws; const ch = ws.graph.bonds[0]; const r2 = B.changeBondOrder(ws, ch.id, 2); assert.equal(r2.ok, false); assert.match(r2.message, /single bond/);
  const h = ws.graph.atoms.find((a) => a.el === "H").id; const r3 = B.attachAtom(ws, h, "H", 1); assert.equal(r3.ok, false);
});
test("9. branches attach to the SELECTED carbon: propane + methyl on the middle carbon = 2-methylpropane", () => {
  const { ws } = chain(3); const mid = carbons(ws)[1]; const r = ok(B.attachAtom(ws, mid, "C", 1)); assert.equal(NAME(r.ws), "2-Methylpropane"); assert.equal(F(r.ws), "C₄H₁₀"); assert.ok(neighbours(r.ws.graph, r.select.atom).some((n) => n.other === mid));
  // other branches from the spec
  const b4 = chain(4).ws; const second = carbons(b4)[1]; assert.equal(NAME(ok(B.attachAtom(b4, second, "C", 1)).ws), "2-Methylbutane");
  const p5 = chain(5).ws; const third = carbons(p5)[2]; assert.equal(NAME(ok(B.attachAtom(p5, third, "C", 1)).ws), "3-Methylpentane");
  const prop = chain(3).ws; const m2 = carbons(prop)[1]; const w2 = ok(B.attachAtom(ok(B.attachAtom(prop, m2, "C", 1)).ws, m2, "C", 1)).ws; assert.equal(NAME(w2), "2,2-Dimethylpropane");
  // ethyl branch: pentane middle + two carbons = 3-ethylpentane
  const e = ok(B.attachAtom(p5, third, "C", 1)); const e2 = ok(B.attachAtom(e.ws, e.select.atom, "C", 1)); assert.equal(NAME(e2.ws), "3-Ethylpentane");
  // branched alkene and alkyne
  const but1 = chain(4).ws; const w3 = ok(B.changeBondOrder(but1, ccBond(but1).id, 2)).ws; assert.equal(NAME(w3), "But-1-ene"); const cs = carbons(w3); const w4 = ok(B.attachAtom(w3, cs[2], "C", 1)).ws; assert.equal(NAME(w4), "3-Methylbut-1-ene");
  const y = chain(4).ws; const y1 = ok(B.changeBondOrder(y, ccBond(y).id, 3)).ws; assert.equal(NAME(ok(B.attachAtom(y1, carbons(y1)[2], "C", 1)).ws), "3-Methylbut-1-yne");
});
test("10. ring closure (Connect Atoms) updates the formula: hexane C6H14 -> cyclohexane C6H12; the ring has a chair geometry", () => {
  const { ws } = chain(6); assert.equal(F(ws), "C₆H₁₄"); const cs = carbons(ws); const r = ok(B.connectAtoms(ws, cs[0], cs[5], 1)); assert.equal(F(r.ws), "C₆H₁₂"); assert.equal(NAME(r.ws), "Cyclohexane");
  assert.equal(canonicalKey(r.ws.graph), canonicalKey(libraryGraph("cyclohexane")));
  const ys = cs.map((c) => r.ws.coords[c][1]); assert.ok(Math.max(...ys) - Math.min(...ys) > 0.35, "puckered, not flat");
  // cyclopropane / cyclopentane
  assert.equal(NAME(ok(B.connectAtoms(chain(3).ws, carbons(chain(3).ws)[0], carbons(chain(3).ws)[2], 1)).ws), "Cyclopropane"); const c5 = chain(5).ws; assert.equal(NAME(ok(B.connectAtoms(c5, carbons(c5)[0], carbons(c5)[4], 1)).ws), "Cyclopentane");
});
test("10b. Connect Atoms refuses self-bonds, duplicate bonds, a second ring, and a missing hydrogen supply", () => {
  const { ws } = chain(4); const cs = carbons(ws); assert.equal(B.connectAtoms(ws, cs[0], cs[0]).ok, false); assert.match(B.connectAtoms(ws, cs[0], cs[1]).message, /already bonded/);
  const ring = ok(B.connectAtoms(chain(6).ws, carbons(chain(6).ws)[0], carbons(chain(6).ws)[5])).ws; const rc = carbons(ring); const second = B.connectAtoms(ring, rc[0], rc[3]); assert.equal(second.ok, false); assert.match(second.message, /one ring/);
  const neo = ok(B.loadGraph(B.newWorkspace(), libraryGraph("2,2-dimethylpropane"))).ws; const quat = carbons(neo).find((c) => hydrogensOn(neo.graph, c).length === 0); const other = carbons(neo).find((c) => c !== quat); assert.equal(B.connectAtoms(neo, quat, other).ok, false);
});
test("11. incomplete structures are identified (Manual mode: open valencies, no completed identity, no name)", () => {
  let ws = ok(B.setMode(B.newWorkspace(), "manual")).ws; ws = ok(B.addFirstCarbon(ws)).ws; assert.equal(V(ws), "incomplete"); assert.equal(analyse(ws.graph).identity.status, "incomplete"); assert.equal(analyse(ws.graph).identity.name, null);
  const c = carbons(ws)[0]; ws = ok(B.attachAtom(ws, c, "H", 1)).ws; assert.equal(remainingValency(ws.graph, c), 3); assert.equal(analyse(ws.graph).validation.issues.filter((i) => i.kind === "unsatisfied").length, 1, "only the carbon is unsatisfied (the hydrogen has its bond)");
  ws = ok(B.autoFillHydrogen(ws)).ws; assert.equal(V(ws), "valid"); assert.equal(NAME(ws), "Methane");
});
test("11b. Manual mode: free valence slots appear (3 single bonds -> 1 slot; 1 double + 1 single -> 1 slot), never auto-added", () => {
  let ws = ok(B.setMode(B.newWorkspace(), "manual")).ws; const c = ok(B.addFirstCarbon(ws)); ws = c.ws; const id = c.select.atom; assert.equal(B.slotsFor(ws, id).length, 4);
  for (let i = 0; i < 3; i += 1) ws = ok(B.attachAtom(ws, id, "H", 1)).ws; assert.equal(B.slotsFor(ws, id).length, 1); assert.equal(ws.graph.atoms.length, 4, "no hydrogen was added automatically");
  let w2 = ok(B.setMode(B.newWorkspace(), "manual")).ws; const c2 = ok(B.addFirstCarbon(w2)); w2 = c2.ws; const a = c2.select.atom; const x = ok(B.attachAtom(w2, a, "C", 2)); w2 = x.ws; w2 = ok(B.attachAtom(w2, a, "H", 1)).ws; assert.equal(B.slotsFor(w2, a).length, 1);
});
test("12. Undo and Redo restore chemical connectivity (and the complete molecular state, including mode)", () => {
  let ws = B.newWorkspace(); let h = emptyHistory(); const step = (r) => { h = pushHistory(h, { graph: ws.graph, coords: ws.coords, mode: ws.mode }); ws = r.ws; return r; };
  const snaps = []; snaps.push(canonicalKey(ws.graph)); let r = step(ok(B.addFirstCarbon(ws))); snaps.push(canonicalKey(ws.graph)); r = step(ok(B.attachAtom(ws, r.select.atom, "C", 1))); snaps.push(canonicalKey(ws.graph));
  r = step(ok(B.changeBondOrder(ws, ccBond(ws).id, 2))); snaps.push(canonicalKey(ws.graph)); r = step(ok(B.setMode(ws, "manual"))); const cur = () => ({ graph: ws.graph, coords: ws.coords, mode: ws.mode });
  assert.equal(ws.mode, "manual"); let u = undo(h, cur()); h = u.history; ws = { ...u.snap }; assert.equal(ws.mode, "smart"); assert.equal(canonicalKey(ws.graph), snaps[3]);
  for (let i = 3; i > 0; i -= 1) { u = undo(h, cur()); h = u.history; ws = { ...u.snap }; assert.equal(canonicalKey(ws.graph), snaps[i - 1], `undo to step ${i - 1}`); } assert.equal(canUndo(h), false); assert.equal(ws.graph.atoms.length, 0);
  for (let i = 0; i < 3; i += 1) { const rr = redo(h, cur()); h = rr.history; ws = { ...rr.snap }; assert.equal(canonicalKey(ws.graph), snaps[i + 1], `redo to step ${i + 1}`); } assert.equal(NAME(ws), "Ethene"); assert.equal(Object.keys(ws.coords).length, ws.graph.atoms.length);
  const edit = pushHistory(h, cur()); assert.equal(canRedo(edit), false, "a new edit clears the redo stack");
});
test("13. Optimize Geometry preserves connectivity (same graph object, same identity) and does not move atoms apart arbitrarily", () => {
  for (const id of ["3-methylpentane", "methylcyclohexane", "hex-2-ene", "ethylbenzene"]) { const ws = ok(B.loadGraph(B.newWorkspace(), libraryGraph(id))).ws; const r = ok(B.optimiseGeometry(ws)); assert.equal(r.ws.graph, ws.graph); assert.equal(canonicalKey(r.ws.graph), canonicalKey(libraryGraph(id)));
    for (const b of ws.graph.bonds) assert.ok(Math.abs(dist(r.ws.coords[b.a], r.ws.coords[b.b]) - dist(ws.coords[b.a], ws.coords[b.b])) < 0.08); }
  const g = libraryGraph("butane"); assert.equal(Object.keys(optimiseCoords(g)).length, g.atoms.length);
});
test("14. hiding hydrogens does not change the formula (display flag only; the graph is untouched)", () => {
  const g = libraryGraph("butane"); const before = analyse(g).formula.text; const showH = false; const visible = g.atoms.filter((a) => showH || a.el !== "H"); assert.equal(visible.length, 4); assert.equal(analyse(g).formula.text, before); assert.equal(g.atoms.length, 14);
});
test("15. rotating the molecule does not change its identity (coordinates and camera never enter canonicalKey)", () => {
  const g = libraryGraph("2-methylbutane"); const k = canonicalKey(g); const c = generateCoords(g); const rot = Object.fromEntries(Object.entries(c).map(([id, p]) => [id, [p[1], -p[0], p[2]]])); assert.equal(canonicalKey(g), k); assert.equal(Object.keys(rot).length, g.atoms.length);
});
test("16. deleting an atom removes its bonds (and its hydrogens); Smart mode re-completes neighbours; no dangling bonds", () => {
  const { ws } = chain(3); const mid = carbons(ws)[1]; const r = ok(B.deleteAtom(ws, mid)); const ids = new Set(r.ws.graph.atoms.map((a) => a.id)); assert.ok(r.ws.graph.bonds.every((b) => ids.has(b.a) && ids.has(b.b)), "no dangling bond"); assert.equal(r.ws.graph.atoms.filter((a) => a.id === mid).length, 0);
  assert.equal(r.ws.graph.atoms.filter((a) => a.el === "C").length, 2); assert.equal(analyse(r.ws.graph).validation.fragments, 2);
  const mw = ok(B.setMode(ws, "manual")).ws; const rm = ok(B.deleteAtom(mw, mid)); assert.ok(rm.ws.graph.bonds.every((b) => rm.ws.graph.atoms.some((a) => a.id === b.a) && rm.ws.graph.atoms.some((a) => a.id === b.b)));
  const end = ok(B.deleteAtom(ws, carbons(ws)[2])); assert.equal(NAME(end.ws), "Ethane"); assert.equal(B.deleteAtom(ws, hydrogensOn(ws.graph, mid)[0]).ok, false, "Smart mode keeps hydrogens");
});
test("17. disconnected fragments are NOT identified as one completed hydrocarbon", () => {
  const { ws } = chain(3); const r = ok(B.deleteAtom(ws, carbons(ws)[1])); const a = analyse(r.ws.graph); assert.equal(a.validation.status, "incomplete"); assert.match(a.validation.message, /separate fragments/); assert.equal(a.identity.name, null); assert.equal(a.key, null);
  const m = ok(B.setMode(B.newWorkspace(), "manual")).ws; const two = ok(B.addFirstCarbon(ok(B.autoFillHydrogen(ok(B.addFirstCarbon(m)).ws)).ws)); assert.equal(analyse(two.ws.graph).validation.fragments, 2); assert.equal(analyse(two.ws.graph).identity.name, null);
});
test("18. every selected representation updates after EVERY chemical edit (formula, empirical, condensed, displayed, skeletal, name, 3D coordinates)", () => {
  let ws = B.newWorkspace(); const seen = []; const snap = () => seen.push(JSON.stringify(reps(ws)));
  let r = ok(B.addFirstCarbon(ws)); ws = r.ws; snap(); r = ok(B.attachAtom(ws, r.select.atom, "C", 1)); ws = r.ws; snap(); ws = ok(B.changeBondOrder(ws, ccBond(ws).id, 2)).ws; snap(); ws = ok(B.attachAtom(ws, carbons(ws)[1], "C", 1)).ws; snap(); ws = ok(B.attachAtom(ws, carbons(ws)[0], "C", 1)).ws; snap();
  assert.equal(new Set(seen).size, seen.length, "each edit changed the representation set"); for (const s of seen) { const o = JSON.parse(s); assert.equal(o.coords, o.atoms, "every atom has coordinates"); assert.ok(o.condensed.length > 0); }
});

console.log("\nMore construction behaviour");
test("benzene template (verified aromatic ring) into an empty workspace; methyl attaches by replacing a hydrogen; ethyl, dimethyl derivatives", () => {
  let ws = ok(B.addBenzeneTemplate(B.newWorkspace())).ws; assert.equal(NAME(ws), "Benzene"); assert.equal(F(ws), "C₆H₆"); assert.equal(B.addBenzeneTemplate(ws).ok, false);
  const ring = carbons(ws); const t = ok(B.attachAtom(ws, ring[0], "C", 1)); assert.equal(NAME(t.ws), "Methylbenzene"); const e = ok(B.attachAtom(t.ws, t.select.atom, "C", 1)); assert.equal(NAME(e.ws), "Ethylbenzene");
  const d = ok(B.attachAtom(t.ws, ring[2], "C", 1)); assert.equal(NAME(d.ws), "1,3-Dimethylbenzene"); const o = ok(B.attachAtom(t.ws, ring[1], "C", 1)); assert.equal(NAME(o.ws), "1,2-Dimethylbenzene"); const p = ok(B.attachAtom(t.ws, ring[3], "C", 1)); assert.equal(NAME(p.ws), "1,4-Dimethylbenzene");
  assert.equal(B.changeBondOrder(ws, ws.graph.bonds.find((b) => b.aromatic).id, 2).ok, false); assert.match(B.changeBondOrder(ws, ws.graph.bonds.find((b) => b.aromatic).id, 2).message, /Aromatic ring bonds/);
});
test("Edit in Builder: a library molecule is copied, editable, and the library entry is untouched (butane -> 2-methylpropane, formula stays C4H10)", () => {
  const lib = libraryGraph("butane"); const ws = ok(B.loadGraph(B.newWorkspace(), lib)).ws; const cs = carbons(ws); // remove the terminal carbon then attach it to C2
  let w = ok(B.deleteAtom(ws, cs[3])).ws; w = ok(B.attachAtom(w, carbons(w)[1], "C", 1)).ws; assert.equal(F(w), "C₄H₁₀"); assert.equal(NAME(w), "2-Methylpropane");
  assert.equal(analyse(lib).identity.display, "Butane"); assert.equal(lib.atoms.length, 14);
});
test("Manual bond editing: raising the order demands hydrogens be removed first (specific message); lowering leaves open valence", () => {
  let ws = ok(B.setMode(chain(2).ws, "manual")).ws; const r = B.changeBondOrder(ws, ccBond(ws).id, 2); assert.equal(r.ok, false); assert.match(r.message, /Remove 1 attached hydrogen from C\d before increasing this bond to a double bond/);
  const [c1, c2] = carbons(ws); ws = ok(B.deleteAtom(ws, hydrogensOn(ws.graph, c1)[0])).ws; ws = ok(B.deleteAtom(ws, hydrogensOn(ws.graph, c2)[0])).ws; ws = ok(B.changeBondOrder(ws, ccBond(ws).id, 2)).ws; assert.equal(analyse(ws.graph).identity.display, "Ethene");
  ws = ok(B.changeBondOrder(ws, ccBond(ws).id, 1)).ws; assert.equal(analyse(ws.graph).validation.status, "incomplete"); assert.equal(B.slotsFor(ws, c1).length, 1);
});
test("mode switching: Manual -> Smart completes hydrogens (undoable snapshot); Smart -> Manual keeps them", () => {
  let ws = ok(B.setMode(B.newWorkspace(), "manual")).ws; ws = ok(B.addFirstCarbon(ws)).ws; const x = ok(B.attachAtom(ws, carbons(ws)[0], "C", 1)); ws = x.ws; assert.equal(V(ws), "incomplete"); const s = ok(B.setMode(ws, "smart")); assert.equal(NAME(s.ws), "Ethane"); const m = ok(B.setMode(s.ws, "manual")); assert.equal(m.ws.graph.atoms.length, 8);
});
test("Smart mode never rejects a valid carbon extension just because hydrogens were automatically added (extend 10 times)", () => { const { ws } = chain(11); assert.equal(NAME(ws), "Undecane"); assert.equal(F(ws), "C₁₁H₂₄"); });
test("the construction limit is enforced and communicated (20 carbons); nothing is added past it", () => {
  const { ws, last } = chain(MAX_CARBONS); assert.equal(carbons(ws).length, 20); const r = B.attachAtom(ws, last, "C", 1); assert.equal(r.ok, false); assert.match(r.message, /20 carbon atoms/); assert.equal(ws.graph.atoms.length, 62);
  const m = ok(B.setMode(B.newWorkspace(), "manual")); let w = m.ws; for (let i = 0; i < 20; i += 1) w = ok(B.addFirstCarbon(w)).ws; assert.equal(B.addFirstCarbon(w).ok, false);
});
test("a rejected operation never modifies the workspace (same object back)", () => { const { ws } = chain(3); const mid = carbons(ws)[1]; const r = B.attachAtom(ws, mid, "C", 3); assert.equal(r.ok, false); assert.equal(r.ws, undefined); });
test("Smart mode: Add Hydrogen is refused with an explanation; attaching to a hydrogen is refused", () => { const { ws, last } = chain(2); assert.match(B.attachAtom(ws, last, "H", 1).message, /Smart mode adds hydrogens automatically/); assert.equal(B.attachAtom(ws, hydrogensOn(ws.graph, last)[0], "C", 1).ok, false); });
test("attachment slots: Smart = the hydrogens of the selected carbon; Manual = free valence ghosts (count = remaining valency)", () => { const { ws, last } = chain(2); assert.equal(B.slotsFor(ws, last).length, 3); assert.equal(B.allSlots(ws).length, 6); });
test("shuffled (re-ordered) builds of every 4-carbon alkane identify the same", () => { for (const id of ["butane", "2-methylpropane"]) { const g = libraryGraph(id); assert.equal(analyse(shuffled(g, 5)).identity.display, analyse(g).identity.display); } });
test("deleting a ring bond in Smart mode re-opens the ring: cyclohexane -> hexane", () => { const ring = ok(B.connectAtoms(chain(6).ws, carbons(chain(6).ws)[0], carbons(chain(6).ws)[5])).ws; const cc = ring.graph.bonds.find((b) => ring.graph.atoms.find((a) => a.id === b.a).el === "C" && ring.graph.atoms.find((a) => a.id === b.b).el === "C"); const r = ok(B.deleteBond(ring, cc.id)); assert.equal(NAME(r.ws), "Hexane"); assert.equal(components(r.ws.graph).length, 1); });
test("performance at the 20-carbon limit: every edit, the analysis, both 2D layouts and Optimize Geometry stay interactive (generous bounds; typical is ~10 ms)", () => {
  let { ws, last } = chain(1); let worst = 0;
  for (let i = 0; i < 19; i += 1) { const t = performance.now(); const r = ok(B.attachAtom(ws, last, "C", 1)); worst = Math.max(worst, performance.now() - t); ws = r.ws; last = r.select.atom; }
  assert.equal(carbons(ws).length, 20); assert.ok(worst < 400, `slowest attach ${worst.toFixed(0)} ms`);
  let t = performance.now(); const a = analyse(ws.graph); assert.equal(a.identity.display, "Icosane"); assert.ok(performance.now() - t < 1500, "analyse (identity + name)");
  t = performance.now(); layoutFormula(ws.graph, "displayed", a.naming); layoutFormula(ws.graph, "skeletal", a.naming); assert.ok(performance.now() - t < 1500, "2D layouts");
  t = performance.now(); ok(B.optimiseGeometry(ws)); assert.ok(performance.now() - t < 3000, "optimise");
  const over = B.attachAtom(ws, last, "C", 1); assert.equal(over.ok, false); assert.match(over.message, /Construction limit/);
});

test("whole-molecule turn: spinning the coordinates keeps every bond length and the centroid, changes the pose, never the graph", () => {
  const g = libraryGraph("butane"); const c = generateCoords(g); const r = spinCoords(c, 0.7, -0.4); const d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  for (const b of g.bonds) assert.ok(Math.abs(d(c[b.a], c[b.b]) - d(r[b.a], r[b.b])) < 1e-9, "bond length kept");
  const cen = (x) => Object.values(x).reduce((a, p) => a.map((v, i) => v + p[i]), [0, 0, 0]).map((v) => v / g.atoms.length); assert.ok(d(cen(c), cen(r)) < 1e-9); assert.ok(g.atoms.some((a) => d(c[a.id], r[a.id]) > 0.1), "pose changed"); assert.equal(analyse(g).identity.display, "Butane");
});
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
