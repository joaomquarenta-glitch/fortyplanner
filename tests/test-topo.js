// Menu de cima no computador: painéis com rato e teclado, «Tudo» com a lista completa, ações que chegam ao sítio
// certo, nada cortado em nenhuma largura, e no telemóvel nada muda.
const { chromium } = require('/opt/node-tools/node_modules/playwright');
const falhas = []; const ok = (n, v) => { console.log(v ? 'ok ' : 'FALHOU', n); if (!v) falhas.push(n); };
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const abre = async (w, estilo = 'vidro', modo = 'claro', extra = {}) => { const c = await b.newContext({ viewport: { width: w, height: 900 }, locale: 'pt-PT', ...extra }); await c.route(/^https:/, (r) => r.abort());
    const p = await c.newPage(); p.errs = []; p.on('pageerror', (e) => p.errs.push(e.message)); await p.addInitScript((t) => localStorage.setItem('fp-aspeto', JSON.stringify({ estilo: t[0], modo: t[1], paleta: null, letra: null, cantos: null })), [estilo, modo]);
    await p.goto('http://localhost:8765/#/trabalho'); await p.waitForSelector('#wk-add', { state: 'attached' }); await p.waitForTimeout(700); return p; };
  const aberto = (p) => p.evaluate(() => document.querySelector('.tp-painel').classList.contains('on'));

  const ate = async (f) => { for (let i = 0; i < 50; i++) { if (await f()) return true; await new Promise((r) => setTimeout(r, 100)); } return false; }; // espera pelo resultado, não por um tempo certo

  const uso = async () => {
    const p = await abre(1440);
    ok('a secção atual está marcada', await p.textContent('.tp-b.atual') === 'Trabalho');
    await p.hover('[data-grupo=saude]'); ok('passar o rato abre o painel', await ate(async () => await aberto(p) && /Medicação/.test(await p.innerText('#tp-cols')) && /Medicação em dia/.test(await p.innerText('.tp-agora'))));
    await p.mouse.move(600, 860); ok('tirar o rato fecha', await ate(async () => !await aberto(p)));
    await p.focus('[data-grupo=casa]'); await p.keyboard.press('ArrowDown'); ok('seta para baixo entra no painel', await ate(async () => await aberto(p) && await p.evaluate(() => document.querySelector('.tp-painel').contains(document.activeElement))));
    await p.keyboard.press('Escape'); ok('Escape fecha e devolve o foco', await ate(async () => !await aberto(p) && await p.evaluate(() => document.activeElement.dataset.grupo) === 'casa'));
    await p.keyboard.press('ArrowDown'); await p.waitForTimeout(400); await p.click('#tp-cols [data-ac="0"]'); await p.waitForTimeout(1600);
    ok('«Juntar às compras» põe lá o cursor', await ate(() => p.evaluate(() => location.hash === '#/casa' && document.activeElement.name === 't'))); ok('e o painel fecha', !await aberto(p));
    await p.click('[data-grupo=lazer]'); ok('carregar vai à primeira secção do grupo', await ate(async () => await p.evaluate(() => location.hash) === '#/filmes'));
    await p.mouse.move(600, 860); await p.waitForTimeout(500); await p.click('#tp-tudo'); await p.waitForTimeout(600);
    ok('«Tudo» tem a lista completa e as definições', await aberto(p) && await p.locator('#nav a:visible').count() >= 20 && await p.isVisible('#menu-org-side') && await p.locator('#settings-side button:visible').count() > 2);
    await p.click('#nav a[href="#/livros"]'); ok('escolher na lista abre e fecha', await ate(async () => await p.evaluate(() => location.hash) === '#/livros' && !await aberto(p)));
    ok('sem erros ' + p.errs, !p.errs.length); await p.context().close();
  };
  const larguras = async (lista) => { for (const [w, e, m] of lista) { const p = await abre(w, e, m);
    const f = () => p.evaluate(() => { const L = document.documentElement.clientWidth, v = [...document.querySelectorAll('.side .brand-a, .tp-grupos .tp-b, #topo > button')].filter((x) => x.getClientRects().length).map((x) => x.getBoundingClientRect()).sort((a, c) => a.left - c.left); let sobre = 0; v.forEach((r, i) => { if (i && r.left < v[i - 1].right - 1) sobre++; }); return { n: v.length, sobre, fora: v.some((r) => r.right > L + 1 || r.left < 0), larga: document.documentElement.scrollWidth > L }; });
    const x = await f(); await p.hover('[data-grupo=dia]'); await p.waitForTimeout(600); const cortado = await p.evaluate(() => [...document.querySelectorAll('#tp-cols :is(a,button,li)')].some((e) => e.scrollWidth > e.clientWidth + 1 && e.clientWidth));
    ok(`${w} ${e} ${m} ${JSON.stringify(x)}`, x.n >= 13 && !x.sobre && !x.fora && !x.larga && !cortado && !p.errs.length); await p.context().close(); } };
  const tel = async () => { const p = await abre(412, 'vidro', 'claro', { hasTouch: true, isMobile: true }); ok('no telemóvel fica a barra de baixo e nada de menu em cima', await p.isVisible('.tabbar') && await p.locator('#topo:visible, .tp-painel:visible, .tp-veu:visible').count() === 0 && !p.errs.length); await p.context().close(); };
  await Promise.all([uso(), larguras([[861], [1080, 'nuvens', 'claro'], [1340, 'nuvens', 'escuro']]), larguras([[900, 'atelier', 'claro'], [1920, 'brasa', 'escuro'], [1024, 'nexus', 'escuro']]), tel()]);
  await b.close(); console.log(falhas.length ? 'FALHARAM ' + falhas.length : 'TUDO CERTO'); if (falhas.length) process.exit(1);
})().catch((e) => { console.error(e); process.exit(1); });
