# V8 Final Batch 7 – manual Check Your Understanding image hotfix

This is a focused patch based on the existing final Batch 7 ZIP. All Progress
colours, 30 badges/honours, classroom and simulation content remain intact.

## Changes
- The raw manual rows used in Admin Preview and the nested student RPC question
  use the same question mapping. Image stimulus (including JSON-encoded data)
  is retained; an optional empty stimulus still renders no image.
- The saved Admin image contract stays {type: "image", src, alt, caption}.
  Reopening a legacy JSON-encoded stimulus restores its image fields.
- The current SL/HL-aware get_learn_check_items SQL already returns the image
  inside question_content.stimulus. If an older RPC omits it or returns null,
  the client reads only id and stimulus for the manual IDs it received from
  that RPC on the same page, using the existing authenticated RLS. It never
  reads answer-secret tables. A denied metadata read does not bypass policy.
- Managed question images use the existing protected-media fetch, temporary
  blob URL, lightbox and loading/error/retry UI. No public Storage fallback.
- The protected-media handler and JWT configuration from the prior CORS
  hotfix are unchanged. The handler returns 200 plus CORS headers on valid
  OPTIONS and those same headers on trusted-origin POST responses. POST still
  independently authenticates and authorizes each object.

## Deployment
1. Deploy this ZIP through the existing frontend workflow.
2. Do not repeat earlier SQL migrations or change private bucket settings.
   The previous security migrations and historical approvals must remain.
3. If protected-media OPTIONS and POST are already returning 200 in the live
   site, no Edge redeployment is needed. If preflight fails, follow
   PROTECTED_MEDIA_CORS_HOTFIX.md to deploy the existing handler in the same
   Supabase project; only this function has gateway verify_jwt=false, because
   the handler performs its own POST JWT and object-permission checks.
4. Hard-refresh the deployed site and test an existing linked image plus an
   existing uploaded image in a manual question, both in Admin Preview as
   Student and in a regular student account. Test a new MCQ and short answer
   with caption/alt text, then submit answers and check progress.
5. Inspect Network: an uploaded image should use protected-media (200 OPTIONS
   if not cached, 200 POST), not the public object URL. A broken external URL
   can still fail due to the external host; use a supported uploaded image
   rather than exposing a private bucket.

## SQL: only if the live student view still omits an image
Run this read-only inspection, not a migration:
```sql
SELECT pg_get_functiondef('public.get_learn_check_items(uuid)'::regprocedure);
```
The manual branch should include m.stimulus in question_content, and the
function should use can_access_learn_check_for_current_user for authorization
and retain canonical SL/HL checks. If the live version differs and the
metadata read is blocked, review the actual definition before replacing it.
Never rerun older image migrations blindly; they may replace access checks.
No SQL write is included in this hotfix.

## Verification
Run npm run test:learn-check-media, npm run test:private-media, and npm run
test:badges after npm ci. The dependency-free service test exercises raw
preview, native and JSON-encoded stimulus, create/edit, legacy RPC recovery,
scoped metadata reads, denial handling and marking. The existing Edge mock
test verifies the actual handler, including CORS and fail-closed auth. The
expanded jsdom test covers actual Check UI and retry behavior when dependencies
are installed. Live Supabase/frontend deployment still requires operator
verification.
