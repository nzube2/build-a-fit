const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.join(__dirname,'..'), c=vm.createContext({URL});
for(const file of ['closet','hair','hair-sprite-bounds','avatar-state','curated-tops','wearable-preview','avatar'])vm.runInContext(fs.readFileSync(path.join(root,'src',file+'.js'),'utf8'),c);
const tops=vm.runInContext('curatedTemuTops',c);
let cards='';
for(const [i,piece] of tops.entries()) {
 c.piece=piece;
 const avatars=['S','M','L'].map(size=>{c.size=size;return `<div class="fit fit-${size}"><svg xmlns="http://www.w3.org/2000/svg" viewBox="200 210 630 710">`+vm.runInContext(`(()=>{const layers=avatarLayerMarkup(normalizeAvatar({bodySize:size,skin:'Sand',hair:'buzz',clothing:{top:piece.id,bottom:'dark-wash-jeans'}}),'review-'+piece.id+'-'+size);return avatarLayerOrder.map(key=>'<g>'+layers[key]+'</g>').join('');})()`,c).replaceAll('./assets/','../../assets/')+'</svg></div>';}).join('');
 cards+=`<article><h2>${piece.wardrobeNumber ?? i+2}. ${piece.name}</h2><p>${piece.productId}</p><img src="./references/${piece.reference}" alt="Product reference"><div class="avatars">${avatars}</div></article>`;
}
fs.writeFileSync(path.join(root,'character-concepts/temu-tops/review.html'),`<!doctype html><meta charset="utf-8"><title>Curated tops fit review</title><style>body{margin:15px;background:#fff4e9;font-family:Arial;color:#321524}header{position:sticky;top:0;background:#fff4e9;padding:10px;z-index:1}main{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:12px}article{border:1px solid #d9b6c5;padding:9px;border-radius:10px}h2{font-size:14px;height:34px;margin:0}p{font-size:11px}img{width:100%;height:135px;object-fit:contain;background:#eee}svg{width:100%;background:#ecd4df}body:has(option[value="M"]:checked) .fit:not(.fit-M),body:has(option[value="S"]:checked) .fit:not(.fit-S),body:has(option[value="L"]:checked) .fit:not(.fit-L){display:none}</style><header>Local reference and fit review — no shopping links. <label>Body size <select><option value="S">S</option><option value="M" selected>M</option><option value="L">L</option></select></label></header><main>${cards}</main>`);
