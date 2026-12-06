const main = document.querySelector('#view');
const shell = document.querySelector('.shell');
const navigation = document.querySelectorAll('nav a');
const extensionPanel = window.parent !== window && new URLSearchParams(location.search).get('surface') === 'extension';
const extensionSnipLink = extensionPanel ? closetProductUrl(new URLSearchParams(location.search).get('snip')) : '';
shell.classList.toggle('is-extension-panel', extensionPanel);
let closetView = { mode: 'loading', items: [] };
let watchingClosetAccount = false;
let builderSelections = null;
const closetWearableAssets = new Set();
const wearableDrafts = new WeakMap();
const garmentProcessors = new Map();
const closetVectorUrls = new Map();
let draftVectorUrl;

function closetGarmentProcessor() {
  const scope = closetView.userId ?? 'guest';
  if (!garmentProcessors.has(scope)) {
    garmentProcessors.set(scope, createGarmentProcessor({ store: createGarmentAssetStore(scope) }));
  }
  return garmentProcessors.get(scope);
}

async function showGarmentSource(button) {
  const result = button.nextElementSibling;
  if (result.hasChildNodes()) {
    result.replaceChildren();
    return;
  }
  button.disabled = true;
  try {
    const record = await closetGarmentProcessor().get(button.dataset.garmentSource);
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
    if (blob && record.vectorFit === garment.vectorFit) {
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

async function previewClosetWearable(form) {
  const { url, photo } = form.elements;
  const file = photo.files[0] ?? garmentSnips.get(form);
  if (!url.reportValidity()) return null;
  const status = form.querySelector('[data-wearable-status]');
  const preview = form.querySelector('[data-wearable-preview]');
  const extensionLink = form.querySelector('[data-open-extension-snip]');
  if (extensionLink) {
    delete extensionLink.dataset.toolbarFallback;
    extensionLink.textContent = 'Open in Chrome extension';
    const product = closetProductUrl(url.value.trim());
    extensionLink.hidden = !product;
    if (product) extensionLink.href = product;
  }
  const button = form.querySelector('[data-preview-wearable]');
  const input = { url: url.value.trim(), file, vectorise: true };
  const request = new AbortController();
  wearableDrafts.get(form)?.request?.abort();
  wearableDrafts.set(form, { request });
  button.disabled = true;
  preview.hidden = true;
  try {
    const asset = await closetGarmentProcessor().process(input, {
      signal: request.signal,
      onProgress: stage => {
        status.textContent = {
          'reading-image': 'Reading the product…',
          'preparing-image': 'Preparing the product image…',
          classifying: 'Checking for a compatible fit…',
          illustrating: 'Preparing the illustration…',
        }[stage];
      },
    });
    if (!form.isConnected || wearableDrafts.get(form)?.request !== request) return null;
    const { vectorFit, classification, processed, reason } = asset;
    wearableDrafts.set(form, { asset });
    if (draftVectorUrl) URL.revokeObjectURL(draftVectorUrl);
    if (processed.vector) draftVectorUrl = URL.createObjectURL(processed.vector);
    if (vectorFit) {
      const piece = avatarAssets[vectorFit];
      const parts = registerVectorWearable('wearable-draft', vectorFit, draftVectorUrl);
      try {
        const avatar = wardrobeAvatar();
        renderAvatar(preview, setAvatarSlot(avatar, piece.category, piece.slot, 'wearable-draft'), { id: 'wearable-draft-preview' });
      } finally {
        parts.forEach(part => delete avatarAssets[part]);
      }
      preview.hidden = false;
      status.textContent = 'Your garment is ready to try on. Save piece to keep it.';
    } else {
      form.querySelector('[data-garment-snip]').hidden = false;
      if (processed.vector) {
        const cutout = document.createElement('img');
        cutout.src = draftVectorUrl;
        cutout.alt = 'Traced garment cutout';
        cutout.style.maxWidth = '12rem';
        preview.replaceChildren(cutout);
        preview.hidden = false;
      }
      status.textContent = reason === 'no-cutout'
        ? 'Could not isolate the garment. Try a front-facing photo on a plain background or snip a screenshot.'
        : 'This cutout does not have a supported avatar fit yet.';
      if (classification.category) status.textContent += ' You can save it as a closet reference.';
    }
    return asset;
  } catch (error) {
    if (!request.signal.aborted) {
      status.textContent = error.message || 'Could not prepare this garment. Try again.';
      if (error.code === 'product-image-unavailable') form.querySelector('[data-garment-snip]').hidden = false;
    }
    return null;
  } finally {
    button.disabled = false;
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
  const status = main.querySelector('[data-closet-status]');
  if (!status) return;
  status.textContent = {
    loading: 'Checking your account…',
    local: 'Saved on this browser. Sign in to access your shared closet.',
    error: 'Could not load your shared closet. Reload the page to try again.',
  }[closetView.mode] ?? '';
  if (closetView.mode === 'local') {
    const link = document.createElement('a');
    link.href = '#account';
    link.className = 'text-link';
    link.textContent = ' Account & backup';
    status.append(link);
  }
  for (const button of main.querySelectorAll('[data-closet-add] button, [data-closet-move] button')) {
    button.disabled = ['loading', 'error'].includes(closetView.mode);
  }
}

async function loadCloset() {
  const view = { mode: 'loading', items: [] };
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
    const processor = closetView === view ? closetGarmentProcessor() : null;
    if (processor) await Promise.all(view.items.filter(item => item.garment?.vectorFit).map(async ({ garment }) => {
      const record = await processor.get(garment.assetId).catch(() => null);
      if (record) view.vectors.set(garment.assetId, record);
    }));
  } catch {
    view.mode = 'error';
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

function render(moveFocus = false, categoryId = closetCategories[0].id) {
  if (draftVectorUrl) {
    URL.revokeObjectURL(draftVectorUrl);
    draftVectorUrl = null;
  }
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
    const addForm = main.querySelector('[data-closet-add]');
    if (addForm) {
      bindGarmentSnip(addForm, previewClosetWearable);
      if (extensionPanel) {
        addForm.closest('details').open = true;
        addForm.querySelector('[data-garment-snip]').hidden = false;
        if (extensionSnipLink) {
          addForm.elements.url.value = extensionSnipLink;
          addForm.querySelector('[data-wearable-status]').textContent = 'Choose Snip shopping tab and select the product page.';
        }
      }
    }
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

function selectClosetCategory(categoryId) {
  const pieces = main.querySelector('#wardrobe-pieces');
  if (!pieces) return;
  for (const button of main.querySelectorAll('[data-category]')) {
    button.setAttribute('aria-pressed', String(button.dataset.category === categoryId));
  }
  const heading = main.querySelector('[data-builder-category-heading]');
  if (heading) heading.textContent = wardrobeCategories.find(category => category.id === categoryId)?.label ?? '';
  pieces.classList.toggle('is-hair', categoryId === 'hair');
  const builder = Boolean(heading);
  const saved = closetView.items.filter(item => item.category === categoryId);
  pieces.innerHTML = categoryId === 'hair' ? hairWardrobe() : renderClosetPieces(categoryId, builder, builder ? builderAvatar() : undefined);
  if (categoryId === 'hair') {
    updateWardrobeHair();
  } else {
    appendSavedClosetPieces(pieces, saved, !builder, builder ? builderAvatar() : undefined);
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

  if (button.dataset.accountAction) {
    void runAccountAction(button.dataset.accountAction);
    return;
  }
  if (button.hasAttribute('data-preview-wearable')) {
    void previewClosetWearable(button.form);
    return;
  }
  if (button.dataset.garmentSource) {
    void showGarmentSource(button);
    return;
  }
  if (button.dataset.tryPiece) {
    const id = button.dataset.tryPiece;
    const { category: slotGroup, slot } = avatarAssets[id];
    const look = builderAvatar();
    const next = setAvatarSlot(look, slotGroup, slot, look[slotGroup][slot] === id ? null : id);
    builderSelections = { clothing: next.clothing, accessories: next.accessories };
    for (const option of main.querySelectorAll('[data-try-piece]')) {
      const pieceId = option.dataset.tryPiece;
      const asset = avatarAssets[pieceId];
      option.setAttribute('aria-pressed', String(next[asset.category][asset.slot] === pieceId));
    }
    renderAvatar(main.querySelector('[data-saved-avatar]'), next);
    return;
  }
  const { category, skin } = button.dataset;
  if (category) selectClosetCategory(category);
  const { hairStyle, hairColour } = button.dataset;
  if (hairStyle || hairColour || button.hasAttribute('data-hair-reset')) {
    const look = wardrobeAvatar();
    studio.wardrobe = button.hasAttribute('data-hair-reset') ? null : normalizeWardrobeHair({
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
  const wearableForm = event.target.closest('[data-closet-add]');
  if (wearableForm) {
    wearableDrafts.get(wearableForm)?.request?.abort();
    wearableDrafts.delete(wearableForm);
    if (event.target.name !== 'screenshot') garmentSnips.delete(wearableForm);
    if (draftVectorUrl) {
      URL.revokeObjectURL(draftVectorUrl);
      draftVectorUrl = null;
    }
    wearableForm.querySelector('[data-wearable-preview]').hidden = true;
    wearableForm.querySelector('[data-wearable-status]').textContent = '';
  }
  if (event.target.name !== 'studioName') return;
  studio.name = event.target.value.trim().slice(0, 50);
  event.target.setCustomValidity(studio.name || !event.target.value ? '' : 'Enter your preferred name.');
  persistStudio();
});

main.addEventListener('submit', async event => {
  const closetForm = event.target.closest('[data-closet-add], [data-closet-move], [data-closet-import]');
  if (closetForm) {
    event.preventDefault();
    const view = closetView;
    if (view.saving || !['cloud', 'local'].includes(view.mode)) return;
    const importing = closetForm.hasAttribute('data-closet-import');
    const moving = closetForm.hasAttribute('data-closet-move');
    let garment = wearableDrafts.get(closetForm)?.asset;
    const adding = closetForm.hasAttribute('data-closet-add');
    if (adding && !garment) {
      view.saving = true;
      try { garment = await previewClosetWearable(closetForm); }
      finally { view.saving = false; }
      if (!garment || closetView !== view || !closetForm.isConnected) return;
    }
    const fields = new FormData(closetForm);
    const category = adding ? garment.classification.category : importing ? activeClosetCategory() : fields.get('category');
    if (adding && !category) {
      closetForm.querySelector('[data-wearable-status]').textContent = 'Could not identify the garment category. Try a clearer photo or crop.';
      return;
    }
    if (!importing && !closetCategories.some(entry => entry.id === category)) return;
    const status = main.querySelector('[data-closet-status]');
    const items = view.store ? view.items : readCloset();
    const existing = items.find(item => item.id === closetForm.dataset.closetMove);
    if (moving && !existing) {
      status.textContent = 'This piece is no longer available.';
      return;
    }
    const piece = adding ? makeClosetPiece({ name: garment.source.name, url: garment.source.url, category, garment }) : null;
    if (!moving && !importing && !piece) {
      status.textContent = 'Could not save this garment. Try another photo or shopping link.';
      return;
    }
    if (piece && items.some(item => item.id === piece.id)) {
      status.textContent = 'This garment is already in My Closet.';
      return;
    }
    view.saving = true;
    const submit = closetForm.querySelector('button[type="submit"]');
    submit.disabled = true;
    try {
      if (importing) {
        if (!view.store) return;
        const savedIds = new Set(items.map(item => item.id));
        await view.store.import(readCloset().filter(item => !savedIds.has(item.id)));
        view.items = await view.store.list();
      } else {
        const updated = moving ? items.map(item => item.id === existing.id ? { ...item, category } : item) : [...items, piece];
        if (!view.store) writeCloset(updated);
        else if (moving) await view.store.move(existing.id, category);
        else await view.store.add(piece);
        view.items = updated;
        if (garment?.vectorFit) {
          view.vectors ??= new Map();
          view.vectors.set(garment.id, garment);
        }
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
    main.querySelector('[data-closet-status]').textContent = importing ? 'Browser pieces added to your account.' : moving ? 'Piece moved.' : 'Piece saved.';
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

window.addEventListener('hashchange', () => {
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
    const wardrobe = main.querySelector('.hair-wardrobe');
    preview = wardrobe.querySelector('[data-hair-preview]');
    if (!preview) {
      preview = document.createElement('div');
      preview.dataset.hairPreview = '';
      wardrobe.prepend(preview);
    }
  }
  renderAvatar(preview, look, { frame: 'face' });
  updateHairControls(look);
}

function updateHairControls(look) {
  for (const button of main.querySelectorAll('[data-hair-colour]')) {
    button.setAttribute('aria-pressed', String(button.dataset.hairColour === look.colour));
  }
  for (const button of main.querySelectorAll('[data-hair-style]')) {
    const hair = button.dataset.hairStyle;
    button.setAttribute('aria-pressed', String(hair === look.hair));
    renderAvatar(button.firstElementChild, { ...look, hair }, { frame: 'face', id: 'hair-tile-' + hair });
  }
}
