// «Estado da app»: diz o que está bem, avisa uma vez do que falha, guarda os erros. E a Angel no computador não tapa nada.
const { chromium } = require('/opt/node-tools/node_modules/playwright');
let mal = 0; const ok = (t, c, x = '') => { console.log((c ? 'ok   ' : 'FALHOU ') + t, x); if (!c) mal++; };
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  for (const [w, h] of [[360, 800], [412, 915], [900, 800], [1440, 900]]) {
    const c = await b.newContext({ viewport: { width: w, height: h } }); await c.route(/^https:/, (r) => r.fulfill({ contentType: 'application/json', body: '{}' }));
    const p = await c.newPage(); await p.goto('http://localhost:8765/'); await p.waitForSelector('.voz-btn'); const T = w + ': ';
    const abre = async () => { if (w > 860) { await p.click('#tp-tudo'); await p.click('#settings-side .estado-btn'); } else { await p.click('#tab-more'); await p.click('#settings-mobile .estado-btn'); } await p.waitForSelector('.est-dialog[open]'); };
    const linha = (id) => p.$eval(`.est-dialog [data-est=${id}]`, (e) => e.dataset.e + ' ' + e.innerText.replace(/\s+/g, ' '));
    await p.evaluate(async () => { await (await import('./js/copias.js')).copiaAutomatica(true); });
    await abre();
    ok(T + 'tudo bem: desligado não conta como falha', /tudo a funcionar/.test(await p.innerText('.est-sum')) && /^off/.test(await linha('sync')) && /^ok/.test(await linha('copias')), await linha('copias'));
    const m = await p.evaluate(() => { const d = document.querySelector('.est-dialog'), r = d.getBoundingClientRect(); const bt = [...d.querySelectorAll('.est-l .btn')].map((x) => ({ right: x.getBoundingClientRect().right, height: x.offsetHeight })); return { fora: d.scrollWidth - d.clientWidth, dentro: r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight, dir: new Set(bt.map((x) => Math.round(x.right))).size, baixos: bt.filter((x) => x.height < 40).length }; });
    ok(T + 'janela cabe e os botões estão alinhados', m.fora <= 0 && m.dentro && m.dir === 1 && !m.baixos, JSON.stringify(m));
    await p.click('.est-dialog [data-a=fecha]');
    // uma falha: ponto vermelho, barra uma vez por dia, e tudo volta ao normal quando passa
    const v = () => p.evaluate(async () => { await (await import('./js/estado.js')).vigia(); return [!!document.querySelector('.est-barra'), document.querySelector('#tab-more').classList.contains('est-mal')]; });
    await p.evaluate(() => localStorage.setItem('fp-copia-estado', JSON.stringify({ em: Date.now() - 3 * 864e5, erro: 'sem espaço' })));
    ok(T + 'falha nova avisa', (await v()).join() === 'true,true', await p.innerText('.est-barra'));
    const bar = await p.evaluate(() => { const r = document.querySelector('.est-barra').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth; }); ok(T + 'a barra cabe', bar);
    await p.click('.est-barra .btn'); await p.waitForSelector('.est-dialog[open]');
    ok(T + 'diz o que falhou', /^mal .*sem espaço/.test(await linha('copias')) && /uma coisa a falhar/.test(await p.innerText('.est-sum')), await linha('copias'));
    // o texto lê-se em todos os temas: o fundo é opaco, para a fotografia de trás não o apagar
    const c1 = await p.evaluate(() => { const root = document.documentElement, era = root.dataset.theme, n = (c) => { const x = document.createElement('canvas').getContext('2d'); x.fillStyle = c; x.fillRect(0, 0, 1, 1); return [...x.getImageData(0, 0, 1, 1).data]; }, lum = (c) => { const [r, g, b] = c.map((v) => { v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; };
      const mau = []; for (const t of ['vidro-claro', 'vidro-escuro', 'atelier-claro', 'atelier-escuro', 'nexus', 'brasa', 'prata-claro', 'prata-escuro', 'nuvens-claro', 'nuvens-escuro']) { root.dataset.theme = t; const f = n(getComputedStyle(document.querySelector('.est-dialog')).backgroundColor); for (const s of ['h2', '.est-sum', '.est-l b', '.est-l small', '.est-v']) { const e = document.querySelector('.est-dialog ' + s); e.style.transition = 'none'; const a = lum(n(getComputedStyle(e).color)), b = lum(f), r = (Math.max(a, b) + .05) / (Math.min(a, b) + .05); if (f[3] !== 255 || r < 4.5) mau.push(t + ' ' + s + ' ' + r.toFixed(1)); } } root.dataset.theme = era; return mau; });
    ok(T + 'texto legível nos 10 temas', !c1.length, c1.join(' | '));
    await p.click('.est-dialog [data-a=fecha]'); ok(T + 'não repete no mesmo dia', (await v()).join() === 'false,true');
    await p.evaluate(() => localStorage.setItem('fp-copia-estado', JSON.stringify({ em: Date.now() }))); ok(T + 'passa e o ponto sai', (await v()).join() === 'false,false');
    // erros
    await p.evaluate(() => { localStorage.removeItem('fp-erros'); setTimeout(() => { throw new Error('avaria <b>de teste</b>'); }); Promise.reject(new TypeError('Failed to fetch')); }); await p.waitForTimeout(100); await abre();
    ok(T + 'guarda o erro, sem o interpretar, e não a falta de rede', /aparelho: 1$/.test(await p.innerText('.est-er summary')) && await p.$eval('.est-er li b', (e) => e.textContent) === 'avaria <b>de teste</b>');
    await p.click('.est-er summary'); await p.click('[data-a=limpa]'); await p.waitForSelector('.est-er', { state: 'detached' }); ok(T + 'limpar', true); await p.click('.est-dialog [data-a=fecha]');
    if (w > 860) {
      const o = await p.evaluate(() => { const r = (s) => document.querySelector(s).getBoundingClientRect(); const a = r('.voz-btn'), t = r('#tp-tudo'), s = r('#topo'); return { livre: a.left - t.right, meio: Math.abs((a.top + a.bottom) / 2 - (s.top + s.bottom) / 2), dentro: a.bottom <= s.bottom && a.right <= innerWidth }; });
      ok(T + 'Angel na barra de cima, sem tocar em «Tudo»', o.livre >= 4 && o.meio <= 1 && o.dentro, JSON.stringify(o));
      await p.click('.voz-btn'); await p.waitForSelector('dialog.voz[open]'); ok(T + 'e abre', true);
    }
    await c.close();
  }
  await b.close(); if (mal) process.exit(1);
})().catch((e) => { console.error(e); process.exit(1); });
