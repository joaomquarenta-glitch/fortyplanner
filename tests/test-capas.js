const { chromium } = require('/opt/node-tools/node_modules/playwright');
const fs = require('fs');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  for (const [n, asp, w] of [['claro','{"estilo":"vidro","modo":"claro","paleta":"girassol"}',1440],['brasa','{"estilo":"brasa"}',1440],['tel','{"estilo":"vidro","modo":"claro","paleta":"girassol"}',400]]) {
  const ctx = await b.newContext({ viewport: { width: w, height: 900 }, deviceScaleFactor: 1, isMobile: w < 500 });
  let q = 0;
  await ctx.route('https://openlibrary.org/**', (r) => { q++; const t = new URL(r.request().url()).searchParams.get('title') || ''; r.fulfill({ contentType: 'application/json', body: JSON.stringify({ docs: t.includes('Rapariga') ? [] : [{ cover_i: t.length % 3 }] }) }); });
  await ctx.route('https://covers.openlibrary.org/**', (r) => { const id = (r.request().url().match(/id\/(\d+)/) || [0, 0])[1]; r.fulfill({ contentType: 'image/jpeg', body: fs.readFileSync('/tmp/capa' + id + '.jpg') }); });
  await ctx.route('https://www.googleapis.com/**', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ items: [{ volumeInfo: { imageLinks: { thumbnail: 'http://covers.openlibrary.org/b/id/2-M.jpg?zoom=1' } } }] }) }));
  await ctx.route('https://img.wook.pt/**', (r) => r.fulfill({ contentType: 'image/jpeg', body: fs.readFileSync('/tmp/capa1.jpg') }));
  await ctx.route(/fonts\.(googleapis|gstatic)/, (r) => r.abort());
  await ctx.addInitScript((a) => localStorage.setItem('fp-aspeto', a), asp);
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('http://localhost:8765/');
  await p.evaluate(async () => { const { db } = await import('./js/db.js');
    const bk = [['b1','Pensa Num Número','John Verdon','lido',5,'2026-03-10'],['b2','Não Abras os Olhos','John Verdon','lido',4,'2026-06-02'],['b5','Deixa o Lobo Dormir','John Verdon','lido',4,'2026-06-20'],['b6','Uma Bala para o Diabo','John Verdon','lido',5,'2026-11-12'],['b3','O Monge','John Verdon','a-ler',0,''],['b7','O Mal Que Fazemos','Pedro Garcia','a-ler',0,''],['c1','Não Abras os Olhos','John Verdon','lido',3,''],['c2','Fernão Capelo Gaivota','Richard Bach','lido',4,''],['c3','Deixa Dormir o Diabo','John Verdon','lido',3,''],['b4','A Rapariga no Comboio','Paula Hawkins','por-ler',0,'']];
    for (const [id,title,author,status,rating,end] of bk) await db.set('livros', id, { id, title, author, status, rating, end, start: end, pages: 400, lastPage: status==='a-ler'?120:0, created: '2026-01-01', ...(id[0] === 'c' ? { coverTry: new Date().toISOString().slice(0, 10) } : {}), log: status==='a-ler'?[{date:'2026-12-20',page:150}]:[] });
  });
  await p.goto('http://localhost:8765/#/livros'); await p.waitForTimeout(3000);
  const st = await p.evaluate(async () => { const { db } = await import('./js/db.js'); return (await db.all('livros')).map(([k, v]) => k + ':' + (v.cover ? (v.cover.includes('wook') ? 'wook' : 'capa') : v.coverTry ? 'try' : '-')).join(' '); });
  console.log(n, 'queries', q, st, errs);
  await p.screenshot({ path: `/tmp/lv-${n}.png`, fullPage: w < 500 });
  await ctx.close(); }
  await b.close();
})();
