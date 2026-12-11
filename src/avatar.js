const skinTones = {
  Umber: { swatch: '#633a28', channels: [[.66, 0], [.67, 0], [.72, 0]] },
  Mahogany: { swatch: '#824a31', channels: [[.86, 0], [.84, 0], [.9, 0]] },
  Bronze: { swatch: '#9f5936' },
  Caramel: { swatch: '#b9744e', channels: [[1.1, .035], [1.15, .04], [1.16, .05]] },
  Sand: { swatch: '#cc936c', channels: [[1.16, .08], [1.29, .11], [1.28, .13]] },
  Porcelain: { swatch: '#e6b898', channels: [[1.15, .18], [1.3, .23], [1.3, .26]] },
};

const avatarLayerOrder = [
  'definitions', 'hair-back', 'dress-rear', 'shoes-rear', 'body', 'body-skin', 'face', 'face-skin', 'features', 'makeup',
  'shoes', 'clothing', 'outerwear', 'accessories', 'hair-roots', 'hair-front', 'earrings', 'hair-colour',
];

function avatarImage(id, attributes = '') {
  const { src, x = 0, y = 0, width = avatarCanvas.width, height = avatarCanvas.height, aspect } = avatarAssets[id];
  return `<image href="${src}" x="${x}" y="${y}" width="${width}" height="${height}" ${aspect ? `preserveAspectRatio="${aspect}"` : ''} ${attributes}/>`;
}

function avatarLayerMarkup(state, id) {
  const { channels } = skinTones[state.skin];
  const toneFilter = channels ? `filter="url(#${id}-tone)"` : '';
  const upperGarment = state.clothing.top ?? state.clothing.dress;
  const dressUpBody = upperGarment ? dressUpBodies[state.bodySize] : undefined;
  const bodyAsset = dressUpBody ?? Object.keys(avatarAssets).find(key => avatarAssets[key].category === 'body' &&
    avatarAssets[key].bodySizes?.includes(state.bodySize)) ?? 'studio-body';
  const selected = items => Object.entries(items).filter(([, asset]) => asset).map(([slot, asset]) => {
    const piece = avatarAssets[asset];
    const sprite = piece.sprites?.[state.bodySize] ?? asset;
    const filterId = `${id}-wearable-${slot}`;
    return (piece.previewColour ? `<defs>${wearableColourFilter(filterId, piece.previewColour)}</defs>` : '') +
      avatarImage(sprite, piece.previewColour ? `filter="url(#${filterId})"` : '');
  }).join('');
  const { bottom, top, dress, outerwear } = state.clothing;
  const rearDress = avatarAssets[avatarAssets[dress]?.sprites?.[state.bodySize]]?.rear;
  const necklineBase = avatarAssets[dress]?.necklineBase;
  const hairstyle = avatarHairAssets[state.hair];
  const hairLayer = (asset, filter) => avatarImage(avatarAssets[asset].sprites?.[state.bodySize] ?? asset, filter);
  const { earrings, bag: bagId, ...accessories } = state.accessories;
  const bag = avatarAssets[bagId];
  const rearShoe = avatarAssets[state.shoes]?.rear;
  const bagPlacement = bag?.sprites ? avatarAssets[bag.sprites[state.bodySize]] : null;
  const gripX = bagPlacement ? bagPlacement.x + 45 : 0;
  const bagArt = selected({ bag: bagId });
  const gripArt = bagPlacement
    ? avatarImage(bodyAsset) + (channels ? avatarImage(avatarAssets[bodyAsset].skinAsset ?? 'studio-skin', toneFilter) : '')
    : '';
  const hairFilter = state.colour === 'Natural' ? '' : `filter="url(#${id}-hair-tint)"`;
  const tintedTemples = hairFilter && ['buzz', 'curls', 'ponytail'].includes(state.hair)
    ? avatarImage('temple-hair', hairFilter) : '';
  const [hairBase, hairHighlight, hairShadow] = hairColours[state.colour];
  const hairChannels = [1, 3, 5].map(index => {
    const [shadow, base, highlight] = [hairShadow, hairBase, hairHighlight]
      .map(colour => parseInt(colour.slice(index, index + 2), 16) / 255);
    return [shadow, base, highlight, highlight + (1 - highlight) * .24].join(' ');
  });

  return {
    definitions: `<defs>
      ${channels ? `<filter id="${id}-tone" color-interpolation-filters="sRGB" x="0" y="0" width="100%" height="100%">
        <feComponentTransfer>${channels.map(([slope, intercept], index) => {
          const channel = ['R', 'G', 'B'][index];
          return `<feFunc${channel} type="linear" slope="${slope}" intercept="${intercept}"/>`;
        }).join('')}</feComponentTransfer></filter>` : ''}
      ${bagPlacement ? `<clipPath id="${id}-bag-grip">
        <rect x="${gripX}" y="804" width="115" height="78"/>
      </clipPath><clipPath id="${id}-mobile-bag-grip">
        <rect x="${avatarCanvas.width - gripX - 115}" y="804" width="115" height="78"/>
      </clipPath>` : ''}
    </defs>`,
    'hair-back': hairstyle.back ? hairLayer(hairstyle.back, hairFilter) : '',
    'dress-rear': rearDress ? avatarImage(rearDress) : '',
    'shoes-rear': rearShoe ? avatarImage(rearShoe) : '',
    body: avatarImage(bodyAsset),
    'body-skin': (channels ? avatarImage(avatarAssets[bodyAsset].skinAsset ?? 'studio-skin', toneFilter) : '') +
      (necklineBase ? avatarImage(necklineBase, toneFilter) : ''),
    face: avatarImage('studio-face'),
    'face-skin': channels ? avatarImage('studio-face-skin', toneFilter) : '',
    features: selected(state.face),
    makeup: selected(state.makeup),
    clothing: selected({ bottom, top, dress }),
    outerwear: selected({ outerwear }),
    shoes: state.shoes ? avatarImage(state.shoes) : '',
    accessories: selected(accessories) + (bagPlacement ? `
      <g class="avatar-bag-desktop">${bagArt}<g clip-path="url(#${id}-bag-grip)">${gripArt}</g></g>
      <g class="avatar-bag-mobile">
        <g transform="translate(${avatarCanvas.width} 0) scale(-1 1)">${bagArt}</g>
        <g clip-path="url(#${id}-mobile-bag-grip)">${gripArt}</g>
      </g>` : bagArt),
    'hair-roots': hairstyle.roots ? avatarImage(hairstyle.roots, toneFilter) : '',
    'hair-front': tintedTemples + hairLayer(hairstyle.front, hairFilter),
    earrings: selected({ earrings }),
    'hair-colour': state.colour === 'Natural' ? '' : `<defs><filter id="${id}-hair-tint" color-interpolation-filters="sRGB">
      <feColorMatrix type="saturate" values="0"/>
      <feComponentTransfer>
        <feFuncR type="gamma" amplitude="1" exponent=".55" offset="0"/>
        <feFuncG type="gamma" amplitude="1" exponent=".55" offset="0"/>
        <feFuncB type="gamma" amplitude="1" exponent=".55" offset="0"/>
      </feComponentTransfer>
      <feComponentTransfer>${hairChannels.map((table, index) => {
        const channel = ['R', 'G', 'B'][index];
        return `<feFunc${channel} type="table" tableValues="${table}"/>`;
      }).join('')}</feComponentTransfer></filter></defs>`,
  };
}

const avatarRenders = new WeakMap();

function renderAvatar(container, value, { frame = 'full', id = 'avatar' } = {}) {
  const state = normalizeAvatar(value);
  const layers = avatarLayerMarkup(state, id);
  const previous = avatarRenders.get(container);
  if (!previous || previous.id !== id) {
    container.innerHTML = `<svg class="character-svg" xmlns="http://www.w3.org/2000/svg" role="img">
      ${avatarLayerOrder.map(layer => `<g data-avatar-layer="${layer}"></g>`).join('')}
    </svg>`;
  }
  const svg = container.firstElementChild;
  svg.setAttribute('viewBox', frame === 'face'
    ? avatarCanvas.faceBox
    : `0 0 ${avatarCanvas.width} ${avatarCanvas.height}`);
  svg.setAttribute('aria-label', `Build a Fit avatar with ${state.skin} skin tone and ${wardrobeHair[state.hair].toLowerCase()}`);
  for (const group of svg.children) {
    const layer = group.dataset.avatarLayer;
    if (previous?.id !== id || previous.layers[layer] !== layers[layer]) group.innerHTML = layers[layer];
  }
  avatarRenders.set(container, { id, layers });
}
