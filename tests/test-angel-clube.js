// Angel: os clubes da pessoa. Guarda-os uma vez e percebe «quando jogamos», «ganhámos?» e «a minha equipa». Jogos inventados.
const { chromium } = require('playwright');
const dia = (n, h) => { const d = new Date('2026-12-10T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 11) + h + ':00:00+00:00'; };
const J = (home, hs, away, as, time, status, a, b) => ({ home, home_slug: hs, away, away_slug: as, time, status, home_score: a, away_score: b, competition: 'Portuguese Primeria Liga' });
const EQ = { 'sporting-cp': [J('Sporting CP', 'sporting-cp', 'FC Arouca', 'fc-arouca', dia(3, 20), 'upcoming', null, null), J('Rio Ave', 'rio-ave', 'Sporting CP', 'sporting-cp', dia(-2, 18), 'finished', 1, 4)], 'oriental-lisboa': [J('Oriental Lisboa', 'oriental-lisboa', 'Clube Inventado', 'clube-inventado', dia(-230, 15), 'finished', 2, 1)], braga: [] };
(async () => {
  let mal = 0; const ok = (n, c, x) => { console.log((c ? 'OK   ' : 'FALHA ') + n, c ? '' : JSON.stringify(x)); if (!c) mal++; };
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] }), errs = []; let novo = false;
  const ctx = await b.newContext({ viewport: { width: 412, height: 915 }, locale: 'pt-PT', timezoneId: 'Europe/Lisbon' });
  await ctx.route(/^https:/, (r) => {
    const u = new URL(r.request().url()); if (u.host !== 'sportscore.com') return r.abort(); const s = u.searchParams.get('slug'), j = (d) => r.fulfill({ contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify(d) });
    if (/standings/.test(u.href)) return j({ tables: [{ rows: [['FC Porto', 'fc-porto', 30], ['Sporting CP', 'sporting-cp', 28], ['Benfica', 'benfica', 25]].map(([team, team_slug, pts], i) => ({ pos: i + 1, team, team_slug, pts, p: 12 })) }] });
    return j({ team: { slug: s }, matches: [...(EQ[s] || []), ...(novo && s === 'oriental-lisboa' ? [J('Clube Inventado', 'clube-inventado', 'Oriental Lisboa', 'oriental-lisboa', dia(4, 15), 'upcoming', null, null)] : [])] });
  });
  const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message)); await p.clock.install({ time: new Date('2026-12-10T10:00:00Z') });
  await p.goto('http://localhost:8765/#/inicio'); await p.waitForSelector('.voz-btn');
  const diz = (f) => p.evaluate(async (x) => (await import('./js/voz.js')).responder(x), f), sabe = async (f, re) => { const r = await diz(f); ok(f, re.test(r.text), r.text); return r; };
  const guardado = () => p.evaluate(async () => (await import('./js/db.js')).db.get('settings', 'angel:clube'));

  await sabe('quando jogamos?', /^De que clube és\?/); await sabe('qual é a minha equipa', /Ainda não me disseste/);
  await sabe('Eu sou do Sporting', /a tua equipa é o Sporting\./); await sabe('quando jogamos?', /^O Sporting joga no domingo, dia 13 de dezembro, às 20:00, em casa, contra o Arouca/);
  await sabe('Sou do Sporting e do clube oriental de Lisboa', /as tuas equipas são o Sporting e o Oriental/); ok('guarda os dois', JSON.stringify(await guardado()) === '["o Sporting","o Oriental"]', await guardado());
  let r = await sabe('Ganhámos?', /^O Sporting ganhou por 4 a 1 contra o Rio Ave, na terça, dia 8 de dezembro, para o campeonato\.$/); ok('o Oriental fica só na ligação', r.links.some((x) => /oriental/.test(x.u)) && r.links.filter((x) => /sportscore/.test(x.u)).length === 1, r.links);
  await sabe('como é que ficámos', /^O Sporting ganhou/); await sabe('em que lugar estamos', /^O Sporting está em segundo/); await sabe('quando é o nosso próximo jogo', /^O Sporting joga/); await sabe('como ficou o jogo da minha equipa', /^O Sporting ganhou/); await sabe('quando joga a minha equipa', /^O Sporting joga/);
  r = await sabe('como ficou o Oriental', /^Não tenho jogos recentes para o Oriental: a fonte que uso parou em abril de 2026/); ok('abre a página do clube', /zerozero.*oriental/.test(r.links[0].u), r.links); await sabe('quando joga o Clube Oriental de Lisboa', /^Não tenho jogos recentes/);
  novo = true; await sabe('quando jogamos', /^O Sporting joga .* O Oriental joga na segunda, dia 14/); novo = false;
  await sabe('quando jogamos em hóquei', /entra primeiro na Sincronização/); await sabe('quando jogamos em andebol', /Ainda não tenho os jogos de andebol/);
  await sabe('sou do Braga', /a tua equipa é o Braga\./); await sabe('também sou do Oriental', /são o Braga e o Oriental/); await sabe('quais são as minhas equipas', /o Braga e o Oriental/);
  // O que não é sobre o clube segue o caminho de sempre.
  const o = await p.evaluate(async () => { const { falaClube } = await import('./js/vg-clube.js'), l = ['quando jogamos às cartas', 'marca o jogo da minha equipa amanhã às 19h', 'sou do Brasil', 'sou de Lisboa', 'eu sou do contra', 'nova tarefa falar com a minha equipa', 'como ficamos com o jantar', 'reunião com a minha equipa amanhã às 10h', 'vamos jantar fora', 'eu sou da família', 'perdemos o comboio'], f = []; for (const x of l) if (await falaClube(x)) f.push(x); return f; }); ok('não rouba outras frases', !o.length, o);
  ok('continua guardado', JSON.stringify(await guardado()) === '["o Braga","o Oriental"]', await guardado()); ok('sem erros', !errs.length, errs); await b.close(); process.exit(mal ? 1 : 0);
})().catch((e) => { console.log('FALHA', e); process.exit(1); });
