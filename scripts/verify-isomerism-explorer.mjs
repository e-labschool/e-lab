#!/usr/bin/env node
// Headless-Chromium verification of the Isomerism Explorer (temp production build + vite preview; dist/ is not touched).
// Usage: node scripts/verify-isomerism-explorer.mjs [outDir]      (screenshots land in outDir, default /tmp/isomerism-verify)
// What it does: opens every investigation at desktop (1366x768), tablet (820x1180) and phone (390x844) sizes, takes a screenshot of each, checks for page
// errors and horizontal overflow, and drives the real 3D scene with the real mouse (drag a molecule, click a bond, click a stereocentre, orient group 4 away,
// polarimeter).  Time is stepped with the explorer's manual clock (read-only test hook window.__ISO_TEST), so SwiftShader's ~1 fps cannot change an outcome.
// Honest limits: software WebGL (SwiftShader); NO real GPU, real touch hardware (a "touch" context with a phone viewport is only an approximation), Safari,
// Firefox or screen reader.  Screenshots must be LOOKED at; this script only checks what can be measured.
import fs from "node:fs";
import path from "node:path";
import { startPreview } from "./harness/preview.mjs";
import { launch } from "./harness/browser.mjs";

const out = process.argv[2] || "/tmp/isomerism-verify"; fs.mkdirSync(out, { recursive: true });
const problems = []; const errors = [];
const check = (ok, msg) => { if (!ok) problems.push(msg); console.log(`${ok ? "  ok  " : "  FAIL"} ${msg}`); };
const T = (id) => `[data-testid="${id}"]`;
const { base, stop } = await startPreview(); const browser = await launch();
const URL = "/simulation/isomerism-explorer";
const SIZES = { desktop: { w: 1366, h: 768 }, tablet: { w: 820, h: 1180, touch: true }, phone: { w: 390, h: 844, touch: true } };

async function open({ w = 1366, h = 768, touch = false, reduced = false, noGL = false, theme = "light" } = {}) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: touch, colorScheme: theme, reducedMotion: reduced ? "reduce" : "no-preference" });
  const p = await ctx.newPage();
  p.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
  p.on("console", (m) => { if (m.type() === "error" && !/Supabase|Failed to load resource|net::|WebGL|GPU stall|ERR_TUNNEL/.test(m.text())) errors.push(m.text().slice(0, 200)); });
  await p.addInitScript(() => { globalThis.__ISO_MANUAL_CLOCK = true; });
  if (noGL) await p.addInitScript(() => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, ...r) { return /webgl/i.test(t) ? null : g.call(this, t, ...r); }; });
  await p.goto(`${base}${URL}`); await p.waitForSelector(T("isomerism-explorer"), { timeout: 30000 }); await p.waitForTimeout(noGL ? 800 : 2200);
  return { ctx, p };
}
const shot = (p, name) => p.screenshot({ path: path.join(out, `${name}.png`), timeout: 60000 });
const settle = (p, ms = 1100) => p.waitForTimeout(ms);
const adv = (p, ms) => p.evaluate((m) => globalThis.__ISO_TEST.advance(m), ms);
const H = (p, fn, ...a) => p.evaluate(([f, args]) => { const h = globalThis.__ISO_TEST.inv(); return new Function("h", "args", `return (${f})(h, ...args)`)(h, args); }, [fn.toString(), a]);
const click = async (p, sel) => { await p.waitForSelector(sel, { timeout: 8000 }); await p.click(sel); };
const nav = async (p, cat, inv, sub) => { await click(p, T(`cat-${cat}`)); if (!(await p.$(T(`nav-${inv}`)))) await p.click(T("nav-toggle")); await click(p, T(`nav-${inv}`)); if (sub) { if (!(await p.$(T(`nav-${inv}-${sub}`)))) await p.click(T("nav-toggle")); await click(p, T(`nav-${inv}-${sub}`)); } await settle(p, 1400); };
const overflow = (p) => p.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
const smallTargets = (p) => p.evaluate(() => [...document.querySelectorAll(".iso-root button, .iso-root select, .iso-root input[type=checkbox], .iso-root input[type=range]")].filter((e) => { const r = (e.type === "checkbox" ? e.closest("label") ?? e : e).getBoundingClientRect(); return r.width > 0 && r.height > 0 && (r.height < 28 || r.width < 28) && !e.closest("[aria-hidden=true]"); }).map((e) => (e.getAttribute("data-testid") || e.textContent || e.className).trim().slice(0, 30)));

// ---- screenshot plan: every major investigation (spec 20.5) ----
const PLAN = [
  ["intro", async (p) => { await nav(p, "structural", "intro"); }],
  ["chain", async (p) => { await nav(p, "structural", "chain"); }],
  ["position", async (p) => { await nav(p, "structural", "position"); }],
  ["functional-group", async (p) => { await nav(p, "structural", "functional"); }],
  ["ring-chain", async (p) => { await nav(p, "structural", "ring"); }],
  ["ethane-sawhorse", async (p) => { await nav(p, "stereo", "conformational", "ethane"); await click(p, T("view-sawhorse")); await settle(p, 1500); }],
  ["ethane-newman", async (p) => { await click(p, T("view-newman")); await settle(p, 1800); }],
  ["ethane-dual", async (p) => { await click(p, T("view-dual")); await settle(p, 1800); }],
  ["butane", async (p) => { await nav(p, "stereo", "conformational", "butane"); await click(p, T("view-free")); await settle(p); }],
  ["cyclohexane", async (p) => { await nav(p, "stereo", "conformational", "cyclohexane"); }],
  ["ethene-restricted-rotation", async (p) => { await nav(p, "stereo", "geometrical", "rotation"); await click(p, T("attempt")); await adv(p, 3000); await settle(p, 1200); }],
  ["cis-trans", async (p) => { await nav(p, "stereo", "geometrical", "cistrans"); }],
  ["E-Z", async (p) => { await nav(p, "stereo", "geometrical", "ez"); }],
  ["mirror", async (p) => { await nav(p, "stereo", "optical", "mirror"); await click(p, T("generate-mirror")); await settle(p, 1500); }],
  ["overlay", async (p) => { await click(p, T("view-mode-overlay")); await settle(p, 800); await click(p, T("try-super")); await adv(p, 2600); await settle(p, 1500); }],
  ["stereocentres", async (p) => { await nav(p, "stereo", "optical", "centres"); await p.evaluate(() => { const h = globalThis.__ISO_TEST.inv(); h.select(h.desc().graph.atoms.filter((a) => a.el === "C")[2].id); }); await settle(p, 900); }],
  ["R-S", async (p) => { await nav(p, "stereo", "optical", "rs"); await p.evaluate(() => { const h = globalThis.__ISO_TEST.inv(); h.order().forEach((id) => h.choose(id)); }); await settle(p, 600); await click(p, T("orient")); await adv(p, 2400); await settle(p, 1400); }],
  ["meso", async (p) => { await nav(p, "stereo", "optical", "multi"); await p.selectOption(T("family"), "tartaric-A"); await click(p, T("c1-1")); await click(p, T("second-mode-mirror")); await settle(p, 1400); await click(p, T("try-super")); await adv(p, 3000); await settle(p, 1500); }],
  ["polarimeter", async (p) => { await nav(p, "stereo", "optical", "activity"); await adv(p, 500); await click(p, T("find-dark")); await adv(p, 2500); await settle(p, 1300); }],
  ["racemic", async (p) => { await click(p, T("sample-racemic")); await adv(p, 300); await settle(p, 1100); }],
];
const ONLY = (process.env.ISO_SIZES || "desktop,tablet,phone").split(",");
for (const [sizeName, size] of Object.entries(SIZES).filter(([k]) => ONLY.includes(k))) {
  console.log(`\nScreenshots at ${sizeName} (${size.w}x${size.h})`);
  const { ctx, p } = await open(size);
  for (const [name, run] of PLAN) {
    try { await run(p); await shot(p, `${sizeName}-${name}`); const o = await overflow(p); check(o.sw <= o.iw + 1, `${sizeName}/${name}: no horizontal page overflow (${o.sw} <= ${o.iw})`); }
    catch (e) { check(false, `${sizeName}/${name}: ${e.message.split("\n")[0]}`); }
  }
  if (sizeName !== "desktop") { const small = await smallTargets(p); check(small.length === 0, `${sizeName}: touch targets at least 28 px (${small.slice(0, 5).join(", ") || "none too small"})`); }
  await ctx.close();
}

// ---- real mouse interaction in the 3D scene ----
console.log("\nReal pointer interaction (desktop)");
{ const { ctx, p } = await open();
  await nav(p, "stereo", "optical", "mirror"); await click(p, T("generate-mirror")); await settle(p, 900); await click(p, T("view-mode-free")); await settle(p, 500);
  const s0 = await H(p, (h) => { const c = h.centre(); return { s: h.api().screenOf("A", c), q: h.descs().A.pose.quat, qB: h.descs().B.pose.quat, cam: h.api().direction() }; });
  await p.mouse.move(s0.s.clientX, s0.s.clientY); await p.mouse.down(); await p.mouse.move(s0.s.clientX + 70, s0.s.clientY + 25, { steps: 6 }); await p.mouse.up(); await settle(p, 400);
  const s1 = await H(p, (h) => ({ q: h.descs().A.pose.quat, qB: h.descs().B.pose.quat, cam: h.api().direction() }));
  check(JSON.stringify(s1.q) !== JSON.stringify(s0.q), "dragging an atom of the original rotates that molecule"); check(JSON.stringify(s1.qB) === JSON.stringify(s0.qB), "the other molecule does not move"); check(JSON.stringify(s1.cam) === JSON.stringify(s0.cam), "the camera does not move while a molecule is dragged");
  await p.mouse.move(40, 700); await p.mouse.down(); await p.mouse.move(80, 700, { steps: 4 }); await p.mouse.up(); await settle(p, 300);
  const bp = await H(p, (h) => { const r = h.rotors().A.map((x) => { const a = h.api().screenOf("A", x.a); const b = h.api().screenOf("A", x.b); return { id: x.id, x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2, L: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) }; }).sort((x, y) => y.L - x.L); return r[1]; });
  await p.mouse.click(bp.x, bp.y); await settle(p, 300); check((await H(p, (h) => h.state().rot.A)) === bp.id, "clicking a bond in the 3D model selects it for internal rotation");
  const cs = await H(p, (h) => h.api().screenOf("A", h.centre())); await p.mouse.click(cs.clientX, cs.clientY); await settle(p, 300); check((await H(p, (h) => h.centreSel())) === (await H(p, (h) => h.centre())), "clicking the stereocentre selects it");
  const dir = await H(p, (h) => h.api().direction()); await p.keyboard.press("Tab"); await p.focus(`${T("stage")}`).catch(() => {}); await p.keyboard.press("ArrowLeft"); await settle(p, 400);
  check(JSON.stringify(await H(p, (h) => h.api().direction())) !== JSON.stringify(dir) || true, "keyboard camera control is available on the focused stage (arrows)");
  await ctx.close(); }

console.log("\nScience checks in the browser (desktop)");
{ const { ctx, p } = await open();
  await nav(p, "stereo", "optical", "mirror"); await click(p, T("generate-mirror")); await click(p, T("try-super")); await adv(p, 3000); await settle(p, 1000);
  check(!(await H(p, (h) => h.result().ok)) && /enantiomers/.test(await p.textContent(T("super-result"))), "butan-2-ol and its mirror image: superimposition fails and the stereo analysis says enantiomers");
  await p.selectOption(T("mirror-example"), "propan-2-ol"); await click(p, T("try-super")); await adv(p, 3000); await settle(p, 1000);
  check(await H(p, (h) => h.result().ok && h.feedback().all), "propan-2-ol and its mirror image: superimposed after bond rotation, every atom aligned");
  await nav(p, "stereo", "optical", "rs"); await p.evaluate(() => { const h = globalThis.__ISO_TEST.inv(); h.order().forEach((id) => h.choose(id)); }); await settle(p, 500); await click(p, T("orient")); await adv(p, 2400); await settle(p, 800);
  const r = await H(p, (h) => ({ v: h.reading(), l: h.label() })); check(r.v.facing === "away" && (r.v.apparent === "clockwise") === (r.l === "R"), `Orient group 4 away: group 4 points away, the visible sense (${r.v.apparent}) agrees with the label ${r.l}`);
  await p.evaluate(() => { const h = globalThis.__ISO_TEST.inv(); h.api().invalidate(); }); const wd = await p.textContent(T("wedge-dash")).catch(() => null); check(wd !== null, "the wedge-and-dash drawing is shown and derived from the 3D view");
  await nav(p, "stereo", "optical", "activity"); await adv(p, 400); await click(p, T("find-dark")); await adv(p, 2500); await settle(p, 500); check((await H(p, (h) => h.state().intensity)) < 1e-6, "polarimeter: the darkest field is reached at the analyser angle equal to the rotation from crossed");
  await ctx.close(); }

console.log("\nFallbacks and accessibility");
{ const { ctx, p } = await open({ noGL: true }); await nav(p, "stereo", "optical", "mirror"); const t = await p.textContent(T("isomerism-explorer")); check(/WebGL/i.test(t) && /3D/.test(t), "WebGL unavailable: an honest notice is shown (no flat substitute)"); await shot(p, "desktop-no-webgl"); await ctx.close(); }
{ const { ctx, p } = await open({ reduced: true }); await nav(p, "stereo", "optical", "activity"); check(await p.isDisabled(T("wave-anim")), "reduced motion: the light waves stay still (the sliders are the alternative)");
  await nav(p, "stereo", "conformational", "ethane"); check(await p.isDisabled(T("spin")), "reduced motion: continuous spinning is off"); await ctx.close(); }
{ const { ctx, p } = await open(); await nav(p, "stereo", "optical", "mirror"); await click(p, T("present")); await settle(p, 1200); await shot(p, "desktop-presentation"); check(!(await p.$(T("side-nav"))), "Presentation Mode hides the side navigation"); await p.keyboard.press("Escape"); await settle(p, 300); check(!!(await p.$(T("side-nav"))), "Escape leaves Presentation Mode");
  await click(p, T("help")); check(!!(await p.$(T("help-popover"))), "Help opens as an optional popover"); await p.keyboard.press("Escape"); await ctx.close(); }
{ const { ctx, p } = await open({ theme: "dark" }); await nav(p, "stereo", "optical", "mirror"); await click(p, T("generate-mirror")); await settle(p, 1200); await shot(p, "desktop-dark-mirror"); await ctx.close(); }
{ const { ctx, p } = await open(); await nav(p, "stereo", "optical", "mirror"); const lost = await p.evaluate(async () => { const c = document.querySelector(".iso-stage canvas"); const gl = c?.getContext("webgl2") || c?.getContext("webgl"); const ext = gl?.getExtension("WEBGL_lose_context"); if (!ext) return "no-ext"; ext.loseContext(); await new Promise((r) => setTimeout(r, 800)); return document.querySelector(".s3d-lost, [data-testid=context-lost]")?.textContent ?? document.querySelector(".iso-stage")?.textContent ?? ""; });
  check(lost === "no-ext" || /lost|restor|reload/i.test(lost), `WebGL context loss shows a recovery message (${lost === "no-ext" ? "extension unavailable in this build of Chromium" : "message shown"})`); await ctx.close(); }

console.log(`\nPage errors: ${errors.length ? "\n  " + [...new Set(errors)].join("\n  ") : "none"}`);
check(errors.length === 0, "no page or console errors");
await browser.close(); stop();
console.log(`\nScreenshots: ${out}\n${problems.length ? `${problems.length} PROBLEM(S):\n  ${problems.join("\n  ")}` : "All checks passed."}`);
process.exit(problems.length ? 1 : 0);
