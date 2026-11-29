# Free Radical Substitution of Alkanes — Reactions & Mechanisms (build spec)

Standalone e-Lab simulation. Subtitle: "Reactions & Mechanisms". Follows the pattern of Nucleophilic Substitution (docs/NUCLEOPHILIC_SUBSTITUTION*.md), Isomerism Explorer and Hydrocarbon Studio: genuine interactive 3D, manual control of the reaction progression by the teacher/student, one authoritative reaction state, data-driven pathways, optional panels, smartboard-friendly. No curriculum labels (IB, SL, HL, AS, A Level) inside the UI. Catalogue: live, not featured, `ib-dp` only.

## 1. Learning goals
1. Homolytic fission: UV light splits Cl–Cl (and Br–Br) into two radicals; each atom takes ONE electron. Single-electron (fish-hook, half-headed) arrows, never full curly arrows.
2. Radical = species with an unpaired electron; radicals are reactive; show unpaired-electron dot clearly (Cl•, •CH3).
3. The chain mechanism: INITIATION → PROPAGATION (two steps, repeating) → TERMINATION (radical + radical).
4. Overall equation CH4 + Cl2 → CH3Cl + HCl (UV), and why the reaction continues to further substitution (CH2Cl2, CHCl3, CCl4) and gives a mixture; limited by excess alkane / halogen ratio.
5. Termination products: Cl• + Cl• → Cl2; Cl• + •CH3 → CH3Cl; •CH3 + •CH3 → C2H6 (shows how trace ethane forms — evidence for the mechanism). Termination is not "the end of one molecule" but removal of radicals.
6. Role of UV (energy to break the Cl–Cl bond), no UV = no initiation; heat/sunlight alternatives; why not at room temperature in the dark.
7. Selectivity (qualitative only): chlorine is less selective, bromine more selective; with propane/2-methylpropane show positional substitution possibilities (primary vs secondary/tertiary H) and why bromine favours the more substituted position; NO invented percentages.
8. Limitations as a synthetic method: mixture of products, further substitution — qualitative explanation only.
9. Optional: why other alkanes (ethane, propane) and why alkanes are otherwise unreactive (strong, non-polar bonds).

## 2. Navigation / UX
- Three compact tabs: **Initiation | Propagation | Termination**, plus a **Chain** tab (whole mechanism overview and further substitution/selectivity) — final decision: keep tabs few (Mechanism steps | Chain & products | Compare halogens). The agent may restructure if clearly better (document why).
- Large 3D workspace (80–90% of content area). Modes: **Interact** (default) | **Mechanism Steps**. A **Mechanism** button opens a side drawer with the stepwise written mechanism (fully displayed formulae, fish-hook arrows, radical dots, hν over the arrow, bond/energy labels where verified) so the teacher can show how to write it; Previous/Next + All steps; tags the step matching the 3D stage; opening/closing never resets the reaction.
- Compact example selector: CH4 + Cl2 (default), CH4 + Br2, C2H6 + Cl2, C3H8 + Cl2 / Br2 (selectivity), 2-methylpropane + Br2 (tertiary), optional chlorination of CH3Cl (further substitution).
- Optional menu (closed by default): Energy profile, Bond energies, Show electrons (unpaired dots), Mechanism drawer, Chain tracker, Help / More info, Key takeaways. No permanent right panel; no Key Tools panel.
- TOGGLE RULE: every on/off control undoes on the second click and returns to the exact previous state.
- Smartboard rules: ≥44 px targets, no hover-only affordances, large labels, pointer/touch/pen support, `touch-action: none` in the canvas, big Reset and Back-one-stage buttons, a pulsing "drag me" ring on first load that goes away after first drag.
- Presentation mode/fullscreen preserving state; reduced-motion; keyboard alternatives for every drag; accessible labels; WebGL-unavailable message; context-loss handling.

## 3. Manual drag-and-react (the defining feature)
- **Initiation:** teacher drags the two Cl atoms of Cl2 apart (or drags a "UV photon" token onto the Cl–Cl bond, then drags the atoms apart): the bond lengthens continuously, partial dashed bond, then two Cl• radicals with one unpaired electron each (homolytic: one electron to each atom). hν photon token optional. Energy cue qualitative.
- **Propagation step 1:** drag Cl• towards an H of CH4 along a sensible approach (Cl···H–C near-linear); coordinate ξ drives H abstraction: C–H lengthens, H–Cl forms, CH3 flattens from tetrahedral to near-planar radical (3 sigma bonds, one unpaired electron in a p orbital); product HCl + •CH3.
- **Propagation step 2:** drag •CH3 towards one Cl of a Cl2 molecule (end-on); Cl–Cl lengthens/breaks, C–Cl forms, product CH3Cl + Cl• (the Cl• returns to step 1: show the chain loop and counter).
- **Termination:** drag two radicals together; they bond (Cl–Cl, CH3–Cl, CH3–CH3). Allow the user to drag any pair of radicals, validating that two radicals form a bond and non-radicals do not react (explain why molecules don't react spontaneously).
- Phase A free dragging, Phase B constrained reaction coordinate with a single authoritative state; camera moves never change ξ; stop anywhere, rotate, continue, go backwards, reset; reaction does NOT auto-complete; unfavourable approach (e.g. Cl• towards C side of C–H with steric shielding, or towards two H's at once) explored with a physical explanation, no invisible wall. Idealised geometry clearly labelled educational; no invented energies; stage labels derived from ξ.

## 4. Science constraints (must be built into logic, not just text)
- Atoms/charge/electron accounting conserved on every step; radicals neutral (no formal charge), unpaired electron count tracked per atom/species; every elementary step conserves total unpaired electrons parity as appropriate (initiation 0→2, propagation 1→1, termination 2→0) and tests assert it.
- Fish-hook arrows: half-headed, one electron each; arrows start from a bond or a radical electron and end at an atom/bond; never draw full curly arrows; no electron-pair language for radical steps.
- Propagation steps shown as TWO distinct elementary steps; radicals regenerate (chain); do not present Cl• as consumed.
- Do not show heterolytic fission, ionic intermediates or carbocations.
- Radical stability / selectivity: qualitative only (tertiary > secondary > primary > methyl radical stabilisation by hyperconjugation); Br vs Cl: relative selectivity qualitative with explanation via early/late transition state (Hammond) kept optional; NO percentages or invented ratios; any quantitative data (bond dissociation enthalpies) only if verified from the IB data booklet (docs: Chemistry_Data_Booklet_2025.pdf in uploads if present) or NIST — otherwise omit; show bond enthalpies only from verified sources and cite them in the data file.
- Overall equation(s) and names generated from the molecular data (CH4 + Cl2 → CH3Cl + HCl; chloromethane; hydrogen chloride; etc.).
- Further substitution and termination by-products shown as optional "what else can form" selector.
- Skeletal/condensed/displayed formulas consistent with the 3D state; reuse the hydrocarbon studio graph/naming for products where valid (chloroalkane names: verified list only; unsupported products not named, no fabricated names).
- Misconceptions to prevent in logic: radicals are ions; fish-hook = curly arrow; termination = the reaction stops completely; each Cl2 gives one product molecule; UV catalyses (it supplies energy for initiation, it is not a catalyst); the reaction is a single step; propagation is a net 'chain-ending'; all C–H bonds equally reactive for Br; alkanes unreactive means no radical reactions.

## 5. Optional investigations (each behind a button; keep closed by default)
- Energy profile (qualitative; two propagation steps with intermediate radical; marker synced to ξ; peak click moves molecule).
- Chain tracker: count of propagation cycles from one initiation; show a small chain loop diagram updated by user actions (not a kinetic simulation).
- Bond-energy comparison (verified values only) explaining why Cl–Cl breaks with UV.
- Selectivity investigation (propane/2-methylpropane with Cl vs Br; qualitative bar of 'selectivity' not percentages; 3D picking of which H is abstracted, with steric/accessibility reading).
- Further substitution selector; "limiting reagent ratio" slider that qualitatively changes the product mixture explanation (not a numeric prediction).
- Try-it tasks: Identify the initiation; Which species is a radical?; Drag to form the propagation products; Find the chain-carrying radical; Which termination product shows the mechanism?; Predict the main monosubstituted product with Br.

## 6. Architecture
- Reuse the reusable reaction engine in src/lib/reactions/ (pathway definitions, authoritative reaction state, geometry interpolation, conservation tests); extend it for single-electron steps and radical species (unpaired electron tracking) WITHOUT breaking Nucleophilic Substitution tests.
- Reuse the molecular graph/CIP/geometry/shared-3d components from Hydrocarbon Studio, Isomerism Explorer and Nucleophilic Substitution; reuse the Mechanism drawer's figure generator style (src/engines/nucleophilic-substitution/lib/mechanism2d.js) for fish-hook arrows.
- Engine: src/engines/free-radical-substitution/. Tests: scripts/test-radical-*.mjs wired into `npm test`; verify script with real pointer drags in headless Chromium (Playwright at /opt/node-tools/node_modules/playwright/index.mjs; chromium /opt/pw-browsers/chromium-1243/chrome-linux64/chrome; SwiftShader ~1 fps; build to a temp dir + vite preview; read-only test hooks / stepped clock).
- Registration: live, not featured, `ib-dp` only; syllabus code to be verified in project syllabus data (the free-radical substitution topic, e.g. R3.4 region); thumbnail public/sim-thumbs/free-radical-substitution.webp; update live-count assertions (now 32 after this sim — check the current count first).
- Docs: docs/FREE_RADICAL_SUBSTITUTION.md (architecture, data sources, validation, deviations, limits) and docs/FREE_RADICAL_SUBSTITUTION_STATUS.md (honest status table, verification level).

## 7. Stages
1. Infrastructure, radical species model (unpaired electrons), 3D scene, CH4 + Cl2.
2. Manual initiation (homolysis) + propagation steps 1 & 2 with drag-and-react; test before moving on.
3. Termination and chain tracker.
4. Mechanism drawer with fish-hook arrows; Mechanism Steps mode.
5. Examples: Br2, ethane, propane, 2-methylpropane; selectivity investigation; further substitution.
6. Energy profile, bond energies (verified), Try-it tasks, optional overlays.
7. Presentation mode, smartboard/touch QA, accessibility, responsive, final screenshots (LOOK at them), full `npm test` + `npm run build`.
