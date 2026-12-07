// Register vector garments to the same size proportions as the body sprites.
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const destination = path.join(root, 'assets', 'avatar-dress-up');
const rows = [280, 360, 425, 610, 735, 950, 1220, 1500];

function fitGarment(sourceArt, widths) {
  return sourceArt.replace(/ d="([^"]+)"/g, (attribute, pathData) => {
    const fitted = pathData.replace(/(-?\d+) (-?\d+)/g, (pair, x, y) => {
      const lower = rows.findIndex(row => row > Number(y));
      if (lower < 1) return pair;
      const t = (y - rows[lower - 1]) / (rows[lower] - rows[lower - 1]);
      const width = widths[lower - 1] + (widths[lower] - widths[lower - 1]) * t * t * (3 - 2 * t);
      return `${(512 + (x - 512) * width).toFixed(2)} ${y}`;
    });
    return ` d="${fitted}"`;
  });
}

for (const [garment, crop] of [
  ['dark-wash-jeans', '249 577 515 940'],
  ['burgundy-pinstripe-dress', '298 257 430 1175'],
  ['burgundy-pinstripe-dress-rear'],
]) {
  const source = fs.readFileSync(path.join(root, 'character-concepts', garment + '.svg'), 'utf8');
  const variants = {
    small: fitGarment(source, [1, .98, .93, .90, .87, .91, .96, 1]),
    medium: source,
    large: fitGarment(source, [1, 1.02, 1.08, 1.12, 1.14, 1.10, 1.05, 1]),
    ...(crop ? { thumbnail: source.replace('0 0 1024 1536', crop) } : {}),
  };
  for (const [size, art] of Object.entries(variants)) {
    fs.writeFileSync(path.join(destination, `${garment}-${size}.svg`), art);
  }
}
