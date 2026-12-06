# Build a Fit

Day 1 is a responsive styling studio shell with five client-side views and sample outfit previews. It uses native HTML, CSS and JavaScript with no runtime dependencies.

## Run locally

Open index.html directly in your browser. To serve it over HTTP instead, run this from the project folder:

```powershell
python -m http.server 8000 --bind 127.0.0.1
```

Open http://127.0.0.1:8000/ in a browser. Use Ctrl+C to stop the server.

## Source layout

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
