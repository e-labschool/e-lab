# Responsive simulation and sign-in hotfix (after Phase 2 Batch 14)
 
Cumulative frontend update. Does not modify SQL migrations, storage policies, auth logic, subscription entitlements, curricula, lesson content or chemistry/reaction equations.

## Changes
- Sign-in: reuse the existing licensed project chemistry photo with a clearly visible, full-area wash in light and dark themes; maintain opaque, centred sign-in card.
- Shared simulation dashboard: remove the 64px cap and vertical centring from slider rows. Natural wrapping, actual label/value/range/note height, scrollable controls in wide view, flow in stacked Learn view. Header switches to one row at 1280px of container width; labels wrap and tabs have readable active/inactive contrast.
- Gas Laws Explorer: readable two-line law tabs, four equal tabs with two-by-two arrangement in very narrow containers.
- Build an Atom: natural-height inline stage beside its controls (stacked when narrow); shell counts and secondary activities follow. Wide viewport uses the available stage space; the short viewport rule targets the actual stage, rather than inflating the toolbar.
- Electrophilic Addition Explore: first tap at the origin; subsequent taps use a free footprint based on actual molecule geometry, including engaged complexes. A clear drag location is honoured, occupied drops relocate safely, and no space is reported rather than stacking. Camera reframes after adding or clearing, not while a learner manipulates a reaction. Existing authored Learn poses and reaction model preserved.

## Verification
Production build, build-security scan, Dashboard Layout, Gas Laws model/UI, Build an Atom controls, Electrophilic Addition engine/UI, Simulation Shell, Portal Subject/Appearance and Batch 14 spectroscopy tests. New engine tests cover centred and separated placement, occupied drops, repeated insertion, atom-count limit and reset. Browser/WebGL visual verification remains required before a production rollout; the execution environment does not have a functioning Chromium executable.

## Deployment
Use the complete supplied release ZIP and the existing build/deployment procedure. No new SQL is required by this hotfix. Retain the site's existing database and storage; do not redeploy migrations simply to apply these frontend fixes. Verify against staging first.

Manual visual checks (both light and dark themes):
1. Sign-in on desktop and mobile: chemistry photo is visible, sign-in form text/inputs/role selector remain readable.
2. Open Charles's Law **in Learn**: slider label, min/max, note and Record reading all visible or reachable; no horizontal clipping. Switch all four laws. Open/close fullscreen without losing readings.
3. Build an Atom embedded and fullscreen: whole atom and nucleus visual fit; change particles, check shell data, and scroll the actual lesson. Resize between 390, 800, 1000 and 1440px, plus short landscape.
4. Electrophilic Addition Explore: tap an alkene, add HBr and other molecules, drag a tray tile into an occupied location, react, undo, clear. First molecule centred; more molecules distinct; controls and canvas reachable at narrow and full sizes.
5. Spot-check other shared dashboard simulations with graph hidden and shown, plus full-screen and return. This update does not substitute for a browser-by-browser audit of every simulation.
