// Tests for the statement-level syllabus, the "by topic" groups and the tick-selection model.
import assert from "node:assert/strict";
import { allStatements, allSubtopics, findSubtopic, topicOf, codesRelated, normalizeCode, searchCodes } from "../src/lib/planner/syllabus.js";
import { STATEMENTS } from "../src/data/curricula/dp-chemistry/statements.js";
import { THEMES } from "../src/data/curricula/dp-chemistry/themes.js";
import { stateOf, toggle, toggleMany, stateOfMany, topicsTouched, removeCode } from "../src/lib/planner/topicSelection.js";
let n = 0; const t = (name, fn) => { try { fn(); n++; console.log("  ok  ", name); } catch (e) { console.log("  FAIL", name, "\n      ", e.message.split("\n")[0]); process.exitCode = 1; } };

t("165 statements; each sits under a topic of the curriculum map", () => {
  assert.equal(STATEMENTS.length, 165); for (const s of STATEMENTS) assert.ok(findSubtopic(topicOf(s.code)), s.code);
});
t("themes: every statement is a home statement of exactly one group; 'also' codes exist", () => {
  const all = new Set(allStatements().map((s) => s.code)); const seen = {};
  for (const th of THEMES) for (const c of th.clusters) { for (const k of c.codes) { assert.ok(all.has(k), k); seen[k] = (seen[k] || 0) + 1; } for (const k of c.also || []) assert.ok(all.has(k), k); }
  assert.deepEqual([...all].filter((k) => !seen[k]), []); assert.deepEqual(Object.values(seen).filter((v) => v > 1), []);
});
t("codes relate across levels: R3.1 serves R3.1.4 and back; R3.1 does not serve R3.2.1", () => {
  assert.ok(codesRelated("R3.1", "R3.1.4")); assert.ok(codesRelated("R3.1.4", "R3.1")); assert.ok(!codesRelated("R3.1", "R3.2.1")); assert.ok(!codesRelated("R3.1", "R3.10"));
  assert.equal(normalizeCode("Reactivity 3.1.4"), "R3.1.4"); assert.ok(searchCodes("R3.1.4").includes("R3.1"));
});
t("ticking two statements gives a part-ticked topic; ticking all of a topic packs to the topic code", () => {
  let s = toggle([], "R3.1.1"); s = toggle(s, "R3.1.2"); assert.deepEqual(s.sort(), ["R3.1.1", "R3.1.2"]); assert.equal(stateOf(s, "R3.1"), "part");
  const full = allStatements().filter((x) => topicOf(x.code) === "R3.1").map((x) => x.code); let f = []; for (const c of full) f = toggle(f, c);
  assert.deepEqual(f, ["R3.1"]); assert.equal(stateOf(f, "R3.1"), "on"); assert.equal(stateOf(f, "R3.1.7"), "on");
});
t("unticking one statement of a ticked topic leaves the rest; removeCode clears a topic", () => {
  const s = toggle(["R3.1"], "R3.1.4"); assert.ok(!s.includes("R3.1")); assert.equal(stateOf(s, "R3.1.4"), "off"); assert.equal(stateOf(s, "R3.1.5"), "on");
  assert.equal(stateOf(removeCode(["R3.1"], "R3.1"), "R3.1"), "off");
});
t("a group toggles as a whole and reports part/on/off; topicsTouched lists the topics", () => {
  const g = THEMES.find((x) => x.id === "acidbase").clusters[0].codes;
  let s = toggleMany([], g); assert.equal(stateOfMany(s, g), "on"); assert.equal(stateOf(s, "R3.1"), "part"); assert.deepEqual(topicsTouched(s), ["R3.1"]);
  s = toggle(s, g[0]); assert.equal(stateOfMany(s, g), "part"); s = toggleMany(s, g); assert.equal(stateOfMany(s, g), "on"); s = toggleMany(s, g); assert.equal(stateOfMany(s, g), "off");
});
import { planCodes, pickTitle, lessonsIn, todaysLessons, readiness, itemServes } from "../src/lib/planner/lessonLibrary.js";
import { folderProblem, monthFolderNames, folderPath } from "../src/lib/lessonFolderRules.js";
t("pickTitle names a group exactly, else the topic", () => {
  assert.equal(pickTitle(["R3.1.1", "R3.1.2", "R3.1.3"]), "Theories of acids and bases"); assert.equal(pickTitle(["R3.1.1"]), findSubtopic("R3.1").title); assert.match(pickTitle(["R3.1.1", "R3.2.1"]), /\+ 1 more/);
  assert.deepEqual(planCodes({ topic_codes: ["R3.1"], topic_code: "R3.2" }), ["R3.1"]); assert.deepEqual(planCodes({ topic_code: "R3.2" }), ["R3.2"]); assert.deepEqual(planCodes({}), []);
});
t("folders: depth 2, cap 30, duplicate names, month shortcut names", () => {
  const f = (id, parent, name) => ({ id, parent_id: parent, name });
  assert.equal(folderProblem([f("a", null, "Dec"), f("b", "a", "Week 1")], { name: "x", parentId: "b" }), "Folders can only go two levels deep.");
  assert.match(folderProblem([f("a", null, "Dec")], { name: "dec", parentId: null }), /already a folder/); assert.match(folderProblem([], { name: "  " }), /name/);
  assert.match(folderProblem(Array.from({ length: 30 }, (_, i) => f("i" + i, null, "F" + i)), { name: "new" }), /30/); assert.equal(folderProblem([f("a", null, "Dec")], { name: "Week 1", parentId: "a" }), null);
  assert.deepEqual(monthFolderNames(2026, 11), { month: "December 2026", weeks: ["Week 1", "Week 2", "Week 3", "Week 4"] }); assert.equal(folderPath([f("a", null, "Dec"), f("b", "a", "Week 1")], "b"), "Dec / Week 1");
});
t("lessons in a folder include sub-folders; 'no folder' and today", () => {
  const folders = [{ id: "a", parent_id: null }, { id: "b", parent_id: "a" }]; const plans = [{ id: 1, folder_id: "b", planned_date: "2026-12-04" }, { id: 2, folder_id: "a", planned_date: null }, { id: 3, folder_id: null, planned_date: "2026-12-03" }];
  assert.deepEqual(lessonsIn(plans, "a", folders).map((p) => p.id), [1, 2]); assert.deepEqual(lessonsIn(plans, null, folders).map((p) => p.id), [3]); assert.equal(lessonsIn(plans, "all", folders).length, 3);
  assert.deepEqual(todaysLessons(plans, "2026-12-03").map((p) => p.id), [3]);
});
t("ready check flags removed items; bank items serve picked codes across levels", () => {
  const blocks = [{ id: 1, content: { open: { type: "deck", id: "d1" } } }, { id: 2, content: { open: { type: "deck", id: "gone" } } }, { id: 3, content: { open: { type: "resource", id: "r1" }, resource: { id: "r1" } } }, { id: 4, content: { open: { type: "resource", id: "r2" }, resource: { id: "r2" } } }, { id: 5, content: {} }];
  const r = readiness(blocks, { bankIds: new Set(["res:r1"]), deckIds: new Set(["d1"]), simIds: new Set() });
  assert.deepEqual(r.map((x) => x.ok), [true, false, true, false, true]); assert.match(r[1].why, /no longer available/);
  assert.ok(itemServes({ codes: ["R3.1"] }, ["R3.1.4"])); assert.ok(!itemServes({ codes: ["R3.2"] }, ["R3.1.4"])); assert.ok(itemServes({ codes: [] }, []));
});
import { buildSteps, blockStarts } from "../src/lib/planner/presentSteps.js";
await (async () => {
  const blocks = [
    { id: "a", block_type: "Slides", title: "Deck", content: { open: { type: "deck", id: "d1" } } }, { id: "b", block_type: "Slides", title: "Gone", content: { open: { type: "deck", id: "nope" } } },
    { id: "c", block_type: "Simulation", title: "Sim", content: { open: { type: "sim", id: "s1" } } }, { id: "d", block_type: "Worksheet", title: "WS", content: { open: { type: "resource", id: "r" }, resource: { id: "r" } } },
    { id: "e", block_type: "Questions", title: "Qs", content: { open: { type: "questions", ids: ["q1", "q9"] } } }, { id: "f", block_type: "Custom", title: "Note", content: { body: "hi" } }, { id: "g", block_type: "Notes", title: "Private", student_facing: false, content: {} },
  ];
  const steps = await buildSteps(blocks, { getDeck: async (id) => (id === "d1" ? { id, title: "D", slides: [{ id: 1 }, { id: 2 }] } : null), questions: [{ id: "q1" }], simIds: new Set(["s1"]) });
  t("presenter steps: one per slide, sim, file, questions, text; missing and private blocks are skipped", () => {
    assert.deepEqual(steps.map((x) => x.kind), ["slide", "slide", "sim", "file", "questions", "text"]); assert.equal(steps[4].questions.length, 1);
    assert.deepEqual(blockStarts(steps).map((x) => [x.blockId, x.index]), [["a", 0], ["c", 2], ["d", 3], ["e", 4], ["f", 5]]);
  });
})();
import { titleWithoutCodes, payloadForRow, legacyTopic, folderSlugFor, codesFromName, codesForDetection, rowProblem, codesOfRow, coverage, untagged, TEACHER_FOLDERS } from "../src/lib/resources/teacherLibrary.js";
t("admin drop: folder from kind and file name; codes from the name keep statements", () => {
  assert.equal(folderSlugFor({ kind: "Worksheet", name: "R3.1 ws.docx" }), "worksheets"); assert.equal(folderSlugFor({ kind: "Worksheet", name: "R3.1 Unit test mark scheme.pdf" }), "assessments");
  assert.equal(folderSlugFor({ kind: "Presentation", name: "x.pptx" }), "ppts"); assert.equal(folderSlugFor({ kind: "Other", name: "x", isLink: true }), "videos-links"); assert.equal(folderSlugFor({ kind: "Other", name: "R3 unit planner.docx" }), "unit-planners");
  assert.deepEqual(codesFromName("R3.1.1 and R3.1.2 handout.pdf"), ["R3.1.1", "R3.1.2"]); assert.deepEqual(codesFromName("Reactivity 3.4 notes"), ["R3.4"]); assert.deepEqual(codesFromName("R9.9 nothing"), []); assert.deepEqual(codesFromName("S1.1.1 notes"), ["S1.1.1"]);
  assert.deepEqual(codesForDetection("plain.pdf", { subtopic: "Reactivity 3.1" }), ["R3.1"]); assert.deepEqual(codesForDetection("plain.pdf", {}), []);
  assert.equal(rowProblem({ title: "a", codes: [] }), "Needs a topic"); assert.equal(rowProblem({ title: " ", codes: ["R3.1"] }), "Needs a title"); assert.equal(rowProblem({ title: "a", codes: ["R3.1"] }), null);
});
t("coverage counts files per topic and folder; old text tags and statement tags count; untagged are listed", () => {
  const folders = [{ id: "f1", slug: "worksheets" }, { id: "f2", slug: "ppts" }];
  const rows = [{ id: 1, folder_id: "f1", topic_codes: ["R3.1.1", "R3.1.2"] }, { id: 2, folder_id: "f1", subtopic: "Reactivity 3.1" }, { id: 3, folder_id: "f2", topic_codes: ["R3.4"] }, { id: 4, folder_id: "f1" }, { id: 5, folder_id: "zzz", topic_codes: ["R3.1"] }];
  const c = Object.fromEntries(coverage(rows, folders).map((x) => [x.code, x.cells])); assert.equal(c["R3.1"].worksheets, 2); assert.equal(c["R3.4"].ppts, 1); assert.equal(c["R3.2"].worksheets, 0); assert.deepEqual(untagged(rows).map((r) => r.id), [4]);
  assert.deepEqual(codesOfRow({ topic: "Reactivity 3" }), ["R3"]); assert.equal(TEACHER_FOLDERS.length, 8);
});
t("a reviewed file becomes a teacher row with codes, old-style topic text, folder and type", () => {
  const p = payloadForRow({ title: " Conjugate pairs ", codes: ["R3.1.1", "R3.1.2"], folderSlug: "worksheets", kind: "Notes", level: "" }, { folderId: "f1", category: "worksheets-other", status: "published" });
  assert.equal(p.title, "Conjugate pairs"); assert.equal(p.audience, "teacher"); assert.equal(p.folder_id, "f1"); assert.deepEqual(p.topic_codes, ["R3.1.1", "R3.1.2"]); assert.equal(p.resource_type, "Worksheet"); assert.equal(p.level, null); assert.equal(p.subtopic, "Reactivity 3.1"); assert.equal(p.status, "published");
  assert.equal(payloadForRow({ title: "x", codes: [], folderSlug: "ppts", kind: "Presentation" }, { category: "c", status: "draft" }).folder_id, undefined); assert.deepEqual(legacyTopic(""), { topic: null, subtopic: null });
});
t("titles drop the codes and the words joining them", () => {
  assert.equal(titleWithoutCodes("R3.1.1 and R3.1.2 handout.pdf", "x"), "Handout"); assert.equal(titleWithoutCodes("R3.4 - SN1 or SN2 worksheet.docx", "x"), "SN1 or SN2 worksheet"); assert.equal(titleWithoutCodes("Plain name.pdf", "Plain name"), "Plain name");
});
console.log(`${n} passed`);
