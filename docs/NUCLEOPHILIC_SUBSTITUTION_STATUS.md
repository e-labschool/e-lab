# Nucleophilic Substitution — Reactions & Mechanisms: status

Honest, per-stage status. "Verified" says HOW: `node` (pure engine tests), `jsdom` (UI without WebGL), `chromium` (headless Chromium + SwiftShader, real pointer events). Never verified: a real GPU, real touch hardware, Safari, Firefox, a screen reader.

| Stage | Scope | State | Verified by |
|---|---|---|---|
| 1 | Data-driven engine (`src/lib/reactions`, `src/engines/nucleophilic-substitution/lib`), registration, thumbnail | done | node, jsdom (registration) |
| 2 | Genuine drag-and-react SN2 (free 3D phase, engagement, one authoritative xi, stop/rotate/continue/back, keyboard/slider/stage alternatives) | done | node (xi stability, camera independence, entry continuity), chromium (real mouse drags) |
| 3 | Stereochemistry and sterics: computed R/S, plane of retained groups, steric series with conformer-averaged accessibility meter, space-filling | done | node (signed volume, CIP recomputation, ordering), chromium (screens) |
| 4 | SN1: leaving-group handle, planar carbocation that stays, attack from either face, TS1/TS2, Return to Intermediate | done | node, chromium |
| 5 | Neutral nucleophiles: protonated product and proton transfer to a second base; saved products for the racemisation comparison (R/S and enantiomer relationship computed) | done (see gaps) | node |
| 6 | Electrons: lone pairs (counts from Lewis rule), curly arrows that follow the molecule, Draw Arrows with real validation, 2D mechanism synced to the stage | done except orbitals | node (arrow model), chromium (real clicks) |
| 7 | Qualitative energy profile (synced marker, clickable peaks), Kinetics (relative rates), Compare tab (two workspaces, optional synced progress, table behind a button, Predict the Mechanism), Takeaways | done except conditions/solvation | node, jsdom, chromium |
| 8 | Presentation mode (state preserved), responsive layouts, reduced motion, no-WebGL notice | done (basic) | jsdom, chromium (820x1180 and 390x844 viewports, not real devices) |

## Added in round 2 (coordinator review)

- Layout fixes: stage explanation moved into the info row (never over the molecules); the in-stage hint is small, at the bottom and dismissable; the keyboard-hint pill moved; the carbocation carbon keeps its normal atomic radius (the "huge red sphere" was the unused second water drawn at the origin before the proton-transfer step, now hidden until that step); the plane of retained groups is a subtle disc.
- Steric model: conformer-averaged, cosine-weighted accessibility of a wide (45 degree) backside cone at TS-like depths, obstacles including beta-carbon substituents (reacting-carbon hydrogens excluded). Neopentyl is now strongly hindered: well below propyl and ethyl, below isobutyl, close to the secondary substrates (not below them). Tested.
- Orbitals (donor, sigma* C-X with a node and alternating phases, empty p), phase colours distinct from charge/role colours, transparency slider, qualitative-sketch label. Node-tested geometry.
- Conditions menu: substrate, nucleophile, leaving group build custom examples (supported combinations are built and conservation-tested; unsupported ones are refused with a reason); solvent protic/aprotic and temperature are explained in hedged words only; Show Solvation draws oriented water molecules around the separated anion for protic solvents.
- SN1: mirror / superimpose of saved products in a rotatable viewer (Isomerism Explorer rigid fit, mirror reflection and stereo identity), illustrative face-shielding investigation (toy model, counts only), carbocation stability comparison (qualitative, with qualifications).
- Compare: Before / After for one reaction (two independent controllers, computed R/S on each side).
- Try-it challenges (spec 28.1) checked against live state with specific feedback; secondary Demo / Stop demo (never auto-starts).

## Not built (no dead buttons: none of these appear in the UI)

- 1,2-hydride and 1,2-methyl shifts with migrating-pair arrows: these need a new elementary step kind that moves a group between two carbons in the engine; not started.
- A 3D (WebGL) mirror view: the product comparison uses an orthographic SVG ball-and-stick viewer instead.
- Solvation of an aprotic solvent is described in words, not drawn; solvation is drawn only around the leaving-group anion and a free anionic nucleophile.
- Orbital sketches are qualitative ellipsoids and look cluttered at the SN2 transition state because the lobes overlap the atoms.
- "Predict the relative rate" appears as a Try-it quiz; the "identify the likely pathway" challenge is covered by Predict the Mechanism on the Compare tab, not by a separate Try-it item.

## Known limitations

- Steric accessibility is a rigid-probe, conformer-averaged geometric measure labelled "model". Neopentyl is now strongly hindered but is not ranked below the secondary substrates.
- Tertiary SN2 is deliberately not offered a pathway (the nucleophile can be dragged but never engages).
- All TS/product geometries are idealised and labelled so; no activation energies, rate constants, charges or yields are invented.
- Unsupported combinations (other mechanisms, E1/E2) are out of scope.

## Round 3 (teacher feedback: simpler, more interactive, smartboard)

Done:
- **Draw Arrows removed** (mode, overlay hot spots, validation UI). `lib/arrows.js` stays: it supplies the arrow model for the 3D curly-arrow option and the 2D mechanism. Modes are Interact | Mechanism Steps.
- **Mechanism drawer** (toolbar button, true toggle): generated stepwise 2D mechanism, Previous / Next, All steps, Match 3D, tag on the step matching the 3D view; it never changes xi. Node tests check arrow ids against the arrow model, lone-pair and charge counts against the Lewis counts, absence of overlapping atoms in every example (both attack faces), and that the wedge/hash handedness equals the 3D handedness (SN2 inversion flips it; SN1 same-face keeps it).
- **Stages reduced** to three (SN2) or three/four (SN1) chips; TS windows remain for the energy profile and notes; reactants show delta+/delta-.
- **SN1 same-face default** and corrected wording (no inversion rule). Tests: no flip artifact over the whole coordinate, signed volume and R/S for same face vs opposite face (chiral), identical products for tert-butyl.
- **Toggle audit**: every on/off control undoes on the second click (Options items incl. a new slow-demonstration toggle, panels, Mechanism Steps, camera Side / Along-axis restore the saved view, Compare Before / After, Presentation, Help, Depth / Move). A jsdom test clicks each twice.
- **Smartboard**: 44 px minimum targets (checked in Chromium for all visible buttons), larger atom and delta labels, pulsing "Drag me" ring on the first handle (nucleophile in SN2, leaving group in SN1 step 1) dismissed by the first drag, big Back one stage / Reset, stage chips tappable, pointer events with touch-action none; touch and pen pointer events were dispatched in Chromium.

Limits (honest):
- Touch / pen were verified with synthetic pointer events in desktop Chromium, not real hardware; multi-touch pinch on the molecule is ignored while a gesture is active, not otherwise handled.
- Removed controls: the old 2D mechanism card, Snap to TS and the bottom Demo button (Demo is now an Options toggle).
- Drawer figures are generated by a greedy layout; large substituents (neopentyl, 3-methylhexyl) are legible but dense, and the TS panel omits lone pairs by design. Lone-pair and charge glyph positions are not collision-tested against curly arrows.
- The grab cue and the 3D labels depend on frames being rendered; with software WebGL (about 1 fps) a stage can take a few seconds to show them after a tab switch.
- Mechanism drawer is not offered inside the Compare tab workspaces.

## Learn | Explore (shared shell `src/engines/shared-learn-explore/`)

- **Header**: a compact Learn | Explore segmented control (default Explore). The old Interact / Steps segmented control is gone; SN2 | SN1 stays, Mechanism / Conditions / Options stay.
- **Explore**: a completely blank canvas (no WebGL canvas, no guide lines, no unlabelled markers) with a collapsible left tray of big tiles (substrates, leaving groups, nucleophiles), tick on used tiles, Clear, one small Reset view. A tile is dragged (real pointer drag with a ghost, or tapped / Enter) onto the canvas; the equation, controls and the Mechanism panel appear only once a substrate and a nucleophile are both there. Hints live only in the bottom info line. Drag-and-react (backside approach, engagement, SN1 ionisation) is the existing engine, unchanged.
- **Learn**: a left list with ONE example per button in a fixed order, the next one outlined and tagged, Back / Next, a big caption + equation and Replay. A click shows only that example; the Mechanism panel follows the reaction shown (2-step SN2 frames for SN2, 3-step for SN1). "SN2 beside SN1" (Compare) is a Learn item only.
- **Per-molecule tools (Explore)**: click an atom to select its molecule (substrate or nucleophile); a round turn handle (drag = spins just that molecule, never the camera or the other molecule, never xi; no effect once engaged) and a dustbin (nucleophile: removes only the nucleophile, back to substrate-alone; substrate: clears the canvas). Both 48 px. Selecting never triggers a reaction. Tested: `scripts/test-nucsub-engine.mjs` (rotateNu / rotateSub do not change xi or the other molecule), `scripts/test-nucsub-ui.mjs`, and real mouse events in `scripts/verify-learn-explore.mjs nucsub` (screenshots inspected).
- **Not done / limits**: solvent molecules are not discrete canvas molecules (solvent stays a qualitative option under Conditions), so there is no per-solvent rotate / delete. Selection and the tools need a real 3D pick, so jsdom cannot cover them (Chromium does). Verified with software WebGL (about 1 fps) and synthetic desktop input only; camera damping coasts for many frames at that frame rate, so the verify script waits for the camera to settle before measuring.
- **Moved / removed**: Interact | Steps segmented control; Compare is no longer a top-level tab; old tab testids replaced by `le-mode-*` / `learn-item-*`.

## Global UX pass (smartboard)
Done:
* Learn: the big NEXT bar under the canvas walks `LEARN_ITEMS` (SN2, steric series, SN1, Compare), plays each example, caption names the step, the end button is "Try Explore". The stage buttons, slider and Reset are behind a small "Fine control" corner button, and the equation / species row behind "Details" (no layout cost; Explore keeps them in the open).
* Pointer model (shared): pressing the nucleophile, substrate or base anywhere and dragging moves it in the camera plane (the nucleophile once on the pathway moves along it; the leaving group / base are the reaction handles); empty canvas orbits; wheel zoom; right / middle / Shift / two-finger pan. The Depth and Move buttons (and all NS leftovers) are removed.
* Shared BondElectrons on the C-X bond (heterolytic, pair to the leaving group) and the proton transfer; Options toggle `opt-bond-electrons` (default on); the Mechanism drawer's 2D frames carry `be`.
* Compact chrome, canvas fills the height (64 % at 1366 x 768 in Learn), sticky panels, dark toolbar.
Limits: the SN1 / SN2 Compare workspaces keep their own two small stages (no Next bar inside them; the Compare item is one step of the sequence). Canvas 61 % at 1024 x 768.
Tests: `test-nucsub-ui.mjs` updated (Fine control / Details, no Depth / Move, bond-electrons toggle), plus `test-organic-ux.mjs` and the Chromium drag check in `verify-organic-ux.mjs`.

Shared behaviour, API and adoption notes: `docs/SHARED_ORGANIC_UX.md`. Tests: `npm run test:organic-ux`, `npm run verify:organic-ux`. Verified with software WebGL (SwiftShader) and a mouse only (no real touch hardware / GPU).

Known stale script (not fixed in this pass): `scripts/verify-nucleophilic-substitution.mjs` still uses Shift-drag as "depth" and the removed example drop-down, so its real-mouse backside-approach checks (and everything after the `example` locator) fail. With the new pointer model a molecule moves in the camera plane and depth is reached by orbiting (Options > Side / Axis view); the script needs rewriting around that. An ad-hoc Chromium run confirmed the nucleophile follows the real mouse in the Side view; engaging the pathway by real mouse was NOT re-verified. The jsdom suite (`test-nucsub-ui.mjs`) and `verify-organic-ux.mjs` (substrate drag, orbit) pass.
