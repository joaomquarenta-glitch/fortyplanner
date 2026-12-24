const { chromium } = require('/opt/node-tools/node_modules/playwright');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const errs = [];
  async function run(w, h, name, theme, mobile) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, acceptDownloads: true });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errs.push(name + ': ' + e.message));
    p.on('console', (m) => { if (m.type() === 'error') errs.push(name + ' console: ' + m.text()); });
    p.on('dialog', (d) => d.accept());
    await p.addInitScript((t) => localStorage.setItem('fp-theme', t), theme);
    await p.goto('http://localhost:8765/#/familia');
    await p.waitForSelector('.fam-rows', { state: 'attached' });
    const add = async (name, rel, phone, d, m, y, notify, photo) => {
      await p.click('#fam-new');
      await p.fill('#fam-form [name=name]', name); await p.fill('#fam-form [name=relation]', rel);
      await p.fill('#fam-form [name=phone]', phone);
      await p.selectOption('#fam-form [name=bDay]', d); await p.selectOption('#fam-form [name=bMonth]', m);
      if (y) await p.fill('#fam-form [name=bYear]', y);
      await p.selectOption('#fam-form [name=notify]', notify);
      if (photo) { await p.setInputFiles('#fam-file', photo); await p.waitForTimeout(300); }
      if (name === 'Mãe') await p.screenshot({ path: `/tmp/${name}-dlg-${mobile ? 'm' : 'pc'}.jpg`.replace('Mãe', 'mae'), type: 'jpeg', quality: 70 });
      await p.click('#fam-form button[type=submit]'); await p.waitForTimeout(250);
      if (mobile && await p.isVisible('#fam-back')) await p.click('#fam-back');
    };
    await add('Mãe', 'Mãe', '912 345 678', '15', '12', '1958', '1', '/tmp/face.jpg');
    await add('Pai', 'Pai', '+351 936 111 222', '18', '12', '1955', '7');
    await add('Rita', 'Irmã', '00351 961234567', '29', '2', '', '0');
    const rows = await p.$$eval('.fam-row b', (n) => n.map((x) => x.textContent));
    console.log(name, 'rows', rows.join(','));
    console.log(name, 'alert', (await p.textContent('#fam-today')).replace(/\s+/g, ' ').trim());
    await p.click('.fam-row:has-text("Mãe")');
    await p.waitForTimeout(200);
    console.log(name, 'tel', await p.getAttribute('.fam-call', 'href'), 'wa', await p.getAttribute('.fam-wa', 'href'));
    await p.screenshot({ path: `/tmp/${name}-fam.jpg`, type: 'jpeg', quality: 70 });
    const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#fam-ics')]);
    const fs = require('fs'); const path = await dl.path();
    if (!mobile) console.log(fs.readFileSync(path, 'utf8'));
    await p.click('#fam-full'); await p.waitForTimeout(150);
    console.log(name, 'viewer visible', await p.isVisible('#fam-viewer'));
    await p.click('#fam-viewer-close');
    // Pai without photo
    if (mobile) { await p.click('#fam-back'); await p.waitForTimeout(100); }
    await p.click('.fam-row >> nth=1'); await p.waitForTimeout(150);
    await p.screenshot({ path: `/tmp/${name}-fam2.jpg`, type: 'jpeg', quality: 70 });
    console.log(name, 'wa2', await p.getAttribute('.fam-wa', 'href'));
    await p.reload(); await p.waitForSelector('.fam-row');
    console.log(name, 'after reload', await p.$$eval('.fam-row', (n) => n.length), 'dot', await p.$$eval('.has-dot', (n) => n.length));
    await p.click('[data-sort=nome]'); console.log(name, 'az', (await p.$$eval('.fam-row b', (n) => n.map((x) => x.textContent))).join(','));
    if (!mobile) {
      await p.click('.fam-row >> nth=2'); await p.waitForTimeout(100); console.log('rita wa', await p.getAttribute('.fam-wa', 'href'), (await p.textContent('.fam-tiles')).replace(/\s+/g, ' '));
    }
    await ctx.close();
  }
  await run(1440, 900, 'pc', 'vidro-claro', false);
  await run(412, 915, 'mob', 'nexus', true);
  await b.close();
  console.log('ERRORS', errs.length ? errs.join('\n') : 'none');
})();
