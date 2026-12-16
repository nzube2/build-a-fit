# Deploy the Build a Fit waitlist

1. Publish the contents of this folder as a standalone static site over HTTPS. Copy its origin, such as `https://waitlist.example.com`, without a trailing slash. The page already points to Build a Fit's Supabase project. If you use a different project, update the endpoint in `signup.js` and the connect-src origin in `_headers`.
2. In the Supabase SQL Editor, run [the waitlist migration](../supabase/migrations/202612070001_email_waitlist.sql). Then apply the [shared rate limit migration](../supabase/migrations/202612150001_waitlist_limits.sql) before deploying the new function. Existing installations only need the new migration. Keep the previous function available until the migration succeeds.
3. In Supabase Edge Function secrets, set `WAITLIST_ORIGIN` to the static site origin.
4. From the repo root, deploy the Edge Function with the Supabase CLI after signing in.

   ```powershell
   supabase functions deploy email-waitlist --project-ref gvtphdkmorosnkengvig --no-verify-jwt
   ```

   The function accepts guest signups from the configured browser origin.
5. Submit an address you control on the live page. Check the success message and verify that one row appears in the table, including after a repeat signup.

View and export addresses from the Supabase Table Editor. The waitlist saves addresses for launch updates.
