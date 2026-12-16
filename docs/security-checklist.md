# Build a Fit security checklist

Reviewed 15 December 2026. Checked items describe local evidence. Open items need production verification. No deployment was made during this review.

## Verified locally

- [x] **1. API keys** — Browser code uses a publishable Supabase key. The waitlist service key stays in the function environment.
- [x] **3. Admin routes** — No studio admin route found. Waitlist management uses the Supabase dashboard.
- [x] **5. User access** — Isolated PostgreSQL tests verified two users cannot see or change each other's records in the tested operations. Deletion required a recent session and removed only the caller.
- [x] **6. Forms** — Reviewed account, closet and waitlist inputs. Signup normalizes the email, discards extra fields, validates content type and caps the stream at 2 KiB. Shopping URLs exclude credentials and active schemes.
- [x] **7. XSS review** — Account identity and saved labels use textContent. Imported product metadata is parsed in a detached template. Generated SVG uses pixel colours and numeric paths. Stored vector registration now requires an SVG blob and a supported fit. The new script policy blocks inline JavaScript.
- [x] **8. Rate limiting** — Shared database quotas allow five accepted attempts per normalized address and 120 total per one-minute window. Duplicates count. Excess submissions receive HTTP 429 with a 60-second retry delay. These provisional limits protect writes. Invalid requests still reach the function and a traffic spike can exhaust the shared quota.
- [x] **12. Debug mode** — No explicit debug flags or debugger statements found in reviewed client code. Function errors use a generic log message.
- [x] **13. Dependencies** — Supabase JS 2.120.1 pinned. CDN bundle matched the npm UMD file byte for byte. SHA-384 integrity check added. Temporary npm audit reported zero known vulnerabilities.
- [x] **14. Unused dependencies** — No application npm manifest or unused runtime package found. The extension only loads a local iframe and now requests only sidePanel permission.
- [x] **15. Deployment packaging** — Studio staging includes the header rules and only top-level JS and CSS in src. Publish the waitlist separately. Never publish the repository root.
- [x] **17. Password handling** — Google sign-in is configured in source. The application does not maintain a password database.
- [x] **18. Secret scan** — Gitleaks 8.28.0 found no matches in nine commits across local refs or in the working directory. This does not cover remote-only history.

## Production release gates

- [x] **2. Environment** — Confirmed SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY and WAITLIST_ORIGIN are present by name in production. Values were not exported.
- [ ] **4. Authentication** — Google was disabled and email enabled in Supabase. The app currently offers Google only. The site URL is http://localhost:3000 and the listed callback is http://127.0.0.1:3000/?account_callback=1. Complete [Google setup](google-sign-in.md) and add the actual studio callback. Smoke-test sign-in and sign-out with the updated SDK on a studio preview.
- [ ] **16. Database** — RLS is enabled on all three live tables. The dashboard listed three backup policies and three closet policies. The closet DELETE policy was absent. Reconcile 202612060003_delete_closet_pieces.sql before enabling deletion. Apply 202612150001_waitlist_limits.sql before updating the function. Verify RPC permissions and quotas in staging.
- [ ] **9. API endpoints** — Deploy email-waitlist after the migration. Confirm signup, duplicate handling and 429 recovery using controlled staging data.
- [ ] **10. CORS** — A live OPTIONS request returned 204 for https://buildafit.netlify.app with POST and OPTIONS allowed. Local tests rejected a different origin. Recheck after deployment.
- [ ] **11. Headers** — The live Netlify homepage is the waitlist. It served HSTS but lacked the new CSP at review time. Publish waitlist with its _headers file. Verify headers separately on the studio preview and check the extension iframe locally.
- [ ] **19. Audit sign-off** — Confirm the above gates and rerun Security Advisor after deployment. A local review cannot certify the deployed system.

## Repeatable checks

Run node --test tests/*.test.js with Node 24 (38 passed), then node scripts/prepare-netlify-preview.mjs (400 staged files). Run node scripts/test-security-db.cjs with NODE_PATH pointing to a temporary node_modules containing @electric-sql/pglite 0.6.3. The database test uses simulated auth roles and sessions in memory and passed all migrations, isolation, quota, expiry and duplicate checks.

## Supabase Security Advisor on 15 December 2026

The live report returned zero errors, four warnings and one informational finding.

- Two warnings concern public and authenticated execution of rls_auto_enable. Apply 202612150002_restrict_rls_helper.sql as the function owner and verify the event trigger still operates.
- Authenticated execution of delete_my_account is intentional. The migration checks the caller, confirmation and a recent session. Preserve those checks and review the deployed function before sign-off.
- Leaked password protection is disabled. Review the provider configuration and plan eligibility before enabling it. Hiding email login in the UI does not turn it off on the server.
- The waitlist has RLS without client policies by design. Keep client access denied.
