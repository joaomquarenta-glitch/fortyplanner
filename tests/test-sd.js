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
    await p.goto('http://localhost:8765/#/saude');
    await p.waitForSelector('.keypad');
    console.log(name, 'lock:', await p.textContent('#lock-title'));
    for (const k of '123456') await p.click(`[data-k="${k}"]`);
    await p.waitForTimeout(300);
    for (const k of '123456') await p.click(`[data-k="${k}"]`);
    await p.waitForSelector('.sd-kpis');
    // medicamento
    await p.click('.sd-panel [data-new="med"]');
    await p.fill('#sd-form [name=name]', 'Ben-u-ron'); await p.fill('#sd-form [name=dose]', '1 comprimido 500 mg');
    await p.click('#sd-add-time'); await p.locator('#sd-form [name=t]').nth(0).fill('07:00'); await p.locator('#sd-form [name=t]').nth(1).fill('23:30');
    await p.click('#sd-form button[type=submit]'); await p.waitForTimeout(250);
    // consulta
    await p.click('.sd-panel [data-new="consulta"]');
    await p.fill('#sd-form [name=date]', '2026-12-18'); await p.fill('#sd-form [name=time]', '09:30');
    await p.fill('#sd-form [name=specialty]', 'Cardiologia'); await p.fill('#sd-form [name=doctor]', 'Dra. Ana Lopes'); await p.fill('#sd-form [name=place]', 'Hospital de Santa Maria');
    await p.click('#sd-form button[type=submit]'); await p.waitForTimeout(250);
    await p.click('.sd-panel [data-new="consulta"]');
    await p.fill('#sd-form [name=date]', '2026-11-02'); await p.fill('#sd-form [name=specialty]', 'Ortopedia');
    await p.click('#sd-form button[type=submit]'); await p.waitForTimeout(250);
    // relatórios
    await p.click('.sd-panel [data-new="doc"]'); await p.click('.sj [data-a=mao]'); // o botão abre a janela de vários; aqui testa-se a ficha à mão
    await p.selectOption('#sd-form [name=kind]', 'Operação'); await p.fill('#sd-form [name=date]', '2024-05-10');
    await p.fill('#sd-form [name=title]', 'Cirurgia ao menisco'); await p.fill('#sd-form [name=place]', 'CUF Descobertas');
    await p.setInputFiles('#sd-file', ['/tmp/relatorio.pdf', '/tmp/face.jpg']); await p.waitForTimeout(300);
    await p.screenshot({ path: `/tmp/sd-dlg-${name}.jpg`, type: 'jpeg', quality: 70 });
    await p.click('#sd-form button[type=submit]'); await p.waitForTimeout(250);
    await p.click('.sd-panel [data-new="doc"]'); await p.click('.sj [data-a=mao]'); // o botão abre a janela de vários; aqui testa-se a ficha à mão
    await p.selectOption('#sd-form [name=kind]', 'Análises'); await p.fill('#sd-form [name=date]', '2026-11-20'); await p.fill('#sd-form [name=title]', 'Análises ao sangue');
    await p.click('#sd-form button[type=submit]'); await p.waitForTimeout(250);
    // toma
    await p.locator('.sd-dose input').first().check(); await p.waitForTimeout(200);
    console.log(name, 'kpis', (await p.textContent('.sd-kpis')).replace(/\s+/g, ' ').trim());
    await p.screenshot({ path: `/tmp/sd-resumo-${name}.jpg`, type: 'jpeg', quality: 70, fullPage: true });
    await p.click('[data-tab=docs]'); await p.waitForTimeout(150);
    await p.click('[data-filter="Operação"]'); console.log(name, 'filtro', await p.$$eval('.sd-doc b', (n) => n.map((x) => x.textContent)));
    await p.click('[data-filter="Todos"]'); await p.fill('#sd-q', 'sang'); console.log(name, 'pesquisa', await p.$$eval('.sd-doc b', (n) => n.map((x) => x.textContent)));
    await p.fill('#sd-q', '');
    await p.screenshot({ path: `/tmp/sd-docs-${name}.jpg`, type: 'jpeg', quality: 70, fullPage: true });
    await p.click('[data-tab=consultas]'); await p.waitForTimeout(150);
    await p.click('.sd-cons >> nth=0');
    const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#sd-ics')]);
    if (!mobile) console.log(require('fs').readFileSync(await dl.path(), 'utf8'));
    await p.click('#sd-cancel');
    await p.click('[data-tab=meds]'); await p.waitForTimeout(150);
    await p.screenshot({ path: `/tmp/sd-meds-${name}.jpg`, type: 'jpeg', quality: 70, fullPage: true });
    await p.click('.sd-med');
    const [dl2] = await Promise.all([p.waitForEvent('download'), p.click('#sd-ics')]);
    if (!mobile) console.log(require('fs').readFileSync(await dl2.path(), 'utf8'));
    await p.click('#sd-cancel');
    // reload: locked again? (same session -> module state resets on reload)
    await p.reload(); await p.waitForSelector('.keypad');
    for (const k of '123456') await p.click(`[data-k="${k}"]`);
    await p.waitForSelector('.sd-kpis');
    console.log(name, 'after reload', (await p.textContent('.sd-kpis')).replace(/\s+/g, ' ').trim().slice(0, 120));
    await p.click('[data-tab=docs]'); await p.waitForTimeout(200); await p.click('.sd-doc >> nth=1'); await p.waitForTimeout(200); console.log(name, await p.inputValue('#sd-form [name=title]'), 'files', await p.$$eval('.sd-file b', (n) => n.map((x) => x.textContent)));
    await p.click('#sd-cancel');
    // diario uses same pin
    await p.goto('http://localhost:8765/#/diario'); await p.waitForTimeout(400);
    const pede = !!(await p.$('.keypad')) && !(await p.$('.book')); console.log(name, 'o Diário pede o código ao vir da Saúde:', pede); if (!pede) process.exitCode = 1;
    // backup includes blobs
    const bk = await p.evaluate(async () => { const m = await import('./js/db.js'); const d = await m.backup(); return JSON.stringify(d.stores.saude).length; });
    console.log(name, 'backup saude chars', bk);
    if (mobile) { await p.click('#tab-more'); await p.waitForTimeout(250); await p.screenshot({ path: `/tmp/sd-more-${name}.jpg`, type: 'jpeg', quality: 70 }); }
    await ctx.close();
  }
  await run(1440, 900, 'pc', 'vidro-claro', false);
  await run(412, 915, 'mob', 'atelier-escuro', true);
  await b.close();
  console.log('ERRORS', errs.length ? errs.join('\n') : 'none');
})();
