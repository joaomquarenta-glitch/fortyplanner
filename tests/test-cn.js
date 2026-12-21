// Separador «Em cartaz» dos Filmes e séries e passagem da lista da antiga secção Cinema para a biblioteca.
const assert = require('assert');
const { chromium } = require('/opt/node-tools/node_modules/playwright');
const now = [{ id: 1, title: 'Avatar: Fogo e Cinzas', original_title: 'Avatar: Fire and Ash', release_date: '2026-12-17', poster_path: '/a.jpg', backdrop_path: '/ab.jpg', overview: 'Sinopse.', vote_average: 7.8 }, { id: 2, title: 'Zootrópolis 2', original_title: 'Zootopia 2', release_date: '2026-11-26', poster_path: '/z.jpg', backdrop_path: '/zb.jpg', overview: 'Outra.', vote_average: 7.6 }, { id: 5, title: 'Sem número', original_title: 'No Id', release_date: '2026-12-01', poster_path: null, overview: '', vote_average: 0 }];
const IMDB = { 1: 'tt0000001', 2: 'tt0000002', 9: 'tt0000009', 70: 'tt0000070', 71: 'tt0000071' };
const cor = (s) => `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="450"><rect width="300" height="450" fill="hsl(${s.length * 47 + s.charCodeAt(s.length - 5) * 31 % 360},60%,45%)"/></svg>`;
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const corre = async (mob) => {
    const tag = mob ? 'mob' : 'pc';
    const ctx = await b.newContext({ ...(mob ? { viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true } : { viewport: { width: 1440, height: 900 } }), deviceScaleFactor: 2 });
    await ctx.route((u) => !/^localhost$/.test(u.hostname), (r) => r.fulfill({ status: 404, body: '' }));
    await ctx.route(/image\.tmdb\.org/, (r) => r.fulfill({ contentType: 'image/svg+xml', body: cor(r.request().url()) }));
    await ctx.route(/cinemeta/, (r) => { const m = r.request().url().match(/meta\/(\w+)\/(tt\d+)/); r.fulfill({ contentType: 'application/json', body: JSON.stringify(m ? { meta: { id: m[2], type: m[1], name: 'Cinemeta ' + m[2], genres: ['Drama'], cast: ['Fulana Tal'], imdbRating: '8.1', description: 'In English.' } } : { metas: [] }) }); });
    const calls = [];
    await ctx.route(/api\.themoviedb\.org/, (r) => {
      const u = new URL(r.request().url()); calls.push([u.pathname, u.searchParams.get('region'), u.searchParams.get('language'), u.searchParams.get('api_key')].join(' '));
      if (u.searchParams.get('api_key') === 'mau') return r.fulfill({ status: 401, body: '{}' });
      const ext = u.pathname.match(/(\d+)\/external_ids/); if (ext) return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ imdb_id: IMDB[ext[1]] || null }) });
      const res = u.pathname.includes('search') ? [{ ...now[0], media_type: 'movie' }, { id: 9, name: 'O Urso', original_name: 'The Bear', first_air_date: '2022-06-23', media_type: 'tv' }] : u.pathname.includes('upcoming') ? [{ ...now[0], id: 3, title: 'Futuro', original_title: 'Future', release_date: '2027-01-15' }] : now;
      r.fulfill({ contentType: 'application/json', body: JSON.stringify({ results: res }) });
    });
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('dialog', (d) => d.accept());
    const base = () => p.evaluate(async () => { const { db } = await import('./js/db.js'); return Object.fromEntries(await db.all('cinema')); });

    // lista antiga do Cinema, com um título que também está no Stremio
    await p.goto('http://localhost:8765/#/inicio'); await p.waitForTimeout(900);
    await p.evaluate(async () => {
      const { db } = await import('./js/db.js'); const f = (x) => db.set('cinema', 'f:' + x.id, { created: '2026-12-16T10:00:00.000Z', ...x });
      await f({ id: 'a', tmdb: 70, tipo: 'filme', title: 'Antigo', year: '2020', poster: '', overview: 'Sinopse antiga.', status: 'visto', rating: 4, data: '2026-12-10', onde: 'Cinema', notas: 'Com a Ana', nota: 7.1 });
      await f({ id: 'b', tipo: 'serie', title: 'Série à mão', year: '', status: 'a-ver', rating: 0, notas: '' });
      await f({ id: 'c', tmdb: 71, tipo: 'filme', title: 'Repetido', year: '2010', status: 'visto', rating: 5, data: '2026-12-01', onde: 'Netflix', notas: 'Do Cinema' });
      await db.set('cinema', 'sv:tt0000071', { id: 'tt0000071', type: 'movie', name: 'The Repeated', year: '2010', fonte: 'stremio', estado: null, nota: 0, notas: 'Do Stremio', overall: 0, offset: 0, times: 0, flagged: 0, hist: { '2026-12': 5 }, metaAt: Date.now() });
    });
    // o endereço antigo abre a secção junta, no separador certo, e não há duas entradas no menu
    await p.evaluate(() => { location.hash = '#/cinema'; }); await p.waitForTimeout(1200);
    assert.equal(await p.evaluate(() => location.hash), '#/filmes');
    assert.equal(await p.getAttribute('.sv-abas [data-tab=cartaz]', 'aria-selected'), 'true');
    assert.equal(await p.locator('#nav [data-id=cinema]').count(), 0);
    let d = await base();
    assert.deepEqual(['a', 'b', 'c'].map((k) => d['f:' + k].migrado), ['tm-m-70', 'mao-b', 'tm-m-71']);
    const a = d['sv:tm-m-70']; assert.deepEqual([a.name, a.estado, a.nota, a.notas, a.onde, a.lastWatched.slice(0, 10), a.descPt], ['Antigo', 'visto', 4, 'Com a Ana', 'Cinema', '2026-12-10', 'Sinopse antiga.']);
    assert.deepEqual([d['sv:mao-b'].type, d['sv:mao-b'].estado], ['series', 'aver']);

    // chave: recusada, depois aceite
    assert.equal(await p.locator('.cn-ligar').count(), 1);
    await p.fill('#cn-key [name=k]', 'mau'); await p.click('#cn-key button'); await p.waitForTimeout(500);
    assert((await p.textContent('#sv-body')).includes('não foi aceite'));
    await p.click('[data-cn=chave]'); await p.fill('#cn-key [name=k]', 'abc123'); await p.click('#cn-key button'); await p.waitForTimeout(1200);
    assert.equal(await p.locator('.cn-card').count(), 3);
    assert(calls.includes('/3/movie/now_playing PT pt-PT abc123'));
    assert.equal(await p.textContent('.sv-htit'), 'Avatar: Fogo e Cinzas');
    // com a chave, os antigos ganham o número do IMDb e o repetido junta-se ao do Stremio, sem perder nada
    d = await base();
    assert(!d['sv:tm-m-70'] && !d['sv:tm-m-71']);
    assert.deepEqual([d['sv:tt0000070'].name, d['sv:tt0000070'].nota, d['sv:tt0000070'].genres[0]], ['Antigo', 4, 'Drama']);
    const r = d['sv:tt0000071']; assert.deepEqual([r.name, r.estado, r.nota, r.notas, r.onde, r.fonte, r.hist['2026-12']], ['The Repeated', 'visto', 5, 'Do Stremio\n\nDo Cinema', 'Netflix', 'stremio', 5]);
    await p.screenshot({ path: `/tmp/cn-cartaz-${tag}.png` });
    await p.screenshot({ path: `/tmp/cn-cartaz-${tag}-full.png`, fullPage: true });

    // quero ver, e já vi (abre a ficha para dar nota)
    await p.click('.cn-card [data-cn=quero][data-id="2"]'); await p.waitForTimeout(500);
    assert.equal(await p.textContent('.cn-poster[data-id="2"] .cn-tag'), 'Na lista');
    await p.click('.cn-poster[data-id="1"]'); await p.waitForTimeout(400); await p.screenshot({ path: `/tmp/cn-info-${tag}.png` });
    await p.click('[data-a=visto]'); await p.waitForTimeout(700);
    await p.click('.sv-stars [data-n="4"]'); await p.fill('.sv-dlg [name=onde]', 'Cinema'); await p.fill('.sv-dlg [name=dia]', '2026-12-18');
    await p.screenshot({ path: `/tmp/cn-ficha-${tag}.png` });
    await p.click('.sv-dlg button[type=submit]'); await p.waitForTimeout(500);
    d = await base(); const v = d['sv:tt0000001'];
    assert.deepEqual([v.name, v.estado, v.nota, v.onde, v.lastWatched.slice(0, 10), v.tmdb], ['Avatar: Fogo e Cinzas', 'visto', 4, 'Cinema', '2026-12-18', 1]);
    assert.equal(d['sv:tt0000002'].estado, 'quero');
    // sem número do IMDb também entra
    await p.click('.cn-card [data-cn=quero][data-id="5"]'); await p.waitForTimeout(400);
    assert((await base())['sv:tm-m-5']);

    await p.click('[data-cn=vista][data-v=breve]'); await p.waitForTimeout(400);
    assert((await p.textContent('.cn-grid')).includes('Estreia 15 jan 2027'));
    await p.click('[data-cn=vista][data-v=cinemas]'); assert.equal(await p.locator('.cn-cines li').count(), 11);
    await p.click('[data-cn=vista][data-v=cartaz]');

    // juntar: procura em português com a chave, e título que não existe em lado nenhum
    await p.click('#sv-add'); await p.fill('.sv-dlg [name=q]', 'urso'); await p.waitForTimeout(800);
    await p.click('.sv-resl:has-text("O Urso") [data-e=quero]'); await p.waitForTimeout(500);
    d = await base(); assert.deepEqual([d['sv:tt0000009'].name, d['sv:tt0000009'].type], ['O Urso', 'series']);
    await p.fill('.sv-dlg [name=q]', 'Filme do primo'); await p.waitForTimeout(800); await p.click('[data-mao=movie]'); await p.waitForTimeout(600);
    await p.fill('.sv-dlg.sv-det [name=ano]', '2024'); await p.click('.sv-det button[type=submit]'); await p.waitForTimeout(400);
    d = await base(); assert(Object.values(d).some((x) => x.id.startsWith('mao-') && x.name === 'Filme do primo' && x.year === '2024'));

    // Painel com a faixa dos cinemas; a passagem não se repete e apagar fica apagado
    await p.click('.sv-abas [data-tab=painel]'); await p.waitForTimeout(300);
    assert((await p.textContent('#sv-body')).includes('Nos cinemas'));
    await p.screenshot({ path: `/tmp/cn-painel-${tag}.png`, fullPage: true });
    await p.click('.sv-abas [data-tab=series]'); await p.click('[data-det="mao-b"]'); await p.waitForTimeout(400); await p.click('.sv-det [data-a=del]'); await p.waitForTimeout(400);
    const n = Object.keys(await base()).length;
    await p.reload(); await p.waitForTimeout(1500);
    d = await base(); assert.equal(Object.keys(d).length, n); assert(!d['sv:mao-b']);
    assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));

    // pesquisa em tudo
    await p.evaluate(() => window.dispatchEvent(new CustomEvent('fp-pesquisa', { detail: 'zootropolis' }))); await p.waitForTimeout(500);
    assert((await p.textContent('.pq-list')).includes('Filmes e séries'));
    assert.deepEqual(errs, [], errs.join(" | "));
    console.log(tag, 'ok'); await ctx.close();
  };
  await Promise.all([corre(false), corre(true)]);
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
