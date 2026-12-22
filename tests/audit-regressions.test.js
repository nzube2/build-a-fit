const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const read = name => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');
const app = read('src/app.js');
function section(source, start, end) {
  return source.slice(source.indexOf(start), source.indexOf(end, source.indexOf(start)));
}
function avatarContext(mobile, Image) {
  const c = vm.createContext({ URL, Image, matchMedia: () => ({ matches: mobile }), localStorage: { getItem: () => null } });
  for (const file of ['closet', 'hair', 'hair-sprite-bounds', 'avatar-state', 'wearable-preview', 'avatar', 'studio']) {
    vm.runInContext(read(`src/${file}.js`), c);
  }
  return c;
}
for (const mobile of [false, true]) {
  const platform = mobile ? 'mobile' : 'desktop';
  test(`${platform}: failed textures reject, leave cache, and can be retried`, async () => {
    let fail = true;
    class Image {
      naturalWidth = 64; naturalHeight = 64;
      decode() { return fail ? Promise.reject(Error('offline')) : Promise.resolve(); }
    }
    const c = avatarContext(mobile, Image);
    await assert.rejects(vm.runInContext("prepareAvatarTextures({hair:'bob',colour:'Copper',lipBase:'Red'})", c), /offline/);
    assert.equal(vm.runInContext('avatarTextureCache.size', c), 0);
    fail = false;
    await vm.runInContext("prepareAvatarTextures({hair:'bob',colour:'Copper',lipBase:'Red'})", c);
    assert.ok(vm.runInContext('avatarTextureCache.size', c) > 0);
  });
  test(`${platform}: resetting hair preserves the chosen lip combo`, () => {
    const c = avatarContext(mobile);
    vm.runInContext(`studio.wardrobe=normalizeWardrobeHair({hair:'bob',colour:'Copper',lipBase:'Red',lipLiner:'Brown'});
      const button={hasAttribute:()=>true};const hairStyle=undefined,hairColour=undefined;
      function updateWardrobeHair(){};function persistStudio(){}`, c);
    vm.runInContext(section(app, "  if (hairStyle || hairColour", '  if ((editingAvatar'), c);
    assert.equal(vm.runInContext('wardrobeAvatar().hair', c), 'original');
    assert.equal(vm.runInContext('wardrobeAvatar().lipBase', c), 'Red');
    assert.equal(vm.runInContext('wardrobeAvatar().lipLiner', c), 'Brown');
  });
}
test('local closet remains available during account loading and after failure', async () => {
  let rejectAccount;
  const local = [{ id: 'local-piece' }];
  const c = vm.createContext({
    readCloset: () => local, getAccountClient: () => new Promise((_, reject) => { rejectAccount = reject; }),
    main: { querySelector: () => true }, render() {}, activeClosetCategory() { return 'tops'; },
  });
  vm.runInContext('let closetView={mode:"loading",items:[]};', c);
  vm.runInContext(section(app, 'async function loadCloset()', 'function openClosetRoute()'), c);
  const pending = vm.runInContext('loadCloset()', c);
  assert.equal(vm.runInContext('closetView.items[0].id', c), 'local-piece');
  rejectAccount(Error('SDK unavailable'));
  await pending;
  assert.equal(vm.runInContext('closetView.mode', c), 'local');
  assert.equal(vm.runInContext('closetView.accountUnavailable', c), true);
  assert.equal(vm.runInContext('closetView.store', c), undefined);
});
test('cloud restore discards transient builder clothes and lipstick', () => {
  const c = avatarContext(false);
  vm.runInContext('const previousStudioKey="previous";let builderSelections={clothing:{top:"mint-scoop-tank"},lipBase:"Red"};localStorage.setItem=()=>{};', c);
  vm.runInContext(section(read('src/account.js'), 'function applyStudioSnapshot(', 'function accountRedirectUrl()'), c);
  vm.runInContext('applyStudioSnapshot({name:"Restored",avatar:normalizeAvatar({}),wardrobe:null})', c);
  assert.equal(vm.runInContext('builderSelections', c), null);
});
test('undoing a local restore also clears temporary builder overrides', async () => {
  const c = avatarContext(false);
  vm.runInContext(`const previousStudioKey='previous';let accountMessage='';
    let builderSelections={lipBase:'Red'};
    localStorage.getItem=()=>JSON.stringify({completed:true,name:'Previous',avatar:{},wardrobe:null});
    localStorage.setItem=()=>{};`, c);
  vm.runInContext(section(read('src/account.js'), 'async function runSignedInAction(', 'function accountDeletionSection()'), c);
  await vm.runInContext("runSignedInAction('restore-previous')", c);
  assert.equal(vm.runInContext('builderSelections', c), null);
  assert.equal(vm.runInContext('studio.name', c), 'Previous');
});
test('My Closet lip category creates a face preview', () => {
  let queued = false;
  const preview = {};
  const wardrobe = { querySelector: () => null, prepend: node => assert.equal(node, preview) };
  const c = vm.createContext({
    main: { querySelector: selector => selector === '[data-saved-avatar]' ? null : wardrobe },
    document: { createElement: () => { preview.dataset = {}; return preview; } },
    wardrobeAvatar: () => ({ lipBase: 'Red' }), updateHairControls() {},
    queueWardrobePreview: (node, look) => { queued = node === preview && look.lipBase === 'Red'; },
  });
  vm.runInContext(section(app, 'function updateWardrobeHair()', 'function updateHairControls('), c);
  vm.runInContext('updateWardrobeHair()', c);
  assert.equal(queued, true);
});

test('preview failure retains artwork, offers Retry, and ignores stale requests', async () => {
  let fail = true, renders = 0, status;
  const preview = {
    isConnected: true,
    parentElement: { querySelector: () => status },
    after: node => { status = node; },
  };
  const c = vm.createContext({
    cancelAnimationFrame() {}, requestAnimationFrame(fn) { fn(); return 1; },
    prepareAvatarTextures: () => fail ? Promise.reject(Error('offline')) : Promise.resolve(),
    renderAvatar() { renders++; },
    document: { createElement: () => ({ dataset: {}, setAttribute() {}, append(node) { this.retry = node; }, remove() { status = undefined; } }) },
  });
  vm.runInContext(section(app, 'let wardrobePreviewTask =', 'function selectClosetCategory('), c);
  c.preview = preview;
  vm.runInContext('queueWardrobePreview(preview,{})', c);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(renders, 0);
  assert.equal(status.retry.textContent, 'Retry');
  fail = false;
  status.retry.onclick();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(renders, 1);
  assert.equal(status, undefined);
  vm.runInContext('queueWardrobePreview(preview,{});++wardrobePreviewGeneration', c);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(renders, 1);
});

test('My Closet limits each page to three rows and clamps after a resize', () => {
  const cards = Array.from({ length: 29 }, () => ({ matches: () => true }));
  const pager = {};
  const pieces = { children: cards, parentElement: { querySelector: () => pager } };
  let columns = 2;
  const c = vm.createContext({
    pieces,
    getComputedStyle: () => ({ getPropertyValue: () => String(columns) }),
  });
  vm.runInContext(section(app, 'let closetPage =', 'function selectClosetCategory('), c);
  vm.runInContext('closetPage = 5; paginateCloset(pieces)', c);
  assert.equal(cards.filter(card => !card.hidden).length, 5);
  assert.match(pager.innerHTML, /aria-label="Next page" disabled/);
  columns = 4;
  vm.runInContext('paginateCloset(pieces)', c);
  assert.equal(vm.runInContext('closetPage', c), 3);
  assert.equal(cards.filter(card => !card.hidden).length, 5);
});
