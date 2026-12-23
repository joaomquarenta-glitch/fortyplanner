const { chromium } = require('/opt/node-tools/node_modules/playwright');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const errs = [];
  for (const [w, h, name] of [[1440, 1000, 'pc'], [412, 900, 'mob']]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: name === 'pc' ? 1 : 2 });
    await ctx.route(/open-meteo|googleapis|gstatic|supabase/, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }));
    await ctx.addInitScript(() => { if (!localStorage.getItem('fp-aspeto')) localStorage.setItem('fp-aspeto', JSON.stringify({ estilo: 'brasa', modo: 'escuro', paleta: null, letra: 'estilo', cantos: 'estilo' })); });
    const p = await ctx.newPage(); await p.addInitScript(() => { if (!localStorage.getItem('fp-inicio-layout')) localStorage.setItem('fp-inicio-layout', '{\"dobra\":[]}'); }); /* todos os cartões abertos também no telemóvel */
    p.on('pageerror', (e) => errs.push(name + ': ' + e.message)); p.on('dialog', (d) => d.accept());
    await p.goto('http://localhost:8765/'); await p.waitForSelector('.dia-agua, .cx-agua');
    console.log(name, 'theme', await p.evaluate(() => document.documentElement.dataset.theme));
    for (let i = 0; i < 3; i++) await p.click('[data-corpo=agua][data-d="1"]');
    for (let i = 0; i < 15; i++) await p.click('[data-corpo=sono][data-d="0.5"]');
    await p.click('[data-corpo=mov][data-d="15"]'); await p.click('[data-corpo=mov][data-d="5"]'); await p.click('[data-corpo=mov][data-d="5"]'); await p.click('[data-a=mov-undo]');
    await p.click('[data-roda=eu]'); await p.waitForSelector('.in-roda-eu');
    await p.$eval('[data-rodaeu=dinheiro]', (el) => { el.value = 2; el.dispatchEvent(new Event('input', { bubbles: true })); });
    await p.waitForTimeout(700);
    console.log(name, 'vals', ...(name === 'pc' ? [await p.$$eval('.cx-agua .cx-p, .cx-sono .cx-p, .cx-mov .cx-p', (n) => n.map((x) => x.textContent)), await p.textContent('.cx-mov svg')] : [await p.$$eval('.dia-big', (n) => n.map((x) => x.textContent)), await p.textContent('.dia-ring b')]), await p.textContent('.in-roda-low'));
    console.log(name, 'overflow', await p.evaluate(() => document.documentElement.scrollWidth));
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.screenshot({ path: `/tmp/dia-${name}.jpg`, type: 'jpeg', quality: 82, fullPage: true });
    await ctx.close();
  }
  console.log('ERRORS', errs.length ? errs : 'none');
  await b.close();
})();
