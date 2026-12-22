const { chromium } = require('/opt/node-tools/node_modules/playwright');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const ctx = await b.newContext({ viewport: { width: 1300, height: 860 }, acceptDownloads: true });
  await ctx.route(/open-meteo|googleapis|supabase/, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }));
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('dialog', (d) => d.accept());
  await p.goto('http://localhost:8765/'); await p.waitForSelector('.in-hero');
  await p.evaluate(async () => {
    const { db } = await import('./js/db.js');
    await db.set('trabalho', 't1', { id: 't1', title: 'Tarefa importante', status: 'todo' });
    await db.set('saude', 'doc:1', { id: '1', type: 'doc', title: 'Análise', file: new Blob(['%PDF-teste'], { type: 'application/pdf' }) });
    await db.set('settings', 'nome', 'Quarenta');
  });
  const r1 = await p.evaluate(async () => { const m = await import('./js/copias.js'); const a = await m.copiaAutomatica(true); return [a, await m.listarCopias()]; });
  console.log('auto copy:', JSON.stringify(r1));
  // simular cópias antigas para testar a limpeza
  await p.evaluate(async () => { const root = await navigator.storage.getDirectory(); const d = await root.getDirectoryHandle('copias', { create: true }); for (let i = 1; i <= 40; i++) { const dt = new Date(); dt.setDate(dt.getDate() - i); const k = dt.toISOString().slice(0, 10); const fh = await d.getFileHandle(k + '.json', { create: true }); const w = await fh.createWritable(); await w.write('{"app":"FortyPlanner","stores":{}}'); await w.close(); } });
  const r2 = await p.evaluate(async () => { const m = await import('./js/copias.js'); await m.copiaAutomatica(true); return (await m.listarCopias()).map((c) => c.date + '/' + new Date(c.date + 'T12:00').getDay()); });
  console.log('after prune', r2.length, r2.join(' '));
  // apagar sem querer e repor
  await p.evaluate(async () => { const { db } = await import('./js/db.js'); await db.del('trabalho', 't1'); await db.del('saude', 'doc:1'); });
  if (!await p.isVisible('#settings-side')) await p.click('#tp-tudo'); await p.click('#settings-side .backup-btn'); await p.waitForSelector('.cp-dialog[open]');
  console.log('dialog:', (await p.textContent('.cp-dialog')).replace(/\s+/g, ' ').slice(0, 300));
  await p.screenshot({ path: '/tmp/cp.jpg', type: 'jpeg', quality: 80 });
  await p.click('.cp-list li:first-child [data-repor]'); await p.waitForTimeout(800);
  console.log('msg:', await p.textContent('.cp-dialog .sync-msg'));
  console.log('restored:', await p.evaluate(async () => { const { db } = await import('./js/db.js'); const t = await db.get('trabalho', 't1'); const d = await db.get('saude', 'doc:1'); return [t && t.title, d && d.file instanceof Blob, d && d.file.type, d && await d.file.text()]; }));
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-a=baixar]')]);
  const fs = require('fs'); const path = await dl.path(); fs.copyFileSync(path, '/tmp/fp-backup.json');
  await p.evaluate(async () => { const { db } = await import('./js/db.js'); await db.del('settings', 'nome'); });
  await p.setInputFiles('.cp-file input', '/tmp/fp-backup.json'); await p.waitForFunction(() => /Reposto/.test(document.querySelector('.cp-dialog .sync-msg')?.textContent || ''), null, { timeout: 8000 }).catch(() => {});
  console.log('file restore msg:', await p.textContent('.cp-dialog .sync-msg'), await p.evaluate(async () => (await import('./js/db.js')).db.get('settings', 'nome')));
  fs.writeFileSync('/tmp/bad.json', '{"x":1}'); await p.setInputFiles('.cp-file input', '/tmp/bad.json'); await p.waitForTimeout(400);
  console.log('bad file msg:', await p.textContent('.cp-dialog .sync-msg'));
  console.log('pasta section:', await p.$('.cp-pasta') !== null);
  console.log('ERRORS', errs.length ? errs : 'none');
  await b.close();
})();
