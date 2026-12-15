# Build a Fit code audit — 13 December 2026

## Resolution — 14 December 2026

All six findings below have been addressed. Local closet records render while account loading is pending and remain available on failure, with an explicit local-mode message. Hair reset preserves lips. Failed texture preparation rejects, retains the current preview, and offers Retry; background prefetch failures are contained. Both restore paths and account deletion clear transient builder overrides. My Closet uses the same face preview for Hair and Lips. Palette modification time now participates in colour-export invalidation.

Validation includes the existing tests plus targeted regressions for both texture modes, hair-only reset, local account-service failure, both restore paths, standalone lip preview, Retry and stale preview requests. A Python regression checks that palette edits start regeneration while unchanged inputs are skipped, without rebuilding artwork. Desktop and 390×844 mobile browser checks verified My Closet lip preview, retained lip selections after hair reset, and mobile builder lip controls; no console errors appeared. Live cloud restore/deletion and a physical phone were not exercised. Existing artwork and layout were preserved.

Read-only application audit. No application fixes were made. P2 means a functional defect worth fixing; P3 means a lower-impact workflow defect. Findings below come from source inspection and the targeted checks described under Validation, rather than a completed visual browser walkthrough.

## Findings

### 1. P2 — Local closet becomes unavailable when account loading fails

Location: `src/app.js:125–164`, `loadCloset`.

The loader starts with an empty item list and waits for the account client and session before reading browser storage. If the SDK download or session request fails, the catch branch sets error mode without loading local pieces. Local pieces disappear from the view and category editing/deletion is disabled, even though their records remain on the device.

Trigger: save local pieces, then reload My Closet while the account SDK is blocked or its request fails. A slow pending request also delays access to those pieces.

Suggested fix: load local records immediately, keep them available on account-service failure, and clearly distinguish the local fallback from a successfully loaded cloud closet. Do not silently merge accounts or upload anything.

### 2. P2 — Reset hair also resets lipstick and liner

Location: `src/app.js:369–376`.

Hair and lip selections share `studio.wardrobe`. The Reset hair action assigns null to that entire record, discarding the independent lip selections too.

Reproduction: select Bob, Red lipstick and Brown liner; reset hair. A targeted state check confirmed the resulting hair is Original and both lip values become Natural. When temporary builder lip overrides exist, the visual reset may be delayed until reload, making the result inconsistent.

Suggested fix: restore just hair and hair colour from the base avatar while retaining lipBase and lipLiner.

### 3. P2 — Failed texture downloads still replace the current artwork

Location: `src/avatar.js:140–172`; `src/app.js:229–237`.

`decodeAvatarTexture` catches decode failures and resolves successfully after deleting the cache entry. The preview queue therefore proceeds to render the unavailable texture URL. A failed hair or lipstick download can produce missing artwork instead of keeping the last successful appearance. There is no user-visible failure state or controlled retry.

A rejected mock image decode confirmed that the returned promise resolves. This checks error handling; it does not simulate a particular browser's broken-image appearance.

Suggested fix: propagate a failure result, retain the previous successful preview, and allow retry. Persisted selection and visible appearance should stay consistent.

### 4. P2 — Restoring a backup leaves temporary builder overrides active

Location: `src/app.js:95–98,314,348`; `src/account.js:154–165,261–276`.

The builder merges `builderSelections` over the saved studio. Equipping a garment populates this override; choosing lipstick afterwards also adds lip fields. Neither cloud restore nor Undo last local restore clears it. Returning to the builder can show the old outfit and old lip choices over the restored studio until refresh or another interaction replaces the override.

Trigger: equip a garment, choose lipstick, restore a different studio backup, then revisit Outfit Builder in the same tab. This is established from the shared state and restore paths; a live account restore was not executed.

Suggested fix: reset transient builder state when replacing the saved studio, including both restore paths and account deletion.

### 5. P3 — My Closet exposes lip controls without a preview

Location: `src/views.js:202–204`; `src/app.js:260–265,342–356,535–547`.

My Closet contains no saved-avatar element. Hair creates its own preview when that element is absent, but Lips does not. Lip buttons save changes while targeting only the absent saved-avatar element, leaving users unable to see the result in that view.

Suggested fix: use a shared face preview for both Hair and Lips in My Closet, or route lip customisation to the builder explicitly.

### 6. P2 — Palette changes can leave exported colours stale

Location: `scripts/export-avatar-colours.py:10–22`.

The exporter reads colour definitions from `src/hair.js`, but its incremental skip condition checks only the source image and exporter script timestamps. Editing an existing palette value and rerunning the exporter can skip every existing output, leaving the old rendered colours alongside the new swatches.

Trigger: export once, change an existing hair or lip palette in hair.js, then rerun without changing source images or the Python file.

Suggested fix: include the palette definition in export invalidation, ideally with a content fingerprint covering source image, palette and exporter version.

## Validation

- Both existing Node test files passed: 19 tests, zero failures.
- All top-level `src/*.js` files passed Node syntax checks.
- Generated layer markup for 380 desktop/mobile hair, colour, body-size and lipstick configurations. All 395 distinct referenced local asset paths existed. This checks file presence, not visual alignment or image quality.
- Reproduced the hair-reset state loss and swallowed texture-decode error in isolated Node VM checks.
- Inspected account restore, closet persistence, avatar rendering/caching, extension handoff, colour export and relevant Supabase migrations.
- Reviewed owner-scoped closet/backup RLS and the account-deletion function in migration files. Live database policies, authentication, deletion and deployed service configuration were not tested.

## Remaining coverage gaps

The current tests mainly cover state, markup and garment processing. They do not exercise full UI navigation, offline/account-service failures, backup restore with an active builder session, or mobile browser interaction. No real-device network benchmark or exhaustive screenshot comparison was performed in this audit.

Recommended fix order: local closet fallback; texture failure handling; restore state reset; hair-only reset; palette invalidation; My Closet lip preview. Add focused regression checks with those fixes.
