const avatarCanvas = { width: 1024, height: 1536, faceBox: '317 7 390 465' };
const approvedAvatarPath = './assets/avatar-approved/';
const dressUpAvatarPath = './assets/avatar-dress-up/';
const hairstylePath = './assets/avatar-hair/';
const dressUpBodies = { S: 'tube-base-small', M: 'tube-base-medium', L: 'tube-base-large' };
const avatarAssets = {
  'studio-lips': { src: hairstylePath + 'lips-original.webp', x: 486, y: 176, width: 57, height: 33 },
  'gold-leaf-tassel-earrings': {
    category: 'accessories', slot: 'earrings', layer: 'accessories', closetCategory: 'accessories',
    src: dressUpAvatarPath + 'gold-leaf-tassel-earrings.svg', x: 432, y: 159, width: 164, height: 99,
    thumbnail: dressUpAvatarPath + 'gold-leaf-tassel-earrings-thumbnail.svg',
    name: 'Gold zirconia leaf tassel earrings',
    url: 'https://us.shein.com/2pcs-Zirconia-Elegant-Long-Leaf-Tassel-Earrings-Rotatable-Twisted-Drop-Earrings-Suitable-For-Daily-Wear-p-445148198.html',
  },
  'burgundy-pinstripe-dress': {
    category: 'clothing', slot: 'dress', layer: 'clothing', closetCategory: 'one-pieces',
    bodySizes: ['S', 'M', 'L'],
    sprites: { S: 'burgundy-dress-small', M: 'burgundy-dress-medium', L: 'burgundy-dress-large' },
    necklineBase: 'burgundy-dress-neckline-base',
    thumbnail: dressUpAvatarPath + 'burgundy-pinstripe-dress-thumbnail.svg?v=5',
    name: 'Burgundy pinstripe button-front midi dress',
    url: 'https://fr.shein.com/Po-selle-Women-s-Striped-Single-Breasted-V-Neck-Sleeveless-Casual-Velvet-Dress-Holiday-Holiday-Vacation-Burgundy-Summer-p-326381475.html',
  },
  'burgundy-dress-neckline-base': {
    src: dressUpAvatarPath + 'burgundy-dress-neckline-base.png', x: 438, y: 334, width: 146, height: 91,
  },
  'black-patent-heels': {
    category: 'shoes', layer: 'shoes', closetCategory: 'shoes',
    src: dressUpAvatarPath + 'black-patent-heels-front.png', x: 299, y: 1412, width: 427, height: 124,
    rear: 'black-patent-heels-rear',
    thumbnail: dressUpAvatarPath + 'black-patent-heels-thumbnail.png',
    name: 'Black patent thong heels',
    url: 'https://us.shein.com/Glitzique-Women-s-Classic-High-Heel-Flip-Flops-Minimalist-Black-Patent-Leather-Criss-Cross-Strap-Suitable-For-Office-Summer-Square-Toe-Design-Rubber-Sole-p-454855229.html',
  },
  'black-patent-heels-rear': {
    src: dressUpAvatarPath + 'black-patent-heels-rear.png', x: 299, y: 1412, width: 427, height: 124,
  },
  'studio-body': { category: 'body', layer: 'body', bodySizes: ['M'], skinAsset: 'studio-skin', src: dressUpAvatarPath + 'relaxed-base-medium.webp' },
  'studio-body-small': { category: 'body', layer: 'body', bodySizes: ['S'], skinAsset: 'studio-skin-small', src: dressUpAvatarPath + 'relaxed-base-small.webp' },
  'studio-body-large': { category: 'body', layer: 'body', bodySizes: ['L'], skinAsset: 'studio-skin-large', src: dressUpAvatarPath + 'relaxed-base-large.webp' },
  'studio-skin-small': { category: 'skin', layer: 'body-skin', src: dressUpAvatarPath + 'relaxed-base-skin-small.webp' },
  'studio-skin-large': { category: 'skin', layer: 'body-skin', src: dressUpAvatarPath + 'relaxed-base-skin-large.webp' },
  'studio-face': { category: 'face', layer: 'face', src: hairstylePath + 'head-outline.webp' },
  'temple-hair': { ...hairSpriteBounds['temple-hair'], src: hairstylePath + 'temple-hair.webp' },
  'studio-face-skin': { category: 'skin', layer: 'face-skin', src: hairstylePath + 'head-outline-skin.webp' },
  'studio-skin': { category: 'skin', layer: 'skin', src: dressUpAvatarPath + 'relaxed-base-skin-medium.webp' },
  'mint-scoop-tank': { category: 'clothing', slot: 'top', layer: 'clothing', bodySizes: ['S', 'M', 'L'],
    closetCategory: 'tops',
    sprites: { S: 'mint-tank-small', M: 'mint-tank-medium', L: 'mint-tank-large' },
    thumbnail: dressUpAvatarPath + 'mint-tank-thumbnail.webp',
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
    thumbnail: dressUpAvatarPath + 'suede-aviator-painted-thumbnail.webp',
    name: 'Brown faux-suede aviator jacket',
    url: 'https://www.shein.com/HLPHA-Women-s-Elegant-Solid-Color-Faux-Suede-Aviator-Jacket-Lightweight-Basic-Casual-Autumn-School-Commute-Outerwear-p-156638020.html?imgRatio=3-4' },
};

for (const size of ['small', 'medium', 'large']) {
  avatarAssets['burgundy-dress-' + size] = {
    src: dressUpAvatarPath + `burgundy-pinstripe-dress-${size}.svg?v=5`,
    rear: 'burgundy-dress-rear-' + size,
  };
  avatarAssets['burgundy-dress-rear-' + size] = { src: dressUpAvatarPath + `burgundy-pinstripe-dress-rear-${size}.svg?v=5` };
  avatarAssets['mint-tank-' + size] = { src: dressUpAvatarPath + `mint-tank-${size}.webp` };
  avatarAssets['dark-wash-jeans-' + size] = { src: dressUpAvatarPath + `dark-wash-jeans-${size}.svg` };
  avatarAssets['suede-aviator-jacket-' + size] = { src: dressUpAvatarPath + `suede-aviator-painted-${size}.webp` };
  avatarAssets['tube-base-' + size] = {
    src: dressUpAvatarPath + `tube-base-${size}.webp?v=2`,
    skinAsset: 'tube-base-skin-' + size,
  };
  avatarAssets['tube-base-skin-' + size] = { src: dressUpAvatarPath + `tube-base-skin-${size}.webp` };
  avatarAssets['dressed-torso-' + size] = {
    src: dressUpAvatarPath + `dressed-torso-${size}.webp`, x: 340, y: 345, width: 344, height: 181,
  };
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
    if (asset) avatarAssets[asset] = {
      category: 'hair', layer, ...hairSpriteBounds[asset],
      src: hairstylePath + asset + (asset === 'buzz-front' ? '.webp?v=2' : ['straight', 'bob'].includes(id) ? '.webp?v=2' : '.webp'),
    };
    if (asset && Object.hasOwn(hairSpriteBounds, asset + '-small')) {
      const version = id === 'deep-wave' ? 10 : 5;
      avatarAssets[asset].src += '?v=' + version;
      avatarAssets[asset].sprites = { S: asset + '-small', M: asset, L: asset + '-large' };
      for (const size of ['small', 'large']) {
        const fitted = asset + '-' + size;
        avatarAssets[fitted] = {
          category: 'hair', layer, ...hairSpriteBounds[fitted], src: hairstylePath + fitted + '.webp?v=' + version,
        };
      }
    }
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

function equippedPiece(avatar, { category, slot }) {
  return category === 'shoes' ? avatar.shoes : avatar[category]?.[slot];
}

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
    lipBase: Object.hasOwn(lipColours, value?.lipBase) ? value.lipBase : 'Natural',
    lipLiner: Object.hasOwn(lipColours, value?.lipLiner) ? value.lipLiner : 'Natural',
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
