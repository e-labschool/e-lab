# Nucleophilic Substitution — Reactions & Mechanisms

An interactive simulation in which the learner drags the nucleophile in 3D and the reaction responds. Tabs: **SN1 Mechanism**, **SN2 Mechanism**, **Compare**. Modes: **Interact** and **Mechanism Steps** (a true toggle: click again to return to Interact), plus a **Mechanism** button that opens the 2D mechanism drawer (see below). The old Draw Arrows mode was removed. One compact **Options** menu holds the view toggles (space-filling, hydrogens, labels, roles, axis, measurements), Electrons (lone pairs, curly arrows), Analysis (energy profile, slow demonstration, kinetics, takeaways), Stereochemistry (configuration, plane, accessibility) and camera buttons. Status per stage: `NUCLEOPHILIC_SUBSTITUTION_STATUS.md`. Spec: `NUCLEOPHILIC_SUBSTITUTION_SPEC.md`.

No curriculum labels appear in the UI (a jsdom test checks the visible text, including open menus). The catalogue entry lists curriculum `ib-dp` and syllabus `R3.4` as data only.

## Architecture

- `src/lib/reactions/` — reusable, chemistry-agnostic pieces: `chem.js` (charged molecular graph, Lewis lone-pair rule, octet/duet validation with the carbocation sextet, conservation of atoms/charge/electrons/pairs, `transform`), `pchip.js` (monotone interpolation and its inverse, used so a pointer drag maps to one stable coordinate).
- `src/engines/nucleophilic-substitution/data` — species (nucleophiles, leaving groups), examples (SN2, steric series, SN1), stage texts, help, comparison data.
- `lib/system.js` builds a merged graph with persistent atom ids and the ordered list of states and elementary steps (`sn2`, `ionise`, `capture`, `proton`). Partial bonds are never part of connectivity: they are strengths layered on top.
- `lib/geometry.js` evaluates the geometry as a pure function of the single reaction coordinate xi (retained groups keep their azimuth and change a polar umbrella angle; they move as rigid groups, so inversion is a real local inversion, not a mirror or a negative scale).
- `lib/controller.js` is the one authoritative state (xi, engaged, face, substrate pose, free nucleophile pose). Camera state is separate and can never change xi.
- `lib/analysis.js` (approach angle/region, contact repulsion, steric accessibility, signed volume), `lib/arrows.js` (expected arrows and validation), `lib/profile.js` (qualitative profile), `lib/kinetics.js` (relative rates), `lib/text.js` (equations from the graph).
- `lib/mechanism2d.js` (the generated 2D mechanism), `scene/` (react-three-fiber), `ui/` (workspace, arrow layer, energy profile, cards, compare tab, `MechanismDrawer.jsx`, `MechanismFigure.jsx`).

## Stages (coarse, derived from xi)

The drag coordinate xi is continuous; stage labels are windows of xi. Navigation chips: SN2 = Reactants | Transition state | Products; SN1 = Reactants | Carbocation intermediate | Product (| Deprotonation for a neutral nucleophile). Transition-state windows exist for every pathway (`stage.ts`, energy-profile peaks, the TS bracket note) but in SN1 they are not chips. The reactants state already shows delta+ on carbon and delta- on the halogen.

## Mechanism drawer

`lib/mechanism2d.js` builds, from the state graphs and the expected-arrow model, a stepwise textbook mechanism in fully displayed formulas: SN2 = one step shown as two panels (curly arrows on the reactants; transition state in brackets with the double dagger and its charge, then the products); SN1 = ionisation, nucleophilic attack and, for a neutral nucleophile, deprotonation. Lone pairs, formal charges and delta labels come from the Lewis counts of the graphs. The three groups on the reacting carbon are PROJECTED FROM THE 3D GEOMETRY (proper rotation), so wedge/hash patterns are the real configuration (reactant groups lean away from the leaving group, flat at the TS / carbocation, leaning the other way after SN2 inversion). The drawer only reads the reaction state: it never moves xi, opens on the step matching the current 3D stage, has Previous / Next, All steps and Match 3D, and an SN1 attack-face switch (same face as the leaving group, or the opposite face).

## SN1 and inversion

SN1 has no inversion rule. The leaving group leaves, the carbocation is planar, and the nucleophile attacks either face. The default nucleophile start is on the SAME face the leaving group left from, so the product looks like the substrate with the nucleophile where the leaving group was. Geometry: ionisation only flattens the retained groups (109.5 to 90 degrees); attack re-forms the pyramid on the side AWAY from the nucleophile (back to 109.5 for the same face, 70.5 for the opposite face); the groups never cross the plane. For a chiral substrate the opposite face (a labelled control in the racemisation investigation) gives the other enantiomer; for achiral tert-butyl both faces give the same product.

## Reused components

Isomerism Explorer: `stereo.js` (R/S, CIP ranks, stereo identity, enantiomer relationship), `vec.js` (quaternions), `MolModel` radii/colours, the SMILES embedder. Hydrocarbon Studio: molecular graph helpers. Shared 3D: `GuardedFrame` (context loss, no-WebGL notice, keys; gained an optional `extraKeys` prop, backwards compatible), lighting, camera keys, reduced motion. Platform: `InteractiveFrame`, `SimulationActions`, presentation and session-state hooks.

## Drag-and-react model

1. **Phase A (free).** The nucleophile is a free body (drag in the camera plane; Shift or the Depth switch or the wheel for depth). Contact repulsion at 0.78 x the van der Waals sum keeps atoms from overlapping; there is no invisible wall, and the hint explains a blocked or frontside approach.
2. **Engagement.** When the nucleophilic ATOM is within 3.2 A of the carbon and the Nu-C-X angle is at least 150 degrees (SN1 capture: either face), it enters the pathway at its start. Its lateral offset and orientation blend onto the axis between 3.2 and 2.7 A, so nothing teleports.
3. **Phase B.** The drag is projected on the on-screen axis and converted to xi by inverting the monotone Nu-position curve. Pulling back to the start releases the nucleophile at the pose it has. Slider, `[ ]`, stage buttons, Snap to TS and the energy-profile peaks drive the same state.

## Data sources and honesty

Bond lengths and angles are standard textbook values; geometries are idealised and labelled so. Energy profiles are qualitative orderings. Kinetics shows relative rates only. No activation energy, rate constant, partial charge, yield or isomer ratio is stated. SN1 racemisation is described as "a mixture of configurations, not always exactly equal".

## Validation

`npm run test:nucsub` runs `scripts/test-nucsub-engine.mjs` (formulae, valence, charge, lone pairs, conservation, approach region, xi stability, camera independence, entry continuity, SN2 geometry invariants, signed-volume inversion, CIP recomputation including a case where R/S does not flip, steric ordering, SN1 planarity, face to configuration, proton-transfer conservation and clearance, arrows, profile structure, kinetics) and `scripts/test-nucsub-mechanism.mjs` (stages, SN1 same-face / opposite-face signed geometry, no flip artifact, wording, the generated 2D mechanism) and `scripts/test-nucsub-ui.mjs` (jsdom: registration, no curriculum labels, tabs, modes, stages, options, drawer, a click-twice test of every toggle, compare, predict). `scripts/verify-nucleophilic-substitution.mjs` drives real headless Chromium with real pointer drags and writes screenshots (default `/tmp/nucsub-verify`).

## Deviations and limits

See the status document. See the status document for what is not built. The planned catalogue entry `mechanism-builder` in `resources-registry.js` may overlap this simulation and was left untouched for the owner to decide.
