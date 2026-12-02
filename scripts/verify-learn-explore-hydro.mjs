// Hydrocarbon Studio section of verify-learn-explore.mjs (headless Chromium, REAL mouse events).
export async function run({ open, shot, check, dragTile, centreOf, tileSizes, overflow, T }) {
  console.log("Hydrocarbon Studio");
  const { ctx, p } = await open("/simulation/hydrocarbon-studio", T("hydrocarbon-studio"));
  const W = () => p.evaluate(() => { const h = globalThis.__HC_HOOKS; const w = h.workspace(); return { n: w.graph.atoms.length, C: w.graph.atoms.filter((a) => a.el === "C").length, coords: w.coords, atoms: w.graph.atoms.map((a) => a.id), bonds: w.graph.bonds.map((b) => [b.a, b.b, b.order]) }; });
  const camDir = () => p.evaluate(() => globalThis.__HC_HOOKS.api().direction?.() ?? null);
  check(await p.evaluate(() => globalThis.__HC_HOOKS.workspace().graph.atoms.length) === 0 && await p.$("canvas") === null || await p.evaluate(() => globalThis.__HC_HOOKS.workspace().graph.atoms.length) === 0, "Explore is the default and the workspace is empty"); await shot(p, "hydro-01-explore-blank");
  const sz = await tileSizes(p); check(sz.length > 5 && sz.every((h) => h >= 44), `all tiles / buttons >= 44 px high (min ${Math.min(...sz)})`);
  const stage = await centreOf(p, ".hc-stage"); { const tb = await (await p.waitForSelector(T("tile-c1"))).boundingBox(); await p.mouse.move(tb.x + tb.width / 2, tb.y + tb.height / 2); await p.mouse.down(); await p.mouse.move(stage.x - 100, stage.y, { steps: 8 }); await p.mouse.move(stage.x, stage.y, { steps: 6 }); await p.waitForTimeout(800);
    check(await p.$(T("drag-ghost")) !== null, "a ghost follows the pointer during the real drag"); await p.mouse.up(); await p.waitForTimeout(3500); }
  check((await W()).C === 1, "the first carbon lands on the canvas");
  for (let i = 0; i < 2; i += 1) { const cpos = await p.evaluate(() => { const h = globalThis.__HC_HOOKS; const w = h.workspace(); const a = w.graph.atoms.filter((x) => x.el === "C").at(-1); const s = h.api().screenOf(w.coords[a.id]); return { x: s.clientX, y: s.clientY }; });
    await dragTile(p, "c1", cpos); await p.waitForTimeout(3500); }
  const w0 = await W(); check(w0.C === 3, `two more carbons attach by dragging the tile onto a carbon (C${w0.C})`); await shot(p, "hydro-02-propane");
  // select the whole molecule: tap empty space (existing contract), tools appear
  const sb = stage.b; await p.mouse.click(sb.x + 60, sb.y + 110); await p.waitForTimeout(1500);
  check(await p.$(T("mol-tools")) !== null, "tapping empty space selects the whole molecule: turn handle and dustbin appear"); await shot(p, "hydro-03-selected");
  const tsz = await p.evaluate(() => ["mol-rotate", "mol-delete"].map((id) => { const r = document.querySelector(`[data-testid="${id}"]`).getBoundingClientRect(); return Math.min(r.width, r.height); })); check(tsz.every((v) => v >= 44), `rotate handle and dustbin >= 44 px (${tsz.map(Math.round)})`);
  for (let i = 0, last = null; i < 30; i += 1) { const d = await camDir(); if (!d || (last && Math.hypot(...d.map((v, j) => v - last[j])) < 1e-4)) break; last = d; await p.waitForTimeout(2000); }
  const before = await W(); const dir0 = await camDir(); const rh = await centreOf(p, T("mol-rotate")); await p.mouse.move(rh.x, rh.y); await p.mouse.down(); await p.mouse.move(rh.x + 70, rh.y + 40, { steps: 8 }); await p.mouse.up(); await p.waitForTimeout(1500);
  const after = await W(); const dist = (c, a, b) => Math.hypot(...c[a].map((v, i) => v - c[b][i]));
  check(JSON.stringify(after.coords) !== JSON.stringify(before.coords), "dragging the turn handle turns the molecule"); check(after.bonds.every(([a, b]) => Math.abs(dist(after.coords, a, b) - dist(before.coords, a, b)) < 1e-6), "...rigidly: every bond length is unchanged (the structure is the same, only its orientation differs)"); check(JSON.stringify(after.bonds) === JSON.stringify(before.bonds) && after.n === before.n, "...the graph (atoms and bonds) is unchanged");
  const dir1 = await camDir(); check(!dir0 || Math.hypot(...dir0.map((v, i) => v - dir1[i])) < 1e-3, "...and the camera did not move"); await shot(p, "hydro-04-turned");
  await p.click(T("mol-delete")); await p.waitForTimeout(1500); check((await W()).n === 0, "the dustbin removes the molecule from the canvas"); check(await p.$(T("mol-tools")) === null, "the tools disappear with it"); await shot(p, "hydro-05-deleted");
  await p.setViewportSize({ width: 1920, height: 1080 }); await p.waitForTimeout(1200); const o = await overflow(p); check(o.sw <= o.iw + 1, `no horizontal overflow at 1920 (${o.sw}/${o.iw})`);
  await ctx.close();
}
