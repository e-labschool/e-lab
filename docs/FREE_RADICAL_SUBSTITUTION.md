# Free Radical Substitution — Reactions & Mechanisms

An interactive simulation in which the learner breaks bonds and drags radicals together in 3D. Exactly two tabs: **Bond Fission** and **Free Radical Substitution**. Authoritative spec: `docs/FREE_RADICAL_SUBSTITUTION_MASTER_PROMPT.md`. What is and is not finished: `docs/FREE_RADICAL_SUBSTITUTION_STATUS.md`.

No curriculum labels appear in the UI (a jsdom test checks the visible text, including open menus). The catalogue entry lists curriculum `ib-dp` and syllabus `R3.3` as data only (R3.3 is the project's "Electron sharing reactions" sub-topic, which carries the `radical-substitution-mechanism` concept). It is live and not featured.

## What the learner can do

**Bond Fission.** Homolytic | Heterolytic | Compare. Choose the bond (Cl–Cl, Br–Br, H–H, H–Cl, C–Br in (CH3)3CBr for homolysis; H–Cl, H–Br, (CH3)3C–Br for heterolysis). Break it with the slider or by dragging an atom, stopping anywhere (a half-broken bond is drawn dashed and is not a stable species). Options: conceptual electron markers, fishhook arrows (one electron each, homolytic) and a full-headed arrow (electron pair, heterolytic). Compare shows one of each side by side with a Link toggle.

**Free Radical Substitution.** Four stages, each starting clean:

1. Initiation. UV light on, aim the beam at Cl2 (the purple ring is a drag handle), **Absorb a photon**, then break the bond: two Cl radicals.
2. Propagation 1. Drag the halogen radical along the C–H line onto a hydrogen (or select two atoms and use **Bring together**). The C–H bond lengthens, the carbon flattens continuously from tetrahedral to planar, a transition state is marked with a dagger, then HX and an alkyl radical separate.
3. Propagation 2. The same with the alkyl radical and X2: C–X forms, X–X breaks, a halogen radical is regenerated.
4. Termination. R• + R•, R• + X•, X• + X•: all three are interactive.

**Continue Chain** keeps the regenerated radical and brings in the next substrate and halogen molecule. Alkanes: methane, ethane, propane, butane, 2-methylpropane, pentane; chlorine or bromine. The methane series chips (CH4, CH3Cl, CH2Cl2, CHCl3, CCl4) show multiple substitution; CCl4 has no C–H, so no reaction is offered. For alkanes with more than one kind of hydrogen the learner chooses which kind the radical removes (primary, secondary, tertiary, with the number of hydrogens and the product's IUPAC name).

**Analysis (on demand).** Selectivity (hydrogen classification, counts, product shares from the learner's own relative reactivities), Energy profile (qualitative sketch plus an enthalpy-change estimate from average bond enthalpies with the source named), orbitals sketch, Present mode, Help, About this model.

## Architecture

- `src/lib/reactions/radical.js` (extension of the shared reaction engine): radical-aware Lewis accounting (`rad` unpaired electrons; lone pairs = (valence − bonds − charge − rad)/2), elementary-step descriptions (`breaking` homolytic or heterolytic, `forming`), `applyElementary`, conservation of atoms, charge, electrons and the radical-count change, and single-electron / pair arrow derivation (`electronMoves`).
- `src/engines/free-radical-substitution/lib/`: `molecules` (templates from SMILES, species identification), `naming` (IUPAC names of haloalkanes and radicals), `hydrogens` (hydrogen environments from automorphism classes, classification), `paths` (reaction complexes: HAT, halogen transfer, recombination, fission; continuous evaluation with partial bonds p_break = 1 − g, p_form = g; approach region and cone), `geom` (carbon umbrella: polar angle of the substituents about the radical axis moves 109.47° → 90°, azimuths preserved, groups rotated rigidly), `scene` (the controller: bodies, engagement, drag, commit at xi = 1 only, undo history, UV and photon gating, Bring together planner), `electrons` (electron markers and arrows), `presets`, `equations`, `energy`.
- `scene/` (react-three-fiber, demand frameloop, pooled meshes, WebGL guard with an honest fallback) and `ui/` (Workspace, FissionWorkspace, Selectivity, EnergyProfile, ArrowLayer).
- Reused: the shared reaction graph engine (`src/lib/reactions`), the nucsub engine's clock/parts pattern, the hydrocarbon-studio and isomerism-explorer libraries (graph, vectors, equivalence), `shared-3d`.

## Scientific model and honesty

- A conceptual educational model: idealised geometry between reactant and product, electron markers show how electrons are allocated, not where they are, the reaction coordinate slider is a controlled visualisation, not molecular dynamics.
- Dragging does not supply an activation energy and does not make a transition state stable. Transition-state separations are illustrative and flagged as such in `data/chemdata.js`.
- The only numbers are average bond enthalpies (kJ mol⁻¹) with their source named and the estimates derived from them. There are no measured selectivities: the learner types relative reactivities (default 1 = purely statistical).
- Fluorine and iodine, inhibitors such as oxygen, solvent effects and yields are not modelled.

## Tests

`npm run test:radical` runs `scripts/test-radical-engine.mjs` (pure Node), `scripts/test-radical-ui.mjs` (jsdom). `scripts/verify-free-radical-substitution.mjs` drives the real 3D scene in headless Chromium (screenshots must be looked at). `npm test` includes `test:radical`.
