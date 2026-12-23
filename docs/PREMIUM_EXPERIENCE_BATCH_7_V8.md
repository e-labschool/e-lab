# e-Lab v8 — cumulative final correction (23 December 2026)

## Release baseline
This release was created from the user's uploaded `elab-site-v8.zip`, not from an earlier v6 release. The remaining Batch 7 files were reconciled against the last common Batches 5–6 source; no conflicting Claude v8 changes were overwritten. The Progress theme overview, Honours strip, medals/badges and existing v8 Redox/Displacement and teacher picker updates remain. All 2,408 files from the v8 source archive are retained. Original assets and existing migration files are unchanged.

## Final corrections
- Dedicated white-text action fills in both themes and embedded simulation surfaces; consistent contrast across selected portal forms, legacy class views, Learn and simulation controls.
- Session-state snapshots tied to their storage key, safe fallback for invalid stored data, and protection from late callbacks writing into a different scope.
- Auth context discards profile responses for a previous signed-in identity, preserves same-user token refresh, and schedules profile retrieval outside the auth callback. This is UI isolation; database RLS remains the actual security boundary.
- Learn CMS: errors shown separately from empty content; retry support; guard duplicate saves, publishes, deletes and reorder requests; reject zero-row changes instead of reporting success; reload genuine saved state after partial reorder failure; preserve hierarchy/return route and saved form baseline. Reordering still uses separate DB writes, not a transactional RPC.
- Cleaner touch drag listener lifecycle and keyboard-compatible controls.
- Existing protected-media CORS fix preserved: allowed OPTIONS receives 200, allowed POST success/error responses share the exact origin/header policy, and every POST requires independent verified authentication and object authorization.

## Supabase — what to do first
1. Back up the project, including database schema, functions, policies and Storage.
2. Run `supabase/audits/elab_supabase_readiness_check.sql` in SQL Editor. It is read-only and tests object presence, relevant policy/grant flags, media bucket privacy and index-trigger presence. It doesn't test the deployed Edge Function or establish full security. Review all MISSING/REVIEW results; do not install or rerun old migrations blindly.
3. If the media preparation migration is already correctly installed, no additional SQL is required for this release, the v8 computed badges or the CORS correction. If missing, review the prerequisite security migration and existing production schema, then follow `SECURITY_BATCH5_PRIVATE_MEDIA.md`. If buckets are still public, they are NOT yet protected against public URL access; stage/test authorized delivery and preflight before private cutover.
4. Deploy the existing fixed function at `supabase/functions/protected-media/index.ts` to the same Supabase project. Instructions: `PROTECTED_MEDIA_CORS_HOTFIX.md`. The config disables built-in JWT verification **only for this function**, so OPTIONS can reach the handler; actual POST is still authenticated and authorized inside it. Do not reuse this override on unrelated functions. Keep the storage buckets private; do not bypass the function with public URLs.
5. Confirm live OPTIONS (200 with exact CORS headers), unauthenticated POST (401), unauthorized image (403), and authorized student/teacher/admin media (200); test new admin uploads and rich-text images and a complete lesson. Check real Edge logs if it fails. Never share secrets.
6. Deploy the new frontend (existing build/release procedure, preserving Vercel environment variables), then smoke-test sign-in, Learn, simulations, both role portals, dark/light mode, progress and CMS. Keep the original v8 ZIP as rollback source.

## Validation and limits
- Independent comparison of v8 source: no missing original files, and original v8 Progress modules preserved.
- Babel syntax parse of 1,798 JS/JSX/TS/MJS files: no errors before final documentation and test additions. Final parse repeated before packaging.
- All 74 executable existing Node test scripts passed; 72 could not run because required locally installed dependencies were unavailable. No failure among the executable scripts. Claude's new badge tests passed all 16 checks. The actual Edge handler passed mock Auth/Storage tests (preflight, authentication, origin rejection, authorization-before-fetch, rate and MIME checks); this is not a live Supabase test.
- Added dependency-free `node scripts/test-final-release.mjs`: actual Learn data service with an in-memory test DB (SL/HL ordering, denied/no-row cases, draft and deletion) and white-text contrast of all 18 declared action-colour values. Minimum ratio ~5.35:1. These are not browser or live RLS tests.
- Offline npm installation could not obtain uncached dependencies; production Vite build, React/browser integration and live deployment verification remain outstanding. Run `npm ci`, `npm run build`, `npm test` and the relevant browser/Edge test suites in a connected environment before publishing. No claims of successful live deployment, complete visual QA, or complete site security.
- No new mandatory database SQL in Batch 7. The new audit SQL only observes the existing schema and does not change anything. The existing private media migration remains a prerequisite if not installed.
- Authorized content rendered in a browser is inherently capturable. Protection does not promise impossible anti-download/anti-screenshot guarantees.
