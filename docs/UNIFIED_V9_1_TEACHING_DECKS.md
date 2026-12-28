# e-Lab v9.1 — Teaching Decks and permanent Learn modes

Based on the complete v9 unified teaching/learning source, not a partial replacement. No lessons, questions, attempts, account data, resources, existing file paths, or published/draft status are changed by this release. All original v9 files are retained.

## Deployment
1. If v9 has been deployed and its 07/08/09 SQL steps and audio Edge Function are installed, build and redeploy this full source ZIP using the same environment variables and hosting configuration. No new SQL or Edge Function is needed.
2. If the v9 installation was not completed, follow the original `docs/UNIFIED_LEARNING_AND_TEACHING_20261228.md` and its prerequisite checks first. Do not rerun older migration steps unnecessarily.
3. Keep the earlier backup and deployment available for rollback. Do not upload a whole project source ZIP into the Teaching Decks uploader.

## Teacher workflow
- Teach opens Teaching Decks directly, not the editable-deck interface. Existing teacher-created editable decks are still available via the secondary "My editable decks" button.
- Syllabus-wise: six unit buttons -> subtopic -> expandable original topic folders, then sessions. Topic-wise reuses the identical session records under the 11 legacy-style topics; Folders keeps every existing/unmapped path accessible. Search works across the scope. Open folders and session state in Teach are restored after presenting.
- Session actions: Teach now (all classroom-visible previewable files in administrator order), PPT only (first available classroom presentation), Schedule (same session, directly select class/date). Expand a session for individual resources and authorised download controls.
- Class Planner calendar/list views and shared session browser remain intact. There is no copy of the files and no new PowerPoint editor.
- Presenter keeps temporary selection/reordering, protected previews and teacher-only exclusions. Older sessions without an explicit session_path use their original folder path.

## Administrator workflow
Admin > Teaching Decks > Session folders. Select curriculum and subject. For IB DP Chemistry, select Structure/Reactivity unit and syllabus subtopic before uploading a partial package, or choose Keep original hierarchy for a complete hierarchy. An optional additional folder path can place individual files or incomplete folder trees into a topic/session folder. Existing unambiguous subtopic roots are reused. Incoming already-coded trees are not double-prefixed or renamed. Mismatched syllabus folders, duplicate paths, ambiguous roots and traversal are rejected. Review exact resulting paths before uploading as draft.

After upload, attach same-name PDF previews where required, review files, use the existing mapping/order/privacy controls and publish. Teacher guides, answer keys and preparation resources are excluded from classroom presentation; notes default to teacher-only; review and set the appropriate privacy for any generically named file whose type is not recognised. Download remains off unless authorised by an administrator. The legacy editable deck and standalone resource systems are retained.

## Learning modes
Read, Listen, Watch, Explore, Practise are always displayed on every actual lesson, in consistent order and compact responsive styling, including admin Preview as Student. Unpublished media produces a Coming soon state; load errors are distinct and retryable. Existing reading content, checks, media, simulations and scores remain intact. The special Learn welcome landing is not itself a lesson. The audio catalogue and private access model are unchanged.

## Local verification
- Production Vite build completed (existing chunk-size/dynamic-import warnings).
- Lesson Library import, safety, backup and scheduling model tests passed.
- Scoped upload tests: six units, existing path reuse, intact incoming tree, mismatch/duplicate/traversal and ambiguous-root rejection.
- Real React with test-only Supabase harness: admin syllabus destination selection, ZIP/folder controls, old admin URL compatibility, topic mapping, expand/collapse, instant whole and PPT-only links, restored browse position, direct schedule dialog, class/date, no duplicate copy.
- Learning mode integration (published/no media, retained checks, level filtering, related practice, videos and simulations) passed; admin editor 30 tests, manual question image tests, 16 badge checks and numeric range/unit tests passed.
- v9 source comparison: all 2,451 original files retained (selected source/test/documentation changes only; no migration or Edge Function changes).

These tests use local fixtures, not the production Supabase instance. Light/dark layouts use existing theme tokens and responsive controls; live visual/device checks and real PPT/PDF presentation must be verified on staging. PPT preview still requires the protected PDF representation (PowerPoint-native animations are not reproduced). No promise of impossible absolute prevention of screenshots or capturing content a user is authorised to see.
