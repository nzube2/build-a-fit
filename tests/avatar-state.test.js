const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const context = vm.createContext({ URL });
for (const file of ['closet.js', 'hair.js', 'hair-sprite-bounds.js', 'avatar-state.js', 'wearable-preview.js', 'avatar.js']) {
  const source = fs.readFileSync(path.join(__dirname, '..', 'src', file), 'utf8');
  vm.runInContext(source, context, { filename: file });
}

const { normalizeAvatar, setAvatarSlot, avatarLayerMarkup } = vm.runInContext(
  '({ normalizeAvatar, setAvatarSlot, avatarLayerMarkup })', context,
);

test('the builder tube top replaces the studio shirt and yields to tops and dresses', () => {
  for (const bodySize of ['S', 'M', 'L']) {
    const look = normalizeAvatar({ bodySize, skin: 'Sand' });
    assert.match(avatarLayerMarkup(look, 'studio').body, /relaxed-base/);
    const base = avatarLayerMarkup(look, 'builder', true);
    assert.match(base.body, /tube-base-/);
    assert.match(base['body-skin'], /tube-base-skin-/);
    assert.equal(base.clothing, '');
    for (const clothing of [{ top: 'mint-scoop-tank' }, { dress: 'burgundy-pinstripe-dress' }]) {
      const dressed = normalizeAvatar({ bodySize, clothing });
      assert.match(avatarLayerMarkup(dressed, 'builder', true).clothing, /mint-tank-|burgundy-pinstripe-dress/);
    }
  }
});

test('mobile texture cache evicts by decoded memory and retains recently used textures', async () => {
  class FakeImage {
    naturalWidth = 1024;
    naturalHeight = 1024;
    decode() { return Promise.resolve(); }
  }
  const cacheContext = vm.createContext({ URL, Image: FakeImage, matchMedia: () => ({ matches: true }) });
  for (const file of ['closet.js', 'hair.js', 'hair-sprite-bounds.js', 'avatar-state.js', 'wearable-preview.js', 'avatar.js']) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'src', file), 'utf8'), cacheContext);
  }
  await vm.runInContext(`(async () => {
    await decodeAvatarTexture('a');
    await decodeAvatarTexture('b');
    await decodeAvatarTexture('a');
    await decodeAvatarTexture('c');
  })()`, cacheContext);
  const keys = vm.runInContext('Array.from(avatarTextureCache.keys()).join(",")', cacheContext);
  assert.equal(keys, 'a,c');
  assert.equal(vm.runInContext('[...avatarTextureCache.values()].reduce((sum, entry) => sum + entry.bytes, 0)', cacheContext), 8 * 1024 * 1024);
});

test('retired braids fall back safely and knotless tips reach the fitted Deep Wave length', () => {
  assert.equal(normalizeAvatar({ hair: 'boho-braids' }).hair, 'original');
  for (const bodySize of ['S', 'M', 'L']) {
    const look = normalizeAvatar({ bodySize, hair: 'braids', colour: 'Copper' });
    const front = avatarLayerMarkup(look, 'test')['hair-front'];
    const wave = vm.runInContext(`avatarAssets[avatarAssets['deep-wave-front'].sprites.${bodySize}]`, context);
    assert.ok(front.includes('colours/Copper/braids-front.webp'));
    assert.ok(front.includes(`L410 ${wave.y + wave.height}L`));
  }
});

test('wave hairstyles select fitted front and back layers without changing the avatar or outfit', () => {
  for (const [bodySize, suffix] of [['S', '-small'], ['M', ''], ['L', '-large']]) {
    const value = { bodySize, skin: 'Sand', clothing: { top: 'mint-scoop-tank' } };
    const base = avatarLayerMarkup(normalizeAvatar(value), 'test');
    for (const hair of ['deep-wave', 'bouncy-unit']) {
      const natural = avatarLayerMarkup(normalizeAvatar({ ...value, hair }), 'test');
      const copper = avatarLayerMarkup(normalizeAvatar({ ...value, hair, colour: 'Copper' }), 'test');
      for (const layer of ['face', 'face-skin', 'body', 'body-skin', 'clothing']) {
        assert.equal(natural[layer], base[layer]);
        assert.equal(copper[layer], base[layer]);
      }
      for (const side of ['front', 'back']) {
        assert.ok(natural['hair-' + side].includes(`${hair}-${side}${suffix}.webp`));
        assert.equal(copper['hair-' + side].replaceAll('colours/Copper/', ''), natural['hair-' + side]);
        assert.doesNotMatch(copper['hair-' + side], /filter=/);
      }
    }
  }
});

test('curated heels equip on every body size alongside jeans and can be removed', () => {
  for (const bodySize of ['S', 'M', 'L']) {
    const base = normalizeAvatar({ bodySize, clothing: { bottom: 'dark-wash-jeans' } });
    const dressed = setAvatarSlot(base, 'shoes', undefined, 'black-patent-heels');
    assert.equal(dressed.shoes, 'black-patent-heels');
    assert.equal(dressed.clothing.bottom, 'dark-wash-jeans');
    const layers = avatarLayerMarkup(dressed, 'test');
    assert.match(layers.shoes, /black-patent-heels-front\.png/);
    assert.match(layers['shoes-rear'], /black-patent-heels-rear\.png/);
    assert.equal(setAvatarSlot(dressed, 'shoes', undefined, null).shoes, null);
  }
});

// Test-only registered entries exercise compatibility without shipping placeholder art.
const catalog = {
  body: { category: 'body', bodySizes: ['S', 'XL'] },
  tee: { category: 'clothing', slot: 'top', bodySizes: ['S'] },
  shirt: { category: 'clothing', slot: 'top', bodySizes: ['S', 'XL'] },
  jeans: { category: 'clothing', slot: 'bottom' },
  dress: { category: 'clothing', slot: 'dress' },
  jacket: { category: 'clothing', slot: 'outerwear', compatibleWith: ['top', 'bottom'] },
  hoops: { category: 'accessories', slot: 'earrings' },
  runners: { category: 'shoes' },
};

test('legacy skin records and serialized independent hair choices restore', () => {
  const legacy = normalizeAvatar({ skin: 'Sand' });
  assert.equal(legacy.hair, 'original');
  assert.equal(legacy.skin, 'Sand');
  const next = normalizeAvatar({ ...legacy, hair: 'bob', colour: 'Copper' });
  assert.deepEqual(normalizeAvatar(JSON.parse(JSON.stringify(next))), next);
  assert.equal(normalizeAvatar({ ...next, skin: 'Umber' }).colour, 'Copper');
  assert.equal(normalizeAvatar({ ...next, colour: 'Honey' }).hair, 'bob');
});

test('shopping links create a validated fit that uses the matching avatar layer', () => {
  const result = vm.runInContext(`(() => {
    const spec = buildWearableSpec({ url: 'https://example.com/blue-aviator-jacket' });
    addWearableAsset('tested-jacket', spec);
    const base = normalizeAvatar({ clothing: { top: 'mint-scoop-tank' } });
    const avatar = setAvatarSlot(base, 'clothing', 'outerwear', 'tested-jacket');
    return { spec, layers: avatarLayerMarkup(avatar, 'test'),
      unsupported: buildWearableSpec({ url: 'https://example.com/satin-midi-skirt' }) };
  })()`, context);
  assert.equal(result.spec.template, 'suede-aviator-jacket');
  assert.equal(result.spec.colour, '#52758e');
  assert.equal(result.unsupported, null);
  assert.match(result.layers.outerwear, /suede-aviator-painted-medium\.webp/);
  assert.match(result.layers.outerwear, /filter="url\(#test-wearable-outerwear\)"/);
  assert.match(result.layers.clothing, /mint-tank-medium\.webp/);
});

test('assetless body sizes and sample wardrobe products are rejected', () => {
  const state = normalizeAvatar({ bodySize: 'XL', clothing: { top: 'cream-baby-tee' } });
  assert.equal(state.bodySize, 'M');
  assert.equal(state.clothing.top, null);
  assert.equal(setAvatarSlot(state, 'accessories', 'earrings', 'missing'), state);
});

test('registered tops replace each other and dresses clear incompatible pieces', () => {
  let state = normalizeAvatar({ bodySize: 'S' }, catalog);
  const equip = (category, slot, id) => { state = setAvatarSlot(state, category, slot, id, catalog); };
  equip('clothing', 'top', 'tee');
  equip('clothing', 'top', 'shirt');
  assert.equal(state.clothing.top, 'shirt');
  equip('clothing', 'bottom', 'jeans');
  equip('clothing', 'outerwear', 'jacket');
  equip('accessories', 'earrings', 'hoops');
  equip('shoes', null, 'runners');
  equip('clothing', 'dress', 'dress');
  for (const slot of ['top', 'bottom', 'outerwear']) assert.equal(state.clothing[slot], null);
  assert.equal(state.accessories.earrings, 'hoops');
  assert.equal(state.shoes, 'runners');
  assert.equal(setAvatarSlot(state, 'clothing', 'outerwear', 'jacket', catalog), state);
  equip('clothing', 'top', 'tee');
  assert.equal(state.clothing.dress, null);
  equip('accessories', 'earrings', null);
  assert.equal(state.accessories.earrings, null);
  assert.equal(state.shoes, 'runners');
  assert.equal(normalizeAvatar({ ...state, bodySize: 'XL' }, catalog).clothing.top, null);
});

test('swapping hair leaves base and facial layer markup identical', () => {
  const original = normalizeAvatar({ skin: 'Sand' });
  const styled = normalizeAvatar({ ...original, hair: 'braids', colour: 'Copper' });
  const before = avatarLayerMarkup(original, 'test');
  const after = avatarLayerMarkup(styled, 'test');
  for (const name of Object.keys(before).filter(name => !name.startsWith('hair'))) {
    assert.equal(before[name], after[name], name);
  }
  assert.notEqual(before['hair-front'], after['hair-front']);
  assert.ok(after['hair-back']);
});

test('buzz cut, curls and ponytail recolour temple hair without tinting scalp', () => {
  for (const hair of ['buzz', 'curls', 'ponytail']) {
    const base = avatarLayerMarkup(normalizeAvatar({ hair, skin: 'Sand' }), 'test');
    const tinted = avatarLayerMarkup(normalizeAvatar({ hair, skin: 'Sand', colour: 'Honey' }), 'test');
    assert.match(tinted['hair-front'], /colours\/Honey\/temple-hair\.webp/);
    assert.doesNotMatch(tinted['hair-front'], /filter=/);
    assert.doesNotMatch(base['hair-front'], /temple-hair/);
    if (base['hair-back']) assert.match(tinted['hair-back'], /colours\/Honey\//);
    assert.match(tinted['hair-colour'], /type="table"/);
    assert.equal(tinted['hair-roots'], base['hair-roots']);
  }
});

test('each body proportion resolves to its own silhouette and matching skin layer', () => {
  const layers = ['S', 'M', 'L'].map(bodySize => avatarLayerMarkup(
    normalizeAvatar({bodySize, skin:'Sand', hair:'bob'}), 'test',
  ));
  assert.equal(new Set(layers.map(value => value.body)).size, 3);
  assert.equal(new Set(layers.map(value => value['body-skin'])).size, 3);
  for (const fixed of ['face', 'face-skin', 'hair-front', 'hair-back']) {
    assert.equal(new Set(layers.map(value => value[fixed])).size, 1);
  }
});

test('wearing the mint tank uses the shared body and keeps the approved face sprites', () => {
  for (const bodySize of ['S', 'M', 'L']) {
    const base = normalizeAvatar({ bodySize, skin: 'Sand', hair: 'ponytail' });
    const dressed = setAvatarSlot(base, 'clothing', 'top', 'mint-scoop-tank');
    const before = avatarLayerMarkup(base, 'test');
    const after = avatarLayerMarkup(dressed, 'test');
    for (const layer of ['face', 'face-skin', 'hair-back', 'hair-roots']) {
      assert.equal(after[layer], before[layer], layer);
    }
    assert.match(after.body, /tube-base-/);
    assert.match(after['body-skin'], /tube-base-skin-/);
    assert.match(after.clothing, /mint-tank-/);
    assert.deepEqual(avatarLayerMarkup(setAvatarSlot(dressed, 'clothing', 'top', null), 'test'), before);
  }
});

test('jeans resolve by size and can be removed independently of the top', () => {
  for (const [bodySize, fit] of [['S', 'small'], ['M', 'medium'], ['L', 'large']]) {
    const base = normalizeAvatar({ bodySize });
    const top = setAvatarSlot(base, 'clothing', 'top', 'mint-scoop-tank');
    const outfit = setAvatarSlot(top, 'clothing', 'bottom', 'dark-wash-jeans');
    const { bottoms, clothing } = avatarLayerMarkup(outfit, 'test');
    assert.match(bottoms, new RegExp(`dark-wash-jeans-${fit}\\.svg`));
    assert.match(clothing, /mint-tank/);
    assert.ok(vm.runInContext("avatarLayerOrder.indexOf('bottoms') < avatarLayerOrder.indexOf('clothing')", context));
    assert.deepEqual(setAvatarSlot(outfit, 'clothing', 'bottom', null), top);
  }
});

test('the handheld bag uses the accessory layer and keeps the original hand and clothes', () => {
  const placements = new Set();
  for (const bodySize of ['S', 'M', 'L']) {
    const outfit = normalizeAvatar({ bodySize, clothing: { top: 'mint-scoop-tank', bottom: 'dark-wash-jeans' } });
    const withBag = setAvatarSlot(outfit, 'accessories', 'bag', 'coffee-shoulder-bag');
    const before = avatarLayerMarkup(outfit, 'test');
    const after = avatarLayerMarkup(withBag, 'test');
    assert.equal(after.clothing, before.clothing);
    assert.match(after.accessories, /coffee-handheld-bag\.svg/);
    assert.match(after.accessories, /bag-grip/);
    assert.equal(after.body, before.body);
    placements.add(after.accessories);
    assert.deepEqual(setAvatarSlot(withBag, 'accessories', 'bag', null), outfit);
  }
  assert.equal(placements.size, 3);
});

test('the aviator jacket layers independently of the tank, jeans and bag', () => {
  for (const [bodySize, fit] of [['S', 'small'], ['M', 'medium'], ['L', 'large']]) {
    const outfit = normalizeAvatar({
      bodySize, hair: 'ponytail', clothing: { top: 'mint-scoop-tank', bottom: 'dark-wash-jeans' },
      accessories: { bag: 'coffee-shoulder-bag' },
    });
    const before = avatarLayerMarkup(outfit, 'test');
    const dressed = setAvatarSlot(outfit, 'clothing', 'outerwear', 'suede-aviator-jacket');
    const after = avatarLayerMarkup(dressed, 'test');
    assert.match(after.outerwear, new RegExp(`suede-aviator-painted-${fit}\\.webp`));
    for (const layer of ['clothing', 'accessories', 'hair-front', 'body']) assert.equal(after[layer], before[layer]);
    assert.deepEqual(setAvatarSlot(dressed, 'clothing', 'outerwear', null), outfit);
  }
});
