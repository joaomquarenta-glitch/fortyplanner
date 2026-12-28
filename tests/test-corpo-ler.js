// Saúde > Corpo lê os relatórios no aparelho: marca o corpo, põe por datas e diz o que se pode e não pode. Tudo inventado; sem internet.
const { chromium } = require('playwright'), path = require('path'), { pathToFileURL } = require('url');
let mal = 0; const ok = (n, c, x) => { console.log((c ? 'OK   ' : 'FALHA ') + n, c ? '' : JSON.stringify(x)); if (!c) mal++; };
function pdf(linhas) {
  const e = (s) => s.replace(/[\\()]/g, '\\$&'), corpo = 'BT /F1 11 Tf\n' + linhas.map((l, i) => `1 0 0 1 50 ${790 - i * 20} Tm (${e(l)}) Tj`).join('\n') + '\nET';
  const o = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>', '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>', `<< /Length ${corpo.length} >>\nstream\n${corpo}\nendstream`, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>'];
  let s = '%PDF-1.4\n'; const pos = o.map((x, i) => { const p = s.length; s += `${i + 1} 0 obj\n${x}\nendobj\n`; return p; }), x = s.length;
  s += `xref\n0 6\n0000000000 65535 f \n${pos.map((p) => String(p).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${x}\n%%EOF`; return Buffer.from(s, 'latin1').toString('base64');
}
const DOCS = [
  { id: 'doc:t1', kind: 'Operação', title: 'Relatório cirúrgico', date: '2021-05-12', l: ['HOSPITAL DO MONTE AZUL', 'Data da cirurgia: 10/05/2021', 'Diagnóstico: Hérnia discal L4-L5.', 'Procedimento: Artrodese L4-L5 com parafusos pediculares e barras.', 'Não deve pegar em pesos superiores a 6 kg.', 'Pode caminhar todos os dias.'] },
  { id: 'doc:t2', kind: 'Exame', title: 'Ressonância magnética da coluna', date: '2025-02-01', l: ['Data do exame: 01/02/2025', 'Protusão discal posterior em C5-C6, sem compressão medular.', 'Status pós artrodese L4-L5.', 'Sem sinais de estenose do canal.'] },
  { id: 'doc:t3', kind: 'Exame', title: 'Ressonância da coluna lombar', date: '2020-11-02', l: ['Data do exame: 02/11/2020', 'Volumosa hérnia discal L4-L5.'] },
  { id: 'doc:t4', kind: 'Relatório médico', title: 'Consulta de teste', date: '2024-01-10', l: ['Data da consulta: 10/01/2024', 'Antecedentes: meniscectomia em 2012.', 'Proposto para cirurgia ao ombro esquerdo.', 'Deve evitar esforços e desportos de impacto.', 'Doente refere dor com o exercício.'] },
  { id: 'doc:t5', kind: 'Análises', title: 'Análises clínicas', date: '2025-03-01', l: ['Hérnia discal L5-S1'] }
];
async function contas() {
  const M = await import(pathToFileURL(path.resolve(__dirname, '../js/corpo-ler.js'))), C = await import(pathToFileURL(path.resolve(__dirname, '../js/corpo-conselhos.js')));
  for (const [f, q] of [['C5-C6', 'C5-C6'], ['C5-6 e C6-7', 'C5-C6 C6-C7'], ['artrodese C4 a C7', 'C4-C5 C5-C6 C6-C7'], ['D11/D12', 'T11-T12'], ['L4-L5 e L5-S1', 'L4-L5 L5-S1'], ['nódulo com 5-6 mm', ''], ['T2 e T1', '']]) ok('vértebras: ' + f, M.niveisDe(f).join(' ') === q, M.niveisDe(f));
  const le = (t, d = {}) => M.leRelatorio(t, { id: 'x', kind: 'Exame', title: 'Exame', date: '2024-01-01', ...d }, '2026-12-28'), obra = (t) => le(t).obras.map((o) => o.id + ':' + o.zonas.join('+') + ':' + (o.quando || '')).join();
  for (const [t, q] of [['Operado ao joelho direito em março de 2015.', 'geral:joelho-d:2015-03'], ['Proposto para artrodese L4-L5.', ''], ['Sem antecedentes de discectomia cervical.', ''], ['Colecistectomia em 2016.', 'abdomen:barriga:2016'], ['Prótese total da anca esquerda.', 'protese:anca-e:'], ['Meniscectomia bilateral em 2010.', 'artroscopia:joelho-d+joelho-e:2010'], ['Aguarda cirurgia ao ombro direito.', ''], ['Pai operado ao coração em 2010.', ''], ['Colecistectomia prévia não referida.', ''], ['ECOGRAFIA DO JOELHO ESQUERDO\nSinais de meniscectomia prévia.', 'artroscopia:joelho-e:']]) ok('operação: ' + t, obra(t) === q, obra(t));
  ok('achado negado não conta', !le('Sem sinais de hérnia discal L4-L5.').achados.length); ok('achado sem zona não se inventa', !le('Hérnia discal.').achados.length);
  for (const [t, q] of [['nao deve levantar pesos', 'nao'], ['nao carregar pesos superiores a 7kg', 'nao'], ['caminhadas diarias progressivas', 'cuidado'], ['pode retomar a atividade fisica', 'sim'], ['recomenda-se natacao com moderacao', 'cuidado'], ['refere dor com o exercicio', ''], ['perda de peso de 5 kg', '']]) ok('conselho: ' + t, M.conselhoDe(t) === q, M.conselhoDe(t));
  ok('«máx.» não parte a frase', le('Mantém restrição de cargas (máx. 7 kg) e não deve correr.').disse.length === 1);
  // O que está ao lado e não foi operado continua a contar; o que foi operado passa a história.
  const op = { doc: { id: 'a', kind: 'Operação', title: 'Op' }, r: le('Data da cirurgia: 10/05/2021\nDiscectomia C5-C6 com placa e cage.', { id: 'a', kind: 'Operação' }) }, ant = { doc: { id: 'b', kind: 'Exame', title: 'RM' }, r: le('Data do exame: 01/03/2021\nHérnia discal C5-C6.', { id: 'b' }) }, lado = { doc: { id: 'c', kind: 'Exame', title: 'RM' }, r: le('Data do exame: 01/03/2021\nHérnia discal C3-C4.', { id: 'c' }) };
  ok('operado depois do exame', M.juntaTudo([op, ant]).achados[0].antes === true); ok('nível ao lado continua', M.juntaTudo([op, lado]).achados[0].antes === false);
  const R = M.juntaTudo([{ doc: { id: 'd', kind: 'Relatório médico', title: 'Carta' }, r: le('Pode retomar o exercício físico.') }]), c = C.conselhos({ R, L: { exercicio: 'nao', pesoMax: 5, quem: 'X', evitar: [] }, hoje: '2026-12-28' }), t = (xs) => xs.map((x) => x.t).join(' ');
  ok('um relatório nunca passa por cima do limite do médico', !/retomar/.test(t(c.sim)) && /retomar/.test(t(c.cuidado)) && /exercício físico/.test(t(c.nao)) && !/Caminhar/.test(t(c.sim)), c);
}
async function ecra(b, nome, viewport) {
  const N = (s) => nome + ': ' + s, errs = [], fora = [], ctx = await b.newContext({ viewport, locale: 'pt-PT', timezoneId: 'Europe/Lisbon', reducedMotion: 'reduce', deviceScaleFactor: process.env.FOTOS ? 2 : 1 });
  await ctx.route(/^https:/, (r) => { fora.push(r.request().url() + ' ' + (r.request().postData() || '')); return r.abort(); });
  const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message)); const foto = async (n, q) => { if (process.env.FOTOS) await (q ? p.locator(q) : p).screenshot({ path: `${process.env.FOTOS}/${nome}-${n}.png` }); };
  await p.goto('http://localhost:8765/#/saude'); await p.waitForSelector('.keypad'); const pin = async () => { for (const k of '123456') await p.click(`[data-k="${k}"]`); await p.waitForTimeout(400); }; await pin(); await pin();
  await p.click('[data-tab=corpo]'); await p.waitForSelector('.cp-dat'); ok(N('sem relatórios, diz o que fazer'), /Ainda não há relatórios/.test(await p.textContent('.cp-dat')));
  await p.click('.cp-dat [data-tab=docs]'); await p.waitForSelector('.sd-docs-head'); ok(N('leva aos relatórios'), true);
  await p.evaluate(async (ds) => { const { db } = await import('./js/db.js'); for (const d of ds) { const blob = new Blob([Uint8Array.from(atob(d.pdf), (c) => c.charCodeAt(0))], { type: 'application/pdf' }); await db.set('saude', d.id, { id: d.id, type: 'doc', kind: d.kind, title: d.title, date: d.date, notes: '', files: [{ name: d.id + '.pdf', mime: 'application/pdf', size: blob.size, blob }] }); } }, DOCS.map((d) => ({ ...d, l: 0, pdf: pdf(d.l) })));
  await p.click('.sd [data-tab=resumo]'); await p.click('.sd [data-tab=corpo]');
  await p.waitForFunction(() => /4 de 4 relatórios lidos/.test(document.querySelector('.cp-dat')?.textContent || '') && document.querySelector('.cp-lendo').hidden, null, { timeout: 60000 });
  const li = await p.locator('.cp-tempo li').evaluateAll((xs) => xs.map((x) => [x.querySelector('b').textContent, x.querySelector('.cp-ir span').textContent, x.className].join('|')));
  ok(N('por datas, do mais recente para o mais antigo'), li.length === 4 && /Hérnia ou disco.*C5-C6/.test(li[0]) && /Fixação.*L4-L5.*obra/.test(li[1]) && /Hérnia ou disco.*antes/.test(li[2]) && /artroscopia.*Joelho.*obra/.test(li[3]), li);
  ok(N('a data do relatório ganha à da ficha'), /guardaste.*2021.*relatório diz.*2021/.test(await p.textContent('.cp-dat')) && /10 (de )?mai/i.test(await p.textContent('.cp-tempo li:nth-child(2) time')), await p.textContent('.cp-tempo li:nth-child(2) time'));
  ok(N('análises não entram'), !/L5-S1/.test(await p.textContent('.cp-dat'))); ok(N('proposta de operação não é operação'), !/Ombro/.test(await p.textContent('.cp-dat')));
  await p.click('[data-cp=lado][data-l=d]'); await p.waitForFunction(() => /Joelho direito/.test(document.querySelector('.cp-tempo').textContent)); ok(N('o lado escolhido fica'), await p.locator('[data-cp=lado]').count() === 0);

  await p.waitForSelector('.cp-palco.pronto', { timeout: 60000 }); await p.waitForSelector('.cp-ponto'); ok(N('pontos: duas operações e um achado'), await p.locator('.cp-ponto:not(.achado)').count() === 2 && await p.locator('.cp-ponto.achado').count() === 1);
  await foto('corpo', '.cp-palco'); await p.evaluate(() => document.querySelector('.cp-ponto[data-z=lombar]').click()); await p.waitForSelector('.cp-ficha [data-cp=certo]'); await p.waitForSelector('.cp-nome', { timeout: 60000 }); const nomes = await p.locator('.cp-nome').allTextContents();
  ok(N('vértebras e material vindos do relatório'), ['L4', 'L5', 'Barras', 'Parafusos'].every((n) => nomes.includes(n)) && !nomes.includes('Cilindro'), nomes); const f = await p.textContent('.cp-ficha'); ok(N('ficha traz a frase do relatório'), /«Procedimento: Artrodese L4-L5/.test(f) && /Confirma se está certo/.test(f), f); await p.waitForTimeout(500); await foto('zona', '.cp-palco');
  await p.evaluate(() => document.querySelector('.cp-ficha [data-cp=certo]').click()); await p.waitForFunction(() => !document.querySelector('.cp-ficha [data-cp=certo]')); const op = await p.evaluate(async () => { const { db } = await import('./js/db.js'); return (await db.all('saude')).filter(([k]) => k.startsWith('corpo:op:')).map((x) => x[1]); });
  ok(N('confirmar guarda a operação'), op.length === 1 && op[0].zona === 'lombar' && op[0].niveis.join() === 'L4-L5' && op[0].montagem === 'parafusos' && op[0].data === '2021-05-10', op);
  await p.evaluate(() => document.querySelector('.cp-ficha [data-cp=fecha]').click());

  const col = (k) => p.textContent('.cp-c.' + k); ok(N('não posso, com a frase do médico'), /6 kg/.test(await col('nao')) && /desportos de impacto/.test(await col('nao')) && /Relatório cirúrgico/.test(await col('nao')), await col('nao')); ok(N('posso caminhar, está escrito'), /«Pode caminhar todos os dias\.»/.test(await col('sim')), await col('sim'));
  await p.click('#cp-posso [data-cp=limites]'); await p.waitForSelector('.cp-dlg[open]'); await p.fill('.cp-dlg [name=pesoMax]', '3'); await p.check('.cp-dlg [name=exercicio][value=nao]', { force: true }); await p.click('.cp-dlg [type=submit]'); await p.waitForFunction(() => /mais de 3 kg/.test(document.querySelector('.cp-c.nao')?.textContent || ''));
  ok(N('o limite do médico manda'), !/caminhar/i.test(await col('sim')) && /mais apertado/.test(await col('cuidado')), await col('sim')); ok(N('a página não sai para o lado'), await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)); await p.waitForTimeout(300); await foto('posso', '#cp-posso'); await foto('datas', '.cp-dat');

  await p.evaluate(() => document.querySelector('.cp-ponto.achado').click()); await p.waitForSelector('.cp-ficha .cp-lidos summary'); await p.waitForFunction(() => /C5.*C6/.test([...document.querySelectorAll('.cp-nome')].map((x) => x.textContent).join())); ok(N('vértebras do achado com nome'), true); await p.waitForTimeout(400); await foto('achado', '.cp-palco'); await p.evaluate(() => { document.querySelector('.cp-lidos details').open = true; document.querySelector('.cp-lidos [data-cp=tira]').click(); });
  await p.waitForFunction(() => !document.querySelector('.cp-ponto.achado')); ok(N('o que não está certo sai do corpo'), !/C5-C6/.test(await p.textContent('.cp-tempo'))); await p.click('[data-cp=repoe]'); await p.waitForSelector('.cp-ponto.achado', { state: 'attached' }); ok(N('e pode voltar'), true);
  await p.click('.cp-tempo [data-cp=doc] >> nth=0'); await p.waitForFunction(() => document.querySelector('dialog[open]:not(.cp-dlg)')); ok(N('abre o relatório de onde veio'), true); await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));
  ok(N('cifrado no aparelho'), await p.evaluate(() => new Promise((s) => { const r = indexedDB.open('fortyplanner'); r.onsuccess = () => { const q = r.result.transaction('saude').objectStore('saude').getAll(); q.onsuccess = () => s(!/Artrodese|desportos de impacto/.test(JSON.stringify(q.result))); }; })));
  ok(N('nada saiu do aparelho'), !fora.some((x) => /artrodese|hérnia|kg|planner-gold/i.test(x)), fora); ok(N('sem erros'), !errs.length, errs); await ctx.close();
}
(async () => {
  await contas(); const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  await Promise.all([['telemóvel', { width: 412, height: 915 }], ['computador', { width: 1440, height: 900 }]].map(([n, v]) => ecra(b, n, v)));
  await b.close(); console.log(mal ? mal + ' falhas' : 'tudo certo'); process.exit(mal ? 1 : 0);
})().catch((e) => { console.log('FALHA', e.message); process.exit(1); });
