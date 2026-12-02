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
| 3D polarimeter (light source, polariser, sample tube with enantiomer markers, rotating analyser, detector) with animated light waves, analyser reading and Find the darkest field | FW | REDESIGNED in the rework below (this row describes the first version) |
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

## Rework after teacher feedback (smartboard review)  (done; limits listed)

Verification: **node** (`scripts/test-isomerism-optical.mjs`, `-conformers`), **jsdom** (`scripts/test-isomerism-rework.mjs`, 26 tests), **chromium** (`npm run verify:isomerism-rework`, software GL, stepped clock, real mouse and CDP touch events). All screenshots listed were looked at.

| Item | Status | Verification / notes |
|---|---|---|
| 1. BUG: Mirror View collapsed after Overlay / Free (both molecules on the same centre) | FIXED | Cause: entering Mirror View recomputed the image from the original's pose, and Overlay + Align centres / Free moves had left the original at the stage centre. Now entering Mirror View restores the canonical layout (original at x = -d, orientation and conformation kept, image = exact reflection) and the original cannot cross the mirror plane in Mirror View. jsdom: Mirror -> Overlay -> Align centres -> Free -> Mirror and a scrambled-poses variant (separation, sides, exact reflection to 1e-9, quaternions and torsions kept). chromium: gap 2+ A and 150+ px in the screenshot, exact reflection, also after bond spin |
| 2a-c. Polarimeter: unpolarised light (8 waves in 8 planes), polariser passes ONE plane (the other waves die at the polariser, the aligned wave continues as the single transmitted wave), plane turns inside the tube by the sample rotation (+/-30 degrees illustrative scale, labelled; racemic and achiral 0), translucent plane sheets before and after the tube | FW | viewed (aligned / crossed / intermediate screenshots); node + jsdom for the maths and state |
| 2d. Analyser rotatable | FW | WHY it was not: the analyser mesh had no pointer handlers (only a small slider in the toolbar), so a drag on it orbited the camera. Now: drag the ring or the knobs on the analyser itself (native pointer events in the capture phase; orbit is disabled during the drag, no jump on grab), slider, +/-1 and +/-5 degree buttons, arrow keys (Shift = 5) on the focused stage. chromium: real mouse drag to 20, 100, 160 deg lands within 1 deg, camera does not move; CDP touch-event drag to 125 deg; jsdom: buttons, slider, keys, wrap at 180 |
| 2e. Malus's law: beam after the analyser with amplitude |cos theta|, brightness readout and glowing detector | FW | I = I0 cos^2(theta), theta = acute angle between the plane leaving the tube and the analyser axis (shown); maximum 100 percent aligned, 0 percent crossed; node (grid of angles) + jsdom + chromium screenshots |
| 2f. End-on circle matches the 3D scene | FW | one description of the three planes (`axesOf` in lib/polar.js) drives the scene, the dial and the readouts. chromium: angles read back from the actual three.js objects equal the dial for several samples / analyser angles (< 0.01 deg), and with "Look along the beam" the axes PROJECTED through the real camera equal the dial on screen (< 0.5 deg). Cause of the earlier disagreement: the side view foreshortens planes tilted toward / away from the camera; the camera is now oblique and "Look along the beam" gives the exact dial view |
| 2g. Find the darkest field, enantiomer / racemic / ee controls | FW | node + jsdom + chromium (analyser 60 for (-), 120 for (+), 90 for racemic and achiral) |
| 3. TOGGLE RULE (whole simulation) | FW | audited every investigation. Fixed: Generate mirror image (now "Hide mirror image", second press restores the exact earlier state), Overlay View and Free Manipulation (second press returns to the exact view and poses it was entered from), Compare (Start here), Match orientation, Orient group 4 away (second press turns back), Further Exploration headings (could not be closed once an item inside was open), Swap groups (swapping the same pair again undoes the count). jsdom: each toggle is pressed twice and the whole DOM state plus the hook state must equal the starting snapshot (header, navigation, table, intro, structural labs, conformational, cyclohexane, geometrical, optical, polarimeter). NOT toggles by design: Spin / Pause / Resume / Reset, Try superimposition, Align centres, Switch configuration (a swap, tested to return after two presses), Find the darkest field, answer buttons |
| 4. Layout jitter while spinning | FIXED | fixed-size angle / reference / name slots with tabular numbers, table with fixed layout, fixed row heights and a fixed "Now" column showing a one-word name, reserved one-line hint and legend, no scrollbars (scrollbar-gutter, overflow hidden), Newman diagram and energy marker follow the angle every frame through a subscription while the page re-renders at most ~10 times a second. chromium: 90 frames of spinning ethane and butane at 1366x768 and 1920x1080, bounding boxes of the toolbar and every child, the table and every cell, the workspace, stage area, footer, readout and page are identical to 0.01 px; no scroll container appears. jsdom: text mutations per second bounded, no toolbar / table nodes added or removed. Polarimeter: stage, toolbar, side panel, Malus card and footer keep exact size for all samples and angles |
| 5. Conformation naming | FIXED | "Intermediate conformation" replaced by "Skew (between eclipsed and staggered)". Gauche stays the STAGGERED butane conformation at 60 and 300 degrees (butane 90 gives Skew, 60 gives Gauche, 62 gives "Near gauche"). Within 0.5 deg the plain name, within 3 deg "Near staggered / eclipsed / gauche / anti". Butane has a labelled Gauche snap button (alternates 60 / 300) plus Anti and Eclipsed, ethane Staggered and Eclipsed, and a one-line legend. node + jsdom |
| 6. Smartboard usability | FW (measured) | every button, select, slider and checkbox label is at least 44 x 44 px in 9 investigations at 1920x1080 and 1366x768 (chromium), including the shared new-tab / full-screen buttons; 14 px text minimum for controls |
| Comparison table folded by default on screens shorter than 800 px | CHANGED | at 1366x768 the larger targets leave too little room for the 3D stage with the table open; one press opens it. At 1080 px height it starts open |
| Remaining limits | | not verified on a real GPU, real touch hardware (CDP touch events only), Safari, Firefox or a screen reader. At 1366x768 with More controls, the energy profile and the Newman diagram all open in the conformational labs, the content is taller than the frame (the layout is stable, the table is clipped). The polarimeter's analyser angle is a half-turn axis (0 to 180); unpolarised waves are a drawing of eight planes, not a statistical ensemble; "waves stopped at the polariser" is a visual simplification of absorbing the perpendicular components |

## Learn | Explore (shared shell `src/engines/shared-learn-explore/`)

| Item | Status | Verification / notes |
|---|---|---|
| Header | DONE | compact Learn \| Explore control (default Explore) replaces the two category tabs; `cat` is now derived from the open investigation (`__ISO_TEST.state()` also reports `mode`). |
| Learn | DONE | left list (`ui/learnItems.js`, built from `ui/nav.js`) with ONE investigation / topic per button in a fixed order (structural, further exploration, then stereoisomerism), next one tagged, Back / Next; the not-yet-available topics are a note, not dead buttons. The existing investigations (Start here, chain, position, functional, ring, metamerism, tautomerism, conformational, geometrical, optical) are the Learn content, unchanged. |
| Explore | DONE | `ui/Explore.jsx`: completely blank canvas (no WebGL canvas until a molecule is dropped), tray of 25 molecules (chains, functional groups, rings and alkenes, mirror images) with picture, derived formula and derived stereo name (R / S, E / Z), tick on used tiles, Clear, one Reset view, hints only in the bottom info line (and Help). Any number of molecules, the same one twice too. Body drag moves a molecule, empty-space drag orbits the camera. |
| Info line | DONE | names and formulae are derived from each structure; the relation (same molecule / enantiomers / diastereomers / structural isomers / different formulae) is computed by `relate()` from the canonical key and the stereo identity, never from the pose. |
| Per-molecule tools | DONE | click an atom to select a molecule (blue halo); a round turn handle spins ONLY that molecule (position, camera and the others untouched; arrow keys work on the handle) and a dustbin removes ONLY that molecule. Both 48 px. Selecting does nothing else. Tests: `scripts/test-isomerism-explore.mjs` (22) and real mouse events in `scripts/verify-learn-explore.mjs isomer` (screenshots inspected). |
| Toggle rule | DONE | the Explore canvas lives in the page, so Learn then Explore restores the molecules, places, orientations and selection exactly (jsdom + Chromium). The old nav-toggle / Further Exploration group toggles no longer exist; the rework test no longer exercises them. |
| Tests updated | DONE | `test-isomerism-ui.mjs` and `test-isomerism-rework.mjs` mount in Learn mode and use `learn-item-*`; category-tab, nav-toggle and nav-further tests were replaced by Learn-list tests. |
| Limits | | not verified on a real GPU or touch hardware; the mirror-image tiles (`tartaric-C`, the 2,3-dichlorobutane pair) rely on the existing library SMILES; investigations that were multi-tab inside one Learn button still show their own sub-controls (they were not split into separate one-example screens); the older `verify:isomerism*` Chromium scripts still use the removed `nav-*` / `cat-*` testids and were not updated. |

## Global UX pass (smartboard)
Done:
* Learn: the big NEXT bar under the lab walks the investigations in list order (structural, further, conformational, geometrical, optical), caption = the lab's first help line, end button "Try Explore". Each lab opens ready; its own controls (Spin, Compare, Reveal ...) animate it, Next does not auto-play them.
* Pointer model (shared) in `MolStage`: press anywhere on a molecule (atom, bond or silhouette) and drag to move that molecule; empty canvas orbits; wheel zoom; right / middle / Shift / two-finger pan; the turn handle and dustbin stay. Fixed a bug found while testing: re-subscribing the gesture during a drag cancelled it (now ref-based). The optical-activity (polar) stage uses the shared orbit settings.
* Space: the comparison-table toggle moved into the question row (no blank strip), tighter toolbar and header, sticky list / tray, the lab area scrolls (Next stays) when a toolbar is tall, dark toolbar checked.
Limits: canvas share is the lowest of the five sims: 53 % of a 1366 x 768 viewport on the first lab (300 to 410 px across the 21 labs; the Build a chiral centre toolbar has four rows), 55-62 % at 1920 x 1080 where the table opens. Below the 65 % target; a further gain would need the labs' toolbars redesigned.
Tests: existing isomerism tests pass; `test-organic-ux.mjs` (Next walks all 21), `verify-organic-ux.mjs` (real-mouse body move, orbit, zoom, pan).

Shared behaviour, API and adoption notes: `docs/SHARED_ORGANIC_UX.md`. Tests: `npm run test:organic-ux`, `npm run verify:organic-ux`. Verified with software WebGL (SwiftShader) and a mouse only (no real touch hardware / GPU).
