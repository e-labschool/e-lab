# Simulation 2.0 — Phase 2, Part 1: Matter and particle animation

Cumulative base: `elab-site-v6-simulation-2-phase-1.zip`. This release upgrades three of the 40 registered simulations. Other engines and the shared Phase 1 presentation improvements are retained. No live deployment, database migration, auth/entitlement or media storage policy change.

## Explore Matter & States

- Preserved all 19 existing activities, original ordering, prediction/reveal controls, questions and selected sample.
- Added a grouped dropdown that jumps to any activity, along with a compact teaching progress indicator and accessible Previous/Next controls.
- Shared particle canvas uses a shaded, high-contrast instrument surface, retains proportional particles and chamber dimensions, and caps its size to the available presentation workspace.
- The common Pause/Play control now reaches all particle fields, including three-way state comparison and temperature. Deliberately frozen misconception illustrations remain frozen.
- Tracking defaults to a visible particle; clicking another selects that particle. Tracking, trail visibility and adding coloured solute no longer create a new particle set. Trail points are stored in model coordinates and do not accumulate during a pause.
- The particle model remains illustrative; the existing physical model and curricular activities are retained.

## Particle Model Visualizer

- The 3D chamber and new live 2D orthographic projection use one shared 96-particle, three-dimensional model. Switching renderer preserves the current physical state. Devices without a usable WebGL2 context get the live projection rather than a static unavailable message.
- Optional Track particle / Next particle highlight a real model particle, its short recent trajectory, and instantaneous velocity direction. Arrow length is illustrative, not a calibrated velocity scale or a force vector.
- Temperature, state selection, attractions, play/pause, reset, and existing 3D camera controls are preserved. Camera buttons are omitted when using the fixed projection. The reset restores the original lab state and resets the physical model.
- Temperature readout distinguishes the measured model kinetic energy from the target, and explains the equilibrium relationship with absolute temperature.
- View controls, live particle count, motion legend, and chamber sizing are integrated into the existing presentation interface. The optional Focus mode from Phase 1 continues to hide the details panel.

## Phase Change & Heating Curve

- A five-stage navigator allows immediate seeking to the middle of each stage, in both heating and cooling, with the graph, temperature, particle fractions and energy explanation driven by the existing curve state.
- A phase-fraction bar and direct energy-transfer cue make the changing mixture and direction of energy transfer easier to follow. Kinetic/potential energy messages distinguish sensible heating/cooling and latent heat.
- Freeze particles stops the visual thermal-motion clock without changing the curve model, enabling inspection of the particle arrangements while moving on the graph.
- The original continuously scrubbed timeline, prediction mode, heating/cooling, schematic/true time axes, mass/power calculations, and energy meters remain available.
- Scientific model scope is unchanged: idealized pure water at constant pressure (1 atm) and constant heating/cooling power.

## Verification

Run:
- `npm run test:simulation-phase2` — new pure annotation/projection tests and actual React/jsdom interaction checks.
- `npm run test:particle-core` and `npm run test:explore-matter` — existing scientific/data regressions.
- `npm run test:heating-cooling` — existing model and component tests plus new seek/freeze tests.
- `npm run test:simulation-shell` and `npm run test:dashboard-layout` — shared layout and fullscreen contracts.
- `npm run build` and `node scripts/check-build-security.mjs` — production compilation and static artifact scanner.

The new test is also included in `npm test`. The static build-artifact scan is not a penetration test. The latest browser screenshot check is still required: no usable local Chromium binary in the authoring environment. In particular, test actual WebGL2 rendering, switching 3D/2D mid-experiment, touch and keyboard navigation, resize and projector/fullscreen on desktop and mobile, and the light/dark portal themes. The jsdom interaction tests verify state and controls, not actual visual pixels. Existing browser audit and staging recommendations in Phase 1 continue to apply.

Next recommended group: mixture separation, ideal gas simulation and gas laws. Continue through the remaining simulations in coherent subject groups rather than altering every model at once.
