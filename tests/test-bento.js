const { chromium } = require('/opt/node-tools/node_modules/playwright');
(async () => { const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
for (const mob of [false, true]) {
const tag = mob ? 'mob' : 'pc';
const ctx = await b.newContext(mob ? { viewport: { width: 412, height: 900 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 } : { viewport: { width: 1440, height: 900 } });
await ctx.route(/open-meteo|googleapis|supabase/, (r) => r.fulfill({ status: 404, body: '' }));
const p = await ctx.newPage(); await p.addInitScript(() => { if (!localStorage.getItem('fp-inicio-layout')) localStorage.setItem('fp-inicio-layout', '{\"dobra\":[]}'); }); /* todos os cartões abertos também no telemóvel */ const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('dialog', (d) => d.accept());
await p.goto('http://localhost:8765/#/inicio'); await p.waitForTimeout(1800);
const order = () => p.evaluate(() => [...document.querySelectorAll('#in .in-dash .card')].filter((c) => getComputedStyle(c).display !== 'none').map((c) => ({ c: c.className.split(' ').find((x) => /^(dia|in)-(?!a$|kpi$|kpi-invert$)/.test(x) && x !== 'dia-card'), o: +getComputedStyle(c).order, top: Math.round(c.getBoundingClientRect().top + scrollY), w: Math.round(c.getBoundingClientRect().width) })).sort((a, b) => a.o - b.o));
const o0 = await order(); console.log(tag, 'tiles', o0.length, o0.slice(0, 4).map((x) => x.c + ':' + x.w).join(' '));
await p.click('#in-org'); await p.waitForTimeout(400);
console.log(tag, 'rows', await p.locator('.bt-row').count(), 'editing', await p.evaluate(() => document.getElementById('in').classList.contains('in-editing')));
// clicking a habit/link in edit mode must not navigate
await p.evaluate(() => document.querySelector('.in-kpi-ig').click()); await p.waitForTimeout(200); console.log(tag, 'no nav', await p.evaluate(() => location.hash));
// hide post-its
await p.click('[data-bt-vis="postits"]'); await p.waitForTimeout(200);
// wider agua
if (!mob) await p.click('[data-bt-w="1"][data-id="agua"]'); // no computador há dois tamanhos: meia largura e largura inteira await p.waitForTimeout(200);
// move hero up 7 times to top
for (let i = 0; i < 7 && await p.isEnabled('[data-bt-up="hero"]'); i++) { await p.click('[data-bt-up="hero"]'); await p.waitForTimeout(60); }
await p.waitForTimeout(400);
await p.screenshot({ path: `/tmp/bento-${tag}.jpg`, type: 'jpeg', quality: 60 });
if (!mob) { // drag numeros onto cabeca on the grid
  const src = await p.locator('#in .dia-sono').boundingBox(); const dst = await p.locator('#in .in-hero').boundingBox();
  await p.mouse.move(src.x + 40, src.y + 40); await p.mouse.down(); await p.mouse.move(src.x + 60, src.y + 60, { steps: 3 }); await p.mouse.move(dst.x + 40, dst.y + 40, { steps: 8 }); await p.waitForTimeout(300); await p.mouse.up(); await p.waitForTimeout(400);
}
await p.click('[data-bt-fim]'); await p.waitForTimeout(300);
const o1 = await order(); console.log(tag, 'after', o1.slice(0, 4).map((x) => x.c + ':' + x.w).join(' '), 'postits shown', o1.some((x) => x.c === 'in-board'), 'agua w', o1.find((x) => x.c === 'dia-agua').w);
await p.reload(); await p.waitForTimeout(1800);
const o2 = await order(); console.log(tag, 'reload same', JSON.stringify(o2.map((x) => x.c)) === JSON.stringify(o1.map((x) => x.c)), 'saved', await p.evaluate(async () => { const { db } = await import('./js/db.js'); const v = await db.get('settings', 'inicio-layout'); return v && v.order.slice(0, 3).join(',') + ' hidden ' + v.hidden + ' span ' + JSON.stringify(v.span); }));
await p.screenshot({ path: `/tmp/bento2-${tag}.jpg`, type: 'jpeg', quality: 60, fullPage: false });
const ov = await p.evaluate(() => document.documentElement.scrollWidth); console.log(tag, 'overflow', ov);
await p.click('#in-org'); await p.click('[data-bt-repor]'); await p.waitForTimeout(300); await p.click('[data-bt-fim]');
const o3 = await order(); console.log(tag, 'reset', mob ? o3.length === 3 : JSON.stringify(o3.map((x) => x.c)) === JSON.stringify(o0.map((x) => x.c))); // no telemóvel, de origem só o essencial fica aberto
console.log(tag, 'ERRORS', errs.length ? errs : 'none'); await ctx.close(); }
await b.close(); })();
