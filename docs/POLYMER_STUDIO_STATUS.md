# Polymer Studio — status report (spec section 59)

## Implemented
* All four tabs as listed in `POLYMER_STUDIO.md`; stages 1-5 of the spec's stage order at the scope below.
* Explore starts blank on both construction tabs; collapsible tray; drag-and-drop first with tap alternatives; per-molecule select / move / turn / bin; Undo / Redo / Clear.
* Learn: one example per button in a fixed order with Play / Replay / Back / Next / Fine (and "Add another unit" / "Next monomer").
* Camera: dragging empty space rotates, wheel / pinch zooms, one small Reset view. No Depth / Move / Spin buttons, no permanent Key Tools sidebar, no curriculum labels.
* Registration: live, not featured, IB DP only, thumbnail, count 35 (all count assertions updated), `test:polymer` in `npm test`.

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
* `node scripts/test-polymer-engine.mjs`: 56 checks passed (graph, formula and mass, atom conservation, repeating-unit analysis, tacticity, geometry with no non-bonded overlaps, transition frames, hydrolysis reversal, counters, workspace, honest-text check).
* `node scripts/test-polymer-ui.mjs`: 42 checks passed in jsdom (registration, independence, tabs, blank start, drag / tap flows via the UI hooks, Learn, Explore, brackets, properties, no console errors).
* `node scripts/verify-polymer-studio.mjs`: 38 checks passed in headless Chromium with real mouse down / move / up on the built app: tile drags, drop on chain end, turn handle, bin, Undo / Redo / Clear, toggle rule, camera drag and wheel, six representations, Learn Play / Fine / Next / Back, tap-tap condensation join with water, bracket drag, 44 px measurement of every visible control on all four tabs, narrow viewport (820 px) without horizontal overflow, Present mode, no console errors. Screenshots were inspected by hand.
* Full `npm test`: the run was cut off by the tool time limit inside `test:electrophilic` (no failure seen up to that point; every earlier script including all live-count assertions passed); `test:electrophilic`, `test:functional-groups` and `test:polymer` were then run separately and passed. A single uninterrupted `npm test` was NOT completed. `npm run build` succeeds. `oxlint` reports 0 errors (warnings only, including React-compiler style warnings in the Polymer Studio tabs).

## Known limitations (verification)
* Only software WebGL (SwiftShader, about 1 frame per second) in headless Chromium and jsdom. **Not verified:** a real GPU, real touch hardware or a smartboard, Safari / iPad, or a screen reader. The 44 px check measures element boxes only.
* Frame-rate behaviour on real hardware is unknown.
* Dark theme and Present mode were only checked by one screenshot each.
* At 1100 px wide the header tabs can wrap onto a second row.

## Known limitations (scope)
* First dimerisation of two addition monomers is instantaneous; later additions are animated.
* Hydrolysis is a non-animated net transformation.
* Repeating Unit Explorer is 2D only.
* Copolymers are not modelled.
* Atomistic coils exist only up to 20 units; the bead chain is generic and not chemistry-specific.

## Deferred / not built (absent from the UI)
* Free-radical chain mechanism with fishhook arrows (stage 6).
* Stretch-and-release and heating simulations: a coarse-grained network test did not separate none / light / high cross-linking reliably, so a simulation would have been misleading. Only static qualitative pictures are provided.
* Tacticity as a separate teaching module beyond the Chain options and measured label, and a hydrolysis mechanism (stage 6 items).

## Significant deviations and reasons
* Stage 6 (radical mechanism, extended tacticity, hydrolysis mechanism) not attempted: the spec allows it only if the core is solid, and unfinished work had to be absent rather than stubbed.
* The structure and properties tab has no dynamic physical simulation, for the reason above.

## Open decisions for the owner
* Whether to source and add any quantitative material data (it would need a cited, verified table).
* Whether Present mode and dark theme need dedicated polish.
