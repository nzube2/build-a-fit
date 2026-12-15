# Google sign-in setup

The app now offers Google for both creating an account and signing in. Email-link sign-in is hidden for this phase. Supabase remains the account and backup provider; no sending domain or Resend setup is needed for Google sign-in.

## Current status

On 14 December 2026, the project's public authentication settings reported Google disabled. The application changes alone cannot enable it. Complete the following dashboard configuration before expecting a successful sign-in.

## 1. Configure Google

Open [Google Auth Platform](https://console.cloud.google.com/auth/overview) in your Google Cloud project.

1. Configure app branding as **Build a Fit**, a support email and developer contact. Use External audience for accounts outside your organisation.
2. If the app is in Testing, add the Google accounts that will test it under Audience → Test users. Follow Google's publishing requirements before public launch.
3. Create an OAuth client with application type **Web application**.
4. Under **Authorised redirect URIs**, add exactly:

   `https://gvtphdkmorosnkengvig.supabase.co/auth/v1/callback`

5. Keep the Client ID and Client Secret for the Supabase step. Do not put the secret in JavaScript, Git, screenshots or chat. The web OAuth redirect flow does not need Gmail access, Google Drive access or Google API offline access.

The Google redirect URI is the Supabase callback, not the app's localhost or hosting URL. If Google requests authorised domains, follow its validation requirements for your deployed app and Supabase authentication domain.

## 2. Enable Google in Supabase

Open the [project's authentication providers](https://supabase.com/dashboard/project/gvtphdkmorosnkengvig/auth/providers), select Google, enter the Client ID and Client Secret from Google, enable the provider and save. Keep unrelated providers and waitlist settings intact.

## 3. Allow app redirects

In [Supabase URL Configuration](https://supabase.com/dashboard/project/gvtphdkmorosnkengvig/auth/url-configuration), add each app callback you will actually use to the redirect allowlist:

- `http://127.0.0.1:3000/?account_callback=1`
- `http://localhost:3000/?account_callback=1` if using localhost separately.
- `http://192.168.1.3:3000/?account_callback=1` for LAN phone testing, only if this is still your computer's IP.
- `https://YOUR-APP.netlify.app/?account_callback=1` or your actual deployed app URL.

Use the actual path if hosting under a subdirectory. Preserve the existing Site URL and waitlist redirects; do not replace them merely to test this app. Browser storage is separate for localhost, 127.0.0.1, a LAN IP and each deployed origin.

## 4. Verify

1. Open `http://127.0.0.1:3000/#account` and choose Continue with Google.
2. Select a Google account and complete consent. The app should return to Account & backup, showing backup actions and Sign out.
3. Reload and confirm the session remains signed in. Sign out and sign in again.
4. Repeat on a phone and on the deployed app, with their callbacks allowed.
5. Cancel Google sign-in and verify a clear cancellation/retry message.
6. Check existing users and backups using the intended Google identity before public rollout; do not assume an unrelated Google address owns an old email account's wardrobe.

The Chrome side panel opens account sign-in in a normal tab because Google OAuth should not run inside its embedded iframe. After sign-in, reopen or refresh the side panel. Browser privacy restrictions may affect shared embedded storage, so extension session behaviour also needs live verification.

## Implementation

The Supabase browser client uses PKCE, persisted sessions and automatic token refresh. Google is requested through Supabase OAuth, with the Google account chooser. No Google client secret is exposed to the browser. Auth callback codes and errors are removed from the address after processing. Signing in does not automatically overwrite the local avatar or restore a cloud backup.

References: [Supabase Google setup](https://supabase.com/docs/guides/auth/social-sign-in/auth-google), [redirect URLs](https://supabase.com/docs/guides/auth/redirect-urls).
