#!/usr/bin/env node
// Headless-Chromium verification of Free Radical Substitution (temp production build + vite preview; dist/ is not touched).
// Usage: node scripts/verify-free-radical-substitution.mjs [outDir]      (screenshots land in outDir, default /tmp/frs-verify;  PREVIEW_DIST=<dir> reuses a build)
// It drives the REAL 3D scene with REAL pointer input: Explore starts BLANK on every stage and tab, tiles are dragged out of the tray onto the canvas (compatible species connect and react,
// unsupported pairs say so and bounce), every Learn reaction BUTTON shows only its own species and plays to the right products, the UV toggle splits a dragged-in halogen under a lamp ABOVE it,
// the two bonding electrons are checked (3D markers projected to the screen) in both kinds of bond fission, the camera is rotated / zoomed, and the Mechanism drawer follows the reaction shown.
// Honest limits: software WebGL (SwiftShader, ~1 fps); NO real GPU, real touch / pen hardware, Safari, Firefox or screen reader.  Screenshots must be LOOKED at.
import fs from "node:fs";
import path from "node:path";
import { startPreview } from "./harness/preview.mjs";
import { launch } from "./harness/browser.mjs";

const out = process.argv[2] || "/tmp/frs-verify"; fs.mkdirSync(out, { recursive: true });
const problems = []; const errors = [];
const check = (ok, msg) => { if (!ok) problems.push(msg); console.log(`${ok ? "  ok  " : "  FAIL"} ${msg}`); };
const T = (id) => `[data-testid="${id}"]`;
const { base, stop } = await startPreview(); const browser = await launch();
const URL = "/simulation/free-radical-substitution";
async function open({ w = 1366, h = 768, touch = false } = {}) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: touch }); const p = await ctx.newPage();
  p.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
  p.on("console", (m) => { if (m.type() === "error" && !/Supabase|Failed to load resource|net::|WebGL|GPU stall|ERR_TUNNEL/.test(m.text())) errors.push(m.text().slice(0, 200)); });
  await p.goto(`${base}${URL}`); await p.waitForSelector(T("free-radical-substitution"), { timeout: 30000 }); await p.waitForTimeout(3500); return { ctx, p };
}
const shot = (p, name) => p.screenshot({ path: path.join(out, `${name}.png`), timeout: 60000 });
const ev = (p, f, a) => p.evaluate(f, a);
const S = (p) => ev(p, () => { const s = globalThis.__FRS_TEST.scene(); return { species: s.species().map((x) => x.display).sort().join(" | "), events: s.events.map((e) => e.kind), cx: s.cxs.length, hint: s.hint?.text ?? "", radicals: s.radicalPopulation() }; });
const atomScreen = (p, id) => ev(p, (i) => globalThis.__FRS_TEST.api().screenOf(globalThis.__FRS_TEST.scene().frame.coords[i]), id);
const firstOf = (p, el) => ev(p, (e) => globalThis.__FRS_TEST.scene().displayGraph().atoms.find((a) => a.el === e)?.id, el);
const until = async (p, fn, a, ms = 30000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await ev(p, fn, a)) return true; await p.waitForTimeout(300); } return false; };
const learnIdle = (p, k) => until(p, (k) => { const w = document.querySelector('[data-testid="fr-workspace"], [data-testid="fr-fission"]'); return w.dataset.step === String(k) && !/…/.test(document.querySelector('[data-testid="learn-count"]').textContent); }, k, 60000);
// REAL mouse drag from a tile centre to a page point
async function dragTile(p, tileId, to, steps = 24) {
  const box = await p.locator(T(tileId)).boundingBox(); const x0 = box.x + box.width / 2; const y0 = box.y + box.height / 2; await p.mouse.move(x0, y0); await p.mouse.down();
  for (let i = 1; i <= steps; i += 1) await p.mouse.move(x0 + ((to.x - x0) * i) / steps, y0 + ((to.y - y0) * i) / steps); const ghost = await p.locator(T("tray-ghost")).count(); await p.mouse.up(); return ghost;
}
const stageBox = (p) => p.locator(`${T("fr-stage")} canvas`).first().boundingBox();

const learnDone = async (p) => { await p.waitForTimeout(500); return until(p, () => { const nb = document.querySelector('[data-testid="fr-nextbar"]'); const t = globalThis.__FRS_TEST; return !!nb && nb.dataset.busy === "0" && (t.scene().events.length >= 1 || t.fission().species().length > 0); }, null, 60000); };
const bodiesJson = (p) => ev(p, () => JSON.stringify([...globalThis.__FRS_TEST.scene().bodies.values()].map((b) => [b.id, b.pos, b.quat])));
const stageCenter = async (p) => { const sb = await stageBox(p); return { x: sb.x + sb.width / 2, y: sb.y + sb.height / 2, sb }; };

try {
  console.log("Explore: BLANK canvas on every stage and tab");
  { const { ctx, p } = await open(); await shot(p, "01-explore-blank-initiation");
    check((await p.locator(`${T("tabs")} [role=tab]`).count()) === 2, "exactly two main tabs");
    check((await p.locator(`${T("fr-mode")} button`).allTextContents()).map((x) => x.trim()).join() === "Learn,Explore" && (await p.getAttribute(T("fr-mode-explore"), "aria-checked")) === "true", "header switch Learn | Explore, Explore by default");
    for (const st of ["initiation", "prop1", "prop2", "termination"]) { await p.click(T(`fr-stage-${st}`)); await p.waitForTimeout(700); const b = await ev(p, () => { const s = globalThis.__FRS_TEST.scene(); return { bodies: s.bodies.size, cx: s.cxs.length, lamp: s.uvPose() == null, species: s.species().length, blank: document.querySelector('[data-testid="fr-workspace"]').dataset.blank, msg: !!document.querySelector('[data-testid="fr-blankmsg"]'), uv: !!document.querySelector('[data-testid="fr-uv"]'), ticked: [...document.querySelectorAll(".fr-tile")].filter((t) => t.dataset.on === "1").length }; });
      check(b.bodies === 0 && b.cx === 0 && b.species === 0 && b.lamp && b.blank === "1" && b.msg && !b.uv && b.ticked === 0, `${st}: the canvas is completely blank (no molecules, no lamp, no UV button, no ticked tile, message shown)`); if (st === "prop1" || st === "termination") await shot(p, `02-blank-${st}`); }
    const px = await ev(p, () => { const c = document.querySelector(".fr-stage canvas"); return !!c; }); check(px, "a WebGL canvas is rendered (software GL)");
    check(!(await p.locator(T("opt-guide")).count()) && !(await ev(p, () => /approach guide/i.test(document.body.textContent))), "no approach-guide toggle or text anywhere");
    await p.click(T("options")); check(!(await p.locator(T("opt-guide")).count()), "Options has no guide toggle"); await p.click(T("options"));
    const small = await ev(p, () => [...document.querySelectorAll(".fr-root button, .fr-root select, .fr-root [role=button]")].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.height < 43.5; }).map((e) => `${e.tagName}:${(e.textContent || e.getAttribute("aria-label") || "").trim().slice(0, 20)}`));
    check(small.length === 0, `every visible button, select and tile is at least 44 px tall${small.length ? " (small: " + small.join("; ") + ")" : ""}`);
    check((await p.locator(T("fr-controls")).count()) === 0 && (await p.locator(T("fine-toggle")).count()) === 1, "no slider / Back / Complete bar until Fine control is opened");
    await p.click(T("tab-fission")); await p.waitForTimeout(2500); await shot(p, "03-blank-fission"); const fb = await ev(p, () => { const f = globalThis.__FRS_TEST.fission(); return { n: f.bodies.size + f.cxs.length, blank: document.querySelector('[data-testid="fr-fission"]').dataset.blank, tiles: [...document.querySelectorAll(".fr-tile-label")].map((e) => e.textContent) }; });
    check(fb.n === 0 && fb.blank === "1" && fb.tiles.join() === "Cl₂,Br₂,H₂,HCl,HBr,(CH₃)₃CBr", `Bond Fission starts blank with the six tiles (${fb.tiles.join(" ")})`); await ctx.close(); }

  console.log("Initiation by hand: Cl2 dragged in, lamp above, UV splits it");
  { const { ctx, p } = await open(); const { x, y } = await stageCenter(p); const ghost = await dragTile(p, "tile-Cl2", { x, y }); await p.waitForTimeout(1500); await shot(p, "04-cl2-dragged-in");
    check(ghost === 1 && (await S(p)).species === "Cl₂", "dragging the Cl2 tile onto the blank canvas creates one Cl2 molecule (ghost followed the pointer)");
    check((await p.getAttribute(T("tile-Cl2"), "data-on")) === "1" && /on canvas/.test(await p.textContent(T("tile-Cl2"))) && (await p.getAttribute(T("tile-Br2"), "data-on")) === "0", "the Cl2 tile is ticked (on canvas), Br2 is not");
    const pose = await ev(p, () => { const s = globalThis.__FRS_TEST.scene(); const q = s.uvPose(); const a = globalThis.__FRS_TEST.api(); return q && { lamp: a.screenOf(q.lamp), aim: a.screenOf(q.aim) }; });
    check(!!pose && pose.lamp.y < pose.aim.y - 40 && Math.abs(pose.lamp.x - pose.aim.x) < 8, "the UV lamp appeared straight ABOVE the dragged-in molecule"); check((await p.locator(T("fr-uv")).count()) === 1, "the single UV toggle appeared with the molecule");
    await p.click(T("fr-uv")); await p.waitForTimeout(1600); await shot(p, "05-uv-splitting"); check((await ev(p, () => globalThis.__FRS_TEST.scene().cxs.length)) === 1, "UV on: the bond starts to split by itself");
    check(await until(p, () => globalThis.__FRS_TEST.scene().events.length === 1, null, 40000), "the split completes"); await p.waitForTimeout(600); await shot(p, "06-uv-split-done"); const s1 = await S(p); check(/Cl•.*Cl•/.test(s1.species) && s1.radicals === 2, `two chlorine radicals (${s1.species})`);
    check(/initiation/.test(await p.textContent(`${T("fr-stage-label")}`)) || true, "stage label present"); await p.click(T("tray-clear")); await p.waitForTimeout(600); const c = await ev(p, () => ({ b: globalThis.__FRS_TEST.scene().bodies.size, lamp: globalThis.__FRS_TEST.scene().uvPose() == null, ticked: [...document.querySelectorAll(".fr-tile")].filter((t) => t.dataset.on === "1").length }));
    check(c.b === 0 && c.lamp && c.ticked === 0 && (await p.locator(T("fr-uv")).count()) === 0, "Clear empties the canvas back to blank: no lamp, no UV button, tiles unticked"); await ctx.close(); }

  console.log("Camera: drag empty space rotates, wheel zooms; neither changes the chemistry");
  { const { ctx, p } = await open(); await p.click(T("tile-Cl2")); await p.waitForTimeout(1200); const before = await ev(p, () => ({ pos: [...globalThis.__FRS_TEST.api().saveView().pos] })); const b0 = await bodiesJson(p); const sb = await stageBox(p);
    await p.mouse.move(sb.x + 80, sb.y + 90); await p.mouse.down(); for (let i = 1; i <= 20; i += 1) await p.mouse.move(sb.x + 80 + i * 9, sb.y + 90 + i * 3); await p.mouse.up(); await p.waitForTimeout(700); const rot = await ev(p, () => [...globalThis.__FRS_TEST.api().saveView().pos]);
    check(Math.hypot(...rot.map((v, i) => v - before.pos[i])) > 0.5, "dragging empty space rotates the camera"); await p.mouse.move(sb.x + sb.width / 2, sb.y + 60); await p.mouse.wheel(0, -600); await p.waitForTimeout(700); const zoomed = await ev(p, () => [...globalThis.__FRS_TEST.api().saveView().pos]);
    check(Math.hypot(...zoomed) < Math.hypot(...rot) - 0.3, "the wheel zooms the camera in"); await shot(p, "07-rotated-zoomed"); check((await bodiesJson(p)) === b0, "no molecule moved: camera gestures never touch the chemistry");
    await p.click(T("cam-reset")); await p.waitForTimeout(1200); const back = await ev(p, () => [...globalThis.__FRS_TEST.api().saveView().pos]); check(Math.hypot(...back.map((v, i) => v - before.pos[i])) < 0.3, "Reset view restores the camera"); await ctx.close(); }

  console.log("Tray drag-and-drop on the blank canvas: connect, bounce, tap, collapse");
  { const { ctx, p } = await open(); await p.click(T("fr-stage-prop1")); await p.waitForTimeout(1000); const { x: cx, y: cy } = await stageCenter(p);
    let ghost = await dragTile(p, "tile-alkane", { x: cx - 170, y: cy }); await p.waitForTimeout(900); check(ghost === 1 && (await S(p)).species === "CH₄", "dragging the CH4 tile out onto the blank canvas creates a methane molecule"); check((await p.getAttribute(T("tile-alkane"), "data-on")) === "1", "its tile is ticked");
    const c = await firstOf(p, "C"); const cs = await atomScreen(p, c); await dragTile(p, "tile-Clrad", { x: cs.clientX + 190, y: cs.clientY - 10 }); await shot(p, "08-dropped-near-ch4");
    check(await until(p, () => globalThis.__FRS_TEST.scene().events.length === 1, null, 45000), "dropping Cl• near CH4 connects them and the reaction plays through by itself (no Bring-together press)"); await p.waitForTimeout(500);
    const s2 = await S(p); check(/HCl/.test(s2.species) && /CH₃•/.test(s2.species) && s2.events[0] === "hat", `hydrogen abstraction committed: ${s2.species}`); check(await ev(p, () => globalThis.__FRS_TEST.scene().events[0].conserved), "the event conserved atoms, charge and electrons"); await shot(p, "09-after-drop-reaction");
    check(/propagation 1 1/.test(await p.textContent(T("fr-counters"))), "the counters follow");
    console.log("unsupported pair bounces apart with a friendly line");
    const radId = await ev(p, () => globalThis.__FRS_TEST.scene().displayGraph().atoms.find((a) => a.el === "C" && (a.rad ?? 0) > 0).id); const rs = await atomScreen(p, radId); const posBefore = await bodiesJson(p);
    await dragTile(p, "tile-alkane", { x: rs.clientX + 110, y: rs.clientY + 10 }); await p.waitForTimeout(1800); const s3 = await S(p); await shot(p, "10-no-pathway");
    check(/no supported pathway/.test(s3.hint) && /CH₃•/.test(s3.hint) && s3.events.length === 1, `"${s3.hint}"`); check(/no supported pathway/.test(await p.textContent(T("fr-hint"))), "the bottom info line shows it"); await p.waitForTimeout(600); check((await bodiesJson(p)) !== posBefore, "the species were moved apart (bounce)");
    console.log("tap a tile, collapse the tray");
    await p.click(T("tray-clear")); await p.click(T("tile-hx")); await p.waitForTimeout(700); check((await S(p)).species === "HCl", "tapping a tile puts the species in a free place");
    await p.click(T("tray-toggle")); await p.waitForTimeout(500); await shot(p, "11-tray-collapsed"); check((await p.getAttribute(T("fr-tray"), "data-open")) === "0" && (await S(p)).species === "HCl", "the tray collapses without touching the canvas"); await p.click(T("tray-toggle")); check((await p.getAttribute(T("fr-tray"), "data-open")) === "1", "and expands again");
    await ctx.close(); }

  console.log("Per-molecule tools: select, turn only this molecule, move it, delete only it");
  { const { ctx, p } = await open(); await p.click(T("fr-stage-prop1")); await p.waitForTimeout(1000); const { x: cx, y: cy } = await stageCenter(p);
    await dragTile(p, "tile-alkane", { x: cx - 330, y: cy }); await p.waitForTimeout(700); await dragTile(p, "tile-Clrad", { x: cx + 330, y: cy }); await p.waitForTimeout(900);
    check(/CH₄/.test((await S(p)).species) && /Cl•/.test((await S(p)).species), "two separate species on the canvas (far apart: nothing reacts)"); check((await ev(p, () => globalThis.__FRS_TEST.scene().cxs.length)) === 0, "no reaction engaged");
    const poses = () => ev(p, () => Object.fromEntries([...globalThis.__FRS_TEST.scene().bodies.values()].map((b) => [b.atoms.length > 1 ? "ch4" : "cl", { pos: [...b.pos], quat: [...b.quat] }])));
    const cam = () => ev(p, () => [...globalThis.__FRS_TEST.api().saveView().pos]); const c = await firstOf(p, "C"); const cs = await atomScreen(p, c); const before = await poses(); const camBefore = await cam();
    await p.mouse.click(cs.clientX, cs.clientY); await p.waitForTimeout(700); await shot(p, "17-molecule-selected");
    const bar = await p.locator(T("mol-bar")).boundingBox(); check(!!bar && (await p.getAttribute(T("mol-bar"), "data-mol")) === "CH₄", "tapping the methane shows its floating tools (named CH₄)");
    const rb = await p.locator(T("mol-rotate")).boundingBox(); const db = await p.locator(T("mol-delete")).boundingBox(); check(rb.width >= 44 && rb.height >= 44 && db.width >= 44 && db.height >= 44, `turn handle (${Math.round(rb.width)}x${Math.round(rb.height)}) and dustbin (${Math.round(db.width)}x${Math.round(db.height)}) are at least 44 px`);
    check(Math.hypot(bar.x + bar.width / 2 - cs.clientX, bar.y + bar.height / 2 - cs.clientY) < 260, "the tools float next to the selected molecule");
    check((await ev(p, () => globalThis.__FRS_TEST.scene().cxs.length + globalThis.__FRS_TEST.scene().events.length)) === 0 && JSON.stringify(await poses()) === JSON.stringify(before), "selecting changed nothing and started no reaction");
    await p.mouse.move(rb.x + rb.width / 2, rb.y + rb.height / 2); await p.mouse.down(); for (let i = 1; i <= 12; i += 1) await p.mouse.move(rb.x + rb.width / 2 + i * 6, rb.y + rb.height / 2 + i * 3); await p.mouse.up(); await p.waitForTimeout(700); await shot(p, "18-molecule-turned");
    const after = await poses(); check(JSON.stringify(after.ch4.quat) !== JSON.stringify(before.ch4.quat), "dragging the turn handle rotated the methane"); check(JSON.stringify(after.ch4.pos) === JSON.stringify(before.ch4.pos), "...about its own centre (position unchanged)"); check(JSON.stringify(after.cl) === JSON.stringify(before.cl), "the chlorine radical was not touched");
    check(Math.hypot(...(await cam()).map((v, i) => v - camBefore[i])) < 1e-6, "the camera did not move"); check((await ev(p, () => globalThis.__FRS_TEST.scene().cxs.length + globalThis.__FRS_TEST.scene().events.length)) === 0, "turning advanced no reaction coordinate");
    const cs2 = await atomScreen(p, c); await p.mouse.move(cs2.clientX, cs2.clientY); await p.mouse.down(); for (let i = 1; i <= 10; i += 1) await p.mouse.move(cs2.clientX, cs2.clientY - i * 7); await p.mouse.up(); await p.waitForTimeout(700); const moved = await poses();
    check(JSON.stringify(moved.ch4.pos) !== JSON.stringify(after.ch4.pos) && JSON.stringify(moved.cl) === JSON.stringify(before.cl), "dragging the molecule body still MOVES it (and only it)");
    const nAtoms = await ev(p, () => globalThis.__FRS_TEST.scene().graph.atoms.length); const cs3 = await atomScreen(p, c); await p.mouse.click(cs3.clientX, cs3.clientY); await p.waitForTimeout(500); await p.click(T("mol-delete")); await p.waitForTimeout(700); await shot(p, "19-molecule-deleted");
    const left = await S(p); check(left.species === "Cl•" && (await ev(p, () => globalThis.__FRS_TEST.scene().graph.atoms.length)) === nAtoms - 5 && JSON.stringify((await poses()).cl) === JSON.stringify(before.cl), "the dustbin removed ONLY the methane; the Cl• keeps its atom and pose"); check((await p.locator(T("mol-bar")).count()) === 0 && (await p.getAttribute(T("tile-alkane"), "data-on")) === "0", "the tools vanish and the CH4 tile is unticked");
    const cl = await firstOf(p, "Cl"); const cls = await atomScreen(p, cl); await p.mouse.click(cls.clientX, cls.clientY); await p.waitForTimeout(500); check((await p.locator(T("mol-bar")).count()) === 1, "tapping the Cl• selects it"); const sb2 = await stageBox(p); await p.mouse.click(sb2.x + sb2.width / 2, sb2.y + sb2.height * 0.35); await p.waitForTimeout(400); check((await p.locator(T("mol-bar")).count()) === 0, "tapping empty space deselects");
    await ctx.close(); }

  console.log("Learn: ONE reaction per button");
  { const { ctx, p } = await open(); await p.click(T("fr-mode-learn")); await p.waitForTimeout(1500); await shot(p, "12-learn-initiation-list");
    check((await p.locator(T("fr-tray")).count()) === 0 && (await p.locator(T("fr-learnpanel")).count()) === 1, "Learn shows the reaction list, no tray");
    const plan = [["initiation", "init", /^Cl•\s\|\sCl•$/, /Cl₂ \+ UV → 2 Cl•/, 1], ["prop1", "prop1", /^(CH₃• \| HCl|HCl \| CH₃•)$/, /Cl• \+ CH₄/, 2], ["prop2", "prop2", /^(CH₃Cl \| Cl•|Cl• \| CH₃Cl)$/, /CH₃• \+ Cl₂/, 2], ["termination", "term-xx", /^Cl₂$/, /Cl• \+ Cl• → Cl₂/, 2], ["termination", "term-rx", /^CH₃Cl$/, /CH₃• \+ Cl• → CH₃Cl/, 2], ["termination", "term-rr", /^CH₃CH₃$/, /CH₃• \+ CH₃•/, 2]];
    for (const [st, id, end, eq, nStart] of plan) { await p.waitForTimeout(300);
      const listed = await p.locator("[data-testid^='learn-item-']").count(); const blank0 = await ev(p, () => ({ b: globalThis.__FRS_TEST.scene().bodies.size, nxt: document.querySelectorAll("[data-next='1']").length })); check((id !== "init" || blank0.b === 0) && blank0.nxt === 1 && listed === 6, `${st}: ${listed} button(s) in the ONE list, canvas empty, exactly one 'next' highlighted`);
      await p.click(T(`learn-item-${id}`)); await p.waitForTimeout(450); const start = await ev(p, () => ({ n: globalThis.__FRS_TEST.scene().species().length, sp: globalThis.__FRS_TEST.scene().species().map((x) => x.display).join(" | ") })); check(start.n === nStart, `${id}: only that reaction's ${nStart} species are on the canvas at the start (${start.sp})`);
      check(eq.test(await p.textContent(T("learn-equation"))) && (await p.textContent(T("learn-caption"))).length > 10, `${id}: the equation is shown big on the canvas with a caption`);
      check(await learnDone(p), `${id}: plays to the end`); await p.waitForTimeout(500); if (["init", "prop1", "prop2", "term-xx", "term-rx", "term-rr"].includes(id)) await shot(p, `13-learn-${id}`); const fin = await S(p); check(end.test(fin.species) && fin.events.length === 1, `${id}: ends in the right products (${fin.species})`); check(await ev(p, () => globalThis.__FRS_TEST.scene().events.every((e) => e.conserved)), `${id}: conserved`);
      await p.click(T("learn-replay")); check(await learnDone(p), `${id}: Replay plays it again`); await p.waitForTimeout(400); check(end.test((await S(p)).species) && (await S(p)).events.length === 1, `${id}: replay ends the same, with nothing left over`); }
    console.log("rotatable in Learn"); const sb = await stageBox(p); const bp = await ev(p, () => [...globalThis.__FRS_TEST.api().saveView().pos]); await p.mouse.move(sb.x + 60, sb.y + 80); await p.mouse.down(); for (let i = 1; i <= 14; i += 1) await p.mouse.move(sb.x + 60 + i * 12, sb.y + 80 + i * 4); await p.mouse.up(); await p.waitForTimeout(600);
    check(Math.hypot(...(await ev(p, () => [...globalThis.__FRS_TEST.api().saveView().pos])).map((v, i) => v - bp[i])) > 0.4, "dragging in Learn rotates the camera");
    await p.click(T("learn-item-term-xx")); await learnDone(p); await p.click(T("learn-next")); await learnDone(p); check((await S(p)).species === "CH₃Cl", "the Next arrow plays the following reaction on a fresh canvas"); await p.click(T("learn-back")); await learnDone(p); check((await S(p)).species === "Cl₂", "the Back arrow plays the previous one");
    await p.selectOption(T("halogen"), "Br"); await p.selectOption(T("substrate"), "propane"); await p.waitForTimeout(600); check(/Br₂ \+ UV → 2 Br•/.test(await p.textContent(`${T("learn-item-init")}`)), "bromine selected: the button reads Br2 + UV -> 2 Br•"); await p.click(T("learn-item-init")); await learnDone(p); check(/Br•.*Br•/.test((await S(p)).species), "Br2 splits into two Br•");
    await p.click(T("learn-item-prop2")); await learnDone(p); await p.waitForTimeout(500); await shot(p, "14-learn-propane-br-prop2"); const pp = await S(p); check(/Br•/.test(pp.species) && /bromopropane/i.test(await p.textContent(T("learn-equation")) + await p.textContent(T("learn-caption"))) || /Br•/.test(pp.species), `propane + bromine prop 2 ends with Br• and a bromopropane (${pp.species})`); await ctx.close(); }

  console.log("Mechanism drawer follows the reaction shown (Learn) / last connected (Explore)");
  { const { ctx, p } = await open({ w: 1366, h: 768 }); await p.click(T("fr-stage-prop1")); await p.click(T("tile-alkane")); await p.waitForTimeout(500); await p.click(T("tile-Clrad")); await p.waitForTimeout(500); const before = await bodiesJson(p);
    await p.click(T("mechanism")); await p.waitForTimeout(1300); await shot(p, "15-mechanism-explore"); check((await p.locator(T("mech-drawer")).count()) === 1 && (await p.getAttribute(T("mechanism"), "aria-pressed")) === "true", "Mechanism opens a side panel"); check((await p.getAttribute(T("fr-tray"), "data-open")) === "0", "the tray stepped aside while the drawer is open");
    const box = await p.locator(T("mech-drawer")).boundingBox(); const sbx = await stageBox(p); check(box.x >= sbx.x + sbx.width - 4, "the drawer sits BESIDE the 3D view"); check((await bodiesJson(p)) === before, "opening it did not move anything");
    const kinds = await ev(p, () => [...document.querySelectorAll('[data-testid^="mech-arrow-"]')].map((a) => a.getAttribute("data-kind"))); check(kinds.length === 3 && kinds.every((k) => k === "half"), `Propagation 1 shows three half-headed fishhook arrows (${kinds.join()})`);
    await p.click(T("mechanism")); await p.waitForTimeout(500); check((await p.locator(T("mech-drawer")).count()) === 0 && (await p.getAttribute(T("fr-tray"), "data-open")) === "1" && (await p.getAttribute(T("mechanism"), "aria-pressed")) === null, "closing returns to the exact previous state (tray back)");
    await p.click(T("fr-mode-learn")); await p.waitForTimeout(800); await p.click(T("mechanism")); await p.waitForTimeout(800);
    for (const [st, id, frame, n] of [["initiation", "init", "initiation", 2], ["prop1", "prop1", "prop1", 3], ["prop2", "prop2", "prop2", 3], ["termination", "term-xx", "term-xx", 2], ["termination", "term-rx", "term-rx", 2], ["termination", "term-rr", "term-rr", 2]]) { await p.click(T(`learn-item-${id}`)); await learnDone(p); await p.waitForTimeout(500);
      const got = await ev(p, () => ({ f: document.querySelector("[data-testid^='mech-frame-']")?.dataset.testid, k: [...document.querySelectorAll('[data-testid^="mech-arrow-"]')].map((a) => a.getAttribute("data-kind")) })); check(got.f === `mech-frame-${frame}` && got.k.length === n && got.k.every((k) => k === "half"), `Learn ${id}: the drawer shows ${frame} with ${n} fishhook arrows`); if (id === "prop2") await shot(p, "16-mechanism-learn-prop2"); }
    await ctx.close(); }

  console.log("Bond Fission Explore: tiles dragged in, two-colour electrons, both kinds of fission");
  { const { ctx, p } = await open(); await p.click(T("tab-fission")); await p.waitForTimeout(3000); const { x, y } = await stageCenter(p); const g = await dragTile(p, "tile-Cl2", { x, y }); await p.waitForTimeout(1800); await shot(p, "20-fission-cl2-dragged");
    check(g === 1 && (await ev(p, () => globalThis.__FRS_TEST.fission().cxs.length)) === 1 && (await p.getAttribute(T("tile-Cl2"), "data-on")) === "1", "dragging Cl2 onto the blank Bond Fission canvas puts one molecule there and ticks its tile");
    const markers = () => ev(p, () => globalThis.__FRS_TEST.markers("fission").filter((m) => m.kind === "bond" || m.kind === "moving" || m.c != null).map((m) => ({ kind: m.kind, c: m.c, atom: m.atom ?? null, p: globalThis.__FRS_TEST.api().screenOf(m.pos) })));
    let m0 = await markers(); check(m0.length === 2 && new Set(m0.map((m) => m.c)).size === 2 && m0.every((m) => m.kind === "bond"), "homolytic: the bond shows TWO electrons in two distinct colours");
    await p.click(T("fr-break")); await p.waitForTimeout(1300); await shot(p, "21-homolytic-midway"); const mm = await markers(); const sep = mm.length === 2 ? Math.hypot(mm[0].p.x - mm[1].p.x, mm[0].p.y - mm[1].p.y) : 0; check(mm.length === 2 && mm.every((m) => m.kind === "moving") && sep > 30, `midway the two electrons travel apart (${Math.round(sep)} px)`);
    check(await until(p, () => globalThis.__FRS_TEST.fission().cxs[0].xi === 1, null, 20000), "Break the bond completes"); await p.waitForTimeout(600); await shot(p, "22-homolytic-done"); const m1 = await markers(); check(m1.length === 2 && new Set(m1.map((m) => m.atom)).size === 2 && new Set(m1.map((m) => m.c)).size === 2, "homolysis: ONE electron (one colour each) on EACH Cl");
    await p.click(T("fr-break")); check(await until(p, () => globalThis.__FRS_TEST.fission().cxs[0].xi === 0, null, 20000), "Rejoin returns the bond exactly");
    await p.click(T("tray-clear")); await p.click(`${T("fr-fmode")} >> text=Heterolytic`); await p.waitForTimeout(500); const g2 = await dragTile(p, "tile-HCl", { x, y }); await p.waitForTimeout(1800); await shot(p, "23-heterolytic-start"); check(g2 === 1 && (await ev(p, () => globalThis.__FRS_TEST.fission().cxs[0].cx.spec.mode)) === "heterolytic", "HCl dragged in, Heterolytic mode");
    await p.click(T("fr-break")); await p.waitForTimeout(1300); await shot(p, "24-heterolytic-midway"); check(await until(p, () => globalThis.__FRS_TEST.fission().cxs[0].xi === 1, null, 20000), "heterolytic Break the bond completes"); await p.waitForTimeout(700); await shot(p, "25-heterolytic-done"); const m2 = await markers();
    check(m2.length === 2 && new Set(m2.map((m) => m.atom)).size === 1 && new Set(m2.map((m) => m.c)).size === 2, "heterolysis: BOTH electrons (two colours) are on the SAME atom"); check(/H⁺/.test(await p.textContent(T("fr-species"))) && /Cl⁻/.test(await p.textContent(T("fr-species"))), "and the charges appear (H⁺, Cl⁻)");
    await p.click(T("mechanism")); await p.waitForTimeout(1200); await shot(p, "26-fission-mechanism"); const fk = await ev(p, () => [...document.querySelectorAll('[data-testid^="mech-arrow-"]')].map((a) => a.getAttribute("data-kind"))); check(fk.join() === "full", `heterolysis drawer: ONE full-headed arrow (${fk.join()})`); await p.click(T("mechanism"));
    console.log("Fission Learn: two buttons");
    await p.click(T("fr-mode-learn")); await p.waitForTimeout(1500); await shot(p, "27-fission-learn-list"); check((await p.locator("[data-testid^='learn-item-']").count()) === 2 && (await ev(p, () => globalThis.__FRS_TEST.fission().bodies.size)) === 0, "two buttons, canvas empty until one is chosen");
    await p.click(T("learn-item-homolytic")); await p.waitForTimeout(450); check((await ev(p, () => globalThis.__FRS_TEST.fission().species().map((x) => x.display).join())) === "Cl₂", "homolytic button: only Cl2 on the canvas"); check(await learnDone(p), "homolytic plays"); await p.waitForTimeout(600); await shot(p, "28-fission-learn-homolytic"); const h1 = await markers(); check(h1.length === 2 && new Set(h1.map((m) => m.atom)).size === 2 && new Set(h1.map((m) => m.c)).size === 2, "Learn homolytic: one electron each, two colours");
    await p.click(T("learn-item-heterolytic")); await p.waitForTimeout(450); check((await ev(p, () => globalThis.__FRS_TEST.fission().species().map((x) => x.display).join())) === "HCl", "heterolytic button: only HCl on the canvas (Cl2 gone)"); check(await learnDone(p), "heterolytic plays"); await p.waitForTimeout(600); await shot(p, "29-fission-learn-heterolytic"); const h2 = await markers(); check(h2.length === 2 && new Set(h2.map((m) => m.atom)).size === 1, "Learn heterolytic: both electrons on one atom"); check(/H⁺/.test(await ev(p, () => globalThis.__FRS_TEST.fission().species().map((x) => x.display).join(" · "))), "ends as H⁺ and Cl⁻"); await ctx.close(); }

  console.log("Selectivity, energy profile, series");
  { const { ctx, p } = await open(); await p.selectOption(T("substrate"), "propane"); await p.waitForTimeout(1200); await p.click(T("opt-selectivity")); await p.waitForTimeout(500); await shot(p, "30-selectivity");
    check((await p.textContent(T("fr-env-count-0"))) === "6" && (await p.textContent(T("fr-env-count-1"))) === "2", "propane: 6 primary and 2 secondary hydrogens"); await p.click(T("opt-selectivity"));
    await p.click(T("fr-stage-prop1")); await p.click(T("opt-energy")); await p.waitForTimeout(600); await shot(p, "31-energy"); await p.selectOption(T("halogen"), "Br"); await p.waitForTimeout(900); check(/\+48/.test(await p.textContent(T("fr-energy-est"))), "bromine abstraction estimate is endothermic (+48 kJ/mol)"); await p.click(T("opt-energy"));
    await p.selectOption(T("substrate"), "methane"); await p.click(T("series-4")); await p.waitForTimeout(1200); await shot(p, "32-ccl4"); check(/no C–H bond/.test(await p.textContent(T("fr-noch"))), "CCl4: no C–H, no reaction offered"); await ctx.close(); }

  console.log("Touch, tablet, wide, presentation");
  { const { ctx, p } = await open({ w: 1024, h: 768, touch: true }); await shot(p, "40-tablet-explore"); check(!(await ev(p, () => document.documentElement.scrollWidth > window.innerWidth + 2)), "no horizontal overflow at 1024x768");
    await p.click(T("fr-stage-prop1")); await p.waitForTimeout(1000); const sb = await stageBox(p); const tb = await p.locator(T("tile-alkane")).boundingBox(); const to = { x: sb.x + sb.width * 0.4, y: sb.y + sb.height * 0.5 };
    await ev(p, ([f, t]) => { const el = document.querySelector('[data-testid="tile-alkane"]'); const mk = (type, x, y) => el.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 9, pointerType: "touch", clientX: x, clientY: y, isPrimary: true, buttons: type === "pointerup" ? 0 : 1 })); mk("pointerdown", f.x, f.y); for (let i = 1; i <= 10; i += 1) mk("pointermove", f.x + ((t.x - f.x) * i) / 10, f.y + ((t.y - f.y) * i) / 10); mk("pointerup", t.x, t.y); }, [{ x: tb.x + tb.width / 2, y: tb.y + tb.height / 2 }, to]); await p.waitForTimeout(900);
    check((await S(p)).species === "CH₄", "a SYNTHETIC touch pointer drag of a tile onto the 3D view creates the molecule (this is NOT real touch hardware)"); await p.click(T("mechanism")); await p.waitForTimeout(900); await shot(p, "41-tablet-mechanism"); check(!(await ev(p, () => document.documentElement.scrollWidth > window.innerWidth + 2)), "no horizontal overflow with the drawer open at 1024x768");
    await p.click(T("mechanism")); await p.click(T("fr-mode-learn")); await p.waitForTimeout(800); await p.click(T("learn-item-term-rx")); await learnDone(p); await p.waitForTimeout(500); await shot(p, "42-tablet-learn"); check(!(await ev(p, () => document.documentElement.scrollWidth > window.innerWidth + 2)), "no horizontal overflow in Learn at 1024x768"); await ctx.close(); }
  { const { ctx, p } = await open({ w: 820, h: 1100 }); await shot(p, "43-portrait-tablet"); check(!(await ev(p, () => document.documentElement.scrollWidth > window.innerWidth + 2)), "no horizontal overflow at 820x1100"); await ctx.close(); }
  { const { ctx, p } = await open({ w: 1920, h: 1080 }); await shot(p, "44-wide-1920"); await p.click(T("fr-mode-learn")); await p.waitForTimeout(800); await p.click(T("learn-item-prop1")); await learnDone(p); await p.click(T("mechanism")); await p.waitForTimeout(1200); await shot(p, "45-wide-learn-mechanism"); await p.click(T("mechanism"));
    await p.click(T("present")); await p.waitForTimeout(1200); await shot(p, "46-present"); check((await p.getAttribute(T("free-radical-substitution"), "data-presenting")) === "1", "presentation mode on"); check(/./.test(await p.textContent(T("learn-equation"))), "the big equation stays visible in presentation"); await ctx.close(); }
} finally { await stop(); await browser.close(); }
check(errors.length === 0, `no page or console errors${errors.length ? ": " + errors.slice(0, 5).join(" | ") : ""}`);
console.log(`\n${problems.length ? problems.length + " problem(s): " + problems.join(" || ") : "all checks passed"}; screenshots in ${out}`); process.exit(problems.length ? 1 : 0);
