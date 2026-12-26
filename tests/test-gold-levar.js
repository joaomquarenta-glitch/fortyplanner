// Véspera da consulta: o aviso não diz do que se trata, e no Gold 80 estão as perguntas por fazer e os exames para levar. Dados inventados.
const { chromium } = require('playwright');
(async () => {
  let mal = 0; const ok = (n, c, x) => { console.log((c ? 'OK   ' : 'FALHA ') + n, c ? '' : JSON.stringify(x)); if (!c) mal++; };
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] }), errs = [];
  const ctx = await b.newContext({ viewport: { width: 412, height: 915 }, locale: 'pt-PT', timezoneId: 'Europe/Lisbon' }); await ctx.route(/^https:/, (r) => r.abort());
  const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message)); await p.clock.install({ time: new Date('2026-12-10T10:00:00Z') });
  await p.goto('http://localhost:8765/#/gold/levar'); await p.waitForSelector('.keypad'); const pin = async () => { for (const k of '123456') await p.click(`[data-k="${k}"]`); await p.waitForTimeout(400); }; await pin(); await pin(); await p.waitForSelector('#gd-form');
  await p.evaluate(async () => {
    const { db } = await import('./js/db.js'), s = (k, v) => db.set('saude', k, v), doc = (id, title, kind, date) => s('doc:' + id, { id: 'doc:' + id, type: 'doc', title, kind, date, files: [], notes: '' });
    await s('gold:perfil', { type: 'gold', altura: 175, meta: 75, inicio: 90, inicioEm: '2026-12-01', ativ: {}, zonas: [], sistema: '' }); await s('gold:peso:2026-12-09', { type: 'gold', kg: 89 }); await s('gold:perguntas', { type: 'gold', lista: [{ q: 'Pergunta por fazer?', r: '' }, { q: 'Pergunta já respondida?', r: 'Sim' }] });
    await doc('d1', 'Eletrocardiograma', 'Exame', '2026-05-02'); await doc('d2', 'Raio X do pé', 'Exame', '2026-06-02'); await doc('d3', 'Hemograma', 'Análises', '2026-07-02'); await doc('d4', 'Hemograma antigo', 'Análises', '2024-07-02'); await doc('d5', 'Receita', 'Receita', '2026-07-03');
    await s('consulta:c1', { id: 'c1', type: 'consulta', specialty: 'Cardiologia', date: '2026-12-11', time: '10:30', place: 'Clínica', notify: '1', notes: '' });
  });
  const av = await p.evaluate(async () => (await (await import('./js/push.js')).buildAvisos()).filter((a) => /^fp-sc/.test(a.tag))); const v = av.find((a) => /^fp-sc1/.test(a.tag));
  ok('aviso na véspera às 20h', v && new Date(v.fire).toISOString() === '2026-12-10T20:00:00.000Z' && v.u === './#/gold/levar', av); ok('o aviso não mostra nada de saúde', !/cardio|clínica|eletro|hemo/i.test(JSON.stringify(av)), av);
  await p.goto('http://localhost:8765/#/inicio'); await p.waitForSelector('.voz-btn'); await p.evaluate(() => { location.hash = '#/gold/levar'; }); await p.waitForSelector('.keypad'); await pin(); await p.waitForSelector('#gd-levar');
  const t = await p.innerText('#gd-levar'), sim = await p.$$eval('#gd-levar > .gd-vx b', (l) => l.map((e) => e.textContent)), nao = await p.$$eval('#gd-levar details b', (l) => l.map((e) => e.textContent));
  ok('abre em Consultas, com o que é para levar', await p.getAttribute('[data-tab=consulta]', 'aria-selected') === 'true' && /Para levar amanhã/.test(t) && /Cardiologia/.test(t) && /às 10:30/.test(t), t); ok('escolhe os exames da especialidade e as últimas análises', sim.join() === 'Hemograma,Eletrocardiograma' && nao.length === 3, [sim, nao]); ok('só as perguntas por responder', /Pergunta por fazer/.test(t) && !/já respondida/.test(t), t);
  const y = await p.$eval('#gd-levar', (e) => e.getBoundingClientRect().top); ok('à vista', y >= 0 && y < 400, y); ok('nada sai do ecrã', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); if (process.env.FOTOS) await p.screenshot({ path: process.env.FOTOS + '/levar.png', fullPage: true });
  await p.check('[data-lid="doc:d1"]'); await p.waitForTimeout(300); await p.click('[data-tab=hoje]'); ok('na véspera também está no Hoje, com a marca guardada', await p.isChecked('#gd-levar [data-lid="doc:d1"]'));
  await p.evaluate(() => dispatchEvent(new CustomEvent('fp-sync', { detail: { stores: ['saude'] } }))); await p.waitForTimeout(1500); ok('uma sincronização não muda de separador nem perde a marca', await p.getAttribute('[data-tab=hoje]', 'aria-selected') === 'true' && await p.isChecked('#gd-levar [data-lid="doc:d1"]'));
  const g = await p.evaluate(async () => (await import('./js/voz.js')).responder('o que levo à consulta?')); ok('a Angel abre-o', g.go === '#/gold/levar', g);
  await p.evaluate(async () => { const { db } = await import('./js/db.js'), c = await db.get('saude', 'consulta:c1'); await db.set('saude', 'consulta:c1', { ...c, date: '2026-12-15' }); dispatchEvent(new CustomEvent('fp-sync', { detail: { stores: ['saude'] } })); }); await p.waitForTimeout(1500); ok('longe do dia, sai do Hoje', !await p.$('#gd-levar')); await p.click('[data-tab=consulta]'); ok('e fica em Consultas', /Para a próxima consulta/.test(await p.innerText('#gd-levar')));
  ok('sem erros', !errs.length, errs); await b.close(); process.exit(mal ? 1 : 0);
})();
