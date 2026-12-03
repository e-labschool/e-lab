#!/usr/bin/env node
// Deck model, copy service and master-deck integrity:   node scripts/test-decks.mjs
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { register } from "node:module";
register("./stub-supabase-hooks.mjs", import.meta.url);
const dom = new JSDOM("<!doctype html><html><body></body></html>", { url: "http://localhost/" });
globalThis.window = dom.window;
const model = await import("../src/lib/decks/deckModel.js");
const svc = await import("../src/lib/decks/deckService.js");
const { MASTER_DECKS } = await import("../src/data/decks/index.js");
const { SIM_STARTS } = await import("../src/data/decks/simStarts.js");
const { SIMULATION_COMPONENTS } = await import("../src/data/simulationEngineComponents.js");
let n = 0; const test = async (name, fn) => { await fn(); n++; console.log("  ok  ", name); };
await test("master decks: unique ids, slide ids unique, every slide has a type and title", () => {
  assert.equal(new Set(MASTER_DECKS.map((d) => d.id)).size, MASTER_DECKS.length);
  for (const d of MASTER_DECKS) { assert.ok(d.placements?.length && d.topicKey && d.version >= 1 && d.slides.length >= 5); assert.equal(new Set(d.slides.map((s) => s.id)).size, d.slides.length);
    for (const s of d.slides) { assert.ok(model.SLIDE_TYPES.some((t) => t.id === s.type), s.id); assert.ok(s.title, s.id); } }
});
await test("simulation slides name a real simulation and a real starting example", () => {
  for (const d of MASTER_DECKS) for (const s of d.slides.filter((x) => x.type === "simulation")) {
    assert.ok(SIMULATION_COMPONENTS[s.sim], s.id); assert.ok(SIM_STARTS[s.sim].some((x) => x.id === s.start), `${s.id}: ${s.start}`); }
});
await test("question and steps slides are complete", () => {
  for (const d of MASTER_DECKS) for (const s of d.slides) { if (s.type === "question") assert.ok(s.prompt && s.answer, s.id); if (s.type === "steps") assert.ok(s.steps.length >= 2, s.id); }
});
await test("moveSlide / removeSlide / duplicateSlide", () => {
  const a = [{ id: 1 }, { id: 2 }, { id: 3 }];
  assert.deepEqual(model.moveSlide(a, 0, 2).map((x) => x.id), [2, 3, 1]); assert.equal(model.moveSlide(a, 0, 9), a);
  assert.deepEqual(model.removeSlide(a, 1).map((x) => x.id), [1, 3]);
  const d = model.duplicateSlide([{ id: "x", type: "text", title: "T" }], 0); assert.equal(d.length, 2); assert.notEqual(d[0].id, d[1].id);
});
await test("Customise copies; original untouched; second Customise reuses the copy", async () => {
  const m = MASTER_DECKS[0]; const before = JSON.stringify(m);
  const c = await svc.customise("u1", m.id); assert.equal(c.masterId, m.id); assert.ok(c.custom); assert.notEqual(c.id, m.id);
  c.slides[0].title = "Changed"; await svc.saveCopy("u1", c);
  assert.equal(JSON.stringify(m), before); assert.equal((await svc.customise("u1", m.id)).id, c.id); assert.equal((await svc.listCopies("u1")).length, 1);
  assert.equal((await svc.listCopies("u2")).length, 0, "copies are per user");
});
await test("Reset restores the original; newer master is detected; delete removes the copy", async () => {
  const c = (await svc.listCopies("u1"))[0]; const f = await svc.resetCopy("u1", c.id); assert.equal(f.slides[0].title, MASTER_DECKS[0].slides[0].title); assert.equal(f.id, c.id);
  const masters = await svc.listMasters(); assert.equal(svc.hasNewerMaster(f, masters), false); assert.equal(svc.hasNewerMaster({ ...f, masterVersion: 0 }, masters), true);
  await svc.deleteCopy("u1", c.id); assert.equal((await svc.listCopies("u1")).length, 0);
});
await test("placement is data: a deck shows under its sub-topic and can be re-mapped", async () => {
  const m = (await svc.listMasters()).find((d) => d.id === "r3-4-eladd"); assert.ok(svc.matchesPlacement(m, "R3.4")); assert.ok(!svc.matchesPlacement(m, "R3.3"));
  assert.ok(!svc.matchesPlacement({ placements: [{ syllabus: "ib-dp-2030", code: "R3.4" }] }, "R3.4"), "another syllabus does not match");
});
await test("admin: new deck is a draft teachers cannot see; publish shows it; release bumps version; adopting a starter replaces it; delete removes it", async () => {
  const d = await svc.newMaster({ title: "Acids", placements: [{ syllabus: "ib-dp", code: "R3.1" }], slides: [model.newSlide("text")] });
  assert.equal(d.status, "draft"); assert.ok(!(await svc.listMasters()).some((x) => x.id === d.id)); assert.ok((await svc.listMasters({ includeDrafts: true })).some((x) => x.id === d.id));
  const p = await svc.publishMaster(d, true); assert.equal(p.status, "published"); assert.equal(p.version, 2); assert.ok((await svc.listMasters()).some((x) => x.id === d.id));
  const before = (await svc.listMasters()).length; const a = await svc.adoptBundled("r3-4-nucsub"); assert.equal(a.seedKey, "r3-4-nucsub");
  const after = await svc.listMasters(); assert.equal(after.length, before, "adopted deck replaces the bundled one"); assert.ok(!after.some((x) => x.bundled && x.id === "r3-4-nucsub"));
  assert.ok(after.some((x) => x.id === a.id && !x.bundled));
  await svc.deleteMaster(d.id); assert.ok(!(await svc.listMasters({ includeDrafts: true })).some((x) => x.id === d.id));
  const c = await svc.customise("u3", a.id); assert.equal(c.masterId, a.id); assert.ok(svc.hasNewerMaster({ ...c, masterVersion: 0 }, await svc.listMasters()));
});
await test("database row mapping round-trips a deck (the Supabase backend's only translation)", () => {
  const d = { id: "00000000-0000-4000-8000-000000000001", title: "T", summary: "S", topicKey: "k", placements: [{ syllabus: "ib-dp", code: "R3.4" }], status: "published", version: 3, slides: [model.newSlide("text")], masterId: "x", masterVersion: 2, seedKey: null };
  const row = svc.toRow(d, null); assert.equal(row.owner_id, null); assert.equal(row.topic_key, "k"); assert.equal(row.master_version, 2);
  const back = svc.fromRow({ ...row, owner_id: null }); assert.deepEqual({ ...back, updatedAt: undefined, custom: undefined, ownerId: undefined }, { ...d, updatedAt: undefined, custom: undefined, ownerId: undefined });
  assert.equal(svc.fromRow({ ...row, owner_id: "u" }).custom, true, "a row with an owner is a teacher's copy");
});
console.log(`\n${n} tests passed`);
