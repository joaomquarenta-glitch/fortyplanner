const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const errs = [];
  for (const [n, vp, theme] of [['tv', { width: 1920, height: 1080 }, 'vidro-claro'], ['pc', { width: 1440, height: 900 }, 'atelier-escuro'], ['mob', { width: 412, height: 915 }, 'prata-claro']]) {
    const ctx = await b.newContext({ viewport: vp });
    await ctx.route('https://covers.openlibrary.org/**', (r) => r.abort());
    await ctx.route('https://api.open-meteo.com/**', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ current: { temperature_2m: 12.4, weather_code: 2 }, daily: { temperature_2m_max: [15], temperature_2m_min: [9] } }) }));
    await ctx.route('https://air-quality-api.open-meteo.com/**', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ current: { european_aqi: 27 } }) }));
    const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(n + ' ' + e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(n + ' console ' + m.text()); });
    await p.goto('http://localhost:8765/#/inicio'); await p.waitForTimeout(700);
    await p.evaluate(async (theme) => {
      localStorage.setItem('fp-theme', theme); localStorage.removeItem('fp-aspeto'); localStorage.removeItem('fp-tempo-ec');
      const { db } = await import('./js/db.js');
      const pad = (x) => String(x).padStart(2, '0'); const k = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
      const day = (o) => { const d = new Date(); d.setDate(d.getDate() + o); return k(d); };
      await db.set('settings', 'nome', 'Quarenta');
      const T = [['Rever proposta do cliente', 'Alta', 'todo', day(-2)], ['Preparar reunião de equipa', 'Média', 'doing', day(0)], ['Enviar faturas de novembro', 'Alta', 'todo', day(0)], ['Atualizar portefólio', 'Baixa', 'todo', day(3)], ['Editar vídeo do reel', 'Média', 'doing', day(1)], ['Ligar ao contabilista', 'Média', 'todo', day(-1)]];
      let i = 0; for (const [title, priority, status, due] of T) { i++; await db.set('trabalho', 't' + i, { id: 't' + i, title, priority, status, due, assigned: day(-5), plan: due, tag: i % 2 ? 'Clientes' : 'Interno' }); }
      for (let j = 1; j <= 4; j++) await db.set('trabalho', 'd' + j, { id: 'd' + j, title: 'Tarefa feita ' + j, priority: 'Média', status: 'done', doneDate: day(-j), assigned: day(-8), tag: 'Interno' });
      await db.set('instagram', 'p1', { id: 'p1', date: day(0), time: '18:30', kind: 'Reel', status: 'Agendado', caption: 'Três sítios em Lisboa para ver o pôr do sol' });
      await db.set('instagram', 'p2', { id: 'p2', date: day(1), time: '12:00', kind: 'Carrossel', status: 'Rascunho', caption: 'Os livros policiais que mais gostei este ano' });
      await db.set('instagram', 'p3', { id: 'p3', date: day(3), time: '20:00', kind: 'Foto', status: 'Ideia', caption: '' });
      let f = 6900; for (let j = 60; j >= 0; j -= 3) { f += Math.round(20 + Math.random() * 40); await db.set('instagram', 'conta:' + day(-j), { date: day(-j), followers: f }); }
      await db.set('settings', 'ig-meta-seguidores', 10000);
      const H = [['Beber água', 'saude', 6], ['Ler 10 páginas', 'mente', 1], ['Caminhar', 'saude', 1]];
      i = 0; for (const [name, area, goal] of H) { i++; await db.set('settings', 'habito:h' + i, { id: 'h' + i, name, area, goal, icon: '•' }); for (let j = 0; j < 30; j++) if (Math.random() > .35) await db.set('settings', 'hfeito:' + day(-j) + ':h' + i, Math.ceil(Math.random() * goal)); }
      await db.set('settings', 'objetivo:o1', { id: 'o1', title: 'Viagem ao Japão', area: 'viagens', steps: [{ t: 'Datas', done: true }, { t: 'Voos', done: true }, { t: 'Hotel', done: false }] });
      await db.set('settings', 'objetivo:o2', { id: 'o2', title: 'Poupar 4000 €', area: 'dinheiro', current: 2600, target: 4000, unit: '€' });
      await db.set('settings', 'cal:' + day(0), [{ id: 'c1', text: 'Jantar com a família', color: 'rosa' }]);
      const B = [['Deixa Dormir o Diabo', 'John Verdon', 'a-ler', 'Dave Gurney', 3, 0, null], ['Os Homens Que Odeiam as Mulheres', 'Stieg Larsson', 'a-ler', 'Millennium', 1, 0, null], ['Pensa num Número', 'John Verdon', 'lido', 'Dave Gurney', 1, 5, day(-20)], ['O Assassino do Crucifixo', 'Chris Carter', 'lido', 'Robert Hunter', 1, 4, day(-50)], ['O Eco Negro', 'Michael Connelly', 'lido', 'Harry Bosch', 1, 4, day(-90)]];
      i = 0; for (const [title, author, status, series, seriesNo, rating, end] of B) { i++; await db.set('livros', 'b' + i, { id: 'b' + i, title, author, status, series, seriesNo, rating, end, pages: 420 }); }
      await db.set('settings', 'livros-meta', 12);
      { const d3 = new Date(); d3.setDate(d3.getDate() + 3); await db.set('familia', 'f1', { id: 'f1', name: 'Mãe', bMonth: d3.getMonth() + 1, bDay: d3.getDate() }); }
    }, theme);
    await p.reload(); await p.waitForSelector('#in-screen'); await p.click('#in-screen'); await p.waitForSelector('.ec-body'); await p.waitForTimeout(1200);
    for (let s = 0; s < 4; s++) {
      if (s) { await p.click(`[data-scr="${s}"]`); await p.waitForTimeout(1100); }
      await p.screenshot({ path: `/tmp/ec-${n}-${s}.jpg`, quality: 72, fullPage: n === 'mob' });
      const over = await p.evaluate(() => { const bad = []; document.querySelectorAll('.ec-card').forEach((c) => { if (c.scrollWidth > c.clientWidth + 2) bad.push('w ' + c.className); }); const ec = document.querySelector('.ec'); if (ec.scrollWidth > ec.clientWidth + 2) { bad.push('ec horizontal ' + ec.scrollWidth); ec.querySelectorAll('*').forEach((x) => { const r = x.getBoundingClientRect(); if (r.right > innerWidth + 2 && bad.length < 8) bad.push(x.tagName + '.' + String(x.className.baseVal ?? x.className) + ' ' + Math.round(r.right)); }); } return bad; });
      if (over.length) console.log(n, s, 'overflow', over);
    }
    if (n === 'tv') {
      await p.click('[data-scr="0"]'); await p.waitForTimeout(500);
      await p.click('#ec-need'); await p.waitForTimeout(300); await p.screenshot({ path: '/tmp/ec-need.jpg', quality: 72 });
      console.log('need items', await p.$$eval('.ec-need-pop a', (x) => x.map((a) => a.textContent.trim())));
      await p.click('#ec-need');
      await p.click('[data-done="t3"]'); await p.waitForTimeout(500);
      console.log('t3 done', await p.evaluate(async () => { const { db } = await import('./js/db.js'); return (await db.get('trabalho', 't3')).status; }));
      await p.click('#ec-foco'); await p.waitForTimeout(1200); console.log('foco pill', await p.textContent('#ec-foco'));
      await p.click('#ec-foco');
      await p.keyboard.press('ArrowRight'); await p.waitForTimeout(300); console.log('after arrow', await p.getAttribute('.ec-body', 'data-scr'));
      await p.keyboard.press('Escape'); await p.waitForTimeout(400); console.log('closed', await p.$('.ec') === null, await p.evaluate(() => document.body.className));
    }
    await ctx.close();
  }
  console.log('ERRORS', errs.length ? errs : 'none'); await b.close();
})();
