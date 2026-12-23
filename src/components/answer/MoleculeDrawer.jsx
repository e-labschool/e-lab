import { useMemo, useRef, useState } from "react";
import { Undo2, Eraser, Trash2, Pencil } from "lucide-react";
import { ELEMENTS, GRID, addAtom, bondAtoms, cleanMolecule, cycleBond, emptyMolecule, formula, problems, removeAtom, removeBond, setElement } from "../../lib/molecule.js";
import { atomLabel } from "./MoleculeView.jsx";

const W = 640, H = 380, HIT = 12; // atom hit radius (+4 below) must stay under half a bond length (20) so the middle of a bond is still the bond
const snap = (v) => Math.round(v / GRID) * GRID;
const INK = "#3a3f4b";

/**
 * "Draw the structure" answer box.  Click empty space to place the chosen atom; drag from an atom (or from empty space) to
 * another point to draw a bond; click a bond to make it double, triple, single again; click an atom with another element
 * chosen to change it.  Carbon shows as a bare vertex (skeletal), hydrogens are filled in automatically, and the formula is
 * read out live so students can sanity-check.  value = { atoms, bonds, note? } (stored as-is with the answer).
 * Big touch targets, undo, and a typed-name box for anyone who can't draw it.
 */
export default function MoleculeDrawer({ value, onChange, hint = "", ariaLabel = "Draw your structure" }) {
  const m = useMemo(() => cleanMolecule(value) ?? emptyMolecule(), [value]);
  const note = typeof value?.note === "string" ? value.note : "";
  const [el, setEl] = useState("C"); const [tool, setTool] = useState("draw");
  const [drag, setDrag] = useState(null); // { from: atomId|null, fx, fy, x, y }
  const svgRef = useRef(null); const history = useRef([]);
  const emit = (next) => { history.current.push(value ?? emptyMolecule()); onChange({ ...next, note }); };
  const pt = (e) => { const r = svgRef.current.getBoundingClientRect(); return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H }; };
  const atomAt = (x, y) => m.atoms.find((a) => Math.hypot(a.x - x, a.y - y) < HIT + 4);
  const bondAt = (x, y) => m.bonds.find((b) => { const p = m.atoms.find((a) => a.id === b.a), q = m.atoms.find((a) => a.id === b.b); const dx = q.x - p.x, dy = q.y - p.y, L2 = dx * dx + dy * dy || 1; const t = Math.max(0, Math.min(1, ((x - p.x) * dx + (y - p.y) * dy) / L2)); return Math.hypot(p.x + t * dx - x, p.y + t * dy - y) < 10; });

  function down(e) {
    e.preventDefault(); svgRef.current.setPointerCapture?.(e.pointerId);
    const { x, y } = pt(e); const a = atomAt(x, y);
    setDrag({ from: a?.id ?? null, fx: a ? a.x : snap(x), fy: a ? a.y : snap(y), x, y, moved: false });
  }
  function move(e) { if (!drag) return; const { x, y } = pt(e); setDrag({ ...drag, x, y, moved: drag.moved || Math.hypot(x - drag.fx, y - drag.fy) > GRID * 0.5 }); }
  function up(e) {
    if (!drag) return; const { x, y } = pt(e); const d = drag; setDrag(null);
    if (tool === "erase") {
      const a = atomAt(x, y); if (a) return emit(removeAtom(m, a.id));
      const b = bondAt(x, y); if (b) return emit(removeBond(m, b)); return;
    }
    if (!d.moved) { // a plain click
      const a = atomAt(x, y); if (a) return a.el !== el ? emit(setElement(m, a.id, el)) : undefined;
      const b = bondAt(x, y); if (b) return emit(cycleBond(m, b));
      return emit(addAtom(m, el, snap(x), snap(y)));
    }
    // a drag draws a bond from the start point to the end point, creating whichever atoms are missing
    let next = m, startId = d.from;
    if (startId == null) { next = addAtom(next, el, d.fx, d.fy); startId = (next.atoms.find((a) => a.x === d.fx && a.y === d.fy) ?? next.atoms.at(-1))?.id; }
    const endA = next.atoms.find((a) => Math.hypot(a.x - x, a.y - y) < HIT + 4);
    let endId = endA?.id;
    if (endId == null) { const ex = snap(x), ey = snap(y); next = addAtom(next, el, ex, ey); endId = next.atoms.find((a) => a.x === ex && a.y === ey)?.id; }
    if (startId != null && endId != null) next = bondAtoms(next, startId, endId);
    if (next !== m) emit(next);
  }
  const undo = () => { const prev = history.current.pop(); if (prev) onChange(prev); };
  const clear = () => { history.current = []; onChange({ ...emptyMolecule(), note }); };
  const issues = problems(m); const at = new Map(m.atoms.map((a) => [a.id, a]));
  const btn = (on) => `inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-md border px-3 text-sm font-semibold ${on ? "border-[var(--color-indigo)] bg-[var(--color-action-indigo)] text-white" : "border-[var(--color-line)] bg-[var(--color-paper)] text-[var(--color-ink)] hover:bg-black/5"}`;

  return (
    <div data-testid="molecule-drawer" aria-label={ariaLabel} className="rounded-md border border-[var(--color-line)] bg-[var(--color-paper-raised)] p-3">
      {hint && <p className="mb-2 text-xs text-[var(--color-ink-soft)]">{hint}</p>}
      <div className="mb-2 flex flex-wrap items-center gap-1.5" role="group" aria-label="Atoms">
        {ELEMENTS.map((x) => <button key={x} type="button" aria-pressed={tool === "draw" && el === x} data-testid={`el-${x}`} className={btn(tool === "draw" && el === x)} onClick={() => { setEl(x); setTool("draw"); }}>{x}</button>)}
        <span className="mx-1 h-6 w-px bg-[var(--color-line)]" />
        <button type="button" aria-pressed={tool === "draw"} className={btn(tool === "draw")} onClick={() => setTool("draw")} aria-label="Draw"><Pencil size={15} /> Draw</button>
        <button type="button" aria-pressed={tool === "erase"} data-testid="tool-erase" className={btn(tool === "erase")} onClick={() => setTool("erase")} aria-label="Erase"><Eraser size={15} /> Erase</button>
        <button type="button" className={btn(false)} onClick={undo} aria-label="Undo" data-testid="mol-undo"><Undo2 size={15} /></button>
        <button type="button" className={btn(false)} onClick={clear} aria-label="Clear drawing" data-testid="mol-clear"><Trash2 size={15} /></button>
      </div>
      <svg ref={svgRef} viewBox={`0 0 ${W} ${H}`} className="w-full touch-none select-none rounded-md border border-[var(--color-line)] bg-white" style={{ cursor: tool === "erase" ? "not-allowed" : "crosshair", maxHeight: 380 }}
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => setDrag(null)} data-testid="mol-canvas" role="application" aria-label="Drawing area">
        {Array.from({ length: Math.floor(W / GRID) + 1 }, (_, i) => Array.from({ length: Math.floor(H / GRID) + 1 }, (_, j) => <circle key={`${i}-${j}`} cx={i * GRID} cy={j * GRID} r="1.3" fill="#d6d9e0" />))}
        {m.bonds.map((b, i) => { const p = at.get(b.a), q = at.get(b.b); const dx = q.x - p.x, dy = q.y - p.y, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
          const tr = (a) => (atomLabel(m, a) ? 13 : 0); const x1 = p.x + (dx / L) * tr(p), y1 = p.y + (dy / L) * tr(p), x2 = q.x - (dx / L) * tr(q), y2 = q.y - (dy / L) * tr(q);
          return <g key={i}>{(b.order === 1 ? [0] : b.order === 2 ? [-3.5, 3.5] : [-6, 0, 6]).map((o, k) => <line key={k} x1={x1 + nx * o} y1={y1 + ny * o} x2={x2 + nx * o} y2={y2 + ny * o} stroke={INK} strokeWidth="2.6" strokeLinecap="round" />)}</g>; })}
        {m.atoms.map((a) => { const t = atomLabel(m, a); return (<g key={a.id}><circle cx={a.x} cy={a.y} r={t ? 16 : 6} fill={t ? "#fff" : "#4f46e5"} fillOpacity={t ? 0.9 : 0.18} />{t && <text x={a.x} y={a.y} textAnchor="middle" dominantBaseline="central" fontSize="20" fontWeight="600" fill={INK}>{t}</text>}</g>); })}
        {drag?.moved && <line x1={drag.fx} y1={drag.fy} x2={drag.x} y2={drag.y} stroke="#4f46e5" strokeWidth="2" strokeDasharray="5 4" />}
      </svg>
      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--color-ink-soft)]" aria-live="polite">
        <span>Formula: <strong className="text-[var(--color-ink)]" data-testid="mol-formula">{m.atoms.length ? formula(m) : "—"}</strong></span>
        <span>Click to place an atom · drag between atoms to bond · click a bond for double/triple</span>
      </div>
      {issues.length > 0 && m.atoms.length > 0 && <p className="mt-1 text-xs text-[var(--color-amber)]" role="status" data-testid="mol-issues">{issues.join(" ")}</p>}
      <label className="mt-2 block text-xs text-[var(--color-ink-soft)]">Optional: type the name or formula too
        <input value={note} onChange={(e) => onChange({ ...(cleanMolecule(value) ?? emptyMolecule()), note: e.target.value.slice(0, 200) })} className="mt-1 w-full rounded-md border border-[var(--color-line)] bg-[var(--color-paper)] px-3 py-2 text-sm" data-testid="mol-note" />
      </label>
    </div>
  );
}
