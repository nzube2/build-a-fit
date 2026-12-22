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
  'shoes', 'bottoms', 'clothing', 'outerwear', 'accessories', 'hair-roots', 'hair-front', 'earrings', 'hair-colour',
];

// Deep Wave follows the shoulders before the long locks pass behind the outfit.
const deepWaveShoulder = 'M0 302 H300 C355 302 381 287 420 257 Q512 218 604 257 C643 287 669 302 724 302 H1024';

function avatarTextureSource(id, colour = 'Natural') {
  const original = avatarAssets[id].src;
  const coloured = colour === 'Natural' ? original : original.replace(hairstylePath, hairstylePath + `colours/${colour.replaceAll(' ', '-')}/`);
  return typeof matchMedia === 'function' && matchMedia('(max-width: 650px)').matches && coloured.startsWith(hairstylePath) && !coloured.includes('lips-original')
    ? coloured.replace(hairstylePath, hairstylePath + 'mobile/') : coloured;
}

function avatarImage(id, attributes = '', sourceOverride) {
  const { src, x = 0, y = 0, width = avatarCanvas.width, height = avatarCanvas.height, aspect } = avatarAssets[id];
  const mobileHair = typeof matchMedia === 'function' && matchMedia('(max-width: 650px)').matches && src.startsWith(hairstylePath) && !src.includes('lips-original');
  const resolved = sourceOverride ?? (mobileHair ? src.replace(hairstylePath, hairstylePath + 'mobile/') : src);
  return `<image href="${resolved}" x="${x}" y="${y}" width="${width}" height="${height}" ${aspect ? `preserveAspectRatio="${aspect}"` : ''} ${attributes}/>`;
}

function longKnotlessBraids(image, id, bodySize) {
  const wave = avatarAssets['deep-wave-front'];
  const reference = avatarAssets[wave.sprites[bodySize] ?? 'deep-wave-front'];
  const end = reference.y + reference.height;
  // Reflect the straight section between y=343 and 425 at each join so
  // the braid texture stays continuous without stretching the roots.
  const strand = id + '-strand';
  return `<defs>
    <g id="${strand}">${image}</g>
    <clipPath id="${id}-braid-tips">
      <path d="M360 0H660V615L630 ${end-29}L625 ${end-53}L618 ${end}L609 ${end-46}L603 ${end-14}L594 ${end-59}L586 ${end-32}L575 615H452L439 ${end-41}L432 ${end-67}L424 ${end-12}L417 ${end-42}L410 ${end}L402 ${end-55}L394 ${end-19}L386 ${end-47}L380 ${end-31}L360 615Z"/>
    </clipPath>
  </defs><g clip-path="url(#${id}-braid-tips)">
    <svg width="1024" height="429" overflow="hidden"><use href="#${strand}"/></svg>
    ${[425, 507, 589, 671].map((y, i) => `<svg y="${y}" width="1024" height="86" overflow="hidden">
      <use href="#${strand}" transform="${i % 2 ? 'translate(0 -343)' : 'translate(0 425) scale(1 -1)'}"/>
    </svg>`).join('')}
  </g>`;
}

function avatarLayerMarkup(state, id, builder = false) {
  const { channels } = skinTones[state.skin];
  const toneFilter = channels ? `filter="url(#${id}-tone)"` : '';
  const upperGarment = state.clothing.top ?? state.clothing.dress ?? state.clothing.outerwear;
  const dressUpBody = builder || upperGarment ? dressUpBodies[state.bodySize] : undefined;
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
  const dressedTorso = upperGarment ? bodyAsset.replace('tube-base-', 'dressed-torso-') : null;
  const hairstyle = avatarHairAssets[state.hair];
  const hairLayer = asset => {
    const sprite = avatarAssets[asset].sprites?.[state.bodySize] ?? asset;
    const image = avatarImage(sprite, '', avatarTextureSource(sprite, state.colour));
    if (asset === 'ponytail-front') {
      // Restore the arc lost at the sprite's top edge using the selected texture.
      return `<defs><clipPath id="${id}-crown"><path d="M507 4 Q535 -13 564 4Z"/></clipPath></defs>
        <g clip-path="url(#${id}-crown)"><g transform="translate(0 -6)">${image}</g></g>${image}`;
    }
    return asset === 'braids-front' ? longKnotlessBraids(image, id, state.bodySize) : image;
  };
  const frontHair = hairLayer(hairstyle.front);
  const deepWave = state.hair === 'deep-wave';
  const deepWaveFront = deepWave ? `<g clip-path="url(#${id}-wave-front)">${frontHair}</g>` : frontHair;
  const deepWaveRear = deepWave ? `<g clip-path="url(#${id}-wave-rear)">${frontHair}</g>` : '';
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
  const lipOutline = 'M491 190 C497 189 502 181 507 180 C510 179 511 182 514 182 C517 182 519 179 522 181 C528 183 532 188 538 190 C534 195 531 200 524 202 C518 205 510 205 504 202 C498 200 495 195 491 190Z';
  const lipRGB = lipColours[state.lipBase] === 'transparent' ? [1, 1, 1] : [1, 3, 5].map(i => parseInt(lipColours[state.lipBase].slice(i, i + 2), 16) / 255);
  // Original lip midtones are dark brown. Map those midtones to the chosen
  // swatch rather than treating them as black in a generic grayscale ramp.
  // Keep the darkest mouth crease and the brightest painted gloss intact.
  const lips = `<defs><clipPath id="${id}-lip-shape"><path d="${lipOutline}"/></clipPath><filter id="${id}-lip-tint" color-interpolation-filters="sRGB"><feColorMatrix type="saturate" values="0"/><feComponentTransfer>${lipRGB.map((c, i) => `<feFunc${['R','G','B'][i]} type="table" tableValues="0 ${c * .55} ${c} ${c + (1 - c) * .22} ${c + (1 - c) * .48} ${c + (1 - c) * .7} 1"/>`).join('')}</feComponentTransfer></filter></defs>` +
    (state.lipBase !== 'Natural' ? `<defs><clipPath id="${id}-mouth-opening"><path d="M500 188 Q505 187 510 189 L514 191 Q519 188 526 190 Q520 194 513 194 Q505 193 500 188Z"/></clipPath></defs><g clip-path="url(#${id}-lip-shape)">${avatarImage('studio-lips', '', avatarTextureSource('studio-lips', state.lipBase))}</g><g clip-path="url(#${id}-mouth-opening)">${avatarImage('studio-lips')}</g>` : '') +
    (state.lipLiner !== 'Natural' ? `<g clip-path="url(#${id}-lip-shape)"><path d="${lipOutline}" fill="none" stroke="${lipColours[state.lipLiner]}" stroke-width="${state.lipLiner === 'Pink' ? 2.8 : 2.4}" stroke-opacity=".95" stroke-linecap="round" stroke-linejoin="round"/></g>` : '');
  const tintedTemples = hairFilter && ['buzz', 'curls', 'ponytail'].includes(state.hair)
    ? avatarImage('temple-hair', '', avatarTextureSource('temple-hair', state.colour)) : '';
  const [hairBase, hairHighlight, hairShadow] = hairColours[state.colour];
  const hairChannels = [1, 3, 5].map(index => {
    const [shadow, base, highlight] = [hairShadow, hairBase, hairHighlight]
      .map(colour => parseInt(colour.slice(index, index + 2), 16) / 255);
    return [shadow, base, highlight, highlight + (1 - highlight) * .24].join(' ');
  });

  return {
    definitions: `<defs>
      ${deepWave ? `<clipPath id="${id}-wave-front"><path transform="translate(0 4)" d="${deepWaveShoulder} V0 H0Z"/></clipPath>
      <clipPath id="${id}-wave-rear"><path d="${deepWaveShoulder} V1536 H0Z"/></clipPath>` : ''}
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
    'hair-back': (hairstyle.back ? hairLayer(hairstyle.back, hairFilter) : '') + deepWaveRear,
    'dress-rear': rearDress ? avatarImage(rearDress) : '',
    'shoes-rear': rearShoe ? avatarImage(rearShoe) : '',
    body: avatarImage(bodyAsset),
    'body-skin': (channels ? avatarImage(avatarAssets[bodyAsset].skinAsset ?? 'studio-skin', toneFilter) : '') +
      (dressedTorso ? avatarImage(dressedTorso, toneFilter) : '') +
      (necklineBase ? avatarImage(necklineBase, toneFilter) : ''),
    face: avatarImage('studio-face'),
    'face-skin': channels ? avatarImage('studio-face-skin', toneFilter) : '',
    features: selected(state.face),
    makeup: selected(state.makeup) + lips,
    bottoms: selected({ bottom }),
    clothing: selected({ top, dress }),
    outerwear: selected({ outerwear }),
    shoes: state.shoes ? avatarImage(state.shoes) : '',
    accessories: selected(accessories) + (bagPlacement ? `
      <g class="avatar-bag-desktop">${bagArt}<g clip-path="url(#${id}-bag-grip)">${gripArt}</g></g>
      <g class="avatar-bag-mobile">
        <g transform="translate(${avatarCanvas.width} 0) scale(-1 1)">${bagArt}</g>
        <g clip-path="url(#${id}-mobile-bag-grip)">${gripArt}</g>
      </g>` : bagArt),
    'hair-roots': hairstyle.roots ? avatarImage(hairstyle.roots, toneFilter) : '',
    'hair-front': tintedTemples + deepWaveFront,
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
const pendingAvatarSwaps = new WeakMap();
const avatarTextureCache = new Map();
function trimAvatarTextureCache() {
  const mobile = typeof matchMedia === 'function' && matchMedia('(max-width: 650px)').matches;
  const budget = (mobile ? 8 : 24) * 1024 * 1024;
  let bytes = [...avatarTextureCache.values()].reduce((sum, entry) => sum + entry.bytes, 0);
  while (avatarTextureCache.size && (avatarTextureCache.size > 24 || bytes > budget)) {
    const oldest = avatarTextureCache.keys().next().value;
    bytes -= avatarTextureCache.get(oldest).bytes;
    avatarTextureCache.delete(oldest);
  }
}
function decodeAvatarTexture(url, priority = 'auto') {
  if (avatarTextureCache.has(url)) {
    const entry = avatarTextureCache.get(url);
    if (priority === 'high') entry.image.fetchPriority = priority;
    avatarTextureCache.delete(url);
    avatarTextureCache.set(url, entry);
    return entry.ready;
  }
  const image = new Image();
  image.decoding = 'async';
  image.fetchPriority = priority;
  image.src = url;
  const entry = { image, bytes: 0, ready: null };
  entry.ready = image.decode().then(() => {
    entry.bytes = image.naturalWidth * image.naturalHeight * 4;
    trimAvatarTextureCache();
  }).catch(error => {
    if (avatarTextureCache.get(url) === entry) avatarTextureCache.delete(url);
    throw error;
  });
  avatarTextureCache.set(url, entry);
  trimAvatarTextureCache();
  return entry.ready;
}

function prepareAvatarTextures(value) {
  const state = normalizeAvatar(value);
  const hair = avatarHairAssets[state.hair];
  const urls = [hair.front, hair.back].filter(Boolean).map(asset =>
    avatarTextureSource(avatarAssets[asset].sprites?.[state.bodySize] ?? asset, state.colour));
  if (state.colour !== 'Natural' && ['buzz', 'curls', 'ponytail'].includes(state.hair)) urls.push(avatarTextureSource('temple-hair', state.colour));
  if (state.lipBase !== 'Natural') urls.push(avatarTextureSource('studio-lips', state.lipBase));
  return Promise.all(urls.map(url => decodeAvatarTexture(url)));
}

let avatarWarmGeneration = 0;
function warmAvatarChoices(value, category) {
  const generation = ++avatarWarmGeneration;
  if (navigator.connection?.saveData) return;
  const styles = Object.keys(avatarHairAssets);
  const index = styles.indexOf(value.hair);
  const choices = category === 'lips'
    ? Object.keys(lipColours).map(lipBase => ({ ...value, lipBase }))
    : [1, 2].map(offset => ({ ...value, hair: styles[(index + offset) % styles.length] }));
  const next = () => {
    if (generation !== avatarWarmGeneration || !choices.length) return;
    prepareAvatarTextures(choices.shift()).catch(() => {}).then(() => {
      if ('requestIdleCallback' in window) requestIdleCallback(next);
      else setTimeout(next, 80);
    });
  };
  if ('requestIdleCallback' in window) requestIdleCallback(next);
  else setTimeout(next, 120);
}

function renderAvatar(container, value, { frame = 'full', id = 'avatar' } = {}) {
  const state = normalizeAvatar(value);
  const previous = avatarRenders.get(container);
  const signature = JSON.stringify(state);
  // The ponytail starts at y=0, above the usual face crop.
  const faceBox = state.hair === 'ponytail' ? '317 -18 390 465' : avatarCanvas.faceBox;
  const viewBox = frame === 'face' ? faceBox : `0 0 ${avatarCanvas.width} ${avatarCanvas.height}`;
  if (previous?.id === id && previous.signature === signature) {
    pendingAvatarSwaps.delete(container);
    if (container.firstElementChild.getAttribute('viewBox') !== viewBox) container.firstElementChild.setAttribute('viewBox', viewBox);
    return;
  }
  const builder = Boolean(container.closest?.('.builder-stage'));
  const layers = avatarLayerMarkup(state, id, builder);
  const commit = () => {
    pendingAvatarSwaps.delete(container);
    if (!previous || previous.id !== id) {
      container.innerHTML = `<svg class="character-svg" xmlns="http://www.w3.org/2000/svg" role="img">
        ${avatarLayerOrder.map(layer => `<g data-avatar-layer="${layer}"></g>`).join('')}
      </svg>`;
    }
    const svg = container.firstElementChild;
    svg.setAttribute('viewBox', viewBox);
    svg.setAttribute('data-hairstyle', state.hair);
    svg.setAttribute('aria-label', `Build a Fit avatar with ${state.skin} skin tone and ${wardrobeHair[state.hair].toLowerCase()}`);
    for (const group of svg.children) {
      const layer = group.dataset.avatarLayer;
      if (previous?.id !== id || previous.layers[layer] !== layers[layer]) group.innerHTML = layers[layer];
    }
    avatarRenders.set(container, { id, layers, signature });
  };
  const garmentLayers = ['body', 'body-skin', 'dress-rear', 'clothing', 'outerwear', 'bottoms'];
  const changed = garmentLayers.filter(layer => previous?.layers[layer] !== layers[layer]);
  if (!builder || previous?.id !== id || !changed.length) {
    commit();
    return;
  }
  const pending = pendingAvatarSwaps.get(container);
  if (pending?.signature === signature && pending.viewBox === viewBox) return;
  const swap = { signature, viewBox };
  pendingAvatarSwaps.set(container, swap);
  const imageURLs = new Set(changed.flatMap(layer =>
    [...layers[layer].matchAll(/<image\s+href="([^"]+)"/g)].map(match => match[1])));
  // Keep the current body and outfit visible until the replacement is decoded.
  Promise.all([...imageURLs].map(url => decodeAvatarTexture(url, 'high'))).then(() => {
    if (pendingAvatarSwaps.get(container) === swap && container.isConnected) commit();
  }).catch(() => {
    if (pendingAvatarSwaps.get(container) === swap) pendingAvatarSwaps.delete(container);
  });
}
