// Heróis: capa, capítulos, entrevista com vídeo e falas ao minuto, fotografias, revisão, ajuda da IA (com aviso e nomes
// escondidos), livro impresso, perguntas, e a passagem para outro aparelho. Nomes e textos inventados.
const assert = require('assert'); const { execSync } = require('child_process');
const { chromium } = require('/opt/node-tools/node_modules/playwright');
execSync('ffmpeg -y -loglevel error -f lavfi -i testsrc=size=640x360:rate=15 -f lavfi -i sine=frequency=300 -t 20 -c:v libvpx -b:v 300k -c:a libopus /tmp/he.webm');
execSync('ffmpeg -y -loglevel error -f lavfi -i "gradients=s=1200x900:c0=0x24508a:c1=0xf2b6cc:d=1" -frames:v 1 /tmp/he.jpg');
const rows = new Map(), files = new Map(), pedidos = []; let clock = 0, modo = 'ok';
const user = { id: '11111111-2222-3333-4444-555555555555', email: 'teste@exemplo.pt' };
async function mock(route) {
  const req = route.request(), u = new URL(req.url()), p = u.pathname, m = req.method();
  const json = (b, s = 200) => route.fulfill({ status: s, contentType: 'application/json', body: JSON.stringify(b) });
  if (p === '/auth/v1/token') return json({ access_token: 'tok', refresh_token: 'r', expires_in: 3600, user });
  if (p === '/rest/v1/planner_items') {
    if (m === 'POST') { for (const r of req.postDataJSON()) rows.set(r.store + '|' + r.key, { ...r, server_at: new Date(Date.UTC(2026, 11, 21) + clock++ * 1000).toISOString() }); return route.fulfill({ status: 201 }); }
    const gte = (u.searchParams.get('server_at') || 'gte.').slice(4);
    return json([...rows.values()].filter((r) => r.server_at >= gte).sort((a, b) => (a.server_at < b.server_at ? -1 : 1)).slice(0, 300));
  }
  if (p.startsWith('/storage/v1/object/authenticated/planner/')) return route.fulfill({ status: 200, body: files.get(p.split('/planner/')[1]) });
  if (p.startsWith('/storage/v1/object/planner/')) { files.set(p.split('/planner/')[1], req.postDataBuffer()); return json({}); }
  if (p === '/functions/v1/planner-escrita') { const b = req.postDataJSON(); pedidos.push(b); if (modo === 'cheio' && !b.aberto) return json({ erro: 'limite' }, 429); return json({ texto: b.pedido === 'perguntas' ? '1. Como era a ponte?\n- E quem fazia o pão?' : 'O [Nome1] contou-me isto. [ nome1 ] sorriu.', modelo: 'x' }); }
  return json([]);
}
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
  const errs = [];
  const abre = async (mob, tema) => {
    const ctx = await b.newContext(mob ? { viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2, userAgent: 'Mozilla/5.0 (Linux; Android 16; CPH) AppleWebKit/537.36 Chrome/143.0.0.0 Mobile Safari/537.36' } : { viewport: { width: 1440, height: 1000 } });
    await ctx.route(/open-meteo|supabase\.co/, (r) => (/supabase/.test(r.request().url()) ? mock(r) : r.fulfill({ contentType: 'application/json', body: '{}' })));
    await ctx.route(/youtube-nocookie|drive\.google/, (r) => r.fulfill({ contentType: 'text/html', body: '<body style="background:#223">vídeo' }));
    await ctx.addInitScript((t) => { if (!localStorage.getItem('fp-theme')) localStorage.setItem('fp-theme', t); }, tema);
    const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push((mob ? 'mob ' : 'pc ') + e.message)); p.on('dialog', (d) => d.accept());
    return p;
  };
  const entra = async (p) => { await p.evaluate(async () => { const s = await import('./js/sync.js'); await s.signIn('teste@exemplo.pt', 'palavra-forte-1'); }); };
  const foto = (p, n) => p.screenshot({ path: `/tmp/he-${n}.png`, fullPage: true });
  const semRolar = async (p, n) => assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'rola para o lado: ' + n);

  // ---------- PC ----------
  const p = await abre(false, 'vidro-claro');
  await p.goto('http://localhost:8765/#/herois'); await p.waitForSelector('.he-topo'); await foto(p, 'pc-vazio');
  await p.click('[data-a=estrutura]'); await p.waitForSelector('.he-caps');
  assert.equal(await p.locator('.he-caps li').count(), 9);
  await p.click('.he-topo .btn.ghost'); await p.fill('[data-pai=pai]', 'Anselmo Figueira'); await p.fill('[data-pai=mae]', 'Benedita Figueira'); await p.fill('[name=autor]', 'Teodoro Figueira'); await p.fill('[name=nomes]', 'Quitéria'); await p.fill('[name=dedicatoria]', 'Para quem vier depois.');
  await p.click('.he-dlg [type=submit]'); await p.waitForTimeout(400);
  assert((await p.textContent('.he-resumo h2')).includes('Anselmo Figueira e Benedita'));
  // ordem
  await p.click('.he-caps li:nth-child(2) [data-mv="-1"]'); await p.waitForTimeout(200);
  assert.equal(await p.textContent('.he-caps li:first-child b'), 'A infância');

  // entrevista: ficheiro do PC por referência (sem o copiar)
  await p.click('[data-tab=entrevistas]'); await p.click('[data-a=novaent] >> nth=0'); await p.fill('.he-dlg [name=titulo]', 'A escola do outro lado do rio'); await p.selectOption('.he-dlg [name=tema]', 'infancia');
  await p.fill('.he-dlg [name=link]', 'http://inseguro.pt'); await p.click('.he-dlg [type=submit]'); assert(await p.isVisible('.he-dlg .sync-msg'));
  await p.fill('.he-dlg [name=link]', ''); await p.click('.he-dlg [type=submit]'); await p.waitForSelector('[data-a=escolhe]');
  const b64 = require('fs').readFileSync('/tmp/he.webm').toString('base64');
  await p.evaluate(async (d) => { const h = await (await navigator.storage.getDirectory()).getFileHandle('conversa.webm', { create: true }); const w = await h.createWritable(); await w.write(Uint8Array.from(atob(d), (c) => c.charCodeAt(0))); await w.close(); window.showOpenFilePicker = async () => [h]; }, b64);
  await p.click('[data-a=escolhe]'); await p.waitForSelector('#he-video video');
  await p.waitForFunction(() => document.querySelector('#he-video video').readyState >= 1);
  await p.evaluate(() => { document.querySelector('#he-video video').currentTime = 7; }); await p.waitForTimeout(300);
  await p.click('#he-nova [name=txt]'); await p.keyboard.type('Íamos descalços até à ponte.'); assert.equal(await p.inputValue('#he-nova [name=t]'), '0:07');
  await p.keyboard.press('Enter'); await p.waitForSelector('.he-segs li');
  assert.equal(await p.evaluate(() => Math.round(document.querySelector('#he-video video').currentTime)), 7, 'o vídeo não recomeça');
  await p.fill('#he-nova [name=t]', '0:03'); await p.fill('#he-nova [name=txt]', 'O cheiro do pão era o nosso relógio.'); await p.press('#he-nova [name=txt]', 'Enter'); await p.waitForTimeout(200);
  assert.deepEqual(await p.$$eval('.he-segs .he-min', (x) => x.map((y) => y.textContent)), ['0:03', '0:07']);
  for (const i of [0, 1]) await p.selectOption(`.he-segs li >> nth=${i} >> [data-s=cap]`, { index: 1 });
  await p.click('.he-segs li:nth-child(1) .he-min'); await p.waitForTimeout(500);
  assert.equal(await p.getAttribute('#main', 'data-ocupado'), '1', 'a tocar: a página não é redesenhada');
  await p.evaluate(() => document.querySelector('#he-video video').pause()); await foto(p, 'pc-entrevista');

  // capítulo
  await p.click('[data-a=volta]'); await p.click('[data-tab=livro]'); await p.click('.he-caps li:first-child .he-cap-b');
  await p.click('#he-texto'); await p.keyboard.type('O Anselmo ia a pé para a escola escola. A avó Quitéria ficava à porta. Eu estava pensando nisto.');
  await p.click('[data-poe] >> nth=0'); assert((await p.inputValue('#he-texto')).includes('\n\n«O cheiro do pão era o nosso relógio.» — Anselmo Figueira'));
  await p.setInputFiles('#he-foto', ['/tmp/he.jpg']); await p.waitForSelector('.he-fotos li'); await p.fill('.he-fotos input', 'A ponte, vista da aldeia');
  assert.equal(await p.inputValue('#he-estado'), 'rascunho');
  await p.click('[data-a=rev]'); await p.waitForSelector('.he-rev'); const rv = await p.textContent('.he-rev'); assert(rv.includes('escola escola') && rv.includes('estava pensando'), rv);
  await p.waitForTimeout(1700); assert.equal(await p.textContent('#he-saved'), 'Guardado'); await foto(p, 'pc-capitulo');

  // IA: sem sessão não sai nada; com sessão, os nomes vão escondidos
  const cap = p.locator('#he-texto'); await cap.evaluate((t) => t.setSelectionRange(0, 0));
  await p.click('[data-ia=rever]'); await p.waitForSelector('.he-aviso');
  const env = await p.inputValue('.he-ajuda textarea'); assert(!/Anselmo|Quitéria|Figueira/.test(env), env); await p.screenshot({ path: '/tmp/he-pc-aviso.png' });
  await p.click('.he-ajuda [type=submit]'); await p.waitForSelector('.he-ajuda [role=alert]'); assert.equal(pedidos.length, 0);
  await p.click('.he-ajuda [data-a=fecha]'); await entra(p); await p.waitForTimeout(800);
  modo = 'cheio'; await p.click('[data-ia=rever]'); assert.equal(await p.locator('[name=aberto]').count(), 0);
  await p.click('.he-ajuda [type=submit]'); await p.waitForSelector('[name=aberto]'); assert.equal(pedidos.at(-1).aberto, false); assert(!/Anselmo|Quitéria|Figueira/.test(JSON.stringify(pedidos)));
  await p.check('[name=aberto]'); await p.click('.he-ajuda [type=submit]'); await p.waitForSelector('[data-uso]'); assert.equal(pedidos.at(-1).aberto, true); modo = 'ok';
  assert.equal(await p.inputValue('.he-ajuda textarea'), 'O Anselmo contou-me isto. Anselmo sorriu.');
  const antes = await p.inputValue('#he-texto'); await p.click('[data-uso="0"]'); await p.waitForTimeout(200); assert.equal(await p.inputValue('#he-texto'), 'O Anselmo contou-me isto. Anselmo sorriu.');
  await p.click('[data-a=anula]'); await p.waitForTimeout(200); assert.equal(await p.inputValue('#he-texto'), antes);
  await p.click('[data-ia=perguntas]'); await p.click('.he-ajuda [type=submit]'); await p.waitForSelector('[data-uso]'); await p.click('[data-uso="0"]'); await p.waitForTimeout(500);

  // ligação do vídeo e livro com QR
  await p.click('[data-a=volta]'); await p.click('[data-tab=entrevistas]'); await p.click('.he-ent'); await p.click('[data-a=editent] >> nth=0'); await p.fill('.he-dlg [name=link]', 'https://www.youtube.com/watch?v=abcdefghijk'); await p.click('.he-dlg [type=submit]'); await p.waitForTimeout(400);
  await p.click('[data-tab=livro]').catch(() => {}); if (await p.locator('[data-a=volta]').count()) await p.click('[data-a=volta]'); await p.click('[data-tab=livro]'); await p.click('[data-a=ler]'); await p.waitForSelector('.hl-vids svg');
  assert.equal(await p.locator('.hl-cap').count(), 1); assert.equal(await p.locator('.hl-cap blockquote').count(), 1);
  await p.locator('.hl-vids svg').screenshot({ path: '/tmp/he-qr.png' }); await p.screenshot({ path: '/tmp/he-pc-livro.png' });
  await p.pdf({ path: '/tmp/he-livro.pdf', preferCSSPageSize: true, printBackground: true }); await p.click('.he-leitor [data-a=fecha]');
  // perguntas
  await p.click('[data-tab=perguntas]'); await p.click('[data-tema-b=infancia]'); assert((await p.textContent('.he-pbox')).includes('Como era a ponte?'));
  await p.check('.he-perg input >> nth=0'); await p.waitForTimeout(500); await foto(p, 'pc-perguntas');
  await p.click('.he-pbox [data-cartoes]'); assert((await p.textContent('.he-cartoes header')).includes('2 de')); await p.screenshot({ path: '/tmp/he-pc-cartoes.png' }); await p.click('[data-c=feita]'); await p.click('[data-c=fecha]'); await p.waitForTimeout(400);
  assert((await p.textContent('[data-tema-b=infancia] small')).startsWith('2/'));
  // mudar, responder e apagar, também as que vêm com a app
  const naBase = (x) => x.evaluate(async () => { const { db } = await import('./js/db.js'); const a = await db.all('herois'); return { perg: a.find(([k]) => k === 'perguntas')[1], resps: a.filter(([k]) => k.startsWith('resp:')).map(([, v]) => v) }; });
  const linhas = (x) => x.$$eval('.he-perg [data-editperg]', (l) => l.map((y) => y.dataset.editperg));
  const antesL = await linhas(p), n0 = antesL.length;
  await p.click('[data-editperg="Como era a casa onde cresceste?"]'); await p.fill('.he-qdlg [name=q]', 'Como era a casa da aldeia?'); await p.fill('.he-qdlg [name=txt]', 'Tinha um forno.\nE uma figueira.'); await p.screenshot({ path: '/tmp/he-pc-editar.png' });
  await p.click('.he-qdlg [type=submit]'); await p.waitForTimeout(500);
  assert.deepEqual(await linhas(p), ['Como era a casa da aldeia?', ...antesL.slice(1)], 'muda no mesmo sítio');
  assert(await p.isChecked('[data-perg="Como era a casa da aldeia?"]'), 'continua feita'); assert.equal(await p.textContent('.he-perg li:first-child small'), 'Tinha um forno.\nE uma figueira.');
  let bd = await naBase(p); assert.equal(bd.resps.length, 1); assert.equal(bd.resps[0].q, 'Como era a casa da aldeia?'); assert(!bd.perg.feitas.includes('Como era a casa onde cresceste?'));
  // vazia ou repetida: avisa; ao fechar com Escape fica a que estava
  await p.click('.he-perg li:nth-child(2) [data-editperg]'); await p.fill('.he-qdlg [name=q]', ' '); await p.click('.he-qdlg [type=submit]'); assert(await p.isVisible('.he-qdlg .sync-msg'));
  await p.fill('.he-qdlg [name=q]', 'Como era a casa da aldeia?'); await p.click('.he-qdlg [type=submit]'); assert((await p.textContent('.he-qdlg .sync-msg')).includes('igual')); await p.keyboard.press('Escape'); await p.waitForTimeout(400);
  assert.equal((await linhas(p))[1], antesL[1]);
  // Escape não perde a resposta, e responder marca como feita
  await p.click('.he-perg li:nth-child(3) [data-editperg]'); await p.fill('.he-qdlg [name=txt]', 'Ao pião.'); await p.keyboard.press('Escape'); await p.waitForTimeout(500);
  assert.equal(await p.textContent('.he-perg li:nth-child(3) small'), 'Ao pião.'); assert(await p.isChecked('.he-perg li:nth-child(3) input'));
  // apagar a resposta toda apaga o registo; apagar a pergunta leva a resposta
  await p.click('.he-perg li:nth-child(3) [data-editperg]'); await p.fill('.he-qdlg [name=txt]', ''); await p.click('.he-qdlg [type=submit]'); await p.waitForTimeout(500); assert.equal((await naBase(p)).resps.length, 1);
  await p.click('.he-perg li:nth-child(4) [data-editperg]'); await p.fill('.he-qdlg [name=txt]', 'Vai fora.'); await p.waitForTimeout(900); await p.click('.he-qdlg [data-a=delperg]'); await p.waitForTimeout(500);
  assert.deepEqual(await linhas(p), ['Como era a casa da aldeia?', antesL[1], antesL[2], ...antesL.slice(4)]); assert.equal((await naBase(p)).resps.length, 1);
  await p.fill('#he-pnova input', 'Havia rio?'); await p.press('#he-pnova input', 'Enter'); await p.waitForTimeout(200); assert.equal((await linhas(p)).at(-1), 'Havia rio?'); assert.equal((await linhas(p)).length, n0);
  // nos cartões
  await p.click('.he-pbox [data-cartoes]'); const nc = await p.textContent('.he-cartoes > p'); await p.click('[data-c=edita]'); await p.fill('.he-qdlg [name=q]', 'Mudada no cartão?'); await p.click('.he-qdlg [type=submit]'); await p.waitForTimeout(200);
  assert.equal(await p.textContent('.he-cartoes > p'), 'Mudada no cartão?'); await p.click('[data-c=fecha]'); await p.waitForTimeout(400); const lc = await linhas(p); assert(lc.includes('Mudada no cartão?') && !lc.includes(nc));
  // nome do tema
  await p.click('[data-a=nometema]'); await p.fill('.he-dlg [name=nome]', 'Em pequenos'); await p.click('.he-dlg [type=submit]'); await p.waitForTimeout(400); assert((await p.textContent('[data-tema-b=infancia]')).startsWith('Em pequenos')); await foto(p, 'pc-perguntas2');
  // na entrevista: mudar uma pergunta não mexe no vídeo
  await p.click('[data-tab=entrevistas]'); await p.click('.he-ent'); await p.waitForSelector('#he-video video'); await p.click('.he-dicas summary'); assert((await p.textContent('.he-dicas summary')).includes('Em pequenos'));
  await p.evaluate(() => { document.querySelector('#he-video video').dataset.eu = '1'; }); await p.click('[data-editperg="Havia rio?"]'); await p.fill('.he-qdlg [name=q]', 'Havia um rio?'); await p.click('.he-qdlg [type=submit]'); await p.waitForTimeout(400);
  assert((await linhas(p)).includes('Havia um rio?')); assert.equal(await p.locator('#he-video video[data-eu]').count(), 1); assert.equal(await p.getAttribute('.he-dicas', 'open'), '');
  // sair da secção com a janela aberta guarda; uma resposta sem pergunta (mudada noutro aparelho) aparece na mesma
  await p.click('[data-editperg="Havia um rio?"]'); await p.fill('.he-qdlg [name=txt]', 'Havia, e fundo.'); await p.evaluate(() => { location.hash = '#/trabalho'; }); await p.waitForTimeout(700); assert.equal(await p.locator('dialog[open]').count(), 0);
  bd = await naBase(p); assert(bd.resps.some((x) => x.q === 'Havia um rio?' && x.txt === 'Havia, e fundo.'));
  await p.evaluate(async () => { const { db } = await import('./js/db.js'); await db.set('herois', 'resp:orfa', { id: 'orfa', tema: 'infancia', q: 'Pergunta de outro aparelho?', txt: 'Guardada.', updated: '2026-01-01' }); location.hash = '#/herois'; });
  await p.waitForSelector('#he-video'); await p.click('[data-a=volta]'); await p.click('[data-tab=perguntas]'); assert((await linhas(p)).includes('Pergunta de outro aparelho?')); const noPc = await linhas(p);
  // pesquisa e cópia de segurança (o vídeo fica de fora)
  const cop = await p.evaluate(async () => { const { backup } = await import('./js/db.js'); const c = await backup(); return [c.stores.herois.length, 'videos' in c.stores]; }); assert(cop[0] > 11 && cop[1] === false);
  await p.evaluate(async () => { const s = await import('./js/sync.js'); await s.syncNow(); await s.syncNow(); });
  assert([...rows.keys()].some((k) => k.startsWith('herois|cap:'))); assert(![...rows.keys()].some((k) => k.startsWith('videos'))); assert(!JSON.stringify([...rows.values()]).includes('Anselmo'), 'vai cifrado');

  // ---------- telemóvel: recebe tudo ----------
  const t = await abre(true, 'vidro-escuro'); await t.goto('http://localhost:8765/#/herois'); await t.waitForSelector('.he-topo'); await entra(t); await t.waitForSelector('.he-caps', { timeout: 8000 });
  assert((await t.textContent('.he-resumo h2')).includes('Anselmo')); await semRolar(t, 'livro'); await foto(t, 'mob-livro');
  await t.tap('.he-caps li:first-child .he-cap-b'); await t.waitForSelector('.he-fotos img'); assert.equal(await t.inputValue('.he-fotos input'), 'A ponte, vista da aldeia'); await semRolar(t, 'capítulo'); await foto(t, 'mob-capitulo');
  await t.tap('.he-falas .he-min >> nth=0'); await t.waitForSelector('#he-video iframe'); await semRolar(t, 'entrevista'); await foto(t, 'mob-entrevista');
  await t.setInputFiles('#he-vid', '/tmp/he.webm'); await t.waitForSelector('#he-video video'); await t.waitForFunction(() => document.querySelector('#he-video video').readyState >= 1);
  await t.fill('.he-segs li >> nth=0 >> textarea', 'Mudado no telemóvel.'); await t.waitForTimeout(900);
  await t.tap('[data-a=volta]'); await t.waitForTimeout(200); await t.tap('[data-tab=perguntas]'); await t.tap('[data-tema-b=infancia]'); await semRolar(t, 'perguntas'); await foto(t, 'mob-perguntas'); assert.deepEqual(await linhas(t), noPc, 'o telemóvel recebe as mudanças');
  assert(await t.$$eval('.he-perg button, .he-perg label', (l) => l.every((y) => y.getBoundingClientRect().height >= 44)), 'alvos de toque');
  await t.tap('.he-perg li:first-child [data-editperg]'); await t.waitForTimeout(400); await t.screenshot({ path: '/tmp/he-mob-editar.png' }); assert(await t.evaluate(() => { const d = document.querySelector('.he-qdlg'); return d.scrollWidth <= d.clientWidth + 1; })); await t.tap('.he-qdlg [type=submit]'); await t.waitForTimeout(300);
  // sair a meio da escrita não perde texto; fica aberto no mesmo sítio
  await t.tap('[data-tab=livro]'); await t.tap('.he-caps li:nth-child(2) .he-cap-b'); await t.fill('#he-texto', 'Escrito e saí logo.'); await t.evaluate(() => { location.hash = '#/trabalho'; }); await t.waitForTimeout(700);
  assert(await t.evaluate(async () => { const { db } = await import('./js/db.js'); return (await db.all('herois')).some(([, v]) => v.texto === 'Escrito e saí logo.'); }));
  await t.evaluate(() => { location.hash = '#/herois'; }); await t.waitForSelector('#he-texto'); assert.equal(await t.inputValue('#he-texto'), 'Escrito e saí logo.');
  // apagar o primeiro capítulo solta as falas
  await t.tap('[data-a=volta]'); await t.tap('.he-caps li:first-child .he-cap-b'); await t.tap('[data-a=delcap]'); await t.waitForTimeout(600);
  assert.equal(await t.evaluate(async () => { const { db } = await import('./js/db.js'); const a = await db.all('herois'); return a.filter(([k]) => k.startsWith('foto:')).length + a.filter(([k]) => k.startsWith('ent:')).flatMap(([, e]) => e.segs).filter((s) => s.cap).length; }), 0);
  assert.deepEqual(errs, []); console.log('ok'); await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
