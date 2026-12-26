// O que o médico pede com prazo (aviso só com um «sim») e «quanto tinha de colesterol?», tudo no aparelho. Dados inventados.
const { chromium } = require('playwright');
(async () => {
  let mal = 0; const ok = (n, c, x) => { console.log((c ? 'OK   ' : 'FALHA ') + n, c ? '' : JSON.stringify(x)); if (!c) mal++; };
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] }), errs = [], fora = [];
  const ctx = await b.newContext({ viewport: { width: 412, height: 915 }, locale: 'pt-PT', timezoneId: 'Europe/Lisbon' });
  await ctx.route(/^https:/, (r) => { fora.push(r.request().url() + ' ' + (r.request().postData() || '')); return r.abort(); });
  const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message)); await p.clock.install({ time: new Date('2026-12-26T14:00:00Z') });
  const diz = (f) => p.evaluate(async (x) => { const r = await (await import('./js/voz.js')).responder(x); return { ...r, painel: !!r.painel }; }, f), sabe = async (f, re) => { const r = await diz(f), t = r.curto || r.text; ok(`${f} → ${t.slice(0, 90)}`, re.test(t), t); return r; };
  const foto = (n) => (process.env.FOTOS ? p.screenshot({ path: `${process.env.FOTOS}/${n}.png` }) : null);
  await p.goto('http://localhost:8765/#/inicio'); await p.waitForSelector('.voz-btn');

  // As datas que se tiram da frase
  const L = await p.evaluate(async () => { const { pedidoDe } = await import('./js/vg-pedido.js'), { LER } = await import('./js/voz.js'), a = new Date(2026, 11, 26, 14); return [
    'o médico disse para repetir a análise daqui a seis meses', 'a doutora mandou-me voltar em março', 'o cardiologista marcou consulta para 12 de fevereiro', 'o médico quer que repita as análises todos os anos', 'tenho de voltar lá dentro de duas semanas', 'fazer uma ecografia em três meses', 'a doutora disse que não preciso de voltar em março', 'o médico disse que estou melhor do que em março', 'o médico disse que a operação foi em março', 'disse para ir controlando a tensão, que está a 12/8', 'o médico disse que posso nadar', 'não preciso de repetir, mas volto em abril', 'controlo anual'
  ].map((x) => { const q = pedidoDe(x, LER, a); return q ? q.k + q.tipo : null; }); });
  ok('datas certas', JSON.stringify(L) === JSON.stringify(['2027-06-26m', '2027-03-01m', '2027-02-12v', '2027-12-26m', '2027-01-09p', '2027-03-26m', null, null, null, null, null, '2027-04-01m', '2027-12-26m']), L);

  await p.evaluate(() => { location.hash = '#/gold'; }); await p.waitForSelector('.keypad'); const pin = async () => { for (const k of '123456') await p.click(`[data-k="${k}"]`); await p.waitForTimeout(400); }; await pin(); await pin(); await p.waitForSelector('#gd-form');
  await p.evaluate(async () => {
    const { db } = await import('./js/db.js'), s = (k, v) => db.set('saude', k, v), v = (name, unit, value, date, min, max) => s(`valor:${name}${date}`, { id: `valor:${name}${date}`, type: 'valor', name, unit, value, date, min, max });
    await s('gold:perfil', { type: 'gold', altura: 175, meta: 75, inicio: 90, inicioEm: '2026-12-01', ativ: {}, zonas: [], sistema: '', nome: 'Rui Exemplo' }); await s('gold:peso:2026-12-20', { type: 'gold', kg: 89 }); await s('gold:perguntas', { type: 'gold', lista: [{ q: 'Quando repito o exame?', r: '' }] });
    await s('consulta:a', { id: 'consulta:a', type: 'consulta', specialty: 'Cardiologia', date: '2026-12-26', time: '10:00', place: '', notify: '1', notes: '' });
    await v('Colesterol total', 'mg/dL', 230, '2025-03-10', null, 190); await v('Colesterol total', 'mg/dL', 212, '2026-11-12', null, 190); await v('Colesterol LDL', 'mg/dL', 110, '2026-11-12', null, 116); await v('Glicose', 'mg/dL', 92, '2026-11-12', 70, 110); await v('Hemoglobina', 'g/dL', 14.2, '2026-11-12', 13, 17);
  });
  const peds = () => p.evaluate(async () => (await (await import('./js/db.js')).db.chaves('saude')).filter((k) => /^gold:pedido:/.test(k)).map((k) => k.slice(12, 24)).sort());
  const avisos = (em) => p.evaluate(async (d) => (await (await import('./js/push.js')).buildAvisos(new Date(d))).filter((a) => /^fp-gp/.test(a.tag)).map((a) => [a.fire.toISOString().slice(0, 16), a.t + ' ' + a.b, a.u]), em);

  // Conversa: propõe, e só marca com um sim
  let r = await sabe('o médico disse para repetir a análise daqui a seis meses', /^Guardei no Gold 80, na consulta de Cardiologia\. Queres que te avise a 26 de junho\?$/); ok('espera pela resposta', r.espera && !(await peds()).length);
  await sabe('sim', /^Fica marcado: aviso-te um mês antes e a 26 de junho, .*Mais alguma coisa\?$/); ok('marcado', (await peds()).join() === '2027-06-26:m', await peds());
  await sabe('e mandou-me voltar em março', /avise a 1 de março\?/); await sabe('não', /^Está bem, sem aviso\. Mais alguma coisa\?/); ok('sem o sim não marca', (await peds()).length === 1);
  await sabe('marcou-me um exame para 12 de fevereiro', /avise a 12 de fevereiro\?/); await sabe('uma semana antes', /aviso-te a 5 de fevereiro/); await sabe('posso nadar', /^Guardei.*Mais alguma coisa/);
  await sabe('e volto daqui a dois meses', /26 de fevereiro\?/); await sabe('não, em abril', /1 de abril/); await sabe('anula', /anulado/i); ok('anula só o aviso', (await peds()).join() === '2027-02-05:p,2027-06-26:m', await peds());
  await sabe('o cardiologista disse que o coração está bom', /Mais alguma coisa/); await sabe('é tudo', /uma pergunta por responder/); await sabe('sim', /Quando repito/); await sabe('repetir daqui a um ano', /^Guardei\. Queres que te avise a 26 de dezembro/); await sabe('sim', /Fica marcado.*Não há mais perguntas/); ok('três avisos', (await peds()).length === 3, await peds());
  let a = await avisos('2027-06-20T10:00:00Z'); ok('avisa no dia, sem dizer nada de saúde', a.length === 1 && a[0][0] === '2027-06-26T09:00' && !/análise|médico|exame|saúde/i.test(a[0][1]) && a[0][2] === './#/gold/pedidos', a); a = await avisos('2027-05-20T10:00:00Z'); ok('e um mês antes', a.length === 1 && a[0][0].startsWith('2027-05-27'), a);

  // Os valores, com o Gold 80 aberto
  r = await sabe('quanto tinha de colesterol na última análise?', /^A 12 de novembro de 2026, o colesterol total estava em 212 mg\/dL\. Desceu 18 desde 10 de março de 2025, quando era 230\. Fica acima da referência do laboratório, que é até 190\. Na mesma análise: o colesterol LDL 110 mg\/dL\.$/); ok('em voz alta, a unidade por extenso', /212 miligramas por decilitro/.test(r.text), r.text);
  await sabe('e o LDL?', /colesterol LDL estava em 110.*primeiro valor/); await sabe('como está a minha glicose', /92 mg\/dL.*dentro da referência/); await sabe('e o colesterol total?', /212/); await sabe('e antes?', /10 de março de 2025.*230/);
  await sabe('como estava o meu colesterol em 2025', /10 de março de 2025.*230/); await sabe('o meu colesterol subiu?', /Desceu 18/); await sabe('qual foi a última hemoglobina', /hemoglobina estava em 14,2 g\/dL/); await sabe('quanto tenho de ferritina', /Não tenho nenhum valor guardado para a ferritina/); await sabe('como estão as minhas análises', /12 de novembro de 2026, com 4 valores\. Fora da referência do laboratório: o colesterol total 212/); await sabe('como está o colesterol da minha mãe', /Só guardo as tuas/);
  await sabe('tenho o colesterol alto, o que devo comer?', /equipa do Gold 80/); await sabe('o meu colesterol está a 240, é mau?', /212 mg/);
  await sabe('lembra-me de tomar a vitamina D amanhã às 9h', /agenda|Marquei/); const g = await p.evaluate(async () => { const { falaValores: f } = await import('./js/vg-valores.js'); return Promise.all(['o que é a ferritina', 'como baixar o colesterol', 'marca análises amanhã às 9h', 'qual é o valor normal da glicose', 'quando joga o Sporting', 'o que tenho hoje', 'tenho de comprar vitamina D'].map((x) => f(x))); }); ok('o resto segue o caminho de sempre', g.every((x) => x === null), g);

  // No ecrã
  await p.evaluate(() => { location.hash = '#/inicio'; }); await p.waitForTimeout(500);
  r = await sabe('qual é o meu colesterol', /Abre-o com o código/); ok('trancado, não diz valores', !/212|230/.test(JSON.stringify(r)) && r.go === '#/gold', r); await p.evaluate(() => { location.hash = '#/gold'; }); await p.waitForSelector('.keypad'); await pin(); await p.waitForSelector('#gd-resp'); ok('ao abrir, a resposta está lá', /212 mg\/dL/.test(await p.innerText('#gd-resp'))); await foto('resp');
  await p.click('[data-tab=consulta]'); await p.waitForSelector('#gd-pedidos'); ok('os pedidos em Consultas', (await p.$$('#gd-pedidos li')).length === 3 && /26 jun/.test(await p.innerText('#gd-pedidos')), await p.innerText('#gd-pedidos')); ok('nada sai do ecrã', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); await (await p.$('#gd-pedidos')).scrollIntoViewIfNeeded(); await foto('pedidos');
  await p.click('#gd-pedidos li:first-child [data-pedok]'); await p.waitForFunction(() => document.querySelectorAll('#gd-pedidos li').length === 2); await p.click('.an-barra button'); await p.waitForFunction(() => document.querySelectorAll('#gd-pedidos li').length === 3); ok('já tratei, e anula-se', true);
  const bt = '.gd-dl li:has-text("voltar em março") [data-pedir]'; ok('a frase recusada fica com um botão', /1 de março/.test(await p.innerText(bt)) && (await p.$$('[data-pedir]')).length === 2, await p.$$eval('[data-pedir]', (l) => l.map((x) => x.textContent))); await p.click(bt); await p.waitForFunction(() => document.querySelectorAll('#gd-pedidos li').length === 4); ok('o botão some depois de marcar', !(await p.$(bt)));
  await p.fill('#gd-df textarea', 'Repetir a ecografia em maio'); await p.click('#gd-df [type=submit]'); await p.waitForSelector('.gd-dl li:has-text("ecografia em maio") [data-pedir]'); await foto('disse-ped'); await p.click('#gd-pedidos li:first-child [data-pedm]'); await p.waitForSelector('dialog[open] [name=notes]'); ok('marcar leva a data e o pedido', /médico pediu/.test(await p.inputValue('dialog[open] [name=notes]')) && await p.inputValue('dialog[open] [name=date]') === '2027-02-05');
  await p.fill('dialog[open] [name=specialty]', 'Cardiologia').catch(() => {}); await p.click('dialog[open] [type=submit]'); await p.waitForFunction(() => document.querySelectorAll('#gd-pedidos li').length === 3); ok('ao marcar a consulta, o pedido sai', true);

  // Trancado: também marca, e fica cifrado
  await p.click('#gd-lock'); await p.waitForSelector('.keypad'); await sabe('a doutora disse para repetir o eletrocardiograma em setembro', /avise a 1 de setembro/); await sabe('sim, avisa-me', /Fica marcado/); const n = await peds(); ok('marca trancado', n.includes('2027-09-01:m'), n);
  const cru = await p.evaluate(async () => JSON.stringify((await (await import('./js/db.js')).db.crus('saude')).filter(([k]) => /^gold:pedido/.test(k)))); ok('fica cifrado', !/eletro|análise|repetir/i.test(cru)); ok('não fica na lista do que não percebeu', !/colesterol|ferritina|repetir/.test(await p.evaluate(async () => JSON.stringify(await (await import('./js/vg-falhas.js')).falhas()))));
  ok('nada foi à rede', !fora.some((u) => /colest|ferrit|glicose|repetir|m%C3%A9dico|médico|212/i.test(u)), fora); ok('sem erros', !errs.length, errs);
  await b.close(); process.exit(mal ? 1 : 0);
})();
