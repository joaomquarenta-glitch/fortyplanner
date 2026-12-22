// As fotografias do telemóvel aparecem no computador: cópias pequenas, cifradas, só por Wi-Fi; as mudanças e as apagadas vão nos dois sentidos.
const { chromium } = require('playwright');
const itens = new Map(), galeria = new Map(), ficheiros = new Map(); let n = 0, falhas = 0, baixadas = 0, posts = 0, recusa = false;
const user = { id: '11111111-2222-3333-4444-555555555555', email: 'teste@exemplo.pt' };
const agora = () => new Date().toISOString().replace('Z', String(n++ % 1000).padStart(3, '0') + '+00:00');
const mock = async (route) => {
  const req = route.request(), u = new URL(req.url()), p = u.pathname, m = req.method(); const json = (b, s = 200) => route.fulfill({ status: s, contentType: 'application/json', body: JSON.stringify(b) });
  if (p === '/auth/v1/token') return json({ access_token: 'tok', refresh_token: 'ref', expires_in: 3600, user });
  if (p === '/storage/v1/object/planner' && m === 'DELETE') { for (const x of req.postDataJSON().prefixes) ficheiros.delete(x); return json([]); }
  if (p.startsWith('/storage/v1/object/authenticated/planner/')) { const f = ficheiros.get(p.split('/planner/')[1]); baixadas++; return f ? route.fulfill({ status: 200, contentType: 'application/octet-stream', body: f }) : json({ message: 'Object not found' }, 400); }
  if (p.startsWith('/storage/v1/object/planner/')) { if (recusa) return json({ message: 'quota' }, 402); posts++; ficheiros.set(p.split('/planner/')[1], req.postDataBuffer()); return json({}); }
  const T = p === '/rest/v1/planner_items' ? itens : p === '/rest/v1/planner_galeria' ? galeria : null; if (!T) return json([]);
  if (m === 'POST') { const at = agora(); for (const r of req.postDataJSON()) T.set((r.store || '') + '|' + r.key, { ...r, server_at: at }); return route.fulfill({ status: 201 }); }
  if (u.searchParams.get('offset')) { const o = +u.searchParams.get('offset'); return json([...T.values()].filter((r) => !r.deleted).slice(o, o + 200)); }
  const [, op, v] = u.searchParams.get('server_at').match(/^(gte?)\.(.*)$/), de = v.replace(/Z$/, '000+00:00');
  const out = [...T.values()].filter((r) => (op === 'gt' ? r.server_at > de : r.server_at >= de)).sort((a, b) => (a.server_at < b.server_at ? -1 : 1)); if (/desc/.test(u.searchParams.get('order'))) out.reverse();
  return json(out.slice(0, +u.searchParams.get('limit')));
};
const ok = (nome, x, v) => { console.log(x ? '✓' : '✗ ERRO', nome, x ? '' : JSON.stringify(v)); if (!x) falhas++; };
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const novo = async (tel) => {
    const ctx = await b.newContext({ viewport: tel ? { width: 412, height: 860 } : { width: 1300, height: 860 }, ...(tel ? { userAgent: 'Mozilla/5.0 (Linux; Android 16) AppleWebKit/537.36 Chrome/140.0.0.0 Mobile Safari/537.36' } : {}) });
    await ctx.route(/^https:/, (r) => r.fulfill({ contentType: 'application/json', body: '[]' })); await ctx.route('https://wciykayydkunczegjenz.supabase.co/**', mock);
    await ctx.route('**/ve/modelo*', (r) => { ctx.modelo = true; r.abort(); });
    await ctx.addInitScript(() => { Object.defineProperty(navigator, 'connection', { value: { get type() { return window.rede || 'wifi'; } } }); });
    const p = await ctx.newPage(); p.ctx = ctx; p.on('pageerror', (e) => ok('sem erros na página', false, e.message)); p.on('dialog', (d) => d.accept());
    await p.goto('http://localhost:8765/'); await p.waitForSelector('.in-hero');
    await p.evaluate(async () => { const S = await import('./js/sync.js'); await S.signIn('teste@exemplo.pt', 'palavra-forte-1'); }); return p;
  };
  const [tel, pc] = await Promise.all([novo(true), novo(false)]);
  const volta = (p) => p.evaluate(async () => { const N = await import('./js/gal-nuvem.js'); await N.voltaNuvem(); await N.voltaNuvem(); });
  const ver = (p) => p.evaluate(async () => (await (await import('./js/galeria.js')).galeria()).map((f) => ({ id: f.id, date: f.date, cat: f.cat, place: f.place, title: f.title, fav: !!f.fav, v: f.v ? f.v.constructor.name + f.v.length : '', p: f.p })).sort((a, b) => a.id.localeCompare(b.id)));
  // Fotografias como a app Android as deixa: ficha, miniatura e cópia grande.
  const junta = (de, ate) => tel.evaluate(async ([de, ate]) => {
    const G = await import('./js/galeria.js'), t = await G.todasFichas(); const img = async (w, h, i) => { const c = new OffscreenCanvas(w, h), x = c.getContext('2d'); x.fillStyle = `hsl(${i * 40} 70% 50%)`; x.fillRect(0, 0, w, h); return c.convertToBlob({ type: 'image/jpeg' }); };
    for (let i = de; i < ate; i++) {
      const id = `IMG_segredo_${String(i).padStart(3, '0')}.jpg|${i}`, f = { id, date: new Date(Date.UTC(2024, 0, 1 + i)).toISOString().slice(0, 10), time: '10:00', nome: `IMG_${i}.jpg`, pasta: 'Camera', e: [], g: 1, w: 2048, h: 1536, la: 38.7, lo: -9.1, terra: 'Lisboa', pais: 'PT', v: new Int8Array(512).fill(-3) };
      const [m, g] = [await img(640, 480, i), await img(2048, 1536, i)]; await G.escreve(['ficha', 'mini', 'grande'], (s) => { s('ficha').put(f, id); s('mini').put(m, id); s('grande').put(g, id); }); t.set(id, f);
    }
  }, [de, ate]);

  await tel.evaluate(() => { window.rede = 'cellular'; }); await junta(0, 20); await volta(tel); ok('com dados móveis não envia imagens', posts === 0, posts);
  await tel.evaluate(() => { location.hash = '#/fotografia'; }); await tel.waitForSelector('.ft-nuvem'); ok('e diz que espera pelo Wi-Fi', /esperam pelo Wi-Fi/.test(await tel.textContent('.ft-nuvem')));
  await tel.evaluate(() => { window.rede = 'wifi'; }); await volta(tel); ok('com Wi-Fi seguem todas', posts === 20 && galeria.size === 20, [posts, galeria.size]);
  ok('nada legível na conta', !/segredo|Lisboa|2024-0/.test(JSON.stringify([...galeria.values()]) + [...ficheiros.keys()]) && [...ficheiros.values()].every((f) => !f.includes('WEBP')));
  await volta(tel); ok('não envia duas vezes', posts === 20, posts);

  await volta(pc); const a = await ver(tel), c = await ver(pc); ok('o computador tem as mesmas, com data, lugar e categorias', c.length === 20 && JSON.stringify(a) === JSON.stringify(c), [a[0], c[0]]);
  ok('só vai buscar imagens quando aparecem', baixadas === 0, baixadas);
  await pc.evaluate(() => { location.hash = '#/fotografia'; }); await pc.waitForSelector('[data-tab="todas"]'); await pc.click('[data-tab="todas"]');
  ok('as imagens veem-se no computador', await pc.waitForFunction(() => { const l = [...document.querySelectorAll('.ft-tile img')]; return l.length > 5 && l.slice(0, 6).every((x) => x.naturalWidth === 1280); }, null, { timeout: 15000 }).then(() => true, () => false));
  await pc.waitForTimeout(800); await pc.screenshot({ path: '/tmp/gal-nuvem-pc.png' }); ok('o computador não descarrega o reconhecimento de imagem', !pc.ctx.modelo);
  const antes = baixadas; await pc.click('.ft-tile'); await pc.waitForFunction(() => document.querySelector('.ft-v-img img')?.naturalWidth === 1280); ok('e abrem em grande, sem descarregar outra vez', baixadas === antes, [antes, baixadas]); await pc.click('.ft-viewer [data-v="close"]');

  // mudanças nos dois sentidos, em fotografias diferentes e na mesma
  const id = (i) => `IMG_segredo_${String(i).padStart(3, '0')}.jpg|${i}`; const G = (p, f, ...x) => p.evaluate(async ([f, x]) => { await (await import('./js/galeria.js'))[f](...x); }, [f, x]); const uma = async (p, i) => (await ver(p)).find((f) => f.id === id(i));
  await G(pc, 'mudaCats', [[id(3), 'animais']]); await G(tel, 'muda', id(4), { title: 'No telemóvel', fav: true }); await G(tel, 'muda', id(5), { title: 'Primeiro' }); await tel.waitForTimeout(20); await G(pc, 'muda', id(5), { title: 'Depois' });
  await volta(tel); await volta(pc); await volta(tel); await volta(pc);
  ok('categoria mudada no computador chega ao telemóvel', (await uma(tel, 3)).cat === 'animais'); ok('título e favorita do telemóvel chegam ao computador', (await uma(pc, 4)).title === 'No telemóvel' && (await uma(pc, 4)).fav);
  ok('na mesma fotografia ganha a última mudança', (await uma(tel, 5)).title === 'Depois' && (await uma(pc, 5)).title === 'Depois');
  await G(pc, 'mudaCats', [[id(3), null]]); await volta(pc); await volta(tel); ok('voltar à escolha da app também', (await uma(tel, 3)).cat !== 'animais');

  // apagar
  await G(pc, 'apaga', [id(7)]); await G(tel, 'apaga', [id(8), id(9)]); await volta(pc); await volta(tel); await volta(pc); const t2 = await ver(tel), p2 = await ver(pc);
  ok('apagadas num lado saem dos dois, e da conta', t2.length === 17 && p2.length === 17 && ficheiros.size === 17, [t2.length, p2.length, ficheiros.size]);
  ok('e a cópia grande sai do telemóvel', await tel.evaluate(async (id) => !(await (await import('./js/galeria.js')).grande(id)), id(7)));
  await G(tel, 'mudaCats', [[id(10), 'praia']]); await volta(tel); await volta(pc); await volta(tel); ok('não voltam', (await ver(tel)).length === 17 && (await ver(pc)).length === 17);
  // apagada no computador enquanto o telemóvel a muda
  await G(pc, 'apaga', [id(11)]); await G(tel, 'muda', id(11), { title: 'x' }); await volta(tel); await volta(pc); await volta(tel); await volta(pc); ok('apagar ganha a uma mudança ao mesmo tempo', !(await uma(tel, 11)) && !(await uma(pc, 11)) && ficheiros.size === 16, ficheiros.size);

  // conta recusa: não estraga nada e segue depois
  recusa = true; await junta(20, 23); await volta(tel); ok('se a conta recusar, fica por enviar', galeria.size === 20 && (await ver(tel)).length === 19, galeria.size); recusa = false; await volta(tel); await volta(pc); ok('e segue na vez seguinte', (await ver(pc)).length === 19);

  // conta cheia: ficam as mais recentes
  const cabe = [...ficheiros.values()].reduce((x, f) => x + f.length - 28, 0); await tel.route('**/js/gal-nuvem.js', async (r) => { const x = await r.fetch(); r.fulfill({ response: x, body: (await x.text()).replace('LIMITE = 6e8', 'LIMITE = ' + cabe) }); });
  await tel.evaluate(async () => { for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister(); for (const k of await caches.keys()) await caches.delete(k); }); // para a página usar a versão com o limite pequeno
  await tel.goto('about:blank'); await tel.goto('http://localhost:8765/#/fotografia'); await tel.waitForSelector('.ft-linha'); await junta(23, 26); await volta(tel); await volta(pc); const p3 = await ver(pc), t3 = await ver(tel);
  ok('com a conta cheia, as novas entram e saem as mais antigas', p3.some((f) => f.id === id(25)) && !p3.some((f) => f.id === id(0)) && p3.length < 22 && ficheiros.size === p3.length, [p3.length, ficheiros.size]); ok('no telemóvel ficam todas', t3.length === 22, t3.length);
  ok('e diz quantas cabem', /mais recentes: é o que cabe/.test(await tel.textContent('.ft-nuvem').catch(() => '')));

  // mudar a palavra-passe com a chave de recuperação volta a cifrar tudo
  const rec = await pc.evaluate(async () => { const S = await import('./js/sync.js'); const c = await S.criarRecuperacao('palavra-forte-1'); await S.signOut(); await S.signIn('teste@exemplo.pt', 'outra-palavra-2'); await S.recuperar(c); return S.syncState().error; }); await volta(pc);
  ok('a chave de recuperação também abre as fotografias', !rec && await pc.evaluate(async () => { const G = await import('./js/galeria.js'); const f = (await G.galeria())[0]; await G.escreve(['mini'], (s) => s('mini').delete(f.id)); return (await G.mini(f.id))?.size > 100; }), rec);
  await b.close(); console.log(falhas ? falhas + ' ERROS' : 'tudo certo'); process.exit(falhas ? 1 : 0);
})().catch((e) => { console.log('ERRO', e.message); process.exit(1); });
