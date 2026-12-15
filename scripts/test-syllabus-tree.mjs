// Tests for the statement-level syllabus, the "by topic" groups and the tick-selection model.
import assert from "node:assert/strict";
import { SYLLABUS, syllabusById, sectionsForLevel, displayCode, syllabusIdOfCodes, allStatements, allSubtopics, findSubtopic, topicOf, codesRelated, normalizeCode, searchCodes } from "../src/lib/planner/syllabus.js";
import { STATEMENTS } from "../src/data/curricula/dp-chemistry/statements.js";
import { THEMES } from "../src/data/curricula/dp-chemistry/themes.js";
import { stateOf, toggle, toggleMany, stateOfMany, topicsTouched, removeCode } from "../src/lib/planner/topicSelection.js";
let n = 0; const t = (name, fn) => { try { fn(); n++; console.log("  ok  ", name); } catch (e) { console.log("  FAIL", name, "\n      ", e.message.split("\n")[0]); process.exitCode = 1; } };

t("165 statements; each sits under a topic of the curriculum map", () => {
  assert.equal(STATEMENTS.length, 165); for (const s of STATEMENTS) assert.ok(findSubtopic(topicOf(s.code)), s.code);
});
t("themes: every statement is a home statement of exactly one group; 'also' codes exist", () => {
  const all = new Set(allStatements(SYLLABUS).map((s) => s.code)); const seen = {};
  for (const th of THEMES) for (const c of th.clusters) { for (const k of c.codes) { assert.ok(all.has(k), k); seen[k] = (seen[k] || 0) + 1; } for (const k of c.also || []) assert.ok(all.has(k), k); }
  assert.deepEqual([...all].filter((k) => !seen[k]), []); assert.deepEqual(Object.values(seen).filter((v) => v > 1), []);
});
t("codes relate across levels: R3.1 serves R3.1.4 and back; R3.1 does not serve R3.2.1", () => {
  assert.ok(codesRelated("R3.1", "R3.1.4")); assert.ok(codesRelated("R3.1.4", "R3.1")); assert.ok(!codesRelated("R3.1", "R3.2.1")); assert.ok(!codesRelated("R3.1", "R3.10"));
  assert.equal(normalizeCode("Reactivity 3.1.4"), "R3.1.4"); assert.ok(searchCodes("R3.1.4").includes("R3.1"));
});
t("ticking two statements gives a part-ticked topic; ticking all of a topic packs to the topic code", () => {
  let s = toggle([], "R3.1.1"); s = toggle(s, "R3.1.2"); assert.deepEqual(s.sort(), ["R3.1.1", "R3.1.2"]); assert.equal(stateOf(s, "R3.1"), "part");
  const full = allStatements(SYLLABUS).filter((x) => topicOf(x.code) === "R3.1").map((x) => x.code); let f = []; for (const c of full) f = toggle(f, c);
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
import { itemsForCurriculum } from "../src/lib/planner/bank.js";
import { codeLabel } from "../src/lib/planner/lessonLibrary.js";
t("Cambridge 9701 tree: 37 topics (1-22 AS, 23-37 A), 90 sub-topics, 353 outcomes, unique codes that never clash with IB", () => {
  const c = syllabusById("cambridge-9701"); const units = c.sections.flatMap((x) => x.units); assert.equal(units.length, 37);
  assert.deepEqual(c.sections.map((x) => [x.label, x.units.length]), [["AS Level", 22], ["A Level", 15]]); assert.equal(c.sections[0].units.at(-1).code, "C22"); assert.equal(c.sections[1].units[0].code, "C23");
  const subs = units.flatMap((u) => u.subtopics); assert.equal(subs.length, 90); const stm = subs.flatMap((x) => x.statements); assert.equal(stm.length, 353); assert.equal(new Set(stm.map((x) => x.code)).size, 353);
  assert.ok(stm.every((x) => x.text.length > 8 && x.text.length < 1100)); assert.ok(subs.every((x) => x.title.length > 3 && x.statements.length > 0));
  const ib = new Set(allStatements(SYLLABUS).map((x) => x.code)); assert.ok(stm.every((x) => !ib.has(x.code)));
});
t("Cambridge codes: shown without the C, found by search, related across levels, picked by level", () => {
  assert.equal(displayCode("C5.1.3"), "5.1.3"); assert.equal(displayCode("R3.1"), "R3.1"); assert.equal(syllabusIdOfCodes(["C1.1"]), "cambridge-9701"); assert.equal(syllabusIdOfCodes(["R3.1"]), "ib-dp"); assert.equal(syllabusIdOfCodes([]), "ib-dp");
  assert.equal(findSubtopic("C7.1").title.length > 3, true); assert.equal(normalizeCode("c7.1"), "C7.1"); assert.ok(codesRelated("C7.1", "C7.1.2")); assert.ok(searchCodes("equilibria").some((x) => x.startsWith("C")));
  assert.deepEqual(sectionsForLevel("AS"), ["AS Level"]); assert.deepEqual(sectionsForLevel("A"), ["A Level"]); assert.deepEqual(sectionsForLevel("AS & A"), ["AS Level", "A Level"]);
  assert.match(codeLabel("C7.1"), /^7\.1 /); let s = toggle([], "C7.1.1"); assert.equal(stateOf(s, "C7.1"), "part"); s = toggle(s, "C7.1"); assert.equal(stateOf(s, "C7.1"), "on");
  const items = [{ id: 1, codes: ["R3.1"] }, { id: 2, codes: ["C7.1"] }, { id: 3, codes: [] }]; assert.deepEqual(itemsForCurriculum(items, "cambridge-9701").map((i) => i.id), [2, 3]); assert.deepEqual(itemsForCurriculum(items, "ib-dp").map((i) => i.id), [1, 3]); assert.equal(itemsForCurriculum(items, null).length, 3);
});
import { classLabel, planClasses, joinClasses, classProblem, groupByClass } from "../src/lib/classRules.js";
t("classes and sections: labels, several classes on one lesson, duplicates, grouping by class", () => {
  assert.equal(classLabel({ name: "DP1", section: "A" }), "DP1 · A"); assert.equal(classLabel({ name: "DP2", section: "" }), "DP2"); assert.deepEqual(planClasses({ class_group: "DP1 · A; DP1 · C" }), ["DP1 · A", "DP1 · C"]); assert.deepEqual(planClasses({}), []);
  assert.equal(joinClasses(["DP1 · A", " DP1 · A", "DP1 · C"]), "DP1 · A; DP1 · C"); assert.match(classProblem([{ id: 1, name: "DP1", section: "A" }], { name: "dp1", section: "a" }), /already have/); assert.equal(classProblem([{ id: 1, name: "DP1", section: "A" }], { name: "DP1", section: "A" }, 1), null); assert.match(classProblem([], { name: " " }), /name/);
  const plans = [{ id: "p1", class_group: "DP1 · A; DP1 · C", planned_date: "2026-12-05" }, { id: "p2", class_group: "DP2", planned_date: null }, { id: "p3" }, { id: "p4", class_group: "DP1 · A", planned_date: "2026-12-01" }];
  const g = groupByClass(plans, [{ name: "DP1", section: "A" }, { name: "DP1", section: "C" }, { name: "AS1", section: "" }]);
  assert.deepEqual(g.classes.map((c) => c.name), ["DP1", "AS1", "DP2"]); const dp1 = g.classes[0]; assert.deepEqual(dp1.sections.map((x) => [x.section, x.lessons.map((l) => l.id)]), [["A", ["p4", "p1"]], ["C", ["p1"]]]); assert.deepEqual(g.unassigned.map((p) => p.id), ["p3"]); assert.equal(g.classes[1].sections[0].lessons.length, 0);
});
import { classTag, sectionStats } from "../src/lib/classRules.js";
import { groupUpcoming } from "../src/lib/planner/lessonLibrary.js";
t("class tags: IB, AS LEVEL, A LEVEL, AS & A; section stats count taught and find the next date", () => {
  assert.equal(classTag({ curriculum_id: "ib-dp" }), "IB"); assert.equal(classTag(undefined), "IB"); assert.equal(classTag({ curriculum_id: "cambridge-as-a-level", level: "AS" }), "AS LEVEL"); assert.equal(classTag({ curriculum_id: "cambridge-as-a-level", level: "A" }), "A LEVEL"); assert.equal(classTag({ curriculum_id: "cambridge-as-a-level", level: "AS & A" }), "AS & A"); assert.equal(classTag({ curriculum_id: "cambridge-as-a-level" }), "CAMBRIDGE");
  const l = [{ planned_date: "2026-12-01", taught_on: "2026-12-01" }, { planned_date: "2026-12-09" }, { planned_date: "2026-12-05" }, { planned_date: null }];
  assert.deepEqual(sectionStats(l, "2026-12-03"), { lessons: 4, taught: 1, next: "2026-12-05" }); assert.deepEqual(sectionStats([], "2026-12-03"), { lessons: 0, taught: 0, next: null });
});
t("Coming up groups: today, next 7 days, later, no date, earlier (newest first); nothing is dropped", () => {
  const P = (id, d) => ({ id, title: id, planned_date: d }); const plans = [P("a", "2026-12-03"), P("b", "2026-12-10"), P("c", "2026-12-11"), P("d", null), P("e", "2026-12-01"), P("f", "2026-11-20"), P("g", "2026-12-04")];
  const g = groupUpcoming(plans, "2026-12-03");
  assert.deepEqual(g.today.map((x) => x.id), ["a"]); assert.deepEqual(g.week.map((x) => x.id), ["g", "b"]); assert.deepEqual(g.later.map((x) => x.id), ["c"]); assert.deepEqual(g.undated.map((x) => x.id), ["d"]); assert.deepEqual(g.earlier.map((x) => x.id), ["e", "f"]);
  assert.equal(Object.values(g).flat().length, plans.length);
});
import { guessRole, sortZipEntries, bundleTitleFromZip, bundleRows, withRole, bundleFields, groupBundles, bundleMatchesCode, mimeForName } from "../src/lib/resources/teacherLibrary.js";
t("bundle: file roles are guessed from names; answer keys beat worksheets; pptx defaults to slides", () => {
  assert.equal(guessRole("R3.4 Worksheet.docx"), "worksheet"); assert.equal(guessRole("Worksheet answers.pdf"), "answers"); assert.equal(guessRole("Exit ticket.pdf"), "exit-ticket");
  assert.equal(guessRole("R3.4 Lesson.pptx"), "slides"); assert.equal(guessRole("Teacher guide.docx"), "teacher-guide"); assert.equal(guessRole("random.pdf"), "other");
});
t("bundle: zip entries — junk and folders skipped, unsupported types reported, titles tidied", () => {
  const { keep, skipped } = sortZipEntries(["a/", "__MACOSX/x.pdf", "a/.DS_Store", "a/~$tmp.docx", "a/._x.pdf", "a/Lesson.pptx", "a/Sheet.pdf", "a/movie.exe"]);
  assert.deepEqual(keep, ["a/Lesson.pptx", "a/Sheet.pdf"]); assert.deepEqual(skipped, ["a/movie.exe"]);
  assert.equal(bundleTitleFromZip("R3.4_Substitution  (v2).zip"), "R3.4 Substitution (v2)"); assert.ok(mimeForName("x.PNG"));
});
t("bundle: rows share id/title/topics; changing role moves the folder; db fields only for bundles; groups come out in role order", () => {
  const rows = bundleRows("b1", "R3.4", [{ name: "Exit ticket.pdf", size: 1 }, { name: "Lesson.pptx", size: 2 }, { name: "Answers.pdf", size: 3 }], ["R3.4"]);
  assert.ok(rows.every((r) => r.bundleId === "b1" && r.codes[0] === "R3.4")); const ex = rows[0]; assert.equal(ex.folderSlug, "worksheets");
  const q = withRole(ex, "quiz"); assert.equal(q.folderSlug, "assessments"); assert.deepEqual(bundleFields(q, "d1"), { bundle_id: "b1", bundle_title: "R3.4", file_role: "quiz", deck_id: "d1" }); assert.deepEqual(bundleFields({}), {});
  const g = groupBundles([{ id: 1, bundleId: "b1", fileRole: "answers", topicCodes: ["R3.4"] }, { id: 2, bundleId: "b1", fileRole: "slides", topicCodes: ["R3.4"] }, { id: 3 }]);
  assert.equal(g.length, 1); assert.deepEqual(g[0].files.map((f) => f.id), [2, 1]);
  assert.ok(bundleMatchesCode(g[0], "R3.4.2")); assert.ok(bundleMatchesCode(g[0], "R3")); assert.ok(!bundleMatchesCode(g[0], "R3.5")); assert.ok(bundleMatchesCode(g[0], null));
});
import { buildBank } from "../src/lib/planner/bank.js";
t("bundle in the planner bank: one 'Bundles' row adds every member; slides with a deck appear as the deck, not a duplicate file", () => {
  const R = (id, role, extra = {}) => ({ id, title: id, resourceType: "Worksheet", fileType: "PDF", topicCodes: ["R3.4"], bundleId: "b1", bundleTitle: "R3.4 Sub", fileRole: role, audience: "teacher", ...extra });
  const bank = buildBank({ decks: [{ id: "d1", title: "Deck", codes: ["R3.4"] }], resources: [R("ws", "worksheet"), R("sl", "slides", { deckId: "d1" }), R("ans", "answers")] });
  const row = bank.find((i) => i.kind === "Bundles"); assert.ok(row, "bundle row"); assert.equal(row.open.type, "bundle"); assert.equal(row.open.members.length, 3); assert.ok(row.open.members.includes("deck:d1"));
  assert.ok(!bank.some((i) => i.id === "res:sl"), "slide file replaced by deck");
});
t("short file-name codes decide the role, even when the title holds another keyword", () => {
  const E = { "SLD - Separating mixtures.pptx": "slides", "WS - Elements, compounds, mixtures.docx": "worksheet", "ET - States of matter and temperature.docx": "exit-ticket", "TOK - Separating mixtures.docx": "tok",
    "TG - Separating mixtures.docx": "teacher-guide", "ANS - Separating mixtures.pdf": "answers", "LAB - Chromatography of inks.docx": "lab", "PREP - Chromatography of inks.docx": "prep", "QZ - Particulate nature of matter.docx": "quiz", "TST - Particulate nature of matter.docx": "test",
    "ws-1.docx": "worksheet", "SLD.pptx": "slides", "WS - Test tube reactions.docx": "worksheet", "TG - Practical safety.docx": "teacher-guide" };
  for (const [name, role] of Object.entries(E)) assert.equal(guessRole(name), role, name);
  assert.equal(guessRole("Wsomething.docx"), "other"); assert.equal(guessRole("Tokyo guide.docx"), "teacher-guide");
});
console.log(`${n} passed`);
