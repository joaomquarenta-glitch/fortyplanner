const { chromium } = require('/opt/node-tools/node_modules/playwright');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const errs = [];
  async function run(w, h, name, theme, mobile) {
    const ctx = await b.newContext({ viewport: { width: w, height: h } });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errs.push(name + ': ' + e.message));
    p.on('dialog', (d) => d.type() === 'prompt' ? d.accept('2480') : d.accept());
    await p.addInitScript((t) => localStorage.setItem('fp-theme', t), theme);
    await p.goto('http://localhost:8765/#/instagram'); await p.waitForSelector('.ig');
    await p.evaluate(async () => {
      const { db } = await import('./js/db.js');
      const k = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
      const kinds = ['Reel', 'Carrossel', 'Foto', 'Reel', 'Carrossel', 'Reel'];
      for (let i = 0; i < 14; i++) {
        const v = 800 + ((i * 1373) % 5200);
        await db.set('instagram', 'p' + i, { id: 'p' + i, date: k(-2 - i * 2), time: ['09:30', '13:00', '19:30', '21:00'][i % 4], kind: kinds[i % 6], status: 'Publicado', caption: 'Publicação ' + i + ' sobre Lisboa\nTexto #lisboa', m: { views: v, reach: Math.round(v * 0.7), likes: Math.round(v * 0.05), comments: i * 3, shares: i * 2, saves: (i * 7) % 40, follows: i % 5 } });
      }
      await db.set('instagram', 'conta:' + k(-40), { date: k(-40), followers: 2210 });
      await db.set('instagram', 'conta:' + k(-20), { date: k(-20), followers: 2330 });
      await db.set('instagram', 'conta:' + k(-1), { date: k(-1), followers: 2412 });
      await db.set('instagram', 'up1', { id: 'up1', date: k(1), time: '19:00', kind: 'Reel', status: 'Agendado', caption: 'Amanhã' });
    });
    await p.reload(); await p.waitForSelector('.ig');
    // números
    await p.click('[data-tab=numeros]'); await p.waitForTimeout(800);
    console.log(name, 'kpis:', (await p.textContent('.ig-kpis')).replace(/\s+/g, ' ').trim());
    console.log(name, 'best:', (await p.textContent('.ig-best')).trim());
    await p.screenshot({ path: `/tmp/ig-num-${name}.jpg`, type: 'jpeg', quality: 70, fullPage: true });
    // hashtags
    await p.click('[data-tab=hashtags]');
    await p.click('[data-ig=novo-grupo]'); await p.fill('#ig-set-form [name=name]', 'Lisboa');
    await p.fill('#ig-set-form [name=tags]', 'lisboa #alfama #portugal #fotografiaderua #tejo #extra');
    await p.click('#ig-set-form [type=submit]'); console.log(name, 'too many msg:', await p.textContent('#ig-set-count'));
    await p.fill('#ig-set-form [name=tags]', 'lisboa #alfama #portugal #fotografiaderua #tejo');
    await p.click('#ig-set-form [type=submit]'); await p.waitForTimeout(300);
    console.log(name, 'sets:', (await p.textContent('.ig-tagsets')).replace(/\s+/g, ' ').trim().slice(0, 120));
    // ideias
    await p.click('[data-tab=ideias]');
    await p.click('#ig-new'); await p.fill('#ig-idea-form [name=title]', 'Reel do pôr do sol'); await p.fill('#ig-idea-form [name=hook]', 'O sítio mais bonito de Lisboa às 18h');
    await p.fill('#ig-idea-form [name=caption]', 'O sítio mais bonito de Lisboa às 18h 🌅\nGuarda para a próxima visita.\n#lisboa #pordosol');
    console.log(name, 'idea check:', (await p.textContent('#ig-idea-check')).replace(/\s+/g, ' ').slice(0, 160));
    await p.click('#ig-idea-form [type=submit]'); await p.waitForTimeout(300);
    for (let i = 0; i < 4; i++) { await p.click('.ig-idea [data-move="1"]'); await p.waitForTimeout(200); }
    await p.screenshot({ path: `/tmp/ig-ideias-${name}.jpg`, type: 'jpeg', quality: 70, fullPage: true });
    await p.click('[data-ig=agendar]'); await p.waitForTimeout(300);
    console.log(name, 'editor caption:', JSON.stringify(await p.inputValue('#ig-form [name=caption]')).slice(0, 80), 'status', await p.inputValue('#ig-form [name=status]'));
    await p.selectOption('#ig-setpick', { index: 1 });
    console.log(name, 'after set:', JSON.stringify(await p.inputValue('#ig-form [name=caption]')));
    console.log(name, 'check:', (await p.textContent('#ig-check')).replace(/\s+/g, ' '));
    await p.click('#ig-form [type=submit]'); await p.waitForTimeout(400);
    console.log(name, 'ideas left:', await p.evaluate(async () => (await (await import('./js/db.js')).db.all('instagram')).filter(([k]) => String(k).startsWith('ideia:')).length));
    // auditoria
    await p.click('[data-tab=numeros]'); await p.waitForTimeout(300);
    await p.click('.ig-top-row'); await p.waitForTimeout(300);
    console.log(name, 'audit:', (await p.textContent('#ig-audit')).replace(/\s+/g, ' ').slice(0, 220));
    await p.screenshot({ path: `/tmp/ig-edit-${name}.jpg`, type: 'jpeg', quality: 70 });
    await p.click('#ig-cancel');
    await p.click('[data-tab=agenda]'); await p.waitForTimeout(300);
    console.log(name, 'agenda ok:', !!(await p.$('.ig-month')), await p.isVisible('.ig-month'));
    await ctx.close();
  }
  await run(1440, 900, 'pc', 'vidro-claro', false);
  await run(412, 915, 'mob', 'nexus', true);
  await b.close();
  console.log('ERRORS', errs.length ? errs.join('\n') : 'none');
})();
