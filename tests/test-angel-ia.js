const { chromium } = require('/opt/node-tools/node_modules/playwright');
const user = { id: '11111111-2222-3333-4444-555555555555', email: 't@e.pt' };
let modo = 'ok'; const bodies = [];
async function mock(route) {
  const req = route.request(); const p = new URL(req.url()).pathname;
  const json = (b, s = 200) => route.fulfill({ status: s, contentType: 'application/json', body: JSON.stringify(b) });
  if (p === '/auth/v1/token') return json({ access_token: 'tok', refresh_token: 'r', expires_in: 3600, user });
  if (p === '/rest/v1/planner_items') return req.method() === 'POST' ? route.fulfill({ status: 201 }) : json([]);
  if (p.startsWith('/storage') || p.startsWith('/rest')) return json([]);
  if (p === '/functions/v1/planner-angel') {
    bodies.push(req.postDataJSON());
    if (modo === 'semchave') return json({ erro: 'sem-chave' }, 503);
    if (modo === 'chave') return json({ erro: 'chave-invalida' }, 424);
    if (modo === 'limite') return json({ erro: 'limite' }, 429);
    return json({ texto: 'A capital da Austrália é Camberra.', modelo: 'nvidia/x' });
  }
  return json({ msg: 'x' }, 404);
}
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const ctx = await b.newContext({ viewport: { width: 1300, height: 900 } });
  await ctx.route('https://wciykayydkunczegjenz.supabase.co/**', mock);
  await ctx.route('https://api.open-meteo.com/**', (r) => r.fulfill({ contentType: 'application/json', body: '{}' }));
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('http://localhost:8765/#/inicio'); await p.waitForSelector('.voz-btn');
  const ask = (q) => p.evaluate(async (q) => (await import('./js/voz.js')).responder(q), q);
  console.log('sem sessão:', (await ask('qual é a capital da Austrália')).text);
  if (!await p.isVisible('#settings-side')) await p.click('#tp-tudo'); await p.click('#settings-side .sync-btn'); await p.fill('#sync-form [name=email]', 't@e.pt'); await p.fill('#sync-form [name=password]', 'palavra-forte-1'); await p.click('#sync-form [type=submit]');
  await p.waitForTimeout(2500); await p.click('[data-act=fechar]');
  console.log('ok:', JSON.stringify(await ask('qual é a capital da Austrália')));
  console.log('2ª (hist):', (await ask('e da Nova Zelândia?')).text, 'hist len', bodies.at(-1).hist.length, bodies.at(-1).hoje);
  console.log('comando local continua:', (await ask('que horas são')).text, 'calls', bodies.length);
  modo = 'semchave'; console.log('503:', (await ask('conta uma anedota')).text);
  modo = 'chave'; console.log('424:', (await ask('conta uma anedota')).text);
  modo = 'limite'; console.log('429:', (await ask('conta uma anedota')).text);
  await p.evaluate(() => localStorage.setItem('fp-voz-ia', '0')); modo = 'ok';
  const n = bodies.length; console.log('desligado:', (await ask('conta uma anedota')).text, 'nova chamada?', bodies.length > n);
  await p.click('.voz-btn'); await p.waitForTimeout(400);
  console.log('toggle existe:', await p.$eval('#voz-ia', (e) => e.checked));
  console.log('ERRORS', errs.length ? errs : 'none'); await b.close();
})();
