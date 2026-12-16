# Teach tab, print header, related simulations, classroom backup, Draw a structure

## SQL to run (once, safe to re-run)
`supabase/migrations/print_header_related_sims_incremental.sql` adds `custom_print_header` and `bundle_related_sims` to `platform_settings` and exposes them through `platform_settings_public`. Without it everything still works; the switch is simply off and no related simulations show.

## Teach tab
- Curriculum switch (IB DP / AS & A Level, with AS / A / both) uses the SAME remembered choice as Class Planner and Resources (`planner:curriculum`). Until a teacher picks one, their profile curriculum is the default (`useTeacherCurriculum`).
- Browse **By syllabus** (unit > topic, the guide's order) or **By topic** (one A-Z list with search).
- IGCSE (0620): no syllabus data yet, so the tab shows a note; it appears in the switch when the syllabus is added to `lib/planner/syllabus.js`.

## School name on printouts (Admin > Settings > Resources)
When on, a teacher with a school name on their profile gets it added in front of the header title line of printable .docx files (worksheets, exit tickets, lab sheets) when they press Open on a bundle card. Done in the browser (`lib/printHeader.js`); the stored file is never changed. Off = e-Lab logo only.

## Related simulations (Admin > Teacher resources > Related simulations)
Tick live simulations per bundle; saved to `platform_settings.bundle_related_sims`; shown as chips on the bundle card in Teach.

## Classroom tables in the disaster backup
`class_members`, `class_assignments`, `assignment_progress` are now exported (tier `not_deployed_if_missing`, like their parent `teacher_classes`). Like `teacher_classes`, the restore RPC does not re-create them yet; students rejoin with the class code if ever needed.

## Draw a structure answer box
- Admin > Question editor > Student answer box > "Draw a structure" (or `visualData: {type:"answer-only", answerSpec:{type:"draw", draw:{hint}}}` in an import file).
- Students place atoms, drag bonds, click a bond for double/triple; carbon is a bare vertex, hydrogens are implied, live formula and valence warnings. Answer stored as `{atoms, bonds, note}`.
- Model answer: put `structure: {atoms, bonds}` inside `correctAnswerData` (never sent to students before they submit). After submission the report shows both drawings, the formulas, and whether they are the same molecule (`sameMolecule`: ignores layout, treats drawn and implied hydrogens alike). Marking stays self-mark against the mark scheme.
- Sample: `e-lab_NEW_QUESTIONS_DRAW_15_import.json` (S3.2, IDs EL-S3-2-801 to 815).
- Tests: `npm run test:molecule`, `test:print-header`, `test:teach-tab`.
