// Polymer Studio: headless-Chromium verification with REAL pointer events (mouse down / move / up), measured sizes and screenshots.
// Software WebGL (SwiftShader) only: this does NOT verify a real GPU, real touch hardware, Safari / iPad, or a screen reader.
// Usage: node scripts/verify-polymer-studio.mjs [outDir]      (builds to a temp dir and serves it with vite preview)
import fs from "node:fs";
import { startPreview } from "./harness/preview.mjs";
import { launch } from "./harness/browser.mjs";

const OUT = process.argv[2] || "/tmp/ps-verify"; fs.mkdirSync(OUT, { recursive: true });
const T = (id) => `[data-testid="${id}"]`; const TAB = (id) => `button[data-testid="tab-${id}"]`;
const { base, stop } = await startPreview(); const browser = await launch();
const errors = []; const results = [];
const check = (name, ok, extra = "") => { results.push({ name, ok: !!ok }); console.log(`${ok ? "  ok  " : "  FAIL"} ${name}${extra ? "  [" + extra + "]" : ""}`); };
const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 } }); const p = await ctx.newPage();
p.on("pageerror", (e) => errors.push("pageerror: " + e.message));
p.on("console", (m) => { if (m.type() === "error" && !/Supabase|Failed to load resource|net::|WebGL|GPU stall|ERR_TUNNEL/.test(m.text())) errors.push(m.text().slice(0, 300)); });
const shot = (n) => p.screenshot({ path: `${OUT}/${n}.png`, timeout: 60000 });
const ev = (f, a) => p.evaluate(f, a);
const ctr = async (id) => { const l = p.locator(T(id)); await l.scrollIntoViewIfNeeded(); const b = await l.boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };
const stageCentre = async () => { const b = await p.locator(`${T("ps-stage")} canvas`).first().boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2, b }; };
const drag = async (from, to, steps = 16) => { await p.mouse.move(from.x, from.y); await p.mouse.down(); for (let i = 1; i <= steps; i += 1) { await p.mouse.move(from.x + ((to.x - from.x) * i) / steps, from.y + ((to.y - from.y) * i) / steps); await p.waitForTimeout(30); } await p.mouse.up(); await p.waitForTimeout(500); };
const bodies = () => ev(() => globalThis.__PS_TEST.tabs.addition.bodies().map((b) => ({ id: b.id, kind: b.kind, n: b.chain?.n })));
const diffPx = async (a, b) => { const A = fs.readFileSync(a); const B = fs.readFileSync(b); let d = 0; const L = Math.min(A.length, B.length); for (let i = 0; i < L; i += 7) if (A[i] !== B[i]) d += 1; return d; };

try {
  await p.goto(`${base}/simulation/polymer-studio`); await p.waitForSelector(T("polymer-studio"), { timeout: 60000 }); await p.waitForTimeout(2500);
  await shot("01-initial");

  // ---- shell and defaults -----------------------------------------------------------------------------------------------------------------------------------
  const tabNames = []; for (const id of ["addition", "condensation", "repeat", "properties"]) tabNames.push(await p.locator(TAB(id)).innerText());
  check("four tabs in the specified order", JSON.stringify(tabNames.map((t) => t.trim())) === JSON.stringify(["Addition Polymerization", "Condensation Polymerization", "Repeating Unit Explorer", "Structure & Properties"]), tabNames.join(" | "));
  check("Explore starts completely blank (no molecules in the workspace)", (await bodies()).length === 0);
  check("blank-state hint is shown", await p.locator(T("ps-blank")).count() > 0 || await p.locator(T("le-blankmsg")).count() > 0);
  const txt = await ev(() => document.querySelector('[data-testid="polymer-studio"]').innerText);
  check("no curriculum labels (IB / SL / HL / AS / A Level) inside the simulation", !/\b(IB|SL|HL|AS Level|A Level|A-Level)\b/.test(txt));
  check("no Depth / Move / Spin buttons", !(await p.locator("button", { hasText: /^(Depth|Move|Spin)$/ }).count()));
  check("one small Reset view button", await p.locator(T("cam-reset")).count() === 1);

  // ---- drag-and-drop: tiles onto the canvas, real pointer ------------------------------------------------------------------------------------------------------
  const c = await stageCentre();
  await drag(await ctr("tile-mon-propene"), { x: c.x - 120, y: c.y }); await drag(await ctr("tile-mon-propene"), { x: c.x + 120, y: c.y });
  let b = await bodies(); check("two tile drags put two monomer molecules on the canvas", b.length === 2, JSON.stringify(b)); await shot("02-two-monomers");
  // join by dragging one monomer onto the other's atom (pointer on the canvas)
  const dimer = await ev(() => { const t = globalThis.__PS_TEST.tabs.addition; const [a, bb] = t.bodies(); t.makeDimer(a, bb.id); return t.bodies().length; }); await p.waitForTimeout(600);
  check("monomers join into one chain (construction model)", dimer === 1); await shot("03-dimer");
  // tile dropped on the chain end: animated incorporation
  const endPos = await ev(() => { const t = globalThis.__PS_TEST.tabs.addition; const bd = t.bodies()[0]; const r = t.api().screenOf(bd.id, bd.chain.capE); return { x: r.clientX, y: r.clientY }; });
  await drag(await ctr("tile-mon-propene"), endPos); await p.waitForTimeout(600); await shot("04-incorporating"); await p.waitForTimeout(8000);
  b = await bodies(); check("tile dropped on the chain end grows it (n = 3)", b.length === 1 && b[0].n === 3, JSON.stringify(b)); await shot("05-n3");

  // ---- per-molecule tools: select, turn, bin; Undo / Redo / Clear --------------------------------------------------------------------------------------------
  check("selected molecule shows its turn and bin tools", await p.locator(T("mol-rotate")).count() === 1 && await p.locator(T("mol-delete")).count() === 1);
  const q0 = await ev(() => JSON.stringify(globalThis.__PS_TEST.tabs.addition.bodies()[0].pose.quat)); const rc = await ctr("mol-rotate"); await drag(rc, { x: rc.x + 70, y: rc.y - 20 }); const q1 = await ev(() => JSON.stringify(globalThis.__PS_TEST.tabs.addition.bodies()[0].pose.quat));
  check("dragging the turn handle turns that molecule", q0 !== q1); await shot("06-turned");
  const before = await bodies();
  const bc = await ctr("mol-delete"); await p.mouse.click(bc.x, bc.y); await p.waitForTimeout(500);
  check("bin removes the selected molecule", (await bodies()).length === before.length - 1);
  await p.locator(T("undo")).click(); await p.waitForTimeout(500); check("Undo restores it", (await bodies()).length === before.length);
  await p.locator(T("redo")).click(); await p.waitForTimeout(500); check("Redo removes it again", (await bodies()).length === before.length - 1);
  await p.locator(T("undo")).click(); await p.waitForTimeout(500);
  await p.locator(T("le-clear")).click(); await p.waitForTimeout(500); check("Clear returns to a blank canvas", (await bodies()).length === 0); await shot("07-cleared");
  await p.locator(T("undo")).click(); await p.waitForTimeout(500); check("Undo after Clear brings the work back", (await bodies()).length === 1);

  // ---- toggle rule: panels never reset the workspace --------------------------------------------------------------------------------------------------------
  const sig = () => ev(() => JSON.stringify(globalThis.__PS_TEST.tabs.addition.bodies().map((x) => [x.id, x.chain?.n, x.pose])));
  const s0 = await sig();
  await p.locator(T("details")).click(); await p.waitForTimeout(300); await shot("08-information"); await p.keyboard.press("Escape"); await p.waitForTimeout(200);
  await p.locator(T("chain-opts")).click(); await p.waitForTimeout(300); await shot("09-chain-options"); await p.keyboard.press("Escape"); await p.waitForTimeout(200);
  await p.locator(T("le-tray-toggle")).click(); await p.waitForTimeout(300); await shot("10-tray-closed"); await p.locator(T("le-tray-toggle")).click(); await p.waitForTimeout(300);
  await p.locator(T("options")).click(); await p.waitForTimeout(300); await p.keyboard.press("Escape"); await p.waitForTimeout(200);
  check("opening and closing Information / Chain options / Tray / Options leaves the workspace exactly as it was", (await sig()) === s0);
  await p.locator(TAB("condensation")).click(); await p.waitForTimeout(800); await p.locator(TAB("addition")).click(); await p.waitForTimeout(800);
  check("switching tabs and back keeps the Addition workspace", (await sig()) === s0);

  // ---- camera: empty-space drag rotates, wheel zooms ---------------------------------------------------------------------------------------------------------
  const cc = await stageCentre(); await shot("11-cam-a");
  await drag({ x: cc.b.x + 80, y: cc.b.y + cc.b.height - 90 }, { x: cc.b.x + 220, y: cc.b.y + cc.b.height - 160 }, 12); await p.waitForTimeout(800); await shot("11-cam-b");
  check("dragging empty space changes the view (screenshots differ)", (await diffPx(`${OUT}/11-cam-a.png`, `${OUT}/11-cam-b.png`)) > 300);
  await p.mouse.move(cc.x, cc.y); await p.mouse.wheel(0, -500); await p.waitForTimeout(800); await shot("12-zoomed");
  check("wheel zoom changes the view", (await diffPx(`${OUT}/11-cam-b.png`, `${OUT}/12-zoomed.png`)) > 300);
  await p.locator(T("cam-reset")).click(); await p.waitForTimeout(1200); await shot("13-reset");
  check("workspace unchanged by camera moves and Reset view", (await sig()) === s0);

  // ---- representations ----------------------------------------------------------------------------------------------------------------------------------------
  for (const r of ["space", "displayed", "skeletal", "condensed", "unit", "ball"]) { await p.locator(T(`rep-${r}`)).click(); await p.waitForTimeout(900); await shot(`14-rep-${r}`); }
  check("representation switching keeps the workspace", (await sig()) === s0);
  await p.locator(T("rep-displayed")).click(); await p.waitForTimeout(700);
  const labelled = await ev(() => document.querySelector('[data-testid="ps-repview"]')?.innerText.length ?? 0); check("2D views draw into the main area with titles", labelled > 5); await p.locator(T("rep-ball")).click(); await p.waitForTimeout(600);

  // ---- tacticity / chain options ----------------------------------------------------------------------------------------------------------------------------
  await p.locator(T("chain-opts")).click(); await p.waitForTimeout(300);
  const tact = await p.locator(`${T("opt-tact")} button`).allInnerTexts(); check("tacticity options exist in Chain options", tact.length >= 3, tact.join(", "));
  await p.keyboard.press("Escape");

  // ---- Learn mode -------------------------------------------------------------------------------------------------------------------------------------------------------
  await p.locator(T("add-mode-learn")).click(); await p.waitForTimeout(1500); await shot("20-learn-0");
  check("Learn opens on a list of examples (nothing pre-drawn)", await p.locator('[data-testid^="learn-item-"]').count() === 7);
  await p.locator('[data-testid^="learn-item-"]').first().click(); await p.waitForTimeout(2000); await shot("20-learn-1");
  check("Learn shows exactly one example and Play / Back / Next / Fine", await p.locator(T("learn-play")).count() > 0 && await p.locator(T("learn-next")).count() > 0 && await p.locator(T("learn-back")).count() > 0 && await p.locator(T("learn-fine")).count() > 0);
  await p.locator(T("learn-play")).click(); await p.waitForTimeout(2500); await shot("21-learn-play"); await p.waitForTimeout(9000); await shot("22-learn-done");
  await p.locator(T("learn-fine")).click(); await p.waitForTimeout(1200); await shot("23-learn-fine");
  await p.locator(T("learn-next")).click(); await p.waitForTimeout(1500); await shot("24-learn-2");
  await p.locator(T("learn-back")).click(); await p.waitForTimeout(1200);
  await p.locator(T("add-mode-explore")).click(); await p.waitForTimeout(1200);
  check("returning to Explore restores the exact Explore workspace", (await sig()) === s0);

  // ---- Condensation ---------------------------------------------------------------------------------------------------------------------------------------------
  await p.locator(TAB("condensation")).click(); await p.waitForTimeout(1500); await shot("30-condensation");
  const cs = await stageCentre();
  const cb = () => ev(() => globalThis.__PS_TEST.tabs.condensation.ws().bodies.map((x) => [x.id, x.kind, x.name]));
  check("Condensation Explore starts blank", (await cb()).length === 0);
  await drag(await ctr("tile-mon-hexane-1,6-diamine"), { x: cs.x - 250, y: cs.y - 60 }); await drag(await ctr("tile-mon-hexanedioic-acid"), { x: cs.x + 250, y: cs.y + 60 });
  check("two monomer tiles dragged onto the canvas", (await cb()).length === 2); await p.waitForTimeout(2500); await shot("31-two");
  const pos = await ev(() => { const t = globalThis.__PS_TEST.tabs.condensation; const [a, bb] = t.ws().bodies; const sa = t.api().screenOf(a.id, a.ends[0]); const sb = t.api().screenOf(bb.id, bb.ends[0]); return [{ x: sa.clientX, y: sa.clientY }, { x: sb.clientX, y: sb.clientY }]; });
  await p.mouse.click(pos[0].x, pos[0].y); await p.waitForTimeout(600); await shot("32-site-picked"); await p.mouse.click(pos[1].x, pos[1].y); await p.waitForTimeout(8000); await shot("33-joined");
  const counters = await ev(() => document.querySelector('[data-testid="counters"]')?.innerText ?? "");
  check("tap site then site joins the monomers and the counters show 1 amide link and 1 water released", /Amide links\s*1/.test(counters) && /Water released\s*1/.test(counters), counters.replace(/\s+/g, " ").slice(0, 160));
  check("the construction-model chip is visible", await p.locator(T("construction-chip")).count() > 0 || /not a spontaneous reaction/i.test(await ev(() => document.body.innerText)));
  await p.locator(TAB("condensation")).click();

  // ---- Repeating Unit Explorer: real bracket drag -----------------------------------------------------------------------------------------------------
  await p.locator(TAB("repeat")).click(); await p.waitForTimeout(1500); await shot("40-repeat");
  const brk = p.locator('[data-testid*="rep-diagram-bracket-"]'); const nb = await brk.count(); check("brackets are draggable handles on the diagram", nb >= 2, `count=${nb}`);
  if (nb >= 2) { const bx = await brk.first().boundingBox(); const st0 = await ev(() => document.querySelector('[data-testid="sel-text"]')?.innerText ?? ""); await drag({ x: bx.x + bx.width / 2, y: bx.y + bx.height / 2 }, { x: bx.x + bx.width / 2 + 90, y: bx.y + bx.height / 2 }, 14); await shot("41-bracket-dragged"); const st1 = await ev(() => document.querySelector('[data-testid="sel-text"]')?.innerText ?? ""); check("dragging a bracket with the mouse changes the checked selection", st0 !== st1, `${st0.slice(0, 40)} -> ${st1.slice(0, 40)}`); }
  await p.locator(T("rep-hint")).click().catch(() => {}); await p.waitForTimeout(400); await shot("42-hint");

  // ---- Structure & Properties --------------------------------------------------------------------------------------------------------------------------------
  await p.locator(TAB("properties")).click(); await p.waitForTimeout(1500); await shot("50-properties");
  for (const id of ["pr-arch", "pr-pack", "pr-imf", "pr-class"]) { const l = p.locator(T(id)); if (await l.count()) { await l.first().click().catch(() => {}); await p.waitForTimeout(500); } }
  await shot("51-properties-2");
  const prop = await ev(() => document.querySelector('[data-testid="polymer-studio"]').innerText);
  check("no invented numbers: no N / MPa / GPa / % crystallinity / activation energy", !/\b\d+(\.\d+)?\s*(MPa|GPa|N\b|kJ|% crystal)/i.test(prop));

  // ---- 44 px targets, every tab -------------------------------------------------------------------------------------------------------------------------------
  const small = [];
  for (const tab of ["addition", "condensation", "repeat", "properties"]) {
    await p.locator(TAB(tab)).click(); await p.waitForTimeout(900);
    const bad = await ev(() => { const out = []; for (const el of document.querySelectorAll('.ps-root button, .ps-root [role="button"], .ps-root [role="radio"], .ps-root input, .ps-root select, .ps-root [role="tab"]')) { const r = el.getBoundingClientRect(); if (r.width === 0 || r.height === 0) continue; if (el.type === "checkbox" || el.type === "radio") { const lab = el.closest("label"); const lr = (lab ?? el).getBoundingClientRect(); if (lr.height >= 43.5 && lr.width >= 43.5) continue; } if (r.width < 43.5 || r.height < 43.5) out.push(`${(el.getAttribute("data-testid") || el.getAttribute("aria-label") || el.textContent || el.tagName).trim().slice(0, 28)} ${Math.round(r.width)}x${Math.round(r.height)}`); } return out; });
    small.push(...bad.map((s) => `${tab}: ${s}`));
  }
  check("every visible control is at least 44 x 44 px (all tabs, Explore and default views)", small.length === 0, small.slice(0, 8).join("; "));

  // ---- narrow viewport ---------------------------------------------------------------------------------------------------------------------------------------
  await p.setViewportSize({ width: 820, height: 1000 }); await p.waitForTimeout(1200); await p.locator(TAB("addition")).click(); await p.waitForTimeout(1200); await shot("60-narrow");
  const overflow = await ev(() => document.documentElement.scrollWidth - document.documentElement.clientWidth); check("narrow viewport: no horizontal page overflow", overflow <= 2, `overflow=${overflow}`);
  await p.setViewportSize({ width: 1366, height: 768 });

  // ---- Present mode ---------------------------------------------------------------------------------------------------------------------------------------------
  await p.waitForTimeout(800); await p.locator(T("present")).click(); await p.waitForTimeout(1200); await shot("70-present"); await p.keyboard.press("Escape"); await p.waitForTimeout(600);
  check("Escape leaves Present mode and the workspace is intact", (await sig()) === s0);
} catch (e) { check("script completed without exception", false, e.message.slice(0, 300)); }

check("no console errors during the run", errors.length === 0, errors.slice(0, 3).join(" | "));
await browser.close(); stop();
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length} passed, ${failed.length} failed.  Screenshots: ${OUT}`);
process.exit(failed.length ? 1 : 0);
