// Isomerism Explorer section of verify-learn-explore.mjs (headless Chromium, REAL mouse events).  Called with the shared helpers.
export async function run({ open, shot, check, dragTile, centreOf, tileSizes, overflow, T }) {
  console.log("Isomerism Explorer");
  const { ctx, p } = await open("/simulation/isomerism-explorer", T("isomerism-explorer"));
  const X = (fn, arg) => p.evaluate(fn, arg);
  const items = () => X(() => globalThis.__ISO_TEST.inv().items());
  check(await p.$(T("le-blank")) !== null && await p.$("canvas") === null, "Explore is the default and the canvas is blank (no WebGL canvas, no molecule)"); await shot(p, "iso-01-explore-blank");
  const sz = await tileSizes(p); check(sz.length > 20 && sz.every((h) => h >= 44), `all tiles / buttons >= 44 px high (min ${Math.min(...sz)})`);
  const c = await centreOf(p, T("explore-canvas")); const t1 = { x: c.x - c.b.width * 0.24, y: c.y }; const t2 = { x: c.x + c.b.width * 0.24, y: c.y };
  const over = await dragTile(p, "butan-2-ol-R", t1); check(over, "a ghost follows the pointer during the real drag"); await p.waitForSelector("canvas", { timeout: 20000 }); await p.waitForTimeout(3500);
  await dragTile(p, "butan-2-ol-S", t2); await p.waitForTimeout(3500); let it = await items(); check(it.length === 2 && it[0].id === "butan-2-ol-R" && it[1].id === "butan-2-ol-S", "two molecules were dropped with real drags");
  const scr = (k) => X((key) => { const d = globalThis.__ISO_TEST.inv().descs().find((x) => x.key === key); return globalThis.__ISO_TEST.inv().api().screenOfPoint(d.pose.pos); }, k);
  const s1 = await scr(it[0].key); const s2 = await scr(it[1].key); check(Math.hypot(s1.clientX - t1.x, s1.clientY - t1.y) < 40 && Math.hypot(s2.clientX - t2.x, s2.clientY - t2.y) < 40, `each molecule lands under the pointer (${Math.round(Math.hypot(s1.clientX - t1.x, s1.clientY - t1.y))} / ${Math.round(Math.hypot(s2.clientX - t2.x, s2.clientY - t2.y))} px)`);
  check(/\(R\)-butan-2-ol.*\(S\)-butan-2-ol/.test(await p.textContent(T("explore-info"))) && /enantiomers/.test(await p.textContent(T("explore-info"))), "the info line names both molecules and says they are enantiomers"); await shot(p, "iso-02-two-molecules");
  check(await p.evaluate(() => [...document.querySelectorAll(".le-tile[data-on='1']")].length) === 2, "the two used tiles are ticked");
  // select by a real click on an atom
  const atomPt = (k) => X((key) => { const h = globalThis.__ISO_TEST.inv(); const d = h.descs().find((x) => x.key === key); const a = d.graph.atoms.find((q) => q.el === "C"); const s = h.api().screenOf(key, a.id); return { x: s.clientX, y: s.clientY }; }, k);
  const a2 = await atomPt(it[1].key); await p.mouse.click(a2.x, a2.y); await p.waitForTimeout(1500);
  check(await X(() => globalThis.__ISO_TEST.inv().sel()) === it[1].key, "clicking a molecule selects it"); check(JSON.stringify(await items()) === JSON.stringify(it), "selecting does not move or turn anything");
  check(await p.$(T("mol-tools")) !== null, "the contextual tools appear beside the selected molecule"); await shot(p, "iso-03-selected");
  const tb = await X(() => ["mol-rotate", "mol-delete"].map((id) => { const r = document.querySelector(`[data-testid="${id}"]`).getBoundingClientRect(); return [r.width, r.height]; })); check(tb.flat().every((v) => v >= 44), `rotate handle and dustbin are >= 44 px (${tb.map((x) => x.map(Math.round).join("x")).join(", ")})`);
  const box = await X(() => { const r = document.querySelector("[data-testid=explore-canvas]").getBoundingClientRect(); const t = document.querySelector("[data-testid=mol-tools]").getBoundingClientRect(); return { inside: t.left >= r.left && t.right <= r.right + 1 && t.top >= r.top && t.bottom <= r.bottom + 1 }; }); check(box.inside, "the tools stay inside the canvas");
  // camera drag on empty space: molecules unchanged, camera changes
  const dir0 = await X(() => globalThis.__ISO_TEST.inv().api().direction()); const eb = (await p.$(T("explore-canvas"))).boundingBox(); const eb2 = await eb;
  await p.mouse.move(eb2.x + 40, eb2.y + eb2.height - 60); await p.mouse.down(); await p.mouse.move(eb2.x + 140, eb2.y + eb2.height - 90, { steps: 8 }); await p.mouse.up(); await p.waitForTimeout(1500);
  const dir1 = await X(() => globalThis.__ISO_TEST.inv().api().direction()); check(Math.hypot(...dir0.map((v, i) => v - dir1[i])) > 0.02, "dragging empty space orbits the camera"); check(JSON.stringify(await items()) === JSON.stringify(it), "...and moves / turns NO molecule");
  // rotate handle
  for (let i = 0, last = null; i < 30; i += 1) { const d = await X(() => globalThis.__ISO_TEST.inv().api().direction()); if (last && Math.hypot(...d.map((v, j) => v - last[j])) < 1e-4) break; last = d; await p.waitForTimeout(2000); } // camera damping coasts for many frames at ~1 fps
  const rh = await centreOf(p, T("mol-rotate")); const dirB = await X(() => globalThis.__ISO_TEST.inv().api().direction());
  await p.mouse.move(rh.x, rh.y); await p.mouse.down(); await p.mouse.move(rh.x + 60, rh.y + 20, { steps: 6 }); await p.mouse.move(rh.x + 110, rh.y + 50, { steps: 6 }); await p.mouse.up(); await p.waitForTimeout(1500);
  const after = await items(); check(JSON.stringify(after[1].quat) !== JSON.stringify(it[1].quat) && JSON.stringify(after[1].pos) === JSON.stringify(it[1].pos), "dragging the turn handle spins the selected molecule about itself (position unchanged)");
  check(JSON.stringify(after[0]) === JSON.stringify(it[0]), "the other molecule did not move or turn"); const dirA = await X(() => globalThis.__ISO_TEST.inv().api().direction()); check(Math.hypot(...dirB.map((v, i) => v - dirA[i])) < 1e-3, "the camera did not move while turning one molecule"); await shot(p, "iso-04-rotated-one");
  check(/enantiomers/.test(await p.textContent(T("explore-info"))), "turning does not change what the molecules ARE (still enantiomers)");
  // body drag moves only that molecule
  const a2b = await atomPt(it[1].key); await p.mouse.move(a2b.x, a2b.y); await p.mouse.down(); await p.mouse.move(a2b.x - 60, a2b.y + 50, { steps: 8 }); await p.mouse.up(); await p.waitForTimeout(1500);
  const moved = await items(); check(JSON.stringify(moved[1].pos) !== JSON.stringify(after[1].pos) && JSON.stringify(moved[0]) === JSON.stringify(after[0]), "dragging a molecule's body moves only that molecule");
  // delete
  await p.click(T("mol-delete")); await p.waitForTimeout(1500); const left = await items(); check(left.length === 1 && left[0].key === it[0].key && JSON.stringify(left[0]) === JSON.stringify(it[0]), "the dustbin removes only the selected molecule; the other is untouched");
  check(await p.$(T("mol-tools")) === null, "the tools disappear with the molecule"); check(await p.evaluate(() => document.querySelector("[data-testid='tile-butan-2-ol-S']").dataset.on) === "0" && await p.evaluate(() => document.querySelector("[data-testid='tile-butan-2-ol-R']").dataset.on) === "1", "tick follows what is on the canvas"); await shot(p, "iso-05-deleted");
  // a second class of molecule, structural isomers
  await dragTile(p, "butane", t2); await p.waitForTimeout(3000); await dragTile(p, "2-methylpropane", { x: c.x, y: c.y + c.b.height * 0.28 }); await p.waitForTimeout(3000); await shot(p, "iso-06-three");
  // Learn / Explore toggle
  const s0 = JSON.stringify(await items()); await p.click(T("le-mode-learn")); await p.waitForTimeout(1500); await shot(p, "iso-07-learn");
  check(await p.$(T("le-learnlist")) !== null && await p.$(T("explore-canvas")) === null, "Learn shows the list and no canvas of Explore");
  await p.click(T("learn-item-chain")); await p.waitForTimeout(3000); await shot(p, "iso-08-learn-chain"); await p.click(T("learn-next")); await p.waitForTimeout(2500);
  check(await X(() => globalThis.__ISO_TEST.state().inv) === "position", "Next moves to the next investigation in the fixed order"); await shot(p, "iso-09-learn-position");
  await p.click(T("learn-item-optical-mirror")); await p.waitForTimeout(3000); await shot(p, "iso-10-learn-mirror");
  await p.click(T("le-mode-explore")); await p.waitForSelector("canvas", { timeout: 20000 }); await p.waitForTimeout(2500); check(JSON.stringify(await items()) === s0, "Explore again: the canvas is exactly as it was left");
  await p.click(T("le-clear")); await p.waitForTimeout(800); check(await p.$(T("le-blank")) !== null && await p.$("canvas") === null, "Clear returns to the blank canvas");
  await p.setViewportSize({ width: 1920, height: 1080 }); await p.waitForTimeout(1200); const o = await overflow(p); check(o.sw <= o.iw + 1, `no horizontal overflow at 1920 (${o.sw}/${o.iw})`);
  await ctx.close();
}
