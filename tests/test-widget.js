// Widget do ecrã do telemóvel: o resumo que sai (só o que pode sair), cifrado, enviado quando muda, e o botão que o põe no ecrã.
const { chromium } = require('playwright'); const { createDecipheriv, createHash } = require('crypto');
const user = { id: '11111111-2222-3333-4444-555555555555', email: 'teste@exemplo.pt' }; let linha = null, envios = 0, apagou = '', falhas = 0;
const ok = (n, c, x) => { console.log((c ? '✓ ' : '✗ ERRO ') + n, c ? '' : JSON.stringify(x)); if (!c) falhas++; };
const espera = async (f, ms = 15000) => { const t = Date.now(); for (;;) { const v = await f(); if (v || Date.now() - t > ms) return v; await new Promise((k) => setTimeout(k, 100)); } };
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const ctx = await b.newContext({ timezoneId: 'Europe/Lisbon', viewport: { width: 400, height: 860 }, userAgent: 'Mozilla/5.0 (Linux; Android 16) AppleWebKit/537.36 Chrome/140.0.0.0 Mobile Safari/537.36' });
  await ctx.route(/^https:/, (r) => r.fulfill({ contentType: 'application/json', body: '[]' }));
  await ctx.route('https://wciykayydkunczegjenz.supabase.co/**', (r) => {
    const q = r.request(), u = new URL(q.url()), json = (o, s = 200) => r.fulfill({ status: s, contentType: 'application/json', body: JSON.stringify(o) });
    if (u.pathname === '/auth/v1/token') return json({ access_token: 'tok', refresh_token: 'ref', expires_in: 3600, user });
    if (u.pathname === '/rest/v1/planner_widget') { if (q.method() === 'POST') { linha = q.postDataJSON(); envios++; } else if (q.method() === 'DELETE') { apagou = u.searchParams.get('codigo'); linha = null; } return r.fulfill({ status: 201 }); }
    return json([]);
  });
  const p = await ctx.newPage(); p.on('pageerror', (e) => ok('sem erros na página', false, e.message));
  await p.goto('http://localhost:8765/'); await p.waitForSelector('.in-hero');
  // ---------- sem conta ----------
  await p.evaluate(async () => (await import('./js/widget.js')).openWidget()); ok('sem sincronização explica o que falta', /sincronização/.test(await p.textContent('.wd-txt')) && await p.$('[data-wd="sync"]')); await p.click('[data-wd="fecha"]');
  // ---------- os dados ----------
  const hoje = await p.evaluate(async () => {
    const { db } = await import('./js/db.js'); const pad = (n) => String(n).padStart(2, '0'), k = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }; const d1 = new Date(); d1.setDate(d1.getDate() + 1);
    const q = document.createElement('canvas'); q.width = 300; q.height = 600; const g = q.getContext('2d'); g.fillStyle = '#f00'; g.fillRect(0, 0, 300, 300); g.fillStyle = '#00f'; g.fillRect(0, 300, 300, 300);
    await db.set('settings', 'evento:a', { id: 'a', title: 'Reunião com a equipa', date: k(0), start: '23:10', end: '23:50', color: '#34c38f', repeat: 'none' });
    await db.set('settings', 'evento:b', { id: 'b', title: 'Ginásio', date: k(-7), start: '07:00', repeat: 'daily', color: '#3d8bff' });
    await db.set('settings', 'top3:' + k(0), [{ t: 'Já está', done: true }, { t: 'Enviar proposta', done: false }]);
    await db.set('trabalho', 't1', { id: 't1', title: 'Fechar contas', plan: k(-2), status: 'todo', priority: 'Baixa' }); await db.set('trabalho', 't2', { id: 't2', title: 'Urgente', plan: k(0), status: 'doing', priority: 'Alta' }); await db.set('trabalho', 't3', { id: 't3', title: 'Feita', plan: k(0), status: 'done', priority: 'Alta' });
    await db.set('familia', 'm', { id: 'm', name: 'Mãe', bDay: d1.getDate(), bMonth: d1.getMonth() + 1, bYear: 1960, photo: q.toDataURL('image/jpeg'), px: 50, py: 0, phone: '912345678', notes: 'nota-privada' });
    await db.set('familia', 'z', { id: 'z', name: 'Sem data' });
    await db.set('saude', 'consulta:1', { type: 'consulta', title: 'SEGREDO-SAUDE', date: k(0), time: '23:30' }); await db.set('diario', k(0), 'SEGREDO-DIARIO');
    return k(0);
  });
  await p.evaluate(async () => { await (await import('./js/sync.js')).signIn('teste@exemplo.pt', 'palavra-forte-1'); }); await p.waitForTimeout(7000); ok('sem o widget pedido, nada é enviado', envios === 0, envios);
  // ---------- pôr no ecrã ----------
  await p.evaluate(() => { window.idas = []; document.addEventListener('click', (e) => { const a = e.target.closest('a[href^="intent:"]'); if (a) { e.preventDefault(); window.idas.push(a.href); } }); });
  await p.click('#tab-more'); await p.click('#settings-mobile .widget-btn'); await p.waitForSelector('#wd-por'); ok('a janela cabe', await p.evaluate(() => document.documentElement.scrollWidth <= 400 && document.querySelector('.wd-dialog').scrollWidth <= document.querySelector('.wd-dialog').clientWidth)); if (process.env.VER) await p.screenshot({ path: '/tmp/wd-janela.png' });
  await p.click('#wd-por'); const lig = (await p.evaluate(() => window.idas))[0] || ''; const m = lig.match(/^intent:\/\/ligar\?t=([\w-]{43})&k=([\w-]{43})#Intent;scheme=fortywidget;package=pt\.fortyplanner\.fotografias;S\.browser_fallback_url=http.*forty-fotografias\.apk;end$/); ok('o botão abre a app com o código e a chave; sem ela, vem o ficheiro', !!m, lig); if (!m) process.exit(1);
  ok('versão nova por instalar: diz o que fazer', await espera(() => p.evaluate(() => /Atualizar/.test(document.querySelector('.wd-txt').textContent) && !!document.querySelector('#wd-por'))));
  // ---------- o que saiu ----------
  const abre = () => { const d = Buffer.from(linha.dados, 'base64'), z = createDecipheriv('aes-256-gcm', Buffer.from(m[2], 'base64url'), d.subarray(0, 12)); z.setAuthTag(d.subarray(-16)); return JSON.parse(Buffer.concat([z.update(d.subarray(12, -16)), z.final()]).toString()); };
  ok('na conta fica só o resumo do código, e nada legível', linha.codigo === createHash('sha256').update(m[1]).digest('hex') && !JSON.stringify(linha).includes(m[1]) && !JSON.stringify(linha).includes(m[2]) && !linha.dados.includes('Ginásio') && Object.keys(linha).sort().join() === 'codigo,dados', Object.keys(linha));
  let r = abre(); const d = r.dias[hoje]; ok('eventos por horas', JSON.stringify(d.e) === JSON.stringify([['07:00', '', 'Ginásio', '#3d8bff'], ['23:10', '23:50', 'Reunião com a equipa', '#34c38f']]), d.e); ok('o Top 3, que saiu da app, não segue', !('t' in d) && !JSON.stringify(r).includes('Enviar proposta'), d.t);
  ok('tarefas por fazer, a mais importante primeiro', r.tarefas.map((t) => t[1]).join() === 'Urgente,Fechar contas', r.tarefas); ok('aniversário com fotografia', r.anos.length === 1 && r.anos[0].n === 'Mãe' && r.anos[0].a === 1960 && r.anos[0].f?.length > 500, r.anos.map((a) => ({ ...a, f: a.f?.length })));
  const cor = await p.evaluate(async (f) => { const i = await createImageBitmap(await (await fetch('data:image/jpeg;base64,' + f)).blob()); const c = new OffscreenCanvas(1, 1).getContext('2d'); c.drawImage(i, 0, 0, 1, 1); return [i.width, i.height, ...c.getImageData(0, 0, 1, 1).data]; }, r.anos[0].f); ok('fotografia quadrada, no enquadramento da Família', cor[0] === 224 && cor[1] === 224 && cor[2] > 200 && cor[4] < 60, cor);
  const tudo = JSON.stringify(r); ok('nada do Diário, da Saúde, nem telefones ou notas', !/SEGREDO|912345678|nota-privada/.test(tudo)); ok('45 dias para a frente', Object.keys(r.dias).length === 45, Object.keys(r.dias).length);
  // ---------- mantém-se em dia ----------
  await p.click('[data-wd="fecha"]'); const n = envios; await p.evaluate(async (k) => { const { db } = await import('./js/db.js'); await db.set('trabalho', 't2', { ...(await db.get('trabalho', 't2')), status: 'done', doneDate: k }); }, hoje); ok('uma mudança segue sozinha', await espera(() => envios > n)); r = abre(); ok('e o feito sai do widget', r.tarefas.map((t) => t[1]).join() === 'Fechar contas', r.tarefas);
  const n2 = envios; await p.evaluate(async () => { const { db } = await import('./js/db.js'); await db.set('settings', 'evento:a', await db.get('settings', 'evento:a')); }); await p.waitForTimeout(3000); ok('sem nada de novo, não envia', envios === n2, envios - n2);
  await p.evaluate(async () => (await import('./js/aspeto.js')).applyAspeto({ estilo: 'nuvens', modo: 'escuro' })); ok('segue o tema escolhido', await espera(() => envios > n2) && (r = abre()).cores.nuvens === true && r.cores.noite === 1 && r.cores.claro.texto === '#f1ecfb', r.cores);
  // Contraste do texto sobre o fundo, em todos os estilos: 4,5 para 1.
  const mal = await p.evaluate(async () => { const { coresDoTema } = await import('./js/widget.js'), { ESTILOS, PALETAS } = await import('./js/aspeto.js'); const lum = (h) => { const c = [1, 3, 5].map((i) => { const v = parseInt(h.slice(i, i + 2), 16) / 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; }, ct = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); }; const out = []; for (const [e] of ESTILOS) for (const modo of ['claro', 'escuro']) { const c = coresDoTema({ estilo: e, modo, paleta: null }).claro; for (const f of c.fundo) for (const t of ['texto', 'suave']) if (ct(c[t], f) < 4.5) out.push([e, modo, t, f, ct(c[t], f)]); } return out; }); ok('texto legível em todos os estilos', !mal.length, mal);
  // ---------- ligação direta e desligar ----------
  await p.goto('http://localhost:8765/?atalho=widget#/inicio'); await p.waitForSelector('#wd-por'); ok('a ligação direta abre a janela, com o mesmo código', (await p.getAttribute('#wd-por', 'href')) === lig);
  await p.click('[data-wd="desliga"]'); ok('desligar apaga o resumo da conta', await espera(() => linha === null) && apagou === 'eq.' + createHash('sha256').update(m[1]).digest('hex'), apagou);
  const n3 = envios; await p.evaluate(async () => { const { db } = await import('./js/db.js'); await db.set('trabalho', 't9', { id: 't9', title: 'Nova', plan: '2026-01-01', status: 'todo' }); }); await p.waitForTimeout(3000); ok('desligado, não volta a enviar', envios === n3, envios - n3);
  await b.close(); console.log(falhas ? `${falhas} FALHAS` : 'Tudo certo'); if (falhas) process.exit(1);
})().catch((e) => { console.error(e); process.exit(1); });
