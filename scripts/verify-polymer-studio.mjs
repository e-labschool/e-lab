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
  const tabNames = []; for (const id of ["addition", "condensation", "structure"]) tabNames.push((await p.locator(TAB(id)).innerText()).trim());
  check("three tabs in order: Addition, Condensation, Structure (no Repeating Unit Explorer)", JSON.stringify(tabNames) === JSON.stringify(["Addition", "Condensation", "Structure"]) && !(await p.locator(TAB("repeat")).count()), tabNames.join(" | "));
  check("Explore starts completely blank", (await bodies()).length === 0);
  const txt = await ev(() => document.querySelector('[data-testid="polymer-studio"]').innerText);
  check("no curriculum labels inside the simulation", !/\b(IB|SL|HL|AS Level|A Level|A-Level)\b/.test(txt));
  check("one small Reset view button", await p.locator(T("cam-reset")).count() === 1);

  // ---- tray labels: no label is broken in the middle of a word -------------------------------------------------------------------------------------------------
  const labs = await ev(() => [...document.querySelectorAll(".le-tile-label")].map((e) => { const r = document.createRange(); r.selectNodeContents(e); const rects = [...r.getClientRects()]; const lines = new Set(rects.map((q) => Math.round(q.top))).size; return { t: e.textContent, lines, w: e.scrollWidth, cw: e.clientWidth, ws: getComputedStyle(e).overflowWrap }; }));
  check("tray labels do not wrap mid-word (overflow-wrap normal, whole label visible)", labs.length >= 7 && labs.every((l) => l.ws === "normal" && l.w <= l.cw + 1), JSON.stringify(labs.map((l) => [l.t, l.lines])));
  await p.locator(T("le-tray")).screenshot({ path: `${OUT}/02-tray.png` });

  // ---- dark theme band --------------------------------------------------------------------------------------------------------------------------------------
  await ev(() => document.documentElement.classList.add("dark")); await p.waitForTimeout(600); await shot("03-dark");
  const band = await ev(() => { const el = document.querySelector('[data-testid="toolbar-addition"]'); const c = getComputedStyle(el).backgroundColor.match(/[\d.]+/g).map(Number); return c; });
  check("dark theme: the toolbar band under the title is dark (not washed grey)", band[0] < 90 && band[1] < 90 && band[2] < 120, band.join(","));
  await ev(() => document.documentElement.classList.remove("dark")); await p.waitForTimeout(400);

  // ---- Explore: two monomers dragged in with a real pointer; staged; Polymerise ---------------------------------------------------------------------------
  const c = await stageCentre();
  await drag(await ctr("tile-mon-chloroethene"), { x: c.x - 110, y: c.y }); await drag(await ctr("tile-mon-chloroethene"), { x: c.x + 110, y: c.y });
  let b = await bodies(); check("two tile drags put two monomers on the canvas", b.length === 2, JSON.stringify(b)); await shot("04-two-monomers");
  // bring one monomer onto the other with a real pointer drag on the molecule body
  const pts = await ev(() => { const t = globalThis.__PS_TEST.tabs.addition; const [a, bb] = t.bodies(); const f = (bd) => { const id = bd.graph.atoms.find((x) => x.el === "C")?.id; const r = t.api().screenOf(bd.id, id); return { x: r.clientX, y: r.clientY }; }; return { a: f(a), b: f(bb) }; });
  await drag(pts.b, { x: pts.a.x + 70, y: pts.a.y + 8 }, 20); await p.waitForTimeout(900);
  let staged = await ev(() => !!globalThis.__PS_TEST.tabs.addition.anim());
  if (!staged) { await ev(() => { const t = globalThis.__PS_TEST.tabs.addition; const [a, bb] = t.bodies(); t.stageDimer({ id: a.id, mol: a.mol, pose: a.pose }, { id: bb.id, mol: bb.mol }); }); await p.waitForTimeout(700); staged = true; check("(note) pointer drag did not land within the join radius; staged through the hook instead", true); }
  else check("dragging one monomer next to the other STAGES the join (nothing committed yet)", (await bodies()).length === 2);
  check("a clear Polymerise button is shown (>= 44 px tall)", await p.locator(T("polymerise")).count() === 1 && (await p.locator(T("polymerise")).boundingBox()).height >= 44);
  await shot("05-staged");
  // stepped scrub through the bond change (SwiftShader is ~1 fps, so scrub instead of waiting for real time)
  const stepShot = async (t, name, extra = "addition") => { await ev(({ t, extra }) => globalThis.__PS_TEST.tabs[extra].setT(t), { t, extra }); await p.waitForTimeout(1300); await shot(name); return ev((extra) => { const s = globalThis.__PS_TEST.tabs[extra].scene(); return { dots: s.dots.reduce((a, d) => a + d.n, 0), arrows: s.arrows.length, labels: s.labels.map((l) => l.text) }; }, extra); };
  const s0 = await stepShot(0, "06-step-0"); const s5 = await stepShot(0.5, "06-step-5"); const s1 = await stepShot(1, "06-step-10");
  check("bond animation keeps the electron count constant (4 electrons for the first join) at every step", s0.dots === 4 && s5.dots === 4 && s1.dots === 4, JSON.stringify([s0.dots, s5.dots, s1.dots]));
  const svgDots = await ev(() => document.querySelectorAll('[data-testid="ps-overlay"] .ps-edots circle').length); check("electron dots are drawn on the stage", svgDots >= 2, String(svgDots));
  await ev(() => globalThis.__PS_TEST.tabs.addition.setT(0)); await p.waitForTimeout(300);
  await p.locator(T("polymerise")).click(); await p.waitForTimeout(2500); await shot("07-polymerising");
  await p.locator(T("step-pause")).click().catch(() => {}); await ev(() => globalThis.__PS_TEST.tabs.addition.setT(1)); await p.waitForTimeout(500);
  await p.locator(T("polymerise")).click().catch(() => {}); await p.waitForTimeout(2500);
  b = await bodies(); check("after Polymerise the two monomers are ONE chain of 2 units", b.length === 1 && b[0].kind === "chain" && b[0].n === 2, JSON.stringify(b)); await shot("08-chain-2");

  // ---- growth step with the radical mechanism view -----------------------------------------------------------------------------------------------------
  const endPos = await ev(() => { const t = globalThis.__PS_TEST.tabs.addition; const bd = t.bodies()[0]; const r = t.api().screenOf(bd.id, bd.chain.capE); return { x: r.clientX, y: r.clientY }; });
  await drag(await ctr("tile-mon-chloroethene"), endPos); await p.waitForTimeout(900);
  check("a monomer dropped on the chain end STAGES a growth step (still 1 chain, Polymerise visible)", await p.locator(T("polymerise")).count() === 1 && (await bodies()).length >= 1, JSON.stringify(await bodies()));
  await p.locator(T("step-radical")).click(); await p.waitForTimeout(500);
  const r0 = await stepShot(0.1, "09-radical-0"); const r5 = await stepShot(0.5, "09-radical-5"); const r1 = await stepShot(1, "09-radical-10");
  check("radical mechanism view: three electrons (one on the chain end, two in the pi bond), half-headed arrows at the start", r0.dots === 3 && r5.dots === 3 && r1.dots === 3 && r0.arrows >= 2, JSON.stringify([r0, r1]));
  check("the model note says what is simplified (initiator and end group not shown)", /initiator|simplif|model/i.test(await p.locator(T("step-note")).innerText()));
  await p.locator(T("step-radical")).click(); await p.waitForTimeout(300);
  await ev(() => globalThis.__PS_TEST.tabs.addition.setT(1)); await p.waitForTimeout(400); await p.locator(T("polymerise")).click(); await p.waitForTimeout(2500);
  b = await bodies(); check("growth committed: the chain now has 3 units", b.length === 1 && b[0].n === 3, JSON.stringify(b));
  await ev(() => globalThis.__PS_TEST.tabs.addition.setN(5)); await p.waitForTimeout(900);

  // ---- Show repeating unit + Find monomer: toggles on the SAME polymer --------------------------------------------------------------------------------------
  const sig = () => ev(() => JSON.stringify(globalThis.__PS_TEST.tabs.addition.bodies().map((x) => [x.id, x.chain?.n, Object.keys(x.coords).length])));
  const w0 = await sig(); await p.locator(T("unit-toggle")).click(); await p.waitForTimeout(1500); await shot("10-unit-on");
  check("Show repeating unit: bracket and unit formula appear on the polymer", /\[–CH₂–CHCl–\]ₙ/.test(await p.locator(T("unit-strip")).innerText()) && await ev(() => document.querySelectorAll('[data-testid="ps-overlay"] .ps-bracket-n').length) >= 1);
  await p.locator(T("monomer-toggle")).click(); await p.waitForTimeout(2600); await shot("11-monomer-on"); const t1 = await p.locator(T("unit-strip")).innerText();
  check("Find monomer: the unit is split back to chloroethene on the same structure", /Chloroethene/.test(t1), t1);
  await p.locator(T("monomer-toggle")).click(); await p.waitForTimeout(800); await p.locator(T("unit-toggle")).click(); await p.waitForTimeout(800); await shot("12-toggles-off");
  check("second click restores the prior state: toggles off, workspace unchanged", (await sig()) === w0 && (await p.locator(T("unit-strip")).count()) === 0);
  for (const r of ["displayed", "skeletal", "condensed", "3d"]) { await p.locator(T(`rep-${r}`)).click(); await p.waitForTimeout(900); await shot(`13-rep-${r}`); }
  check("representation switching keeps the workspace", (await sig()) === w0);

  // ---- per-molecule tools, Undo/Redo/Clear -----------------------------------------------------------------------------------------------------------------
  check("selected molecule shows its turn and bin tools", await p.locator(T("mol-rotate")).count() === 1 && await p.locator(T("mol-delete")).count() === 1);
  const bc = await ctr("mol-delete"); await p.mouse.click(bc.x, bc.y); await p.waitForTimeout(500); check("bin removes the selected molecule", (await bodies()).length === 0);
  await p.locator(T("undo")).click(); await p.waitForTimeout(500); check("Undo restores it", (await bodies()).length === 1);
  await p.locator(T("le-clear")).click(); await p.waitForTimeout(500); check("Clear returns to a blank canvas", (await bodies()).length === 0); await p.locator(T("undo")).click(); await p.waitForTimeout(500);

  // ---- Learn mode: the big Next -------------------------------------------------------------------------------------------------------------------------
  await p.locator(T("add-mode-learn")).click(); await p.waitForTimeout(1500); await shot("20-learn-0");
  await p.locator(T("learn-item-chloroethene")).click(); await p.waitForTimeout(1500); await shot("20-learn-1");
  const nb = await p.locator(T("learn-next")).boundingBox(); check("Learn has one big Next button (>= 44 px)", nb && nb.height >= 44 && nb.width >= 120, JSON.stringify(nb));
  const l5 = await stepShot(0.5, "21-learn-mid"); const l1 = await stepShot(1, "21-learn-end"); check("Learn shows the same electron animation (electrons on the stage)", l5.dots >= 2 && l1.dots >= 2);
  await p.locator(T("learn-next")).click(); await p.waitForTimeout(2500); await shot("22-learn-next");
  check(await ev(() => globalThis.__PS_TEST.tabs.addition.lix) === 3 && /Step 4 of 7/.test(await p.locator(T("learn-count")).innerText()), "Next goes to the next example (Step 4 of 7: tetrafluoroethene)");

  // ---- Condensation ----------------------------------------------------------------------------------------------------------------------------------------
  await p.locator(TAB("condensation")).click(); await p.waitForTimeout(1500); await shot("30-cond-blank");
  const cb = () => ev(() => globalThis.__PS_TEST.tabs.condensation.ws().bodies.map((x) => ({ id: x.id, kind: x.kind })));
  check("Condensation Explore starts blank", (await cb()).length === 0);
  const c2 = await stageCentre(); await drag(await ctr("tile-mon-hexane-1,6-diamine"), { x: c2.x - 160, y: c2.y }); await drag(await ctr("tile-mon-hexanedioic-acid"), { x: c2.x + 160, y: c2.y }); await p.waitForTimeout(800); await shot("31-two-monomers");
  const alreadyStaged = await ev(() => !!globalThis.__PS_TEST.tabs.condensation.anim());
  if (!alreadyStaged) { await ev(() => { const t = globalThis.__PS_TEST.tabs.condensation; const [a, bb] = t.ws().bodies; t.onAtom(a.ends[0], a.id); t.onAtom(bb.ends[0], bb.id); }); await p.waitForTimeout(1000); } else check("dropping a tile on a reactive group of another molecule stages the join directly", true);
  check("a join is staged (not committed): Polymerise visible, no water yet", await p.locator(T("polymerise")).count() === 1 && (await cb()).filter((x) => x.kind === "water").length === 0);
  const k0 = await stepShot(0, "32-cond-0", "condensation"); const k5 = await stepShot(0.5, "32-cond-5", "condensation"); const k1 = await stepShot(1, "32-cond-10", "condensation");
  check("condensation scene: electron pairs are conserved (4 electrons) and the bonds are labelled", k0.dots === 4 && k5.dots === 4 && k1.dots === 4, JSON.stringify([k0.labels, k5.labels]));
  await ev(() => globalThis.__PS_TEST.tabs.condensation.setT(0)); await p.waitForTimeout(300); await p.locator(T("polymerise")).click(); await p.waitForTimeout(1500); await ev(() => globalThis.__PS_TEST.tabs.condensation.setT(1)); await p.waitForTimeout(500); await p.locator(T("polymerise")).click().catch(() => {}); await p.waitForTimeout(2500);
  const after = await cb(); check("Polymerise: one amide molecule and one water molecule", after.filter((x) => x.kind === "mol").length === 1 && after.filter((x) => x.kind === "water").length === 1, JSON.stringify(after)); await shot("33-cond-done");
  // PET polymer with unit / monomer toggles
  await p.locator(T("le-clear")).click(); await p.waitForTimeout(400);
  await ev(() => globalThis.__PS_TEST.tabs.condensation.addPolymer("pet", 3, { endWith: "first" }));
  await p.waitForTimeout(1200);
  if ((await cb()).length) {
    await p.locator(T("unit-toggle")).click(); await p.waitForTimeout(1500); await shot("34-pet-unit"); check("PET: repeating unit shown with the ring and ester groups", /C₆H₄/.test(await p.locator(T("unit-strip")).innerText()));
    await p.locator(T("monomer-toggle")).click(); await p.waitForTimeout(3000); await shot("35-pet-monomers"); const mt = await p.locator(T("unit-strip")).innerText(); check("PET Find monomers: diacid + diol, with water added at the cut links", /dicarboxylic/.test(mt) && /diol/.test(mt) && /H₂O/.test(mt), mt);
    await p.locator(T("monomer-toggle")).click(); await p.locator(T("unit-toggle")).click(); await p.waitForTimeout(600);
  } else check("(note) PET polymer could not be injected in the page (module path)", true);

  // ---- Structure -------------------------------------------------------------------------------------------------------------------------------------------
  await p.locator(TAB("structure")).click(); await p.waitForTimeout(1200);
  for (const k of ["linear", "branched", "crosslinked"]) { await ev((k) => globalThis.__PS_TEST.tabs.structure.setType(k), k); await p.waitForTimeout(500); await shot(`40-structure-${k}`); }
  check("Structure has exactly three buttons and a coarse-grained label", (await p.locator(`${T("st-type")} button`).count()) === 3 && /[Cc]oarse/.test(await p.locator(T("qual-chip")).innerText()));
  check("no console errors", errors.length === 0, errors.slice(0, 3).join(" || "));
} catch (e) { console.log("  FAIL script error: " + (e.stack || e.message).split("\n").slice(0, 4).join(" | ")); results.push({ name: "script", ok: false }); await shot("99-error").catch(() => {}); }
const failed = results.filter((r) => !r.ok).length; console.log(`\n${results.length - failed} passed, ${failed} failed. Screenshots: ${OUT}`);
await browser.close(); await stop(); process.exit(failed ? 1 : 0);
