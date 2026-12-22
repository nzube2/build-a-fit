const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.join(__dirname, '..');
const c = vm.createContext({ URL, matchMedia: () => ({ matches: false }) });
for (const file of ['closet','hair','hair-sprite-bounds','avatar-state','curated-tops','studio-finds','wearable-preview','avatar']) {
  vm.runInContext(fs.readFileSync(path.join(root, 'src', file+'.js'), 'utf8'), c);
}
test('all curated tops preserve the locally supplied affiliate URL and product ID sequence', () => {
  const tops = vm.runInContext('curatedTemuTops', c);
  const entries = JSON.parse(fs.readFileSync(path.join(root,'character-concepts/temu-tops/references/document-order.json'), 'utf8'));
  const links = entries.flatMap(entry=>entry.links);
  const continuation = JSON.parse(fs.readFileSync(path.join(root,'character-concepts/temu-tops/references/continuation.json'), 'utf8')).filter(item => item.url && item.productId && item.productId !== "PN6848632");
  assert.equal(tops.length,21);
  assert.deepEqual(Array.from(tops, top=>top.url), links.filter((_, index) => index !== 0 && index !== 2).concat(continuation.map(item => item.url)));
  assert.deepEqual(Array.from(tops, top=>top.productId), ['6VM955135V','JW519165','7KMGQ5X3XW','KP12290872','97M645V0QV','2VMW769G7K','7WM125K0VG','4GM4Q65026'].concat(continuation.map(item => item.productId)));
});
test('each top equips on every size alongside jeans without changing face, skin or hair', () => {
  const tops = vm.runInContext("[...curatedTemuTops,...studioFinds.map(([number])=>({id:'studio-find-'+number}))]",c);
  for (const mobile of [false,true]) {
    c.matchMedia=()=>({matches:mobile});
    for (const bodySize of ['S','M','L']) for (const top of tops) {
      c.choice=top.id; c.bodySize=bodySize;
      const result=vm.runInContext(`(()=>{const base=normalizeAvatar({bodySize,hair:'bob',skin:'Sand',clothing:{bottom:'dark-wash-jeans'}});const next=setAvatarSlot(base,'clothing','top',choice);return {base,next,before:avatarLayerMarkup(base,'test'),after:avatarLayerMarkup(next,'test'),asset:avatarAssets[choice]};})()`,c);
      assert.equal(result.next.clothing.top,top.id);
      assert.equal(result.next.clothing.bottom,'dark-wash-jeans');
      for (const layer of ['face','face-skin','hair-front','hair-back']) assert.equal(result.before[layer],result.after[layer]);
      for (const file of Object.values(result.asset.sprites).map(id=>vm.runInContext(`avatarAssets[${JSON.stringify(id)}].src`,c)).concat(result.asset.thumbnail)) assert.ok(fs.existsSync(path.join(root,file.split("?")[0])),file);
    }
  }
});
test('affiliate test mode intercepts the exact URL locally, while normal shopping is untouched', () => {
  let listener, alert, prevented=false;
  const c=vm.createContext({URLSearchParams,location:{search:'?affiliate_test=1'},document:{addEventListener:(type,fn)=>listener=fn},window:{alert:message=>alert=message}});
  vm.runInContext(fs.readFileSync(path.join(root,'src/affiliate-links.js'),'utf8'),c);
  const event={target:{closest:()=>({dataset:{productId:'TEST',affiliateUrl:'https://share.temu.com/ExactCase'}})},preventDefault:()=>prevented=true,stopImmediatePropagation(){}};
  listener(event);assert.equal(prevented,true);assert.match(alert,/https:\/\/share\.temu\.com\/ExactCase/);
  c.location.search='';prevented=false;alert=undefined;
  listener(event);assert.equal(prevented,false);assert.equal(alert,undefined);
});
test('test-mode markup has inert shopping destinations, including for context-menu opening', () => {
  const source=fs.readFileSync(path.join(root,'src/views.js'),'utf8');
  c.affiliateLinkTestEnabled=()=>true;
  c.equippedPiece=()=>null;
  vm.runInContext(source.slice(source.indexOf('const wearablePieces ='),source.indexOf('}',source.indexOf('pieceNumbers.set'))+1),c);
  vm.runInContext(source.slice(source.indexOf('function renderClosetPieces('),source.indexOf('function appendSavedClosetPieces(')),c);
  const testMarkup=vm.runInContext("renderClosetPieces('tops',true)",c);
  assert.equal((testMarkup.match(/href="#affiliate-test"/g)||[]).length,21);
  assert.doesNotMatch(testMarkup,/href="https:\/\/share\.temu\.com/);
  assert.equal((testMarkup.match(/data-affiliate-url="https:\/\/share\.temu\.com\//g)||[]).length,21);
  c.affiliateLinkTestEnabled=()=>false;
  const liveMarkup=vm.runInContext("renderClosetPieces('tops',false)",c);
  assert.equal((liveMarkup.match(/href="https:\/\/share\.temu\.com\//g)||[]).length,21);
});
