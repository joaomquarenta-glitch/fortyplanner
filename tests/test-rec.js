const { chromium } = require('/opt/node-tools/node_modules/playwright');
// Supabase falso partilhado pelos dois "aparelhos"
let PASS = 'palavra-forte-1';
const rows = new Map(); const files = new Map(); let clock = 0;
const user = { id: '11111111-2222-3333-4444-555555555555', email: 'teste@exemplo.pt' };
const now = () => new Date(Date.UTC(2026, 11, 15, 22, 0, 0) + (clock++) * 1000).toISOString();
async function mock(route) {
  const req = route.request(); const u = new URL(req.url()); const p = u.pathname; const m = req.method();
  const json = (b, s = 200) => route.fulfill({ status: s, contentType: 'application/json', body: JSON.stringify(b) });
  const sess = () => ({ access_token: 'tok', refresh_token: 'ref', expires_in: 3600, user });
  if (p === '/auth/v1/signup') return json(sess());
  if (p === '/auth/v1/token') { const b = req.postDataJSON(); if (b.password && b.password !== PASS) return json({ error_description: 'Invalid login credentials' }, 400); return json(sess()); }
  if (p === '/auth/v1/logout') return route.fulfill({ status: 204 });
  if (p === '/rest/v1/planner_items') {
    if (m === 'POST') { for (const r of req.postDataJSON()) rows.set(r.store + '|' + r.key, { ...r, server_at: now() }); return route.fulfill({ status: 201 }); }
    if (!u.searchParams.get('server_at')) { const off = +(u.searchParams.get('offset') || 0), lim = +(u.searchParams.get('limit') || 200); const out = [...rows.values()].filter((r) => !r.deleted).sort((a, b) => (a.store + a.key < b.store + b.key ? -1 : 1)); return json(out.slice(off, off + lim)); }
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
  const dev = async (name, w = 1300) => {
    const ctx = await b.newContext({ viewport: { width: w, height: 860 } });
    await ctx.route('https://wciykayydkunczegjenz.supabase.co/**', mock);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errs.push(name + ': ' + e.message));
    p.on('dialog', (d) => d.accept());
    await p.goto('http://localhost:8765/'); await p.waitForSelector('.in-hero');
    return p;
  };
  const A = await dev('A');
  await A.evaluate(async () => { const { db } = await import('./js/db.js'); await db.set('diario', '2026-12-15', { text: 'Texto secreto do PC.' }); await db.set('saude', 'doc:1', { id: '1', title: 'Análise', file: new Blob(['%PDF-teste'], { type: 'application/pdf' }) }); });
  if (!await A.isVisible('#settings-side')) await A.click('#tp-tudo'); await A.click('#settings-side .sync-btn');
  await A.fill('#sync-form [name=email]', 'teste@exemplo.pt'); await A.fill('#sync-form [name=password]', 'palavra-forte-1');
  await A.click('#sync-form [type=submit]'); await A.waitForTimeout(3500);
  console.log('DLG', (await A.textContent('.sync-dialog')).replace(/\s+/g,' ').slice(0,300));
  await A.click('[data-act=rec-pass]'); await A.fill('#rec-form [name=password]', 'errada-mesmo'); await A.click('#rec-form [type=submit]'); await A.waitForTimeout(2500);
  console.log('wrong:', await A.textContent('.sync-msg'));
  await A.fill('#rec-form [name=password]', 'palavra-forte-1'); await A.click('#rec-form [type=submit]'); await A.waitForTimeout(2500);
  const codigo = await A.textContent('.rec-code'); console.log('code:', codigo, codigo.replace(/-/g, '').length);
  await A.screenshot({ path: '/tmp/rec-a.png' });
  await A.click('[data-act=rec-voltar]'); await A.waitForTimeout(300);
  console.log('box:', (await A.textContent('.rec-box')).replace(/\s+/g, ' ').slice(0, 120));
  // mudar a palavra-passe e entrar noutro aparelho
  PASS = 'nova-senha-22';
  const C = await dev('C', 412);
  await C.click('#mob-more, .tab-more, [data-more]').catch(() => {});
  await C.evaluate(async () => { const { signIn } = await import('./js/sync.js'); await signIn('teste@exemplo.pt', 'nova-senha-22'); });
  console.log('C err:', await C.evaluate(async () => (await import('./js/sync.js')).syncState().error));
  await C.evaluate(async () => { (await import('./js/sync-ui.js')).openSyncDialog(); }); await C.waitForTimeout(400);
  await C.screenshot({ path: '/tmp/rec-c1.png' });
  await C.click('[data-act=rec-usar]'); await C.fill('#rec-form2 [name=codigo]', 'AAAA-' + codigo.slice(5)); await C.click('#rec-form2 [type=submit]'); await C.waitForTimeout(800);
  console.log('bad code:', await C.textContent('.sync-msg'));
  await C.fill('#rec-form2 [name=codigo]', codigo.toLowerCase().replace(/-/g, ' ')); await C.click('#rec-form2 [type=submit]'); await C.waitForTimeout(4000);
  console.log('ok:', await C.textContent('.sync-msg'));
  await C.screenshot({ path: '/tmp/rec-c2.png' });
  const cs = await C.evaluate(async () => { const { db } = await import('./js/db.js'); const st = (await import('./js/sync.js')).syncState(); const d = await db.get('saude', 'doc:1'); return { err: st.error, diario: (await db.get('diario', '2026-12-15'))?.text, file: d && d.file instanceof Blob ? await d.file.text() : null }; });
  console.log('C after:', cs);
  await b.close();
  console.log('ERRORS', errs.length ? errs.join('\n') : 'none');
})();
