// Importar a biblioteca do Goodreads e do StoryGraph: estados, sagas, ISBN, estrelas, repetições.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const errs = []; let mal = 0; const ok = (n, c, x) => { console.log((c ? 'OK   ' : 'FALHA ') + n, c ? '' : JSON.stringify(x)); if (!c) mal++; };
  const p = await (await b.newContext({ viewport: { width: 1440, height: 900 } })).newPage(); p.on('pageerror', (e) => errs.push(e.message));
  await p.route(/^https:/, (r) => r.fulfill({ contentType: 'application/json', body: '{}' }));
  await p.goto('http://localhost:8765/#/inicio'); await p.waitForSelector('.voz-btn', { state: 'attached' });
  await p.evaluate(async () => { const { db } = await import('./js/db.js'); await db.set('livros', 'x1', { id: 'x1', title: 'Pensa Num Número', author: 'John Verdon', status: 'lido', rating: 5, tags: [], created: '2026-01-01' }); sessionStorage.setItem('fp-lv-tab', 'biblioteca'); });
  await p.goto('http://localhost:8765/#/livros'); await p.waitForSelector('[data-importar]'); await p.click('[data-importar]'); await p.waitForSelector('.dx-drop'); await p.screenshot({ path: '/tmp/li-1.png' });
  const mete = async (name, txt) => { await p.setInputFiles('.dx-dlg input[type=file]', { name, mimeType: 'text/csv', buffer: Buffer.from(txt) }); await p.waitForSelector('.dx-dlg [data-a=guardar], .dx-erro'); };
  await mete('x.csv', 'a,b\n1,2'); ok('erro claro', /Goodreads/.test(await p.$eval('.dx-erro', (x) => x.textContent)));
  await mete('gr.csv', `Book Id,Title,Author,Author l-f,Additional Authors,ISBN,ISBN13,My Rating,Average Rating,Publisher,Binding,Number of Pages,Year Published,Original Publication Year,Date Read,Date Added,Bookshelves,Bookshelves with positions,Exclusive Shelf,My Review,Spoiler,Private Notes,Read Count,Owned Copies
1,"Shut Your Eyes Tight (Dave Gurney, #2)",John Verdon,"Verdon, John",,"=""0307717895""","=""9780307717894""",4,4.0,Crown,Hardcover,509,2011,2011,2025/11/20,2025/01/02,,,read,"Muito bom.<br/>Recomendo",,,1,0
2,"Livro, com vírgula",Ana Silva,"Silva, Ana",,"=""""","=""""",0,4.0,X,Kindle Edition,200,2011,2011,,2025/01/03,to-read,,to-read,,,,0,0
3,Pensa num número,John  Verdon,"Verdon, John",,"=""""","=""""",5,4.0,X,Paperback,200,2011,2011,,2025/01/03,,,read,,,,0,0
4,A meio,Rui Costa,"Costa, Rui",,"=""""","=""""",0,4.0,X,Audible Audio,200,2011,2011,,2025/01/03,,,currently-reading,,,,0,0`);
  await p.screenshot({ path: '/tmp/li-2.png' }); ok('3 novos, 1 já existe', /3 livros novos/.test(await p.$eval('.dx-dlg h2', (x) => x.textContent)) && /1 já estava/.test(await p.$eval('.dx-dlg .hint', (x) => x.textContent)));
  await p.click('[data-a=guardar]'); await p.waitForTimeout(700);
  const g = await p.evaluate(async () => (await (await import('./js/db.js')).db.all('livros')).map(([, v]) => v)); const v = g.find((x) => /Shut/.test(x.title));
  ok('saga, isbn, data, nota', v.title === 'Shut Your Eyes Tight' && v.series === 'Dave Gurney' && v.seriesNo === 2 && v.isbn === '9780307717894' && v.end === '2025-11-20' && v.rating === 4 && v.notes === 'Muito bom.\nRecomendo' && v.status === 'lido' && v.pages === 509, v);
  ok('formatos', g.find((x) => /vírgula/.test(x.title)).format === 'eBook' && g.find((x) => x.title === 'A meio').format === 'Audiolivro' && g.find((x) => x.title === 'A meio').status === 'a-ler', g); ok('4 livros', g.length === 4 && (await p.$$('.lv-book')).length === 4, g.length);
  await p.click('[data-importar]'); await mete('sg.csv', 'Title,Authors,Contributors,ISBN/UID,Format,Read Status,Date Added,Last Date Read,Dates Read,Read Count,Moods,Pace,Character- or Plot-Driven?,Strong Character Development?,Loveable Characters?,Diverse Characters?,Flawed Characters?,Star Rating,Review\n"The Fall","Ana B, Rui C",,9780000000002,digital,read,2025/02/01,2025/03/09,"2025/03/01-2025/03/09",1,dark,fast,,,,,,4.5,\n"Largado","Zé D",,,paperback,did-not-finish,2025/02/01,,,0,,,,,,,,,\n"Shut Your Eyes Tight","John Verdon",,,hardcover,read,2025/02/01,,,1,,,,,,,,3.0,\n');
  await p.click('[data-a=guardar]'); await p.waitForTimeout(500); const s = await p.evaluate(async () => (await (await import('./js/db.js')).db.all('livros')).map(([, v]) => v)); const f = s.find((x) => x.title === 'The Fall');
  ok('StoryGraph', s.length === 6 && f.start === '2025-03-01' && f.end === '2025-03-09' && f.rating === 5 && f.author === 'Ana B' && /Deixado a meio/.test(s.find((x) => x.title === 'Largado').notes), s);
  await p.setViewportSize({ width: 400, height: 860 }); await p.waitForTimeout(300); ok('telemóvel', await p.evaluate(() => document.documentElement.scrollWidth <= 400)); await p.screenshot({ path: '/tmp/li-tel.png' });
  ok('sem erros', !errs.length, errs); await b.close(); process.exit(mal ? 1 : 0);
})();
