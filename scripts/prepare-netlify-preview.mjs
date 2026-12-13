// Stage only browser runtime files. Never deploy the repository root.
import { cpSync, mkdtempSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, extname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const destination = mkdtempSync(join(root, '.netlify-preview-'));
cpSync(join(root, 'index.html'), join(destination, 'index.html'));
cpSync(join(root, 'src'), join(destination, 'src'), { recursive: true });
const requiredPng = new Set(['burgundy-dress-neckline-base.png', 'black-patent-heels-front.png',
  'black-patent-heels-rear.png', 'black-patent-heels-thumbnail.png', 'pixel-arrow.png', 'pixel-hand.png']);
for (const folder of ['avatar-hair', 'avatar-dress-up', 'fonts', 'cursors']) {
  cpSync(join(root, 'assets', folder), join(destination, 'assets', folder), {
    recursive: true,
    filter: path => statSync(path).isDirectory() || ['.webp', '.svg', '.ttf', '.txt'].includes(extname(path)) || requiredPng.has(basename(path)),
  });
}
writeFileSync(join(destination, '_headers'), '/*\n  X-Robots-Tag: noindex, nofollow\n  Cache-Control: public, max-age=0, must-revalidate\n');
function totals(folder) {
  return readdirSync(folder, { withFileTypes: true }).reduce((sum, entry) => {
    const path = join(folder, entry.name);
    const value = entry.isDirectory() ? totals(path) : { files: 1, bytes: statSync(path).size };
    return { files: sum.files + value.files, bytes: sum.bytes + value.bytes };
  }, { files: 0, bytes: 0 });
}
console.log(JSON.stringify({ directory: destination, ...totals(destination) }));
