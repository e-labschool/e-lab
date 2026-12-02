import { useMemo } from "react";
import { X } from "lucide-react";
import { buildProfile } from "../lib/profile.js";

// Qualitative potential-energy sketch: the marker is the SAME progress as the 3D scene (completed steps + the xi of the engaged step).  Shape only: no axis values.
export default function EnergyProfile({ kinds, progress, onClose }) {
  const prof = useMemo(() => buildProfile(kinds), [kinds.join("|")]); // eslint-disable-line react-hooks/exhaustive-deps
  const W = 340; const H = 160; const L = 30; const R = 10; const T = 14; const B = 34; const x = (p) => L + p * (W - L - R); const y = (e) => T + (1 - (e + 0.7) / 1.9) * (H - T - B);
  const d = useMemo(() => { if (!prof) return ""; let s = ""; for (let i = 0; i <= 140; i += 1) { const p = i / 140; s += `${i ? "L" : "M"}${x(p).toFixed(1)},${y(prof.curve(p)).toFixed(1)} `; } return s; }, [prof]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!prof) return (<section className="ea-energy" data-testid="energy"><header><h4>Energy profile (qualitative)</h4><button type="button" className="ea-iconbtn" onClick={onClose} aria-label="Close the energy profile"><X size={16} aria-hidden="true" /></button></header><p className="ea-fine">The sketch appears once a step is on the canvas.</p></section>);
  const p = Math.max(0, Math.min(1, progress)); return (
    <section className="ea-energy" data-testid="energy" aria-label="Qualitative energy profile">
      <header><h4>Energy profile (qualitative sketch)</h4><button type="button" className="ea-iconbtn" onClick={onClose} aria-label="Close the energy profile" data-testid="energy-close"><X size={16} aria-hidden="true" /></button></header>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Energy against progress of the reaction, shape only" className="ea-curve">
        <line x1={L} y1={T} x2={L} y2={H - B + 6} stroke="#64748b" strokeWidth="1.5" /><line x1={L} y1={H - B + 6} x2={W - R} y2={H - B + 6} stroke="#64748b" strokeWidth="1.5" />
        <text x="6" y={T + 10} fontSize="11" fill="#475569">Energy</text><text x={W - R - 70} y={H - 6} fontSize="11" fill="#475569">Reaction progress</text>
        <path d={d} fill="none" stroke="#2563eb" strokeWidth="2.6" />
        {prof.pts.filter((q) => !q.ts).map((q, i) => <text key={i} x={x(q.x)} y={y(q.y) + (q.last ? 16 : 16)} fontSize="10.5" textAnchor="middle" fill="#334155">{q.label}</text>)}
        {prof.pts.filter((q) => q.ts).map((q, i) => <text key={`t${i}`} x={x(q.x)} y={y(q.y) - 6} fontSize="12" textAnchor="middle" fill="#b45309">‡</text>)}
        <circle cx={x(p)} cy={y(prof.curve(p))} r="6" fill="#f59e0b" stroke="#fff" strokeWidth="2" data-testid="energy-marker" />
      </svg>
      <p className="ea-fine">Shape only: the heights are not data, and no energy values are given.</p>
    </section>);
}
