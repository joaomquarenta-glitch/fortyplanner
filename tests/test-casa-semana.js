// Refeições: «Compras da semana» junta os ingredientes de todas as refeições que faltam, por secção e sem repetir.
const { chromium } = require('/opt/node-tools/node_modules/playwright');
let mau = 0; const ok = (t, v, x = '') => { console.log((v ? '✓ ' : '✗ FALHOU ') + t + (v ? '' : ' ' + JSON.stringify(x))); if (!v) mau = 1; };
(async () => {
  const b = await chromium.launch();
  const corre = async (tag, w, h, tema) => {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: process.env.FOTOS ? 2 : 1, hasTouch: w < 861, locale: 'pt-PT', timezoneId: 'Europe/Lisbon' });
    await ctx.route(/^https:/, (r) => r.abort()); await ctx.addInitScript((t) => {
      localStorage.setItem('fp-theme', t); // sempre quarta-feira, 4 de novembro de 2026
      const D = Date, dif = new D(2026, 10, 4, 10).getTime() - D.now(); window.Date = class extends D { constructor(...a) { if (a.length) super(...a); else super(D.now() + dif); } static now() { return D.now() + dif; } };
    }, tema);
    const p = await ctx.newPage(), errs = []; p.on('pageerror', (e) => errs.push(e.message));
    const reg = (k) => p.evaluate(async (x) => (await import('./js/db.js')).db.get('settings', x), k);
    const grupos = () => p.$$eval('.cs-ing section', (x) => x.map((e) => e.querySelector('h3').innerText + ': ' + [...e.querySelectorAll('.cs-hab-l span')].map((s) => s.firstChild.textContent).join()));
    const foto = async (n) => { if (process.env.FOTOS) { await p.waitForTimeout(500); await p.screenshot({ path: `${process.env.FOTOS}/sem-${n}-${tag}.png` }); } };
    const abre = async () => { await p.click('[data-a=comprasem]'); await p.waitForSelector('.cs-ing[open]'); };
    await p.goto('http://localhost:8765/#/casa'); await p.waitForSelector('.cs-rot'); await p.click('[data-tab=semana]');
    await p.fill('[data-plano="0|jantar"]', 'Lasanha'); await p.click('[data-a=comprasem]'); await p.waitForTimeout(150);
    ok(`${tag}: só com dias passados avisa e não abre`, await p.locator('.cs-ing').count() === 0 && (await p.innerText('#cs-toast')).includes('até domingo'));
    await p.fill('[data-plano="2|jantar"]', 'Bacalhau à Brás'); await p.fill('[data-plano="3|almoco"]', 'Prato da avó'); await p.fill('[data-plano="4|jantar"]', 'Omelete'); await p.fill('[data-plano="6|almoco"]', 'bacalhau a bras');
    const n = await p.evaluate(() => { const R = (e) => e.getBoundingClientRect(), v = [...document.querySelectorAll('.cs-sem-nav button')].map(R); let toca = 0; v.forEach((a, i) => v.forEach((c, j) => { if (j > i && a.left < c.right + 4 && c.left < a.right + 4 && a.top < c.bottom + 4 && c.top < a.bottom + 4) toca++; })); return { toca, folga: R(document.querySelector('.cs-sem')).top - R(document.querySelector('.cs-sem-nav')).bottom, sai: document.documentElement.scrollWidth - innerWidth }; });
    ok(`${tag}: os botões de cima não se tocam nem saem do ecrã`, !n.toca && n.sai <= 0 && n.folga >= 10, n);
    if (process.env.FOTOS) await p.evaluate(() => scrollTo(0, document.querySelector('.cs-sem-nav').getBoundingClientRect().top + scrollY - 90)); await foto('botao');
    await abre(); const g = await grupos();
    ok(`${tag}: por secção, sem repetir e sem os dias que já passaram`, g.join(' | ') === 'Frescos: Ovos,Cebola,Alho,Salsa,Queijo | Mercearia: Batata palha,Azeitonas | Talho e peixe: Bacalhau,Fiambre | Prato da avó: ', g);
    const m = await p.evaluate(() => { const d = document.querySelector('.cs-ing'); return { topo: d.scrollTop, sai: d.scrollWidth - d.clientWidth, t: d.querySelector('.hint').innerText }; });
    ok(`${tag}: abre no princípio e diz os dias`, m.topo === 0 && m.sai <= 0 && m.t.startsWith('De quarta a domingo.'), m); await foto('janela');
    await p.click('[data-ing=alho]'); await p.fill('.cs-ing [data-novo]', 'borrego, vela'); await p.click('.cs-ing [data-mais]');
    ok(`${tag}: o prato novo fica com o que se escreveu`, (await grupos()).at(-1) === 'Prato da avó: Borrego,Vela' && (await p.innerText('.cs-ing [type=submit]')) === 'Juntar 10 às Compras', await grupos());
    await p.click('.cs-ing [type=submit]'); await p.waitForTimeout(450);
    const L = await reg('casa-compras'), R = await reg('casa-receitas');
    ok(`${tag}: vai tudo para as Compras`, L.length === 10 && !L.some((x) => x.t === 'Alho') && L.find((x) => x.t === 'Borrego').cat === 'Talho e peixe', L);
    ok(`${tag}: aprende cada prato`, R['prato da avo'].length === 2 && R['bacalhau a bras'].length === 7 && R['bacalhau a bras'].find((x) => x.t === 'Alho').on === false && !R.lasanha, R);
    await p.click('[data-sem="1"]'); await p.fill('[data-plano="0|jantar"]', 'Lasanha'); await abre();
    ok(`${tag}: noutra semana conta desde segunda`, (await p.innerText('.cs-ing .hint')).startsWith('De segunda a domingo.') && (await grupos()).join().includes('Folhas de lasanha')); await p.click('.cs-ing [data-fechar]');
    const folga = (cima, baixo) => p.evaluate(([c, x]) => document.querySelector(x).getBoundingClientRect().top - Math.max(...[...document.querySelectorAll(c)].map((e) => e.getBoundingClientRect().bottom)), [cima, baixo]);
    await p.waitForSelector('.cs-ing', { state: 'detached' }); await p.click('[data-tab=projetos]'); const f1 = await folga('.cs-proj-bar .btn', '.cs-proj-bar + *');
    await p.goto('http://localhost:8765/#/musica'); await p.click('#main [role=tab]:has-text("Discos")'); await p.waitForSelector('.cn-lhead + .lv-empty'); const f2 = await folga('.cn-lhead button', '.cn-lhead + .lv-empty');
    ok(`${tag}: nos Projetos e nos Discos os botões não tocam na caixa de baixo`, f1 >= 10 && f2 >= 10, [f1, f2]);
    ok(`${tag}: sem erros`, !errs.length, errs); await ctx.close();
  };
  await Promise.all([corre('tel', 412, 915, 'vidro-claro'), corre('pc', 1440, 900, 'vidro-claro'), corre('pequeno', 360, 740, 'nexus'), corre('tablet', 1000, 760, 'nuvens-escuro')]);
  await b.close(); process.exit(mau);
})().catch((e) => { console.log('ERRO', e); process.exit(1); });
