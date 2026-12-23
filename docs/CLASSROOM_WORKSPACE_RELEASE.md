# Classroom Workspace — Batch 2 (resource references)

This supersedes Batch 1's optional file-upload workflow. The full site is based on the previous cumulative classroom release, retaining its responsive simulations, teacher/student navigation, classes, planners, Lesson Library, original content and existing assessment data.

## Teacher
- Classes → class → Tasks → Assign task. Choose Worksheet / e-Lab resource, Learn lesson, Simulation, or Practice questions.
- Search by title, resource type, topic or level. Selecting a specific published worksheet/resource, published Learn lesson or live simulation fills the title automatically; the teacher can edit it.
- Worksheet/resource selector only returns unlocked, published, student-facing catalogue entries with an administrator-authorized original file release (global download permission must also be on), or a published external HTTP(S) resource link. It exposes no file paths/URLs. Teacher-only Lesson Library materials and unreleased originals are never automatically exposed to students.
- Resource selections are stored as a stable internal URL with the original resource UUID. Two classes can refer to the same resource without copying the binary. Student access is checked again by the normal viewer, including audience, level, folder tier, entitlement, lock and administrator download restrictions.
- Practice opens the existing challenge builder rather than an immutable teacher-selected question set. Include the topic, level and question count in instructions. Automatic challenge-to-gradebook synchronization is not included.
- Choose Mark as complete or Written response, optional due date/time, optional maximum mark, write instructions, publish or save draft.
- Existing class overview, roster, join codes, review/return for revision, marks, question comments, edit/delete guards and gradebook remain available.

## Student
- Classes → To do → Open task. Open learning activity in a separate tab to keep the assignment/response visible.
- A worksheet opens a single exact resource in the existing Student Resources browser. The original resource permissions continue to apply; removed/withdrawn or inaccessible resources show an unavailable/locked state. No new download permission is granted.
- Mark complete or enter text and submit. Completion is self-reported, not proof of Learn progress. Teacher feedback, marks and revision requests are visible in the same class workspace. Independent Learn/Practice progress remains separate.
- Existing file attachments, marks and submissions remain in authorized history. A legacy file-only task needs a replacement task to collect new work; legacy text-or-file tasks accept text only. No new uploads, no student PDF re-upload or ink annotation.

## Install — staging first
1. Back up the database and private Storage bytes. The Admin portable Disaster Recovery export does not yet include full classroom submissions, grades and storage; verify a separate backup/restore before collecting production records.
2. Confirm the existing classes_and_removals_incremental.sql, classroom_join_assignments_incremental.sql, Learn CMS, resources migrations and security_batch4.sql are already installed. Install only missing prerequisites in documented order.
3. In Supabase SQL Editor run the single **classroom_native_assignments_install.sql** supplied with the release (also under docs/platform-sql). It contains Batch 1 plus the new incremental restrictions in one transaction, safe to rerun on the Batch 1 schema. Alternatively, if Batch 1 is already installed, run only supabase/migrations/classroom_native_assignments_incremental.sql. Do not run both installation alternatives. The final output should have four true values (upload guard, assignment guard, submission guard, authenticated catalogue RPC) and anonymous_catalogue_rpc = false. Stop on errors.
4. Deploy the full ZIP using the existing build settings. Do not deploy the new frontend before the SQL restrictions are installed. No credential or environment configuration is changed.
5. Test with separate teacher/student/non-member accounts in staging as below.

## Security and regression checklist
- Teacher A creates a class, shares join code, publishes student-facing worksheet and lesson; teacher B and non-member student cannot read class tasks/submissions. Teacher-only, unpublished, locked and unreleased original resources are not assignable. Verify resources that become unavailable after assignment fail closed. Premium and level restrictions must be honored in the student viewer.
- Assign one worksheet to two classes: check that both link paths reference the same UUID, and storage.objects count for classroom-files does not increase. Try direct INSERT or UPDATE in classroom-files from an older authenticated frontend; denied. Attempt an attachment path, file or text_or_file mode on a new assignment; rejected. Call submit_classroom_work with p_file/p_name (including an old staged object); rejected. Anon cannot execute the catalogue RPC, and student gets no catalogue metadata from it.
- Publish a draft, submit text, return for revision, resubmit, release marks with comments. Check that prior submissions and teacher-only file history remain accessible only to permitted accounts. Try direct submission INSERT/UPDATE, another student's assignment, changing the target or marking scale after work, and >max mark; denied.
- Student marks are independent of Learn progress. Check Learn, simulations, Class Planner, Teacher Deck, resources, and admin workflows unchanged.
- Mobile, light/dark and keyboard testing in deployed staging required. Full dependencies were not available in the current coding environment, so the Vite build and jsdom integration suite were not executed here. Local source syntax parsing, native rules and mock service tests passed. No production Supabase operation was performed.
- Authorized original bytes delivered to a browser can be saved/captured; assignment links do not create DRM. No upload/scanning pipeline or automated grading is added. File uploads remain a future feature requiring a deliberate storage, quota and retention decision.

## Local verification
- node scripts/test-classroom-native-assignments.mjs — pure rules, static migration contract and mocked service (passed)
- node scripts/test-classroom-rules.mjs — 6 checks (passed)
- npm run test:classroom-workspace — updated integration suite (run after dependencies installed)
- npm run build; node scripts/check-build-security.mjs — run after dependencies installed
