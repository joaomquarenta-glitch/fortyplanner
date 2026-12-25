// Início em grande no computador: caixas de ponta a ponta com dados verdadeiros, tarefas que se marcam ali,
// lua que se arrasta, faixa com setas, Organizar próprio do computador, e o telemóvel como estava.
const { chromium } = require('/opt/node-tools/node_modules/playwright');
const falhas = []; const ok = (n, v) => { console.log(v ? 'ok ' : 'FALHOU', n); if (!v) falhas.push(n); };
const semear = async () => {
  const { db } = await import('./js/db.js'); const f = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }; const k = f(0);
  await db.set('trabalho', 'a', { id: 'a', title: 'Preparar <b>reunião</b>', status: 'doing', priority: 'Alta', plan: k, assigned: k });
  await db.set('trabalho', 'b', { id: 'b', title: 'Enviar orçamento', status: 'todo', priority: 'Baixa', plan: k, assigned: k });
  await db.set('settings', 'corpo:' + k, { agua: 3, sono: 7.5, mov: 20 }); await db.set('settings', 'corpo:' + f(-1), { agua: 1, sono: 6, mov: 40 });
  for (let i = 0; i < 9; i++) await db.set('settings', 'habito:' + i, { id: 'h' + i, name: 'Hábito ' + i, goal: i ? 1 : 8, area: 'saude', days: [], created: k, order: i });
  const p = new Date(); p.setDate(p.getDate() + 5); await db.set('familia', 'f', { id: 'f', name: 'Maria', bDay: p.getDate(), bMonth: p.getMonth() + 1 });
  await db.set('viagens', 'v:1', { id: '1', estado: 'marcada', destino: 'Quioto', pais: 'Japão', inicio: f(10), fim: f(20) });
  await db.set('livros', 'l', { id: 'l', title: 'O Livro <i>', author: 'Autora', status: 'a-ler', pages: 300 });
  await db.set('instagram', 'p', { id: 'p', date: f(1), time: '18:30', kind: 'Reel', caption: 'Olá', status: 'Agendado' });
};
const folga = () => { const f = document.querySelector('.in-faixa'), b = f.querySelector('.fx-pts button').getBoundingClientRect(), r = f.querySelector('.fx-rolo').getBoundingClientRect(), y = (e) => e.getBoundingClientRect().top; const s = [...document.querySelectorAll('#in .in-dash .card')].filter((e) => e.getClientRects().length && y(e) > y(f) + 10).sort((x, z) => y(x) - y(z))[0]; return [b.top - r.bottom, y(s) - b.bottom].map(Math.round); };
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const abre = async (w, tema, dados = true) => {
    const c = await b.newContext({ viewport: { width: w, height: 900 }, locale: 'pt-PT' }); await c.route(/^https:/, (r) => r.abort());
    const p = await c.newPage(); p.errs = []; p.on('pageerror', (e) => p.errs.push(e.message)); p.on('dialog', (d) => d.accept());
    if (tema) await p.addInitScript((t) => localStorage.setItem('fp-aspeto', JSON.stringify({ estilo: t[0], modo: t[1], paleta: null, letra: null, cantos: null })), tema);
    await p.goto('http://localhost:8765/#/inicio'); await p.waitForTimeout(700); if (dados) await p.evaluate(semear);
    await p.reload(); await p.waitForSelector('.dia-agua', { state: 'attached' }); await p.waitForTimeout(1500); return p;
  };
  const medidas = (p) => p.evaluate(() => { const W = document.documentElement.clientWidth, cs = [...document.querySelectorAll('#in .in-dash .card')].filter((e) => e.getClientRects().length).map((e) => ({ n: e.className, r: e.getBoundingClientRect() }));
    const larga = document.documentElement.scrollWidth > W, linhas = {}; const blocos = [...document.querySelectorAll('#in .in-dash :is(.in-fila, .in-hero, .in-faixa)')].filter((e) => e.getClientRects().length).map((e) => ({ r: e.getBoundingClientRect() })); blocos.forEach((c) => { (linhas[Math.round(c.r.top)] ||= []).push(c.r); });
    const tortas = [...document.querySelectorAll('.in-fila')].filter((f) => new Set([...f.querySelectorAll('.card')].filter((e) => e.getClientRects().length).map((e) => e.getBoundingClientRect()).map((r) => Math.round(r.top) + '/' + Math.round(r.height) + '/' + Math.round(r.width))).size > 1).length; // na mesma fila, todas do mesmo tamanho
    const buracos = tortas + Object.values(linhas).filter((l) => Math.min(...l.map((r) => r.left)) > 1 || Math.max(...l.map((r) => r.right)) < W - 1 || Math.abs(Math.max(...l.map((r) => r.height)) - Math.min(...l.map((r) => r.height))) > 1).length;
    return { n: cs.length, larga, buracos, baixas: cs.filter((c) => c.r.height < 280).map((c) => c.n), W }; });

  const base = async () => {
    const p = await abre(1440), t = (s) => p.textContent(s), m = await medidas(p);
    ok('13 caixas, de ponta a ponta, sem buracos ' + JSON.stringify(m), m.n === 13 && !m.larga && !m.buracos && !m.baixas.length);
    ok('números certos', /0,75 L de 2 L\. Faltam 1,25 L\./.test(await t('.cx-agua .cx-p')) && /3 de 8 copos/.test(await t('.cx-agua .cx-n')) && /20 dos 30 minutos/.test(await t('.cx-mov .cx-p')) && /2 de 7 esta semana/.test(await t('.cx-mov')) && /1 h de 3 h 30 min/.test(await t('.cx-mov')) && /Faltam 2 tarefas/.test(await t('.cx-dia .cx-p')) && /Maria faz anos daqui a 5 dias/.test(await t('.cx-fam')) && /Reel amanhã, às 18:30\. «Olá»/.test(await t('.cx-ig')));
    ok('texto escrito não vira código', await p.locator('.cx-folha span b, .fx-t i').count() === 0 && (await t('[data-tarefa=a] span')) === 'Preparar <b>reunião</b>');
    // marcar e desmarcar uma tarefa
    const est = () => p.evaluate(async () => { const { db } = await import('./js/db.js'); const x = await db.get('trabalho', 'a'); return x.status + '|' + (x.doneDate ? 1 : 0); });
    await p.click('[data-tarefa=a]'); await p.waitForTimeout(500);
    ok('marcar uma tarefa', await est() === 'done|1' && await p.getAttribute('[data-tarefa=a]', 'aria-pressed') === 'true' && /Falta 1 tarefa/.test(await t('.cx-dia .cx-p')));
    await p.click('[data-tarefa=a]'); await p.waitForTimeout(500); ok('desmarcar devolve ao estado em que estava', await est() === 'doing|0');
    // água e movimento
    await p.click('.cx-agua .btn >> nth=0'); await p.waitForTimeout(300); ok('mais um copo', /^1 L de 2 L/.test(await t('.cx-agua .cx-p')) && /4 de 8/.test(await t('.cx-agua .cx-n')));
    ok('o teclado continua no mesmo botão', await p.evaluate(() => document.activeElement.dataset.corpo === 'agua'));
    // arrastar a lua até ao topo do arco são 6 horas
    await p.click('[data-fl=sono]'); await p.locator('.sono-arco').scrollIntoViewIfNeeded(); await p.waitForTimeout(1000); // a fila acaba de deslizar antes de se agarrar a lua
    const pt = (x, y) => p.evaluate(([a, c]) => { const q = new DOMPoint(a, c).matrixTransform(document.querySelector('.sono-arco').getScreenCTM()); return [q.x, q.y]; }, [x, y]);
    await p.mouse.move(...await pt(190, 45)); await p.mouse.down(); await p.mouse.move(...await pt(120, 16), { steps: 5 }); await p.mouse.up(); await p.waitForTimeout(400);
    ok('a lua no topo do arco são 6 horas', await p.getAttribute('.sono-arco', 'aria-valuenow') === '6');
    // hábitos: nove plantas cabem na caixa
    ok('nove hábitos à vista', await p.evaluate(() => { const c = document.querySelector('.cx-hab').getBoundingClientRect(); const h = [...document.querySelectorAll('.cx-hab .in-hab')].map((e) => e.getBoundingClientRect()); return h.length === 9 && h.every((r) => r.bottom <= c.bottom + 1 && r.left >= c.left - 1 && r.right <= c.right + 1); }));
    // faixa
    { await p.locator('.in-faixa .fx-pts').scrollIntoViewIfNeeded(); await p.waitForTimeout(900); const g = await p.evaluate(folga); ok('os botões da faixa têm a mesma distância em cima e em baixo ' + g, Math.abs(g[0] - g[1]) <= 1 && g[0] >= 12); }
    const F = () => p.evaluate(() => { const R = document.querySelector('.in-faixa .fx-rolo'), m = R.getBoundingClientRect(), i = [...R.children].findIndex((s) => Math.abs((s.getBoundingClientRect().left + s.getBoundingClientRect().right) / 2 - (m.left + m.right) / 2) < 4); return [i, [...document.querySelectorAll('.in-faixa .fx-pts button')].findIndex((x) => x.getAttribute('aria-current') === 'true'), R.children.length].join(); });
    const espera = async (q) => { let v; for (let i = 0; i < 40; i++) { v = await F(); if (v === q) break; await p.waitForTimeout(100); } return v; }; // o deslizar acaba quando acaba, não a uma hora certa
    await p.locator('.in-faixa').scrollIntoViewIfNeeded(); await p.waitForTimeout(300);
    ok('faixa começa na primeira ' + await F(), (await espera('0,0,5')) === '0,0,5' && await p.isHidden('.in-faixa .fx-seta.e') && /Quioto/.test(await t('.fx-sl')) && /Daqui a 10 dias/.test(await t('.fx-sl')));
    await p.click('.in-faixa .fx-seta.d'); await p.waitForTimeout(900); ok('seta passa à seguinte ' + await F(), (await espera('1,1,5')) === '1,1,5');
    await p.click('.in-faixa .fx-pts button >> nth=3'); await p.waitForTimeout(1000); ok('pontos ' + await F(), (await espera('3,3,5')) === '3,3,5' && /O Livro <i>/.test(await p.textContent('.fx-sl >> nth=3')));
    await p.focus('.in-faixa .fx-rolo'); await p.keyboard.press('ArrowLeft'); await p.waitForTimeout(900); ok('teclado ' + await F(), (await espera('2,2,5')) === '2,2,5');
    await p.evaluate(() => window.dispatchEvent(new Event('fp-sync'))); await p.waitForTimeout(900); ok('um redesenho não a faz voltar ao princípio ' + await F(), (await espera('2,2,5')) === '2,2,5');
    // Organizar
    await p.evaluate(() => scrollTo(0, 0)); await p.click('#in-org'); await p.waitForTimeout(400); ok('lista com a faixa', await p.locator('.bt-row').count() === 13);
    ok('com o painel aberto nada sai da janela', !(await medidas(p)).larga);
    await p.click('[data-bt-up=sono]'); await p.click('[data-bt-up=mov]'); await p.click('[data-bt-vis=faixa]'); await p.waitForTimeout(400); await p.click('[data-bt-fim]'); await p.waitForTimeout(400);
    const L = await p.evaluate(async () => (await (await import('./js/db.js')).db.get('settings', 'inicio-layout')));
    ok('guarda a ordem (a fila sobe inteira; dentro dela troca-se) e o que se esconde ' + L.pcOrdem.slice(0, 4), L.pcOrdem.slice(0, 4).join() === 'sono,mov,agua,hero' && L.hidden.includes('faixa'));
    const m2 = await medidas(p); ok('sem buracos depois de mudar ' + JSON.stringify(m2), m2.n === 12 && !m2.buracos);
    ok('acaba nas caixas, sem lista de ligações por baixo', await p.evaluate(() => { const r = (q) => document.querySelector(q).getBoundingClientRect().bottom; return !document.querySelector('.in-pe') && r('#in') - r('.in-dash') < 40; }));
    // estreitar a janela deixa as mesmas caixas, uma por linha
    await p.setViewportSize({ width: 420, height: 880 }); await p.waitForTimeout(900);
    const m3 = await medidas(p); ok('janela estreita: as mesmas caixas, uma por linha ' + JSON.stringify(m3), m3.n === 12 && !m3.larga && !m3.buracos && await p.isVisible('.cx-agua'));
    await p.setViewportSize({ width: 1440, height: 900 }); await p.waitForTimeout(900); ok('janela larga: caixas grandes', await p.evaluate(() => !!document.querySelector('.in-g .cx-agua')));
    await p.click('.cx-dia [data-pc=tarefa]'); await p.waitForTimeout(1200); ok('Nova tarefa abre a janela no Trabalho', await p.evaluate(() => location.hash === '#/trabalho' && !!document.querySelector('dialog[open]')));
    ok('sem erros ' + p.errs, !p.errs.length); await p.context().close();
  };
  const janelas = async ([w, tema, dados]) => { const p = await abre(w, tema, dados), m = await medidas(p), nome = `${w} ${tema || ''}${dados === false ? ' sem dados' : ''} `;
    const s = await p.evaluate(() => { const v = (e) => e.getClientRects().length, junta = []; document.querySelectorAll('.in-g .cx-t, .in-g .cx-p, .fx-sl h2, .fx-t').forEach((e) => { if (v(e) && e.scrollWidth > e.clientWidth + 1) junta.push(e.textContent.slice(0, 30)); }); return junta.join() + (/undefined|NaN|null/.test(document.querySelector('#in').innerText) ? ' texto estragado' : ''); });
    const nuvens = tema && tema[0] === 'nuvens'; ok(nome + JSON.stringify(m) + s, !m.larga && !s && (nuvens || !m.buracos) && !p.errs.length); await p.context().close(); };
  await Promise.all([base(), (async () => { for (const j of [[861], [1100, ['nuvens', 'escuro']], [1920, ['atelier', 'claro']]]) await janelas(j); })(), (async () => { for (const j of [[1280, ['brasa', 'escuro'], false], [980, null, false], [1000, ['nexus', 'escuro']]]) await janelas(j); })()]);
  await b.close(); console.log(falhas.length ? 'FALHARAM ' + falhas.length : 'TUDO CERTO'); if (falhas.length) process.exit(1);
})().catch((e) => { console.error(e); process.exit(1); });
