const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const errs = []; const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
  const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message)); p.on('dialog', (d) => d.accept());
  await p.route(/open-meteo|openlibrary|googleapis/, (r) => r.fulfill({ contentType: 'application/json', body: '{}' }));
  await p.goto('http://localhost:8765/#/inicio'); await p.waitForSelector('.voz-btn');
  await p.evaluate(async () => {
    const { addMov } = await import('./js/dinheiro.js');
    const d = (m, dd) => `2026-${String(m).padStart(2, '0')}-${String(dd).padStart(2, '0')}`;
    for (const m of [10, 11, 12]) {
      await addMov({ kind: 'receita', amount: 1850, cat: 'salario', desc: 'Salário', date: d(m, 1) });
      await addMov({ kind: 'despesa', amount: 650, cat: 'casa', desc: 'Renda', date: d(m, 2) });
      for (let i = 3; i <= (m === 12 ? 15 : 28); i += 3) await addMov({ kind: 'despesa', amount: 20 + (i * 7) % 45, cat: ['super', 'restaurantes', 'transportes', 'lazer'][i % 4], desc: ['Continente', 'Jantar', 'Gasolina', 'Cinema'][i % 4], date: d(m, i) });
    }
    const { db } = await import('./js/db.js');
    await db.set('dinheiro', 'orcamento', { casa: 650, super: 250, restaurantes: 120, transportes: 100, lazer: 60 });
    await db.set('dinheiro', 'fixa:f1', { id: 'f1', name: 'Luz', amount: 48.5, cat: 'casa', day: 20, every: 'mensal', active: true });
    await db.set('dinheiro', 'fixa:f2', { id: 'f2', name: 'Netflix', amount: 13.99, cat: 'subscricoes', day: 8, every: 'mensal', active: true });
    await db.set('settings', 'objetivo:g1', { id: 'g1', title: 'Viagem ao Japão', area: 'dinheiro', unit: '€', target: 4000, current: 1250, by: '2027-09-01' });
  });
  await p.goto('http://localhost:8765/#/dinheiro'); await p.waitForSelector('.din-kpi');
  await p.fill('#din-quick [name=desc]', 'almoço com o Rui'); await p.fill('#din-quick [name=amount]', '14,50'); await p.click('#din-quick button'); await p.waitForTimeout(500);
  console.log('KPIS', await p.$$eval('.din-kpi', (n) => n.map((x) => x.innerText.replace(/\s+/g, ' '))));
  console.log('FIRST', await p.$eval('.din-mov', (x) => x.innerText.replace(/\s+/g, ' ')));
  await p.screenshot({ path: '/tmp/din-mes.png', fullPage: true });
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#din-xlsx')]); console.log('XLSX', dl.suggestedFilename());
  await p.click('[data-pay="f1"]'); await p.waitForTimeout(400);
  for (const t of ['orcamento', 'contas', 'poupancas', 'ano']) { await p.click(`[data-tab="${t}"]`); await p.waitForTimeout(400); await p.screenshot({ path: `/tmp/din-${t}.png`, fullPage: true }); }
  await p.click('[data-tab="orcamento"]'); await p.fill('[data-orc="compras"]', '80'); await p.dispatchEvent('[data-orc="compras"]', 'change'); await p.waitForTimeout(300);
  console.log('ORC', await p.evaluate(async () => (await (await import('./js/db.js')).db.get('dinheiro', 'orcamento'))));
  await p.click('[data-tab="poupancas"]'); await p.click('[data-dep="g1"]'); await p.fill('.din-dlg [name=v]', '250'); await p.click('.din-dlg button[type=submit]'); await p.waitForTimeout(400);
  console.log('GOAL', await p.$eval('.din-goal', (x) => x.innerText.replace(/\s+/g, ' ')));
  await p.click('[data-tab="mes"]'); await p.click('#din-add'); await p.waitForSelector('.din-dlg[open]'); await p.fill('.din-dlg [name=amount]', '35'); await p.fill('.din-dlg [name=desc]', 'farmácia'); await p.dispatchEvent('.din-dlg [name=desc]', 'input');
  console.log('CAT guess', await p.$eval('.din-dlg [name=cat]', (x) => x.value)); await p.screenshot({ path: '/tmp/din-dlg.png' }); await p.click('.din-dlg button[type=submit]'); await p.waitForTimeout(300);
  const r = await p.evaluate(async () => { const { responder } = await import('./js/voz.js'); const out = []; for (const q of ['gastei 12 euros no almoço', 'Angel, paguei 45,30 no Continente', 'recebi 300 euros de um trabalho extra', 'gastei vinte euros em gasolina ontem', 'quanto gastei este mês', 'abre o dinheiro']) { const a = await responder(q); out.push(q + ' => ' + a.text + (a.go ? ' [' + a.go + ']' : '')); } return out.join('\n'); });
  console.log(r);
  await p.goto('http://localhost:8765/#/inicio'); await p.waitForTimeout(1500);
  console.log('WHEEL', await p.evaluate(() => [...document.querySelectorAll('li, div')].filter((e) => e.children.length < 4 && /^\s*Dinheiro/.test(e.innerText||'')).map((e) => e.innerText.replace(/\s+/g, ' ')).slice(0, 2)));
  await p.setViewportSize({ width: 400, height: 860 }); await p.goto('http://localhost:8765/#/dinheiro'); await p.waitForSelector('.din-kpi'); await p.click('[data-tab="mes"]').catch(() => {}); await p.waitForTimeout(400);
  console.log('overflow', await p.evaluate(() => document.documentElement.scrollWidth)); await p.screenshot({ path: '/tmp/din-mob.png', fullPage: true });
  await p.click('#din-eye'); await p.screenshot({ path: '/tmp/din-hide.png' });
  console.log('ERRORS', errs.length ? errs : 'none'); await b.close();
})();
