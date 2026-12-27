// Topo do Início: Lisboa com o tempo que faz e à hora que é, e o texto lê-se em todas as fotografias.
const { chromium } = require('playwright');
const falhas = []; const ok = (n, v, x) => { console.log(v ? 'ok ' : 'FALHOU', n, v ? '' : JSON.stringify(x ?? '')); if (!v) falhas.push(n); };
const NUVENS = JSON.stringify({ estilo: 'nuvens', modo: 'claro', paleta: null, letra: null, cantos: null });
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const abre = async ({ w = 1440, code = null, hora = '13:00', antes = {} } = {}) => {
    const c = await b.newContext({ viewport: { width: w, height: 900 }, locale: 'pt-PT', timezoneId: 'Europe/Lisbon' }); await c.route(/^https:/, (r) => r.abort());
    if (code !== null) await c.route('**/api.open-meteo.com/**', (r) => r.fulfill({ json: { current: { temperature_2m: 14, weather_code: code }, daily: { temperature_2m_max: [16], temperature_2m_min: [9] } } }));
    const p = await c.newPage(); p.on('pageerror', (e) => ok('sem erros na página', false, e.message)); p.on('dialog', (d) => d.accept());
    await p.clock.setFixedTime(new Date(`2026-12-21T${hora}:00Z`));
    await p.addInitScript((l) => Object.entries(l).forEach(([k, v]) => localStorage.setItem(k, v)), { 'fp-aspeto': NUVENS, ...antes });
    await p.goto('http://localhost:8765/#/inicio'); await p.waitForSelector('.in-head .in-name'); return p;
  };
  // Pior contraste do texto, com a cor que ele tem: tira-se o texto e lê-se o que fica por trás de cada palavra.
  // O pé do relógio fica de propósito dentro das nuvens: mede-se a parte de cima, a que diz as horas.
  const contraste = async (p, sel, fora) => {
    const rs = await p.evaluate(([s, f]) => { const o = [], w = document.createTreeWalker(document.querySelector(s), 4); while (w.nextNode()) { const n = w.currentNode, e = n.parentElement; if (!n.nodeValue.trim() || e.closest(f)) continue; const r = document.createRange(); r.selectNodeContents(n); const q = r.getBoundingClientRect(); if (q.width < 2 || q.top < 60 || q.bottom > innerHeight) continue; o.push({ t: n.nodeValue.trim().slice(0, 20), c: getComputedStyle(e).color, g: parseFloat(getComputedStyle(e).fontSize) >= 24, x: q.x, y: q.y, w: q.width, h: q.height * (e.id === 'in-time' ? .5 : 1) }); } return o; }, [sel, fora]);
    await p.addStyleTag({ content: `${sel} *{color:transparent!important;-webkit-text-fill-color:transparent!important;text-shadow:none!important;transition:none!important}${sel} svg:not(.pz-chuva){opacity:0!important}` }); await p.waitForTimeout(150);
    const img = (await p.screenshot()).toString('base64');
    return p.evaluate(async ([i, l]) => {
      const m = new Image(); m.src = 'data:image/png;base64,' + i; await m.decode(); const c = document.createElement('canvas'); c.width = m.width; c.height = m.height; const x = c.getContext('2d'); x.drawImage(m, 0, 0);
      const L = (r, g, z) => [r, g, z].map((v) => (v /= 255, v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((s, v, k) => s + v * [0.2126, 0.7152, 0.0722][k], 0);
      return { n: l.length, brancas: l.every((r) => r.c === 'rgb(255, 255, 255)' || r.t === 'Novo evento'), mal: l.map((r) => { const d = x.getImageData(r.x, r.y, r.w, r.h).data, v = []; for (let k = 0; k < d.length; k += 16) v.push(L(d[k], d[k + 1], d[k + 2])); v.sort((a, z) => a - z); const f = L(...r.c.match(/[\d.]+/g).slice(0, 3).map(Number)), k = [.03, .97].map((n) => v[Math.floor(v.length * n)]).map((n) => (Math.max(f, n) + .05) / (Math.min(f, n) + .05)); return [r.t, +Math.min(...k).toFixed(2), r.g ? 3 : 4.5]; }).filter(([, k, min]) => k < min) };
    }, [img, rs]);
  };

  const ceus = [[0, '13:00', 'lisboa-limpo'], [2, '13:00', 'lisboa-sol'], [3, '13:00', 'lisboa-nublado'], [45, '13:00', 'lisboa-nevoeiro'], [61, '13:00', 'lisboa-nublado'], [0, '08:00', 'lisboa-manha'], [0, '17:00', 'lisboa-poente'], [3, '17:00', 'lisboa-nublado'], [61, '22:00', 'lisboa-noite'], [0, '22:00', 'lisboa-noite']];
  const tempo = async ([code, hora, nome]) => {
    const p = await abre({ code, hora }); await p.waitForSelector(`#in-cena .re[data-re="${nome}"] img.on`, { timeout: 8000 }).catch(() => {});
    const v = await p.evaluate(() => ({ n: document.querySelector('#in-cena .re').dataset.re, chuva: !!document.querySelector('#in-cena .pz-chuva'), carregou: document.querySelector('#in-cena img').naturalWidth > 0, larga: document.documentElement.scrollWidth > innerWidth, fila: document.querySelectorAll('.in-head .nv-fila a').length, lua: !!document.querySelector('.in-wx path.sun') }));
    ok(`tempo ${code} às ${hora}: ${nome}`, v.n === nome && v.chuva === (code === 61) && v.carregou && !v.larga && v.fila === 12 && v.lua === (hora === '22:00' && code === 0), v);
    await p.waitForTimeout(2600); const c = await contraste(p, '.in-head', 'svg, .nv-fila, .btn:not(.ghost)');
    ok(`lê-se (${code}, ${hora})`, c.n >= 6 && c.brancas && !c.mal.length, c); await p.context().close();
  };
  const semTempo = async () => {
    const p = await abre(); ok('sem se saber o tempo, a cidade na mesma', await p.getAttribute('#in-cena .re', 'data-re') === 'lisboa'); await p.context().close();
    const q = await abre({ antes: { 'fp-pais': '0' } }); ok('desligada em Personalizar: o céu do tema e a fila por cima', await q.locator('#in-cena').count() === 0 && await q.evaluate(() => !!document.querySelector('.nv-fila + .in-head'))); await q.context().close();
    const t = await abre({ w: 412, code: 45 }); await t.waitForSelector('.in-head .nv-fila a'); await t.waitForSelector('#in-cena[data-ceu=nevoeiro] img.on'); await t.waitForTimeout(2600);
    ok('telemóvel: cabe na largura', await t.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    const c = await contraste(t, '.in-head', 'svg, .nv-fila, .btn:not(.ghost)'); ok('telemóvel: lê-se com nevoeiro', c.n >= 5 && !c.mal.length, c); await t.context().close();
  };
  try { for (let i = 0; i < ceus.length; i += 3) await Promise.all(ceus.slice(i, i + 3).map(tempo)); await semTempo(); } catch (e) { ok('o teste chegou ao fim', false, e.message); }
  await b.close(); console.log(falhas.length ? 'FALHAS: ' + falhas.join('; ') : 'tudo certo'); if (falhas.length) process.exit(1);
})();
