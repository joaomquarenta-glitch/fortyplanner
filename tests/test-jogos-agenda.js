// Jogos do clube no Calendário: entram sozinhos, corrigem a hora, respeitam o que a pessoa apaga e desligam-se. Jogos inventados.
const { chromium } = require('playwright');
const J = (id, home, hs, away, as, time, status = 'upcoming') => ({ home, home_slug: hs, away, away_slug: as, time, status, home_score: null, away_score: null, competition: 'Portuguese Primeria Liga', url: `/football/match/x/${id}/` });
(async () => {
  let mal = 0; const ok = (n, c, x) => { console.log((c ? 'OK   ' : 'FALHA ') + n, c ? '' : JSON.stringify(x)); if (!c) mal++; };
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] }), errs = []; let cai = false;
  let jogos = [J('aa1', 'Sporting CP', 'sporting-cp', 'FC Arouca', 'fc-arouca', '2026-12-13T20:30:00+00:00'), J('aa2', 'Rio Ave', 'rio-ave', 'Sporting CP', 'sporting-cp', '2026-12-20T18:00:00+00:00'), J('aa3', 'Sporting CP', 'sporting-cp', 'Moreirense', 'moreirense', '2027-07-04T19:00:00+00:00'), J('aa4', 'Sporting CP', 'sporting-cp', 'SC Braga', 'sporting-braga', '2027-07-20T00:00:00+00:00'), J('aa0', 'Estoril', 'estoril', 'Sporting CP', 'sporting-cp', '2026-12-05T18:00:00+00:00', 'finished')];
  const ctx = await b.newContext({ viewport: { width: 412, height: 915 }, locale: 'pt-PT', timezoneId: 'Europe/Lisbon' });
  await ctx.route(/^https:/, (r) => { const u = new URL(r.request().url()); if (u.host !== 'sportscore.com' || cai) return r.abort(); const s = u.searchParams.get('slug'); return r.fulfill({ contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify({ team: { slug: s }, matches: s === 'sporting-cp' ? jogos : [] }) }); });
  const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message)); await p.clock.install({ time: new Date('2026-12-10T10:00:00Z') });
  await p.goto('http://localhost:8765/#/calendario'); await p.waitForSelector('#cal-month .cal-cell');
  const at = () => p.evaluate(async () => (await import('./js/jogos-agenda.js')).atualizaJogos({ ja: true })), evs = () => p.evaluate(async () => (await (await import('./js/eventos.js')).loadEventos()).filter((e) => e.jogo).sort((a, c) => a.date.localeCompare(c.date)));
  const espera = async (f) => { for (let i = 0; i < 60; i++) { if (f(await evs())) return true; await new Promise((k) => setTimeout(k, 100)); } return false; };
  ok('sem clube não faz nada', await at() === 0 && await p.isHidden('#cal-jogos-l'));
  await p.evaluate(async () => (await import('./js/voz.js')).responder('Eu sou do Sporting e do Oriental')); await espera((x) => x.length === 4);
  let l = await evs(); ok('entram sozinhos, só os que faltam jogar', l.map((e) => e.title).join('|') === 'Sporting x Arouca|Rio Ave x Sporting|Sporting x Moreirense|Sporting x Braga', l.map((e) => e.title));
  ok('dia, hora e aviso uma hora antes', l[0].date === '2026-12-13' && l[0].start === '20:30' && l[0].end === '22:30' && l[0].remind === 60 && /^Em casa, para o campeonato\./.test(l[0].notes), l[0]); ok('hora de verão', l[2].start === '20:00', l[2]); ok('sem hora marcada fica o dia inteiro, sem aviso', l[3].allDay && l[3].remind === -1, l[3]);
  ok('repetir não muda nada', await at() === 0);
  const av = await p.evaluate(async () => (await (await import('./js/push.js')).buildAvisos()).filter((a) => /^fp-ev-jogo/.test(a.tag)).map((a) => [a.t, a.b, a.fire.toISOString()])); ok('avisos com a app fechada', JSON.stringify(av[0]) === JSON.stringify(['Sporting x Arouca', 'Hoje às 20:30', '2026-12-13T19:30:00.000Z']), av);

  // A hora mudou, e a pessoa tinha mudado o lembrete
  await p.evaluate(async () => { const e = await import('./js/eventos.js'), x = (await e.loadEventos()).find((y) => y.id === 'jogo-aa1'); await e.saveEvento({ ...x, remind: 120 }); }); jogos[0].time = '2026-12-14T19:15:00+00:00'; jogos[3].time = '2027-07-20T19:30:00+00:00'; await at(); l = await evs();
  ok('corrige a hora e respeita o lembrete da pessoa', l[0].date === '2026-12-14' && l[0].start === '19:15' && l[0].remind === 120, l[0]); ok('quando há hora, passa a avisar', l[3].start === '20:30' && l[3].remind === 60, l[3]);
  await p.evaluate(async () => (await import('./js/eventos.js')).delEvento('jogo-aa2')); await at(); ok('um jogo apagado não volta', !(await evs()).some((e) => e.id === 'jogo-aa2'));
  jogos = jogos.filter((x) => !/aa3/.test(x.url)); await at(); ok('um jogo desmarcado sai', !(await evs()).some((e) => e.id === 'jogo-aa3'));
  cai = true; await at().catch(() => {}); ok('sem rede não tira nada', (await evs()).length === 2, await evs()); cai = false;

  // No Calendário
  await p.reload(); await p.waitForSelector('#cal-jogos-l:not([hidden])'); await p.click('[data-day="2026-12-14"]'); ok('aparece no dia, com a fonte', /Sporting x Arouca/.test(await p.innerText('#cal-day')) && await p.getAttribute('.cal-fonte a', 'href') === 'https://sportscore.com/'); if (process.env.FOTOS) await p.screenshot({ path: process.env.FOTOS + '/jogos.png', fullPage: true });
  ok('nada sai do ecrã', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await p.uncheck('#cal-jogos'); ok('desligar tira-os', await espera((x) => !x.length)); await p.check('#cal-jogos'); ok('ligar volta a pôr todos', await espera((x) => x.length === 3));
  await p.evaluate(async () => { const { db } = await import('./js/db.js'); await db.set('settings', 'angel:clube', ['o Oriental']); }); await at(); ok('ao trocar de clube, saem os do outro', (await evs()).length === 0);
  ok('sem erros', !errs.length, errs); await b.close(); process.exit(mal ? 1 : 0);
})();
