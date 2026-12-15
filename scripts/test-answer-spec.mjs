import assert from "node:assert/strict";
import { splitStimulus, readAnswerSettings, withAnswerSettings, answerSettingsProblems } from "../src/lib/answerSpec.js";
import { validateStimulus } from "../src/lib/stimulusSchema.js";
import { getVisualStatus } from "../src/pages/admin/questions/visualStatus.js";
let pass = 0, fail = 0;
const t = (n, f) => { try { f(); pass++; console.log("  ok  ", n); } catch (e) { fail++; console.log("  FAIL", n, "\n      ", e.message); } };
const graph = { kind: "graph", unit: "", xLabel: "Time (s)", yLabel: "[A] (mol dm⁻³)", xMin: 0, xMax: 60, yMin: 0, yMax: 0.5, xStep: 10, yStep: 0.1 };
t("auto leaves visual_data exactly as it was", () => {
  assert.equal(withAnswerSettings(null, { kind: "auto", unit: "" }), null);
  const v = { type: "table", table: { headers: ["a"], rows: [["1"]] }, placement: { side: "left", width: "half" } };
  assert.deepEqual(withAnswerSettings(v, { kind: "auto", unit: "" }), v);
});
t("question without a visual gets a carrier that is valid, never counted as a visual, and splits back to no stimulus", () => {
  const c = withAnswerSettings(null, graph);
  assert.equal(c.type, "answer-only"); assert.equal(validateStimulus(c).valid, true);
  assert.equal(getVisualStatus({ visual_data: c, question_content: "Use the graph below." }), "possible-visual-needed");
  assert.equal(getVisualStatus({ visual_data: c, question_content: "Find k." }), "no-visual");
  const s = splitStimulus(c); assert.equal(s.stimulus, null); assert.equal(s.answerSpec.graph.xMax, 60);
});
t("a real visual keeps its keys (placement) and carries the settings, and splits back cleanly", () => {
  const v = { type: "table", table: { headers: ["a"], rows: [["1"]] }, placement: { side: "right", width: "half" } };
  const out = withAnswerSettings(v, { kind: "numeric", unit: "mol dm⁻³" });
  assert.equal(out.type, "table"); assert.equal(out.placement.side, "right"); assert.equal(out.answerUnit, "mol dm⁻³");
  const s = splitStimulus(out); assert.deepEqual(s.stimulus, v); assert.equal(s.answerUnit, "mol dm⁻³");
});
t("switching back to automatic removes the settings, and an answer-only carrier disappears", () => {
  const out = withAnswerSettings(withAnswerSettings(null, graph), { kind: "auto", unit: "" });
  assert.equal(out, null);
  const v = { type: "table", table: { headers: [], rows: [] }, answerUnit: "g" };
  assert.equal("answerUnit" in withAnswerSettings(v, { kind: "auto", unit: "" }), false);
});
t("editor settings round-trip", () => {
  const back = readAnswerSettings(withAnswerSettings(null, graph));
  assert.equal(back.kind, "graph"); assert.equal(back.xLabel, "Time (s)"); assert.equal(back.yStep, 0.1);
  assert.equal(readAnswerSettings(null).kind, "auto");
});
t("bad graph settings are explained in plain words", () => {
  assert.equal(answerSettingsProblems(graph).length, 0);
  assert.ok(answerSettingsProblems({ ...graph, xLabel: "" }).join().includes("Name both axes"));
  assert.ok(answerSettingsProblems({ ...graph, xMax: 0 }).join().includes("x axis maximum"));
  assert.ok(answerSettingsProblems({ ...graph, yStep: 0 }).join().includes("step"));
  assert.equal(answerSettingsProblems({ kind: "numeric", unit: "g" }).length, 0);
});
t("string-encoded or missing visual_data does not crash", () => {
  assert.equal(splitStimulus(undefined).stimulus, null); assert.equal(splitStimulus("x").stimulus, "x");
});
console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
