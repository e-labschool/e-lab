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
| 18-22 | Explore & Build, Smart and Manual modes, click-to-build | IT/IV | jsdom builds propane, 2,2-dimethylpropane, hexane→cyclohexane; Chromium clicks a real 3D bonding position |
| 23 | Drag from toolkit | IV | Chromium synthetic HTML5 drag onto a bonding position. Mouse / pen only: touch uses click-to-build or the Attach button (by design) |
| 24-26 | Bond editing, branching, ring closure (Connect Atoms) | IT | single / double / triple, undo, rejected edits explained; one ring per molecule (limit) |
| 27-28 | Graph architecture, valency validation | IT | 216 model assertions; invalid bond rejected with a message, molecule unchanged |
| 29-30 | Automatic geometry, Optimize Geometry | IT | sp / sp2 / sp3 angles, chair cyclohexane (torsion ≈ 55°), planar benzene, trans alkenes, connectivity unchanged by Optimize; **idealised educational model** (label shown in the UI) |
| 31-32 | Selection, undo / redo / reset | IT | 120-step history; reset asks for confirmation; Delete key and Ctrl+Z / Ctrl+Y |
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
| — | Keyboard / accessibility | IT/IV | tablist pattern with arrow keys, roles / labels on controls, visible focus, keyboard orbit and the Attach button as alternatives to pointer building. **Not tested with a screen reader** |
| — | Context loss | IV | `WEBGL_lose_context`: the shared guard shows its notice and the rest keeps working |

## Known limits (see HYDROCARBON_STUDIO.md "Limits")

Hydrocarbons only; one ring per molecule; 20 carbons; no stereochemical (E/Z, R/S) naming; dienes, cycloalkenes and unsaturated side chains are
valid constructions without an automatic name; drag-and-drop is mouse / pen only; geometry is idealised.
