# Build a Fit

Day 1 is a responsive styling studio shell with five client-side views and sample outfit previews. It uses native HTML, CSS and JavaScript with no runtime dependencies.

## Run locally

Use the VS Code terminal or PowerShell. Start the server from the project folder:

```powershell
cd "C:\build a fit"
python -m http.server 3000 --bind 0.0.0.0
```

Keep this terminal open while testing. Open [Build a Fit locally](http://127.0.0.1:3000/) or [Outfit Builder](http://127.0.0.1:3000/#builder) on the computer. Use **Ctrl+C** in the server terminal to stop it. If `python` is unavailable, use `py -m http.server 3000 --bind 0.0.0.0` instead.

### Test on a phone

1. Connect the computer and phone to the same trusted Wi-Fi network.
2. Start the server with the command above. Binding to `0.0.0.0` allows the phone to connect; a server bound only to `127.0.0.1` cannot accept phone connections.
3. In another terminal, run `ipconfig`. Find **IPv4 Address** under the active **Wireless LAN adapter WiFi**, ignoring disconnected and virtual adapters.
4. On the phone, open `http://YOUR-PC-IP:3000/`, replacing `YOUR-PC-IP` with that address. To open the builder directly, add `/#builder`.

On 13 December 2026, this computer's Wi-Fi address was `192.168.1.3`, so the phone URL was [http://192.168.1.3:3000/#builder](http://192.168.1.3:3000/#builder). Check `ipconfig` again if the Wi-Fi connection or address changes. Use the computer's IP address on the phone, not `localhost`, `127.0.0.1`, or `0.0.0.0`.

If the phone cannot connect:

- First check that `http://127.0.0.1:3000/` works on the computer and that the server terminal is still running.
- If an existing server uses port 3000, stop it in its original terminal with **Ctrl+C**, then restart with the LAN command above. Do not start a second server on the same port.
- If Windows asks about Python network access, allow it for your trusted **Private** network. Do not disable the firewall.
- Avoid guest Wi-Fi networks that isolate devices. Check that both devices are on the same network and that a VPN is not blocking local connections.

After code updates, reload the phone's page. If it still shows an older version, close and reopen that tab. Avatar setup and sign-in are stored per browser and origin, so the phone can initially show onboarding even when the computer is already configured.

See [Outfit Builder layouts and test results](docs/outfit-builder-layouts.md) for phone and tablet breakpoints, preview sizes and verification steps.

## Netlify app preview while the waitlist stays live

Mobile network test results and repeat instructions are in [docs/mobile-performance.md](docs/mobile-performance.md).

The existing Netlify project is `buildafit` (project ID `dc0f7af6-a464-461c-8adb-cb791600ffbf`). Keep the waitlist as its production deploy. Upload the game as a **draft**, which has a separate preview URL. Draft URLs are shareable and not private access controls.

Prepare a clean app package:

```powershell
node scripts/prepare-netlify-preview.mjs
```

The command prints a fresh `.netlify-preview-...` folder containing only the app's browser code and runtime assets. It excludes the waitlist, development artwork, Python scripts, database migrations, and Git files. The package adds a `noindex` response header to discourage search indexing.

After signing in to Netlify's official CLI, deploy that printed directory without changing production:

```powershell
npx --yes netlify-cli deploy --site dc0f7af6-a464-461c-8adb-cb791600ffbf --dir "PRINTED-PREVIEW-DIRECTORY" --no-build
```

Do **not** add `--prod` or select **Publish deploy** while only the waitlist should be live. Use the draft URL printed by Netlify to test the game on desktop and mobile. The computer does not need to stay running after upload.

For preview sign-in, add the draft app URL with `/?account_callback=1` to Supabase Authentication's allowed redirect URLs. Keep existing waitlist and production settings intact. The local Chrome extension still targets localhost until separately configured.

## Source layout

Google account setup and testing: [Google sign-in](docs/google-sign-in.md). Google must be enabled in Supabase and configured in Google Auth Platform before the sign-in button can complete authentication.

- `index.html` contains the shared shell and navigation.
- `src/app.js` handles routing, page titles and navigation focus.
- `src/views.js` contains the dashboard and labelled feature placeholders.
- `src/styles.css` contains the responsive layouts and preview illustrations.

## Curated wardrobe

My Closet and Outfit Builder use the hand-fitted catalog in `src/avatar-state.js`. Each piece links to the original shop. Existing saved pieces remain accessible with their original links and categories. Automatic garment imports are paused in both the web app and the Chrome side panel.

### Local Chrome side panel

1. Start Build a Fit at `http://127.0.0.1:3000`.
2. In Chrome, open `chrome://extensions`, turn on **Developer mode**, and choose **Load unpacked**. Select the project's `extension` folder. Use **Reload** for an existing installation.
3. Open Build a Fit from Chrome's Extensions menu to browse the curated closet. Choose **Open account tab** to manage sign-in.

To preview the extension panel in a tablet-sized frame on your computer, open `http://127.0.0.1:3000/extension/tablet-preview.html` while the local server is running.

## Avatar architecture

Open index.html in a fresh browser profile for onboarding. Choose **Profile → Avatar Settings** to save a base skin tone and a Small, Medium or Large body proportion. The hair picker in **My Closet** and **Outfit Builder** saves hairstyle and colour overrides separately in the same browser record. **Reset hair** restores the saved base hairstyle and colour. Storage for direct file URLs varies by browser. Serving the app over HTTP provides a stable origin.

- **src/avatar-state.js** registers asset IDs, categories, slots, paths and compatibility metadata. The normalized configuration holds the body size, skin, face, hair, makeup, clothing, accessories and shoes. Existing records containing only skin still load.
- **src/avatar.js** mounts an SVG once per preview and patches the groups whose contents changed. The shared artboard is 1024 × 1536. Face previews use a crop of that artboard.
- **assets/avatar-approved/** contains the registered transparent PNG layers extracted from **character-concepts/v1/**. **assets/avatar-hair/** contains the cleaned hair and neck edges, exported separately with **python scripts/export-hairstyle-layers.py**. Front hair, back hair and exposed scalp share the same eye-line anchor. The separate scalp layer follows the selected skin tone.

### Artwork still needed

- **Body artwork:** Medium is the approved base. Small and Large are derived illustrations that vary shoulder, waist, hip and leg widths while keeping the head, neck and height registered. Future garments still need size-specific artwork.
- **Clothing and shoes:** Tops and dresses now use a shared shoulder and torso plate under the garment slot. The default charcoal look still uses the approved original art. Export the shared size variants and first tank sprite with **python scripts/export-dress-up-sprites.py** using Pillow 13 or newer. Future top and dress assets only need aligned garment sprites. Shoes still need wearable artwork, and a new lower-body base may be needed for pieces that expose areas of the original charcoal shorts.
- **Face, makeup and accessories:** Isolated face features for selectable eyes, brows, nose and lips. Makeup and accessory assets need registration to the original face and body landmarks.

Register raster assets with a stable ID, category, slot, layer, path, and artboard placement. Specify bodySizes and outerwear compatibleWith slots where applicable. Use separate front and rear art for overlapping assets. Run the state and clothing-compatibility checks with **node --test tests/avatar-state.test.js**.

Wardrobe bags use the handheld accessory slot. Draw the handle around the existing left-hand grip and use the size-specific bag placements in `src/avatar-state.js`. The renderer draws the original fingers in front of the handle.

### Adding a curated find

Prepare a transparent, fitted sprite for each supported body size and a separate cutout thumbnail. Register the sprite IDs, slot, category, thumbnail and original shopping URL in `src/avatar-state.js`. Check placement in Outfit Builder with neighbouring layers equipped.

## Milestone 1: Accounts and studio backup

Guest use is available with the default empty account configuration. To enable account backup:

1. In a Supabase project, apply the SQL migration in supabase/migrations using the SQL Editor or Supabase CLI. The table grants authenticated users access to their own row through Row Level Security.
2. Enable email authentication and keep the default Magic Link templates. Add your app URL and the callback URL ending in ?account_callback=1 to the Authentication URL configuration. To send links to people outside the project team, configure a custom email provider in Supabase.
3. Set the HTTPS project URL and its sb_publishable_ key in src/account-config.js. The public client key is designed for browser use. Keep server and service-role keys out of this file.
4. Serve the app over HTTP or HTTPS. Use **Account & backup** in Profile, or **Sign in** from the welcome screen. Verify sign-in and test backup and restore with two browser profiles.

A completed studio backup includes the display name, base avatar and wardrobe hairstyle. Account actions are explicit. **Back up this device** uploads the current local studio. **Restore cloud backup** loads the cloud copy onto this device. The app retains one previous local copy for undo. Check for updates before resolving a conflict. A revision check prevents a stale browser from silently replacing a newer backup.

Product records, saved looks and browser capture have no cloud storage in this milestone.

### Google sign-in and account deletion

To enable Google sign-in, create a Google OAuth Web application, register your Supabase Auth callback as the authorized redirect URI, and configure the client ID and client secret in the Supabase Google provider settings. Keep the secret in Supabase. Enable googleEnabled in src/account-config.js after the provider is configured.

Account deletion is available under Profile → Avatar Settings → Delete account. The second migration installs an authenticated-only function that requires a session created within the last ten minutes and the exact confirmation DELETE. Deletion clears the Supabase user and its linked backup, and resets the current browser's local studio.

Review the [security checklist](docs/security-checklist.md) before release.
