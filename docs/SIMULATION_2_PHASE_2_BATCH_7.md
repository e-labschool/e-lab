# Simulation 2.0 — Phase 2 / Batch 7
Cumulative release: 21 of the 40 planned simulations (Batches 1–7). This release builds directly on Batch 6. No changes to database, authentication, subscriptions, storage policies, teacher library or public navigation.

## Chocolate Wrapping — Understanding Rate
- Production supplies, wrapping station and graph occupy the main workspace, side by side at suitable widths, stacked on compact screens. Exact remaining amounts and a wrapping progress indicator accompany representative pieces. The production rules and engine are unchanged; the pieces are an analogy, not real kinetics.
- Start, pause, resume, reset and one-simulated-second stepping use the same model. Quantities lock after beginning an experiment. Choose a recorded second while paused to see the interval slope and cumulative average, with the graph marked accordingly.
- Previous-run comparison is retained, including when the next run starts with smaller amounts. Both series share axes covering their full recorded ranges; rate bars are centred in the corresponding one-second intervals. Prediction/reveal remains accessible in a collapsible teaching section.

## Collision Theory Visualizer
- Inspect collision enlarges the actual recorded encounter in the chamber while pausing the simulation. Three checkpoints (approach, contact, outcome), replay, outcome filters and energy/orientation evidence support teacher-led explanations. Show vessel returns to the particle chamber; Play resumes it.
- The recorded event now stores its reactive-site width along with temperature, activation threshold, energy and orientation; subsequent slider changes no longer alter evidence from that event. Filtering an outcome with no recorded matches shows an explicit waiting state. Next reaction prioritises the successful collision which triggered the pause.
- Retains both systems, all conditions, Maxwell–Boltzmann distribution, rate/concentration graphs, the original irreversible particle engine, reaction profile, predictive tasks and reduced-motion support. The magnifier illustrates recorded geometry; it is not an atomistic chemical mechanism.

## Equilibrium Lab — Dynamic Balance
- Chemical vessel occupies the full primary canvas at ordinary widths; chemical composition is shown immediately below, or alongside at genuinely wide widths. The existing Hide Graph control enlarges the vessel further. Everyday run controls are placed above the scene; Everyday, Chemical and Compare modes remain available.
- Both the everyday and chemical models show forward/reverse rates side by side on a shared local scale, labelled with actual model values and units. The bars are normalised to the current larger rate (the scale is labelled and changes as rates change), not an absolute time-series comparison; existing graphs retain that role. At dynamic equilibrium both rates remain positive and approximately equal; zero rates do not imply dynamic equilibrium.
- The Q/K panel handles undefined Q without drawing a misleading marker or suggesting reverse reaction. Step updates the displayed molecular composition; a paused canvas responds to a theme switch. A duplicate animation-frame scheduling path in the everyday analogy was removed.
- Existing reaction models, numerical integrator, presets, gas-volume model, disturbances, prediction stages, before/after and teacher configuration are retained. Vessel size and drawn molecule counts are schematic, as stated in the UI.

## Verification
Chemistry-model, mounted UI, shared simulation fullscreen and dashboard layout regression suites, plus production build and static deployment-artifact scan. New regression coverage: one-second stepping and recorded slope, previous-run graph bounds, three collision checkpoints and preserving historical conditions, shared rate scale and nonzero rates at equilibrium. The automated checks do not establish live pixel quality or hardware-accelerated canvas performance. Verify dark/light themes, compact mobile and actual projector/fullscreen rendering on a staging deployment before production. No database migration or new service credentials are required.
