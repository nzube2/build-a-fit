# Build a Fit code audit — 22 December 2026

Read-only audit of the current working tree. Application code was not changed. The worktree already contained extensive uncommitted changes, including source, tests, and generated artwork; findings apply to that current state.

## Findings

### P2 — Account deletion leaves the local studio and signed-in UI intact

Location: `src/account.js:332–334`; server-side deletion is in `supabase/migrations/202612010001_delete_my_account.sql`.

After `delete_my_account` succeeds, `deleteSignedInAccount` returns without signing out, clearing the `build-a-fit.studio.v2` and previous-restore local-storage records, resetting the in-memory account state, or reporting success. The account panel can therefore continue to show the deleted user as signed in, and the local studio remains on the device despite the deletion confirmation promising to clear it.

### P3 — Nine Studio Finds have no shopping links

Location: `src/studio-finds.js:1–26`; link rendering is conditional on `piece.url` in `src/views.js:131`.

Each `studioFinds` entry supplies only a wardrobe number and name, but the registration loop also expects `url` and `productId`. Those fields are therefore `undefined`, and the wardrobe cards omit their shopping links. If these entries are intended to be shoppable, supply their product URLs and IDs or make the omission explicit in the catalog.

## Validation and coverage

- `node --test tests/*.test.js`: 44 passed, 0 failed.
- `python -m unittest discover -s tests -p 'test_*.py'`: 1 passed.
- All JavaScript files under `src`, `extension`, `waitlist`, `scripts`, and `tests` passed `node --check`.
- All Python files under `scripts` and `tests` parsed successfully.
- `git diff --check` passed.
- A targeted search found no matches for common private-key or service-role key patterns in application, function, migration, and script sources. This is not a full history secret scan.

This was a source-level audit. Live Supabase authentication, account deletion, RLS behavior, deployed headers, and browser/device rendering were not exercised. Generated artwork was not visually inspected.
