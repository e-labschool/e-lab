import { X as XIcon } from "lucide-react";
import { ENTHALPY_SOURCE } from "../data/chemdata.js";
import { stepEstimate } from "../lib/energy.js";

// QUALITATIVE energy profile of the step being shown.  Curve heights are schematic (no activation energies are given); the only numbers are the enthalpy-change
// ESTIMATES obtained from average bond enthalpies (bonds broken minus bonds formed), with the source named.  They are estimates for gas-phase average bonds, not measured values.
export default function EnergyProfile({ kind, X, xi, onClose }) {
  const est = stepEstimate(kind, X); const w = 300; const h = 150;
  const up = est && est.dH > 0; const hat = kind === "hat"; const tsAt = kind === "hat" ? (X === "Br" ? 0.65 : 0.4) : 0.5;
  const yR = 100; const yP = kind === "recombine" ? 128 : up ? 74 : 122; const yT = kind === "recombine" ? null : Math.min(yR, yP) - 46;
  const x0 = 24; const x1 = 276; const tx = x0 + (x1 - x0) * tsAt;
  const d = yT == null ? `M${x0},${yR} C${x0 + 90},${yR} ${x1 - 90},${yP} ${x1},${yP}` : `M${x0},${yR} C${x0 + 40},${yR} ${tx - 40},${yT} ${tx},${yT} S${x1 - 40},${yP} ${x1},${yP}`;
  const mx = x0 + (x1 - x0) * Math.max(0, Math.min(1, xi)); // marker follows progress along the x axis only (the y of the marker is read from the path)
  void hat;
  return (
    <div className="fr-card fr-energy" data-testid="fr-energy" role="group" aria-label="Energy profile (qualitative)">
      <div className="fr-card-head"><b>Energy profile (qualitative)</b><button type="button" className="fr-iconbtn" onClick={onClose} aria-label="Close the energy profile"><XIcon size={16} aria-hidden="true" /></button></div>
      <svg viewBox={`0 0 ${w} ${h}`} role="img" aria-label="Schematic energy against progress of this step">
        <line x1={x0 - 8} y1={10} x2={x0 - 8} y2={h - 14} stroke="currentColor" strokeWidth="1.2" /><line x1={x0 - 8} y1={h - 14} x2={w - 8} y2={h - 14} stroke="currentColor" strokeWidth="1.2" />
        <text x={x0 - 14} y={16} fontSize="9" textAnchor="end" fill="currentColor" transform={`rotate(-90 ${x0 - 14} 16)`}>energy</text><text x={w - 10} y={h - 3} fontSize="9" textAnchor="end" fill="currentColor">progress of the step</text>
        <path d={d} fill="none" stroke="#2563eb" strokeWidth="2.4" />
        <line x1={mx} y1={12} x2={mx} y2={h - 14} stroke="#dc2626" strokeDasharray="4 3" strokeWidth="1.5" />
        {yT != null && <text x={tx} y={yT - 5} fontSize="11" textAnchor="middle" fill="currentColor">‡</text>}
      </svg>
      {est ? <p className="fr-fine" data-testid="fr-energy-est">Estimated ΔH ≈ {est.dH > 0 ? "+" : "−"}{Math.abs(est.dH)} kJ mol⁻¹ ({est.text}). Source: {ENTHALPY_SOURCE}. {est.dH > 0 ? "Endothermic: the products are higher in energy." : "Exothermic: the products are lower in energy."} Barrier heights are not given: the curve is a sketch.</p>
        : <p className="fr-fine">Forming a bond releases energy. The height of the curve is a sketch, not a measurement, and no barrier is shown because there is none to cross in this model of radical recombination.</p>}
    </div>);
}
