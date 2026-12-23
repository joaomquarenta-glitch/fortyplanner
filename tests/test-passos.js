// Passos contados pelo telemóvel: a ligação para a app Android, o que se guarda na conta, os números cifrados que chegam, o que se vê no Início e desligar.
const { chromium } = require('playwright'); const { createCipheriv, createHash, randomBytes } = require('crypto');
const user = { id: '11111111-2222-3333-4444-555555555555', email: 'teste@exemplo.pt' }; let linha = null, apagou = '', semRede = false, falhas = 0;
const ok = (n, c, x) => { console.log((c ? '✓ ' : '✗ ERRO ') + n, c ? '' : JSON.stringify(x)); if (!c) falhas++; };
const espera = async (f, ms = 15000) => { const t = Date.now(); for (;;) { const v = await f(); if (v || Date.now() - t > ms) return v; await new Promise((k) => setTimeout(k, 100)); } };
const pad = (n) => String(n).padStart(2, '0');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const ctx = await b.newContext({ timezoneId: 'Europe/Lisbon', viewport: { width: 400, height: 860 }, userAgent: 'Mozilla/5.0 (Linux; Android 16) AppleWebKit/537.36 Chrome/140.0.0.0 Mobile Safari/537.36' });
  await ctx.route(/^https:/, (r) => r.fulfill({ contentType: 'application/json', body: '[]' }));
  await ctx.route('https://wciykayydkunczegjenz.supabase.co/**', (r) => {
    const q = r.request(), u = new URL(q.url()), json = (o, s = 200) => r.fulfill({ status: s, contentType: 'application/json', body: JSON.stringify(o) });
    if (u.pathname === '/auth/v1/token') return json({ access_token: 'tok', refresh_token: 'ref', expires_in: 3600, user });
    if (u.pathname === '/rest/v1/planner_passos') {
      if (semRede) return r.abort();
      if (q.method() === 'POST') { linha = { ...linha, ...q.postDataJSON() }; return r.fulfill({ status: 201 }); }
      if (q.method() === 'DELETE') { apagou = u.searchParams.get('codigo'); linha = null; return r.fulfill({ status: 204 }); }
      return json(linha?.dados ? [linha] : []);
    }
    return json([]);
  });
  const p = await ctx.newPage(); p.on('pageerror', (e) => ok('sem erros na página', false, e.message));
  await p.goto('http://localhost:8765/'); await p.waitForSelector('[data-a="passos-tel"]');
  const dia = (n) => p.evaluate((x) => { const d = new Date(); d.setDate(d.getDate() + x); return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-'); }, n);
  const hoje = await dia(0), ontem = await dia(-1);
  const guarda = (k) => p.evaluate(async (x) => (await import('./js/db.js')).db.get('settings', x), k);
  const cartao = () => p.textContent('.dia-mov');
  const abre = async () => { await p.click('[data-a="passos-tel"]'); await p.waitForFunction(() => !/A preparar/.test(document.querySelector('.ps-txt')?.textContent || 'A preparar')); };
  // O que a app Android faz (Passos.java): 12 bytes ao acaso, AES-GCM, base64.
  const conta = async (dias, chave) => { const c = await guarda('ligacao:passos'), iv = randomBytes(12), z = createCipheriv('aes-256-gcm', Buffer.from(chave || c.k, 'base64url'), iv); linha = { ...linha, at: new Date(Date.now() + Math.random() * 1e6).toISOString(), dados: Buffer.concat([iv, z.update(JSON.stringify({ dias })), z.final(), z.getAuthTag()]).toString('base64') }; };
  const busca = () => p.evaluate(async () => (await import('./js/passos.js')).buscaPassos());

  // ---------- sem conta ----------
  ok('o cartão oferece contar sozinho', (await p.textContent('[data-a="passos-tel"]')) === 'Contar sozinho');
  await abre(); ok('sem sincronização explica o que falta', /sincronização/.test(await p.textContent('.ps-txt')) && !!(await p.$('[data-ps="sync"]'))); await p.click('[data-ps="fecha"]');
  await p.evaluate(async () => (await import('./js/sync.js')).signIn('teste@exemplo.pt', 'palavra-de-teste-123'));
  await espera(() => p.evaluate(async () => (await import('./js/sync.js')).syncState().signedIn));

  // ---------- ligar ----------
  semRede = true; await abre(); ok('sem internet avisa e deixa tentar outra vez', /Não consegui/.test(await p.textContent('.ps-txt')) && !!(await p.$('[data-ps="repete"]')));
  semRede = false; await p.click('[data-ps="repete"]'); await p.waitForSelector('#ps-ligar');
  const href = await p.getAttribute('#ps-ligar', 'href'), [, t, k] = href.match(/^intent:\/\/ligar\?t=([\w-]{43})&k=([\w-]{43})#Intent;scheme=fortypassos;package=pt\.fortyplanner\.fotografias;S\.browser_fallback_url=/) || [];
  ok('a ligação vai só para a app do FortyPlanner, com código e chave', !!t && !!k && t !== k, href);
  ok('sem a app nova, o Chrome vai buscá-la', decodeURIComponent(href).includes('/app/forty-fotografias.apk;end'), href);
  ok('na conta fica só o resumo do código', linha?.codigo === createHash('sha256').update(t).digest('hex') && !JSON.stringify(linha).includes(k) && !JSON.stringify(linha).includes(t), linha);
  const medidas = await p.evaluate(() => { const d = document.querySelector('.ps-dialog').getBoundingClientRect(), x = [...document.querySelectorAll('.ps-acts .btn')].map((e) => e.getBoundingClientRect()); return { cabe: d.left >= 0 && d.right <= innerWidth, h: x.map((e) => e.height), sep: x[1].left - x[0].right >= 8 || x[1].top - x[0].bottom >= 8 }; });
  ok('a janela cabe e os botões não se tocam', medidas.cabe && medidas.sep && medidas.h.every((h) => h >= 44 && h === medidas.h[0]), medidas);
  await p.evaluate(() => document.getElementById('ps-ligar').addEventListener('click', (e) => e.preventDefault())); await p.click('#ps-ligar');
  ok('fica ligado', await espera(async () => (await guarda('ligacao:passos'))?.on)); await p.click('[data-ps="fecha"]');

  // ---------- os números chegam ----------
  ok('sem contagem não muda nada', (await busca()) === false);
  await conta({ [hoje]: 5120, [ontem]: 9300, 'lixo': 4, '2026-01-01': -3 }); ok('lê o que o telemóvel contou', (await busca()) === true);
  ok('guarda os dois dias e deita fora o lixo', (await guarda('passos:' + hoje))?.n === 5120 && (await guarda('passos:' + ontem))?.n === 9300 && !(await guarda('passos:lixo')) && !(await guarda('passos:2026-01-01')));
  ok('o cartão mostra os passos sozinho', await espera(async () => /5 120 passos/.test(await cartao())), await cartao());
  ok('e diz de onde vêm', (await p.textContent('[data-a="passos-tel"]')) === 'Do telemóvel');
  for (const w of [360, 400, 1440]) { // com «Desfazer» à vista, as três ligações ficam na mesma linha, sem se tocarem
    await p.evaluate(async (k) => { await (await import('./js/db.js')).db.set('settings', 'passos-last:' + k, { antes: 0 }); window.dispatchEvent(new Event('fp-passos')); }, hoje); await p.setViewportSize({ width: w, height: 860 }); await p.waitForSelector('[data-a="passos-undo"]'); await p.waitForTimeout(150);
    const x = await p.evaluate(() => [...document.querySelectorAll('.dia-mov .mov-l .link-btn')].map((e) => e.getBoundingClientRect()).map((r) => [r.left, r.right, r.top, r.height]));
    ok(`ligações alinhadas a ${w} px`, x.length === 3 && x.every((r) => r[2] === x[0][2] && r[3] === x[0][3] && r[3] < 50 && r[0] >= 0 && r[1] <= w) && x[1][0] - x[0][1] >= 6 && x[2][0] - x[1][1] >= 6, x);
  }
  await p.setViewportSize({ width: 400, height: 860 });
  ok('não repete o que já leu', (await busca()) === false);
  await conta({ [hoje]: 8200 }); await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  ok('ao voltar à app atualiza-se', await espera(async () => /8 200 passos, meta cumprida/.test(await cartao())), await cartao());

  // ---------- com o que se escreve à mão ----------
  await p.fill('[data-qt="passos"] input', '6000'); await p.click('[data-qt="passos"] .btn'); ok('um número menor não apaga a contagem', await espera(async () => /8 200 passos/.test(await cartao())), await cartao());
  await p.fill('[data-qt="passos"] input', '9900'); await p.click('[data-qt="passos"] .btn'); ok('um número maior fica', await espera(async () => /9 900 passos/.test(await cartao())), await cartao());
  await p.click('[data-a="passos-undo"]'); await p.waitForTimeout(100);
  const media = await p.evaluate(async ([h, o]) => { const m = await import('./js/passos.js'), { db } = await import('./js/db.js'), S = new Map(await db.all('settings')); return [m.totalPassos(S, h), m.totalPassos(S, o)]; }, [hoje, ontem]);
  ok('a Revisão recebe o total de cada dia', media[0] === 8200 && media[1] === 9300, media);

  // ---------- chave errada, cópias de segurança ----------
  await conta({ [hoje]: 77777 }, randomBytes(32).toString('base64url')); ok('números com outra chave são ignorados', (await busca()) === false && (await guarda('passos:' + hoje)).n === 8200);
  ok('a chave não entra nas cópias de segurança', !(await p.evaluate(async () => { const m = (await import('./js/db.js')); const f = m.exportAll || m.db.exportAll || m.exportBackup; return f ? JSON.stringify(await f()) : JSON.stringify([...new Map((await m.db.crus('settings')).filter(([x]) => !String(x).startsWith('ligacao:')))]); })).includes(k));

  // ---------- desligar ----------
  await abre(); ok('já ligado, oferece contar agora', (await p.textContent('#ps-ligar')) === 'Contar agora' && (await p.getAttribute('#ps-ligar', 'href')).includes(t));
  await p.click('[data-ps="desliga"]'); await espera(async () => apagou);
  ok('desligar apaga a linha da conta e a chave', apagou === 'eq.' + createHash('sha256').update(t).digest('hex') && await espera(async () => !(await guarda('ligacao:passos')), 5000), apagou);
  ok('os passos já contados ficam', (await guarda('passos:' + hoje)).n === 8200); await p.click('[data-ps="fecha"]');
  ok('o cartão volta a oferecer', await espera(async () => (await p.textContent('[data-a="passos-tel"]')) === 'Contar sozinho'));

  // ---------- no computador ----------
  const pc = await b.newContext({ timezoneId: 'Europe/Lisbon', viewport: { width: 1440, height: 900 } }); await pc.route(/^https:/, (r) => r.fulfill({ contentType: 'application/json', body: '[]' }));
  await pc.route('https://wciykayydkunczegjenz.supabase.co/auth/v1/token*', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ access_token: 'tok', refresh_token: 'ref', expires_in: 3600, user }) }));
  const c = await pc.newPage(); await c.goto('http://localhost:8765/'); await c.waitForSelector('[data-a="passos-tel"]');
  await c.evaluate(async () => (await import('./js/sync.js')).signIn('teste@exemplo.pt', 'palavra-de-teste-123')); await c.click('[data-a="passos-tel"]');
  ok('no computador manda abrir no telemóvel', await espera(async () => /no telemóvel/.test(await c.textContent('.ps-txt')))); ok('e não mostra um botão que não funciona', !(await c.$('#ps-ligar')));
  await b.close(); console.log(falhas ? falhas + ' erros' : 'tudo certo'); process.exit(falhas ? 1 : 0);
})().catch((e) => { console.log('✗ ERRO', e.message); process.exit(1); });
