import assert from "node:assert/strict";
import { formatChem } from "../src/lib/chemFormat.js";
let pass = 0, fail = 0;
const t = (n, f) => { try { f(); pass++; console.log("  ok  ", n); } catch (e) { fail++; console.log("  FAIL", n, "\n      ", e.message); } };
const show = (s) => formatChem(s).map((x) => (x.k === "sub" ? `_${x.t}_` : x.k === "sup" ? `^${x.t}^` : x.t)).join("");
t("formulae", () => {
  assert.equal(show("CH3COOH"), "CH_3_COOH");
  assert.equal(show("H2O"), "H_2_O");
  assert.equal(show("Ca(OH)2"), "Ca(OH)_2_");
  assert.equal(show("C6H12O6"), "C_6_H_12_O_6_");
});
t("charges", () => {
  assert.equal(show("SO4^2-"), "SO_4_^2−^");
  assert.equal(show("H+"), "H^+^");
  assert.equal(show("OH-"), "OH^−^");
});
t("a sentence is left alone, formulae inside it are formatted", () => {
  assert.equal(show("Water has H2O molecules."), "Water has H_2_O molecules.");
  assert.equal(show("2 mol of NaCl, then 0.5 mol"), "2 mol of NaCl, then 0.5 mol");
  assert.equal(show("pH 4.74"), "pH 4.74");
  assert.equal(show("Explain why"), "Explain why");
});
t("equation", () => assert.equal(show("2H2 + O2 -> 2H2O"), "2H_2_ + O_2_ -> 2H_2_O"));
t("trailing punctuation", () => assert.equal(show("(H2SO4)."), "(H_2_SO_4_)."));
console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
