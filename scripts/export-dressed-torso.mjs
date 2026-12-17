import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const directory = 'assets/avatar-dress-up/';
const raw = ['-f', 'rawvideo', '-pix_fmt', 'rgba'];
const run = (args, input) => execFileSync('ffmpeg', ['-loglevel', 'error', ...args],
  { cwd: root, input, maxBuffer: 8 * 1024 * 1024 });
const startX = 340;
const startY = 345;
const width = 344;
const height = 181;
const offset = (x, y) => (y * 1024 + x) * 4;

for (const size of ['small', 'medium', 'large']) {
  const body = run(['-i', directory + 'tube-base-' + size + '.webp', ...raw, 'pipe:1']);
  const patch = Buffer.alloc(width * height * 4);
  for (let x = startX; x < startX + width; x++) {
    for (let y = startY; y < startY + height; y++) {
      const pixel = offset(x, y);
      const warmth = body[pixel] - body[pixel + 2];
      if (body[pixel + 3] < 32 || warmth > 35) continue;

      // Extend the existing skin colours across the fabric, with a smooth
      // transition from the chest to the abdomen on the original silhouette.
      const inward = Math.max(426, Math.min(596, x));
      const chest = offset(Math.max(400, Math.min(622, x)), 354);
      const abdomen = offset(inward, 520);
      const t = Math.max(0, Math.min(1, (y - 367) / 145));
      const mix = t * t * (3 - 2 * t);
      const output = ((y-startY)*width + x-startX)*4;
      const edge = Math.max(0, Math.min(1, (Math.abs(x - 512) - 78) / 35));
      const edgeShade = 1 - edge * (1 - Math.min(1, .64 + body[pixel + 1] / 65));
      for (let channel = 0; channel < 3; channel++) {
        patch[output+channel] = Math.round((body[chest+channel]*(1-mix) + body[abdomen+channel]*mix)*edgeShade);
      }
      patch[output+3] = Math.round(body[pixel+3] * Math.max(0, Math.min(1, (35-warmth)/16)));
    }
  }
  run(['-y', ...raw, '-s', `${width}x${height}`, '-i', 'pipe:0', '-c:v', 'libwebp',
    '-quality', '90', directory + 'dressed-torso-' + size + '.webp'], patch);
}
