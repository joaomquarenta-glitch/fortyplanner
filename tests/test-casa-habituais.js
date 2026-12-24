// Compras: os artigos do costume juntam-se com um toque, aprendem com o uso e não saem do sítio enquanto se toca.
const { chromium } = require('/opt/node-tools/node_modules/playwright');
let mau = 0; const ok = (t, v, x = '') => { console.log((v ? '✓ ' : '✗ FALHOU ') + t + (v ? '' : ' ' + JSON.stringify(x))); if (!v) mau = 1; };
(async () => {
  const b = await chromium.launch();
  const corre = async (tag, w, h, tema) => {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: process.env.FOTOS ? 2 : 1, hasTouch: w < 861, locale: 'pt-PT', timezoneId: 'Europe/Lisbon' });
    await ctx.route(/^https:/, (r) => r.abort()); await ctx.addInitScript((t) => localStorage.setItem('fp-theme', t), tema);
    const p = await ctx.newPage(), errs = []; p.on('pageerror', (e) => errs.push(e.message));
    const reg = (k) => p.evaluate(async (x) => (await import('./js/db.js')).db.get('settings', x), k);
    const nomes = () => p.$$eval('.cs-hab-l button', (x) => x.map((e) => e.innerText.trim()));
    const espera = () => p.waitForTimeout(200);
    const junta = async (t, c) => { await p.fill('#cs-comp-add [name=t]', t); await p.selectOption('#cs-comp-add [name=cat]', c); await p.press('#cs-comp-add [name=t]', 'Enter'); await espera(); };
    await p.goto('http://localhost:8765/#/casa'); await p.waitForSelector('.cs-rot'); await p.click('[data-tab=compras]');
    const antes = await nomes(); ok(`${tag}: oito artigos à mão logo no início`, antes.length === 8 && antes[0] === 'Leite', antes);
    await p.click('[data-hab=leite]'); await espera(); await p.click('[data-hab="papel higienico"]'); await espera();
    let L = await reg('casa-compras'); ok(`${tag}: um toque junta, na secção certa`, L.map((x) => x.t + x.cat + x.ok).join() === 'LeiteFrescosfalse,Papel higiénicoHigienefalse', L);
    ok(`${tag}: os botões não saem do sítio e mostram o que já está`, (await nomes()).join() === antes.join() && await p.locator('.cs-hab-l [aria-pressed=true]').count() === 2);
    const m = await p.evaluate(() => { const R = (e) => e.getBoundingClientRect(), v = [...document.querySelectorAll('.cs-hab-l button')]; return { alt: new Set(v.map((e) => Math.round(R(e).height))).size, larg: new Set(v.map((e) => Math.round(R(e).width))).size, min: Math.min(...v.map((e) => R(e).height)), corta: v.filter((e) => e.scrollWidth > e.clientWidth).length, sai: document.documentElement.scrollWidth - innerWidth }; });
    ok(`${tag}: todos do mesmo tamanho, sem cortar texto`, m.alt === 1 && m.larg === 1 && m.min >= 48 && !m.corta && m.sai <= 0, m);
    if (process.env.FOTOS) { await p.evaluate(() => scrollTo(0, document.querySelector('.cs-comp').getBoundingClientRect().top + scrollY - 90)); await p.waitForTimeout(900); await p.screenshot({ path: `${process.env.FOTOS}/compras-${tag}.png` }); }
    await p.click('[data-hab=leite]'); await espera(); ok(`${tag}: outro toque tira`, (await reg('casa-compras')).length === 1);
    await p.click('.an-barra button'); await p.waitForTimeout(500); ok(`${tag}: e dá para anular`, (await reg('casa-compras')).length === 2 && (await reg('casa-habituais')).leite.n === 1, await reg('casa-habituais'));
    // já comprado: volta a ficar por comprar, sem repetir a linha
    await p.click('.cs-comp-g [data-comp] >> nth=0'); await espera(); await p.click('[data-hab=leite]'); await espera();
    L = await reg('casa-compras'); ok(`${tag}: um artigo já comprado volta à lista sem ficar repetido`, L.filter((x) => x.t === 'Leite').length === 1 && !L.find((x) => x.t === 'Leite').ok, L);
    // aprende com o que se escreve, com ou sem acentos e maiúsculas
    await junta('Bacalhau', 'Talho e peixe'); await junta('bacalhau ', 'Talho e peixe'); await junta('BACALHAU', 'Talho e peixe'); await junta('Vela', 'Outros');
    await p.click('[data-tab=rotinas]'); await p.click('[data-tab=compras]'); let n = await nomes();
    ok(`${tag}: o que mais se repete passa para a frente, o que se comprou uma vez não aparece`, n[0] === 'Bacalhau' && n[1] === 'Leite' && !n.includes('Vela') && n.length === 8, n);
    await p.click('[data-a=edithab]'); await p.click('[data-habdel=leite]'); await espera(); await p.click('[data-a=edithab]'); n = await nomes();
    ok(`${tag}: editar deixa de sugerir um artigo e entra outro`, !n.includes('Leite') && n.length === 8, n);
    ok(`${tag}: sem erros`, !errs.length, errs); await ctx.close();
  };
  await Promise.all([corre('tel', 412, 915, 'vidro-claro'), corre('pc', 1440, 900, 'vidro-claro'), corre('pequeno', 360, 740, 'nexus'), corre('tablet', 1000, 760, 'nuvens-escuro')]);
  await b.close(); process.exit(mau);
})().catch((e) => { console.log('ERRO', e); process.exit(1); });
