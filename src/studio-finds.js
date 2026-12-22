const studioFinds = [
  [27, 'Blue gingham asymmetric shirt'],
  [28, 'Burgundy collared button top'],
  [29, 'Blue and white split-hem vest'],
  [30, 'Black polka-dot halter'],
  [32, 'Ivory stand-collar vest'],
  [33, 'Blue butterfly handkerchief halter'],
  [34, 'Floral ruffle bow blouse'],
  [35, 'Ivory ribbed tank'],
  [36, "Yellow 90’s Girl crop tee"],
];

for (const [wardrobeNumber, name, url, productId] of studioFinds) {
  const id = 'studio-find-' + wardrobeNumber;
  const prefix = dressUpAvatarPath + 'studio-finds/' + wardrobeNumber + '-';
  const version = wardrobeNumber === 32 ? '?v=fit-4' :
    wardrobeNumber === 33 ? '?v=fit-3' :
    [29, 34].includes(wardrobeNumber) ? '?v=fit-2' :
    wardrobeNumber === 36 ? '?v=generated-2' : '';
  const sprites = {};
  for (const [key,size] of [['S','small'],['M','medium'],['L','large']]) {
    sprites[key] = id + '-' + size;
    const spriteVersion = wardrobeNumber === 36 && size === 'large' ? '?v=generated-3' : version;
    avatarAssets[sprites[key]] = { src: prefix + size + '.webp' + (spriteVersion || '?v=1') + '&edge=1' };
  }
  avatarAssets[id] = {name, wardrobeNumber, url, productId, category:'clothing',
    slot:'top', layer:'clothing', closetCategory:'tops', bodySizes:['S','M','L'],
    sprites, thumbnail:prefix+'thumb.webp'+(version || '?v=1')+'&edge=1'};
}
