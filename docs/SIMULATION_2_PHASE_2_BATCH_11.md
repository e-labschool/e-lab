# e-Lab — Simulation 2.0 · Phase 2 · Batch 11

Cumulative release based on Phase 2 Batch 10. Coverage: 33 of the planned 40 simulations enhanced (82.5%).

## Shared organic mechanism teaching view
- A split molecular/diagram view, with an expand/restore diagram control. Wide layouts give the diagram its own column so the 3D camera can refit; narrow layouts show a full-stage overlay. Presentation retains access to the diagram and the primary lesson controls instead of showing an empty list column.
- Trace electrons, pause/resume, replay, reset and a scrubbable progress slider follow the actual curly-arrow paths. Single-headed fishhooks show one marker, full-headed arrows show two; arrows belonging to one elementary step trace together, not as a fabricated sequence of separate steps or a physical trajectory in time. Reduced-motion users have the slider and settled endpoint.
- Prediction mode hides product drawings, the product equation and explanatory text on complete atom-mapped two-row frames until revealed. Bond changes are derived by comparing mapped atoms and bond orders; partial transition-state bonds are excluded.
- Corrected SVG bond-electron positions by calculating in bond units, then scaling to figure coordinates. The dots now remain distinct. Corrected the half-headed fishhook shape, given each mounted SVG its own marker IDs, and aimed full-headed new-bond arrows at the accepting atom instead of the empty space between separated molecules.
- Larger touch-friendly controls, readable paper-like chemistry diagrams with explicit high-contrast styling in both portal themes, and scrollable supporting content. Mechanism paging, tracing, focus, prediction and alternate-face drawing never advance or reset the 3D reaction.

## Nucleophilic substitution
- Larger model workspace in Present, and diagram access retained in the presentation header.
- Existing SN2 simultaneous bond-breaking/forming and inversion, SN1 ionisation, carbocation, attack-face comparison and neutral-nucleophile deprotonation are preserved. The alternate-face diagram is explicitly identified if it differs from the actual 3D attack face.
- Existing reaction-stage targets, detailed coordinate slider, Explore tray, comparisons and saved-product views remain available as before.

## Free radical substitution
- Full-width presentation of bond fission and radical chain steps, with essential Break/Rejoin control retained for Bond Fission.
- Separate single-electron fishhook traces for homolysis and paired-electron tracing for heterolysis; additional space between product species and their plus signs prevents overlap.
- Initiation, both propagation steps, all termination alternatives, UV, choice of halogen and substrate, energy and selectivity controls preserved.

## Electrophilic addition
- Teacher-paced checkpoint strip in Learn, including Present: select an elementary step; inspect its reactants, mid-coordinate bond changes or product geometry; drag a slider for the intervening positions. Checkpoints use the existing lesson engine and preserve the preceding committed steps. These are conceptual reaction coordinates, not measured or simulated reaction times.
- Existing replay, Markovnikov routes, hydration, halonium bridge and anti-addition stereochemistry remain. Halonium text clarifies the three arrow movements belong to the same elementary step rather than a separate intervening reaction; receiver atoms are correctly recorded in 2D arrow endpoints.
- More stage height, corrected reaction arrows, and a true wide-screen split mechanism view.

## Compatibility and validation
Changes limited to the three organic engines, shared mechanism drawing/panel, tests and release notes. No authentication, RLS, download, admin, teacher library, route, or migration changes. All previous archive entries retained.

Passed 360 automated checks across the relevant suites: nucleophilic substitution 122 (66 engine, 20 mechanism, 36 UI); radical substitution 75 (41 engine, 34 UI); electrophilic addition 71 (41 engine, 30 UI); shared organic UX 18; simulation shell 60; dashboard layout 14. Includes five new Batch 11 regression tests. Production build passed. Public-file security scan inspected 564 files without finding forbidden deployment artifacts or obvious private credentials. The existing chunk-size and ineffective dynamic-import warnings remain.

Inspected representative actual JSX-generated SVG mechanism diagrams rendered by Inkscape, including Cl–Cl fission and HBr addition to ethene. The workspace lacks a functioning Chromium executable, so actual WebGL render, resize, fullscreen, touch and portal light/dark visual checks still require staging validation. DOM tests cannot measure actual pixel layout. No live deployment was performed; the public-file scan is not a penetration test and does not make client-side content impossible to capture.
