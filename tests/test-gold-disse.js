// O que o médico disse: conta-se à Angel ou escreve-se no Gold 80, ao lado das perguntas. A IA de fora nunca o vê; a equipa só com um sim. Dados inventados.
const { chromium } = require('playwright');
(async () => {
  let mal = 0; const ok = (n, c, x) => { console.log((c ? 'OK   ' : 'FALHA ') + n, c ? '' : JSON.stringify(x)); if (!c) mal++; };
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] }), errs = [], fora = [];
  const ctx = await b.newContext({ viewport: { width: 412, height: 915 }, locale: 'pt-PT', timezoneId: 'Europe/Lisbon', permissions: ['clipboard-read', 'clipboard-write'] });
  await ctx.route(/^https:/, (r) => { fora.push(r.request().url() + ' ' + (r.request().postData() || '')); return r.abort(); });
  const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message)); await p.clock.install({ time: new Date('2026-12-26T14:00:00Z') });
  const diz = (f) => p.evaluate(async (x) => { const r = await (await import('./js/voz.js')).responder(x); return { ...r, painel: !!r.painel }; }, f), sabe = async (f, re) => { const r = await diz(f); ok(f, re.test(r.text), r.text); return r; };
  const foto = (n) => (process.env.FOTOS ? p.screenshot({ path: `${process.env.FOTOS}/${n}.png` }) : null);
  await p.goto('http://localhost:8765/#/inicio'); await p.waitForSelector('.voz-btn'); await sabe('o médico disse que posso nadar', /primeiro diz-me quem és/);
  await p.evaluate(() => { location.hash = '#/gold'; }); await p.waitForSelector('.keypad'); const pin = async () => { for (const k of '123456') await p.click(`[data-k="${k}"]`); await p.waitForTimeout(400); }; await pin(); await pin(); await p.waitForSelector('#gd-form');
  await p.evaluate(async () => {
    const { db } = await import('./js/db.js'), s = (k, v) => db.set('saude', k, v), c = (id, specialty, date, time) => s('consulta:' + id, { id: 'consulta:' + id, type: 'consulta', specialty, date, time, place: '', notify: '1', notes: 'Levar papéis' });
    await s('gold:perfil', { type: 'gold', altura: 175, meta: 75, inicio: 90, inicioEm: '2026-12-01', ativ: {}, zonas: [], sistema: '', nome: 'Rui Exemplo', ia: 'sim' }); await s('gold:peso:2026-12-20', { type: 'gold', kg: 89 }); await s('gold:perguntas', { type: 'gold', lista: [{ q: 'Posso caminhar?', r: '' }, { q: 'Já respondida?', r: 'Sim' }, { q: 'Que exames faltam?', r: '' }] });
    await c('a', 'Cardiologia', '2026-12-26', '10:00'); await c('b', 'Nutrição', '2026-12-18', '10:00'); await c('f', 'Ortopedia', '2027-01-10', '10:00');
  });
  const tudo = () => p.evaluate(async () => { const { db } = await import('./js/db.js'); const l = await db.all('saude'); return { d: l.filter(([k]) => /^gold:disse:/.test(k)).map(([k, v]) => [k, v.t]), q: l.find(([k]) => k === 'gold:perguntas')[1].lista, c: Object.fromEntries(l.filter(([k]) => /^consulta:/.test(k)).map(([k, v]) => [k, v])) }; });
  const av = () => p.evaluate(async () => (await (await import('./js/push.js')).buildAvisos()).filter((a) => /^fp-sd/.test(a.tag)).map((a) => [a.fire.toISOString(), a.t + ' ' + a.b, a.u]));
  let a = await av(); ok('às 20h do dia convida a contar, sem dizer nada de saúde', a.some((x) => x[0] === '2026-12-26T20:00:00.000Z' && x[2] === './#/gold/disse') && !/cardio|consulta/i.test(JSON.stringify(a.map((x) => x[1]))), a);

  // Conversa com o Gold 80 aberto
  let r = await sabe('o cardiologista disse que o coração está bom', /Guardei no Gold 80, na consulta de Cardiologia\. Mais alguma coisa\?/); ok('fica à espera', r.espera); await sabe('e para repetir a análise daqui a seis meses', /Guardei/);
  let t = await tudo(); ok('as duas frases na consulta certa', t.d.length === 2 && t.d.every(([k]) => k.startsWith('gold:disse:consulta:a:')) && t.d.some(([, v]) => v === 'O cardiologista disse que o coração está bom'), t.d);
  await sabe('é tudo', /2 perguntas por responder/); await sabe('sim', /^Posso caminhar\? O que te disse\?/); await sabe('sim, meia hora por dia em piso plano', /^Guardei\. Que exames faltam\?/); await sabe('não perguntei', /Não há mais perguntas/);
  t = await tudo(); ok('a resposta fica ao lado da pergunta', t.q[0].r === 'Sim, meia hora por dia em piso plano' && t.q[1].r === 'Sim' && t.q[2].r === '', t.q); await sabe('que horas são', /São/); ok('o que vem a seguir já não é para lá', (await tudo()).d.length === 2);
  await sabe('a nutricionista mandou-me beber mais água', /na consulta de Nutrição/); await sabe('anula', /anulado/i); ok('anula-se', (await tudo()).d.length === 2);
  await sabe('já fui à consulta', /O que te disseram/); await sabe('marca jantar amanhã às 20h', /Marquei/); ok('uma ordem sai da conversa', (await tudo()).d.length === 2);
  await sabe('quero contar-te o que o médico disse', /O que te disseram/); await sabe('não', /Quando quiseres/); await sabe('o médico da minha mãe disse que ela está melhor', /outra pessoa/); r = await sabe('o que disse o cardiologista', /Vou abrir/); ok('abre no sítio', r.go === '#/gold/disse');
  await sabe('marca consulta no cardiologista na sexta às 10h', /Marquei/); await sabe('lembra-te que o médico da Rita é o doutor Silva', /Fica guardado/); await sabe('o que levo à consulta?', /Gold 80/); ok('nada disto foi parar à Saúde', (await tudo()).d.length === 2);

  // No ecrã
  await p.evaluate(() => { location.hash = '#/inicio'; }); await p.waitForTimeout(500); await p.evaluate(() => { location.hash = '#/gold/disse'; }); await p.waitForSelector('.keypad, #gd-disse'); if (await p.$('.keypad')) await pin(); await p.waitForSelector('#gd-disse');
  ok('abre em Consultas, à vista', await p.getAttribute('[data-tab=consulta]', 'aria-selected') === 'true' && await p.$eval('#gd-disse', (e) => { const y = e.getBoundingClientRect().top; return y >= 0 && y < 500; })); t = await tudo(); ok('a consulta contada fica feita, e o resto igual', t.c['consulta:a'].done === true && t.c['consulta:a'].notes === 'Levar papéis' && !t.c['consulta:b'].done, t.c); ok('já não convida', !(await av()).some((x) => /T20/.test(x[0]) && x[0].startsWith('2026-12-26')));
  ok('pergunta pela que falta contar', /Como correu a consulta de Nutrição/.test(await p.innerText('#gd-disse h2'))); await foto('disse'); await p.fill('#gd-df textarea', 'O Dr. Silva disse ao Rui para comer mais legumes'); await p.evaluate(() => dispatchEvent(new CustomEvent('fp-sync', { detail: { stores: ['saude'] } }))); await p.waitForTimeout(1500); ok('uma sincronização não apaga o que se está a escrever', /legumes/.test(await p.inputValue('#gd-df textarea')));
  await p.click('#gd-df [type=submit]'); await p.waitForFunction(() => document.querySelectorAll('.gd-dl li').length === 3); t = await tudo(); ok('escrito à mão, fica na consulta certa', t.d.some(([k, v]) => k.startsWith('gold:disse:consulta:b:') && /legumes/.test(v)), t.d); ok('nada sai do ecrã', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); await foto('disse-2'); if (process.env.FOTOS) await (await p.$('#gd-disse')).screenshot({ path: process.env.FOTOS + '/disse-3.png' });
  await p.selectOption('.gd-dl li:has-text("legumes") select', 'consulta:a'); await p.waitForTimeout(600); t = await tudo(); ok('muda-se de consulta', t.d.length === 3 && t.d.some(([k, v]) => k.startsWith('gold:disse:consulta:a:') && /legumes/.test(v)), t.d);

  // A equipa só conta com isto depois do sim
  const ctx1 = async () => { await p.click('[data-g=copia]'); await p.waitForTimeout(200); return p.evaluate(() => navigator.clipboard.readText()); }; ok('o resumo para o médico leva o que já disseram', /O que me disseram nas consultas:[\s\S]*coração está bom/.test(await ctx1()));
  await p.click('[data-g=disse-sim]'); await p.waitForSelector('[data-iad]'); ok('fica o interruptor', await p.isChecked('[data-iad]')); ok('o sim fica guardado', await p.evaluate(async () => (await (await import('./js/db.js')).db.get('saude', 'gold:perfil')).iaDisse === true)); await p.uncheck('[data-iad]'); await p.waitForTimeout(200); ok('e pode desligar-se', await p.evaluate(async () => (await (await import('./js/db.js')).db.get('saude', 'gold:perfil')).iaDisse === false));
  await p.click('.gd-dl li:has-text("legumes") [data-tirad]'); await p.waitForFunction(() => document.querySelectorAll('.gd-dl li').length === 2); await p.click('.an-barra button'); await p.waitForFunction(() => document.querySelectorAll('.gd-dl li').length === 3); ok('apaga-se e anula-se', true);

  // Trancado: guarda à mesma, sem mostrar nada
  await p.click('#gd-lock'); await p.waitForSelector('.keypad'); r = await sabe('a doutora disse que a tensão está ótima', /^Guardei no Gold 80\. Mais alguma coisa/); r = await sabe('é tudo', /Quando abrires o Gold 80 com o código/); ok('trancado, não lê perguntas', !/caminhar|exames/.test(JSON.stringify(r)));
  const cru = await p.evaluate(async () => JSON.stringify((await (await import('./js/db.js')).db.crus('saude')).filter(([k]) => /^gold:disse/.test(k)))); ok('fica cifrado', !/tensão|coração|legumes/.test(cru)); await pin(); await p.waitForSelector('#gd-disse, [data-tab=consulta]'); await p.click('[data-tab=consulta]'); ok('ao abrir, está lá', /tensão está ótima/.test(await p.innerText('.gd-dl')));
  await sabe('não era isso', /./); ok('não fica na lista do que não percebeu', !(await p.evaluate(async () => JSON.stringify(await (await import('./js/vg-falhas.js')).falhas()))).match(/tensão|coração/));
  ok('nada foi à rede', !fora.some((u) => /cora|tens|legumes|cardio|nutri|m%C3%A9dico|médico/i.test(u)), fora); ok('sem erros', !errs.length, errs);
  await b.close(); process.exit(mal ? 1 : 0);
})();
