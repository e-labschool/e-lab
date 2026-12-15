import assert from "node:assert/strict";
import { parseNumeric, countSigFigs, requiredSigFigs, withinTolerance, answerHint } from "../src/lib/answerParse.js";
let pass = 0, fail = 0;
const t = (n, f) => { try { f(); pass++; console.log("  ok  ", n); } catch (e) { fail++; console.log("  FAIL", n, "\n      ", e.message); } };
const close = (a, b) => assert.ok(Math.abs(a - b) <= Math.abs(b) * 1e-12, `${a} != ${b}`);

t("decimal", () => { const p = parseNumeric("0.0013"); close(p.value, 0.0013); assert.equal(p.sigFigs, 2); assert.equal(p.form, "decimal"); });
for (const s of ["1.3e-3", "1.3E-3", "1.3 x 10^-3", "1.3 × 10^-3", "1.3×10⁻³", "1.3 * 10^(-3)", "1.3x10-3", "1.3 × 10−3"]) {
  t(`scientific: ${s}`, () => { const p = parseNumeric(s); assert.ok(p.ok, "not parsed"); close(p.value, 0.0013); assert.equal(p.sigFigs, 2); assert.equal(p.normalised, "1.3e-3"); });
}
t("negative and unicode minus", () => { close(parseNumeric("−6.02 × 10³").value, -6020); close(parseNumeric("-4.5").value, -4.5); });
t("thousands separator", () => close(parseNumeric("2,500").value, 2500));
t("garbage rejected", () => { for (const s of ["", "abc", "1.3 x 10^", "1..3", "1.3e", "10^-3"]) assert.equal(parseNumeric(s).ok, false, s); });
t("big and small exponents", () => { close(parseNumeric("6.02e23").value, 6.02e23); close(parseNumeric("1.00 × 10⁻¹⁴").value, 1e-14); });
t("significant figures", () => {
  const cases = { "1.30": 3, "0.0013": 2, "2500": 2, "2500.": 4, "0.00": 1, "100": 1, "1.0": 2, "10.0": 3, "0.050": 2, "123456": 6 };
  for (const [k, v] of Object.entries(cases)) assert.equal(countSigFigs(k), v, k);
});
t("required sig figs from question text", () => {
  assert.equal(requiredSigFigs("Give your answer to 3 significant figures."), 3);
  assert.equal(requiredSigFigs("Answer to two s.f."), 2);
  assert.equal(requiredSigFigs("Calculate the pH."), null);
});
t("tolerance", () => { assert.ok(withinTolerance(1.32e-3, 1.319e-3)); assert.ok(!withinTolerance(1.4e-3, 1.319e-3)); assert.ok(withinTolerance(0, 0)); });
t("hints", () => {
  assert.equal(answerHint("1.3 × 10⁻³", { sigFigs: 3 }).tone, "warn");
  assert.match(answerHint("1.3 × 10⁻³", { sigFigs: 3 }).text, /2 significant figures; the question asks for 3/);
  assert.equal(answerHint("1.32e-3", { sigFigs: 3 }).tone, "ok");
  assert.equal(answerHint("xyz").tone, "warn");
  assert.equal(answerHint(""), null);
});
console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
