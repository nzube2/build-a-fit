// Canonical anchors are on the approved avatar's 1024 × 1536 artboard.
// Size-specific placements come from the reviewed template's sprite registry.
const garmentRules = [
  ['tops', 'fitted tank', /\b(tank(?: top)?|cami|camisole)\b/i, 'mint-scoop-tank'],
  ['tops', 'oversized top', /\boversized\b.*\b(tee|shirt|top)\b/i],
  ['tops', 'long-sleeved top', /\blong sleeve(?:d)?\b.*\b(tee|shirt|top|blouse)\b/i],
  ['tops', 'top', /\b(t shirt|tee|shirt|blouse)\b/i],
  ['bottoms', 'wide-leg jeans', /(?=.*\bjeans\b)(?=.*\b(wide leg|baggy|loose)\b)/i, 'dark-wash-jeans'],
  ['bottoms', 'jeans', /\bjeans\b/i],
  ['bottoms', 'trousers', /\b(trousers|pants|shorts)\b/i],
  ['bottoms', 'skirt', /\bskirt\b/i],
  ['one-pieces', 'dress', /\bdress\b/i],
  ['one-pieces', 'jumpsuit', /\b(jumpsuit|romper)\b/i],
  ['outerwear', 'aviator jacket', /\b(aviator|bomber) jacket\b/i, 'suede-aviator-jacket'],
  ['outerwear', 'jacket', /\b(jacket|blazer|coat)\b/i],
  ['shoes', 'shoes', /\b(sneakers|shoes|trainers|boots|sandals|heels)\b/i],
  ['bags', 'handheld bag', /\b(handbag|bag|purse)\b/i, 'coffee-shoulder-bag'],
  ['accessories', 'necklace', /\bnecklace\b/i],
  ['accessories', 'earrings', /\bearrings\b/i],
];

const garmentAnchors = {
  tops: { region: 'upper', slot: 'top', layer: 'clothing', anchors: [[397, 278], [627, 278], [512, 530]] },
  bottoms: { region: 'lower', slot: 'bottom', layer: 'clothing', anchors: [[395, 615], [630, 615], [512, 798]] },
  'one-pieces': { region: 'full', slot: 'dress', layer: 'clothing', anchors: [[397, 278], [627, 278], [512, 625]] },
  outerwear: { region: 'upper', slot: 'outerwear', layer: 'outerwear', anchors: [[375, 277], [650, 277], [240, 770], [780, 770]] },
  shoes: { region: 'feet', slot: 'shoes', layer: 'shoes', anchors: [[357, 1493], [659, 1493]] },
  bags: { region: 'accessory', slot: 'bag', layer: 'accessories', anchors: [[781, 824]] },
  accessories: { region: 'accessory', slot: 'other', layer: 'accessories', anchors: [[512, 278]] },
};

function classifyGarment({ name = '', url = '', fileName = '', template = '' }) {
  const link = closetProductUrl(url);
  let path = link ? new URL(link).pathname : '';
  try { path = decodeURIComponent(path); } catch {}
  const matches = [name, path, fileName].map(value =>
    garmentRules.filter(([, , rule]) => rule.test(value.replace(/[-_]+/g, ' '))))
    .find(group => group.length) ?? [];
  const categories = new Set(matches.map(([id]) => id));
  if (categories.size > 1 && !template) return { reason: 'multiple-items' };
  const match = template ? garmentRules.find(([, , , id]) => id === template) : matches[0];
  if (!match) return { reason: 'unrecognised' };
  const [category, subcategory, , fit] = match;
  return { category, subcategory, template: fit ?? null };
}

function garmentPlacement(category, template) {
  if (!Object.hasOwn(garmentAnchors, category)) return null;
  const alignment = garmentAnchors[category];
  const variant = avatarAssets[template];
  const sizes = Object.fromEntries(Object.entries(variant?.sprites ?? {}).map(([size, id]) => {
    const { x = 0, y = 0, width = 1024, height = 1536 } = avatarAssets[id];
    return [size, { x, y, width, height, scale: 1, rotation: 0 }];
  }));
  return { ...alignment, artboard: [1024, 1536], sizes };
}

async function garmentDigest(data) {
  const hash = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hash), value => value.toString(16).padStart(2, '0')).join('');
}

function garmentProductIdentity(link) {
  if (!link) return '';
  const url = new URL(link);
  url.hash = '';
  for (const key of [...url.searchParams.keys()]) {
    if (/^(utm_|src_|detailBusinessFrom$|mallCode$|pageListType$|imgRatio$)/i.test(key)) url.searchParams.delete(key);
  }
  url.searchParams.sort();
  return url.href;
}

function garmentClosetId(digest) {
  return `${digest.slice(0, 8)}-${digest.slice(8, 12)}-4${digest.slice(13, 16)}-8${digest.slice(17, 20)}-${digest.slice(20, 32)}`;
}

function createGarmentProcessor({
  store, provider = null, ingest = ingestGarmentImage, prepare = prepareGarmentImage,
  sampleColour = sampleWearableColour,
}) {
  const pending = new Map();
  const encoder = new TextEncoder();

  async function process(input, { signal, onProgress = () => {} } = {}) {
    const url = input.url ? closetProductUrl(input.url) : '';
    if (input.url && !url) throw new Error('Use a valid shopping link.');
    onProgress('reading-image');
    const product = input.vectorise && url && !input.file && !input.imageUrl
      ? await fetchGarmentProduct(url, signal) : {};
    const original = product.original ?? await ingest(input, signal);
    if (!url && !original) throw new Error('Add a product photo or shopping link first.');
    const imageHash = original ? await garmentDigest(await original.arrayBuffer()) : '';
    const identity = garmentProductIdentity(url);
    const dedupeKey = await garmentDigest(encoder.encode(identity || imageHash));
    const id = await garmentDigest(encoder.encode(JSON.stringify([
      input.vectorise ? 'vector-v1' : 1, identity, imageHash, input.name?.trim() ?? '', input.file?.name ?? '',
      input.imageUrl ?? '', input.template ?? '', provider?.version ?? 'local',
    ])));
    signal?.throwIfAborted();
    const cached = await store.get(id);
    if (cached) return cached;
    const existing = pending.get(id);
    if (existing && !existing.signal?.aborted) return existing.promise;
    const job = { signal, promise: finish() };
    pending.set(id, job);
    try { return await job.promise; }
    finally { if (pending.get(id) === job) pending.delete(id); }

    async function finish() {
      onProgress('preparing-image');
      const image = original ? await prepare(original) : { isolation: 'no-image', cutout: null };
      signal?.throwIfAborted();
      onProgress('classifying');
      const directImage = closetProductUrl(input.imageUrl);
      const metadata = { ...input, url, name: product.name || input.name, fileName: input.file?.name ?? (directImage ? new URL(directImage).pathname : '') };
      let classification = classifyGarment(metadata);
      if (input.vectorise) {
        onProgress('illustrating');
        const vector = image.cutout ? await vectoriseGarment(image.cutout) : null;
        const vectorFit = vector ? vectorGarmentFit(vector, classification) : null;
        if (vectorFit) {
          classification = classifyGarment({ template: vectorFit });
        }
        signal?.throwIfAborted();
        const asset = {
          id, dedupeKey, vectorFit, classification,
          status: vectorFit ? 'template-ready' : 'needs-review',
          reason: vectorFit ? null : !vector ? 'no-cutout' : 'unsupported-fit',
          source: { url, name: (product.name || classification.subcategory || 'Garment').trim().slice(0, 100), original },
          processed: { ...image, vector: vector ? new Blob([vector.svg], { type: 'image/svg+xml' }) : null },
        };
        await store.put(asset);
        return asset;
      }
      if (original && provider?.classify && !input.template) {
        classification = await provider.classify({ image: image.cutout ?? original, name: input.name, url }, { signal });
      }
      const { category, subcategory, template } = classification;
      const placement = garmentPlacement(category, template);
      const colour = original && template ? await sampleColour(image.cutout ?? original) : '';
      const wearable = template && Object.hasOwn(wearableTemplates, template)
        ? buildWearableSpec({ url, name: input.name, template, colour }) : null;
      let illustrated = null;
      if (original && placement && provider?.illustrate) {
        onProgress('illustrating');
        illustrated = await provider.illustrate({ image: image.cutout ?? original, classification, placement }, { signal });
        // Provider output is retained for quality review. Only approved
        // registered fits are selectable on the avatar today.
        if (!(illustrated instanceof Blob) || illustrated.type !== 'image/png' || illustrated.size > garmentImageLimit) {
          throw new Error('The illustration provider returned an invalid garment.');
        }
      }
      signal?.throwIfAborted();
      const asset = {
        id, dedupeKey, status: wearable ? 'template-ready' : 'needs-review',
        reason: classification.reason ?? (wearable ? null : 'unsupported-fit'),
        source: { url, imageUrl: input.imageUrl || '', name: input.name?.trim() || '',
          price: input.price || '', retailer: input.retailer || '', original },
        processed: { ...image, illustrated }, classification: { category, subcategory, template },
        placement, wearable,
      };
      await store.put(asset);
      return asset;
    }
  }

  return { process, get: id => store.get(id) };
}
