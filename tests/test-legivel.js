// Letras legíveis em todas as paletas, separadores com seta quando não cabem, botões à medida do dedo.
const { chromium } = require('/opt/node-tools/node_modules/playwright');
const URL = process.env.URL || 'http://localhost:8765/';
const falhas = []; const ok = (c, t) => { console.log((c ? 'ok   ' : 'ERRO ') + t); if (!c) falhas.push(t); };
(async () => {
  const b = await chromium.launch();
  const c = await b.newContext({ viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce', locale: 'pt-PT' });
  await c.route((u) => !['localhost', '127.0.0.1'].includes(u.hostname), (r) => r.abort());
  const p = await c.newPage(); const erros = []; p.on('pageerror', (e) => erros.push(e.message));
  await p.goto(URL); await p.waitForSelector('#main > *');

  // 1. Cada paleta, no claro e no escuro: letra sobre a cor e letra da cor sobre as caixas.
  const maus = await p.evaluate(async () => {
    const { PALETAS, applyAspeto } = await import('./js/aspeto.js');
    const tela = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    const rgb = (cor, fundo) => { if (fundo) { tela.fillStyle = fundo; tela.fillRect(0, 0, 1, 1); } tela.fillStyle = cor; tela.fillRect(0, 0, 1, 1); return tela.getImageData(0, 0, 1, 1).data; };
    const L = (d) => [0, 1, 2].reduce((s, i) => { let v = d[i] / 255; v = v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; return s + v * [0.2126, 0.7152, 0.0722][i]; }, 0);
    const K = (a, z) => { const x = L(a) + 0.05, y = L(z) + 0.05; return Math.max(x, y) / Math.min(x, y); };
    const sonda = document.createElement('i'); document.body.append(sonda);
    const cor = (v) => { sonda.style.color = `var(${v})`; return getComputedStyle(sonda).color; };
    const maus = [];
    for (const modo of ['claro', 'escuro']) for (const [id] of [[''], ...PALETAS]) {
      applyAspeto({ estilo: 'nuvens', modo, paleta: id }, { save: false });
      const acc = cor('--accent'), sobre = K(rgb(cor('--on-accent'), '#fff'), rgb(acc, '#fff'));
      const papel = modo === 'claro' ? '#ffffff' : '#1b1847', texto = K(rgb(cor('--accent-text'), papel), rgb(papel));
      if (sobre < 4.5) maus.push(`${id || 'original'} ${modo}: letra no botão ${sobre.toFixed(2)}`);
      if (texto < 4.5) maus.push(`${id || 'original'} ${modo}: texto de cor ${texto.toFixed(2)}`);
    }
    applyAspeto({ estilo: 'nuvens', modo: 'claro', paleta: 'girassol' }, { save: false }); sonda.remove();
    return maus;
  });
  ok(!maus.length, 'todas as paletas se leem bem' + (maus.length ? ': ' + maus.join('; ') : ''));

  // 2. Separadores: seta, nomes inteiros ao lado dela, e o último alcança-se a tocar na seta.
  const vai = async (s) => { await p.evaluate((x) => { location.hash = '#/' + x; }, s); await p.waitForTimeout(700); };
  const abas = '#main .seg[role="tablist"]';
  for (const s of ['instagram', 'dinheiro', 'religiao', 'filmes', 'relaxar', 'livros']) {
    await vai(s);
    const le = () => p.locator(abas).first().evaluate((el) => {
      const c = el.getBoundingClientRect(), e = el.classList.contains('abas-e'), d = el.classList.contains('abas-d');
      const cortado = [...el.querySelectorAll('[role=tab]')].some((x) => { const r = x.getBoundingClientRect(); return !x.classList.contains('aba-meia') && ((d && r.right > c.right - 36 && r.left < c.right) || (e && r.left < c.left + 36 && r.right > c.left)); });
      return { e, d, cortado, topo: c.top + c.height / 2, dir: c.right, cabe: el.scrollWidth <= el.clientWidth + 4 };
    });
    let r = await le(), n = 0;
    ok(r.d && !r.cortado, `${s}: seta à direita e nenhum nome cortado`);
    while (r.d && n++ < 8) { await p.mouse.click(r.dir - 18, r.topo); await p.waitForTimeout(150); r = await le(); if (r.cortado) break; }
    ok(!r.d && r.e && !r.cortado, `${s}: a seta leva até ao último separador`);
    await p.locator(abas).first().locator('[role=tab]').last().click(); await p.waitForTimeout(400);
    const a = await p.locator(abas).first().locator('[aria-selected="true"]').evaluate((x) => { const r = x.getBoundingClientRect(), c = x.parentElement.getBoundingClientRect(); return !x.classList.contains('aba-meia') && r.left >= c.left && r.right <= c.right + 1; });
    ok(a, `${s}: o separador escolhido fica à vista`);
  }

  // 3. Botões à medida do dedo, sem empurrar a página para o lado.
  for (const s of ['relaxar', 'livros', 'dinheiro', 'trabalho', 'instagram']) {
    await vai(s);
    if (s === 'livros') { await p.locator('#main [data-tab="biblioteca"]').click(); await p.waitForTimeout(300); }
    const r = await p.evaluate(() => ({ peq: [...document.querySelectorAll('#main :is(.seg, .foco-presets, .rx-ops) button')].filter((x) => x.getClientRects().length && x.getBoundingClientRect().height < 38).map((x) => x.innerText), larg: document.documentElement.scrollWidth - innerWidth }));
    ok(!r.peq.length && r.larg <= 0, `${s}: botões com altura para o dedo ${r.peq.join(', ')}`);
  }
  ok(!erros.length, 'sem erros ' + erros.join(' | '));
  await b.close();
  if (falhas.length) { console.error(falhas.length + ' falhas'); process.exit(1); }
  console.log('Tudo certo');
})().catch((e) => { console.error(e); process.exit(1); });
