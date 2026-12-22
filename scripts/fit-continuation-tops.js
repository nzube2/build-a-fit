const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const {execFileSync} = require('node:child_process');

// Avatar coordinates for the medium pose. Width varies by body preset.
const placements = [
  // Keep the sweetheart neckline at the chest while extending the peplum to
  // the natural waist/shorts line; the wider control box gives the torso mesh
  // enough cloth to wrap the bust on all three body presets.
  ['Blue strapless bow top', 346, 280, 270],
  ['Cream printed wrap blouse', 248, 592, 499],
  ['Cream slogan long sleeve top', 269, 592, 481],
  null, // Retired wardrobe #13.
  ['Blue striped button blouse', 246, 602, 507],
  ['Pink bow blouse', 241, 618, 551],
  ['Burgundy lace tie front top', 285, 361, 315],
  ['Floral halter top', 248, 248, 350],
  ['Rose fitted long sleeve top', 258, 602, 494],
  ['Brown ring halter top', 243, 248, 357],
  ['Black floral bell sleeve blouse', 258, 610, 489],
  null, // Retired wardrobe #21.
  ['Taupe fitted jacket top', 250, 596, 532],
  null, // Retired wardrobe #23.
  ['Yellow knit button top', 262, 389, 369],
  ['Black fitted polo', 249, 390, 356],
  ['Burgundy wrap blouse', 272, 558, 435],
];

module.exports = function fitContinuationTops(refs, output, ffmpeg, selectedNumbers, selectedSizes) {
  const manifest = JSON.parse(fs.readFileSync(path.join(refs, 'continuation.json'), 'utf8').replace(/^\uFEFF/, ''));
  if (manifest.length !== placements.length) throw Error('Continuation artwork and catalog counts differ');
  const raw = ['-f', 'rawvideo', '-pix_fmt', 'rgba'];
  return manifest.map(({ productId, url, reference }, index) => {
    if (index === 1 || placements[index] === null) return null;
    if (selectedNumbers && !selectedNumbers.includes(index + 10)) return null;
    const [name, y, width, height] = placements[index];
    const slug = 'temu-top-' + productId.toLowerCase();
    const original = path.join(refs, `original-top-${index+1}.png`);
    const hasOriginal = fs.existsSync(original);
    const file = hasOriginal ? original : path.join(refs, reference);
    const source = ffmpeg(['-i', file, ...raw, 'pipe:1']);
    const sourceWidth = fs.readFileSync(file).readUInt32BE(16);
    let left = sourceWidth, top = Infinity, right = -1, bottom = -1;
    for (let pixel = 0; pixel < source.length / 4; pixel++) {
      if (source[pixel * 4 + 3] < 16) continue;
      const x = pixel % sourceWidth;
      const row = Math.floor(pixel / sourceWidth);
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, row);
      bottom = Math.max(bottom, row);
    }
    if (right < left) throw Error('Empty garment: ' + reference);
    const bounds = [right-left+1, bottom-top+1, left, top].join(':');
    const nativeWidth = right-left+1;
    const nativeHeight = bottom-top+1;
    const scale = Math.min(1, 640 / Math.max(nativeWidth,nativeHeight));
    const bitmapWidth = Math.round(nativeWidth*scale);
    const bitmapHeight = Math.round(nativeHeight*scale);
    const cropped = ffmpeg(['-i',file,'-vf',`format=rgba,crop=${bounds},scale=${bitmapWidth}:${bitmapHeight}`,...raw,'pipe:1']);
    if (hasOriginal && [1,4].includes(index)) {
      // Only the front collar belongs in this layer. The back band would
      // otherwise float across the neck when the blouse is worn.
      const left = index === 1 ? .39 : .415;
      const depth = index === 1 ? .062 : .074;
      for (let row=0; row<bitmapHeight*depth; row++) {
        for (let col=Math.ceil(bitmapWidth*left); col<bitmapWidth*(1-left); col++) {
          cropped[(row*bitmapWidth+col)*4+3] = 0;
        }
      }
    }
    const webp = thumbnail => ffmpeg([...raw,'-s',bitmapWidth+'x'+bitmapHeight,'-i','pipe:0',
      ...(thumbnail ? ['-vf','scale=144:144:force_original_aspect_ratio=decrease'] : []),
      '-c:v','libwebp','-quality','82','-f','image2pipe','pipe:1'],cropped).toString('base64');
    const thumbnail = webp(true);
    const working = fs.mkdtempSync(path.join(os.tmpdir(), 'build-a-fit-warp-'));
    const pixels = path.join(working, 'source.rgba');
    const sizes = [['small',.92],['medium',1],['large',1.10]].map(([size,factor]) => {
      // The last two reference tops already have broad, structured shoulders.
      // Do not add the generic large-size width boost there: it reads as padding.
      const shoulderSensitiveTop = index >= 15;
      const sizeFactor = shoulderSensitiveTop && size === 'large' ? 1 : factor;
      const fittedWidth = Math.round(width*sizeFactor);
      const shoulderLift = size !== 'large' && [4,14].includes(index) ? 9 : 0;
      return {size, box:[(1024-fittedWidth)/2,y-shoulderLift,fittedWidth,height+shoulderLift],
        body:path.resolve(output,'..','tube-base-'+size+'.webp'),
        output:path.join(working,size+'.webp')};
    });
    try {

      const sourcePng = ffmpeg([...raw,'-s',bitmapWidth+'x'+bitmapHeight,'-i','pipe:0','-c:v','png','-f','image2pipe','pipe:1'],cropped);
      fs.writeFileSync(pixels,sourcePng);
      for (const entry of sizes) {
        if (selectedSizes && !selectedSizes.includes(entry.size)) continue;
        execFileSync(process.env.BUILD_A_FIT_PYTHON || 'python', [
          path.join(__dirname,'envelope.py'),entry.body,pixels,entry.output,
          '--piece',String(index+10),'--size',entry.size,'--box',...entry.box.map(v=>String(Math.round(v))),
        ]);
        const bitmap = fs.readFileSync(entry.output).toString('base64');
        const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1536"><image width="1024" height="1536" href="data:image/webp;base64,'+bitmap+'"/></svg>';
        fs.writeFileSync(path.join(output,slug+'-'+entry.size+'.svg'),svg);
      }
    } finally {
      for (const file of [pixels,...sizes.map(entry=>entry.output)]) if (fs.existsSync(file)) fs.unlinkSync(file);
      fs.rmdirSync(working);
    }
    if (!selectedSizes) fs.writeFileSync(path.join(output, slug+'-thumbnail.svg'),
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${bitmapWidth} ${bitmapHeight}"><image width="${bitmapWidth}" height="${bitmapHeight}" href="data:image/webp;base64,${thumbnail}"/></svg>`);
    return {id:slug, slug, name, productId, url, reference:hasOriginal ? path.basename(original) : reference,
      retailer:'Temu', affiliate:true, wardrobeNumber:index+10, artVersion: [2,8].includes(index) ? 'cuffs-3' : (index === 12 ? 'numbered-3' : ([4,14].includes(index) ? 'fit-3' : 'numbered-2'))};
  }).filter(Boolean);
};

