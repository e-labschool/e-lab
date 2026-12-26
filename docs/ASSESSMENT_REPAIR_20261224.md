# e-Lab Assessment Repair — staging release candidate, 24 December 2026
Base: elab-site-v8-final-batch7-check-image-fix.zip. The original source, database content and submitted attempts have not been overwritten. This release is not deployed.

## Inspection evidence
The Supabase read-only export confirms that the latest 24-question attempt has a valid pinned question and key for every item. One answered multipart item (three parts) and 23 unanswered questions all have null correctness. The old submit RPC only implemented MCQ/numeric on nonblank answers; it never evaluated the multipart answer, and it skipped blank answers. A separate front-end issue was found: the current/last question was saved on navigation, not reliably at submission. The replacement saves the final answer map and marks it atomically.
The bank has 1,908 published questions. S1.1 has 70, all published SL/HL, all versioned, 18 Easy + 42 Medium + 10 Hard. The old catalogue used an unpaginated select. Neither the Balanced selector nor recent-attempt logic has a hard quota. An API row cap is the likely explanation for 24, but the live REST limit was not established by the audit. The new loader pages in unique-ID order using exact count and actual returned page size. The existing 40-question per-challenge cap is retained; 70 eligible / up to 40 selectable should display.
The audit found 19 bank rows containing lettered stems without structured parts, zero manual rows, and one current question plus one version snapshot containing private fields in public parts. The new sanitized catalogue, snapshot projection, and restrictive policies prevent the known structural leak; the originals are retained. This is not proof that no free-text prompt, media or unrecognized field has answer information.

## Install order (staging first)
Make a database backup, record the current frontend deployment, and apply the following complete files in order in Supabase SQL Editor (paste the whole file; don't run highlighted fragments):
1. supabase/migrations/20261224_01_assessment_marking.sql — shared marker, protected question projections, direct-write guards, atomic submit, secure review.
2. supabase/migrations/20261224_02_assessment_review.sql — persistent self marks, teacher/admin moderation and recalculated totals.
3. supabase/migrations/20261224_03_learn_assessment.sql — manual multipart columns, upgraded Learn read/save/mark RPCs, persisted attempts, moderation.
4. supabase/migrations/20261224_04_question_bank.sql — admin-only derived missing-parts view and stateless Try as Student RPC.
5. Run supabase/tests/20261224_assessment_regression.sql after all four scripts; it is transactional and does not write application records. It uses the real EL-S1-1-029 key inside the database and only reports pass or failure.
6. Build frontend with npm ci and npm run build on staging, then deploy the staging build. The new frontend requires the new SQL; do not deploy it against the old database. Existing protected-media function settings are unchanged. Verify the image hotfix in the same staging environment.
7. Complete manual tests below before production. Apply the reviewed migrations in the same order to production, then deploy the verified frontend promptly. Do not rerun older incremental SQL scripts that replace these RPCs.

## Section-by-section changes
### 1 — marking
- SQL 01 + 03: deterministic server-side shared engine, per-item details (marks, maximum, method, blank flag, and awarded criterion IDs), existing score/correctness rollups. The atomic wrapper calls the original submit RPC. MCQ option identity, numeric default 1% relative tolerance or explicit tolerance and 1e-12 absolute floor (explicit absoluteTolerance may override), scientific notation, required unit match. A unit already displayed beside the numeric field is implicit; no automatic unit conversions. Ordinary names ignore case/spacing/common punctuation; chemical formulas preserve case, charge and state. Longer explanations and drawings/graphs go to self-check; no AI. Malformed/ambiguous legacy scalar keys for multipart questions go to human review; blanks get zero.
- Files: src/lib/challengeService.js, canonicalQuestions.js, learnContentService.js, src/pages/student/solve/ChallengeSession.jsx, src/components/learn/CheckYourUnderstanding.jsx, src/components/answer/NumericAnswer.jsx.
- Classroom: submit_classroom_work is the separate teacher-scored assignment/submission path, not a question-key assessment. Unchanged.
- Test: known four-part 4/4 and 2/4 on staging; MCQ, numeric notation/tolerance/units, chemistry/text and blanks; submit directly from last question and on timeout.

### 2 — Review Answers and Progress
- SQL 02 + 03: weighted ticks stored in Supabase; totals recalculated; teacher/admin confirm/change a self-mark within max, teachers restricted to their own class. Learn self marks persisted separately, Learn moderation available. Challenge and lesson check marks broken out by method. Learning completion and classroom marks remain distinct; Learn checks shown separately rather than mixed into estimated IB grade.
- Files: src/pages/student/solve/ChallengeReport.jsx, src/components/answer/AssessmentReview.jsx, AssessmentReviewQueue.jsx, src/lib/assessmentReview.js, progressAnalytics.js, predictionEngine.js, src/pages/student/StudentProgressPage.jsx, src/pages/teacher/TeacherClasses.jsx, src/pages/admin/questions/AdminQuestionBank.jsx, src/components/learn/CheckYourUnderstanding.jsx.
- Test: readable weighted criteria, multipart responses, blank label, checkbox save, full reload, teacher via Classes → Marks → Assessment moderation; admin via Question Bank moderation. Ensure unrelated teacher denied. Teacher change reflected on report reload and Progress refresh. Older attempts display original marks, not retroactive scores. Prior browser-only self-mark ticks intentionally not imported because unverified.

### 3 — separate answer boxes
- SQL 03 adds manual parts and marks; admin RPC preserves images and stores answers/markscheme separately. Existing canonical renderer unchanged. No mass conversion.
- Files: src/components/answer/MultipartEditor.jsx, src/pages/admin/questions/QuestionEditor.jsx, src/pages/admin/learn/LessonEditor.jsx, src/lib/learnContentService.js, learnCheckQuestion.js.
- Test: create/edit three-part manual question incl image, reorder, marks, types, alternatives, weighted criteria. Total/key mismatch warnings; manual invalid parts blocked. Admin bank warns before a legacy mismatch; no automatic rewrite. Advanced JSON remains.

### 4 — question availability
- SQL 01 safe views. Files: src/lib/pagedQuestionCatalog.js, canonicalQuestions.js, challengeService.js, src/pages/student/solve/ChallengeBuilder.jsx, src/pages/teacher/qbuilder/lib/supabaseQuestions.js, paperService.js. A capped mock with 1,908 rows and 37-row max per response returned all 1,908 and all 70 S1.1.
- Test: Balanced HL S1.1 26 and 40, no duplicate IDs. Try SL and multiple topics. Count may change.

### 5 — admin search and Try as Student
- SQL 04. Files: src/lib/questionBankService.js, src/pages/admin/questions/AdminQuestionBank.jsx, StudentQuestionPreviewModal.jsx. Full EL ID exact match; scalar literal phrase filter avoids OR grammar; stable updated_at + ID sort; stale request cancellation. Missing-parts flag derived, never mass repairs. Try as Student stateless admin RPC, no progress writes.
- Test: EL-S1-1-029 yields one, search (b) matches actual literal phrase, browse pages, missing-parts filter; admin test answer and verify student progress counts unchanged.

### 6 — dash
- src/pages/student/solve/ChallengeBuilder.jsx: real em dash. Test selected-topic label.

## Validation status
Local dependency-free tests actually executed and passed: test-assessment-repair.mjs (report format, weighted evidence, historical marks, manual parts, paginated mock, admin/security wiring), test-learn-check-media.mjs (existing image behavior, updated mock RPC and added multipart), test-mark-points.mjs (4), test-answer-parse.mjs (17), test-answer-spec.mjs (7), test-badges.mjs (16), test-final-release.mjs (Learn service regression and 18 palette contrasts). Node syntax on changed JS/MJS, relative imports, ZIP integrity.
Not executed here: PostgreSQL migration compilation/execution, actual EL-S1-1-029 grading, live role/network response test, actual persisted self marks/teacher overrides, full Vite build or responsive browser test. npm ci --offline failed because zustand was not cached. A live staging Supabase and dependency installation are necessary. Treat this as a candidate, not production-ready. Do not run SQL 01-04 without staging validation and backup.

## Security/UAT checklist
- Signed-out access to views, marker/review RPCs denied; student cannot read secrets. Known private public-part keys removed from public projections.
- In-progress: direct grade/status/pin changes fail; get_review_content returns empty; no pre-submission network response contains keys/markscheme. Check actual HTTP responses. Completed earlier attempt may show its own review; expected.
- Student A cannot view/mark Student B's attempt. Unrelated teacher denied; own class teacher marks within max. Reopen student report to verify. Teacher changes reflected on reload/focus, not instant cross-device push.
- Assess and Learn: link/upload image in light/dark/mobile; answer layouts and grading labels. Build and test Teach/Class Planner/Simulations routes.
- Use full database backup: old app disaster-restore subsystem not comprehensively upgraded for new Learn attempts/marking fields. Export now includes manual markscheme; test full database backup/restore independently before relying on app export.
- Old unpinned in-progress challenges cannot be safely newly marked; old submitted attempts remain readable where pinned content exists. No historical question/lesson/attempt regraded or deleted.
