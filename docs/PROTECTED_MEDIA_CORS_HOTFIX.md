# Protected Learn media — production CORS hotfix

## What changed
The existing authenticated media route now answers a permitted browser OPTIONS
request with HTTP 200 and these headers:
- Access-Control-Allow-Origin: https://e-lab.school (or the exact trusted requesting origin)
- Access-Control-Allow-Headers: authorization, apikey, content-type, x-client-info
- Access-Control-Allow-Methods: POST, OPTIONS
- Vary: Origin

POST success and error responses use the same CORS headers for trusted
origins, with private/no-store. Other origins are rejected. The gateway
JWT setting is disabled for **protected-media alone**, because preflight
does not have a bearer token. The handler still verifies every actual POST
with Supabase Auth, and authorizes the requested object via
`elab_media_request` before the service role fetches it.
Never make learn-media or question-media publicly readable. The frontend
does not fall back to a public URL; such a fallback would defeat the
original protection or fail for private buckets.

A 204 is also a valid CORS preflight response; the actual cause of the
previous production failure cannot be confirmed from source alone. The
deployed function must exist, receive OPTIONS, and emit the headers.

## Deploy only this Edge Function
The source file is `supabase/functions/protected-media/index.ts` and the
function-specific configuration is `supabase/config.toml`.

In a terminal in the extracted e-lab directory, using the Supabase CLI:
```sh
supabase login
supabase functions deploy protected-media --project-ref YOUR_PROJECT_REF --no-verify-jwt --use-api
```
Replace YOUR_PROJECT_REF with the existing project's ref (not a key).
Use the authenticated account that owns the e-Lab Supabase project.
Alternatively deploy/update protected-media in the dashboard Edge Functions
editor with the contents of index.ts, and disable the legacy gateway
JWT verification setting for **that function only**. Confirm the setting
and deployed revision after saving. Do not disable auth or RLS globally.

Required standard Edge secrets: SUPABASE_URL, SUPABASE_ANON_KEY,
SUPABASE_SERVICE_ROLE_KEY (server only, normally provided by Supabase).
The optional ELAB_MEDIA_ALLOWED_ORIGINS must include the real production
origin if it is set. Defaults:
`https://e-lab.school,https://www.e-lab.school`
Include a trusted staging origin explicitly only if you use one. No '*'.
Never paste service-role secrets into frontend code or chat.

## Confirm before publishing the frontend
```sh
curl -i -X OPTIONS "https://YOUR_PROJECT_REF.supabase.co/functions/v1/protected-media" \
  -H "Origin: https://e-lab.school" \
  -H "Access-Control-Request-Method: POST" \
  -H "Access-Control-Request-Headers: authorization,apikey,content-type,x-client-info"
```
Expect 200 and the three exact CORS headers above. Then check that a POST
with no bearer token cannot read media:
```sh
curl -i -X POST "https://YOUR_PROJECT_REF.supabase.co/functions/v1/protected-media" \
  -H "Origin: https://e-lab.school" -H "Content-Type: application/json" \
  --data '{"bucket":"learn-media","name":"probe.png"}'
```
The function should respond with 401 and CORS. A request from an
untrusted origin should not receive an Access-Control-Allow-Origin header.
Check a real previously blank image after logging in to the student portal,
and upload/preview an image as admin. Test both standalone and wrapped
rich-text images. Verify an unauthorized user cannot read the same media.
In Developer Tools > Network, examine OPTIONS and POST separately.

No new SQL is needed if the existing private-media migration was already
installed. If the previous migration was never applied, check
docs/SECURITY_BATCH5_PRIVATE_MEDIA.md and the existing
supabase/migrations/private_media_batch5.sql after backup; don't run a reset or
blindly repeat old SQL. The classroom workspace also retains its earlier
migration prerequisites.

Diagnostics: 401 = expired/missing auth; 403 = not authorized or origin
not allowed; 404 = deployment/object missing; 415 = unsupported/oversize
file; 429 = rate limit; 503 = permission RPC or server service unavailable.
If the web browser reports a CORS error, check the function's deployment,
origin secret, gateway setting, logs and preflight response first.

This change reduces direct unauthorized access. It cannot make displayed
browser content impossible to capture or prevent screenshots. Do not
promise perfect DRM.

For the v8 cumulative release, first run the read-only
`supabase/audits/elab_supabase_readiness_check.sql` in SQL Editor to identify
missing prerequisites without changing any live configuration. This check
cannot establish Edge deployment state; use the OPTIONS/POST tests above.
