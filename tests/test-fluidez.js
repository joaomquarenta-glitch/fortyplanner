// Fluidez em todos os temas: entrada em cascata, separadores, menu, janelas, e nada preso no fim.
const { chromium } = require('/opt/node-tools/node_modules/playwright');
let mau = 0; const ok = (t, v, x = '') => { console.log((v ? '✓ ' : '✗ FALHOU ') + t, v ? '' : x); if (!v) mau = 1; };
const conta = (id) => document.getAnimations().filter((a) => a.id === id).length;
const TEMAS = [['vidro', 'claro'], ['atelier', 'claro'], ['nexus', 'escuro'], ['brasa', 'escuro']];
const SECOES = ['diario', 'instagram', 'trabalho', 'reunioes', 'familia', 'casa', 'saude', 'relaxar', 'livros', 'dinheiro', 'sonhos', 'herois', 'podcast', 'calendario', 'revisao', 'fotografia', 'filmes', 'musica', 'festivais', 'viagens', 'personalizar', 'inicio'];
(async () => {
  const b = await chromium.launch();
  for (const [n, [estilo, modo]] of TEMAS.entries()) {
    const tel = n % 2 === 1, q = `${estilo} ${tel ? 'tel' : 'pc'}: `;
    const ctx = await b.newContext(tel ? { viewport: { width: 412, height: 915 }, isMobile: true, hasTouch: true } : { viewport: { width: 1440, height: 900 } });
    await ctx.route(/^https:/, (r) => r.abort());
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.addInitScript((a) => { if (!localStorage.getItem('fp-aspeto')) localStorage.setItem('fp-aspeto', JSON.stringify(a)); }, { estilo, modo });
    await p.goto('http://localhost:8765/'); await p.waitForTimeout(6500);
    const mal = [];
    for (const s of (n < 0 ? SECOES : ['trabalho', 'livros', 'dinheiro', 'inicio'])) {
      await p.evaluate((x) => { location.hash = '#/' + x; }, s);
      const entrou = await p.waitForFunction(() => document.getAnimations().some((a) => a.id === 'fp-entra'), null, { polling: 8, timeout: 3000 }).then(() => true, () => false);
      await p.waitForFunction(() => !document.getAnimations().some((a) => a.id === 'fp-entra'), null, { timeout: 9000 }).catch(() => {});
      const fim = await p.evaluate(() => ({ op: getComputedStyle(document.getElementById('main')).opacity, presos: [...document.querySelectorAll('#main .card:not(dialog)')].filter((c) => getComputedStyle(c).filter !== 'none' || getComputedStyle(c).scale !== 'none').length, larg: document.documentElement.scrollWidth <= innerWidth }));
      if (!entrou || fim.op !== '1' || fim.presos || !fim.larg) mal.push(s + JSON.stringify({ entrou, ...fim }));
    }
    ok(q + 'as secções entram em cascata e acabam nítidas', !mal.length, mal.join(' '));
    // separador: só o conteúdo novo entra, a marca desliza
    await p.evaluate(() => { location.hash = '#/dinheiro'; }); await p.waitForTimeout(2300);
    await p.click('#main [data-tab="orcamento"]'); await p.waitForFunction(() => document.getAnimations().some((a) => a.id === 'fp-marca'), null, { polling: 8, timeout: 2000 }).catch(() => {});
    const s = await p.evaluate(() => ({ e: document.getAnimations().filter((a) => a.id === 'fp-entra').length, m: document.getAnimations().filter((a) => a.id === 'fp-marca').length, cab: document.getAnimations().some((a) => a.id === 'fp-entra' && a.effect.target.closest('.page-head')) }));
    ok(q + 'separador: conteúdo em cascata, marca a deslizar, cabeçalho quieto', s.e > 2 && s.m === 1 && !s.cab, JSON.stringify(s));
    await p.waitForTimeout(2300); ok(q + 'a marca sai de cena', await p.evaluate(() => !document.querySelector('.a-marca, .a-deslizar') && !document.documentElement.classList.contains('a-entrar')));
    // escrever ou marcar coisas não faz a secção voltar a entrar
    await p.evaluate(() => { location.hash = '#/inicio'; }); await p.waitForTimeout(2300);
    await p.evaluate(() => window.dispatchEvent(new CustomEvent('fp-sync'))); await p.waitForTimeout(150);
    ok(q + 'dados de outro aparelho não animam', (await p.evaluate(conta, 'fp-entra')) === 0);
    // janelas
    await p.evaluate(() => { location.hash = '#/trabalho'; }); await p.waitForTimeout(2300);
    await p.click('#wk-repetidas'); await p.waitForSelector('dialog[open]');
    ok(q + 'a janela chega com movimento', await p.evaluate(() => document.querySelector('dialog[open]').getAnimations().length > 2));
    await p.waitForTimeout(700); ok(q + 'e fica nítida', await p.evaluate(() => { const c = getComputedStyle(document.querySelector('dialog[open]')); return c.opacity === '1' && c.filter === 'none'; }));
    await p.keyboard.press('Escape'); await p.waitForTimeout(600); ok(q + 'fecha de vez', await p.evaluate(() => ![...document.querySelectorAll('dialog')].some((d) => getComputedStyle(d).display !== 'none' && !d.classList.contains('ig-banco'))));
    if (!tel) { await p.click('.nav a[data-id="livros"]'); await p.waitForFunction(() => document.querySelector('.nav .a-marca'), null, { polling: 8, timeout: 2000 }).catch(() => {}); ok(q + 'a marca do menu desliza', (await p.evaluate(conta, 'fp-marca')) === 1); }
    // desligar
    await p.evaluate(() => { location.hash = '#/personalizar'; }); await p.waitForTimeout(1500); for (let k = 0; k < 12 && tel; k++) { console.log('DIAG', q, await p.evaluate(() => { const e = document.querySelector('button[data-anim="0"]'); e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); const o = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return JSON.stringify({ y: r.y, h: r.height, x: r.x, w: r.width, vis: [innerWidth, innerHeight, visualViewport.height, visualViewport.offsetTop, visualViewport.scale], doc: [document.documentElement.scrollWidth, document.documentElement.scrollHeight, scrollY], o: o && o.outerHTML.slice(0, 80), an: document.getAnimations().length, t: performance.now() }); })); await p.waitForTimeout(300); }
    await p.click('button[data-anim="0"]', { timeout: 8000 });
    await p.evaluate(() => { location.hash = '#/trabalho'; }); await p.waitForTimeout(120);
    await p.click('#wk-repetidas'); await p.waitForSelector('dialog[open]'); ok(q + 'desligadas, nada mexe', await p.evaluate(() => !document.getAnimations().some((a) => a.id.startsWith('fp-')) && !document.querySelector('dialog[open]').getAnimations().length));
    ok(q + 'sem erros', !errs.length, errs.join(' | '));
    await ctx.close();
  }
  const r = await (await b.newContext({ reducedMotion: 'reduce' })).newPage(); await r.goto('http://localhost:8765/'); await r.waitForTimeout(900); await r.evaluate(() => { location.hash = '#/trabalho'; }); await r.waitForTimeout(400);
  ok('com «reduzir movimento» nada mexe', await r.evaluate(() => !document.getAnimations().length && document.querySelector('main h1').textContent.trim() === 'Trabalho'));
  await b.close(); process.exit(mau);
})();
