const { test } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto').webcrypto;
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const context = vm.createContext({ URL, TextEncoder, Blob, crypto });
for (const file of ['closet', 'hair', 'hair-sprite-bounds', 'avatar-state', 'wearable-preview', 'garment-images', 'garment-vector', 'garment-pipeline']) {
  const source = fs.readFileSync(path.join(__dirname, '..', 'src', file + '.js'), 'utf8');
  vm.runInContext(source, context, { filename: file + '.js' });
}
const { classifyGarment, createGarmentProcessor, isolatePlainBackground, makeClosetPiece } = vm.runInContext(
  '({ classifyGarment, createGarmentProcessor, isolatePlainBackground, makeClosetPiece })', context,
);

test('cloud closet deletion is scoped to the account and piece', async () => {
  const createCloudCloset = vm.runInContext('createCloudCloset', context);
  const filters = [];
  const request = {
    eq(column, value) {
      filters.push([column, value]);
      return this;
    },
    then(resolve) { resolve({ error: null }); },
  };
  const client = {
    from(table) {
      assert.equal(table, 'closet_pieces');
      return { delete: () => request };
    },
  };
  await createCloudCloset(client, 'owner-id').remove('piece-id');
  assert.deepEqual(filters, [['user_id', 'owner-id'], ['id', 'piece-id']]);
});

test('traces uploaded colours and attaches the generated SVG to the fitted avatar slot', async () => {
  const pixels = new Uint8ClampedArray(40 * 60 * 4);
  for (let y = 0; y < 60; y++) {
    for (let x = 5; x < 35; x++) {
      if (y < 24 && x >= 12 && x < 28) continue;
      pixels.set(x < 18 ? [34, 68, 102, 255] : [170, 136, 102, 255], (y * 40 + x) * 4);
    }
  }
  context.createImageBitmap = async () => ({ width: 40, height: 60, close() {} });
  context.document = { createElement: () => ({ getContext: () => ({
    drawImage() {}, getImageData: () => ({ data: pixels }),
  }) }) };
  const records = new Map();
  const file = new Blob(['uploaded garment'], { type: 'image/png' });
  const processor = createGarmentProcessor({
    store: { get: async id => records.get(id), put: async asset => records.set(asset.id, asset) },
    prepare: async original => ({ cutout: original, isolation: 'original-alpha' }),
  });
  const asset = await processor.process({ vectorise: true, file });
  assert.equal(asset.vectorFit, 'mint-scoop-tank');
  assert.equal(asset.classification.category, 'tops');
  const svg = await asset.processed.vector.text();
  assert.match(svg, /viewBox="5 0 30 60"/);
  assert.match(svg, /fill="#224466"/);
  assert.match(svg, /fill="#aa8866"/);
  assert.doesNotMatch(svg, /<image|mint-tank/);
  const piece = makeClosetPiece({ name: asset.source.name, url: '', category: 'tops', garment: asset });
  assert.equal(piece.garment.vectorFit, asset.vectorFit);
  const registered = vm.runInContext(`const skinTones = { Bronze: {} };
    registerVectorWearable('test-vector', 'mint-scoop-tank', 'blob:test');
    ({ equipped: setAvatarSlot(normalizeAvatar({ bodySize: 'L' }), 'clothing', 'top', 'test-vector'),
      sprite: avatarAssets['test-vector-L'] })`, context);
  assert.equal(registered.equipped.clothing.top, 'test-vector');
  assert.equal(registered.sprite.src, 'blob:test');
});

test('classifies different types and withholds uncertain fits', () => {
  for (const [name, category, template] of [
    ['Fitted tank top', 'tops', 'mint-scoop-tank'],
    ['Oversized tee', 'tops', null],
    ['Long-sleeved blouse', 'tops', null],
    ['Wide-leg jeans', 'bottoms', 'dark-wash-jeans'],
    ['Tailored trousers', 'bottoms', null],
    ['Mini skirt', 'bottoms', null],
    ['Maxi dress', 'one-pieces', null],
    ['Open aviator jacket', 'outerwear', 'suede-aviator-jacket'],
    ['Sneakers', 'shoes', null],
    ['Vintage handbag', 'bags', 'coffee-shoulder-bag'],
  ]) {
    const result = classifyGarment({ name });
    assert.equal(result.category, category, name);
    assert.equal(result.template, template, name);
  }
  assert.equal(classifyGarment({ name: 'Tank top and maxi skirt' }).reason, 'multiple-items');
  assert.equal(classifyGarment({ name: 'look 14' }).reason, 'unrecognised');
  assert.equal(classifyGarment({ url: 'https://example.org/p/128', fileName: 'denim-skirt.png' }).subcategory, 'skirt');
});

test('isolates border-connected backgrounds and preserves transparent artwork', () => {
  const background = new Uint8ClampedArray(8 * 8 * 4).fill(255);
  for (let y = 2; y < 6; y++) {
    for (let x = 2; x < 6; x++) background.set([100, 50, 65, 255], (y * 8 + x) * 4);
  }
  assert.equal(isolatePlainBackground(background, 8, 8), 'plain-background-removed');
  assert.equal(background[3], 0);
  assert.equal(background[(3 * 8 + 3) * 4 + 3], 255);
  assert.equal(isolatePlainBackground(background, 8, 8), 'original-alpha');
  background.set([20, 50, 80, 255]);
  assert.equal(isolatePlainBackground(background, 8, 8), 'complex-background');
});

test('retains image references, reports stages, reuses assets and saves without a shopping link', async () => {
  const records = new Map();
  const image = new Blob(['fixture'], { type: 'image/png' });
  const cutout = new Blob(['cutout-fixture'], { type: 'image/png' });
  let attempts = 0;
  const processor = createGarmentProcessor({
    store: { get: id => records.get(id), put: asset => records.set(asset.id, asset) },
    ingest: async () => image,
    prepare: async () => {
      attempts++;
      if (attempts === 1) throw new Error('bad image');
      return { width: 150, height: 210, isolation: 'plain-background-removed', cutout };
    },
    sampleColour: async imageToSample => {
      assert.equal(imageToSample, cutout);
      return '#334455';
    },
  });
  const input = { name: 'Wide-leg jeans', url: '' };
  await assert.rejects(processor.process(input), /bad image/);
  const progress = [];
  const asset = await processor.process(input, { onProgress: stage => progress.push(stage) });
  assert.equal(asset.source.original, image);
  assert.equal(asset.processed.cutout, cutout);
  assert.equal(asset.processed.illustrated, null);
  assert.equal(asset.status, 'template-ready');
  assert.equal(asset.wearable.colour, '#334455');
  assert.equal(asset.placement.slot, 'bottom');
  assert.deepEqual(Object.keys(asset.placement.sizes), ['S', 'M', 'L']);
  assert.deepEqual(progress, ['reading-image', 'preparing-image', 'classifying']);
  assert.equal(await processor.process(input), asset);
  assert.equal(attempts, 2);
  const piece = makeClosetPiece({ name: 'Wide-leg jeans', url: '', category: 'bottoms', garment: asset });
  assert.equal(piece.garment.assetId, asset.id);
  assert.equal(makeClosetPiece({ name: piece.name, url: '', category: piece.category, garment: asset }).id, piece.id);
  const skirt = await processor.process({ name: 'Mini skirt', url: '' });
  assert.equal(skirt.wearable, null);
  assert.equal(skirt.status, 'needs-review');
});
