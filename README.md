# e-Lab

Explore. Interact. Understand.

An interactive science learning platform for teachers and students, built around a
curriculum-independent chemistry concept architecture. The first release covers DP
Chemistry (first assessment 2025) and ships one fully working interactive, the
**Electron Configuration Explorer**, alongside the complete data architecture for
e-Lab's full planned chemistry roadmap.

## What's actually working right now

- Full site: homepage, Explore (curriculum roadmap), Topics (concept index), Interactives
  gallery, individual concept/interactive pages, For Teachers, About.
- **Electron Configuration Explorer** — ground-state configuration for all 118 elements,
  correctly handling known Aufbau exceptions (Cr, Cu, Nb, Mo, Ru, Rh, Pd, Ag, La, Ce, Gd,
  Pt, Au, Ac, Th, Pa, U, Np, Cm, Lr), with a periodic-table selector, shell diagram,
  Hund's-rule-correct orbital-box notation, a Predict -> Construct -> Check student flow
  with progressive hints, and a step-by-step reveal Teacher Mode.
- Student Mode / Teacher Mode toggle and light/dark theme, both persisted in
  `localStorage`.
- 102 granular chemistry concepts, a 25-tool resource roadmap (1 live, the rest
  in-development/planned), and a concept<->resource coverage map with **zero uncovered
  concepts**.

## What's intentionally not built yet

Per the agreed first-build scope: the other 24 interactives are placeholder "Coming
soon" / "Planned" cards only (Periodic Trends Explorer, Molecular Geometry Explorer,
Collision Theory Lab, Equilibrium Simulator and Titration Lab are marked
"in-development" as the next tools in line). No accounts, backend, database, or
progress tracking -- this is a static frontend by design.

---

## 1. Getting the project onto your computer

You'll have received this project as a folder (or a `.zip` -- if so, unzip it first).
Save/move that `e-lab` folder somewhere convenient, e.g. `Documents/e-lab`.

## 2. Install prerequisites (one-time)

You need **Node.js** (which includes `npm`). If you don't already have it:

1. Go to nodejs.org
2. Download and install the **LTS** version for your operating system
3. Confirm it installed by opening a terminal (Terminal on Mac, Command Prompt/PowerShell
   on Windows) and running:
   ```
   node -v
   npm -v
   ```
   Both should print a version number.

## 3. Install the project's dependencies

In your terminal, navigate into the project folder and install:

```
cd path/to/e-lab
npm install
```

This downloads React, Tailwind, and the other packages listed in `package.json` into a
new `node_modules` folder. It can take a minute or two -- this is normal.

## 4. Run it locally

```
npm run dev
```

Vite will print something like:

```
  Local:   http://localhost:5173/
```

Open that address in your browser (Chrome, Firefox, Safari, or Edge all work). The site
will hot-reload automatically if you edit any source file.

To stop the server, go back to the terminal and press `Ctrl+C`.

## 5. Verifying it works

Once `npm run dev` is running and you have the site open, check:

- The homepage loads with the hero, featured interactives, and the DP Chemistry section
  cards at the bottom.
- Click **Explore -> DP Chemistry -- 2025** and confirm the Structure/Reactivity roadmap
  renders with clickable concept chips.
- Click through to **Electron Configuration Explorer** (from the homepage card, from
  Interactives, or from a concept page) -- click a few elements on the periodic table
  (try Fe, Cu, and Ce, which are electron-configuration exceptions) and confirm the
  configuration updates.
- Toggle **Student** <-> **Teacher** in the header (or on the interactive itself) and
  confirm the interactive's controls change accordingly.
- Toggle light/dark mode (moon/sun icon in the header).
- Refresh the browser while on a nested page like `/explore/dp-chemistry` or
  `/topics/electron-configuration` -- it should reload correctly, not 404.
- Resize your browser window down to a phone-ish width and confirm the layout adapts
  (hamburger menu appears, grids stack).

If all of that behaves as expected, the build is solid.

## 6. Building for production (optional, for later)

When you're ready to deploy:

```
npm run build
```

This creates an optimized `dist/` folder. `npm run preview` will serve that build
locally so you can sanity-check it before deploying anywhere (we are **not** deploying
to Vercel yet, per your instruction -- this is just for local verification).

---

## Project structure (short version)

```
src/
  data/
    concepts/        Layer 1 -- curriculum-independent chemistry concepts (102, by domain)
    curricula/        Layer 3 -- curriculum maps (DP Chemistry 2025 today)
    chemistry/         Static element dataset + curated Aufbau-exception table
    resources-registry.js   Every planned/in-development/live interactive
    coverage-map.js          Concept <-> resource join, derived from the registry
  engines/
    electron-configuration/   The one live interactive (pure logic in logic/, UI split
                                by student/ vs teacher/ mode)
  lib/
    curriculum-resolver.js   The only file that joins curricula and concepts
    coverage.js               getUncoveredConcepts() / getCoverageStats() dev utilities
  components/    Reusable UI (ui/, layout/, homepage/, curriculum/, concept/, interactive-shell/)
  pages/          One file per route
  context/        Mode (student/teacher) and Theme (light/dark), both localStorage-persisted
```

To add a **new curriculum** later (a new DP Chemistry version, IGCSE, MYP): add one file
under `src/data/curricula/`, register it in `src/data/curricula/index.js`. Nothing under
`src/engines/` needs to change.

To add a **new interactive** later: add a folder under `src/engines/`, register it in
`src/data/resources-registry.js` with its `conceptIds`. The coverage map picks it up
automatically.

---

e-Lab is an independent educational platform and is not affiliated with or endorsed by
the International Baccalaureate Organization, Cambridge Assessment International
Education, or any curriculum publisher.

## Cumulative Lesson Library release — Batches 1–4
See `docs/LESSON_LIBRARY_BATCH1.md`, `docs/LESSON_LIBRARY_BATCH2.md`, `docs/LESSON_LIBRARY_BATCH3.md`, and `docs/SECURITY_BATCH4.md` in order. The final security migration changes legacy raw-file access to explicit admin authorisation, so complete the staging/resource inventory before production deployment. No live database changes are made by unpacking this source.

## Deployment notes: Batch 5

For the current protected Learn and Question Bank media delivery release, read [docs/SECURITY_BATCH5_PRIVATE_MEDIA.md](docs/SECURITY_BATCH5_PRIVATE_MEDIA.md) before deploying. Private-bucket activation requires staging validation.

## Final cumulative release — premium UI and accessibility

See [docs/BATCH7_PREMIUM_UI_AND_THEME.md](docs/BATCH7_PREMIUM_UI_AND_THEME.md) for the approved landing-page implementation, theme updates, visual regression scope, and release checks. [Batch 6](docs/BATCH6_ADMIN_NAVIGATION.md) documents the admin Learn Back and deletion fixes. All earlier database and private-media deployment requirements remain in force.

## Current cumulative release — Batch 8

Read [Batch 8: Portal Home and Registration](docs/BATCH8_PORTAL_HOME_AND_SIGNUP.md)
for the personalized student and teacher welcome dashboards, consistent portal
navigation, mandatory curriculum/class registration and verification details.
This release retains the Batch 1–7 features and deployment requirements.

## Current cumulative release — Batch 9

[Teaching Decks and navigation](docs/BATCH9_TEACHING_DECKS_AND_NAVIGATION.md)
unifies the admin upload workflow, preserves the native editable deck tools,
separates instant teaching from class/date scheduling over the same library,
and refines the shared portal header. All Batch 1–8 deployment prerequisites
remain applicable.

## Current cumulative release — Simulation 2.0, Phase 1

[Presentation foundations](docs/SIMULATION_2_PHASE_1.md) expand the shared simulation workspace,
improve responsive screen use, add reversible Focus controls to selected engines,
and retain the Batch 1–9 features and deployment prerequisites. Fresh browser
visual QA is a required staging follow-up; no science-engine redesign is included.

## Current cumulative release — Simulation 2.0, Phase 2 / Part 1

[Matter and particle animation](docs/SIMULATION_2_PHASE_2.md) improves Explore Matter & States,
Particle Model Visualizer, and Phase Change & Heating Curve, based on the Phase 1 presentation
foundation. All earlier Batch 1–9 prerequisites are unchanged. Real browser visual QA remains a
required staging task.

## Current cumulative release — Simulation 2.0, Phase 2 / Batch 2

[Mixtures, gases and navigation](docs/SIMULATION_2_PHASE_2_BATCH_2.md) expands the
central mixture particle view, introduces gas observation tools, corrects the
decanting particle diagram, and revises the protected portal header to logo,
Back, Home, feature tabs. Earlier release deployment prerequisites remain in
force; real browser visual QA is still a staging requirement.

## Current cumulative release — Simulation 2.0, Phase 2 / Batch 3

[Atomic structure and ionization](docs/SIMULATION_2_PHASE_2_BATCH_3.md) enhances
Build an Atom, Electron Configuration Explorer and Ionization Energy Explorer,
with aligned scientific visuals and reversible presentation controls. Earlier
deployment requirements remain in force; browser visual QA is still required.

## Current cumulative release — Simulation 2.0, Phase 2 / Batch 4

[Waves, orbitals and atomic spectra](docs/SIMULATION_2_PHASE_2_BATCH_4.md) adds
a larger wave observation stage, sampled orbital slices and accumulation, and a
linked photon/energy/spectroscope experiment. All earlier deployment prerequisites
still apply. Real-browser visual QA remains a staging requirement.

## Current cumulative release — Simulation 2.0, Phase 2 / Batch 5

[Bonding, molecular geometry and hybridisation](docs/SIMULATION_2_PHASE_2_BATCH_5.md)
adds live electron-transfer accounting, reversible covalent checkpoints, model-derived
2D metallic, VSEPR and orbital views, and live light/dark palettes. All earlier
deployment prerequisites still apply; actual browser/WebGL and fullscreen QA remain
staging requirements.

## Current cumulative release — Simulation 2.0, Phase 2 / Batch 6

[Polarity, intermolecular forces and Mole Lab](docs/SIMULATION_2_PHASE_2_BATCH_6.md)
adds teacher-paced polarity checkpoints, live force projections and an improved
six-stage mole/zip-lock packet visualisation. Previous deployment prerequisites
remain; verify browser/WebGL and projector fullscreen in staging.

## Current cumulative release — Simulation 2.0, Phase 2 / Batch 7

[Chocolate Wrapping, Collision Theory and Equilibrium Lab](docs/SIMULATION_2_PHASE_2_BATCH_7.md)
adds rate-graph interval inspection, a stepwise recorded-collision chamber and
visible forward/reverse balance with a larger molecular vessel. All previous
features and deployment prerequisites remain; validate projector fullscreen in staging.

## Current cumulative release — Simulation 2.0, Phase 2 / Batch 8

[pH Calculator, water ion balance and neutralization](docs/SIMULATION_2_PHASE_2_BATCH_8.md)
adds pinned pH comparisons, exact dose balance and adaptable concentration axes,
plus particle-by-particle neutralization inspection and live spectator counts.
All previous features remain; validate the portal in staging before production.

## Current cumulative release — Simulation 2.0, Phase 2 / Batch 9

[Equivalence point, pH curves and buffer action](docs/SIMULATION_2_PHASE_2_BATCH_9.md)
adds exact checkpoints, live quantitative equivalent and composition bars,
curve inspection, repeatable unknown practicals and pausable paired beakers.
All previous features and deployment prerequisites remain.

## Current cumulative release — Simulation 2.0, Phase 2 / Batch 10

[Hydrocarbon Studio, Isomerism Explorer and Functional Group Studio](docs/SIMULATION_2_PHASE_2_BATCH_10.md)
adds graph-derived bonding and homologous-series evidence, prediction and reveal
comparisons, model-focused presentation and improved molecular workspace sizing.
Thirty of the planned forty simulations have been enhanced; all previous features
and deployment prerequisites remain. Browser/WebGL staging verification is pending.

## Current cumulative release — Simulation 2.0, Phase 2 / Batch 11

[Organic reaction mechanisms](docs/SIMULATION_2_PHASE_2_BATCH_11.md)
adds expanded teaching diagrams, electron-arrow tracing, product prediction,
graph-derived bond changes, true wide-layout split views and elementary-step
checkpoints. Thirty-three of the planned forty simulations have been enhanced.
All earlier features remain; browser/WebGL staging verification is pending.

## Current cumulative release — Simulation 2.0, Phase 2 / Batch 12

[Polymer Studio, Redox Basics and Displacement & Reactivity Lab](docs/SIMULATION_2_PHASE_2_BATCH_12.md)
adds molecular checkpoints, formal electron accounting, single-experiment
particle-level visualisation, and focus/presentation controls. Thirty-six of
the planned forty simulations have been enhanced. The remaining four are the
three electrochemical cell simulations and Spectroscopy Studio. Existing
deployment prerequisites remain; real-browser staging verification is pending.

### Simulation 2 · Phase 2 · Batch 13
Voltaic, electrolytic and fuel cell classroom-focus views, directional charge transport, and model corrections. See [Batch 13 notes](docs/SIMULATION_2_PHASE_2_BATCH_13.md). Run `npm run test:batch13-cells` for the new regression checks.


## Classroom Workspace Batch 2
Assign existing student resources, Learn and simulations by reference; written submissions and completion only. Run the cumulative classroom SQL in docs/platform-sql before deploying. See [release and validation notes](docs/CLASSROOM_WORKSPACE_RELEASE.md).
