// Angel: uma coisa guardada na memória com um mês ou um dia dá um aviso. Datas, avisos com a app aberta e fechada, mudar e tirar. Dados inventados.
const { chromium } = require('playwright');
(async () => {
  let mal = 0; const ok = (n, c, x) => { console.log((c ? 'OK   ' : 'FALHA ') + n, c ? '' : JSON.stringify(x)); if (!c) mal++; };
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] }), errs = [], fora = [];
  const ctx = await b.newContext({ viewport: { width: 412, height: 915 }, locale: 'pt-PT', timezoneId: 'Europe/Lisbon', permissions: ['clipboard-read', 'clipboard-write'] });
  await ctx.route(/^https:/, (r) => { fora.push(r.request().url() + ' ' + (r.request().postData() || '')); return r.abort(); });
  const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message)); await p.clock.install({ time: new Date('2026-12-26T14:00:00Z') });
  const diz = (f) => p.evaluate(async (x) => { const r = await (await import('./js/voz.js')).responder(x); return { ...r, painel: !!r.painel }; }, f), sabe = async (f, re) => { const r = await diz(f); ok(f, re.test(r.text), r.text); return r; };
  const foto = (n) => (process.env.FOTOS ? p.screenshot({ path: `${process.env.FOTOS}/${n}.png` }) : null);
  await p.goto('http://localhost:8765/#/inicio'); await p.waitForSelector('.voz-btn');
  // Hoje é sábado, 26 de dezembro de 2026
  const Q = [['o carro vai à inspeção em março', '2027-03-01m'], ['o seguro da casa acaba no início de fevereiro', '2027-02-01m'], ['a obra é no fim de abril', '2027-04-20m'], ['tenho de entregar os papéis até março', '2027-02-01m'], ['tenho de entregar os papéis até janeiro', '2027-01-01m'], ['o contrato muda em março de 2028', '2028-03-01m'],
    ['a garantia do frigorífico termina a 12 de maio', '2027-05-12v'], ['a garantia termina a 12 de maio de 2029', '2029-05-12v'], ['a Rita faz anos a 3 de junho', '2027-06-03va'], ['pago o condomínio todos os anos em março', '2027-03-01ma'], ['a revisão é no próximo mês', '2027-01-01m'], ['a revisão é daqui a dois meses', '2027-02-26v'], ['o passaporte acaba em 2028', '2028-01-01m'], ['o técnico vem amanhã', '2026-12-27'], ['o técnico vem na quinta', '2026-12-31v'], ['a entrega é no dia 30', '2026-12-30v'], ['a entrega é a 5/2', '2027-02-05v'], ['comprei o seguro e acaba em março', '2027-03-01m'], ['a inspeção é em dezembro', 'ja'],
    ['comprei o frigorífico em março', ''], ['o carro foi à inspeção em março', ''], ['a garagem fica na Rua 25 de Abril', ''], ['a chave está na segunda gaveta', ''], ['o trator está na quinta', ''], ['o tamanho dos filtros é 35', ''], ['a Rita nasceu a 12 de março de 1980', ''], ['o lixo passa todas as semanas na quinta-feira', ''], ['a fatura de março está na gaveta', ''], ['a garantia acabou em março de 2020', ''], ['o meu tamanho é 42', ''], ['a chave suplente está na gaveta', ''], ['o carro está hoje na oficina', '']];
  const r = await p.evaluate(async (xs) => { const { lerQuando } = await import('./js/vg-quando.js'), { LER } = await import('./js/voz.js'); return xs.map(([t]) => { const q = lerQuando(t, LER); return !q ? '' : q.ja ? 'ja' : q.k + (q.mes ? 'm' : '') + (q.v ? 'v' : '') + (q.anual ? 'a' : ''); }); }, Q);
  Q.forEach(([t, e], i) => ok(`${t}: ${e || 'sem aviso'}`, r[i] === e, r[i]));

  let x = await sabe('lembra-te que o carro vai à inspeção em março', /^Fica guardado: «o carro vai à inspeção em março»\. Aviso-te a 1 de março, às 9 da manhã\. Para o aviso chegar com a app fechada/); ok('pode tirar-se logo', x.links[0].q === 'sem aviso');
  await sabe('lembra-te que a garantia termina a 12 de maio', /Aviso-te na véspera à noite e a 12 de maio, às 9 da manhã\.$/); await sabe('sem aviso', /sem aviso/);
  await sabe('lembra-te que o seguro da casa muda em abril', /1 de abril/); await sabe('avisa-me antes, a 15 de fevereiro', /Aviso-te a 15 de fevereiro/); await sabe('lembra-te que a chave suplente está na gaveta', /Quando precisares, pergunta-me/); await sabe('lembra-te que a festa é em dezembro', /Já estamos em dezembro/);
  await sabe('avisa-me da reunião amanhã às 10h', /10:00/); x = await sabe('o que te pedi para guardar', /5 coisas/); const ps = x.links.map((y) => y.passo).join('|'); ok('a lista diz quando avisa', /março \(aviso a 1 de março\)/.test(ps) && /abril \(aviso a 15 de fevereiro\)/.test(ps) && !/maio \(aviso/.test(ps), ps);
  await sabe('quando é a inspeção do carro', /em março/);

  // Os que já lá estavam, de antes de haver avisos
  await p.evaluate(async () => { const { db } = await import('./js/db.js'); await db.set('settings', 'angel:mem:velho', { t: 'a caldeira tem revisão em fevereiro', em: Date.parse('2026-12-20T10:00:00Z') }); });
  const ev = await p.evaluate(async () => (await import('./js/vg-memoria.js')).eventosMem()); ok('as antigas também avisam', ev.some((e) => e.id === 'mem-velho' && e.date === '2027-02-01'), ev); ok('três avisos ao todo', ev.length === 3, ev.map((e) => e.date));

  // App fechada: a lista que vai para o servidor de avisos
  const av = (d) => p.evaluate(async (y) => (await (await import('./js/push.js')).buildAvisos(new Date(y))).filter((a) => /mem-/.test(a.tag)).map((a) => [a.fire.toISOString(), a.t, a.b]), d);
  const m = await av('2027-02-25T10:00:00Z'); ok('a 1 de março, às 9h', m.length === 1 && m[0][0] === '2027-03-01T09:00:00.000Z' && m[0][1] === 'O carro vai à inspeção em março' && /Pediste-me/.test(m[0][2]), m);
  await sabe('lembra-te que o jardineiro vem a 5 de janeiro', /véspera/); const j = await av('2026-12-27T10:00:00Z'); ok('véspera às 20h e no dia às 9h', j.length === 2 && j.some((a) => a[0] === '2027-01-04T20:00:00.000Z' && /É amanhã/.test(a[2])) && j.some((a) => a[0] === '2027-01-05T09:00:00.000Z' && /É hoje/.test(a[2])), j);

  // App aberta: aparece uma vez, mesmo que só se abra dois dias depois
  const toca = (d) => p.evaluate(async (y) => (await (await import('./js/eventos.js')).checkLembretes(new Date(y))).filter(([e]) => /^mem-/.test(e.id)).map(([e]) => e.id.endsWith('-v') + ' ' + e.title), d);
  ok('na véspera à noite', (await toca('2027-01-04T20:05:00Z')).join() === 'true O jardineiro vem a 5 de janeiro'); const h = await toca('2027-01-05T09:05:00Z'); ok('no dia, só o do dia', h.join() === 'false O jardineiro vem a 5 de janeiro', h);
  const t3 = await toca('2027-03-03T18:00:00Z'); ok('o do mês ainda aparece a 3 de março', t3.length === 1 && /inspeção/.test(t3[0]), t3); await p.waitForTimeout(500); ok('vê-se no ecrã', /inspeção em março/.test(await p.innerText('.ev-toast')) && /Pediste-me/.test(await p.innerText('.ev-toast'))); await foto('aviso'); ok('e não se repete', (await toca('2027-03-04T10:00:00Z')).length === 0); ok('uma semana depois já não', (await toca('2027-02-10T10:00:00Z')).length === 0);

  await sabe('esquece a inspeção do carro', /Esqueci/); ok('esquecida, já não avisa', (await av('2027-02-25T10:00:00Z')).length === 0); await sabe('anula', /anulado/); ok('anulado, volta a avisar', (await av('2027-02-25T10:00:00Z')).length === 1);
  ok('nada saiu do aparelho', !fora.some((u) => /inspe|garantia|seguro|jardineiro|caldeira/i.test(decodeURIComponent(u))), fora); ok('sem erros', !errs.length, errs);
  await b.close(); process.exit(mal ? 1 : 0);
})();
