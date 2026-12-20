# e-Lab Lesson Library — Batch 2: Class Planner

This cumulative source contains all Batch 1 changes, plus session scheduling and protected presentation of scheduled resources. Teach remains the instant classroom route. Class Planner is the scheduled route.

## Teacher workflow

1. Open **Class Planner → Schedule a session** (also available from the existing Plan a lesson menu or a selected calendar date).
2. Choose curriculum and subject; use the original folder tree, syllabus/topic list or search to locate the session.
3. Choose one of your own matching classes/sections from the dropdown and select the date. If you have not created a class for that curriculum, add it once using the small Class button. The default date is today (or the selected calendar day); the default duration is 40 minutes. The dialog keeps the most recent date/class while you schedule additional sessions.
4. Select **Assign session**. The class plan and its linked resource blocks are created in one server-side transaction. Repeating the same session/class/date assignment opens the existing plan rather than inserting another.
5. The plan appears in Coming up, By class, Folders and Calendar. **Teach** opens the scheduled classroom mode. **Edit** opens the existing editable lesson workspace, where dates, class labels, teaching order, duration, teacher notes, custom resources and copies continue to work. The original library materials stay unchanged.
6. You can check the linked session resources using Start lesson → Ready to teach. View answer keys, teacher guides and preparation resources privately from the teacher workspace/ready screen; they are excluded from the classroom projection. Shared material opens through the authenticated page endpoint. In the projector, Next/Back moves through the pages of the presentation and supporting resources. Original-file download authorisation remains in the Lesson Library.

The scheduler references the distinct source groups visible at the time of assignment (paired Office/PDF files count once). It sets the first classroom-facing item to the 40-minute starting duration and other resources to 0 until the teacher allocates time; these are editable. An administrator's later updates to the same file ID are resolved on opening; entirely new files added to a session do not silently change an already-planned lesson. If a source is unpublished, removed or becomes inaccessible, the existing plan stays visible but that protected resource is unavailable.

A scheduled plan is not a student assignment and does not grant students access to the Lesson Library. The existing student assignment functions are unchanged.

## Required staging deployment

Use the original v6 Supabase project schema, with the existing planner tables and teacher classes installed. Batch 1 must be installed first; follow [LESSON_LIBRARY_BATCH1.md](LESSON_LIBRARY_BATCH1.md) including its private buckets and the `lesson-library-page` Edge Function.

1. Make a verified database and Storage backup. Confirm the existing `class_plans`, `lesson_blocks`, `teacher_classes` tables and RLS policies are in place. Their setup files are `class_planner_full_incremental.sql` and `classes_and_removals_incremental.sql` (the latter depends on existing teaching decks). Do not run old migrations blindly.
2. Apply the new **`supabase/migrations/lesson_library_batch2_schedule.sql`**. It adds the existing-compatible `topic_codes` column only if absent and creates a narrowly granted scheduling RPC. No new scheduling table, no new Storage bucket, no change to legacy planner records or permissions. It uses caller privileges, an explicit active-teacher guard and own-class verification, RLS-filtered library metadata, exact scoped session identity, and an advisory transaction lock for retries.
3. Keep the Batch 1 protected page Edge Function deployed. Build with `npm ci && npm run build`, then deploy to staging. Verify all roles, dates, class sections, copy/reorder/reschedule, browser presentation, and revoked access with real staging accounts. Use an actual teaching bundle, not just the supplied fixtures.

A plan stores only a file reference (ID), role, title and folder metadata, not the original content, rendered image bytes or public/signed URL. Current access is checked when opening the plan and again when requesting each page. The scheduler never enables original downloads or changes premium entitlement. Teacher-only categories are excluded both by stored block flag and resolved source role, including if a teacher manually changes the stored flag. As in Batch 1, visible pixels can still be captured; this is not DRM.

## Tests

- `npm run test:lesson-library` runs import, backup and schedule model tests.
- `scripts/test-lesson-library-schedule-db.mjs` uses optional PGlite in a disposable local database, the actual migration twice, the existing planner migrations, representative published/draft/premium files and separate users. It checks atomic insert/rollback, retries, RLS isolation, companion grouping, teacher-only resources and content revocation.
- `scripts/verify-lesson-library-schedule.mjs` exercises the real browser UI using the test-only mock Supabase harness, including protected page requests and mobile layout. See script environment variables and Batch 1 docs for setup.
- Legacy planner, syllabus tree, classroom, Teach and disaster recovery regression tests remain in place. The prior full legacy suite progressed through existing modules but stops at an original molecule UI test that expects an external fixture at `/home/claude/s12/e-lab_NEW_QUESTIONS_DRAW_15_import.json`, not included in the user's source archive. This is an existing test-environment dependency, not proof of a product defect or complete regression success.

## Backups and limits

Scheduled plans and blocks are included in the existing planner disaster backup. The library originals, protected pages and corresponding IDs are in the separate per-import library archives from Batch 1. Keep/restore both, preserving IDs when restoring into an empty project, then publish approved library imports. No raw library assets are copied into the planner backup.

This release has not been deployed to production or tested against the user's live Supabase configuration. Native PowerPoint animations, transitions, presenter notes, advanced annotation and additional projector controls remain outside this batch. Batch 3 will extend the presenter. Platform-wide security hardening remains a separate batch.
