// Heróis: o som das entrevistas guarda-se cifrado na conta e ouve-se no outro aparelho; avisa quando o vídeo não tem cópia;
// as entrevistas apagadas dão para repor. Nomes inventados.
const { execSync } = require('child_process'); const fs = require('fs');
const { chromium } = require('playwright');
execSync('ffmpeg -y -loglevel error -f lavfi -i testsrc=size=640x360:rate=15 -f lavfi -i sine=frequency=300:sample_rate=48000 -t 30 -c:v libx264 -preset ultrafast -pix_fmt yuv420p -c:a libopus -strict -2 /tmp/hs.mp4');
execSync('ffmpeg -y -loglevel error -f lavfi -i testsrc=size=320x180:rate=10 -t 3 -c:v libx264 -preset ultrafast -pix_fmt yuv420p /tmp/hs-mudo.mp4');
const itens = new Map(), ficheiros = new Map(); let n = 0, falhas = 0, recusa = false, som2 = '';
const user = { id: '11111111-2222-3333-4444-555555555555', email: 'teste@exemplo.pt' };
const agora = () => new Date().toISOString().replace('Z', String(n++ % 1000).padStart(3, '0') + '+00:00');
const mock = async (route) => {
  const req = route.request(), u = new URL(req.url()), p = u.pathname, m = req.method(); const json = (b, s = 200) => route.fulfill({ status: s, contentType: 'application/json', body: JSON.stringify(b) });
  if (p === '/auth/v1/token') return json({ access_token: 'tok', refresh_token: 'ref', expires_in: 3600, user });
  if (p === '/storage/v1/object/planner' && m === 'DELETE') { for (const x of req.postDataJSON().prefixes) ficheiros.delete(x); return json([]); }
  if (p.startsWith('/storage/v1/object/authenticated/planner/')) { const f = ficheiros.get(p.split('/planner/')[1]); return f ? route.fulfill({ status: 200, contentType: 'application/octet-stream', body: f }) : json({ message: 'Object not found' }, 400); }
  if (p.startsWith('/storage/v1/object/planner/')) { if (recusa) return json({ message: 'quota' }, 402); ficheiros.set(p.split('/planner/')[1], req.postDataBuffer()); return json({}); }
  if (p !== '/rest/v1/planner_items') return json([]);
  if (m === 'POST') { const at = agora(); for (const r of req.postDataJSON()) itens.set(r.store + '|' + r.key, { ...r, server_at: at }); return route.fulfill({ status: 201 }); }
  if (u.searchParams.get('offset')) { const o = +u.searchParams.get('offset'); return json([...itens.values()].filter((r) => !r.deleted).slice(o, o + 200)); }
  const [, op, v] = u.searchParams.get('server_at').match(/^(gte?)\.(.*)$/), de = v.replace(/Z$/, '000+00:00');
  const out = [...itens.values()].filter((r) => (op === 'gt' ? r.server_at > de : r.server_at >= de)).sort((a, b) => (a.server_at < b.server_at ? -1 : 1)); if (/desc/.test(u.searchParams.get('order'))) out.reverse();
  return json(out.slice(0, +u.searchParams.get('limit')));
};
const ok = (nome, x, v) => { console.log(x ? '✓' : '✗ ERRO', nome, x || v === undefined ? '' : JSON.stringify(v)); if (!x) falhas++; };
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
  const novo = async (tel) => {
    const ctx = await b.newContext({ viewport: tel ? { width: 412, height: 860 } : { width: 1300, height: 900 }, ...(tel ? { userAgent: 'Mozilla/5.0 (Linux; Android 16) AppleWebKit/537.36 Chrome/140.0.0.0 Mobile Safari/537.36' } : {}) });
    await ctx.route(/^https:/, (r) => r.fulfill({ contentType: 'application/json', body: '[]' })); await ctx.route('https://wciykayydkunczegjenz.supabase.co/**', mock);
    await ctx.addInitScript(() => { Object.defineProperty(navigator, 'connection', { value: { get type() { return window.rede || 'wifi'; } } }); });
    const p = await ctx.newPage(); p.on('pageerror', (e) => ok('sem erros na página', false, e.message)); p.on('dialog', (d) => d.accept());
    await p.goto('http://localhost:8765/#/herois'); await p.waitForSelector('.he-topo'); return p;
  };
  const entra = (p, s = 'palavra-forte-1') => p.evaluate(async (s) => { const S = await import('./js/sync.js'); await S.signIn('teste@exemplo.pt', s); }, s);
  const sinc = (p) => p.evaluate(async () => { const S = await import('./js/sync.js'); await S.syncNow(); await S.syncNow(); });
  const volta = (p) => p.evaluate(async () => { const H = await import('./js/her-som.js'); await H.voltaSom(); });
  const reg = (p, k, s = 'herois') => p.evaluate(async ([s, k]) => { const { db } = await import('./js/db.js'); return (await db.get(s, k)) ?? null; }, [s, k]);
  const chaves = (p, s) => p.evaluate(async (s) => (await (await import('./js/db.js')).db.chaves(s)).map(String), s);
  const ha = (p, sel, t = 10000) => p.waitForSelector(sel, { timeout: t }).then(() => true, () => false);
  const copia = (p, r) => p.waitForFunction((r) => new RegExp(r).test(document.querySelector('#he-copia')?.textContent), r, { timeout: 25000 }).then(() => true, () => false);
  const nova = async (p, titulo) => { const antes = await chaves(p, 'herois'); await p.click('[data-a=novaent] >> nth=0'); await p.fill('.he-dlg [name=titulo]', titulo); await p.click('.he-dlg [type=submit]'); await p.waitForSelector('#he-vid', { state: 'attached' }); return (await chaves(p, 'herois')).find((k) => k.startsWith('ent:') && !antes.includes(k)); };
  const lista = async (p) => { await p.evaluate(() => scrollTo(0, 0)); await p.click('[data-a=volta]'); await p.waitForSelector('[data-tab=entrevistas]'); };
  const tel = await novo(true), pc = await novo(false);

  // ---------- telemóvel: junta o vídeo sem conta, depois com dados móveis, depois com Wi-Fi ----------
  await tel.click('[data-tab=entrevistas]'); const kEnt = await nova(tel, 'A casa do moinho'), id = kEnt.slice(4);
  await tel.setInputFiles('#he-vid', '/tmp/hs.mp4'); ok('sem conta: diz como guardar o som', await copia(tel, 'entra em «Sincronizar aparelhos»'));
  ok('e que o vídeo só existe aqui', /Só existe neste aparelho/.test(await tel.textContent('#he-copia')));
  const som = await tel.evaluate(async (id) => { const { db } = await import('./js/db.js'); const s = await db.get('videos', 'som:' + id); const a = new Audio(URL.createObjectURL(s.b)); await new Promise((r) => { a.onloadedmetadata = r; a.onerror = r; }); return [s.b.size, a.duration, s.b.type]; }, id);
  ok('tirou o som inteiro, pequeno', Math.abs(som[1] - 30) < .5 && som[0] > 20000 && som[0] < 260000, som);
  await tel.evaluate(() => { window.rede = 'cellular'; }); await entra(tel); await volta(tel); ok('com dados móveis espera pelo Wi-Fi', await copia(tel, 'quando houver Wi-Fi') && ficheiros.size === 0, ficheiros.size);
  await tel.evaluate(() => { window.rede = 'wifi'; }); recusa = true; await volta(tel); ok('se a conta recusar, não diz que guardou', !/Guardado/.test(await tel.textContent('#he-copia')) && !await reg(tel, 'som:' + id));
  recusa = false; await volta(tel); ok('com Wi-Fi fica guardado', await copia(tel, 'Guardado na tua conta') && ficheiros.size === 1, ficheiros.size);
  const cam = [...ficheiros.keys()][0], cru = [...ficheiros.values()][0]; ok('cifrado: nada legível na conta', /\/herois-som\//.test(cam) && !cam.includes(id) && cru.readUInt32BE(0) !== 0x1a45dfa3 && !cru.includes('OpusHead'));
  await volta(tel); ok('não envia duas vezes', ficheiros.size === 1 && [...ficheiros.keys()][0] === cam);
  await tel.screenshot({ path: '/tmp/hs-tel.png', fullPage: true });
  await tel.click('#he-nova [name=txt]'); await tel.fill('#he-nova [name=t]', '0:05'); await tel.fill('#he-nova [name=txt]', 'O moinho era do meu avô.'); await tel.keyboard.press('Enter'); await tel.waitForSelector('.he-segs li'); await sinc(tel);

  // ---------- computador: não tem o vídeo, mas ouve ----------
  await entra(pc); await sinc(pc); await pc.waitForTimeout(1500); await pc.click('[data-tab=entrevistas]'); ok('a lista avisa que o vídeo não tem cópia', await ha(pc, '.he-semc') && /só existe num aparelho/.test(await pc.textContent('.he-aviso')));
  await pc.waitForTimeout(900); await pc.screenshot({ path: '/tmp/hs-lista.png' }); await pc.click('[data-ent]'); await pc.waitForSelector('[data-a=ouvesom]'); await pc.click('[data-a=ouvesom]');
  ok('no computador ouve-se o som', await ha(pc, '#he-video audio') && await pc.waitForFunction(() => Math.abs(document.querySelector('#he-video audio').duration - 30) < .5, null, { timeout: 8000 }).then(() => true, () => false));
  await pc.click('[data-ir="5"]'); ok('e salta-se para o minuto de uma fala', await pc.waitForFunction(() => document.querySelector('#he-video audio').currentTime >= 5, null, { timeout: 5000 }).then(() => true, () => false)); await pc.evaluate(() => document.querySelector('#he-video audio').pause()); await pc.screenshot({ path: '/tmp/hs-pc.png', fullPage: true });
  await pc.click('[data-a=jacopia]'); ok('«Já tenho uma cópia» tira o aviso', /Tens uma cópia desde/.test(await pc.textContent('#he-copia'))); await pc.click('[data-a=naocopia]'); ok('e dá para voltar atrás', /Só existe no aparelho/.test(await pc.textContent('#he-copia'))); await pc.waitForTimeout(300);

  // ---------- anular: fala, com o som a tocar ----------
  await pc.evaluate(() => document.querySelector('#he-video audio').play()); await pc.click('[data-delseg]'); ok('apagar uma fala mostra «Anular»', await ha(pc, '.an-barra button') && await pc.locator('.he-segs li').count() === 0);
  await pc.click('.an-barra button'); ok('a fala volta, e o som não pára', await ha(pc, '.he-segs li') && await pc.evaluate(() => !document.querySelector('#he-video audio').paused)); await pc.evaluate(() => document.querySelector('#he-video audio').pause());
  ok('e fica gravada', (await reg(pc, kEnt)).segs.length === 1);

  // ---------- apagar a entrevista: anular, repor mais tarde, apagar de vez ----------
  const apagaEnt = async (p) => { await p.evaluate(() => scrollTo(0, 0)); await p.click('.he-barra [data-a=editent]'); await p.click('[data-a=delent]'); await p.waitForSelector('.an-barra button'); };
  await apagaEnt(pc); await pc.waitForTimeout(600); await pc.screenshot({ path: '/tmp/hs-anular-pc.png' }); ok('apagada sai da lista', !await reg(pc, kEnt) && !!await reg(pc, 'lixo:' + id)); await pc.click('.an-barra button'); ok('anular repõe tudo', await ha(pc, `[data-ent="${id}"]`) && !!await reg(pc, kEnt) && !!await reg(pc, 'som:' + id) && !await reg(pc, 'lixo:' + id));
  await pc.waitForTimeout(2200); await pc.click(`[data-ent="${id}"]`); await pc.waitForSelector('.he-ent-t'); await apagaEnt(pc); await pc.evaluate(() => document.querySelector('.an-barra').remove()); await sinc(pc); await sinc(tel); await volta(tel);
  ok('apagada no computador: o som e o vídeo do telemóvel esperam', ficheiros.has(cam) && (await chaves(tel, 'videos')).includes(id), await chaves(tel, 'videos'));
  await tel.goto('http://localhost:8765/#/inicio'); await tel.goto('http://localhost:8765/#/herois'); await tel.click('[data-tab=entrevistas]'); await tel.click('.he-lixo summary'); await tel.waitForTimeout(300); await tel.screenshot({ path: '/tmp/hs-lixo.png' }); await tel.click('[data-repoe]');
  ok('repõe-se a partir de «Apagadas», com falas, som e vídeo', await ha(tel, `[data-ent="${id}"]`) && (await reg(tel, kEnt)).segs.length === 1 && !!await reg(tel, 'som:' + id) && (await chaves(tel, 'videos')).includes(id));
  await sinc(tel); await sinc(pc);

  // tirar o vídeo: anular; e depois a sério
  await tel.click(`[data-ent="${id}"]`); await tel.waitForSelector('#he-video video'); await tel.click('[data-a=tiravid]'); await tel.waitForSelector('.an-barra button'); await tel.waitForTimeout(500); await tel.screenshot({ path: '/tmp/hs-anular-tel.png' }); ok('tirar o vídeo: ainda lá está enquanto dá para anular', (await chaves(tel, 'videos')).includes(id) && !await tel.$('#he-video video'));
  await tel.click('.an-barra button'); ok('anular traz o vídeo', await ha(tel, '#he-video video') && (await reg(tel, kEnt)).ficheiro?.nome === 'hs.mp4');
  await tel.waitForTimeout(2200); await tel.click('[data-a=tiravid]'); await tel.waitForSelector('.an-barra button'); await tel.evaluate(() => window.dispatchEvent(new Event('pagehide'))); await tel.waitForTimeout(300);
  ok('ao sair da app o vídeo sai mesmo, e o som fica', !(await chaves(tel, 'videos')).includes(id) && ficheiros.has(cam) && !!await reg(tel, 'som:' + id));

  // passaram 31 dias
  await tel.evaluate(() => scrollTo(0, 0)); await apagaEnt(tel); await tel.evaluate(async (id) => { document.querySelector('.an-barra').remove(); const { db } = await import('./js/db.js'); const l = await db.get('herois', 'lixo:' + id); l.em = new Date(Date.now() - 31 * 864e5).toISOString(); await db.set('herois', 'lixo:' + id, l); }, id); await volta(tel);
  ok('ao fim de 30 dias sai de vez, também da conta', !ficheiros.size && !await reg(tel, 'lixo:' + id) && !(await chaves(tel, 'videos')).length, [ficheiros.size, await chaves(tel, 'videos')]);

  // vídeo sem som
  await tel.goto('http://localhost:8765/#/inicio'); await tel.goto('http://localhost:8765/#/herois'); await tel.click('[data-tab=entrevistas]'); await nova(tel, 'Sem som'); await tel.setInputFiles('#he-vid', '/tmp/hs-mudo.mp4'); ok('vídeo sem som: diz isso', await copia(tel, 'não tem som'));

  // mudar a palavra-passe: o som passa para a nova
  await lista(tel); const k2 = await nova(tel, 'Outra conversa'), id2 = k2.slice(4); await tel.setInputFiles('#he-vid', '/tmp/hs.mp4'); ok('segundo som guardado', await copia(tel, 'Guardado na tua conta')); await sinc(tel);
  const rec = await tel.evaluate(async () => { const S = await import('./js/sync.js'); const c = await S.criarRecuperacao('palavra-forte-1'); await S.signOut(); await S.signIn('teste@exemplo.pt', 'outra-palavra-2'); await S.recuperar(c); return S.syncState().error; });
  ok('com a palavra-passe nova o som continua a abrir', !rec && await tel.evaluate(async (id) => { const { db } = await import('./js/db.js'); await db.delQuiet('videos', 'som:' + id); const b = await (await import('./js/her-som.js')).ouve(id); return b ? b.size > 20000 : 'sem registo'; }, id2).catch((e) => e.message).then((x) => { som2 = x; return x === true; }), [rec, som2]);

  // sem a chave de recuperação: o aparelho que ainda tem o som volta a enviá-lo com a chave nova
  const semChave = await tel.evaluate(async (id) => { const S = await import('./js/sync.js'), H = await import('./js/her-som.js'), { db } = await import('./js/db.js'); await S.signOut(); await S.signIn('teste@exemplo.pt', 'terceira-palavra-3'); await H.voltaSom(); const l = await db.get('videos', 'som:' + id); await db.delQuiet('videos', 'som:' + id); const b = await H.ouve(id); return [!!l, b.size > 20000]; }, id2).catch((e) => e.message);
  ok('sem recuperação, o som volta a seguir sozinho e abre', semChave[0] === true && semChave[1] === true && ficheiros.size === 1, [semChave, ficheiros.size]);

  await b.close(); console.log(falhas ? falhas + ' ERROS' : 'tudo certo'); process.exit(falhas ? 1 : 0);
})().catch((e) => { console.log('ERRO', e.stack); process.exit(1); });
