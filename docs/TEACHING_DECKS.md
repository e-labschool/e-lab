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
- **Planner**: built, see "Class Planner" below.

## PowerPoint import (admin)
`/admin/decks`: drag a .pptx onto the page (or Import PowerPoint) -> an editable DRAFT deck. Text, bullets (sub-points as "– "), pictures (shrunk to 1280 px, PNG stays PNG) and speaker notes are imported; layouts, fonts and animations are not. Speaker-note markers: `SIM: <sim>: <start>`, `KIND: <stage>`, `TYPE: steps`, `TYPE: question` + `ANSWER:`. Warnings (unknown simulation, missing answer) show in a banner in the editor. Parser: `src/lib/decks/importPptx.js`; test `scripts/test-pptx-import.mjs`, fixture `scripts/fixtures/sample-deck.pptx`. PDF import is not built. Pictures are stored inside the deck record, so very large decks can be heavy; a storage bucket is the next step if that bites.

## Resource auto-detect (admin → Resources)

Dropping a file on the Resources form fills in the kind (Worksheet, Notes, Lab Practical, Questions, Presentation…), the title, the audience (teachers by default), the level (SL/HL) and the sub-topic. Everything stays editable, and anything the admin has typed by hand is never overwritten. The rules are in `src/lib/resources/detectResourceMeta.js`: filename first, then the document title and early text for .pptx/.docx, then the file type. If a title could match two sub-topics it leaves the sub-topic blank. PDFs are read by filename only.

## Class Planner (teacher → Class Planner)

* **Calendar** (`ClassPlanner.jsx`): month or week. Click a day to plan a lesson (topic, title, class, date, minutes) or click a lesson to open it. Lessons without a date sit under "Not on the calendar yet".
* **Lesson day** (`ClassPlanWorkspace.jsx`): header (title, topic, date, class, minutes), a timeline of blocks with start times, teacher notes, "Copy to ManageBac" (plain text, this lesson or the whole week), Copy to another class, Move to another date.
* **Resource bank** (`components/planner/ResourceBank.jsx`): one list of slides (decks), worksheets, notes, labs, simulations and question sets.
  * *By topic* (default): groups headed by the topic title and code (for example "Acid–base equilibrium  R3.1"); the lesson's own topic opens first.
  * *By syllabus*: the Structure/Reactivity tree with counts per code; typing a code such as `R1.1` jumps to it.
  * 👁 previews an item; + or dragging adds it. Each lesson block is an independent copy.
* **How a resource reaches the bank**: decks through their `placements`; uploaded files through the `topic`/`subtopic` fields on the resource; simulations through the concepts of each sub-topic in the curriculum map; questions through their topic code. All are matched on the short code (`R3.4`). A new syllabus therefore needs one new tree in `src/lib/planner/syllabus.js`, not new resources.
* **Storage**: the existing `class_plans` and `lesson_blocks` tables. One new column (`notes`) needs `supabase/migrations/class_planner_calendar_incremental.sql`. Without a Supabase client the planner runs on browser storage (tests, previews).
* **Tests**: `npm run test:planner` (logic), `node scripts/verify-planner.mjs` (browser, needs `npx vite --port 5199`).
* **Limits**: drag and drop is checked with a mouse in headless Chromium only. On touch screens use the + button and the arrows, which are always available. The ManageBac text is plain text copied to the clipboard; it has not been pasted into ManageBac itself.

## Teacher library and My lessons (v2)

**Syllabus tree.** Three levels: unit (R3) > topic (R3.1) > statement (R3.1.4). Statements are in `src/data/curricula/dp-chemistry/statements.js` (165, 61 flagged HL, wording from the IB guide). A tag on R3.1 serves R3.1.4 and the reverse (`codesRelated`).
**By topic view.** `themes.js` groups statements into big topics and smaller groups ("Acids and bases" > "Theories of acids and bases"). It is a DRAFT for the owner to review; it only changes how things are picked, never how files are tagged. Test: every statement belongs to exactly one group.
**TopicPicker** (`components/planner/TopicPicker.jsx`) is the one tick-box tree used by the teacher planner and the admin page. `topicSelection.js` packs ticks (all statements of a topic become the topic code).
**Teacher flow.** Class Planner > New lesson > By topic / By syllabus / Blank. Step 1 picks topics and shows what is already available; the builder has topic chips, an "Only my topics" bank filter, tick-and-add, drag order, Save (name, class, date or none, folder, optional copy to another class) and a "Saved" status. **My lessons** has the teacher's own folders (two levels, 30 maximum, "New month" makes Week 1-4), a Today bar and a ⋯ menu. Start lesson opens a ready screen that checks every item, then the presenter steps item by item.
**Admin > Teacher resources.** Drop many files; kind, title, folder and topic are detected and checked in a review table; .pptx can also be made presentable inside e-Lab (original kept). Coverage map shows topics by folder; an orange plus starts an upload for that gap. Files tagged with topics appear in the teacher's Resources tab (by folder) and in the planner bank (by topic).
**SQL.** `supabase/migrations/teacher_library_incremental.sql` (run after the planner and resource-folder SQL): `resources.topic_codes`, the eight teacher folders, `lesson_folders` (with the depth and count rules), `class_plans.folder_id` and `topic_codes`. Until it is run the app still works: tags and folders simply are not saved, and the admin page says so.

## Classes, folders, delete and Cambridge AS & A Level (9701)

**Teacher console views.** The class planner has three views: Calendar, Folders (my lessons, folders up to two deep, 30 at most, "New lesson here" saves into the open folder) and By class (class, then section, then lessons). A lesson can belong to several classes ("DP1 · A; DP1 · C", stored in `class_plans.class_group`) and shows under each. "My classes" creates classes and sections (`teacher_classes`: name, section, curriculum, level AS / A / AS & A). Saving works both ways: from inside a folder, or from anywhere through the Save dialog.

**Delete.** Teachers can delete lessons (one or several), folders and classes. Admin can delete any teaching deck (starter decks are archived, and "Bring back removed starter decks" restores them) and any teacher-resource file. Deleting a starter deck needs `06_classes_and_removals_incremental.sql` (it allows status 'archived').

**Cambridge 9701.** One syllabus tree (no years): 37 topics, 90 sub-topics, 353 learning outcomes, in `src/data/curricula/cambridge-9701/syllabus.js`; codes carry a `C` prefix internally (`C5.1.3`) and show without it. AS Level (topics 1-22) and A Level (23-37) are separate sections. The planner's curriculum switch (IB DP / AS & A Level, then AS / A / both) drives the topic-wise and syllabus-wise views in New lesson, the lesson workspace and the admin topic dialog and coverage map. Outcome text was extracted automatically from the syllabus PDF and should be spot-checked.

**Students.** Course setup offers Cambridge AS & A Level (AS or A). The database level column only allows SL/HL, so these students are saved as "SL" with curriculum "Cambridge AS & A Level"; the AS/A choice is kept on the device. Their Learn page lists the topics for their level, each sub-topic with matching simulations (`cambridge-9701/simulationMap.js`, a suggested mapping to be checked by a teacher) and "Lesson: coming soon".

## Planner redesign, classroom mode, bundles (v3)
- **Class Planner home**: two doors, "Plan a lesson" and "Ready to teach". Lessons are lines with a date card (DEC 6), the class chip, then the title. Tabs: Coming up / By class / All lessons. The calendar is a button, not the default view. By class shows class cards (curriculum + level), then the lessons of that class. AS Level and A Level are separate everywhere.
- **Sharing**: a lesson can sit in several classes (class_group). "Share" adds it to other classes; "Make a copy" duplicates it; "Remove from class" is different from "Delete".
- **Classroom mode** (Present from Ready lesson or the planner): lesson content only, 40-minute timer (hideable). "Finish lesson" records `taught_on` (needs migration 07).
- **Teach vs Class Planner**: Teach is the ready-made library; Class Planner is the teacher's diary. Decks and bundles are one shared repository used by both.
- **Bundles** (Admin → Teacher resources → drop a .zip): one zip per topic, any mix of files. Each file gets a role from its name (slides, worksheet, exit ticket, answers, ...) which can be changed in the review table; the role sets the folder. Junk files are skipped and unsupported types are listed. A bundle's .pptx can become a presentable deck. Answer keys, guides and prep sheets are teachers-only. Needs migration 08; without it files save as plain files.
- **Teach tab** shows "Lesson bundles" cards (home and per topic); the planner bank has a "Bundles" kind whose row adds every file at once.
- **Run SQL in order**: 05 teacher_library, 06 classes_and_removals, 07 taught_lessons_incremental, 08 resource_bundles_incremental.
- **Not built yet**: school name/logo on printed worksheets and exit tickets (admin on/off switch). It needs worksheets written inside e-Lab, since a header cannot be added to an uploaded file.
