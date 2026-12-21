const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const errs = [];
  for (const [name, vp] of [['pc', { width: 1440, height: 900 }], ['mob', { width: 412, height: 915 }]]) {
    const p = await b.newPage({ viewport: vp });
    p.on('pageerror', (e) => errs.push(name + ' ' + e.message));
    p.on('console', (m) => m.type() === 'error' && errs.push(name + ' console ' + m.text()));
    await p.goto('http://localhost:8765/#/trabalho'); await p.waitForSelector('#foco-dial');
    console.log(name, 'time', await p.textContent('#foco-time'), await p.textContent('#foco-hoje'));
    await p.click('[data-foco-preset="foco:45"]');
    console.log(name, '45 ->', await p.textContent('#foco-time'));
    // drag on dial to ~10 minutes (60 deg)
    const box = await p.locator('#foco-dial svg').boundingBox();
    const cx = box.x + box.width / 2, cy = box.y + box.height / 2, r = box.width * 0.35;
    await p.mouse.move(cx + r * Math.sin(Math.PI / 3), cy - r * Math.cos(Math.PI / 3)); await p.mouse.down(); await p.mouse.up();
    console.log(name, 'drag ->', await p.textContent('#foco-time'));
    // set 1 minute session, fast-forward by editing end
    await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('fp-foco')); s.total = 60; s.left = 60; localStorage.setItem('fp-foco', JSON.stringify(s)); });
    await p.fill('#foco-task', 'Relatório');
    await p.click('#foco-toggle');
    console.log(name, 'toggle text', await p.textContent('#foco-toggle'));
    await p.screenshot({ path: `/tmp/foco-${name}.jpg`, quality: 70, fullPage: false });
    await p.evaluate(() => { location.hash = '#/inicio'; });
    await p.waitForTimeout(1300);
    console.log(name, 'pill', await p.locator('.foco-pill').isVisible(), await p.textContent('.foco-pill'));
    await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('fp-foco')); s.end = Date.now() - 10; localStorage.setItem('fp-foco', JSON.stringify(s)); });
    await p.waitForTimeout(1600);
    console.log(name, 'toast', await p.textContent('.foco-toast'), 'state', await p.evaluate(() => localStorage.getItem('fp-foco')));
    await p.evaluate(() => { location.hash = '#/trabalho'; }); await p.waitForSelector('#foco-dial'); await p.waitForTimeout(500);
    console.log(name, 'after', await p.textContent('#foco-hoje'), await p.textContent('#foco-mode'));
    if (name === 'pc') { await p.locator('#wk-foco').screenshot({ path: '/tmp/foco-card.jpg', quality: 80 }); }
    await p.close();
  }
  console.log('ERRORS', errs.length ? errs.join('\n') : 'none');
  await b.close();
})();
