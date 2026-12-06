// Turn an isolated product image into colour paths. The result traces the
// product pixels. It never fills an unsupported import with a curated sprite.
function traceGarmentPixels(data, width, height) {
  const paths = new Map();
  let minX = width, minY = height, maxX = -1, maxY = -1;
  const rows = [];
  const colourAt = i => {
    if (data[i + 3] < 145) return '';
    return '#' + [0, 1, 2].map(c => (Math.min(255, Math.round(data[i + c] / 17) * 17))
      .toString(16).padStart(2, '0')).join('');
  };
  for (let y = 0; y < height; y++) {
    const runs = [];
    let first = -1;
    for (let x = 0; x < width;) {
      const colour = colourAt((y * width + x) * 4);
      let end = x + 1;
      while (end < width && colourAt((y * width + end) * 4) === colour) end++;
      if (colour) {
        minX = Math.min(minX, x);
        maxX = Math.max(maxX, end - 1);
        minY = Math.min(minY, y);
        maxY = y;
        if (!paths.has(colour)) paths.set(colour, []);
        paths.get(colour).push(`M${x} ${y}h${end - x}v1H${x}z`);
        if (first < 0) first = x;
      } else if (first >= 0) {
        runs.push([first, x - 1]);
        first = -1;
      }
      x = end;
    }
    if (first >= 0) runs.push([first, width - 1]);
    rows.push(runs);
  }
  if (maxX <= minX || maxY <= minY) return null;
  const w = maxX - minX + 1, h = maxY - minY + 1;
  const band = fraction => rows[minY + Math.floor((h - 1) * fraction)]
    .filter(([a, b]) => b - a >= w * .08);
  return {
    width: w, height: h, bands: [.12, .30, .52, .85].map(band),
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${minX} ${minY} ${w} ${h}">${[...paths]
      .map(([colour, commands]) => `<path fill="${colour}" d="${commands.join('')}"/>`).join('')}</svg>`,
  };
}

async function vectoriseGarment(cutout) {
  const bitmap = await createImageBitmap(cutout);
  try {
    const scale = Math.min(1, 210 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext('2d');
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return traceGarmentPixels(context.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height);
  } finally {
    bitmap.close();
  }
}

function vectorGarmentFit(vector, classification) {
  const [upper, , middle, lower] = vector.bands;
  const ratio = vector.width / vector.height;
  if (classification.reason === 'multiple-items') return null;
  // Require separated straps/handle above one connected body. This avoids
  // putting a full photo, shirt sleeves, or a detached accessory on the rig.
  if (upper.length !== 2 || middle.length !== 1 || lower.length !== 1) return null;
  if (classification.template === 'coffee-shoulder-bag' || (!classification.category && ratio > 1.03)) {
    return ratio >= .78 && ratio <= 2.5 ? 'coffee-shoulder-bag' : null;
  }
  if (classification.category && classification.template !== 'mint-scoop-tank') return null;
  return ratio >= .47 && ratio <= 1.03 ? 'mint-scoop-tank' : null;
}

function registerVectorWearable(id, fit, src) {
  const base = avatarAssets[fit];
  const sprites = {};
  const parts = [];
  for (const [size, sprite] of Object.entries(base.sprites)) {
    const part = id + '-' + size;
    sprites[size] = part;
    parts.push(part);
    const frame = fit === 'mint-scoop-tank'
      ? { x: { S: 402, M: 398, L: 386 }[size], y: 270,
          width: { S: 221, M: 229, L: 249 }[size], height: 337, aspect: 'none' }
      : avatarAssets[sprite];
    avatarAssets[part] = { ...frame, src };
  }
  avatarAssets[id] = { ...base, sprites, thumbnail: src };
  return [id, ...parts];
}
