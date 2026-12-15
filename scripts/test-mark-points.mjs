import assert from "node:assert/strict";
import { markPoints } from "../src/lib/markPoints.js";
let pass = 0, fail = 0;
const t = (n, f) => { try { f(); pass++; console.log("  ok  ", n); } catch (e) { fail++; console.log("  FAIL", n, "\n      ", e.message); } };
t("lines and bullets", () => assert.deepEqual(markPoints("M1 hydrogen bonds between water molecules\nM2: stronger than London forces so more energy needed\n- extra"), ["hydrogen bonds between water molecules", "stronger than London forces so more energy needed", "extra"]));
t("numbered", () => assert.deepEqual(markPoints("1. first point\n2) second point"), ["first point", "second point"]));
t("array of strings and objects", () => assert.deepEqual(markPoints(["a", { text: "b" }, { point: "c" }]), ["a", "b", "c"]));
t("empty", () => { assert.deepEqual(markPoints(null), []); assert.deepEqual(markPoints(""), []); });
console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
