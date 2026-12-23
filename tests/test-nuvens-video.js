// Tema «Nuvens»: a fila de cartões, a saudação palavra a palavra, as pastas e «A minha mente».
const { chromium } = require('/opt/node-tools/node_modules/playwright');
let mau = 0; const ok = (t, v, x = '') => { console.log((v ? '✓ ' : '✗ FALHOU ') + t, v ? '' : x); if (!v) mau = 1; };
(async () => {
  const b = await chromium.launch();
  for (const tel of [false, true]) {
    const q = tel ? 'tel: ' : 'pc: ';
    const ctx = await b.newContext(tel ? { viewport: { width: 412, height: 915 }, isMobile: true, hasTouch: true } : { viewport: { width: 1440, height: 900 } });
    await ctx.route(/^https:/, (r) => r.abort());
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('dialog', (d) => d.accept('Quarenta'));
    const ha = (id) => p.waitForFunction((i) => document.getAnimations().some((a) => a.id === i), id, { polling: 8, timeout: 5000 }).then(() => true, () => false);
    const vai = (s) => p.evaluate((x) => { location.hash = '#/' + x; }, s);
    await p.addInitScript(() => { if (!localStorage.getItem('fp-aspeto')) localStorage.setItem('fp-aspeto', JSON.stringify({ estilo: 'nuvens', modo: 'claro' })); });
    await p.goto('http://localhost:8765/#/trabalho'); await p.waitForTimeout(2500);
    await p.evaluate(async () => {
      const { db } = await import('./js/db.js'); const c = document.createElement('canvas'); c.width = 60; c.height = 80; const x = c.getContext('2d');
      for (let i = 0; i < 8; i++) { x.fillStyle = `hsl(${i * 40} 60% 60%)`; x.fillRect(0, 0, 60, 80); const img = await new Promise((r) => c.toBlob(r, 'image/jpeg')); await db.set('fotos', 'f' + i, { id: 'f' + i, date: '2026-12-0' + (i + 1), cat: ['familia', 'viagens'][i % 2], title: 'Foto ' + i, place: '', img, thumb: img }); }
      await db.set('livros', 'b1', { id: 'b1', title: '<b>Pensa</b>', author: 'John Verdon', status: 'a-ler' });
    });
    await vai('inicio'); ok(q + 'a saudação chega palavra a palavra', await ha('fp-palavra')); await p.waitForTimeout(2500);
    const i1 = await p.evaluate(() => ({ n: document.querySelectorAll('.nv-foto').length, img: document.querySelectorAll('.nv-foto-i > img').length, reais: document.querySelectorAll('.nv-foto-i > :is(img, .re)').length, topo: document.querySelector('.nv-fila').getBoundingClientRect().top >= document.querySelector('.in-head-main').getBoundingClientRect().bottom, alt: new Set([...document.querySelectorAll('.nv-foto')].map((x) => Math.round(x.getBoundingClientRect().top))).size, passos: document.querySelectorAll('.nv-passo').length, fita: document.querySelectorAll('.nv-t').length, livro: document.querySelectorAll('.nv-foto b')[1].textContent, campo: document.querySelector('#dia-cabeca').offsetHeight > 0, larg: document.documentElement.scrollWidth <= innerWidth }));
    ok(q + 'fila nivelada, campo de ideias aberto, passos e fita', i1.n === 6 && i1.img === 1 && i1.reais === 6 && i1.topo && i1.alt === 1 && i1.passos === 6 && i1.fita === 8 && i1.livro === '<b>Pensa</b>' && i1.campo && i1.larg, JSON.stringify(i1));
    await p.evaluate(() => window.dispatchEvent(new CustomEvent('fp-sync'))); await p.waitForTimeout(400);
    ok(q + 'atualizar os dados não repete a entrada nem duplica', await p.evaluate(() => document.querySelectorAll('.nv-fila').length === 1 && document.querySelectorAll('.nv-base').length === 1 && !document.getAnimations().some((a) => a.id === 'fp-palavra')));
    // mudar de tema com o Início aberto
    const tema = (e) => p.evaluate(async (x) => { (await import('./js/aspeto.js')).applyAspeto({ estilo: x, modo: 'claro' }); }, e);
    await tema('vidro'); await p.waitForTimeout(400); ok(q + 'noutro tema a fila sai', await p.evaluate(() => !document.querySelector('.nv-fila') && !document.querySelector('.nv-ideia').offsetHeight));
    await tema('nuvens'); await p.waitForTimeout(1200); ok(q + 'e volta com o Nuvens', await p.evaluate(() => document.querySelectorAll('.nv-foto').length === 6));
    // pastas
    await vai('fotografia'); await p.waitForTimeout(1500); await p.click('#main [data-tab="albuns"]');
    ok(q + 'as fotografias voam para as pastas', await ha('fp-voo')); await p.waitForTimeout(3600);
    const pa = await p.evaluate(() => ({ f: document.querySelectorAll('.nv-pasta-f img').length, m: document.querySelectorAll('.nv-monte').length }));
    ok(q + 'e ficam arrumadas, sem monte', pa.f === 8 && !pa.m, JSON.stringify(pa));
    await p.click('.nv-pasta[data-cat="viagens"]'); await p.waitForTimeout(600); ok(q + 'tocar numa pasta abre as fotografias', await p.evaluate(() => !document.querySelector('.nv-pasta')));
    await vai('calendario');
    await p.waitForFunction(() => document.getAnimations().some((a) => a.id === 'fp-entra' && a.effect.target.closest('.cal-days')), null, { polling: 8, timeout: 4000 }).catch(() => {});
    ok(q + 'o mês enche-se dia a dia', await p.evaluate(() => document.getAnimations().filter((a) => a.id === 'fp-entra' && a.effect.target.closest('.cal-days')).length) > (tel ? 3 : 20));
    // A minha mente
    await vai('mente'); ok(q + 'a flor abre', await ha('fp-petala')); await p.waitForTimeout(2600);
    ok(q + 'onze fichas ligadas por fios, 0%', await p.evaluate(() => document.querySelectorAll('.mn-f').length === 11 && document.querySelectorAll('.mn-fios path').length === 11 && document.querySelector('.mn-pct').textContent === '0%'));
    await p.click('[data-ficha="gosto"]'); await p.fill('#mn-ficha textarea', '<i>Crime</i> e fotografia'); await p.click('[data-guarda]'); await p.waitForTimeout(500);
    const m = await p.evaluate(() => ({ p: document.querySelector('.mn-pct').textContent, l: document.querySelector('#mn-ficha li span').textContent, f: document.querySelector('[data-ficha="gosto"]').classList.contains('cheia'), v: document.querySelectorAll('.mn-p.viva').length }));
    ok(q + 'guardar enche a flor', m.p === '9%' && m.l === '<i>Crime</i> e fotografia' && m.f && m.v > 0, JSON.stringify(m));
    await p.click('[data-nome]'); await p.waitForTimeout(400); await p.reload(); await p.waitForTimeout(3000);
    ok(q + 'fica guardado depois de recarregar', await p.evaluate(() => document.querySelector('.mn-pct').textContent === '9%' && document.querySelector('.mn-nome').textContent === 'Quarenta'));
    await p.click('#mn-tudo'); ok(q + 'ver tudo numa lista', await p.evaluate(() => document.querySelectorAll('.mn-l').length === 11 && document.querySelector('#mn-palco').offsetHeight === 0)); await p.click('#mn-tudo');
    // menu
    if (tel) { await p.click('#tab-more'); await p.waitForTimeout(600); }
    ok(q + 'o perfil no menu mostra nome e percentagem', /Quarenta.*9%/s.test(await p.textContent((tel ? '#settings-sheet' : '.side') + ' .nv-eu')));
    await p.click((tel ? '#settings-sheet' : '.side') + ' .nv-ideia'); await p.waitForTimeout(1800);
    ok(q + '«Começar uma ideia» abre o campo pronto a escrever', await p.evaluate(() => document.activeElement.id === 'dia-cabeca'));
    // Filmes: a barra fica por baixo da imagem, também ao descer a página
    await vai('filmes'); await p.waitForSelector('.sv-hero'); await p.waitForTimeout(1500);
    const fi = await p.evaluate(() => { const h = document.querySelector('.sv-hero').getBoundingClientRect(), a = document.querySelector('.sv-bar'); return { folga: a.getBoundingClientRect().top - h.bottom, pos: getComputedStyle(a).position }; });
    ok(q + 'Filmes: a barra não tapa a imagem', fi.folga >= 10 && fi.pos !== 'sticky', JSON.stringify(fi));
    if (process.env.FOTO) await p.screenshot({ path: process.env.FOTO + (tel ? 't' : 'p') + '.png' });
    // movimento reduzido
    await p.emulateMedia({ reducedMotion: 'reduce' }); await vai('fotografia'); await p.waitForTimeout(900); await p.click('#main [data-tab="albuns"]'); await p.waitForTimeout(200);
    ok(q + 'com movimento reduzido nada voa', await p.evaluate(() => !document.getAnimations().some((a) => a.id === 'fp-voo') && !document.querySelector('.nv-monte')));
    ok(q + 'sem erros', !errs.length, errs.join(' | ')); await ctx.close();
  }
  await b.close(); process.exit(mau);
})();
