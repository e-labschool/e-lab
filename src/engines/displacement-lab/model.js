// DISPLACEMENT & REACTIVITY LAB -- pure model, no React.  R3.2.2-R3.2.4 (reactivity series from E⦵), Cambridge 9701 topic 6.
// Standard thermodynamic model: E⦵ determines the predicted reaction/equation/voltage, not the kinetics. Animations are illustrative.
import { METALS, metalById, daniellCell, sheCell, ionLabel } from "../electrochem-shared/data.js";

export const STRIPS = METALS;              // eight metals: Mg Al Zn Fe Ni Pb Cu Ag (data booklet values, 0.01 V)
export const SOLUTIONS = METALS;           // the matching salt solutions, 1 mol dm-3
/** Solution colours: only Cu²⁺ (blue), Fe²⁺ and Ni²⁺ (green) are coloured; the rest look colourless. */
export const SOL_COL = Object.fromEntries(METALS.map((m) => [m.id, m.sol]));
/** What the metal looks like when it plates out of solution. */
export const DEPOSIT = { Mg: "#b8c0cc", Al: "#cbd5e1", Zn: "#9aa3b2", Fe: "#57534e", Ni: "#a8b0a8", Pb: "#6f7a8c", Cu: "#c4713d", Ag: "#e5e7eb" };
export const DEPOSIT_WORDS = { Cu: "red-brown copper coats the strip", Ag: "silvery crystals grow on the strip", Fe: "dark grey iron coats the strip", Pb: "grey lead crystals grow on the strip", Zn: "grey zinc coats the strip", Ni: "grey nickel coats the strip", Mg: "grey magnesium coats the strip", Al: "grey aluminium coats the strip" };

/** Does strip M displace the metal in solution N?  Yes only when E⦵(M) < E⦵(N): M is the more reactive and becomes the anode. */
export function test(stripId, ionId) {
  if (stripId === ionId) return { same: true, react: false };
  const c = daniellCell(stripId, ionId); const react = c.anode.id === stripId;
  const strip = metalById(stripId); const ion = metalById(ionId);
  return { same: false, react, E0: c.E0, strip, ion, cell: c, rate: react ? 0.25 : 0 };
}
/** Progress 0..1 of a reaction started at t0 (simulated seconds); constant illustrative rate, not derived from E⦵. */
export const progress = (r, t0, now) => (r.react && t0 != null ? Math.max(0, Math.min(1, (now - t0) * r.rate)) : 0);
export const colourAt = (stripId, ionId, xi) => { const r = test(stripId, ionId); return { from: SOL_COL[ionId], to: r.react ? SOL_COL[stripId] : SOL_COL[ionId], xi }; };

/** Reactivity order built ONLY from strips tested against every other solution: the more ions a metal displaces, the more reactive it is. */
export function seriesFrom(results) {
  const rows = [];
  for (const m of STRIPS) {
    const row = results[m.id]; if (!row) continue; const others = STRIPS.filter((x) => x.id !== m.id);
    if (!others.every((o) => row[o.id] !== undefined)) continue;
    rows.push({ id: m.id, wins: others.filter((o) => row[o.id]).length });
  }
  rows.sort((a, b) => b.wins - a.wins);
  return rows;
}

// ---- metal + dilute acid ----
// Illustrative dilute-HCl observations for untreated strips; not a quantitative rate dataset.
const ACID_VISUAL_CLASS = { Mg: "vigorous", Al: "slow", Zn: "steady", Fe: "slow", Ni: "very slow", Pb: "very slow", Cu: "none", Ag: "none" };
/** Negative standard reduction potential predicts hydrogen evolution thermodynamically. Fizzing visuals are qualitative and independent of E⦵. */
export function acidClass(id) {
  const E = metalById(id).E; const c = sheCell(id);
  const cls = ACID_VISUAL_CLASS[id] ?? "none";
  return { E, cls, reacts: E < 0, bubbles: { none: 0, "very slow": 1, slow: 3, steady: 6, vigorous: 11 }[cls], speed: { none: 0, "very slow": 0.4, slow: 0.7, steady: 1.1, vigorous: 1.8 }[cls], eq: c.metalIsAnode ? c.overall : null, ecell: c.Ecell };
}
export const ACID_NOTES = {
  Al: "Hydrogen evolution is thermodynamically favourable, but the oxide film initially slows or delays reaction. Fizzing may increase after the film is removed.",
  Pb: "Hydrogen evolution is favourable under standard conditions, but poorly soluble PbCl₂ may coat the metal and slow or stop visible reaction.",
  Cu: "Below hydrogen in the series: hydrogen evolution is not predicted with dilute non-oxidising HCl.",
  Ag: "Below hydrogen in the series: hydrogen evolution is not predicted with dilute non-oxidising HCl.",
};
export const ionOf = (id) => ionLabel(metalById(id).sym, metalById(id).z);
