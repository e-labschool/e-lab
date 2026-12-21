# Simulation 2.0 — Phase 1: presentation foundations

This cumulative source release is based on `elab-site-v6-batch-9-teaching-decks-navigation.zip`.
It is a **layout and presentation enhancement**, not a scientific redesign of all 40 laboratories.

## What changes

- All 40 registered simulation engines are available in a full-width, height-constrained portal workspace. The shared student/teacher navigation, access checks, library catalogue, recent-use tracking and session provider remain intact. The same fullscreen chrome is used in Learn embeds and the dedicated standalone view; entering fullscreen does not intentionally restart an experiment.
- The shared dashboard allocates less width to optional controls and graphs to enlarge the experiment, without overriding the specially tuned VSEPR, hybridisation, intermolecular-forces and mixture-separation layouts or explicit graph-wide comparison. Small screens stack the experiment ahead of lengthy controls. Short and zoomed viewport layouts use internal scroll where needed rather than clipping mandatory controls.
- Focus / Show panels is a reversible presentation toggle for the following 17 registered engines:
  - VSEPR, Collision Theory, Mixture Separation, Ideal Gas, Gas Laws, Bonding, Hybridisation, Intermolecular Forces (shared dashboard controls).
  - Fuel Cell, Electrolytic Cell, Voltaic Cell, Redox Basics, Displacement Lab (secondary explanation panel).
  - Spectroscopy Studio (NMR, IR and mass spectrometry; **not** Structure Investigation, which needs its evidence and answer panels).
  - Wave Explorer, Orbital Explorer, Particle Model Visualizer (secondary readout/details).
  Controls temporarily hidden in Focus are accessible again through Show panels; graphs and essential scientific content are not intentionally removed. Existing specialised presentation/teaching modes remain available in other engines.
- Wave Explorer, Orbital Explorer, Atomic Spectra and Chocolate Wrapping use their available viewport width rather than legacy outer width limits. Wave, orbital, particle and selected atomic visuals adapt to the available space. pH scale geometry is proportional and its pointer positions are re-mapped to the track's actual rendered height; the numerical pH model is unchanged. The equivalence-point balance, titration apparatus, and atom-building/heating views have targeted responsive layout improvements.
- The shared frame retains existing button/theme contrast tokens, reduced-motion preferences and visible keyboard focus. Scientific canvas palettes are retained. No new network calls or dependencies are required by the shipped app.

## Verification and limits

The automated tests exercise shared fullscreen controls, registry coverage, focus toggle/state retention, existing student/premium/role access outcomes, dashboard layout contracts, and resized pH interaction. They do not measure real rendered viewport geometry or independently validate every graphical element.

Run the production build and targeted tests:

```sh
npm ci
npm run test:simulation-shell
npm run test:dashboard-layout
npm run test:simulation-library
npm run test:acidbase
node scripts/test-portal-contrast.mjs
npm run build
node scripts/check-build-security.mjs
```

The build-artifact scanner is a limited static check; it is not a penetration test or a guarantee against copying client-side assets. This release makes no changes to access policies, database migrations, payment rules or download permissions. Earlier staging and database migration requirements still apply. No production deployment was performed.

Fresh rendered-browser QA was unavailable in the authoring environment (no working Chromium installation). **Do not mark visual QA complete yet.** The existing browser audit has been extended to cover the authenticated student portal and the new Focus toggle, in addition to the existing standalone, embedded and native/fallback fullscreen checks. It uses a mock test database, not production. On a machine with Node and a browser, install the optional audit tool:

```sh
npm install --no-save --package-lock=false playwright
npx playwright install chromium
npm run audit:simulations -- ./audit-output
```

For a shorter audit, set the environment variables `MODES=portal,standalone,fullscreen,fullscreen-css` and `SIZES=1366x768,1920x1080,390x844`; set `SIMS` to a comma-separated selection of registry IDs if desired. On Windows PowerShell, use e.g. `$env:MODES="portal,standalone,fullscreen,fullscreen-css"`. Review screenshots at laptop/projector and phone sizes, then test teacher mode, dark and light themes, resize/zoom, native fullscreen and return, graph and 3D scaling, and keyboard/touch interactions. Confirm that required controls are accessible when scroll is unavoidable. No exact visual-area percentage or universal no-scroll result is asserted before those measurements.

## Next phase

After staging visual QA, proceed with targeted scientific/animation enhancements in batches: one clear primary phenomenon, meaningful real-time input and output, sequential teaching steps, purposeful explanatory cues, and accurate diagrams. Keep the underlying lesson and experiment functionality preserved unless a scientifically justified redesign is explicitly approved.
