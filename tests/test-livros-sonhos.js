// Livros: quatro caixas grandes de números, sem perder nenhum. Sonhos: as ideias com fotografia, que passa para o sonho.
const { chromium } = require('/opt/node-tools/node_modules/playwright');
let mau = 0; const ok = (t, v, x = '') => { console.log((v ? '✓ ' : '✗ FALHOU ') + t + (v ? '' : ' ' + JSON.stringify(x))); if (!v) mau = 1; };
(async () => {
  const b = await chromium.launch();
  const corre = async (tag, w, h, tema) => {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: w < 861, locale: 'pt-PT', timezoneId: 'Europe/Lisbon' });
    await ctx.route(/^https:/, (r) => r.abort()); await ctx.addInitScript((t) => localStorage.setItem('fp-theme', t), tema);
    const p = await ctx.newPage(), errs = []; p.on('pageerror', (e) => errs.push(e.message));
    const ir = async (s) => { await p.evaluate((x) => { location.hash = '#/' + x; }, s); await p.waitForTimeout(1200); };
    const foto = async (n, q) => { if (!process.env.FOTOS) return; await p.locator(q).first().scrollIntoViewIfNeeded(); await p.waitForTimeout(900); await p.screenshot({ path: `${process.env.FOTOS}/${tag}-${n}.png` }); };
    const largura = () => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    await p.goto('http://localhost:8765/'); await p.waitForTimeout(900);
    await p.evaluate(async () => { const { db } = await import('./js/db.js'); const y = new Date().getFullYear();
      const T = [['Alfa', 'lido', 5, 320, 14.9, '01'], ['Beta', 'lido', 4, 410, 18, '03'], ['Gama', 'lido', 4, 280, 12.5, '03'], ['Delta', 'a-ler', 0, 500, 20, ''], ['Épsilon', 'por-ler', 0, 300, 0, '']];
      for (const [i, [title, status, rating, pages, price, m]] of T.entries()) await db.set('livros', 'l' + i, { id: 'l' + i, title, author: 'Um Autor de Nome Bastante Comprido', status, rating, pages, price, preco: price, tags: ['Policial'], series: 'Uma saga', format: 'Papel', start: m ? `${y}-${m}-01` : '', end: m ? `${y}-${m}-11` : '', cover: '', coverTry: `${y}-12-31`, created: `${y}-01-01` }); });
    await ir('livros'); await p.waitForSelector('.bt-caixa');
    const n = await p.evaluate(() => { const c = [...document.querySelectorAll('.bt-caixa')], R = (e) => e.getBoundingClientRect(); return { n: c.length, linhas: document.querySelectorAll('.bt-caixa dl > div').length, t: document.querySelector('.bt-numeros').innerText.replace(/\s+/g, ' '), alt: Math.round(R(document.querySelector('.bt-numeros')).height), pares: [0, 2].map((i) => Math.abs(R(c[i]).height - R(c[i + 1]).height) < 1 && Math.abs(R(c[i]).top - R(c[i + 1]).top) < 1), fora: c.filter((e) => [...e.querySelectorAll('*')].some((x) => R(x).right > R(e).right + 1)).length }; });
    ok(`${tag} livros: quatro caixas, duas a duas e niveladas`, n.n === 4 && n.pares.every(Boolean) && !n.fora, n);
    ok(`${tag} livros: continuam lá todos os números`, n.linhas === 10 && ['1010', 'março', 'Policial', 'Uma saga', 'Papel', '4,3 ★', 'Livros lidos em', 'Um Autor'].every((x) => n.t.replace(/(\d)[\s.](\d{3})\b/g, '$1$2').includes(x)), n);
    ok(`${tag} livros: as caixas ocupam bem menos do que um ecrã`, n.alt < h * .62, n.alt); ok(`${tag} livros: nada sai do ecrã`, await largura() <= 0); await foto('livros', '.bt-numeros');

    await ir('sonhos'); await p.waitForSelector('.sn-ideias');
    const s = await p.evaluate(async () => { const v = [...document.querySelectorAll('.sn-ideias button')]; v.at(-1).scrollIntoView(); await new Promise((r) => setTimeout(r, 1500)); const im = v.map((e) => e.querySelector('img')); return { n: v.length, fotos: new Set(v.map((e) => e.querySelector('.re').dataset.re)).size, cheia: im.filter((i) => i && i.naturalWidth > 100).length, corta: v.filter((e) => { const t = e.querySelector(':scope > span').getBoundingClientRect(), r = e.getBoundingClientRect(); return t.top < r.top + 6 || t.right > r.right || t.bottom > r.bottom; }).map((e) => e.innerText) }; });
    ok(`${tag} sonhos: quinze ideias, cada uma com a sua fotografia`, s.n === 15 && s.fotos === 15 && s.cheia >= 4, s); ok(`${tag} sonhos: o texto cabe todo na fotografia`, !s.corta.length, s.corta);
    ok(`${tag} sonhos: nada sai do ecrã`, await largura() <= 0); await foto('sonhos', '.sn-vazio h2');
    await p.click('[data-ideia="0"]'); await p.waitForTimeout(900);
    const q = await p.evaluate(() => ({ pol: document.querySelectorAll('.sn-pol:not(.sn-novo)').length, f: document.querySelector('.sn-pol .re')?.dataset.re, resto: document.querySelectorAll('.sn-ideias button').length }));
    ok(`${tag} sonhos: tocar numa ideia junta o sonho com a fotografia`, q.pol === 1 && q.f === 'aurora' && q.resto === 14, q);
    await p.evaluate(() => scrollTo(0, 0)); await foto('quadro', '.sn-quadro'); await p.click('[data-tab=lista]'); await p.waitForTimeout(400); ok(`${tag} sonhos: e na lista também`, await p.locator('.sn-mini .re').count() === 1);
    ok(`${tag}: sem erros`, !errs.length, errs); await ctx.close();
  };
  await Promise.all([corre('tel', 412, 915, 'vidro-claro'), corre('pc', 1440, 900, 'vidro-claro'), corre('pequeno', 360, 740, 'nexus'), corre('tablet', 1000, 760, 'nuvens-claro')]);
  await b.close(); process.exit(mau);
})().catch((e) => { console.log('ERRO', e); process.exit(1); });
