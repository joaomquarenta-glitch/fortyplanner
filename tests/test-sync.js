const { chromium } = require('/opt/node-tools/node_modules/playwright');
// Supabase falso partilhado pelos dois "aparelhos"
const rows = new Map(); const files = new Map(); let clock = 0;
const user = { id: '11111111-2222-3333-4444-555555555555', email: 'teste@exemplo.pt' };
const now = () => new Date(Date.UTC(2026, 11, 15, 22, 0, 0) + (clock++) * 1000).toISOString();
async function mock(route) {
  const req = route.request(); const u = new URL(req.url()); const p = u.pathname; const m = req.method();
  const json = (b, s = 200) => route.fulfill({ status: s, contentType: 'application/json', body: JSON.stringify(b) });
  const sess = () => ({ access_token: 'tok', refresh_token: 'ref', expires_in: 3600, user });
  if (p === '/auth/v1/signup') return json(sess());
  if (p === '/auth/v1/token') { const b = req.postDataJSON(); if (b.password && b.password !== 'palavra-forte-1') return json({ error_description: 'Invalid login credentials' }, 400); return json(sess()); }
  if (p === '/auth/v1/logout') return route.fulfill({ status: 204 });
  if (p === '/rest/v1/planner_items') {
    if (m === 'POST') { for (const r of req.postDataJSON()) rows.set(r.store + '|' + r.key, { ...r, server_at: now() }); return route.fulfill({ status: 201 }); }
    const gte = u.searchParams.get('server_at').slice(4);
    const out = [...rows.values()].filter((r) => r.server_at >= gte).sort((a, b) => a.server_at < b.server_at ? -1 : 1);
    return json(out.slice(0, 300));
  }
  if (p.startsWith('/storage/v1/object/authenticated/planner/')) { const k = p.split('/planner/')[1]; return route.fulfill({ status: 200, body: files.get(k) }); }
  if (p.startsWith('/storage/v1/object/planner/')) { files.set(p.split('/planner/')[1], req.postDataBuffer()); return json({}); }
  if (p === '/storage/v1/object/planner' && m === 'DELETE') { for (const k of req.postDataJSON().prefixes) files.delete(k); return json([]); }
  return json({ msg: 'mock: ' + p }, 404);
}
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const errs = [];
  const dev = async (name) => {
    const ctx = await b.newContext({ viewport: { width: 1300, height: 860 } });
    await ctx.route('https://wciykayydkunczegjenz.supabase.co/**', mock);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errs.push(name + ': ' + e.message));
    p.on('dialog', (d) => d.accept());
    await p.goto('http://localhost:8765/'); await p.waitForSelector('.in-hero');
    return p;
  };
  const A = await dev('A');
  await A.evaluate(async () => {
    const { db } = await import('./js/db.js');
    await db.set('diario', '2026-12-15', { text: 'Texto do PC.' });
    await db.set('trabalho', 't1', { id: 't1', title: 'Tarefa do PC', priority: 'Alta', status: 'todo', assigned: '2026-12-15' });
    await db.set('saude', 'doc:1', { id: '1', title: 'Análise', file: new Blob(['%PDF-teste'], { type: 'application/pdf' }) });
  });
  // entrar com palavra-passe errada, depois certa
  if (!await A.isVisible('#settings-side')) await A.click('#tp-tudo'); await A.click('#settings-side .sync-btn');
  await A.fill('#sync-form [name=email]', 'teste@exemplo.pt'); await A.fill('#sync-form [name=password]', 'errada123');
  await A.click('#sync-form [type=submit]'); await A.waitForTimeout(600);
  console.log('wrong pw msg:', await A.textContent('.sync-msg'));
  await A.fill('#sync-form [name=password]', 'palavra-forte-1'); await A.click('#sync-form [type=submit]');
  await A.waitForTimeout(3000);
  console.log('A state', await A.evaluate(async () => (await import('./js/sync.js')).syncState()), await A.$$eval('.sync-msg', (n) => n.map((x) => x.textContent)));
  console.log('A dialog:', (await A.textContent('.sync-dialog')).replace(/\s+/g, ' ').slice(0, 200));
  await A.screenshot({ path: '/tmp/sync-a.jpg', type: 'jpeg', quality: 70 });
  await A.click('[data-act=fechar]');
  console.log('server rows:', rows.size, 'files:', files.size, 'sample enc:', JSON.stringify([...rows.values()][0].value).slice(0, 60), 'plain leak?', [...rows.values()].some((r) => JSON.stringify(r.value).includes('Texto')));

  const B = await dev('B');
  await B.evaluate(async () => { const { db } = await import('./js/db.js'); await db.set('diario', '2026-12-15', { text: 'Texto do telemóvel.' }); await db.set('settings', 'lema', 'Lema do telemóvel'); });
  if (!await B.isVisible('#settings-side')) await B.click('#tp-tudo'); await B.click('#settings-side .sync-btn');
  await B.fill('#sync-form [name=email]', 'teste@exemplo.pt'); await B.fill('#sync-form [name=password]', 'palavra-forte-1'); await B.click('#sync-form [type=submit]');
  await B.waitForTimeout(4000);
  const bState = await B.evaluate(async () => { const { db } = await import('./js/db.js'); const d = await db.get('saude', 'doc:1'); return { diario: (await db.get('diario', '2026-12-15')).text, t1: (await db.get('trabalho', 't1'))?.title, file: d && d.file instanceof Blob ? await d.file.text() : null }; });
  console.log('B after first sync:', bState);
  // A recebe as alterações de B
  await A.evaluate(async () => { const { syncNow } = await import('./js/sync.js'); await syncNow(); });
  await A.waitForTimeout(500);
  const aState = await A.evaluate(async () => { const { db } = await import('./js/db.js'); return { diario: (await db.get('diario', '2026-12-15')).text, lema: await db.get('settings', 'lema') }; });
  console.log('A after pull:', aState);
  // apagar em A propaga para B
  await A.evaluate(async () => { const { db } = await import('./js/db.js'); const { syncNow } = await import('./js/sync.js'); await db.del('trabalho', 't1'); await db.del('saude', 'doc:1'); await syncNow(); });
  await B.evaluate(async () => { const { syncNow } = await import('./js/sync.js'); await syncNow(); });
  console.log('B after delete:', await B.evaluate(async () => { const { db } = await import('./js/db.js'); return [await db.get('trabalho', 't1'), await db.get('saude', 'doc:1')]; }), 'files left', files.size);
  // edição concorrente: o mais recente ganha
  await B.evaluate(async () => { const { db } = await import('./js/db.js'); await db.set('settings', 'nome', 'B antigo'); });
  await A.waitForTimeout(50);
  await A.evaluate(async () => { const { db } = await import('./js/db.js'); await db.set('settings', 'nome', 'A recente'); });
  await B.evaluate(async () => { const { syncNow } = await import('./js/sync.js'); await syncNow(); });
  await A.evaluate(async () => { const { syncNow } = await import('./js/sync.js'); await syncNow(); });
  await B.evaluate(async () => { const { syncNow } = await import('./js/sync.js'); await syncNow(); });
  console.log('nome A/B:', await A.evaluate(async () => (await import('./js/db.js')).db.get('settings', 'nome')), await B.evaluate(async () => (await import('./js/db.js')).db.get('settings', 'nome')));
  // reload mantém sessão e o botão mostra o estado
  await B.reload(); await B.waitForTimeout(1500);
  console.log('B button:', await B.textContent('#settings-side .sync-btn'));
  // rerender da secção ao receber
  await B.goto('http://localhost:8765/#/trabalho'); await B.waitForTimeout(500);
  await A.evaluate(async () => { const { db } = await import('./js/db.js'); const { syncNow } = await import('./js/sync.js'); await db.set('trabalho', 't9', { id: 't9', title: 'Nova vinda do PC', priority: 'Média', status: 'todo', assigned: new Date().toISOString().slice(0, 10) }); await syncNow(); });
  await B.evaluate(async () => { const { syncNow } = await import('./js/sync.js'); await syncNow(); }); await B.waitForTimeout(500);
  console.log('B trabalho shows new task:', (await B.textContent('main')).includes('Nova vinda do PC'));
  // sair
  if (!await B.isVisible('#settings-side')) await B.click('#tp-tudo'); await B.click('#settings-side .sync-btn'); await B.click('[data-act=sair]'); await B.waitForTimeout(500);
  console.log('B after logout dialog:', (await B.textContent('.sync-dialog h2')));
  await b.close();
  console.log('ERRORS', errs.length ? errs.join('\n') : 'none');
})();
