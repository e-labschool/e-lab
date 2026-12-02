# Electrophilic Addition — Reactions & Mechanisms (specification of what was built)

Route: `/simulation/electrophilic-addition` · id `electrophilic-addition` · catalogue label (= window title) "Electrophilic Addition — Reactions & Mechanisms" · live, **not** featured, curriculum `ib-dp` only (catalogue default), syllabus `R3.4`, thumbnail `public/sim-thumbs/electrophilic-addition.webp`.
Brief: `docs/ELECTROPHILIC_ADDITION_SPEC.md`. Honest status and deviations: `docs/ELECTROPHILIC_ADDITION_STATUS.md`.

## 1. What the student / teacher sees

* **Header**: three tabs, *π Bond*, *Electrophilic Addition*, *Markovnikov's Rule*; **Learn | Explore** switch (Explore is the default); Help, Present, the shared Open-in-new-tab / full-screen actions.
* **Toolbar**: under *Electrophilic Addition* a three-way choice *Hydrogen halide | Halogen | Hydration*; **Mechanism** (drawer) and **Options**.
* **Explore (teacher)**: the canvas starts **completely blank**. The left tray holds *Alkenes* (ethene, propene, but-1-ene, cis- and trans-but-2-ene, 2-methylpropene, 2-methylbut-2-ene, cyclohexene) and *Reagents* (HBr, HCl, HI | Br₂, Cl₂ | H₃O⁺, H₂O, chosen by the tab / choice). A tile is **dragged** onto the canvas (it lands under the pointer) or **tapped** (it lands in a free place). *Clear* returns to blank.
* **Manual reaction**: drag the reagent **by an atom** to the alkene. The pair engages only for a *chemically valid* approach (hydrogen first, from above or below the plane of the π bond; halogen over the middle of the C=C; nucleophile into the empty p orbital; halide on the side opposite the bridge; water to the acidic hydrogen). A wrong approach does not react and the **info line under the canvas** says why. Once engaged, dragging the atom along the approach moves the reaction coordinate ξ (bonds fade / form, partial charges δ+ / δ− appear, the transition state is marked ‡); dragging back to ξ = 0 releases the pair in the pose it was in; releasing near the end commits the step. **The carbon you drag to decides the route** (both Markovnikov routes can be explored).
* **Per-molecule tools** (Explore): tap a molecule → a ≥ 44 px turn handle and dustbin appear beside it. Turning / selecting / deleting never advances a reaction.
* **Camera**: drag empty space rotates, wheel / pinch zooms, one small *Reset view*. No Depth / Move / Spin buttons, no Draw-Arrows mode.
* **Learn (students)**: a left list with **one reaction per button** in a fixed order (the next one is highlighted, Back / Next arrows); a button shows **only that reaction's molecules** and plays it (Replay, a big equation and a one-line caption). Groups: *The π bond of ethene* (σ framework, p orbitals, sideways overlap, H–Br meets the π bond); *Hydrogen halide addition* (ethene + HBr / HCl / HI); *Halogen addition* (ethene + Br₂, ethene + Cl₂, cyclohexene + Br₂); *Halogen addition: stereochemistry* (cis- and trans-but-2-ene, each from the top and the bottom face); *Acid-catalysed hydration* (ethene, propene); *Markovnikov* (propene + HBr by the favoured and the less-favoured route, but-1-ene, 2-methylpropene, 2-methylbut-2-ene, propene hydration).
* **Mechanism drawer** (toggle): 2D curly-arrow mechanism generated from the **same recorded elementary steps** as the 3D engine (reactant row, product row, full-headed arrows for electron pairs). Learn: the steps of the reaction shown. Explore: every step committed so far plus the engaged step ("in progress"). Previous / Next / All steps / Match 3D. Viewing another step never changes the 3D state.
* **Options** (all real toggles; each restores the exact previous state and never resets the scene): Space-filling · Atom labels · Partial charges · p orbitals · π electron density · Curly arrows · Transition-state mark · Energy profile (qualitative) · Stereochemistry of the products (CIP R / S from the 3D model, chirality / meso, cis / trans on the ring, enantiomer / diastereomer relationships) · Fine control (slider, step, complete, release, tap-to-bring-together with a choice of face) · Compare the two routes (propene + HBr) · Discover the rule · Why the more substituted carbocation? · Bromine water (text note).

## 2. Architecture (`src/engines/electrophilic-addition/`)

| Layer | Files | Notes |
|---|---|---|
| Pure chemistry | `lib/steps.js` (roles, valid pairs, sites, approach tests, `makePlan`), `lib/chemgraph.js`, `lib/species.js`, `lib/naming.js`, `lib/stereoinfo.js` | One description per elementary step (`roleOf`, `pairInfo`, `specsFor`, `approachTest`, `makePlan`) used by the 3D engine, the 2D drawer and the tests. Graph format = hydrocarbon-studio `molecularGraph`; counts / validity from `src/lib/reactions/chem.js`. |
| Geometry | `lib/geom.js`, `lib/morph.js` | `morph.js` is a new tree-relative interpolation engine (each atom moves relative to its spanning-tree parent, bond length by lerp, direction by slerp, each on its own ξ window). `completeTetra` is the new constraint that places substituents on free tetrahedral slots (alkene protonation, ring-fixed neighbours, pyramidalisation); bridged halonium and anti ring opening have their own rules. The linear atom-transfer geometry of the substitution engines is **not** reused. |
| State | `lib/scene.js`, `lib/anim.js` | Plain-JS `Scene`: persistent graph, free rigid bodies, engaged complexes (ξ), select / turn / delete, snapshots + undo, tap alternative (`bringTo`, `stageApproach`), Tween with a manual clock for tests. |
| Learn | `lib/lessons.js` | Lessons are only *species + steps*; the runner stages, glides, engages, advances ξ and commits through the same Scene calls Explore uses. `simulateLesson` computes the steps headlessly for the drawer and the tests. |
| Drawer | `lib/layout2d.js`, `lib/mechanism2d.js` | Acyclic species reuse the shared 90° layout; added: bridged-halonium triangle and a skeletal hexagon for cyclohexene (wedge / hash from the 3D coordinates). |
| Rendering | `scene/EaStage.jsx`, `scene/EaGroup.jsx`, `ui/Overlay.jsx` | Pre-allocated meshes (no allocation while dragging), dashed fading partial bonds, fading second C=C line, p-orbital lobes, π density, empty p lobes on carbocations; labels / δ / curly arrows are an overlay re-projected from live coordinates. |
| UI | `ElectrophilicAddition.jsx`, `ui/*`, `data/text.js`, `ElectrophilicAddition.css` | Shared Learn / Explore pieces + shared mechanism panel. |

### Reused (not copied)
`src/lib/reactions/chem.js`; Isomerism Explorer `parseSmiles`, `embed`, vector / quaternion lib, `stereo.js` (R/S, relationship, ring cis/trans), `canon.js`, `formula.js`; Free Radical Substitution `condensed`, `nameHalo`, `layoutDisplayed`; Hydrocarbon Studio `nameMolecule`, `ringCore`, `components`; `shared-learn-explore` (ModeSwitch, Tray, LearnList, BigCaption, MoleculeTools, ResetView, MiniPicture), `shared-mechanism` (frame, MechanismFigure, MechanismPanel), `shared-3d` (GuardedFrame, lighting, key API, no-WebGL notice).

### New / generalised shared code
One minimal generalisation of `shared-mechanism/MechanismFigure.jsx`: an optional `noLabel` flag on an atom (skeletal ring vertex). The other simulations never set it, so they are unchanged.

## 3. Chemistry model (and what it deliberately is not)
* Every step is a graph edit with checked **atom, charge, electron and electron-pair conservation** and per-atom Lewis validity.
* **HX**: π electrons → new C–H bond; H–X pair → X⁻; trigonal planar cation (empty p orbital); halide / water attacks the cation from either face; hydration has three steps (protonation → protonated alcohol R–OH₂⁺ → deprotonation by a second water) with the catalyst regenerated.
* **X₂**: bridged halonium (three-membered ring, X⁺ with two lone pairs, no open carbocation); ring opening by X⁻ from the side opposite the bridge (anti). Stereochemistry (R/S, meso, trans-1,2-dibromocyclohexane) is **computed from the coordinates**, not looked up.
* The free carbocation of HX / hydration is a teaching intermediate; the primary carbocation of the less-favoured route is shown for comparison only and labelled as such.

## 4. Numbers
No activation energies, percentages or charges are shown. Bond lengths / approach distances / the 50° approach cone are illustrative drawing constants (listed in `lib/geom.js` and `lib/steps.js`). The energy profile is a shape sketch; its heights are drawing parameters (`lib/profile.js`).

## 5. Tests
`npm run test:electrophilic` (also appended to `npm test`): `scripts/test-electrophilic-engine.mjs` (pure chemistry), `scripts/test-electrophilic-ui.mjs` (jsdom). Real-pointer verification in headless Chromium: `node scripts/verify-electrophilic-addition.mjs [outDir]` (not part of `npm test`, like the other verify scripts).
