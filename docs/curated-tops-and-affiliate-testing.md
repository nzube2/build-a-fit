# Curated Temu tops and affiliate testing

Ten tops were added from the supplied local documents on 16 December 2026. Product IDs are paired with images and links in the documents' numbered order. No affiliate links were opened, fetched, expanded, shortened or checked against Temu. Destination identity and attribution have not been independently verified.

Source mapping: `character-concepts/temu-tops/catalog.json`. Original extracted images and link order are under `character-concepts/temu-tops/references/`. These development references are excluded from the staged Netlify app package.

## Local testing without referral clicks

Open:

`http://127.0.0.1:3000/?affiliate_test=1#builder`

Select Tops, try pieces, and click shopping icons. The test shows the product ID and verbatim saved affiliate URL in a local dialog. Affiliate anchors use an inert local destination in test mode, including when opened through the context menu; click and auxiliary-click handlers also prevent navigation. No HTTP requests, previews or redirect-resolution checks are made to the affiliate destinations by this feature. DNS prefetch is disabled in the app shell.

Keep `?affiliate_test=1` in the address when testing My Closet or using your phone's LAN URL. Without that parameter, real shopping links are active and can generate affiliate traffic. Do not use real affiliate clicks to validate the UI, and do not run automated link checkers against them. This local test cannot establish Temu conversion attribution or guarantee how Temu classifies actual visits.

## Artwork and updates

The tops use transparent SVG layers registered to the existing 1024×1536 avatar canvas, following the jeans/dress vector method. All three body sizes have fitted variants. Neither the original avatar artwork nor the base-body rendering was altered. The existing layer order places tops over bottoms and jackets over tops.

`node scripts/export-curated-tops.js` regenerates source vectors, fitted SVGs, thumbnails and `src/curated-tops.js` using local reference data. `node scripts/preview-curated-tops.cjs` creates a local side-by-side reference and fit review page. These scripts do not use networking.

Runtime artwork is under `assets/avatar-dress-up/temu-tops/`. The separate catalog loads before the wardrobe views so both My Closet and Outfit Builder include the additions. Tops are illustrated interpretations of the screenshots; they are not photographic clothing transfers.
