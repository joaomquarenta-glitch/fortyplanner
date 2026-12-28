// Pilates: ler exames, limites de quem operou, plano, perguntas, aula em 3D, evolução, lista para o médico e telemóvel. Dados inventados.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const errs = []; let mal = 0; const ok = (n, c, x) => { console.log((c ? 'OK   ' : 'FALHA ') + n, c ? '' : JSON.stringify(x)); if (!c) mal++; };
  const ctx = await b.newContext({ viewport: { width: 412, height: 915 }, isMobile: true, hasTouch: true }), p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message)); p.on('dialog', (d) => d.accept());
  const fora = []; await ctx.route(/^https?:\/\/(?!localhost)/, (r) => { fora.push(r.request().postData() || ''); return r.abort(); });
  await p.addInitScript(() => { delete Element.prototype.requestFullscreen; });
  const pin = async () => { for (const k of '123456') await p.click(`[data-k="${k}"]`); await p.waitForTimeout(400); };
  await p.goto('http://localhost:8765/#/pilates'); await p.waitForSelector('.keypad'); ok('pede o código, como a Saúde', true); await pin(); await pin(); await p.waitForSelector('.pl-ola');
  ok('sem separadores antes das perguntas', !await p.isVisible('.page-head .seg'));

  const r = await p.evaluate(async () => {
    const R = await import('./js/pilates-regras.js'), { EX, CUIDADOS } = await import('./js/pilates-dados.js'), { MOV } = await import('./js/pilates-mov.js'), H = '2026-03-02', L = (t, x) => R.acharNoExame(t, x).map((a) => a.id);
    const base = { tem: [], medico: 'sim', operado: 'nao', pode: [0, 1, 2, 3, 4, 5, 6], dor: 2, exp: 'nunca', chao: 'sim', ajoelha: 'sim', maos: 'sim', obj: ['dor'], vezes: 3 }, P = (x, e, c) => R.fazPlano({ ...base, ...x }, e, c), aula = (x, c, o) => { const q = { ...base, ...x }; return R.fazAula(q, R.fazPlano(q, [], c), { hoje: H, ...o }).map((a) => a.id); };
    const pede = (ids, ...m) => ids.filter((i) => (EX[i].pede || []).some((k) => m.includes(k))); const lim = (l) => ({ limites: { autorizado: false, ...l } });
    return {
      iguais: Object.keys(EX).sort().join() === Object.keys(MOV).sort().join(), semMini: (await Promise.all(Object.keys(EX).map(async (i) => ((await fetch(`img/pilates/ex-${i}.webp`)).ok ? '' : i)))).filter(Boolean),
      hernia: L('Hérnia discal L4-L5 com contacto radicular.'), nega: L('Sem sinais de estenose do canal. Não se observa listese. Ausência de hérnias discais.'), cerv: L('Artrodese C5-C6 com placa e parafusos.', 'TAC cervical'), lomb: L('Artrodese L4-L5 com parafusos pediculares.'),
      normal: P({}), semSim: P({ tem: ['fusaoL'], medico: 'nsei' }).teto, nao: P({ medico: 'nao' }).teto, dif: P({ medico: 'dif' }).teto, soAr: aula({ medico: 'nao' }), recente: P({ operado: 's6', onde: ['lombar'] }).teto,
      limNao: P({}, [], lim({ exercicio: 'nao' })).teto, limAnda: P({}, [], lim({ exercicio: 'so-caminhar' })).teto, limPeso: P({ nivel: 3 }, [], lim({ pesoMax: 5 })).teto, limPesoMal: pede([0, 1, 2, 3].flatMap((n) => aula({ nivel: 3 }, lim({ pesoMax: 5 }), { n })), 'pescoco', 'bracoCima', 'punhos', 'esforco'), limSim: P({ nivel: 2 }, [], { limites: { autorizado: true, exercicio: 'com-limites' } }).teto, limContra: ['nao', 'so-caminhar'].map((exercicio) => P({}, [], { limites: { autorizado: true, exercicio } }).teto),
      limFica: pede([0, 1, 2, 3, 4, 5].flatMap((n) => aula({ nivel: 3, min: 45 }, { limites: { autorizado: true, exercicio: 'com-limites', pesoMax: 5, evitar: ['rodar', 'pescoco'] } }, { n })), 'rodar', 'pescoco', 'esforco'),
      opC: P({ medico: 'nsei' }, [], { ops: [{ zona: 'cervical', montagem: 'placa' }] }).ids, alguns: aula({ medico: 'alguns', autorizados: ['ponte', 'marcha'] }, lim({ exercicio: 'nao' })),
      fusao: pede([0, 1, 2, 3, 4, 5].flatMap((n) => aula({ tem: ['fusaoL'], nivel: 3, min: 35 }, undefined, { n })), 'dobrar', 'rodar', 'esticar', 'mexerColuna'), cadeira: aula({ chao: 'nao' }).filter((i) => !['cadeira', 'pe'].includes(EX[i].onde)),
      forte: R.modoHoje({ dor: 8, energia: 3 }).modo, media: R.modoHoje({ dor: 5, energia: 3 }).modo, sobe: R.proximo({ ...base, nivelEm: '2026-02-01', reps: 3 }, { nivel: 1, teto: 3 }, Array.from({ length: 6 }, (_, i) => ({ date: '2026-02-' + String(3 + i * 3).padStart(2, '0'), modo: 'normal', ini: 3, fim: 2, esforco: 4 })), H)?.faz,
      desce: R.proximo({ ...base }, { nivel: 2, teto: 3 }, [{ date: '2026-02-20', ini: 2, fim: 7 }, { date: '2026-02-22', ini: 2, fim: 6 }], H)?.faz, fontes: Object.values(CUIDADOS).every((c) => c.nome && c.txt),
    };
  });
  const S = (x) => JSON.stringify(x);
  ok('cada exercício tem movimento e miniatura', r.iguais && !r.semMini.length, r); ok('lê hérnia, e não lê o que o relatório nega', S(r.hernia) === '["hernia"]' && !r.nega.length, [r.hernia, r.nega]); ok('distingue pescoço de lombar', r.cerv.includes('fusaoC') && r.lomb.includes('fusaoL'), [r.cerv, r.lomb]);
  ok('plano normal: três dias espalhados, fase 1', r.normal.nivel === 1 && S(r.normal.dias) === '[0,2,4]', r.normal); ok('coluna operada sem o sim do médico: só respirar', r.semSim === 0 && r.recente === 0, r); ok('médico disse não, ou há opiniões diferentes: só respirar', r.nao === 0 && r.dif === 0 && S(r.soAr) === '["respirar"]', r.soAr);
  ok('limites de quem operou mandam no «sim»', r.limNao === 0 && r.limAnda === 0 && r.limPeso === 1 && !r.limPesoMal.length, r); ok('com o exercício autorizado, as fases abrem', r.limSim === 4, r.limSim); ok('mesmo autorizado, vale o que é para evitar, o peso máximo e o «só caminhar»', !r.limFica.length && S(r.limContra) === '[0,0]', [r.limFica, r.limContra]); ok('a operação guardada na Saúde conta', r.opC.includes('fusaoC'), r.opC); ok('só alguns autorizados: só entram esses', r.alguns.includes('ponte') && r.alguns.every((i) => ['respirar', 'ponte', 'marcha'].includes(i)), r.alguns);
  ok('com fixação lombar, nada dobra, roda ou arqueia', !r.fusao.length, r.fusao); ok('só cadeira: nada no chão', !r.cadeira.length, r.cadeira); ok('dor forte só respira, dor média alivia', r.forte === 'respirar' && r.media === 'leve', r); ok('sobe quando corre bem, desce quando piora', r.sobe === 'subir' && r.desce === 'recuar', [r.sobe, r.desce]);

  // Perguntas, com um exame já na Saúde
  await p.evaluate(async () => { const { db } = await import('./js/db.js'); await db.set('saude', 'doc:t', { id: 'doc:t', type: 'doc', kind: 'Exame', title: 'Exame inventado', date: '2026-01-10', notes: 'Hérnia discal L4-L5. Sem sinais de estenose do canal.', files: [] }); location.hash = '#/inicio'; }); await p.waitForTimeout(600); await p.evaluate(() => { location.hash = '#/pilates'; }); await p.waitForTimeout(700); if (await p.$('.keypad')) await pin(); await p.waitForSelector('.pl-ola'); await p.waitForTimeout(700);
  await p.click('[data-a=perguntas]'); await p.click('[data-r=urina], [data-r]'); await p.click('[data-a=qprox]'); ok('um sinal de alarme para tudo e dá o número', await p.$('.pl-alerta a[href^="tel:"]')); await p.click('[data-a=qante]');
  const q = async (t, ...v) => { await p.waitForFunction((x) => document.querySelector('.pl-q h2')?.textContent.includes(x), t, { timeout: 5000 }); for (const x of v) await p.click(`[data-r="${x}"]`); const s = await p.$eval('.pl-q h2', (e) => e.textContent); await p.waitForTimeout(420); if (await p.$eval('.pl-q h2', (e) => e.textContent).catch(() => '') === s) await p.click('[data-a=qprox]'); };
  await q('sinais', 'nada'); await q('Onde te dói', 'lombar'); await q('Quanto te dói', '3'); await q('piora', 'nada'); await q('operado', 'nao');
  await p.waitForFunction(() => /falou nisto/.test(document.querySelector('.pl-q h2').textContent)); ok('o que leu no exame já vem marcado', await p.$eval('[data-r=hernia]', (e) => e.classList.contains('on') && /exames/.test(e.textContent)));
  await q('falou nisto'); await q('disse que podes', 'sim'); await q('deitar-te', 'sim'); await q('joelhos', 'sim'); await q('Pilates', 'nunca'); await q('ganhar', 'dor'); await q('dias'); await q('horas', '18:30'); await p.waitForSelector('.pl-plano');
  ok('o plano diz dias, minutos e razões', /3 aulas por semana, 15 minutos/.test(await p.textContent('.pl-plano')) && await p.locator('.pl-dia').count() === 3); ok('explica o que ficou de fora', /Hérnia/.test(await p.textContent('.pl-fora')));
  await p.click('#pl-avisa'); await p.waitForTimeout(500); ok('o aviso guarda só hora e dias', S(await p.evaluate(async () => (await (await import('./js/db.js')).db.chaves('saude')).filter((k) => k.startsWith('pilates:aviso')))) === '["pilates:aviso:1830-024"]');
  await p.click('[data-tab=corpo]'); ok('mostra a frase do exame', /Hérnia discal L4-L5/.test(await p.textContent('.pl-sei blockquote')) && !/estenose/i.test(await p.textContent('.pl-sei')));

  // A aula
  await p.click('[data-tab=hoje]'); ok('não começa sem saber a dor', await p.$eval('.pl-ir', (e) => e.disabled)); await p.click('[data-dor="2"]'); await p.click('.pl-ir'); await p.waitForSelector('.pl-ov.pronto', { timeout: 40000 });
  const est = () => p.evaluate(() => document.querySelector('.pl-ov').pl.estado()); await p.evaluate(() => document.querySelector('.pl-ov').pl.salta(0)); await p.waitForFunction(() => document.querySelector('.pl-ov').pl.estado().fase === 'faz'); ok('o treinador está a desenhar', await p.evaluate(() => { const c = document.querySelector('.pl-tela'); return c.width > 300 && c.height > 300; }));
  await p.evaluate(() => document.querySelector('.pl-ov').pl.salta(500)); await p.waitForFunction(() => document.querySelector('.pl-ov').pl.estado().i === 1); ok('acaba as repetições e passa ao seguinte', true); await p.click('[data-p=pausa]'); ok('pausa', (await est()).pausa);
  const cabe = await p.evaluate(() => [...document.querySelectorAll('.pl-ov button, .pl-diz, .pl-nome')].filter((e) => e.offsetParent).filter((e) => { const x = e.getBoundingClientRect(); return x.left < -1 || x.right > innerWidth + 1 || x.top < -1 || x.bottom > innerHeight + 1; }).length); ok('na aula cabe tudo no ecrã', !cabe, cabe);
  await p.click('[data-p=sai]'); if (await p.$('.pl-ov:not(.sai)')) await p.click('[data-p=sai]'); await p.waitForSelector('.pl-fim'); await p.click('[data-fdor="1"]'); await p.click('[data-esforco="4"]'); await p.locator('[data-doeu]').first().click(); await p.click('[data-a=guardasessao]'); await p.waitForSelector('.pl-heroi');
  ok('a aula e o exercício que doeu ficam guardados', await p.evaluate(async () => { const { db } = await import('./js/db.js'); const l = await db.all('saude'); return l.some(([k, v]) => k.startsWith('pilates:sessao:') && v.fim === 1 && v.ini === 2) && Object.keys(l.find(([k]) => k === 'pilates:perfil')[1].doeu).length === 1; }));
  await p.click('[data-tab=evolucao]'); ok('a evolução mostra a aula', await p.locator('.pl-hist li').count() === 1);
  await p.click('[data-tab=exercicios]'); await p.click('.pl-ex[data-ex=ponte]'); await p.waitForSelector('.pl-cena.ve', { timeout: 30000 }); ok('ficha com 3D, vídeo real e passos', await p.$('.pl-real video') && await p.locator('.pl-como li').count() >= 3);

  // O médico disse que não: marca-se na lista o que autorizar
  await p.click('[data-tab=corpo]'); await p.click('[data-medico=nao]'); await p.waitForTimeout(400); await p.click('[data-tab=hoje]'); ok('com um «não», a aula é só respirar', /só respirar/.test(await p.textContent('.pl-q')) && !await p.$('.pl-ir')); await p.click('[data-aut=ponte]'); await p.waitForTimeout(500); ok('marcar um exercício fica à vista na lista', await p.$eval('[data-aut=ponte]', (e) => e.classList.contains('on')));
  for (const t of ['hoje', 'plano', 'exercicios', 'evolucao', 'corpo']) { await p.click(`[data-tab=${t}]`); await p.waitForTimeout(250); const x = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); ok('sem deslizar para o lado: ' + t, x <= 0, x); }
  ok('nada de saúde saiu do aparelho', !fora.some((t) => /hérnia|pilates/i.test(t)), fora); ok('sem erros', !errs.length, errs);
  await b.close(); if (mal) { console.log(mal + ' falhas'); process.exit(1); }
})().catch((e) => { console.log('FALHA', e.message); process.exit(1); });
