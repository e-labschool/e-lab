# Isomerism Explorer status

Legend: **FW** fully working (implemented AND tested) | **P** partial | **PEND** pending (not built; never shown as a button) | **NV** built, not yet verified.
Verification levels: **node** (pure-logic tests), **jsdom** (UI wiring, no WebGL), **chromium** (headless Chromium with SwiftShader software GL, ~1 fps, stepped test clock).
NOT verified anywhere: a real GPU, real touch hardware, Safari, Firefox, a screen reader.

## Stage 1 - core infrastructure  (done)

| Item | Status | Verification |
|---|---|---|
| Registration (catalogue live, not featured, `ib-dp` only, S3.2, Learn embedding, component map, resources registry) | FW | jsdom + library tests (count 30) |
| Two primary categories, collapsible side navigation that changes with the category, no Key Tools panel, no curriculum labels | FW | jsdom |
| Shared molecular model: graph (reused Hydrocarbon Studio format) + SMILES-with-stereo reader + geometry embedder + formula / condensed / canonical identity | FW | node (18 tests) |
| Genuine 3D stage (react-three-fiber, imperative per-frame updates, orbit camera, fixed views, context-loss + no-WebGL notices) | FW | chromium screenshot; jsdom for the no-WebGL path |
| Whole-molecule rotate / translate maths (pose separate from coordinates) | NV | node tests arrive in Stage 5 |
| Introduction: butane vs 2-methylpropane, identical molecules in different orientations | FW | jsdom (table, reveal, step 2) |
| Help / More info popovers, Presentation Mode, Reveal Conclusion | FW | jsdom |
| Boiling-point data | PEND | data file exists, **no value entered until verified** (shown as an em dash) |

## Stage 2 - structural isomerism  (done)

| Item | Status | Verification |
|---|---|---|
| Chain isomerism compare (C4-C7 groups), canonical duplicate detection | FW | node (28 tests: alkane counts 2, 3, 5, 9, 18 up to C8; 35 and 75 for C9, C10) |
| Position, functional-group, ring-chain, metamerism comparisons with graph-derived tables | FW | node + chromium screenshots viewed (1366x768) |
| Build / rearrange: Move group, Join atoms, Bond order, Undo/Redo/Reset/Hint, found collection | FW | node (editor ops) + chromium REAL mouse clicks on atoms and bonds: pentane to 2-methylbutane to 2,2-dimethylpropane (Found 3 of 3), duplicate message, propene to cyclopropane (lower C=C, join C1-C3), bond-order cycling |
| Primary / secondary / tertiary highlighting, functional-group and ether-side detection | FW | node |
| Tautomerism (keto/enol, real H migration animation, pairing logic in lib/tautomer.js) | FW (logic) / P (animation) | node tests now genuinely import and run the pairing; the animation is viewed only at its endpoints (the stepped test clock does not play it) |
| Boiling points | P | only three NIST WebBook values recorded (isobutane, butane, 1-butene); all others show an em dash. Later NIST page fetches returned the wrong compound, so nothing else was entered |
| Limits | - | one ring maximum in the builder; CIP rules 2-5 not implemented (Stage 5) |
| Thumbnail public/sim-thumbs/isomerism-explorer.webp | FW | generated with scripts/capture-sim-thumbs.mjs and viewed |
| Full `npm test` and `npm run build` | FW | pass |

## Stage 3 - conformational isomerism  (done)

| Item | Status | Verification |
|---|---|---|
| Ethane / butane (central C2-C3) internal rotation from reference coordinates; ONE torsion state drives 3D, Newman diagram, readout, name, table, energy marker | FW | node (no drift over 100 000 steps, bond lengths exact, IUPAC sign, clockwise convention) + jsdom + chromium real-clock spin/pause |
| Spin / Pause / Resume / Reset, speed, direction, manual slider, snap list, previous / next, ethane and butane names, intermediate wording | FW | node + jsdom |
| 3D Free / Sawhorse / Newman (camera blend) / Dual (two genuine 3D stages, one state) | FW | chromium screenshots viewed; jsdom for state equality |
| Optional Newman diagram derived from the 3D coordinates | FW | node + chromium |
| Qualitative energy profile (no numbers; butane ordering verified) | FW | node + jsdom |
| Cyclohexane chair / half-chair / twist-boat / boat / flipped chair; coordinated ring flip; axial / equatorial and up / down highlighting; substituted rings | FW | node (101 steps: bond lengths, stereo identity, faces) + jsdom + chromium |
| Reduced motion with manual alternatives | FW (jsdom) | real prefers-reduced-motion in a browser not exercised |
| Selecting other bonds (e.g. C1-C2 of butane) | PEND | only the specified bonds are offered; no dead buttons |
| Conventional 2D Sawhorse projection | PEND | the Sawhorse is a genuine 3D view; no 2D sawhorse drawing |

## Stage 4 - geometrical isomerism  (done)

| Item | Status | Verification |
|---|---|---|
| Ethane vs ethene Attempt Rotation: one phase, ethane full turn, ethene limited twist with decelerating resistance and return, message, meters | FW | node + jsdom + chromium |
| Side / end-on / dual views, optional p orbitals and pi overlap derived from geometry | FW | chromium screenshots viewed |
| Cis / trans pairs, independent whole-molecule rotation, Switch configuration, highlight, molecular plane | FW | node + jsdom + chromium |
| Alkene builder (all 4096 group choices checked) | FW | node |
| Guided E / Z with real CIP (atomic number, first point of difference, duplicated atoms) and explanations | FW | node + jsdom |
| Cyclic cis / trans, six-ring flip preserving cis / trans | FW | node + jsdom |
| Isotope-based priority | PEND | logic exists; no example offered |
| stereoKey fix: ring cis / trans of 1,4-type centres was missed | FIXED | node |

## Stage 5 - optical isomerism  (done)

| Item | Status | Verification |
|---|---|---|
| Mirror generation: exact reflection of the coordinates in a transparent mirror plane (hideable); Original / mirror / mirror image; the image follows the original like a real reflection | FW | node (reflection, posed reflection, R/S inverted) + jsdom + chromium |
| Views Mirror View / Free Manipulation / Overlay View; orientation, position and conformation preserved on switching | FW | jsdom (snapshot equality) |
| Independent 3D rotation and translation of each molecule (drag Rotate / Move: Free, Horizontal, Vertical, Depth; optional X / Y / Z turn buttons; Align centres) | FW | jsdom + chromium REAL mouse (a drag rotates only that molecule, the camera does not move) |
| Internal bond rotation (Spin / Pause / Resume / manual slider / Reset selected bond; click a bond or choose it) on every acyclic single heavy-atom bond; never changes the configuration; the image turns the opposite way | FW | node (no drift, bond lengths exact, stereo key unchanged) + jsdom + chromium (bond click) |
| Overlay with a semi-transparent second molecule and opacity control; green / orange halos and an alignment indicator from real 3D coordinates over a valid atom correspondence | FW | node (depth changes the answer) + jsdom + chromium screenshots viewed |
| Try superimposition: Horn / Kabsch proper rotation (det +1, never a reflection), all symmetry mappings, then search of bond rotations; unsuccessful for enantiomers, successful for achiral molecules and conformers; limits stated on screen | FW | node + jsdom + chromium (butan-2-ol fails, propan-2-ol succeeds) |
| Chirality, relationship and counting decided from stereo identity, not from a failed fit | FW | node |
| Stereocentre identification: click a carbon, whole branches highlighted in four colours, graph-based comparison, explanation; meso example | FW | node + jsdom + chromium (real click on the stereocentre) |
| Examples: achiral (methane, dichloromethane, propan-2-ol, tetrahedral model with a repeated group) and chiral (tetrahedral model with four different groups, CHFClBr, butan-2-ol, 2-chlorobutane, 2-bromobutane, lactic acid, alanine) | FW | jsdom |
| Chiral builder: nine substituents, real 3D geometry, mirror image, superimposition attempt, swap labelled as a configuration change | FW | node (all combinations tested are real tetrahedra, swap gives the enantiomer, repeated groups are achiral) + jsdom |
| R / S: priorities with CIP feedback, progressive examples, Orient group 4 away (smooth proper rotation of the molecule), 1 to 2 to 3 reading, guidance when group 4 points toward the viewer, wedge-and-dash derived from depth that never changes R into S | FW | node (40 random cameras) + jsdom + chromium (real camera) |
| Several centres: 2,3-dichlorobutane, tartaric acid, an open-chain aldopentose; per-centre configuration selector (labelled as not a rotation); identical / enantiomers / diastereomers; meso; actual count against 2^n | FW | node + jsdom + chromium |
| Generic "coloured groups" tetrahedral model | P | real atoms (F, Cl, Br, I) stand in for the groups and the model says so |
| CIP rules 2 to 5 | PEND | a tie is reported; no example needing them is offered |
| Combining stereocentres with stereogenic double bonds in counting | PEND | counted separately in the geometrical investigations |

## Stage 6 - optical activity  (done)

| Item | Status | Verification |
|---|---|---|
| 3D polarimeter (light source, polariser, sample tube with enantiomer markers, rotating analyser, detector) with animated light waves, analyser reading and Find the darkest field | FW | node (Malus's law, sign convention) + jsdom + chromium screenshots viewed |
| Racemic slider and presets: pure (+), racemic, pure (-), achiral; observed rotation proportional to the enantiomeric excess; ee shown | FW | node + jsdom |
| Rotation scale | P | the +/-30 degree scale is ILLUSTRATIVE and labelled so; no real specific rotation is shown |
| Reduced motion: waves stay still, sliders are the alternative | FW (jsdom + chromium) | emulated prefers-reduced-motion in Chromium |

## Stage 7 - refinement  (done, with the limits below)

| Item | Status | Verification |
|---|---|---|
| Presentation Mode: hides navigation and table, larger text and controls, Escape exits, state preserved | FW | jsdom + chromium screenshot viewed |
| Responsive: desktop 1366x768, tablet 820x1180, phone 390x844 (icon-only buttons keep their accessible names; the phone layout scrolls inside the frame; the navigation collapses after a choice) | FW | chromium screenshots viewed; no horizontal overflow; touch-target check |
| WebGL unavailable notice, context-loss message, reduced motion, keyboard orbit / zoom on the focused stage, dark theme | FW | chromium (software GL) |
| `scripts/verify-isomerism-explorer.mjs`: screenshots of every major investigation at three sizes + real pointer and science checks | FW | run |
| Real GPU, real touch hardware, Safari, Firefox, screen reader | NOT VERIFIED | |
| Further Exploration (epimers, anomers, Fischer, Haworth, axial chirality, allenes, biphenyls) | PEND | listed as not available, not buttons |
