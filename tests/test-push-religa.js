// Os avisos com a app fechada voltam a ligar-se sozinhos quando o servidor perde o registo do aparelho.
const { chromium } = require('/opt/node-tools/node_modules/playwright');
const user = { id: '11111111-2222-3333-4444-555555555555', email: 'teste@exemplo.pt' };
const subs = new Set(); let falha = false; let mal = 0;
const ok = (c, t) => { console.log((c ? 'ok   ' : 'FALHOU ') + t); if (!c) mal++; };
async function mock(route) {
  const req = route.request(); const u = new URL(req.url()); const p = u.pathname; const m = req.method();
  const json = (b, s = 200) => route.fulfill({ status: s, contentType: 'application/json', body: JSON.stringify(b) });
  if (p === '/auth/v1/token') return json({ access_token: 'tok', refresh_token: 'ref', expires_in: 3600, user });
  if (p === '/rest/v1/planner_push_subs') {
    const e = (u.searchParams.get('endpoint') || '').slice(3);
    if (falha) return json({ message: 'avaria' }, 500);
    if (m === 'GET') return json(subs.has(e) ? [{ endpoint: e }] : []);
    if (m === 'POST') { subs.add(req.postDataJSON().endpoint); return route.fulfill({ status: 201 }); }
    if (m === 'DELETE') { subs.delete(e); return route.fulfill({ status: 204 }); }
  }
  if (m === 'POST') return route.fulfill({ status: 201 });
  if (m === 'DELETE') return route.fulfill({ status: 204 });
  return json([]);
}
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const ctx = await b.newContext({ viewport: { width: 1300, height: 860 } });
  await ctx.grantPermissions(['notifications'], { origin: 'http://localhost:8765' });
  await ctx.route('https://**', (r) => r.fulfill({ contentType: 'application/json', body: '[]' }));
  await ctx.route('https://wciykayydkunczegjenz.supabase.co/**', mock);
  await ctx.addInitScript(() => {
    let n = 0; let sub = null;
    PushManager.prototype.subscribe = async function () {
      const e = 'https://push.example/' + (++n);
      sub = { endpoint: e, toJSON: () => ({ endpoint: e, keys: { p256dh: 'P', auth: 'A' } }), unsubscribe: async () => { sub = null; return true; } };
      return sub;
    };
    PushManager.prototype.getSubscription = async function () { return sub; };
    window.perdeSub = () => { sub = null; };
  });
  const p = await ctx.newPage();
  await p.goto('http://localhost:8765/'); await p.waitForSelector('.in-hero');
  if (!await p.isVisible('#settings-side')) await p.click('#tp-tudo');
  await p.click('#settings-side .sync-btn');
  await p.fill('#sync-form [name=email]', user.email); await p.fill('#sync-form [name=password]', 'palavra-forte-1'); await p.click('#sync-form [type=submit]');
  await p.waitForSelector('.push-box', { timeout: 15000 });
  await p.click('[data-act=push]');
  await p.waitForFunction(() => document.querySelector('.push-box .switch.on') && !document.querySelector('.push-box .switch:disabled'), null, { timeout: 15000 });
  const envia = () => p.evaluate(async () => (await import('./js/push.js')).schedulePush(false, 0));
  const passa = () => p.evaluate(() => { const r = JSON.parse(localStorage.getItem('fp-push-r') || '{}'); r.at = 0; localStorage.setItem('fp-push-r', JSON.stringify(r)); });
  const lista = () => [...subs].join();
  ok(lista() === 'https://push.example/1', 'ligar regista o aparelho: ' + lista());
  await passa(); await envia();
  ok(lista() === 'https://push.example/1', 'registo bom fica como está: ' + lista());
  subs.clear(); await passa(); await envia();
  ok(lista() === 'https://push.example/2', 'servidor perdeu o registo: pede um endereço novo: ' + lista());
  subs.clear(); await p.evaluate(() => localStorage.removeItem('fp-push-r')); await envia();
  ok(lista() === 'https://push.example/3', 'aparelho ligado antes desta versão também recupera: ' + lista());
  subs.clear(); await p.evaluate(() => window.perdeSub()); await envia();
  ok(lista() === 'https://push.example/4', 'navegador perdeu o endereço: recupera logo: ' + lista());
  falha = true; await passa(); await envia();
  ok(await p.evaluate(() => JSON.parse(localStorage.getItem('fp-push-r')).erro === 1), 'uma avaria fica assinalada');
  falha = false; await envia();
  ok(await p.evaluate(() => !JSON.parse(localStorage.getItem('fp-push-r')).erro) && subs.size === 1, 'e resolve-se na vez seguinte');
  await p.click('[data-act=push]'); await p.waitForFunction(() => !document.querySelector('.push-box .switch.on'));
  subs.clear(); await envia();
  ok(!subs.size, 'desligado não volta a registar-se');
  await b.close();
  if (mal) process.exit(1);
})().catch((e) => { console.error(e); process.exit(1); });
