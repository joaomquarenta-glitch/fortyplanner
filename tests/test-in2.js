const { chromium } = require('/opt/node-tools/node_modules/playwright');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const errs = [];
  async function run(w, h, name, theme, mobile) {
    const ctx = await b.newContext({ viewport: { width: w, height: h } });
    const p = await ctx.newPage(); await p.addInitScript(() => { if (!localStorage.getItem('fp-inicio-layout')) localStorage.setItem('fp-inicio-layout', '{\"dobra\":[]}'); }); /* todos os cartões abertos também no telemóvel */
    p.on('pageerror', (e) => errs.push(name + ': ' + e.message));
    p.on('console', (m) => { if (m.type() === 'error' && !/open-meteo|ERR_|Failed to load/.test(m.text())) errs.push(name + ' console: ' + m.text()); });
    p.on('dialog', (d) => d.type() === 'prompt' ? d.accept('Quarenta') : d.accept());
    await p.addInitScript((t) => { localStorage.setItem('fp-theme', t); localStorage.setItem('fp-tempo', JSON.stringify({ at: Date.now(), data: { t: 14, code: 2, max: 16, min: 9 } })); }, theme);
    await p.goto('http://localhost:8765/');
    await p.waitForSelector('.in-hero');
    await p.evaluate(async () => {
      const { db } = await import('./js/db.js');
      const k = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
      await db.set('trabalho', 't1', { id: 't1', title: 'Enviar proposta', priority: 'Alta', status: 'todo', assigned: k(0), plan: k(0) });
      await db.set('trabalho', 't2', { id: 't2', title: 'Rever contrato', priority: 'Média', status: 'doing', assigned: k(-2), due: k(-1) });
      await db.set('trabalho', 't3', { id: 't3', title: 'Reunião', priority: 'Baixa', status: 'done', assigned: k(0), doneDate: k(0) });
      await db.set('instagram', 'p1', { id: 'p1', date: k(0), time: '21:00', kind: 'Reel', status: 'Agendado', caption: 'Pôr do sol no Tejo 🌅 #lisboa' });
      await db.set('familia', 'f1', { id: 'f1', name: 'Pai', bDay: new Date().getDate() + 3 > 28 ? 1 : new Date().getDate() + 3, bMonth: new Date().getMonth() + 1, notify: '1' });
      for (let i = 0; i < 30; i++) if (i % 3 !== 1) await db.set('diario', k(-i), { text: 'palavra '.repeat(80 + (i * 37) % 300) });
    });
    await p.reload(); await p.waitForSelector('.in-hero');
    await p.click('#in-name'); await p.waitForTimeout(200);
    // hábitos
    for (const [nm, ic, goal, area] of [['Beber água','💧','6','saude'],['Ler 10 páginas','📚','1','mente'],['Poupar 5 €','💶','1','dinheiro']]) {
      await p.click('[data-new=habito]'); await p.fill('#in-form [name=name]', nm); await p.fill('#in-form [name=icon]', ic); await p.fill('#in-form [name=goal]', goal);
      await p.selectOption('#in-form [name=area]', area); await p.click('#in-form button[type=submit]'); await p.waitForTimeout(250);
    }
    await p.click('[data-htoggle]'); await p.waitForTimeout(150);
    const drops = await p.$$('[data-hcount]'); if (drops[2]) { await drops[2].click(); await p.waitForTimeout(150); }
    // objetivo com passos
    await p.click('[data-new=objetivo]'); await p.fill('#in-form [name=title]', 'Lançar o podcast');
    await p.fill('#in-steps [name=step]', 'Escolher nome'); await p.click('#in-addstep'); await p.keyboard.type('Comprar microfone'); await p.click('#in-addstep'); await p.keyboard.type('Gravar episódio 1');
    await p.click('#in-steps .in-step input[type=checkbox]');
    await p.click('#in-form button[type=submit]'); await p.waitForTimeout(250);
    // objetivo com valor
    await p.click('[data-new=objetivo]'); await p.fill('#in-form [name=title]', 'Viagem ao Japão'); await p.click('[data-mode=valor]');
    await p.fill('#in-form [name=current]', '1250'); await p.fill('#in-form [name=target]', '4000');
    await p.click('#in-form button[type=submit]'); await p.waitForTimeout(250);
    // lema
    await p.click('#in-lema'); await p.fill('#in-form [name=lema]', 'Escolho viver, não apenas cumprir.'); await p.click('#in-form button[type=submit]'); await p.waitForTimeout(250);
    await p.waitForTimeout(300); for (const t of ['Comprar presente do Pai', 'Ideia: reel sobre Alfama']) { await p.click('#in-note-new'); await p.waitForTimeout(150); await p.keyboard.type(t); await p.waitForTimeout(100); }
    await p.waitForTimeout(700);
    await p.reload(); await p.waitForSelector('.in-hero'); await p.waitForTimeout(2500);
    console.log(name, 'head', (await p.textContent('.in-head')).replace(/\s+/g, ' ').trim());
    console.log(name, 'notes', await p.$$eval('.in-note textarea', (n) => n.map((x) => x.value)));
    for (const sel of ['.in-lema-btn,#in-lema', '.in-habits,[class*=habit]', '[class*=goals]', '[class*=year]', '[class*=balance]']) { const el = await p.$(sel); console.log(name, sel, el ? (await el.textContent()).replace(/\s+/g, ' ').trim().slice(0, 300) : 'MISSING'); }
    await p.screenshot({ path: `/tmp/in-${name}.jpg`, type: 'jpeg', quality: 72, fullPage: true });
    if (!mobile) {
      await p.click('#in-screen'); await p.waitForTimeout(2500);
      console.log('screen-mode', await p.evaluate(() => document.body.classList.contains('screen-mode')));
      await p.setViewportSize({ width: 1920, height: 1080 });
      await p.screenshot({ path: `/tmp/in-screen.jpg`, type: 'jpeg', quality: 72 });
      await p.keyboard.press('Escape'); await p.waitForTimeout(200);
      console.log('after esc', await p.evaluate(() => document.body.classList.contains('screen-mode')));
      await p.goto('http://localhost:8765/#/trabalho'); await p.waitForTimeout(300);
    }
    await ctx.close();
  }
  await run(1440, 900, 'pc', 'prata-claro', false);
  await run(412, 915, 'mob', 'prata-escuro', true);
  await b.close();
  console.log('ERRORS', errs.length ? errs.join('\n') : 'none');
})();
