const { chromium } = require('/opt/node-tools/node_modules/playwright');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const errs = [];
  for (const [w, theme] of [[1400, 'vidro-claro'], [412, 'nexus']]) {
    const ctx = await b.newContext({ viewport: { width: w, height: 1000 } });
    const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message));
    p.on('dialog', (d) => d.accept());
    await p.addInitScript((t) => localStorage.setItem('fp-theme', t), theme);
    await p.goto('http://localhost:8765/#/sonhos'); await p.waitForSelector('.sn-vazio');
    for (const i of [0, 2, 3, 9]) await p.click(`[data-ideia="${i}"]`), await p.waitForTimeout(250);
    await p.fill('#sn-frase', 'calma, forte, livre.'); await p.waitForTimeout(700);
    // novo com foto
    await p.click('#sn-new');
    await p.setInputFiles('.sn-dialog input[type=file]', '/tmp/v1.jpg'); await p.waitForTimeout(500);
    await p.fill('.sn-dialog [name=titulo]', 'Casa com vista para o Tejo'); await p.selectOption('.sn-dialog [name=cat]', 'casa'); await p.fill('.sn-dialog [name=ate]', '2028-06');
    await p.click('.sn-dialog [type=submit]'); await p.waitForTimeout(500);
    console.log(w, 'pols:', await p.$$eval('.sn-pol:not(.sn-novo)', (x) => x.length), 'foto:', await p.$$eval('.sn-foto[style*=background-image]', (x) => x.length));
    await p.screenshot({ path: `/tmp/sn-q-${w}.jpg`, type: 'jpeg', quality: 75, fullPage: true });
    await p.click('[data-tab=lista]'); await p.waitForSelector('.sn-lista');
    await p.click('[data-tick] >> nth=0'); await p.waitForTimeout(400);
    console.log(w, 'feitos:', await p.$$eval('li.feito', (x) => x.length), (await p.textContent('.sn-nums')).replace(/\s+/g, ' '));
    await p.screenshot({ path: `/tmp/sn-l-${w}.jpg`, type: 'jpeg', quality: 75, fullPage: true });
    await p.reload(); await p.waitForSelector('.sn-frase'); console.log(w, 'frase:', await p.inputValue('#sn-frase'));
    await ctx.close();
  }
  console.log('ERRS', errs); await b.close();
})();
