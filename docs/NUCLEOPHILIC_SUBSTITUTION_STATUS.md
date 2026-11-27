# Nucleophilic Substitution — Reactions & Mechanisms: status

Honest, per-stage status. "Verified" says HOW: `node` (pure engine tests), `jsdom` (UI without WebGL), `chromium` (headless Chromium + SwiftShader, real pointer events). Never verified: a real GPU, real touch hardware, Safari, Firefox, a screen reader.

| Stage | Scope | State | Verified by |
|---|---|---|---|
| 1 | Data-driven engine (`src/lib/reactions`, `src/engines/nucleophilic-substitution/lib`), registration, thumbnail | done | node, jsdom (registration) |
| 2 | Genuine drag-and-react SN2 (free 3D phase, engagement, one authoritative xi, stop/rotate/continue/back, keyboard/slider/stage alternatives) | done | node (xi stability, camera independence, entry continuity), chromium (real mouse drags) |
| 3 | Stereochemistry and sterics: computed R/S, plane of retained groups, steric series with conformer-averaged accessibility meter, space-filling | done | node (signed volume, CIP recomputation, ordering), chromium (screens) |
| 4 | SN1: leaving-group handle, planar carbocation that stays, attack from either face, TS1/TS2, Return to Intermediate | done | node, chromium |
| 5 | Neutral nucleophiles: protonated product and proton transfer to a second base; saved products for the racemisation comparison (R/S and enantiomer relationship computed) | done (see gaps) | node |
| 6 | Electrons: lone pairs (counts from Lewis rule), curly arrows that follow the molecule, Draw Arrows with real validation, 2D mechanism synced to the stage | done except orbitals | node (arrow model), chromium (real clicks) |
| 7 | Qualitative energy profile (synced marker, clickable peaks), Kinetics (relative rates), Compare tab (two workspaces, optional synced progress, table behind a button, Predict the Mechanism), Takeaways | done except conditions/solvation | node, jsdom, chromium |
| 8 | Presentation mode (state preserved), responsive layouts, reduced motion, no-WebGL notice | done (basic) | jsdom, chromium (820x1180 and 390x844 viewports, not real devices) |

## Added in round 2 (coordinator review)

- Layout fixes: stage explanation moved into the info row (never over the molecules); the in-stage hint is small, at the bottom and dismissable; the keyboard-hint pill moved; the carbocation carbon keeps its normal atomic radius (the "huge red sphere" was the unused second water drawn at the origin before the proton-transfer step, now hidden until that step); the plane of retained groups is a subtle disc.
- Steric model: conformer-averaged, cosine-weighted accessibility of a wide (45 degree) backside cone at TS-like depths, obstacles including beta-carbon substituents (reacting-carbon hydrogens excluded). Neopentyl is now strongly hindered: well below propyl and ethyl, below isobutyl, close to the secondary substrates (not below them). Tested.
- Orbitals (donor, sigma* C-X with a node and alternating phases, empty p), phase colours distinct from charge/role colours, transparency slider, qualitative-sketch label. Node-tested geometry.
- Conditions menu: substrate, nucleophile, leaving group build custom examples (supported combinations are built and conservation-tested; unsupported ones are refused with a reason); solvent protic/aprotic and temperature are explained in hedged words only; Show Solvation draws oriented water molecules around the separated anion for protic solvents.
- SN1: mirror / superimpose of saved products in a rotatable viewer (Isomerism Explorer rigid fit, mirror reflection and stereo identity), illustrative face-shielding investigation (toy model, counts only), carbocation stability comparison (qualitative, with qualifications).
- Compare: Before / After for one reaction (two independent controllers, computed R/S on each side).
- Try-it challenges (spec 28.1) checked against live state with specific feedback; secondary Demo / Stop demo (never auto-starts).

## Not built (no dead buttons: none of these appear in the UI)

- 1,2-hydride and 1,2-methyl shifts with migrating-pair arrows: these need a new elementary step kind that moves a group between two carbons in the engine; not started.
- A 3D (WebGL) mirror view: the product comparison uses an orthographic SVG ball-and-stick viewer instead.
- Solvation of an aprotic solvent is described in words, not drawn; solvation is drawn only around the leaving-group anion and a free anionic nucleophile.
- Orbital sketches are qualitative ellipsoids and look cluttered at the SN2 transition state because the lobes overlap the atoms.
- "Predict the relative rate" appears as a Try-it quiz; the "identify the likely pathway" challenge is covered by Predict the Mechanism on the Compare tab, not by a separate Try-it item.

## Known limitations

- Steric accessibility is a rigid-probe, conformer-averaged geometric measure labelled "model". Neopentyl is now strongly hindered but is not ranked below the secondary substrates.
- Tertiary SN2 is deliberately not offered a pathway (the nucleophile can be dragged but never engages).
- All TS/product geometries are idealised and labelled so; no activation energies, rate constants, charges or yields are invented.
- Unsupported combinations (other mechanisms, E1/E2) are out of scope.
