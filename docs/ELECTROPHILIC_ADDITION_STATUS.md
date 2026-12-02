# Electrophilic Addition — Reactions & Mechanisms: status

Honest report in the shape of section 31 of `docs/ELECTROPHILIC_ADDITION_SPEC.md`. "Verified" says HOW: `node` (pure engine tests), `jsdom` (UI without WebGL), `chromium` (headless Chromium + SwiftShader software GL, real mouse events, screenshots looked at). **Never verified**: a real GPU, real touch / pen hardware, Safari, Firefox, a screen reader, a physical smartboard. Touch targets are measured in CSS pixels (every visible control >= 44 px at 1366x768, 1024x768 and 820x1100), not on a device.

## Priority order (spec section 30) and state

| # | Scope | State | Verified by |
|---|---|---|---|
| 1 | Shared architecture + Learn / Explore (blank Explore, tray, per-molecule select / turn / dustbin, Learn list in fixed order with NEXT highlighted, one reaction per button, Replay, big equation + caption, Mechanism drawer, Options with real toggles, Present, Help / More information) | done | node, jsdom, chromium |
| 2 | Ethene pi-bond tab (sigma framework, unhybridised p orbitals, sideways overlap = ONE pi bond as density above and below, H-Br meets the pi bond) | done (pictures + one step) | jsdom, chromium (screenshots) |
| 3 | HX addition with manual drag (ethene with HBr, HCl, HI; every alkene of the tray with HBr / HCl / HI) | done | node (all tray combinations), chromium (real mouse drag, engagement, mid-step TS, release, commit) |
| 4 | Markovnikov pathway selection: the dragged-to carbon decides the route; both routes explorable and labelled not equal; Compare the two routes (static pictures from the engine); Discover the rule; carbocation-stability panel | done (see deviation 2) | node, jsdom, chromium (secondary and primary route by real drag) |
| 5 | Bridged halonium and anti addition (ethene, cyclohexene -> trans-1,2-dibromocyclohexane, cis / trans-but-2-ene -> enantiomers / meso, CIP descriptors computed from 3D) | done | node (bridge connectivity, backside geometry, stereo outcomes, pose independence), chromium |
| 6 | Acid-catalysed hydration with full proton accounting (3 steps, protonated alcohol, catalyst regenerated) | done | node (H and charge counts), jsdom, chromium |
| 7 | Optional extras | **not built** (see Deferred) | - |
| 8 | Validation + interaction refinement | done as far as the limits above allow | all |

## Features implemented
See `docs/ELECTROPHILIC_ADDITION.md` section 1 for the user-facing list and section 2 for the architecture. In short: 22 Learn reactions (4 pi-bond pictures, 3 HX, 3 halogen, 4 stereochemistry runs, 2 hydration, 6 Markovnikov), 8 alkenes x 6 reagents in Explore (160 engageable routes all complete in the engine tests), Mechanism drawer generated from the recorded steps (acyclic, halonium triangle and cyclohexane skeleton layouts), qualitative energy profile, stereochemistry card, Fine control (slider / step / complete / release / tap-to-bring-together with a choice of face).

## Existing components reused
Chem core `src/lib/reactions/chem.js`; Isomerism Explorer (`parseSmiles`, `embed`, vector / quaternion maths, R/S, relationship, ring cis / trans, canonical key, formula); Free Radical Substitution (`condensed`, `nameHalo`, `layoutDisplayed`, `FrsStage` / `SceneGroup` rendering pattern); Hydrocarbon Studio (`nameMolecule`, `ringCore`, `components`); shared Learn / Explore pieces; shared mechanism frame / figure / panel; shared 3D scaffolding. Nucleophilic Substitution's controller pattern and CSS (renamed `ea-`) were the template for the shell.

## New shared functionality
* `MechanismFigure.jsx`: optional `noLabel` flag on an atom (skeletal ring vertex). No other simulation sets it; their tests stay green.
* Nothing else in shared code was changed. The new geometry (`morph.js`, `completeTetra`, halonium / anti rules) lives in this engine only, because the linear atom-transfer geometry of the substitution engines does not describe alkene protonation, a bridged ring or anti opening.

## Architectural decisions
* One description per elementary step (`roleOf`, `pairInfo`, `specsFor`, `approachTest`, `makePlan`) drives the 3D scene, the 2D drawer, the Learn lessons and the tests, so they cannot disagree.
* The scene is state in plain JS; React only presents it. The camera is never part of the chemistry state.
* Learn is "species + steps" data run by the same Scene calls the user's hands use; there is no separate scripted animation.
* The complex coordinate xi starts at the exact pose of engagement (no teleport); dragging back to 0 releases in that pose; releasing at xi >= 0.92 completes the step (a drag cannot be expected to land on exactly 1).
* Learn and Explore have **separate scenes**, so switching mode never destroys the other mode's work. Panels and toggles are view state only.
* The 3D stage is never unmounted while a mode is shown (unmounting and re-mounting the WebGL canvas threw an OrbitControls error in a Chromium run; fixed by keeping it mounted).

## Improvements beyond the brief
* Stereo labels (R / S, meso, cis / trans on the ring, enantiomer / diastereomer relationship) computed from the coordinates and independent of how the molecule is turned (tested).
* The tap alternative can choose the face (from above / below), so the two enantiomeric outcomes of cis-but-2-ene are reachable without dragging.
* Every one of the 160 alkene x reagent routes in the tray completes in the engine test, not only the curated Learn list.
* Hint text for wrong approaches names the reason ("Hydrogen first", "that face is shielded by the bridging halogen ...").

## Scientific references (cited from memory: check them before quoting them to students)
* IUPAC Compendium of Chemical Terminology ("Gold Book"): electrophilic addition, carbocation, halonium ion, Markownikoff rule.
* Roberts, I.; Kimball, G. E. *J. Am. Chem. Soc.* 1937, 59, 947: the bridged halonium ion as the reason for anti addition of halogens.
* Prelog, V.; Helmchen, G. *Angew. Chem. Int. Ed. Engl.* 1982, 21, 567: the CIP rules (the R / S labels use the library of the Isomerism Explorer).
* Clayden, Greeves, Warren, *Organic Chemistry*, 2nd ed., OUP 2012, chapters on electrophilic addition to alkenes and on carbocation stability (inductive effect and hyperconjugation).
* Typical bond lengths in `lib/geom.js` are standard textbook values (e.g. CRC Handbook of Chemistry and Physics), used only to draw the model.

## Tests performed
* `node scripts/test-electrophilic-engine.mjs`: 41 tests (conservation of atoms / charge / electrons / pairs for every step of every lesson; every product's name and formula; both Markovnikov routes by dragging to either carbon; regiochemistry of every unsymmetrical alkene; halonium bridge connectivity; backside (anti) geometry; trans-1,2-dibromocyclohexane; enantiomers / meso; pose independence of R / S; hydration proton accounting and catalyst regeneration; tetrahedral and planar geometry of the products; Scene lifecycle: engage / xi / commit / undo, release at xi = 0, select / turn / delete never react, blank Explore, refusal of unsupported pairs; all 160 tray routes).
* `node scripts/test-electrophilic-ui.mjs`: 28 jsdom tests (registration, tabs, no curriculum labels, blank Explore, tray by tab, Learn lists / next highlight / only the lesson's species, Replay, every option toggle restores view and scene, panels, drawer follows the reaction and never changes the scene, Present).
* `node scripts/verify-electrophilic-addition.mjs`: headless Chromium, real mouse: tile drags, a reagent dragged by an atom to either carbon, the Br-first refusal with its hint in the info line, mid-step capture, commit, capture of the bromide, the other route, the select / turn / dustbin tools, camera (rotate, zoom, reset), every Learn button, real-time cyclohexene run, the drawer in Learn and Explore, options, the Markovnikov cards, 44 px measurements, no horizontal overflow, no console errors. Screenshots (looked at) in `/tmp/ea-verify`.
* `npm test` and `npm run build` (see the final report for the result of the run).
* The "live simulations" count assertions were raised from 32 to 33 in `scripts/test-simulation-library.mjs`, `verify-platform-simulations.mjs` (two places), `test-isomerism-ui.mjs`, `test-nucsub-ui.mjs`, `test-radical-ui.mjs`.

## Known scientific and technical limitations
* The free carbocation is a **teaching intermediate**. The primary carbocation of the less-favoured route is shown only for comparison and described as much less stabilised; no energies, ratios or percentages are given.
* Atoms are drawn with typical bond lengths and a fixed approach cone (50 degrees from the pi / p axis); transition-state geometries are interpolated, not computed. The energy profile is a sketch of the shape.
* Attack of the halide / water on the carbocation is permitted from either face; the resulting single-enantiomer name (for example (2S)-2-bromobutane) is one outcome of a pair that forms equally, and the stereochemistry card says so.
* Names come from the existing namers; branched chains with a stereocentre get an unnumbered descriptor ("(S)-2,3-dibromo-2-methylbutane") rather than an invented locant. The unbranched-chain namer calls CH3CH2+ "ethyl cation" and the primary propyl cation "propyl cation" (not "primary" or "1-propyl"): correct but terse.
* Condensed formulas print the cation carbon first (CH2+CH3 rather than CH3CH2+).
* Only one halogen-addition medium (non-aqueous). Water attacking the bromonium ion is mentioned in text only.
* Software-GL only (about 1 frame per second in the tests). Frame-rate on real classroom hardware is untested.

## Deferred (not in the UI; no placeholders)
* Carbocation rearrangements (1,2-hydride / methyl shifts): needs a new elementary step kind that moves a group between two carbons.
* The peroxide effect (radical anti-Markovnikov addition of HBr).
* Bromohydrin formation as a simulated step (only a text note under *Halogen > Options > Bromine water*).
* Learn "step by step" manual mode (Learn plays automatically and Replay repeats it; the student may drag the molecules at any time, and Fine control gives a slider).
* Distances / angle read-outs and a bond-angle display on the sigma-framework picture (the caption states "about 120 degrees"; no measured value is shown).
* Larger-type Present mode (Present hides the lists and toolbar only).

## Deviations from the brief and why
1. **Tabs**: the brief's three tabs are present; the contextual choice (hydrogen halide / halogen / hydration) is a segmented control shown under *Electrophilic Addition* only. It also filters the Explore tray's reagents. Reason: keeps the tray short enough to see without scrolling.
2. **Compare**: two static engine-generated pictures with the two cations and products side by side, not two live 3D workspaces. Reason: one WebGL canvas per workspace is already heavy under software GL; the Markovnikov Learn buttons let the student replay each route in a full workspace.
3. **No separate "Draw Arrows" mode** (as instructed): curly arrows are an option that follows the molecules, and the drawer always shows them.
4. **Release threshold**: a release at xi >= 0.92 completes the step instead of requiring exactly 1.
5. **Learn with no button pressed** shows the blank 3D stage (message in the info line) rather than a separate blank panel, so the WebGL canvas is never re-created.

## Review as a teacher on a smartboard
* Starts blank; tiles are large and draggable or tappable; the turn handle and dustbin are 48 px; the reagent can be dragged by one atom; hints are in one line under the canvas, never over the molecules.
* Weak spot to watch in class: the *approach* has to come from above or below the alkene plane with the hydrogen leading; the info line explains each refusal, and Fine control > *Bring ... to ...* does it for you.

## Review as a student exploring alone
* Learn buttons are in order with the next one marked; each plays one reaction with a one-line caption; the Mechanism drawer shows the curly arrows for the step on screen. *Discover the rule* hides the statement until the student asks for it.

## Open decisions for the owner
* Whether the five deferred extras should be scheduled (hydride shift is the most valuable next one: it explains why 3-methylbutan-2-yl does not stay secondary).
* Whether Compare should become two live workspaces.
* Whether the unbranched-chain cation names should say "primary / secondary / tertiary".

## Global UX pass (smartboard)
Done:
* Learn: the big NEXT bar under the canvas steps through the lessons of the tab in order and plays each; one-line caption; at the end "Try Explore". The Learn list stays.
* Pointer model (shared): press anywhere on a molecule and drag to move it; empty canvas orbits; wheel zoom; right / middle / Shift / two-finger pan; selecting or moving never advances a reaction.
* Shared BondElectrons from the curly arrows that start on a bond (H-Br, Br-Br, bridge opening, proton transfer): the pair travels to the receiving atom. Options toggle (default on). The Mechanism drawer's frames carry `be` (break: bond to atom; form: lone pair to atom).
* Compact chrome, canvas fills the height (62 % at 1366 x 768 in Learn, 72 % in Explore), sticky tray / list, dark toolbar.
Limits: the two-line caption keeps Learn just under the 65 % target at 1366 x 768 (53 % at 1024 x 768).
Tests: `test-electrophilic-ui.mjs` unchanged and passing; `test-organic-ux.mjs` (Next walk, drawer electrons).

Shared behaviour, API and adoption notes: `docs/SHARED_ORGANIC_UX.md`. Tests: `npm run test:organic-ux`, `npm run verify:organic-ux`. Verified with software WebGL (SwiftShader) and a mouse only (no real touch hardware / GPU).
