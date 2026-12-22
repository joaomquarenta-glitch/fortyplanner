// Organizar o menu: esconder, ordenar (setas, rato e dedo), guardar, repor, sincronizar.
const assert = require('assert');
const { chromium } = require('/opt/node-tools/node_modules/playwright');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  for (const mob of [false, true]) {
    const tag = mob ? 'mob' : 'pc';
    const ctx = await b.newContext(mob ? { viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 } : { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
    await ctx.route(/open-meteo|googleapis|supabase/, (r) => r.fulfill({ status: 404, body: '' }));
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('dialog', (d) => d.accept());
    const nav = () => p.evaluate(() => [...document.querySelectorAll('#nav li')].map((l) => l.querySelector('a')?.dataset.id || '~'));
    const barra = () => p.evaluate(() => [...document.querySelectorAll('#tabbar a')].map((a) => a.dataset.id || a.id));
    const mais = () => p.evaluate(() => [...document.querySelectorAll('#more-sections a')].map((a) => a.dataset.id));
    const abre = async () => { if (mob) { await p.tap('#tab-more'); await p.tap('#menu-org-mob'); } else { await p.click('#tp-tudo'); await p.click('#menu-org-side'); } await p.waitForTimeout(450); };
    await p.goto('http://localhost:8765/#/inicio'); await p.waitForTimeout(1500);
    const n0 = await nav();
    assert.equal(n0.length, 24); assert.equal(n0[18], '~');
    assert.deepEqual(await barra(), ['inicio', 'diario', 'instagram', 'trabalho', 'tab-more']);

    await abre();
    assert.equal(await p.locator('.mn-row').count(), 24);
    assert(await p.locator('[data-mn-vis="inicio"]').isDisabled());
    // esconder uma da barra: a seguinte ocupa o lugar
    await p.click('[data-mn-vis="instagram"]');
    assert.deepEqual(await barra(), ['inicio', 'diario', 'trabalho', 'reunioes', 'tab-more']);
    assert(!(await nav()).includes('instagram')); assert(!(await mais()).includes('instagram'));
    // setas, com o foco a acompanhar
    await p.click('[data-mn-mv="-1"][data-mn-id="familia"]'); await p.keyboard.press('Enter');
    assert.deepEqual((await nav()).slice(0, 5), ['inicio', 'diario', 'familia', 'trabalho', 'reunioes']);
    // arrastar a Casa para o topo
    const h = await p.locator('[data-mn="casa"] .bt-handle').boundingBox(), d = await p.locator('[data-mn="inicio"]').boundingBox();
    const x = h.x + 6, y = h.y + 10, y2 = d.y + 4;
    if (mob) {
      const c = await ctx.newCDPSession(p); const t = (type, yy) => c.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y: yy }] });
      await t('touchStart', y); for (let i = 1; i <= 12; i++) { await t('touchMove', y + (y2 - y) * i / 12); await p.waitForTimeout(16); } await t('touchEnd');
    } else { await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x, y2, { steps: 12 }); await p.mouse.up(); }
    await p.waitForTimeout(150);
    assert.deepEqual((await barra()).slice(0, 4), ['casa', 'inicio', 'diario', 'familia']);
    await p.screenshot({ path: `/tmp/menu-${tag}.png` });
    // abrir uma secção escondida pelo nome
    await p.click('[data-mn="instagram"] a'); await p.waitForTimeout(700);
    assert.equal(await p.evaluate(() => location.hash), '#/instagram');
    assert(await p.evaluate(() => document.getElementById('tab-more').classList.contains('in-more')));
    await p.click('[data-mn-fim]');
    assert.equal(await p.locator('.mn-panel').count(), 0);
    assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));

    // fica guardado, também na conta
    const n1 = await nav(); await p.reload(); await p.waitForTimeout(1500);
    assert.deepEqual(await nav(), n1);
    assert.deepEqual(await p.evaluate(async () => (await (await import('./js/db.js')).db.get('settings', 'menu-layout')).hidden), ['instagram']);
    // chega uma ordem de outro aparelho, feita numa versão sem a secção «casa»
    await p.evaluate(async () => {
      const { db } = await import('./js/db.js'); const v = await db.get('settings', 'menu-layout');
      await db.setQuiet('settings', 'menu-layout', { order: ['trabalho', ...v.order.filter((i) => i !== 'trabalho' && i !== 'casa')], hidden: ['podcast', 'inicio', 'velha'] });
      window.dispatchEvent(new CustomEvent('fp-sync', { detail: { stores: ['settings'] } }));
    });
    await p.waitForTimeout(400);
    const n2 = await nav();
    assert.equal(n2[0], 'trabalho'); assert(!n2.includes('podcast')); assert(n2.includes('inicio'));
    assert.equal(n2[n2.indexOf('familia') + 1], 'casa');
    // menus guardados antes de o Cinema se juntar aos Filmes e séries
    const antigo = async (order, hidden) => { await p.evaluate(async (v) => { const { db } = await import('./js/db.js'); await db.setQuiet('settings', 'menu-layout', v); window.dispatchEvent(new CustomEvent('fp-sync', { detail: { stores: ['settings'] } })); }, { order, hidden }); await p.waitForTimeout(300); return nav(); };
    const o = ['inicio', 'cinema', 'trabalho', 'filmes', 'diario'];
    assert.deepEqual((await antigo(o, [])).filter((i) => o.includes(i)), ['inicio', 'filmes', 'trabalho', 'diario']);
    assert.deepEqual((await antigo(o, ['filmes'])).filter((i) => o.includes(i)), ['inicio', 'filmes', 'trabalho', 'diario']);
    assert.deepEqual((await antigo(o, ['cinema'])).filter((i) => o.includes(i)), ['inicio', 'trabalho', 'filmes', 'diario']);
    assert(!(await antigo(o, ['cinema', 'filmes'])).includes('filmes'));
    // o «Mais» continua a abrir depois de redesenhar, e repor devolve a origem
    await abre(); await p.click('[data-mn-repor]');
    assert.deepEqual(await nav(), n0);
    await p.keyboard.press('Escape'); assert.equal(await p.locator('.mn-panel').count(), 0);
    if (mob) { await p.tap('#tab-more'); await p.waitForTimeout(300); await p.screenshot({ path: '/tmp/menu-mais.png' }); await p.click('#sheet-close'); }
    // não fica aberto ao mesmo tempo que «Organizar o Início»
    await p.evaluate(() => { location.hash = '#/inicio'; }); await p.waitForTimeout(900);
    await p.click('#in-org'); assert.equal(await p.locator('.bt-panel').count(), 1);
    await p.click('[data-bt-fim]');
    assert.deepEqual(errs, []);
    console.log(tag, 'ok'); await ctx.close();
  }
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
