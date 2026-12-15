# Outfit Builder on phones and tablets

## Phones up to 650 CSS pixels wide

The avatar takes 72% of the builder width. The remaining 28% holds a scrollable, single-column wardrobe. Choosing a category replaces the category list with its items. The back arrow returns to the list.

The full-body view mirrors the bag to the left and shifts the drawing slightly to the right. Equipping the bag keeps the avatar at the same zoom and the bag at its original size.

Lips uses the same two-button pattern as Hair. Lip base opens first. Lip liner switches to the liner palette. Each keeps its own colour selection.

## Tablets from 651 to 1024 CSS pixels wide

Navigation runs across the top. The avatar and wardrobe share the available width equally and fill the remaining height. The wardrobe scrolls independently. The full-body view leaves space above the hair and below the feet. Lips shows the base and liner palettes one after the other.

These rules apply to the Outfit Builder by viewport width. Above 1024 pixels the desktop layout applies, including on wider tablets.

## Tested 14 December 2026

We tested the local builder in headless Microsoft Edge using simulated viewports. The sample outfit used the medium avatar, ponytail, mint tank, dark-wash jeans and coffee handbag.

| Viewport in CSS pixels | Observed result |
| --- | --- |
| 375 × 812 | Switching to Lip liner highlighted the button and showed a single column of liner swatches beside the face preview. |
| 390 × 844 | The full avatar and handbag fit beside the Tops panel. The back arrow and item were visible. |
| 651 × 900 | The tablet layout showed both lip palettes in the scrollable wardrobe. |
| 768 × 1024 | Portrait showed the full outfit, bag and all nine category icons. |
| 1024 × 768 | Landscape showed all nine category icons and the full outfit, with space above the hair and below the feet. |

All 34 JavaScript tests passed with `node --test tests/*.test.js`. The viewport checks were separate visual checks. Physical devices, touch gestures and mobile Safari remain unverified.

## Repeat the checks

Open `#builder` after avatar setup. Use browser responsive mode at the sizes above and reload after resizing. Check the full outfit under Tops, then open Lips to check the face preview and palette layout. On phones, switch between Lip base and Lip liner and check that each retains its selected colour. Compare the full outfit with and without the bag to check for changes in zoom.
