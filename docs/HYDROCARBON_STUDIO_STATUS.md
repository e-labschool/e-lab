# Hydrocarbon Studio status

Legend: **IT** implemented and tested by node / jsdom tests; **IV** implemented and exercised in headless Chromium (`npm run verify:hydrocarbon`);
**I** implemented, not (or only partly) tested; **ND** not done / out of scope.

Verification level: node unit tests, jsdom (no WebGL, so the 2D fallback path), headless Chromium with SwiftShader (software GL, ~1 fps).
**NOT verified** on a real GPU, real touch hardware, Safari, Firefox or with a screen reader. Where a row says "IV" it means "exercised with
Playwright mouse / synthetic touch in Chromium", not a human test.

| Spec | Requirement | Status | Evidence / note |
|---|---|---|---|
| 1-3 | Dedicated engine, Learn embedding, shell integration | IT | registered (catalogue live, not featured, `ib-dp` only, S3.2), component map, resource registry; `compact` + `config` props; title equals catalogue label; jsdom registration + embedding tests |
| 4 | Exactly three tabs; no reload; state preserved; Open in Learn | IT | jsdom: tab names, workspace survives tab switches, *Open in Learn* copies, builder original untouched |
| 5-6, 17 | Learn: library, previous / next along series, info panel | IT | 54 molecules; series navigation; identity, formulae, bonds, hybridisation inspector |
| 7 | Full predefined library (section 7) | IT | every library molecule builds, names back to its own name in any atom order (naming test) |
| 8-9 | Interactive 3D viewer, charcoal carbon / white hydrogen, ball-and-stick / space-filling | IV | orbit by mouse and keyboard, fit / reset view; space-filling toggle; camera fit includes van der Waals radii; default view is principal-axis aligned (carbons never overlap in butane / pentane / hexane, checked in Chromium); key hint and model caption do not overlap |
| 10 | Independent representation checkboxes (6), any combination, Show all, defaults, remembered | IT/IV | jsdom: defaults, each box toggles alone, Show all / Reset, model hide, sync across cards, shared across tabs; Chromium: Show all and no-model screenshots. Builder keeps its 3D model (box locked) |
| 11-14 | Displayed, condensed, skeletal, molecular, empirical formulae | IT | generated from the graph (no text art); 2D layout collision test; condensed tokens; counts and empirical formula |
| 15 | Synchronised highlighting | IT/IV | jsdom: diagram highlights the selected atom; Chromium: a 3D click highlights the diagram |
| 16 | Molecular information panel | IT | name, class, general formula, M, σ / π counts, selected atom hybridisation and mean angle |
| 18-22 | Explore & Build, Smart and Manual modes, drag-and-drop model kit, tap-to-add | IT/IV | jsdom: pointer-event drags from the palette (first carbon, single / double / triple, Manual hydrogens, refusals), tap and keyboard alternatives; Chromium: real mouse drags and CDP touch drags onto a 3D carbon (`verify:hydrocarbon-builder`) |
| 23 | Drag from the model kit | IT/IV | pointer events (finger / pen / mouse), valid spots highlighted, ghost preview, snap, friendly refusal; replaces the old HTML5 drag. Touch verified only with CDP-synthesised touch events, **not on a real touch screen** |
| 24-26 | Bond editing, branching, ring closure (Connect Atoms) | IT | single / double / triple, undo, rejected edits explained; one ring per molecule (limit) |
| 27-28 | Graph architecture, valency validation | IT | 216 model assertions; invalid bond rejected with a message, molecule unchanged |
| 29-30 | Automatic geometry, Optimize Geometry | IT | sp / sp2 / sp3 angles, chair cyclohexane (torsion ≈ 55°), planar benzene, trans alkenes, connectivity unchanged by Optimize; **idealised educational model** (label shown in the UI) |
| 31-32 | Selection, delete, undo / redo / reset | IT/IV | tap an atom or bond: floating trash (>= 44 px) deletes in one tap, bond chip changes order; Delete key and Ctrl+Z / Ctrl+Y still work; 120-step history; Reset asks for confirmation |
| 33-34 | Live calculations, automatic identification | IT | canonical identity independent of atom order / drawing; verified-name table; unsupported → "Valid construction — automatic naming is not available for this structure yet." |
| 35-43 | Naming guide, workflow, overlays, worked examples | IT | 107 naming assertions incl. every spec example (2-methylbutane, 3-methylpentane, 2,2-dimethylbutane, alkenes, alkynes, rings, benzenes); parent blue / substituents orange / multiple bond purple / numbering badges |
| 44-49 | Naming Challenge: both directions, 4 levels, hints, feedback | IT | independent and guided Structure→Name, Name→Structure by canonical identity; 4 hint levels (hint 4 may highlight, never states the answer); specific feedback (missing locant, punctuation, common name, wrong parent, …); the answer is only revealed by an explicit no-credit button after three misses |
| 50 | Presentation Mode | IT/IV | larger model, Previous / Next, representation switch, naming layers, Escape exits; not offered in the challenge |
| 51 | Edit in Builder | IT | copies the library molecule, library untouched, Undo restores the previous structure |
| 52 | Display options | IT | ball / space, hydrogens, labels, auto-rotate (reduced motion respected) |
| 53-55 | Architecture, libraries, extensibility | IT | see `HYDROCARBON_STUDIO.md`; no new dependencies |
| 56 | Performance, size limit, 2D fallback | IT/IV | 20-carbon limit communicated in the UI; test: slowest edit < 400 ms (typically ~10 ms), analysis ~15 ms; demand frameloop; WebGL-unavailable 2D fallback built and the builder used in it (Chromium + jsdom) |
| 57 | Responsive (desktop, laptop, tablet) | IV | screenshots and overflow checks at 1366×768, 1024×768, 768×1024, 390×844, light and dark; library collapses on tablet widths; no horizontal overflow |
| 58-62 | Mandatory molecular / representation / construction / naming / interface tests | IT | `npm run test:hydrocarbon` (model, builder, naming, UI) |
| — | **Hydrogen bug** ("adding a hydrogen goes to error") | IT/IV | root cause: the new hydrogen became the selection, so the bonding markers vanished and the next add said "Select a carbon atom first"; fixed in `builderOps.attachAtom` (the carbon stays selected), friendly refusals for a full carbon / H-on-H; tests H1-H5, Manual drag tests, Chromium |
| — | Builder error boundary | IT | a render fault shows "Something went wrong" + Undo / Start over; jsdom test injects a corrupt workspace and recovers with Undo |
| — | Smartboard sizing | IV | every builder control >= 44 px (checked in Chromium at 1920×1080), larger labels; orbit on empty space never builds (mouse and CDP touch) |
| — | Toggle rule (whole sim) | IT/IV | Show all <-> previous ticks, Presentation Mode (one button, camera pose restored, Chromium), Display options, naming steps Show / Hide, Show / Hide answer, Join, More, Edit in Builder <-> Back to Learn |
| — | Keyboard / accessibility | IT/IV | tablist pattern with arrow keys, roles / labels on controls, visible focus, keyboard orbit and the Attach button as alternatives to pointer building. **Not tested with a screen reader** |
| — | Context loss | IV | `WEBGL_lose_context`: the shared guard shows its notice and the rest keeps working |

## Known limits (see HYDROCARBON_STUDIO.md "Limits")

Hydrocarbons only; one ring per molecule; 20 carbons; no stereochemical (E/Z, R/S) naming; dienes, cycloalkenes and unsaturated side chains are
valid constructions without an automatic name; geometry is idealised.

Builder-specific limits after the smartboard rework: tiles cannot be dragged onto *bonds* (only onto atoms / bonding positions); existing atoms cannot be
dragged to move or rotate them (dragging always orbits); Join (ring closure) and Optimize geometry / benzene / library loading moved into the floating
chip and the *More* panel; *Open in Learn* has no automatic return button (only *Edit in Builder* has *Back to Learn*); touch was exercised only with
CDP-synthesised events at 1024×768, never on a real smartboard; the old `verify:hydrocarbon` script was updated for the new toolbar but not re-audited
line by line beyond its pass / fail run.

## Learn | Explore (shared shell `src/engines/shared-learn-explore/`)

- **Header**: compact Learn | Explore control (default Explore); the old tab row is gone.
- **Explore**: the existing model-kit builder as a blank canvas with a collapsible tray (carbon single / double / triple, hydrogen in Manual), tick on used pieces, Clear, one small Reset view. Hints only in the bottom status line (the keyboard overlay is hidden). Atom / bond selection and the floating bin / bond-order chip are unchanged.
- **Learn**: a left list with ONE example per button in a fixed order (naming and drawing examples, with the Naming Challenge folded in as a Practice item), next one tagged, Back / Next, the existing 2D views kept. No new empty panels were added.
- **Whole-molecule tools**: tap empty space (it also clears any atom / bond selection) to select the molecule; a round turn handle (drag = rigid rotation of the model about its centre, bond lengths and the graph unchanged, camera untouched) and a dustbin (removes the molecule; Undo brings it back). Both 48 px. Atom / bond delete is kept. Tested: `spinCoords` is pure and tested in `scripts/test-hydrocarbon-builder.mjs`; real mouse events in `scripts/verify-learn-explore.mjs hydro` (turn is rigid, graph and camera unchanged, delete empties the canvas).
- **Not done / limits**: library molecules are not tiles in the Explore tray (they remain under More); a molecule is turned about the model axes with the camera fixed, so the structure is rotated, not re-drawn; one molecule at a time in Smart mode, so "each molecule" means that molecule (Manual mode separate fragments share one selection). jsdom has no 3D projection, so the tool buttons are verified in Chromium only.
- **Moved / removed**: LibraryPanel (its MINE constant moved to `ui/learnItems.js`); old tab testids replaced by `le-mode-*` / `learn-item-*`. The older `verify:hydrocarbon` scripts were not re-audited for these testids.

## Global UX pass (smartboard)
Done:
* Learn: the big NEXT bar under the 3D canvas walks every molecule in list order (grouped by class, as in the list; then the naming challenge as the last step); the caption gives the name, class and molecular formula; the end button is "Try Explore". "Edit in Explore" is a button over the canvas corner. Nothing is shown before the first press except a blank canvas with the instruction.
* The canvas fills the stage column (73 % of a 1366 x 768 viewport, 81 % at 1920 x 1080); the idealised-model note stays in the canvas corner.
* Pointer: OrbitControls with the shared settings (drag orbits, wheel zoom, right / middle / Shift / two-finger pan); tap selects an atom or bond as before. HS shows ONE molecule, so there is no separate "move this molecule" gesture (panning moves it).
* Sticky Learn list and analysis panel, flex-column root with a sticky header on medium / narrow screens (the page scrolls under it), standalone small windows no longer clip the bottom of the sim, dark toolbar.
Not applicable: BondElectrons (no reactions). Limits: canvas 62 % at 1024 x 768 (the analysis panel moves below on narrow layouts).
Tests: `test-organic-ux.mjs` (Next walks all molecules plus the challenge, Back, end button).

Shared behaviour, API and adoption notes: `docs/SHARED_ORGANIC_UX.md`. Tests: `npm run test:organic-ux`, `npm run verify:organic-ux`. Verified with software WebGL (SwiftShader) and a mouse only (no real touch hardware / GPU).
