// Livros na ordem que se quiser: arrastar com o rato e com o dedo, teclado, filtro, guardar, sincronizar e repor.
const assert = require('assert');
const { chromium } = require('/opt/node-tools/node_modules/playwright');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  await Promise.all([false, true].map(async (mob) => {
    const ctx = await b.newContext(mob ? { viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 } : { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
    await ctx.route(/^https:/, (r) => r.abort());
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('dialog', (d) => d.accept());
    const c = mob ? await ctx.newCDPSession(p) : null;
    const toque = (type, x, y) => c.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
    // Arrasta «de» para cima de «para»; fx = parte da largura do alvo onde se larga.
    const arrasta = async (de, para, fx = .5, foto) => {
      await p.evaluate((q) => document.querySelector(q).scrollIntoView({ block: 'center' }), de.replace(/=([^\]"]+)\]/, '="$1"]')); await p.waitForTimeout(150);
      const A = await p.locator(de).boundingBox(), B = await p.locator(para).boundingBox();
      console.log('DIAG', mob, de, para, JSON.stringify([A, B]), await p.evaluate(([a, b]) => [a, b].map((r) => { const o = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return o && o.outerHTML.slice(0, 90); }).join(' || ') + ' vh' + innerHeight + ' y' + scrollY + ' sw' + document.documentElement.scrollWidth, [A, B])); const x = A.x + A.width / 2, y = A.y + A.height / 2, X = B.x + B.width * fx, Y = B.y + B.height / 2;
      if (mob) { await toque('touchStart', x, y); await p.waitForTimeout(400); for (let i = 1; i <= 14; i++) { await toque('touchMove', x + (X - x) * i / 14, y + (Y - y) * i / 14); await p.waitForTimeout(16); } }
      else { await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(X, Y, { steps: 14 }); }
      await p.waitForTimeout(300); console.log('DIAG voa', await p.locator('.ord-voa').count()); if (foto) await p.screenshot({ path: foto });
      if (mob) await toque('touchEnd'); else await p.mouse.up();
      await p.waitForTimeout(300);
      await p.waitForFunction(() => !document.querySelector('.ord-voa, .ord-vazio, .ord-on'), null, { timeout: 3000 });
    };
    const ids = (g) => p.evaluate((x) => [...document.querySelectorAll(`#lv-body [data-ord="${x}"] [data-oid]`)].map((e) => e.dataset.oid).join(' '), g);
    const guardada = (g) => p.evaluate(async (x) => ((await (await import('./js/db.js')).db.get('settings', 'livros-ordem:' + x)) || []).join(' '), g);
    await p.goto('http://localhost:8765/'); await p.waitForTimeout(700);
    await p.evaluate(async () => {
      const { db } = await import('./js/db.js'); const cv = document.createElement('canvas'); cv.width = 200; cv.height = 300; const x = cv.getContext('2d');
      for (let i = 1; i <= 24; i++) {
        x.fillStyle = `hsl(${i * 37} 60% 45%)`; x.fillRect(0, 0, 200, 300); x.fillStyle = '#fff'; x.font = '120px sans-serif'; x.fillText(i, 40, 190);
        const st = i <= 8 ? 'lido' : 'por-ler', id = (i <= 8 ? 'l' : i <= 20 ? 'p' : 'd') + i;
        await db.set('livros', id, { id, title: 'Livro ' + i, author: 'Autor ' + i, status: st, cover: cv.toDataURL('image/jpeg'), pages: 200 + i * 30, end: st === 'lido' ? `2026-01-${String(30 - i).padStart(2, '0')}` : null, updated: `2026-02-${String(28 - i).padStart(2, '0')}T10:00:00Z`, desejo: i > 20, rating: 0, tags: [] });
      }
      sessionStorage.setItem('fp-lv-tab', 'biblioteca'); location.hash = '#/livros';
    });
    await p.waitForSelector('.lv-grid'); await p.waitForTimeout(400);
    assert.equal(await ids('lido'), 'l1 l2 l3 l4 l5 l6 l7 l8');
    assert(!await p.locator('[data-ord-repor]').isVisible());
    const L = '.lv-grid [data-oid=';
    await p.locator(L + 'l1]').scrollIntoViewIfNeeded();
    // para a frente e para trás, incluindo entre linhas
    await arrasta(L + 'l1]', L + 'l5]', .5, `/tmp/ordem-${mob ? 'mob' : 'pc'}.png`);
    assert.equal(await ids('lido'), 'l2 l3 l4 l5 l1 l6 l7 l8');
    await arrasta(L + 'l6]', L + 'l3]');
    const o1 = 'l2 l6 l3 l4 l5 l1 l7 l8';
    assert.equal(await ids('lido'), o1); assert.equal(await guardada('lido'), o1);
    assert.equal(await p.locator('dialog[open]').count(), 0); // largar não abre a ficha
    assert(await p.locator('[data-ord-repor]').isVisible());
    // um toque simples continua a abrir o livro
    if (mob) await p.tap(L + 'l3]'); else await p.click(L + 'l3]');
    await p.waitForSelector('#lv-dialog[open]'); await p.click('#lv-cancel');
    // no telemóvel, deslizar continua a mover a página e não os livros
    if (mob) {
      const s0 = await p.evaluate(() => scrollY); const r = await p.locator(L + 'l5]').boundingBox();
      await toque('touchStart', r.x + 40, r.y + 60); for (let i = 1; i <= 10; i++) { await toque('touchMove', r.x + 40, r.y + 60 + i * 15); await p.waitForTimeout(16); } await toque('touchEnd'); await p.waitForTimeout(500);
      assert(await p.evaluate(() => scrollY) < s0 - 50); assert.equal(await ids('lido'), o1);
    }
    // teclado
    await p.focus(L + 'l2]'); await p.keyboard.press('Alt+ArrowRight'); await p.waitForTimeout(260);
    assert.equal(await ids('lido'), 'l6 l2 l3 l4 l5 l1 l7 l8');
    await p.keyboard.press('Alt+ArrowLeft'); await p.waitForTimeout(260); assert.equal(await ids('lido'), o1);
    // com um filtro, os escondidos não saem do lugar
    await p.evaluate(async () => { const { db } = await import('./js/db.js'); for (const id of ['l2', 'l4', 'l8']) { const v = await db.get('livros', id); v.title = 'Zebra ' + id; await db.set('livros', id, v); } });
    await p.reload(); await p.waitForSelector('.lv-grid'); await p.waitForTimeout(400);
    assert.equal(await ids('lido'), o1); // ficou guardada
    await p.fill('#lv-find', 'zebra'); await p.waitForTimeout(200); assert.equal(await ids('lido'), 'l2 l4 l8');
    await p.evaluate(() => document.activeElement.blur()); await p.waitForTimeout(200);
    await arrasta(L + 'l8]', L + 'l2]');
    assert.equal(await guardada('lido'), 'l8 l6 l3 l2 l5 l1 l7 l4');
    await p.fill('#lv-find', '');
    // livro acabado de juntar: fica no princípio
    await p.evaluate(async () => { const { db } = await import('./js/db.js'); await db.set('livros', 'novo', { id: 'novo', title: 'Novo', status: 'lido', cover: 'data:,', end: '2020-01-01' }); });
    await p.reload(); await p.waitForSelector('.lv-grid'); await p.waitForTimeout(400);
    assert.equal(await ids('lido'), 'novo l8 l6 l3 l2 l5 l1 l7 l4');
    // a mesma ordem na Estante, e arrastar lombadas
    await p.click('[data-vista=estante]'); await p.waitForTimeout(300);
    assert.equal(await ids('lido'), 'novo l8 l6 l3 l2 l5 l1 l7 l4');
    const S = '.lv-spines [data-oid='; await p.locator(S + 'l8]').scrollIntoViewIfNeeded();
    await arrasta(S + 'l8]', S + 'l2]', .8, `/tmp/ordem-est-${mob ? 'mob' : 'pc'}.png`);
    const o2 = 'novo l6 l3 l2 l8 l5 l1 l7 l4'; assert.equal(await ids('lido'), o2); assert.equal(await guardada('lido'), o2);
    // Painel: passar de uma prateleira para a outra
    await p.click('[data-tab=painel]'); await p.waitForTimeout(300); assert.equal(await ids('lido'), o2);
    const E = '.bt-estante [data-oid='; await p.locator('.bt-estante').scrollIntoViewIfNeeded(); await p.waitForTimeout(200);
    await arrasta(E + 'l6]', E + 'l7]', .8, `/tmp/ordem-painel-${mob ? 'mob' : 'pc'}.png`);
    const o3 = 'novo l3 l2 l8 l5 l1 l6 l7 l4'; assert.equal(await ids('lido'), o3); assert.equal(await guardada('lido'), o3);
    // Desejos
    await p.click('[data-tab=desejos]'); await p.waitForTimeout(300);
    const d0 = (await ids('desejo')).split(' '); const D = '.lp-des-l [data-oid=';
    await p.evaluate(() => document.querySelector('.lp-des-l').scrollIntoView({ block: 'center' }));
    await arrasta(`${D}${d0[2]}]`, `${D}${d0[0]}]`, .5, `/tmp/ordem-des-${mob ? 'mob' : 'pc'}.png`);
    assert.equal(await ids('desejo'), [d0[2], d0[0], d0[1], d0[3]].join(' '));
    // livro ao longe: junto à ponta do ecrã a página desliza
    await p.click('[data-tab=biblioteca]'); await p.click('[data-vista=grelha]'); await p.waitForTimeout(300);
    // chega outra ordem de outro aparelho a meio de um arrasto: não o interrompe, e aparece ao largar
    await p.evaluate(() => document.querySelector('.lv-grid [data-oid=l3]').scrollIntoView({ block: 'center' })); await p.waitForTimeout(150); const H = await p.locator(L + 'l3]').boundingBox(), hx = H.x + 40, hy = H.y + 50;
    if (mob) { await toque('touchStart', hx, hy); await p.waitForTimeout(400); await toque('touchMove', hx + 5, hy + 5); } else { await p.mouse.move(hx, hy); await p.mouse.down(); await p.mouse.move(hx + 9, hy + 9, { steps: 3 }); }
    await p.evaluate(async () => { const { db } = await import('./js/db.js'); await db.setQuiet('settings', 'livros-ordem:lido', ['l1', 'l2', 'l3', 'l4', 'l5', 'l6', 'l7', 'l8', 'novo']); window.dispatchEvent(new CustomEvent('fp-sync', { detail: { stores: ['settings'] } })); });
    await p.waitForTimeout(200); assert.equal(await p.locator('.ord-voa').count(), 1);
    if (mob) await toque('touchEnd'); else await p.mouse.up();
    await p.waitForTimeout(600); assert.equal(await ids('lido'), 'l1 l2 l3 l4 l5 l6 l7 l8 novo');
    // deslizar sozinho
    await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(150); const y0 = await p.evaluate(() => scrollY); const G = await p.locator(L + 'p9]').boundingBox(), gx = G.x + 40, gy = G.y + 30, fim = (mob ? 915 : 900) - 12;
    if (mob) { await toque('touchStart', gx, gy); await p.waitForTimeout(400); await toque('touchMove', gx, gy + 40); await toque('touchMove', gx, fim); } else { await p.mouse.move(gx, gy); await p.mouse.down(); await p.mouse.move(gx, fim, { steps: 6 }); }
    await p.waitForTimeout(500); assert(await p.evaluate(() => scrollY) > y0 + 60);
    await p.keyboard.press('Escape'); await p.waitForTimeout(300); // Esc desfaz
    if (mob) await toque('touchEnd'); else await p.mouse.up();
    assert.equal(await ids('lido'), 'l1 l2 l3 l4 l5 l6 l7 l8 novo');
    // repor
    await p.evaluate(() => scrollTo(0, 0)); await p.click('[data-ord-repor]'); await p.waitForTimeout(300);
    assert.equal(await guardada('lido'), ''); assert.equal(await ids('lido'), 'l1 l2 l3 l4 l5 l6 l7 l8 novo');
    assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    assert.deepEqual(errs, []);
    console.log(mob ? 'telemóvel' : 'pc', 'ok'); await ctx.close();
  }));
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
