#!/usr/bin/env node
// Headless-Chromium verification of the Learn | Explore pattern in the organic simulations (temp production build + vite preview; dist/ is not touched).
// Usage: node scripts/verify-learn-explore.mjs [nucsub|hydro|isomer|all] [outDir]     (screenshots in outDir, default /tmp/le-verify; PREVIEW_DIST=<dir> reuses a build)
// REAL mouse events are used for every drag (tile -> canvas, nucleophile -> carbon, empty space -> camera).  Honest limits: software WebGL (SwiftShader, ~1 fps), no real touch hardware.
import fs from "node:fs";
import path from "node:path";
import { startPreview } from "./harness/preview.mjs";
import { launch } from "./harness/browser.mjs";

const which = process.argv[2] && !process.argv[2].startsWith("/") ? process.argv[2] : "all"; const out = process.argv.find((a, i) => i > 2 && a.startsWith("/")) || (process.argv[2]?.startsWith("/") ? process.argv[2] : "/tmp/le-verify"); fs.mkdirSync(out, { recursive: true });
const problems = []; const errors = [];
const check = (ok, msg) => { if (!ok) problems.push(msg); console.log(`${ok ? "  ok  " : "  FAIL"} ${msg}`); };
const T = (id) => `[data-testid="${id}"]`;
const { base, stop } = await startPreview(); const browser = await launch();
async function open(url, hook, { w = 1366, h = 768 } = {}) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h } }); const p = await ctx.newPage();
  p.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`)); p.on("console", (m) => { if (m.type() === "error" && !/Supabase|Failed to load resource|net::|WebGL|GPU stall|ERR_TUNNEL/.test(m.text())) errors.push(m.text().slice(0, 200)); });
  await p.addInitScript(() => { globalThis.__NUC_MANUAL_CLOCK = true; globalThis.__HS_MANUAL_CLOCK = true; globalThis.__ISO_MANUAL_CLOCK = true; });
  await p.goto(`${base}${url}`); await p.waitForSelector(hook, { timeout: 30000 }); await p.waitForTimeout(2500); return { ctx, p };
}
const shot = (p, name) => p.screenshot({ path: path.join(out, `${name}.png`), timeout: 60000 });
/** A real mouse drag from the centre of a tile to a point (in viewport px) with intermediate moves. */
async function dragTile(p, tileId, to, steps = 12) {
  const el = await p.waitForSelector(T(`tile-${tileId}`), { timeout: 8000 }); await el.scrollIntoViewIfNeeded(); const b = await el.boundingBox(); const x0 = b.x + b.width / 2; const y0 = b.y + b.height / 2;
  await p.mouse.move(x0, y0); await p.mouse.down(); for (let i = 1; i <= steps; i += 1) await p.mouse.move(x0 + ((to.x - x0) * i) / steps, y0 + ((to.y - y0) * i) / steps); const ghost = await p.$(T("tray-ghost")); await p.mouse.up(); return !!ghost;
}
const centreOf = async (p, sel) => { const b = await (await p.waitForSelector(sel)).boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2, b }; };
const overflow = (p) => p.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
const tileSizes = (p) => p.evaluate(() => [...document.querySelectorAll(".le-tile, .le-segbtn, .le-exbtn, .le-viewreset, [data-testid=le-clear]")].filter((e) => e.offsetParent).map((e) => { const r = e.getBoundingClientRect(); return Math.round(Math.min(r.height, 9999)); }));

async function nucsub() {
  console.log("Nucleophilic Substitution");
  const { ctx, p } = await open("/simulation/nucleophilic-substitution", T("nucleophilic-substitution"));
  check(await p.$(T("le-blank")) !== null && await p.$("canvas") === null, "Explore is the default and the canvas is blank (no WebGL canvas, no molecule)"); await shot(p, "nucsub-01-explore-blank");
  const sz = await tileSizes(p); check(sz.length > 10 && sz.every((h) => h >= 44), `all tiles / buttons >= 44 px high (min ${Math.min(...sz)})`);
  const c = await centreOf(p, T("le-blank")); const over = await dragTile(p, "sub-methyl", { x: c.x, y: c.y }); check(over, "a ghost follows the pointer during the real drag");
  await p.waitForSelector(T("ns-workspace")); await p.waitForTimeout(3500); check(await p.$(T("ns-equation")) === null && /none on the canvas/.test(await p.textContent(T("ns-no-nucleophile"))), "tile drop: the substrate is alone on the canvas"); await shot(p, "nucsub-02-substrate-only");
  const before = await p.evaluate(() => globalThis.__NUC_TEST.ctl().sub.quat.slice()); const stage = await centreOf(p, "[data-testid=ns-stage] canvas");
  await p.mouse.move(stage.b.x + 60, stage.b.y + stage.b.height - 90); await p.mouse.down(); await p.mouse.move(stage.b.x + 160, stage.b.y + stage.b.height - 110, { steps: 8 }); await p.mouse.up(); await p.waitForTimeout(800);
  check(JSON.stringify(before) === JSON.stringify(await p.evaluate(() => globalThis.__NUC_TEST.ctl().sub.quat.slice())), "dragging empty space rotates the CAMERA only (molecule pose unchanged)");
  const nuTarget = { x: stage.b.x + stage.b.width * 0.22, y: stage.b.y + stage.b.height * 0.5 }; await dragTile(p, "nuc-hydroxide", nuTarget); await p.waitForTimeout(3500);
  check(await p.evaluate(() => !globalThis.__NUC_TEST.state().hideNu), "the nucleophile tile brings the nucleophile"); const nu = await p.evaluate(() => globalThis.__NUC_TEST.api().screenOf("n1"));
  check(!!nu && Math.hypot(nu.clientX - nuTarget.x, nu.clientY - nuTarget.y) < 200, `the nucleophile lands near the drop point (${nu ? Math.round(Math.hypot(nu.clientX - nuTarget.x, nu.clientY - nuTarget.y)) : "?"} px; contact repulsion may move it)`);
  await shot(p, "nucsub-03-nucleophile-dropped"); check(/OH⁻/.test(await p.textContent(T("ns-equation"))), "the equation appears only once both reactants are on the canvas");
  // per-molecule tools: select with a real click on an atom, turn with the handle, delete with the bin
  const N = (fn, arg) => p.evaluate(fn, arg);
  const snapState = () => N(() => { const c = globalThis.__NUC_TEST.ctl(); const a = globalThis.__NUC_TEST.api(); return { xi: c.xi, sub: c.sub.quat.slice(), subPos: (c.sub.pos ?? [0, 0, 0]).slice(), nu: JSON.stringify(c.sys.nuAtoms.map((id) => { const q = a.screenOf(id); return [Math.round(q.clientX), Math.round(q.clientY)]; })), dir: a.saveView().pos.map((v) => Math.round(v * 1000) / 1000) }; });
  const centreAtom = await N(() => { const c = globalThis.__NUC_TEST.ctl(); const s = globalThis.__NUC_TEST.api().screenOf(c.sys.C); return { x: s.clientX, y: s.clientY }; });
  /* camera damping coasts for many frames at ~1 fps: wait until two samples agree before measuring */ for (let i = 0, last = null; i < 30; i += 1) { const d = (await snapState()).dir; if (last && Math.hypot(...d.map((v, j) => v - last[j])) < 2e-3) break; last = d; await p.waitForTimeout(2000); } const s0 = await snapState(); await p.mouse.click(centreAtom.x, centreAtom.y); await p.waitForTimeout(1500);
  check(await N(() => globalThis.__NUC_TEST.state().selMol) === "sub" && await p.$(T("mol-tools")) !== null, "clicking the substrate selects it and shows its turn handle and dustbin"); const s1 = await snapState(); check(s1.xi === s0.xi && JSON.stringify(s1.sub) === JSON.stringify(s0.sub), "selecting does not advance the reaction or turn anything");
  const tsz = await N(() => ["mol-rotate", "mol-delete"].map((id) => { const r = document.querySelector(`[data-testid="${id}"]`).getBoundingClientRect(); return Math.min(r.width, r.height); })); check(tsz.every((v) => v >= 44), `rotate handle and dustbin >= 44 px (${tsz.map(Math.round)})`); await shot(p, "nucsub-03b-substrate-selected");
  let rh = await centreOf(p, T("mol-rotate")); await p.mouse.move(rh.x, rh.y); await p.mouse.down(); await p.mouse.move(rh.x + 70, rh.y + 30, { steps: 8 }); await p.mouse.up(); await p.waitForTimeout(1500); const s2 = await snapState();
  check(JSON.stringify(s2.sub) !== JSON.stringify(s1.sub), "dragging the handle turns the substrate"); check(s2.nu === s1.nu, "...the nucleophile did not move"); check(s2.xi === s1.xi, "...the reaction coordinate did not advance"); check(JSON.stringify(s2.dir) === JSON.stringify(s1.dir), "...and the camera did not move");
  const nuAtom = await N(() => { const s = globalThis.__NUC_TEST.api().screenOf("n1"); return { x: s.clientX, y: s.clientY }; }); await p.mouse.click(nuAtom.x, nuAtom.y); await p.waitForTimeout(1500);
  check(await N(() => globalThis.__NUC_TEST.state().selMol) === "nu", "clicking the nucleophile selects it"); const s3 = await snapState(); rh = await centreOf(p, T("mol-rotate")); await p.mouse.move(rh.x, rh.y); await p.mouse.down(); await p.mouse.move(rh.x - 60, rh.y + 40, { steps: 8 }); await p.mouse.up(); await p.waitForTimeout(1500); const s4 = await snapState();
  check(s4.nu !== s3.nu && JSON.stringify(s4.sub) === JSON.stringify(s3.sub) && s4.xi === s3.xi, "turning the nucleophile changes only the nucleophile (substrate and xi untouched)"); await shot(p, "nucsub-03c-nucleophile-turned");
  await p.click(T("mol-delete")); await p.waitForTimeout(2500); check(await N(() => globalThis.__NUC_TEST.state().hideNu) === true && await p.$(T("ns-equation")) === null, "the dustbin on the nucleophile removes only the nucleophile (substrate stays, no equation)"); check(JSON.stringify((await snapState()).sub) === JSON.stringify(s4.sub), "the substrate keeps its orientation");
  await dragTile(p, "nuc-hydroxide", nuTarget); await p.waitForTimeout(3500);
  // drag-and-react with real mouse events: bring Nu to the backside
  const scrF = (pt) => p.evaluate((q) => globalThis.__NUC_TEST.api().screenOfFrame(q), pt); let engaged = false;
  for (let g = 0; g < 14 && !engaged; g += 1) { const a = await p.evaluate(() => globalThis.__NUC_TEST.api().screenOf("n1")); const tgt = await scrF([0, 0, -3]); const w = await p.evaluate((t) => { const k = globalThis.__NUC_TEST.ctl(); const a = k.worldOf(k.frame.coords[k.sys.Nu]); const b = k.worldOf(t); return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }, [0, 0, -3]);
    await p.mouse.move(a.clientX, a.clientY); await p.mouse.down(); if (Math.abs(w[2]) > 0.25) { await p.keyboard.down("Shift"); await p.mouse.move(a.clientX, a.clientY - Math.sign(w[2]) * Math.min(120, Math.abs(w[2]) * 55), { steps: 5 }); await p.keyboard.up("Shift"); } else await p.mouse.move(tgt.clientX, tgt.clientY, { steps: 8 }); await p.mouse.up(); engaged = await p.evaluate(() => globalThis.__NUC_TEST.ctl().engaged); }
  check(engaged, "real-mouse backside approach of the dropped nucleophile engages the SN2 pathway (existing drag-and-react)"); await p.evaluate(() => globalThis.__NUC_TEST.ctl().setXi(0.5)); await p.waitForTimeout(1500); await shot(p, "nucsub-04-explore-ts");
  await p.click(T("mechanism")); await p.waitForTimeout(800); check(await p.$(T("mech-drawer")) !== null, "Mechanism panel opens in Explore"); await shot(p, "nucsub-05-explore-mechanism"); await p.click(T("mechanism"));
  await p.click(T("le-clear")); await p.waitForTimeout(500); check(await p.$(T("le-blank")) !== null && await p.$("canvas") === null, "Clear returns to the blank canvas");
  // Learn
  await p.click(T("le-mode-learn")); await p.waitForTimeout(500); await shot(p, "nucsub-06-learn-empty"); await p.click(T("learn-item-sn1-tbuBr-water")); await p.waitForTimeout(3500); for (let i = 0; i < 6; i += 1) { await p.evaluate(() => globalThis.__NUC_TEST.advance(2500)); await p.waitForTimeout(300); }
  await p.waitForTimeout(1500); check(await p.evaluate(() => globalThis.__NUC_TEST.ctl().example.id) === "sn1-tbuBr-water" && await p.$$eval(T("ns-workspace"), (e) => e.length) === 1, "Learn: the SN1 button shows ONLY its own example"); await shot(p, "nucsub-07-learn-sn1");
  await p.click(T("mechanism")); await p.waitForTimeout(800); await shot(p, "nucsub-08-learn-sn1-mechanism"); await p.click(T("learn-item-sn2-bromomethane-hydroxide")); await p.waitForTimeout(3500);
  check(/of 2/.test(await p.textContent(T("mech-count"))), "the Mechanism panel follows the example shown (now the 2-step SN2 frames)"); await shot(p, "nucsub-09-learn-sn2-mechanism"); await p.click(T("mechanism"));
  await p.click(T("learn-item-compare-mech")); await p.waitForTimeout(4500); await shot(p, "nucsub-10-learn-compare"); check(await p.$(T("cmp-sn1")) !== null && await p.$(T("cmp-sn2")) !== null, "Learn: the Compare button shows its two sides");
  await p.setViewportSize({ width: 1920, height: 1080 }); await p.waitForTimeout(1500); await shot(p, "nucsub-11-learn-compare-1920"); const o = await overflow(p); check(o.sw <= o.iw + 1, `no horizontal overflow (${o.sw}/${o.iw})`);
  await ctx.close();
}

try { if (which === "all" || which === "nucsub") await nucsub(); if (which === "all" || which === "hydro") { const m = await import("./verify-learn-explore-hydro.mjs").catch(() => null); if (m?.run) await m.run({ open, shot, check, dragTile, centreOf, tileSizes, overflow, T }); } if (which === "all" || which === "isomer") { const m = await import("./verify-learn-explore-isomer.mjs").catch(() => null); if (m?.run) await m.run({ open, shot, check, dragTile, centreOf, tileSizes, overflow, T }); } }
catch (e) { problems.push(`exception: ${e.stack || e.message}`); console.log(e); }
check(errors.length === 0, `no console / page errors${errors.length ? ": " + errors.slice(0, 4).join(" | ") : ""}`);
await browser.close(); await stop(); console.log(problems.length ? `\n${problems.length} PROBLEM(S):\n - ${problems.join("\n - ")}` : "\nAll checks passed."); process.exit(problems.length ? 1 : 0);
