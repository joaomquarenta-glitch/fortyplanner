const { chromium } = require('/opt/node-tools/node_modules/playwright');
const user = { id: '11111111-2222-3333-4444-555555555555', email: 'teste@exemplo.pt' };
const subs = new Map(); let queue = []; const log = [];
async function mock(route) {
  const req = route.request(); const u = new URL(req.url()); const p = u.pathname; const m = req.method();
  const json = (b, s = 200) => route.fulfill({ status: s, contentType: 'application/json', body: JSON.stringify(b) });
  if (p === '/auth/v1/token') return json({ access_token: 'tok', refresh_token: 'ref', expires_in: 3600, user });
  if (p === '/rest/v1/planner_items') return m === 'POST' ? route.fulfill({ status: 201 }) : json([]);
  if (p === '/rest/v1/planner_push_subs') {
    log.push(m + ' subs ' + u.search);
    if (m === 'POST') { const b = req.postDataJSON(); subs.set(b.endpoint, b); return route.fulfill({ status: 201 }); }
    if (m === 'DELETE') { subs.delete(decodeURIComponent(u.searchParams.get('endpoint').slice(3))); return route.fulfill({ status: 204 }); }
  }
  if (p === '/rest/v1/planner_push_queue') {
    log.push(m + ' queue ' + decodeURIComponent(u.search));
    if (m === 'DELETE') { queue = []; return route.fulfill({ status: 204 }); }
    if (m === 'POST') { queue.push(...req.postDataJSON()); return route.fulfill({ status: 201 }); }
  }
  return json({ msg: 'mock: ' + p }, 404);
}
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const ctx = await b.newContext({ viewport: { width: 1300, height: 860 } });
  await ctx.grantPermissions(['notifications'], { origin: 'http://localhost:8765' });
  await ctx.route('https://wciykayydkunczegjenz.supabase.co/**', mock);
  await ctx.addInitScript(() => {
    if (window.PushManager) {
      let sub = null;
      const fake = () => ({ endpoint: 'https://push.example/abc', options: {}, toJSON: () => ({ endpoint: 'https://push.example/abc', keys: { p256dh: 'P', auth: 'A' } }), unsubscribe: async () => { sub = null; return true; } });
      PushManager.prototype.subscribe = async function () { sub = fake(); return sub; };
      PushManager.prototype.getSubscription = async function () { return sub; };
    }
  });
  const p = await ctx.newPage();
  const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('dialog', (d) => d.accept());
  await p.goto('http://localhost:8765/'); await p.waitForSelector('.in-hero');
  const today = await p.evaluate(async () => {
    const { db } = await import('./js/db.js');
    const k = (n, ) => { const d = new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
    const d2 = new Date(); d2.setDate(d2.getDate() + 2);
    await db.set('settings', 'evento:e1', { id: 'e1', title: 'Dentista', date: k(1), start: '15:00', end: '16:00', remind: 60, repeat: 'none', color: '#3d8bff' });
    await db.set('settings', 'evento:e2', { id: 'e2', title: 'Ginásio', date: k(0), start: '07:00', remind: 0, repeat: 'daily' });
    await db.set('dinheiro', 'fixa:f1', { id: 'f1', name: 'Renda', amount: 700, cat: 'casa', day: d2.getDate(), every: 'mensal', active: true });
    await db.set('familia', 'c1', { id: 'c1', name: 'Mãe', bDay: d2.getDate(), bMonth: d2.getMonth() + 1, bYear: 1960, notify: '1' });
    await db.set('saude', 'consulta:s1', { id: 's1', type: 'consulta', specialty: 'Cardiologia', date: k(3), time: '10:30', notify: '1' });
    await db.set('saude', 'med:m1', { id: 'm1', type: 'med', name: 'Vitamina D', times: ['08:00', '21:00'] });
    await db.set('instagram', 'p1', { id: 'p1', date: k(1), time: '19:30', kind: 'Reel', status: 'Agendado', caption: 'Bastidores do novo projeto, com muita luz de Lisboa' });
    return k(0);
  });
  // entrar na sincronização
  if (!await p.isVisible('#settings-side')) await p.click('#tp-tudo'); await p.click('#settings-side .sync-btn');
  await p.fill('#sync-form [name=email]', 'teste@exemplo.pt'); await p.fill('#sync-form [name=password]', 'palavra-forte-1'); await p.click('#sync-form [type=submit]');
  await p.waitForSelector('.push-box', { timeout: 15000 });
  console.log('box:', (await p.textContent('.push-box')).replace(/\s+/g, ' ').slice(0, 220));
  await p.click('[data-act=push]');
  await p.waitForFunction(() => document.querySelector('.switch.on') && !document.querySelector('.switch:disabled'), null, { timeout: 15000 });
  console.log('after on:', (await p.textContent('.push-box')).replace(/\s+/g, ' ').slice(0, 260));
  await p.screenshot({ path: '/tmp/push-on.jpg', type: 'jpeg', quality: 75 });
  console.log('subs', [...subs.keys()], 'queue', queue.length, 'log', log);
  console.log('leak?', queue.some((r) => /Dentista|Renda|Mãe|Vitamina|Cardio/.test(r.payload)), 'tags', queue.map((r) => r.tag.replace(/-\d{4}-\d\d-\d\d.*/, '')).join(','));
  // decifrar tudo como o telemóvel faria
  const dec = await p.evaluate(async (q) => {
    const key = await new Promise((res) => { const r = indexedDB.open('fortyplanner-sync'); r.onsuccess = () => { const g = r.result.transaction('kv').objectStore('kv').get('cryptoKey'); g.onsuccess = () => res(g.result); }; });
    const out = [];
    for (const row of q) { const by = Uint8Array.from(atob(row.payload), (c) => c.charCodeAt(0)); const pl = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: by.subarray(0, 12) }, key, by.subarray(12)); out.push(row.fire_at.slice(0, 16) + ' ' + new TextDecoder().decode(pl)); }
    return out;
  }, queue.filter((r) => !r.tag.startsWith('fp-ev-e2') && !r.tag.startsWith('fp-md')).concat(queue.filter((r) => r.tag.startsWith('fp-md')).slice(0, 1), queue.filter((r) => r.tag.startsWith('fp-ev-e2')).slice(0, 1)));
  dec.forEach((x) => console.log('  ', x));
  // reagendar sem mudanças: não reenvia
  const n0 = log.length;
  console.log('no-change resend:', await p.evaluate(async () => (await import('./js/push.js')).schedulePush(false, 0)), log.length - n0);
  // mudar um evento: reenvia
  await p.evaluate(async () => { const { db } = await import('./js/db.js'); const e = await db.get('settings', 'evento:e1'); e.title = 'Dentista (mudou)'; await db.set('settings', 'evento:e1', e); });
  console.log('changed resend:', await p.evaluate(async () => (await import('./js/push.js')).schedulePush(false, 0)));
  // entregar um push real ao service worker
  const cdp = await ctx.newCDPSession(p);
  await cdp.send('ServiceWorker.enable');
  const regs = await new Promise((res) => { cdp.on('ServiceWorker.workerRegistrationUpdated', (e) => { if (e.registrations.length) res(e.registrations); }); setTimeout(() => res([]), 3000); });
  const ev = queue.find((r) => r.tag.startsWith('fp-ev-e1'));
  if (regs.length) {
    await cdp.send('ServiceWorker.deliverPushMessage', { origin: 'http://localhost:8765', registrationId: regs[0].registrationId, data: JSON.stringify({ c: ev.payload, tag: ev.tag }) });
    await cdp.send('ServiceWorker.deliverPushMessage', { origin: 'http://localhost:8765', registrationId: regs[0].registrationId, data: JSON.stringify({ c: 'lixo', tag: 'x' }) });
    await p.waitForTimeout(1500);
    console.log('notifications:', JSON.stringify(await p.evaluate(async () => (await (await navigator.serviceWorker.ready).getNotifications()).map((n) => [n.title, n.body, n.tag, n.data]))));
  } else console.log('no SW registration found');
  // desligar
  await p.click('[data-act=push]'); await p.waitForTimeout(1200);
  console.log('after off:', (await p.textContent('.push-state')), 'subs', subs.size);
  // editor de eventos: texto da dica
  console.log('errors:', errs);
  await b.close();
})();
