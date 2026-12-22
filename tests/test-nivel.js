// Fotos niveladas: em cada linha de uma grelha as fotos começam à mesma altura, nenhuma está inclinada e nenhuma sai do sítio com o rato por cima.
// Fora desta regra: o leque do Quadro e os cartazes de fundo dos Filmes, que são desenho.
const { chromium } = require('/opt/node-tools/node_modules/playwright');
let mau = 0; const ok = (t, v) => { console.log((v ? '✓ ' : '✗ FALHOU ') + t); if (!v) mau = 1; };
const NOMES = ['Curto', 'Um título mesmo muito comprido que ocupa sempre duas linhas inteiras no cartão', 'Médio nome', 'Outro título comprido para partir a linha em duas partes', 'Zé', 'Fim da lista com nome grande de propósito para quebrar'];
const medir = () => { const F = '.sv-pimg,.sv-cimg,.lv-cover,.lv-fake,.mu-pl-img,.mu-vinil,.mu-art-img,.sn-foto,.rx-cena-img,.ft-tile,.ft-alb,.cn-poster,.cs-proj-foto,.iq-pola,.sv-hmini,.isw-post img,main img', FORA = '.iq-leque,.sv-hfundo,.sv-wbg,[aria-hidden=true]';
  const mal = []; let n = 0; const vis = (e) => { const r = e.getBoundingClientRect(); return r.width > 20 && r.height > 20; };
  document.querySelectorAll('main *').forEach((g) => { if (g.closest(FORA) || g.matches('.bt')) return; const d = getComputedStyle(g).display; if (!/grid|flex/.test(d) || g.children.length < 2) return;
    const linhas = {}; [...g.children].forEach((c) => { const f = c.matches(F) ? c : c.querySelector(F); if (!f || !vis(f) || f.closest(FORA)) return; const t = c.className.split(' ')[0] + Math.round(c.getBoundingClientRect().top); (linhas[t] = linhas[t] || []).push([Math.round(f.getBoundingClientRect().top), f.className, g.className]); });
    Object.values(linhas).filter((l) => l.length > 1 && l.every((x) => x[1] === l[0][1])).forEach((l) => { n++; const y = l.map((x) => x[0]); if (Math.max(...y) - Math.min(...y) > 1) mal.push(l[0][2] + ' > ' + l[0][1] + ' ' + y.join(',')); }); });
  document.querySelectorAll(F).forEach((f) => { if (!vis(f) || f.closest(FORA)) return; for (let e = f; e && e.tagName !== 'MAIN'; e = e.parentElement) { const m = getComputedStyle(e).transform; if (m !== 'none' && Math.abs(new DOMMatrix(m).b) > .001) { mal.push('inclinada ' + e.className); break; } } });
  return { n, mal: [...new Set(mal)] }; };
(async () => {
  const b = await chromium.launch();
  const corre = async (w, h) => { const ctx = await b.newContext({ viewport: { width: w, height: h } }); await ctx.route(/^https:/, (r) => r.abort());
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message)); await p.goto('http://localhost:8765/'); await p.waitForTimeout(600);
    await p.evaluate(async (N) => { const { db } = await import('./js/db.js'); const c = document.createElement('canvas'); c.width = 200; c.height = 300; const x = c.getContext('2d'); x.fillStyle = '#47c'; x.fillRect(0, 0, 200, 300); const im = c.toDataURL('image/jpeg'); const blob = await (await new Promise((k) => c.toBlob(k)));
      const hoje = new Date().toISOString().slice(0, 10);
      for (let i = 0; i < 12; i++) { const t = N[i % 6], id = 'x' + i;
        await db.set('cinema', 'sv:tt00' + i, { id: 'tt00' + i, type: i % 3 ? 'movie' : 'series', name: t, year: 2020 + i % 5, imdb: 5 + i / 3, poster: im, bg: im, genres: ['Drama'], cast: ['Ana'], metaAt: Date.now(), estado: ['quero', 'visto', 'ver'][i % 3], nota: i % 4, lastWatched: new Date().toISOString(), watched: 1e6, duration: 5e6, offset: 2e6 });
        await db.set('livros', id, { id, title: t, author: 'Autor ' + i, status: ['lido', 'a-ler', 'por-ler'][i % 3], rating: i % 5, cover: i % 2 ? im : '', coverTry: hoje, end: hoje, pages: 300, desejo: i > 8, series: i < 6 ? 'Saga' : '', created: hoje });
        await db.set('musica', 'pl:' + id, { id, tipo: 'playlist', sid: 's' + i, nome: t, capa: im }); await db.set('musica', 'disco:' + id, { id, title: t, artist: 'A', cover: im, status: i % 2 ? 'quero' : 'ouvido', rating: i % 5, created: hoje, data: hoje });
        await db.set('settings', 'sonho:' + id, { id, titulo: t, cat: 'viagens', foto: im, feito: i > 9 }); await db.set('fotos', id, { id, date: hoje, cat: 'x', title: t, img: blob, thumb: blob, w: 200, h: 300, created: hoje });
        await db.set('instagram', id, { id, date: hoje.slice(0, 8) + String(i + 1).padStart(2, '0'), time: '10:00', kind: 'Foto', status: 'Publicado', caption: t, image: im }); } }, NOMES);
    let linhas = 0; const mal = [];
    for (const s of ['inicio', 'filmes', 'livros', 'musica', 'sonhos', 'fotografia', 'instagram', 'relaxar', 'casa', 'familia', 'viagens', 'festivais', 'revisao']) { await p.evaluate((x) => { location.hash = '#/' + x; }, s); await p.waitForTimeout(700);
      const abas = await p.evaluate(() => { const v = [...document.querySelectorAll('main [role=tab], main .sv-bar button, main .bt-abas button')].filter((e) => e.offsetParent); return v.length; });
      for (let i = -1; i < abas; i++) { if (i >= 0) { const deu = await p.evaluate((k) => { const v = [...document.querySelectorAll('main [role=tab], main .sv-bar button, main .bt-abas button')].filter((e) => e.offsetParent); if (!v[k]) return false; v[k].click(); return v[k].textContent.trim(); }, i); if (!deu) continue; await p.waitForTimeout(260); if (await p.$('dialog[open]')) await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close())); }
        const m = await p.evaluate(medir); linhas += m.n; m.mal.forEach((x) => mal.push(s + ' [' + i + '] ' + x)); } }
    ok(`${w}px: ${linhas} linhas de fotos niveladas ` + [...new Set(mal)].join('\n    '), linhas > 15 && !mal.length);
    if (w > 900) { const fora = []; for (const [s, sel, aba] of [['filmes', '.sv-post .sv-pimg', 'Filmes'], ['livros', '.lv-cover', ''], ['sonhos', '.sn-pol', ''], ['musica', '.mu-disco', 'Discos']]) { await p.evaluate((x) => { location.hash = '#/' + x; }, s); await p.waitForSelector('main ' + (aba ? 'button' : sel), { timeout: 4000 }).catch(() => {}); await p.waitForTimeout(600); await p.evaluate(() => document.querySelector('main [role=tab]')?.click()); await p.waitForTimeout(300); if (aba) { await p.evaluate((a) => [...document.querySelectorAll('main button')].find((e) => e.textContent.trim().startsWith(a))?.click(), aba); await p.waitForTimeout(300); }
        const l = p.locator(sel).first(); if (!await l.count()) { fora.push(s + ' sem fotos'); continue; } await l.scrollIntoViewIfNeeded(); const a = await l.boundingBox(); await l.hover(); await p.waitForTimeout(450); const d = await l.boundingBox(); if (Math.abs(a.y - d.y) > .5 || Math.abs(a.x - d.x) > .5) fora.push(s); await p.screenshot({ path: `/tmp/nv-${s}.png` }); }
      ok('com o rato por cima ficam no sítio ' + fora.join(', '), !fora.length); }
    ok('sem erros ' + errs.join('|'), !errs.length); await ctx.close(); };
  await Promise.all([corre(1500, 900), corre(412, 915)]); await b.close(); process.exit(mau);
})().catch((e) => { console.error(e); process.exit(1); });
