import { useMemo } from "react";
import { X } from "lucide-react";
import { buildProfile } from "../lib/profile.js";
import { useCtl } from "./Workspace.jsx";

// Qualitative potential-energy profile: the marker is the SAME xi as the 3D scene; clicking a peak or a valley moves the molecule there (a tween, never a reset);
// closing the panel changes nothing about the reaction.
export default function EnergyProfile({ ctl, onClose, reduced }) {
  useCtl(ctl); const prof = useMemo(() => buildProfile(ctl.sys, ctl.path), [ctl.sys, ctl.path]);
  const W = 300; const H = 150; const L = 26; const R = 8; const T = 12; const B = 30; const x = (xi) => L + (xi / prof.N) * (W - L - R); const lo = -0.5; const hi = 1.15; const y = (e) => T + (1 - (e - lo) / (hi - lo)) * (H - T - B);
  const d = useMemo(() => { let s = ""; for (let i = 0; i <= 120; i += 1) { const xi = (i / 120) * prof.N; s += `${i ? "L" : "M"}${x(xi).toFixed(1)},${y(prof.curve(xi)).toFixed(1)} `; } return s; }, [prof]); // eslint-disable-line react-hooks/exhaustive-deps
  const here = ctl.xi;
  return (
    <aside className="ns-energy" data-testid="ns-energy" aria-label="Qualitative energy profile">
      <header><b>Energy profile</b><span>qualitative</span><button type="button" className="ns-x" onClick={onClose} aria-label="Close the energy profile (the reaction keeps its state)" data-testid="ns-energy-close"><X size={14} /></button></header>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Energy profile. ${prof.note} The marker shows the current position on the reaction coordinate.`}>
        <line x1={L} y1={H - B} x2={W - R} y2={H - B} className="ns-ax" /><line x1={L} y1={T} x2={L} y2={H - B} className="ns-ax" />
        <text x={(L + W - R) / 2} y={H - 4} textAnchor="middle" className="ns-axl">Reaction coordinate</text><text x={9} y={(T + H - B) / 2} textAnchor="middle" transform={`rotate(-90 9 ${(T + H - B) / 2})`} className="ns-axl">Energy</text>
        <path d={d} className="ns-curve" fill="none" />
        {prof.points.map((p) => (<g key={p.xi}><circle cx={x(p.xi)} cy={y(p.e)} r={9} className="ns-hit" tabIndex={0} role="button" aria-label={`Go to: ${p.label}`} data-testid={`ns-energy-${p.kind}-${p.xi}`} onClick={() => ctl.tweenTo(p.xi, { reduced })} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); ctl.tweenTo(p.xi, { reduced }); } }}><title>{p.label}</title></circle><circle cx={x(p.xi)} cy={y(p.e)} r={2.6} className={p.kind === "ts" ? "ns-pk" : "ns-mn"} pointerEvents="none" />
          <text x={x(p.xi)} y={p.kind === "ts" ? y(p.e) - 8 : y(p.e) + 14} textAnchor={p.xi === 0 ? "start" : p.xi === prof.N ? "end" : "middle"} className="ns-ptl" pointerEvents="none">{p.kind === "ts" ? "‡" : p.label.replace("Carbocation intermediate", "Intermediate").replace("Protonated product", "Prot. product")}</text></g>))}
        <line x1={x(here)} x2={x(here)} y1={T} y2={H - B} className="ns-now" /><circle cx={x(here)} cy={y(prof.curve(here))} r={5} className="ns-marker" data-testid="ns-energy-marker" data-xi={here.toFixed(3)} />
      </svg>
      <p>{prof.note} Heights show ordering only, not measured values.</p>
    </aside>);
}
