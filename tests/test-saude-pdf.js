// Juntar vários PDF de uma vez em Saúde > Relatórios: lidos no aparelho, fichas preenchidas, confirmar e guardar. Tudo inventado.
const { chromium } = require('playwright');
// Um PDF pequeno feito aqui: cada linha pode ter colunas separadas por «|».
function pdf(linhas) {
  const e = (s) => s.replace(/[\\()]/g, '\\$&'), corpo = 'BT /F1 11 Tf\n' + linhas.map((l, i) => l.split('|').map((c, j) => `1 0 0 1 ${50 + j * 170} ${790 - i * 20} Tm (${e(c)}) Tj`).join('\n')).join('\n') + '\nET';
  const o = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>', '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>', `<< /Length ${corpo.length} >>\nstream\n${corpo}\nendstream`, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>'];
  let s = '%PDF-1.4\n'; const pos = o.map((x, i) => { const p = s.length; s += `${i + 1} 0 obj\n${x}\nendobj\n`; return p; }), x = s.length;
  s += `xref\n0 6\n0000000000 65535 f \n${pos.map((p) => String(p).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${x}\n%%EOF`; return Buffer.from(s, 'latin1');
}
const F = (name, linhas) => ({ name, mimeType: 'application/pdf', buffer: pdf(linhas) });
const RM = F('RM_joelho.pdf', ['HOSPITAL DO MONTE AZUL', 'Nome: Pessoa Exemplo|Data de nascimento: 01/02/1970', 'Data do exame: 14/03/2026', 'Médico: Dr. Pedro Inventado Costa', '', 'RESSONÂNCIA MAGNÉTICA DO JOELHO DIREITO', 'Menisco interno com rotura.', 'CONCLUSÃO:', 'Rotura do menisco interno.', 'Sem lesão dos ligamentos.']);
const AN = F('analises.pdf', ['Laboratório Central de Teste', 'Boletim de Análises Clínicas', 'Data de colheita: 2026-05-02', 'Glicose|102 mg/dL|70 - 100', 'Colesterol total|198 mg/dL|< 190', 'Creatinina|0,9 mg/dL|0,7 - 1,2']);
const AN2 = F('analises sem data.pdf', ['Boletim de Análises Clínicas', 'Laboratório Central de Teste', 'Ferritina|90 ng/mL|30 - 400', 'TSH|2,1 mUI/L|0,4 - 4,0']);
const CARTA = F('Carta da seguradora.pdf', ['Bom dia, segue em anexo o documento combinado', 'na semana passada, com os nossos cumprimentos.']);
const MAU = { name: 'estragado.pdf', mimeType: 'application/pdf', buffer: Buffer.from('isto não é um PDF') }, TXT = { name: 'notas.txt', mimeType: 'text/plain', buffer: Buffer.from('olá') };
(async () => {
  let mal = 0; const ok = (n, c, x) => { console.log((c ? 'OK   ' : 'FALHA ') + n, c ? '' : JSON.stringify(x)); if (!c) mal++; };
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  for (const [nome, viewport] of [['telemóvel', { width: 412, height: 915 }], ['computador', { width: 1440, height: 900 }]]) {
    const errs = [], fora = [], ctx = await b.newContext({ viewport, locale: 'pt-PT', timezoneId: 'Europe/Lisbon' });
    await ctx.route(/^https:/, (r) => { fora.push(r.request().method() + ' ' + r.request().url() + ' ' + (r.request().postData() || '')); return r.abort(); });
    const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message)); await p.clock.install({ time: new Date('2026-12-28T14:00:00Z') });
    await p.goto('http://localhost:8765/#/saude'); await p.waitForSelector('.keypad'); const pin = async () => { for (const k of '123456') await p.click(`[data-k="${k}"]`); await p.waitForTimeout(400); }; await pin(); await pin();
    await p.click('[data-tab="docs"]');
    const abre = async (fs) => { const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.click('.sd-docs-head [data-new="doc"]')]); ok(`${nome}: aceita vários de uma vez`, fc.isMultiple()); await fc.setFiles(fs); };
    const lido = () => p.waitForFunction(() => /^Li /.test(document.querySelector('.sj-passo')?.textContent || ''), null, { timeout: 30000 });
    const ficha = (i) => p.evaluate((n) => { const c = document.querySelectorAll('.sj-c')[n], q = (k) => c.querySelector(`[name=${k}]`).value; return [q('kind'), q('date'), q('title'), q('place'), q('doctor'), q('notes')]; }, i);
    const guardados = () => p.evaluate(async () => { const { db } = await import('./js/db.js'), out = []; for (const k of await db.chaves('saude')) if (/^(doc|valor):/.test(k)) out.push(await db.get('saude', k)); return out.map((v) => (v.type === 'doc' ? { t: 'doc', id: v.id, title: v.title, date: v.date, n: v.files.length, s: v.files[0].blob.size === v.files[0].size } : { t: 'valor', id: v.id, name: v.name, value: v.value, date: v.date })); });

    await abre([RM, AN, AN2, CARTA, MAU, TXT]); await lido();
    ok(`${nome}: cinco fichas`, await p.locator('.sj-c').count() === 5); ok(`${nome}: diz o que ficou de fora`, /notas\.txt não é PDF/.test(await p.textContent('.sj .dx-erro')));
    ok(`${nome}: ressonância preenchida`, JSON.stringify(await ficha(0)) === JSON.stringify(['Exame', '2026-03-14', 'Ressonância magnética do joelho direito', 'Hospital do Monte Azul', 'Dr. Pedro Inventado Costa', 'Rotura do menisco interno.\nSem lesão dos ligamentos.']), await ficha(0));
    ok(`${nome}: análises preenchidas`, JSON.stringify((await ficha(1)).slice(0, 4)) === JSON.stringify(['Análises', '2026-05-02', 'Análises clínicas', 'Laboratório Central de Teste']), await ficha(1));
    ok(`${nome}: valores à vista`, await p.locator('.sj-c >> nth=1 >> [data-v]').count() === 3); ok(`${nome}: sem data fica vazia e aberta`, (await ficha(2))[1] === '' && await p.locator('.sj-c >> nth=2 >> .sj-duvida').isVisible());
    ok(`${nome}: carta sem dados inventados`, JSON.stringify(await ficha(3)) === JSON.stringify(['Outro', '', 'Carta da seguradora', '', '', '']), await ficha(3)); ok(`${nome}: PDF estragado avisa`, /Não consegui abrir este PDF/.test(await p.textContent('.sj-c >> nth=4')));
    await p.click('.sj-c >> nth=4 >> [data-a=tira]');
    await p.click('.sj [type=submit]'); ok(`${nome}: análises sem data não passam`, /Falta a data das análises/.test(await p.textContent('.sj .dx-erro')) && !(await guardados()).length);
    await p.fill('.sj-c >> nth=2 >> [name=date]', '2026-06-01'); await p.click('.sj-c >> nth=2 >> [data-v="1"]');
    ok(`${nome}: nada fora da janela`, await p.evaluate(() => { const d = document.querySelector('.sj'); return d.scrollWidth <= d.clientWidth + 1; }));
    ok(`${nome}: botão diz quantos`, await p.textContent('.sj [type=submit]') === 'Guardar os 4'); await p.click('.sj [type=submit]'); await p.waitForSelector('.sj', { state: 'detached' });
    const g = await guardados(), docs = g.filter((x) => x.t === 'doc'), vs = g.filter((x) => x.t === 'valor');
    ok(`${nome}: quatro relatórios, cada um com o seu ficheiro`, docs.length === 4 && docs.every((x) => x.n === 1 && x.s), docs);
    ok(`${nome}: valores em Análises, sem o que levou o visto fora`, vs.map((x) => x.name + x.value + x.date).sort().join() === 'Colesterol total1982026-05-02,Creatinina0.92026-05-02,Ferritina902026-06-01,Glicose1022026-05-02', vs);
    ok(`${nome}: aparecem na lista`, await p.locator('.sd-doc').count() === 4);

    // O mesmo ficheiro outra vez: fica sem visto. Largar em cima da lista também serve.
    const dt = await p.evaluateHandle((x) => { const d = new DataTransfer(); d.items.add(new File([Uint8Array.from(atob(x), (c) => c.charCodeAt(0))], 'RM_joelho.pdf', { type: 'application/pdf' })); return d; }, RM.buffer.toString('base64'));
    await p.dispatchEvent('#sd-body', 'drop', { dataTransfer: dt }); await lido();
    ok(`${nome}: repetido não se guarda sem querer`, /Já está guardado/.test(await p.textContent('.sj-n span')) && await p.locator('.sj [type=submit]').isDisabled());
    p.once('dialog', (d) => d.accept()); await p.click('.sj [data-a=fechar]'); await p.waitForSelector('.sj', { state: 'detached' }); ok(`${nome}: fechar não guarda`, (await guardados()).filter((x) => x.t === 'doc').length === 4);
    // À mão continua a existir.
    await abre([]); await p.click('.sj [data-a=mao]'); await p.waitForSelector('#sd-form [name=title]'); ok(`${nome}: preencher à mão`, await p.locator('#sd-dialog').isVisible()); await p.click('#sd-cancel');
    // Trancar a meio não rebenta nem deixa a janela para trás.
    await p.click('#sd-lock'); await p.waitForSelector('.keypad'); ok(`${nome}: trancar fecha tudo`, !(await p.locator('.sj').count()));
    ok(`${nome}: nada do relatório saiu do aparelho`, !fora.some((x) => /Inventado|joelho|Glicose|102 mg/i.test(x)), fora); ok(`${nome}: sem erros`, !errs.length, errs); await ctx.close();
  }
  await b.close(); console.log(mal ? mal + ' falhas' : 'tudo certo'); process.exit(mal ? 1 : 0);
})().catch((e) => { console.log('FALHA', e.message); process.exit(1); });
