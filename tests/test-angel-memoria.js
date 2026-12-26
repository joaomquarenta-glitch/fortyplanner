// Angel: guarda o que lhe pedem («lembra-te que…»), cifrado, responde mais tarde, mostra e apaga. Nada vai à rede. Dados inventados.
const { chromium } = require('playwright');
(async () => {
  let mal = 0; const ok = (n, c, x) => { console.log((c ? 'OK   ' : 'FALHA ') + n, c ? '' : JSON.stringify(x)); if (!c) mal++; };
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] }), errs = [], fora = [];
  const ctx = await b.newContext({ viewport: { width: 412, height: 915 }, locale: 'pt-PT', timezoneId: 'Europe/Lisbon' });
  await ctx.route(/^https:/, (r) => { fora.push(r.request().url() + ' ' + (r.request().postData() || '')); return r.abort(); });
  const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message)); await p.clock.install({ time: new Date('2026-12-10T10:00:00Z') });
  await p.goto('http://localhost:8765/#/inicio'); await p.waitForSelector('.voz-btn');
  const diz = (f) => p.evaluate(async (x) => (await import('./js/voz.js')).responder(x), f), sabe = async (f, re) => { const r = await diz(f); ok(f, re.test(r.text), r.text); return r; };
  const cru = () => p.evaluate(async () => { const { db } = await import('./js/db.js'); return Promise.all((await db.chaves('settings')).filter((k) => /^angel:mem:/.test(k)).map(async (k) => [k, await db.cru('settings', k)])); });

  await sabe('o que te pedi para lembrares?', /Ainda não me pediste/);
  await sabe('onde pus a chave suplente?', /Ainda não me disseste/);
  await sabe('Angel, lembra-te que a chave suplente está na gaveta da cozinha', /^Fica guardado: «a chave suplente está na gaveta da cozinha»/);
  await sabe('lembra-te de que o carro vai à inspeção em março', /Fica guardado: «o carro vai à inspeção em março»/); await sabe('não te esqueças que o tamanho dos filtros é 35', /Fica guardado/);
  await sabe('lembra-te da matrícula do reboque: AA-00-XX', /Fica guardado: «matrícula do reboque: AA-00-XX»/); await sabe('quero que te lembres que a Rita gosta de tulipas', /Fica guardado: «a Rita gosta de tulipas»/);
  await sabe('lembra-te que o carro vai à inspeção em março', /Já tinha isso/);
  const c = await cru(); ok('fica cifrado no aparelho', c.length === 5 && !/chave|carro|reboque|gaveta/i.test(JSON.stringify(c)) && c.every(([, v]) => v.seg === 1), c);
  ok('as outras partes da app não o veem', await p.evaluate(async () => !(await (await import('./js/db.js')).db.all('settings')).some(([k]) => /^angel:mem:/.test(k))));

  await sabe('onde está a chave suplente?', /^Disseste-me hoje: «a chave suplente está na gaveta da cozinha»/); await sabe('sabes onde estão as chaves suplentes', /gaveta da cozinha/); await sabe('quando é a inspeção do carro?', /em março/); await sabe('qual é a matrícula do reboque', /AA-00-XX/); await sabe('o que sabes sobre a Rita', /tulipas/); await sabe('onde está a chave da garagem', /mais parecido/);
  // Mudou de sítio: diz primeiro o mais recente
  await p.clock.setSystemTime(new Date('2026-12-12T10:00:00Z')); await sabe('lembra-te que a chave suplente está no carro', /Fica guardado/); await sabe('onde está a chave suplente', /^Disseste-me hoje: «a chave suplente está no carro»\. E a 10 de dezembro: «a chave suplente está na gaveta/);

  // Continua a perceber o resto
  await sabe('lembra-te de ligar à Rita na sexta', /agenda|lembr/i); await sabe('lembra-te que amanhã às 10h tenho reunião', /10:00/); await sabe('lembra-me de comprar flores na sexta', /flores/i); await sabe('o que tenho amanhã', /reunião/i);
  ok('os lembretes não ficaram na memória', (await cru()).length === 6, (await cru()).length);
  await sabe('lembra-te que o pin do cartão é 1234', /Isso não guardo/); ok('os códigos não se guardam', (await cru()).length === 6);

  // Ver e apagar
  let r = await sabe('o que te pedi para lembrares', /^Tenho 6 coisas guardadas/); ok('lista com cruz em cada uma', r.links.length === 6 && r.links.every((x) => x.passo && x.b[0].i === 'x'), r.links);
  await diz(r.links.find((x) => /filtros/.test(x.passo)).b[0].q); ok('a cruz apaga só essa', (await cru()).length === 5); await sabe('anula', /anulado/); ok('e anula-se', (await cru()).length === 6); await sabe('qual é o tamanho dos filtros', /35/);
  await sabe('esquece a matrícula do reboque', /^Esqueci: «matrícula/); await sabe('esquece a chave suplente', /Tenho 2 coisas/);
  await sabe('esquece tudo o que te disse', /^Apago as 5 coisas/); await sabe('não', /não apaguei nada/); ok('não apagou', (await cru()).length === 5);

  // Cópia de segurança: fechado no cofre, e volta a abrir com o código
  const cp = await p.evaluate(async () => { const { db, backup } = await import('./js/db.js'), cf = await import('./js/cofre.js'); const c = await cf.criaCofre('123456', async () => null); await db.setVarios('settings', [['cofre:' + c.id, c]]); const x = (await backup()).stores.settings.filter(([k]) => /^angel:mem:/.test(k)); return { c: !!c, n: x.length, s: JSON.stringify(x), x }; });
  ok('na cópia vai fechado no cofre', cp.c && cp.n === 5 && !/chave|gaveta|carro/.test(cp.s), cp);
  if (cp.c) { const v = await p.evaluate(async (x) => { const { db } = await import('./js/db.js'), cf = await import('./js/cofre.js'), { repor } = await import('./js/copias.js'), { memorias } = await import('./js/vg-memoria.js'); for (const [k] of x) await db.del('settings', k); cf.fecha(); await repor({ app: 'FortyPlanner', stores: { settings: x } }); const a = await memorias(); await cf.abreComPin(await db.cofres(), '123456'); const b2 = await memorias(); return [a.length, a.presos, b2.length, b2.presos]; }, cp.x); ok('reposta, abre com o código', JSON.stringify(v) === '[0,5,5,0]', v); }

  // No ecrã
  await p.click('.voz-btn'); await p.waitForSelector('.voz[open]'); await p.click('.voz [data-t=cfg]'); await p.click('#voz-mem'); await p.waitForFunction(() => document.querySelectorAll('#voz-links .passo').length === 5);
  const m = await p.$$eval('#voz-links .passo', (l) => l.map((e) => { const q = e.getBoundingClientRect(), x = e.querySelector('button').getBoundingClientRect(); return [q.left >= 0 && q.right <= innerWidth, x.width >= 44 && x.height >= 44]; })); ok('a lista cabe no telemóvel', m.every((x) => x[0] && x[1]), m); if (process.env.FOTOS) await p.screenshot({ path: process.env.FOTOS + '/memoria.png' });
  await sabe('apaga a tua memória', /Apago as 5/); await sabe('sim', /tudo esquecido/); ok('apagou tudo', (await cru()).length === 0);
  ok('nada do que se guardou saiu do aparelho', !fora.some((u) => /chave|suplente|reboque|tulipas|inspe|filtros|1234/i.test(decodeURIComponent(u))), fora); ok('sem erros', !errs.length, errs);
  await b.close(); process.exit(mal ? 1 : 0);
})();
