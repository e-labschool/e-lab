import { F, daniellCell, ionLabel, sub } from "../electrochem-shared/data.js";

// VOLTAIC CELLS -- Primary (not rechargeable) and Secondary (rechargeable).  Pure model: no React.  R3.2.5-R3.2.7, R3.2.12-14; Cambridge 9701 24.2.
// Half-equations are stored as [left, right] so the charging reaction is the exact reverse of the discharging one (never typed twice).
const eq = (pair) => `${pair[0]} → ${pair[1]}`;
const rev = (pair) => [pair[1], pair[0]];
export const halfEq = eq; export const reverse = rev;

/** Types that share one single-container layout (anode | separator | cathode in one electrolyte).  E = nominal cell voltage (V). */
export const PRIMARY_TYPES = [
  { id: "daniell", name: "Two half-cells", short: "Zn / Cu style", layout: "salt", rechargeable: false,
    use: "the laboratory cell with a salt bridge: any two metals", note: "Pick any two metals. The more reactive one (more negative E⦵) is the anode." },
  { id: "zinc-carbon", name: "Zinc–carbon (dry cell)", short: "Zn–C", layout: "single", rechargeable: false, E: 1.5,
    anode: ["Zn", "Zn²⁺ + 2e⁻"], cathode: ["2MnO₂ + 2NH₄⁺ + 2e⁻", "Mn₂O₃ + 2NH₃ + H₂O"],
    overall: "Zn + 2MnO₂ + 2NH₄⁺ → Zn²⁺ + Mn₂O₃ + 2NH₃ + H₂O", electrolyte: "NH₄Cl / ZnCl₂ paste", anodeName: "Zinc case", cathodeName: "Carbon rod in MnO₂ paste",
    ions: [{ s: "NH₄⁺", q: 1, c: "#7c3aed" }, { s: "Cl⁻", q: -1, c: "#16a34a" }], use: "torches, clocks, remote controls", fact: "Cheap, but the acidic paste slowly eats the zinc case, so old cells leak." },
  { id: "alkaline", name: "Alkaline (Zn–MnO₂)", short: "Alkaline", layout: "single", rechargeable: false, E: 1.5,
    anode: ["Zn + 2OH⁻", "ZnO + H₂O + 2e⁻"], cathode: ["2MnO₂ + H₂O + 2e⁻", "Mn₂O₃ + 2OH⁻"],
    overall: "Zn + 2MnO₂ → ZnO + Mn₂O₃", electrolyte: "KOH(aq)", anodeName: "Zinc powder", cathodeName: "MnO₂ and graphite",
    ions: [{ s: "OH⁻", q: -1, c: "#16a34a" }, { s: "K⁺", q: 1, c: "#f59e0b" }], use: "toys, cameras, radios", fact: "Zinc powder has a large surface area, so it gives more current and lasts longer than the dry cell." },
  { id: "silver-oxide", name: "Silver oxide (button)", short: "Ag₂O button", layout: "single", rechargeable: false, E: 1.55,
    anode: ["Zn + 2OH⁻", "ZnO + H₂O + 2e⁻"], cathode: ["Ag₂O + H₂O + 2e⁻", "2Ag + 2OH⁻"],
    overall: "Zn + Ag₂O → ZnO + 2Ag", electrolyte: "KOH(aq)", anodeName: "Zinc", cathodeName: "Silver(I) oxide",
    ions: [{ s: "OH⁻", q: -1, c: "#16a34a" }, { s: "K⁺", q: 1, c: "#f59e0b" }], use: "watches, hearing aids", fact: "A very steady voltage for its whole life, which is why watches use it." },
  { id: "lithium", name: "Lithium (Li–MnO₂)", short: "Li primary", layout: "single", rechargeable: false, E: 3.0,
    anode: ["Li", "Li⁺ + e⁻"], cathode: ["MnO₂ + Li⁺ + e⁻", "LiMnO₂"],
    overall: "Li + MnO₂ → LiMnO₂", electrolyte: "Li salt in an organic solvent (no water)", anodeName: "Lithium metal", cathodeName: "MnO₂",
    ions: [{ s: "Li⁺", q: 1, c: "#ef4444" }], use: "cameras, memory back-up, key fobs", fact: "Lithium is the most reactive metal in the series, so it gives about 3 V from one cell. It reacts violently with water, so the electrolyte has none." },
];

export const SECONDARY_TYPES = [
  { id: "lead-acid", name: "Lead–acid", short: "Lead–acid", layout: "single", rechargeable: true, Epos: 1.69, Eneg: -0.36,
    anode: ["Pb + SO₄²⁻", "PbSO₄ + 2e⁻"], cathode: ["PbO₂ + 4H⁺ + SO₄²⁻ + 2e⁻", "PbSO₄ + 2H₂O"],
    overall: "Pb + PbO₂ + 2H₂SO₄ ⇌ 2PbSO₄ + 2H₂O", electrolyte: "H₂SO₄(aq)", anodeName: "Lead (−)", cathodeName: "Lead(IV) oxide (+)",
    ions: [{ s: "H⁺", q: 1, c: "#f59e0b" }, { s: "SO₄²⁻", q: -2, c: "#16a34a" }], use: "car starter batteries", gauge: { label: "Acid concentration", hi: "dense: charged", lo: "dilute: flat" },
    fact: "Six cells in series give about 12 V. Both plates turn to PbSO₄ as it discharges, and the acid becomes more dilute, so a hydrometer shows the charge." },
  { id: "li-ion", name: "Lithium-ion", short: "Li-ion", layout: "single", rechargeable: true, E: 3.7,
    anode: ["LiC₆", "C₆ + Li⁺ + e⁻"], cathode: ["CoO₂ + Li⁺ + e⁻", "LiCoO₂"],
    overall: "LiC₆ + CoO₂ ⇌ C₆ + LiCoO₂", electrolyte: "Li salt in an organic solvent", anodeName: "Graphite holding Li (−)", cathodeName: "LiCoO₂ layers (+)",
    ions: [{ s: "Li⁺", q: 1, c: "#ef4444" }], use: "phones, laptops, electric cars", gauge: { label: "Li⁺ stored in the graphite", hi: "full", lo: "empty" }, layered: true,
    fact: "No metal is plated or dissolved. Li⁺ ions simply shuttle between the layers of two solids, so it can be charged hundreds of times." },
  { id: "ni-cd", name: "Nickel–cadmium", short: "Ni–Cd", layout: "single", rechargeable: true, E: 1.2,
    anode: ["Cd + 2OH⁻", "Cd(OH)₂ + 2e⁻"], cathode: ["2NiO(OH) + 2H₂O + 2e⁻", "2Ni(OH)₂ + 2OH⁻"],
    overall: "Cd + 2NiO(OH) + 2H₂O ⇌ Cd(OH)₂ + 2Ni(OH)₂", electrolyte: "KOH(aq)", anodeName: "Cadmium (−)", cathodeName: "NiO(OH) (+)",
    ions: [{ s: "OH⁻", q: -1, c: "#16a34a" }, { s: "K⁺", q: 1, c: "#f59e0b" }], use: "power tools, emergency lighting", gauge: { label: "Charge", hi: "full", lo: "flat" },
    fact: "Tough and long-lived, but cadmium is toxic, so it is being replaced by Ni–MH and Li-ion." },
  { id: "ni-mh", name: "Nickel–metal hydride", short: "Ni–MH", layout: "single", rechargeable: true, E: 1.2,
    anode: ["MH + OH⁻", "M + H₂O + e⁻"], cathode: ["NiO(OH) + H₂O + e⁻", "Ni(OH)₂ + OH⁻"],
    overall: "MH + NiO(OH) ⇌ M + Ni(OH)₂", electrolyte: "KOH(aq)", anodeName: "Metal hydride, MH (−)", cathodeName: "NiO(OH) (+)",
    ions: [{ s: "OH⁻", q: -1, c: "#16a34a" }, { s: "K⁺", q: 1, c: "#f59e0b" }], use: "rechargeable AA cells, hybrid cars", gauge: { label: "Charge", hi: "full", lo: "flat" },
    fact: "M is a metal alloy that soaks up hydrogen atoms. No toxic cadmium, and more energy per kilogram than Ni–Cd." },
];

/** Third tab: measuring standard electrode potentials against the standard hydrogen electrode (see sheCell in electrochem-shared/data.js). */
export const SHE_TYPES = [{ id: "she", name: "Standard hydrogen electrode", short: "SHE", layout: "she", rechargeable: false, use: "the reference half-cell: E⦵ = 0.00 V by definition" }];
export const typesFor = (tab) => (tab === "primary" ? PRIMARY_TYPES : tab === "she" ? SHE_TYPES : SECONDARY_TYPES);
export const typeById = (tab, id) => typesFor(tab).find((t) => t.id === id) ?? typesFor(tab)[0];

/** Terminal polarity never changes; WHICH ELECTRODE IS THE ANODE does.  On discharge the negative terminal is the anode (oxidation);
 *  on charge, oxidation happens at the positive terminal, so the positive electrode is the anode. */
export function roles(mode) {
  return mode === "charge"
    ? { anodeTerminal: "+", cathodeTerminal: "−", kind: "electrolytic" }
    : { anodeTerminal: "−", cathodeTerminal: "+", kind: "voltaic" };
}

/** Half-equations as they happen NOW.  Discharge: as stored.  Charge: each stored half-equation reversed, and the labels swap. */
export function currentEquations(t, mode) {
  if (t.layout === "salt" || t.layout === "she") return null;
  if (mode === "charge") return { negative: { label: "Cathode (−): reduction", text: eq(rev(t.anode)), kind: "re" }, positive: { label: "Anode (+): oxidation", text: eq(rev(t.cathode)), kind: "ox" }, overall: t.overall.replace("⇌", "←").replace("→", "←") };
  return { negative: { label: "Anode (−): oxidation", text: eq(t.anode), kind: "ox" }, positive: { label: "Cathode (+): reduction", text: eq(t.cathode), kind: "re" }, overall: t.overall.replace("⇌", "→") };
}

/** Nominal cell voltage (V).  Lead-acid is computed from the two electrode potentials. */
export function nominalE(t) {
  if (t.Epos != null) return +(t.Epos - t.Eneg).toFixed(2);
  return t.E ?? null;
}
/** Schematic terminal voltage against state of charge (0..1): flat plateau with a fall-off at the very end.  Not measured data. */
export function terminalV(t, soc, mode) {
  const E = nominalE(t); if (E == null) return 0;
  if (mode === "charge") return +(E * (1.06 + 0.06 * soc)).toFixed(2);          // the charger must push harder than the cell's own EMF
  const knee = soc < 0.08 ? soc / 0.08 : 1;
  return +(E * (0.94 + 0.08 * soc) * (0.55 + 0.45 * knee)).toFixed(2);
}

export function createState(tab = "primary") {
  const t = typesFor(tab)[0];
  return {
    tab, typeId: t.id, mode: "discharge", closed: tab === "she", load: "lamp",       // load: lamp | voltmeter
    a: tab === "she" ? "Zn" : "Zn", b: "Cu", nernst: false, concA: 1, concB: 1,
    soc: tab === "secondary" ? 0.8 : 1,                                       // state of charge / reactant remaining (0..1)
    extent: 0,                                                                // daniell: how far the reaction has gone (0..1)
    bridgeConnected: true, elapsed: 0, cycles: 0, flat: false, full: false, note: "", reverse: false,
  };
}

export const RATE = 0.045; // fraction of the store used per second of simulated time at full load
export function tick(s, dt) {
  if (!s.closed) return s;
  const t = typeById(s.tab, s.typeId);
  const next = { ...s, elapsed: s.elapsed + dt };
  if (t.layout === "she") return next;                                       // a high-resistance voltmeter: nothing is used up
  if (t.layout === "salt") {
    if (s.load === "voltmeter" || s.reverse || s.bridgeConnected === false || s.extent >= 1) return next;                                   // a voltmeter draws almost no current
    const c = daniellCell(s.a, s.b); if (!c.valid) return next;
    next.extent = Math.min(1, s.extent + dt * 0.02); return next;
  }
  if (s.tab === "primary") {
    next.soc = Math.max(0, s.soc - dt * RATE); next.flat = next.soc <= 0; if (next.flat) next.closed = false; return next;
  }
  if (s.mode === "discharge") {
    next.soc = Math.max(0, s.soc - dt * RATE); next.full = false;
    if (next.soc <= 0) { next.flat = true; next.closed = false; }
  } else {
    const was = s.soc; next.soc = Math.min(1, s.soc + dt * RATE); next.flat = false;
    if (next.soc >= 1) { next.full = true; next.closed = false; if (was < 1) next.cycles = s.cycles + 1; }
  }
  return next;
}

export function describeState(s) {
  const t = typeById(s.tab, s.typeId);
  if (t.layout === "salt") { const c = daniellCell(s.a, s.b); return { E: c.valid ? c.E : 0, cell: c }; }
  const E = s.closed || s.load === "voltmeter" ? terminalV(t, s.soc, s.mode) : terminalV(t, s.soc, s.mode);
  return { E, cell: null, t };
}
export { F, ionLabel, sub };
