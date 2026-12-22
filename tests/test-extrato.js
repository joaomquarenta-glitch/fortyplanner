// Importar o extrato do banco: CSV da Caixa (Latin-1), Excel, Revolut, repetições, contas fixas e aprendizagem.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const errs = []; let mal = 0; const ok = (n, c, x) => { console.log((c ? 'OK   ' : 'FALHA ') + n, c ? '' : JSON.stringify(x)); if (!c) mal++; };
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } }); const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message)); p.on('dialog', (d) => d.accept());
  await p.route(/^https:/, (r) => r.fulfill({ contentType: 'application/json', body: '{}' }));
  await p.goto('http://localhost:8765/#/inicio'); await p.waitForSelector('.voz-btn', { state: 'attached' });

  const u = await p.evaluate(async () => {
    const T = await import('./js/tabela.js'), X = await import('./js/din-extrato.js');
    return { n: ['1.234,56', '1,234.56', '-12.5', '12,50 EUR', '(12,50)', '1.234', '12,50-', '−3,10', '0,500', 'abc', ''].map(T.lerNumero), d: ['05-12-2026', '2026-12-05 10:11', '5/12/26', '31/02/2026', '5 dez 2026', 'Total', 46361].map(T.lerData),
      l: ['COMPRA 4417 CONTINENTE BOM DIA LISBOA', 'COMPRAS C.DEB PINGO DOCE AMADORA', 'PAG.SERV. EDP COMERCIAL', 'TRF MB WAY P/ RUI', 'Netflix.com'].map(X.limpaBanco), sep: T.lerCsv('a,b\n"x, y","1,5"\n"diz ""olá""",2') };
  });
  ok('números', JSON.stringify(u.n) === '[1234.56,1234.56,-12.5,12.5,-12.5,1234,-12.5,-3.1,0.5,null,null]', u.n);
  ok('datas', JSON.stringify(u.d) === '["2026-12-05","2026-12-05","2026-12-05",null,"2026-12-05",null,"2026-12-05"]', u.d);
  ok('nomes legíveis', u.l[0] === 'Continente Bom Dia Lisboa' && u.l[1] === 'Pingo Doce Amadora' && /^EDP Comercial/.test(u.l[2]) && u.l[4] === 'Netflix.com', u.l);
  ok('csv com aspas', JSON.stringify(u.sep) === '[["a","b"],["x, y","1,5"],["diz \\"olá\\"","2"]]', u.sep);

  await p.evaluate(async () => {
    const { db } = await import('./js/db.js'); const { addMov } = await import('./js/dinheiro.js');
    await db.set('dinheiro', 'fixa:f1', { id: 'f1', name: 'Luz EDP', amount: 48.5, cat: 'casa', day: 9, every: 'mensal', active: true });
    await addMov({ kind: 'despesa', amount: 14.5, cat: 'restaurantes', desc: 'almoço com o Rui', date: '2026-12-10' });
  });
  const cgd = 'Consultar saldos e movimentos à ordem - 20-12-2026\n\nConta ;0000 - EUR - Conta Extracto \nData de início ;01-12-2026\nData de fim ;20-12-2026\n\nData mov. ;Data valor ;Descrição ;Débito ;Crédito ;Saldo contabilístico ;Saldo disponível ;Categoria ;\n' +
    ['15-12-2026;15-12-2026;COMPRA CONTINENTE BOM DIA;45,30;;1.900,00;1.900,00;Compras;', '15-12-2026;15-12-2026;CAFE CENTRAL;1,20;;1.900,00;1.900,00;Outros;', '15-12-2026;15-12-2026;CAFE CENTRAL;1,20;;1.900,00;1.900,00;Outros;', '12-12-2026;12-12-2026;XPTO SERVICOS LDA;30,00;;1.900,00;1.900,00;Outros;', '11-12-2026;11-12-2026;REST O MANEL;14,50;;1.900,00;1.900,00;Outros;', '09-12-2026;09-12-2026;EDP COMERCIAL;51,20;;1.900,00;1.900,00;Outros;', '01-12-2026;01-12-2026;VENCIMENTO;;2.555,07;2.555,07;2.555,07;Outros;'].join('\n') + '\n ; ; ; ;Saldo contabilístico ;1.900,00 ; ; ;\n';
  await p.goto('http://localhost:8765/#/dinheiro'); await p.waitForSelector('#din-extrato'); await p.click('#din-extrato'); await p.waitForSelector('.dx-drop'); await p.waitForTimeout(300); await p.screenshot({ path: '/tmp/dx-1.png' });
  const mete = async (name, buffer) => { await p.setInputFiles('.dx-dlg input[type=file]', { name, mimeType: 'text/csv', buffer }); await p.waitForSelector('.dx-list, .dx-erro'); };
  await mete('nota.csv', Buffer.from('ola;mundo\n1;2')); ok('erro claro', /colunas/.test(await p.$eval('.dx-erro', (x) => x.textContent)));
  await mete('x.pdf', Buffer.from('%PDF-1.4')); await p.waitForFunction(() => /PDF/.test(document.querySelector('.dx-erro')?.textContent)); 
  await mete('cgd.csv', Buffer.from(cgd, 'latin1')); await p.screenshot({ path: '/tmp/dx-2.png' });
  const ls = () => p.$$eval('.dx-l', (n) => n.map((x) => [x.querySelector('b').textContent, x.querySelector('select').value, x.querySelector('[data-on]').checked, x.querySelector('small').textContent]));
  const l1 = await ls(); const de = (t) => l1.find((x) => x[0].includes(t));
  ok('7 linhas', l1.length === 7, l1); ok('supermercado', de('Continente')[1] === 'super', l1); ok('café repetido são dois', l1.filter((x) => /Cafe/.test(x[0]) && x[2]).length === 2, l1);
  ok('salário', de('Vencimento')[1] === 'salario', l1); ok('conta fixa', /Luz EDP/.test(de('EDP')[3]) && de('EDP')[1] === 'casa', l1); ok('já escrito à mão', !de('Manel')[2] && /almoço/.test(de('Manel')[3]), l1);
  ok('o desconhecido vem primeiro', /Xpto/.test(l1[0][0]), l1);
  await p.selectOption('.dx-l select', 'subscricoes'); await p.click('[data-a=guardar]'); await p.waitForSelector('[data-a=anular]');
  const db1 = await p.evaluate(async () => { const { db } = await import('./js/db.js'); const a = await db.all('dinheiro'); return { n: a.filter(([k]) => k.startsWith('mov:')).length, pago: !!a.find(([k]) => k === 'pago:2026-12:f1'), x: a.find(([, v]) => v && /XPTO/.test(v.banco || ''))?.[1] }; });
  ok('6 guardados + 1 à mão', db1.n === 7, db1); ok('conta fixa paga', db1.pago); ok('correção lembrada', db1.x.catCerta && db1.x.cat === 'subscricoes', db1);
  await p.click('[data-a=fechar]'); await p.waitForTimeout(400); ok('aparece no mês', (await p.$$eval('.din-mov', (n) => n.length)) === 7);
  await p.click('#din-extrato'); await mete('cgd.csv', Buffer.from(cgd, 'latin1')); ok('repetir não duplica', (await ls()).every((x) => !x[2]) && await p.$eval('[data-a=guardar]', (x) => x.disabled));
  await p.click('[data-a=outro]');
  // Excel feito pela própria app, com a mesma loja noutro mês: já sabe a categoria.
  const xl = await p.evaluate(async () => { const { makeXlsx } = await import('./js/xlsx.js'); const bl = makeXlsx('Mov', [['Data Operação', 'Descrição', 'Montante (€)', 'Saldo'], ['03/11/2026', 'XPTO SERVICOS LDA', -31.5, 100], ['02/11/2026', 'TRF DE MARIA', 20, 131.5]], [12, 30, 12, 12]); return [...new Uint8Array(await bl.arrayBuffer())]; });
  await mete('extrato.xlsx', Buffer.from(xl)); const l2 = await ls(); ok('Excel e aprendizagem', l2.find((x) => /Xpto/.test(x[0]))[1] === 'subscricoes' && l2.find((x) => /Maria/i.test(x[0]))[1] === 'outros-r', l2);
  await p.click('[data-a=guardar]'); await p.click('[data-a=anular]'); await p.waitForTimeout(500);
  ok('anular', (await p.evaluate(async () => (await (await import('./js/db.js')).db.all('dinheiro')).filter(([k]) => k.startsWith('mov:')).length)) === 7);
  // Excel comprimido (deflate) com textos partilhados, como o dos bancos.
  const { execSync } = require('child_process'); const fs = require('fs');
  execSync(`python3 - <<'PY'
import zipfile
z=zipfile.ZipFile('/tmp/dx-banco.xlsx','w',zipfile.ZIP_DEFLATED)
ss=['Extrato','Data','Descritivo','Valor','LIDL AMADORA','GALP A5']
z.writestr('xl/sharedStrings.xml','<sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'+''.join('<si><t>%s</t></si>'%s for s in ss)+'</sst>')
z.writestr('xl/worksheets/sheet1.xml','<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c></row><row r="3"><c r="B3" t="s"><v>1</v></c><c r="C3" t="s"><v>2</v></c><c r="D3" t="s"><v>3</v></c></row><row r="4"><c r="B4"><v>46361</v></c><c r="C4" t="s"><v>4</v></c><c r="D4"><v>-20.5</v></c></row><row r="5"><c r="B5"><v>46362</v></c><c r="C5" t="s"><v>5</v></c><c r="D5"><v>-60</v></c></row></sheetData></worksheet>')
z.close()
PY`);
  await p.click('#din-extrato'); await mete('banco.xlsx', fs.readFileSync('/tmp/dx-banco.xlsx')); const l3 = await ls(); ok('Excel do banco', JSON.stringify(l3.map((x) => x[1]).sort()) === '["super","transportes"]' && /5 dez/.test(l3.find((x) => /Lidl/.test(x[0]))[3]), l3);
  await p.click('[data-a=outro]');
  await mete('revolut.csv', Buffer.from('Type,Product,Started Date,Completed Date,Description,Amount,Fee,Currency,State,Balance\nCARD_PAYMENT,Current,2026-12-05 10:00:00,2026-12-06 09:00:00,Uber Eats,-12.40,0.00,EUR,COMPLETED,88\nCARD_PAYMENT,Current,2026-12-05 10:00:00,,Zara,-40.00,0.00,EUR,REVERTED,88\nEXCHANGE,Current,2026-12-04 10:00:00,2026-12-04,Shop,-9.00,0.00,USD,COMPLETED,88\n')); const l4 = await ls(); ok('Revolut', l4.length === 1 && l4[0][1] === 'restaurantes', l4);
  await p.setViewportSize({ width: 400, height: 860 }); await p.click('[data-a=outro]'); await mete('cgd.csv', Buffer.from(cgd.replace(/-12-2026/g, '-10-2026'), 'latin1')); await p.waitForTimeout(300); await p.screenshot({ path: '/tmp/dx-tel.png' });
  ok('sem transbordar no telemóvel', await p.evaluate(() => document.documentElement.scrollWidth <= 400 && document.querySelector('.dx-dlg').scrollWidth <= document.querySelector('.dx-dlg').clientWidth + 1));
  ok('sem erros', !errs.length, errs); await b.close(); process.exit(mal ? 1 : 0);
})();
