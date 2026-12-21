# Simulation 2.0 — Phase 2, Batch 3: Atomic structure

Cumulative base: `elab-site-v6-simulation-2-phase-2-batch-2-mixtures-gases.zip`.
This release enhances three more simulations (9 of 40 now individually enhanced in Phase 2). The Phase 1 shared presentation work applies throughout the catalogue. All earlier teacher, student, admin, content, navigation, signup and security features are retained. No new database migration or authorization change is required.

## Build an Atom
- The central stage has a high-contrast dark visualization surface in both themes, live species identity and proton/neutron/electron counts.
- Switch between whole atom and nucleus close-up without resetting the atom. The latter separates individual nucleons visually, retains their original stable slots, and labels them with their charge or neutron symbol. The scale fits the whole nucleus. This is a schematic, not actual nuclear packing or measured radii.
- Pause/resume the illustrative shell motion, hide/show configuration to enlarge the stage, and independently adjust particle counts. Reduced-motion preference is respected. Undo also supports toggling Auto-balance. Existing element/isotope inspection, challenges, isotope mixer and stability guidance remain.
- The wide view reserves roughly two thirds of the chamber width for the visual; short or narrow containers have a scroll fallback.

## Electron Configuration Explorer
- Teacher reveal has a shared electron count projected directly from the final ground-state configuration: partial notation, orbital arrows and shell populations agree at every step. Revealing an atom or ion is a notation demonstration, not a physical filling process.
- Step by electron or by subshell; seek, pause/play, go back, reset and show all. Compact display options retain the labels, valence highlighting and choice of diagrams. The finished notation, shorthand and explanatory notes remain available.
- The responsive shell graphic occupies a major central panel, with separated dots, fixed concentric shells for the represented configuration and live counts. Fe²⁺ correctly highlights the occupied 3d valence manifold rather than the entire third shell.
- Student builder continues to enforce Pauli and Hund rules, assess the resulting configuration, explain exceptions, and support hints. The optional live shell schematic draws *only* the student's placements, including an incorrect placement; it does not disclose the answer. Clearing the builder clears prior feedback and guesses.

## Ionization Energy Explorer
- Experiment, Atom focus and Graph focus switch between representations without clearing the data, prediction or graph preferences. The atom is the main visual area, and the compact shell key identifies the shells instead of shrinking the diagram to fit labels.
- The existing prediction-first gate remains; Show all genuinely permits supplying energy without prediction. An energy-threshold meter appears only after the relevant value is revealed. Try 90% and Set exact threshold provide quick demonstration points while manual slider and exact input stay available.
- An insufficient input leaves the electron bound. At or above the model threshold, a single electron leaves the shell (no duplicate in flight). The workspace owns the removal state, not the animation component, so switching focus cannot cause a second removal or a lost commit. Reset/element selection cancel the pending commit. Excess energy and inner-shell jumps are explained using existing numerical data.
- Existing successive- and first-ionization-energy graphs, comparisons, table and selected-element scope remain.

## Verification
Targeted checks passed: build-an-atom (23), electron-config model/UI (13 + 8), ie-explorer (8), atomic-data (61), atomic-round2 (9), simulation-phase2-batch3 (7), simulation-phase2-batch2 (7), dashboard-layout (14), simulation-shell (60). The new tests are integrated into npm test. The production build and static build security scan passed; existing CSS optimization and chunk-size warnings remain. No full-site end-to-end test or security penetration test was performed.

**Staging requirements:** A runnable Chromium binary was not available (the installed wrapper has no executable). Automated testing covers actual model and React state, focus switching, and build output; it is not a real-browser visual validation. Check light/dark mode on desktop, mobile and projector, embedded and full-screen. Specifically verify the stage sizes, legibility of orbital arrows and nucleon symbols, visibility of the threshold controls and graph axes, and keyboard focus and scrolling. Browser-delivered material cannot be guaranteed impossible to capture. Keep the prior deployment and private-media requirements from the earlier batches.
