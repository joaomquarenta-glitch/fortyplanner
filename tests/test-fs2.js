const { chromium } = require('/opt/node-tools/node_modules/playwright');
const fs = require('fs');
const add = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
const ALIVE = '11111111-1111-1111-1111-111111111111', ALIVE25 = '22222222-2222-2222-2222-222222222222';
const evs = (name) => /Alive/i.test(name) ? [{ id: ALIVE25, name: 'NOS Alive 2025', type: 'Festival', 'life-span': { begin: '2025-07-10', end: '2025-07-12' } }, { id: ALIVE, name: 'NOS Alive 2027', type: 'Festival', 'life-span': { begin: add(200), end: add(202) } }]
  : /Coura/i.test(name) ? [{ id: '33333333-3333-3333-3333-333333333333', name: 'Vodafone Paredes de Coura 2026', type: 'Festival', 'life-span': { begin: '2026-08-12', end: '2026-08-15' } }] : [];
const rel = (n, t, dia) => ({ 'target-type': 'artist', type: t, begin: dia || null, artist: { id: 'a-' + n, name: n } });
let mbCalls = [];
(async () => { const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
for (const mob of [false, true]) { const tag = mob ? 'mob' : 'pc';
const ctx = await b.newContext(mob ? { viewport: { width: 412, height: 900 }, hasTouch: true, isMobile: true } : { viewport: { width: 1440, height: 900 } });
await ctx.route(/supabase|googleapis|open-meteo/, (r) => r.fulfill({ status: 404, body: '' }));
await ctx.route(/musicbrainz\.org/, (r) => { const u = new URL(r.request().url()); mbCalls.push(Date.now());
  if (u.pathname === '/ws/2/event/' || u.pathname === '/ws/2/event') { const q = u.searchParams.get('query'); return r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ events: evs(q) }) }); }
  const id = u.pathname.split('/').pop();
  const e = id === ALIVE ? { id, name: 'NOS Alive 2027', 'life-span': { begin: add(200), end: add(202) }, relations: [{ 'target-type': 'place', place: { name: 'Passeio Marítimo de Algés' } }, { 'target-type': 'area', area: { name: 'Oeiras' } }, { 'target-type': 'url', type: 'official homepage', url: { resource: 'https://nosalive.com/' } }, rel('Pearl Jam', 'main performer', add(200)), rel('Arctic Monkeys', 'main performer', add(201)), rel('The Cure', 'main performer', add(202)), rel('Wet Leg', 'support act', add(200)), rel('Fontaines D.C.', 'support act'), rel('Bombay Bicycle Club', 'support act'), rel('Capitão Fausto', 'support act', add(201)), rel('Ornatos Violeta', 'support act'), rel('IDLES', 'support act'), rel('Slowdive', 'support act'), rel('Phoenix', 'support act'), rel('Air', 'support act'), rel('Beach House', 'support act')] }
    : { id, name: 'NOS Alive 2025', 'life-span': { begin: '2025-07-10', end: '2025-07-12' }, relations: [rel('Muse', 'main performer'), rel('Kings of Leon', 'main performer')] };
  r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(e) }); });
await ctx.route(/eventartarchive\.org/, (r) => r.request().url().includes(ALIVE) ? r.fulfill({ contentType: 'image/jpeg', body: fs.readFileSync('/tmp/poster.jpg') }) : r.fulfill({ status: 404, body: '' }));
await ctx.route(/wikipedia\.org/, (r) => /Primavera/.test(decodeURIComponent(r.request().url())) ? r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ type: 'standard', extract: 'Festival de música no Porto.', thumbnail: { source: 'https://upload.wikimedia.org/x.jpg' } }) }) : r.fulfill({ status: 404, headers: { 'access-control-allow-origin': '*' }, body: '{}' }));
await ctx.route(/upload\.wikimedia\.org/, (r) => r.fulfill({ contentType: 'image/jpeg', body: fs.readFileSync('/tmp/poster.jpg') }));
await ctx.route(/api\.deezer\.com/, (r) => { const u = new URL(r.request().url()); const q = u.searchParams.get('q'); const cb = u.searchParams.get('callback'); r.fulfill({ contentType: 'application/javascript', body: `${cb}(${JSON.stringify({ data: q === 'Slowdive' ? [] : [{ name: q, picture_medium: 'https://e-cdns-images.dzcdn.net/' + encodeURIComponent(q) + '.jpg' }] })})` }); });
await ctx.route(/dzcdn\.net/, (r) => r.fulfill({ contentType: 'image/jpeg', body: fs.readFileSync('/tmp/face.jpg') }));
const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(m.text()); }); p.on('dialog', (d) => d.accept());
await p.goto('http://localhost:8765/#/festivais'); await p.waitForTimeout(1500);
console.log(tag, 'posters', await p.locator('#fs-posters .fs-poster').count());
await p.waitForTimeout(3500);
console.log(tag, 'datas', (await p.locator('#fs-posters .cn-card > small').allTextContents()).slice(3, 6).join(' | '), 'anunciar', await p.locator('.fs-anunciar > div').count(), 'imgs', await p.locator('.fs-poster img').count());
const gaps = mbCalls.slice(1).map((t, i) => t - mbCalls[i]); console.log(tag, 'mb min gap', gaps.length ? Math.min(...gaps) : '-');
await p.click('#fs-posters .fs-poster[aria-label="NOS Alive"]'); await p.waitForTimeout(1500);
console.log(tag, 'dlg', (await p.textContent('.fs-ver h2')), '|', (await p.textContent('.fs-ver-d')).trim(), 'eds', await p.locator('.fs-eds button').count(), 'grandes', await p.locator('.fs-art.grande').count(), 'outros', await p.locator('.fs-art:not(.grande)').count(), 'fotos', await p.locator('.fs-ver .fs-av.com-foto').count(), 'img', await p.locator('.fs-ver-p img').count());
await p.screenshot({ path: `/tmp/fs2-dlg-${tag}.jpg`, type: 'jpeg', quality: 60 });
console.log(tag, 'fonte', await p.textContent('.fs-fonte'), 'pgen tops', await p.locator('.fs-ver .fs-pgen-a strong').count());
await p.click('[data-a="juntar"]'); await p.waitForTimeout(800);
console.log(tag, 'aberto', await p.textContent('.fs-hero .title'), 'dias', await p.locator('.fs-dias button').count(), 'arts dia1', await p.locator('.fs-artistas li').count(), 'top', await p.locator('.fs-top').count(), 'heroimg', await p.locator('.fs-hero-img img').count());
await p.click('[data-modo="poster"]'); await p.waitForTimeout(300); console.log(tag, 'tipo', (await p.textContent('.fs-tipo-g')).trim());
await p.screenshot({ path: `/tmp/fs2-det-${tag}.jpg`, type: 'jpeg', quality: 60, fullPage: true });
await p.click('[data-modo="lista"]');
await p.click('[data-atualizar]'); await p.waitForTimeout(800); console.log(tag, 'toast', await p.textContent('#fs-toast'));
await p.click('[data-voltar]'); await p.waitForTimeout(300); console.log(tag, 'nos meus', await p.locator('.fs-poster .cn-tag').count());
await p.fill('#fs-procura [name=q]', 'Coura'); await p.click('#fs-procura button'); await p.waitForTimeout(1800); console.log(tag, 'resultados', await p.locator('.fs-res-h + .fs-posters .fs-poster').count());
await p.screenshot({ path: `/tmp/fs2-lista-${tag}.jpg`, type: 'jpeg', quality: 60, fullPage: true });
console.log(tag, 'overflow', await p.evaluate(() => document.documentElement.scrollWidth));
await p.evaluate(async () => { const { db } = await import('./js/db.js'); for (const [k] of await db.all('festivais')) await db.del('festivais', k); });
console.log(tag, 'ERRORS', errs.length ? errs : 'none'); await ctx.close(); }
await b.close(); })();
