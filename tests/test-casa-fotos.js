// Casa: cada lista (todos os dias, semana, mês) abre com a sua fotografia, nivelada, e marcar uma tarefa não a faz piscar.
const { chromium } = require('/opt/node-tools/node_modules/playwright');
let mau = 0; const ok = (t, v, x = '') => { console.log((v ? '✓ ' : '✗ FALHOU ') + t + (v ? '' : ' ' + JSON.stringify(x))); if (!v) mau = 1; };
(async () => {
  const b = await chromium.launch();
  const corre = async (tag, w, h, tema) => {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: process.env.FOTOS ? 2 : 1, hasTouch: w < 861, locale: 'pt-PT', timezoneId: 'Europe/Lisbon' });
    await ctx.route(/^https:/, (r) => r.abort()); await ctx.addInitScript((t) => localStorage.setItem('fp-theme', t), tema);
    const p = await ctx.newPage(), errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.goto('http://localhost:8765/#/casa'); await p.waitForSelector('.cs-rot');
    for (let i = 0; i < 3; i++) { await p.locator('.cs-rot').nth(i).scrollIntoViewIfNeeded(); await p.waitForTimeout(500); } await p.waitForTimeout(900);
    const m = await p.evaluate(() => { const c = [...document.querySelectorAll('.cs-rot')], R = (e) => e.getBoundingClientRect(); return {
      fotos: c.map((e) => e.querySelector('.re').dataset.re), vistas: c.filter((e) => { const i = e.querySelector('.re img.on'); return i && i.naturalWidth > 0; }).length,
      toca: c.every((e) => { const a = R(e), f = R(e.querySelector('.re')); return Math.abs(a.top - f.top) <= 1.5 && Math.abs(a.left - f.left) <= 1.5 && Math.abs(a.right - f.right) <= 1.5; }),
      cabe: c.every((e) => { const f = R(e.querySelector('.cs-rot-h')); return [...e.querySelectorAll('.cs-rot-h :is(svg, h3, small)')].every((x) => { const r = R(x); return r.left >= f.left + 12 && r.right <= f.right - 12 && r.bottom <= f.bottom - 12 && r.top >= f.top; }); }),
      alturas: new Set(c.map((e) => Math.round(R(e.querySelector('.cs-rot-h')).height))).size, topos: new Set(c.map((e) => Math.round(R(e).top))).size, fundos: new Set(c.map((e) => Math.round(R(e).bottom))).size,
      sai: document.documentElement.scrollWidth - innerWidth }; });
    ok(`${tag}: três listas, três fotografias diferentes`, m.fotos.join() === 'cama,roupa,cozinha' && m.vistas === 3, m);
    ok(`${tag}: a fotografia vai de lado a lado da caixa e o texto cabe nela`, m.toca && m.cabe && m.alturas === 1, m);
    ok(`${tag}: niveladas e nada sai do ecrã`, m.sai <= 0 && (w < 861 || (m.topos === 1 && m.fundos === 1)), m);
    if (process.env.FOTOS) { await p.locator('.cs-rot-bar').scrollIntoViewIfNeeded(); await p.evaluate(() => scrollTo(0, document.querySelector('.cs-rot-bar').getBoundingClientRect().top + scrollY - 80)); await p.waitForTimeout(500); await p.screenshot({ path: `${process.env.FOTOS}/casa-${tag}.png` }); }
    const antes = await p.evaluate(() => { const i = document.querySelector('.cs-rot .re img.on'); i.dataset.mesma = '1'; return true; });
    await p.locator('.cs-rot [data-rot]').first().click(); await p.waitForFunction(() => /^1 de 5/.test(document.querySelector('.cs-rot-h small')?.textContent), null, { timeout: 5000 }).catch(() => {});
    ok(`${tag}: marcar uma tarefa conta e a fotografia não pisca`, antes && await p.evaluate(() => !!document.querySelector('.cs-rot .re img.on[data-mesma]') && /^1 de 5/.test(document.querySelector('.cs-rot-h small').textContent)));
    await p.click('[data-a=editrot]'); await p.waitForTimeout(150);
    ok(`${tag}: a editar as listas nada sai do ecrã`, await p.evaluate(() => document.querySelectorAll('[data-rotnome]').length === 16 && document.documentElement.scrollWidth <= innerWidth));
    ok(`${tag}: sem erros`, !errs.length, errs); await ctx.close();
  };
  await Promise.all([corre('tel', 412, 915, 'vidro-claro'), corre('pc', 1440, 900, 'vidro-claro'), corre('pequeno', 360, 740, 'nexus'), corre('tablet', 1000, 760, 'nuvens-claro')]);
  await b.close(); process.exit(mau);
})().catch((e) => { console.log('ERRO', e); process.exit(1); });
