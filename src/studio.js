const studioKey = 'build-a-fit.studio.v2';
const studioTitles = ['Welcome', 'The studio', 'Profile', 'Body size', 'Skin tone', 'Review', 'Digital closet'];

function readStudio() {
  let saved;
  try { saved = JSON.parse(localStorage.getItem(studioKey)); } catch {}
  return normalizeStudioRecord(saved);
}

function normalizeStudioRecord(saved) {
  const name = typeof saved?.name === 'string' ? saved.name.trim().slice(0, 50) : '';
  const completed = saved?.completed === true;
  const bodyChosen = saved?.bodyChosen === true || completed;
  let step = Number.isInteger(saved?.step) && studioTitles[saved.step] ? saved.step : 0;
  if (!completed && !name) step = Math.min(step, 2);
  if (!completed && !bodyChosen) step = Math.min(step, 3);
  return {
    completed, bodyChosen, step, name,
    avatar: normalizeAvatar(saved?.avatar),
    wardrobe: saved?.wardrobe ? normalizeWardrobeHair(saved.wardrobe) : null,
    pending: saved?.completed ? null : normalizeAvatar(saved?.pending ?? saved?.avatar),
  };
}

const studio = readStudio();
let draft = normalizeAvatar(studio.pending ?? studio.avatar);
let faceFrame = false;
let editingAvatar = false;
let storageFailed = false;

function persistStudio() {
  try {
    localStorage.setItem(studioKey, JSON.stringify(studio));
    storageFailed = false;
  } catch { storageFailed = true; }
}

const submitButton = label => `<button class="button" type="submit">${label}</button>`;
const backButton = '<button class="button secondary" type="button" data-back>Back</button>';
const actions = (...buttons) => `<div class="studio-actions">${buttons.join('')}</div>`;

function characterStage(zoom = false) {
  return `<div class="character-stage">
    <div data-character></div>
    ${zoom ? `<button class="frame-button" type="button" data-frame aria-pressed="${faceFrame}">Face detail</button>` : ''}
  </div>`;
}

function appearanceControls() {
  return `<div class="appearance-controls">
    <h2 id="active-appearance">Skin tone</h2>
    <div class="appearance-options" role="group" aria-labelledby="active-appearance">
      ${Object.entries(skinTones).map(([name, { swatch }]) => `<button type="button" data-skin="${name}"
        aria-pressed="${draft.skin === name}"><span class="swatch" aria-hidden="true" style="--swatch:${swatch}"></span><span>${name}</span></button>`).join('')}
    </div>
    <button class="text-link studio-reset" type="button" data-reset>Reset skin tone</button>
  </div>`;
}
function bodyProportionControls() {
  return `<section class="body-settings" aria-labelledby="body-proportion-heading">
    <h2 id="body-proportion-heading">Body proportions</h2>
    <div class="appearance-options" role="group" aria-labelledby="body-proportion-heading">
      ${Object.entries(bodyProportions).map(([size, label]) => `<button type="button" data-body-size="${size}" aria-pressed="${(editingAvatar || studio.bodyChosen) && draft.bodySize === size}">${label}</button>`).join('')}
    </div>
  </section>`;
}

const studioGuide = [
  {
    title: 'Create an avatar',
    copy: 'Design a character that feels like you.',
    palette: 'lilac',
    art: '<path fill="#e1c4e1" d="M24 82V36a26 26 0 0 1 52 0v46Z"/><path fill="#592d48" d="M23 83c2-15 12-20 27-20s25 5 27 20Z"/><path fill="#a86a4e" d="M43 59h14v9a7 7 0 0 1-14 0Z"/><path fill="#bb795b" d="M33 39a17 17 0 0 1 34 0v8a17 17 0 0 1-34 0Z"/><path fill="#34252f" d="M32 44v-9a18 18 0 0 1 36 0v7l-7-10c-6 6-15 9-29 12Z"/><path fill="none" stroke="#592d48" stroke-width="2" stroke-linecap="round" d="M41 47h3m12 0h3m-12 8q3 2 6 0"/><path fill="none" stroke="#fff8ed" stroke-width="2" stroke-linecap="round" d="M78 23v12m-6-6h12"/>',
  },
  {
    title: 'Build your wardrobe',
    copy: 'Bring your favourite pieces together.',
    palette: 'sage',
    art: '<rect x="21" y="12" width="58" height="72" rx="6" fill="#686a52"/><rect x="27" y="18" width="46" height="52" rx="3" fill="#e8e4cd"/><path d="M30 27h40m-25 8a5 5 0 1 1 8 4l-3 2-13 8h26L50 41" fill="none" stroke="#514b3e" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path fill="#935167" d="m41 47-8 5 4 8 5-3v13h16V57l5 3 4-8-8-5q-9 7-18 0Z"/><path d="M44 77h12" stroke="#e8e4cd" stroke-width="2" stroke-linecap="round"/>',
  },
  {
    title: 'Mix and match',
    copy: 'Try different combinations on your avatar.',
    palette: 'pink',
    art: '<path fill="#6e7052" d="m52 32 20 3 5 47-11 1-5-33-7 32-12-3 7-46Z"/><path d="m51 41 22 3" stroke="#e3e0c4" stroke-width="1.5"/><path fill="#954865" d="m30 15-16 9 6 14 8-5v26h27V33l8 5 6-14-16-9q-12 10-23 0Z" transform="rotate(-10 41 37)"/><path fill="#fff4df" d="m40 28 1.4 3.8 4 .2-3.1 2.6 1 3.9-3.3-2.1-3.4 2.1 1.1-3.9-3.1-2.6 4-.2Z"/><path d="M80 16v12m-6-6h12M23 68v9m-4.5-4.5h9" stroke="#a24970" stroke-width="2" stroke-linecap="round"/>',
  },
  {
    title: 'Save the look',
    copy: 'Revisit your ideas and shop individual pieces when ready.',
    palette: 'blue',
    art: '<rect x="27" y="13" width="44" height="64" rx="4" fill="#6f8195" transform="rotate(12 49 45)"/><rect x="24" y="16" width="43" height="63" rx="4" fill="#fff5e6" transform="rotate(-9 45 47)"/><path fill="#b97891" d="m41 28 4 10 11 19-24 3 6-22-1-9 4-1Z"/><path d="m35 66 18-3" stroke="#6f8195" stroke-width="2" stroke-linecap="round"/><path fill="#71394f" d="M64 37h15v32l-7.5-5L64 69Z"/><path d="m68 50 2.5 2.5L75 48" fill="none" stroke="#fff5e6" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
  },
];

function studioGuideCards() {
  return studioGuide.map(({ title, copy, palette, art }) => `
    <li>
      <div class="studio-guide-art studio-guide-art--${palette}" aria-hidden="true">
        <svg viewBox="0 0 100 94" focusable="false">${art}</svg>
      </div>
      <div class="studio-guide-copy"><h2>${title}</h2><p>${copy}</p></div>
    </li>`).join('');
}

const studioScreens = [
  () => `<div class="studio-split"><div><h1>Welcome to <em>Build a Fit.</em></h1>
    <p class="studio-tagline">Create your look. Save your style. Shop when you're ready.</p>
    <p>Your personal styling studio for experimenting with clothes and putting looks together.</p>
    ${actions(submitButton('Get Started'), '<a class="button secondary" href="#account">Sign in</a>')}</div>${characterStage()}</div>`,
  () => `<h1>Make it yours.</h1><ol class="studio-intro">${studioGuideCards()}</ol>${actions(backButton, submitButton('Continue'))}`,
  () => `<h1>Your profile.</h1><label class="studio-name">Preferred name
    <input name="studioName" autocomplete="nickname" maxlength="50" required></label>${actions(backButton, submitButton('Continue'))}`,
  () => `<h1>Choose your body size.</h1><div class="studio-split studio-editor">${characterStage()}
    <div><p>Choose Small, Medium, or Large to preview your avatar’s proportions.</p>${bodyProportionControls()}<p data-body-choice-status role="status"></p>${actions(backButton, submitButton('Choose Skin Tone'))}</div></div>`,
  () => `<h1>Make it look like you.</h1><div class="studio-split studio-editor">${characterStage(true)}
    <div>${appearanceControls()}${actions(backButton, submitButton('Review Avatar'))}</div></div>`,
  () => `<h1>Meet your avatar.</h1><div class="studio-split">${characterStage()}
    <div><p>Review your base avatar before heading into the studio.</p>
    ${actions(
      '<button class="button secondary" type="button" data-edit-step="2">Edit name</button>',
      '<button class="button secondary" type="button" data-edit-step="3">Edit body size</button>',
      '<button class="button secondary" type="button" data-edit-step="4">Edit skin tone</button>',
      submitButton('Confirm and Save Avatar'),
    )}</div></div>`,
  () => `<h1>Your digital closet.</h1><p>Organise your clothes and accessories by garment type.</p>
    <ul class="studio-closet">${closetCategories.map(({ label }) => `<li>${label}</li>`).join('')}</ul>
    ${actions(backButton, submitButton('Explore My Closet'), '<button class="button secondary" type="submit">I\'ll Do This Later</button>')}`,
];

function studioMarkup(settings = false) {
  return `<section class="studio">
    ${settings ? '' : `<div class="studio-progress"><label>Step ${studio.step + 1} of 7 · ${studioTitles[studio.step]}
    <progress max="7" value="${studio.step + 1}"></progress></label></div>`}
    <form data-studio-form>${settings ? `<h1>Avatar settings.</h1><div class="studio-split studio-editor">${characterStage(true)}
      <div>${appearanceControls()}${bodyProportionControls()}
      ${actions(submitButton('Save Base Avatar'), '<a class="button secondary" href="#profile">Cancel</a>')}</div>
      </div>` : studioScreens[studio.step]()}</form>
      ${settings ? accountDeletionSection() : ''}
      ${storageFailed ? '<p role="status">Browser storage is unavailable. Changes may be lost when you leave.</p>' : ''}
    </section>`;
}

function normalizeWardrobeHair(value) {
  const { hair, colour, lipBase, lipLiner } = normalizeAvatar(value);
  return { hair, colour, lipBase, lipLiner };
}

function wardrobeAvatar() {
  return normalizeAvatar({ ...studio.avatar, ...studio.wardrobe });
}
