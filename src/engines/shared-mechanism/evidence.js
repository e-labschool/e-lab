// Electron-flow teaching aids are derived from the frame, not a second chemical model.
export function arrowInventory(frame) {
  const half = frame.arrows.filter(a => a.kind === "half").length;
  return { half, full: frame.arrows.length - half };
}
export function pointOnCurve({ x1, y1, cx, cy, x2, y2 }, progress) {
  const t = Math.min(1, Math.max(0, progress)), u = 1 - t;
  return { x: u*u*x1 + 2*u*t*cx + t*t*x2, y: u*u*y1 + 2*u*t*cy + t*t*y2, dx: 2*u*(cx-x1) + 2*t*(x2-cx), dy: 2*u*(cy-y1) + 2*t*(y2-cy) };
}
const rowData = row => {
  const atoms = row.flatMap(it => it.d?.atoms ?? []);
  const bonds = row.flatMap(it => it.d?.bonds ?? []);
  const index = new Map(atoms.map(a => [a.id,a]));
  const byPair = new Map(bonds.map(b => [JSON.stringify([b.a,b.b].sort()),b]));
  return { atoms,index,byPair,bonds };
};
const orderName = n => n === 1 ? "single" : n === 2 ? "double" : n === 3 ? "triple" : String(n);
// Only compare complete, atom-mapped reactant/product rows. TS drawings are not
// stable structures; do not interpret dashed partial bonds as real bonds.
export function bondChanges(frame) {
  if (frame.rows.length !== 2 || frame.rows.some(row => row.some(it => it.type === "ts"))) return null;
  const a = rowData(frame.rows[0]), b = rowData(frame.rows[1]);
  if (a.atoms.length !== b.atoms.length || a.atoms.some(x => b.index.get(x.id)?.el !== x.el) || [...a.bonds,...b.bonds].some(x => x.style === "partial")) return null;
  const entries = [];
  for (const key of new Set([...a.byPair.keys(),...b.byPair.keys()])) {
    const before = a.byPair.get(key)?.order ?? 0, after = b.byPair.get(key)?.order ?? 0;
    if (before === after) continue;
    const [i,j] = JSON.parse(key);
    const els = [a.index.get(i).el,a.index.get(j).el].sort((x,y) => (x === "C" ? -1 : y === "C" ? 1 : x.localeCompare(y)));
    entries.push({ key, label: els.join("–"), before, after, kind: before === 0 ? "form" : after === 0 ? "break" : "order" });
  }
  return entries;
}
export function changeText(c) {
  return c.kind === "form" ? `${c.label} forms` : c.kind === "break" ? `${c.label} breaks` : `${c.label}: ${orderName(c.before)} → ${orderName(c.after)}`;
}
