# Isomerism Explorer: Same Formula, Different Structures

Interactive 3D simulation registered as `isomerism-explorer` (live, not featured, IB DP only, Organic chemistry, S3.2). Source: `src/engines/isomerism-explorer/`.
Requirements: `docs/ISOMERISM_EXPLORER_SPEC.md`. Honest, per-feature status: `docs/ISOMERISM_EXPLORER_STATUS.md`.

## What a student can do

Two primary categories (**Structural Isomerism**, **Stereoisomerism**) and a collapsible side navigation that lists the investigations of the selected category. There is no permanent
Key Tools panel and no curriculum label anywhere in the simulation (tests check both), so it can be embedded in Learn pages as it is.

| Category | Investigation | What it shows |
|---|---|---|
| Structural | Start here, Chain, Position, Functional group, Ring-chain, Metamerism, Tautomerism | graph-derived comparison of constitutional isomers; build / rearrange tools that really change connectivity; keto/enol hydrogen migration |
| Stereo | Conformational: ethane, butane, cyclohexane | internal rotation from one torsion state; Free / Sawhorse / Newman / Dual views; qualitative energy profile; ring flip |
| Stereo | Geometrical: ethane vs ethene, cis/trans, when is it possible, E/Z, rings | restricted rotation (conceptual twist and return), real CIP priorities, alkene builder, cyclic cis/trans |
| Stereo | Optical: Mirror images, Find the stereocentres, Build a chiral centre, R / S, Several centres (meso), Optical activity | mirror generation; Mirror / Free / Overlay views; Kabsch superimposition; stereocentre identification; builder; R/S with Orient group 4 away and wedge-dash; diastereomers, meso, 2^n counting; 3D polarimeter, racemic slider, enantiomeric excess |

Each investigation has a guiding question and a Reveal conclusion button, a compact comparison table beneath the workspace (collapsible), optional Help / More info popovers and a Presentation Mode that hides
the navigation and the table and enlarges the stage.

## Architecture

```
src/engines/isomerism-explorer/
  IsomerismExplorer.jsx   shell: header, categories, side nav, popovers, presentation mode, test hook window.__ISO_TEST (read-only)
  lib/        pure logic, no React / three.js (node tests)
  data/       curated molecules (SMILES + IUPAC base name), boiling points, help text, guided examples
  scene/      MolStage (one <Canvas>, orbit camera, fixed views, whole-molecule drag), MolModel (imperative per-frame meshes), Overlays, PolarStage
  ui/         Workspace (toolbar, stage, table, question), parts, CompareTable, nav, investigations in ui/inv/
```

**One authoritative state per investigation.** The torsion angle (conformers), the ring-flip coordinate, the attempt phase (twist), the pose and internal-rotation offsets of each molecule (optical) and the composition and
analyser angle (polarimeter) are stored once. 3D, Newman diagrams, tables, readouts and halos are derived from them, so two views can never disagree.

**Rebuild, never accumulate.** Internal rotations are rebuilt from the reference coordinates each time (`lib/rotation.js`, `lib/conformer.js`, `lib/optical.js`), so thousands of rotations cannot drift; bond lengths are exact.

**Pose is separate from coordinates.** Rotating or moving a molecule as a whole changes its pose (`lib/manip.js`), never its coordinates, configuration or conformation. Dragging a molecule is not the camera orbit.

**Performance.** `MolModel` creates meshes once and copies numbers from the mutable descriptor every frame; shared geometries; the canvas renders on demand and switches to continuous rendering only while something animates;
one animation clock (`lib/clock.js`) runs only while a ticker exists. The clock can be stepped by tests (`globalThis.__ISO_MANUAL_CLOCK`).

### Reused components

| From | Used for |
|---|---|
| Hydrocarbon Studio `lib/molecularGraph.js`, `lib/vec3.js`, `lib/viewAlign.js` | molecular graph format, hydrogens, neighbours, rings, vectors, principal-axis alignment |
| `engines/shared-3d` (`GuardedFrame`, `StudioLighting`, `StageShell`, `CameraKeyApi`, `elementStyle`, `useReducedMotion`) | accessible 3D frame (context-loss notice, keyboard orbit and zoom), lighting, no-WebGL notice, element colours |
| Mole Lab hooks (`useElementSize`, `layoutClass`, `useIsDark`) | responsive layout class and dark mode |
| Interactive shell (`InteractiveFrame`, `SimulationActions`, presentation / session hooks) | frame, full screen, open in new tab, session state |

No new dependency was added.

## Data sources and validation

* **Molecules** are data: a SMILES string (with stereo tags) and a verified IUPAC base name. Formula, condensed formula, geometry, CIP labels, R/S, E/Z and cis/trans are all derived, never typed in. CIP descriptors in names (for example "(R)-butan-2-ol") come from the model's own coordinates.
* **Constitution identity**: colour refinement plus individualisation (`lib/canon.js`), returning every canonical labelling (all automorphism images). Alkane counts 1, 1, 1, 2, 3, 5, 9, 18, 35, 75 are reproduced by exhaustive enumeration.
* **Stereo identity** (`lib/stereo.js`): `stereoKey` is the minimum over labellings of tetrahedral signs, double-bond cis/trans and ring cis/trans. The mirror key flips the signs. Chirality (`chiral`, `achiral`, `meso`) and the relationship of two molecules (`identical`, `enantiomers`, `diastereomers`) come from these keys, not from a failed overlay.
* **CIP**: rules 1a (atomic number, sphere by sphere, duplicated atoms for multiple bonds) and 1b (isotope mass). Rules 2 to 5 are not implemented: a tie is reported, never guessed, and no example needing them is offered. R/S uses the triple product of the three highest-priority bond vectors.
* **Superimposition** (`lib/optical.js`, `lib/align.js`): Horn's quaternion method (equivalent to Kabsch). The rotation is built from a unit quaternion, so its determinant is always +1 and a reflection can never be returned. All symmetry-equivalent atom correspondences are searched (graph automorphisms times interchangeable hydrogens). *Try superimposition* first fits rigidly, then, if needed, searches rotations about single bonds (coordinate descent) of the second model. Enantiomers fail for every such rotation; achiral molecules and conformers of one stereoisomer succeed.
* **Alignment feedback** (green / orange halos, "aligned atoms n of N") is computed from the real 3D world coordinates of both molecules over the best valid correspondence, tolerance 0.45 angstrom. It never uses 2D screen overlap.
* **Orient group 4 away** is a proper rotation of the actual molecule about the stereocentre (shortest-arc quaternion, animated by slerp). The wedge-and-dash drawing is derived from the depth of each ligand; R/S is always computed from the 3D coordinates, so a change of view cannot change R into S.
* **Boiling points** are shown only from verified sources, else an em dash. Three values are recorded (isobutane, butane, 1-butene, NIST WebBook with the stated uncertainty). Enantiomers share the boiling point of the original; conformers have none.
* **Polarimeter** (`lib/polar.js`, `scene/PolarStage.jsx`): ONE state { polariser axis 0, sample rotation alpha, analyser axis beta }; the scene, the end-on dial and the readouts are all derived from `axesOf`. Eight unpolarised waves, one transmitted wave, a plane that turns by alpha inside the tube, an analyser that is dragged / slid / stepped, a beam of amplitude |cos theta| and brightness I = I0 cos^2(theta) (theta = acute angle between the plane leaving the tube and the analyser axis).
* **Conformation names**: staggered and eclipsed at the characteristic angles, gauche = the staggered butane conformation at 60 and 300 degrees, anti = 180, SKEW = anything else between an eclipsed and a staggered conformation; within 3 degrees "Near ...".
* **Optical activity** is illustrative: the rotation of a pure enantiomer is a teaching value of plus or minus 30 degrees, proportional to the enantiomeric excess, labelled as such on screen. No real specific rotation is given.
* **Energy profiles** are qualitative (no invented numbers). The restricted C=C twist is a conceptual picture of the rotational barrier, not molecular dynamics.

## Tests

`npm run test:isomerism` (part of `npm test`): `scripts/test-isomerism-model.mjs`, `-structural`, `-conformers`, `-geometrical`, `-optical` (node), `-ui` (jsdom: real DOM events; the 3D stage shows its no-WebGL notice there).
`scripts/test-isomerism-rework.mjs` (jsdom: Mirror View round trip, polarimeter state and dial alignment, toggle rule, steady layout, conformation naming) is part of `test:isomerism`; `npm run verify:isomerism-rework` is the matching Chromium run (mirror round trip, real mouse and touch drag of the analyser, 3D-versus-dial angles, pixel-steady layout while spinning, 44 px targets).
`npm run verify:isomerism` runs `scripts/verify-isomerism-explorer.mjs` in headless Chromium with software GL (build to a temporary directory, `vite preview`, stepped clock, real mouse drags) and writes screenshots at desktop, tablet and phone sizes for every major investigation.

## Deviations from the specification

* The generic "coloured groups" tetrahedral model uses real atoms (F, Cl, Br, I) as stand-ins for the groups and is labelled as such (`tetra-different`, `tetra-repeated`).
* The builder allows one ring at most (3 to 6 atoms). Only specified bonds are offered for conformational rotation; the optical labs offer every acyclic single heavy-atom bond.
* The Sawhorse is a genuine 3D camera view, not a 2D drawing.
* Try superimposition switches to Overlay View so the result is shown with halos; after an overlay the pair is re-centred in the stage.
* In Mirror View the image is always the true reflection of the original and the pair is always separated either side of the mirror plane; when switching to Free or Overlay the image keeps the pose it had, and ENTERING Mirror View restores the canonical separated layout (the original keeps its orientation and conformation). Pressing Overlay (or Free) again returns to the exact earlier view and poses; Generate mirror image toggles the image on and off.
* Toggle rule: every on/off control is a true toggle (second press restores the exact earlier state). Spin / Pause / Resume, Reset, Try superimposition and the answer buttons are actions, not toggles.
* The comparison table starts folded on screens shorter than 800 px.

## Known limits

* Verified only in headless Chromium with software WebGL; not on a real GPU, real touch hardware, Safari, Firefox or with a screen reader.
* CIP rules 2 to 5 are missing, so molecules that need them (pseudo-asymmetric centres, E/Z with stereo-dependent priorities) are not offered.
* Stereoisomer counting covers tetrahedral stereocentres (up to three in the examples); double-bond isomerism is covered in the geometrical investigations, not combined with centres.
* Further Exploration items (epimers, anomers, Fischer and Haworth projections, axial chirality and atropisomerism, allenes, restricted rotation in biphenyls) are listed as not yet available; they are not buttons.
* The ring-flip and several animations are checked at their endpoints by the stepped test clock, not as continuous motion.
