// Angel: a conversa continua sem tocar em nada, percebe a continuação da frase anterior e reconhece os clubes ditos de várias maneiras.
const { chromium } = require('playwright');
const J = (home, hs, away, as, time, status, a, b) => ({ home, home_slug: hs, away, away_slug: as, time, status, home_score: a, away_score: b, competition: 'Portuguese Primeira Liga' });
const JOGOS = { 'sporting-cp': [J('Sporting CP', 'sporting-cp', 'FC Arouca', 'fc-arouca', '2026-12-13T20:00:00Z', 'upcoming', null, null), J('Rio Ave', 'rio-ave', 'Sporting CP', 'sporting-cp', '2026-12-08T18:00:00Z', 'finished', 1, 4)], 'fc-porto': [J('FC Porto', 'fc-porto', 'Estoril', 'estoril', '2026-12-14T19:00:00Z', 'upcoming', null, null), J('FC Porto', 'fc-porto', 'Alverca', 'alverca', '2026-12-07T19:00:00Z', 'finished', 2, 0)], 'oriental-lisboa': [] };
(async () => {
  let mal = 0; const ok = (n, c, x) => { console.log((c ? 'OK   ' : 'FALHA ') + n, c ? '' : JSON.stringify(x)); if (!c) mal++; };
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] }), errs = [];
  const ctx = await b.newContext({ viewport: { width: 412, height: 915 }, locale: 'pt-PT', timezoneId: 'Europe/Lisbon' });
  await ctx.route(/^https:/, (r) => {
    const u = new URL(r.request().url()), j = (d) => r.fulfill({ contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify(d) });
    if (u.host === 'api.open-meteo.com') return j({ current: { temperature_2m: 12, weather_code: 0 }, daily: { temperature_2m_max: [15, 16, 17, 18, 19, 20, 21], temperature_2m_min: [5, 6, 7, 8, 9, 10, 11], precipitation_probability_max: [0, 10, 20, 30, 40, 50, 60], weather_code: [0, 1, 2, 3, 61, 63, 65] } });
    if (u.host !== 'sportscore.com') return r.abort(); const s = u.searchParams.get('slug');
    return /standings/.test(u.href) ? j({ tables: [{ rows: [['FC Porto', 'fc-porto', 30], ['Sporting CP', 'sporting-cp', 28]].map(([team, team_slug, pts], i) => ({ pos: i + 1, team, team_slug, pts, p: 12 })) }] }) : j({ team: { slug: s }, matches: JOGOS[s] || [] });
  });
  const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message)); await p.clock.install({ time: new Date('2026-12-10T10:00:00Z') });
  await p.goto('http://localhost:8765/#/inicio'); await p.waitForSelector('.voz-btn');
  const diz = (f) => p.evaluate(async (x) => (await import('./js/voz.js')).responder(x), f), sabe = async (f, re) => { const r = await diz(f); ok(f, re.test(r.text), r.text); return r; };
  const db = (k, v) => p.evaluate(async ([a, c]) => { const { db } = await import('./js/db.js'); return c === undefined ? db.get('settings', a) : db.set('settings', a, c); }, [k, v]);

  // Os clubes, ditos como as pessoas dizem.
  for (const f of ['Sabes quais são os meus clubes?', 'qual é o meu clube de futebol', 'de que clube é que eu sou', 'tu sabes o meu clube?', 'os meus clubes']) await sabe(f, /^Ainda não me disseste\. De que clubes és\?/);
  await sabe('Sporting e Oriental', /as tuas equipas são o Sporting e o Oriental/);
  for (const f of ['Eu sou do Sporting e do Clube Oriental', 'sou sportinguista e do Oriental de Lisboa', 'sou adepto do Sporting e do clube oriental de Lisboa', 'os meus clubes são o Sporting e o Oriental', 'o meu clube é o Sporting Clube de Portugal e também o Oriental', 'Olá Angel, eu sou do Sporting e também do Oriental']) { await db('angel:clube', []); await sabe(f, /as tuas equipas são o Sporting e o Oriental/); ok('  guardou', JSON.stringify(await db('angel:clube')) === '["o Sporting","o Oriental"]', await db('angel:clube')); }
  await sabe('sabes quais são os meus clubes', /^As tuas equipas são o Sporting e o Oriental\.$/);
  const o = await p.evaluate(async () => { const { falaClube } = await import('./js/vg-clube.js'), f = []; for (const x of ['sou de Lisboa', 'eu sou da família', 'eu sou do contra', 'jantar com o Rui do Sporting amanhã', 'bilhetes do Sporting', 'sou eu', 'apoio ao cliente às 10h', 'vou ao Porto amanhã']) if (await falaClube(x)) f.push(x); return f; }); ok('não rouba outras frases', !o.length, o);

  // A continuação.
  await sabe('quando jogamos?', /^O Sporting joga no domingo/); await sabe('e o Porto?', /^O Porto joga na segunda/); await sabe('e como ficou?', /^O Porto ganhou por 2 a 0/); await sabe('e o Sporting?', /^O Sporting ganhou por 4 a 1/); await sabe('e em que lugar está?', /^O Sporting está em segundo/); await sabe('e o Porto', /^O Porto está em primeiro/);
  await sabe('que tempo faz hoje', /^Hoje em Lisboa: céu limpo, entre 5 e 15/); await sabe('e amanhã?', /^Amanhã em Lisboa: .*entre 6 e 16/); await sabe('e no sábado?', /^Sábado, 12 de dezembro em Lisboa: .*entre 7 e 17/i);
  await sabe('o que tenho hoje', /^Hoje não tens nada/); await sabe('e amanhã?', /^Amanhã não tens nada/);
  await sabe('marca dentista na sexta às 15h', /Marquei na agenda: Dentista, amanhã às 15:00/); let r = await sabe('afinal é às 16h', /Dentista.*16:00/); ok('pergunta antes de mudar', r.espera, r); await sabe('sim', /./);
  const ev = () => p.evaluate(async () => (await (await import('./js/eventos.js')).loadEventos()).map((e) => e.title + ' ' + e.start)); ok('mudou a hora', (await ev()).join() === 'Dentista 16:00', await ev());
  await sabe('marca ginásio amanhã às 18h', /Marquei/); r = await sabe('apaga isso', /Ginásio/); ok('pergunta antes de apagar', r.espera, r); await sabe('sim', /./); ok('apagou só esse', (await ev()).join() === 'Dentista 16:00', await ev());
  await p.close();

  // A voz: três frases seguidas sem tocar em nada, um silêncio, e «é tudo».
  const abre = async (falas, chama = '0') => {
    const v = await ctx.newPage(); v.on('pageerror', (e) => errs.push(e.message));
    await v.addInitScript(([f, chama]) => { window.falas = f; window.ligou = 0; window.vivos = 0; window.maxVivos = 0; localStorage.setItem('fp-voz-falar', '0'); localStorage.setItem('fp-voz-wake', chama);
      window.SpeechRecognition = window.webkitSpeechRecognition = class { start() { if (this.continuous && !window.acorda) { window.dorme = this; setTimeout(() => this.onstart?.(), 10); this.fim = () => { if (this.morto) return; this.morto = true; this.onend?.(); }; return; } window.ligou++; window.vivos++; window.maxVivos = Math.max(window.maxVivos, window.vivos); setTimeout(() => { if (this.morto) return; this.onstart?.(); const t = window.falas.shift(); if (t === undefined) return; setTimeout(() => { if (this.morto) return; if (t) { const r = [{ transcript: t }]; r.isFinal = !t.startsWith('~'); r[0].transcript = t.replace('~', ''); this.onresult?.({ resultIndex: 0, results: [r] }); } else this.onerror?.({ error: 'no-speech' }); this.fim(); }, 50); }, 10); } fim() { if (this.morto) return; this.morto = true; window.vivos--; this.onend?.(); } stop() { this.fim(); } abort() { this.fim(); } }; }, [falas, chama]);
    await v.goto('http://localhost:8765/#/inicio'); await v.waitForSelector('.voz-btn'); await v.click('.voz-btn'); return v;
  };
  const cap = (v, re) => v.waitForFunction((x) => new RegExp(x).test(document.querySelector('#voz-caption').textContent), re, { timeout: 15000 }).then(() => true, () => false);
  let v = await abre(['quando joga o Sporting', '~e o Porto', '', 'que horas são', 'é tudo, obrigado']);
  ok('responde à primeira', await cap(v, 'O Sporting joga')); ok('ouve a segunda sem tocar', await cap(v, 'O Porto joga')); ok('um silêncio não acaba a conversa', await cap(v, 'São \\d')); ok('«é tudo» despede-se', await cap(v, 'Até já')); await v.waitForFunction(() => !document.querySelector('dialog.voz').open, null, { timeout: 5000 }); ok('e fecha', true); ok('nunca há dois microfones', await v.evaluate(() => window.maxVivos) === 1); await v.close();
  v = await abre(['que horas são', '', '']); await cap(v, 'São \\d'); await v.waitForFunction(() => /CONTINUAR/.test(document.querySelector('#voz-st').textContent), null, { timeout: 12000 }); ok('dois silêncios: descansa com a resposta à vista', /São/.test(await v.textContent('#voz-caption')) && await v.evaluate(() => window.vivos) === 0);
  await v.evaluate(() => { window.falas = ['qual é o próximo feriado', 'que horas são']; }); await v.click('.voz-sphere'); ok('tocar na esfera recomeça a conversa', await cap(v, 'feriado') && await cap(v, 'São \\d')); await v.click('[data-t="close"]'); await v.waitForTimeout(600); ok('fechar desliga o microfone', await v.evaluate(() => window.vivos) === 0); await v.close();
  v = await abre(['que horas são', '', ''], '1'); await cap(v, 'São \\d'); await v.waitForFunction(() => /OLÁ ANGEL/.test(document.querySelector('#voz-st').textContent) && window.dorme && !window.dorme.morto, null, { timeout: 12000 });
  await v.evaluate(() => { const r = [{ transcript: 'Olá Angel qual é o próximo feriado' }]; r.isFinal = true; window.falas = ['adeus']; window.dorme.onresult({ resultIndex: 0, results: [r] }); }); ok('depois de descansar, «Olá Angel» volta a chamá-la', await cap(v, 'feriado') && await cap(v, 'Até já')); await v.close();
  ok('sem erros', !errs.length, errs); await b.close(); process.exit(mal ? 1 : 0);
})().catch((e) => { console.log('FALHA', e); process.exit(1); });
