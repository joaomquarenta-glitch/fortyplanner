// «Partilhar» um PDF para a app: passa pelo sw.js, espera pelo código e abre a Saúde com a ficha preenchida. Tudo inventado.
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
function pdf(linhas) {
  const corpo = 'BT /F1 11 Tf\n' + linhas.map((l, i) => `1 0 0 1 50 ${790 - i * 20} Tm (${l.replace(/[\\()]/g, '\\$&')}) Tj`).join('\n') + '\nET';
  const o = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>', '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>', `<< /Length ${corpo.length} >>\nstream\n${corpo}\nendstream`, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>'];
  let s = '%PDF-1.4\n'; const pos = o.map((x, i) => { const p = s.length; s += `${i + 1} 0 obj\n${x}\nendobj\n`; return p; }), x = s.length;
  s += `xref\n0 6\n0000000000 65535 f \n${pos.map((p) => String(p).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${x}\n%%EOF`; return Buffer.from(s, 'latin1').toString('base64');
}
(async () => {
  let mal = 0; const ok = (n, c, x) => { console.log((c ? 'OK   ' : 'FALHA ') + n, c ? '' : JSON.stringify(x)); if (!c) mal++; };
  const m = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'manifest.webmanifest'), 'utf8')).share_target;
  ok('manifesto aceita PDF', m.method === 'POST' && m.enctype === 'multipart/form-data' && m.params.files[0].accept.includes('application/pdf'), m);
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] }), errs = [];
  const ctx = await b.newContext({ viewport: { width: 412, height: 915 }, locale: 'pt-PT', timezoneId: 'Europe/Lisbon' }), saiu = [];
  await ctx.route(/^https:/, (r) => { saiu.push(r.request().url() + (r.request().postData() || '')); return r.abort(); });
  const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message)); await p.goto('http://localhost:8765/#/inicio'); await p.waitForSelector('.voz-btn');
  await p.waitForFunction(() => navigator.serviceWorker.controller, null, { timeout: 30000 });
  // O mesmo pedido que o telemóvel faz.
  const partilha = (campos, fichs) => Promise.all([p.waitForNavigation({ waitUntil: 'load' }), p.evaluate(([acao, nomeF, cs, fs]) => {
    const f = document.createElement('form'); f.method = 'post'; f.enctype = 'multipart/form-data'; f.action = acao;
    for (const [k, v] of Object.entries(cs)) { const i = document.createElement('input'); i.name = k; i.value = v; f.append(i); }
    const i = document.createElement('input'); i.type = 'file'; i.multiple = true; i.name = nomeF; const d = new DataTransfer(); fs.forEach(([n, x]) => d.items.add(new File([Uint8Array.from(atob(x), (c) => c.charCodeAt(0))], n, { type: 'application/pdf' }))); i.files = d.files; f.append(i); document.body.append(f); f.submit();
  }, [m.action, m.params.files[0].name, campos, fichs])]);
  const espera = () => p.evaluate(() => caches.has('fortyplanner-partilha')), pin = async () => { for (const k of '123456') await p.click(`[data-k="${k}"]`); await p.waitForTimeout(400); };
  const RM = ['Ressonância à mão.pdf', pdf(['Hospital do Monte Azul', 'RESSONÂNCIA MAGNÉTICA DA MÃO', 'Data do exame: 14/03/2026', 'CONCLUSÃO: sem alterações.'])], AN = ['analises.pdf', pdf(['Boletim de Análises Clínicas', 'Data de colheita: 2026-05-02', 'Glicose 102 mg/dL 70 - 100'])];

  await partilha({ title: 'x' }, [RM, AN]); await p.waitForSelector('.keypad'); ok('vai para a Saúde e pede o código', /#\/saude$/.test(p.url()) && !/partilha/.test(p.url()), p.url()); ok('espera pelo código', await espera() && !(await p.$('.sj')));
  await pin(); await pin(); await p.waitForFunction(() => /^Li 2/.test(document.querySelector('.sj-passo')?.textContent || ''), null, { timeout: 30000 });
  const f = await p.$$eval('.sj-c', (cs) => cs.map((c) => ['kind', 'date', 'title'].map((k) => c.querySelector(`[name=${k}]`).value))); ok('dois PDF já preenchidos', JSON.stringify(f) === JSON.stringify([['Exame', '2026-03-14', 'Ressonância magnética da mão'], ['Análises', '2026-05-02', 'Análises clínicas']]), f);
  ok('já não há cópia à espera', !(await espera())); await p.click('.sj [type=submit]'); await p.waitForSelector('.sj', { state: 'detached' });
  const g = await p.evaluate(async () => { const { db } = await import('./js/db.js'), o = []; for (const k of await db.chaves('saude')) if (/^doc:/.test(k)) o.push((await db.get('saude', k)).files[0].name); return o.sort(); }); ok('guardados com o nome certo', g.join() === 'Ressonância à mão.pdf,analises.pdf', g);

  await partilha({ title: 'Um artigo', url: 'https://example.com/a' }, []); await p.waitForSelector('.share-dialog'); ok('texto e ligações como dantes', /Um artigo/.test(await p.inputValue('#share-text')) && /example\.com/.test(await p.textContent('.share-link'))); ok('sem PDF não abre a Saúde', !(await p.$('.sj')));
  // Um PDF que ninguém foi buscar apaga-se.
  await p.evaluate(async () => { const c = await caches.open('fortyplanner-partilha'); await c.put('./__partilha/0', new Response('x', { headers: { 'X-Nome': 'a.pdf', 'X-Hora': String(Date.now() - 16 * 60000) } })); }); await p.goto('http://localhost:8765/#/inicio'); await p.reload();
  await p.waitForFunction(async () => !(await caches.has('fortyplanner-partilha')), null, { timeout: 20000 }).then(() => ok('o esquecido apaga-se', true), () => ok('o esquecido apaga-se', false));
  ok('nada saiu do aparelho', !saiu.some((x) => /Ressonância|Monte Azul|Glicose/i.test(x)), saiu); ok('sem erros', !errs.length, errs);
  await b.close(); console.log(mal ? mal + ' falhas' : 'tudo certo'); process.exit(mal ? 1 : 0);
})().catch((e) => { console.log('FALHA', e.message); process.exit(1); });
