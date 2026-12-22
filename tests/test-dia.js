const { chromium } = require('/opt/node-tools/node_modules/playwright');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const errs = [];
  for (const [w, h, name] of [[1440, 1000, 'pc'], [412, 900, 'mob']]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: name === 'pc' ? 1 : 2 });
    await ctx.route(/open-meteo|googleapis|gstatic|supabase/, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }));
    await ctx.addInitScript(() => { if (!localStorage.getItem('fp-aspeto')) localStorage.setItem('fp-aspeto', JSON.stringify({ estilo: 'brasa', modo: 'escuro', paleta: null, letra: 'estilo', cantos: 'estilo' })); });
    const p = await ctx.newPage(); await p.addInitScript(() => { if (!localStorage.getItem('fp-inicio-layout')) localStorage.setItem('fp-inicio-layout', '{\"dobra\":[]}'); }); /* todos os cartões abertos também no telemóvel */
    p.on('pageerror', (e) => errs.push(name + ': ' + e.message)); p.on('dialog', (d) => d.accept());
    await p.goto('http://localhost:8765/'); await p.waitForSelector('.dia-cabeca');
    console.log(name, 'theme', await p.evaluate(() => document.documentElement.dataset.theme));
    if (name === 'pc') {
      const r = await p.evaluate(async () => { const v = await import('./js/voz.js'); return ['dentista terça às 16h', 'ginásio seg, qua e sex às 7h', 'comprar flores', 'enviar orçamento até sexta', 'ligar à mãe amanhã', 'jantar com amigos sábado 20h30', 'reunião dia 20 de janeiro das 10 às 11', 'pagar a luz dia 5'].map((l) => l + ' => ' + JSON.stringify(v.interpreta(l)) + ' | ' + v.descreve(v.interpreta(l))); });
      r.forEach((x) => console.log('  ', x));
    }
    await p.fill('#dia-cabeca', 'dentista terça às 16h\nginásio seg, qua e sex às 7h\ncomprar flores\nenviar orçamento até sexta');
    await p.click('[data-a=organizar]'); await p.waitForSelector('.dia-prev');
    console.log(name, 'preview', (await p.$$eval('.dia-prev li', (n) => n.map((x) => x.innerText.replace(/\s+/g, ' ')))).join(' || '));
    await p.click('[data-prevtop="2"]');
    if (name === 'pc') await p.screenshot({ path: '/tmp/dia-prev.jpg', type: 'jpeg', quality: 80 });
    await p.click('[data-a=prev-save]'); await p.waitForTimeout(400);
    console.log(name, 'toast', await p.textContent('#in-toast'), '| draft left:', JSON.stringify(await p.inputValue('#dia-cabeca')));
    const saved = await p.evaluate(async () => { const { db } = await import('./js/db.js'); const s = await db.all('settings'); const t = await db.all('trabalho'); return { ev: s.filter(([k]) => k.startsWith('evento:')).map(([, v]) => v.title + '@' + v.date + ' ' + v.start + ' ' + v.repeat), top: s.filter(([k]) => k.startsWith('top3:')).map(([, v]) => v), tasks: t.map(([, v]) => v.title + ' plan ' + v.plan + ' due ' + v.due) }; });
    console.log(name, JSON.stringify(saved));
    await p.fill('[data-topnew]', 'Ler 20 páginas'); await p.keyboard.press('Enter'); await p.waitForTimeout(200);
    await p.click('[data-top="0"]');
    for (let i = 0; i < 3; i++) await p.click('[data-corpo=agua][data-d="1"]');
    for (let i = 0; i < 15; i++) await p.click('[data-corpo=sono][data-d="0.5"]');
    await p.click('[data-corpo=mov][data-d="15"]'); await p.click('[data-corpo=mov][data-d="5"]'); await p.click('[data-corpo=mov][data-d="5"]'); await p.click('[data-a=mov-undo]');
    await p.click('[data-ci=humor][data-v="3"]'); await p.click('[data-ci=energia][data-v="2"]');
    await p.click('[data-roda=eu]'); await p.waitForSelector('.in-roda-eu');
    await p.$eval('[data-rodaeu=dinheiro]', (el) => { el.value = 2; el.dispatchEvent(new Event('input', { bubbles: true })); });
    await p.waitForTimeout(700);
    console.log(name, 'vals', ...(name === 'pc' ? [await p.$$eval('.cx-agua .cx-p, .cx-sono .cx-p, .cx-mov .cx-p', (n) => n.map((x) => x.textContent)), await p.textContent('.cx-mov svg')] : [await p.$$eval('.dia-big', (n) => n.map((x) => x.textContent)), await p.textContent('.dia-ring b')]), await p.textContent('.dia-top .dia-meta'), await p.textContent('.in-roda-low'), await p.textContent('.dia-ano .dia-meta'));
    console.log(name, 'overflow', await p.evaluate(() => document.documentElement.scrollWidth));
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.screenshot({ path: `/tmp/dia-${name}.jpg`, type: 'jpeg', quality: 82, fullPage: true });
    await ctx.close();
  }
  console.log('ERRORS', errs.length ? errs : 'none');
  await b.close();
})();
