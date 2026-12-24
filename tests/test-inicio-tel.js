// Início no telemóvel: igual ao do computador (as mesmas caixas, a mesma ordem, os mesmos botões, as mesmas filas com setas), com alvos de 40 px ou mais.
const { chromium } = require('/opt/node-tools/node_modules/playwright');
let mau = 0; const ok = (t, v) => { console.log((v ? '✓ ' : '✗ FALHOU ') + t); if (!v) mau = 1; };
const vistos = () => [...document.querySelectorAll('#in .in-dash .card')].filter((e) => e.getClientRects().length).map((e) => [e, e.getBoundingClientRect()]).sort(([, a], [, b]) => Math.round(a.top) - Math.round(b.top) || a.left - b.left).map(([e]) => e).map((e) => [...e.classList].find((c) => /^(dia|mt|in)-/.test(c) && !['dia-card', 'in-kpi', 'in-a'].includes(c)));
const pequenos = () => [...document.querySelectorAll('#in button,#in a,#in input,#in textarea')].filter((e) => e.getClientRects().length).map((e) => [e, e.getBoundingClientRect()]).filter(([, r]) => r.width < 36 || r.height < 39.5).map(([e, r]) => `${e.className || e.tagName} ${Math.round(r.width)}x${Math.round(r.height)}`);
const semear = async () => { const { db } = await import('./js/db.js'); const d = new Date(), k = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); const s = (c, v) => db.set('settings', c, v);
  await s('nome', 'Ana'); await s('habito:a', { id: 'a', name: 'Beber água', goal: 8, area: 'saude', days: [], created: k, order: 0 }); await s('habito:b', { id: 'b', name: 'Ler', goal: 1, area: 'mente', days: [], created: k, order: 1 }); await s('habito:c', { id: 'c', name: 'Caminhar', goal: 1, area: 'vida', days: [], created: k, order: 2 });
  await s('hfeito:' + k + ':b', 1); await s('hfeito:' + k + ':a', 3); await s('top3:' + k, [{ t: 'Enviar orçamento', done: true }, { t: 'Editar fotografias do fim de semana', done: false }]);
  await s('corpo:' + k, { agua: 3, sono: 7.5, mov: 20 }); await s('checkin:' + k, { humor: 3, energia: 2 }); await s('nota:n', { id: 'n', text: 'Comprar flores', color: 'rosa', created: k });
  await s('objetivo:o', { id: 'o', title: 'Viagem ao Japão', area: 'viagens', steps: [{ t: 'Datas', done: true }, { t: 'Voos', done: false }], created: k });
  await s('trk:t', { id: 't', tipo: 'contar', nome: 'Proteína', meta: 120, unid: 'g', passos: [20, 40], created: k }); await s('trk:s', { id: 's', tipo: 'semana', nome: 'Treino', meta: 4, created: k });
  await db.set('trabalho', 'x', { id: 'x', title: 'Preparar reunião', status: 'todo', priority: 'Alta', plan: k, assigned: k }); await db.set('familia', 'f', { id: 'f', name: 'Maria do Carmo', bDay: 2, bMonth: 1 }); };
const folga = () => { const f = document.querySelector('.in-faixa'), b = f.querySelector('.fx-pts button').getBoundingClientRect(), r = f.querySelector('.fx-rolo').getBoundingClientRect(), y = (e) => e.getBoundingClientRect().top; const s = [...document.querySelectorAll('#in .in-dash .card')].filter((e) => e.getClientRects().length && y(e) > y(f) + 10).sort((x, z) => y(x) - y(z))[0]; return [b.top - r.bottom, y(s) - b.bottom].map(Math.round); };
(async () => {
  const b = await chromium.launch();
  const abre = async (w, h, layout, aspeto) => { const ctx = await b.newContext({ viewport: { width: w, height: h }, ...(w < 861 ? { hasTouch: true, isMobile: true, deviceScaleFactor: 2 } : {}) }); await ctx.route(/^https:/, (r) => r.abort());
    const p = await ctx.newPage(); p.errs = []; p.on('pageerror', (e) => p.errs.push(e.message)); p.on('dialog', (d) => d.accept()); await p.goto('http://localhost:8765/#/inicio'); await p.waitForTimeout(700);
    await p.evaluate(semear); await p.evaluate(async ([l, a]) => { if (a) localStorage.setItem('fp-aspeto', JSON.stringify(a)); if (l) { const { db } = await import('./js/db.js'); await db.set('settings', 'inicio-layout', l); } }, [layout, aspeto]);
    await p.reload(); await p.waitForSelector('.in-habits', { state: 'attached' }); await p.waitForTimeout(1300); return p; };

  const ORDEM = 'in-hero,dia-sono,dia-agua,dia-mov,in-faixa,in-kpi-fam,in-pulse,in-habits,in-kpi-ig,in-kpi-sd,in-year,in-balance,mt-rev';
  // Título, frase e botões de cada caixa: têm de ser os mesmos nos dois.
  const textos = () => [...document.querySelectorAll('#in .in-dash .cx')].map((e) => [...e.querySelectorAll('.cx-t, .cx-p, .btn')].map((x) => x.textContent.trim()).join(' | ')).join('\n');
  const medidas = () => { const W = innerWidth; return { largo: document.documentElement.scrollWidth, estreitas: [...document.querySelectorAll('#in .in-dash .card')].filter((e) => e.getClientRects().length && Math.abs(e.offsetWidth - W * (e.closest('.in-fila') ? .85 : 1)) > 1).length,
    // dentro de uma fila, o que está escrito não sai da sua caixa
    saem: [...document.querySelectorAll('.in-fila .card *')].filter((e) => { const c = e.closest('.card').getBoundingClientRect(), r = e.getBoundingClientRect(); return e.getClientRects().length && !e.closest('svg, .re') && (r.right > c.right + 1 || r.left < c.left - 1); }).map((e) => e.className || e.tagName),
    fora: [...document.querySelectorAll('#in .in-head *, #in .card *')].filter((e) => e.getClientRects().length && !e.closest('svg, .re, .nv-fila, .fx-rolo, .in-cena') && (e.getBoundingClientRect().right > W + 1 || e.getBoundingClientRect().left < -1)).map((e) => e.className || e.tagName) }; };
  // O título, a frase, os botões e os campos de uma caixa não se tocam uns nos outros.
  const tocam = () => [...document.querySelectorAll('#in .in-dash .cx')].flatMap((c) => { const f = [...c.querySelectorAll('.cx-t, .cx-p, .btn, .mov-campo label, .cx-copos, .cx-n, .cx-vidro, .in-nums')].filter((e) => e.getClientRects().length).map((e) => [e, e.getBoundingClientRect()]);
    return f.flatMap(([a, x], i) => f.slice(i + 1).filter(([d, y]) => !a.contains(d) && x.left < y.right - 1 && y.left < x.right - 1 && x.top < y.bottom - 1 && y.top < x.bottom - 1).map(([d]) => a.className + ' com ' + d.className)); });

  const igual = async () => { const [p, q] = await Promise.all([abre(400, 880), abre(1440, 900)]);
    const v = await p.evaluate(vistos); ok('no telemóvel, as mesmas 13 caixas pela mesma ordem: ' + v, v.join() === ORDEM);
    const [a, b2] = [await p.evaluate(textos), await q.evaluate(textos)]; ok('os mesmos textos e botões no telemóvel e no computador', a === b2 && a.split('\n').length === 10);
    ok('sem «Mais cartões», alfinetes nem cartões antigos', await p.evaluate(() => !document.querySelector('[data-bt-mais], .bt-pin, .dia-top, .dia-check, .dia-ano, .dia-cabeca, .in-lema, .in-goals, .in-board') && !/Mais cartões|Top 3|Check-in|Contadores|Post-it/.test(document.querySelector('#in').textContent)));
    ok('os registos antigos continuam guardados', await p.evaluate(async () => { const { db } = await import('./js/db.js'); const k = (await db.all('settings')).map(([x]) => String(x)); return ['top3:', 'checkin:', 'nota:', 'objetivo:', 'trk:'].every((x) => k.some((y) => y.startsWith(x))); }));
    const m = await p.evaluate(medidas); ok('cada caixa ocupa a largura toda e nada sai do ecrã ' + JSON.stringify(m), m.largo === 400 && !m.estreitas && !m.fora.length && !m.saem.length);
    ok('alvos de 40 px ou mais ' + await p.evaluate(pequenos), !(await p.evaluate(pequenos)).length); ok('nada se toca ' + await p.evaluate(tocam), !(await p.evaluate(tocam)).length);
    await p.screenshot({ path: '/tmp/in-tel.png', fullPage: true });
    // usar as caixas com o dedo
    await p.tap('.cx-agua .btn >> nth=0'); await p.waitForTimeout(400); ok('mais um copo', /^1 L de 2 L/.test(await p.textContent('.cx-agua .cx-p')));
    await p.tap('[data-hcount=a][data-n="4"]'); await p.waitForTimeout(400); ok('marcar um hábito', await p.locator('.in-drop.on').count() === 4);
    await p.tap('[data-tarefa=x]'); await p.waitForTimeout(500); ok('marcar uma tarefa', await p.getAttribute('[data-tarefa=x]', 'aria-pressed') === 'true');
    ok('a faixa tem botões com os nomes ' + await p.evaluate(() => [...document.querySelectorAll('.in-faixa .fx-pts button')].map((b) => b.innerText.trim()).join(',')), await p.evaluate(() => { const b = [...document.querySelectorAll('.in-faixa .fx-pts button')]; return b.length === 5 && b.every((x) => { const r = x.getBoundingClientRect(); return x.innerText.trim() && r.left >= 0 && r.right <= innerWidth; }); }));
    { await p.locator('.in-faixa .fx-pts').scrollIntoViewIfNeeded(); await p.waitForTimeout(900); const g = await p.evaluate(folga); ok('os botões da faixa têm a mesma distância em cima e em baixo ' + g, Math.abs(g[0] - g[1]) <= 1 && g[0] >= 12); }
    await p.locator('.in-faixa').scrollIntoViewIfNeeded(); await p.tap('.in-faixa .fx-seta.d'); let i; for (let k = 0; k < 40 && i !== 1; k++) { await p.waitForTimeout(100); i = await p.evaluate(() => [...document.querySelectorAll('.in-faixa .fx-pts button')].findIndex((x) => x.getAttribute('aria-current') === 'true')); } ok('a seta da faixa passa à seguinte', i === 1);
    // organizar no telemóvel muda também o computador: é a mesma disposição guardada
    await p.evaluate(() => scrollTo(0, 0)); await p.tap('#in-org'); await p.waitForTimeout(400); await p.screenshot({ path: '/tmp/in-tel-org.png' });
    await p.tap('[data-bt-up=sono]'); await p.tap('[data-bt-vis=agua]'); await p.waitForTimeout(400); await p.tap('[data-bt-fim]');
    const L = await p.evaluate(async () => (await import('./js/db.js')).db.get('settings', 'inicio-layout')); await p.reload(); await p.waitForTimeout(1500);
    const novo = 'dia-sono,dia-mov,in-hero,' + ORDEM.split(',').slice(4).join(); // a fila do sono sobe inteira ok('a ordem e o que se esconde ficam guardados ' + (await p.evaluate(vistos)), (await p.evaluate(vistos)).join() === novo);
    await q.evaluate(async (l) => { const { db } = await import('./js/db.js'); await db.set('settings', 'inicio-layout', l); }, L); await q.reload(); await q.waitForTimeout(1500); ok('e no computador fica igual', await q.evaluate(() => [...document.querySelectorAll('#in .in-dash .card')].filter((e) => e.getClientRects().length).sort((x, y) => getComputedStyle(x).order - getComputedStyle(y).order).slice(0, 3).map((e) => e.className.match(/in-hero|dia-sono|dia-mov/)?.[0]).join()) === 'dia-sono,dia-mov,in-hero' && !await q.isVisible('.dia-agua'));
    await p.evaluate(() => { location.hash = '#/calendario'; }); await p.waitForTimeout(700); await p.evaluate(() => { location.hash = '#/inicio/revisao'; }); await p.waitForTimeout(2000); ok('uma ligação vai logo para a revisão do mês', await p.evaluate(() => { const r = document.querySelector('.mt-rev').getBoundingClientRect(); return Math.abs(r.top) < 120 && r.left >= 0 && r.right <= innerWidth; }));
    await p.evaluate(() => { location.hash = '#/inicio'; }); await p.waitForTimeout(900); await p.tap('.cx-dia [data-pc=tarefa]'); await p.waitForTimeout(1200);
    ok('a janela «Nova tarefa» cabe toda no telemóvel', await p.evaluate(() => { const d = document.querySelector('dialog[open]'); return !!d && d.scrollWidth <= d.clientWidth + 1 && [...d.querySelectorAll('input, select, textarea, button')].filter((e) => e.getClientRects().length).every((e) => e.getBoundingClientRect().right <= d.getBoundingClientRect().right); }));
    ok('sem erros ' + p.errs + q.errs, !p.errs.length && !q.errs.length); };

  // Quem tinha a disposição antiga do telemóvel fica com a do computador; o que estava escondido continua escondido.
  const guardada = async () => { const p = await abre(400, 880, { order: ['habitos', 'top3', 'agua'], dobra: ['check', 'mov'], span: { agua: 6 }, hidden: ['sono', 'saude'] });
    const v = await p.evaluate(vistos); ok('disposição antiga: ' + v, v.join() === ORDEM.split(',').filter((x) => !['dia-sono', 'in-kpi-sd'].includes(x)).join()); ok('sem erros ' + p.errs, !p.errs.length); };

  const temas = async (w, e, modo) => { const p = await abre(w, 880, null, { estilo: e, modo, paleta: null, letra: null, cantos: null }); const m = await p.evaluate(medidas), t = await p.evaluate(tocam), q = await p.evaluate(pequenos); await p.screenshot({ path: `/tmp/in-tema-${e}-${modo}.png`, fullPage: true });
    ok(`${w} ${e} ${modo} ${JSON.stringify(m)} ${t} ${q} ${p.errs}`, m.largo === w && !m.estreitas && !m.fora.length && !m.saem.length && !t.length && !q.length && !p.errs.length); };
  await Promise.all([igual(), guardada()]);
  await Promise.all([temas(360, 'vidro', 'escuro'), temas(412, 'atelier', 'claro'), temas(393, 'nexus', 'escuro')]);
  await Promise.all([temas(360, 'brasa', 'escuro'), temas(412, 'nuvens', 'claro'), temas(700, 'nuvens', 'escuro')]);
  await b.close(); process.exit(mau);
})().catch((e) => { console.error(e); process.exit(1); });
