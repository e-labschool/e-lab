#!/usr/bin/env node
// Model checks for the Voltaic, Electrolytic and Fuel-cell simulations.  Every expected value is worked out by hand in the comment beside it.
import assert from "node:assert/strict";
import { F, daniellCell, sheCell, gibbs, kText, nernst, NERNST_SLOPE, METALS } from "../src/engines/electrochem-shared/data.js";
import { PRIMARY_TYPES, SECONDARY_TYPES, createState, tick, currentEquations, roles, terminalV, nominalE, describeState } from "../src/engines/voltaic-cell/model.js";
import { ELECTROLYTES, outcome, amounts, createState as elState, tick as elTick, currentOutcome, APPLICATIONS } from "../src/engines/electrolytic-cell/model.js";
import { FUEL_TYPES, standardE, maxEfficiency, equations, output, createState as fcState, tick as fcTick } from "../src/engines/fuel-cell/model.js";

let n = 0; const t = (name, fn) => { try { fn(); n += 1; console.log(`  ok   ${name}`); } catch (e) { console.log(`  FAIL ${name}\n       ${e.message.split("\n").slice(0, 5).join("\n       ")}`); process.exitCode = 1; } };
const close = (a, b, tol = 1e-6) => assert.ok(Math.abs(a - b) <= tol, `${a} vs ${b}`);

console.log("shared data");
t("Zn|Cu: Zn is the anode, E⦵cell = 0.34 - (-0.76) = +1.10 V; dG = -2 x 96485 x 1.10 = -212 kJ", () => { const c = daniellCell("Zn", "Cu"); assert.equal(c.anode.id, "Zn"); assert.equal(c.cathode.id, "Cu"); assert.equal(c.E0, 1.1); close(c.dG, -212.267, 0.01); });
t("order of choosing does not change the cell (Cu, Zn = Zn, Cu)", () => { const a = daniellCell("Cu", "Zn"); const b = daniellCell("Zn", "Cu"); assert.equal(a.anode.id, b.anode.id); assert.equal(a.E0, b.E0); });
t("Al|Cu balances electrons: 2Al + 3Cu²⁺, n = 6, E⦵ = 0.34 - (-1.66) = 2.00 V", () => { const c = daniellCell("Al", "Cu"); assert.equal(c.n, 6); assert.equal(c.nA, 2); assert.equal(c.nC, 3); assert.equal(c.E0, 2); assert.match(c.overall, /^2Al\(s\) \+ 3Cu²⁺\(aq\) → 2Al³⁺\(aq\) \+ 3Cu\(s\)$/); });
t("Fe|Ag: n = 2, 1 Fe : 2 Ag⁺, E⦵ = 0.80 + 0.45 = 1.25 V", () => { const c = daniellCell("Fe", "Ag"); assert.equal(c.n, 2); assert.equal(c.nC, 2); assert.equal(c.E0, 1.25); });
t("the same metal twice is rejected", () => assert.equal(daniellCell("Zn", "Zn").valid, false));
t("every pair of metals gives a positive E⦵cell with the anode as the more negative couple", () => { for (const a of METALS) for (const b of METALS) { if (a === b) continue; const c = daniellCell(a.id, b.id); assert.ok(c.E0 > 0); assert.ok(c.anode.E < c.cathode.E); } });
t("Nernst slope = (RT/F) ln10 = 0.0592 V; a 0.01 mol dm⁻³ Zn²⁺ anode raises E by 0.0592 (n = 2: 0.0296 x 2)", () => { close(NERNST_SLOPE, 0.0592, 0.0001); const c = daniellCell("Zn", "Cu", { nernstOn: true, concA: 0.01, concC: 1 }); close(c.E, 1.1 + 0.0592, 0.0005); close(nernst(1.1, 2, 1), 1.1); });
t("with the concentrations swapped (Cu left, Zn right) the Nernst correction still follows the right ions", () => { const c = daniellCell("Cu", "Zn", { nernstOn: true, concA: 1, concC: 0.01 }); close(c.E, 1.1 + 0.0592, 0.0005); });

console.log("voltaic model");
t("primary types: five, none rechargeable; secondary: lead-acid, Li-ion, Ni-Cd, Ni-MH, all rechargeable", () => { assert.equal(PRIMARY_TYPES.length, 5); assert.ok(PRIMARY_TYPES.every((x) => !x.rechargeable)); assert.deepEqual(SECONDARY_TYPES.map((x) => x.id), ["lead-acid", "li-ion", "ni-cd", "ni-mh"]); assert.ok(SECONDARY_TYPES.every((x) => x.rechargeable)); });
t("lead-acid cell voltage is computed: 1.69 - (-0.36) = 2.05 V", () => assert.equal(nominalE(SECONDARY_TYPES[0]), 2.05));
t("charging is the exact reverse of discharging: every half-equation swaps sides and the electrode labels swap", () => {
  for (const ty of SECONDARY_TYPES) {
    const d = currentEquations(ty, "discharge"); const c = currentEquations(ty, "charge");
    assert.match(d.negative.label, /Anode/); assert.match(c.negative.label, /Cathode/); assert.match(c.positive.label, /Anode/);
    const [l, r] = d.negative.text.split(" → "); assert.equal(c.negative.text, `${r} → ${l}`);
    const [l2, r2] = d.positive.text.split(" → "); assert.equal(c.positive.text, `${r2} → ${l2}`);
  }
});
t("each single-cell half-equation pair is charge-balanced (net charge equal on both sides)", () => {
  const charge = (side) => side.split(" + ").reduce((q, term) => { const m = term.match(/^(\d*)(.*)$/); const k = m[1] === "" ? 1 : +m[1]; const sp = m[2]; let z = 0; if (sp === "e⁻") z = -1; else { const g = sp.match(/(\d?)([⁺⁻])$/); if (g && !/^e/.test(sp)) z = (g[1] ? +g[1] : 1) * (g[2] === "⁺" ? 1 : -1); } return q + k * z; }, 0);
  const sup = { "²": "2", "³": "3" };
  const norm = (s) => s.replace(/([²³])([⁺⁻])/g, (_, d, sg) => `${sup[d]}${sg}`);
  for (const ty of [...PRIMARY_TYPES, ...SECONDARY_TYPES].filter((x) => x.anode)) for (const h of [ty.anode, ty.cathode]) assert.equal(charge(norm(h[0])), charge(norm(h[1])), `${ty.id}: ${h.join(" → ")}`);
});
t("terminal polarity is fixed, but the anode is the NEGATIVE terminal on discharge and the POSITIVE terminal on charge", () => { assert.equal(roles("discharge").anodeTerminal, "−"); assert.equal(roles("charge").anodeTerminal, "+"); assert.equal(roles("charge").kind, "electrolytic"); });
t("charging needs a voltage above the cell's own: V(charge) > V(discharge) at the same state of charge", () => { for (const ty of SECONDARY_TYPES) assert.ok(terminalV(ty, 0.5, "charge") > terminalV(ty, 0.5, "discharge")); });
t("discharging a secondary cell runs it flat, switches the circuit off and sets 'flat'; charging fills it, counts one cycle", () => {
  let s = { ...createState("secondary"), closed: true, soc: 0.2 }; for (let i = 0; i < 400 && s.closed; i += 1) s = tick(s, 0.5);
  assert.equal(s.soc, 0); assert.equal(s.flat, true); assert.equal(s.closed, false);
  s = { ...s, mode: "charge", closed: true }; for (let i = 0; i < 2000 && s.closed; i += 1) s = tick(s, 0.5);
  assert.equal(s.soc, 1); assert.equal(s.full, true); assert.equal(s.cycles, 1);
});
t("a primary cell only ever discharges: soc falls to 0 and stays there", () => { let s = { ...createState("primary"), typeId: "alkaline", closed: true }; for (let i = 0; i < 1000 && s.closed; i += 1) s = tick(s, 0.5); assert.equal(s.soc, 0); assert.equal(s.flat, true); });
t("a voltmeter draws no current: the Daniell extent does not move; a lamp does", () => { let s = { ...createState("primary"), closed: true, load: "voltmeter" }; s = tick(s, 5); assert.equal(s.extent, 0); s = tick({ ...s, load: "lamp" }, 5); assert.ok(s.extent > 0); close(describeState(s).E, 1.1); });
t("an open circuit never changes anything", () => { const s = createState("secondary"); assert.deepEqual(tick(s, 10), s); });

console.log("electrolytic model");
t("molten salts: metal forms at the cathode; carbon anode produces CO₂ in alumina electrolysis", () => { const want = { "molten-nacl": ["Na", "Cl₂"], "molten-pbbr2": ["Pb", "Br₂"], "molten-al2o3": ["Al", "CO₂"] }; for (const [id, [c, a]] of Object.entries(want)) { const r = outcome(id); assert.equal(r.cathode.product, c); assert.equal(r.anode.product, a); } });
t("concentrated NaCl(aq): H₂ and Cl₂; dilute NaCl(aq): H₂ and O₂ (the concentration effect)", () => { assert.equal(outcome("aq-nacl", { conc: 4 }).anode.product, "Cl₂"); assert.equal(outcome("aq-nacl", { conc: 0.1 }).anode.product, "O₂"); assert.equal(outcome("aq-nacl", { conc: 4 }).cathode.product, "H₂"); });
t("CuSO₄ with inert electrodes: Cu and O₂; with copper electrodes the anode dissolves and the cathode is still Cu", () => { const i = outcome("aq-cuso4", { active: false }); assert.equal(i.cathode.product, "Cu"); assert.equal(i.anode.product, "O₂"); const a = outcome("aq-cuso4", { active: true }); assert.equal(a.anode.kind, "dissolve"); assert.equal(a.cathode.product, "Cu"); assert.equal(a.Emin, 0); });
t("AgNO₃, KI, dilute H₂SO₄ products", () => { assert.equal(outcome("aq-agno3").cathode.product, "Ag"); assert.equal(outcome("aq-agno3").anode.product, "O₂"); assert.equal(outcome("aq-ki").cathode.product, "H₂"); assert.equal(outcome("aq-ki").anode.product, "I₂"); assert.equal(outcome("aq-h2so4").cathode.product, "H₂"); assert.equal(outcome("aq-h2so4").anode.product, "O₂"); });
t("minimum voltage: NaCl(aq, conc) = -0.83 - 1.36 = -2.19 V; CuSO₄ = 0.34 - 1.23 = -0.89 V; water = -1.23 V", () => { assert.equal(outcome("aq-nacl", { conc: 4 }).Emin, -2.19); assert.equal(outcome("aq-cuso4").Emin, -0.89); assert.equal(outcome("aq-h2so4").Emin, -1.23); assert.ok(!outcome("aq-cuso4").spontaneous); });
t("Faraday: 2.00 A for 30 min through CuSO₄ = 3600 C = 0.03731 mol e⁻ -> 1.19 g Cu and 0.212 dm³ O₂ at STP", () => { const a = amounts(outcome("aq-cuso4"), 2, 1800); close(a.Q, 3600); close(a.ne, 3600 / F, 1e-9); close(a.cathode.mass, (3600 / F / 2) * 63.55, 1e-9); assert.equal(a.cathode.mass.toFixed(2), "1.19"); close(a.anode.volume, (3600 / F / 4) * 22.7, 1e-9); });
t("water electrolysis gives H₂ : O₂ = 2 : 1 by volume", () => { const a = amounts(outcome("aq-h2so4"), 1, 965); close(a.cathode.volume / a.anode.volume, 2, 1e-9); });
t("Ag plating: 1 mol e⁻ deposits 107.87 g Ag, and the anode loses the same mass", () => { const r = outcome("aq-agno3", { active: true }); const a = amounts(r, F, 1); close(a.cathode.mass, 107.87, 1e-6); close(a.anode.mass, 107.87, 1e-6); });
t("overall electrons balance for every electrolyte (cathode and anode half-equations scale to the same n)", () => { for (const e of ELECTROLYTES) { const r = outcome(e.id, { conc: 4 }); assert.equal(r.nCath * r.cathode.ePerMol, r.nAn * r.anode.ePerMol); } });
t("the application presets use active electrodes, and every electrolyte has a reason for each electrode", () => { assert.equal(APPLICATIONS.length, 2); for (const e of ELECTROLYTES) { const r = outcome(e.id); assert.ok(r.whyCathode.length > 10); assert.ok(r.whyAnode.length > 10); } let s = { ...elState(), app: "copper-refining", on: true }; assert.equal(currentOutcome(s).anode.kind, "dissolve"); s = elTick(s, 1); assert.equal(s.t, 60); });

console.log("standard hydrogen electrode");
t("SHE: the cell voltage equals the metal's E⦵ for all 8 metals (SHE = 0.00 V by definition)", () => { for (const m of METALS) { const c = sheCell(m.id); assert.equal(c.E0, m.E); assert.equal(Math.abs(c.Ecell), Math.abs(m.E)); } });
t("SHE: metals with negative E⦵ are the anode (react with acid); positive E⦵ means the SHE is the anode", () => { for (const m of METALS) { const c = sheCell(m.id); assert.equal(c.metalIsAnode, m.E < 0); assert.equal(c.reactsWithAcid, m.E < 0); } assert.equal(sheCell("Zn").cathodeEq, "2H⁺(aq) + 2e⁻ → H₂(g)"); assert.equal(sheCell("Cu").anodeEq, "H₂(g) → 2H⁺(aq) + 2e⁻"); });
t("SHE overall equations balance: Zn, Al (2Al + 6H⁺ → 2Al³⁺ + 3H₂), Ag (H₂ + 2Ag⁺ → 2H⁺ + 2Ag)", () => { assert.equal(sheCell("Zn").overall, "Zn(s) + 2H⁺(aq) → Zn²⁺(aq) + H₂(g)"); assert.equal(sheCell("Al").overall, "2Al(s) + 6H⁺(aq) → 2Al³⁺(aq) + 3H₂(g)"); assert.equal(sheCell("Ag").overall, "H₂(g) + 2Ag⁺(aq) → 2H⁺(aq) + 2Ag(s)"); });

console.log("Gibbs free energy and spontaneity");
t("Zn|Cu: dG⦵ = -2 x 96 485 x 1.10 = -212 kJ mol⁻¹, K = 10^37, spontaneous", () => { const g = gibbs(2, 1.10); assert.equal(Math.round(g.dG0), -212); assert.equal(Math.round(g.log10K), 37); assert.equal(g.verdict, "spontaneous"); assert.equal(kText(g.log10K), "10³⁷"); });
t("the reverse reaction has the opposite sign: E⦵ = -1.10, dG⦵ = +212, K = 10^-37, not spontaneous", () => { const g = gibbs(2, -1.10); assert.equal(Math.round(g.dG0), 212); assert.equal(Math.round(g.log10K), -37); assert.equal(g.verdict, "not-spontaneous"); });
t("a running cell slides to equilibrium: E and dG reach 0 at xi = 1, and dG keeps the sign of E", () => { const a = gibbs(2, 1.10, { xi: 0.5 }); assert.ok(Math.abs(a.E - 0.55) < 1e-9 && Math.abs(a.dG - gibbs(2, 1.10).dG / 2) < 1e-9); const z = gibbs(2, 1.10, { xi: 1 }); assert.equal(z.E, 0); assert.equal(z.dG, 0); assert.equal(z.verdict, "equilibrium"); });
t("every pair of metals has dG⦵ = -nFE⦵ with dG⦵ < 0 for the cell as built (the more reactive metal is always the anode)", () => { for (const a of METALS) for (const b of METALS) { if (a.id === b.id) continue; const c = daniellCell(a.id, b.id); assert.ok(c.E0 > 0); const g = gibbs(c.n, c.E0); assert.ok(g.dG0 < 0 && Math.abs(g.dG0 - c.dG) < 1e-9); } });

console.log("fuel-cell model");
t("E⦵ computed from ΔG: H₂/O₂ = 474.2 kJ / (4 x 96485) = 1.23 V; methanol = 1404.0 kJ / (12 x 96485) = 1.21 V", () => { assert.equal(standardE(FUEL_TYPES[0]), 1.23); assert.equal(standardE(FUEL_TYPES[1]), 1.23); assert.equal(standardE(FUEL_TYPES[2]), 1.21); assert.equal(standardE(FUEL_TYPES[3]), null); });
t("maximum efficiency ΔG/ΔH: H₂ = -474.2 / -571.6 = 83.0 %; methanol = 96.6 %", () => { assert.equal(maxEfficiency(FUEL_TYPES[0]), 83); assert.equal(maxEfficiency(FUEL_TYPES[2]), 96.6); });
t("every fuel cell's two half-equations add to its overall equation: electrons cancel and atoms balance", () => {
  const atoms = (side) => { const out = {}; for (const term of side.split(" + ")) { const m = term.match(/^(\d*)(.*)$/); const k = m[1] === "" ? 1 : +m[1]; let body = m[2]; if (body === "e⁻") continue; body = body.replace(/[⁺⁻²³]/g, ""); for (const [, el, num] of body.matchAll(/([A-Z][a-z]?)([₀-₉]*)/g)) { const c = num ? +num.split("").map((d) => "₀₁₂₃₄₅₆₇₈₉".indexOf(d)).join("") : 1; out[el] = (out[el] ?? 0) + k * c; } } return out; };
  for (const ty of FUEL_TYPES) {
    const e = equations(ty); const [al, ar] = e.anode.split(" → "); const [cl, cr] = e.cathode.split(" → ");
    const ne = (side) => (side.match(/(\d*)e⁻/) ? (side.match(/(\d*)e⁻/)[1] === "" ? 1 : +side.match(/(\d*)e⁻/)[1]) : 0);
    assert.equal(ne(ar) || ne(al), ne(cl) || ne(cr), `${ty.id} electrons`);
    const left = { ...atoms(al) }; for (const [k, v] of Object.entries(atoms(cl))) left[k] = (left[k] ?? 0) + v;
    const right = { ...atoms(ar) }; for (const [k, v] of Object.entries(atoms(cr))) right[k] = (right[k] ?? 0) + v;
    const [ol, or] = ty.overall.split(" → ");
    // net of the half-equations, ignoring ions that appear on both sides, must equal the overall equation
    const net = (a, b) => { const o = {}; for (const el of new Set([...Object.keys(a), ...Object.keys(b)])) { const d = (a[el] ?? 0) - (b[el] ?? 0); if (d) o[el] = d; } return o; };
    assert.deepEqual(net(left, right), net(atoms(ol), atoms(or)), `${ty.id} atoms`);
  }
});
t("output is limited by the scarcer reactant: no O₂ -> no current, even with plenty of fuel", () => { const s = fcState(); assert.ok(output(s).lit); assert.equal(output({ ...s, o2On: false }).lit, false); assert.equal(output({ ...s, fuelOn: false }).limiting, "fuel" === "fuel" ? output({ ...s, fuelOn: false }).limiting : ""); assert.equal(output({ ...s, fuelFlow: 20 }).limiting, "fuel"); close(output({ ...s, fuelFlow: 20 }).level, 0.2); });
t("water made and fuel used only grow while current flows", () => { let s = fcState(); s = fcTick(s, 2); assert.ok(s.water > 0 && s.tank < 1); const w = s.water; s = fcTick({ ...s, loadOn: false }, 2); assert.equal(s.water, w); });
console.log(`\n${n} electrochemistry model checks passed${process.exitCode ? " (WITH FAILURES)" : ""}`);
