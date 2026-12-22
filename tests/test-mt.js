const { chromium } = require('/opt/node-tools/node_modules/playwright');
const pad = (n) => String(n).padStart(2, '0'); const k = (o) => { const d = new Date(); d.setDate(d.getDate() + o); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
(async () => { const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
for (const mob of [false, true]) { const tag = mob ? 'mob' : 'pc';
const ctx = await b.newContext(mob ? { viewport: { width: 412, height: 900 }, hasTouch: true, isMobile: true } : { viewport: { width: 1440, height: 900 } });
await ctx.route(/supabase|googleapis|open-meteo|deezer/, (r) => r.fulfill({ status: 404, body: '' }));
const p = await ctx.newPage(); await p.addInitScript(() => { if (!localStorage.getItem('fp-inicio-layout')) localStorage.setItem('fp-inicio-layout', '{\"dobra\":[]}'); }); /* todos os cartões abertos também no telemóvel */ const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(m.text()); }); p.on('dialog', (d) => d.accept());
await p.goto('http://localhost:8765/#/inicio'); await p.waitForTimeout(1200);
console.log(tag, 'vazio modelos', await p.locator('.mt-trk [data-modelo]').count(), 'cons', (await p.textContent('.mt-cons .dia-head b')));
// seed history
await p.evaluate(async (ks) => { const { db } = await import('./js/db.js'); const c = new Date(Date.now() - 40 * 864e5).toISOString();
  await db.set('settings', 'trk:p1', { id: 'p1', tipo: 'contar', nome: 'Proteína', meta: 120, unid: 'g', passos: [20, 40], created: c });
  await db.set('settings', 'trk:t1', { id: 't1', tipo: 'semana', nome: 'Treino', meta: 4, created: c });
  await db.set('settings', 'trk:s1', { id: 's1', tipo: 'sem', nome: 'Sem álcool', inicio: ks[40], escorregoes: [ks[30], ks[23]], created: c });
  await db.set('settings', 'habito:h1', { id: 'h1', name: 'Meditar', goal: 1, days: [], created: c });
  for (let i = 1; i < 40; i++) { const d = new Date(ks[i]); if (d.getDay() !== 5) { await db.set('settings', `trkv:${ks[i]}:t1`, 1); await db.set('settings', `trkv:${ks[i]}:p1`, 100 + i); } if (i % 2) await db.set('settings', `hfeito:${ks[i]}:h1`, 1); }
}, Array.from({ length: 41 }, (_, i) => k(-i)));
await p.reload(); await p.waitForTimeout(1200);
console.log(tag, 'cards', await p.locator('.mt-c').count(), '|', (await p.textContent('.mt-trk .dia-meta')));
await p.click('[data-mais="p1"][data-n="40"]'); await p.click('[data-mais="p1"][data-n="40"]'); await p.waitForTimeout(200);
console.log(tag, 'proteina', (await p.locator('.mt-c').nth(0).locator('.mt-big').textContent()).replace(/\s+/g, ' '));
await p.click('[data-desf="p1"]'); await p.waitForTimeout(200); console.log(tag, 'desfazer', (await p.locator('.mt-c').nth(0).locator('.mt-big b').textContent()));
await p.click(`[data-semdia="t1"][data-k="${k(0)}"] >> nth=-1`); await p.waitForTimeout(200);
console.log(tag, 'treino', (await p.locator('.mt-c').nth(1).locator('.mt-big').textContent()).replace(/\s+/g, ' '));
console.log(tag, 'sem', (await p.locator('.mt-c').nth(2).locator('.mt-big').textContent()).replace(/\s+/g, ' '));
await p.click('[data-semok="s1"]'); await p.waitForTimeout(200); console.log(tag, 'sem+hoje', (await p.locator('.mt-c').nth(2).locator('.mt-big b').textContent()));
console.log(tag, 'dicas', await p.locator('.mt-dica span').allTextContents());
console.log(tag, 'cons', (await p.textContent('.mt-cons-top b')), 'rows', await p.locator('.mt-rows li').evaluateAll((l) => l.map((x) => x.querySelector('span').textContent + ' ' + x.querySelector('b').textContent)));
await p.click('[data-cmes="-1"]'); await p.waitForTimeout(150); console.log(tag, 'mes ant', await p.textContent('.mt-cons .dia-head b')); await p.click('[data-cmes="1"]');
await p.fill('[data-rev="certo"]', 'Corri 3 vezes'); await p.click('[data-nota="8"]'); await p.waitForTimeout(800);
console.log(tag, 'revisao', JSON.stringify(await p.evaluate(async () => { const { db } = await import('./js/db.js'); return (await db.all('settings')).filter(([x]) => String(x).startsWith('revisao:')).map(([, v]) => v); })), 'chip', await p.textContent('.mt-meses .on'));
await p.screenshot({ path: `/tmp/mt-${tag}.jpg`, type: 'jpeg', quality: 60, fullPage: true });
// novo via editor
await p.click('.mt-trk [data-novo]'); await p.waitForTimeout(200); await p.click('.mt-dlg [data-mod="7"]'); await p.waitForTimeout(100); await p.click('.mt-dlg button:not([type])'); await p.waitForTimeout(300);
await p.click('[data-kg] >> nth=1'); await p.click('[data-kg] >> nth=1'); await p.waitForTimeout(200);
console.log(tag, 'cargas', await p.locator('.mt-cargas .mt-cl li span').allTextContents());
await p.click('[data-ed="s1"]'); await p.waitForTimeout(200); await p.click('.mt-dlg [data-a="del"]'); await p.waitForTimeout(300); console.log(tag, 'apos apagar', await p.locator('.mt-c').count());
console.log(tag, 'overflow', await p.evaluate(() => document.documentElement.scrollWidth));
await p.evaluate(async () => { const { db } = await import('./js/db.js'); for (const [x] of await db.all('settings')) if (/^(trk|trkv|revisao|habito|hfeito):/.test(x)) await db.del('settings', x); });
console.log(tag, 'ERRORS', errs.length ? errs : 'none'); await ctx.close(); }
await b.close(); })();
