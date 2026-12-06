const garmentImageTypes = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/avif']);
const garmentImageLimit = 12 * 1024 * 1024;

async function fetchGarmentProduct(url, signal) {
  const deadline = AbortSignal.timeout(20000);
  const fetchSignal = signal ? AbortSignal.any([signal, deadline]) : deadline;
  const options = { signal: fetchSignal, credentials: 'omit', referrerPolicy: 'no-referrer' };
  try {
    const response = await fetch(url, options);
    if (!response.ok) throw new Error();
    const type = response.headers.get('content-type')?.split(';')[0];
    if (garmentImageTypes.has(type)) {
      return { original: await ingestGarmentImage({ file: await readGarmentResponse(response, garmentImageLimit, type) }, signal) };
    }
    if (type !== 'text/html') throw new Error();
    const html = await readGarmentResponse(response, 2 * 1024 * 1024, type);
    const markup = document.createElement('template');
    markup.innerHTML = await html.text();
    const page = markup.content;
    const image = page.querySelector('meta[property="og:image"], meta[name="twitter:image"]')?.content;
    if (!image) throw new Error();
    const imageUrl = new URL(image, response.url || url).href;
    const original = await ingestGarmentImage({ imageUrl }, fetchSignal);
    return { original, imageUrl, name: page.querySelector('meta[property="og:title"]')?.content || page.querySelector('title')?.textContent };
  } catch (error) {
    if (signal?.aborted) throw error;
    const unavailable = new Error('Could not get a product image from this link. Upload a photo or snip a screenshot.');
    unavailable.code = 'product-image-unavailable';
    throw unavailable;
  }
}

async function readGarmentResponse(response, limit, type) {
  if (Number(response.headers.get('content-length')) > limit) throw new Error('This file is too large to import.');
  const reader = response.body.getReader();
  const chunks = [];
  let length = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    length += value.byteLength;
    if (length > limit) {
      await reader.cancel();
      throw new Error('This file is too large to import.');
    }
    chunks.push(value);
  }
  return new Blob(chunks, { type });
}

async function ingestGarmentImage({ file, imageUrl }, signal) {
  let original = file?.size ? file : null;
  if (!original && imageUrl) {
    const url = closetProductUrl(imageUrl);
    if (!url) throw new Error('Enter a direct HTTP or HTTPS image link.');
    let response;
    try {
      response = await fetch(url, { signal, credentials: 'omit', referrerPolicy: 'no-referrer' });
    } catch (error) {
      if (signal?.aborted) throw error;
      throw new Error('This site blocks image access. Upload a product photo instead.');
    }
    if (!response.ok || !garmentImageTypes.has(response.headers.get('content-type')?.split(';')[0])) {
      throw new Error('Use a direct link to a PNG, JPEG, WebP, or AVIF image.');
    }
    original = await readGarmentResponse(response, garmentImageLimit, response.headers.get('content-type').split(';')[0]);
  }
  if (!original) return null;
  if (!garmentImageTypes.has(original.type) || original.size > garmentImageLimit) {
    throw new Error('Use a PNG, JPEG, WebP, or AVIF image smaller than 12 MB.');
  }
  return original;
}

function isolatePlainBackground(data, width, height) {
  const pixelCount = width * height;
  const corners = [0, (width - 1) * 4, (pixelCount - width) * 4, (pixelCount - 1) * 4];
  if (corners.every(i => data[i + 3] < 20)) return 'original-alpha';
  const distance = i => Math.max(Math.abs(data[i] - data[0]),
    Math.abs(data[i + 1] - data[1]), Math.abs(data[i + 2] - data[2]));
  if (corners.some(i => data[i + 3] < 245 || distance(i) > 13)) return 'complex-background';
  const marked = new Uint8Array(pixelCount);
  const queue = new Uint32Array(pixelCount);
  let tail = 0;
  const enqueue = pixel => {
    if (marked[pixel] || distance(pixel * 4) > 18) return;
    marked[pixel] = 1;
    queue[tail++] = pixel;
  };
  for (let x = 0; x < width; x++) {
    enqueue(x);
    enqueue(pixelCount - width + x);
  }
  for (let y = 0; y < height; y++) {
    enqueue(y * width);
    enqueue(y * width + width - 1);
  }
  for (let head = 0; head < tail; head++) {
    const i = queue[head];
    const x = i % width;
    if (x) enqueue(i - 1);
    if (x < width - 1) enqueue(i + 1);
    if (i >= width) enqueue(i - width);
    if (i < pixelCount - width) enqueue(i + width);
  }
  if (tail < pixelCount * .09 || tail > pixelCount * .94) return 'complex-background';
  for (let i = 0; i < tail; i++) data[queue[i] * 4 + 3] = 0;
  return 'plain-background-removed';
}

async function prepareGarmentImage(original) {
  let bitmap;
  try { bitmap = await createImageBitmap(original); }
  catch { throw new Error('This image could not be read. Try another product photo.'); }
  try {
    if (Math.min(bitmap.width, bitmap.height) < 96) {
      throw new Error('Use a clearer product photo at least 96 pixels wide and tall.');
    }
    const scale = Math.min(1, 768 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    const width = canvas.width = Math.round(bitmap.width * scale);
    const height = canvas.height = Math.round(bitmap.height * scale);
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(bitmap, 0, 0, width, height);
    const image = ctx.getImageData(0, 0, width, height);
    const isolation = isolatePlainBackground(image.data, width, height);
    if (isolation === 'complex-background') return { width, height, isolation, cutout: null };
    ctx.putImageData(image, 0, 0);
    const cutout = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
    return { width, height, isolation, cutout };
  } finally {
    bitmap.close();
  }
}
