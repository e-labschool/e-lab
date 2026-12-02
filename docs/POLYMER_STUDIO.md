# Polymer Studio — From Monomers to Materials

Standalone e-Lab simulation (`/simulation/polymer-studio`, catalogue id `polymer-studio`). Authoritative requirements: `POLYMER_STUDIO_SPEC.md`. Honest status and verification limits: `POLYMER_STUDIO_STATUS.md`.

## What it is
A construction-and-investigation tool for polymer chemistry with four tabs, in this order:

1. **Addition Polymerization** — Learn: seven examples (ethene, propene, chloroethene, tetrafluoroethene, phenylethene, methyl methacrylate, acrylonitrile), one per button, each showing only its own example with Play / Replay / Fine / Add another unit. Explore: starts completely blank; drag (or tap) monomers from a collapsible tray, drop a monomer on a chain end to grow it (animated), units slider, Chain options (end groups H / open continuation ports, zigzag / coil, head-to-tail / alternating, tacticity), Information panel (monomer, repeat unit, n, finite chain formula and mass, all derived from the structure).
2. **Condensation Polymerization** — Learn: nine examples (aliphatic polyester, PET, nylon-6,6, nylon-6,6 via diacyl chloride with HCl, PLA, a model polypeptide, ...). Explore: blank canvas, 13 monomer tiles plus Water; join by tapping a reactive site then a compatible site, or dragging a tile onto a highlighted site; the by-product (H2O or HCl) is a real molecule built from atoms of the reactants; hydrolysis tool is the exact reverse and consumes water; counters are derived from the structures and the history.
3. **Repeating Unit Explorer** — four activities (mark the repeating unit with draggable brackets or arrow buttons, monomer to polymer, polymer to monomer, identify the type), three levels, gradual hints, reveal.
4. **Structure & Properties** — qualitative, coarse-grained pictures: chain architecture (linear, branched, lightly / highly cross-linked), packing, forces between chains (hydrogen-bond schematic only where the structure has donor N-H and acceptor C=O), material classes (thermoplastic, thermoset, elastomer). No numbers are shown or implied.

Every Explore tab keeps its workspace when you switch tabs, open or close panels, change representation or use Present mode (the toggle rule). Undo, Redo and Clear are available; Clear returns to a blank canvas and can be undone.

Representations (one control, six options): Ball & stick, Space-filling, Displayed, Skeletal, Condensed, Repeat unit. All of them are drawn from the same molecular graph.

## Scientific scope (what the models mean)
* The 3D "construction model" shows which bonds change. It is **not** a spontaneous reaction and carries a visible chip saying so. The condensation model is a **net transformation**, not a mechanism.
* Chains longer than 14 units are shown as a coarse bead chain (one bead per repeat unit; labelled as not atoms); 2D drawings are shortened with a note beyond five units. Information always reports the real n.
* Coil is a conformation change by rigid torsion rotations (bond lengths, angles and configuration unchanged); atomistic coils are generated up to 20 units.
* Tacticity is measured from the 3D model (configuration of the stereogenic backbone carbons) and shown only where the monomer has a side group.
* No force, stress, temperature, crystallinity percentage or activation energy appears anywhere. Where a value would need a source, the UI is qualitative.

## Architecture
* `src/engines/polymer-studio/lib/` — pure JS, no React: `chem.js` (graph, formula, mass, ring perception), `rigid.js` and `embed3d.js` (geometry, PCA alignment, coil), `addition.js` (chain build / extend / shrink / tacticity), `condensation.js` (monomers, net-transformation joins, hydrolysis), `transition.js` (approach / transition / product frames and dashed ghost bonds), `repeat.js` (periodic-unit analysis from the backbone), `network.js` and `imf.js` (qualitative property pictures), `workspace.js` (bodies, poses, undo / redo, selection), `library.js` (polymers for the Repeating Unit Explorer).
* `ui/` — one component per tab, shared `Diagram` (2D drawings with bracket handles), `PolyStage` (wraps the shared `MolStage` and adds ghost bonds and the coarse bead chain), shared parts and a kept-state store.
* Independent of Functional Group Studio: own catalogue entry, folder, session state, tests and docs. Only pure `src/lib/functional-groups` helpers and the shared 3D molecule stage / Learn-Explore panels are reused.
* Repeating units are derived from the backbone: bridge bonds split the chain into segments, segments are hashed with a Weisfeiler-Lehman style key, and the shortest period of the key sequence gives the repeat unit. Bracket answers are classified (smallest, conventional, multiple, incomplete) from that analysis, not looked up.

## Registration
Live, not featured, curriculum IB DP only (no curriculum labels inside the simulation), thumbnail `public/sim-thumbs/polymer-studio.webp`, live simulation count 35.

## Tests
* `npm run test:polymer` = `scripts/test-polymer-engine.mjs` (56 checks) + `scripts/test-polymer-ui.mjs` (42 checks, jsdom). Included in `npm test`.
* `node scripts/verify-polymer-studio.mjs [outDir]` — headless Chromium with real pointer events (software WebGL), 38 checks and screenshots. Not part of `npm test` (needs a browser).
