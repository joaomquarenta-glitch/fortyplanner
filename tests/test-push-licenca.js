// Avisos ligados mas sem licença, ou sem registo: a app diz porquê e resolve com um toque.
const { chromium } = require('/opt/node-tools/node_modules/playwright');
const FOTOS = process.env.FOTOS;
const user = { id: '11111111-2222-3333-4444-555555555555', email: 'teste@exemplo.pt' };
let mal = 0; const ok = (c, t, x = '') => { console.log((c ? 'ok   ' : 'FALHOU ') + t, x); if (!c) mal++; };
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  for (const [w, h] of [[360, 800], [412, 915], [1440, 900]]) {
    const T = w + ': ', subs = new Set();
    const mock = (route) => {
      const req = route.request(), u = new URL(req.url()), p = u.pathname, m = req.method();
      const json = (o, s = 200) => route.fulfill({ status: s, contentType: 'application/json', body: JSON.stringify(o) });
      if (p === '/auth/v1/token') return json({ access_token: 'tok', refresh_token: 'ref', expires_in: 3600, user });
      if (p === '/rest/v1/planner_push_subs') {
        const e = (u.searchParams.get('endpoint') || '').slice(3);
        if (m === 'GET') return json(subs.has(e) ? [{ endpoint: e }] : []);
        if (m === 'POST') { subs.add(req.postDataJSON().endpoint); return route.fulfill({ status: 201 }); }
      }
      if (m === 'POST') return route.fulfill({ status: 201 });
      if (m === 'DELETE') return route.fulfill({ status: 204 });
      return json([]);
    };
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: FOTOS ? 2 : 1, ...(w < 861 ? { userAgent: 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 Chrome/159.0.0.0 Mobile Safari/537.36' } : {}) });
    await ctx.route('https://**', (r) => r.fulfill({ contentType: 'application/json', body: '[]' }));
    await ctx.route('https://wciykayydkunczegjenz.supabase.co/**', mock);
    await ctx.addInitScript(() => {
      let n = 0, sub = null; window.licenca = 'granted'; window.resposta = 'granted'; window.recusa = false; window.pedidos = 0;
      Object.defineProperty(Notification, 'permission', { get: () => window.licenca });
      Notification.requestPermission = async () => { window.pedidos++; window.comToque = navigator.userActivation.isActive; if (window.licenca === 'default') window.licenca = window.resposta; return window.licenca; };
      PushManager.prototype.subscribe = async function () {
        if (window.recusa) throw new DOMException('Registration failed', 'AbortError');
        const e = 'https://push.example/' + (++n); sub = { endpoint: e, toJSON: () => ({ endpoint: e, keys: { p256dh: 'P', auth: 'A' } }), unsubscribe: async () => { sub = null; return true; } }; return sub;
      };
      PushManager.prototype.getSubscription = async function () { return window.licenca === 'granted' ? sub : null; };
      window.perdeSub = () => { sub = null; };
    });
    const p = await ctx.newPage(); await p.goto('http://localhost:8765/'); await p.waitForSelector('.voz-btn');
    const menu = async (q) => { if (w > 860) { if (!await p.isVisible('#settings-side')) await p.click('#tp-tudo'); await p.click('#settings-side ' + q); } else { await p.click('#tab-more'); await p.click('#settings-mobile ' + q); } };
    await menu('.sync-btn'); await p.fill('#sync-form [name=email]', user.email); await p.fill('#sync-form [name=password]', 'palavra-forte-1'); await p.click('#sync-form [type=submit]');
    await p.waitForSelector('.push-box', { timeout: 15000 }); await p.click('[data-act=push]');
    await p.waitForFunction(() => document.querySelector('.push-box .switch.on') && !document.querySelector('.push-box .switch:disabled'), null, { timeout: 15000 });
    ok(!await p.$('.push-liga'), T + 'a funcionar não mostra o botão'); await p.click('[data-act=fechar]');

    // 1. o telemóvel tirou a licença: barra com um só botão
    const vigia = () => p.evaluate(async () => { await (await import('./js/estado.js')).vigia(); });
    subs.clear(); await p.evaluate(() => { window.licenca = 'default'; window.perdeSub(); localStorage.setItem('fp-estado-aviso', JSON.stringify({ avisos: Date.now() })); });
    await vigia(); ok(/não chegam a este aparelho/.test(await p.innerText('.est-barra')) && await p.innerText('.est-barra .btn') === 'Ligar', T + 'a barra diz o que falha');
    const r = await p.evaluate(() => { const x = document.querySelector('.est-barra').getBoundingClientRect(); return x.left >= 0 && x.right <= innerWidth && x.height < 90; }); ok(r, T + 'a barra cabe');
    if (FOTOS) await p.screenshot({ path: `${FOTOS}/barra-${w}.png` });
    await p.click('.est-barra .btn'); await p.waitForSelector('.est-dialog[open] .sync-msg.ok');
    ok(subs.size === 1 && await p.evaluate(() => window.comToque), T + 'um toque pede a licença e regista', [...subs].join());
    ok(/^ok$/.test(await p.$eval('.est-dialog [data-est=avisos]', (e) => e.dataset.e)), T + 'o estado passa a bem');
    await p.click('.est-dialog [data-a=fecha]');

    // 2. bloqueadas: explica onde se liga, e ao voltar regista-se sozinha
    subs.clear(); await p.evaluate(() => { window.licenca = 'denied'; window.perdeSub(); });
    await menu('.estado-btn'); await p.waitForSelector('.est-dialog[open]'); await p.click('.est-dialog [data-est=avisos] .btn'); await p.waitForSelector('.est-dialog[open] .sync-msg.warn');
    const t = await p.innerText('.est-dialog .sync-msg'); ok(w < 861 ? /ícone do FortyPlanner/.test(t) : /definições do navegador/.test(t), T + 'diz onde se desbloqueia', t);
    const c = await p.evaluate(() => { const d = document.querySelector('.est-dialog'); return d.scrollWidth <= d.clientWidth && d.getBoundingClientRect().right <= innerWidth; }); ok(c, T + 'a janela cabe');
    if (FOTOS) await p.screenshot({ path: `${FOTOS}/bloqueadas-${w}.png` });
    await p.click('.est-dialog [data-a=fecha]');
    await p.evaluate(() => { window.licenca = 'granted'; document.dispatchEvent(new Event('visibilitychange')); });
    for (let i = 0; i < 80 && !subs.size; i++) await p.waitForTimeout(100);
    ok(subs.size === 1, T + 'de volta das definições, regista-se sozinha');

    // 3. o registo falha: diz o motivo e o botão da Sincronização resolve
    subs.clear(); await p.evaluate(async () => { window.recusa = true; window.perdeSub(); await (await import('./js/push.js')).schedulePush(false, 0); });
    await menu('.sync-btn'); await p.waitForSelector('.push-liga');
    ok(/AbortError/.test(await p.innerText('.push-state')), T + 'mostra o motivo', await p.innerText('.push-state'));
    if (FOTOS) { await p.$eval('.push-box:last-of-type', (e) => e.scrollIntoView({ block: 'center' })); await p.screenshot({ path: `${FOTOS}/sinc-${w}.png` }); }
    await p.evaluate(() => { window.recusa = false; }); await p.click('.push-liga'); await p.waitForSelector('.push-box .sync-msg.ok');
    ok(subs.size === 1 && !await p.$('.push-liga'), T + 'e volta a ligar');
    await ctx.close();
  }
  await b.close(); if (mal) process.exit(1);
})().catch((e) => { console.error(e); process.exit(1); });
