// Displacement & Reactivity Lab model checks.  Run: node scripts/test-displacement-lab.mjs
import assert from "node:assert/strict";
import { STRIPS, test, seriesFrom, acidClass, progress } from "../src/engines/displacement-lab/model.js";
import { METALS } from "../src/engines/electrochem-shared/data.js";
let n = 0; const t = (name, fn) => { try { fn(); n += 1; console.log("  ok  ", name); } catch (e) { process.exitCode = 1; console.log("  FAIL", name, "\n      ", e.message); } };
t("a metal displaces another's ions exactly when its E⦵ is more negative (all 56 pairs)", () => { for (const a of METALS) for (const b of METALS) { if (a.id === b.id) continue; assert.equal(test(a.id, b.id).react, a.E < b.E, `${a.id} in ${b.id}`); } });
t("same metal in its own solution: no test", () => { assert.ok(test("Zn", "Zn").same); });
t("Mg in CuSO₄ reacts with E⦵cell +2.71 V: Mg(s) + Cu²⁺(aq) → Mg²⁺(aq) + Cu(s)", () => { const r = test("Mg", "Cu"); assert.ok(r.react); assert.equal(r.E0, 2.71); assert.equal(r.cell.overall, "Mg(s) + Cu²⁺(aq) → Mg²⁺(aq) + Cu(s)"); });
t("Cu in ZnSO₄: no reaction; Zn in MgSO₄: no reaction (Mg is more reactive)", () => { assert.ok(!test("Cu", "Zn").react); assert.ok(!test("Zn", "Mg").react); });
t("Zn in AgNO₃: 2 silver ions per zinc: Zn(s) + 2Ag⁺(aq) → Zn²⁺(aq) + 2Ag(s), +1.56 V", () => { const r = test("Zn", "Ag"); assert.equal(r.E0, 1.56); assert.equal(r.cell.overall, "Zn(s) + 2Ag⁺(aq) → Zn²⁺(aq) + 2Ag(s)"); });
t("the reactivity series built from a full set of tests reproduces the E⦵ order (Mg first, Ag last)", () => { const res = {}; for (const a of STRIPS) { res[a.id] = {}; for (const b of STRIPS) if (a.id !== b.id) res[a.id][b.id] = test(a.id, b.id).react; } const s = seriesFrom(res); assert.deepEqual(s.map((x) => x.id), ["Mg", "Al", "Zn", "Fe", "Ni", "Pb", "Cu", "Ag"]); assert.deepEqual(s.map((x) => x.wins), [7, 6, 5, 4, 3, 2, 1, 0]); });
t("a strip tested against only some solutions is NOT used to build the series", () => { assert.equal(seriesFrom({ Zn: { Cu: true } }).length, 0); });
t("metal + acid: Mg, Al, Zn, Fe, Ni, Pb react (E⦵ < 0); Cu and Ag do not; illustrative fizzing classes, not rates derived from E⦵", () => { for (const m of METALS) assert.equal(acidClass(m.id).reacts, m.E < 0); assert.ok(acidClass("Mg").speed > acidClass("Zn").speed && acidClass("Zn").speed > acidClass("Fe").speed && acidClass("Fe").speed > acidClass("Pb").speed); assert.equal(acidClass("Cu").bubbles, 0); });
t("metal + acid equation comes from the hydrogen electrode data: Zn + 2H⁺ → Zn²⁺ + H₂", () => { assert.equal(acidClass("Zn").eq, "Zn(s) + 2H⁺(aq) → Zn²⁺(aq) + H₂(g)"); assert.equal(acidClass("Cu").eq, null); });
t("progress runs from 0 to 1 for a reacting pair and stays 0 for a non-reacting pair", () => { const r = test("Mg", "Cu"); assert.equal(progress(r, 0, 0), 0); assert.equal(progress(r, 0, 100), 1); assert.equal(progress(test("Cu", "Zn"), 0, 100), 0); });
t("illustrative progress is not proportional to E⦵ and passivation slows Al's acid visual", () => {
  assert.equal(test("Mg","Cu").rate,test("Zn","Fe").rate);
  assert.equal(acidClass("Al").cls,"slow"); assert.ok(acidClass("Al").speed < acidClass("Zn").speed);
});
console.log(`\n${n} displacement-lab model checks passed${process.exitCode ? " (WITH FAILURES)" : ""}`);
