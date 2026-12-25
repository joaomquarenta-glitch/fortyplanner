// Gold 80: começar, tranca, registos cifrados, regras de segurança, conversa (com a IA simulada) e telemóvel. Dados inventados.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const errs = []; let mal = 0; const ok = (n, c, x) => { console.log((c ? 'OK   ' : 'FALHA ') + n, c ? '' : JSON.stringify(x)); if (!c) mal++; };
  const ctx = await b.newContext({ viewport: { width: 1440, height: 1000 }, permissions: ['clipboard-read', 'clipboard-write'] }), p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message)); p.on('dialog', (d) => d.accept());
  const pedidos = []; let responde = { status: 200, body: { texto: 'Começa por uma sopa.\n- Bebe água' } };
  const J = (r, o) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(o) });
  await ctx.route(/supabase\.co/, async (r) => { const u = r.request().url(); if (/auth\/v1\/token/.test(u)) return J(r, { access_token: 'tok', refresh_token: 'ref', expires_in: 3600, user: { id: '11111111-2222-3333-4444-555555555555', email: 'teste@exemplo.pt' } }); if (/rest\/v1|storage\/v1/.test(u)) return J(r, []); if (/planner-gold/.test(r.request().url())) { pedidos.push(r.request().postDataJSON()); if (responde.espera) await new Promise((f) => setTimeout(f, responde.espera)); return r.fulfill({ status: responde.status, contentType: 'application/json', body: JSON.stringify(responde.body) }); } return r.abort(); });
  await p.goto('http://localhost:8765/#/gold'); await p.waitForSelector('.keypad'); ok('pede o código', true);
  const pin = async () => { for (const k of '123456') await p.click(`[data-k="${k}"]`); await p.waitForTimeout(400); };
  await pin(); await pin(); await p.waitForSelector('#gd-form'); ok('sem separadores antes de começar', await p.$eval('.page-head .seg', (x) => x.hidden));

  // Regras puras
  const r = await p.evaluate(async () => { const g = await import('./js/gold-regras.js'), H = '2026-12-20', D = (n, x) => new Map(Array.from({ length: n }, (_, i) => [g.soma(H, -i), x]));
    const p0 = { ativ: { caminhar: 'sim' }, passeio: 10 }, bom = { dor: 2, animo: 4, feitos: ['mov'] };
    return { min: g.metaMinima(180), marcos: g.marcos(100, 80, 94).map((m) => m.kg + (m.feito ? '!' : '')).join(), baixa: g.energia({ sexo: 'f', nasc: 1950, altura: 150, meta: 45 }, 50, 2026), piso: g.energia({ sexo: 'f', nasc: 1966, altura: 160, meta: 60 }, 80, 2026).de, semSexo: g.energia({ altura: 180, meta: 80 }, 100, 2026), ritmo: g.ritmo([{ date: '2026-12-01', kg: 100 }, { date: '2026-12-08', kg: 99 }, { date: '2026-12-15', kg: 98 }], H), cedo: g.ritmo([{ date: '2026-12-15', kg: 98 }], H),
      sobe: g.proposta(p0, D(7, bom), H)?.min, semSim: g.proposta({ passeio: 10 }, D(7, bom), H), teto: g.proposta({ ...p0, passeio: 30 }, D(7, bom), H), desce: g.proposta(p0, D(7, { dor: 8, feitos: ['mov'] }), H)?.min, cedoDemais: g.proposta({ ...p0, passeioEm: '2026-12-18' }, D(7, bom), H), baixo: g.animoEmBaixo(D(8, { animo: 1 }), H), naoBaixo: g.animoEmBaixo(D(3, { animo: 1 }), H),
      crise: ['quero morrer', 'já não quero viver', 'penso em matar-me', 'não aguento mais isto', 'NÃO VALE A PENA VIVER'].every(g.eCrise), naoCrise: ['estou a morrer de fome', 'quero emagrecer', 'não vale a pena continuar a dieta'].some(g.eCrise), alarme: ['não consigo urinar', 'dormência entre as pernas', 'dor no peito'].every(g.eAlarme), naoAlarme: ['dói-me o calcanhar', 'posso nadar?'].some(g.eAlarme) }; });
  ok('regras', r.min === 60 && r.marcos === '95!,90,85,80' && r.baixa === null && r.piso === 1500 && r.semSexo === null && r.ritmo === -1 && r.cedo === null, r); ok('o passeio só cresce com o sim do médico e pouca dor', r.sobe === 15 && r.semSim === null && r.teto === null && r.desce === 5 && r.cedoDemais === null, r);
  ok('sinais de crise e de alarme', r.crise && !r.naoCrise && r.alarme && !r.naoAlarme && r.baixo && !r.naoBaixo, r);
  ok('todas as fontes existem', await p.evaluate(async () => { const e = await import('./js/gold-equipa.js'); return e.EQUIPA.length === 5 && e.EMENTA.length === 7 && e.EQUIPA.every((x) => x.qs.every((q) => q[2].every((f) => /^https:/.test(e.FONTES[f][1])))); }));

  // Começar
  const enche = async (o) => { for (const [k, v] of Object.entries(o)) await p.fill(`#gd-form [name=${k}]`, v); };
  await enche({ kg: '98,4', altura: '176', meta: '50' }); await p.click('#gd-form [type=submit]'); ok('recusa uma meta perigosa', /não deve ser menos de 58 kg/.test(await p.innerText('.gd-erro')), await p.innerText('.gd-erro'));
  await enche({ meta: '78', nasc: '1984', limite: '6', passeio: '40' }); await p.selectOption('[name=sexo]', 'm'); await p.check('[name=zonas][value="Joelho"]'); await p.screenshot({ path: '/tmp/gd-form.png', fullPage: true }); await p.click('#gd-form [type=submit]'); await p.waitForSelector('.gd-heroi');
  ok('primeiro marco', /Próximo marco: 93,5 kg/.test(await p.innerText('.gd-heroi')), await p.innerText('.gd-heroi')); ok('limite nos objetivos', /Não pegar em mais de 6 kg/.test(await p.innerText('.gd-obj')));
  const cru = await p.evaluate(() => new Promise((res) => { const q = indexedDB.open('fortyplanner'); q.onerror = () => res(null); q.onsuccess = () => { const s = q.result.transaction('saude').objectStore('saude'), k = s.getAllKeys(), v = s.getAll(); v.onsuccess = () => res(k.result.map((x, i) => [x, JSON.stringify(v.result[i])])); }; }));
  ok('cifrado no aparelho', cru && cru.some(([k]) => k === 'gold:perfil') && !cru.some(([k, v]) => /gold:/.test(k) && /Joelho|98[.,]4|"altura"/.test(v)), cru && cru.map((x) => [x[0], x[1].slice(0, 120)]));

  // Dia mau: lista curta e linhas de apoio
  await p.click('[data-dia=animo][data-n="1"]'); await p.waitForSelector('.gd-aviso.cuida'); ok('dia mau pede pouco', (await p.$$('.gd-o')).length === 2 && await p.isVisible('a[href="tel:1411"]')); await p.click('[data-dia=animo][data-n="4"]'); await p.waitForFunction(() => document.querySelectorAll('.gd-o').length === 4);
  await p.click('[data-dia=dor][data-n="2"]'); await p.click('.gd-o >> nth=0'); await p.waitForTimeout(200);
  await p.fill('#gd-peso [name=kg]', 'abc'); await p.click('#gd-peso [type=submit]'); ok('pesagem recusa texto', /Escreve o peso/.test(await p.innerText('#gd-toast')));
  // Pesagens anteriores, para o gráfico
  await p.evaluate(async () => { const { db } = await import('./js/db.js'), { soma } = await import('./js/gold-regras.js'), h = new Date(), k = h.getFullYear() + '-' + String(h.getMonth() + 1).padStart(2, '0') + '-' + String(h.getDate()).padStart(2, '0'); const kg = [102, 101.4, 100.6, 99.8, 99.2]; for (let i = 0; i < 5; i++) await db.set('saude', 'gold:peso:' + soma(k, -35 + i * 7), { type: 'gold', kg: kg[i], cintura: 112 - i }); const x = await db.get('saude', 'gold:perfil'); await db.set('saude', 'gold:perfil', { ...x, inicio: 102, inicioEm: soma(k, -35) }); });
  await p.click('[data-tab=progresso]'); await p.evaluate(() => dispatchEvent(new CustomEvent('fp-sync', { detail: { stores: ['saude'] } }))); await p.waitForFunction(() => document.querySelectorAll('.vl-p').length === 6); const pr = await p.innerText('#gd-body'); ok('progresso', /−3,6 kg/.test(pr) && /−0,\d kg/.test(pr) && /Menos 4 cm/.test(pr) && !/NaN|undefined|null/.test(pr), pr.slice(0, 300)); await p.waitForTimeout(300); await p.screenshot({ path: '/tmp/gd-progresso.png', fullPage: true });
  await p.waitForTimeout(1200); ok('o que chega do outro aparelho não tira a pessoa de onde estava', await p.getAttribute('[data-tab=progresso]', 'aria-selected') === 'true' && (await p.$$('.vl-p')).length === 6);
  await p.click('[data-apaga] >> nth=0'); await p.waitForFunction(() => document.querySelectorAll('.gd-ps li').length === 5); await p.click('.an-barra button'); await p.waitForFunction(() => document.querySelectorAll('.gd-ps li').length === 6); ok('apagar e anular', true);
  await p.click('[data-tab=hoje]'); await p.waitForTimeout(200); await p.screenshot({ path: '/tmp/gd-hoje.png', fullPage: true });

  // Plano
  await p.click('[data-tab=plano]'); const co = await p.innerText('#gd-body'); ok('comer', /kcal/.test(co) && /Metade/.test(co) && (await p.$$('.gd-em div')).length === 4); await p.screenshot({ path: '/tmp/gd-comer.png', fullPage: true });
  await p.click('[data-plano=mexer]'); ok('mexer espera pelo médico', /sem forçar/.test(await p.innerText('#gd-body')) && /6 kg/.test(await p.innerText('.gd-nao'))); await p.click('[data-ativ=caminhar][data-n=sim]'); await p.waitForFunction(() => /15 minutos/.test(document.querySelector('#gd-body').innerText)); ok('arranque nunca passa de 15 minutos', true); await p.screenshot({ path: '/tmp/gd-mexer.png', fullPage: true });

  // Equipa
  await p.click('[data-tab=equipa]'); ok('reunião e cinco especialistas', (await p.$$('.gd-reu li')).length === 5 && (await p.$$('.gd-e')).length === 5); await p.screenshot({ path: '/tmp/gd-equipa.png', fullPage: true });
  await p.click('[data-esp=nutricao]'); await p.waitForSelector('.gd-cv'); ok('sem conversa antes de aceitar', !await p.$('#gd-chat')); await p.click('[data-g=ia]'); await p.waitForSelector('#gd-chat');
  const diz = async (t) => { await p.fill('#gd-chat [name=t]', t); await p.press('#gd-chat [name=t]', 'Enter'); await p.waitForTimeout(500); };
  await diz('quero morrer'); ok('crise: linhas de apoio e nada sai do aparelho', /1411/.test(await p.innerText('.im-msgs')) && await p.isVisible('.im-msgs a[href="tel:1411"]') && !pedidos.length); await diz('não consigo urinar'); ok('alarme: 112 e nada sai do aparelho', /urgências/.test(await p.innerText('.im-msg:last-child')) && !pedidos.length);
  await diz('O que janto?'); ok('sem conta, pede para entrar', !pedidos.length && !!await p.$('dialog[open]') && await p.inputValue('#gd-chat [name=t]') === 'O que janto?'); await p.keyboard.press('Escape'); await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));
  await p.evaluate(async () => { const { db } = await import('./js/db.js'); const x = await db.get('saude', 'gold:conversa:nutricao'); window.__n = x.msgs.length; }); ok('conversa guardada', await p.evaluate(() => window.__n) === 4);
  await p.screenshot({ path: '/tmp/gd-conversa.png', fullPage: true });
  // Com conta: a pergunta vai com o mínimo; sem servidor privado livre, só segue para outro se a pessoa disser que sim
  await p.evaluate(async () => { await (await import('./js/sync.js')).signIn('teste@exemplo.pt', 'palavra-forte-1'); }); await p.waitForTimeout(600);
  await diz('O que janto?'); await p.waitForFunction(() => /Começa por uma sopa/.test(document.querySelector('.im-msgs').innerText)); const q1 = pedidos[0]; ok('pergunta e resposta', q1.quem === 'nutricao' && q1.aberto === false && /mais de 6 kg/.test(q1.contexto) && !JSON.stringify(q1).includes('teste@') && !q1.antes.some((m) => /1411/.test(m.t)), q1);
  responde = { status: 429, body: { erro: 'limite' } }; await diz('E ao almoço?'); await p.waitForSelector('[data-g=aberto]'); responde = { status: 200, body: { texto: 'Peixe grelhado.' } }; await p.click('[data-g=aberto]'); await p.waitForFunction(() => /Peixe grelhado/.test(document.querySelector('.im-msgs').innerText)); const q3 = pedidos.at(-1); ok('servidor aberto só com autorização e sem o resto dos dados', pedidos.length === 3 && q3.aberto === true && !q3.antes.length && !/IMC|Joelho|Idade/.test(q3.contexto) && q3.pergunta === 'E ao almoço?', q3);
  // A resposta chega depois de a secção ter sido desenhada de novo: não se perde
  responde = { status: 200, body: { texto: 'Resposta tardia.' }, espera: 1500 }; await p.fill('#gd-chat [name=t]', 'E o lanche?'); await p.press('#gd-chat [name=t]', 'Enter'); await p.waitForSelector('.im-msg.pensa'); await p.evaluate(() => dispatchEvent(new CustomEvent('fp-sync', { detail: { stores: ['saude'] } }))); await p.waitForFunction(() => /Resposta tardia/.test(document.querySelector('.im-msgs')?.innerText) && !document.querySelector('.pensa')); ok('resposta tardia não se perde', true);
  await p.waitForTimeout(400); await p.screenshot({ path: '/tmp/gd-conversa.png', fullPage: true });
  await p.click('[data-g=limpa]'); await p.waitForSelector('.im-vazio'); ok('apagar conversa', true);

  // Consulta
  await p.click('[data-tab=consulta]'); await p.fill('[data-resp="0"]', 'Sim, 15 minutos'); await p.fill('#gd-nova [name=q]', 'Pergunta minha'); await p.click('#gd-nova button'); await p.waitForFunction(() => document.querySelectorAll('.gd-pg > div').length === 10); await p.click('[data-g=copia]'); await p.waitForTimeout(200); const rs = await p.evaluate(() => navigator.clipboard.readText()); ok('resumo', /Resumo para a consulta/.test(rs) && /Resposta: Sim, 15 minutos/.test(rs) && /Pergunta minha/.test(rs) && !/undefined|null|NaN|false/.test(rs), rs); await p.screenshot({ path: '/tmp/gd-consulta.png', fullPage: true });

  // Fora daqui não se vê nada
  const fora = await p.evaluate(async () => JSON.stringify(await (await import('./js/push.js')).buildAvisos())); ok('nada nos avisos', !/gold|Joelho/i.test(fora));
  await p.evaluate(() => { location.hash = '#/inicio'; }); await p.waitForTimeout(500); await p.evaluate(() => { location.hash = '#/gold'; }); await p.waitForSelector('.keypad'); ok('ao sair, tranca', true); await pin(); await p.waitForSelector('.gd-heroi');

  // Telemóvel, claro e escuro
  for (const tema of ['', 'nexus']) { if (tema) await p.evaluate((t) => { document.documentElement.dataset.theme = t; }, tema); await p.setViewportSize({ width: 412, height: 915 });
    for (const t of ['hoje', 'equipa', 'plano', 'progresso', 'consulta']) { await p.click(`[data-tab=${t}]`); await p.waitForTimeout(250); const w = await p.evaluate(() => [document.documentElement.scrollWidth, [...document.querySelectorAll('#gd-body button, #gd-body a.btn')].filter((x) => x.offsetHeight && x.offsetHeight < 36).map((x) => x.innerText)]); ok(`telemóvel ${tema} ${t}`, w[0] <= 412 && !w[1].length, w); await p.screenshot({ path: `/tmp/gd-tel-${t}${tema}.png`, fullPage: true }); } }
  ok('sem erros', !errs.length, errs); await b.close(); process.exit(mal ? 1 : 0);
})().catch((e) => { console.log('FALHA', e.message); process.exit(1); });
