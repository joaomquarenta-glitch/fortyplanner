const { chromium } = require('/opt/node-tools/node_modules/playwright');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const errs = [];
  for (const [w, h, name] of [[1440, 900, 'pc'], [412, 915, 'mob']]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h } });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errs.push(name + ': ' + e.message));
    await p.goto('http://localhost:8765/#/personalizar'); await p.waitForSelector('.ps');
    await p.screenshot({ path: `/tmp/ps-${name}-0.jpg`, type: 'jpeg', quality: 70, fullPage: true });
    await p.click('[data-paleta=por-do-sol]'); await p.click('[data-letra=fraunces]'); await p.waitForTimeout(500);
    console.log(name, 'theme', await p.evaluate(() => document.documentElement.dataset.theme), 'accent', await p.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--accent')));
    await p.click('[data-modo=escuro]'); await p.waitForTimeout(500);
    console.log(name, 'dark theme', await p.evaluate(() => document.documentElement.dataset.theme));
    await p.screenshot({ path: `/tmp/ps-${name}-1.jpg`, type: 'jpeg', quality: 70, fullPage: true });
    await p.click('[data-estilo=atelier]'); await p.click('[data-modo=claro]'); await p.click('[data-paleta=menta]'); await p.waitForTimeout(300);
    await p.reload(); await p.waitForSelector('.ps'); await p.waitForTimeout(300);
    console.log(name, 'after reload', await p.evaluate(() => [document.documentElement.dataset.theme, localStorage.getItem('fp-aspeto')]));
    await p.click('[data-estilo=nexus]'); await p.waitForTimeout(200);
    console.log(name, 'nexus modo disabled', await p.$$eval('[data-modo]', (n) => n.map((x) => x.disabled)));
    await p.goto('http://localhost:8765/#/inicio'); await p.waitForTimeout(800);
    await p.screenshot({ path: `/tmp/ps-${name}-inicio.jpg`, type: 'jpeg', quality: 70 });
    // select do tema
    if (name === 'pc') { await p.click('#tp-tudo'); await p.selectOption('#theme-side', 'prata-claro'); await p.waitForTimeout(200); console.log('select->', await p.evaluate(() => [document.documentElement.dataset.theme, JSON.parse(localStorage.getItem('fp-aspeto')).estilo])); }
    await p.click('[data-reset]').catch(() => {});
    await ctx.close();
  }
  await b.close(); console.log('ERRORS', errs.length ? errs.join('\n') : 'none');
})();
