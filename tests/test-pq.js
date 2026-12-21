const { chromium } = require('/opt/node-tools/node_modules/playwright');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const errs = [];
  for (const [w, h, name] of [[1440, 900, 'pc'], [412, 860, 'mob']]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: name === 'mob' ? 2 : 1 });
    await ctx.route(/open-meteo|googleapis|supabase/, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }));
    if (name === 'pc') await ctx.addInitScript(() => localStorage.setItem('fp-aspeto', JSON.stringify({ estilo: 'brasa', modo: 'escuro' })));
    const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(name + ': ' + e.message));
    await p.goto('http://localhost:8765/'); await p.waitForSelector('.in-hero');
    await p.evaluate(async () => {
      const { db } = await import('./js/db.js');
      await db.set('trabalho', 't1', { id: 't1', title: 'Enviar orçamento ao cliente', status: 'todo', plan: '2026-12-16', notes: 'renda nova' });
      await db.set('settings', 'evento:e1', { id: 'e1', title: 'Dentista', date: '2026-12-22', start: '16:00', remind: 60, repeat: 'none' });
      await db.set('settings', 'nota:n1', { id: 'n1', text: 'Comprar pilhas para o comando', color: 'amarelo' });
      await db.set('familia', 'c1', { id: 'c1', name: 'Mãe', relation: 'Mãe', phone: '912345678' });
      await db.set('livros', 'b1', { id: 'b1', title: 'O Homem de Giz', author: 'C. J. Tudor', status: 'por-ler' });
      await db.set('dinheiro', 'mov:m1', { id: 'm1', date: '2026-12-10', kind: 'despesa', amount: 700, cat: 'casa', desc: 'Renda de dezembro' });
      await db.set('instagram', 'ideia:i1', { id: 'i1', title: 'Bastidores do estúdio', kind: 'Reel', hook: 'O que ninguém vê' });
      await db.set('diario', '2026-12-10', { text: 'Hoje senti saudades da avó e do giz da escola.' });
    });
    const q = async (txt) => { await p.fill('.pq-bar input', txt); await p.waitForTimeout(150); return (await p.$$eval('.pq-item', (n) => n.map((x) => x.innerText.replace(/\s+/g, ' ')))).slice(0, 5); };
    if (name === 'pc') { await p.evaluate(() => document.activeElement && document.activeElement.blur()); await p.keyboard.press('/'); } else { await p.click('#tab-more'); await p.click('#pq-open-mob'); }
    await p.waitForSelector('.pq-dialog[open]');
    console.log(name, 'empty:', (await p.$$eval('.pq-group', (n) => n.map((x) => x.textContent))).join(','));
    console.log(name, 'giz:', await q('giz'));
    console.log(name, 'mae:', await q('mae'));
    console.log(name, 'renda:', await q('renda'));
    console.log(name, 'orcamento cliente:', await q('orcamento cliente'));
    console.log(name, 'estudio:', await q('estudio'));
    console.log(name, 'foot:', await p.textContent('.pq-foot'));
    await q('dent');
    if (name === 'pc') await p.screenshot({ path: '/tmp/pq-pc.jpg', type: 'jpeg', quality: 80 });
    else await p.screenshot({ path: '/tmp/pq-mob.jpg', type: 'jpeg', quality: 80 });
    await p.keyboard.press('Enter'); await p.waitForTimeout(900);
    console.log(name, 'after enter:', p.url(), await p.evaluate(() => !!document.querySelector('.ev-dialog[open]')), await p.inputValue('.ev-dialog [name=title]').catch(() => '?'));
    if (name === 'pc') {
      await p.keyboard.press('Escape'); await p.waitForTimeout(300);
      const r = await p.evaluate(async () => (await import('./js/voz.js')).responder('Angel, procura a renda'));
      await p.waitForSelector('.pq-dialog[open]', { timeout: 3000 });
      console.log('angel:', r.text, '| input:', await p.inputValue('.pq-bar input'), (await p.$$eval('.pq-item b', (n) => n.map((x) => x.textContent))).join(' / '));
    }
    await ctx.close();
  }
  console.log('ERRORS', errs.length ? errs : 'none');
  await b.close();
})();
