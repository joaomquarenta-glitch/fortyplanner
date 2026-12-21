const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const errs = [];
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errs.push(e.message));
  p.on('dialog', (d) => d.accept());
  await p.route('https://api.open-meteo.com/**', (r) => r.fulfill({ contentType: 'application/json', body: '{}' }));
  await p.goto('http://localhost:8765/#/inicio'); await p.waitForSelector('.voz-btn');
  // 1. Migração do post-it antigo
  const mig = await p.evaluate(async () => {
    const { db } = await import('./js/db.js');
    await db.set('settings', 'cal:2026-12-28', [{ id: 'a1', text: '12:00 · 14:00 sessão de acupuntura', time: '12:00', color: '#ffe58a' }, { id: 'a2', text: 'Comprar bolo-rei', color: '#bfe6ff' }]);
    const { migratePostits, loadEventos } = await import('./js/eventos.js');
    await migratePostits();
    return { evs: (await loadEventos()).map((e) => [e.title, e.date, e.start, e.end, e.allDay, e.remind]), left: await db.get('settings', 'cal:2026-12-28') };
  });
  console.log('MIG', JSON.stringify(mig));
  // 2. Calendário: dia 28
  await p.goto('http://localhost:8765/#/calendario'); await p.waitForSelector('.cal-cell');
  await p.evaluate(() => { const c = [...document.querySelectorAll('[data-day]')].find((x) => x.dataset.day === '2026-12-28'); c && c.click(); });
  await p.waitForTimeout(400);
  console.log('LIST', await p.$$eval('.ev-item', (n) => n.map((x) => x.innerText.replace(/\s+/g, ' '))));
  await p.screenshot({ path: '/tmp/ev-day.png' });
  // 3. Editor: novo evento repetido
  await p.click('#cal-ev-new'); await p.waitForSelector('.ev-dialog[open]');
  await p.fill('.ev-dialog [name=title]', 'Ginásio'); await p.fill('.ev-dialog [name=start]', '18:00'); await p.dispatchEvent('.ev-dialog [name=start]', 'change');
  await p.selectOption('.ev-dialog [name=repeat]', 'weekly'); await p.selectOption('.ev-dialog [name=remind]', '30');
  await p.screenshot({ path: '/tmp/ev-editor.png' });
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-ev=ics]')]);
  const fs = require('fs'); const ics = fs.readFileSync(await dl.path(), 'utf8'); console.log('ICS', dl.suggestedFilename(), '\n' + ics);
  await p.click('.ev-dialog button[type=submit]'); await p.waitForTimeout(500);
  console.log('LIST2', await p.$$eval('.ev-item', (n) => n.map((x) => x.innerText.replace(/\s+/g, ' '))));
  // evento repetido aparece daqui a 7 dias?
  const rep = await p.evaluate(async () => { const m = await import('./js/eventos.js'); const l = await m.loadEventos(); return m.eventosDoDia(l, '2027-01-04').map((e) => e.title); });
  console.log('REP 2027-01-04', rep);
  // editar e apagar acupuntura
  await p.click('.ev-item >> text=Sessão de acupuntura'); await p.waitForSelector('.ev-dialog[open]');
  await p.fill('.ev-dialog [name=title]', 'Acupuntura'); await p.click('.ev-dialog button[type=submit]'); await p.waitForTimeout(500);
  console.log('LIST3', await p.$$eval('.ev-item b', (n) => n.map((x) => x.innerText)));
  await p.click('.ev-item >> text=Comprar bolo-rei'); await p.waitForSelector('.ev-dialog[open]'); await p.click('[data-ev=del]'); await p.waitForTimeout(500);
  console.log('LIST4', await p.$$eval('.ev-body > b', (n) => n.map((x) => x.innerText)));
  // 4. Lembrete dispara com hora falsa (11:00 de 28/12 → acupuntura 12:00, 1h antes)
  const fired = await p.evaluate(async () => { localStorage.removeItem('fp-lemb'); const m = await import('./js/eventos.js'); const f = await m.checkLembretes(new Date(2026, 11, 28, 11, 1)); const again = await m.checkLembretes(new Date(2026, 11, 28, 11, 2)); const early = await m.checkLembretes(new Date(2026, 11, 28, 10, 0)); return [f.map(([e, k]) => e.title + '@' + k), again.length, early.length]; });
  console.log('FIRED', JSON.stringify(fired)); await p.waitForTimeout(600);
  await p.screenshot({ path: '/tmp/ev-toast.png' });
  console.log('TOAST', await p.$eval('.ev-toast', (x) => x.className + ' ' + x.innerText.replace(/\s+/g, ' ')));
  // 5. Angel
  const r = await p.evaluate(async () => {
    const { responder } = await import('./js/voz.js'); const m = await import('./js/eventos.js'); const out = [];
    for (const q of ['Marca na minha agenda das 12:00 às 14:00 sessão de acupuntura na segunda', 'marca acupuntura dia 28 das 12 às 14', 'reunião com o Rui amanhã das 9 e meia às 11', 'jantar sexta das 8 às 10 da noite', 'marca ginásio todas as terças às 19h', 'marca dentista amanhã às 15h e lembra-me 2 horas antes', 'Angel, marca consulta dia 20 de janeiro às 10 com lembrete de 1 dia', 'lembra-me de comprar flores na sexta', 'lembra-me das chaves às 15h', 'marca reunião de equipa todas as semanas às 10 sem lembrete', 'entre as 3 e as 5 da tarde reunião no banco amanhã', 'o que tenho amanhã', 'o que tenho na segunda']) {
      const a = await responder(q); out.push(q + '\n   => ' + a.text);
    }
    return out.join('\n');
  });
  console.log(r);
  // 6. Ecrã com eventos de hoje
  await p.evaluate(async () => { const m = await import('./js/eventos.js'); const t = m.keyOf(new Date()); await m.saveEvento({ title: 'Teste ecrã', date: t, start: '21:00', end: '22:00', remind: 60, repeat: 'none' }); await m.saveEvento({ title: 'Dia de tudo', date: t, allDay: true, remind: -1 }); });
  await p.goto('http://localhost:8765/#/inicio'); await p.waitForTimeout(800);
  await p.evaluate(async () => (await import('./js/ecra.js')).openEcra()); await p.waitForTimeout(1200);
  console.log('ECRA', await p.$$eval('.ec-ev, .ec-allday', (n) => n.map((x) => x.innerText.replace(/\s+/g, ' '))));
  // mobile day panel
  await p.close(); const m = await ctx.newPage(); await m.setViewportSize({ width: 400, height: 860 }); m.on('pageerror', (e) => errs.push(e.message));
  await m.goto('http://localhost:8765/#/calendario'); await m.waitForSelector('.cal-cell'); await m.waitForTimeout(300);
  await m.evaluate(() => { const c = [...document.querySelectorAll('[data-day]')].find((x) => x.dataset.day === '2026-12-28'); c && c.click(); }); await m.waitForTimeout(400);
  const el = await m.$('.ev-list'); if (el) await el.scrollIntoViewIfNeeded(); await m.screenshot({ path: '/tmp/ev-mob.png' });
  await m.click('.ev-item'); await m.waitForSelector('.ev-dialog[open]'); await m.waitForTimeout(300); await m.screenshot({ path: '/tmp/ev-mob-ed.png' });
  console.log('ERRORS', errs.length ? errs : 'none'); await b.close();
})();
