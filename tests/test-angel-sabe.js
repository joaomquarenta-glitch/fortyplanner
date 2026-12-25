// Angel: filmes, países, futebol e sítios para sair. Tudo simulado: os testes correm sem internet.
const { chromium } = require('playwright');
const dia = (n, h) => { const d = new Date(); d.setDate(d.getDate() + n); d.setHours(h, 45, 0, 0); return d.toISOString(); };
const item = (id) => [{ rank: 'normal', mainsnak: { datavalue: { value: { id } } } }], txt = (v) => [{ rank: 'normal', mainsnak: { datavalue: { value: v } } }];
const filme = (id, pt, en, imdb, p31, ano, liga) => ({ id, labels: { pt: { value: pt }, en: { value: en } }, sitelinks: Object.fromEntries(Array.from({ length: liga }, (_, i) => ['w' + i, 1])), claims: { P345: txt(imdb), P31: item(p31), P577: txt({ time: `+${ano}-01-01T00:00:00Z` }), P161: ['QA1', 'QA2', 'QA3'].flatMap(item) } });
const OBRAS = { Q1: filme('Q1', 'O Farol Azul', 'The Blue Lighthouse', 'tt1000001', 'Q11424', 1999, 80), Q2: filme('Q2', 'O Farol Azul', 'Blue Light', 'tt1000002', 'Q11424', 1954, 4), Q3: { ...filme('Q3', 'O Farol Azul', 'x', 'nm1', 'Q5', 1970, 90) } };
const NOMES = { QA1: 'Ana Inventada', QA2: 'Rui Fingido', QA3: 'Eva Suposta', QP: 'Zé Presidente' };
const jogo = (h, hs, a, as, t, st, x, y, c) => ({ home: h, home_slug: hs, away: a, away_slug: as, time: t, status: st, home_score: x, away_score: y, competition: c });
const BAR = [['Bar Um', 'Rua da Prova'], ['Bar Dois', ''], ['Bar Três', ''], ['Bar Quatro', '']].map(([name, r]) => ({ tags: { name, amenity: 'bar', ...(r ? { 'addr:street': r } : {}), opening_hours: '24/7' } })).concat([{ tags: { name: 'Bar Fechado', opening_hours: 'Mo-Su off' } }]);
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] }), errs = [], ia = [], foi = []; let mal = 0, cai = false; const ok = (n, c, x) => { console.log((c ? 'OK   ' : 'FALHA ') + n, c ? '' : JSON.stringify(x)); if (!c) mal++; };
  const ctx = await b.newContext({ viewport: { width: 412, height: 915 }, locale: 'pt-PT', timezoneId: 'Europe/Lisbon' });
  await ctx.route(/^https:/, async (r) => {
    const u = new URL(r.request().url()), q = u.searchParams, j = (d, status = 200) => r.fulfill({ status, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify(d) }); if (/functions\/v1/.test(u.href)) ia.push(u.href); if (cai) return r.abort(); foi.push(u.href + (r.request().postData() || ''));
    if (u.host === 'www.wikidata.org') {
      const a = q.get('action');
      if (a === 'wbsearchentities') return j({ search: /farol/i.test(q.get('search')) ? [{ id: 'Q3' }, { id: 'Q2' }] : [] });
      if (a === 'query') return j({ query: { search: /P297=JP/.test(q.get('srsearch')) ? [{ title: 'Q17' }] : /farol/i.test(q.get('srsearch')) ? [{ title: 'Q1' }] : [] } });
      if (a === 'wbgetclaims') return j({ claims: { [q.get('property')]: q.get('property') === 'P1082' ? [{ rank: 'normal', mainsnak: { datavalue: { value: { amount: '+90000000' } } }, qualifiers: { P585: [{ datavalue: { value: { time: '+1960-01-01T00:00:00Z' } } }] } }, { rank: 'normal', mainsnak: { datavalue: { value: { amount: '+123400000' } } }, qualifiers: { P585: [{ datavalue: { value: { time: '+2025-01-01T00:00:00Z' } } }] } }] : [{ rank: 'normal', qualifiers: { P582: [{}] }, mainsnak: { datavalue: { value: { id: 'QA1' } } } }, ...item('QP')] } });
      return j({ entities: Object.fromEntries(q.get('ids').split('|').map((i) => [i, OBRAS[i] || { id: i, labels: { pt: { value: NOMES[i] || 'Japão' } }, sitelinks: {} }])) });
    }
    if (u.host === 'pt.wikipedia.org') return j({ query: { pages: /Torre/.test(q.get('gsrsearch')) ? { 1: { title: 'The Blue Lighthouse', pageprops: { wikibase_item: 'Q1' }, extract: 'The Blue Lighthouse (bra: Luz do Mar; prt: A Torre Encantada) é um filme de 1999.' } } : {} } });
    if (u.host === 'v3-cinemeta.strem.io') return /tt1000001/.test(u.href) ? j({ meta: { name: 'The Blue Lighthouse', releaseInfo: '1999', cast: ['Ana Inventada', 'Leo Faz de Conta'], director: ['Mia Realiza'], runtime: '136 min', imdbRating: '7.9', description: 'A keeper lives alone in a tower.' } }) : j({ metas: [] });
    if (u.host === 'translate.googleapis.com') return j([[['Um faroleiro vive sozinho numa torre.']]]);
    if (u.host === 'sportscore.com') {
      if (/standings/.test(u.href)) return j({ tables: [{ rows: [['FC Porto', 'fc-porto', 43], ['Benfica', 'benfica', 40], ['Sporting CP', 'sporting-cp', 33]].map(([team, team_slug, pts], i) => ({ pos: i + 1, team, team_slug, pts, p: 15 })) }] });
      if (/search/.test(u.href)) return j({ teams: [] });
      const s = q.get('slug'); return s === 'benfica' ? j({ team: { slug: s }, matches: [jogo('FC Arouca', 'fc-arouca', 'Benfica', 'benfica', dia(9, 18), 'upcoming', null, null, 'Portuguese Primeria Liga'), jogo('Benfica', 'benfica', 'Sporting CP', 'sporting-cp', dia(1, 20), 'upcoming', null, null, 'Portuguese Primeria Liga'), jogo('Benfica', 'benfica', 'FC Porto', 'fc-porto', dia(-8, 20), 'finished', 0, 0, 'Portuguese Cup'), jogo('Rio Ave', 'rio-ave', 'Benfica', 'benfica', dia(-1, 18), 'finished', 2, 5, 'Portuguese Primeria Liga')] }) : j({ team: { slug: s + '-b' }, matches: [] });
    }
    if (u.host === 'overpass-api.de') return j({ elements: BAR });
    return r.abort();
  });
  const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message)); await p.goto('http://localhost:8765/#/inicio'); await p.waitForSelector('.voz-btn');
  const diz = (f) => p.evaluate(async (x) => (await import('./js/voz.js')).responder(x), f), sabe = async (f, re) => { const r = await diz(f); ok(f, re.test(r.text), r.text); return r; };

  await sabe('quem são os atores do filme O Farol Azul', /«O Farol Azul», de 1999, entram Ana Inventada, Leo Faz de Conta, Rui Fingido e Eva Suposta\. A realização é de Mia Realiza/); await sabe('e quem realizou', /Mia Realiza/); await sabe('quanto tempo dura o filme Farol Azul', /2 horas e 16 minutos/);
  await sabe('de que trata o filme O Farol Azul', /faroleiro vive sozinho/); await sabe('quem são os atores do filme O Farol Azul de 1954', /1954/); await sabe('quem são os atores do filme A Torre Encantada', /«A Torre Encantada», de 1999, entram Ana Inventada/); await sabe('atores da série O Farol Azul', /Não encontrei/); await sabe('atores do filme Xpto Que Não Há', /Não encontrei/);
  await sabe('qual é a capital da Austrália', /A capital da Austrália é Camberra/); await sabe('e a moeda?', /dólar australiano/); await sabe('que moeda se usa na Suécia', /é a coroa sueca/); await sabe('que língua se fala no Brasil', /No Brasil fala-se português/); await sabe('qual é a capital da Inglaterra', /Londres/);
  await sabe('quantos habitantes tem o Japão', /123 milhões de habitantes, segundo os dados de 2025/); await sabe('quem é o primeiro-ministro do Japão', /Zé Presidente/);
  let r = await sabe('quando joga o Benfica', /O Benfica joga amanhã, às 20:45, em casa, contra o Sporting, para o campeonato/); ok('traz a ligação pedida pelo serviço', r.links?.some((x) => x.u === 'https://sportscore.com/'), r.links);
  await sabe('como ficou o Benfica', /ganhou por 5 a 2 contra o Rio Ave, ontem/); await sabe('em que lugar está o Benfica', /segundo no campeonato, com 40 pontos/); await sabe('classificação da liga', /primeiro está o Porto, com 43/); await sabe('quando joga o Real Madrid', /Não encontrei essa equipa/);
  r = await sabe('onde posso beber um copo', /^Em Lisboa, tens Bar .*Não tenho avaliações/); ok('sem os fechados, com mapa', !/Fechado/.test(r.text) && r.links.filter((x) => /google\.com\/maps/.test(x.u)).length === 4 && r.links.some((x) => /openstreetmap/.test(x.u)), r); await sabe('outro', /encontrei Bar (Um|Dois|Três|Quatro)/); await sabe('mais', /todos os que encontrei/);
  await p.evaluate(() => { navigator.geolocation.getCurrentPosition = (a, e) => e({}); }); await sabe('um restaurante perto de mim', /preciso da localização/);

  // O que não é destas perguntas segue o caminho de sempre.
  const outras = await p.evaluate(async () => { const F = await import('./js/vg-filmes.js'), J = await import('./js/vg-jogos.js'), S = await import('./js/vg-sair.js'), P = await import('./js/vg-paises.js'); const l = ['o que tenho hoje', 'como correu a semana', 'marca jantar amanhã às 20h', 'jantar com a Ana amanhã às 20h', 'onde é o jantar de hoje', 'lembra-me do jogo do Benfica', 'nova tarefa ver o filme novo', 'gastei 12 euros no restaurante', 'como está o tempo no Porto', 'resultado das análises', 'quanto dura a reunião', 'o que posso comer', 'quero comer menos', 'quando é o jantar', 'bebi um copo de água', 'onde fica Lisboa', 'começa foco de 25 minutos', 'quantos livros li']; const mau = []; for (const f of l) if (F.lerFilme(f) || J.lerJogo(f) || S.lerSair(f) || await P.falaPais(f)) mau.push(f); return mau; });
  ok('não rouba outras frases', !outras.length, outras);
  cai = true; await sabe('como ficou o Benfica', /Não consegui chegar/); await sabe('qual é a capital de França', /Paris/); r = await sabe('sugere um restaurante italiano no Chiado', /Google Maps/); ok('sem rede, o mapa vai na pesquisa certa', /italiana%20Chiado/.test(r.links[0].u), r.links); cai = false;

  await p.click('.voz-btn'); await p.waitForSelector('.voz-hud'); await p.evaluate(() => { document.querySelector('.voz-form').hidden = false; localStorage.setItem('fp-voz-falar', '0'); }); await p.fill('.voz-form input', 'quando joga o Benfica'); await p.press('.voz-form input', 'Enter'); await p.waitForSelector('#voz-links a.fonte'); ok('a ligação aparece no ecrã', await p.isVisible('#voz-links a.fonte'));
  await p.fill('.voz-form input', 'onde posso beber um copo no Chiado'); await p.press('.voz-form input', 'Enter'); await p.waitForSelector('#voz-links a:nth-child(5)'); await p.waitForTimeout(6500);
  const cx = await p.evaluate(() => { const l = document.querySelector('#voz-links').getBoundingClientRect(), c = document.querySelector('#voz-caption').getBoundingClientRect(), s = document.querySelector('.voz-state').getBoundingClientRect(); return { l: [l.left, l.right, l.top, l.bottom], c: c.bottom, s: s.top, w: innerWidth, h: innerHeight }; });
  ok('nada sobreposto nem fora do ecrã', cx.l[0] >= 0 && cx.l[1] <= cx.w && cx.l[2] >= cx.c - 1 && cx.l[3] <= cx.s + 1 && cx.s < cx.h, cx); if (process.env.FOTOS) await p.screenshot({ path: process.env.FOTOS + '/angel-sabe.png' });
  ok('a IA de fora não foi precisa', !ia.length, ia); ok('só saiu o título, o país ou a zona', !foi.some((x) => /41\.|quem s/.test(decodeURIComponent(x))), foi.length); ok('sem erros', !errs.length, errs); await b.close(); process.exit(mal ? 1 : 0);
})().catch((e) => { console.log('FALHA', e); process.exit(1); });
