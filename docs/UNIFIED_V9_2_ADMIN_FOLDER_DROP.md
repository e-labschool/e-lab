# e-Lab v9.2 — Admin teaching session folders

Complete source based on v9.1. No live lesson, question, session, import, database schema, storage access policy, or existing original path is rewritten. No new SQL or Edge Function is needed if the v9 prerequisites are installed.

## Admin workflow

1. Open Admin Console → Teaching Decks → Session folders. The existing Teacher resources screen also has an Open session folders shortcut; standalone resources and their existing workflows are unchanged.
2. Select IB DP / Chemistry, then a Structure or Reactivity section and subtopic, e.g. S1.1. The browser uses the real original folder paths from the private lesson library. Where no folder exists, it offers the standard syllabus destination. If there are several legacy roots with the same code, select the actual root before uploading.
3. Drop the entire local "Matter and classification" folder, containing Session 1, Session 2 and their files, into the open S1.1 folder. The browser traverses directory entries recursively, including multiple batches of children. Alternatively, open an existing topic or a session folder and drop more files there. Folder/ZIP/file pickers remain available. Use Keep original hierarchy to browse the entire tree or import a full pre-organised syllabus folder tree.
4. The review shows the exact destination and all accepted paths. An existing same-name outer folder is merged rather than duplicated; already-complete matching paths remain intact. Mixed top-level ZIP and file drops, duplicate files, ambiguous or incompatible syllabus destinations, unsafe paths, excessive sizes and unsupported formats follow existing validation rules. No originals are overwritten.
5. Confirm Upload as draft. A newly imported folder appears in the current folder browser after refresh. Manage imports contains preview review, teacher-only settings, presentation order, tier, download authorisation, publication, backup and draft discard. Publish when ready to make the session available in Teach and Class Planner. Folder and session selection are remembered in the current browser tab.
6. New folder chooses a destination; it becomes persistent when a file is imported into it (there is no separate empty-folder database). Empty directory uploads cannot be stored with the existing path-based metadata.
7. Dragged folders require the browser directory-entry API (Chrome/Edge recommended for desktop). If a browser cannot expose a directory, use Upload folder or Upload ZIP. The browser cannot silently create an equivalent folder hierarchy from a flat list of unrelated files. Office previews remain subject to the prior PDF companion/attach-preview workflow; upload paired source/PDF together or use Attach PDF preview for the older draft.

## Verification

- npm run test:teaching-decks-workspace passed: actual React component with mock DB/storage; direct session drop, nested topic with multiple sessions, review with no writes, confirmed draft import, new folders immediately browsable, old routes, editable deck access, direct protected presentation link and identical Class Planner session.
- npm run test:lesson-library passed: import, signature, pairing, backup, permissions and scheduling.
- npm run test:resource-folders passed: all 24 resource-folder UI checks and model checks after making the test-only Node loader ignore CSS (as the existing teaching-decks harness does).
- npm run build passed (existing bundle-size/dynamic import warnings).
- Tests are local fixtures; real OS drag-and-drop, PDF rendering and deployment against production Supabase have not been verified in a live browser.

## Deploy

Use the full v9.2 source ZIP using the same hosting configuration and environment variables. All v9.1 assets and code, including badges, Learn tabs, numerical answers, teacher navigation and prior migrations, remain included. Follow the original v9 installation instructions only if those prerequisites were not already completed. No new migration.
