# e-Lab v9.3 — linked teaching materials

Complete source based on v9.2, preserving all prior functionality, content source assets and existing SQL/Edge Functions. No data migration, duplicate upload or new database table.

## Teacher workflow

- Teach / Teaching Decks: original topic/session folder structure. Open a whole deck or a single presentation, or schedule the same session using Class Planner.
- Resources → Teaching materials (default): automatically lists published teaching session files accessible to the signed-in teacher, organised by Worksheets, Exit tickets, Presentations, Teacher notes & guides, Practicals, Assessments & markschemes, TOK activities and Other teaching files. Use curriculum/subject, syllabus/topic-wise filter, IB SL/HL, search and category. SL & HL files appear in both level selections; untagged files appear in All levels.
- Paired Office/PDF files are one logical result. View uses the existing protected single-file presenter; closing it restores the teacher's resource filters in the current browser tab.
- Resources → Reference materials: existing standalone teacher/both resources, folders and legacy deep links. Intended for guides, data booklets, reports and other reference documents. Existing standalone teaching files are retained; no automatic reclassification or deletion.

## Admin workflow

Upload topic/session folders ONLY once in Teaching Decks, review and publish. Recognised file roles/prefixes (PPT, WS, ET, NOTES, TG, ANS, LAB, PREP, TOK, QZ, TST) determine the category. Common plain filenames are also recognised for display; unknown types remain in Other teaching files. Review the actual file role and privacy setting when importing, especially answer keys/markschemes and teacher-only notes: category inference does not change permissions. Continue using private preview PDF companions for Office sources when necessary. Standalone reference upload remains in Teacher resources. Existing files and import records are unchanged.

## Security and deployment

The catalogue is derived in memory exclusively from the existing lesson_library_files RLS-filtered query. It does not expose unpublished imports, inaccessible premium materials or administrative index files, assuming the existing RLS is installed. No new public URLs or storage policies. View uses the same lesson-library-page Edge Function. Original download buttons require both the existing administrator per-file flag and the server's resource_downloads_enabled() check. The storage policy still enforces this when downloading; a missing/failed RPC hides the buttons in the linked catalogue. The existing free/premium tier is inherited per import. The reference library retains its own existing access policies. No new SQL is required if the v9 prerequisites are installed; if the original installation was not completed, follow its existing instructions first.

## Checks

- Teaching Decks workspace: actual React/mock DB checks for previous import, instant teach, planner scheduling, category/topic filters, existing file IDs, saved browsing position and authorisation gates.
- Linked projection: paired formats, separate curriculum scopes, categories, teacher-only metadata, filters, no mutation.
- Reference resource folder model and UI, including legacy folder fallback.
- Lesson Library model, backup and scheduling; access-policy suite; production Vite build.
- These are local tests with fixtures; the live deployment, production teacher entitlement and actual mobile/dark-mode layouts still need a smoke check after deployment. Existing build warnings about large chunks and dynamic imports remain.

Deploy the full source using the same hosting settings and environment variables as v9.2.
