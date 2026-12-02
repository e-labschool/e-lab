import { useMemo } from "react";
import { useAnim } from "./common.jsx";
import { useKept, MONO_COLOURS, REVEAL, qrot } from "./view.js";
import { repeatUnitView, splitView } from "../lib/unitView.js";
import { ATOMIC_MAX } from "../lib/addition.js";

// The two toggles of the Addition and Condensation tabs: "Show repeating unit" and "Find monomer(s)".  Both work on the polymer that is selected on the canvas (or the only polymer there),
// derive everything from its graph (lib/unitView.js), and are plain on / off switches: the second press restores exactly what was there before (the workspace is never changed).
export const chainLikeOf = (b) => (b.kind === "chain" ? { graph: b.graph, coords: b.coords, bb: b.chain.bb, ends: [b.chain.capS, b.chain.capE], units: b.chain.units } : { graph: b.graph, coords: b.coords, bb: b.bb, ends: b.ends });
const isPolymer = (b) => b && ((b.kind === "chain") || (b.kind === "mol" && b.bb?.length));
const world = (b, p) => qrot(b.pose.quat, p).map((v, i) => v + b.pose.pos[i]);
/** The body the toggles act on: the selected polymer, else the only polymer on the canvas. */
export function targetBody(ws) { const sel = ws.bodies.find((b) => b.id === ws.selected); if (isPolymer(sel)) return sel; const all = ws.bodies.filter(isPolymer); return all.length === 1 ? all[0] : null; }

export default function useUnitTools({ store, kind, ws, reduced, busy }) {
  const [unitOn, setUnitOn] = useKept(store, `${kind}.unitOn`, false); const [splitOn, setSplitOn] = useKept(store, `${kind}.splitOn`, false);
  const S = useAnim(reduced, 1700); const body = targetBody(ws);
  const tooBig = !!body && body.kind === "chain" && body.chain.n > ATOMIC_MAX;
  const unit = useMemo(() => {
    if (!body) return { ok: false, message: "Build a polymer on the canvas first, then tap it." };
    if (tooBig) return { ok: false, message: `This chain is drawn as beads (more than ${ATOMIC_MAX} units). Shorten it to see atoms and its repeating unit.` };
    return repeatUnitView(chainLikeOf(body), kind);
  }, [body?.graph, body?.id, tooBig]); // eslint-disable-line react-hooks/exhaustive-deps
  const split = useMemo(() => (splitOn && body && unit.ok ? splitView(chainLikeOf(body), unit) : null), [splitOn, unit, body?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const frame = split?.ok ? split.frameAt(S.t) : null;
  const toggleUnit = () => { if (busy) return; setUnitOn(!unitOn); };
  const toggleSplit = () => { if (busy) return; if (!splitOn) { if (!unit.ok) return; setSplitOn(true); S.set(0); S.play(0); } else { S.set(0); setSplitOn(false); } };
  const reset = () => { if (splitOn) { S.set(0); setSplitOn(false); } if (unitOn) setUnitOn(false); };
  const showSplit = !!frame && !!body && !busy; const showUnit = unitOn && unit.ok && !showSplit && !busy;
  /** Model override for the split body (graph + coordinates of this moment), or null. */
  const splitModel = (b) => (showSplit && b.id === body.id ? { graph: frame.graph, coords: frame.coords } : null);
  const haloFor = (b) => {
    if (!body || b.id !== body.id) return null; const atomHalo = new Map(); const bondHalo = new Map();
    if (showSplit) { split.fragments.forEach((f, k) => { for (const id of f.atoms) atomHalo.set(id, MONO_COLOURS[k % MONO_COLOURS.length]); }); for (const id of split.synth) atomHalo.set(id, "#f59e0b"); return { atomHalo, bondHalo }; }
    if (showUnit) { for (const id of unit.atoms) atomHalo.set(id, REVEAL); return { atomHalo, bondHalo }; } return null;
  };
  /** Overlay primitives in world coordinates (brackets of the unit, or one label per monomer found). */
  const overlayItems = () => {
    if (!body) return []; const out = [];
    if (showSplit) { split.fragments.forEach((f, k) => { const pts = f.atoms.map((id) => frame.coords[id]).filter(Boolean); if (!pts.length) return; const c = [0, 1, 2].map((i) => pts.reduce((s, p) => s + p[i], 0) / pts.length); const top = [c[0], Math.max(...pts.map((p) => p[1])), c[2]]; out.push({ type: "label", id: `f${k}`, p: world(body, top), text: `${f.name} ${f.formula}`, tone: "frag", lift: 34 + (k % 2) * 44 }); });
      if (split.waterAdded) { const s = frame.coords[split.synth[0]]; if (s) out.push({ type: "label", id: "water", p: world(body, s), text: `+ ${split.waterAdded} H₂O added`, tone: "leave", lift: -40 }); } return out; }
    if (showUnit) { const c = body.coords; const bonds = body.graph.bonds; const inside = new Set(unit.atoms); const pts = unit.atoms.map((id) => world(body, c[id])).filter(Boolean);
      unit.cuts.forEach((id, k) => { const bd = bonds.find((x) => x.id === id); if (!bd) return; const inAtom = inside.has(bd.a) ? bd.a : bd.b; out.push({ type: "bracket", id: `br${k}`, side: k ? "R" : "L", a: world(body, c[bd.a]), b: world(body, c[bd.b]), inside: world(body, c[inAtom]), pts, sub: k ? "n" : null }); }); }
    return out;
  };
  return { body, unit, split, unitOn, splitOn, showUnit, showSplit, frame, S, toggleUnit, toggleSplit, reset, splitModel, haloFor, overlayItems, canUnit: unit.ok && !busy, canSplit: unit.ok && !busy, blocked: unit.ok ? null : unit.message };
}
