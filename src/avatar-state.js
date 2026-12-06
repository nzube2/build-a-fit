const avatarCanvas = { width: 1024, height: 1536, faceBox: '317 7 390 465' };
const approvedAvatarPath = './assets/avatar-approved/';
const dressUpAvatarPath = './assets/avatar-dress-up/';
const hairstylePath = './assets/avatar-hair/';
const dressUpBodies = { S: 'shared-body-small', M: 'shared-body-medium', L: 'shared-body-large' };
const avatarAssets = {
  'studio-body': { category: 'body', layer: 'body', bodySizes: ['M'], skinAsset: 'studio-skin', src: approvedAvatarPath + 'character.png' },
  'studio-body-small': { category: 'body', layer: 'body', bodySizes: ['S'], skinAsset: 'studio-skin-small', src: approvedAvatarPath + 'character-small.png' },
  'studio-body-large': { category: 'body', layer: 'body', bodySizes: ['L'], skinAsset: 'studio-skin-large', src: approvedAvatarPath + 'character-large.png' },
  'studio-skin-small': { category: 'skin', layer: 'body-skin', src: approvedAvatarPath + 'skin-small.png' },
  'studio-skin-large': { category: 'skin', layer: 'body-skin', src: approvedAvatarPath + 'skin-large.png' },
  'studio-face': { category: 'face', layer: 'face', src: hairstylePath + 'head-edge.png' },
  'temple-hair': { src: hairstylePath + 'temple-hair.png' },
  'studio-face-skin': { category: 'skin', layer: 'face-skin', src: approvedAvatarPath + 'head-skin.png' },
  'studio-skin': { category: 'skin', layer: 'skin', src: approvedAvatarPath + 'skin.png' },
  'mint-scoop-tank': { category: 'clothing', slot: 'top', layer: 'clothing', bodySizes: ['S', 'M', 'L'],
    closetCategory: 'tops',
    sprites: { S: 'mint-tank-small', M: 'mint-tank-medium', L: 'mint-tank-large' },
    thumbnail: dressUpAvatarPath + 'mint-tank-thumbnail.png?v=3',
    name: 'Mint scoop-neck tank', url: 'https://www.shein.com/Spring-Summer-Sexy-Minimalist-Hot-Girl-Solid-Color-Low-Neck-Slim-Fit-Everyday-Commute-Date-Workout-Party-Music-Festival-Women-s-Tank-Top-Skin-Friendly-Stretchy-p-469801546.html?imgRatio=3-4&main_attr=27_284275613' },
  'dark-wash-jeans': { category: 'clothing', slot: 'bottom', layer: 'clothing', bodySizes: ['S', 'M', 'L'],
    closetCategory: 'bottoms',
    sprites: { S: 'dark-wash-jeans-small', M: 'dark-wash-jeans-medium', L: 'dark-wash-jeans-large' },
    thumbnail: dressUpAvatarPath + 'dark-wash-jeans-thumbnail.svg',
    name: 'Dark-wash asymmetric wide-leg jeans',
    url: 'https://www.shein.com/SHEIN-BAE-Women-s-Dark-Blue-Vintage-Washed-Asymmetrical-Waist-Low-Rise-Wide-Leg-Jeans-Street-Wear-Y2k-Autumn-Everyday-Casual-Loose-Asymmetric-Work-Trousers-p-413332350.html?imgRatio=3-4' },
  'coffee-shoulder-bag': { category: 'accessories', slot: 'bag', layer: 'accessories',
    closetCategory: 'bags',
    sprites: { S: 'coffee-bag-small', M: 'coffee-bag-medium', L: 'coffee-bag-large' },
    thumbnail: dressUpAvatarPath + 'coffee-handheld-bag.svg',
    name: 'Coffee buckle handbag',
    url: 'https://us.shein.com/New-Vintage-Fashion-Y2K-Style-Square-Bag-Metal-Belt-Buckle-Zipper-Opening-Lightweight-Minimalist-Solid-Color-Pleated-One-Shoulder-Underarm-Bag-Suitable-For-Women-s-Daily-Life-Casual-Commute-Work-Vacation-And-Student-Use-p-467768922.html' },
  'suede-aviator-jacket': { category: 'clothing', slot: 'outerwear', layer: 'outerwear', bodySizes: ['S', 'M', 'L'],
    closetCategory: 'outerwear',
    sprites: { S: 'suede-aviator-jacket-small', M: 'suede-aviator-jacket-medium', L: 'suede-aviator-jacket-large' },
    thumbnail: dressUpAvatarPath + 'suede-aviator-painted-thumbnail.png',
    name: 'Brown faux-suede aviator jacket',
    url: 'https://www.shein.com/HLPHA-Women-s-Elegant-Solid-Color-Faux-Suede-Aviator-Jacket-Lightweight-Basic-Casual-Autumn-School-Commute-Outerwear-p-156638020.html?imgRatio=3-4' },
};

for (const size of ['small', 'medium', 'large']) {
  avatarAssets['mint-tank-' + size] = { src: dressUpAvatarPath + `mint-tank-${size}.png?v=3` };
  avatarAssets['dark-wash-jeans-' + size] = { src: dressUpAvatarPath + `dark-wash-jeans-${size}.svg` };
  avatarAssets['suede-aviator-jacket-' + size] = { src: dressUpAvatarPath + `suede-aviator-painted-${size}.png?v=6` };
  avatarAssets['shared-body-' + size] = {
    src: dressUpAvatarPath + `shared-body-${size}.png?v=2`,
    skinAsset: 'shared-body-skin-' + size,
  };
  avatarAssets['shared-body-skin-' + size] = { src: dressUpAvatarPath + `shared-body-skin-${size}.png?v=2` };
}

for (const [size, x] of [['small', 661], ['medium', 690], ['large', 721]]) {
  avatarAssets['coffee-bag-' + size] = {
    src: dressUpAvatarPath + 'coffee-handheld-bag.svg', x, y: 808, width: 220, height: 201,
  };
}

const avatarHairAssets = Object.fromEntries(Object.keys(wardrobeHair).map(id => {
  const front = id + '-front';
  const back = ['original', 'buzz'].includes(id) ? null : id + '-back';
  const roots = ['original', 'curls', 'straight', 'bob', 'braids'].includes(id) ? id + '-roots' : null;
  for (const [asset, layer] of [[front, 'hair-front'], [back, 'hair-back'], [roots, 'hair-roots']]) {
    if (asset) avatarAssets[asset] = { category: 'hair', layer, src: hairstylePath + asset + '.png' +
      (['ponytail-front', 'curls-front'].includes(asset) ? '?v=2' : '') };
  }
  return [id, { id, category: 'hair', front, back, roots, colours: Object.keys(hairColours) }];
}));

const avatarBodySizes = ['XS', 'S', 'M', 'L', 'XL'];
const bodyProportions = { S: 'Small', M: 'Medium', L: 'Large' };
const avatarSlots = {
  face: ['eyes', 'brows', 'nose', 'lips'],
  makeup: ['eyes', 'lips', 'cheeks'],
  clothing: ['top', 'bottom', 'dress', 'outerwear'],
  accessories: ['earrings', 'necklace', 'other', 'bag'],
};

function availableAvatarAsset(id, category, slot, size, catalog) {
  const asset = id && Object.hasOwn(catalog, id) ? catalog[id] : null;
  return asset?.category === category &&
    (!slot || asset.slot === slot) &&
    (!asset.bodySizes || asset.bodySizes.includes(size));
}

function normalizeAvatar(value, catalog = avatarAssets) {
  const bodySize = avatarBodySizes.includes(value?.bodySize) &&
    Object.values(catalog).some(asset => asset.category === 'body' && asset.bodySizes?.includes(value.bodySize))
    ? value.bodySize : catalog === avatarAssets ? 'M' : null;
  const selection = (id, category, slot) => availableAvatarAsset(id, category, slot, bodySize, catalog) ? id : null;
  const slots = Object.fromEntries(Object.entries(avatarSlots).map(([category, names]) => [category,
    Object.fromEntries(names.map(slot => [slot, selection(value?.[category]?.[slot], category, slot)])),
  ]));
  if (slots.clothing.dress) {
    slots.clothing.top = null;
    slots.clothing.bottom = null;
  }
  const outerwear = slots.clothing.outerwear;
  const compatible = outerwear && catalog[outerwear].compatibleWith;
  if (compatible && ['top', 'bottom', 'dress'].some(slot => slots.clothing[slot] && !compatible.includes(slot))) {
    slots.clothing.outerwear = null;
  }

  const hair = Object.hasOwn(avatarHairAssets, value?.hair) ? value.hair : 'original';
  return {
    bodySize,
    skin: Object.hasOwn(skinTones, value?.skin) ? value.skin : 'Bronze',
    hair,
    colour: avatarHairAssets[hair].colours.includes(value?.colour) ? value.colour : 'Natural',
    ...slots,
    shoes: selection(value?.shoes, 'shoes'),
  };
}

function setAvatarSlot(state, category, slot, id, catalog = avatarAssets) {
  if (category === 'shoes' ? slot != null : !Object.hasOwn(avatarSlots, category) || !avatarSlots[category].includes(slot)) return state;
  if (id !== null && !availableAvatarAsset(id, category, slot, state.bodySize, catalog)) return state;
  if (category === 'shoes') return normalizeAvatar({ ...state, shoes: id }, catalog);
  const next = { ...state[category], [slot]: id };
  if (id && category === 'clothing') {
    if (slot === 'dress') {
      next.top = null;
      next.bottom = null;
    }
    if (slot === 'top' || slot === 'bottom') next.dress = null;
    if (slot === 'outerwear' && catalog[id].compatibleWith &&
      ['top', 'bottom', 'dress'].some(piece => next[piece] && !catalog[id].compatibleWith.includes(piece))) return state;
  }
  return normalizeAvatar({ ...state, [category]: next }, catalog);
}
