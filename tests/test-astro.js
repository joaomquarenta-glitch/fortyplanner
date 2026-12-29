// O Céu do «Criar»: posições certas da Lua, do Sol e da Via Láctea, o ecrã, as noites do mês no calendário, os alinhamentos, as contas e a procura de sítios. Nada sai do aparelho.
const { chromium } = require('playwright');
(async () => {
  let mal = 0; const ok = (n, c, x) => { console.log((c ? 'OK   ' : 'FALHA ') + n, c ? '' : JSON.stringify(x)); if (!c) mal++; };
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-accelerated-2d-canvas', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] }), errs = [], envios = [];
  const ctx = await b.newContext({ viewport: { width: 424, height: 900 }, hasTouch: true, isMobile: true, userAgent: 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Mobile Safari/537.36', locale: 'pt-PT', timezoneId: 'Europe/Lisbon' }); await ctx.route(/^https:/, (r) => { if (r.request().method() !== 'GET') envios.push(r.request().url()); r.abort(); });
  const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message)); p.setDefaultTimeout(20000);
  const T = (s) => p.locator(s).first().click(), espera = (t) => p.waitForTimeout(t), E = () => p.evaluate(() => window.as.estado());

  await p.goto('http://localhost:8765/#/criar'); await p.waitForSelector('[data-abre=ceu]', { timeout: 40000 });

  // ---- contas (valores de referência da biblioteca astronomy-engine) ----
  const c = await p.evaluate(async () => { const m = await import('./js/as-conta.js'), d = new Date('2027-07-14T21:30:00Z'), l = m.lua(d, 38.72, -9.14), n = m.noite(new Date('2027-07-05T12:00'), 38.72, -9.14);
    return { ilum: l.ilum, nova: m.fase(new Date('2027-08-02T10:05:00Z')).ilum, cheia: m.fase(new Date('2027-07-18T15:45:00Z')).ilum, poe: +n.poe, centro: m.centro(new Date('2027-07-05T00:30'), 38.72, -9.14).alt, lapso: m.lapso(60, 5, 25), filtro: m.filtro(1 / 60, 10), est: m.estrelas(6.9, 1.6, 1.2) }; });
  ok('a Lua nova do eclipse de 2 de agosto de 2027 está certa', c.nova < .002, c.nova); ok('a Lua cheia de 18 de julho de 2027 está certa', c.cheia > .995, c.cheia); ok('a 14 de julho está quase cheia', c.ilum > .82 && c.ilum < .93, c.ilum);
  ok('o Sol põe-se às 21:04 em Lisboa', Math.abs(c.poe - +new Date('2027-07-05T20:04:00Z')) < 18e4, c.poe); ok('o centro da Via Láctea anda a 22 graus', Math.abs(c.centro - 22) < 1.5, c.centro);
  ok('o time-lapse conta as fotografias', c.lapso.n === 721, c.lapso); ok('dez passos de filtro dão 17 segundos', Math.abs(c.filtro - 17.07) < .1, c.filtro);

  // ---- o ecrã ----
  await p.evaluate(async () => { window.as = (await (await import('./js/astro.js')).abreAstro({ quando: new Date('2027-07-05T00:30') })).as; }); await p.waitForSelector('.as[open]'); await espera(1500);
  const luz = async () => { const png = (await p.screenshot({ clip: { x: 0, y: 80, width: 424, height: 460 } })).toString('base64'); return p.evaluate(async (s) => { const im = await createImageBitmap(await (await fetch('data:image/png;base64,' + s)).blob()), t = new OffscreenCanvas(im.width, im.height), g = t.getContext('2d'); g.drawImage(im, 0, 0); const d = g.getImageData(0, 0, im.width, im.height).data; let m = 0, x = 0; for (let i = 0; i < d.length; i += 4) { const v = (d[i] + d[i + 1] + d[i + 2]) / 3; m += v; x = Math.max(x, v); } return { m: m / (d.length / 4), x }; }, png); };
  const noite = await luz(); ok('de noite o céu é escuro e tem estrelas', noite.m > 4 && noite.m < 80 && noite.x > 150, noite);
  await p.evaluate(() => window.as.vaiT(+new Date('2027-07-05T14:00'))); await espera(1500); const dia = await luz(); ok('de dia o céu é claro', dia.m > noite.m + 40, dia);
  const fita = await p.evaluate(() => { const t = document.querySelector('.as-fita canvas'), d = t.getContext('2d').getImageData(0, 0, t.width, t.height).data; return d.some((v) => v > 0); }); ok('a fita das horas está desenhada', fita);

  // ---- noites do mês ----
  await T('[data-aba=noites]'); await p.waitForSelector('[data-cal]'); ok('o mês tem 31 noites', await p.locator('.as-mes [data-n]').count() === 31);
  const conta = () => p.evaluate(async () => { const { db } = await import('./js/db.js'); return (await db.all('settings')).filter(([k]) => String(k).startsWith('evento:')).length; }), n0 = await conta(); await T('[data-cal]'); await espera(700); ok('a noite entra no calendário', await conta() === n0 + 1); await T('.as .ed-aviso button'); await espera(700); ok('«Anular» tira-a', await conta() === n0);

  // ---- encontrar ----
  await T('[data-aba=encontrar]'); await p.evaluate(() => window.as.olha(110, 10, 30)); await espera(900); const antes = (await E()).t; await T('[data-vai]'); await p.waitForSelector('.as-lista [data-t]'); await T('.as-lista [data-t]'); await espera(1500); const dep = await E();
  const alvo = await p.evaluate(async (t) => { const l = (await import('./js/as-conta.js')).lua(new Date(t), 38.72, -9.14); return [l.az, l.alt]; }, dep.t); ok('encontra a hora em que a Lua passa no sítio escolhido', dep.t !== antes && Math.abs(alvo[0] - 110) < 3 && Math.abs(alvo[1] - 10) < 3, alvo);

  // ---- contas, sítio, luz vermelha e câmara ----
  await T('[data-aba=contas]'); for (const k of ['nitido', 'longa', 'lapso', 'lua']) { await T(`[data-k=${k}]`); await espera(150); const t = await p.locator('.as').innerText(); ok(`contas: ${k}`, !/NaN|undefined|Infinity/.test(t), t.slice(0, 300)); }
  await T('[data-aba=ceu]'); await T('[data-f=sitio]'); await p.fill('.as-busca', 'evora'); await T('[data-s]'); await espera(400); ok('muda o sítio sem internet', (await E()).nome === 'Évora', await E());
  await T('[data-f=verm]'); await espera(300); await T('[data-f=verm]'); await T('[data-f=ar]'); await espera(500); await p.evaluate(() => { for (let i = 0; i < 40; i++) dispatchEvent(new DeviceOrientationEvent('deviceorientationabsolute', { alpha: 180, beta: 110, gamma: 0, absolute: true })); }); await espera(400); const a = await E(); ok('com a câmara, o céu segue o telemóvel', a.ar && Math.abs(a.az - 180) < 4 && Math.abs(a.alt - 20) < 4, a);
  await T('.as [data-f=fechar]'); await p.waitForFunction(() => !document.querySelector('.as')); ok('nada foi enviado para fora', !envios.length, envios); ok('sem erros', !errs.length, errs); await b.close(); if (mal) process.exit(1);
})().catch((e) => { console.log('FALHA', e.message); process.exit(1); });
