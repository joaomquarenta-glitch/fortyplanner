const { chromium } = require('/opt/node-tools/node_modules/playwright');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const errs = [];
  for (const [w, theme] of [[1400, 'vidro-claro'], [412, 'nexus']]) {
    const ctx = await b.newContext({ viewport: { width: w, height: 1000 } });
    const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message)); p.on('dialog', (d) => d.accept());
    await p.addInitScript((t) => { localStorage.setItem('fp-theme', t); sessionStorage.clear(); }, theme);
    await p.goto('http://localhost:8765/#/casa'); await p.waitForSelector('.cs-rot');
    await p.click('[data-rot^="diaria|"] >> nth=0'); await p.click('[data-rot^="diaria|"] >> nth=1'); await p.click('[data-rot^="semanal|"] >> nth=0'); await p.waitForTimeout(300);
    console.log(w, 'rot ok:', await p.$$eval('.cs-rot li.ok', (x) => x.length));
    await p.click('[data-a=editrot]'); await p.click('[data-rotadd=mensal]'); await p.keyboard.type('Limpar o terraço'); await p.waitForTimeout(700); await p.click('[data-a=editrot]');
    console.log(w, 'mensal:', await p.$$eval('[data-rot^="mensal|"]', (x) => x.length), (await p.textContent('.cs-rots')).includes('Limpar o terraço'));
    await p.screenshot({ path: `/tmp/cs-r-${w}.jpg`, type: 'jpeg', quality: 75, fullPage: true });
    await p.click('[data-tab=semana]'); await p.fill('[data-plano="0|almoco"]', 'Salada de grão'); await p.fill('[data-plano="0|treino"]', 'Ginásio: pernas'); await p.fill('[data-plano="2|jantar"]', 'Bacalhau à Brás'); await p.waitForTimeout(800);
    await p.click('[data-sem="1"]'); await p.click('[data-a=copiasem]'); await p.waitForTimeout(300);
    console.log(w, 'copiado:', await p.inputValue('[data-plano="2|jantar"]'));
    await p.click('[data-sem="0"]'); await p.screenshot({ path: `/tmp/cs-s-${w}.jpg`, type: 'jpeg', quality: 75, fullPage: true });
    await p.click('[data-tab=compras]'); for (const [t, c] of [['Leite', 'Frescos'], ['Arroz', 'Mercearia'], ['Detergente', 'Limpeza']]) { await p.fill('#cs-comp-add [name=t]', t); await p.selectOption('#cs-comp-add [name=cat]', c); await p.press('#cs-comp-add [name=t]', 'Enter'); await p.waitForTimeout(200); }
    await p.click('[data-comp] >> nth=0'); await p.waitForTimeout(200);
    console.log(w, 'compras:', await p.$$eval('.cs-comp li', (x) => x.length), 'ok', await p.$$eval('.cs-comp li.ok', (x) => x.length));
    await p.screenshot({ path: `/tmp/cs-c-${w}.jpg`, type: 'jpeg', quality: 75, fullPage: true });
    await p.click('[data-tab=projetos]'); await p.click('[data-a=novoproj]'); await p.fill('.cs-dialog [name=titulo]', 'Pintar o quarto');
    await p.setInputFiles('.cs-dialog [data-foto=antes]', '/tmp/v1.jpg'); await p.waitForTimeout(500);
    for (const s of ['Comprar tinta', 'Tapar o chão', 'Pintar']) { await p.fill('.cs-dialog [data-pnovo]', s); await p.press('.cs-dialog [data-pnovo]', 'Enter'); }
    await p.check('.cs-dialog [data-pok="0"]'); await p.fill('.cs-dialog [name=orcamento]', '120');
    await p.click('.cs-dialog [type=submit]'); await p.waitForTimeout(400);
    console.log(w, 'proj:', (await p.textContent('.cs-proj')).replace(/\s+/g, ' '));
    await p.screenshot({ path: `/tmp/cs-p-${w}.jpg`, type: 'jpeg', quality: 75, fullPage: true });
    await ctx.close();
  }
  console.log('ERRS', errs); await b.close();
})();
