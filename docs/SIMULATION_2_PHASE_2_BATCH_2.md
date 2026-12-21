# Simulation 2.0 — Phase 2, Batch 2: Mixtures, gas models and portal navigation

Cumulative base: `elab-site-v6-simulation-2-phase-2-matter-particles.zip`. This batch enhances three further simulations. Phase 2 now has six enhanced simulations; Phase 1's shared presentation work for the full catalogue remains. Earlier teaching, planning, Learn, signup, library, access and security features are retained. No database migration, permission policy or authentication change is required specifically for this batch.

## Shared student and teacher navigation

The same protected portal header now uses **e-Lab wordmark → Back arrow → Home → coloured feature tabs**. The wordmark and Home still link to the role's personalised welcome page. Back remains icon-only with accessible name, disabled when already on the welcome page; existing history navigation and fallback are preserved. The logo is separated from the two navigation controls by 20–34 px on normal widths and 14 px on small screens; Back and Home have their own gap. All theme tokens, sticky-header height measurement, responsive wrap, account controls and feature tab routes are unchanged.

## Mixture Separation Explorer

- An experiment-stage indicator (Set up, Separate, Results) follows actual setup/run/completion state.
- Direct, keyboard-operable Apparatus / Particles / Both buttons use the central chamber. Both uses a side-by-side view on wide chambers and a locally scrolling stacked view on narrower screens. The standalone particle view fills the available chamber instead of a small graph-side card.
- Show/Hide Details gives the apparatus more room; results automatically reopen the details pane when a run finishes. Existing Challenge and Quiz modes keep their panels.
- The particle illustration is advanced by the apparatus clock even when only the apparatus is displayed. This avoids losing the mechanism's progress on ordinary view switches; Pause stops both models and pauses the apparatus CSS animations. Step advances half an animation second using the current student controls. The lab time displayed by the existing run can be accelerated relative to animation time. Automatic skip remains available; it runs the quantitative experiment to completion, switches to the apparatus and shows actual results rather than pretending that every skipped particle frame was rendered.
- Decanting no longer uses the filtration pore model: the particle view shows sediment settling/upper liquid layers and their schematic transfer to a receiving vessel. Carry-over/contamination quantities are handled by the original run and result model, not by counting the illustrative particles. The original quantitative chemistry, mixture choices, 11 methods, apparatus assembly, results, Rf working, safety warnings, challenge and quiz remain.
- Generic crystallisation/dissolution particle drawings are explicitly marked as salt–water principle examples. Particle illustrations are not to scale or quantitative mass measurements.

## Ideal vs Real Gas and Gas Laws Explorer

- Added a compact observation toolbar below each chamber, outside the actual canvas. It remains available in Focus mode: Track particle, animation speed (1× / 0.5× / 0.25×), and Collisions.
- Tracking highlights one real model particle with a high-contrast amber outline, bounded model-coordinate motion trail and an arrow in its instantaneous direction of motion. The arrow length is illustrative, not a calibrated speed or force. Tracking automatically follows another existing particle if changing the amount of gas removes the tracked one.
- Slow motion changes elapsed animation time, not the resolved P, V, T or n. The model-time wall-hit rate is labelled accordingly. Collision flashes use the existing actual model events; wall and particle collision colours are identified in the key. Flashes are disabled with reduced-motion preference. Reset restores observation defaults. The existing secondary settings switches for collisions are kept in sync.
- The ideal/real gas model, van der Waals calculations and validity limits, Z graph, standard condition presets, readings and predictions are unchanged. The gas-laws five investigations, instruments, law graphs, recorded readings and Avogadro comparison remain. No model data is sent to a new service.

## Verification

Targeted checks:
- `npm run test:mixture-separation` (52 existing model tests, including all mixture/method combinations)
- `npm run test:ideal-gas` (71)
- `npm run test:gas-laws` (56)
- `npm run test:gas-laws-ui` (19)
- `npm run test:simulation-phase2-batch2` (7 new model/React interaction tests)
- `npm run test:auth-signup` (50; includes both role welcome headers, exact element order and home links from every tab)
- `npm run test:dashboard-layout` (14)
- `npm run test:simulation-shell` (60)
- `npm run build`; `node scripts/check-build-security.mjs`.

The mixture scientific regression and seven new tests are included in the normal npm test chain. The portal test's fixed short wait was replaced with a bounded wait for the actual route content after an intermittent scheduling failure; all 50 subsequently passed. The production build still reports existing CSS optimization and bundle/dynamic-import warnings. The static security scan is not a penetration test or a guarantee against recording or extraction of browser-delivered material.

**Remaining staging checks:** The authoring environment lacks a runnable Chromium binary, so the tests above verify actual React interaction, physics and compilation, not browser pixels. Use a real desktop and mobile browser to check the header spacing in both themes, screen filling on fullscreen and Focus, the gas toolbar/indicator wrap, apparatus/particle split sizing, and legibility on a projector. Do not treat a jsdom test as visual approval. No deployment was performed. Follow all earlier release deployment prerequisites.

Suggested next enhancement batch: Build an Atom, Electron Configuration Explorer and Ionization Energy Explorer.
