const { chromium } = require('/opt/node-tools/node_modules/playwright');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const errs = [];
  async function run(w, h, name, theme) {
    const ctx = await b.newContext({ viewport: { width: w, height: h } });
    await ctx.addInitScript(() => { if (!sessionStorage.getItem('fp-ig-tab')) sessionStorage.setItem('fp-ig-tab', 'agenda'); });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errs.push(name + ': ' + e.message));
    p.on('console', (m) => { if (m.type() === 'error') errs.push(name + ' console: ' + m.text()); });
    p.on('dialog', (d) => d.accept());
    await p.addInitScript((t) => localStorage.setItem('fp-theme', t), theme);
    await p.goto('http://localhost:8765/#/instagram');
    await p.waitForSelector('.ig-month');
    const add = async (date, time, kind, status, cap) => {
      await p.click('#ig-new');
      await p.fill('#ig-form [name=date]', date); await p.fill('#ig-form [name=time]', time);
      await p.selectOption('#ig-form [name=kind]', kind); await p.selectOption('#ig-form [name=status]', status);
      await p.fill('#ig-form [name=caption]', cap);
      await p.click('#ig-form button[type=submit]'); await p.waitForTimeout(150);
    };
    await add('2026-12-17', '19:30', 'Carrossel', 'Agendado', 'Os meus sítios preferidos em Lisboa ao fim da tarde. Qual é o teu? 🌅 #lisboa #portugal #pordosol');
    await add('2026-12-20', '12:00', 'Reel', 'Rascunho', 'Bastidores do novo projeto. #bastidores');
    await add('2026-12-17', '09:00', 'Foto', 'Ideia', '');
    await add('2026-12-28', '21:00', 'Story', 'Agendado', 'Contagem decrescente para 2027! ✨');
    await p.screenshot({ path: `/tmp/${name}-ig-mes.jpg`, type: 'jpeg', quality: 70, fullPage: true });
    await p.click('[data-day="2026-12-17"]'); await p.waitForTimeout(200);
    await p.screenshot({ path: `/tmp/${name}-ig-dia.jpg`, type: 'jpeg', quality: 70, fullPage: true });
    await p.click('.ig-tl-post'); await p.waitForTimeout(200);
    await p.screenshot({ path: `/tmp/${name}-ig-dlg.jpg`, type: 'jpeg', quality: 70 });
    await p.click('#ig-del'); await p.waitForTimeout(200);
    const n = await p.$$eval('.ig-up', (e) => e.length);
    await p.reload(); await p.waitForSelector('.ig-month');
    const n2 = await p.$$eval('.ig-up', (e) => e.length);
    // go diario and back -> listener not duplicated
    await p.goto('http://localhost:8765/#/trabalho'); await p.goto('http://localhost:8765/#/instagram'); await p.waitForSelector('.ig-month');
    console.log(name, 'upcoming after delete', n, 'after reload', n2);
    await ctx.close();
  }
  await run(1440, 900, 'pc', 'vidro-claro');
  await run(412, 915, 'tel', 'atelier-escuro');
  console.log('ERRORS', errs);
  await b.close();
})();
