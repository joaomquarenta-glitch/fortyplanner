// Acabamento: a Angel não tapa a página no telemóvel, as caixas de texto têm o aspeto da app e nada de letra minúscula.
const { chromium } = require('/opt/node-tools/node_modules/playwright');
let mal = 0; const ok = (n, c, x = '') => { if (!c) mal = 1; console.log(c ? '✓' : '✗ FALHOU', n, x); };
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const abre = async (w, h) => { const c = await b.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block' }); await c.route(/^https:/, (r) => r.abort()); const p = await c.newPage(); await p.goto('http://localhost:8765/'); await p.waitForSelector('.voz-btn', { state: 'attached' }); return p; };
  const vai = async (p, s) => { await p.evaluate((x) => { location.hash = '#/' + x; }, s); await p.waitForTimeout(700); };
  for (const w of [360, 412]) {
    const p = await abre(w, 800);
    const m = await p.evaluate(() => { const r = (s) => document.querySelector(s).getBoundingClientRect(); const a = r('.voz-btn'), t = r('#tabbar'), bar = document.querySelector('#tabbar'); return { lado: a.left - t.right, topo: a.top - t.top, fundo: t.bottom - a.bottom, dir: innerWidth - a.right, rola: bar.scrollWidth - bar.clientWidth }; });
    ok(w + ' px: a Angel está ao lado da barra, à altura dela', m.lado >= 6 && m.topo >= 0 && m.fundo >= 0 && Math.abs(m.topo - m.fundo) <= 3 && m.dir >= 8, JSON.stringify(m));
    ok(w + ' px: a barra cabe sem deslizar', m.rola <= 0);
    await p.context().close();
  }
  const p = await abre(412, 915);
  for (const s of ['reunioes', 'dinheiro', 'musica', 'festivais', 'casa', 'sonhos', 'mente', 'trabalho', 'viagens', 'relaxar', 'familia', 'calendario', 'revisao', 'podcast', 'herois', 'instagram', 'fotografia']) {
    await vai(p, s);
    const r = await p.evaluate(() => {
      const v = (e) => e.getClientRects().length > 0;
      const cx = [...document.querySelectorAll('#main input, #main select, #main textarea')].filter(v).filter((e) => /inset/.test(getComputedStyle(e).borderTopStyle)).map((e) => e.name || e.id || e.className);
      const peq = [...document.querySelectorAll('#main *')].filter((e) => v(e) && !e.closest('svg') && [...e.childNodes].some((t) => t.nodeType === 3 && t.textContent.trim()) && parseFloat(getComputedStyle(e).fontSize) < 11).map((e) => e.className || e.tagName);
      return { cx, peq, larg: document.documentElement.scrollWidth - innerWidth, ilu: !!document.querySelector('.ilu-box svg') };
    });
    ok(s, !r.cx.length && !r.peq.length && r.larg <= 0 && (!['casa', 'sonhos', 'mente'].includes(s) || r.ilu), JSON.stringify(r));
  }
  await b.close(); process.exit(mal);
})().catch((e) => { console.log('✗ FALHOU', e.message); process.exit(1); });
