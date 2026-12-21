const { chromium } = require('/opt/node-tools/node_modules/playwright');
(async () => { const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
for (const mob of [false, true]) { const tag = mob ? 'mob' : 'pc';
const ctx = await b.newContext(mob ? { viewport: { width: 412, height: 900 }, hasTouch: true, isMobile: true } : { viewport: { width: 1440, height: 900 } });
await ctx.route(/open-meteo|googleapis|supabase|ytimg|youtube-nocookie/, (r) => r.fulfill({ status: 404, body: '' }));
await ctx.route(/youtube\.com\/oembed/, (r) => r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ title: 'Lareira 10 horas' }) }));
const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(m.text()); }); p.on('dialog', (d) => d.accept());
await p.goto('http://localhost:8765/#/relaxar'); await p.waitForTimeout(1500);
console.log(tag, 'cards', await p.locator('.rx-card').count(), 'kpis', (await p.textContent('#rx-k')).replace(/\s+/g, ' '));
await p.screenshot({ path: `/tmp/rx-home-${tag}.jpg`, type: 'jpeg', quality: 60 });
await p.click('[data-resp="caixa"]'); await p.waitForTimeout(600); await p.screenshot({ path: `/tmp/rx-intro-${tag}.jpg`, type: 'jpeg', quality: 60 });
await p.click('.rx-caras[data-g=antes] [data-v="2"]'); await p.click('[data-go]'); await p.waitForTimeout(2500);
console.log(tag, 'fase', await p.textContent('.rx-fase'), await p.textContent('.rx-sub'), 'tempo', await p.textContent('.rx-tempo'));
await p.screenshot({ path: `/tmp/rx-resp-${tag}.jpg`, type: 'jpeg', quality: 60 });
await p.waitForTimeout(2200); console.log(tag, 'fase2', await p.textContent('.rx-fase'));
await p.click('[data-fim]'); await p.waitForTimeout(500); console.log(tag, 'fim visible', await p.isVisible('.rx-fim'));
await p.click('.rx-caras[data-g=depois] [data-v="4"]'); await p.waitForTimeout(800);
console.log(tag, 'registo', JSON.stringify(await p.evaluate(async () => { const { db } = await import('./js/db.js'); const d = new Date(); const k = 'relax:' + d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); return db.get('settings', k); })), 'ov gone', await p.locator('.rx-ov').count());
await p.click('[data-tab="sons"]'); await p.waitForTimeout(300);
for (const id of ['chuva', 'mar', 'vento', 'lareira', 'tacas', 'rosa', 'grave', 'binaural']) { await p.click(`[data-tsom="${id}"]`); await p.waitForTimeout(150); }
console.log(tag, 'sons on', await p.locator('.rx-som.on').count());
await p.screenshot({ path: `/tmp/rx-sons-${tag}.jpg`, type: 'jpeg', quality: 60 });
await p.click('[data-mistura="1"]'); await p.waitForTimeout(800); console.log(tag, 'mistura praia', await p.locator('.rx-som.on').count());
await p.evaluate(() => { location.hash = '#/trabalho'; }); await p.waitForTimeout(1200); console.log(tag, 'pill', await p.isVisible('#rx-pill'));
await p.evaluate(() => { location.hash = '#/relaxar'; }); await p.waitForTimeout(1000); await p.click('[data-silencio]'); await p.waitForTimeout(300);
await p.click('[data-tab="meditar"]'); await p.click('[data-medmin="3"]'); await p.click('[data-medcena="oceano"]'); await p.click('[data-meditar]'); await p.waitForTimeout(400); await p.click('[data-go]'); await p.waitForTimeout(1500);
console.log(tag, 'med', await p.textContent('.rx-fase')); await p.screenshot({ path: `/tmp/rx-med-${tag}.jpg`, type: 'jpeg', quality: 60 }); await p.keyboard.press('Escape'); await p.waitForTimeout(300); await p.keyboard.press('Escape'); await p.waitForTimeout(600);
await p.click('[data-tab="guiados"]'); await p.waitForTimeout(200); await p.click('[data-guiado="ansiedade"]'); await p.waitForTimeout(300); await p.click('[data-go]'); await p.waitForTimeout(1500);
console.log(tag, 'guiado', (await p.textContent('.rx-fase')).slice(0, 40)); await p.screenshot({ path: `/tmp/rx-guia-${tag}.jpg`, type: 'jpeg', quality: 60 }); await p.click('[data-fim]'); await p.waitForTimeout(300); await p.click('.rx-fim [data-x]'); await p.waitForTimeout(600);
await p.click('[data-tab="paisagens"]'); await p.waitForTimeout(200); await p.screenshot({ path: `/tmp/rx-pais-${tag}.jpg`, type: 'jpeg', quality: 60 });
for (const c of ['aurora', 'chuva']) { await p.click(`[data-cena="${c}"]`); await p.waitForTimeout(300); await p.click('[data-go]'); await p.waitForTimeout(1500); await p.screenshot({ path: `/tmp/rx-cena-${c}-${tag}.jpg`, type: 'jpeg', quality: 60 }); await p.click('[data-fim]'); await p.waitForTimeout(300); await p.click('.rx-fim [data-x]'); await p.waitForTimeout(600); }
await p.fill('#rx-vid [name=u]', 'https://www.youtube.com/watch?v=L_LUpnjgPso'); await p.click('#rx-vid button'); await p.waitForTimeout(600);
console.log(tag, 'video', await p.textContent('.mu-pl-b b'), await p.getAttribute('.rx-yt iframe', 'src'));
await p.click('[data-tab="progresso"]'); await p.waitForTimeout(400); console.log(tag, 'prog', (await p.textContent('.rn-kpis')).replace(/\s+/g, ' '));
await p.screenshot({ path: `/tmp/rx-prog-${tag}.jpg`, type: 'jpeg', quality: 60 });
console.log(tag, 'overflow', await p.evaluate(() => document.documentElement.scrollWidth));
await p.evaluate(async () => { const { db } = await import('./js/db.js'); for (const [k] of await db.all('settings')) if (k.startsWith('relax')) await db.del('settings', k); });
console.log(tag, 'ERRORS', errs.length ? errs : 'none'); await ctx.close(); }
await b.close(); })();
