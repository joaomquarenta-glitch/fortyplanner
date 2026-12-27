// Tema «Nuvens»: céu a mexer, cartões sem desfoque, entrada um a um, e tudo parado quando deve estar.
const { chromium } = require('/opt/node-tools/node_modules/playwright');
let mau = 0; const ok = (t, v, x = '') => { console.log((v ? '✓ ' : '✗ FALHOU ') + t, v ? '' : x); if (!v) mau = 1; };
const entradas = () => document.getAnimations().filter((a) => a.id === 'fp-entra').map((a) => { const r = a.effect.target.getBoundingClientRect(); return { espera: a.effect.getTiming().delay, x: r.left, y: r.top }; });
(async () => {
  const b = await chromium.launch();
  for (const [nome, op] of [['pc', { viewport: { width: 1440, height: 900 } }], ['tel', { viewport: { width: 412, height: 915 }, isMobile: true, hasTouch: true }]]) for (const modo of ['claro', 'escuro']) {
    const q = `${nome} ${modo}: `;
    const ctx = await b.newContext(op); await ctx.route(/^https:/, (r) => r.abort());
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    const falhas = []; p.on('response', (r) => { if (r.status() >= 400) falhas.push(r.url()); });
    await p.addInitScript((m) => { if (!localStorage.getItem('fp-aspeto')) localStorage.setItem('fp-aspeto', JSON.stringify({ estilo: 'nuvens', modo: m })); }, modo);
    await p.goto('http://localhost:8765/'); await p.waitForTimeout(6500); // as secções já estão em memória
    ok(q + 'tema aplicado', await p.evaluate(() => document.documentElement.dataset.theme) === 'nuvens-' + modo);
    ok(q + 'as 3 nuvens estão à vista e a mexer', await p.evaluate(() => [...document.querySelectorAll('.bg .nv')].every((n) => getComputedStyle(n).backgroundImage.includes('ceu-solta') && n.getAnimations().some((a) => a.playState === 'running'))));
    ok(q + 'cartões sem desfoque por trás', await p.evaluate(() => [...document.querySelectorAll('.card')].every((c) => getComputedStyle(c).backdropFilter === 'none')));
    // muda de secção e apanha a entrada
    await p.evaluate(() => { window.__nuvem = document.querySelector('.nv-a').getAnimations()[0]; window.__t = window.__nuvem.currentTime; location.hash = '#/trabalho'; });
    let e = []; for (let i = 0; i < 60 && !e.length; i++) { e = await p.evaluate(entradas); if (!e.length) await p.waitForTimeout(15); }
    ok(q + 'os cartões entram um a um', e.length > 3 && e.every((x, i) => !i || x.espera >= e[i - 1].espera) && e[1].espera > e[0].espera, JSON.stringify(e));
    await p.waitForFunction(() => !document.getAnimations().some((a) => a.id === 'fp-entra'), null, { timeout: 15000 }).catch(() => {}); await p.waitForTimeout(400);
    ok(q + 'no fim nada fica escondido', await p.evaluate(() => !document.getAnimations().some((a) => a.id === 'fp-entra') && document.getElementById('main').style.opacity === '' && [...document.querySelectorAll('main .card:not(dialog)')].every((c) => getComputedStyle(c).opacity === '1' && getComputedStyle(c).filter === 'none')));
    ok(q + 'o céu não recomeça', await p.evaluate(() => document.querySelector('.nv-a').getAnimations()[0] === window.__nuvem && window.__nuvem.currentTime > window.__t));
    await p.evaluate(() => window.dispatchEvent(new CustomEvent('fp-sync'))); await p.waitForTimeout(120);
    ok(q + 'dados de outro aparelho não voltam a animar', (await p.evaluate(entradas)).length === 0);
    // mudanças seguidas
    for (const s of ['livros', 'dinheiro', 'inicio', 'familia', 'trabalho']) await p.evaluate((x) => { location.hash = '#/' + x; }, s);
    await p.waitForTimeout(1600);
    ok(q + 'mudanças rápidas acabam bem', await p.evaluate(() => document.querySelector('main h1').textContent.trim() === 'Trabalho' && document.getElementById('main').style.opacity === ''));
    for (const s of ['inicio', 'dinheiro', 'instagram', 'personalizar']) { await p.evaluate((x) => { location.hash = '#/' + x; }, s); await p.waitForTimeout(1100); ok(q + s + ' cabe na largura', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); }
    // pausa e desligar
    await p.evaluate(() => document.documentElement.classList.add('nv-pausa')); ok(q + 'o céu pausa', await p.evaluate(() => document.querySelector('.nv-a').getAnimations()[0].playState === 'paused'));
    await p.evaluate(() => dispatchEvent(new Event('scroll'))); ok(q + 'e volta ao mexer', await p.evaluate(() => document.querySelector('.nv-a').getAnimations()[0].playState === 'running'));
    await p.click('button[data-anim="0"]'); ok(q + 'animações desligadas param o céu', await p.evaluate(() => !document.querySelector('.nv-a').getAnimations().length));
    await p.evaluate(() => { location.hash = '#/trabalho'; }); await p.waitForTimeout(120); ok(q + 'e os cartões', (await p.evaluate(entradas)).length === 0);
    await p.evaluate(() => { location.hash = '#/personalizar'; }); await p.waitForTimeout(500);
    // os outros temas não têm nuvens
    await p.click('[data-estilo="vidro"]'); ok(q + 'no Vidro não há nuvens', await p.evaluate(() => getComputedStyle(document.querySelector('.nv-a')).display === 'none'));
    await p.click('[data-estilo="nuvens"]'); await p.click('[data-paleta="menta"]');
    ok(q + 'a paleta muda o destaque e o céu fica', await p.evaluate(() => { const c = getComputedStyle(document.documentElement); return c.getPropertyValue('--orbs').includes('linear-gradient(180deg') && /12a37f/i.test(c.getPropertyValue('--accent')); }));
    ok(q + 'sem erros', !errs.length && !falhas.length, errs.concat(falhas).join(' | '));
    await ctx.close();
  }
  const r = await (await b.newContext({ reducedMotion: 'reduce' })).newPage(); await r.addInitScript(() => localStorage.setItem('fp-aspeto', JSON.stringify({ estilo: 'nuvens', modo: 'claro' })));
  await r.goto('http://localhost:8765/'); await r.waitForTimeout(800); await r.evaluate(() => { location.hash = '#/trabalho'; }); await r.waitForTimeout(150);
  ok('com «reduzir movimento» nada mexe', await r.evaluate(() => !document.getAnimations().length && document.getElementById('main').style.opacity === ''));
  await b.close(); process.exit(mau);
})();
