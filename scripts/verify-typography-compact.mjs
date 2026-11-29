// Headless-Chromium screenshots + checks for the readable-typography and compact-block-list work.
// Usage: node scripts/verify-typography-compact.mjs [--dist <prebuilt dist dir>] [--out <dir>] [--label before|after] [--legacy-google-fonts]
//   no --dist: builds the current source into a temp dir first.
//   --legacy-google-fonts: answers fonts.googleapis.com / fonts.gstatic.com from the local @fontsource files, so a BEFORE build
//   (which links Google Fonts in index.html) renders with its real fonts even though the sandbox has no internet.
// Everything Supabase is answered through page.route with an in-memory mock (same technique as verify-flexible-editor.mjs).
// Honest limits: mocked network, Chromium only, no real touch device; the screenshots are judged by eye.
import { chromium } from "/opt/node-tools/node_modules/playwright/index.mjs";
import fs from "node:fs";
import net from "node:net";
import { spawn } from "node:child_process";

const args = process.argv.slice(2);
const opt = (name, d = null) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : d; };
const cwd = new URL("..", import.meta.url).pathname;
const tmp = process.env.TMPDIR || "/tmp";
const label = opt("--label", "after");
const out = opt("--out", `${tmp}/typography-compact-shots`);
const legacyFonts = args.includes("--legacy-google-fonts");
fs.mkdirSync(out, { recursive: true });
const SB = "https://mock-elab.supabase.co";
const env = { ...process.env, VITE_SUPABASE_URL: SB, VITE_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_mock" };
let dist = opt("--dist");
if (!dist) {
  dist = `${tmp}/typography-compact-dist-${process.pid}`;
  await new Promise((res, rej) => spawn("npx", ["vite", "build", "--outDir", dist, "--emptyOutDir"], { cwd, env, stdio: "ignore" }).on("exit", (c) => (c === 0 ? res() : rej(new Error(`vite build failed (${c})`)))));
}
const free = () => new Promise((res, rej) => { const s = net.createServer(); s.listen(0, "127.0.0.1", () => { const { port } = s.address(); s.close(() => res(port)); }); s.on("error", rej); });
const port = await free();
const server = spawn("npx", ["vite", "preview", "--outDir", dist, "--port", String(port), "--strictPort", "--host", "127.0.0.1"], { cwd, stdio: "ignore" });
const base = `http://127.0.0.1:${port}`;
for (let i = 0; i < 120; i += 1) { try { if ((await fetch(base)).ok) break; } catch { /* not up */ } await new Promise((r) => setTimeout(r, 500)); }

let checks = 0; const bad = [];
const check = (c, m) => { checks += 1; if (!c) { bad.push(m); console.log("  FAIL", m); } else console.log("  ok  ", m); };

// ---- mock data ----------------------------------------------------------------------------------------
const svg = (text, c1, c2) => `data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient></defs><rect width="400" height="300" fill="url(#g)"/><text x="200" y="155" font-family="sans-serif" font-size="22" fill="white" text-anchor="middle">${text}</text></svg>`)}`;
const IMG = svg("Titration curve", "#1d3a6b", "#0a1330");
const P = (t) => `<p>${t}</p>`;
const CHEM = P("Sulfuric acid, H<sub>2</sub>SO<sub>4</sub>, ionises in water to give hydrogen ions and sulfate ions, SO<sub>4</sub><sup>2&minus;</sup>. One mole contains 6.02 &times; 10<sup>23</sup> particles (the Avogadro constant, L = 6.02 &times; 10<sup>23</sup> mol<sup>&minus;1</sup>). Iron(III) ions, Fe<sup>3+</sup>, are reduced by tin(II) ions: 2Fe<sup>3+</sup> + Sn<sup>2+</sup> &rarr; 2Fe<sup>2+</sup> + Sn<sup>4+</sup>.")
  + P("For the combustion of hydrogen, &Delta;H = &minus;286 kJ mol<sup>&minus;1</sup>. For the equilibrium aA + bB &rlhar; cC + dD the equilibrium constant is K<sub>c</sub> = [C]<sup>c</sup>[D]<sup>d</sup> / [A]<sup>a</sup>[B]<sup>b</sup>. For a weak acid, K<sub>a</sub> = [H<sup>+</sup>][A<sup>&minus;</sup>] / [HA], so pH = &minus;log<sub>10</sub>[H<sup>+</sup>]. Compare 0, O, 1 and l: 0.0100 mol dm<sup>&minus;3</sup>, 1.00 mol, 10 cm<sup>3</sup>, 25.0 &deg;C.")
  + "<ul><li>Amount of substance, n = m / M = 4.90 g / 98.1 g mol<sup>&minus;1</sup> = 0.0500 mol</li><li>Concentration, c = n / V = 0.0500 mol / 0.250 dm<sup>3</sup> = 0.200 mol dm<sup>&minus;3</sup></li></ul>";
const mkTable = () => ({ rows: [["Species", "Formula", "Charge", "M / g mol⁻¹"], ["Sulfate", "SO4", "2−", "96.06"], ["Iron(III)", "Fe", "3+", "55.85"], ["Hydroxide", "OH", "1−", "17.01"]], header: true });
const PAGE = (id, title, extra = {}) => ({ id, parent_topic: "S1.1", lesson_code: "S1.4.2", syllabus_codes: ["S1.4.2"], title, level: "SL/HL", status: "published", display_order: 1, display_order_sl: 1, display_order_hl: 1, updated_at: "2026-11-01T00:00:00Z", created_at: "2026-11-01T00:00:00Z", ...extra });
const blk = (id, page_id, position, block_type, content) => ({ id, page_id, position, block_type, visible: true, content: { audience: "both", ...content }, created_at: "2026-11-01T00:00:00Z" });
const STUDENT_BLOCKS = () => [
  blk("s1", "lesson-chem", 0, "rich_text", { title: "Amount of substance", titleColor: "#3654D6", html: CHEM }),
  blk("s2", "lesson-chem", 1, "key_idea", { text: "One mole of any substance contains \\(6.02 \\times 10^{23}\\) particles, so n = N / L and c = n / V with c in mol dm^-3." }),
  blk("s3", "lesson-chem", 2, "definition", { term: "Relative atomic mass, A_r", definition: "The weighted mean mass of an atom of an element relative to 1/12 of the mass of a carbon-12 atom (SO_4^{2-}, Fe^{3+}, H_2O)." }),
  blk("s4", "lesson-chem", 3, "common_mistake", { text: "Writing the sulfate ion as SO4 2- with no sub/superscripts, or forgetting that mol dm^-3 means moles per cubic decimetre, 1 dm^3 = 1000 cm^3." }),
  blk("s5", "lesson-chem", 4, "rich_text", { title: "Worked data", html: "<p>Charges and molar masses of some common ions.</p>" }),
];
const EDITOR_BLOCKS = () => [
  blk("e1", "lesson-edit", 0, "rich_text", { title: "Amount of substance", titleColor: "#3654D6", html: CHEM }),
  blk("e2", "lesson-edit", 1, "image", { url: IMG, alt: "Titration curve of a strong acid", caption: "Figure 1: pH against volume of NaOH added", alignment: "center", width: "large", wrap: "none" }),
  blk("e3", "lesson-edit", 2, "key_idea", { text: "One mole contains \\(6.02 \\times 10^{23}\\) particles." }),
  blk("e4", "lesson-edit", 3, "definition", { term: "Molar mass, M", definition: "The mass of one mole of a substance, in g mol^-1." }),
  blk("e5", "lesson-edit", 4, "simulation", { simulationId: "ideal-gas-simulation" }),
  blk("e6", "lesson-edit", 5, "rich_text", { html: P("A very long paragraph about equilibrium. ".repeat(40) + "END-OF-LONG-TEXT") }),
  blk("e7", "lesson-edit", 6, "common_mistake", { text: "Confusing concentration (mol dm^-3) with amount (mol)." }),
  blk("e8", "lesson-edit", 7, "real_life", { title: "Antacids", content: "Magnesium hydroxide, Mg(OH)_2, neutralises excess stomach acid, HCl." }),
  blk("e9", "lesson-edit", 8, "worked_example", { question: "Calculate the mass of 0.250 mol of H_2SO_4.", solution: "M = 98.1 g mol^-1; m = nM = 24.5 g" }),
  blk("e10", "lesson-edit", 9, "equation", { markup: "2H_2 + O_2 -> 2H_2O" }),
  blk("e11", "lesson-edit", 10, "video", { url: "https://example.com/v.mp4", caption: "Titration technique", alignment: "center", width: "large" }),
  blk("e12", "lesson-edit", 11, "reveal_think", { prompt: "Why is the sulfate ion written SO4^2-?", reveal: "It carries two negative charges." }),
  blk("e13", "lesson-edit", 12, "page_break", { label: "Part 2" }),
  blk("e14", "lesson-edit", 13, "rich_text", { title: "Summary", html: P("Moles, mass and concentration are linked by n = m/M and c = n/V.") }),
];
const QROW = (id, extra = {}) => ({ id, topic_code: "S1.4", topic_title: "Amount of substance", unit_title: "Structure 1", curriculum_section: "Structure 1", concept: "The mole", level: "SL", paper: "Paper 1A", question_type: "MCQ", difficulty: "Medium", marks: 1, command_terms: ["Calculate"], question_content: "What is the amount, in mol, of H2SO4 in 250 cm3 of 0.200 mol dm-3 solution? The sulfate ion SO4 2- carries a charge of 2- and the relative formula mass is 98.1.", visual_data: null, parts: null, options: [{ id: "A", text: "0.0500" }, { id: "B", text: "0.200" }, { id: "C", text: "0.800" }, { id: "D", text: "5.00" }], tags: [], estimated_minutes: 1, data_booklet_required: false, calculator_required: true, source: "e-lab", syllabus_version: "2025", status: "published", updated_at: "2026-11-02T00:00:00Z", created_at: "2026-11-01T00:00:00Z", ...extra });
const profileFor = (role) => ({ id: "00000000-0000-0000-0000-000000000001", email: "ada@example.com", full_name: "Ada Test", role, status: "active", level: "HL", curriculum: "IB Diploma Programme", school: null, country: null });
const sessionFor = (role) => ({ access_token: "mock-access", refresh_token: "mock-refresh", token_type: "bearer", expires_in: 36000, expires_at: Math.floor(Date.now() / 1000) + 36000, user: { id: profileFor(role).id, aud: "authenticated", email: "ada@example.com", role: "authenticated", identities: [{ id: "i" }], user_metadata: {}, app_metadata: {}, created_at: "2026-01-01T00:00:00Z" } });
const newDb = () => ({
  learn_pages: [PAGE("lesson-chem", "Amount of substance"), PAGE("lesson-edit", "Amount of substance (editor)", { status: "draft", display_order: 2, display_order_sl: 2, display_order_hl: 2 })],
  learn_blocks: [...STUDENT_BLOCKS(), ...EDITOR_BLOCKS()],
  questions: [QROW("Q-S1.4-001"), QROW("Q-S1.4-002", { question_content: "Calculate the equilibrium constant, Kc, for N2 + 3H2 <-> 2NH3 when [NH3] = 0.20 mol dm-3.", difficulty: "Hard", question_type: "Short answer", marks: 3 }), QROW("Q-S1.4-003", { difficulty: "Easy" })],
  writes: [], seq: 0,
});
async function installMock(page, role, db) {
  await page.route(`${SB}/**`, async (route) => {
    const req = route.request(); const url = new URL(req.url()); const m = req.method();
    const h = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*", "access-control-expose-headers": "content-range", "content-range": "0-9/3" };
    const json = (b, status = 200) => route.fulfill({ status, contentType: "application/json", headers: h, body: JSON.stringify(b) });
    if (m === "OPTIONS") return route.fulfill({ status: 204, headers: h });
    const single = /pgrst\.object/.test(req.headers().accept ?? "");
    const wrap = (rows) => (single ? (rows[0] ? json(rows[0]) : json({ message: "no rows", code: "PGRST116" }, 406)) : json(rows));
    const path = url.pathname;
    if (path.startsWith("/auth/v1/user")) return json(sessionFor(role).user);
    if (path.startsWith("/auth/v1/")) return json(sessionFor(role));
    if (path.startsWith("/rest/v1/rpc/")) return json([]);
    const mt = path.match(/^\/rest\/v1\/([a-z_]+)$/);
    if (!mt) return json([]);
    const table = mt[1];
    if (table === "profiles") return wrap([profileFor(role)]);
    const filters = [...url.searchParams.entries()].filter(([, v]) => v.startsWith("eq.")).map(([k, v]) => [k, v.slice(3)]);
    const match = (r) => filters.every(([k, v]) => String(r[k]) === v);
    if (table === "learn_pages") return wrap(db.learn_pages.filter(match));
    if (table === "learn_blocks") {
      if (m === "GET") return wrap(db.learn_blocks.filter(match).sort((a, b) => a.position - b.position));
      const body = req.postDataJSON?.();
      if (m === "PATCH") { const hit = db.learn_blocks.filter(match); hit.forEach((r) => Object.assign(r, body)); db.writes.push({ method: "PATCH", id: filters.find(([k]) => k === "id")?.[1], body }); return wrap(hit); }
      if (m === "POST") { const list = (Array.isArray(body) ? body : [body]).map((b) => ({ id: `nb-${++db.seq}`, visible: true, created_at: "2026-11-15T00:00:00Z", ...b })); db.learn_blocks.push(...list); db.writes.push({ method: "POST", body }); return wrap(list); }
      if (m === "DELETE") { const ids = db.learn_blocks.filter(match).map((r) => r.id); db.learn_blocks = db.learn_blocks.filter((r) => !match(r)); db.writes.push({ method: "DELETE", id: ids[0] }); return json([]); }
    }
    if (table === "questions" && m === "GET") return wrap(db.questions.filter(match));
    return json([]);
  });
}

// Real Plex / Space Grotesk files for a BEFORE build that still links Google Fonts (no internet in the sandbox).
async function installLegacyGoogleFonts(ctx) {
  const dir = `${cwd}node_modules/@fontsource`;
  const faces = [["Space Grotesk", "space-grotesk", [400, 500, 600, 700], "normal"], ["IBM Plex Sans", "ibm-plex-sans", [400, 500, 600, 700], "normal"], ["IBM Plex Sans", "ibm-plex-sans", [400], "italic"], ["IBM Plex Mono", "ibm-plex-mono", [400, 500, 600], "normal"]];
  const css = faces.flatMap(([fam, pkg, ws, st]) => ws.map((w) => `@font-face{font-family:'${fam}';font-style:${st};font-weight:${w};font-display:swap;src:url(https://fonts.gstatic.com/${pkg}-${w}-${st}.woff2) format('woff2');}`)).join("\n");
  await ctx.route("https://fonts.googleapis.com/**", (r) => r.fulfill({ status: 200, contentType: "text/css", body: css }));
  await ctx.route("https://fonts.gstatic.com/**", (r) => {
    const m = r.request().url().match(/gstatic\.com\/([a-z-]+)-(\d+)-(normal|italic)\.woff2/);
    const f = m && `${dir}/${m[1]}/files/${m[1]}-latin-${m[2]}-${m[3]}.woff2`;
    return f && fs.existsSync(f) ? r.fulfill({ status: 200, contentType: "font/woff2", headers: { "access-control-allow-origin": "*" }, body: fs.readFileSync(f) }) : r.abort();
  });
}

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome", args: ["--no-sandbox"] });

export async function session(role, { w, h, theme, name }, fn, db = newDb()) {
  const tag = `${label}-${name}-${theme}-${w}x${h}`;
  if (process.env.VT_ONLY && !tag.includes(process.env.VT_ONLY)) return;
  const ctx = await browser.newContext({ viewport: { width: w, height: h } });
  await ctx.addInitScript(([t, sess]) => { try { localStorage.setItem("e-lab:theme", t); localStorage.setItem("sb-mock-elab-auth-token", JSON.stringify(sess)); } catch { /* ignore */ } }, [theme, sessionFor(role)]);
  if (legacyFonts) await installLegacyGoogleFonts(ctx);
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
  page.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) errors.push(`console: ${m.text()}`); });
  await installMock(page, role, db);
  console.log(`\n== ${tag} ==`);
  const shot = async (n, opts = {}) => { await page.screenshot({ path: `${out}/${tag}-${n}.png`, fullPage: false, ...opts }); };
  try { await fn({ page, tag, shot, db, w, h, theme }); } catch (e) { check(false, `${tag}: scenario threw ${e.message.split("\n").slice(0, 3).join(" / ")}`); }
  check(errors.length === 0, `${tag}: no console/page errors ${errors.slice(0, 3).join(" | ")}`);
  await ctx.close();
}
const goto = async (page, path, theme) => { await page.goto(`${base}${path}`); await page.evaluate((t) => document.documentElement.classList.toggle("dark", t === "dark"), theme); await page.evaluate(() => document.fonts.ready); };
const fontOf = (page, sel) => page.$eval(sel, (e) => getComputedStyle(e).fontFamily.split(",")[0].replace(/["']/g, "").trim());

try {
  for (const theme of ["light", "dark"]) {
    // ---- student lesson with chemistry text ----
    await session("student", { w: 1366, h: 900, theme, name: "student-lesson" }, async ({ page, shot }) => {
      await goto(page, "/student/learn/lesson-chem", theme);
      await page.waitForSelector("h1"); await page.waitForTimeout(500);
      await page.evaluate(() => document.fonts.ready);
      await shot("lesson");
      const f = await page.evaluate(() => { const p = document.querySelector("main p, p"); return p ? getComputedStyle(p).fontFamily : ""; });
      console.log("   body paragraph font:", f);
    });
    // ---- admin: lesson editor list, rich text editing, 12+ blocks ----
    for (const [w, h] of [[1366, 768], [1920, 1080]]) {
      await session("admin", { w, h, theme, name: "lesson-editor" }, async ({ page, shot }) => {
        await goto(page, "/admin/learn-content/lesson-edit", theme);
        await page.waitForSelector('[data-plain-block="e1"]'); await page.waitForTimeout(400);
        await shot("list");
        const vis = await page.$$eval("[data-plain-block]", (els) => { const bar = document.querySelector('[data-testid="action-bar"]'); const limit = bar ? bar.getBoundingClientRect().top : window.innerHeight; return els.filter((e) => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= limit + 1; }).length; });
        console.log(`   rows fully visible without scrolling at ${w}x${h}: ${vis}`);
        if (label === "after") check(vis >= 10, `${label}-lesson-editor-${theme}-${w}x${h}: >= 10 block rows visible without scrolling (${vis})`);
      });
    }
    // ---- compact editor states: details open, expand all, real mouse drag (HTML5) and touch drag (CDP touch -> pointer events) ----
    if (label === "after") await session("admin", { w: 1366, h: 768, theme, name: "lesson-editor-states" }, async ({ page, shot }) => {
      const order = () => page.$$eval("[data-plain-block]", (els) => els.map((e) => e.dataset.plainBlock));
      const T = `after-lesson-editor-states-${theme}`;
      await goto(page, "/admin/learn-content/lesson-edit", theme);
      await page.waitForSelector('[data-plain-block="e1"]'); await page.waitForTimeout(300);
      // row heights are identical for every block in Chromium (real layout)
      const hs = await page.$$eval("[data-compact-row-main]", (els) => els.map((e) => Math.round(e.getBoundingClientRect().height)));
      check(new Set(hs).size === 1 && hs[0] >= 38 && hs[0] <= 44, `${T}: all ${hs.length} rows have the same height (${[...new Set(hs)]}px)`);
      const lis = await page.$$eval("[data-plain-block]", (els) => els.map((e) => Math.round(e.getBoundingClientRect().height)));
      check(new Set(lis).size === 1, `${T}: whole row boxes identical (${[...new Set(lis)]}px) even for the 1500-char paragraph and the image`);
      // details strip: compact, then open, then closed again
      const stripH = await page.$eval('[data-testid="lesson-details"]', (e) => Math.round(e.getBoundingClientRect().height));
      check(stripH <= 60, `${T}: lesson details collapse to a slim strip (${stripH}px)`);
      await page.click('[data-testid="edit-details"]'); await page.waitForTimeout(150);
      await shot("details-open");
      const openH = await page.$eval('[data-testid="lesson-details"]', (e) => Math.round(e.getBoundingClientRect().height));
      check(openH > stripH && openH < 420, `${T}: Edit details opens the fields (${openH}px) and they are not bigger than a screen`);
      await page.click('[data-testid="edit-details"]'); await page.waitForTimeout(100);
      check(await page.$eval('[data-testid="lesson-details"]', (e) => Math.round(e.getBoundingClientRect().height)) === stripH, `${T}: second click returns to the compact strip`);
      // eye: one row, then expand all / collapse all
      await page.locator('[data-plain-block="e2"]').getByRole("button", { name: "Preview", exact: true }).click(); await page.waitForTimeout(150);
      const img = await page.$eval('[data-plain-block="e2"] [data-testid="row-preview-image"]', (e) => { const r = e.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height), ok: e.complete && e.naturalWidth > 0 }; });
      check(img.ok && img.h >= 150, `${T}: eye shows the image big inside its row (${img.w}x${img.h})`);
      await page.locator('[data-plain-block="e1"]').getByRole("button", { name: "Preview", exact: true }).click(); await page.waitForTimeout(150);
      await shot("eye-open");
      await page.locator('[data-plain-block="e1"]').getByRole("button", { name: "Hide preview", exact: true }).click();
      await page.locator('[data-plain-block="e2"]').getByRole("button", { name: "Hide preview", exact: true }).click();
      await page.click('[data-testid="expand-all"]'); await page.waitForTimeout(300);
      check(await page.locator('[data-testid="row-preview"]').count() === 14, `${T}: Expand all opens all 14 previews`);
      await shot("expand-all");
      await page.click('[data-testid="expand-all"]'); await page.waitForTimeout(150);
      check(await page.locator('[data-testid="row-preview"]').count() === 0, `${T}: second click returns to all collapsed`);
      // real mouse drag: grip of e1 -> below e4
      const grip = await page.locator('[data-plain-block="e1"] [data-drag-handle]').boundingBox();
      const target = await page.locator('[data-plain-block="e4"]').boundingBox();
      await page.mouse.move(grip.x + grip.width / 2, grip.y + grip.height / 2); await page.mouse.down();
      await page.mouse.move(grip.x + 20, grip.y + 30, { steps: 4 });
      await page.mouse.move(target.x + 200, target.y + target.height * 0.8, { steps: 8 });
      await page.waitForTimeout(150);
      check(await page.locator('[data-drop="after"]').count() === 1, `${T}: a drop line shows under the row while dragging with the mouse`);
      await shot("dragging");
      await page.mouse.up(); await page.waitForTimeout(300);
      check((await order()).slice(0, 4).join() === "e2,e3,e4,e1", `${T}: mouse drag & drop reordered the rows (${(await order()).slice(0, 5)})`);
      // touch drag through CDP (real touch events -> pointer events with pointerType touch)
      const cdp = await page.context().newCDPSession(page);
      const g2 = await page.locator('[data-plain-block="e5"] [data-drag-handle]').boundingBox();
      const t2 = await page.locator('[data-plain-block="e2"]').boundingBox();
      const pt = (x, y) => [{ x: Math.round(x), y: Math.round(y) }];
      await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: pt(g2.x + 8, g2.y + g2.height / 2) });
      for (let i = 1; i <= 8; i += 1) await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: pt(g2.x + 8 + i * 10, g2.y + g2.height / 2 + (t2.y + 5 - g2.y - g2.height / 2) * (i / 8)) });
      await page.waitForTimeout(120);
      check(await page.locator('[data-drop="before"]').count() === 1, `${T}: a drop line shows while dragging by touch`);
      await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }); await page.waitForTimeout(300);
      check((await order()).slice(0, 2).join() === "e5,e2", `${T}: touch drag & drop moved e5 above e2 (${(await order()).slice(0, 4)})`);
      await page.waitForTimeout(600);
      check(await page.$eval('[data-testid="action-bar"]', (e) => { const r = e.getBoundingClientRect(); return r.bottom <= window.innerHeight + 1 && r.height < 70; }), `${T}: sticky action bar stays at the bottom`);
    });
    await session("admin", { w: 1366, h: 900, theme, name: "rich-text-editing" }, async ({ page, shot }) => {
      await goto(page, "/admin/learn-content/lesson-edit", theme);
      await page.waitForSelector('[data-plain-block="e1"]');
      await page.locator('[data-plain-block="e1"]').getByRole("button", { name: "Edit", exact: true }).first().click();
      await page.waitForSelector('[data-plain-block="e1"] [contenteditable]'); await page.waitForTimeout(400);
      await page.evaluate(() => document.querySelector('[data-plain-block="e1"]').scrollIntoView({ block: "start" })); await page.waitForTimeout(200);
      await shot("richtext");
      console.log("   contenteditable font:", await fontOf(page, '[data-plain-block="e1"] [contenteditable]'));
    });
    // ---- question bank ----
    await session("admin", { w: 1366, h: 820, theme, name: "question-bank" }, async ({ page, shot }) => {
      await goto(page, "/admin/question-bank", theme);
      await page.waitForSelector("h1"); await page.waitForTimeout(700);
      await shot("list");
    });
    if (theme === "light") await session("admin", { w: 1366, h: 900, theme, name: "question-editor" }, async ({ page, shot }) => {
      await goto(page, "/admin/question-bank/Q-S1.4-001", theme);
      await page.waitForSelector("textarea"); await page.waitForTimeout(700);
      await shot("editor");
      console.log("   textarea font:", await fontOf(page, "textarea"));
    });
  }
} finally {
  await browser.close(); server.kill();
}
console.log(`\n${checks - bad.length}/${checks} checks passed. Screenshots: ${out}`);
process.exit(bad.length ? 1 : 0);
