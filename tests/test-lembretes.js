// Episódios novos, lembrete de contacto e tarefas repetidas (secções e avisos com a app fechada).
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const errs = []; let mal = 0; const ok = (n, c, x) => { console.log((c ? 'OK   ' : 'FALHA ') + n, c ? '' : JSON.stringify(x)); if (!c) mal++; };
  const ctx = await b.newContext({ viewport: { width: 1440, height: 1000 }, timezoneId: 'Europe/Lisbon' }); await ctx.clock.install({ time: new Date('2026-12-23T09:00:00Z') });
  const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message)); p.on('dialog', (d) => d.accept()); let pedidos = 0;
  const ep = (s, e, d, name) => ({ season: s, episode: e, released: d, name });
  await p.route(/^https:/, (r) => {
    const u = r.request().url(); const j = (o) => r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(o) });
    if (/meta\/series\/tt111/.test(u)) { pedidos++; return j({ meta: { name: 'A Ilha', videos: [ep(1, 1, '2025-01-01T00:00:00Z', 'Velho'), ep(2, 3, '2026-12-20T20:00:00Z', 'Visto já'), ep(2, 4, '2026-12-21T20:00:00Z', 'O regresso'), ep(2, 5, '2026-12-28T21:00:00Z', 'A tempestade'), ep(2, 6, '2027-01-04T21:00:00Z', 'Fim')] } }); }
    if (/meta\/series\/tt222/.test(u)) return j({ meta: { name: 'Maré', videos: Array.from({ length: 8 }, (_, i) => ep(3, i + 1, '2026-12-30T08:00:00Z', 'Episode ' + (i + 1))) } });
    return j({});
  });
  await p.goto('http://localhost:8765/#/inicio'); await p.waitForSelector('.voz-btn', { state: 'attached' });
  await p.evaluate(async () => {
    const { db } = await import('./js/db.js'); const s = (id, o) => db.set('cinema', 'sv:' + id, { id, type: 'series', name: id, genres: [], hist: {}, metaAt: Date.now(), fonte: 'manual', ...o });
    await s('tt111', { name: 'A Ilha', estado: 'aver', season: 2, episode: 3, lastWatched: '2026-12-20T21:00:00Z' }); await s('tt222', { name: 'Maré', estado: 'visto', lastWatched: '2026-05-01T21:00:00Z' }); await s('tt333', { name: 'Só quero', estado: 'quero' });
    await db.set('familia', 'c1', { id: 'c1', name: 'Rui', phone: '912345678', contactoCada: 30, contactoDesde: '2026-10-01', ultimoContacto: '2026-11-20', notas: 'x' });
    await db.set('familia', 'c2', { id: 'c2', name: 'Ana', contactoCada: 7, contactoDesde: '2026-12-20', bDay: 23, bMonth: 12 });
  });
  await p.goto('http://localhost:8765/#/filmes'); await p.waitForSelector('.sv-ep'); const eps = await p.$$eval('.sv-ep', (n) => n.map((x) => x.innerText.replace(/\s+/g, ' ')));
  ok('episódios', eps.length === 3 && /há 2 dias.*T2 E4 · O regresso/.test(eps[0]) && /Segunda.*T2 E5/.test(eps[1]) && /30 dez.*T3 E1 a E8/.test(eps[2]), eps); await p.screenshot({ path: '/tmp/lb-ep.png' });
  const n0 = pedidos; await p.evaluate(async () => (await import('./js/episodios.js')).atualizaEpisodios()); ok('só pergunta uma vez por dia', pedidos === n0);
  const av = () => p.evaluate(async () => (await (await import('./js/push.js')).buildAvisos()).map((a) => [a.fire.toISOString(), a.t, a.b])); let a = await av();
  ok('aviso de episódio', a.some((x) => x[0] === '2026-12-28T21:00:00.000Z' && x[1] === 'Episódio novo: A Ilha' && x[2] === 'T2 E5 · A tempestade') && a.some((x) => x[0] === '2026-12-30T10:00:00.000Z' && x[1] === 'Episódios novos: Maré'), a);
  ok('aviso de contacto', a.some((x) => /Não falas com Rui há \d+ dias/.test(x[1])) && a.some((x) => x[0] === '2026-12-27T18:00:00.000Z' && /altura de falar com Ana/.test(x[1])), a);
  await p.click('.sv-ep'); await p.waitForSelector('[name=avisa]'); await p.uncheck('[name=avisa]'); await p.screenshot({ path: '/tmp/lb-det.png' }); await p.click('.sv-det button[type=submit]'); await p.waitForTimeout(300); a = await av(); ok('desligar o aviso', !a.some((x) => /Ilha/.test(x[1])), a);

  await p.goto('http://localhost:8765/#/familia'); await p.waitForSelector('.fam-falar'); ok('cartão', /Não falas com Rui há 33 dias/.test(await p.$eval('.fam-falar', (x) => x.innerText))); await p.click('[data-id="c1"]'); await p.screenshot({ path: '/tmp/lb-fam.png' });
  await p.click('.fam-falar button[data-falei]'); await p.waitForFunction(() => !document.querySelector('.fam-falar')); ok('falei hoje', /Falaste hoje/.test(await p.$eval('.fam-tile-l', (x) => x.innerText)));
  await p.click('#fam-edit'); ok('editor', (await p.$eval('[name=falar]', (x) => x.value)) === '30'); await p.fill('#fam-form [name=notes]', 'olá'); await p.click('#fam-form button[type=submit]'); await p.waitForTimeout(400);
  const c = await p.evaluate(async () => (await import('./js/db.js')).db.get('familia', 'c1')); ok('editar não perde o registo', c.ultimoContacto === '2026-12-23' && c.contactoCada === 30 && c.notes === 'olá', c);

  // 23 dez 2026 é quarta.
  await p.goto('http://localhost:8765/#/trabalho'); await p.click('#wk-repetidas'); await p.waitForSelector('.tm-ex'); await p.click('[data-ex^="semana|1"]'); await p.waitForSelector('.tm-dias'); await p.waitForTimeout(200); await p.screenshot({ path: '/tmp/lb-tm.png' }); await p.click('.tm-dlg button[type=submit]'); await p.waitForSelector('.tm-l');
  ok('texto', /Todas as segundas/.test(await p.$eval('.tm-l', (x) => x.innerText)));
  await p.click('[data-a=novo]'); await p.fill('.tm-dlg [name=title]', 'Pagar a renda'); await p.click('[data-cada=mes]'); await p.selectOption('[name=dia]', '31'); await p.click('.tm-dlg button[type=submit]'); await p.waitForSelector('.tm-l li:nth-child(2)'); await p.screenshot({ path: '/tmp/lb-tm2.png' });
  await p.click('[data-a=novo]'); await p.fill('.tm-dlg [name=title]', 'Ver o email'); for (const v of ['2', '3', '4', '5']) await p.check(`.tm-dias [value="${v}"]`); await p.click('.tm-dlg button[type=submit]'); await p.waitForSelector('.tm-l li:nth-child(3)');
  const ts = () => p.evaluate(async () => (await (await import('./js/db.js')).db.all('trabalho')).map(([, t]) => `${t.title} ${t.plan} ${t.status}`).sort()); let t = await ts();
  ok('cria a próxima de cada', t.join() === 'Pagar a renda 2026-12-31 todo,Planear a semana 2026-12-28 todo,Ver o email 2026-12-23 todo', t); ok('dias úteis', /Dias úteis/.test(await p.$eval('.tm-l', (x) => x.innerText)));
  await p.click('.tm-dlg [data-a=fechar]'); await p.waitForTimeout(400); ok('ícone no cartão', !!(await p.$('.wk-card .wk-rep'))); await p.click('[data-move][data-to=doing]'); await p.click('[data-move][data-to=done]'); await p.waitForTimeout(500); t = await ts(); ok('feita, vem a seguinte', t.includes('Ver o email 2026-12-23 done') && t.includes('Ver o email 2026-12-24 todo') && t.length === 4, t);
  await p.evaluate(async () => { const { db } = await import('./js/db.js'); const [k] = (await db.all('trabalho')).find(([, x]) => x.plan === '2026-12-28'); await db.del('trabalho', k); await (await import('./js/tarefas-modelo.js')).gerarTarefas(); }); t = await ts(); ok('apagada não volta, passa à seguinte', !t.some((x) => /2026-12-28/.test(x)) && t.some((x) => /Planear a semana 2027-01-04/.test(x)), t);
  await p.setViewportSize({ width: 400, height: 860 }); for (const [s, q] of [['trabalho', '#wk-repetidas'], ['familia', '#fam-new'], ['filmes', '.sv-ep']]) { await p.goto('http://localhost:8765/#/' + s); await p.waitForSelector(q); await p.waitForTimeout(400); ok('telemóvel ' + s, await p.evaluate(() => document.documentElement.scrollWidth <= 400)); await p.screenshot({ path: `/tmp/lb-tel-${s}.png` }); }
  ok('sem erros', !errs.length, errs); await b.close(); process.exit(mal ? 1 : 0);
})();
