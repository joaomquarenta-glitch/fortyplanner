// O meu OPPO: ficha, sala de cinema (melhorador, legendas, comparar, cópia), som, câmara a fingir e testes do ecrã. Sem internet.
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--autoplay-policy=no-user-gesture-required'] });
  const errs = []; let mal = 0; const ok = (n, c, x) => { console.log((c ? 'OK   ' : 'FALHA ') + n, c ? '' : JSON.stringify(x)); if (!c) mal++; };
  const ctx = await b.newContext({ viewport: { width: 412, height: 915 }, isMobile: true, hasTouch: true, acceptDownloads: true }), p = await ctx.newPage(); p.setDefaultTimeout(20000); p.on('pageerror', (e) => errs.push(e.message));
  const fora = []; await ctx.route(/^https?:\/\/(?!localhost)/, (r) => { fora.push(r.request().url()); return r.abort(); });
  await p.addInitScript(() => { delete Element.prototype.requestFullscreen; });
  const aba = async (t, s) => { await p.click(`.op [data-tab=${t}]`); await p.waitForSelector(s); };
  const video = { name: 'Praia.mp4', mimeType: 'video/mp4', buffer: fs.readFileSync(path.join(__dirname, '../img/real/algarve-m.mp4')) };

  // ---------- ficha ----------
  await p.goto('http://localhost:8765/#/oppo'); await p.waitForSelector('.op-caps');
  const f = await p.evaluate(async () => { const D = await import('./js/oppo-dados.js'), v = [...new Set(D.CAPS.map((c) => c.v))], falta = []; for (const n of v) for (const s of ['.mp4', '-t.mp4', '-c.mp4', '-m.mp4', '.webp', '-t.webp', '-c.webp', '-m.webp', '-p.webp']) if (!(await fetch(`img/real/${n}${s}`, { method: 'HEAD' })).ok) falta.push(n + s); return { caps: D.CAPS.length, cartoes: document.querySelectorAll('.op-cap').length, falta, fontes: D.CAPS.every((c) => c.src.length && c.src.every((k) => D.FONTES[k])), sem: D.CAPS.filter((c) => !document.querySelector(`#op-${c.id} [data-re]`)).map((c) => c.id), lado: document.documentElement.scrollWidth - innerWidth }; });
  ok('cada capítulo tem cartão, vídeo e fonte', f.caps === f.cartoes && f.fontes && !f.sem.length, f); ok('os ficheiros dos vídeos estão todos cá', !f.falta.length, f.falta); ok('nada sai pelo lado', f.lado <= 0, f.lado);
  await p.click('[data-lente="4"]'); ok('a lente de 140 mm mostra um quadrado pequeno', await p.evaluate(() => { const q = document.querySelector('.op-q[data-on]'); return q.dataset.q === '4' && Math.abs(q.offsetWidth / q.parentElement.clientWidth - 13 / 140) < .02; }));
  ok('nenhum pedido ao YouTube antes do toque', !fora.some((u) => /youtube/.test(u)), fora); await p.click('[data-yt]'); await p.waitForSelector('.op-filme iframe'); ok('o filme da OPPO só vem depois do toque', (await p.getAttribute('.op-filme iframe', 'src')).startsWith('https://www.youtube-nocookie.com/embed/'));

  // ---------- cinema ----------
  await aba('cinema', '[data-c=abrir]'); ok('a morada acompanha a parte aberta', await p.evaluate(() => location.hash === '#/oppo/cinema'));
  const leg = Buffer.from('1\r\n00:00:00,000 --> 00:01:00,000\r\n<i>Ol\xe1</i>, Jo\xe3o.\r\n\r\n2\r\n00:02:00,000 --> 00:02:02,000\r\nFim\r\n', 'latin1');
  await p.setInputFiles('.op-abre input[type=file]', [video, { name: 'Praia.srt', mimeType: 'application/x-subrip', buffer: leg }]); await p.waitForSelector('.op-sala'); await p.evaluate(() => document.querySelector('.op-sala').op.pronto);
  await p.waitForFunction(() => document.querySelector('.op-leg').textContent); const e1 = await p.evaluate(() => document.querySelector('.op-sala').op.estado());
  ok('o vídeo passa pela placa gráfica', ['gl', 'gpu', 'hdr'].includes(e1.motor) && !e1.hdrFonte, e1); ok('legendas antigas com acentos certos e sem etiquetas', await p.textContent('.op-leg') === 'Olá, João.' && e1.legendas === 2, await p.textContent('.op-leg'));
  await p.evaluate(() => document.querySelector('.op-sala').op.video.pause());
  const cor = await p.evaluate(() => { const o = document.querySelector('.op-sala').op, c = o.tela(), k = document.createElement('canvas'); k.width = 64; k.height = 36; const x = k.getContext('2d'); x.drawImage(c, 0, 0, 64, 36); const a = x.getImageData(0, 0, 64, 36).data; x.drawImage(o.video, 0, 0, 64, 36); const z = x.getImageData(0, 0, 64, 36).data; let d = 0, s = 0; for (let i = 0; i < a.length; i++) if (i % 4 !== 3) { d += Math.abs(a[i] - z[i]); s += a[i]; } return { dif: d / (64 * 36 * 3), media: s / (64 * 36 * 3) }; });
  ok('a imagem sai melhorada, sem se desfigurar', cor.dif > 1 && cor.dif < 45 && cor.media > 30, cor);
  await p.keyboard.press('c'); ok('comparar divide o ecrã ao meio', await p.evaluate(() => { const o = document.querySelector('.op-sala').op.estado(); return Math.abs(o.div - .5) < .02 && !document.querySelector('.op-corte').hidden; }));
  await p.click('[data-s=imagem]'); await p.click('[data-af=vivo]'); ok('a escolha de imagem fica guardada', await p.evaluate(() => JSON.parse(localStorage.getItem('fp-op-imagem')).id === 'vivo')); await p.keyboard.press('Escape');
  await p.click('[data-s=resto]'); const desce = p.waitForEvent('download', { timeout: 60000 }); await p.click('[data-s=grava]'); await p.waitForFunction(() => document.querySelector('.op-sala').op.estado().grava); await p.waitForTimeout(2500); await p.evaluate(() => document.querySelector('.op-sala').op.gravaCopia());
  const d = await desce, tam = fs.statSync(await d.path()).size; ok('guarda uma cópia melhorada', /^Praia melhorado\.(mp4|webm)$/.test(d.suggestedFilename()) && tam > 20000, [d.suggestedFilename(), tam]);
  await p.goBack(); await p.waitForSelector('.op-sala', { state: 'detached' }); ok('o botão de voltar fecha a sala e fica na secção', await p.evaluate(() => location.hash === '#/oppo/cinema' && !document.body.classList.contains('op-on')));

  // ---------- som ----------
  await aba('som', '[data-m=exemplo]');
  const s = await p.evaluate(async () => {
    const A = await import('./js/op-audio.js'), { demonstracao } = await import('./js/op-som.js'), src = await demonstracao(44100), r = {};
    for (const [k, a] of Object.entries(A.AFINACOES)) { const c = new OfflineAudioContext(2, 44100 * 5, 44100), m = A.criaMesa(c), n = c.createBufferSource(); n.buffer = src; n.connect(m.entrada); m.poe(a, true); n.start(); const o = await c.startRendering(); let pico = 0, soma = 0, nan = 0; for (let q = 0; q < 2; q++) for (const x of o.getChannelData(q)) { if (!Number.isFinite(x)) nan++; pico = Math.max(pico, Math.abs(x)); soma += x * x; } r[k] = { pico: +pico.toFixed(3), rms: +Math.sqrt(soma / o.length / 2).toFixed(4), nan }; }
    // Modo noite: um sussurro e um estrondo ficam mais perto um do outro.
    const razao = async (a) => { const nivel = []; for (const v of [.02, .9]) { const c = new OfflineAudioContext(2, 88200, 44100), m = A.criaMesa(c), o = c.createOscillator(), g = c.createGain(); g.gain.value = v; o.frequency.value = 700; o.connect(g).connect(m.entrada); m.poe(a, true); o.start(); const x = (await c.startRendering()).getChannelData(0).subarray(44100); nivel.push(Math.sqrt(x.reduce((t, y) => t + y * y, 0) / x.length)); } return nivel[1] / nivel[0]; };
    return { r, orig: await razao(A.AFINACOES.original), noite: await razao(A.AFINACOES.noite) };
  });
  ok('nenhuma afinação estraga nem satura o som', Object.values(s.r).every((x) => !x.nan && x.pico <= 1.12 && x.rms > .01), s.r); ok('o modo noite aproxima sussurros e estrondos', s.noite < s.orig * .6, [s.orig, s.noite]);
  await p.click('[data-m=exemplo]'); await p.waitForFunction(() => { const o = document.querySelector('.op-corpo').op; return !o.audio.paused && o.audio.currentTime > .3; }); ok('o exemplo toca e a página não se atualiza a meio', await p.evaluate(() => document.querySelector('#main').dataset.ocupado === '1'));
  await p.waitForFunction(() => Math.max(...document.querySelector('.op-corpo').op.alturas()) > .1); ok('o desenho mexe com a música', true); await p.click('[data-af=noite]'); ok('a afinação fica guardada', await p.evaluate(() => JSON.parse(localStorage.getItem('fp-op-som')).id === 'noite'));

  // ---------- câmara ----------
  await aba('camara', '[data-m=video]'); await p.click('[data-m=edita]'); const ed = await p.waitForSelector('dialog.ed[open]', { timeout: 10000 }).then(() => true, () => false); if (ed) { await p.click('.ed [data-f=fechar]'); await p.waitForSelector('dialog.ed', { state: 'detached', timeout: 5000 }).catch(() => {}); }
  ok('o editor de fotografias abre e fecha a partir da Câmara', ed && await p.evaluate(() => !document.querySelector('dialog.ed')));
  const sol = await p.evaluate(async () => { const { horas } = await import('./js/op-sol.js'), u = (x) => x.getUTCHours() * 60 + x.getUTCMinutes(), h = horas(new Date(2026, 11, 28), 38.72, -9.14); return [u(h.nasce), u(h.poe)]; });
  ok('nascer e pôr do sol de Lisboa certos (07:54 e 17:23)', Math.abs(sol[0] - 474) <= 3 && Math.abs(sol[1] - 1043) <= 3, sol); ok('a música parou ao mudar de parte', await p.evaluate(() => !document.querySelector('#main').dataset.ocupado));
  await p.click('[data-m=video]'); await p.waitForFunction(() => document.querySelector('.op-cam video')?.videoWidth > 0); await p.click('[data-k=ajudas]'); for (const a of ['foco', 'zebra', 'falsa']) await p.click(`[data-aj=${a}]`); await p.click('[data-mg="2.39"]');
  ok('as ajudas aparecem por cima da imagem', await p.evaluate(() => { const c = document.querySelector('.op-gl'); return document.querySelector('.op-cam').op.estado().gl && !c.hidden && c.width > 100 && !document.querySelector('.op-marg').hidden; })); await p.click('[data-k=ajudas]');
  const dv = p.waitForEvent('download', { timeout: 30000 }); await p.click('[data-k=dispara]'); await p.waitForTimeout(1800); await p.click('[data-k=dispara]'); const gv = await dv; ok('grava um vídeo', /^OPPO .*\.(mp4|webm)$/.test(gv.suggestedFilename()) && fs.statSync(await gv.path()).size > 5000, gv.suggestedFilename());
  await p.click('[data-k=sai]'); await p.waitForSelector('.op-cam', { state: 'detached' });

  // ---------- ecrã ----------
  await aba('ecra', '.op-vivo dt'); await p.waitForFunction(() => /^\d+$/.test(document.querySelector('[data-l=hz]').textContent)); const h = await p.evaluate(async () => { const E = await import('./js/op-ecra.js'); return [E.degrau(E.taxa([8.3, 8.4, 8.3, 16.6, 8.2])), E.degrau(E.taxa([11.1, 11.1, 11.2])), E.degrau(E.taxa([6.9, 6.9]))]; }); ok('lê bem 120, 90 e 144 Hz', h.join() === '120,90,144', h);
  await p.click('[data-m=cores]'); for (let i = 0; i < 8; i++) { await p.waitForTimeout(80); await p.mouse.click(200, 500); } await p.waitForSelector('.op-cores', { state: 'detached' }); ok('as cores puras passam todas e fecham', true);
  for (const t of ['ficha', 'cinema', 'som', 'camara', 'ecra']) { await p.click(`.op [data-tab=${t}]`); await p.waitForTimeout(250); const l = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (l > 0) ok('cabe no telemóvel: ' + t, false, l); }
  await p.goto('http://localhost:8765/#/oppo/som'); await p.waitForSelector('.op-toc'); ok('uma ligação abre logo a parte certa', true); await p.evaluate(() => { location.hash = '#/relaxar'; }); await p.waitForFunction(() => !document.querySelector('.op')); await p.waitForTimeout(300);
  ok('sem erros na página', !errs.length, errs); await b.close(); console.log(mal ? `${mal} falhas` : 'Tudo certo'); process.exit(mal ? 1 : 0);
})().catch((e) => { console.error('FALHA', e.message); process.exit(1); });
