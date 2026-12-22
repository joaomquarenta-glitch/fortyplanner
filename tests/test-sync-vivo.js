// Sincronização com os dois aparelhos abertos: o que se muda num aparece no outro depressa, mesmo com o cursor numa caixa,
// sem apagar o que está a ser escrito; muitas linhas de uma vez, um envio que falha e um pedido pendurado não a prendem.
const { chromium } = require('/opt/node-tools/node_modules/playwright');
const rows = new Map(), ficheiros = new Map(); let perdido = false, n = 0, falhas = 0, pendura = false, estraga = '';
const pedidos = [];
const user = { id: '11111111-2222-3333-4444-555555555555', email: 'teste@exemplo.pt' };
const agora = () => new Date().toISOString().replace('Z', String(n++ % 1000).padStart(3, '0') + '+00:00');
const mock = (quem) => async (route) => { // Supabase falso, com microssegundos como o verdadeiro
  const req = route.request(), u = new URL(req.url()), p = u.pathname, m = req.method();
  const json = (b, s = 200) => route.fulfill({ status: s, contentType: 'application/json', body: JSON.stringify(b) });
  if (p === '/auth/v1/token') return json({ access_token: 'tok', refresh_token: 'ref', expires_in: 3600, user });
  if (p.startsWith('/storage/v1/object/planner/')) { if (estraga) return json({ message: 'ficheiro recusado' }, 413); ficheiros.set(p.split('/planner/')[1], req.postDataBuffer()); return json({}); }
  if (p.startsWith('/storage/v1/object/authenticated/planner/')) { const f = ficheiros.get(p.split('/planner/')[1]); return f && !perdido ? route.fulfill({ status: 200, contentType: 'application/octet-stream', body: f }) : json({ message: 'Object not found' }, 400); }
  if (p !== '/rest/v1/planner_items') return json([]);
  if (m === 'POST') { const at = agora(); for (const r of req.postDataJSON()) rows.set(r.store + '|' + r.key, { ...r, server_at: at }); return route.fulfill({ status: 201 }); }
  if (pendura && quem === 'tel') { pendura = false; return; } // nunca responde
  const [, op, v] = u.searchParams.get('server_at').match(/^(gte?)\.(.*)$/);
  const de = v.replace(/Z$/, '000+00:00'), desc = /desc/.test(u.searchParams.get('order'));
  const out = [...rows.values()].filter((r) => (op === 'gt' ? r.server_at > de : r.server_at >= de)).sort((a, b) => (a.server_at < b.server_at ? -1 : a.server_at > b.server_at ? 1 : 0));
  if (desc) out.reverse();
  const x = out.slice(0, +u.searchParams.get('limit')); if (quem === 'tel') pedidos.push([u.searchParams.get('select'), x.length]);
  return json(x);
};
const ok = (nome, x) => { console.log(x ? '✓' : '✗ ERRO', nome); if (!x) falhas++; };
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const novo = async (quem, viewport) => {
    const ctx = await b.newContext({ viewport });
    await ctx.route('https://wciykayydkunczegjenz.supabase.co/**', mock(quem));
    const p = await ctx.newPage(); p.on('dialog', (d) => d.accept());
    await p.goto('http://localhost:8765/'); await p.waitForSelector('.in-hero');
    await p.evaluate(async () => { const S = await import('./js/sync.js'); await S.signIn('teste@exemplo.pt', 'palavra-forte-1'); }); return p;
  };
  const poe = (p, l) => p.evaluate(async (l) => { const { db } = await import('./js/db.js'); for (const [s, k, v] of l) await db.set(s, k, v); }, l);
  const le = (p, s, k) => p.evaluate(async ([s, k]) => (await import('./js/db.js')).db.get(s, k), [s, k]);
  const sinc = (p) => p.evaluate(async () => { const S = await import('./js/sync.js'); await S.syncNow(); await S.syncNow(); return S.syncState(); }); // duas vezes: a primeira pode apanhar um ciclo que já ia a meio
  const vai = async (p, h, sel) => { await p.evaluate((x) => { location.hash = x; }, h); await p.waitForSelector(sel); await p.waitForTimeout(500); };
  const chega = (p, t, ms) => p.waitForFunction((x) => document.querySelector('#main').innerText.includes(x), t, { timeout: ms }).then(() => true, () => false);
  const [pc, tel] = await Promise.all([novo('pc', { width: 1300, height: 860 }), novo('tel', { width: 412, height: 860 })]);
  const mente = (id, ...linhas) => ['settings', 'mente:' + id, { linhas, at: 1 }];

  await vai(tel, '#/mente', '#mn-ficha textarea');
  await poe(pc, [mente('rumo', 'Escrito no computador')]);
  ok('chega ao outro aparelho em menos de 15 segundos, sem tocar em nada', await chega(tel, 'Escrito no computador', 15000));
  await tel.waitForTimeout(9000); const antes = pedidos.length; await tel.waitForTimeout(9000);
  ok('sem novidades só há perguntas pequenas e vazias', pedidos.length > antes && pedidos.slice(antes).every(([s, k]) => s === 'server_at' && k === 0));

  await tel.focus('#mn-ficha textarea');
  await poe(pc, [mente('gosto', 'Com o cursor na caixa')]); await sinc(pc); await sinc(tel);
  ok('com o cursor parado numa caixa vazia também aparece', await chega(tel, 'Com o cursor na caixa', 12000));

  await tel.fill('#mn-ficha textarea', 'A meio de escrever');
  await poe(pc, [mente('eu', 'Linha do computador')]); await sinc(pc); await sinc(tel); await tel.evaluate(() => document.activeElement.blur()); await tel.waitForTimeout(3500);
  ok('o que está por guardar não se apaga', await tel.inputValue('#mn-ficha textarea') === 'A meio de escrever');
  await tel.click('[data-guarda]'); await tel.waitForTimeout(500); await sinc(tel); await sinc(pc);
  const eu = await le(pc, 'settings', 'mente:eu'); ok('e ao guardar junta-se ao que veio do outro', eu.linhas.join('|') === 'Linha do computador|A meio de escrever');

  // com o rato premido (um arrasto) a página não muda; ao largar, sim
  await vai(pc, '#/mente', '#mn-ficha textarea'); await pc.evaluate(() => document.activeElement.blur()); await pc.mouse.move(700, 300); await pc.mouse.down();
  await poe(tel, [mente('gosto', 'Chegou a meio do arrasto')]); await sinc(tel); await sinc(pc);
  ok('a meio de um arrasto a página não muda', !(await chega(pc, 'Chegou a meio do arrasto', 3500))); await pc.mouse.up();
  ok('e ao largar aparece', await chega(pc, 'Chegou a meio do arrasto', 5000));

  // mais de 300 linhas em menos de 5 segundos, em dois envios
  await poe(pc, Array.from({ length: 390 }, (_, i) => ['cinema', 'sv:m' + i, { id: 'm' + i, title: 'Filme ' + i }]));
  await sinc(pc); await poe(pc, [['settings', 'nota:fim', { id: 'fim', text: 'Depois dos filmes' }]]); await sinc(pc); await sinc(tel); await sinc(tel);
  const total = await tel.evaluate(async () => (await (await import('./js/db.js')).db.chaves('cinema')).filter((k) => String(k).startsWith('sv:m')).length);
  ok('muitas linhas de uma vez chegam todas (' + total + ' de 390)', total === 390); ok('e o que vem a seguir também', !!(await le(tel, 'settings', 'nota:fim')));

  estraga = 'sim'; await tel.evaluate(async () => { const { db } = await import('./js/db.js'); await db.set('fotos', 'a', { id: 'a', f: new Blob(['x']) }); await db.set('trabalho', 'z', { id: 'z', title: 'Depois da que falha' }); });
  const st = await sinc(tel); ok('um item que o servidor recusa não prende os outros', rows.has('trabalho|z') && !rows.has('fotos|a')); ok('e o aviso aparece', !!st.error && st.pending === 1);
  estraga = ''; await sinc(tel); ok('esse segue na vez seguinte', rows.has('fotos|a'));

  // uma fotografia que não se consegue descarregar não prende o que vem a seguir, nem o que este aparelho tem para enviar
  perdido = true; await poe(tel, [['settings', 'nota:foto', { id: 'foto', text: 'x' }]]); await sinc(tel); await poe(pc, [['settings', 'nota:envio', { id: 'envio', text: 'x' }]]);
  const sf = await sinc(pc); ok('uma fotografia que não abre não prende o resto', !!(await le(pc, 'settings', 'nota:foto')) && rows.has('settings|nota:envio') && !(await le(pc, 'fotos', 'a')) && /ficheiro/.test(sf.error));
  perdido = false; const sg = await sinc(pc); ok('e chega quando já abre', await pc.evaluate(async () => { const x = await (await import('./js/db.js')).db.get('fotos', 'a'); return !!x && await x.f.text() === 'x'; }) && !sg.error);

  // o telemóvel adormece com um pedido a meio
  pendura = true; await tel.evaluate(async () => {
    const S = await import('./js/sync.js'); S.syncNow(); await new Promise((r) => setTimeout(r, 300));
    let h = true; Object.defineProperty(document, 'hidden', { configurable: true, get: () => h }); document.dispatchEvent(new Event('visibilitychange'));
    const D = Date.now; Date.now = () => D() + 60000; h = false; document.dispatchEvent(new Event('visibilitychange'));
  });
  await poe(pc, [['settings', 'nota:volta', { id: 'volta', text: 'x' }]]); await sinc(pc); await tel.waitForTimeout(500); await tel.evaluate(async () => { const S = await import('./js/sync.js'); await Promise.race([S.syncNow(), new Promise((r) => setTimeout(r, 6000))]); });
  ok('ao voltar à app, um pedido pendurado não prende a sincronização', !!(await le(tel, 'settings', 'nota:volta')));
  await b.close(); console.log(falhas ? falhas + ' ERROS' : 'tudo certo'); process.exit(falhas ? 1 : 0);
})().catch((e) => { console.log('ERRO', e.message); process.exit(1); });
