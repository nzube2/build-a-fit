const avatarPreview = `
  <figure class="avatar">
    <div data-saved-avatar></div>
    <figcaption><strong>Studio avatar</strong><span>Your base avatar</span></figcaption>
  </figure>
`;

const home = `
  <section class="hero" aria-labelledby="welcome">
    <div class="hero-copy">
      <h1 id="welcome">Build<br>your <em>fit.</em></h1>
      <p>Try a new combo, save the looks you love, and shop when you’re ready.</p>
      <a class="button" href="#builder">Create an Outfit</a>
    </div>
    ${avatarPreview}
  </section>
  <section class="outfits" aria-labelledby="saved">
    <div class="section-heading">
      <div><h2 id="saved">Saved outfits</h2><p>Sample looks for your future collection.</p></div>
      <a class="text-link" href="#canvas">View Canvas</a>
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

const wardrobeCategories = [...closetCategories, { id: 'hair', label: 'Hair' }];
const wearablePieces = Object.entries(avatarAssets).filter(([, asset]) => asset.closetCategory);

const wardrobeCategoryDetails = {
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
  const categories = wardrobeCategories.map(({ id, label }) => {
    const count = id === 'hair' ? Object.keys(wardrobeHair).length : items.filter(piece => piece.category === id).length +
      wearablePieces.filter(([, piece]) => piece.closetCategory === id).length +
      (builder ? samplePieces.filter(piece => piece.category === id).length : 0);
    const control = `type="button" data-category="${id}" aria-pressed="${id === 'tops'}" aria-controls="wardrobe-pieces"`;
    if (!builder) return `<button ${control}>${label} <span>${count}</span></button>`;
    const { description, icon } = wardrobeCategoryDetails[id];
    return `<div class="builder-category">
      <button ${control} aria-label="${label}" aria-describedby="wardrobe-tip-${id}">
        <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${icon}"/></svg>
      </button>
      <span class="builder-category-tip" id="wardrobe-tip-${id}" role="tooltip"><strong>${label}</strong><span>${description} · ${count}</span></span>
    </div>`;
  }).join('');
  const pieces = '<div id="wardrobe-pieces" class="wardrobe-pieces" aria-live="polite"></div>';
  return `<section class="wardrobe${builder ? ' builder-wardrobe' : ''}" aria-labelledby="wardrobe-title">
    <h2 id="wardrobe-title">${builder ? 'Wardrobe preview' : 'Your wardrobe'}</h2>
    ${builder ? '<p>Try on clothes or switch hairstyles.</p>' : `<details class="closet-add">
      <summary>Add a piece</summary>
      <form class="studio-name" data-closet-add>
        <label>Shopping link <input name="url" type="url"></label>
        <label>Or upload a product photo <input name="photo" type="file" accept="image/png,image/jpeg,image/webp,image/avif"></label>
        <button class="button secondary" type="button" data-preview-wearable>Preview garment</button>
        <p role="status" data-wearable-status></p>
        <section data-garment-snip hidden>
          ${extensionPanel ? '<button class="button secondary" type="button" data-capture-snip>Snip shopping tab</button>' :
            '<a class="text-link" data-open-extension-snip target="_blank" rel="noopener noreferrer" hidden>Open in Chrome extension</a>'}
          <label>Upload a screenshot to snip <input name="screenshot" type="file" accept="image/png,image/jpeg,image/webp,image/avif"></label>
          <p>Drag a box around just the garment, then use that crop.</p>
          <canvas data-snip-canvas aria-label="Screenshot crop area" style="max-width:100%;height:auto;touch-action:none" hidden></canvas>
          <button type="button" class="button secondary" data-apply-snip disabled>Use crop</button>
        </section>
        <div data-wearable-preview hidden></div>
        <button class="button" type="submit">Save piece</button>
      </form>
    </details>`}
    ${!builder && mode === 'cloud' && readCloset().some(piece => !items.some(saved => saved.id === piece.id))
      ? '<form data-closet-import><button class="button secondary" type="submit">Bring in pieces from this browser</button></form>' : ''}
    <p role="status" data-closet-status></p>
    ${builder ? `<div class="builder-wardrobe-layout">
      <div class="wardrobe-filters builder-category-rail" role="group" aria-label="Wardrobe categories">${categories}</div>
      <div class="builder-category-content"><h3 data-builder-category-heading>Tops</h3>${pieces}</div>
    </div>` : `<div class="wardrobe-filters" role="group" aria-label="Closet categories">${categories}</div>${pieces}`}
  </section>`;
}
function renderClosetPieces(categoryId, builder, equipped = {}) {
  const pieces = builder ? samplePieces.filter(piece => piece.category === categoryId) : [];
  const wearable = wearablePieces.filter(([, piece]) => piece.closetCategory === categoryId).map(([id, piece]) => `<article class="wardrobe-cutout wearable-piece">
    ${builder
      ? `<button type="button" data-try-piece="${id}" aria-label="${piece.name}" aria-pressed="${equipped[piece.category]?.[piece.slot] === id}"><img src="${piece.thumbnail}" alt=""></button>`
      : `<img src="${piece.thumbnail}" alt="${piece.name}">`}
    <a class="wardrobe-product-link" href="${piece.url}" target="_blank" rel="noopener noreferrer" aria-label="Shop the ${piece.name.toLowerCase()} at SHEIN" title="Open shopping link">
      <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
        <path d="M10 13.5a4 4 0 0 0 5.7 0l4-4a4 4 0 0 0-5.7-5.7l-2.2 2.2m.2 4.5a4 4 0 0 0-5.7 0l-4 4a4 4 0 0 0 5.7 5.7l2.2-2.2"/>
      </svg>
    </a>
  </article>`).join('');
  return wearable + pieces.map(piece => `
    <article class="wardrobe-cutout">
      <div class="piece-art" role="img" aria-label="${piece.name}"><i class="${piece.artwork}" style="--garment: ${piece.tone}"></i></div>
    </article>
  `).join('');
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
      </form>`);
      const form = card.querySelector('form');
      form.dataset.closetMove = item.id;
      form.elements.category.value = item.category;
    }
    container.append(card);
  }
}

const placeholder = (title, description) => `
  <section class="placeholder">
    <span class="status">Coming later</span>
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
    <div class="page-heading"><h1>Outfit Builder</h1><p>Browse the wardrobe and try hairstyles on your avatar.</p></div>
    <div class="builder-stage">${avatarPreview}</div>
  ` },
  canvas: { title: 'Canvas', content: placeholder('Canvas', 'Your saved outfits will live here. You’ll be able to revisit each look and open retailer links for its pieces.') },
  profile: { title: 'Profile', content: '<section class="placeholder"><h1>Profile</h1><p>Manage the base avatar you use across the studio.</p><a class="button" href="#settings">Avatar Settings</a> <a class="button secondary" href="#account">Account &amp; backup</a></section>' },
};

function hairWardrobe(look = wardrobeAvatar()) {
  return `<section class="hair-wardrobe" aria-labelledby="hair-heading">
    <div class="hair-heading-row">
      <h3 id="hair-heading">Hairstyles</h3>
      <div class="hair-colour-palette" role="group" aria-label="Hair colour">
        ${Object.entries(hairColours).map(([colour, [swatch]]) => `<button type="button" data-hair-colour="${colour}"
          aria-label="${colour}" title="${colour}" aria-pressed="${colour === look.colour}">
          <span style="--swatch: ${swatch}" aria-hidden="true"></span>
        </button>`).join('')}
      </div>
    </div>
    <div class="hair-options" role="group" aria-labelledby="hair-heading">
      ${Object.entries(wardrobeHair).map(([id, label]) => `<button type="button" data-hair-style="${id}" aria-pressed="${id === look.hair}">
        <span aria-hidden="true"></span>${label}
      </button>`).join('')}
    </div>
    <button type="button" class="text-link hair-reset" data-hair-reset>Reset hair</button>
  </section>`;
}
