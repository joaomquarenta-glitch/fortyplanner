const { chromium } = require('/opt/node-tools/node_modules/playwright');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const errs = [];
  for (const [w, h, name, theme] of [[1440, 900, 'pc', 'atelier-claro'], [412, 915, 'mob', 'vidro-escuro']]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h } });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errs.push(name + ': ' + e.message));
    await p.addInitScript((t) => localStorage.setItem('fp-theme', t), theme);
    await p.goto('http://localhost:8765/#/calendario'); await p.waitForSelector('.cal-sheet');
    await p.evaluate(async () => {
      const { db } = await import('./js/db.js');
      const k = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
      await db.set('trabalho', 't1', { id: 't1', title: 'Enviar proposta', priority: 'Alta', status: 'todo', due: k(2) });
      await db.set('instagram', 'p1', { id: 'p1', date: k(0), time: '21:00', kind: 'Reel', status: 'Agendado' });
      await db.set('familia', 'f1', { id: 'f1', name: 'Pai', bDay: 18, bMonth: 12, bYear: 1950 });
      await db.set('saude', 'consulta:c1', { id: 'c1', date: k(1), time: '10:00' });
      await db.set('diario', k(0), { text: 'olá' });
    });
    await p.reload(); await p.waitForSelector('.cal-sheet'); await p.waitForTimeout(300);
    console.log(name, 'sheet:', (await p.textContent('.cal-sheet')).replace(/\s+/g, ' ').trim());
    console.log(name, 'hols dez:', (await p.textContent('.cal-hols')).replace(/\s+/g, ' ').trim());
    await p.click('#cal-ev-new'); await p.fill('.ev-dialog [name=title]', 'Comprar bolo-rei'); await p.click('.ev-dialog button[type=submit]'); await p.waitForTimeout(700);
    await p.click('[data-day$="-12-25"]'); await p.waitForTimeout(700);
    console.log(name, 'sheet 25:', (await p.textContent('.cal-sheet')).replace(/\s+/g, ' ').trim());
    await p.click('[data-day$="-12-18"]'); await p.waitForTimeout(700);
    console.log(name, 'agenda 18:', (await p.textContent('.cal-agenda')).replace(/\s+/g, ' ').trim());
    // next months: Feb 2027 Carnaval, Mar 2027 Páscoa
    for (let i = 0; i < 2; i++) { await p.click('[data-mnav="1"]'); await p.waitForTimeout(150); }
    console.log(name, 'fev 2027:', (await p.textContent('.cal-hols')).replace(/\s+/g, ' ').trim());
    await p.click('[data-mnav="1"]'); console.log(name, 'mar 2027:', (await p.textContent('.cal-hols')).replace(/\s+/g, ' ').trim());
    await p.click('#cal-carnaval'); await p.waitForTimeout(400);
    for (let i = 0; i < 1; i++) { await p.click('[data-mnav="-1"]'); await p.waitForTimeout(150); }
    console.log(name, 'fev sem carnaval:', (await p.$eval('#cal-month', (e) => e.textContent)).includes('Carnaval'));
    await p.click('#cal-today'); await p.waitForTimeout(700);
    await p.reload(); await p.waitForSelector('.cal-sheet'); await p.waitForTimeout(400);
    console.log(name, 'note persisted:', await p.$$eval('.ev-body > b', (n) => n.map((x) => x.innerText)), 'carnaval opt', await p.isChecked('#cal-carnaval'));
    await p.click('#cal-carnaval');
    await p.screenshot({ path: `/tmp/cal-${name}.jpg`, type: 'jpeg', quality: 70, fullPage: true });
    // tear
    await p.click('.cal-sheet'); await p.waitForTimeout(250);
    await p.screenshot({ path: `/tmp/cal-tear-${name}.jpg`, type: 'jpeg', quality: 70 });
    await p.waitForTimeout(600);
    console.log(name, 'sheets after tear', await p.$$eval('.cal-sheet', (n) => n.length));
    await ctx.close();
  }
  await b.close(); console.log('ERRORS', errs.length ? errs.join('\n') : 'none');
})();
