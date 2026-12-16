# Redox Basics and Displacement & Reactivity Lab

Two simulations (R3.2; Cambridge 9701 topic 6).  Everything shown is computed from data in code and checked by `npm run test:redox-basics` and `npm run test:displacement-lab`.  Layout rule: the diagram gets the space; controls and numbers sit in narrow side panels (`.ec-body--wide`).

## Redox Basics (`redox-basics`)
- **Oxidation states tab:** five reactions (CuO + H₂, Mg + O₂, Fe₂O₃ + CO, MnO₄⁻ + Fe²⁺, Cl₂ + KBr).  Oxidation states are stored per atom group and CHECKED: the states in every species add up to its charge, atoms and charge balance, and the electrons lost equal the electrons gained.  Changes, electron counts and the oxidising and reducing agents are computed from the data (`analyse`).
- **Balance equations tab:** seven half-equations (MnO₄⁻→Mn²⁺, Cr₂O₇²⁻→Cr³⁺, Fe²⁺→Fe³⁺, SO₃²⁻→SO₄²⁻, H₂O₂→O₂ in acid; MnO₄⁻→MnO₂, I⁻→I₂ in alkali).  `solve` produces the steps (key atom, O with H₂O, H with H⁺, alkaline OH⁻ swap, charge with e⁻); the student types each count with a − / + stepper and gets a hint, not just "wrong".  `combine` scales to equal electrons, adds and cancels to give the full equation with its partner.  Alkaline halves are balanced as acid, then H⁺ is converted to water with OH⁻.
- Learn walks through the method; Explore shows everything.

## Displacement & Reactivity Lab (`displacement-lab`)
- **Metal + salt:** eight strips, eight solutions.  A strip displaces another metal's ions only if its E⦵ is more negative (`test`, using `daniellCell`).  Evidence (deposit, colour change), half-equations, E⦵cell and ΔG⦵ come from the data.  The results table fills as you test, and the reactivity series is built ONLY from strips tested against every other solution.
- **Metal + acid:** fizzing class from E⦵ (negative = reacts) with the equation from the hydrogen-electrode data; notes for Al (oxide layer), Pb (PbCl₂ coat) and Cu/Ag.  The fizzing classes are a guide, not measurements: E⦵ says whether, not how fast.
- Honest limits: reaction speed and colours are schematic; E⦵ values are rounded to 0.01 V (check the data booklet).

## Gibbs free energy and spontaneity in Voltaic Cells
A slim strip under the diagram (two-beaker and electrode-potential tabs): E⦵cell, ΔG⦵ = −nFE⦵, K from ΔG⦵ = −RT ln K, and a verdict.  "Ask for the REVERSE reaction" flips the signs (not spontaneous, no current).  When the lamp runs, ΔG slides to 0 as the cell goes flat (schematic).
