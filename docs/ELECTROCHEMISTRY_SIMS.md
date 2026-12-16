# Electrochemistry simulations (R3.2, R1.3.5; Cambridge 9701 topics 6 and 24)

Three 2D simulations, one shared kit.  Colour convention in all of them: **orange = oxidation / anode, blue = reduction / cathode**, plus a text tag on every electrode, arrows on every electron path, and a **colour key** for the ions.  The ion colours are a code, not real colours.

| Simulation | Id | What is inside |
|---|---|---|
| Voltaic Cells | `voltaic-cell` | **Primary tab:** two-beaker cell with a salt bridge (any two of Mg, Al, Zn, Fe, Ni, Pb, Cu, Ag; voltmeter or lamp; optional A Level Nernst sliders), zinc–carbon, alkaline, silver oxide, lithium. **Secondary tab:** lead–acid, Li-ion, Ni–Cd, Ni–MH, each with Discharge / Charge, state-of-charge gauge and cycle counter. |
| Electrolytic Cells — Electrolysis | `electrolytic-cell` | Molten NaCl, PbBr₂, Al₂O₃ (cryolite); aqueous NaCl (concentration slider), KI, CuSO₄, AgNO₃, dilute H₂SO₄; graphite or active electrodes; copper refining; silver plating; competing-reactions table; minimum voltage; Faraday amounts. |
| Fuel Cells | `fuel-cell` | H₂/O₂ acidic (PEM), H₂/O₂ alkaline, methanol, solid oxide; fuel and O₂ supplies with flow sliders; the lamp depends on the scarcer reactant; E⦵ from ΔG⦵; maximum efficiency. |

## Where the numbers come from
Every value shown is computed, never typed into a screen.  `src/engines/electrochem-shared/data.js` holds the standard electrode potentials (298 K, 1 mol dm⁻³, rounded to 0.01 V; textbooks differ by up to 0.01 V, so students should quote their own data booklet in an exam), F = 96 485 C mol⁻¹, the Nernst slope and the molar gas volume at STP (22.7 dm³ mol⁻¹, as in the IB booklet).
- `daniellCell(a, b)`: anode = more negative E⦵; E⦵cell = E⦵(cathode) − E⦵(anode); electrons balanced by the lowest common multiple; ΔG⦵ = −nFE⦵.
- Secondary cells store ONE half-equation pair; charging is the exact reverse (tested), so the two can never disagree.  **Terminal signs never change; which electrode is the anode does.**
- `outcome()` in `electrolytic-cell/model.js` applies stated rules (molten: only one choice; aqueous: compare E⦵ with water; concentrated chloride gives Cl₂; sulfate and nitrate are never oxidised; an active anode dissolves) and returns a reason for each electrode.
- Fuel-cell E⦵ = −ΔG⦵ ÷ (nF) from tabulated ΔGf; efficiency = ΔG⦵ ÷ ΔH⦵.

## Honest limits
Schematic voltage-against-charge curves (not measured data); electrolysis assumes standard conditions and no overpotential except the stated chloride rule; the solid-oxide cell's voltage is quoted ("about 1 V at working temperature") because the 298 K data does not apply; Li-ion, Ni–Cd, Ni–MH and the primary cells use nominal voltages.  Real-GPU and touch-hardware testing is not covered (this is SVG, no WebGL).

## Tests
`npm run test:electrochem` (33 model checks, in `npm test`) and `npm run verify:electrochem` (headless Chromium: every type, both tabs, charge mode, Learn walk-through, dark mode, 390 px phone with reduced motion; screenshots to /tmp/electrochem-verify).
Test hooks: `globalThis.__EC_VOLTAIC`, `__EC_ELECTROLYTIC`, `__EC_FUEL` (`getState`, `dispatch`).  `globalThis.__EC_DT` fixes the simulation step.

## Registration
`simulationEngineComponents.js`, `simulationCatalogue.js`, `resources-registry.js`, and `curricula/cambridge-9701/simulationMap.js` (voltaic C24.2, electrolytic C24.1, fuel cell C24.2).


## Electrode potentials tab (standard hydrogen electrode)

Third tab of Voltaic Cells. The SHE (Pt | H2 100 kPa | H+ 1 mol dm-3, E = 0.00 V by definition) is always on the left; the chosen metal half-cell (any of the 8 metals, 1 mol dm-3) is on the right, so the voltmeter reads E of the metal with its sign. Negative E: the metal is the anode and the SHE is the cathode (2H+ reduced); positive E: the SHE is the anode (H2 oxidised). The series chooser on the left is the clickable list of E values. Computed by `sheCell` in `electrochem-shared/data.js`; tested in `scripts/test-electrochem-model.mjs` and `scripts/verify-electrochem.mjs`. The simulation title is now "Voltaic Cells" (it has three tabs).
