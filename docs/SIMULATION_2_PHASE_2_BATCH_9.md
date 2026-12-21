# e-Lab — Simulation 2.0 · Phase 2 · Batch 9
Cumulative release based on Phase 2 Batch 8. Coverage: 27 of the planned 40 simulations enhanced (67.5%).

## Equivalence Point
- Large, width-fitted beam balance with exact supplied H⁺ and OH⁻ equivalent bars; matched and excess mmol shown separately.
- Initial, 1% before, at and 1% after equivalence checkpoints. Rewinding discards later samples; acid doses remain available (including 0.1 cm³).
- Changing the starting base volume explicitly begins a fresh run. Normalization follows the actual starting base equivalents.
- Stoichiometric equivalence is distinguished from pH 7. H₂SO₄/Ca(OH)₂ choices, solubility and precipitation caveats preserved.
- Larger reading trace with measured-point connections, Veq marker and labelled axes.

## pH Curve & Titration Visualizer
- Larger chart and burette/flask with controls before the graph, current-volume cursor, current pH and change since previous reading.
- Initial, half-equivalence (where applicable), 1% before, at and 1% after equivalence. Polyprotic formal checkpoints are selectable without rounding the exact model volume.
- Features toggle hides checkpoint tools, feature text and accessible annotations; expected-curve toggle remains separate.
- Reset run retains chosen titration configuration; global Reset retains original behavior.
- Unknown practical can be repeated with the same sample; readings and answer are cleared. Hint describes the steepest change in either titration direction.
- Original comparison, indicator options and existing readings workflow preserved.

## Buffer Action
- Expanded side-by-side, synchronized beakers, dose controls and live pH comparison.
- Exact equilibrium acid/base-form amounts and proportion bar; 10 representative buffer dots represent 5 mmol in total (0.5 mmol per dot), not individual ions.
- Shared pH scale, larger net-acid trace with clear axes. Trace preserves addition order and dilution; the same net dose can be reached by different paths.
- Distinguish leaving the effective pKa ± 1 band from exhausting stoichiometric reserve. Per-dose conversion, neutralization of previous excess and remaining excess explained.
- Pause particles settles to calculated composition and freezes motion; changes while paused settle immediately. Reduced-motion preference starts paused. Cleanup clears pending drop timers.
- SVG gradients/clip paths are instance-scoped and use explicit opacity; dark-panel droppers and particles have legible labels.

## Compatibility and validation
The changes are limited to these three engines, their tests and release notes. The prior login, permissions, navigation, teacher deck, admin area and other simulations are retained. No migrations, new public buckets, new download privileges or deployment changes.
Scientific model/regression tests: npm run test:acidbase (19 model, 19 UI/model, 13 round-2 including three Batch 9 tests); npm run test:simulation-shell (60); npm run test:dashboard-layout (14). Production build and public-file security scan. SVG graphs and sample beaker rendered from the real JSX for inspection.
A real browser executable was not available in this workspace, so fullscreen dimensions, focus, responsive screenshots and light/dark surrounding portal chrome should still be confirmed in staging on typical laptop, mobile and projector viewports. Existing build size/dynamic import warnings remain. The build scan is not a penetration test and client-rendered assets cannot be made inherently impossible to capture.
