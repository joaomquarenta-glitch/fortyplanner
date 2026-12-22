// Fotografia: as fotografias do telemóvel, entregues pela app Android em 127.0.0.1 (aqui, uma imitação dela).
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] }); const errs = []; let mal = 0;
  const ok = (n, c, x) => { console.log((c ? 'OK   ' : 'FALHA ') + n, c ? '' : JSON.stringify(x)); if (!c) mal++; };
  const UA = 'Mozilla/5.0 (Linux; Android 16) AppleWebKit/537.36 Chrome/140.0.0.0 Mobile Safari/537.36', cod = 'b'.repeat(32), base = 'http://localhost:8765/';
  const ctx = await b.newContext({ timezoneId: 'Europe/Lisbon', viewport: { width: 400, height: 860 }, userAgent: UA }); const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message)); await p.route(/^https:/, (r) => r.fulfill({ contentType: 'application/json', body: '[]' }));
  await p.goto(base + '#/fotografia'); await p.waitForSelector('.ft-tel');
  ok('primeira vez explica a instalação', /Permitir tudo/.test(await p.textContent('.ft-tel')) && (await p.getAttribute('.ft-tel a', 'href')) === 'app/forty-fotografias.apk'); ok('sem fotografias abre no calendário', await p.$('.ft-cal'));
  const jpg = async (w, h, c) => Buffer.from(await p.evaluate(([w, h, c]) => { const k = document.createElement('canvas'); k.width = w; k.height = h; const x = k.getContext('2d'); const g = x.createLinearGradient(0, 0, w, h); g.addColorStop(0, c); g.addColorStop(1, '#eef'); x.fillStyle = g; x.fillRect(0, 0, w, h); return k.toDataURL('image/jpeg', .8).split(',')[1]; }, [w, h, c]), 'base64');
  const minis = [await jpg(640, 480, '#27a'), await jpg(480, 640, '#a36'), await jpg(640, 480, '#3a7'), await jpg(640, 480, '#e94')], G = await jpg(2048, 1536, '#27a');
  // 300 fotografias: Lisboa quase sempre, Funchal numa viagem, WhatsApp sem lugar, capturas de ecrã
  const F = {}; let i = 0; const junta = (n, t, x, m = {}) => { i++; F[i] = { l: { i, n, s: 1000 + i, ...(t ? { t } : {}), m: '2026-06-01 10:00', p: m.p || 'Camera' }, x }; };
  for (let k = 0; k < 280; k++) { const d = new Date(Date.UTC(2023 + (k % 3), k % 12, 1 + (k % 27), 11)).toISOString(); junta(`IMG_${k}.jpg`, d.slice(0, 10) + ' 11:00', { d: d.slice(0, 10) + ' 11:00', la: 38.72 + (k % 5) / 500, lo: -9.14, e: k % 4 ? [['Dog', 90]] : [['Food', 88], ['Table', 60]] }); }
  for (let k = 0; k < 10; k++) junta(`MAD_${k}.jpg`, null, { d: `2024-08-0${1 + (k % 3)} 18:30`, la: 32.65, lo: -16.91, e: [['Beach', 91], ['Mountain', 80]] });
  for (let k = 0; k < 5; k++) junta(`IMG-20190415-WA000${k}.jpg`, null, { e: [['Selfie', 90]] }, { p: 'WhatsApp Images' });
  for (let k = 0; k < 4; k++) junta(`Screenshot_${k}.jpg`, '2025-05-05 09:00', { e: [['Dog', 95]] }, { p: 'Screenshots' });
  junta('estragada.jpg', '2025-05-05 09:00', null);
  let modo = 'ok', pedidos = [];
  await p.route('http://127.0.0.1:45678/**', async (rt) => {
    const u = rt.request().url(), h = { 'access-control-allow-origin': '*' }; pedidos.push(u.split('galeria/')[1]); if (modo === 'nao') return rt.abort(); if (modo === 'corta' && pedidos.filter((q) => q.startsWith('minis')).length > 3) return rt.abort();
    if (u.endsWith('/lista')) return rt.fulfill({ headers: h, json: { livre: modo === 'cheio' ? 5e9 : 200e9, fotos: Object.values(F).map((f) => f.l) } }); if (u.endsWith('/fim')) return rt.fulfill({ headers: h, json: [] });
    const gr = u.includes('/grandes/'); const ids = u.split('/').pop().split('-').map(Number); const bs = ids.map((n) => (F[n].x ? (gr ? G : minis[n % 4]) : Buffer.alloc(0)));
    const cab = Buffer.from(JSON.stringify(ids.map((n, k) => ({ i: n, n: bs[k].length, ...(gr ? { w: 2048, h: 1536 } : F[n].x) })))); const t = Buffer.alloc(4); t.writeUInt32BE(cab.length); return rt.fulfill({ headers: h, contentType: 'application/octet-stream', body: Buffer.concat([t, cab, ...bs]) });
  });
  const vai = async (m) => { modo = m; pedidos = []; await p.goto('about:blank'); await p.goto(`${base}?galeria=45678-${cod}#/fotografia`); }; const cartao = (re) => p.waitForFunction((s) => new RegExp(s).test(document.querySelector('.ft-tel')?.textContent || ''), re, { timeout: 40000 });
  await vai('nao'); await cartao('parou'); ok('sem ligação, deixa repetir e a ligação sai do endereço', !(await p.evaluate(() => location.search)));
  await vai('corta'); await cartao('parou'); const n1 = await p.evaluate(async () => (await (await import('./js/galeria.js')).galeria()).length); ok('se cair a meio, fica o que chegou', n1 === 72, n1);
  await vai('cheio'); await cartao('novas arrumadas'); ok('continua de onde ficou', pedidos.filter((q) => q.startsWith('minis')).length === 10, pedidos.length); ok('telemóvel cheio: não guarda as grandes e diz', !pedidos.some((q) => q.startsWith('grandes')) && /tamanho pequeno/.test(await p.textContent('.ft-tel')));
  await vai('ok'); await cartao('Não há'); ok('com espaço, traz as grandes', pedidos.filter((q) => q.startsWith('grandes')).length === 50, pedidos.filter((q) => q.startsWith('grandes')).length); const tx = await p.textContent('.ft-tel'); ok('diz quantas e de que anos', /299, de 2019 a 2025/.test(tx) && /1 não se conseguiu ler/.test(tx), tx);
  await p.click('[data-galok]'); ok('fica uma linha com «Trazer as novas»', /299 do telemóvel/.test(await p.textContent('.ft-linha')) && /^intent:\/\/galeria/.test(await p.getAttribute('.ft-linha a', 'href')));
  const txt = (s) => p.$$eval(s, (l) => l.map((e) => e.textContent.trim().replace(/\s+/g, ' ')));
  ok('anos, do mais recente ao mais antigo', JSON.stringify(await p.$$eval('.ft-alb b', (l) => l.map((e) => e.textContent))) === '["2025","2024","2023","2019"]', await txt('.ft-alb')); await p.waitForTimeout(500); await p.screenshot({ path: '/tmp/gal-anos.png' });
  await p.click('[data-ano="2024"]'); ok('meses do ano', (await p.$$('[data-mesv]')).length > 3, await txt('.ft-alb')); await p.waitForTimeout(400); await p.screenshot({ path: '/tmp/gal-meses.png' });
  await p.click('[data-mesv="2024-08"]'); const t8 = await txt('.ft-mes h2'); ok('dias do mês, com o lugar', t8.some((t) => /^Sexta-feira, 2 .*Funchal/.test(t)), t8); await p.waitForTimeout(400); await p.screenshot({ path: '/tmp/gal-dias.png' });
  ok('imagens lidas', await p.$$eval('.ft-tile img', (l) => l.length > 9 && l.slice(0, 9).every((x) => x.naturalWidth > 0)));
  await p.click('.ft-tile'); await p.waitForFunction(() => document.querySelector('.ft-v-img img')?.naturalWidth === 2048); ok('abre em grande', true); await p.screenshot({ path: '/tmp/gal-ver.png' });
  await p.fill('.ft-viewer [name=place]', 'Pico do Areeiro'); await p.click('[data-v="fav"]'); await p.click('.ft-viewer [data-v="close"]'); await p.waitForTimeout(300);
  await p.click('[data-tab="lugares"]'); const lug = await txt('.ft-alb'); ok('lugares, com o que foi escrito à mão', /^Lisboa/.test(lug[0]) && lug.some((t) => /^Funchal/.test(t)) && lug.some((t) => /^Pico do Areeiro1 foto/.test(t)), lug); ok('país com nome', /^Portugal/.test((await txt('.ft-pais h2'))[0])); ok('diz quantas não têm lugar', /9 fotos sem/.test(await p.textContent('#ft-body')), await txt('.ft-espaco')); await p.screenshot({ path: '/tmp/gal-lugares.png' });
  await p.click('[data-lugar="Funchal"]'); ok('abre o lugar', (await p.$$('.ft-tile')).length === 10 && /Funchal/.test(await p.textContent('.ft-volta')));
  await p.click('[data-tab="albuns"]'); const cat = Object.fromEntries((await txt('.ft-alb')).map((t) => t.match(/^(\D+)(\d+) foto/)).filter(Boolean).map((m) => [m[1].trim(), Number(m[2])])); ok('categorias', cat['Praia'] === 10 && cat['Viagens'] === 10 && cat['Natureza'] === 10 && cat['Comida'] === 70 && cat['Animais'] === 210 && cat['Capturas de ecrã'] === 4 && cat['Retratos'] === 5, cat); await p.waitForTimeout(400); await p.screenshot({ path: '/tmp/gal-cats.png' });
  await p.click('[data-cat="praia"]'); ok('uma categoria abre as fotos dela', (await p.$$('.ft-tile')).length === 10); await p.click('[data-fcat=""]'); const des = await p.$$('.ft-tile'); ok('nem tudo é desenhado de uma vez', des.length < 200, des.length);
  await p.evaluate(() => scrollTo(0, document.body.scrollHeight)); await p.waitForTimeout(700); ok('ao descer, aparece o resto', await p.$$eval('.ft-tile', (l) => l.some((e) => { const r = e.getBoundingClientRect(); return r.top > 0 && r.top < 800 && e.querySelector('img').naturalWidth > 0; }))); ok('cabe no telemóvel', await p.evaluate(() => document.documentElement.scrollWidth <= 400));
  await p.evaluate(() => scrollTo(0, 0)); await p.locator('[data-ver*="Screenshot_0"]').first().scrollIntoViewIfNeeded().catch(() => {}); p.once('dialog', (d) => d.accept()); await p.evaluate(async () => { const g = await import('./js/galeria.js'); const f = (await g.galeria()).find((x) => x.nome === 'Screenshot_0.jpg'); await g.apaga(f.id); });
  await vai('ok'); await cartao('Não há'); const fim = await p.evaluate(async () => { const g = await (await import('./js/galeria.js')).galeria(); const { db, backup } = await import('./js/db.js'); return [g.length, g.filter((f) => f.fav && f.place === 'Pico do Areeiro').length, (await db.all('fotos')).length, JSON.stringify(await backup()).length < 20000]; }); ok('apagada não volta, mudanças ficam, nada vai para a conta nem para as cópias', JSON.stringify(fim) === '[298,1,0,true]', fim);
  await p.click('[data-tab="calendario"]'); await p.waitForSelector('.ft-cal');
  await p.setViewportSize({ width: 1440, height: 900 }); await p.click('[data-tab="anos"]'); await p.waitForTimeout(500); await p.screenshot({ path: '/tmp/gal-pc.png' });
  ok('sem erros', !errs.length, errs); await b.close(); process.exit(mal ? 1 : 0);
})().catch((e) => { console.log('FALHA', e.message); process.exit(1); });
