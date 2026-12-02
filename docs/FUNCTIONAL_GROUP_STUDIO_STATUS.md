# Functional Group Studio — status report (spec section 57)

## Done
Stages 1–7 of spec section 56 at the scope below: recognition module and graph infrastructure; 16-class library with validated defaults, chain and position steppers, other examples, Compare (5 pairs); Build & Explore with tray, drag-and-drop and tap alternative, per-molecule select / move / turn / dustbin, undo / redo / clear; classification; step-by-step naming with atom highlighting; ester and multifunctional-priority panels; four challenge types at three levels; representations 3D / displayed / skeletal / condensed; registration (live count 34, thumbnail, `test:functional-groups` added to `npm test`); tests and Chromium verification.

## UX rework (this revision)
- Identify & Name is one step per question: name buttons with the group highlighted, auto-highlighted atom for Classify, typed name with Show hint, immediate specific feedback, big Next. Atom picking, the Check button for Identify / Classify and the multi-group "add this group" flow were removed (the validators `checkIdentify`, `checkIdentifyAll` remain in `lib/challenges.js` as engine code and are tested, but have no UI).
- Removed the structural-features option. Kept: homologous-series stepper, position stepper, five Compare pairs, representations, Details drawer, building tray.
- Tray labels are never broken mid-word ("Cyclohexane", "2-Methylpropane"); the toolbar band is dark in the dark theme.
- Verified in jsdom and in headless Chromium with real clicks and inspected screenshots. Not verified: touch hardware, a smartboard, Safari.

## Not done / deliberately absent (no dead buttons)
- **Manual mode**: only allowed through Hydrocarbon Studio's shared editing, which is C/H only. Not offered.
- Naming of rings used as substituents (phenyl, cyclohexyl), fused / heterocyclic rings, dienes, cycloalkenes, anhydrides, enols, carboxy / cyano / carbamoyl prefixes, charged species (quaternary ammonium), stereodescriptors (E/Z, R/S) — no name is invented; formula and groups are still shown.
- 3D polarity (δ+/δ−) and lone-pair overlays; reactions, spectroscopy, synthesis (out of scope).
- In 2D representations atoms can be tapped for information in Learn but tools cannot be dropped (switch to 3D).
- No confirm step after a drag release (Undo instead).
- Score counts the first attempt of each question only; no persistence between sessions.

## Verification limits (honest)
Software WebGL (SwiftShader, ~1 fps) in headless Chromium and jsdom only. **Not verified**: real GPU, real touch / pen input, Safari / Firefox, screen readers, a physical smartboard. 44 px targets measured from layout, not by hand. Real-pointer drags were verified with a mouse only.

## Open decisions for the owner
1. Is first-attempt-only scoring right, or should retries count?
2. The default thumbnail shows the blank Build canvas (the spec's default view); a Learn view might sell the sim better.
3. Quaternary ammonium / charged species need a charge model in the shared graph.
4. Literature values in the docs are cited from memory and should be checked.

## Shared-code changes (all compatible; re-run the organic tests)
`isomerism-explorer/lib/embed.js`, `lib/elements.js`, `scene/MolStage.jsx` (optional prop).
