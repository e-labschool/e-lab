# e-Lab — Simulation 2.0 · Phase 2 · Batch 12

Cumulative source release based on Phase 2 Batch 11. The planned 40-simulation enhancement programme is now at 36/40 (90%): Polymer Studio, Redox Basics and Displacement & Reactivity Lab are the three new enhancements.

## Polymer Studio
- Three direct checkpoints (reactants/functional groups, bond changes, product/by-product) seek the existing molecular transition, with its exact approach/transition/product boundaries. The actual 3D graph and overlay are reused. The checkpoints remain accessible in Present mode, and selecting a checkpoint from a static 2D representation returns to the animated 3D view.
- Learn has a play/pause control; Explore retains Polymerise, Cancel, replay, fine scrub, undo/redo and the staged commit. Inspecting a checkpoint does not commit a reaction.
- Live accounting distinguishes repeat-unit growth, no small-molecule elimination in addition, and one H₂O or HCl per condensation linkage as appropriate. Same-atom claims are computed from graph counts; the first addition join explicitly distinguishes separately modelled terminal groups. The model remains a conceptual construction, not a claim about a complete kinetic mechanism.
- The molecular workspace has a more robust minimum height, scroll-safe overflow and an enlarged single-structure 2D view. Existing Learn examples, repeating-unit discovery, monomer reconstruction and the Structure tab remain available.

## Redox Basics
- Replace the crowded fixed coordinate strip with responsive reactant and product cards, symbolic atom groups, large oxidation-number labels and highlighted changes. Coefficients and group multiplicities come from the original balanced reaction.
- Learn opens with a prediction and reveals formal oxidation numbers, changes, integer electron accounting, and finally the two agents. An integer slider or Count one button demonstrates equal lost/gained totals without suggesting electrons physically follow a drawn trajectory. Recount, Reset, and changing reactions update the ledger.
- Focus gives the central stage more room; reaction choices remain accessible there, as do agent names and the half-equation's atom/charge checker. Both Explore and Learn half-equation balancing retain the original solver, answer checking and combining equations.

## Displacement & Reactivity Lab
- Default selected experiment: large original vector beaker, distinct before/contact/products controls, a simultaneous particle-accounting view, and the balanced ionic equation. The strip clears the liquid at the before checkpoint. Copper deposit, other deposit colours and solution changes come from the original data.
- The particle diagram shows one stoichiometric set derived from the balanced electron count; e.g. zinc + silver ions shows two Ag⁺ ions per Zn atom. Non-reacting or same-metal pairs do not invent electron transfer or a deposit.
- Compare all eight keeps the original animated tubes, test history and model-based reactivity table. The selected experiment can be rewound without deleting logged tests.
- Focus preserves metal/solution choices and key experiment controls. Acid observations retain ideal hydrogen production and the qualitative pop test; the test cannot give a positive result for Cu or Ag in this model.
- Scientific correction: standard potentials predict thermodynamic favourability under standard conditions, not reaction rates. Salt animation duration is illustrative and independent of E⦵; acid fizzing profiles are separate illustrative observations. Aluminium oxide and lead chloride surface-film limitations are explicit. These are idealised classroom models, not measurements or a guarantee of reaction under every set of conditions.

## Compatibility and deployment
No changes to sign-in, subscriptions, RLS, storage, database schema, teacher deck, student portal, catalogue routes or deployment prerequisites. The source ZIP remains cumulative with all prior source files. The new regression command is `npm run test:batch12-classroom`, also included in the existing test chain.

Browser/WebGL, true fullscreen, mobile sizing and portal-theme pixel-level verification require a real staging browser; the Chromium binary is unavailable in the execution workspace. Actual beaker SVGs were rendered from the final JSX and checked at the before/contact/product checkpoints. DOM tests validate state and controls, not pixel layout. Public deployment artifact scanning is not a penetration test or a guarantee that browser-delivered content cannot be captured. No live deployment was performed.

## Final automated verification
- Polymer engine: 63 tests; Polymer UI: 35 tests.
- Redox model: 18 tests; displacement model: 11 tests.
- Batch 12 classroom DOM/stoichiometric regression: 8 tests (including all 64 distinct-or-same metal pairs and all seven half-equation guided sequences).
- Shared simulation shell: 60 tests; dashboard layout: 14 tests.
- Total: 209 checks passed, 0 failed. Production build succeeded. The deployment-artifact check examined 565 public files and detected none of its prohibited artefacts or obvious private credentials. Existing Vite chunk-size and ineffective-dynamic-import warnings remain.
