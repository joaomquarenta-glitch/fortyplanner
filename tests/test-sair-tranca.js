// Sair do Diário, da Saúde ou de «O meu espaço» tranca sempre, sem perder o que estava a ser escrito.
const { chromium } = require('/opt/node-tools/node_modules/playwright');
const rows = new Map(); const files = new Map(); let clock = 0; let falhas = 0;
const user = { id: '11111111-2222-3333-4444-555555555555', email: 'teste@exemplo.pt' };
const now = () => new Date(Date.UTC(2026, 11, 15, 22, 0, 0) + (clock++) * 1000).toISOString();
async function mock(route) { // Supabase falso
  const req = route.request(); const u = new URL(req.url()); const p = u.pathname; const m = req.method();
  const json = (b, s = 200) => route.fulfill({ status: s, contentType: 'application/json', body: JSON.stringify(b) });
  if (p === '/auth/v1/token') return json({ access_token: 'tok', refresh_token: 'ref', expires_in: 3600, user });
  if (p === '/rest/v1/planner_items') {
    if (m === 'POST') { for (const r of req.postDataJSON()) rows.set(r.store + '|' + r.key, { ...r, server_at: now() }); return route.fulfill({ status: 201 }); }
    const gte = (u.searchParams.get('server_at') || 'gte.').slice(4);
    return json([...rows.values()].filter((r) => r.server_at >= gte).sort((a, b) => (a.server_at < b.server_at ? -1 : 1)).slice(0, 300));
  }
  if (p.startsWith('/storage/v1/object/authenticated/planner/')) return route.fulfill({ status: 200, body: files.get(p.split('/planner/')[1]) });
  if (p.startsWith('/storage/v1/object/planner/')) { files.set(p.split('/planner/')[1], req.postDataBuffer()); return json({}); }
  return json([]);
}
const ok = (nome, x) => { console.log(x ? '✓' : '✗ ERRO', nome); if (!x) falhas++; };
const url = 'http://localhost:8765/';
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const novo = async () => {
    const ctx = await b.newContext({ viewport: { width: 412, height: 860 }, acceptDownloads: true });
    await ctx.route(/open-meteo|googleapis/, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }));
    await ctx.route('https://wciykayydkunczegjenz.supabase.co/**', mock);
    const p = await ctx.newPage(); p.on('dialog', (d) => d.accept()); p.on('console', (m) => { if (m.type() === 'warning' && /cofre|cifrar|Registo/.test(m.text())) console.log('  aviso:', m.text()); }); p.on('pageerror', (e) => { console.log('ERRO na página:', e.message); falhas++; });
    await p.goto(url); await p.waitForSelector('.in-hero'); return p;
  };
  const f = (p, fn, a) => p.evaluate(`(async (a) => { const { db, backup } = await import('./js/db.js'); const C = await import('./js/cofre.js'); const L = await import('./js/lock.js'); const S = await import('./js/sync.js'); return (${fn})({ db, backup, C, L, S }, a); })(${JSON.stringify(a ?? null)})`);
  const vai = async (p, h) => { await p.evaluate(() => { location.hash = '#/inicio'; }); await p.waitForTimeout(150); await p.evaluate((x) => { location.hash = x; }, h); };
  const tecla = async (p, s) => { await p.waitForSelector('.keypad'); for (const c of s) await p.click(`[data-k="${c}"]`); };
  const espera = (p, fn, a) => p.evaluate(`(async (a) => { const { db } = await import('./js/db.js'); const L = await import('./js/lock.js'); for (let i = 0; i < 1500; i++) { if (await (${fn})({ db, L }, a)) return; await new Promise((r) => setTimeout(r, 10)); } throw new Error('Não aconteceu a tempo'); })(${JSON.stringify(a ?? null)})`);
  const aberto = (p) => espera(p, '({ L }) => L.isUnlocked()');
  const cria = async (p, pin) => { await vai(p, '#/diario'); await tecla(p, pin); await p.waitForFunction(() => /Confirma/.test(document.querySelector('#lock-title')?.textContent)); await tecla(p, pin); await aberto(p); };
  const entra = (p) => f(p, `({ S }) => S.signIn('teste@exemplo.pt', 'palavra-forte-1')`);

  const K = await novo(); const hoje = await K.evaluate(() => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }); await cria(K, '135790'); await entra(K);
  const trancado = (p) => f(p, `({ L, C }) => !L.isUnlocked() && !C.temAbertos()`); const teclado = (p) => p.waitForSelector('.keypad', { timeout: 6000 }).then(() => p.$('.book-text, .sd-kpis, .rl-exame')).then((x) => !x, () => false);
  const abreK = async () => { await tecla(K, '135790'); await aberto(K); await K.waitForSelector('.book-text'); await K.waitForTimeout(250); };
  await K.click('.book-text'); await K.keyboard.type('Escrito mesmo antes de sair'); await K.evaluate(() => { location.hash = '#/instagram'; }); await K.waitForTimeout(500);
  ok('sair do Diário tranca logo', await trancado(K));
  await f(K, `({ S }) => S.syncNow()`); ok('o que se escreveu a sair segue para a conta', [...rows.values()].some((r) => r.store === 'diario' && r.key === hoje));
  await K.evaluate(() => { location.hash = '#/diario'; }); ok('voltar ao Diário pede o código', await teclado(K));
  await abreK(); ok('e o texto está lá', (await K.textContent('.book-text')).includes('Escrito mesmo antes de sair'));
  await K.evaluate(() => { location.hash = '#/saude'; }); await K.waitForTimeout(400); ok('do Diário para a Saúde pede o código', await teclado(K));
  await tecla(K, '135790'); await aberto(K); await K.waitForSelector('.sd-kpis');
  await K.evaluate(() => window.dispatchEvent(new CustomEvent('fp-sync', { detail: {} }))); await K.waitForTimeout(500); ok('chegarem dados de outro aparelho não tranca a Saúde a meio', !!(await K.$('.sd-kpis')) && !(await trancado(K)));
  await K.evaluate(() => { location.hash = '#/religiao/privado'; }); await K.waitForTimeout(400); ok('da Saúde para o meu espaço pede o código', await teclado(K));
  await tecla(K, '135790'); await aberto(K); await K.waitForSelector('.rl-exame'); await K.fill('[data-n]', 'nota a sair'); await K.evaluate(() => { location.hash = '#/religiao/hoje'; }); await K.waitForTimeout(500); ok('mudar de separador na Religião também tranca', await trancado(K));
  await K.evaluate(() => { location.hash = '#/diario'; }); await tecla(K, '135790'); await K.waitForTimeout(125); await K.evaluate(() => { location.hash = '#/inicio'; }); await K.waitForTimeout(1500); ok('sair enquanto o código está a ser confirmado não deixa aberto', await trancado(K));
  // vai e volta muito depressa, antes de o ecrã trocar
  await K.evaluate(() => { location.hash = '#/diario'; }); await abreK(); await K.evaluate(async () => { location.hash = '#/inicio'; await new Promise((r) => setTimeout(r, 15)); location.hash = '#/diario'; }); ok('ir e voltar depressa pede o código', await teclado(K));
  // mudar de aplicação
  await abreK(); await K.click('.book-text'); await K.keyboard.press('Control+End'); await K.keyboard.type(' e a mudar de aplicação');
  const esconde = (v) => K.evaluate((x) => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => x }); document.dispatchEvent(new Event('visibilitychange')); }, v);
  await esconde(true); await K.waitForTimeout(400); ok('mudar de aplicação tranca o Diário', await trancado(K) && await teclado(K)); await esconde(false);
  await abreK(); ok('sem perder a frase a meio', (await K.textContent('.book-text')).includes('Escrito mesmo antes de sair e a mudar de aplicação'));
  ok('a nota do exame ficou guardada', await f(K, `async ({ db }) => (await db.get('settings', 'rel:priv:exame')).n === 'nota a sair'`));
  // dados que chegam enquanto se escreve o código
  await K.evaluate(() => { location.hash = '#/inicio'; }); await K.waitForTimeout(200); await K.evaluate(() => { location.hash = '#/diario'; }); await tecla(K, '135');
  await K.evaluate(() => window.dispatchEvent(new CustomEvent('fp-sync', { detail: {} }))); await K.waitForTimeout(200); await tecla(K, '790');
  ok('chegarem dados a meio do código não o apaga', await aberto(K).then(() => true, () => false));
  await b.close();
  console.log(falhas ? falhas + ' ERROS' : 'Tudo certo');
  process.exit(falhas ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
