# Simulation 2.0 — Phase 2 / Batch 8
Cumulative release: 24 of 40 planned simulations (Batches 1–8). Built directly from Batch 7. No database, authentication, subscription, storage, navigation or Teaching Deck changes.

## pH Calculator & Visualizer
- The linked pH/concentration ladder occupies the primary visual workspace. At narrow widths, scientific notation replaces long decimal strings rather than clipping. The draggable and keyboard-accessible marker, input calculator, practice questions, pOH and Kw readouts remain.
- A pinned pH reference is indicated with a dashed outline. Compare the pH difference and reciprocal hydronium/hydroxide concentration ratios from the original numerical model. Direct −1/+1 pH controls preserve full precision and are only enabled when a full unit remains in range; neutral (7) returns to the 25 °C reference. Reset clears the reference and practice score.
- Cancelling a pointer gesture stops the drag. Invalid input identifies the affected field without changing the last valid value. Optional practice and explanation remain available in collapsible sections.
- The model is the ideal concentration approximation at 25 °C, not a prediction of real concentrated-solution activity or a pH meter's measurement range.

## H⁺–OH⁻ Balance in Water
- Larger labelled vessel, schematic volume-proportional liquid level and dose cue. Symbolic tint identifies acidic/basic/neutral classification; it does not represent an actual indicator's colour.
- A compact mole balance separates delivered acid/base quantities from the equilibrium concentrations. Teal segments represent the paired neutralised moles (relative to the larger delivered amount, not equilibrium concentration). Equal additions show exactly zero stoichiometric excess, never an invented tiny remainder.
- The log graph extends below 10⁻¹⁴ if the actual smallest ion concentration requires it (e.g. cold water with significant strong acid). Linear scale no longer artificially draws a finite minimum-height bar for very small concentrations. Both actual ion concentrations remain labelled.
- The existing exact charge-balance solver, drop volume, stock concentrations, maximum dose, temperature-dependent Kw table/interpolation, pH/pOH and neutral-pH readouts remain unchanged. Temperature changes clear the previous-drop cue so the change is not wrongly attributed to reagent addition.
- Responsive main vessel and concentration plot, optional temperature explanation, light/dark host contrast via the existing consistent dark scientific instrument surface.

## Neutralization Particle Visualizer
- Larger main vessel view (zoomed mixed beaker), live representative counts for H⁺, OH⁻, Na⁺, Cl⁻ and net H₂O, spectator/reactive emphasis without removing any particles. Amber outlines identify the next pair during pause; teal outlines identify the latest water product.
- Mix retains automatic illustrative motion. Mix stepwise begins paused, React 1 pair produces exactly one product while conserving both spectators and remaining reactants, Pause/Resume controls the animation, Replay returns to the selected starting amounts and Reset restores defaults. The chamber freezes during manual inspection; the drifting animation no longer stops when the separate-state sliders rebuild the chamber.
- Final limiting reagent and exact-model pH are revealed after all possible pairs react. Full ionic and formula equations remain available, with the net ionic equation visible. Hydrated-proton notation and bulk solvent/trace-ion omission are explained: H⁺ + OH⁻ → H₂O is shorthand; H₃O⁺ + OH⁻ → 2H₂O is the hydrated representation. One marker represents 1 mmol; the water count is net additional water in the shorthand, not total solvent.
- The particle model is a teaching sequence, not a quantitative collision or rate simulation. Reduced-motion preferences retain instant automatic completion and also permit explicit manual stepping.

## Verification
The existing 19 acid-base model checks, 19 first-round UI/model checks, and all 10 second-round UI checks (including three new Batch 8 regression scenarios) pass, along with 60 shared simulation shell and 14 layout checks. The new tests include reciprocal concentration ratios, reference/reset, cancelled pointer handling, actual zero excess, dynamically expanded log range and individual pair/spectator counts, pause, replay and resume. Production build and static deployment-artifact scan pass. Actual SVG exports were visually inspected; labels and visual markers were improved. The runtime has no usable local browser binary, so composed-page pixels, physical touch, real native fullscreen and projector/light/dark rendering still require staging verification. The static artifact scan is not a penetration test.
