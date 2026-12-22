const avatarPreview = `
  <figure class="avatar">
    <div data-saved-avatar></div>
    <figcaption><strong>Studio avatar</strong><span>Your base avatar</span></figcaption>
  </figure>
`;

const home = `
  <p class="home-intro">Try a new combo, save the looks you love, and shop when you’re ready.</p>
  <section class="hero" aria-label="Your studio avatar">
    <div class="hero-copy">
      <h1>Build<br>your <em>fit.</em></h1>
      <p>Try a new combo, save the looks you love, and shop when you’re ready.</p>
      <a class="button" href="#builder">Create an Outfit</a>
    </div>
    ${avatarPreview}
    <div class="home-avatar-actions"><a class="button" href="#builder">Create an Outfit</a></div>
  </section>
  <section class="outfits" aria-labelledby="saved">
    <div class="section-heading">
      <div><h2 id="saved">Saved outfits</h2><p>Sample looks for your future collection.</p></div>
    </div>
    <div class="looks">
      <article><div class="look look-olive" aria-hidden="true"><i class="tee"></i><i class="trousers"></i><i class="bag"></i></div><h3>Saturday Runaround</h3></article>
      <article><div class="look look-pink" aria-hidden="true"><i class="dress"></i><i class="bag"></i></div><h3>After Hours</h3></article>
      <article><div class="look look-blue" aria-hidden="true"><i class="tee"></i><i class="trousers"></i><i class="bag"></i></div><h3>City Errands</h3></article>
    </div>
  </section>
  <section class="closet-callout" aria-labelledby="explore">
    <div><h2 id="explore">My Closet</h2><p>Browse the wardrobe preview by garment type.</p></div>
    <a class="button secondary" href="#closet">Explore My Closet</a>
  </section>
`;

const wardrobeCategories = [...closetCategories, { id: 'hair', label: 'Hair' }, { id: 'lips', label: 'Lips' }];
const wearablePieces = Object.entries(avatarAssets).filter(([, asset]) => asset.closetCategory);
// Reference numbers follow registration order within each wardrobe category.
const pieceNumbers = new Map();
const categoryCounts = new Map();
for (const [id, { closetCategory }] of wearablePieces) {
  const number = avatarAssets[id].wardrobeNumber ?? ((categoryCounts.get(closetCategory) || 0) + 1);
  categoryCounts.set(closetCategory, number);
  pieceNumbers.set(id, number);
}
// Keep the saved asset IDs stable while numbering the visible Tops grid.
wearablePieces.filter(([, piece]) => piece.closetCategory === 'tops')
  .sort(([a], [b]) => pieceNumbers.get(a) - pieceNumbers.get(b))
  .forEach(([id], index) => pieceNumbers.set(id, index + 1));
const accessoryFilters = {
  earrings: { label: 'Earrings', description: 'Studs, hoops and drops', icon: 'M7 6a2 2 0 1 0 0-4 2 2 0 0 0 0 4Zm10 0a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM7 6v4m10-4v4M7 10c-2 3-4 5-4 7a4 4 0 0 0 8 0c0-2-2-4-4-7Zm10 0c-2 3-4 5-4 7a4 4 0 0 0 8 0c0-2-2-4-4-7Z' },
  necklace: { label: 'Neck Pieces', description: 'Necklaces, chokers and pendants', icon: 'M4 4c0 7 4 11 8 11s8-4 8-11M12 15l-3 3 3 4 3-4-3-3Z' },
  headwear: { label: 'Headwear', description: 'Hats, headbands and hair clips', icon: 'M2 16h20v3H2zM5 16l2-9 5 1 5-1 2 9M6 13h12' },
  bangles: { label: 'Bangles', description: 'Bangles, bracelets and cuffs', icon: 'M21 10c0 3-4 6-9 6S3 13 3 10s4-6 9-6 9 3 9 6ZM3 10v4c0 3 4 6 9 6s9-3 9-6v-4' },
  extra: { label: 'Extra', description: 'Rings, brooches and other accessories', icon: 'M10 3l1.8 5.2L17 10l-5.2 1.8L10 17l-1.8-5.2L3 10l5.2-1.8L10 3Zm8 11v6m-3-3h6' },
};

function accessoryType(piece) {
  const type = String(piece.slot ?? piece.garment?.subcategory ?? '').toLowerCase();
  if (/\b(earrings?|hoops?|studs?)\b/.test(type)) return 'earrings';
  if (/\b(necklaces?|neck pieces?|chokers?|pendants?)\b/.test(type)) return 'necklace';
  if (/\b(headwear|headbands?|hats?|caps?|hair clips?)\b/.test(type)) return 'headwear';
  if (/\b(bangles?|bracelets?|cuffs?)\b/.test(type)) return 'bangles';
  return 'extra';
}

const wardrobeCategoryDetails = {
  lips: { description: 'Base lip colours and lip liners', icon: 'M2 12q6-8 10-3 4-5 10 3-10 12-20 0Zm0 0h20' },
  tops: { description: 'Tees and other tops', icon: 'M8 4 4 6 2 10l4 2 2-2v10h8V10l2 2 4-2-2-4-4-2a4 4 0 0 1-8 0Z' },
  bottoms: { description: 'Trousers and other bottoms', icon: 'M6 4h12l2 16h-6l-2-9-2 9H4L6 4Zm0 4h12' },
  'one-pieces': { description: 'Dresses and jumpsuits', icon: 'm8 3 1 4h6l1-4m-7 4-1 4 1 2-5 7h16l-5-7 1-2-1-4M9 13h6' },
  outerwear: { description: 'Jackets and layers', icon: 'M8 4h8l4 3 2 11h-4l-2-8v10H8V10l-2 8H2L4 7l4-3Zm2 0 2 5 2-5m-2 5v11' },
  shoes: { description: 'Trainers and other shoes', icon: 'M3 13V8h5l3 5 7 2a4 4 0 0 1 3 4H3v-6Zm0 3h17m-9-3 1-2m2 3 1-2' },
  bags: { description: 'Shoulder bags and other bags', icon: 'M5 9h14l2 11H3L5 9Zm3 0V7a4 4 0 1 1 8 0v2' },
  accessories: { description: 'Jewellery and finishing touches', icon: 'M8 4h8l4 5-8 11-8-11 4-5Zm-4 5h16M9 9l3 11 3-11' },
  hair: { description: 'Try a hairstyle on your avatar', icon: 'M6 19c-2 0-3-2-3-4V9a9 9 0 0 1 18 0v6c0 2-1 4-3 4m-12-4v-4c4 0 7-2 9-5 1 3 2 4 3 5v4m-10 1c0 3 2 5 4 5s4-2 4-5' },
};

function wardrobePreview(builder, items, mode) {
  const visibleCategories = builder ? wardrobeCategories : closetCategories;
  const categories = visibleCategories.map(({ id, label }) => {
    const count = id === 'hair' ? Object.keys(wardrobeHair).length : items.filter(piece => piece.category === id).length +
      wearablePieces.filter(([, piece]) => piece.closetCategory === id).length;
    const control = `type="button" data-category="${id}" aria-pressed="${id === 'tops'}" aria-controls="wardrobe-pieces"`;
    if (!builder) return `<button ${control}>${label} <span>${count}</span></button>`;
    const { description, icon } = wardrobeCategoryDetails[id];
    return `<div class="builder-category">
      <button ${control} aria-label="${label}" aria-describedby="wardrobe-tip-${id}">
        <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${icon}"/></svg>
        <span class="builder-category-label" aria-hidden="true">${label}</span>
      </button>
      <span class="builder-category-tip" id="wardrobe-tip-${id}" role="tooltip"><strong>${label}</strong><span>${description} · ${count}</span></span>
    </div>`;
  }).join('');
  const pieces = `<div class="wardrobe-filters accessory-filters" data-accessory-filters role="group" aria-label="Accessory categories" hidden>
    ${Object.entries(accessoryFilters).map(([id, { label, description, icon }]) => `<div class="accessory-filter">
      <button type="button" data-accessory-filter="${id}" aria-pressed="false" aria-label="${label}"
        aria-controls="wardrobe-pieces" aria-describedby="accessory-tip-${id}">
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${icon}"/></svg>
      </button>
      <span class="builder-category-tip" id="accessory-tip-${id}" role="tooltip"><strong>${label}</strong><span>${description}</span></span>
    </div>`).join('')}
  </div><div id="wardrobe-pieces" class="wardrobe-pieces${builder ? '' : ' closet-paged-grid'}" aria-live="polite"></div>`;
  return `<section class="wardrobe${builder ? ' builder-wardrobe' : ''}" aria-labelledby="wardrobe-title">
    <h2 id="wardrobe-title">${builder ? 'Wardrobe preview' : 'Your wardrobe'}</h2>
    ${builder ? '<p>Try on clothes or switch hairstyles.</p>' : ''}
    ${!builder && mode === 'cloud' && readCloset().some(piece => !items.some(saved => saved.id === piece.id))
      ? '<form data-closet-import><button class="button secondary" type="submit">Bring in pieces from this browser</button></form>' : ''}
    <p role="status" data-closet-status${builder ? ' class="builder-status-desktop"' : ''}></p>
    ${builder ? `<div class="builder-wardrobe-layout">
      <div class="wardrobe-filters builder-category-rail" role="group" aria-label="Wardrobe categories">${categories}</div>
      <div class="builder-category-content">
        <button class="builder-categories-back" type="button" data-builder-categories-back aria-label="Back to wardrobe categories">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 12H5m7-7-7 7 7 7"/></svg>
        </button>
        <h3 data-builder-category-heading>Tops</h3>${pieces}
      </div>
    </div>` : `<div class="wardrobe-filters" role="group" aria-label="Closet categories">${categories}</div>${pieces}<nav class="closet-pagination" aria-label="Closet pages" data-closet-pagination hidden></nav>`}
  </section>`;
}
function renderClosetPieces(categoryId, builder, equipped = {}, accessoryFilter) {
  const pieces = wearablePieces.filter(([, piece]) => piece.closetCategory === categoryId &&
    (categoryId !== 'accessories' || accessoryType(piece) === accessoryFilter));
  if (categoryId === 'tops') {
    pieces.sort(([a], [b]) => pieceNumbers.get(a) - pieceNumbers.get(b));
  }
  const renderCard = ([id, piece]) => `<article class="wardrobe-cutout wearable-piece">
    <span class="piece-number">#${pieceNumbers.get(id)}</span>
    ${builder
      ? `<button type="button" data-try-piece="${id}" aria-label="${piece.name}" aria-pressed="${equippedPiece(equipped, piece) === id}"><img src="${piece.thumbnail}" alt="" loading="lazy" decoding="async"></button>`
      : `<img src="${piece.thumbnail}" alt="${piece.name}">`}
    ${piece.url ? `<a class="wardrobe-product-link" href="${piece.affiliate && affiliateLinkTestEnabled() ? '#affiliate-test' : piece.url}" target="_blank" rel="${piece.affiliate ? 'sponsored noopener' : 'noopener noreferrer'}" ${piece.affiliate ? `data-affiliate-link data-product-id="${piece.productId}" data-affiliate-url="${piece.url}"` : ''} aria-label="Shop the ${piece.name.toLowerCase()} at ${piece.retailer ?? 'SHEIN'}" title="Open shopping link">
      <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
        <path d="M10 13.5a4 4 0 0 0 5.7 0l4-4a4 4 0 0 0-5.7-5.7l-2.2 2.2m.2 4.5a4 4 0 0 0-5.7 0l-4 4a4 4 0 0 0 5.7 5.7l2.2-2.2"/>
      </svg>
    </a>` : ''}
  </article>`;
  return pieces.map(renderCard).join('');
}

function appendSavedClosetPieces(container, items, editable, equipped) {
  for (const item of items) {
    const card = document.createElement('article');
    card.className = 'saved-closet-piece';
    card.innerHTML = '<h3></h3><a class="text-link" target="_blank" rel="noopener noreferrer">Open shopping link</a>';
    card.querySelector('h3').textContent = item.name;
    card.querySelector('a').href = closetProductUrl(item.url);
    if (!item.url) card.querySelector('a').hidden = true;
    const assetId = 'closet-' + item.id;
    if (Object.hasOwn(avatarAssets, assetId)) {
      const { thumbnail, category, slot, previewColour } = avatarAssets[assetId];
      const filterId = assetId + '-thumbnail';
      const artwork = `<svg class="wearable-thumbnail" viewBox="0 0 100 108" role="img">
        ${previewColour ? `<defs>${wearableColourFilter(filterId, previewColour)}</defs>` : ''}
        <image href="${thumbnail}" width="100" height="108" ${previewColour ? `filter="url(#${filterId})"` : ''}/>
      </svg>`;
      const heading = card.querySelector('h3');
      heading.classList.add('sr-only');
      heading.insertAdjacentHTML('afterend', editable ? artwork : `<button type="button" data-try-piece="${assetId}"
        aria-pressed="${equipped?.[category]?.[slot] === assetId}">${artwork}</button>`);
      (card.querySelector('[data-try-piece]') ?? card.querySelector('.wearable-thumbnail')).setAttribute('aria-label', item.name);
      card.querySelector('a').className = 'wardrobe-product-link';
      card.querySelector('a').setAttribute('aria-label', `Open shopping link for ${item.name}`);
      card.querySelector('a').innerHTML = '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M10 13.5a4 4 0 0 0 5.7 0l4-4a4 4 0 0 0-5.7-5.7l-2.2 2.2m.2 4.5a4 4 0 0 0-5.7 0l-4 4a4 4 0 0 0 5.7 5.7l2.2-2.2"/></svg>';
      card.classList.add('wardrobe-cutout', 'wearable-piece');
    }
    if (item.garment?.status === 'needs-review') {
      const status = document.createElement('p');
      status.textContent = 'Reference saved · needs a fitted illustration';
      card.append(status);
    }
    if (item.garment?.vectorFit && !avatarAssets['closet-' + item.id]) {
      const status = document.createElement('p');
      status.textContent = 'Wearable artwork is stored in the browser where you imported this piece.';
      card.append(status);
    }
    if (editable && /^[a-f\d]{64}$/.test(item.garment?.assetId ?? '')) {
      card.insertAdjacentHTML('beforeend', `<button type="button" class="button secondary" data-garment-source="${item.garment.assetId}">View source photo</button>
        <div data-garment-source-result role="status"></div>`);
    }
    const details = [item.retailer, item.price].filter(value => typeof value === 'string' && value);
    if (details.length) {
      const metadata = document.createElement('p');
      metadata.textContent = details.join(' · ');
      card.querySelector('a').before(metadata);
    }
    if (editable) {
      card.insertAdjacentHTML('beforeend', `<form class="studio-name" data-closet-move>
        <label>Category <select name="category">${closetCategoryOptions()}</select></label>
        <button class="button secondary" type="submit">Move piece</button>
      </form>
      <details>
        <summary>Delete piece</summary>
        <form data-closet-delete>
          <p>Remove this piece from My Closet?</p>
          <button class="button secondary" type="submit">Confirm deletion</button>
        </form>
      </details>`);
      const form = card.querySelector('form');
      form.dataset.closetMove = item.id;
      form.elements.category.value = item.category;
      const removal = card.querySelector('[data-closet-delete]');
      removal.dataset.closetDelete = item.id;
      removal.querySelector('button').setAttribute('aria-label', `Delete ${item.name} from My Closet`);
    }
    container.append(card);
  }
}

const placeholder = (title, description) => `
  <section class="placeholder">
    <span class="status">Coming soon</span>
    <h1>${title}</h1>
    <p>${description}</p>
    <a class="button" href="#home">Back to Home</a>
  </section>
`;

const views = {
  home: { title: 'Home', content: home },
  closet: { title: 'My Closet', content: `
    <div class="page-heading"><h1>My Closet</h1></div>
  ` },
  builder: { title: 'Outfit Builder', content: `
    <div class="builder-stage" role="region" aria-label="Outfit Builder">
      <figure class="avatar">
        <div data-saved-avatar></div>
        <button type="button" class="builder-reset" data-builder-reset aria-label="Reset outfit, hair and lip colours">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 11a9 9 0 1 1 2 7M3 4v7h7"/></svg>
          Reset
        </button>
        <button type="button" class="button builder-done" data-builder-done>Done</button>
        <dialog class="outfit-dialog" aria-labelledby="outfit-ready">
          <form method="dialog"><button class="outfit-close" aria-label="Close outfit options"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="m6 6 12 12m0-12L6 18"/></svg></button></form>
          <h2 id="outfit-ready">Your outfit is ready!</h2>
          <div class="outfit-actions">
            <button type="button" class="button" data-shop-outfit aria-controls="outfit-shop-links" aria-expanded="false">Shop Outfit</button>
            <button type="button" class="button secondary" disabled>Save to Canvas</button>
          </div>
          <div id="outfit-shop-links" data-outfit-links hidden></div>
          <p role="status" data-outfit-status></p>
        </dialog>
      </figure>
    </div>
  ` },
  canvas: { title: 'Canvas', content: placeholder('Canvas', 'Your saved outfits will appear here.') },
  profile: { title: 'Profile', content: '<section class="placeholder"><h1>Profile</h1><p>Manage the base avatar you use across the studio.</p><a class="button" href="#settings">Avatar Settings</a> <a class="button secondary" href="#account">Account &amp; backup</a></section>' },
};

function lipWardrobe(look = builderAvatar()) {
  const slots = [['lipBase', 'Base colour'], ['lipLiner', 'Lip liner']];
  return `<section class="lip-wardrobe" aria-label="Lip combo">
    <div class="wardrobe-filters lip-controls" role="group" aria-label="Lip options">
      <button type="button" data-lip-section="lipBase" aria-controls="lipBase" aria-pressed="true">Lip base</button>
      <button type="button" data-lip-section="lipLiner" aria-controls="lipLiner" aria-pressed="false">Lip liner</button>
    </div>
    ${slots.map(([key, label]) => `<h3>${label}</h3>
      <div class="lip-palette" id="${key}" role="group" aria-label="${label}">
        ${Object.entries(lipColours).map(([name, colour]) => `<button type="button" data-lip-slot="${key}" data-lip-colour="${name}" aria-pressed="${look[key] === name}"><span class="hair-swatch" style="--swatch:${colour}"></span>${name === 'Natural' ? 'Original' : name}</button>`).join('')}
      </div>`).join('')}
  </section>`;
}

function hairWardrobe(look = wardrobeAvatar()) {
  return `<section class="hair-wardrobe" aria-label="Hair">
    <h3 class="hair-heading-desktop">Hairstyles</h3>
    <div class="wardrobe-filters hair-controls" role="group" aria-label="Hair options">
      <button type="button" data-hair-section="styles" aria-controls="hair-styles" aria-pressed="true">Hairstyles</button>
      <button type="button" data-hair-section="colour" aria-controls="hair-colour" aria-pressed="false">Colour</button>
    </div>
    <div class="hair-colour-palette" id="hair-colour" data-hair-panel="colour" role="group" aria-label="Hair colour" hidden>
      ${Object.entries(hairColours).map(([colour, [swatch]]) => `<button type="button" data-hair-colour="${colour}"
        aria-label="${colour}" title="${colour}" aria-pressed="${colour === look.colour}">
        <span class="hair-swatch" style="--swatch: ${swatch}" aria-hidden="true"></span><span class="hair-colour-label" aria-hidden="true">${colour}</span>
      </button>`).join('')}
    </div>
    <div class="hair-options" id="hair-styles" data-hair-panel="styles" role="group" aria-label="Hairstyles">
      ${Object.entries(wardrobeHair).map(([id, label]) => `<button type="button" data-hair-style="${id}" aria-pressed="${id === look.hair}">
        <span aria-hidden="true"><img src="./assets/avatar-hair/${id}-thumbnail.webp?v=1" alt="" width="156" height="186" loading="lazy" decoding="async"></span>${label}
      </button>`).join('')}
    </div>
    <button type="button" class="text-link hair-reset" data-hair-reset>Reset hair</button>
  </section>`;
}
