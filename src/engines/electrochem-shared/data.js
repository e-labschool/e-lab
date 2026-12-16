// Shared electrochemistry data and pure helpers for the Voltaic, Electrolytic and Fuel-cell simulations (R3.2 / R1.3.5; Cambridge 9701 topics 6, 24).
// Every number a student sees is computed here from the values below, never typed into a screen.  Standard electrode potentials are at 298 K,
// 1 mol dm-3 and 100 kPa, rounded to 0.01 V; textbooks differ by up to 0.01 V, so students should quote the values in their own data booklet in an exam.
export const F = 96485;            // Faraday constant, C mol-1
export const R_GAS = 8.314;        // J K-1 mol-1
export const T_STD = 298.15;       // K
export const MOLAR_VOLUME_STP = 22.7; // dm3 mol-1 at STP (273 K, 100 kPa), as in the IB data booklet
export const NERNST_SLOPE = (R_GAS * T_STD / F) * Math.LN10; // 0.0592 V per decade at 298 K

const SUP = { 1: "⁺", 2: "²⁺", 3: "³⁺" };
export const ionLabel = (sym, z) => `${sym}${SUP[z] ?? ""}`;
export const SUB = { 0: "₀", 1: "₁", 2: "₂", 3: "₃", 4: "₄", 5: "₅", 6: "₆", 7: "₇", 8: "₈", 9: "₉" };
export const sub = (n) => String(n).split("").map((c) => SUB[c] ?? c).join("");

/** Metal | metal-ion half-cells that can be dropped into a beaker. E = standard reduction potential (V), M = molar mass (g mol-1). */
export const METALS = [
  { id: "Mg", sym: "Mg", z: 2, E: -2.37, M: 24.31, salt: "MgSO₄", metal: "#b8c0cc", sol: "#e6f0fa", ion: "#06b6d4" },
  { id: "Al", sym: "Al", z: 3, E: -1.66, M: 26.98, salt: "Al₂(SO₄)₃", metal: "#cbd5e1", sol: "#e8f1fb", ion: "#a78bfa" },
  { id: "Zn", sym: "Zn", z: 2, E: -0.76, M: 65.38, salt: "ZnSO₄", metal: "#9aa3b2", sol: "#e7f0fa", ion: "#64748b" },
  { id: "Fe", sym: "Fe", z: 2, E: -0.45, M: 55.85, salt: "FeSO₄", metal: "#6b7280", sol: "#d6ecd2", ion: "#84cc16" },
  { id: "Ni", sym: "Ni", z: 2, E: -0.26, M: 58.69, salt: "NiSO₄", metal: "#a8b0a8", sol: "#c9e8cf", ion: "#15803d" },
  { id: "Pb", sym: "Pb", z: 2, E: -0.13, M: 207.2, salt: "Pb(NO₃)₂", metal: "#6f7a8c", sol: "#eaf1fa", ion: "#d946ef" },
  { id: "Cu", sym: "Cu", z: 2, E: 0.34, M: 63.55, salt: "CuSO₄", metal: "#c4713d", sol: "#8fcdf2", ion: "#2f9bd8" },
  { id: "Ag", sym: "Ag", z: 1, E: 0.8, M: 107.87, salt: "AgNO₃", metal: "#d9dee6", sol: "#eef3fa", ion: "#f43f5e" },
];
export const metalById = (id) => METALS.find((m) => m.id === id);

const gcd = (a, b) => (b ? gcd(b, a % b) : a);
const lcm = (a, b) => (a * b) / gcd(a, b);

/** Nernst equation at 298 K (A Level extension): E = E⦵ - (0.0592 / n) log10 Q. */
export const nernst = (E0, n, Q) => E0 - (NERNST_SLOPE / n) * Math.log10(Q);

/**
 * Combine two metal | ion half-cells into a voltaic cell.  The half-cell with the MORE NEGATIVE E⦵ is the anode (oxidised, negative terminal);
 * the other is the cathode (reduced, positive terminal).  Returns everything the screens need, all computed here.
 *   concA / concC: ion concentrations (mol dm-3) used only for the Nernst extension.
 */
export function daniellCell(idA, idB, { concA = 1, concC = 1, nernstOn = false } = {}) {
  const a = metalById(idA); const b = metalById(idB);
  if (!a || !b || a.id === b.id) return { valid: false, reason: "Choose two different metals." };
  const anode = a.E < b.E ? a : b; const cathode = anode === a ? b : a;
  const n = lcm(anode.z, cathode.z);
  const nA = n / anode.z; const nC = n / cathode.z;
  const E0 = +(cathode.E - anode.E).toFixed(2);
  const [cA, cC] = anode === a ? [concA, concC] : [concC, concA]; // concA belongs to the LEFT beaker (metal a), whichever role it plays
  const Q = (cA ** nA) / (cC ** nC);
  const E = nernstOn ? nernst(E0, n, Q) : E0;
  const co = (k) => (k === 1 ? "" : String(k));
  const sy = (s) => (s.length ? s : "");
  return {
    valid: true, anode, cathode, n, nA, nC, E0, E, Q,
    dG: -(n * F * E0) / 1000, // kJ per mole of reaction as written (n electrons)
    anodeEq: `${sy(anode.sym)}(s) → ${ionLabel(anode.sym, anode.z)}(aq) + ${anode.z}e⁻`,
    cathodeEq: `${ionLabel(cathode.sym, cathode.z)}(aq) + ${cathode.z}e⁻ → ${cathode.sym}(s)`,
    overall: `${co(nA)}${anode.sym}(s) + ${co(nC)}${ionLabel(cathode.sym, cathode.z)}(aq) → ${co(nA)}${ionLabel(anode.sym, anode.z)}(aq) + ${co(nC)}${cathode.sym}(s)`,
    workings: `E⦵cell = E⦵(cathode) − E⦵(anode) = (${fmtV(cathode.E)}) − (${fmtV(anode.E)}) = ${fmtV(E0)} V`,
  };
}
export const fmtV = (v) => (v > 0 ? `+${v.toFixed(2)}` : v < 0 ? `−${Math.abs(v).toFixed(2)}` : "0.00");
export const dGText = (n, E0) => `ΔG⦵ = −nFE⦵ = −${n} × 96 485 × ${E0.toFixed(2)} = ${(-(n * F * E0) / 1000).toFixed(0)} kJ mol⁻¹`;

/** Faraday: moles of electrons = I t / F.  z = electrons per formula unit liberated (ion charge or 2 per H2 / 4 per O2 ...). */
export const electronsMol = (I, tSec) => (I * tSec) / F;
export const chargeC = (I, tSec) => I * tSec;

/**
 * Standard hydrogen electrode (SHE): Pt | H2(g, 100 kPa) | H+(aq, 1 mol dm-3).  E⦵ = 0.00 V BY DEFINITION; every other E⦵ is measured against it.
 * The SHE is always drawn on the LEFT and the metal half-cell on the RIGHT, so the voltmeter reads E⦵(metal) with its sign.
 * Negative E⦵: the metal is more reactive than H2, so it is the anode (oxidised) and the SHE is the cathode (2H+ reduced).
 * Positive E⦵: the SHE is the anode (H2 oxidised) and the metal ion is reduced at the cathode.
 */
export function sheCell(id) {
  const m = metalById(id); if (!m) return { valid: false };
  const metalIsAnode = m.E < 0; const n = lcm(2, m.z); const nM = n / m.z; const nH = n / 2;
  const co = (k) => (k === 1 ? "" : String(k)); const ion = ionLabel(m.sym, m.z);
  const anodeE = metalIsAnode ? m.E : 0; const cathodeE = metalIsAnode ? 0 : m.E;
  return {
    valid: true, metal: m, metalIsAnode, n, nM, nH, E0: m.E, Ecell: +(cathodeE - anodeE).toFixed(2),
    anodeEq: metalIsAnode ? `${m.sym}(s) → ${ion}(aq) + ${m.z}e⁻` : "H₂(g) → 2H⁺(aq) + 2e⁻",
    cathodeEq: metalIsAnode ? "2H⁺(aq) + 2e⁻ → H₂(g)" : `${ion}(aq) + ${m.z}e⁻ → ${m.sym}(s)`,
    overall: metalIsAnode ? `${co(nM)}${m.sym}(s) + ${n}H⁺(aq) → ${co(nM)}${ion}(aq) + ${co(nH)}H₂(g)` : `${co(nH)}H₂(g) + ${co(nM)}${ion}(aq) → ${n}H⁺(aq) + ${co(nM)}${m.sym}(s)`,
    workings: `E⦵cell = E⦵(cathode) − E⦵(anode) = (${fmtV(cathodeE)}) − (${fmtV(anodeE)}) = ${fmtV(+(cathodeE - anodeE).toFixed(2))} V`,
    reactsWithAcid: metalIsAnode,
  };
}

/**
 * Gibbs free energy and spontaneity for a cell (R3.2.8, R1.4; Cambridge 9701 24.2).  All numbers computed from E.
 *   dG⦵ = -nFE⦵ (kJ per mole of reaction),  dG = -nFE,  log10 K = nE⦵ / 0.0592.
 * E0: standard cell potential for the reaction as written (negative if the reverse is asked for).
 * Estart: the potential now (E0, or the Nernst value for non-standard concentrations).
 * xi (0..1): SCHEMATIC progress of a running cell towards equilibrium: log Q rises linearly from its starting value to log K, so E = Estart (1 - xi)
 * and dG slides to 0 as the cell goes flat.  (A real cell takes far longer; only the trend is the point.)
 */
export function gibbs(n, E0, { Estart = E0, xi = 0 } = {}) {
  const E = Estart * (1 - xi) + 0; // + 0 turns -0 into 0
  const dG0 = -(n * F * E0) / 1000; const dG = -(n * F * E) / 1000 + 0;
  const verdict = Math.abs(E) < 0.005 && xi > 0 ? "equilibrium" : E > 0 ? "spontaneous" : E < 0 ? "not-spontaneous" : "equilibrium";
  return { n, E0, E, dG0, dG, log10K: (n * E0) / NERNST_SLOPE, K: Math.pow(10, (n * E0) / NERNST_SLOPE), verdict };
}
export const kText = (log10K) => (Math.abs(log10K) < 3 ? `${Math.pow(10, log10K).toPrecision(2)}` : `10${String(Math.round(log10K)).split("").map((c) => ({ "-": "⁻", 0: "⁰", 1: "¹", 2: "²", 3: "³", 4: "⁴", 5: "⁵", 6: "⁶", 7: "⁷", 8: "⁸", 9: "⁹" }[c])).join("")}`);
