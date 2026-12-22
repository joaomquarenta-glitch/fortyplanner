// Revisão do mês no Início (o que resta de js/metas.js): guarda o que se escreve e a nota, sem Contadores nem Consistência.
const { chromium } = require('/opt/node-tools/node_modules/playwright');
let mau = 0; const ok = (t, v) => { console.log((v ? '✓ ' : '✗ FALHOU ') + t); if (!v) mau = 1; };
(async () => { const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  for (const mob of [false, true]) { const tag = mob ? 'telemóvel' : 'pc';
    const ctx = await b.newContext(mob ? { viewport: { width: 412, height: 900 }, hasTouch: true, isMobile: true } : { viewport: { width: 1440, height: 900 } });
    await ctx.route(/^https:/, (r) => r.abort());
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.addInitScript(() => { if (!localStorage.getItem('fp-inicio-layout')) localStorage.setItem('fp-inicio-layout', '{"dobra":[]}'); });
    await p.goto('http://localhost:8765/#/inicio'); await p.waitForSelector('.mt-rev');
    ok(tag + ': sem Contadores nem Consistência', await p.locator('.mt-trk, .mt-cons, [data-novo]').count() === 0);
    await p.fill('[data-rev="certo"]', 'Corri 3 vezes'); await p.click('[data-nota="8"]'); await p.waitForTimeout(800);
    const v = await p.evaluate(async () => { const { db } = await import('./js/db.js'); return (await db.all('settings')).filter(([x]) => String(x).startsWith('revisao:')).map(([, y]) => y); });
    ok(tag + ': a revisão fica guardada', v.length === 1 && v[0].certo === 'Corri 3 vezes' && v[0].nota === 8);
    await p.reload(); await p.waitForSelector('.mt-rev'); await p.waitForTimeout(500); ok(tag + ': e volta ao reabrir', await p.inputValue('[data-rev="certo"]') === 'Corri 3 vezes' && / · 8/.test(await p.textContent('.mt-meses .on')));
    ok(tag + ': sem deslizar para o lado', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); ok(tag + ': sem erros ' + errs, !errs.length); await ctx.close(); }
  await b.close(); process.exit(mau);
})().catch((e) => { console.error(e); process.exit(1); });
