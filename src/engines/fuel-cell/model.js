import { F } from "../electrochem-shared/data.js";

// FUEL CELLS -- pure model (R1.3.5, R3.2.6; Cambridge 9701 24.2).  The fuel and oxygen are SUPPLIED CONTINUOUSLY, so unlike a battery it can run while supplies are replenished.
// Thermodynamic data (kJ mol-1, 298 K, from standard tables):  dGf: H2O(l) -237.1, CO2(g) -394.4, CH3OH(l) -166.6;  dHf: H2O(l) -285.8, CO2(g) -393.5, CH3OH(l) -238.7.
const GF = { H2O: -237.1, CO2: -394.4, CH3OH: -166.6 }; const HF = { H2O: -285.8, CO2: -393.5, CH3OH: -238.7 };

export const FUEL_TYPES = [
  { id: "h2-acid", name: "H₂ / O₂ (acidic, PEM)", short: "Hydrogen · acid", fuel: "H₂", carrier: "H⁺", dir: "toCathode", water: "cathode", ions: [{ s: "H⁺", q: 1, c: "#f59e0b" }],
    anode: ["H₂", "2H⁺ + 2e⁻"], cathode: ["O₂ + 4H⁺ + 4e⁻", "2H₂O"], aMul: 2, overall: "2H₂ + O₂ → 2H₂O", electrolyte: "proton exchange membrane (acidic polymer)",
    n: 4, dG: 2 * GF.H2O, dH: 2 * HF.H2O, temp: "about 80 °C", use: "cars, buses, forklifts", product: "water only", co2: false,
    fact: "The membrane lets H⁺ through but blocks electrons, so the electrons must take the wire. Platinum catalyses both electrodes." },
  { id: "h2-alk", name: "H₂ / O₂ (alkaline)", short: "Hydrogen · alkaline", fuel: "H₂", carrier: "OH⁻", dir: "toAnode", water: "anode", ions: [{ s: "OH⁻", q: -1, c: "#16a34a" }],
    anode: ["H₂ + 2OH⁻", "2H₂O + 2e⁻"], cathode: ["O₂ + 2H₂O + 4e⁻", "4OH⁻"], aMul: 2, overall: "2H₂ + O₂ → 2H₂O", electrolyte: "KOH(aq)",
    n: 4, dG: 2 * GF.H2O, dH: 2 * HF.H2O, temp: "about 70 °C", use: "the Apollo moon missions and spacecraft", product: "water only", co2: false,
    fact: "Here the charge carrier is OH⁻, which travels from cathode to anode, so the water forms at the ANODE, not the cathode. Same overall equation, same E⦵." },
  { id: "methanol", name: "Methanol (acidic)", short: "Methanol", fuel: "CH₃OH", carrier: "H⁺", dir: "toCathode", water: "cathode", ions: [{ s: "H⁺", q: 1, c: "#f59e0b" }],
    anode: ["2CH₃OH + 2H₂O", "2CO₂ + 12H⁺ + 12e⁻"], cathode: ["3O₂ + 12H⁺ + 12e⁻", "6H₂O"], aMul: 1, overall: "2CH₃OH + 3O₂ → 2CO₂ + 4H₂O", electrolyte: "proton exchange membrane (acidic polymer)",
    n: 12, dG: 2 * GF.CO2 + 4 * GF.H2O - 2 * GF.CH3OH, dH: 2 * HF.CO2 + 4 * HF.H2O - 2 * HF.CH3OH, temp: "50–120 °C", use: "small portable chargers", product: "water and carbon dioxide", co2: true,
    fact: "Methanol is a liquid, so it is easy to carry and refuel. But it makes CO₂, and the reaction is slower, so it needs more platinum." },
  { id: "sofc", name: "Solid oxide (SOFC)", short: "Solid oxide", fuel: "H₂", carrier: "O²⁻", dir: "toAnode", water: "anode", ions: [{ s: "O²⁻", q: -2, c: "#dc2626" }],
    anode: ["H₂ + O²⁻", "H₂O + 2e⁻"], cathode: ["O₂ + 4e⁻", "2O²⁻"], aMul: 2, overall: "2H₂ + O₂ → 2H₂O", electrolyte: "solid ceramic that conducts O²⁻ ions",
    n: 4, dG: null, dH: null, temp: "600–1000 °C", use: "power stations, buildings", product: "water (vapour)", co2: false, fixedE: "≈ 1 V at working temperature",
    fact: "Oxide ions move through a hot ceramic from cathode to anode. The heat lets it burn other fuels too (natural gas, CO), and the waste heat can be reused." },
];
export const fuelById = (id) => FUEL_TYPES.find((f) => f.id === id) ?? FUEL_TYPES[0];

/** E⦵cell = -ΔG⦵ / (nF).  Computed from the tabulated ΔGf values above, not typed in. */
export function standardE(t) { return t.dG == null ? null : +(-(t.dG * 1000) / (t.n * F)).toFixed(2); }
/** Maximum theoretical efficiency = ΔG / ΔH (both negative). */
export function maxEfficiency(t) { return t.dG == null ? null : Math.round((t.dG / t.dH) * 1000) / 10; }
export const eqText = (pair) => `${pair[0]} → ${pair[1]}`;
export function equations(t) {
  const aText = t.aMul === 2 ? [`2${wrap(t.anode[0])}`, `2${wrap(t.anode[1])}`] : t.anode; // balanced for 4 electrons (H2 types)
  const anode = t.aMul === 2 ? scaleHalf(t.anode, 2) : t.anode;
  return { anode: eqText(anode), cathode: eqText(t.cathode), overall: t.overall, aText };
}
const wrap = (s) => s;
function scaleHalf(pair, k) { const f = (side) => side.split(" + ").map((x) => { const m = x.match(/^(\d*)(.*)$/); const c = m[1] === "" ? 1 : +m[1]; return `${c * k === 1 ? "" : c * k}${m[2]}`; }).join(" + "); return [f(pair[0]), f(pair[1])]; }

/** Output depends on the LIMITING supply: with no fuel or no oxygen there is no reaction at all. */
export function output(s) {
  const fuel = s.fuelOn && s.tank > 0 ? s.fuelFlow : 0; const ox = s.o2On ? s.o2Flow : 0;
  const level = Math.min(fuel, ox) / 100; const load = s.loadOn ? 1 : 0;
  const reason = !fuel && !ox ? "No fuel or oxygen" : !fuel ? (s.tank <= 0 ? "Fuel tank empty" : "No fuel supplied") : !ox ? "No oxygen supplied" : !load ? "Load disconnected" : "";
  return { level, current: level * load, reason, limiting: fuel === 0 && ox === 0 ? "both" : fuel < ox ? "fuel" : ox < fuel ? "oxygen" : "none", lit: level * load > 0 };
}
export function createState() { return { id: "h2-acid", fuelOn: true, o2On: true, fuelFlow: 70, o2Flow: 70, loadOn: true, water: 0, tank: 1, t: 0, showCompare: false }; }
export function tick(s, dt) {
  const o = output(s); if (o.current <= 0) return s;
  const used = Math.min(dt * o.current, s.tank / 0.012);
  return { ...s, t: s.t + used / o.current, water: s.water + used, tank: Math.max(0, s.tank - used * 0.012) < 1e-10 ? 0 : s.tank - used * 0.012 };
}
