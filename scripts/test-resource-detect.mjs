#!/usr/bin/env node
// Auto-detection of resource details from a dropped file:   node scripts/test-resource-detect.mjs
import assert from "node:assert/strict";
import fs from "node:fs";
import { detectFromName, _peekForTests, shortCode } from "../src/lib/resources/detectResourceMeta.js";
let n = 0; const test = (name, fn) => { fn(); n++; console.log("  ok  ", name); };
test("worksheet with a syllabus code: kind, title, teacher audience, topic and subtopic", () => {
  const d = detectFromName("R3.4 - SN1 or SN2 worksheet.pdf");
  assert.equal(d.resource_type, "Worksheet"); assert.equal(d.audience, "teacher"); assert.equal(d.topicShort, "R3.4"); assert.equal(d.topic, "Reactivity 3"); assert.equal(d.subtopic, "Reactivity 3.4"); assert.equal(d.title, "SN1 or SN2 worksheet");
});
test("full-word codes and underscores", () => assert.equal(detectFromName("Structure_1.2_particle_notes.docx").subtopic, "Structure 1.2"));
test("lab, questions, notes, presentation keywords; lab wins over worksheet", () => {
  assert.equal(detectFromName("Lab practical - halogenoalkane rates R3.4.docx").resource_type, "Lab Practical");
  assert.equal(detectFromName("Alkene exit tickets R3.4.pdf").resource_type, "Questions");
  assert.equal(detectFromName("R1.1 revision summary.pdf").resource_type, "Notes");
  assert.equal(detectFromName("R3.3 radicals lesson slides.pptx").resource_type, "Presentation");
  assert.equal(detectFromName("Lab worksheet R2.1.docx").resource_type, "Lab Practical");
});
test("file type is the fallback and says so", () => { const d = detectFromName("unit overview.pptx"); assert.equal(d.resource_type, "Presentation"); assert.equal(d.by.kind, "file type"); assert.ok(d.notes.length); assert.equal(detectFromName("data.xlsx").resource_type, "Data"); });
test("level from HL / SL in the name; audience both when it says student", () => {
  assert.equal(detectFromName("R3.4 HL worksheet.pdf").level, "HL"); assert.equal(detectFromName("R3.4 SL HL worksheet.pdf").level, "SL & HL"); assert.equal(detectFromName("R3.4 worksheet.pdf").level, "");
  assert.equal(detectFromName("R3.4 student worksheet.pdf").audience, "both"); assert.equal(detectFromName("R3.4 student and teacher worksheet.pdf").audience, "teacher");
});
test("no code in the name: topic found from the title words only when clear, else left blank", () => {
  const d = detectFromName("worksheet.pdf", "", "Proton transfer reactions: acids and bases"); assert.equal(d.topicShort, "R3.1"); assert.equal(d.by.topic, "title");
  assert.equal(detectFromName("worksheet.pdf", "", "Electron sharing reactions").topic, "", "R3.3 and R3.4 are too close to call, so it is left for the admin");
  assert.equal(detectFromName("random file.pdf").topic, ""); assert.equal(detectFromName("worksheet on stuff.pdf").subtopic, "");
});
test("short code is S/R + unit + sub-topic", () => assert.equal(shortCode({ unitCode: "R3", subtopic: "3.4" }), "R3.4"));
const peek = await _peekForTests(fs.readFileSync(new URL("./fixtures/sample-deck.pptx", import.meta.url)), "pptx");
assert.equal(peek.title, "Sample imported deck"); assert.match(peek.text, /Why bromine water changes colour/); n++; console.log("  ok   reads title and slide text from inside a .pptx");
const d2 = detectFromName("deck.pptx", peek.text, peek.title); assert.equal(d2.title, "Sample imported deck"); assert.equal(d2.resource_type, "Presentation"); n++; console.log("  ok   document title wins over a generic file name");
console.log(`\n${n} tests passed`);
