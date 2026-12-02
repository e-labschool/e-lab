// SHARED 2D MECHANISM FRAME HELPERS (used by every organic simulation that mounts the Mechanism drawer).
//
// FRAME SCHEMA (what MechanismFigure draws and MechanismPanel steps through):
//   frame = { id, title, note, rows: Row[], arrows: Arrow[], arrowRow?: 0, width, height, atomIndex, bondIndex }
//   Row   = Item[] (with .extent / .yMid added by finalise)    Item = { type: "species", role, d, bb } | { type: "plus", x0, x1, y } | { type: "ts", ... }
//   d     = { root, atoms: [{ id, el, x, y, lp: [deg], dots?: [deg], charge, cDeg?, partial? }], bonds: [{ a, b, order, style: "plain"|"wedge"|"hash"|"partial" }] }
//   be    = frame.be (optional) [{ a, b, mode: "homolytic" | "heterolytic", to?: atomId, kind: "break" | "form" }]  the bond whose TWO electrons are drawn as amber + blue dots (shared-3d/bondElectrons.js)
//   Arrow = { id, kind?: "full" | "half", from: End, to: End, bend: +1 | -1, text? }
//   End   = { type: "bond", a, b } | { type: "lp", atom, deg } | { type: "atom", atom, side } | { type: "dot", atom, deg }
// "half" = single-headed fishhook (ONE electron); "full" (default) = full-headed curly arrow (an electron PAIR).
export const DEG = Math.PI / 180;
export const norm360 = (a) => ((a % 360) + 360) % 360;
export const polar = (deg, r) => [Math.cos(deg * DEG) * r, Math.sin(deg * DEG) * r];
/** Half-width of an atom label in bond units (used for lone-pair distance and arrow clearance). */
export const labelRadius = (el) => (el.length > 1 ? 0.3 : 0.22);
export const shift = (d, dx, dy) => ({ ...d, atoms: d.atoms.map((a) => ({ ...a, x: a.x + dx, y: a.y + dy })) });
/** Bounding box of a drawn species (atom labels plus the room its lone pairs / dots / charges need). */
export function bboxOfSpecies(d, pad = 0.55) { let x0 = Infinity; let x1 = -Infinity; let y0 = Infinity; let y1 = -Infinity; for (const a of d.atoms) { x0 = Math.min(x0, a.x - pad); x1 = Math.max(x1, a.x + pad); y0 = Math.min(y0, a.y - pad); y1 = Math.max(y1, a.y + pad); } return { x0, x1, y0, y1 }; }
/** After placement: compute global coordinates of every atom per frame row, anchor points for the arrows, the frame extent. */
export function finalise(frames) {
  for (const f of frames) {
    const rowH = []; let y = 0; const rowExt = [];
    f.rows.forEach((row) => { let x0 = Infinity; let x1 = -Infinity; let y0 = Infinity; let y1 = -Infinity; for (const it of row) { if (!it.bb) continue; x0 = Math.min(x0, it.bb.x0); x1 = Math.max(x1, it.bb.x1); y0 = Math.min(y0, it.bb.y0); y1 = Math.max(y1, it.bb.y1); } rowExt.push({ x0, x1, y0, y1, w: x1 - x0, h: y1 - y0 }); });
    const W = Math.max(...rowExt.map((r) => r.w)); let cursor = 0;
    f.rows.forEach((row, ri) => { const e = rowExt[ri]; const dx = (W - e.w) / 2 - e.x0; const dy = cursor - e.y1; // row top at `cursor` (y up: rows go DOWN, so y decreases)
      for (const it of row) { if (it.d) { it.d = shift(it.d, dx, dy); it.bb = { x0: it.bb.x0 + dx, x1: it.bb.x1 + dx, y0: it.bb.y0 + dy, y1: it.bb.y1 + dy }; } else if (it.type === "plus") { it.x0 += dx; it.x1 += dx; it.y = dy + (e.y1 - e.h / 2); } }
      f.rows[ri].yMid = dy + (e.y1 - e.h / 2); f.rows[ri].extent = { x0: e.x0 + dx, x1: e.x1 + dx, y0: e.y0 + dy, y1: e.y1 + dy }; rowH.push(e.h); cursor -= e.h + 1.1; y = cursor; });
    void y; f.width = W + 0.4; f.height = cursor + 1.1 < 0 ? -(cursor + 1.1) : 1; f.top = 0; f.rowGapMid = []; // gap arrows drawn by the renderer between rows
    // plus signs: align with the root of the species left of them
    for (const row of f.rows) for (let i = 0; i < row.length; i += 1) if (row[i].type === "plus") { const L = row[i - 1]; const rootY = L?.d ? L.d.atoms.find((a) => a.id === L.d.root).y : row.yMid; row[i].y = rootY; }
    // the point each arrow end refers to, in frame coordinates
    const ar = f.arrowRow ?? 0; f.atomIndex = {}; f.bondIndex = {}; for (const it of f.rows[ar]) if (it.d) { for (const a of it.d.atoms) f.atomIndex[a.id] = a; for (const b of it.d.bonds) f.bondIndex[`${b.a}|${b.b}`] = { b, d: it.d }; }
  }
  return frames;
}

