# Polymer Studio — status report (spec section 59)

## Implemented
* Three tabs (Addition, Condensation, Structure) as described in `POLYMER_STUDIO.md`. The Repeating Unit Explorer tab was removed on purpose (owner feedback: too much for the classroom); its job is now two toggles on the polymer itself.
* Bond-level animation for addition (simplified pair model, optional radical mechanism with fishhook arrows) and condensation (two electron pairs, water / HCl leaves), triggered by a Polymerise button in Explore and by the big Next button in Learn; pause, replay, scrub, cancel.
* Show repeating unit (bracket, highlight, formula) and Find monomer(s) (split back on the same structure, monomers named by provenance, water added at cut condensation links) as true on / off toggles.
* Structure: linear / branched / cross-linked, labelled coarse-grained, qualitative caption each.
* Explore starts blank on both construction tabs; collapsible tray (labels are never broken mid-word); per-molecule select / move / turn / bin; Undo / Redo / Clear; dark-theme toolbar fixed.
* Camera: dragging empty space rotates, wheel / pinch zooms, one small Reset view. No Depth / Move / Spin buttons, no permanent Key Tools sidebar, no curriculum labels.
* Registration unchanged: live, not featured, IB DP only, thumbnail, count 35, `test:polymer` in `npm test`.

## Existing components reused
`MolStage` / `MolModel` (shared 3D molecule stage), shared-learn-explore panels (Tray, MoleculeTools, ResetView, ModeSwitch, BigCaption, LearnList), SimulationActions, pure `src/lib/functional-groups` helpers.

## New shared components introduced
None added to shared folders. Polymer-specific parts (Diagram with bracket handles, PolyStage with ghost bonds and bead chain, kept-state store) live in `src/engines/polymer-studio/ui/`.

## Architectural decisions
* Pure-JS chemistry layer separated from the UI so it is testable without React (see `POLYMER_STUDIO.md`).
* Persistent atom and bond ids across growth, so animations and Undo keep identity.
* Condensation is a net transformation with a real by-product molecule; hydrolysis is its exact reverse; counters are recomputed from the structures and the history (never incremented independently).
* Repeating units are derived from the backbone, never stored per polymer.
* A fixed-height hint line prevents the canvas resizing under the user's finger (found in verification: a two-line hint shrank the canvas and moved a target by about 12 px).

## Improvements beyond the prompt
Bracket answers classified as smallest / conventional / multiple / incomplete with a derived reason; equivalent-start acceptance; hydrogen-bond schematic derived from donor / acceptor atoms in the actual structure; coarse bead chain for long chains; hydrolysis tool.

## Scientific references
The chemistry content is standard introductory and undergraduate polymer chemistry (addition polymerisation of alkenes; condensation polymerisation of diol / diacid, diamine / diacid, diamine / diacyl chloride and hydroxy-acid monomers; tacticity; thermoplastic / thermoset / elastomer classification; hydrogen bonding in nylon-6,6). **No external source was consulted during this build and none was checked online in this session. All of this is cited from memory of standard textbook treatment (for example IUPAC polymer nomenclature recommendations and general polymer chemistry texts), not from verified citations.** Because of that, no numerical material property is given anywhere in the simulation; a reviewer should check the qualitative statements in `data/text.js` and the property pictures against a trusted source before classroom use.

## Tests actually performed
* `node scripts/test-polymer-engine.mjs`: 63 checks passed (electron ledger and atom conservation for every addition and condensation step, dimer step, repeating-unit and monomer finding for polyethene, PVC, PET and nylon-6,6, graph / formula / mass, tacticity, geometry, hydrolysis reversal in the engine, workspace, honest-text check).
* `node scripts/test-polymer-ui.mjs`: 32 checks passed in jsdom (registration, independence, three tabs, no Repeating Unit Explorer, staging and Polymerise / Cancel, scrub, radical switch, both toggles on addition and PET condensation, Learn Next, Structure, no console errors).
* `node scripts/verify-polymer-studio.mjs`: 36 checks passed in headless Chromium with real mouse input (tile drags, drag onto a monomer stages a join, Polymerise, growth with the radical view, toggles, representations, bin / Undo / Clear, Learn Next, condensation staging, PET toggles, Structure, dark toolbar, tray labels) and screenshots that were inspected by eye.

## Known limitations (verification)
* Only software WebGL (SwiftShader, about 1 frame per second) in headless Chromium and jsdom. **Not verified:** a real GPU, real touch hardware or a smartboard, Safari / iPad, or a screen reader. The 44 px check measures element boxes only.
* Frame-rate behaviour on real hardware is unknown.
* Dark theme and Present mode were only checked by one screenshot each.
* At 1100 px wide the header tabs can wrap onto a second row.

## Known limitations (scope)
* The electron pictures are teaching models: the addition default is a simplified pair picture; the radical view shows one propagation step and not the initiator (the model chain end group is hidden at the growing end); the condensation picture is a net transformation (two bond pairs), not a mechanism with intermediates.
* While a step is staged or playing the camera frames the reacting groups; the surrounding chain is partly out of view by design (press Reset view or cancel for the whole chain).
* Learn now has one step per example (no growing chain in Learn); growth over several units is in Explore.
* Canvas share in Learn at 1366 x 768 is below the owner's 65 % target (see the numbers in the final report of this revision).
* The unit toggles need at least two units (addition) or two repeats (condensation) and are disabled with an explanation for the coarse bead chain (more than 14 units).
* Hydrolysis and the water tile are not part of the UI any more; the hydrolysis engine function remains and is tested.
* Copolymers are not modelled. Atomistic coils exist only up to 20 units.
* Stretch-and-release / heating simulations and a hydrolysis mechanism are not built.

## Open decisions for the owner
* Whether to source and add any quantitative material data (it would need a cited, verified table).
* Whether Present mode and dark theme need dedicated polish.
