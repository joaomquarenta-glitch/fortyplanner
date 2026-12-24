// Tudo o que a app guarda passa entre o telemóvel e o computador, nos dois sentidos: todas as secções (com ficheiros e apagados),
// a página aberta a mudar sozinha, e o Stremio, que se liga num aparelho e fica ligado em todos.
const { chromium } = require('/opt/node-tools/node_modules/playwright');
const rows = new Map(), ficheiros = new Map(); let n = 0, falhas = 0;
const user = { id: '11111111-2222-3333-4444-555555555555', email: 'teste@exemplo.pt' };
const agora = () => new Date().toISOString().replace('Z', String(n++ % 1000).padStart(3, '0') + '+00:00');
const supabase = async (route) => {
  const req = route.request(), u = new URL(req.url()), p = u.pathname;
  const json = (b, s = 200) => route.fulfill({ status: s, contentType: 'application/json', body: JSON.stringify(b) });
  if (p === '/auth/v1/token') return json({ access_token: 'tok', refresh_token: 'ref', expires_in: 3600, user });
  if (p.startsWith('/storage/v1/object/planner/')) { ficheiros.set(p.split('/planner/')[1], req.postDataBuffer()); return json({}); }
  if (p.startsWith('/storage/v1/object/authenticated/planner/')) { const f = ficheiros.get(p.split('/planner/')[1]); return f ? route.fulfill({ status: 200, contentType: 'application/octet-stream', body: f }) : json({ message: 'Object not found' }, 400); }
  if (p !== '/rest/v1/planner_items') return json([]);
  if (req.method() === 'POST') { const at = agora(); for (const r of req.postDataJSON()) rows.set(r.store + '|' + r.key, { ...r, server_at: at }); return route.fulfill({ status: 201 }); }
  const [, op, v] = u.searchParams.get('server_at').match(/^(gte?)\.(.*)$/), de = v.replace(/Z$/, '000+00:00');
  const out = [...rows.values()].filter((r) => (op === 'gt' ? r.server_at > de : r.server_at >= de)).sort((a, b) => (a.server_at < b.server_at ? -1 : a.server_at > b.server_at ? 1 : 0));
  if (/desc/.test(u.searchParams.get('order'))) out.reverse();
  return json(out.slice(0, +u.searchParams.get('limit')));
};
// Stremio falso: uma biblioteca que anda para a frente.
const H = 36e5, valida = new Set(); let entradas = 0;
const serie = { _id: 'tt0903747', type: 'series', name: 'Breaking Bad', poster: '', removed: false, temp: false, _ctime: '2026-01-02T10:00:00.000Z', _mtime: '2026-12-20T10:00:00.000Z', state: { lastWatched: '2026-12-20T10:00:00.000Z', overallTimeWatched: 10 * H, season: 1, episode: 3 } };
const stremio = (route) => {
  const c = JSON.parse(route.request().postData() || '{}'), json = (b) => route.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(b) });
  if (c.type === 'Login') { const k = 'CHAVE-' + ++entradas; valida.add(k); return json({ result: { authKey: k, user: { email: c.email } } }); }
  if (c.type === 'Logout') { valida.delete(c.authKey); return json({ result: { success: true } }); }
  return json(valida.has(c.authKey) ? { result: [serie] } : { error: { message: 'Session does not exist', code: 1 } });
};
const ok = (nome, x) => { console.log(x ? '✓' : '✗ ERRO', nome); if (!x) falhas++; };
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const novo = async (viewport) => {
    const ctx = await b.newContext({ viewport });
    await ctx.route('https://wciykayydkunczegjenz.supabase.co/**', supabase); await ctx.route('https://api.strem.io/**', stremio);
    const p = await ctx.newPage(); p.on('dialog', (d) => d.accept()); p.on('pageerror', (e) => ok('sem erros na página: ' + e.message, false));
    await p.goto('http://localhost:8765/'); await p.waitForSelector('.in-hero');
    await p.evaluate(async () => { const S = await import('./js/sync.js'); await S.signIn('teste@exemplo.pt', 'palavra-forte-1'); }); return p;
  };
  const sinc = (p) => p.evaluate(async () => { const S = await import('./js/sync.js'); await S.syncNow(); await S.syncNow(); });
  const vai = async (p, h) => { await p.evaluate((x) => { location.hash = x; }, h); await p.waitForTimeout(900); };
  const espera = (p, f, a, ms = 20000) => p.waitForFunction(f, a, { timeout: ms }).then(() => true, () => false);
  const chega = (p, t) => espera(p, (x) => document.querySelector('#main').innerText.toLowerCase().includes(x.toLowerCase()), t);
  const [pc, tel] = await Promise.all([novo({ width: 1300, height: 860 }), novo({ width: 412, height: 860 })]);

  // 1. todas as secções, nos dois sentidos, com um ficheiro lá dentro; depois apagar
  for (const [de, para, nome] of [[pc, tel, 'do computador para o telemóvel'], [tel, pc, 'do telemóvel para o computador']]) {
    const secs = await de.evaluate(async (m) => { const { db, STORES } = await import('./js/db.js'); for (const s of STORES) await db.set(s, 'prova:' + m, { id: m, texto: 'olá ' + s, dentro: [{ f: new Blob(['ficheiro ' + s], { type: 'text/plain' }) }] }); return STORES; }, nome);
    await sinc(de); await sinc(para);
    const maus = await para.evaluate(async ([m, secs]) => { const { db } = await import('./js/db.js'); const r = []; for (const s of secs) { const v = await db.get(s, 'prova:' + m); if (!v || v.texto !== 'olá ' + s || await v.dentro[0].f.text() !== 'ficheiro ' + s) r.push(s); } return r; }, [nome, secs]);
    ok(`as ${secs.length} secções passam ${nome}, com ficheiros` + (maus.length ? ': faltam ' + maus : ''), secs.length >= 15 && !maus.length);
    await para.evaluate(async ([m, secs]) => { const { db } = await import('./js/db.js'); for (const s of secs) await db.del(s, 'prova:' + m); }, [nome, secs]);
    await sinc(para); await sinc(de);
    const restos = await de.evaluate(async ([m, secs]) => { const { db } = await import('./js/db.js'); const r = []; for (const s of secs) if (await db.get(s, 'prova:' + m) !== undefined) r.push(s); return r; }, [nome, secs]);
    ok('e o que se apaga num desaparece no outro', !restos.length);
  }

  // 2. a página aberta no telemóvel muda sozinha
  const hoje = await pc.evaluate(() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; });
  const vivos = [
    ['#/trabalho', 'trabalho', 't1', { id: 't1', title: 'Enviar proposta', tag: '', priority: 'Alta', status: 'todo', assigned: hoje, plan: hoje, due: hoje, notes: '' }, 'Enviar proposta'],
    ['#/familia', 'familia', 'f1', { id: 'f1', name: 'Tia Amélia', phone: '912345678' }, 'Tia Amélia'],
    ['#/livros', 'livros', 'l1', { id: 'l1', title: 'Pensa Num Número', author: 'John Verdon', status: 'a-ler', tags: [], created: new Date().toISOString() }, 'Pensa Num Número'],
    ['#/dinheiro', 'dinheiro', 'mov:m1', { id: 'm1', date: hoje, kind: 'despesa', amount: 12.5, cat: 'outros', desc: 'Prenda do sobrinho' }, 'Prenda do sobrinho'],
    ['#/calendario', 'settings', 'evento:e1', { id: 'e1', title: 'Jantar de Natal', date: hoje, start: '20:00', end: '22:00', allDay: false, remind: -1, repeat: 'none', skip: [] }, 'Jantar de Natal']
  ];
  for (const [h, s, k, v, t] of vivos) {
    await vai(tel, h);
    await pc.evaluate(async ([s, k, v]) => { const { db } = await import('./js/db.js'); await db.set(s, k, v); }, [s, k, v]);
    ok(`${h.slice(2)}: aparece no telemóvel sem tocar em nada`, await chega(tel, t));
  }

  // 3. Stremio: liga-se no computador e o telemóvel fica ligado
  const ligado = (p) => p.evaluate(() => { const c = JSON.parse(localStorage.getItem('fp-stremio') || 'null'); return c && c.authKey; });
  const filme = (p) => p.evaluate(async () => (await import('./js/db.js')).db.get('cinema', 'sv:tt0903747'));
  await vai(tel, '#/filmes'); await vai(pc, '#/filmes');
  await pc.click('.sv-hero [data-ligar]'); await pc.fill('dialog.sv-dlg input[name=email]', 'eu@exemplo.pt'); await pc.fill('dialog.sv-dlg input[name=pass]', 'certa'); await pc.click('dialog.sv-dlg button[type=submit]');
  ok('Stremio: liga no computador', await espera(pc, () => document.querySelector('#sv-conta').textContent.includes('Stremio ligado')));
  ok('Stremio: o telemóvel fica ligado sozinho', await espera(tel, () => document.querySelector('#sv-conta')?.textContent.includes('Stremio ligado')) && await ligado(tel) === 'CHAVE-1' && entradas === 1);
  ok('Stremio: e mostra a série', await chega(tel, 'Breaking Bad'));
  ok('Stremio: na conta a chave vai cifrada', rows.has('settings|ligacao:stremio') && !JSON.stringify([...rows.values()]).includes('CHAVE-1'));
  const copia = await pc.evaluate(async () => JSON.stringify(await (await import('./js/db.js')).backup())); ok('Stremio: a chave não entra nas cópias de segurança', copia.includes('Breaking Bad') && !copia.includes('CHAVE-1'));

  // viu-se mais um episódio: entra com outra secção aberta, e contado uma só vez nos dois
  serie._mtime = '2026-12-21T10:00:00.000Z'; serie.state = { ...serie.state, lastWatched: '2026-12-21T10:00:00.000Z', overallTimeWatched: 11 * H, episode: 4 };
  await vai(tel, '#/trabalho'); await vai(pc, '#/trabalho');
  const velho = (p) => p.evaluate(async () => { const c = JSON.parse(localStorage.getItem('fp-stremio')); localStorage.setItem('fp-stremio', JSON.stringify({ ...c, at: 1 })); await (await import('./js/stremio.js')).stremioSozinho(); });
  await velho(tel); await velho(pc); await sinc(tel); await sinc(pc); await sinc(tel);
  const [a, c] = [await filme(tel), await filme(pc)]; const horas = (x) => Object.values(x.hist).reduce((s, v) => s + v, 0) / H;
  ok('Stremio: um episódio novo entra sem abrir a secção', a.episode === 4 && c.episode === 4); ok(`Stremio: as horas contam uma vez (${horas(a)} e ${horas(c)})`, horas(a) === 11 && horas(c) === 11);

  // a sessão termina: liga-se outra vez no telemóvel e o computador volta a funcionar
  valida.clear(); await vai(pc, '#/filmes'); await pc.click('#sv-conta'); await pc.click('dialog.sv-dlg [data-a=sync]');
  ok('Stremio: sessão terminada pede para ligar outra vez', await espera(pc, () => document.querySelector('#sv-conta').textContent.includes('Ligar ao Stremio'))); await sinc(pc); await sinc(tel);
  await vai(tel, '#/filmes'); await tel.click('#sv-conta'); await tel.fill('dialog.sv-dlg input[name=email]', 'eu@exemplo.pt'); await tel.fill('dialog.sv-dlg input[name=pass]', 'certa'); await tel.click('dialog.sv-dlg button[type=submit]');
  ok('Stremio: liga no telemóvel e o computador também fica', await espera(pc, () => /CHAVE-2/.test(localStorage.getItem('fp-stremio') || '') && document.querySelector('#sv-conta').textContent.includes('Stremio ligado')));

  // quem já estava ligado antes desta versão passa a ligação aos outros
  await pc.waitForTimeout(1500); await tel.evaluate(async () => { await (await import('./js/db.js')).db.del('settings', 'ligacao:stremio'); localStorage.removeItem('fp-stremio'); }); await sinc(tel); await sinc(pc);
  ok('Stremio: desligar num desliga no outro', await espera(pc, () => !localStorage.getItem('fp-stremio')));
  await pc.evaluate(() => localStorage.setItem('fp-stremio', JSON.stringify({ authKey: 'CHAVE-2', email: 'eu@exemplo.pt', at: 1 }))); await vai(pc, '#/trabalho'); await vai(pc, '#/filmes');
  ok('Stremio: uma ligação antiga também passa', await espera(tel, () => /CHAVE-2/.test(localStorage.getItem('fp-stremio') || '')));
  await b.close(); console.log(falhas ? falhas + ' ERROS' : 'tudo certo'); process.exit(falhas ? 1 : 0);
})().catch((e) => { console.log('ERRO', e.message); process.exit(1); });
