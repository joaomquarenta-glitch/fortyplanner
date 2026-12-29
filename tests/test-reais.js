// Fotografias reais: no topo de todas as secções (menos no Diário), nas caixas do Início, nas viagens, nos filmes e nos menus.
const { chromium } = require('/opt/node-tools/node_modules/playwright');
const fs = require('fs'), path = require('path');
let mal = 0; const ok = (n, c, x = '') => { if (!c) mal = 1; console.log(c ? '✓' : '✗ FALHOU', n, x); };
const D = path.join(__dirname, '..');
const vista = (sel) => `[...document.querySelectorAll('${sel}')].filter((i) => i.complete && i.naturalWidth > 0).map((i) => decodeURI(i.currentSrc).replace(/.*img\\/real\\//, ''))`;
(async () => {
  // Cada nome usado no código tem os três tamanhos (e o vídeo, se o prometer).
  const cod = fs.readFileSync(D + '/js/reais.js', 'utf8'), nomes = new Set([...cod.matchAll(/'([a-z0-9|-]+)'/g)].flatMap((m) => m[1].split('|')).filter((n) => fs.existsSync(`${D}/img/real/${n}.webp`)));
  const conj = (k) => [...cod.match(new RegExp(k + ' = new Set\\(\\[([^\\]]*)'))[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
  const semVideo = ['lisboa-nevoeiro'], ha = new Set([...conj('VIDEOS'), ...conj('SO_ALTO'), ...semVideo]);
  const usados = new Set([...cod.match(/SECCAO = \{([^}]*)\}/)[1].matchAll(/: '([^']+)'/g)].flatMap((m) => m[1].split('|')).concat([...cod.match(/SITIOS = \[([\s\S]*?)\n\];/)[1].matchAll(/, '([a-z0-9|-]+)'\]/g)].flatMap((m) => m[1].split('|'))));
  const faltam = [...usados, ...nomes].flatMap((n) => ['', '-p', '-m', '-t', '-c'].map((s) => n + s + '.webp')).concat(conj('VIDEOS').flatMap((n) => ['', '-m', '-t', '-c'].map((s) => n + s + '.mp4')), conj('SO_ALTO').flatMap((n) => [n + '-t.mp4', n + '-c.mp4'])).filter((f) => !fs.existsSync(D + '/img/real/' + f));
  ok('todas as imagens e vídeos existem', usados.size > 30 && !faltam.length, faltam.join(' '));
  ok('todas as secções e destinos têm vídeo', [...usados].every((n) => ha.has(n)), [...usados].filter((n) => !ha.has(n)).join(' '));

  // H.264 com cor 4:4:4 (perfil 244): os telemóveis não o leem no processador de vídeo.
  const perfil = (f) => { const t = fs.readFileSync(D + '/img/real/' + f), i = t.indexOf('avcC'); return i < 0 ? 0 : t[i + 5]; };
  const pesados = fs.readdirSync(D + '/img/real').filter((f) => f.endsWith('.mp4') && perfil(f) === 244);
  ok('todos os vídeos têm cor que o telemóvel lê (4:2:0)', !pesados.length, pesados.join(' '));

  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const abre = async (w, h) => {
    const c = await b.newContext({ viewport: { width: w, height: h }, locale: 'pt-PT' }); const pedidos = [];
    const jpg = fs.readFileSync(D + '/img/real/roma-m.webp');
    await c.route(/^https:/, (r) => {
      const u = r.request().url();
      if (/commons\.wikimedia\.org/.test(u)) { pedidos.push(u); const pg = (t, w2, h2, i, url) => ({ title: 'File:' + t, index: i, imageinfo: [{ width: w2, height: h2, thumburl: url, descriptionurl: 'https://commons.wikimedia.org/wiki/x', extmetadata: { Artist: { value: '<a href="x">Ana <b>Lima</b></a>' }, LicenseShortName: { value: 'CC BY-SA 4.0' } } }] });
        return r.fulfill({ headers: { 'access-control-allow-origin': '*' }, json: { query: { pages: { 1: pg('Map of Reiquiavique.jpg', 4000, 2600, 1, 'https://upload.wikimedia.org/mapa.jpg'), 2: pg('Reiquiavique ao alto.jpg', 2000, 3000, 2, 'https://upload.wikimedia.org/alto.jpg'), 3: pg('Reiquiavique porto.jpg', 4000, 2600, 3, 'https://upload.wikimedia.org/boa.jpg') } } } }); }
      if (/upload\.wikimedia\.org\/boa|metahub\.space\/background\/big\/tt0000001/.test(u)) return r.fulfill({ body: jpg, contentType: 'image/webp' });
      return r.abort();
    });
    const p = await c.newPage(); p.on('pageerror', (e) => ok('sem erros na página', /waiting/.test(e.message), e.message));
    await p.goto('http://localhost:8765/'); await p.waitForSelector('#main .in-dash');
    return { p, pedidos };
  };
  const vai = async (p, s) => { await p.evaluate((x) => { location.hash = '#/' + x; }, s); await p.waitForTimeout(500); };
  const SEC = ['instagram', 'trabalho', 'reunioes', 'familia', 'casa', 'relaxar', 'religiao', 'livros', 'dinheiro', 'mente', 'sonhos', 'herois', 'podcast', 'calendario', 'revisao', 'fotografia', 'filmes', 'musica', 'festivais', 'viagens', 'personalizar'];

  await Promise.all([[1440, 900], [412, 860]].map(async ([w, h]) => {
    const { p, pedidos } = await abre(w, h), q = w + ' px: ';
    for (const s of SEC) {
      await vai(p, s);
      const r = await p.waitForFunction(`(${vista('#main :is(.page-head, .bt-faixa, .rx-hero, .sv-hero) > .re img')}).length`, null, { timeout: 8000 }).then(() => true, () => false);
      await p.waitForFunction(() => { const e = document.querySelector('#main :is(.re-topo, .bt-faixa)'); return !e || Math.abs(e.getBoundingClientRect().left) < 0.6; }, null, { timeout: 3000 }).catch(() => {}); // a página acaba de entrar
      const m = await p.evaluate(() => { const e = document.querySelector('#main :is(.re-topo, .bt-faixa)'), x = e && e.getBoundingClientRect(); return { larg: document.documentElement.scrollWidth - innerWidth, borda: x ? [Math.round(x.left), Math.round(innerWidth - x.right)] : [0, 0] }; });
      ok(q + s + ' tem fotografia no topo, de um lado ao outro', r && m.larg <= 0 && m.borda.every((v) => Math.abs(v) <= 1), JSON.stringify(m));
    }
    await vai(p, 'diario'); ok(q + 'o Diário não tem fotografias', (await p.locator('#main .re').count()) === 0);

    // Viagens: a Madeira mostra a Madeira; um destino fora da lista procura-se, sem mapas nem fotografias ao alto.
    await p.evaluate(async () => {
      const { db } = await import('./js/db.js'), v = (id, destino, pais, estado, inicio) => db.set('viagens', id, { id, destino, pais, estado, inicio, fim: inicio, cor: '#0ea5e9', roteiro: [], mala: [], reservas: [] });
      const d = new Date(Date.now() + 9 * 864e5).toISOString().slice(0, 10);
      await v('v1', 'Madeira', 'Portugal', 'marcada', d); await v('v2', 'Reiquiavique', 'Islândia', 'sonho', '');
      await db.set('cinema', 'sv:tt0000001', { id: 'tt0000001', type: 'series', name: 'Série de teste', estado: 'aver', lastWatched: '2026-12-20T20:00:00Z', vistos: { '1:1': 1 }, temporadas: [{ s: 1, n: 8 }], prox: [] });
    });
    await vai(p, 'viagens');
    await p.waitForFunction(() => /boa\.jpg/.test(document.querySelector('[data-abrir="v2"] .re img')?.src || ''), null, { timeout: 8000 }).catch(() => {});
    const vg = await p.evaluate(() => ['v1', 'v2'].map((i) => document.querySelector(`[data-abrir="${i}"] .re img`)?.src || ''));
    ok(q + 'a viagem à Madeira tem fotografias da Madeira', /madeira-1/.test(vg[0]) && /madeira/.test(await p.evaluate(() => document.querySelector('#main .page-head .re img')?.src || '')), vg[0]);
    ok(q + 'outro destino usa a primeira fotografia que serve', /boa\.jpg/.test(vg[1]) && pedidos.length === 1, vg[1] + ' ' + pedidos.length);
    await p.click('[data-abrir="v2"]'); await p.waitForTimeout(400);
    ok(q + 'com o nome do autor, sem código dentro', /^Foto: Ana Lima, CC BY-SA 4\.0/.test(await p.evaluate(() => document.querySelector('.fs-hero .re-cred')?.textContent || '')));

    // Início
    await vai(p, 'inicio'); await p.waitForTimeout(700);
    if (w > 860) {
      const cx = await p.$$eval('.in-g .in-dash .cx', (l) => l.map((e) => [e.className.match(/cx-(?!escuro|cima|baixo)[a-z]+/)?.[0], !!e.querySelector(':scope > .re img')]));
      ok('Início: todas as caixas têm imagem real', cx.length >= 9 && cx.every((x) => x[1]), JSON.stringify(cx));
      const ig = await p.evaluate(() => ['.in-balance', '.mt-rev'].map((q) => { const c = document.querySelector('.in-g ' + q), f = c?.querySelector(':scope > .re'), r = f?.getBoundingClientRect(), k = c?.getBoundingClientRect(); return [q, f?.querySelector('img')?.src.match(/real\/([a-z]+)/)?.[1], !!r && Math.abs(r.width - k.width) < 2 && Math.abs(r.height - k.height) < 2]; }));
      ok('Início: Equilíbrio e Revisão do mês têm fotografia de um lado ao outro', ig.map((x) => x[1]).join() === 'equilibrio,balanco' && ig.every((x) => x[2]), JSON.stringify(ig));
      ok('Revisão do mês: as perguntas ficam por cima da fotografia', await p.evaluate(() => { const t = document.querySelector('.mt-rev textarea'); t.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' }); const r = t.getBoundingClientRect(); return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) === t && getComputedStyle(t.closest('.mt-q')).zIndex === '1'; }));
      ok('Início: a faixa mostra a série que se está a ver', /metahub\.space\/background\/big\/tt0000001/.test(await p.evaluate(() => [...document.querySelectorAll('.fx-sl .re img')].map((i) => i.src).join(' '))));
      const antes = await p.evaluateHandle(() => document.querySelector('.cx-agua .re img'));
      await p.click('.cx-agua .btn'); await p.waitForTimeout(400);
      ok('Um toque na água não volta a carregar a imagem', await p.evaluate((i) => i === document.querySelector('.cx-agua .re img'), antes));
      await p.hover('[data-grupo="casa"]'); await p.waitForTimeout(600);
      ok('Menu de cima: o painel tem a fotografia da secção', (await p.evaluate(() => document.querySelector('.tp-foto .re img')?.src || '')).includes('/casa'));
    } else {
      ok('Telemóvel: todas as caixas do Início têm imagem real', await p.$$eval('.in-g .in-dash .card:not(.in-faixa)', (l) => l.length === 12 && l.every((e) => e.querySelector(':scope > .re img'))));
      // Com dados móveis também mexe; só a poupança de dados o impede.
      const rede = (x) => p.evaluate((y) => { Object.defineProperty(navigator, 'connection', { configurable: true, value: y }); dispatchEvent(new Event('hashchange')); }, x), tocam = () => p.evaluate(() => [...document.querySelectorAll('.re-cx video')].filter((v) => !v.paused && v.currentTime > 0).length);
      await p.evaluate(async () => (await import('./js/aspeto.js')).applyAspeto({ estilo: 'nuvens', modo: 'claro' })); await rede({ type: 'cellular', saveData: false }); await vai(p, 'trabalho');
      ok('Telemóvel: o vídeo do topo toca com dados móveis', await p.waitForFunction(() => { const v = document.querySelector('.re-topo .re-cx video.on'); return v && !v.paused && v.currentTime > 0; }, null, { timeout: 8000 }).then(() => true, () => false));
      const corte = await p.evaluate(() => document.querySelector('.re-topo .re-cx video')?.currentSrc || ''); ok('Telemóvel: e é o corte ao alto', /cafe-[tc]\.mp4/.test(corte), corte);
      await rede({ type: 'cellular', saveData: true }); await vai(p, 'familia'); await p.waitForTimeout(900);
      ok('Telemóvel: com a poupança de dados ficam as fotografias', (await tocam()) === 0);
      await rede({ type: 'wifi', saveData: false }); await vai(p, 'inicio'); await p.waitForTimeout(1500);
      ok('Telemóvel: só mexe o que está no ecrã', await p.evaluate(() => [...document.querySelectorAll('.re-cx video')].every((v) => { const r = v.getBoundingClientRect(); return v.paused || (r.bottom > -5 && r.top < innerHeight + 5 && r.right > -5 && r.left < innerWidth + 5); })));
      await p.click('#tab-more'); await p.waitForTimeout(300);
      ok('Telemóvel: menu «Mais» com fotografias', await p.$$eval('#more-sections a', (l) => l.length > 10 && l.every((e) => e.querySelector('.re img') && e.textContent.trim())));
    }
    await p.context().close();
  }));
  // Cada vídeo descarrega-se uma só vez: a cópia guardada responde aos bocados que o leitor pede.
  {
    const c = await b.newContext(), p = await c.newPage(); await p.goto('http://localhost:8765/');
    await p.evaluate(() => navigator.serviceWorker.ready); if (!(await p.evaluate(() => !!navigator.serviceWorker.controller))) await p.reload();
    await p.waitForFunction(() => navigator.serviceWorker.controller, null, { timeout: 15000 });
    const r = await p.evaluate(async () => {
      const u = 'img/real/casa-c.mp4', pede = (x) => fetch(u, { headers: { range: x } });
      const a = await (await pede('bytes=0-')).arrayBuffer(); await new Promise((f) => setTimeout(f, 600));
      const g = !!(await (await caches.open('fortyplanner-videos-1')).match(u)), b = await pede('bytes=100-199'), t = new Uint8Array(await b.arrayBuffer());
      return { g, s: b.status, cr: b.headers.get('content-range') === `bytes 100-199/${a.byteLength}`, igual: t.length === 100 && t.every((x, i) => x === new Uint8Array(a)[100 + i]) };
    });
    // Uma versão nova larga as cópias antigas em 4:4:4 e fica com as outras.
    const l = await p.evaluate(async () => {
      const txt = await (await fetch('sw.js')).text(), f = new Function('caches', 'VIDEOS', txt.match(/async function largaPesados[\s\S]*?\n}\n/)[0] + 'return largaPesados();');
      const c = await caches.open('ensaio'), faz = (x) => new Response(new Uint8Array([0, 0, 97, 118, 99, 67, 1, x, 0, 0, 0, 0]));
      await c.put('velho.mp4', faz(244)); await c.put('bom.mp4', faz(100)); await c.put('av1.mp4', new Response(new Uint8Array(90000)));
      await f(caches, 'ensaio'); const n = (await c.keys()).map((k) => k.url.split('/').pop()).join(); await caches.delete('ensaio'); return n;
    });
    ok('as cópias antigas em 4:4:4 saem do telemóvel, as outras ficam', l === 'bom.mp4,av1.mp4', l);
    ok('o vídeo visto fica guardado e sai da cópia aos bocados', r.g && r.s === 206 && r.cr && r.igual, JSON.stringify(r)); await c.close();
  }
  await b.close(); process.exit(mal);
})().catch((e) => { console.log('✗ FALHOU', e.message); process.exit(1); });
