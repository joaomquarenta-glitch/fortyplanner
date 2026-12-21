const { chromium } = require('/opt/node-tools/node_modules/playwright');
const fs = require('fs');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const errs = [];
  async function run(w, h, name, theme) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, acceptDownloads: true });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errs.push(name + ': ' + e.message));
    p.on('console', (m) => { if (m.type() === 'error') errs.push(name + ' console: ' + m.text()); });
    p.on('dialog', (d) => d.accept());
    await p.addInitScript((t) => localStorage.setItem('fp-theme', t), theme);
    await p.goto('http://localhost:8765/#/trabalho');
    await p.waitForSelector('#wk-board .wk-col');
    const today = await p.evaluate(() => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); });
    const add = async (title, tag, prio, status, due) => {
      await p.click('#wk-add');
      await p.fill('#wk-form [name=title]', title); await p.fill('#wk-form [name=tag]', tag);
      await p.selectOption('#wk-form [name=priority]', prio); await p.selectOption('#wk-form [name=status]', status);
      if (due) await p.fill('#wk-form [name=due]', due);
      await p.click('#wk-form button[type=submit]'); await p.waitForTimeout(120);
    };
    await add('Ligar ao fornecedor', 'Email', 'Média', 'todo', '');
    await add('Enviar proposta revista', 'Cliente', 'Alta', 'todo', today);
    await add('Relatório do 4.º trimestre', 'Equipa', 'Alta', 'doing', '');
    await add('Reunião de arranque', 'Equipa', 'Média', 'done', '');
    await add('Arrumar pastas partilhadas', 'Interno', 'Baixa', 'todo', '');
    await add('Rever contrato', 'Cliente', 'Baixa', 'todo', '');
    await p.click('[data-energy="30"]'); await p.waitForTimeout(150);
    const txt1 = await p.textContent('.energy-txt');
    await p.screenshot({ path: `/tmp/${name}-wk.jpg`, type: 'jpeg', quality: 70, fullPage: true });
    await p.click('#wk-confirm'); await p.waitForTimeout(200);
    const txt2 = await p.textContent('.energy-txt');
    // move a card forward
    await p.click('.wk-col[data-col="todo"] [data-move]'); await p.waitForTimeout(150);
    const counts = await p.$$eval('.wk-col', (cs) => cs.map((c) => c.querySelectorAll('.wk-card').length));
    const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#wk-export')]);
    const path = `/tmp/${name}-trabalho.xlsx`; await dl.saveAs(path);
    await p.click('[data-period="semana"]'); await p.waitForTimeout(150);
    const lbl = await p.textContent('#wk-label');
    await p.reload(); await p.waitForSelector('.wk-card');
    const after = await p.$$eval('.wk-card', (c) => c.length);
    console.log(name, '|', txt1, '|', txt2, '| cols', counts, '| semana:', lbl, '| after reload', after, '| xlsx', fs.statSync(path).size);
    await ctx.close();
  }
  await run(1440, 900, 'pc', 'nexus');
  await run(412, 915, 'tel', 'vidro-claro');
  console.log('ERRORS', errs);
  await b.close();
})();
