// Cofre: o Diário, a Saúde e «O meu espaço» cifrados no aparelho, sem perder nada.
const { chromium } = require('/opt/node-tools/node_modules/playwright');
const rows = new Map(); const files = new Map(); let clock = 0; let falhas = 0;
const user = { id: '11111111-2222-3333-4444-555555555555', email: 'teste@exemplo.pt' };
const now = () => new Date(Date.UTC(2026, 11, 15, 22, 0, 0) + (clock++) * 1000).toISOString();
async function mock(route) { // Supabase falso
  const req = route.request(); const u = new URL(req.url()); const p = u.pathname; const m = req.method();
  const json = (b, s = 200) => route.fulfill({ status: s, contentType: 'application/json', body: JSON.stringify(b) });
  if (p === '/auth/v1/token') return json({ access_token: 'tok', refresh_token: 'ref', expires_in: 3600, user });
  if (p === '/rest/v1/planner_items') {
    if (m === 'POST') { for (const r of req.postDataJSON()) rows.set(r.store + '|' + r.key, { ...r, server_at: now() }); return route.fulfill({ status: 201 }); }
    const gte = (u.searchParams.get('server_at') || 'gte.').slice(4);
    return json([...rows.values()].filter((r) => r.server_at >= gte).sort((a, b) => (a.server_at < b.server_at ? -1 : 1)).slice(0, 300));
  }
  if (p.startsWith('/storage/v1/object/authenticated/planner/')) return route.fulfill({ status: 200, body: files.get(p.split('/planner/')[1]) });
  if (p.startsWith('/storage/v1/object/planner/')) { files.set(p.split('/planner/')[1], req.postDataBuffer()); return json({}); }
  return json([]);
}
const ok = (nome, x) => { console.log(x ? '✓' : '✗ ERRO', nome); if (!x) falhas++; };
const url = 'http://localhost:8765/';
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const novo = async () => {
    const ctx = await b.newContext({ viewport: { width: 412, height: 860 }, acceptDownloads: true });
    await ctx.route(/open-meteo|googleapis/, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }));
    await ctx.route('https://wciykayydkunczegjenz.supabase.co/**', mock);
    const p = await ctx.newPage(); p.on('dialog', (d) => d.accept()); p.on('console', (m) => { if (m.type() === 'warning' && /cofre|cifrar|Registo/.test(m.text())) console.log('  aviso:', m.text()); }); p.on('pageerror', (e) => { console.log('ERRO na página:', e.message); falhas++; });
    await p.goto(url); await p.waitForSelector('.in-hero'); return p;
  };
  const f = (p, fn, a) => p.evaluate(`(async (a) => { const { db, backup } = await import('./js/db.js'); const C = await import('./js/cofre.js'); const L = await import('./js/lock.js'); const S = await import('./js/sync.js'); return (${fn})({ db, backup, C, L, S }, a); })(${JSON.stringify(a ?? null)})`);
  const vai = async (p, h) => { await p.evaluate(() => { location.hash = '#/inicio'; }); await p.waitForTimeout(150); await p.evaluate((x) => { location.hash = x; }, h); };
  const tecla = async (p, s) => { await p.waitForSelector('.keypad'); for (const c of s) await p.click(`[data-k="${c}"]`); };
  const espera = (p, fn, a) => p.evaluate(`(async (a) => { const { db } = await import('./js/db.js'); const L = await import('./js/lock.js'); for (let i = 0; i < 1500; i++) { if (await (${fn})({ db, L }, a)) return; await new Promise((r) => setTimeout(r, 10)); } throw new Error('Não aconteceu a tempo'); })(${JSON.stringify(a ?? null)})`);
  const aberto = (p) => espera(p, '({ L }) => L.isUnlocked()');
  const passa = (p) => p.evaluate(async () => (await import('./js/cofre-passagem.js')).passa());
  const cria = async (p, pin) => { await vai(p, '#/diario'); await tecla(p, pin); await p.waitForFunction(() => /Confirma/.test(document.querySelector('#lock-title')?.textContent)); await tecla(p, pin); await aberto(p); };
  const entra = (p) => f(p, `({ S }) => S.signIn('teste@exemplo.pt', 'palavra-forte-1')`);
  const porCifrar = (p) => f(p, `async ({ db, C }) => { let n = 0; for (const s of ['diario', 'saude', 'settings']) for (const [k, v] of await db.crus(s)) if (C.protegido(s, k) && !C.selado(v)) n++; return n; }`);

  // ---------- 1. dados de antes, com o código criado na versão antiga ----------
  const A = await novo();
  await f(A, `async ({ db }) => {
    for (let i = 0; i < 160; i++) { const d = new Date(2026, 11, 20 - i, 12).toISOString().slice(0, 10); await db.set('diario', d, { text: 'SEGREDO dia ' + i + ' açúcar 🙂\\nlinha', pages: 1, updated: 'x' }); }
    await db.set('saude', 'doc:1', { id: 'doc:1', type: 'doc', kind: 'Exame', title: 'SEGREDO exame', date: '2026-12-01', files: [{ name: 'a.pdf', mime: 'application/pdf', size: 300000, blob: new Blob([new Uint8Array(300000).map((_, i) => i * 7)], { type: 'application/pdf' }) }] });
    const am = new Date(Date.now() + 864e5); const k = am.getFullYear() + '-' + String(am.getMonth() + 1).padStart(2, '0') + '-' + String(am.getDate()).padStart(2, '0');
    await db.set('saude', 'consulta:1', { id: 'consulta:1', type: 'consulta', specialty: 'SEGREDO cardio', date: k, time: '10:30', notify: '1' });
    await db.set('saude', 'med:1', { id: 'med:1', type: 'med', name: 'SEGREDO comprimido', times: ['00:00'], active: true });
    await db.set('settings', 'rel:priv:intencoes', [{ id: 'i', t: 'SEGREDO intenção', d: '2026-12-01', ok: '' }]);
    const salt = '1-2-3-4', te = new TextEncoder(), base = await crypto.subtle.importKey('raw', te.encode('135790'), 'PBKDF2', false, ['deriveBits']);
    const h = Array.from(new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: te.encode('fp-pin:' + salt), iterations: 210000, hash: 'SHA-256' }, base, 256))).map((x) => x.toString(16).padStart(2, '0')).join('');
    await db.set('settings', 'diarioPin', { v: 2, len: 6, salt, hash: h });
  }`);
  await A.evaluate(async () => { await (await import('./js/copias.js')).copiaAutomatica(true); });
  const antes = await f(A, `async ({ db }) => JSON.stringify([await db.all('diario'), (await db.all('saude')).map(([k, v]) => [k, v.title || v.specialty || v.name])])`);
  await vai(A, '#/diario'); await tecla(A, '999999'); await A.waitForTimeout(700);
  ok('código errado não abre nem mexe em nada', !(await f(A, `({ L }) => L.isUnlocked()`)) && await porCifrar(A) === 164);
  await tecla(A, '135790'); await aberto(A);
  await espera(A, `async ({ db }) => (await db.crus('diario')).filter(([, v]) => v.cofre === 1).length > 5`);
  await A.reload(); await A.waitForSelector('.keypad'); // interrompida a meio
  const meio = await porCifrar(A);
  ok('interrompida a meio (' + meio + ' por cifrar)', meio > 0 && meio < 164);
  await tecla(A, '135790'); await aberto(A); await passa(A);
  ok('retoma e acaba', await porCifrar(A) === 0);
  ok('tudo igual ao que era', antes === await f(A, `async ({ db }) => JSON.stringify([await db.all('diario'), (await db.all('saude')).map(([k, v]) => [k, v.title || v.specialty || v.name])])`));
  ok('o ficheiro abre igual, byte a byte', await f(A, `async ({ db }) => { const d = await db.get('saude', 'doc:1'); const u = new Uint8Array(await d.files[0].blob.arrayBuffer()); return d.files[0].blob.type === 'application/pdf' && u.length === 300000 && u.every((x, i) => x === ((i * 7) & 255)); }`));
  const bruto = await f(A, `async ({ db }) => { let s = ''; for (const st of ['diario', 'saude', 'settings']) for (const [k, v] of await db.crus(st)) { s += JSON.stringify(v); for (const x of (v && v.b) || []) s += await x.text(); } return s; }`);
  ok('nada legível na base de dados', !bruto.includes('SEGREDO') && !bruto.includes('135790'));

  // relatório aberto e guardado pela interface não perde o ficheiro
  await vai(A, '#/saude'); await tecla(A, '135790'); await A.click('[data-tab=docs]'); await A.click('[data-doc="doc:1"]'); await A.waitForSelector('#sd-dialog[open] .sd-file'); await A.fill('#sd-form [name=title]', 'SEGREDO exame 2'); await A.click('#sd-form [type=submit]'); await A.waitForTimeout(500);
  ok('editar um relatório mantém o ficheiro', await f(A, `async ({ db }) => { const d = await db.get('saude', 'doc:1'); return d.title === 'SEGREDO exame 2' && d.files[0].blob.size === 300000; }`));

  // ---------- 2. trancado ----------
  await f(A, `({ L }) => L.lockNow()`);
  ok('trancado: ler dá erro, nunca vazio', await f(A, `async ({ db }) => { let n = 0; for (const x of [() => db.get('diario', '2026-12-20'), () => db.all('diario'), () => db.all('saude'), () => db.get('settings', 'rel:priv:intencoes')]) await x().catch((e) => { if (e.trancado) n++; }); return n === 4; }`));
  ok('trancado: um resumo não pode gravar por cima', await f(A, `async ({ db }) => { const [[k, v]] = await db.resumos('diario'); return db.set('diario', k, v).then(() => false, () => true); }`));
  const res = await f(A, `async ({ db }) => { const { saudeAlerts } = await import('./js/saude.js'); const a = await saudeAlerts(); return [(await db.resumos('diario')).every(([, v]) => v.n >= 5), a.consultas.length, a.consultas[0].time, a.late.length, JSON.stringify([await db.resumos('saude'), await db.resumos('diario')]).includes('SEGREDO')]; }`);
  ok('trancado: Início e avisos continuam, sem pormenores', JSON.stringify(res) === '[true,1,"10:30",1,false]');
  await f(A, `({ db }) => db.set('diario', '2026-12-21', { text: 'escrito a trancar', pages: 1 })`);
  await vai(A, '#/diario'); await tecla(A, '135790'); await aberto(A);
  ok('o que se guarda ao trancar lê-se depois', await f(A, `async ({ db }) => (await db.get('diario', '2026-12-21')).text === 'escrito a trancar'`));

  // escrever e fechar logo a app
  await A.waitForSelector('.book-text'); await A.click('.book-text'); await A.keyboard.type('Última frase do dia'); await A.waitForTimeout(100);
  const hoje = await A.evaluate(() => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); });
  await A.reload(); await tecla(A, '135790'); await aberto(A);
  ok('escrever e fechar logo não perde o texto', /Última frase do dia/.test((await f(A, `({ db }, k) => db.get('diario', k)`, hoje) || {}).text || ''));

  // ---------- 3. cópias ----------
  const copia = await f(A, `async ({ backup }) => JSON.stringify(await backup())`);
  ok('a cópia de segurança vai cifrada', !copia.includes('SEGREDO') && copia.includes('cofre:'));
  const D = await novo(); // aparelho novo, sem conta
  await D.evaluate(async (t) => { await (await import('./js/copias.js')).repor(JSON.parse(t)); }, copia);
  await vai(D, '#/diario'); await tecla(D, '135790'); await aberto(D);
  ok('a cópia abre noutro aparelho com o código', await f(D, `async ({ db }) => (await db.all('diario')).length >= 161 && (await db.get('saude', 'doc:1')).files[0].blob.size === 300000 && (await db.get('settings', 'rel:priv:intencoes'))[0].t === 'SEGREDO intenção'`));
  // outro aparelho que já tinha o seu código: pede o anterior uma vez
  const E = await novo(); await cria(E, '222222'); await f(E, `({ db }) => db.set('diario', '2025-01-01', { text: 'só do E' })`);
  await E.evaluate(async (t) => { await (await import('./js/copias.js')).repor(JSON.parse(t)); }, copia); await f(E, `({ L }) => L.lockNow()`);
  await vai(E, '#/diario'); await tecla(E, '222222'); await E.waitForFunction(() => /anterior/.test(document.querySelector('#lock-title')?.textContent)); await tecla(E, '000000'); await E.waitForFunction(() => /Não é esse/.test(document.querySelector('.lock-msg').textContent)); await tecla(E, '135790'); await aberto(E); await f(E, `({ L }) => L.lockNow()`);
  await vai(E, '#/diario'); await tecla(E, '222222'); await aberto(E);
  ok('junta textos fechados com um código anterior', await f(E, `async ({ db }) => (await db.get('diario', '2025-01-01')).text === 'só do E' && (await db.get('diario', '2026-12-20')).text.startsWith('SEGREDO')`));

  // ---------- 4. uma semana depois ----------
  const nAntes = () => A.evaluate(async () => (await (await import('./js/cofre-caixa.js')).caixa.tudo('antes')).length);
  const lsAntes = () => A.evaluate(() => { const s = JSON.parse(localStorage.getItem('fp-cofre-passagem')); s.em -= 8 * 864e5; localStorage.setItem('fp-cofre-passagem', JSON.stringify(s)); });
  await passa(A); ok('as cópias de antes ficam uma semana', await nAntes() === 164);
  await f(A, `async ({ db }) => { const v = await db.cru('diario', '2026-12-10'); await db.setVarios('diario', [['2026-12-10', { ...v, d: v.d.slice(0, -8) + 'AAAAAAA=' }]]); }`); // registo estragado
  await lsAntes(); await passa(A);
  ok('um registo estragado volta da cópia', await nAntes() === 164 && await f(A, `async ({ db }) => (await db.get('diario', '2026-12-10')).text.startsWith('SEGREDO')`));
  await passa(A); await lsAntes(); await passa(A);
  ok('depois saem as cópias de antes', await nAntes() === 0 && await porCifrar(A) === 0);
  const velha = await A.evaluate(async () => { const m = await import('./js/copias.js'); const l = await m.listarCopias(); return JSON.stringify(await m.lerCopia(l[0].name)); });
  ok('e as cópias diárias antigas ficam cifradas', !velha.includes('SEGREDO') && velha.includes('cofre:'));

  // ---------- 5. dois aparelhos com a mesma conta ----------
  await entra(A); await f(A, `({ L }) => L.lockNow()`); await vai(A, '#/diario'); await tecla(A, '135790'); await aberto(A); await A.waitForTimeout(1500); await f(A, `({ S }) => S.syncNow()`);
  ok('a conta recebeu os textos, ilegíveis', [...rows.keys()].filter((k) => k.startsWith('diario|')).length >= 161 && !JSON.stringify([...rows.values()]).includes('SEGREDO'));
  const B = await novo(); await f(B, `({ db }) => db.set('diario', '2026-12-20', { text: 'escrito no B' })`); await cria(B, '444444'); await passa(B); await f(B, `({ L }) => L.lockNow()`);
  await entra(B); // recebe com tudo trancado
  ok('primeira ligação trancada: não perde nem junta às cegas', await f(B, `async ({ db, S }) => (await db.chaves('diario')).length >= 161 && S.syncState().error === ''`));
  await vai(B, '#/diario'); const pinB = await f(B, `async ({ db }) => (await db.get('settings', 'diarioPin')).hash`) === await f(A, `async ({ db }) => (await db.get('settings', 'diarioPin')).hash`) ? '135790' : '444444';
  await tecla(B, pinB); await aberto(B); await B.waitForTimeout(1500); await f(B, `({ S }) => S.syncNow()`);
  const junto = await f(B, `async ({ db }) => (await db.get('diario', '2026-12-20')).text`);
  ok('ao abrir, os dois textos do mesmo dia juntam-se', junto.includes('SEGREDO dia 0') && junto.includes('escrito no B'));
  // escreve e tranca antes de enviar: chega na mesma ao outro
  await f(B, `async ({ db, L, S }) => { await db.set('diario', '2026-12-19', { text: 'rápido' }); L.lockNow(); await S.syncNow(); }`);
  await f(A, `({ S }) => S.syncNow()`); ok('texto escrito mesmo antes de trancar chega ao outro aparelho', await f(A, `async ({ db }) => (await db.get('diario', '2026-12-19')).text === 'rápido'`));

  // ---------- 6. esqueci-me do código ----------
  await f(A, `({ L }) => L.lockNow()`); await vai(A, '#/diario'); await A.click('[data-esqueci]'); await A.waitForSelector('.lock-conta'); await A.screenshot({ path: '/tmp/cofre-esqueci.png' });
  await A.fill('.lock-conta input', 'errada'); await A.click('.lock-conta .btn:not(.ghost)'); await A.waitForFunction(() => /errada/.test(document.querySelector('.lock-msg').textContent), null, { timeout: 15000 });
  ok('palavra-passe errada não abre', !(await f(A, `({ L, C }) => L.isUnlocked() || C.temAbertos()`)));
  await A.fill('.lock-conta input', 'palavra-forte-1'); await A.click('.lock-conta .btn:not(.ghost)'); await A.waitForFunction(() => /Código novo/.test(document.querySelector('#lock-title')?.textContent), null, { timeout: 15000 });
  await tecla(A, '777777'); await A.waitForFunction(() => /Confirma/.test(document.querySelector('#lock-title')?.textContent)); await tecla(A, '777777'); await aberto(A);
  ok('escolhe outro código e tem tudo', await f(A, `async ({ db }) => (await db.all('diario')).length >= 161 && (await db.get('saude', 'doc:1')).files[0].blob.size === 300000`));
  await f(A, `({ S }) => S.syncNow()`); await f(B, `({ S }) => S.syncNow()`);
  await vai(B, '#/diario'); await tecla(B, '777777'); await aberto(B);
  ok('o código novo abre também no outro aparelho', await f(B, `async ({ db }) => (await db.all('diario')).length >= 161 && (await db.get('diario', '2026-12-20')).text.includes('escrito no B')`));
  await f(B, `({ L }) => L.lockNow()`); await vai(B, '#/diario'); await tecla(B, pinB); await B.waitForTimeout(900); ok('o código antigo deixa de abrir', !(await f(B, `({ L }) => L.isUnlocked()`)));

  // ---------- 7. separador esquecido com a versão antiga ----------
  ok('a versão antiga já não consegue escrever aqui', await A.evaluate(() => new Promise((r) => { const q = indexedDB.open('fortyplanner', 10); q.onsuccess = () => r(false); q.onerror = () => r(q.error.name === 'VersionError'); })));
  // ---------- 8. o dedo ----------
  const G = await novo(); const cdp = await G.context().newCDPSession(G); await cdp.send('WebAuthn.enable');
  await cdp.send('WebAuthn.addVirtualAuthenticator', { options: { protocol: 'ctap2', transport: 'internal', hasResidentKey: false, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true } });
  await cria(G, '135790'); await f(G, `({ L }) => L.lockNow()`); await vai(G, '#/diario'); await tecla(G, '135790'); await G.click('[data-of=sim]'); await G.waitForSelector('.book-text'); await f(G, `({ db }) => db.set('diario', '2026-12-01', { text: 'com o dedo' })`);
  const leG = () => f(G, `async ({ db }) => (await db.get('diario', '2026-12-01')).text === 'com o dedo'`);
  await f(G, `({ L }) => L.lockNow()`); await vai(G, '#/diario'); await aberto(G); ok('o dedo abre os textos', await leG());
  ok('o código não fica legível', await G.evaluate(() => !Object.values(localStorage).join().includes('135790')));
  // dedo ligado numa versão antiga, ainda sem cofre: pede o código uma vez e depois volta a chegar
  await f(G, `async ({ db, L }) => { const v = await db.get('diario', '2026-12-01'); await db.del('diario', '2026-12-01'); L.lockNow(); for (const c of await db.cofres()) await db.del('settings', 'cofre:' + c.id); await (await import('./js/cofre-caixa.js')).caixa.limpa('kv'); await db.set('diario', '2026-12-01', v); const r = JSON.parse(localStorage.getItem('fp-bio')); delete r.c; localStorage.setItem('fp-bio', JSON.stringify(r)); }`);
  await vai(G, '#/diario'); await G.waitForFunction(() => /só desta vez/.test(document.querySelector('.lock-msg')?.textContent), null, { timeout: 10000 }); await G.screenshot({ path: '/tmp/cofre-dedo.png' });
  await tecla(G, '135790'); await aberto(G); await passa(G); ok('dedo antigo: cifra depois do código', await porCifrar(G) === 0 && await leG());
  await f(G, `({ L }) => L.lockNow()`); await vai(G, '#/diario'); await aberto(G); ok('dedo antigo volta a abrir sozinho', await leG());
  await f(G, `async ({ db, L }) => { L.lockNow(); for (const c of await db.cofres()) await db.del('settings', 'cofre:' + c.id); }`);
  await vai(G, '#/diario'); await aberto(G); ok('se o cofre desaparecer das definições, volta da segunda cópia', await leG());

  // ---------- 9. primeira ligação sem rede, escreve, tranca e só depois há rede ----------
  const H = await novo(); await cria(H, '777777'); await entra(H); await f(H, `({ L }) => L.lockNow()`);
  await f(A, `async ({ db, S }) => { await db.set('diario', '2026-11-30', { text: 'do telemóvel' }); await S.syncNow(); }`);
  await H.evaluate(() => new Promise((r) => { const q = indexedDB.open('fortyplanner-sync'); q.onsuccess = () => { const t = q.result.transaction('kv', 'readwrite'); t.objectStore('kv').put(true, 'firstMerge'); t.objectStore('kv').delete('lastPull'); t.oncomplete = () => { q.result.close(); r(); }; }; }));
  await f(H, `async ({ db, S }) => { await db.set('diario', '2026-11-30', { text: 'do computador' }); await S.syncNow(); }`);
  await vai(H, '#/diario'); await tecla(H, '777777'); await aberto(H); await H.waitForTimeout(1500); 
  // Uma sincronização que já ia a meio não leva o texto novo: repete até os dois aparelhos estarem iguais. Se um texto se perdesse, nunca chegava aqui.
  const ambos = (p) => f(p, `async ({ db, S }) => { await S.syncNow(); const t = (await db.get('diario', '2026-11-30')).text; return t.includes('do telemóvel') && t.includes('do computador'); }`);
  let voltas = 0, juntos = false; while (!juntos && voltas++ < 8) { juntos = await ambos(H) && await ambos(A); if (!juntos) await H.waitForTimeout(500); }
  ok('primeira ligação com tudo trancado: ficam os dois textos, nos dois aparelhos (' + voltas + ')', juntos);
  await b.close();
  console.log(falhas ? falhas + ' ERROS' : 'Tudo certo');
  process.exit(falhas ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
