// Números do Instagram vindos do Metricool: importa sozinho, não duplica e não apaga registos feitos à mão.
const { chromium } = require('/opt/node-tools/node_modules/playwright');
const user = { id: '11111111-2222-3333-4444-555555555555', email: 't@e.pt' };
const at = '2026-12-21T22:25:00+00:00'; let syncs = 0;
const media = [
  { id: '1', caption: 'Primeira legenda bem comprida #lisboa', kind: 'Foto', timestamp: '2026-12-10T19:30:02Z', permalink: 'https://www.instagram.com/p/a/', image: null, m: { views: 111, reach: 49, likes: 5, comments: 0, saves: 0, follows: 0 } },
  { id: '2', caption: 'Um reel planeado na app antes', kind: 'Reel', timestamp: '2026-12-11T19:46:11Z', permalink: 'https://www.instagram.com/reel/b/', image: null, m: { views: 114, reach: 98, likes: 3 } }];
async function mock(route) {
  const req = route.request(); const p = new URL(req.url()).pathname;
  const json = (b, s = 200) => route.fulfill({ status: s, contentType: 'application/json', body: JSON.stringify(b) });
  if (p === '/auth/v1/token') return json({ access_token: 'tok', refresh_token: 'r', expires_in: 3600, user });
  if (p === '/rest/v1/planner_items') return req.method() === 'POST' ? route.fulfill({ status: 201 }) : json([]);
  if (p.startsWith('/storage') || p.startsWith('/rest')) return json([]);
  if (p === '/functions/v1/planner-instagram') {
    if (req.postDataJSON().action === 'config') return json({ ready: true, connected: true, via: 'metricool', username: 'teste', dados_de: at });
    syncs++; return json({ username: 'teste', followers: null, historico: { '2026-12-19': 213, '2026-12-20': 214 }, media, dados_de: at });
  }
  return json({ msg: 'x' }, 404);
}
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const ctx = await b.newContext({ viewport: { width: 1300, height: 900 }, timezoneId: 'Europe/Lisbon' });
  await ctx.route('https://wciykayydkunczegjenz.supabase.co/**', mock);
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  const ok = (n, c) => { console.log(c ? '✓' : '✗ FALHOU', n); if (!c) process.exitCode = 1; };
  await p.goto('http://localhost:8765/#/inicio'); await p.waitForSelector('.voz-btn');
  await p.evaluate(async () => { const { db } = await import('./js/db.js');
    await db.set('instagram', 'plan1', { id: 'plan1', date: '2026-12-11', time: '19:00', kind: 'Reel', status: 'Agendado', caption: 'Um reel planeado na app antes' });
    await db.set('instagram', 'conta:2026-12-19', { date: '2026-12-19', followers: 999 }); });
  if (!await p.isVisible('#settings-side')) await p.click('#tp-tudo'); await p.click('#settings-side .sync-btn'); await p.fill('#sync-form [name=email]', 't@e.pt'); await p.fill('#sync-form [name=password]', 'palavra-forte-1'); await p.click('#sync-form [type=submit]');
  await p.waitForTimeout(2500); await p.click('[data-act=fechar]');
  await p.evaluate(() => { location.hash = '#/instagram'; }); await p.waitForTimeout(2000);
  const ler = () => p.evaluate(async () => { const { db } = await import('./js/db.js'); return Object.fromEntries(await db.all('instagram')); });
  let d = await ler();
  ok('importou sozinho ao abrir a secção', d['ig-1'] && d['ig-1'].m.views === 111);
  ok('planeada juntou-se e não duplicou', d.plan1.igId === '2' && d.plan1.status === 'Publicado' && !d['ig-2']);
  ok('seguidores: preenche e respeita o que foi escrito à mão', d['conta:2026-12-20'].followers === 214 && d['conta:2026-12-19'].followers === 999);
  const n = syncs; await p.evaluate(() => { location.hash = '#/inicio'; }); await p.waitForTimeout(600); await p.evaluate(() => { location.hash = '#/instagram'; }); await p.waitForTimeout(1200);
  ok('não volta a importar os mesmos dados', syncs === n);
  await p.click('.ig-tabs [data-tab=numeros], [data-tab=numeros]'); await p.waitForTimeout(800);
  const t = await p.$eval('.ig-meta', (e) => e.innerText); ok('cartão: ' + t.replace(/\n/g, ' '), /Metricool/.test(t));
  await p.screenshot({ path: '/tmp/ig-num.png' });
  await p.click('[data-meta=importar]'); await p.waitForTimeout(800); d = await ler();
  ok('repetir não duplica', Object.keys(d).filter((k) => !k.includes(':')).length === 2);
  ok('sem erros ' + errs.join('|'), !errs.length); await b.close();
})();
