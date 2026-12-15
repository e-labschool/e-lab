import assert from "node:assert/strict";
import { normaliseJoinCode, assignmentLinkProblem, linkFor, dueLabel, completionSummary, studentOverview } from "../src/lib/classroomRules.js";
let pass = 0, fail = 0;
const t = (n, f) => { try { f(); pass++; console.log("  ok  ", n); } catch (e) { fail++; console.log("  FAIL", n, "\n      ", e.message); } };
t("join code", () => {
  assert.equal(normaliseJoinCode(" ab3 k9z "), "AB3K9Z"); assert.equal(normaliseJoinCode("ab3-k9z"), "AB3K9Z");
  assert.equal(normaliseJoinCode("AB3K9"), null); assert.equal(normaliseJoinCode("AB3K9ZZ"), null);
  assert.equal(normaliseJoinCode("AB3K9O"), null, "letter O is never used"); assert.equal(normaliseJoinCode("AB3K91"), null, "digit 1 is never used");
});
t("assignment link", () => {
  assert.equal(assignmentLinkProblem("/student/simulations/buffer-action-visualizer"), null);
  for (const bad of ["", "student/solve", "//evil.com", "https://x.com", "/student/solve now", "/admin/users", "/auth"]) assert.ok(assignmentLinkProblem(bad), bad);
});
t("links", () => { assert.equal(linkFor("simulation", "x"), "/student/simulations/x"); assert.equal(linkFor("lesson", "ph-scale"), "/student/learn/ph-scale"); assert.equal(linkFor("practice"), "/student/solve"); assert.equal(linkFor("link", "/student/progress"), "/student/progress"); });
t("due labels", () => {
  const now = new Date(2026, 11, 15, 13, 0);
  assert.equal(dueLabel(null, now).text, "No due date");
  assert.equal(dueLabel(new Date(2026, 11, 15, 23, 0), now).text, "Due today");
  assert.equal(dueLabel(new Date(2026, 11, 16), now).text, "Due tomorrow");
  assert.equal(dueLabel(new Date(2026, 11, 20), now).text, "Due in 5 days");
  assert.equal(dueLabel(new Date(2026, 11, 14), now).text, "Overdue by 1 day");
  assert.equal(dueLabel(new Date(2026, 11, 12), now).tone, "late");
});
t("completion summary", () => {
  const roster = [{ student_id: "a", full_name: "A" }, { student_id: "b", full_name: "B" }, { student_id: "c", full_name: "C" }];
  const s = completionSummary([{ id: "1" }, { id: "2" }], roster, [{ assignment_id: "1", student_id: "a" }, { assignment_id: "1", student_id: "b" }, { assignment_id: "1", student_id: "zz" }]);
  assert.equal(s[0].done, 2, "a student who left the class is not counted"); assert.equal(s[0].total, 3); assert.deepEqual(s[0].notDone.map((r) => r.student_id), ["c"]);
  assert.equal(s[1].done, 0); assert.equal(s[1].notDone.length, 3);
});
t("class overview: statuses, counts and who is listed first", () => {
  const now = new Date("2026-12-15T12:00:00Z");
  const work = [{ id: "a1", due_at: "2026-12-10T00:00:00Z" }, { id: "a2", due_at: "2026-12-30T00:00:00Z" }, { id: "a3", due_at: null }];
  const roster = [{ student_id: "x", full_name: "Xena" }, { student_id: "y", full_name: "Yash" }, { student_id: "z", full_name: "Zed" }];
  const prog = [{ assignment_id: "a1", student_id: "x" }, { assignment_id: "a2", student_id: "x" }, { assignment_id: "a1", student_id: "z" }, { assignment_id: "a1", student_id: "gone" }];
  const o = studentOverview(work, roster, prog, now);
  assert.deepEqual(o.map((r) => r.student.student_id), ["y", "z", "x"]);
  assert.deepEqual(o[0].cells.map((c) => c.status), ["overdue", "open", "open"]); assert.equal(o[0].overdue, 1);
  assert.deepEqual(o[1].cells.map((c) => c.status), ["done", "open", "open"]);
  assert.equal(o[2].done, 2); assert.equal(o[2].total, 3);
  assert.deepEqual(studentOverview([], roster, [], now).map((r) => r.total), [0, 0, 0]);
});
console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
