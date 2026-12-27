// Capas portuguesas: aceita pontos ou subtítulo no título e volta a tentar quando a rede falhou da primeira vez.
const { chromium } = require('/opt/node-tools/node_modules/playwright');
const fs = require('fs'); let mau = 0; const ok = (t, v) => { console.log((v ? '✓ ' : '✗ FALHOU ') + t); if (!v) mau = 1; };
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
  const img = fs.readFileSync(__dirname + '/../icons/forty-192.png'); let rede = false;
  await ctx.route(/openlibrary|googleapis|gstatic|open-meteo/, (r) => r.abort());
  await ctx.route('https://img.wook.pt/**', (r) => rede ? r.fulfill({ contentType: 'image/png', body: img }) : r.abort());
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('http://localhost:8765/'); await p.waitForTimeout(500);
  await p.evaluate(async () => { const { db } = await import('./js/db.js'); let n = 0;
    for (const [title, author] of [['Não Abras os Olhos..', 'John Verdon'], ['Não Abras os Olhos - Dave Gurney 2', 'John Verdon'], ['Não Abras os Olhos à Noite', 'Outra Pessoa'], ['Livro sem capa', 'Alguém']]) { const id = 'l' + ++n; await db.set('livros', id, { id, title, author, status: 'lido', rating: 3, created: '2026-01-01' }); } });
  const abre = async () => { await p.evaluate(() => { location.hash = '#/inicio'; }); await p.waitForTimeout(400); await p.evaluate(() => { location.hash = '#/livros'; }); await p.waitForTimeout(1800); return p.evaluate(async () => { const { db } = await import('./js/db.js'); return Object.fromEntries(await db.all('livros')); }); };
  let d = await abre(); ok('sem rede fica marcado para tentar', !d.l1.cover && !!d.l1.coverTry);
  rede = true; d = await abre();
  ok('com pontos no título encontra a capa', /wook/.test(d.l1.cover || '')); ok('com subtítulo também', /wook/.test(d.l2.cover || ''));
  ok('outro autor não recebe a capa errada', !d.l3.cover); ok('livro desconhecido fica como estava', !d.l4.cover);
  ok('capa no ecrã', await p.evaluate(() => [...document.querySelectorAll('.lv-cover img')].some((i) => /wook/.test(i.src) && i.naturalWidth > 60)));
  ok('sem erros ' + errs.join('|'), !errs.length); await b.close(); process.exit(mau);
})().catch((e) => { console.error(e); process.exit(1); });
