const { chromium } = require('/opt/node-tools/node_modules/playwright');
// Revisão da semana e do mês, com o relógio parado em quarta-feira, 16 de dezembro de 2026.
let falhas = 0; const ok = (c, m, x = '') => { if (!c) falhas++; console.log(c ? 'ok  ' : 'FALHOU', m, x); };
const HOJE = '2026-12-16';
(async () => { const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
for (const mob of process.argv[2] ? [process.argv[2] === 'mob'] : [false, true]) { const tag = mob ? 'mob' : 'pc'; console.log('---', tag);
const ctx = await b.newContext({ timezoneId: 'Europe/Lisbon', ...(mob ? { viewport: { width: 412, height: 900 }, hasTouch: true, isMobile: true } : { viewport: { width: 1440, height: 900 } }) });
await ctx.route(/supabase|googleapis|open-meteo|deezer|strem|cinemeta|openlibrary/, (r) => r.fulfill({ status: 404, body: '' }));
const p = await ctx.newPage(); await p.addInitScript(() => { if (!localStorage.getItem('fp-inicio-layout')) localStorage.setItem('fp-inicio-layout', '{\"dobra\":[]}'); }); /* todos os cartões abertos também no telemóvel */ p.setDefaultTimeout(6000); const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(m.text()); });
await p.clock.setFixedTime(new Date(HOJE + 'T15:00:00Z'));
await p.goto('http://localhost:8765/#/revisao'); await p.waitForSelector('.rv-hero');
ok(/Ainda não há registos/.test(await p.textContent('.rv-hl p')), 'vazio: mensagem clara'); ok(await p.locator('.rv-b').count() === 0, 'vazio: sem cartões');
ok(await p.locator('.rv-esc textarea').count() === 4, 'vazio: dá para escrever');
await p.evaluate(async () => { const { db } = await import('./js/db.js'); const s = (k, v) => db.set('settings', k, v);
  const T = (id, o) => db.set('trabalho', id, { id, title: 'Tarefa ' + id, status: 'todo', priority: 'Média', assigned: '2026-12-01', ...o });
  await T('a', { title: 'Enviar proposta à Marta', status: 'done', doneDate: '2026-12-14' }); await T('b', { title: 'Rever o contrato <b>novo</b>', status: 'done', doneDate: '2026-12-15' }); await T('c', { status: 'done', doneDate: '2026-12-15' });
  await T('d', { status: 'done', doneDate: '2026-12-08' }); await T('d2', { status: 'done', doneDate: '2026-12-12' }); await T('e', { title: 'Pagar o seguro', due: '2026-12-15' });
  const M = (id, date, amount, cat, kind = 'despesa') => db.set('dinheiro', 'mov:' + id, { id, date, amount, cat, kind });
  await M('1', '2026-12-14', 42.5, 'super'); await M('2', '2026-12-15', 60, 'restaurantes'); await M('3', '2026-12-07', 50, 'super'); await M('4', '2026-12-12', 500, 'casa'); await M('5', '2026-12-01', 1500, 'salario', 'receita');
  await db.set('dinheiro', 'orcamento', { restaurantes: 40 });
  await s('habito:h1', { id: 'h1', name: 'Meditar', goal: 1, days: [], created: '2026-11-01T10:00' }); await s('habito:h2', { id: 'h2', name: 'Alongar', goal: 1, days: [], created: '2026-11-01T10:00' });
  for (let d = 1; d <= 15; d++) { const k = '2026-12-' + String(d).padStart(2, '0'); await s(`hfeito:${k}:h1`, 1); await s('checkin:' + k, { humor: d < 14 ? 2 : 4, energia: 3, grato: d === 15 ? 'O jantar em família' : '' }); await s('corpo:' + k, { agua: 7, sono: 7.5, mov: 30, passos: 6000 + d * 100 }); }
  await s('foco:2026-12-14', { min: 100, n: 4 });
  await db.set('livros', 'l1', { id: 'l1', title: 'Pensa Num Número', status: 'lido', end: '2026-12-15', log: [{ date: '2026-12-10', page: 100 }, { date: '2026-12-15', page: 160 }] });
  await db.set('cinema', 'sv:tt1', { id: 'tt1', type: 'series', name: 'Slow Horses', estado: 'aver', lastWatched: '2026-12-15T22:30:00Z', dias: ['2026-12-08', '2026-12-15'] });
  await db.set('cinema', 'sv:tt2', { id: 'tt2', type: 'movie', name: 'Filme por ver', estado: 'quero', lastWatched: '2026-12-15T22:30:00Z' });
  await db.set('diario', '2026-12-15', { text: 'SEGREDO-DIARIO' }); await db.set('saude', 'consulta:x', { type: 'consulta', specialty: 'SEGREDO-SAUDE', date: '2026-12-15' });
});
await p.reload(); await p.waitForSelector('.rv-b');
const txt = async (s) => (await p.textContent(s)).replace(/\s+/g, ' ').trim();
ok(await txt('.rv-hl h2') === '14 a 20 de dezembro', 'semana certa', await txt('.rv-hl h2')); ok(/Semana 51/.test(await txt('.rv-kicker')), 'número da semana');
ok(/3 tarefas fechadas, 1 livro lido, 1 série e humor ótimo/.test(await txt('.rv-hl p')), 'resumo', await txt('.rv-hl p'));
ok(/^3 fechadas \+2/.test(await txt('.rv-b-tar .rv-num')), 'tarefas: compara só com os mesmos dias', await txt('.rv-b-tar .rv-num'));
ok(/103/.test(await txt('.rv-b-din .rv-num')) && /\+53/.test(await txt('.rv-b-din .rv-num')), 'dinheiro', await txt('.rv-b-din .rv-num'));
ok(/Meditar2\/2/.test(await txt('.rv-habs')) && /Alongar0\/2/.test(await txt('.rv-habs')), 'hábitos: hoje por fazer não conta', await txt('.rv-habs'));
ok(await p.locator('.rv-col').count() === 7 && await p.locator('.rv-col.fut').count() === 4, '7 dias, 4 por vir');
ok(await p.locator('.rv-b-fil .rv-capas li').count() === 1, 'filmes: «quero ver» fica de fora'); ok(/60 páginas/.test(await txt('.rv-b-liv')), 'páginas só desta semana');
ok(/Pagar o seguro/.test(await txt('.rv-lst.mudar')), 'prazo falhado aparece'); ok(/não falhaste/.test(await txt('.rv-lst.bem')) === false, 'hábito com 2 dias não é elogiado cedo demais');
ok(!/SEGREDO/.test(await p.content()), 'Diário e Saúde não aparecem'); ok(await p.locator('.rv-tar b').count() === 0, 'títulos sem HTML');
// Alinhamento: capas todas à mesma altura, cartões da mesma linha com o mesmo topo e a mesma altura.
const niv = await p.evaluate(() => { const g = {}; document.querySelectorAll('.rv-b').forEach((c) => { const r = c.getBoundingClientRect(); (g[Math.round(r.top)] = g[Math.round(r.top)] || []).push(Math.round(r.height)); }); const d = Math.round(document.querySelector('.rv-blocos').getBoundingClientRect().right); const ult = [...document.querySelectorAll('.rv-b')].pop().getBoundingClientRect().right; return Object.values(g).every((h) => new Set(h).size === 1) && Math.abs(d - ult) < 2; }); ok(niv, 'cartões nivelados');
await p.screenshot({ path: `/tmp/rev-${tag}-sem.png`, fullPage: true });
// escrever e sair logo: não se perde nada
await p.fill('[data-campo="mudar"]', 'Deitar-me às 23h'); await p.evaluate(() => { location.hash = '#/inicio'; }); await p.waitForTimeout(700);
await p.evaluate(() => { location.hash = '#/revisao/semana'; }); await p.waitForSelector('.rv-esc'); ok(await p.inputValue('[data-campo="mudar"]') === 'Deitar-me às 23h', 'texto guardado ao sair');
await p.click('[data-nota="8"]'); await p.waitForTimeout(200); await p.click('[data-tarefa]'); await p.waitForSelector('.rv-tfeita');
const t = await p.evaluate(async () => { const { db } = await import('./js/db.js'); return { t: (await db.all('trabalho')).map(([, v]) => v).find((v) => v.tag === 'revisão'), r: await db.get('settings', 'revisao-sem:2026-12-14') }; });
ok(t.t && t.t.plan === '2026-12-21' && t.t.title === 'Deitar-me às 23h', 'tarefa na segunda seguinte', t.t && t.t.plan); ok(t.r.nota === 8 && t.r.mudar && t.r.tarefa, 'nota, texto e tarefa no mesmo registo');
await p.click('[data-n="-1"]'); await p.waitForFunction(() => /7 a 13/.test(document.querySelector('.rv-hl h2').textContent)); ok(/^2 fechadas/.test(await txt('.rv-b-tar .rv-num')), 'semana anterior inteira'); ok(await p.locator('.rv-b-fil .rv-capas li').count() === 1, 'série também na semana anterior');
await p.click('[data-n="1"]'); await p.waitForFunction(() => /14 a 20/.test(document.querySelector('.rv-hl h2').textContent)); ok(await p.locator('[data-n="1"]').isDisabled(), 'não avança para o futuro');
// mês
await p.click('[data-tipo="mes"]'); await p.waitForFunction(() => document.querySelector('.rv-hl h2').textContent === 'Dezembro'); ok(await p.evaluate(() => location.hash) === '#/revisao/mes', 'endereço do mês');
ok(await p.locator('.rv-col').count() === 5, 'semanas do mês', await p.locator('.rv-col').count()); ok(/orçamento em Restaurantes/.test(await txt('.rv-lst.mudar')), 'orçamento', await txt('.rv-lst.mudar')); ok(/Meditar: não falhaste um único dia/.test(await txt('.rv-lst.bem')), 'melhor hábito');
await p.fill('[data-campo="certo"]', 'Correu bem'); await p.click('[data-nota="7"]'); await p.waitForTimeout(200);
await p.screenshot({ path: `/tmp/rev-${tag}-mes.png`, fullPage: true });
await p.click('.rv-cols [data-ir] >> nth=1'); await p.waitForFunction(() => /7 a 13/.test(document.querySelector('.rv-hl h2').textContent)); ok(true, 'tocar numa semana abre-a');
// esconder valores
await p.evaluate(() => localStorage.setItem('fp-din-hide', '1')); await p.click('[data-n="1"]'); await p.waitForSelector('.rv-hide'); ok(true, 'valores escondidos seguem o Dinheiro'); await p.evaluate(() => localStorage.removeItem('fp-din-hide'));
ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'sem deslizar para o lado');
// Início: o mesmo registo do mês, e ligação para a revisão
await p.evaluate(() => { location.hash = '#/inicio'; }); await p.waitForSelector('.mt-rev'); ok(await p.inputValue('.mt-rev [data-rev="certo"]') === 'Correu bem', 'Início mostra o mesmo texto do mês'); ok(await p.locator('.mt-rev-ir a').count() === 2, 'ligação no Início');
const fala = await p.evaluate(async () => { const { responder } = await import('./js/voz.js'); return [await responder('como correu a semana?'), await responder('Angel, resumo do mês'), await responder('marca revisão do carro na sexta às 10')]; });
ok(/^Esta semana: 3 tarefas/.test(fala[0].text) && !/€/.test(fala[0].text + fala[1].text), 'Angel', fala[0].text); ok(/^Este mês/.test(fala[1].text), 'Angel mês'); ok(!/Esta semana:/.test(fala[2].text), 'revisão do carro é agenda', fala[2].text);
// segunda-feira: abre na semana que acabou
await p.clock.setFixedTime(new Date('2026-12-21T09:00:00Z')); await p.goto('http://localhost:8765/?x=1#/revisao/semana'); await p.waitForSelector('.rv-hero'); ok(/14 a 20/.test(await txt('.rv-hl h2')), 'à segunda abre a semana que acabou');
await p.click('[data-atual]'); await p.waitForFunction(() => /21 a 27/.test(document.querySelector('.rv-hl h2').textContent)); ok(/Deitar-me/.test(await txt('.rv-esc blockquote')), 'lembra o que querias mudar');
for (const th of ['vidro-escuro', 'brasa', 'atelier-escuro', 'nexus', 'atelier-claro']) { await p.evaluate((x) => { document.documentElement.dataset.theme = x; }, th); await p.click('[data-n="-1"]').catch(() => {}); await p.waitForTimeout(200); await p.evaluate(() => scrollTo(0, 0)); await p.screenshot({ path: `/tmp/rev-${tag}-${th}.png` }); await p.click('[data-n="1"]').catch(() => {}); }
ok(!errs.length, 'sem erros', errs.join(' | ')); await ctx.close(); }
await b.close(); console.log(falhas ? falhas + ' FALHAS' : 'TUDO OK'); process.exit(falhas ? 1 : 0); })();
