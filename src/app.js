const main = document.querySelector('#view');
const shell = document.querySelector('.shell');
const navigation = document.querySelectorAll('nav a');
const menuToggle = document.querySelector('.menu-toggle');
const sidebar = menuToggle.closest('.sidebar');

let uiAudioContext;
function playUiSound(kind = 'click') {
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  if (!AudioContext) return;
  try {
    uiAudioContext ??= new AudioContext();
    if (uiAudioContext.state === 'suspended') void uiAudioContext.resume();
    const now = uiAudioContext.currentTime;
    const notes = kind === 'done' ? [[660, 0], [880, .11], [1100, .22]]
      : kind === 'wear' ? [[560, 0], [760, .075]]
      : kind === 'remove' ? [[460, 0], [340, .075]]
      : [[520, 0]];
    const celebratory = kind === 'done';
    for (const [frequency, delay] of notes) {
      const oscillator = uiAudioContext.createOscillator();
      const gain = uiAudioContext.createGain();
      oscillator.type = 'sine';
      oscillator.frequency.setValueAtTime(frequency, now + delay);
      gain.gain.setValueAtTime(.0001, now + delay);
      gain.gain.exponentialRampToValueAtTime(celebratory ? .12 : .075, now + delay + .012);
      gain.gain.exponentialRampToValueAtTime(.0001, now + delay + (celebratory ? .19 : .09));
      oscillator.connect(gain);
      gain.connect(uiAudioContext.destination);
      oscillator.start(now + delay);
      oscillator.stop(now + delay + (celebratory ? .2 : .1));
    }
  } catch {
    // Audio is optional; keep the interface usable if the browser blocks it.
  }
}

document.addEventListener('click', event => {
  const control = event.target.closest('button, a, input[type="checkbox"], input[type="radio"]');
  if (!control || control.disabled || control.getAttribute('aria-disabled') === 'true') return;
  const kind = control.matches('[data-builder-done]') ? 'done'
    : control.hasAttribute('data-try-piece')
      ? (control.getAttribute('aria-pressed') === 'true' ? 'remove' : 'wear')
      : 'click';
  playUiSound(kind);
}, true);

menuToggle.addEventListener('click', () => {
  menuToggle.setAttribute('aria-expanded', String(menuToggle.getAttribute('aria-expanded') !== 'true'));
});
sidebar.addEventListener('click', event => {
  if (event.target.closest('a')) menuToggle.setAttribute('aria-expanded', 'false');
});
sidebar.addEventListener('keydown', event => {
  if (event.key !== 'Escape' || menuToggle.getAttribute('aria-expanded') !== 'true') return;
  menuToggle.setAttribute('aria-expanded', 'false');
  menuToggle.focus();
});
const extensionPanel = window.parent !== window && new URLSearchParams(location.search).get('surface') === 'extension';
shell.classList.toggle('is-extension-panel', extensionPanel);
let closetView = { mode: 'loading', items: [] };
let watchingClosetAccount = false;
let builderSelections = null;
let builderCategoryOpen = false;
let accessoryFilter = 'earrings';
const closetWearableAssets = new Set();
const garmentStores = new Map();
const closetVectorUrls = new Map();

function closetGarmentStore() {
  const scope = closetView.userId ?? 'guest';
  if (!garmentStores.has(scope)) garmentStores.set(scope, createGarmentAssetStore(scope));
  return garmentStores.get(scope);
}

async function showGarmentSource(button) {
  const result = button.nextElementSibling;
  if (result.hasChildNodes()) {
    result.replaceChildren();
    return;
  }
  button.disabled = true;
  try {
    const record = await closetGarmentStore().get(button.dataset.garmentSource);
    if (!record?.source.original) {
      result.textContent = 'No source photo is stored in this browser for this piece.';
      return;
    }
    for (const [photo, label] of [[record.source.original, 'Original garment photo'], [record.processed.cutout, 'Prepared cutout']]) {
      if (!photo) continue;
      const image = document.createElement('img');
      image.alt = label;
      const url = URL.createObjectURL(photo);
      const revoke = () => URL.revokeObjectURL(url);
      image.addEventListener('load', revoke, { once: true });
      image.addEventListener('error', revoke, { once: true });
      result.append(image);
      image.src = url;
    }
  } catch {
    result.textContent = 'Could not open the stored photo.';
  } finally {
    button.disabled = false;
  }
}

function syncClosetWearables(items) {
  for (const id of closetWearableAssets) delete avatarAssets[id];
  closetWearableAssets.clear();
  const retained = new Set();
  for (const { id, wearable, garment } of items) {
    if (!/^[a-f\d-]{36}$/i.test(id)) continue;
    const assetId = 'closet-' + id;
    const record = closetView.vectors?.get(garment?.assetId);
    const blob = record?.processed.vector;
    if (blob?.type === 'image/svg+xml' && ['mint-scoop-tank', 'coffee-shoulder-bag'].includes(record.vectorFit) &&
        record.vectorFit === garment.vectorFit) {
      let url = closetVectorUrls.get(blob);
      if (!url) {
        url = URL.createObjectURL(blob);
        closetVectorUrls.set(blob, url);
      }
      retained.add(blob);
      registerVectorWearable(assetId, record.vectorFit, url).forEach(part => closetWearableAssets.add(part));
    } else if (validWearableSpec(wearable)) {
      addWearableAsset(assetId, wearable);
      closetWearableAssets.add(assetId);
    }
  }
  for (const [blob, url] of closetVectorUrls) {
    if (retained.has(blob)) continue;
    URL.revokeObjectURL(url);
    closetVectorUrls.delete(blob);
  }
}

function builderAvatar() {
  const look = wardrobeAvatar();
  return builderSelections ? normalizeAvatar({ ...look, ...builderSelections }) : look;
}

function activeClosetCategory() {
  return main.querySelector('[data-category][aria-pressed="true"]')?.dataset.category;
}

function renderClosetStatus() {
  const message = {
    loading: 'Checking your account…',
    local: closetView.accountUnavailable
      ? 'Showing pieces saved on this browser. Account service unavailable; reload to retry.'
      : 'Saved on this browser. Sign in to access your shared closet.',
    error: 'Could not load your shared closet. Reload the page to try again.',
  }[closetView.mode] ?? '';
  for (const status of main.querySelectorAll('[data-closet-status]')) {
    status.textContent = message;
    if (closetView.mode === 'local') {
      const link = document.createElement('a');
      link.href = '#account';
      link.className = 'text-link';
      link.textContent = ' Account & backup';
      status.append(link);
    }
  }
  for (const button of main.querySelectorAll('[data-closet-move] button, [data-closet-delete] button')) {
    button.disabled = ['loading', 'error'].includes(closetView.mode);
  }
}

async function loadCloset() {
  const view = { mode: 'loading', items: readCloset() };
  closetView = view;
  render(false, activeClosetCategory());
  try {
    const client = await getAccountClient();
    if (client && !watchingClosetAccount) {
      watchingClosetAccount = true;
      client.auth.onAuthStateChange((event, session) => {
        if (event !== 'INITIAL_SESSION' && closetView.mode !== 'loading' && (session?.user.id ?? null) !== (closetView.userId ?? null)) {
          setTimeout(openClosetRoute, 0);
        }
      });
    }
    const result = client ? await client.auth.getSession() : null;
    if (result?.error) throw result.error;
    const user = result?.data.session?.user;
    if (user) {
      view.userId = user.id;
      view.store = createCloudCloset(client, user.id);
      view.items = await view.store.list();
      view.mode = 'cloud';
    } else {
      view.items = readCloset();
      view.mode = 'local';
    }
    view.vectors = new Map();
    const garmentStore = closetView === view ? closetGarmentStore() : null;
    if (garmentStore) await Promise.all(view.items.filter(item => item.garment?.vectorFit).map(async ({ garment }) => {
      const record = await garmentStore.get(garment.assetId).catch(() => null);
      if (record) view.vectors.set(garment.assetId, record);
    }));
  } catch {
    // Never expose another account's local records as cloud records or permit
    // local writes through a failed cloud store.
    delete view.store;
    delete view.userId;
    view.items = readCloset();
    view.mode = 'local';
    view.accountUnavailable = true;
  }
  if (closetView === view && main.querySelector('#wardrobe-pieces')) render(false, activeClosetCategory());
}

function openClosetRoute() {
  if ((studio.completed || extensionPanel) && ['#closet', '#builder'].includes(location.hash)) {
    void loadCloset();
  } else {
    closetView = { mode: 'loading', items: [] };
  }
}

function focusView() {
  window.scrollTo(0, 0);
  main.focus({ preventScroll: true });
}

function outfitLinks(container, look) {
  const outfit = normalizeAvatar(look);
  const list = document.createElement('ul');
  for (const [id, piece] of Object.entries(avatarAssets)) {
    if (!piece.url || equippedPiece(outfit, piece) !== id) continue;
    const url = closetProductUrl(piece.url);
    if (!url) continue;
    const link = document.createElement('a');
    const testMode = piece.affiliate && affiliateLinkTestEnabled();
    link.href = testMode ? '#affiliate-test' : url;
    link.target = '_blank';
    link.rel = piece.affiliate ? 'sponsored noopener noreferrer' : 'noopener noreferrer';
    link.textContent = piece.name;
    if (piece.affiliate) {
      link.dataset.affiliateLink = '';
      link.dataset.affiliateUrl = url;
      link.dataset.productId = piece.productId;
    }
    const item = document.createElement('li');
    item.append(link);
    list.append(item);
  }
  container.replaceChildren();
  if (list.children.length) container.append(list);
  else container.textContent = 'This outfit has no shopping links yet.';
}

function render(moveFocus = false, categoryId = closetCategories[0].id) {
  syncClosetWearables(closetView.items);
  const requested = location.hash.slice(1);
  const settings = studio.completed && requested === 'settings';
  const accountPage = requested === 'account' || isAccountCallback();
  shell.classList.toggle('is-studio-intro', !studio.completed);
  if (settings && !editingAvatar) {
    draft = normalizeAvatar(studio.avatar);
    faceFrame = false;
  }
  editingAvatar = settings;

  if (accountPage) {
    document.title = 'Account | Build a Fit';
    main.innerHTML = `<section class="placeholder"><h1>Account &amp; backup</h1>
      <div data-account-panel></div><p role="status" data-account-status></p>
      ${extensionPanel ? '' : `<a class="text-link" href="#${studio.completed ? 'profile' : 'home'}">Back to the studio</a>`}</section>`;
    renderAccountPanel();
    void connectAccount();
  } else if ((!studio.completed && !extensionPanel) || settings) {
    document.title = settings ? 'Avatar Settings | Build a Fit' : 'Get Started | Build a Fit';
    main.innerHTML = studioMarkup(settings);
    const name = main.querySelector('[name="studioName"]');
    if (name) name.value = studio.name;
    if (main.querySelector('[data-character]')) refreshCharacter();
  } else {
    const route = Object.hasOwn(views, requested) ? requested : 'home';
    const { title, content } = views[route];
    if (requested && requested !== route) location.replace('#home');
    document.title = `${title} | Build a Fit`;
    main.innerHTML = content;
    if (route === 'closet') main.insertAdjacentHTML('beforeend', wardrobePreview(false, closetView.items, closetView.mode));
    if (route === 'builder') main.querySelector('.builder-stage').insertAdjacentHTML('beforeend', wardrobePreview(true, closetView.items, closetView.mode));
    const avatar = main.querySelector('[data-saved-avatar]');
    if (avatar) renderAvatar(avatar, route === 'builder' ? builderAvatar() : studio.avatar);
    if (route === 'profile' && studio.name) {
      main.querySelector('h1').textContent = `Hi, ${studio.name}`;
    }
    selectClosetCategory(categoryId);
    renderClosetStatus();
  }

  for (const link of navigation) {
    const route = settings || accountPage ? 'profile' : requested || 'home';
    if (link.hash === `#${route}`) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  if (moveFocus) focusView();
}

let wardrobePreviewTask = 0;
let wardrobePreviewGeneration = 0;
function queueWardrobePreview(preview, look, frame = 'face') {
  const generation = ++wardrobePreviewGeneration;
  cancelAnimationFrame(wardrobePreviewTask);
  prepareAvatarTextures(look).then(() => {
    wardrobePreviewTask = requestAnimationFrame(() => {
      if (generation !== wardrobePreviewGeneration || !preview.isConnected) return;
      preview.parentElement.querySelector('[data-texture-error]')?.remove();
      renderAvatar(preview, look, { frame });
    });
  }).catch(() => {
    if (generation !== wardrobePreviewGeneration || !preview.isConnected) return;
    let status = preview.parentElement.querySelector('[data-texture-error]');
    if (!status) {
      status = document.createElement('p');
      status.dataset.textureError = '';
      status.setAttribute('role', 'status');
      preview.after(status);
    }
    status.textContent = 'This look could not load. Your previous preview is unchanged. ';
    const retry = document.createElement('button');
    retry.type = 'button';
    retry.className = 'text-link';
    retry.textContent = 'Retry';
    retry.onclick = () => queueWardrobePreview(preview, look, frame);
    status.append(retry);
  });
}

let closetPage = 1;

function paginateCloset(pieces) {
  const pager = pieces.parentElement.querySelector('[data-closet-pagination]');
  if (!pager) return;
  const cards = [...pieces.children].filter(card => card.matches('article'));
  const columns = Number(getComputedStyle(pieces).getPropertyValue('--closet-columns')) || 1;
  const pageSize = columns * 3;
  const pages = Math.max(1, Math.ceil(cards.length / pageSize));
  closetPage = Math.min(closetPage, pages);
  cards.forEach((card, index) => {
    card.hidden = Math.floor(index / pageSize) + 1 !== closetPage;
  });
  pager.hidden = pages <= 1;
  pager.innerHTML = pages <= 1 ? '' : [
    `<button type="button" data-closet-page="${closetPage - 1}" aria-label="Previous page" ${closetPage === 1 ? 'disabled' : ''}>&larr;</button>`,
    ...Array.from({length: pages}, (_, index) => {
      const page = index + 1;
      return `<button type="button" data-closet-page="${page}" aria-label="Page ${page}" ${page === closetPage ? 'aria-current="page"' : ''}>${page}</button>`;
    }),
    `<button type="button" data-closet-page="${closetPage + 1}" aria-label="Next page" ${closetPage === pages ? 'disabled' : ''}>&rarr;</button>`,
  ].join('');
}

function selectClosetCategory(categoryId) {
  ++wardrobePreviewGeneration;
  cancelAnimationFrame(wardrobePreviewTask);
  const pieces = main.querySelector('#wardrobe-pieces');
  if (!pieces) return;
  const content = pieces.closest('.builder-category-content');
  if (content && pieces.dataset.wardrobeCategory !== categoryId) content.scrollTop = 0;
  for (const button of main.querySelectorAll('[data-category]')) {
    button.setAttribute('aria-pressed', String(button.dataset.category === categoryId));
  }
  const heading = main.querySelector('[data-builder-category-heading]');
  if (heading) heading.textContent = wardrobeCategories.find(category => category.id === categoryId)?.label ?? '';
  heading?.closest('.builder-wardrobe-layout').classList.toggle('show-category-pieces', builderCategoryOpen);
  pieces.classList.toggle('is-hair', ['hair', 'lips'].includes(categoryId));
  pieces.dataset.wardrobeCategory = categoryId;
  const accessoryGroup = main.querySelector('[data-accessory-filters]');
  accessoryGroup.hidden = categoryId !== 'accessories';
  for (const button of accessoryGroup.querySelectorAll('[data-accessory-filter]')) {
    button.setAttribute('aria-pressed', String(button.dataset.accessoryFilter === accessoryFilter));
  }
  const builder = Boolean(heading);
  const saved = closetView.items.filter(item => item.category === categoryId &&
    (categoryId !== 'accessories' || accessoryType(item) === accessoryFilter));
  pieces.innerHTML = categoryId === 'lips' ? lipWardrobe() : categoryId === 'hair' ? hairWardrobe() : renderClosetPieces(categoryId, builder, builder ? builderAvatar() : undefined, accessoryFilter);
  if (categoryId === 'lips') {
    warmAvatarChoices(builderAvatar(), 'lips');
    updateWardrobeHair();
    return;
  }
  if (categoryId === 'hair') {
    warmAvatarChoices(builderAvatar(), 'hair');
    updateWardrobeHair();
  } else {
    appendSavedClosetPieces(pieces, saved, !builder, builder ? builderAvatar() : undefined);
    if (!builder) paginateCloset(pieces);
    if (!pieces.firstElementChild) pieces.innerHTML = '<p>No pieces in this category yet.</p>';
    const avatar = main.querySelector('[data-saved-avatar]');
    if (avatar) renderAvatar(avatar, builderAvatar());
  }
}

function saveDraft() {
  if (studio.completed || studio.step === 6) studio.avatar = normalizeAvatar(draft);
  studio.pending = studio.completed ? null : normalizeAvatar(draft);
  persistStudio();
}

function refreshCharacter() {
  const frameButton = main.querySelector('[data-frame]');
  renderAvatar(main.querySelector('[data-character]'), draft, { frame: frameButton && faceFrame ? 'face' : 'full' });
  if (frameButton) frameButton.setAttribute('aria-pressed', String(faceFrame));
}

main.addEventListener('toggle', event => {
  if (!event.target.matches('details[data-account-deletion][open]')) return;
  accountMessage = '';
  renderDeletionPanel();
  void connectAccount();
}, true);

main.addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button) return;

  if (button.matches('[data-builder-done]')) {
    const dialog = main.querySelector('.outfit-dialog');
    dialog.querySelector('[data-outfit-links]').hidden = true;
    const shopButton = dialog.querySelector('[data-shop-outfit]');
    shopButton.setAttribute('aria-expanded', 'false');
    shopButton.closest('.outfit-actions').classList.remove('has-links');
    dialog.querySelector('[data-outfit-status]').textContent = '';
    dialog.showModal();
    return;
  }
  if (button.matches('[data-shop-outfit]')) {
    const links = main.querySelector('[data-outfit-links]');
    if (button.getAttribute('aria-expanded') === 'true') {
      links.hidden = true;
      button.setAttribute('aria-expanded', 'false');
      button.closest('.outfit-actions').classList.remove('has-links');
      return;
    }
    outfitLinks(links, builderAvatar());
    links.hidden = false;
    button.setAttribute('aria-expanded', 'true');
    button.closest('.outfit-actions').classList.add('has-links');
    return;
  }
  if (button.dataset.closetPage) {
    closetPage = Number(button.dataset.closetPage);
    paginateCloset(main.querySelector('.closet-paged-grid'));
    main.querySelector('[data-closet-pagination] [aria-current="page"]')?.focus();
    return;
  }
  if (button.matches('[data-category], [data-accessory-filter]')) closetPage = 1;

  if (button.dataset.accountAction) {
    void runAccountAction(button.dataset.accountAction);
    return;
  }
  if (button.dataset.garmentSource) {
    void showGarmentSource(button);
    return;
  }
  if (button.hasAttribute('data-builder-reset')) {
    builderSelections = null;
    studio.wardrobe = null;
    persistStudio();
    builderCategoryOpen = false;
    selectClosetCategory('tops');
    for (const panel of main.querySelectorAll('.builder-wardrobe, .builder-category-rail, .builder-category-content')) {
      panel.scrollTop = 0;
    }
    main.querySelector('[data-texture-error]')?.remove();
    return;
  }
  if (button.dataset.tryPiece) {
    const id = button.dataset.tryPiece;
    const { category: slotGroup, slot } = avatarAssets[id];
    const look = builderAvatar();
    const next = setAvatarSlot(look, slotGroup, slot, equippedPiece(look, avatarAssets[id]) === id ? null : id);
    builderSelections = { clothing: next.clothing, accessories: next.accessories, shoes: next.shoes };
    for (const option of main.querySelectorAll('[data-try-piece]')) {
      const pieceId = option.dataset.tryPiece;
      const asset = avatarAssets[pieceId];
      option.setAttribute('aria-pressed', String(equippedPiece(next, asset) === pieceId));
    }
    renderAvatar(main.querySelector('[data-saved-avatar]'), next);
    return;
  }
  const { category, skin } = button.dataset;
  if (button.hasAttribute('data-builder-categories-back')) {
    builderCategoryOpen = false;
    const rail = button.closest('.builder-wardrobe-layout');
    rail.classList.remove('show-category-pieces');
    rail.querySelector('[data-category][aria-pressed="true"]')?.focus({ preventScroll: true });
    return;
  }
  if (category) {
    const layout = button.closest('.builder-wardrobe-layout');
    if (layout) builderCategoryOpen = true;
    selectClosetCategory(category);
    const back = layout?.querySelector('[data-builder-categories-back]');
    if (back?.getClientRects().length) back.focus({ preventScroll: true });
  }
  const selectedAccessory = button.dataset.accessoryFilter;
  if (Object.hasOwn(accessoryFilters, selectedAccessory)) {
    accessoryFilter = selectedAccessory;
    selectClosetCategory('accessories');
  }
  const { hairStyle, hairColour } = button.dataset;
  if (button.dataset.lipSection) {
    for (const option of button.closest('.lip-controls').querySelectorAll('[data-lip-section]')) {
      option.setAttribute('aria-pressed', String(option === button));
    }
    return;
  }
  if (button.dataset.lipSlot) {
    const slot = button.dataset.lipSlot;
    if (!['lipBase', 'lipLiner'].includes(slot) || !Object.hasOwn(lipColours, button.dataset.lipColour)) return;
    studio.wardrobe = normalizeWardrobeHair({ ...wardrobeAvatar(), [slot]: button.dataset.lipColour });
    if (builderSelections) builderSelections[slot] = button.dataset.lipColour;
    persistStudio();
    const look = builderAvatar();
    for (const option of main.querySelectorAll('[data-lip-slot]')) {
      option.setAttribute('aria-pressed', String(look[option.dataset.lipSlot] === option.dataset.lipColour));
    }
    updateWardrobeHair();
    return;
  }
  if (button.dataset.hairSection) {
    const wardrobe = button.closest('.hair-wardrobe');
    for (const option of wardrobe.querySelectorAll('[data-hair-section]')) {
      option.setAttribute('aria-pressed', String(option === button));
    }
    for (const panel of wardrobe.querySelectorAll('[data-hair-panel]')) {
      panel.hidden = panel.dataset.hairPanel !== button.dataset.hairSection;
    }
    if (button.dataset.hairSection === 'styles') updateHairControls(wardrobeAvatar());
    return;
  }
  if (hairStyle || hairColour || button.hasAttribute('data-hair-reset')) {
    const look = wardrobeAvatar();
    studio.wardrobe = button.hasAttribute('data-hair-reset') ? normalizeWardrobeHair({
      ...look, hair: studio.avatar.hair, colour: studio.avatar.colour,
    }) : normalizeWardrobeHair({
      ...look, hair: hairStyle ?? look.hair, colour: hairColour ?? look.colour,
    });
    persistStudio();
    updateWardrobeHair();
  }
  if ((editingAvatar || (!studio.completed && studio.step === 3)) && Object.hasOwn(bodyProportions, button.dataset.bodySize)) {
    draft = normalizeAvatar({ ...draft, bodySize: button.dataset.bodySize });
    faceFrame = false;
    if (!editingAvatar) {
      studio.bodyChosen = true;
      saveDraft();
      main.querySelector('[data-body-choice-status]').textContent = '';
    }
    for (const option of main.querySelectorAll('[data-body-size]')) {
      option.setAttribute('aria-pressed', String(option.dataset.bodySize === draft.bodySize));
    }
    refreshCharacter();
  }
  if (skin || button.hasAttribute('data-reset')) {
    draft = normalizeAvatar({ ...draft, skin: skin ?? 'Bronze' });
    for (const option of main.querySelectorAll('[data-skin]')) {
      option.setAttribute('aria-pressed', String(option.dataset.skin === draft.skin));
    }
    refreshCharacter();
    if (!editingAvatar) saveDraft();
  }
  if (button.hasAttribute('data-frame')) {
    faceFrame = !faceFrame;
    refreshCharacter();
  }
  if (!studio.completed && button.hasAttribute('data-back') && studio.step > 0) {
    studio.step -= 1;
    persistStudio();
    render(true);
  }
  if (!studio.completed && studio.step === 5 && ['2', '3', '4'].includes(button.dataset.editStep)) {
    studio.step = Number(button.dataset.editStep);
    persistStudio();
    render(true);
  }
});

main.addEventListener('input', event => {
  if (event.target.name !== 'studioName') return;
  studio.name = event.target.value.trim().slice(0, 50);
  event.target.setCustomValidity(studio.name || !event.target.value ? '' : 'Enter your preferred name.');
  persistStudio();
});

main.addEventListener('submit', async event => {
  const closetForm = event.target.closest('[data-closet-move], [data-closet-import], [data-closet-delete]');
  if (closetForm) {
    event.preventDefault();
    const view = closetView;
    if (view.saving || !['cloud', 'local'].includes(view.mode)) return;
    const importing = closetForm.hasAttribute('data-closet-import');
    const deleting = closetForm.hasAttribute('data-closet-delete');
    const category = importing || deleting ? activeClosetCategory() : new FormData(closetForm).get('category');
    if (!closetCategories.some(entry => entry.id === category)) return;
    const status = main.querySelector('[data-closet-status]');
    const items = view.store ? view.items : readCloset();
    const id = deleting ? closetForm.dataset.closetDelete : closetForm.dataset.closetMove;
    const existing = items.find(item => item.id === id);
    if (!importing && !existing) {
      status.textContent = 'This piece is no longer available.';
      return;
    }
    view.saving = true;
    const submit = closetForm.querySelector('button[type="submit"]');
    submit.disabled = true;
    let localCopyKept = false;
    try {
      if (importing) {
        if (!view.store) return;
        const savedIds = new Set(items.map(item => item.id));
        await view.store.import(readCloset().filter(item => !savedIds.has(item.id)));
        view.items = await view.store.list();
      } else if (deleting) {
        if (view.store) await view.store.remove(existing.id);
        const localItems = readCloset();
        if (localItems.some(item => item.id === existing.id)) {
          try {
            writeCloset(localItems.filter(item => item.id !== existing.id));
          } catch (error) {
            if (!view.store) throw error;
            localCopyKept = true;
          }
        }
        view.items = items.filter(item => item.id !== existing.id);
      } else {
        const updated = items.map(item => item.id === existing.id ? { ...item, category } : item);
        if (!view.store) writeCloset(updated);
        else await view.store.move(existing.id, category);
        view.items = updated;
      }
    } catch {
      status.textContent = 'Could not save your closet change. Please try again.';
      return;
    } finally {
      view.saving = false;
      submit.disabled = false;
    }
    if (closetView !== view) return;
    render(false, category);
    main.querySelector(`[data-category="${category}"]`).focus();
    main.querySelector('[data-closet-status]').textContent = deleting
      ? (localCopyKept ? 'Deleted from your account. The browser copy could not be removed.' : 'Piece deleted.')
      : importing ? 'Browser pieces added to your account.' : 'Piece moved.';
    return;
  }
  const accountForm = event.target.dataset.accountForm;
  if (accountForm) {
    event.preventDefault();
    const field = event.target.elements[accountForm];
    void runAccountAction(accountForm, field.value.trim());
    return;
  }
  if (!event.target.hasAttribute('data-studio-form')) return;
  event.preventDefault();
  if (editingAvatar) {
    saveDraft();
    if (storageFailed) render();
    else location.hash = 'profile';
    return;
  }

  if (studio.step === 2) {
    const field = event.target.elements.studioName;
    studio.name = field.value.trim().slice(0, 50);
    if (!studio.name) {
      field.setCustomValidity('Enter your preferred name.');
      field.reportValidity();
      return;
    }
  }
  if (studio.step === 3 && !studio.bodyChosen) {
    main.querySelector('[data-body-choice-status]').textContent = 'Choose a body size to continue.';
    main.querySelector('[data-body-size]').focus();
    return;
  }
  if (studio.step === studioTitles.length - 1) {
    studio.completed = true;
    saveDraft();
    if (location.hash !== '#home') location.replace('#home');
    render(true);
    return;
  } else {
    studio.step += 1;
  }
  saveDraft();
  render(true);
});

window.addEventListener('resize', () => {
  const pieces = main.querySelector('.closet-paged-grid');
  if (pieces) paginateCloset(pieces);
});

window.addEventListener('hashchange', () => {
  menuToggle.setAttribute('aria-expanded', 'false');
  builderCategoryOpen = false;
  closetView = { mode: 'loading', items: [] };
  render(true);
  openClosetRoute();
});
render();
openClosetRoute();

function updateWardrobeHair() {
  let preview = main.querySelector('[data-saved-avatar]');
  const look = preview ? builderAvatar() : wardrobeAvatar();
  if (!preview) {
    const wardrobe = main.querySelector('.hair-wardrobe, .lip-wardrobe');
    if (!wardrobe) return;
    preview = wardrobe.querySelector('[data-hair-preview]');
    if (!preview) {
      preview = document.createElement('div');
      preview.dataset.hairPreview = '';
      wardrobe.prepend(preview);
    }
  }
  queueWardrobePreview(preview, look);
  updateHairControls(look);
}

function updateHairControls(look) {
  for (const button of main.querySelectorAll('[data-hair-colour]')) {
    button.setAttribute('aria-pressed', String(button.dataset.hairColour === look.colour));
  }
  for (const button of main.querySelectorAll('[data-hair-style]')) {
    const hair = button.dataset.hairStyle;
    button.setAttribute('aria-pressed', String(hair === look.hair));
  }
}
