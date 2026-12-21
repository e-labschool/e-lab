#!/usr/bin/env node
// Headless-Chromium verification of the Voltaic, Electrolytic and Fuel-cell simulations (builds to a temp dir, serves it with vite preview).
// Usage: node scripts/verify-electrochem.mjs [outDir]   Screenshots go to outDir (default /tmp/electrochem-verify) so they can be LOOKED at.
// Honest limits: software rendering; no real touch hardware, Safari, Firefox or screen reader.  Simulation time is stepped with globalThis.__EC_DT.
import { chromium } from "/opt/node-tools/node_modules/playwright/index.mjs";
import { spawn, execFileSync } from "node:child_process";
import net from "node:net"; import fs from "node:fs"; import os from "node:os"; import path from "node:path";

const out = process.argv[2] || "/tmp/electrochem-verify"; fs.mkdirSync(out, { recursive: true });
const exe = process.env.CHROMIUM || ["/opt/pw-browsers/chromium-1243/chrome-linux64/chrome", "/opt/pw-browsers/chromium-1194/chrome-linux/chrome"].find((p) => fs.existsSync(p));
const dist = fs.mkdtempSync(path.join(os.tmpdir(), "electrochem-dist-"));
const freePort = () => new Promise((res) => { const s = net.createServer().listen(0, () => { const p = s.address().port; s.close(() => res(p)); }); });
const problems = []; const check = (ok, msg) => { if (!ok) problems.push(msg); console.log(`${ok ? "  ok  " : "  FAIL"} ${msg}`); };
execFileSync("npx", ["vite", "build", "--outDir", dist, "--emptyOutDir"], { stdio: "ignore" });
const port = await freePort(); const srv = spawn("npx", ["vite", "preview", "--outDir", dist, "--port", String(port), "--strictPort", "--host", "127.0.0.1"], { stdio: "ignore" });
const base = `http://127.0.0.1:${port}`;
for (let i = 0; i < 60; i += 1) { try { if ((await fetch(base)).ok) break; } catch { /* waiting */ } await new Promise((r) => setTimeout(r, 500)); }
const browser = await chromium.launch({ executablePath: exe, args: ["--no-sandbox"] }); const errors = [];
async function open(id, w, h, theme = "light", reduced = false) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, colorScheme: theme, reducedMotion: reduced ? "reduce" : "no-preference" }); const p = await ctx.newPage();
  p.on("pageerror", (e) => errors.push(`${id}: ${e.message}`)); p.on("console", (m) => { if (m.type() === "error" && !/Supabase|Failed to load resource|net::|WebGL|ERR_TUNNEL/.test(m.text())) errors.push(`${id}: ${m.text().slice(0, 160)}`); });
  await p.addInitScript((t) => { localStorage.setItem("e-lab:theme", t); globalThis.__EC_DT = 0.5; }, theme);
  await p.goto(`${base}/simulation/${id}`); await p.waitForSelector(`[data-testid="${id}"]`, { timeout: 30000 }); await p.waitForTimeout(700); return { ctx, p };
}
const T = (id) => `[data-testid="${id}"]`;
const shot = (p, name) => p.screenshot({ path: path.join(out, `${name}.png`) });
const fits = async (p, label) => { const r = await p.evaluate(() => { const root = document.querySelector(".ec-root").getBoundingClientRect(); const d = document.documentElement; return { over: d.scrollWidth - innerWidth, bottom: root.bottom - innerHeight, tiny: [...document.querySelectorAll(".ec-root button:not(.sim-toolbar-btn)")].filter((b) => { const r = b.getBoundingClientRect(); return r.width && (r.height < 36 || r.width < 36); }).map((b) => `${b.getAttribute("data-testid") || b.getAttribute("aria-label") || b.textContent.slice(0, 14)} ${Math.round(b.getBoundingClientRect().width)}x${Math.round(b.getBoundingClientRect().height)}`) }; }); check(r.over <= 1, `${label}: no horizontal overflow`); check(r.bottom <= 2, `${label}: simulation fits the screen height (${Math.round(r.bottom)})`); check(r.tiny.length === 0, `${label}: every button is at least 36 px ${r.tiny.slice(0, 4).join(", ")}`); };

// VOLTAIC
{ const { ctx, p } = await open("voltaic-cell", 1366, 768); await fits(p, "voltaic 1366x768");
  check((await p.textContent(T("ecell")))?.includes("+1.10"), "Zn|Cu shows +1.10 V");
  check((await p.textContent(T("gibbs-dg")))?.includes("212"), "Gibbs strip: ΔG⦵ = −212 kJ mol⁻¹ for Zn|Cu"); check((await p.textContent(T("verdict")))?.includes("Spontaneous"), "Gibbs strip: verdict Spontaneous");
  { const diag = await p.locator(T("stage-salt")).boundingBox(); const strip = await p.locator(T("gibbs")).boundingBox(); check(diag.height > strip.height * 3.5, `the cell drawing keeps the space (diagram ${Math.round(diag.height)} px, strip ${Math.round(strip.height)} px)`); }
  await p.click(T("reverse-toggle")); check((await p.textContent(T("verdict")))?.includes("Not spontaneous"), "reverse reaction: verdict Not spontaneous"); check((await p.textContent(T("gibbs-dg")))?.includes("+212"), "reverse reaction: ΔG⦵ = +212 kJ mol⁻¹"); await shot(p, "voltaic-gibbs-reverse"); await p.click(T("reverse-toggle"));
  await p.click(T("connect")); await p.waitForTimeout(500); check((await p.locator(T("electrons")).count()) >= 1, "closing the circuit shows electrons"); await shot(p, "voltaic-primary-daniell");
  await p.click(T("load-lamp")).catch(() => {}); await p.evaluate(() => globalThis.__EC_VOLTAIC.dispatch({ type: "patch", patch: { load: "lamp", closed: true, extent: 1 } })); await p.waitForTimeout(300); check((await p.getAttribute(T("gibbs"), "data-verdict")) === "equilibrium", "run flat: the cell reaches equilibrium (E = 0, ΔG = 0)"); await shot(p, "voltaic-gibbs-flat"); await p.evaluate(() => globalThis.__EC_VOLTAIC.dispatch({ type: "patch", patch: { extent: 0, closed: false } }));
  await p.click(T("chip-rAg")); await p.waitForTimeout(300); check((await p.textContent(T("ecell")))?.includes("+1.56"), "Zn|Ag shows +1.56 V (0.80 + 0.76)");
  await p.click(T("nernst-toggle")); check((await p.locator(T("nernst-line")).count()) === 1, "A Level concentration extension shows the Nernst line");
  for (const id of ["zinc-carbon", "alkaline", "silver-oxide", "lithium"]) { await p.click(T(`chip-${id}`)); await p.click(T("connect")); await p.waitForTimeout(300); await shot(p, `voltaic-primary-${id}`); check((await p.locator(T("stage-single")).count()) === 1, `primary ${id} draws the single-cell stage`); }
  await p.click(T("try-recharge")); check((await p.locator(T("recharge-note")).count()) === 1, "'Try to recharge' warns that a primary cell cannot be recharged");
  await p.click(T("tab-secondary"));
  for (const id of ["lead-acid", "li-ion", "ni-cd", "ni-mh"]) { await p.click(T(`chip-${id}`)); await p.click(T("connect")); await p.waitForTimeout(300); await shot(p, `voltaic-secondary-${id}-discharge`); await p.click(T("cellmode-charge")); await p.click(T("connect")); await p.waitForTimeout(300); await shot(p, `voltaic-secondary-${id}-charge`);
    check((await p.locator(T("charger")).count()) === 1, `${id}: charge mode shows the charger`); check((await p.textContent(T("eq-neg")))?.toLowerCase().includes("cathode"), `${id}: while charging the negative electrode is labelled cathode`); await p.click(T("cellmode-discharge")); }
  await ctx.close(); }
{ const { ctx, p } = await open("voltaic-cell", 390, 844, "light", true); await fits(p, "voltaic 390 wide reduced motion"); await shot(p, "voltaic-phone"); await ctx.close(); }
{ const { ctx, p } = await open("voltaic-cell", 1366, 768, "dark"); await p.click(T("connect")); await p.waitForTimeout(400); await shot(p, "voltaic-dark"); await ctx.close(); }
// Learn mode walk-through
{ const { ctx, p } = await open("voltaic-cell", 1366, 768); await p.click(T("ec-mode-learn")); for (let i = 0; i < 7; i += 1) await p.click(T("learn-next")).catch(() => {}); await p.waitForTimeout(300); check((await p.locator(T("calc")).count()) === 1, "Learn: stepping to the end reveals the E⦵ calculation"); await shot(p, "voltaic-learn-end"); await ctx.close(); }
// STANDARD HYDROGEN ELECTRODE tab
{ const { ctx, p } = await open("voltaic-cell", 1366, 768); await p.click(T("tab-she")); await p.waitForTimeout(500); await fits(p, "SHE tab 1366x768");
  check((await p.locator(T("stage-she")).count()) === 1, "third tab shows the hydrogen-electrode stage");
  check((await p.textContent(T("meter-value")))?.includes("−0.76"), "Zn against the SHE reads −0.76 V");
  check((await p.locator(T("bubbles")).count()) >= 1, "H₂ bubbles over the platinum");
  await shot(p, "she-zinc"); await p.click(T("ser-Cu")); await p.waitForTimeout(400); check((await p.textContent(T("meter-value")))?.includes("+0.34"), "Cu against the SHE reads +0.34 V");
  check((await p.textContent(T("eq-anode")))?.includes("H₂(g) → 2H⁺"), "for Cu the SHE is the anode (H₂ oxidised)"); await shot(p, "she-copper");
  await p.click(T("ser-Al")); await p.waitForTimeout(300); check((await p.textContent(T("eq-overall")))?.includes("2Al(s) + 6H⁺"), "Al overall equation is balanced"); await shot(p, "she-aluminium");
  await p.click(T("ec-mode-learn")); for (let i = 0; i < 8; i += 1) await p.click(T("learn-next")).catch(() => {}); await p.waitForTimeout(300); check((await p.locator(T("calc")).count()) === 1, "SHE Learn walk-through reaches the E⦵ reading");
  await ctx.close(); }
{ const { ctx, p } = await open("voltaic-cell", 390, 844, "light", true); await p.click(T("tab-she")); await p.waitForTimeout(400); await fits(p, "SHE tab 390 wide"); await shot(p, "she-phone"); await ctx.close(); }
// ELECTROLYTIC
{ const { ctx, p } = await open("electrolytic-cell", 1366, 768); await fits(p, "electrolytic 1366x768");
  await p.click(T("switch")); await p.waitForTimeout(600); check((await p.locator(T("bubbles")).count()) >= 1, "switching on makes bubbles (aqueous NaCl)"); check((await p.textContent(T("eq-anode")))?.includes("Cl₂"), "concentrated NaCl: Cl₂ at the anode");
  await p.evaluate(() => globalThis.__EC_ELECTROLYTIC.dispatch({ type: "patch", patch: { conc: 0.1 } })); await p.waitForTimeout(300); check((await p.textContent(T("eq-anode")))?.includes("O₂"), "dilute NaCl: O₂ at the anode");
  for (const id of ["molten-nacl", "molten-pbbr2", "molten-al2o3", "aq-ki", "aq-cuso4", "aq-agno3", "aq-h2so4"]) { await p.click(T(`chip-${id}`)); await p.click(T("switch")); await p.evaluate(() => globalThis.__EC_ELECTROLYTIC.dispatch({ type: "patch", patch: { t: 1800, charge: 3600 } })); await p.waitForTimeout(400); await shot(p, `electrolytic-${id}`); }
  await p.click(T("chip-aq-cuso4")); await p.click(T("electrodes-active")); await p.waitForTimeout(300); check((await p.textContent(T("eq-anode")))?.includes("Cu(s) →"), "CuSO₄ with copper electrodes: the anode dissolves");
  await p.click(T("chip-copper-refining")); await p.click(T("switch")); await p.evaluate(() => globalThis.__EC_ELECTROLYTIC.dispatch({ type: "patch", patch: { t: 3600, charge: 7200 } })); await p.waitForTimeout(400); await shot(p, "electrolytic-refining");
  await p.click(T("chip-silver-plating")); await p.click(T("switch")); await p.evaluate(() => globalThis.__EC_ELECTROLYTIC.dispatch({ type: "patch", patch: { t: 1200, charge: 2400 } })); await p.waitForTimeout(400); await shot(p, "electrolytic-plating");
  await ctx.close(); }
{ const { ctx, p } = await open("electrolytic-cell", 390, 844, "light", true); await fits(p, "electrolytic 390 wide"); await shot(p, "electrolytic-phone"); await ctx.close(); }
// FUEL CELL
{ const { ctx, p } = await open("fuel-cell", 1366, 768); await fits(p, "fuel cell 1366x768");
  check((await p.getAttribute(T("fuel-cell"), "data-lit")) === "1", "lamp is lit with fuel and oxygen"); check((await p.textContent(T("ecell")))?.includes("1.23"), "H₂/O₂ shows 1.23 V (from ΔG⦵)");
  await p.click(T("cut-o2")); await p.waitForTimeout(300); check((await p.getAttribute(T("fuel-cell"), "data-lit")) === "0", "cutting the oxygen puts the lamp out"); await shot(p, "fuel-no-oxygen"); await p.click(T("cut-o2"));
  for (const id of ["h2-alk", "methanol", "sofc"]) { await p.click(T(`chip-${id}`)); await p.waitForTimeout(300); await shot(p, `fuel-${id}`); }
  await p.click(T("chip-methanol")); check((await p.textContent(T("ecell")))?.includes("1.21"), "methanol shows 1.21 V"); await ctx.close(); }
{ const { ctx, p } = await open("fuel-cell", 390, 844, "light", true); await fits(p, "fuel cell 390 wide"); await ctx.close(); }
// REDOX BASICS
{ const { ctx, p } = await open("redox-basics", 1366, 768); await fits(p, "redox basics 1366x768");
  check((await p.locator(T("os-Cu")).count()) >= 2, "oxidation-state badges on the copper atoms"); check((await p.textContent(T("e-count")))?.includes("lost 2 = gained 2"), "CuO + H₂: electrons lost 2 = gained 2");
  check((await p.locator(T("sums")).textContent())?.includes("CuO"), "the 'check the numbers' list shows the sums"); await shot(p, "redox-states");
  await p.click(T("chip-mno4-fe2")); await p.waitForTimeout(300); check((await p.textContent(T("e-count")))?.includes("lost 5 = gained 5"), "MnO₄⁻ + Fe²⁺: 5 electrons"); await shot(p, "redox-states-mno4");
  await p.click(T("ec-mode-learn")); for (let i = 0; i < 6; i += 1) await p.click(T("learn-next")).catch(() => {}); await p.waitForTimeout(300); check((await p.locator(T("who-ox")).count()) >= 1, "Learn walk-through reaches 'who does what'");
  await p.click(T("ec-mode-explore")); await p.click(T("tab-balance")); await p.waitForTimeout(400); await shot(p, "redox-balance-start");
  check((await p.locator(T("rb-step-oxygen")).count()) === 1, "balancer shows the O step"); await p.click(T("rb-check")); check((await p.locator(T("rb-feedback")).textContent())?.includes("Not quite"), "a wrong answer gets a hint (not just 'wrong')");
  for (let i = 0; i < 3; i += 1) { await p.click(T("rb-show")); await p.click(T("rb-check")); await p.waitForTimeout(150); }
  check((await p.textContent(T("rb-done")))?.includes("balanced"), "MnO₄⁻ half-equation finishes balanced"); check((await p.textContent(T("rb-eq")))?.includes("8H⁺"), "final half-equation contains 8H⁺"); check((await p.textContent(T("rb-overall")))?.includes("5Fe³⁺"), "combined with Fe²⁺: 5Fe³⁺ in the overall equation"); await shot(p, "redox-balance-done");
  await p.click(T("chip-mno4-mno2")); await p.waitForTimeout(300); for (let i = 0; i < 5; i += 1) { if (await p.locator(T("rb-show")).count()) { await p.click(T("rb-show")); await p.click(T("rb-check")); await p.waitForTimeout(120); } } check((await p.textContent(T("rb-eq")))?.includes("4OH⁻"), "alkaline MnO₄⁻ → MnO₂ ends with 4OH⁻"); await shot(p, "redox-balance-alkaline");
  await ctx.close(); }
{ const { ctx, p } = await open("redox-basics", 390, 844, "light", true); await fits(p, "redox basics 390 wide"); await p.click(T("tab-balance")); await p.waitForTimeout(300); await fits(p, "redox basics balance tab 390 wide"); await ctx.close(); }
// DISPLACEMENT LAB
{ const { ctx, p } = await open("displacement-lab", 1366, 768); await fits(p, "displacement lab 1366x768"); await shot(p, "displacement-start");
  await p.click(T("drop-all")); await p.waitForTimeout(1800); await shot(p, "displacement-mg");
  check((await p.getAttribute(T("tube-6"), "data-xi")) === "1.00", "Mg in CuSO₄ runs to completion"); check((await p.textContent(T("eq-all")))?.includes("Mg(s) + Cu²⁺(aq) → Mg²⁺(aq) + Cu(s)"), "Mg + Cu²⁺ equation shown");
  check((await p.textContent(T("why-e")))?.includes("+2.71"), "why card: +2.71 V"); check((await p.locator(`${T("tube-6")} rect[fill="#c4713d"]`).count()) >= 1, "red-brown copper deposit drawn");
  await p.click(T("chip-Zn")); await p.click(T("drop-all")); await p.waitForTimeout(1500); await p.click(T("pick-0")); await p.waitForTimeout(300); check((await p.locator(T("no-reaction")).count()) === 1, "Zn in MgSO₄: no reaction");
  await p.click(T("chip-Cu")); await p.click(T("drop-all")); await p.waitForTimeout(1200); check((await p.textContent(T("series")))?.includes("Mg > Zn > Cu"), `series from tests: ${await p.textContent(T("series"))}`); await shot(p, "displacement-series");
  await p.click(T("tab-acid")); await p.click(T("acid-on")); await p.waitForTimeout(800); check((await p.locator(`${T("tube-0")} ${T("bubbles")}`).count()) === 1 && (await p.locator(`${T("tube-6")} ${T("bubbles")}`).count()) === 0, "acid: Mg bubbles, Cu does not"); await p.click(T("pop")); check((await p.locator(T("pop-note")).count()) === 1, "hydrogen pop test");
  await p.click(T("pick-6")); check((await p.locator(T("acid-none")).count()) === 1, "Cu with acid: no reaction"); await shot(p, "displacement-acid");
  await p.click(T("ec-mode-learn")); for (let i = 0; i < 4; i += 1) await p.click(T("learn-next")).catch(() => {}); await p.waitForTimeout(300); await ctx.close(); }
{ const { ctx, p } = await open("displacement-lab", 390, 844, "light", true); await fits(p, "displacement lab 390 wide"); await ctx.close(); }
check(errors.length === 0, `no console or page errors ${errors.slice(0, 3).join(" | ")}`);
await browser.close(); srv.kill(); fs.rmSync(dist, { recursive: true, force: true });
console.log(problems.length ? `\n${problems.length} PROBLEM(S)` : "\nAll electrochemistry browser checks passed"); process.exit(problems.length ? 1 : 0);
