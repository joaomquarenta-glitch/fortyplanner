// Início no telemóvel: só o essencial aberto, o resto em «Mais cartões» a um toque, alvos com 40 px ou mais, disposição guardada respeitada.
const { chromium } = require('/opt/node-tools/node_modules/playwright');
let mau = 0; const ok = (t, v) => { console.log((v ? '✓ ' : '✗ FALHOU ') + t); if (!v) mau = 1; };
const vistos = () => [...document.querySelectorAll('#in .in-dash .card')].filter((e) => e.getClientRects().length).sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top).map((e) => [...e.classList].find((c) => /^(dia|mt|in)-/.test(c) && !['dia-card', 'in-kpi', 'in-a'].includes(c)));
const pequenos = () => [...document.querySelectorAll('#in button,#in a,#in input,#in textarea')].filter((e) => e.getClientRects().length).map((e) => [e, e.getBoundingClientRect()]).filter(([, r]) => r.width < 36 || r.height < 39.5).map(([e, r]) => `${e.className || e.tagName} ${Math.round(r.width)}x${Math.round(r.height)}`);
const semear = async () => { const { db } = await import('./js/db.js'); const d = new Date(), k = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); const s = (c, v) => db.set('settings', c, v);
  await s('nome', 'Ana'); await s('habito:a', { id: 'a', name: 'Beber água', goal: 8, area: 'saude', days: [], created: k, order: 0 }); await s('habito:b', { id: 'b', name: 'Ler', goal: 1, area: 'mente', days: [], created: k, order: 1 }); await s('habito:c', { id: 'c', name: 'Caminhar', goal: 1, area: 'vida', days: [], created: k, order: 2 });
  await s('hfeito:' + k + ':b', 1); await s('hfeito:' + k + ':a', 3); await s('top3:' + k, [{ t: 'Enviar orçamento', done: true }, { t: 'Editar fotografias do fim de semana', done: false }]);
  await s('corpo:' + k, { agua: 3, sono: 7.5, mov: 20 }); await s('checkin:' + k, { humor: 3, energia: 2 }); await s('nota:n', { id: 'n', text: 'Comprar flores', color: 'rosa', created: k });
  await s('objetivo:o', { id: 'o', title: 'Viagem ao Japão', area: 'viagens', steps: [{ t: 'Datas', done: true }, { t: 'Voos', done: false }], created: k });
  await s('trk:t', { id: 't', tipo: 'contar', nome: 'Proteína', meta: 120, unid: 'g', passos: [20, 40], created: k }); await s('trk:s', { id: 's', tipo: 'semana', nome: 'Treino', meta: 4, created: k });
  await db.set('trabalho', 'x', { id: 'x', title: 'Preparar reunião', status: 'todo', priority: 'Alta', plan: k, assigned: k }); await db.set('familia', 'f', { id: 'f', name: 'Maria do Carmo', bDay: 2, bMonth: 1 }); };
(async () => {
  const b = await chromium.launch();
  const abre = async (w, h, layout, aspeto) => { const ctx = await b.newContext({ viewport: { width: w, height: h }, ...(w < 861 ? { hasTouch: true, isMobile: true, deviceScaleFactor: 2 } : {}) }); await ctx.route(/^https:/, (r) => r.abort());
    const p = await ctx.newPage(); p.errs = []; p.on('pageerror', (e) => p.errs.push(e.message)); p.on('dialog', (d) => d.accept()); await p.goto('http://localhost:8765/#/inicio'); await p.waitForTimeout(700);
    await p.evaluate(semear); await p.evaluate(async ([l, a]) => { if (a) localStorage.setItem('fp-aspeto', JSON.stringify(a)); if (l) { const { db } = await import('./js/db.js'); await db.set('settings', 'inicio-layout', l); } }, [layout, aspeto]);
    await p.reload(); await p.waitForSelector(w < 861 ? '[data-bt-mais=postits]' : '.dia-agua'); await p.waitForTimeout(1300); return p; };

  const essencial = async () => { const p = await abre(400, 880);
    const v = await p.evaluate(vistos); ok('abertos: ' + v, v.length === 3 && ['dia-top', 'in-hero', 'in-habits'].every((x) => v.includes(x)));
    ok('17 botões em «Mais»', await p.locator('[data-bt-mais]').count() === 17);
    const r = await p.evaluate(() => Object.fromEntries([...document.querySelectorAll('[data-bt-mais]')].map((e) => [e.dataset.btMais, e.querySelector('small').textContent]))); console.log(JSON.stringify(r));
    ok('resumos certos', r.agua === '0,75 L de 2 L' && r.sono === '7h 30m' && r.mov === '20 min' && r.check === 'Humor bom · Energia média' && r.anos === 'Maria do Carmo' && r.postits === '1 post-it' && r.objetivos === '0 de 1 cumpridos' && !Object.values(r).some((x) => !x || /NaN|undefined/.test(x)));
    ok('alvos do essencial ' + await p.evaluate(pequenos), !(await p.evaluate(pequenos)).length);
    await p.screenshot({ path: '/tmp/in-tel.png', fullPage: true });
    const mal = [];
    for (const id of await p.evaluate(() => [...document.querySelectorAll('button[data-bt-mais]')].map((e) => e.dataset.btMais))) {
      await p.click(`[data-bt-mais=${id}]`); await p.waitForTimeout(650);
      const x = await p.evaluate((i) => { const c = [...document.querySelectorAll('#in .in-dash .card')].filter((e) => e.getClientRects().length); const t = document.querySelector(`[data-bt-mais=${i}]`), rt = t.getBoundingClientRect(); const m = c.map((e) => e.getBoundingClientRect()).filter((q) => q.top >= rt.bottom && q.top - rt.bottom < 20); const fora = c.flatMap((e) => [...e.querySelectorAll('*')].filter((q) => !q.closest('svg,.in-blob,.dia-heat') && q.getBoundingClientRect().right > e.getBoundingClientRect().right + 1)).length; return { n: c.length, baixo: m.length, exp: t.getAttribute('aria-expanded'), larg: document.documentElement.scrollWidth, fora, vista: rt.top >= -1 && rt.top < innerHeight && (i !== 'ano' || (() => { const h = document.querySelector('.dia-heat').getBoundingClientRect(), n = document.querySelector('.dia-heat .now').getBoundingClientRect(); return n.left >= h.left && n.right <= h.right; })()) }; }, id);
      const pq = await p.evaluate(pequenos); if (x.n !== 4 || x.baixo !== 1 || x.exp !== 'true' || x.larg > 400 || x.fora || !x.vista || pq.length) mal.push(id + JSON.stringify(x) + pq);
      if (['agua', 'revisao', 'consist', 'contadores'].includes(id)) await p.screenshot({ path: `/tmp/in-tel-${id}.png` });
    }
    ok('cada botão abre só o seu cartão, por baixo, com alvos de 40 px ' + mal.join('\n   '), !mal.length);
    await p.click('[data-bt-mais=postits]'); await p.waitForTimeout(400); ok('segundo toque fecha', (await p.evaluate(vistos)).length === 3);
    await p.click('[data-bt-mais=agua]'); await p.waitForTimeout(400); await p.click('.dia-mais'); await p.waitForTimeout(500);
    ok('o resumo acompanha e o cartão continua aberto', await p.textContent('[data-bt-mais=agua] small') === '1 L de 2 L' && await p.isVisible('.dia-agua'));
    await p.click('[data-hcount=a][data-n="4"]'); await p.waitForTimeout(400); ok('marcar um hábito não fecha o cartão', await p.isVisible('.dia-agua') && await p.locator('.in-drop.on').count() === 4);
    // Organizar: alfinete e interruptor
    await p.click('#in-org'); await p.waitForTimeout(400); await p.screenshot({ path: '/tmp/in-tel-org.png' });
    await p.click('[data-bt-pin=agua]'); await p.click('[data-bt-vis=ano]'); await p.click('[data-bt-fim]'); await p.reload(); await p.waitForTimeout(1500);
    ok('alfinete e esconder ficam guardados', await p.isVisible('.dia-agua') && await p.locator('[data-bt-mais=agua],[data-bt-mais=ano]').count() === 0 && !await p.isVisible('.dia-ano'));
    // Pesquisa e atalho abrem o cartão recolhido
    await p.evaluate(() => { location.hash = '#/inicio/postits'; }); await p.waitForTimeout(1500); ok('ligação da pesquisa abre os post-its', await p.isVisible('.in-board'));
    await p.evaluate(async () => { location.hash = '#/inicio'; (await import('./js/atalhos.js')).runAtalho('cabeca'); }); await p.waitForTimeout(1500); ok('atalho abre «Despejar a cabeça» e põe lá o cursor', await p.isVisible('#dia-cabeca') && await p.evaluate(() => document.activeElement.id === 'dia-cabeca'));
    await p.click('[data-bt-mais=ig]'); await p.waitForTimeout(700); ok('Instagram vai direto à secção', await p.evaluate(() => location.hash) === '#/instagram');
    ok('sem erros ' + p.errs, !p.errs.length); };

  const guardada = async () => { const p = await abre(400, 880, { order: ['habitos', 'top3'], span: { agua: 6 }, hidden: ['sono', 'hero'] });
    const v = await p.evaluate(vistos); ok('disposição antiga respeitada: ' + v, v.join() === 'in-habits,dia-top' && await p.locator('[data-bt-mais=sono],[data-bt-mais=hero]').count() === 0); ok('sem erros ' + p.errs, !p.errs.length); };

  const pc = async () => { const p = await abre(1440, 900); const v = await p.evaluate(vistos); ok('no computador ficam os 20 cartões e a faixa', v.length === 21 && v.includes('in-faixa') && await p.locator('[data-bt-mais]:visible,.bt-mais-t:visible').count() === 0);
    await p.click('#in-org'); await p.waitForTimeout(400); ok('sem alfinetes no computador', await p.locator('.bt-pin:visible').count() === 0);
    await p.screenshot({ path: '/tmp/in-pc.png' }); await p.click('[data-bt-fim]'); await p.setViewportSize({ width: 400, height: 880 }); await p.waitForTimeout(400); ok('ao estreitar a janela aparece «Mais»', await p.locator('[data-bt-mais]:visible').count() === 17); ok('sem erros ' + p.errs, !p.errs.length); };

  const temas = async (e, modo) => { const p = await abre(400, 880, null, { estilo: e, modo, paleta: null, letra: null, cantos: null }); await p.click('[data-bt-mais=check]'); await p.waitForTimeout(700); await p.screenshot({ path: `/tmp/in-tema-${e}-${modo}.png`, fullPage: true }); ok(`${e} ${modo} (${await p.evaluate(() => document.documentElement.dataset.theme)}) sem erros ` + p.errs, !p.errs.length); };
  await Promise.all([essencial(), guardada(), pc()]);
  await Promise.all([temas('vidro', 'escuro'), temas('atelier', 'claro'), temas('nexus', 'escuro'), temas('brasa', 'escuro')]);
  await b.close(); process.exit(mau);
})().catch((e) => { console.error(e); process.exit(1); });
