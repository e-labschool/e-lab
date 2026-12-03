# Teaching decks (teacher portal)

Ready-made slide decks per syllabus sub-topic, with live simulations, shown under **Teach** (pick a sub-topic in the left tree).

- **Master decks**: `src/data/decks/*.js` (bundled for now; they move to the database with access control in the security phase).
- **Customise**: makes the teacher's own copy (`deckService.customise`), stored per user in browser storage for now (`deckService` is the seam for Supabase + school sharing). Original is never changed; "Reset to original" restores; a copy shows "newer original available" when the master `version` rises.
- **Slide types**: text, image, question (answer hidden until asked), step reveal, simulation.
- **Simulation slides**: `sim` + `start` (starting example). Engines read `config.start`: Electrophilic Addition (lesson id), Nucleophilic Substitution (example id), Free Radical Substitution (stage id: opens Learn on that stage's first reaction). Start lists for the editor: `src/data/decks/simStarts.js`. Other simulations open on their default screen until given a start contract.
- **Present**: `/teacher/decks/:id/present` (outside TeacherLayout, like Present Class). Big Back/Next, slide list, teacher-only notes, arrow keys.
- **Content rule**: the Pearson/Oxford books are used only as a sequence and coverage guide. All wording and diagrams are original.
- **Pilot**: R3.3 radicals (10 slides), R3.4 nucleophilic substitution (8), R3.4 electrophilic addition (9). Owner to check accuracy before further decks are written.
- **Tests**: `scripts/test-decks.mjs` (in `npm test`); `scripts/verify-decks.mjs` (browser, needs `npx vite --port 5199`, uses `scripts/deck-harness`, bypasses sign-in).

## Update: database, admin console, inquiry template
- **Migration to run**: `supabase/migrations/teaching_decks_incremental.sql` (table `teaching_decks`, RLS: admins write masters, everyone reads published masters, teachers own their copies). Until it is run the site keeps using the bundled starter decks and browser-stored copies. The Supabase backend itself is NOT tested against a live project (only the row mapping is unit-tested).
- **Admin**: `/admin/decks` (Teaching decks): New deck, Edit (a bundled starter is adopted into the database on first edit), Publish/Unpublish, Release update (bumps version so teachers' copies show "newer original available"), Delete. Placement = sub-topic codes chosen per deck.
- **Syllabus-proof**: a deck has a stable `topicKey` and `placements: [{syllabus, code}]`. A syllabus change is a change to placements, not to deck content.
- **Inquiry template** (slide `kind`): Inquiry question, Explore, Explain, Worked example, Check, Real life, Class activity, Lab, Wrap-up. Pilot decks: radicals 17 slides, nucleophilic substitution 19, electrophilic addition 18. Lab slides are teacher demonstrations/ideas with a safety line; each school must apply its own risk assessment.
- **Planner (next, awaiting approval of mockup)**: month/week/day calendar, add deck/worksheet/simulation/lab/questions/note to a date, "Copy to ManageBac" as clipboard text.

## PowerPoint import (admin)
`/admin/decks`: drag a .pptx onto the page (or Import PowerPoint) -> an editable DRAFT deck. Text, bullets (sub-points as "– "), pictures (shrunk to 1280 px, PNG stays PNG) and speaker notes are imported; layouts, fonts and animations are not. Speaker-note markers: `SIM: <sim>: <start>`, `KIND: <stage>`, `TYPE: steps`, `TYPE: question` + `ANSWER:`. Warnings (unknown simulation, missing answer) show in a banner in the editor. Parser: `src/lib/decks/importPptx.js`; test `scripts/test-pptx-import.mjs`, fixture `scripts/fixtures/sample-deck.pptx`. PDF import is not built. Pictures are stored inside the deck record, so very large decks can be heavy; a storage bucket is the next step if that bites.
