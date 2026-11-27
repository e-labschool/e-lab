import { useMemo, useState } from "react";
import { X } from "lucide-react";
import { compareProducts } from "../lib/productCompare.js";
import { fillOf } from "../../isomerism-explorer/scene/MolModel.jsx";
import { Seg } from "./parts.jsx";

// Orthographic ball-and-stick view of two SAVED products (rotatable about the vertical axis).  Modes: side by side as saved | rigid superposition (proper rotation) |
// mirror image of product B superimposed on A.  Evidence = rigid-fit RMSD of the stereocentre and its four attached atoms.
const R2 = { H: 5, C: 8, O: 8, N: 8 };
export default function ProductViewer({ ctl, onClose }) {
  const n = ctl.saved.length; const [i, j] = [n - 2, n - 1]; const a = ctl.saved[i]; const b = ctl.saved[j]; const [mode, setMode] = useState("side"); const [rot, setRot] = useState(25);
  const cmp = useMemo(() => compareProducts(a, b, ctl.sys.C), [a, b, ctl.sys.C]);
  const W = 360; const H = 190; const S = 34; const th = (rot * Math.PI) / 180;
  const place = (coords, dx, c0) => { const o = {}; for (const id of Object.keys(coords)) { const p = coords[id]; const x = p[0] - c0[0]; const y = p[1] - c0[1]; const z = p[2] - c0[2]; const xr = x * Math.cos(th) + z * Math.sin(th); const zr = -x * Math.sin(th) + z * Math.cos(th); o[id] = { x: W / 2 + dx + xr * S, y: H / 2 - y * S, z: zr }; } return o; };
  const A = a.coords; const B = mode === "side" ? b.coords : mode === "fit" ? cmp.movedDirect() : cmp.movedMirrored(); const cA = A[ctl.sys.C]; const cB = mode === "side" ? b.coords[ctl.sys.C] : cA;
  const pa = place(A, mode === "side" ? -W / 4 : 0, cA); const pb = place(B, mode === "side" ? W / 4 : 0, cB);
  const draw = (pts, g, key, ghost) => (<g key={key} opacity={ghost ? 0.55 : 1}>{g.bonds.filter((x) => pts[x.a] && pts[x.b]).map((x) => <line key={x.id ?? x.a + x.b} x1={pts[x.a].x} y1={pts[x.a].y} x2={pts[x.b].x} y2={pts[x.b].y} stroke={ghost ? "#7c3aed" : "#64748b"} strokeWidth={2.4} />)}{g.atoms.filter((x) => pts[x.id]).sort((p, q) => pts[p.id].z - pts[q.id].z).map((x) => <circle key={x.id} cx={pts[x.id].x} cy={pts[x.id].y} r={R2[x.el] ?? 8} fill={fillOf(x.el)} stroke={ghost ? "#7c3aed" : "#334155"} strokeWidth={ghost ? 1.6 : 0.8} strokeDasharray={ghost ? "3 2" : undefined} />)}</g>);
  const fit = mode === "fit" ? cmp.rmsdDirect : mode === "mirror" ? cmp.rmsdMirrored : null;
  return (
    <aside className="ns-card ns-viewer" data-testid="ns-viewer" aria-label="Mirror and superimpose the saved products">
      <header><b>Compare the saved products</b><button type="button" className="ns-x" onClick={onClose} aria-label="Close the product comparison"><X size={14} /></button></header>
      <Seg value={mode} onChange={setMode} label="Comparison view" testId="viewer-mode" options={[{ id: "side", label: "As saved" }, { id: "fit", label: "Superimpose" }, { id: "mirror", label: "Mirror B, superimpose" }]} />
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Product ${i + 1} and product ${j + 1}. ${cmp.verdict}`}>{draw(pa, a.graph, "a", false)}{draw(pb, b.graph, "b", mode !== "side")}</svg>
      <label className="ns-opacity">Rotate <input type="range" min={0} max={360} step={5} value={rot} onChange={(e) => setRot(Number(e.target.value))} aria-label="Rotate the view about the vertical axis" data-testid="viewer-rot" /></label>
      <p data-testid="viewer-verdict"><b>{cmp.verdict}</b></p>
      {fit !== null && <p className="ns-fine" data-testid="viewer-fit">Rigid-fit mismatch of the stereocentre and its four attached atoms: {fit.toFixed(2)} Å ({fit < 0.15 ? "they overlap" : "they do not overlap"}). Product {i + 1} solid, product {j + 1} dashed.</p>}
    </aside>);
}
