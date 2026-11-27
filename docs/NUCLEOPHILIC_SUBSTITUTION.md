# Nucleophilic Substitution — Reactions & Mechanisms

An interactive simulation in which the learner drags the nucleophile in 3D and the reaction responds. Tabs: **SN1 Mechanism**, **SN2 Mechanism**, **Compare**. Modes: **Interact**, **Mechanism Steps**, **Draw Arrows**. One compact **Options** menu holds the view toggles (space-filling, hydrogens, labels, roles, axis, measurements), Electrons (lone pairs, curly arrows), Analysis (energy profile, 2D mechanism, kinetics, takeaways), Stereochemistry (configuration, plane, accessibility) and camera buttons. Status per stage: `NUCLEOPHILIC_SUBSTITUTION_STATUS.md`. Spec: `NUCLEOPHILIC_SUBSTITUTION_SPEC.md`.

No curriculum labels appear in the UI (a jsdom test checks the visible text, including open menus). The catalogue entry lists curriculum `ib-dp` and syllabus `R3.4` as data only.

## Architecture

- `src/lib/reactions/` — reusable, chemistry-agnostic pieces: `chem.js` (charged molecular graph, Lewis lone-pair rule, octet/duet validation with the carbocation sextet, conservation of atoms/charge/electrons/pairs, `transform`), `pchip.js` (monotone interpolation and its inverse, used so a pointer drag maps to one stable coordinate).
- `src/engines/nucleophilic-substitution/data` — species (nucleophiles, leaving groups), examples (SN2, steric series, SN1), stage texts, help, comparison data.
- `lib/system.js` builds a merged graph with persistent atom ids and the ordered list of states and elementary steps (`sn2`, `ionise`, `capture`, `proton`). Partial bonds are never part of connectivity: they are strengths layered on top.
- `lib/geometry.js` evaluates the geometry as a pure function of the single reaction coordinate xi (retained groups keep their azimuth and change a polar umbrella angle; they move as rigid groups, so inversion is a real local inversion, not a mirror or a negative scale).
- `lib/controller.js` is the one authoritative state (xi, engaged, face, substrate pose, free nucleophile pose). Camera state is separate and can never change xi.
- `lib/analysis.js` (approach angle/region, contact repulsion, steric accessibility, signed volume), `lib/arrows.js` (expected arrows and validation), `lib/profile.js` (qualitative profile), `lib/kinetics.js` (relative rates), `lib/text.js` (equations from the graph).
- `scene/` (react-three-fiber), `ui/` (workspace, arrow layer, energy profile, cards, compare tab).

## Reused components

Isomerism Explorer: `stereo.js` (R/S, CIP ranks, stereo identity, enantiomer relationship), `vec.js` (quaternions), `MolModel` radii/colours, the SMILES embedder. Hydrocarbon Studio: molecular graph helpers. Shared 3D: `GuardedFrame` (context loss, no-WebGL notice, keys; gained an optional `extraKeys` prop, backwards compatible), lighting, camera keys, reduced motion. Platform: `InteractiveFrame`, `SimulationActions`, presentation and session-state hooks.

## Drag-and-react model

1. **Phase A (free).** The nucleophile is a free body (drag in the camera plane; Shift or the Depth switch or the wheel for depth). Contact repulsion at 0.78 x the van der Waals sum keeps atoms from overlapping; there is no invisible wall, and the hint explains a blocked or frontside approach.
2. **Engagement.** When the nucleophilic ATOM is within 3.2 A of the carbon and the Nu-C-X angle is at least 150 degrees (SN1 capture: either face), it enters the pathway at its start. Its lateral offset and orientation blend onto the axis between 3.2 and 2.7 A, so nothing teleports.
3. **Phase B.** The drag is projected on the on-screen axis and converted to xi by inverting the monotone Nu-position curve. Pulling back to the start releases the nucleophile at the pose it has. Slider, `[ ]`, stage buttons, Snap to TS and the energy-profile peaks drive the same state.

## Data sources and honesty

Bond lengths and angles are standard textbook values; geometries are idealised and labelled so. Energy profiles are qualitative orderings. Kinetics shows relative rates only. No activation energy, rate constant, partial charge, yield or isomer ratio is stated. SN1 racemisation is described as "a mixture of configurations, not always exactly equal".

## Validation

`npm run test:nucsub` runs `scripts/test-nucsub-engine.mjs` (formulae, valence, charge, lone pairs, conservation, approach region, xi stability, camera independence, entry continuity, SN2 geometry invariants, signed-volume inversion, CIP recomputation including a case where R/S does not flip, steric ordering, SN1 planarity, face to configuration, proton-transfer conservation and clearance, arrows, profile structure, kinetics) and `scripts/test-nucsub-ui.mjs` (jsdom: registration, no curriculum labels, tabs, modes, stages, options, compare, predict). `scripts/verify-nucleophilic-substitution.mjs` drives real headless Chromium with real pointer drags and writes screenshots (default `/tmp/nucsub-verify`).

## Deviations and limits

See the status document. Chiefly: orbitals, conditions/solvation, 3D mirror/superimpose of saved products, shifts, distribution investigation, Try-It challenges and the auto demo are not built. The planned catalogue entry `mechanism-builder` in `resources-registry.js` may overlap this simulation and was left untouched for the owner to decide.
