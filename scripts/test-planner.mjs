// Unit tests for the Class Planner pure logic: syllabus codes, bank grouping, calendar dates, ManageBac text.
import assert from "node:assert/strict";
import { normalizeCode, searchCodes, codesForConcepts, findSubtopic } from "../src/lib/planner/syllabus.js";
import { buildBank, groupByTopic, countsByCode, itemsForCode, kindOfResourceType } from "../src/lib/planner/bank.js";
import { monthGrid, weekDays, addDays, weekday, prettyDate, blockFromItem, withStarts, clock, lessonText } from "../src/lib/planner/lessonModel.js";
import { MASTER_DECKS } from "../src/data/decks/index.js";
let n = 0; const t = (name, fn) => { try { fn(); n++; console.log("  ok  ", name); } catch (e) { console.log("  FAIL", name, "\n      ", e.message.split("\n")[0]); process.exitCode = 1; } };

t("codes: 'Reactivity 3.4', 'r3.4', 'R 3.4' and unit 'R3' normalise; junk does not", () => {
  assert.equal(normalizeCode("Reactivity 3.4"), "R3.4"); assert.equal(normalizeCode("r3.4"), "R3.4"); assert.equal(normalizeCode("R 3.4"), "R3.4"); assert.equal(normalizeCode("Structure 1"), "S1");
  assert.equal(normalizeCode("acids"), null); assert.equal(normalizeCode(null), null);
});
t("syllabus tree comes from the curriculum map and the deck placements exist in it", () => {
  for (const d of MASTER_DECKS) for (const p of d.placements) assert.ok(findSubtopic(p.code), `${d.id} -> ${p.code}`);
});
t("search: a code finds that sub-topic; a unit code finds all its sub-topics; words find titles", () => {
  assert.deepEqual(searchCodes("R1.1"), ["R1.1"]); assert.ok(searchCodes("R1").length >= 3 && searchCodes("R1").every((c) => c.startsWith("R1.")));
  assert.ok(searchCodes("enthalpy").includes("R1.1")); assert.equal(searchCodes(""), null);
});
t("simulations find their topic through the curriculum concept lists", () => { assert.ok(codesForConcepts(["electron-configuration"]).includes("S1.3")); assert.deepEqual(codesForConcepts(["no-such-concept"]), []); });

const bank = buildBank({
  decks: MASTER_DECKS,
  resources: [
    { id: "a", title: "Conjugate pairs", topic: "Reactivity 3.1", resourceType: "Worksheet", fileType: "PDF" },
    { id: "b", title: "Titration", topic: "Reactivity 3.1", resourceType: "Lab Practical", fileType: "DOCX" },
    { id: "c", title: "Unit overview", topic: "Reactivity 3", resourceType: "Notes", fileType: "PDF" },
    { id: "d", title: "Mystery file", topic: null, resourceType: "Other", fileType: "PDF" },
  ],
  sims: [{ id: "s", title: "Config", conceptIds: ["electron-configuration"], status: "live" }, { id: "x", title: "Planned", conceptIds: ["electron-configuration"], status: "planned" }],
  questions: [{ id: "q1", topicCode: "Reactivity 3.1" }, { id: "q2", topicCode: "Reactivity 3.1" }],
});
t("kinds: worksheet, lab, notes and presentation map; other types sit with Notes", () => {
  assert.equal(kindOfResourceType("Worksheet"), "Worksheets"); assert.equal(kindOfResourceType("Lab Practical"), "Labs"); assert.equal(kindOfResourceType("Presentation"), "Slides"); assert.equal(kindOfResourceType("Guide"), "Notes");
});
t("bank: planned simulations are left out; questions are one item per topic", () => { assert.ok(!bank.some((i) => i.id === "sim:x")); assert.equal(bank.filter((i) => i.kind === "Questions").length, 1); });
t("group by topic: headed by the topic title and code, in syllabus order; unit-level and unlinked have their own groups", () => {
  const g = groupByTopic(bank); const r31 = g.find((x) => x.code === "R3.1");
  assert.equal(r31.title, findSubtopic("R3.1").title); assert.deepEqual(r31.items.map((i) => i.kind).sort(), ["Labs", "Questions", "Worksheets"]);
  assert.ok(g.find((x) => x.code === "R3" && /whole unit/.test(x.title))); assert.equal(g.at(-1).code, null);
  const codes = g.filter((x) => x.code && x.code.includes(".")).map((x) => x.code); assert.deepEqual(codes, [...codes].sort((a, b) => (a[0] === b[0] ? a.localeCompare(b, undefined, { numeric: true }) : a[0] === "S" ? -1 : 1)));
});
t("filter by type and by search (title or code); lesson's own topic goes first", () => {
  assert.deepEqual(groupByTopic(bank, { kind: "Labs" }).flatMap((g) => g.items.map((i) => i.title)), ["Titration"]);
  const q = groupByTopic(bank, { query: "R3.1", codes: searchCodes("R3.1") }); assert.ok(q.some((g) => g.code === "R3.1"));
  assert.equal(groupByTopic(bank, { first: "R3.4" })[0].code, "R3.4");
});
t("syllabus view counts: sub-topic counts roll up into the unit; unit-level items count at unit", () => {
  const c = countsByCode(bank); assert.equal(c["R3.1"], 3); assert.ok(c["R3"] >= 3 + 1); assert.equal(itemsForCode(bank, "R3.1", { kind: "Labs" }).length, 1);
});

t("calendar: weeks start Monday; month grid is whole weeks; days cross month ends", () => {
  assert.equal(weekday("2026-12-03"), 3); assert.equal(monthGrid(2026, 11)[0], "2026-11-30"); assert.equal(monthGrid(2026, 11).length % 7, 0);
  assert.equal(weekDays("2026-12-03")[0], "2026-11-30"); assert.equal(weekDays("2026-12-03")[6], "2026-12-06"); assert.equal(addDays("2026-12-31", 1), "2027-01-01"); assert.equal(prettyDate("2026-12-03"), "Thu 3 Dec 2026");
});
t("adding to a lesson makes an independent block with a sensible length; questions add 5 at most", () => {
  const deck = bank.find((i) => i.kind === "Slides"); const b = blockFromItem(deck); assert.equal(b.blockType, "Slides"); assert.equal(b.sourceType, "elab_teach"); assert.equal(b.durationMinutes, 15); assert.equal(b.content.open.type, "deck");
  const many = { id: "qs:R1.1", kind: "Questions", title: "x", codes: ["R1.1"], open: { type: "questions", ids: ["1", "2", "3", "4", "5", "6", "7"] }, source: "question_bank" };
  assert.equal(blockFromItem(many).content.open.ids.length, 5); assert.match(blockFromItem(many).title, /5 questions/);
  const res = blockFromItem(bank.find((i) => i.id === "res:a")); assert.equal(res.blockType, "Worksheet"); assert.equal(res.content.resource.id, "a");
});
t("timeline starts add up; ManageBac text carries date, class, title, topic, times and notes", () => {
  const blocks = [{ block_type: "Slides", title: "Deck", duration_minutes: 15 }, { block_type: "Lab", title: "Titration", duration_minutes: 30 }];
  assert.deepEqual(withStarts(blocks).map((b) => b.start), [0, 15]); assert.equal(clock(75), "1:15");
  const txt = lessonText({ title: "Acids", topic_code: "R3.1", planned_date: "2026-12-03", class_group: "DP1", duration_minutes: 60, notes: "Bring goggles" }, blocks);
  assert.match(txt, /^Thu 3 Dec 2026 — DP1 \(60 min\)/); assert.match(txt, new RegExp(`Acids \\(R3.1 ${findSubtopic("R3.1").title}\\)`)); assert.match(txt, /• 0:15 Lab: Titration \(30 min\)/); assert.match(txt, /Notes: Bring goggles/);
  assert.ok(!/undefined|null/.test(lessonText({ title: "T", duration_minutes: 60 }, [])));
});
console.log(`\n${n} tests`);
