// Abertura pelas nuvens (uma vez por dia), entrar pela fotografia, céu pela hora e gráficos grandes. Dados inventados.
const { chromium } = require('playwright');
let mal = 0; const ok = (n, c, x = '') => { if (!c) mal = 1; console.log(c ? '✓' : '✗ FALHOU', n, x); };
const U = 'http://localhost:8765/', ASP = JSON.stringify({ estilo: 'nuvens', modo: 'claro', paleta: 'girassol', letra: null, cantos: null });
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] }), erros = [];
  const nova = async (o = {}) => { const c = await b.newContext({ viewport: { width: 412, height: 915 }, isMobile: true, hasTouch: true, timezoneId: 'Europe/Lisbon', ...o }); await c.route(/^https:/, (r) => r.abort()); const p = await c.newPage(); p.on('pageerror', (e) => erros.push(e.message)); await p.addInitScript((a) => { localStorage.setItem('fp-aspeto', a); window.ab = 0; new MutationObserver(() => { if (document.querySelector('.ab')) window.ab = 1; }).observe(document, { childList: true, subtree: true }); }, ASP); return p; };
  const abriu = (p) => p.evaluate(() => window.ab);

  const p = await nova(); await p.goto(U); await p.waitForSelector('#in-time'); ok('num aparelho novo não há abertura', !await abriu(p));
  await p.goto(U + '?1#/musica'); await p.waitForTimeout(400); ok('a abrir noutra secção também não', !await abriu(p));
  await p.goto(U); ok('no Início, a abertura aparece', !!await abriu(p));
  ok('e deixa tocar no que está por baixo', await p.evaluate(() => { const a = document.querySelector('.ab'); return !a || getComputedStyle(a).pointerEvents === 'none'; }));
  await p.waitForFunction(() => !document.querySelector('.ab'), null, { timeout: 9000 }); ok('e desaparece sozinha', true);
  await p.reload(); await p.waitForSelector('#in-time'); ok('só uma vez por dia', !await abriu(p));
  await p.evaluate(() => localStorage.setItem('fp-abertura', 'ontem')); await p.emulateMedia({ reducedMotion: 'reduce' }); await p.reload(); await p.waitForSelector('#in-time'); ok('nunca com «reduzir movimento»', !await abriu(p));
  await p.emulateMedia({ reducedMotion: 'no-preference' });

  // entrar pela fotografia
  await p.evaluate(() => { localStorage.setItem('fp-abertura', new Date().toDateString()); }); await p.reload(); await p.waitForSelector('.nv-foto[href="#/viagens"]'); await p.waitForTimeout(1500);
  await p.evaluate(() => { const s = document.startViewTransition.bind(document); window.vts = 0; document.startViewTransition = (f) => { window.vts++; return s(f); }; });
  await p.locator('.nv-foto[href="#/viagens"]').click(); await p.waitForFunction(() => location.hash === '#/viagens' && /Viagens/.test(document.querySelector('#main h1')?.textContent) && !document.documentElement.dataset.vt, null, { timeout: 8000 }).catch(() => {});
  const v = await p.evaluate(() => [window.vts, location.hash, document.documentElement.dataset.vt || '', document.querySelectorAll('[style*="view-transition-name"]').length]); ok('a fotografia cresce até à secção e não deixa restos', v.join() === '1,#/viagens,,0', v.join());
  await p.goBack(); await p.waitForFunction(() => document.querySelector('#in-time'), null, { timeout: 5000 }); ok('voltar atrás funciona', true);

  // o céu acompanha a hora
  for (const [h, nome] of [['08:00', 'madrugada'], ['13:00', 'dia'], ['17:10', 'poente'], ['23:00', 'noite']]) { const q = await nova(); await q.clock.setFixedTime(new Date(`2026-12-20T${h}:00Z`)); await q.goto(U); await q.waitForSelector('#in-time'); const x = await q.evaluate(() => document.documentElement.dataset.hora); ok('céu às ' + h, x === nome, x); await q.context().close(); }

  // o topo com um nome comprido e o tempo mais comprido: nada passa por baixo dos botões
  for (const w of [412, 360]) {
    const q = await nova({ viewport: { width: w, height: 915 } }); await q.route('**/api.open-meteo.com/**', (r) => r.fulfill({ json: { current: { temperature_2m: 12, weather_code: 2 }, daily: { temperature_2m_max: [17], temperature_2m_min: [11] } } }));
    await q.goto(U); await q.waitForSelector('#in-time'); await q.evaluate(async () => { const { db } = await import('/js/db.js'); await db.set('settings', 'nome', 'João Quarenta'); }); await q.reload(); await q.waitForSelector('#in-weather small'); await q.waitForSelector('.ola-n'); await q.waitForTimeout(1200);
    const r = await q.evaluate(() => { const c = (s) => document.querySelector(s).getBoundingClientRect(), t = c('#in-weather small'), b = c('.in-btns'), n = c('.ola-n'), h = c('.com-cena h1'), x = document.querySelector('.ola-n'), g = document.createRange(); g.selectNodeContents(x); const l = g.getBoundingClientRect(); return { tempo: Math.round(b.left - t.right), nome: [Math.round(l.left), Math.round(innerWidth - l.right)], linhas: Math.round(h.height / parseFloat(getComputedStyle(document.querySelector('.com-cena h1')).fontSize)), txt: document.querySelector('#in-weather').innerText.replace(/\s+/g, ' ') }; });
    ok(`${w} px: o tempo não toca nos botões e o nome cabe numa linha`, r.tempo >= 8 && r.nome.every((v) => v >= 12) && r.linhas <= 2 && /11°\/17°/.test(r.txt) && /Parcialmente nublado/.test(r.txt), JSON.stringify(r)); await q.screenshot({ path: `/tmp/topo-${w}.png` }); await q.context().close();
  }

  // a segunda fila no telemóvel: enche o espaço entre os cartões e «O meu dia», sem repetir secções; no computador não existe
  for (const w of [412, 360, 1440]) {
    const q = await nova({ viewport: { width: w, height: 915 } }); await q.goto(U); await q.waitForSelector(w > 860 ? '.nv-foto' : '.nv-mais .nv-foto'); await q.waitForTimeout(600);
    if (w > 860) { ok('no computador fica uma fila só', await q.locator('.nv-fila').count() === 1); await q.setViewportSize({ width: 412, height: 915 }); await q.waitForSelector('.nv-mais .nv-foto'); ok('e a segunda aparece se a janela estreitar', true); await q.context().close(); continue; }
    const r = await q.evaluate(() => { const c = (x) => x.getBoundingClientRect(), [a, m] = document.querySelectorAll('.nv-fila'), h = (n) => [...n.querySelectorAll('a')].map((x) => x.getAttribute('href')), barra = [...document.querySelectorAll('#tabbar a')].map((x) => x.getAttribute('href')), f = m.querySelector('a'), g = a.querySelector('a');
      return { ve: !!m.offsetHeight, entre: c(f).top - c(g).bottom, baixo: c(document.querySelector('.in-hero')).top - c(f).bottom, igual: Math.abs(c(f).width - c(g).width) + Math.abs(c(f).height - c(g).height), n: h(m).length, rep: h(m).filter((x) => h(a).includes(x) || barra.includes(x)), diario: h(m).includes('#/diario'), corta: [...m.querySelectorAll('small, b')].filter((x) => x.scrollWidth > x.clientWidth).map((x) => x.textContent), larg: document.documentElement.scrollWidth <= innerWidth }; });
    ok(`${w} px: segunda fila igual à primeira, sem espaço vazio nem repetições`, r.ve && r.entre >= 8 && r.entre <= 20 && r.baixo >= 16 && r.baixo <= 40 && r.igual < 1 && r.n >= 6 && !r.rep.length && !r.diario && !r.corta.length && r.larg, JSON.stringify(r));
    await q.context().close();
  }

  // gráficos
  await p.evaluate(async () => { const { db } = await import('/js/db.js'), y = new Date().getFullYear(); for (let m = 1; m <= 12; m++) { await db.set('dinheiro', 'mov:e' + m, { id: 'e' + m, kind: 'despesa', amount: 100 * m, cat: 'casa', date: `${y}-${String(m).padStart(2, '0')}-01` }); await db.set('dinheiro', 'mov:r' + m, { id: 'r' + m, kind: 'receita', amount: 1500, cat: 'ordenado', date: `${y}-${String(m).padStart(2, '0')}-01` }); } });
  await p.goto(U + '?2#/dinheiro'); await p.waitForSelector('forty-grafico .gx-l', { state: 'attached' }); ok('a linha do mês', await p.evaluate(() => !/NaN|Infinity/.test(document.querySelector('forty-grafico').innerHTML)));
  await p.locator('forty-grafico').focus(); await p.keyboard.press('ArrowRight'); const mes = await p.evaluate(() => 100 * (new Date().getMonth() + 1)); const d1 = await p.locator('.gx-dica').innerText(); ok('as setas mostram o valor do dia', new RegExp('^1 de ').test(d1) && d1.replace(/\s/g, '').includes(mes + '€'), d1);
  await p.locator('[data-tab=ano]').click(); await p.waitForSelector('forty-grafico .gx-b'); ok('doze meses, entrou e saiu', await p.locator('.gx-b').count() === 24);
  const g = p.locator('forty-grafico'); await g.scrollIntoViewIfNeeded(); const x = await g.boundingBox(); await p.mouse.move(x.x + x.width - 24, x.y + 100); const d2 = (await p.locator('.gx-dica').innerText()).replace(/\s/g, ''); ok('tocar num mês mostra os dois valores', /dezembro/.test(d2) && /1500€entrou/.test(d2) && /1200€saiu/.test(d2), d2);
  ok('a dica fica dentro do gráfico', await p.evaluate(() => { const a = document.querySelector('.gx-dica').getBoundingClientRect(), c = document.querySelector('forty-grafico').getBoundingClientRect(); return a.left >= c.left && a.right <= c.right && a.top >= c.top && a.bottom <= c.bottom; }));
  await p.evaluate(() => localStorage.setItem('fp-din-hide', '1')); await p.reload(); await p.waitForSelector('forty-grafico .gx-t'); ok('com os valores escondidos, o gráfico também os esconde', await p.evaluate(() => [...document.querySelectorAll('forty-grafico text.din-v')].every((t) => getComputedStyle(t).opacity === '0') && document.querySelectorAll('forty-grafico text.din-v').length > 2));
  ok('sem erros', !erros.length, erros.join(' | ')); await b.close(); process.exit(mal);
})().catch((e) => { console.log('✗ FALHOU', e.message); process.exit(1); });
