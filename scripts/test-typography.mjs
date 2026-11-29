#!/usr/bin/env node
// Static checks for the readable-typography work (docs/TYPOGRAPHY.md): tokens in ONE place, fonts self-hosted, no Google Fonts,
// font-display: swap, bundle budget, sub/sup + reading rules present, no hardcoded families left in app code (simulation engines excepted).
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const root = new URL("..", import.meta.url).pathname;
const read = (p) => fs.readFileSync(path.join(root, p), "utf8");
let n = 0;
const t = (name, fn) => { try { fn(); n += 1; console.log(`  ok   ${name}`); } catch (e) { console.log(`  FAIL ${name}\n       ${e.message.split("\n").slice(0, 6).join("\n       ")}`); process.exitCode = 1; } };
const css = read("src/styles/typography.css");
const walk = (dir) => fs.readdirSync(path.join(root, dir), { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? walk(path.join(dir, d.name)) : [path.join(dir, d.name)]));

console.log("typography (static)");
t("index.html no longer loads Google Fonts (strict CSP / offline friendly)", () => {
  const html = read("index.html");
  assert.ok(!/fonts\.googleapis|fonts\.gstatic/.test(html)); assert.match(html, /rel="preload"[^>]*literata-roman-latin\.woff2/);
});
t("font tokens are defined once (typography.css) and index.css does not redefine them", () => {
  for (const tok of ["--font-display", "--font-sans", "--font-serif", "--font-content", "--font-mono"]) assert.ok(new RegExp(`${tok}:`).test(css), tok);
  assert.ok(!/--font-(sans|display|mono|serif|content):/.test(read("src/styles/index.css")));
  assert.match(css, /--font-content: var\(--font-serif\)/); assert.match(css, /Literata/); assert.match(read("src/styles/index.css"), /@import "\.\/typography\.css"/);
});
t("every @font-face is woff2, self-hosted, font-display: swap, and the file exists", () => {
  const faces = css.match(/@font-face\s*\{[^}]*\}/g) ?? [];
  assert.ok(faces.length >= 7, `${faces.length} faces`);
  for (const f of faces) {
    assert.match(f, /font-display:\s*swap/); assert.match(f, /unicode-range:/);
    const url = f.match(/url\("(\/fonts\/[^"]+\.woff2)"\)/)?.[1]; assert.ok(url, "local woff2 url");
    assert.ok(fs.existsSync(path.join(root, "public", url)), `${url} exists`);
  }
  assert.ok(!/https?:\/\//.test(css.replace(/\/\*[\s\S]*?\*\//g, "")), "no remote urls");
});
t("bundle budget: a page needs at most ~55 KB of Literata (latin) per style; whole public/fonts under 400 KB; licences shipped", () => {
  const size = (f) => fs.statSync(path.join(root, "public/fonts", f)).size;
  assert.ok(size("literata-roman-latin.woff2") < 60_000 && size("literata-italic-latin.woff2") < 60_000);
  const total = fs.readdirSync(path.join(root, "public/fonts")).filter((f) => f.endsWith(".woff2")).reduce((a, f) => a + size(f), 0);
  assert.ok(total < 400_000, `${total} bytes`);
  assert.ok(fs.existsSync(path.join(root, "public/fonts/OFL-Literata.txt")) && fs.existsSync(path.join(root, "public/fonts/OFL-NotoSansMath.txt")));
});
t("reading rules: >= 17px reading size, line-height 1.7, ~72ch measure, lining numerals, proper sub / sup", () => {
  assert.match(css, /--content-size:\s*1\.125rem/); assert.match(css, /--content-leading:\s*1\.7/); assert.match(css, /--content-measure:\s*72ch/);
  assert.match(css, /\.elab-content\s*\{[^}]*lining-nums/); assert.match(css, /sub, sup\s*\{[^}]*line-height:\s*0/); assert.match(css, /sup\s*\{\s*top:\s*-/);
  assert.match(css, /textarea:not\(\.elab-sim \*\)/, "text boxes use the content face");
});
t("no hardcoded font families / font-[...] utilities left in app code (simulation engines keep their own sims typography)", () => {
  const offenders = [];
  for (const f of [...walk("src")].filter((p) => /\.(jsx?|css)$/.test(p) && !p.startsWith("src/engines") && !p.startsWith("src/components/interactive-shell") && !p.startsWith("src/components/simulation/") && !p.startsWith("src/lib/acidbase") && p !== "src/styles/typography.css")) {
    const text = read(f);
    if (/font-\[(?!inherit)/.test(text)) offenders.push(`${f}: font-[...] utility`);
    if (/font-family\s*:(?!\s*(?:var\(|inherit))/.test(text)) offenders.push(`${f}: font-family literal`);
    if (/fontFamily\s*[:=]\s*["'](?!var\(|inherit)/.test(text)) offenders.push(`${f}: fontFamily literal`);
  }
  assert.deepEqual(offenders, []);
});
console.log(`\n${n} typography checks passed${process.exitCode ? " (WITH FAILURES)" : ""}`);
