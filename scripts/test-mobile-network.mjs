// Local-only, shared-bandwidth simulation. Never included in deploy packages.
// node scripts/test-mobile-network.mjs --profile=4g --port=3101
import http from 'node:http';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { dirname, resolve, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const args = Object.fromEntries(process.argv.slice(2).map(arg => arg.replace(/^--/, '').split('=')));
const profiles = { '4g': { kbps: 1600, latency: 150 }, slow: { kbps: 400, latency: 400 } };
const profile = profiles[args.profile ?? '4g'];
if (!profile) throw new Error('Use --profile=4g or --profile=slow');
const port = Number(args.port ?? 3101);
const jobs = [];
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.ttf': 'font/ttf' };
const monitor = `<script>
localStorage.setItem('build-a-fit.studio.v2', JSON.stringify({completed:true,bodyChosen:true,name:'Performance Test',avatar:{skin:'Bronze',bodySize:'M',hair:'original'}}));
const perfData={profile:${JSON.stringify(args.profile ?? '4g')},kbps:${profile.kbps},latency:${profile.latency},actions:[]};
let lastAction=null;
function publishPerf(){const out=document.getElementById('network-test-results'); if(out)out.textContent=JSON.stringify({...perfData,resources:performance.getEntriesByType('resource').length,transferBytes:performance.getEntriesByType('resource').reduce((n,r)=>n+r.transferSize,0)});}
new PerformanceObserver(list=>{const e=list.getEntries().at(-1);perfData.lcpMs=Math.round(e.startTime);publishPerf();}).observe({type:'largest-contentful-paint',buffered:true});
window.addEventListener('load',()=>{setTimeout(()=>{perfData.loadMs=Math.round(performance.getEntriesByType('navigation')[0].loadEventEnd);publishPerf();},0)});
document.addEventListener('click',e=>{const b=e.target.closest('button');if(b)lastAction={label:b.getAttribute('aria-label')||b.textContent.trim(),start:performance.now()};},true);
document.addEventListener('DOMContentLoaded',()=>{const out=document.createElement('output');out.id='network-test-results';out.hidden=true;document.body.append(out);new MutationObserver(records=>{if(!lastAction||!records.some(r=>r.target.closest?.('[data-saved-avatar]')))return;const action=lastAction;lastAction=null;requestAnimationFrame(()=>requestAnimationFrame(()=>{perfData.actions.push({label:action.label,presentationMs:Math.round(performance.now()-action.start)});publishPerf();}));}).observe(document.getElementById('view'),{subtree:true,childList:true,attributes:true});publishPerf();});
</script>`;

setInterval(() => {
  let budget = Math.floor(profile.kbps * 1000 / 8 * .02);
  for (let i = 0; i < jobs.length && budget > 0;) {
    const job = jobs[i];
    if (job.response.destroyed) { jobs.splice(i, 1); continue; }
    const count = Math.min(1024, budget, job.data.length - job.offset);
    job.response.write(job.data.subarray(job.offset, job.offset + count));
    job.offset += count;
    budget -= count;
    if (job.offset === job.data.length) { job.response.end(); jobs.splice(i, 1); }
    else { jobs.push(jobs.splice(i, 1)[0]); }
  }
}, 20);

http.createServer((request, response) => {
  const pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
  const path = resolve(root, '.' + (pathname === '/' ? '/index.html' : pathname));
  const allowed = pathname === '/' || pathname === '/index.html' || pathname.startsWith('/src/') || pathname.startsWith('/assets/');
  if (!allowed || !path.startsWith(root + sep) || !existsSync(path) || !statSync(path).isFile()) { response.writeHead(404); response.end(); return; }
  const type = mime[extname(path)] ?? 'application/octet-stream';
  let data = readFileSync(path);
  if (extname(path) === '.html') data = Buffer.from(data.toString().replace('<head>', '<head>' + monitor));
  const compress = /text|svg|font/.test(type) && request.headers['accept-encoding']?.includes('gzip');
  if (compress) data = gzipSync(data);
  setTimeout(() => {
    response.writeHead(200, { 'Content-Type': type, 'Content-Length': data.length,
      'Cache-Control': 'public, max-age=3600', ...(compress ? { 'Content-Encoding': 'gzip', Vary: 'Accept-Encoding' } : {}) });
    jobs.push({ response, data, offset: 0 });
  }, profile.latency);
}).listen(port, '127.0.0.1', () => console.log(JSON.stringify({ url: `http://127.0.0.1:${port}/#builder`, ...profile })));
