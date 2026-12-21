const { chromium } = require('/opt/node-tools/node_modules/playwright');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const errs = [];
  for (const [hora, w, theme, code] of [['2026-12-21T08:10', 1400, 'vidro-claro', 1], ['2026-12-21T13:00', 1400, 'vidro-claro', 1], ['2026-12-21T17:10', 1400, 'nexus', 3], ['2026-12-21T22:30', 1400, 'nexus', 1], ['2026-12-21T13:00', 412, 'vidro-claro', 61], ['2026-12-21T22:30', 412, 'brasa', 1]]) {
    const ctx = await b.newContext({ viewport: { width: w, height: 900 } });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errs.push(hora + ': ' + e.message));
    await p.clock.install({ time: new Date(hora) });
    await ctx.route('**/api.open-meteo.com/**', (r) => r.fulfill({ json: { current: { temperature_2m: 14, weather_code: code }, daily: { temperature_2m_max: [16], temperature_2m_min: [9] } } }));
    await p.addInitScript((t) => { localStorage.setItem('fp-theme', t); localStorage.removeItem('fp-tempo'); }, theme);
    await p.goto('http://localhost:8765/#/inicio'); await p.waitForSelector('#in-cena svg');
    await p.clock.runFor(1500);
    const f = await p.$eval('#in-cena', (e) => e.dataset.fase + ' ' + e.querySelector('svg').getAttribute('class'));
    console.log(hora, w, f);
    await p.screenshot({ path: `/tmp/pz-${hora.slice(11, 13)}-${w}-${code}.jpg`, type: 'jpeg', quality: 75, clip: { x: 0, y: 0, width: w, height: w > 500 ? 420 : 560 } });
    await ctx.close();
  }
  console.log('ERRS', errs); await b.close();
})();
