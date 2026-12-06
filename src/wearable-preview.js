const wearableTemplates = {
  'mint-scoop-tank': { label: 'Fitted tank', match: /\b(tank(?:\s*top)?|cami|camisole)\b/i },
  'dark-wash-jeans': { label: 'Wide-leg jeans', match: /(?=.*\bjeans\b)(?=.*\b(wide leg|baggy|loose)\b)/i },
  'suede-aviator-jacket': { label: 'Open aviator jacket', match: /\b(aviator jacket|bomber jacket)\b/i },
  'coffee-shoulder-bag': { label: 'Handheld bag', match: /\b(handbag|bag|purse)\b/i },
};

const wearableLinkColours = {
  black: '#303035', white: '#ede8e0', cream: '#dfd1ad', burgundy: '#75293c',
  red: '#a63440', 'mint green': '#8bbeb0', green: '#4e7460', 'dark wash': '#394a51',
  'dark blue': '#364355', blue: '#52758e', pink: '#bd7287', coffee: '#604435',
  brown: '#674838', grey: '#777580', gray: '#777580', yellow: '#caa44a',
};

function buildWearableSpec({ url, name = '', template = '', colour = '' }) {
  const link = closetProductUrl(url);
  if (url && !link) return null;
  let path = link ? new URL(link).pathname : '';
  try { path = decodeURIComponent(path); } catch {}
  const description = (name + ' ' + path).replace(/[-_]+/g, ' ');
  const detected = Object.keys(wearableTemplates).find(id => wearableTemplates[id].match.test(description));
  const id = template || detected;
  if (!Object.hasOwn(wearableTemplates, id)) return null;
  const named = Object.keys(wearableLinkColours).find(label => new RegExp(`\\b${label}\\b`, 'i').test(description));
  return { version: 1, template: id, colour: /^#[a-f\d]{6}$/i.test(colour) ? colour.toLowerCase() : wearableLinkColours[named] ?? null };
}

function validWearableSpec(spec) {
  return spec?.version === 1 && Object.hasOwn(wearableTemplates, spec.template) &&
    (spec.colour === null || (typeof spec.colour === 'string' && /^#[a-f\d]{6}$/i.test(spec.colour)));
}

async function sampleWearableColour(file) {
  if (file.size > 12 * 1024 * 1024) throw new Error('Product photo is too large.');
  const bitmap = await createImageBitmap(file);
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 32;
    canvas.height = 32;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(bitmap, bitmap.width * .28, bitmap.height * .30, bitmap.width * .44, bitmap.height * .42, 0, 0, 32, 32);
    const pixels = ctx.getImageData(0, 0, 32, 32).data;
    const bins = new Map();
    for (let i = 0; i < pixels.length; i += 4) {
      const r = pixels[i], g = pixels[i + 1], b = pixels[i + 2];
      if (pixels[i + 3] < 220 || Math.min(r, g, b) > 235) continue;
      const key = [r, g, b].map(value => value >> 5).join(',');
      const sum = bins.get(key) ?? [0, 0, 0, 0];
      sum[0] += 1;
      sum[1] += r;
      sum[2] += g;
      sum[3] += b;
      bins.set(key, sum);
    }
    const [count, ...rgb] = [...bins.values()].sort((a, b) => b[0] - a[0])[0] ?? [];
    return count ? '#' + rgb.map(value => Math.round(value / count).toString(16).padStart(2, '0')).join('') : '';
  } finally {
    bitmap.close();
  }
}

function wearableColourFilter(id, colour) {
  const channels = [1, 3, 5].map(index => parseInt(colour.slice(index, index + 2), 16) / 255);
  return `<filter id="${id}" color-interpolation-filters="sRGB">
    <feColorMatrix type="saturate" values="0"/>
    <feComponentTransfer>${['R', 'G', 'B'].map(channel =>
      `<feFunc${channel} type="gamma" amplitude="1" exponent=".65" offset="0"/>`).join('')}</feComponentTransfer>
    <feComponentTransfer>${channels.map((value, i) =>
      `<feFunc${'RGB'[i]} type="table" tableValues="${value * .27} ${value * .68} ${value} ${value * .82 + .18} ${value * .57 + .43}"/>`).join('')}
    </feComponentTransfer>
  </filter>`;
}

function addWearableAsset(id, spec) {
  avatarAssets[id] = { ...avatarAssets[spec.template], previewColour: spec.colour };
}
