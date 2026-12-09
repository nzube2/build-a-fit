# Deploy the Build a Fit waitlist

1. Publish the contents of this folder as a standalone static site over HTTPS. Copy its origin, such as `https://waitlist.example.com`, without a trailing slash. The page already points to Build a Fit's Supabase project. If you use a different project, update the endpoint in `signup.js`.
2. In the Supabase SQL Editor, run [the waitlist migration](../supabase/migrations/202612070001_email_waitlist.sql). This creates the private signup table and removes the earlier public signup function if it was installed.
3. In Supabase Edge Function secrets, set `WAITLIST_ORIGIN` to the static site origin.
4. From the repo root, deploy the Edge Function with the Supabase CLI after signing in.

   ```powershell
   supabase functions deploy email-waitlist --project-ref gvtphdkmorosnkengvig --no-verify-jwt
   ```

   The function accepts guest signups from the configured browser origin.
5. Submit an address you control on the live page. Check the success message and verify that one row appears in the table, including after a repeat signup.

View and export addresses from the Supabase Table Editor. The waitlist saves addresses for launch updates.
