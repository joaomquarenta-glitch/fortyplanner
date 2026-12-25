// Angel: vários pedidos na mesma frase, Compras por voz e os restaurantes de que se gostou. Sem internet, com dados inventados.
const { chromium } = require('playwright');
const S = (name, amenity, lat, lon, x = {}) => ({ type: 'node', lat, lon, tags: { name, amenity, opening_hours: '24/7', ...x } });
const REST = [S('Casa Faz de Conta', 'restaurant', 38.711, -9.142, { 'addr:street': 'Rua da Prova', cuisine: 'portuguese' }), S('O Prato Fingido', 'restaurant', 38.712, -9.143), S('Mesa Inventada', 'restaurant', 38.711, -9.141), S('Garfo Suposto', 'restaurant', 38.711, -9.143), S('Colher Falsa', 'restaurant', 38.711, -9.144)];
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] }), errs = [], fora = []; let mal = 0; const ok = (n, c, x) => { console.log((c ? 'OK   ' : 'FALHA ') + n, c ? '' : JSON.stringify(x)); if (!c) mal++; };
  const ctx = await b.newContext({ viewport: { width: 412, height: 915 }, locale: 'pt-PT', timezoneId: 'Europe/Lisbon' });
  await ctx.route(/^https:/, (r) => { const q = r.request(); fora.push(q.url() + decodeURIComponent(q.postData() || '')); if (!/overpass/.test(q.url())) return r.abort();
    const d = decodeURIComponent(q.postData()); return r.fulfill({ contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify({ elements: /"name"~/.test(d) ? [S('Tasca do Ensaio', 'restaurant', 38.7108, -9.1421, { 'addr:street': 'Rua do Teste', cuisine: 'italian' })] : /bar\|pub/.test(d) ? [S('Bar da Prova', 'bar', 38.711, -9.142)] : REST }) }); });
  const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message));
  await p.clock.install({ time: new Date('2026-12-07T10:00:00') }); // segunda-feira
  await p.goto('http://localhost:8765/#/inicio'); await p.waitForSelector('.voz-btn');
  const diz = (f) => p.evaluate(async (x) => (await import('./js/voz.js')).responder(x), f), passos = (r) => (r.links || []).filter((x) => x.passo).map((x) => x.passo);
  const sabe = async (f, re) => { const r = await diz(f); ok(f, re.test(r.text), r.text); return r; };
  const varios = async (f, ...res) => { const r = await diz(f), l = passos(r); ok(f, r.espera && l.length === res.length && res.every((re, i) => re.test(l[i])), r.text); return r; };
  const ha = () => p.evaluate(async () => { const { db } = await import('./js/db.js'), s = await db.all('settings'); return { ev: s.filter(([k]) => k.startsWith('evento:')).map(([, v]) => [v.title, v.date, v.start, v.remind].join('|')).sort(), comp: (s.find(([k]) => k === 'casa-compras')?.[1] || []).map((x) => `${x.t}/${x.cat}/${x.ok}`), tar: (await db.all('trabalho')).map(([, v]) => v.title), din: (await db.all('dinheiro')).filter(([, v]) => v?.amount).map(([, v]) => v.amount), sair: s.filter(([k]) => k.startsWith('sair:')).map(([, v]) => v) }; });

  // Vários pedidos: mostra primeiro, faz só com o «sim», e volta atrás com «anula».
  const F1 = 'marca dentista na terça às 15h, lembra-me na véspera e põe leite nas compras';
  await varios(F1, /Dentista, amanhã às 15:00\. Lembrete 1 dia antes/, /^Compras: Leite\./); let h = await ha(); ok('antes do sim não guarda nada', !h.ev.length && !h.comp.length, h);
  await sabe('não', /não fiz nada/); await diz(F1); await sabe('sim', /Fiz as 2 coisas/); h = await ha(); ok('depois do sim guarda tudo', h.ev[0] === 'Dentista|2026-12-08|15:00|1440' && h.comp[0] === 'Leite/Frescos/false', h);
  await sabe('anula', /Está anulado/); h = await ha(); ok('anula repõe tudo', !h.ev.length && !h.comp.length, h);
  await diz(F1); await diz('que horas são'); await diz('sim'); h = await ha(); ok('um «sim» fora de tempo não faz nada', !h.ev.length && !h.comp.length, h);
  await varios('marca dentista na terça às 15h lembra-me na véspera às 20h e põe leite nas compras', /Lembrete 1 hora antes/, /Lembrete de Dentista, hoje|Lembrete de Dentista, segunda-feira, 7 de dezembro às 20:00/, /Leite/);
  await varios('marca dentista na quarta às 15h e cabeleireiro na quinta às 10', /Dentista, quarta-feira, 9 de dezembro às 15:00/, /Cabeleireiro, quinta-feira, 10 de dezembro às 10:00/);
  await varios('marca reunião amanhã das 10 às 11 e das 15 às 16', /Reunião, amanhã das 10:00 às 11:00/, /Reunião, amanhã das 15:00 às 16:00/);
  await varios('nova tarefa enviar faturas na sexta, urgente e lembra-me de ligar à mãe amanhã', /Tarefa “Enviar faturas” para sexta-feira, 11 de dezembro, prioridade alta/, /Lembrete “Ligar à mãe”, amanhã/);
  await varios('gastei 12 euros e 50 no almoço e 5 no café', /12,50\s€ em «Almoço»/, /5,00\s€ em «Café»/); await sabe('pode ser', /Fiz as 2/); ok('as despesas ficaram certas', (await ha()).din.sort().join() === '12.5,5', await ha());
  await varios('amanhã às 9 lembra-me de levar o carro e põe pão na lista', /Levar o carro, amanhã às 09:00/, /Pão/);
  let r = await varios('marca dentista amanhã às 15h, bebi dois copos de água e põe leite nas compras', /Dentista/, /Leite/); ok('diz o que ficou de fora', /«bebi dois copos de água» fica de fora/.test(r.text), r.text);
  r = await diz('tira a primeira'); ok('tira um da lista', passos(r).length === 1 && /Leite/.test(passos(r)[0]), r); await sabe('sim', /Está feito/); ok('só o que ficou', (await ha()).comp.length === 1 && !(await ha()).ev.length, await ha());

  // Um só pedido continua a ser feito logo.
  await sabe('marca reunião com o Rui e a Ana na sexta às 10', /^Marquei na agenda: Reunião com o Rui e a Ana, sexta-feira/); await sabe('lembra-me de comprar pão e leite amanhã', /^Ficou na agenda para amanhã.*“Comprar pão e leite”/); await sabe('lembra-me de ir ao banco e marcar consulta', /“Ir ao banco e marcar consulta”/); await sabe('nova tarefa enviar faturas e recibos amanhã', /^Feito\. Tarefa “Enviar faturas e recibos”/); await sabe('põe na agenda ir às compras amanhã', /Marquei na agenda: Ir às compras/); await sabe('põe no diário que hoje correu bem', /O Diário é só teu/);
  // Compras
  await sabe('põe leite ovos e pão nas compras', /Juntei Ovos e Pão às Compras\. Leite já estava/); await sabe('põe na lista de compras dois pacotes de arroz, massa folhada e champô', /Dois pacotes de arroz, Massa folhada e Champô/); await sabe('falta café', /Juntei Café/); await sabe('tira os ovos das compras', /Tirei Ovos/); await sabe('o que falta comprar', /Falta comprar Leite, Pão, Dois pacotes de arroz, Massa folhada, Champô e Café\./);
  h = await ha(); ok('cada artigo na sua secção', h.comp.includes('Champô/Higiene/false') && h.comp.includes('Dois pacotes de arroz/Mercearia/false'), h.comp);

  // Restaurantes ao gosto
  await sabe('gostei do restaurante Tasca do Ensaio no Chiado', /Guardei\. O Tasca do Ensaio/); await p.waitForFunction(async () => { const { db } = await import('./js/db.js'); return (await db.get('settings', 'sair:tasca do ensaio'))?.rua; }, null, { timeout: 5000 }).catch(() => {}); h = await ha(); ok('completa a rua e a cozinha', h.sair[0]?.rua === 'Rua do Teste' && h.sair[0].zona === 'chiado', h.sair);
  r = await sabe('um restaurante no Chiado', /^No Chiado, dos que gostaste: Tasca do Ensaio, cozinha italiana, na Rua do Teste\. Para experimentar: /); ok('cada sítio tem «gostei» e «não quero»', r.links.filter((x) => x.b?.length === 2).length === 3 && r.links[0].b[0].on === true, r.links);
  const nome = r.links[1].t; await sabe('não gostei do segundo', new RegExp('não te volto a sugerir o ' + nome)); let viu = false; for (let i = 0; i < 6; i++) if ((await diz('um restaurante no Chiado')).text.includes(nome)) viu = true; ok('o que não quer não volta', !viu);
  await sabe('um restaurante japonês no Chiado', /^(?!.*Ensaio)/); await sabe('um restaurante em Belém', /^(?!.*Ensaio)/); await sabe('onde posso beber um copo', /^(?!.*Ensaio).*Bar da Prova/); await sabe('gostei desse', /Guardei\. O Bar da Prova.*beber um copo/);
  await sabe('gostei do Cantinho Imaginário', /é um restaurante ou um bar\?/); await sabe('quais são os meus restaurantes', /tens Tasca do Ensaio\./); await sabe('que restaurantes não quero', new RegExp(nome)); await sabe('esquece o Bar da Prova', /Está esquecido/); await sabe('os meus bares', /Ainda não tens bares/);
  const nao = await p.evaluate(async () => { const { lerGosto } = await import('./js/vg-gosto.js'), { falaGosto } = await import('./js/vg-gosto.js'); const o = []; for (const f of ['gostei do filme O Farol Azul', 'gostei do dia de hoje', 'não quero um restaurante caro', 'gosto de música', 'não gostei de nada', 'tira o leite das compras', 'gostava de ir a um restaurante']) if (await falaGosto(f)) o.push(f); return o; }); ok('não rouba outras frases', !nao.length, nao);

  // No ecrã, com os botões
  await p.click('.voz-btn'); await p.waitForSelector('.voz-hud'); await p.evaluate(() => { document.querySelector('.voz-form').hidden = false; localStorage.setItem('fp-voz-falar', '0'); });
  const escreve = async (t) => { await p.fill('.voz-form input', t); await p.press('.voz-form input', 'Enter'); }, foto = (n) => process.env.FOTOS && p.screenshot({ path: `${process.env.FOTOS}/${n}.png` });
  const cabe = () => p.evaluate(() => { const l = document.querySelector('#voz-links').getBoundingClientRect(), c = document.querySelector('#voz-caption').getBoundingClientRect(), s = document.querySelector('.voz-state').getBoundingClientRect(); return { bom: l.left >= 0 && l.right <= innerWidth && l.top >= c.bottom - 1 && l.bottom <= s.top + 1 && document.querySelector('.voz-form').getBoundingClientRect().bottom <= innerHeight && [...document.querySelectorAll('#voz-links button')].every((x) => x.offsetHeight >= 44), l: [l.top, l.bottom], c: c.bottom, s: s.top }; });
  await escreve('marca dentista na quarta às 15h, lembra-me na véspera, põe leite, ovos e fiambre nas compras e nova tarefa rever o contrato na sexta'); await p.waitForSelector('#voz-links .forte'); await p.clock.runFor(7000); ok('a lista cabe no telemóvel', (await cabe()).bom, await cabe()); await foto('varios');
  const antes = (await ha()).ev.length; await p.click('#voz-links .passo:nth-child(3) .ico'); await p.waitForFunction(() => document.querySelectorAll('#voz-links .passo').length === 2); await p.clock.runFor(7000); await p.click('#voz-links .forte'); await p.waitForFunction(() => /Fiz/.test(document.querySelector('#voz-caption').textContent)); h = await ha(); ok('a cruz tira e o botão faz', h.ev.length === antes + 1 && !h.tar.includes('Rever o contrato'), h);
  await p.click('.an-barra button'); await p.waitForTimeout(400); ok('o «Anular» também repõe', (await ha()).ev.length === antes, await ha());
  await escreve('um restaurante no Chiado'); await p.waitForSelector('#voz-links .par'); await p.clock.runFor(7000); ok('os sítios cabem no telemóvel', (await cabe()).bom, await cabe()); await foto('sitios');
  await p.click('#voz-links .par:nth-child(2) .ico'); await p.waitForFunction(() => document.querySelectorAll('#voz-links .ico[aria-pressed="true"]').length === 2); ok('o coração guarda', (await ha()).sair.filter((x) => x.gosto > 0).length === 2, (await ha()).sair);
  await escreve('quais são os meus sítios'); await p.waitForSelector('#voz-links .par'); await p.clock.runFor(7000); await foto('meus');

  // Falado: depois de perguntar «faço tudo?» fica a ouvir, e o «sim» dito chega.
  const v = await ctx.newPage(); v.on('pageerror', (e) => errs.push(e.message));
  await v.addInitScript(() => { window.falas = ['marca dentista na quarta às 15h e põe bolachas nas compras', '', 'sim']; localStorage.setItem('fp-voz-falar', '0'); localStorage.setItem('fp-voz-wake', '0');
    window.SpeechRecognition = window.webkitSpeechRecognition = class { start() { setTimeout(() => { this.onstart?.(); const t = window.falas.shift(); setTimeout(() => { if (t) { const r = [{ transcript: t }]; r.isFinal = true; this.onresult?.({ resultIndex: 0, results: [r] }); } else this.onerror?.({ error: 'no-speech' }); this.onend?.(); }, 50); }, 10); } stop() {} abort() { this.onend?.(); } }; });
  await v.goto('http://localhost:8765/#/inicio'); await v.waitForSelector('.voz-btn'); await v.click('.voz-btn'); await v.waitForFunction(() => /Toca num botão/.test(document.querySelector('#voz-heard').textContent), null, { timeout: 12000 });
  ok('sem resposta, a lista fica à vista', await v.isVisible('#voz-links .forte') && /Faço tudo/.test(await v.textContent('#voz-caption'))); await v.click('.voz-sphere'); await v.waitForFunction(() => /Fiz as 2/.test(document.querySelector('#voz-caption').textContent), null, { timeout: 8000 }); ok('o «sim» falado faz tudo', (await ha()).comp.some((x) => /^Bolachas/.test(x)), (await ha()).comp);
  ok('só saiu a zona ou o nome do sítio', fora.filter((x) => /overpass/.test(x)).length > 2 && !fora.some((x) => /dentista|leite|gostei|functions\/v1/i.test(x)), fora.filter((x) => !/overpass/.test(x))); ok('sem erros', !errs.length, errs); await b.close(); process.exit(mal ? 1 : 0);
})().catch((e) => { console.log('FALHA', e); process.exit(1); });
