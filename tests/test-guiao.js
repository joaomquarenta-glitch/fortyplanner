// Guião e filmagem, e a página «Criar»: escrever, renomear, planos, dia, planta em 3D, quadro, teleponto, e levar e trazer ficheiros sem perder uma linha. Nada sai do aparelho.
const { chromium } = require('playwright');
(async () => {
  let mal = 0; const ok = (n, c, x) => { console.log((c ? 'OK   ' : 'FALHA ') + n, c ? '' : JSON.stringify(x)); if (!c) mal++; };
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] }), errs = [], envios = [];
  const ctx = await b.newContext({ viewport: { width: 424, height: 900 }, hasTouch: true, isMobile: true, locale: 'pt-PT', timezoneId: 'Europe/Lisbon', acceptDownloads: true }); await ctx.route(/^https:/, (r) => { if (r.request().method() !== 'GET') envios.push(r.request().url()); return r.abort(); });
  const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message)); p.setDefaultTimeout(20000);
  const T = (s) => p.locator(s).first().click(), espera = (t) => p.waitForTimeout(t), K = (s) => p.keyboard.type(s), E = () => p.keyboard.press('Enter'), blocos = () => p.evaluate(() => window.gu.P.b.map((q) => [q.t, q.x]));
  const fechaFolha = async () => { await p.evaluate(() => document.querySelector('.gu .ed-folha').click()); };

  // ---- a página «Criar» ----
  await p.goto('http://localhost:8765/#/criar'); await p.waitForSelector('.cr [data-abre]', { timeout: 40000 }); ok('«Criar» tem as seis ferramentas', await p.locator('.cr [data-abre]').count() === 6);
  for (const [k, s] of [['fotografia', '.ed[open]'], ['video', '.vd[open]'], ['som', '.es[open]'], ['guiao', '.gu[open]'], ['ceu', '.as[open]']]) { await T(`[data-abre=${k}]`); await p.waitForSelector(s); ok(`abre ${k}`, true); await T(`${s} [data-f=fechar]`); await p.waitForFunction(() => !document.querySelector('dialog.ed')); }

  // ---- escrever ----
  await p.evaluate(async () => { window.gu = await (await import('./js/guiao.js')).abreGuiao(); }); await T('[data-f=novo]'); await p.waitForSelector('.gu-folha');
  await K('int. '); await K('casa do joão - noite'); await E(); await K('O João abre a porta.'); await E(); await T('[data-tipo=pers]'); await K('João'); await E(); await K('Está aí alguém?'); await E(); await T('[data-tipo=pers]'); await K('Maria'); await E(); await K('Sou eu.'); await E(); await espera(800);
  let l = await blocos(); ok('as linhas ganham o tipo certo', JSON.stringify(l.slice(0, 6).map((q) => q[0])) === '["cena","acao","pers","fala","pers","fala"]' && l[0][1] === 'INT. CASA DO JOÃO - NOITE', l);
  await T('[data-g=vozes]'); await T('[data-n="JOÃO"]'); await p.fill('.gu-vozes input', 'Joaquim'); await T('[data-ok]'); await espera(200); await fechaFolha(); l = await blocos(); ok('mudar o nome muda o guião todo', l[1][1] === 'O Joaquim abre a porta.' && l[2][1] === 'JOAQUIM', l);
  await T('[data-f=desfaz]'); l = await blocos(); ok('desfazer repõe o nome', /João/.test(l[1][1]), l[1]);
  await T('[data-f=fechar]'); await p.waitForSelector('[data-filme]'); await T('[data-filme]'); await p.waitForSelector('.gu-folha'); ok('fica guardado', /João/.test((await blocos())[1][1])); await T('[data-f=fechar]');

  // ---- planos, dia e planta ----
  await T('[data-f=exemplo]'); await p.waitForSelector('.gu-folha'); const era = JSON.stringify(await blocos()); await T('[data-aba=planos]'); await p.waitForSelector('[data-ed]'); const n = await p.evaluate(() => window.gu.P.planos.length); await T('[data-novo]'); await fechaFolha(); ok('juntar um plano', await p.evaluate(() => window.gu.P.planos.length) === n + 1); await T('[data-f=desfaz]'); await espera(200); ok('e desfazer', await p.evaluate(() => window.gu.P.planos.length) === n);
  await T('[data-aba=dia]'); await T('[data-comeca]'); await T('[data-feito]'); await espera(200); ok('o dia de filmagem marca o que está feito', await p.evaluate(() => window.gu.P.planos.some((s) => s.fim) || JSON.stringify(window.gu.P.dias).includes('"fim":1')));
  await T('[data-aba=planta]'); await p.waitForSelector('.gu-vista canvas'); await espera(900); await T('[data-poe=camara]'); await espera(300); await T('[data-tirafoto]'); await p.waitForFunction(() => window.gu.P.planos.some((q) => q.foto)); ok('a vista em 3D fica no plano', true);
  const cor = await p.evaluate(async () => { const { db } = await import('./js/db.js'), f = window.gu.P.planos.find((q) => q.foto).foto, im = await createImageBitmap(await db.get('settings', 'filme-f:' + f)), c = new OffscreenCanvas(32, 18), g = c.getContext('2d'); g.drawImage(im, 0, 0, 32, 18); const d = g.getImageData(0, 0, 32, 18).data; return [im.width, Math.max(...d.filter((_, i) => i % 4 < 3))]; }); ok('e a imagem não sai preta', cor[0] > 800 && cor[1] > 60, cor);
  await T('[data-aba=quadro]'); await T('[data-poe=nota]'); await K('Uma ideia nova'); await espera(900); ok('o quadro guarda a nota', await p.evaluate(() => JSON.stringify(window.gu.P.q).includes('Uma ideia nova')));

  // ---- teleponto ----
  await T('[data-aba=texto]'); await T('[data-g=tele]'); await p.waitForSelector('.gu-tt > div'); const y = () => p.evaluate(() => getComputedStyle(document.querySelector('.gu-tt > div')).transform), y0 = await y(); await T('.gu-tele [data-c=toca]'); await espera(3600); ok('o teleponto anda', await y() !== y0); await T('.gu-tt'); await T('.gu-tele [data-c=fim]');

  // ---- ficheiros ----
  const sai = {}; for (const k of ['pdfn', 'fdx', 'fountain', 'planos', 'dia']) { await T('[data-f=guardar]'); const [d] = await Promise.all([p.waitForEvent('download'), T(`[data-sai=${k}]`)]); sai[k] = { name: d.suggestedFilename(), mimeType: 'application/octet-stream', buffer: require('fs').readFileSync(await d.path()) }; await p.waitForFunction(() => document.querySelector('.gu .ed-folha').hidden); }
  for (const k of ['pdfn', 'planos', 'dia']) ok(`${k}: é um PDF`, sai[k].buffer.subarray(0, 5).toString() === '%PDF-' && sai[k].buffer.length > 3000, sai[k].buffer.length);
  await T('[data-f=fechar]'); await p.waitForSelector('[data-filme]');
  for (const k of ['pdfn', 'fdx', 'fountain']) { const [q] = await Promise.all([p.waitForEvent('filechooser'), T('[data-f=abrir]')]); await q.setFiles(sai[k]); await p.waitForSelector('.gu-folha'); const v = JSON.stringify(await blocos()); ok(`${k}: volta a abrir igual`, v === era, v); await T('[data-f=fechar]'); await p.waitForSelector('[data-filme]'); }

  // ---- apagar e anular ----
  const q = await p.locator('[data-filme]').count(); await T('[data-apaga]'); await p.waitForFunction((k) => document.querySelectorAll('[data-filme]').length === k - 1, q); await T('.gu .ed-aviso button'); await p.waitForFunction((k) => document.querySelectorAll('[data-filme]').length === k, q); ok('apagar tem «Anular»', true);
  await T('[data-f=fechar]'); await p.waitForFunction(() => !document.querySelector('.gu')); await p.waitForSelector('.cr-u [data-filme]'); ok('«Criar» mostra os últimos guiões', true);
  ok('nada foi enviado para fora', !envios.length, envios); ok('sem erros', !errs.length, errs); await b.close(); if (mal) process.exit(1);
})().catch((e) => { console.log('FALHA', e.message); process.exit(1); });
