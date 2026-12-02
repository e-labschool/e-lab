# Free Radical Substitution — delivery report (master prompt section 43), after the second owner rework

Date: 2026-11-30. Verified with software WebGL (SwiftShader) in headless Chromium only. **No real GPU, no real touch or pen hardware, no Safari or Firefox, no screen reader.** The touch check uses synthetic pointer events. Nothing below is claimed unless a test or a screenshot I looked at covers it.

## Second rework (owner approved; mockups c.png and d.png)

| Request | State | Evidence |
|---|---|---|
| Remove the approach-guide dotted line and its Options toggle; no other unlabelled lines | done. While checking I found the pale dotted vertical line was left-over UV photon dots that stayed visible after the lamp went away; fixed (photons are hidden whenever there is no lamp) | jsdom (no guide option), Chromium (looked at the Learn screenshots after running Initiation first, then Propagation 1) |
| Explore: completely blank canvas on every stage and tab, tray tiles the only way to add species, ticked tiles, Clear back to blank, lamp only after a halogen molecule is dragged in | done | engine (`blank`), jsdom (every stage and the fission tab), Chromium (real mouse drag, lamp projected above the dragged-in Cl2) |
| Drop two compatible species: connect and play; unsupported pair: message and bounce | done (existing engine) | engine, Chromium |
| Bond Fission Explore: blank; Cl2, Br2, H2, HCl, HBr, (CH3)3CBr tiles; two-colour split on the molecule | done | engine, jsdom, Chromium (markers projected at start, midway, end, both modes) |
| Learn: one reaction per button (fixed order, next highlighted, small Back / Next arrows); only that reaction's species; Play / Replay; big equation and a one-line caption; rotatable; Bond Fission Learn two buttons | done | engine (species at start, products at the end, conserved, deterministic replay, several alkanes and halogens), jsdom, Chromium (all six FRS reactions and both fission buttons played with real clicks) |
| Mechanism drawer follows the single reaction shown (Learn) or the last connected reaction (Explore) | done | jsdom, Chromium |
| Extra: each molecule independently rotatable (select, drag the turn handle) and deletable (floating dustbin, 44 px); selecting never reacts, turning never advances a reaction; Clear still empties all | done for free molecules and unbroken Bond Fission molecules | engine (only that molecule's orientation or atoms change; Back restores a deleted one), jsdom (bar, dustbin, tile unticks), Chromium (real mouse: select, turn handle, move still works, delete, deselect by tapping empty space; camera unchanged) |

Earlier rework items (Learn | Explore switch, tray, UV lamp above, two-colour electrons, Fine control, generic Mechanism drawer) are unchanged and still covered. A real bug was found by the first-delivery tests and fixed earlier: a halogen radical was offered a hydrogen on another radical.

## Carried over from the first delivery (still covered)

Two tabs only; homolytic / heterolytic (Compare was removed later) with fishhook and full-headed arrows; propagation by real pointer drag; continuous geometry and a marked transition state; termination x3; conservation for every event; no abstraction from CCl4; hydrogen environments and names; the CH4 to CCl4 series; Selectivity (learner-entered relative reactivities); Energy profile with a named source; Options toggles return to the previous state; 44 px controls; Present mode; registration (live, not featured, ib-dp, count 32, thumbnail).

`npm run test:radical` (41 engine checks and 33 jsdom checks), the Chromium verification and `npm run build` pass. The final full `npm test` run exited 0 (two unrelated suites, resource-folders UI and compact-rows touch drag, had failed intermittently in earlier runs).

## Not built (by instruction, absent from the UI)

Chain Reaction View, Draw Arrows validation, practice questions, 2-chlorobutane stereo exploration, a general sandbox of arbitrary species. Cyclic alkanes (no acyclic substituent to turn). Explicit chlorination-vs-bromination comparison table.

## Known scientific limitations

Idealised geometry and electron markers; illustrative transition-state separations; average bond enthalpies only; no kinetics, solvent, temperature, yields, inhibitors, fluorine or iodine; photon absorption is conceptual (no wavelength model).

## Known technical limitations and honest limits

~1 fps under SwiftShader, so animation smoothness on a real GPU is untested; no real touch, pen, Safari, Firefox or screen reader testing; the drag ghost and tray use pointer events with `touch-action: none`, verified only with synthetic touch events; at 1366x768 with the tray and the drawer both wanted the tray steps aside (the 3D view is then about 450 px wide); labels use drei Html and are emptied (not hidden) when unused, because Html does not hide itself on a demand frameloop.

## Unsupported combinations

Any pair not in the curated pathway set (hydrogen abstraction from a closed-shell molecule by X•, halogen transfer from X2, recombination, fission) is declined with a reason and bounced. Cl• with Br• or mixed halogens are not offered. Molecules larger than pentane are not in the selector.

## Deviations

- Explore stages are blank; **Continue Chain, Reset and Compare were removed** from the UI (the tray adds species, Clear empties; the engine functions remain). The photon button and counter were removed with the lamp rework. In Bond Fission the mode (Homolytic | Heterolytic) applies to the molecule dropped next, not to molecules already on the canvas.
- Turning is available for free molecules and unbroken Bond Fission molecules; a molecule inside a running reaction, or a broken fission molecule, is refused with a line saying why (rejoin first). Deleting is not offered mid-reaction.
- Relative reactivities for selectivity are entered by the learner (no verified measured values were supplied).
- Syllabus code R3.3 taken from the project's own curriculum data.

## Open decisions for the owner

1. Whether to add measured relative reactivities for Cl2 / Br2 with a cited source.
2. Priority of the missing investigations (Chain Reaction View, Draw Arrows, practice).
3. Whether the thumbnail (propagation 1 transition state, first version) should be regenerated to show the new tray / lamp look.
4. Whether single-reaction Learn should also offer a short 'whole chain' sequence for revision (not built).

## Global UX pass (smartboard)
Done:
* Learn is ONE fixed sequence over every stage (initiation, propagation 1, propagation 2, three terminations; Bond Fission: homolytic, heterolytic). The big NEXT bar sits under the canvas (Start / Next, Back, Replay; at the end "Try Explore"). Next switches the stage and plays the step. The per-reaction list stays; the stage chips are Explore-only.
* Pointer model (shared): pressing any atom, bond or silhouette of a molecule and dragging moves that molecule (Explore); empty canvas orbits; wheel zoom; right / middle / Shift / two-finger pan. Camera moves never change reaction state. Learn molecules stay locked (a press falls through to the camera) because dropping one next to a partner would engage the reaction by hand.
* Shared BondElectrons: the breaking bond of every engaged step (homolytic split, heterolytic pair to one atom, recombination reversed) shows two big amber / blue dots; on by default, Options toggle `opt-bond-electrons`. Mechanism drawer frames carry `be` so 2D and 3D agree.
* Compact header / toolbar, canvas fills the height (66 % of a 1366 x 768 viewport in Learn), sticky Learn list / tray, dark toolbar fix.
Not done / limits: `ui/LearnPanel.jsx` is unused and hidden by CSS (can be deleted). Canvas share is 57 % at 1024 x 768.
Tests: `scripts/test-radical-ui.mjs` rewritten for the one-sequence Learn (Next walks all six steps), plus `test-organic-ux.mjs`.

Shared behaviour, API and adoption notes: `docs/SHARED_ORGANIC_UX.md`. Tests: `npm run test:organic-ux`, `npm run verify:organic-ux`. Verified with software WebGL (SwiftShader) and a mouse only (no real touch hardware / GPU).
