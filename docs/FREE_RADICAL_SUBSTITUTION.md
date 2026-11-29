# Free Radical Substitution — Reactions & Mechanisms

An interactive simulation in which the learner breaks bonds and builds the radical chain in 3D. Exactly two tabs: **Bond Fission** and **Free Radical Substitution**. Authoritative spec: `docs/FREE_RADICAL_SUBSTITUTION_MASTER_PROMPT.md`. What is and is not finished: `docs/FREE_RADICAL_SUBSTITUTION_STATUS.md`.

No curriculum labels appear in the UI (a jsdom test checks the visible text, including open menus and the drawer). The catalogue entry lists curriculum `ib-dp` and syllabus `R3.3` as data only. It is live and not featured.

## Two ways to use it: Learn | Explore (header switch, default Explore)

**Learn** is a fixed, ordered Next / Back sequence. Every Next plays real engine transitions (the same `engage` / reaction-coordinate / `commit` path as Explore, nothing is a movie) with ONE caption per step in the bottom info line. Free Radical Substitution has ten steps: start; UV on (photon absorbed, molecule excited); X–X splits homolytically; X• meets the alkane; H is transferred (HX + R•); R• meets X2; R–X forms and X• is regenerated; three termination examples. Bond Fission has four: the shared pair; homolytic split; the polar bond; heterolytic split. Back replays the sequence instantly from step 1 to the previous step, so it reproduces exactly the state seen going forward (tested). A click during an animation skips ahead (the running tween jumps to its end). Atoms cannot be dragged in Learn; the 3D view can still be rotated and zoomed. Stage chips jump to the first step of that stage. Changing the example restarts the lesson.

**Explore** is manual:

- **Tray** on the left (collapsible; steps aside automatically while the Mechanism drawer is open and returns exactly as it was). Big tiles with a mini picture and a label, per stage. Initiation: X2, the other halogen, the alkane. Propagation 1 and 2: X•, alkane, R•, X2, HX, RX. Termination: X•, R•, X2, RX, R–R, HX. Drag a tile into the 3D space (a ghost follows the pointer) or tap it. **Clear** empties the workspace, **Reset** rebuilds the stage.
- **Drop-to-connect.** A species dropped (or dragged) near a partner it can react with connects: the mover is brought to the start of the approach cone and the reaction coordinate plays through to the products by itself (no Bring-together button). A pair with no supported pathway gets a friendly line in the bottom info line ("CH₄ and CH₃•: no supported pathway here.") and the species are moved apart (bounce). You can still drag the reacting atom yourself: close enough along a valid line, the drag becomes the continuous reaction coordinate; dragging back out separates them.
- **Initiation:** the UV lamp is ABOVE the halogen molecule with the beam from the top down. ONE big UV on / off toggle; the molecule under the lamp absorbs a photon (conceptual: the photon is an energy input, not a cutter), is excited and the bond splits homolytically. UV off before the bond has gone restores the molecule exactly (tested). The left lamp, the aim ring and the photon counter no longer exist.
- **Camera:** drag empty space to rotate, wheel / pinch to zoom, one small **Reset view**. There are no Move / Spin / Depth / View buttons. (Shift-drag still turns a free molecule.)
- **Fine control** (under the 3D view, collapsed by default) is the single accessibility alternative: Back (undo), the reaction slider, step buttons, Complete step, and a tiny "Bring together" fallback for tapped atom pairs. Keys `[` and `]` still nudge the coordinate.
- Hints, approach advice and every message live in the bottom info line, which also carries the equation, the species in the flask, the event counters (initiation, propagation 1, propagation 2, termination, radicals now), the last event, and the short conceptual-model line (full text one tap away).

## Bond Fission

The bond is drawn with its **two electrons at the midpoint in two distinct colours** (orange and blue). **Break the bond** (which becomes **Rejoin the bond**, an exact toggle) or drag an atom away. Homolytic: the two electrons separate midway, one to each atom (each keeps its colour and the atom is a neutral radical). Heterolytic: both go to the same atom and the charges appear (H⁺, Cl⁻). **Compare** shows both examples at once in the same look; one button breaks both. Choose the bond (Cl–Cl, Br–Br, H–H, H–Cl, C–Br in (CH3)3CBr for homolysis; H–Cl, H–Br, (CH3)3C–Br for heterolysis). Options: curly arrows (fishhook = one electron, full head = pair), orbitals sketch.

## Mechanism drawer (a toggle button; generic, reusable)

A "Mechanism" button opens a side panel BESIDE the 3D view (the view narrows and re-fits; opening, stepping and closing never reset or move anything). It shows the current elementary step in 2D with fully displayed formulas: reactant row, product row, the step label (Initiation / Propagation 1 / Propagation 2 / Termination 1 to 3), the equation, and the electron-pushing arrows. Every homolytic movement is a **half-headed fishhook arrow** (one electron) starting at a bond or an unpaired electron; a **full-headed arrow** appears only for heterolysis. The panel follows the 3D coordinate in Explore (the engaged step, else the last committed step, else the stage) and follows Next / Back in Learn; Previous / Next / All steps / Match 3D let the teacher look at other steps.

The frames are GENERATED from the same elementary-step descriptions the 3D engine uses (`lib/mechanism2d.js`), so atoms, charge and electrons are conserved between the drawn rows by construction and by test (radicals change by +2 initiation, 0 propagation, -2 termination).

**Mounting it from another organic simulation:** `src/engines/shared-mechanism/` holds the schema (`frame.js`), the figure (`MechanismFigure.jsx`) and the panel (`MechanismPanel.jsx`). The panel takes `frames`, `live` (index of the frame matching the 3D view), `phase`, `onClose`, `prefix` (CSS class prefix), `Btn` (the host's 44 px button), `extra`, `follow`, `title`. The nucleophilic substitution drawer was migrated to it (its tests are unchanged and green); this simulation mounts it through `ui/MechDrawer.jsx`.

## Architecture

- `src/lib/reactions/radical.js` (extension of the shared reaction engine): radical-aware Lewis accounting (`rad` unpaired electrons; lone pairs = (valence − bonds − charge − rad)/2), elementary-step descriptions (`breaking` homolytic or heterolytic, `forming`), `applyElementary`, conservation of atoms, charge, electrons and the radical-count change, and single-electron / pair arrow derivation (`electronMoves`).
- `src/engines/free-radical-substitution/lib/`: `molecules`, `naming`, `hydrogens`, `paths` (reaction complexes with continuous evaluation; a hydrogen is abstracted only from a closed-shell molecule), `scene` (the authoritative state, `dropped` / `connect` / `bounce`, UV pose), `lesson` (Learn step scripts and `seek`), `tray` (tiles per stage), `anim` (tween with instant / fast / cancel), `mechanism2d` and `layout2d` (2D frames), `electrons` (two-colour markers that keep their colour after fission), `presets`, `equations`, `energy`.
- `scene/` (react-three-fiber, demand frameloop, pooled meshes, WebGL guard with an honest fallback) and `ui/` (Workspace, FissionWorkspace, Tray, MechDrawer, Selectivity, EnergyProfile, ArrowLayer).
- Reused: the shared reaction graph engine, the nucsub engine's clock / parts pattern, the hydrocarbon-studio and isomerism-explorer libraries, `shared-3d`.

## Scientific model and honesty

- A conceptual educational model: idealised geometry between reactant and product, electron markers show how electrons are allocated, not where they are, the reaction coordinate is a controlled visualisation, not molecular dynamics. The photon is a conceptual energy input.
- Dragging or dropping does not supply an activation energy and does not make a transition state stable. Transition-state separations are illustrative and flagged in `data/chemdata.js`.
- The only numbers are average bond enthalpies (kJ mol⁻¹) with their source named and the estimates derived from them. There are no measured selectivities: the learner types relative reactivities (default 1 = purely statistical).
- Fluorine and iodine, inhibitors such as oxygen, solvent effects and yields are not modelled.

## Tests

`npm run test:radical` runs `scripts/test-radical-engine.mjs` (pure Node: includes the Learn lessons and deterministic Back, drop-to-connect for every supported pair, bounce for unsupported pairs, UV pose and the UV-off toggle, the tray, the two-colour electron markers in both kinds of fission, arrow kinds per 2D step and 2D conservation) and `scripts/test-radical-ui.mjs` (jsdom: Learn | Explore, Learn through the whole sequence with Back, tray tap / Clear / Reset / collapse, Fine control toggle, Mechanism toggle returns to the previous state, drawer follows the stage / the engagement / Learn). `scripts/verify-free-radical-substitution.mjs` drives the real 3D scene in headless Chromium with REAL pointer events (tray drag-and-drop, Learn Next / Back, camera rotation and zoom, UV lamp above the molecule, the electrons in both kinds of fission as projected 3D markers, the drawer beside the view, tablet, 1920x1080 and presentation layouts; screenshots must be looked at). `npm test` includes `test:radical`.
