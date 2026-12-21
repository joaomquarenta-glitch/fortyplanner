const { chromium } = require('/opt/node-tools/node_modules/playwright');
(async () => { const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
for (const mob of [false, true]) {
const ctx = await b.newContext(mob ? { viewport: { width: 412, height: 900 }, hasTouch: true, isMobile: true } : { viewport: { width: 1440, height: 900 } });
await ctx.route(/open-meteo|googleapis|supabase|openlibrary/, (r) => r.fulfill({ status: 404, body: '' }));
const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
await p.addInitScript(() => { window.__vt = 0; window.__vib = []; const o = document.startViewTransition?.bind(document); if (o) document.startViewTransition = (cb) => { window.__vt++; return o(cb); }; navigator.vibrate = (x) => { window.__vib.push(x); return true; }; });
await p.goto('http://localhost:8765/'); await p.waitForTimeout(1500);
const secs = ['trabalho', 'dinheiro', 'livros', 'calendario', 'inicio', 'familia', 'instagram'];
for (const s of secs) { await p.evaluate((s) => location.hash = '#/' + s, s); await p.waitForTimeout(700); const t = await p.evaluate(() => document.querySelector('#main h1')?.textContent); console.log(mob ? 'mob' : 'pc', s, '->', t); }
// rapid
for (const s of ['trabalho', 'dinheiro', 'livros', 'inicio', 'saude', 'trabalho']) await p.evaluate((s) => location.hash = '#/' + s, s);
await p.waitForTimeout(1200);
console.log('rapid final', await p.evaluate(() => document.querySelector('#main h1')?.textContent), 'vt calls', await p.evaluate(() => window.__vt));
// same-section rerender (fp-sync) shouldn't animate
const before = await p.evaluate(() => window.__vt); await p.evaluate(() => window.dispatchEvent(new CustomEvent('fp-sync'))); await p.waitForTimeout(400);
console.log('fp-sync no vt', (await p.evaluate(() => window.__vt)) === before);
if (mob) { await p.tap('#tabbar a >> nth=1').catch((e) => console.log(e.message)); await p.waitForTimeout(100); console.log('vib', JSON.stringify(await p.evaluate(() => window.__vib))); }
// Livros morph
await p.evaluate(async () => { const { db } = await import('./js/db.js'); await db.set('livros', 'b1', { id: 'b1', title: 'Pensa Num Número', author: 'John Verdon', status: 'lido', rating: 5 }); });
await p.evaluate(() => location.hash = '#/inicio'); await p.waitForTimeout(500); await p.evaluate(() => location.hash = '#/livros'); await p.waitForTimeout(1000);
const est = await p.$('[data-view="estante"], [data-lvview="estante"], button:has-text("Estante")'); if (est) { await est.click(); await p.waitForTimeout(600); }
const spine = await p.$('[data-report]');
if (spine) { await spine.click(); await p.waitForTimeout(120); await p.screenshot({ path: `/tmp/vt-morph-${mob ? 'm' : 'pc'}.jpg`, type: 'jpeg', quality: 60 }); await p.waitForTimeout(900); console.log('ficha open', await p.evaluate(() => document.getElementById('lv-rdlg').open), 'names left', await p.evaluate(() => [...document.querySelectorAll('[style*="view-transition-name"]')].length)); await p.screenshot({ path: `/tmp/vt-ficha-${mob ? 'm' : 'pc'}.jpg`, type: 'jpeg', quality: 60 }); }
else console.log('no spine');
// Personalizar toggles
await p.keyboard.press('Escape'); await p.evaluate(() => location.hash = '#/personalizar'); await p.waitForTimeout(800);
await p.click('[data-anim="0"]'); await p.click('[data-vibra="0"]');
console.log('toggles', await p.evaluate(() => [localStorage.getItem('fp-anim'), localStorage.getItem('fp-vibra')]));
const v0 = await p.evaluate(() => window.__vt); await p.evaluate(() => location.hash = '#/trabalho'); await p.waitForTimeout(600); console.log('anim off no vt', (await p.evaluate(() => window.__vt)) === v0, await p.evaluate(() => document.querySelector('#main h1')?.textContent));
console.log('ERRORS', errs.length ? errs : 'none'); await ctx.close(); }
await b.close(); })();
