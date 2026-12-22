const { chromium } = require('/opt/node-tools/node_modules/playwright');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const errs = [];
  for (const [w, mins, theme] of [[1400, [40, 60], 'vidro-claro'], [1400, [120, 200], 'nexus'], [412, [], 'vidro-claro']]) {
    const ctx = await b.newContext({ viewport: { width: w, height: 1000 } });
    const p = await ctx.newPage(); await p.addInitScript(() => { if (!localStorage.getItem('fp-inicio-layout')) localStorage.setItem('fp-inicio-layout', '{\"dobra\":[]}'); }); /* todos os cartões abertos também no telemóvel */ p.on('pageerror', (e) => errs.push(e.message));
    await ctx.route('**/api.open-meteo.com/**', (r) => r.fulfill({ json: { current: { temperature_2m: 14, weather_code: 1 }, daily: { temperature_2m_max: [16], temperature_2m_min: [9] } } }));
    await p.addInitScript((t) => localStorage.setItem('fp-theme', t), theme);
    await p.goto('http://localhost:8765/#/inicio'); await p.waitForSelector('.dia-check');
    await p.evaluate(async (mins) => { const { db } = await import('./js/db.js'); const k = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return d.toISOString().slice(0, 10); }; for (let i = 0; i < mins.length; i++) await db.set('settings', 'foco:' + k(i), { min: mins[i], n: 2 }); await db.set('settings', 'foco:' + k(9), { min: 320, n: 8 }); }, mins);
    await p.reload(); await p.waitForSelector('.dia-check');
    // água
    await p.click('[data-corpo=agua][data-d="1"]'); await p.waitForTimeout(300);
    await p.fill('[data-grato]', 'o sol de inverno'); await p.click('.dia-top'); await p.waitForTimeout(300);
    console.log(w, mins, 'floresta:', await p.locator('.dia-arvore').count(), 'grato:', await p.evaluate(async () => { const { db } = await import('./js/db.js'); const d = new Date().toISOString().slice(0, 10); return (await db.get('settings', 'checkin:' + d))?.grato; }));
    const box = await p.$('.dia-agua'); await p.waitForTimeout(400);
    await (await p.$('.dia-grid')).evaluate((e) => e.parentElement.scrollIntoView()); await p.screenshot({ path: `/tmp/arv-${w}-${mins.length}.jpg`, type: 'jpeg', quality: 80, fullPage: true });
    await box.screenshot({ path: `/tmp/agua-${w}-${mins.length}.jpg`, type: 'jpeg', quality: 80 });
    await (await p.$('.dia-check')).screenshot({ path: `/tmp/ci-${w}-${mins.length}.jpg`, type: 'jpeg', quality: 80 });
    await ctx.close();
  }
  console.log('ERRS', errs); await b.close();
})();
