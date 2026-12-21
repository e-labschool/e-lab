import { F, MOLAR_VOLUME_STP, fmtV, ionLabel } from "../electrochem-shared/data.js";

// ELECTROLYTIC CELLS -- pure model (R3.2.8, R3.2.15, R3.2.16; Cambridge 9701 24.1).  No React.
// An electrolytic cell turns electrical energy into chemical change: the supply's NEGATIVE terminal feeds the CATHODE (reduction) and its POSITIVE
// terminal takes electrons from the ANODE (oxidation).  Products are decided by RULES (below), so every outcome has a stated reason.
const E_WATER_RED = -0.83; // 2H2O + 2e- -> H2 + 2OH-   (1 mol dm-3 OH-)
const E_O2 = 1.23;         // O2 + 4H+ + 4e- -> 2H2O

const HALIDES = {
  Cl: { gas: "Cl₂", E: 1.36, look: "pale green-yellow gas that bleaches damp litmus paper", col: "#bef264" },
  Br: { gas: "Br₂", E: 1.07, look: "red-brown vapour / orange solution", col: "#fb923c" },
  I: { gas: "I₂", E: 0.54, look: "brown solution (iodine); blue-black with starch", col: "#92400e" },
};

/** The electrolytes a student can choose.  `ions` are drawn as particles (s = label, q = charge sign, c = colour). */
export const ELECTROLYTES = [
  { id: "molten-nacl", group: "Molten (no water)", name: "Molten NaCl", state: "molten", cation: { sym: "Na", z: 1, E: -2.71, M: 22.99, col: "#94a3b8", look: "silvery liquid sodium" }, anion: { sym: "Cl", z: 1 }, note: "Heated above 801 °C so the ions can move. Only Na⁺ and Cl⁻ are present, so there is no choice." },
  { id: "molten-pbbr2", group: "Molten (no water)", name: "Molten PbBr₂", state: "molten", cation: { sym: "Pb", z: 2, E: -0.13, M: 207.2, col: "#64748b", look: "grey liquid lead" }, anion: { sym: "Br", z: 1 }, note: "A classic school demonstration: lead and bromine vapour." },
  { id: "molten-al2o3", group: "Molten (no water)", name: "Molten Al₂O₃ in cryolite", state: "molten", cation: { sym: "Al", z: 3, E: -1.66, M: 26.98, col: "#cbd5e1", look: "molten aluminium collects at the bottom" }, anion: { sym: "O", z: 2, oxide: true }, carbon: true, note: "The Hall–Héroult process. Cryolite lowers the melting point; the carbon anodes burn away in the oxygen and must be replaced." },
  { id: "aq-nacl", group: "Aqueous solutions", name: "NaCl(aq)", state: "aq", cation: { sym: "Na", z: 1, E: -2.71, M: 22.99 }, anion: { sym: "Cl", z: 1 }, concSlider: true, note: "Water takes part. Slide the concentration to see the illustrated anode product change. The 1 M crossover is a teaching simplification; actual selectivity depends on electrodes, pH and overpotential." },
  { id: "aq-ki", group: "Aqueous solutions", name: "KI(aq)", state: "aq", cation: { sym: "K", z: 1, E: -2.93, M: 39.1 }, anion: { sym: "I", z: 1 }, note: "Iodide is oxidised more easily than water at any concentration." },
  { id: "aq-cuso4", group: "Aqueous solutions", name: "CuSO₄(aq)", state: "aq", cation: { sym: "Cu", z: 2, E: 0.34, M: 63.55, col: "#c4713d", look: "pink-brown copper coats the cathode" }, anion: { sym: "SO₄", z: 2, spectator: true }, activeOK: true, note: "Choose graphite (inert) or copper (active) electrodes: the anode product changes completely." },
  { id: "aq-agno3", group: "Aqueous solutions", name: "AgNO₃(aq)", state: "aq", cation: { sym: "Ag", z: 1, E: 0.8, M: 107.87, col: "#e2e8f0", look: "silvery-white crystals of silver" }, anion: { sym: "NO₃", z: 1, spectator: true }, activeOK: true, note: "Silver ions are very easy to reduce." },
  { id: "aq-h2so4", group: "Aqueous solutions", name: "Dilute H₂SO₄", state: "aq", cation: { sym: "H", z: 1, E: 0.0, M: 1.008 }, anion: { sym: "SO₄", z: 2, spectator: true }, acid: true, note: "Effectively the electrolysis of water: H₂ and O₂ in a 2 : 1 ratio." },
];
export const APPLICATIONS = [
  { id: "copper-refining", name: "Refine copper", base: "aq-cuso4", tag: "Impure copper anode → pure copper cathode", anodeLabel: "Impure Cu", cathodeLabel: "Pure Cu", active: true },
  { id: "silver-plating", name: "Silver-plate a spoon", base: "aq-agno3", tag: "Silver anode, the spoon is the cathode", anodeLabel: "Silver bar", cathodeLabel: "Spoon", active: true, spoon: true },
];
export const electrolyteById = (id) => ELECTROLYTES.find((e) => e.id === id) ?? ELECTROLYTES[0];
export const applicationById = (id) => APPLICATIONS.find((a) => a.id === id) ?? null;

/** What happens at each electrode, with the reason.  opts: { conc (mol dm-3, NaCl only), active (bool), application id }  */
export function outcome(id, { conc = 4, active = false } = {}) {
  const e = electrolyteById(id); const c = e.cation; const a = e.anion;
  const eqM = `${ionLabel(c.sym, c.z)}${e.state === "aq" ? "(aq)" : "(l)"} + ${c.z === 1 ? "" : c.z}e⁻ → ${c.sym}(${e.state === "aq" ? "s" : "l"})`;
  let cat; let why;
  if (e.state === "molten" || c.E > 0 && !e.acid) {
    cat = { kind: "metal", product: c.sym, eq: eqM, ePerMol: c.z, M: c.M, col: c.col, look: c.look, E: c.E, state: e.state === "molten" ? "l" : "s" };
    why = e.state === "molten" ? `Only ${ionLabel(c.sym, c.z)} can be reduced here, so ${c.sym} forms.`
      : `${ionLabel(c.sym, c.z)} (${fmtV(c.E)} V) is easier to reduce than water (${fmtV(E_WATER_RED)} V), so ${c.sym} is deposited.`;
  } else if (e.acid) {
    cat = { kind: "gas", product: "H₂", eq: "2H⁺(aq) + 2e⁻ → H₂(g)", ePerMol: 2, E: 0, look: "colourless gas that burns with a squeak", col: "#e0f2fe" };
    why = "H⁺ ions are reduced to hydrogen gas.";
  } else {
    cat = { kind: "gas", product: "H₂", eq: "2H₂O(l) + 2e⁻ → H₂(g) + 2OH⁻(aq)", ePerMol: 2, E: E_WATER_RED, look: "colourless gas (squeaky pop); the solution turns alkaline near the cathode", col: "#e0f2fe", makesOH: true };
    why = `${ionLabel(c.sym, c.z)} (${fmtV(c.E)} V) is much harder to reduce than water (${fmtV(E_WATER_RED)} V), so water is reduced instead: H₂ forms and OH⁻ builds up.`;
  }
  let an;
  if (active && e.activeOK) {
    an = { kind: "dissolve", product: `${c.sym}²⁺`.replace("Ag²⁺", "Ag⁺"), eq: `${c.sym}(s) → ${ionLabel(c.sym, c.z)}(aq) + ${c.z === 1 ? "" : c.z}e⁻`, ePerMol: c.z, M: c.M, E: c.E, look: "the anode slowly wears away", col: c.col };
    why = why; // cathode reason unchanged
    an.why = `An active ${c.sym} anode is itself oxidised (${fmtV(c.E)} V) far more easily than water (${fmtV(E_O2)} V) or the anion, so the electrode dissolves and ${ionLabel(c.sym, c.z)} is replaced as fast as it is used.`;
  } else if (a.oxide) {
    an = { kind: "gas", product: "CO₂", eq: "C(s) + 2O²⁻(l) → CO₂(g) + 4e⁻", ePerMol: 4, E: null, look: "carbon dioxide evolves; the hot carbon anode is consumed", col: "#fee2e2", why: "Oxide ions discharge at the hot carbon anode. The idealised net anode reaction consumes carbon and produces CO₂ (some CO may form in practice)." };
  } else if (HALIDES[a.sym] && (e.state === "molten" || a.sym !== "Cl" || conc >= 1)) {
    const h = HALIDES[a.sym];
    an = { kind: a.sym === "I" && e.state === "aq" ? "solute" : "gas", M: a.sym === "I" ? 253.8 : undefined, product: h.gas, eq: `2${a.sym}⁻(${e.state === "aq" ? "aq" : "l"}) → ${h.gas}(${a.sym === "I" && e.state === "aq" ? "aq" : "g"}) + 2e⁻`, ePerMol: 2, E: h.E, look: h.look, col: h.col,
      why: e.state === "molten" ? `Only ${a.sym}⁻ can be oxidised here, so ${h.gas} forms.`
        : a.sym === "Cl" ? `At high concentration of Cl⁻, chloride is oxidised in preference to water (O₂ needs a large extra voltage at graphite), so Cl₂ forms.`
          : `${a.sym}⁻ (${fmtV(h.E)} V) is oxidised more easily than water (${fmtV(E_O2)} V), so ${h.gas} forms.` };
  } else {
    an = { kind: "gas", product: "O₂", eq: "2H₂O(l) → O₂(g) + 4H⁺(aq) + 4e⁻", ePerMol: 4, E: E_O2, look: "colourless gas that relights a glowing splint; the solution becomes acidic near the anode", col: "#fee2e2", makesH: true,
      why: e.id === "aq-nacl" ? "In DILUTE chloride the Cl⁻ is too sparse, so water is oxidised and O₂ forms."
        : "The anions are not oxidised, so water is oxidised: O₂ and H⁺ form." };
    if (a.sym === "SO₄") an.why = "Sulfate ions are not oxidised (S is already +6), so water is oxidised: O₂ and H⁺ form.";
    if (a.sym === "NO₃") an.why = "Nitrate ions are not oxidised (N is already +5), so water is oxidised: O₂ and H⁺ form.";
  }
  // Minimum applied voltage: E⦵cell = E⦵(cathode) - E⦵(anode), as a REDUCTION potential for the anode couple.
  const Ec = cat.E; const Ea = an.E;
  const Emin = Ec != null && Ea != null ? +(Ec - Ea).toFixed(2) : null;
  // The overall equation: scale the two half-equations to the same number of electrons.
  const nE = cat.ePerMol * an.ePerMol / gcd(cat.ePerMol, an.ePerMol);
  return {
    electrolyte: e, cathode: cat, anode: an, whyCathode: why, whyAnode: an.why, Emin, active: !!(active && e.activeOK),
    nCath: nE / cat.ePerMol, nAn: nE / an.ePerMol, nE,
    workings: Emin == null ? null : `E⦵cell = E⦵(cathode) − E⦵(anode) = (${fmtV(Ec)}) − (${fmtV(Ea)}) = ${fmtV(Emin)} V`,
    spontaneous: Emin != null && Emin > 0,
    dG: Emin == null ? null : -(nE * F * Emin) / 1000,
  };
}
/** The competing half-reactions at each electrode (for the "Why these products?" table).  `wins` marks the one that actually happens. */
export function competition(res) {
  const e = res.electrolyte; const c = e.cation; const a = e.anion; const cat = res.cathode; const an = res.anode;
  const cath = e.state === "molten"
    ? [{ label: cat.eq.replace(/\((l|aq|s|g)\)/g, ""), E: c.E, wins: true }]
    : [{ label: `${ionLabel(c.sym, c.z)} + ${c.z === 1 ? "" : c.z}e⁻ → ${c.sym}`, E: c.E, wins: cat.kind === "metal" || (e.acid && cat.E === 0) }, { label: "2H₂O + 2e⁻ → H₂ + 2OH⁻", E: E_WATER_RED, wins: !e.acid && cat.kind === "gas" }].filter((r) => !(e.acid && r.label.startsWith("2H₂O")));
  if (e.acid) cath[0].label = "2H⁺ + 2e⁻ → H₂";
  let anode;
  if (e.state === "molten") anode = [{ label: an.eq.replace(/\((l|aq|s|g)\)/g, ""), E: an.E, wins: true }];
  else {
    anode = [];
    if (res.active) anode.push({ label: `${c.sym} → ${ionLabel(c.sym, c.z)} + ${c.z === 1 ? "" : c.z}e⁻`, E: c.E, wins: true });
    if (HALIDES[a.sym]) anode.push({ label: `2${a.sym}⁻ → ${HALIDES[a.sym].gas} + 2e⁻`, E: HALIDES[a.sym].E, wins: !res.active && an.product === HALIDES[a.sym].gas });
    else anode.push({ label: `${a.sym}${a.z === 1 ? "⁻" : "²⁻"} is not oxidised`, E: null, wins: false });
    anode.push({ label: "2H₂O → O₂ + 4H⁺ + 4e⁻", E: E_O2, wins: !res.active && an.product === "O₂" });
  }
  return { cathode: cath, anode };
}
const gcd = (a, b) => (b ? gcd(b, a % b) : a);

/** Faraday's laws: everything liberated by current I (A) flowing for t (s). */
export function amounts(res, I, tSec) {
  return amountsFromCharge(res, I * tSec);
}
export function amountsFromCharge(res, Q) {
  const ne = Q / F;
  const one = (side) => {
    const mol = ne / side.ePerMol; const o = { mol, ePerMol: side.ePerMol, product: side.product, kind: side.kind };
    if (side.kind === "metal" || side.kind === "dissolve" || side.kind === "solute") o.mass = mol * side.M;
    if (side.kind === "gas") o.volume = mol * MOLAR_VOLUME_STP;
    return o;
  };
  return { Q, ne, cathode: one(res.cathode), anode: one(res.anode) };
}
export const fmtAmount = (o) => (o.mass != null ? `${o.mass >= 1 ? o.mass.toFixed(2) : o.mass.toFixed(3)} g` : o.volume != null ? `${o.volume >= 1 ? o.volume.toFixed(2) : o.volume.toFixed(3)} dm³` : "");

export function createState() {
  return { id: "aq-nacl", app: null, conc: 4, active: false, I: 2, t: 0, charge: 0, on: false, showAmounts: false, note: "", speed: 60 };
}
export function currentOutcome(s) {
  const app = applicationById(s.app);
  const id = app ? app.base : s.id;
  return outcome(id, { conc: s.conc, active: app ? true : s.active });
}
export function runAmounts(res, s) { return amountsFromCharge(res, s.charge ?? 0); }
export function tick(s, dt) { const elapsed = dt * s.speed; return s.on ? { ...s, t: s.t + elapsed, charge: (s.charge ?? 0) + s.I * elapsed } : s; }
