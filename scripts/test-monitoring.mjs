import assert from "node:assert/strict";
import { makeReporter } from "../src/lib/monitoring.js";
import { shouldTrack } from "../src/lib/analytics.js";
let pass = 0, fail = 0;
const t = (n, f) => { try { f(); pass++; console.log("  ok  ", n); } catch (e) { fail++; console.log("  FAIL", n, "\n      ", e.message); } };
t("reports once, skips repeats, caps the session", () => {
  const sent = []; const r = makeReporter((p) => sent.push(p), { max: 3 });
  assert.equal(r(new Error("boom"), "a"), true); assert.equal(r(new Error("boom"), "a"), false);
  assert.equal(r(new Error("boom"), "b"), true); assert.equal(r("other"), true); assert.equal(r("fourth"), false);
  assert.equal(sent.length, 3);
});
t("ignores browser noise and empty errors", () => {
  const r = makeReporter(() => assert.fail("should not send"));
  assert.equal(r(new Error("ResizeObserver loop limit exceeded")), false); assert.equal(r(""), false); assert.equal(r(null), false);
});
t("payload has no personal fields", () => {
  const sent = []; makeReporter((p) => sent.push(p))(new Error("x"), "w");
  assert.deepEqual(Object.keys(sent[0]).sort(), ["at", "message", "path", "stack", "version", "where"]);
});
t("analytics off without a domain or with Do Not Track", () => {
  assert.equal(shouldTrack("", {}), false); assert.equal(shouldTrack("e-lab.school", {}), true);
  assert.equal(shouldTrack("e-lab.school", { doNotTrack: "1" }), false);
});
console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
