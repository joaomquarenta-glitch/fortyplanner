const { chromium } = require('/opt/node-tools/node_modules/playwright');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const errs = [];
  async function run(w, h, name, theme) {
    const ctx = await b.newContext({ viewport: { width: w, height: h } });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errs.push(name + ': ' + e.message));
    p.on('console', (m) => m.type() === 'error' && errs.push(name + ' console: ' + m.text()));
    await p.addInitScript((t) => localStorage.setItem('fp-theme', t), theme);
    await p.goto('http://localhost:8765/#/instagram'); await p.waitForSelector('.ig');
    await p.evaluate(async () => {
      const { db } = await import('./js/db.js');
      const k = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
      const kinds = ['Reel', 'Carrossel', 'Foto'];
      for (let i = 0; i < 9; i++) await db.set('instagram', 'q' + i, { id: 'q' + i, date: k(4 - i * 2), time: '19:00', kind: kinds[i % 3], status: i < 2 ? 'Agendado' : 'Publicado', caption: 'Post ' + i + ' com uma legenda', pilar: i % 2 ? undefined : undefined });
    });
    await p.reload(); await p.waitForSelector('.ig');
    // Marca
    await p.click('[data-tab=marca]'); await p.waitForSelector('.ig-marca');
    await p.fill('[data-mk=nome]', '@jmquarenta');
    await p.fill('[data-mk=bio]', 'Lisboa, fotografia e livros.');
    console.log(name, 'bioc:', await p.textContent('[data-bioc]'));
    await p.selectOption('[data-desdias]', '30');
    const d0 = await p.evaluate(() => { const d = new Date(); d.setDate(d.getDate() - 5); return d.toISOString().slice(0, 10); });
    await p.fill('[data-desini]', d0);
    await p.waitForTimeout(800);
    await p.screenshot({ path: `/tmp/ig3-marca-${name}.jpg`, type: 'jpeg', quality: 70, fullPage: true });
    const pils = await p.$$eval('[data-pnome]', (xs) => xs.map((x) => x.value));
    console.log(name, 'pilares:', pils.join(', '));
    // Feed
    await p.click('[data-tab=feed]'); await p.waitForSelector('.ig-grid3');
    console.log(name, 'tiles:', await p.$$eval('.ig-g', (x) => x.length), 'des:', (await p.textContent('.ig-des-h')).replace(/\s+/g, ' '));
    await p.screenshot({ path: `/tmp/ig3-feed-${name}.jpg`, type: 'jpeg', quality: 70, fullPage: true });
    // editor pilar + CTA
    await p.click('.ig-g >> nth=0'); await p.waitForTimeout(400);
    const opts = await p.$$eval('select[name=pilar] option', (x) => x.map((o) => o.textContent));
    console.log(name, 'pilar opts:', opts.join('|'));
    await p.selectOption('select[name=pilar]', { index: 1 });
    await p.selectOption('#ig-ctapick', { index: 1 });
    console.log(name, 'caption:', JSON.stringify((await p.inputValue('[name=caption]')).slice(-60)));
    await p.click('#ig-form [type=submit], form [type=submit] >> visible=true').catch(() => {});
    await p.waitForTimeout(600);
    console.log(name, 'pilar saved:', await p.evaluate(async () => { const { db } = await import('./js/db.js'); return (await db.all('instagram')).filter(([k, v]) => v && v.pilar).length; }));
    // Banco
    await p.click('[data-tab=ideias]'); await p.click('[data-banco]'); await p.waitForSelector('.ig-banco[open]');
    console.log(name, 'banco items:', await p.$$eval('.ig-banco-l li', (x) => x.length));
    await p.screenshot({ path: `/tmp/ig3-banco-${name}.jpg`, type: 'jpeg', quality: 70 });
    await p.click('[data-badd] >> nth=0'); await p.waitForTimeout(400);
    await p.click('[data-bfechar]'); await p.waitForTimeout(500);
    console.log(name, 'ideias:', await p.evaluate(async () => { const { db } = await import('./js/db.js'); return (await db.all('instagram')).filter(([k]) => k.startsWith('ideia:')).length; }));
    // go to trabalho and back (cleanup)
    await p.goto('http://localhost:8765/#/trabalho'); await p.waitForTimeout(800);
    await ctx.close();
  }
  await run(1400, 900, 'pc', 'vidro-claro');
  await run(412, 900, 'mob', 'nexus');
  console.log('ERRS', errs);
  await b.close();
})();
