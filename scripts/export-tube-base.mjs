// Register the painted torso to the existing sprite rig. Requires FFmpeg with libwebp.
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const dir = 'assets/avatar-dress-up/';
const raw = ['-f', 'rawvideo', '-pix_fmt', 'rgba'];
const run = (args, input) => execFileSync('ffmpeg', ['-loglevel', 'error', ...args],
  { cwd: root, input, maxBuffer: 8 * 1024 * 1024 });
const read = file => run(['-i', file, ...raw, 'pipe:1']);
const save = (file, data) => run(['-y', ...raw, '-s', '1024x1536', '-i', 'pipe:0',
  '-c:v', 'libwebp', '-lossless', '1', dir + file + '.webp'], data);
const source = read('character-concepts/tube-base-source.png');
// Sample the tights at the thigh, away from seams and highlights.
const tights = source.subarray((720 * 1024 + 430) * 4, (720 * 1024 + 430) * 4 + 3);
const ramp = (v, a, b) => Math.max(0, Math.min(1, (v - a) / (b - a)));
const ease = t => t * t * (3 - 2 * t);
// Same registration points as export-dress-up-sprites.py.
const rows = [280, 360, 425, 610, 735];
// Match the painted hem and waist to the original garment fitting points.
const torso = [[390,390,1],[420,430,.98],[450,470,.96],[480,508,.94],
  [500,536,.94],[515,553,.94],[550,574,.96],[600,600,1]];
const fits = { small: [1, .98, .93, .90, .87], medium: [1, 1, 1, 1, 1], large: [1, 1.02, 1.08, 1.12, 1.14] };
for (const [size, widths] of Object.entries(fits)) {
  const body = read(dir + 'shared-body-' + size + '.png');
  const skin = read(dir + 'shared-body-skin-' + size + '.png');
  if ([source, body, skin].some(data => data.length !== 1024 * 1536 * 4)) throw Error('Unexpected sprite dimensions');
  for (let y = 235; y < 680; y++) {
    const k = rows.findIndex(row => row > y);
    const width = k === 0 ? 1 : widths[k-1] + (widths[k] - widths[k-1]) * ease(ramp(y, rows[k-1], rows[k]));
    for (let x = 310; x < 715; x++) {
      const u = 512 + (x - 512) / width;
      const distance = Math.abs(u - 510);
      // Leave the original arms, hands, neck joint and lower body intact.
      const edge = y < 430 ? 179 - 65 * ease(ramp(y, 380, 430)) :
        114 - 6 * ramp(y, 430, 475) + 43 * ramp(y, 510, 630);
      const blend = ease(ramp(y, 235, 260)) * ease(ramp(680-y, 0, 55)) *
        ease(ramp(edge - distance, 0, 5 + 50 * ease(ramp(430-y, 0, 50))));
      if (!blend) continue;
      const i = (y * 1024 + x) * 4;
      let sx = u, sy = y;
      if (y > 390 && y < 600) {
        const row = torso.findIndex(([target]) => target >= y);
        const [a,b,w] = torso[row-1], [d,e,h] = torso[row];
        const t = (y-a)/(d-a);
        sy = b + (e-b)*t;
        sx = 510 + (u - 512)/(w + (h-w)*t);
      }
      const j = (Math.floor(sy) * 1024 + Math.floor(sx)) * 4;
      const line = p => source[p] + (source[p+4] - source[p]) * (sx - Math.floor(sx));
      const sample = c => line(j+c) + (line(j+c+4096) - line(j+c)) * (sy - Math.floor(sy));
      // Suppress the translucent halo around the ink outline.
      const alpha = 255 * ramp(sample(3), 85, 212);
      const tone = ramp(sample(0) - sample(1), 16, 38) * ramp(sample(1) - sample(2), 7, 20) * ramp(sample(0), 38, 67);
      // The tube's neutral fabric has a midtone of 32. Retain its folds and ink edges.
      const fabric = sy >= 365 && sy <= 550 && Math.abs(sx - 510) < 118
        ? ramp(15 - (sample(0) - sample(2)), 0, 9) * ramp(sample(1), 4, 14) : 0;
      for (let c = 0; c < 3; c++) {
        const colour = sample(c) * (1 - .13 * tone) * (1 - fabric) +
          fabric * tights[c] * Math.pow(sample(1) / 32, .65);
        skin[i+c] = body[i+c] = Math.round(body[i+c] * (1 - blend) + colour * blend);
      }
      skin[i+3] = Math.round(skin[i+3] * (1 - blend) + alpha * tone * blend);
      body[i+3] = Math.round(body[i+3] * (1 - blend) + alpha * blend);
    }
  }
  save('tube-base-' + size, body);
  save('tube-base-skin-' + size, skin);
}
