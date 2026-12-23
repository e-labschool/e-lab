# e-Lab — Simulation enhancement, Phase 2, Batch 14
Base: cumulative batch 13 portal subject/appearance archive. This batch changes the Spectroscopy Studio, tests, and documentation only. No database, entitlement, storage, authentication, hosting or migration changes.

## Classroom workflow
- Keep all four techniques within the same studio (MS, IR, proton NMR, Structure Investigation). Original steps and data remain. A compact native step selector replaces the long row of step buttons at narrow widths; previous/next remain prominent.
- Give the primary visual more of the workspace, and let cramped viewports scroll rather than clip controls. Focus view retains the essential molecular/spectrum interpretation controls. Notes and teaching mode are preserved.
- NMR: during RF tuning, wave, energy separation, representative energy-state transition and response graph update together. Teacher mode can tune to resonance in one click. Full-instrument and stage close-up camera choices; molecule selector stays next to experiment controls.
- IR: incoming/outgoing wave schematics, vibration, energy diagram and absorption response are coordinated. Frequency match, change in dipole moment, and relative response are shown separately; teachers can match a vibration directly. Frequency match alone does not guarantee absorption (e.g. the symmetric stretch of CO2).
- MS: the sample moves through one persistent instrument with optional whole-instrument view. At fragmentation the teacher can switch to a large, replayable molecular close-up using the selected pathway; charged and neutral products are differentiated and linked to m/z. The spectrum only takes up graph space after the preliminary stages.
- Structure investigation: expand each spectrum, then return to evidence and notebook without losing the current plot, notes or sample. No new answer disclosure.
- All original molecular choices, spectra, lesson modes, playback speeds, reset, and reduced-motion support are retained.

## Scientific boundaries
The NMR single-spin arrow is a deliberately symbolic possible transition from lower-energy alpha (parallel magnetic moment) to higher-energy beta (antiparallel magnetic moment) when resonant RF is absorbed; it is not literal nucleus rotation, not a prediction of a particular spin, and not a flip of the entire population. The independent ensemble response and FID/FT teaching models remain. IR amplitude and relative response are illustrative rather than measured instrument outputs. EI fragmentation/detection remains the original illustrative model, not a quantitative replacement for a real mass spectrum.
Reference reading: Chemistry LibreTexts, Theory of NMR; The Harmonic Oscillator and Infrared Spectra; Summary of Mass Spectrometry.

## Verification
Ten existing spectroscopy model and UI suites plus new batch 14 checks cover navigation, experiment state, physics/data, resonance, teacher tune tools, IR selection rule, camera choices, fragmentation replay, and investigation evidence preservation. The updated browser-verification scripts support the compact step picker. Real browser/WebGL layout, geometry, animation smoothness and full-screen appearance still require a live-browser validation pass; jsdom checks are not a substitute for this.
