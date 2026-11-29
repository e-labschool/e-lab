# Free Radical Substitution — delivery report (master prompt section 43)

Date: 2026-11-29. Verified with software WebGL (SwiftShader) in headless Chromium only. **No real GPU, no real touch or pen hardware, no Safari or Firefox, no screen reader.** Synthetic pointer events were used for the touch check. Nothing below is claimed unless a test or a screenshot I looked at covers it.

## Implemented and tested

| Area | Evidence |
|---|---|
| Two tabs only (Bond Fission, Free Radical Substitution) | jsdom + Chromium |
| Homolytic, heterolytic, Compare, slider, electron markers, fishhook (half-headed) vs full-headed arrows | engine test (arrow kinds, charges only for heterolysis), Chromium arrow counts |
| Initiation: UV toggle, aim handle, Absorb a photon gating, photon makes 2 radicals (no charge) | engine + jsdom + Chromium |
| Propagation 1 and 2 by real pointer drag and by Bring together; continuous geometry (109.5° → 115.9° → 120° measured in the browser), TS marked, partial bonds, commit only at xi = 1 | engine + Chromium |
| Termination x3 (R•+R•, R•+X•, X•+X•), ethane 2C/6H, hexane from propyl | engine + Chromium |
| Conservation of atoms, charge, electrons for every event; radical delta +2 / 0 / 0 / −2 | engine test |
| No abstraction from CCl4 (classify unsupported, nothing engages, graph unchanged) | engine + jsdom + Chromium |
| Hydrogen counts: methane 4, ethane 6, propane 6/2, butane 6/4, 2-methylpropane 9/1, pentane 6/4/2; product and radical names | engine test |
| Series CH4 → CCl4 names, multiple substitution (CH3Cl attacked again) | engine test |
| Selectivity panel with learner-entered relative reactivities; Energy profile with source; Options toggles return to previous state | jsdom (toggle rule), Chromium |
| Undo (Back), Reset, Continue Chain (two full cycles through the API) | engine + jsdom |
| 44 px controls, Present mode, tablet width without horizontal overflow | Chromium measurement |
| Registration: live, not featured, ib-dp, count 32, thumbnail | jsdom + library tests |

`npm test` passes in full and `npm run build` succeeds.

## Incomplete features (absent from the UI, not placeholders)

- Chain Reaction View (stochastic particle view), Draw Arrows validation, 2D mechanism drawer, practice questions, 2-chlorobutane stereo exploration, a general "sandbox" of arbitrary species.
- Cyclic alkanes (cyclohexane): the pathway engine turns acyclic substituent groups rigidly; a ring has none.
- Explicit chlorination-vs-bromination comparison table: only the per-halogen enthalpy estimate and the text in About this model.

## Known scientific limitations

Idealised geometry and electron markers; illustrative transition-state separations; average bond enthalpies only; no kinetics, solvent, temperature, yields, inhibitors, fluorine or iodine; photon absorption is conceptual (any photon, no wavelength model).

## Known technical limitations

~1 fps under SwiftShader (stepped hooks used); no real-device testing; bond selection for "Bring together" is by tapping atoms (up to two); the UV aim handle is a ring you drag; labels use drei Html (re-rendered once when they move because of the demand frameloop).

## Unsupported combinations

Any pair not in the curated pathway set (hydrogen abstraction by X•, halogen transfer from X2, recombination, fission) is declined with a reason. Cl• with Br2 or mixed halogens are not offered. Molecules larger than pentane are not in the selector.

## Deviations from the prompt

- Each stage button starts the stage clean; Continue Chain is what keeps products and radicals (avoids off-screen clutter).
- Relative reactivities for selectivity are entered by the learner, because no verified measured values were supplied; shares are therefore labelled as depending on the input.
- Syllabus code R3.3 taken from the project's own curriculum data.

## Open decisions for the owner

1. Whether to add measured relative reactivities for Cl2/Br2 with a cited source.
2. Priority of the missing investigations (Chain Reaction View, Draw Arrows, 2D mechanism, practice).
3. Whether the thumbnail (propagation 1 transition state) is the right image.
