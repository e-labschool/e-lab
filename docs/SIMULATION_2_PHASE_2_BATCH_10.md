# e-Lab — Simulation 2.0 · Phase 2 · Batch 10

Cumulative release based on Phase 2 Batch 9. Coverage: 30 of the planned 40 simulations enhanced (75%).

## Hydrocarbon Studio
- Central model area gets priority in Learn and Present, with a compact, graph-derived live carbon/hydrogen composition bar and sigma/pi bond counts.
- Hide/show hydrogen changes the representation, not the molecular formula or bond inventory. Aromatic models report delocalised pi electrons separately from localised pi bonds.
- Present includes model focus (hide/reopen the formula and guide side pane), a stepwise naming walkthrough and the original representation and highlighting tools.
- Existing naming, ordering, library, editor, challenge, model controls and fallback representation are retained.

## Isomerism Explorer
- The opening and structural investigations compare actual atom counts, formula and connectivity. Students predict connectivity before revealing whether the models are structural isomers.
- Identical connectivity is not treated as proof of identical stereochemistry. In the rotation investigation, matching orientation leaves the molecules beside each other; changing the step resets reveal state and cancels prior animation.
- Independent views use a common scale computed from each model's own coordinates instead of the original combined scene width. The second independent canvas is invalidated while orientation animations run.
- Expanded model-stage allocation, stacked independent views at narrow widths, scrollable content and a comparison-table toggle available during Present.
- Existing conformational, geometrical, optical, rotation and superimposition tools remain.

## Functional Group Studio
- Compare adjacent homologues using the actual molecular graphs: the changed formula is verified to differ by CH2 and the group type is checked. The next/previous member shortcut follows the chain bounds; for ethers/esters it changes the first carbon part only.
- Group highlighting directly accessible from the compact live teaching strip; fixed related examples without chain steppers do not show hypothetical homologues.
- Comparison questions can hide their explanatory text, model names and group halos until revealed; prediction state persists when the pair changes.
- Naming challenges no longer reveal molecule names in the displayed, skeletal or condensed formula headings, including SVG accessible names. Correct naming restores the name. Molecular formula evidence remains visible.
- Presentation retains representation controls and naming/identification question panels. Larger stage allocation with scrollable support content follows the existing responsive and light/dark theme variables.

## Compatibility and validation
Changes are limited to the three organic simulation engines, their existing UI test files and release notes. No changes to authentication, permissions, admin, teacher library, routes, download settings or database migrations.

Automated checks passed: Hydrocarbon Studio (412), Isomerism Explorer (252), Functional Group Studio (76), shared organic UX (17), simulation shell (60), dashboard layout (14): 831 tests across these suites, including 8 new Batch 10 regression cases. Production build passed. Public-file security scan inspected 561 files without finding forbidden deployment artifacts or obvious private credentials. Existing build warnings about chunk size and ineffective dynamic imports remain.

Real browser/WebGL rendering, interaction, projector fullscreen dimensions and visual light/dark contrast still need staging verification: the workspace lacked a functioning browser executable. jsdom tests validate controls and representations, not actual 3D rendering or pixel layout. This release does not change or guarantee content-copy prevention, and the public-file scan is not a penetration test. No live deployment was performed.
