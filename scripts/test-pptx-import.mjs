#!/usr/bin/env node
// PowerPoint import: text, bullets, pictures, speaker-note markers.   node scripts/test-pptx-import.mjs
import assert from "node:assert/strict";
import fs from "node:fs";
import { JSDOM } from "jsdom";
import { register } from "node:module";
register("./stub-supabase-hooks.mjs", import.meta.url);
const parse = (xml) => new new JSDOM("").window.DOMParser().parseFromString(xml, "application/xml");
const { importPptx } = await import("../src/lib/decks/importPptx.js");
const data = fs.readFileSync(new URL("./fixtures/sample-deck.pptx", import.meta.url));
const r = await importPptx(data, { parse, prepareImage: async (u8, mime) => `data:${mime};base64,${Buffer.from(u8).toString("base64")}`, fileName: "x.pptx" });
let n = 0; const test = (name, fn) => { fn(); n++; console.log("  ok  ", name); };
test("title comes from the file properties; six slides in order", () => { assert.equal(r.title, "Sample imported deck"); assert.deepEqual(r.slides.map((s) => s.title), ["Why bromine water changes colour", "Ethene and HBr", "Mechanism", "Check", "Diagram", "Bad"]); });
test("text slide keeps bullets, indents sub-points, takes KIND and leaves other notes as the teacher note", () => { const s = r.slides[0]; assert.equal(s.type, "text"); assert.deepEqual(s.bullets, ["Alkenes have a pi bond", "– Exposed electron density"]); assert.equal(s.kind, "hook"); assert.equal(s.note, "Ask students first.\nGive thinking time."); });
test("SIM marker makes a simulation slide on a real starting example", () => { const s = r.slides[1]; assert.equal(s.type, "simulation"); assert.equal(s.sim, "electrophilic-addition"); assert.equal(s.start, "hx-ethene-hbr"); assert.equal(s.kind, "explore"); assert.equal(s.note, "Follow the arrows."); });
test("TYPE: steps and TYPE: question", () => { assert.equal(r.slides[2].type, "steps"); assert.deepEqual(r.slides[2].steps, ["Pi bond attacks H", "Bromide leaves"]); const q = r.slides[3]; assert.equal(q.type, "question"); assert.equal(q.prompt, "Why is the product major?"); assert.match(q.answer, /Secondary carbocation/); });
test("a picture-only slide becomes an image slide with the picture embedded", () => { const s = r.slides[4]; assert.equal(s.type, "image"); assert.match(s.src, /^data:image\/png;base64,/); });
test("an unknown simulation is reported and the slide is kept", () => { assert.equal(r.slides[5].type, "text"); assert.ok(r.warnings.some((w) => /Slide 6.*not-a-sim/.test(w))); });
test("every imported slide has a unique id", () => assert.equal(new Set(r.slides.map((s) => s.id)).size, r.slides.length));
await importPptx(Buffer.from("not a zip"), { parse, prepareImage: async () => "" }).then(() => assert.fail("should reject"), () => { n++; console.log("  ok   a file that is not a .pptx is rejected"); });
console.log(`\n${n} tests passed`);
