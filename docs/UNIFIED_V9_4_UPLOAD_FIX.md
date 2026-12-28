# e-Lab v9.4 — Teaching Decks ZIP MIME and pending Office previews

Based on v9.3. Scope: the two explicitly requested upload fixes. The existing syllabus destination mapping, folder paths, private storage policies, entitlement checks, download authorisation and all prior features remain unchanged.

## Fix 1 — upload MIME types

The ZIP extractor previously created untyped File objects. Supabase's installed SDK builds multipart uploads from the File/Blob itself, so the separate contentType option alone did not prevent an application/octet-stream part. ZIP files now receive the exact MIME type from the existing allowlist per extension (PDF, PPTX, DOCX, XLSX, PNG, JPG/JPEG, WEBP, TXT, CSV); source and preview uploads also normalise the actual Blob type. Direct folder uploads and private backup restores benefit from the same fix. File signature, permitted extension, size, path traversal and duplicate checks remain; original bytes and SHA-256 hashes are unchanged. INDEX .txt files are allowed as private administrative index files and require no preview.

## Fix 2 — Office originals without PDF

A valid DOCX, PPTX or XLSX can be saved in a draft without a PDF companion. The import review shows Preview pending after upload, and Manage imports distinguishes originals saved from previews pending. Folder rows visibly identify pending Office previews. A same-stem PDF imported alongside an Office file links its existing rendered preview. Otherwise, select Attach PDF preview later; no need to re-upload the saved Office original. Pending preview is not classified as a failed upload. A draft can be backed up with pending previews.

To keep teaching protected, the existing database publication rule is unchanged: teaching previews must be ready before a batch can be published. There is no automatic Office-to-PDF conversion added; this avoids loss of document formatting. The original still remains private. Index-only batches cannot be published as complete teaching decks.

## Deployment and retry

No new SQL, storage bucket changes or Edge Function deployment. The standard existing v9 migrations/functions must already be installed. Deploy the full source as before. If past failed ZIP attempts left an incomplete draft whose paths already exist, inspect Manage imports to identify the exact failed draft first. If all originals are still available locally and nothing in that draft needs preserving, discard only that failed draft and re-import. Never discard an existing published import or a useful draft just to clear a duplicate-path warning.

## Verification

- Actual installed Supabase Storage SDK used with a local intercepted HTTP fetch that enforces expected multipart part MIME types. All supported extensions, same-stem Office/PDF link, pending Office originals, attach PDF, private backup restoration, original checksum and invalid signature cases passed. PDF/image/text renderer replaced by a deterministic test fixture for that test; live PDF rendering is not tested there.
- Existing Lesson Library model/backup/schedule tests and React Teaching Decks workspace tests, including the actual ZIP review and pending-draft state, run locally.
- Existing resource folder tests, access-policy tests and production build.
- Live production Supabase configuration, upload and PDF rendering still require a smoke test after deployment. No live data was changed.

