# Free Radical Substitution — delivery report (master prompt section 43), after the owner rework

Date: 2026-11-29. Verified with software WebGL (SwiftShader) in headless Chromium only. **No real GPU, no real touch or pen hardware, no Safari or Firefox, no screen reader.** The touch check uses synthetic pointer events. Nothing below is claimed unless a test or a screenshot I looked at covers it.

## Rework (owner feedback: "not easy to work, halfway through")

| Request | State | Evidence |
|---|---|---|
| Header switch Learn \| Explore (default Explore) | done | jsdom, Chromium |
| Learn: ordered Next / Back playing the real engine transitions, one caption per step, scene rotatable; Bond Fission homolytic then heterolytic | done (10 steps / 4 steps) | engine (replay equality of Back), jsdom (all steps, captions, Back states), Chromium (real clicks, captions, rotation) |
| Explore tray: big tiles with mini pictures and labels per stage, drag or tap, Clear / Reset, collapsible | done | jsdom (tiles per stage, tap, Clear, Reset, collapse), Chromium (real mouse drag with ghost, dropped on the canvas; synthetic touch drag) |
| Drop-to-connect; unsupported pair: friendly line and bounce; no Bring-together button (kept as a tiny fallback under Fine control) | done | engine (every supported pair), Chromium (Cl• dropped next to CH4 reacts by itself; CH4 dropped next to CH3• bounces with the message) |
| Initiation: lamp above the molecule, beam top-down, one big UV toggle, homolytic split; left lamp, ring and photon counter removed | done | engine (pose, UV-off restores exactly), jsdom, Chromium (projected lamp is straight above the molecule) |
| Bond Fission: two electrons at the midpoint in two colours; homolysis separates them one per atom; heterolysis puts both on one atom with charges; Compare shows both | done | engine, Chromium (markers projected to the screen at start, midway, end, in both kinds and in Compare) |
| Remove Move / Spin / Depth / View; drag empty space rotates, wheel zooms, one small Reset view; slider / Back / Complete only under "Fine control"; hints in the bottom info line; bigger molecules | done | jsdom (controls gone), Chromium (camera moves, molecules do not) |
| Equation line, stage chips, radical counts and conservation stay tracked | done | all earlier engine / jsdom assertions kept and green |
| Mechanism drawer (generic, 2D, half-headed fishhooks, full head only for heterolysis, follows 3D and Learn, toggle rule) | done | engine (arrow kinds per step, 2D conservation, arrow start / end types), jsdom (toggle returns to previous state, follows stage / engagement / Learn), Chromium (beside the view, arrow kinds, nothing moved) |

A real bug was found by the new tests and fixed: a halogen radical was offered a hydrogen on another radical (it would give a carbene); hydrogen is now abstracted only from closed-shell molecules.

## Carried over from the first delivery (still covered)

Two tabs only; homolytic / heterolytic / Compare with fishhook and full-headed arrows; propagation by real pointer drag; continuous geometry and a marked transition state; termination x3; conservation for every event; no abstraction from CCl4; hydrogen environments and names; the CH4 to CCl4 series; Selectivity (learner-entered relative reactivities); Energy profile with a named source; Options toggles return to the previous state; 44 px controls; Present mode; registration (live, not featured, ib-dp, count 32, thumbnail).

`npm test` passes in full and `npm run build` succeeds.

## Not built (by instruction, absent from the UI)

Chain Reaction View, Draw Arrows validation, practice questions, 2-chlorobutane stereo exploration, a general sandbox of arbitrary species. Cyclic alkanes (no acyclic substituent to turn). Explicit chlorination-vs-bromination comparison table.

## Known scientific limitations

Idealised geometry and electron markers; illustrative transition-state separations; average bond enthalpies only; no kinetics, solvent, temperature, yields, inhibitors, fluorine or iodine; photon absorption is conceptual (no wavelength model).

## Known technical limitations and honest limits

~1 fps under SwiftShader, so animation smoothness on a real GPU is untested; no real touch, pen, Safari, Firefox or screen reader testing; the drag ghost and tray use pointer events with `touch-action: none`, verified only with synthetic touch events; at 1366x768 with the tray and the drawer both wanted the tray steps aside (the 3D view is then about 450 px wide); labels use drei Html and are emptied (not hidden) when unused, because Html does not hide itself on a demand frameloop.

## Unsupported combinations

Any pair not in the curated pathway set (hydrogen abstraction from a closed-shell molecule by X•, halogen transfer from X2, recombination, fission) is declined with a reason and bounced. Cl• with Br• or mixed halogens are not offered. Molecules larger than pentane are not in the selector.

## Deviations

- Each stage chip starts the stage clean. **Continue Chain was removed** from the UI (the tray now adds species; the engine function remains). The photon button and counter were removed with the lamp rework.
- Relative reactivities for selectivity are entered by the learner (no verified measured values were supplied).
- Syllabus code R3.3 taken from the project's own curriculum data.

## Open decisions for the owner

1. Whether to add measured relative reactivities for Cl2 / Br2 with a cited source.
2. Priority of the missing investigations (Chain Reaction View, Draw Arrows, practice).
3. Whether the thumbnail (propagation 1 transition state, first version) should be regenerated to show the new tray / lamp look.
4. Learn is ten steps and long captions; whether to shorten them for younger classes.
