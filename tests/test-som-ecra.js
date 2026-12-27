// Relaxar › Sons: o som escolhido em ecrã inteiro. Abre só se se quiser, mostra o vídeo grande, e ao sair o som continua.
const { chromium } = require('/opt/node-tools/node_modules/playwright');
let mal = 0; const ok = (n, v) => { console.log((v ? '✓ ' : '✗ FALHOU ') + n); if (!v) mal++; };
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
  for (const [nome, vp, corte, op] of [['telemóvel', { width: 412, height: 915 }, 't', { isMobile: true, hasTouch: true }], ['computador', { width: 1440, height: 900 }, 'l', {}]]) {
    const c = await b.newContext({ viewport: vp, serviceWorkers: 'block', locale: 'pt-PT', ...op }), erros = [];
    await c.route(/^https:/, (r) => r.abort());
    const p = await c.newPage(); p.on('pageerror', (e) => { if (!/waiting/.test(e.message)) erros.push(e.message); });
    await p.addInitScript(() => { sessionStorage.setItem('fp-rx-tab', 'sons'); localStorage.setItem('fp-abertura', new Date().toDateString()); });
    await p.goto('http://localhost:8765/#/relaxar'); await p.waitForSelector('.rx-som');
    const toca = () => p.evaluate(async () => (await import('./js/sons.js')).aTocar().map(([x]) => x).join());
    const inteiro = () => p.evaluate(() => !!document.fullscreenElement);
    ok(nome + ': sem som escolhido não há botão de ecrã inteiro', await p.locator('.rx-som-x:visible').count() === 0);
    await p.click('[data-tsom=mar]'); await p.waitForSelector('[data-ecra=mar]:visible'); await p.waitForTimeout(500);
    ok(nome + ': escolher um som não tapa o ecrã', await p.locator('.rx-ecra').count() === 0 && await toca() === 'mar');
    ok(nome + ': o botão e a marca do som não se tocam', await p.evaluate(() => { const s = document.querySelector('[data-som=mar]'), a = s.querySelector('.rx-som-x').getBoundingClientRect(), e = s.querySelector('.rx-som-eq').getBoundingClientRect(); return a.right + 4 <= e.left && a.height >= 40; }));
    await p.screenshot({ path: `/tmp/som-${corte}-1.png` }); await p.click('[data-ecra=mar]'); await p.waitForSelector('.rx-ecra video.ve');
    ok(nome + ': abre o vídeo grande, a encher o ecrã', await p.evaluate(([w, h, k]) => { const v = document.querySelector('.rx-ecra video'), r = v.getBoundingClientRect(); return v.src.endsWith(`som-mar-${k}.mp4`) && !v.paused && r.width >= w && r.height >= h && r.top <= 0; }, [vp.width, vp.height, corte]));
    ok(nome + ': fica mesmo em ecrã inteiro', await inteiro());
    await p.waitForTimeout(1200); await p.screenshot({ path: `/tmp/som-${corte}-2.png` }); // o que está por trás já parou
    ok(nome + ': só mexe o vídeo da frente', await p.evaluate(() => [...document.querySelectorAll('#main video')].every((v) => v.paused)));
    await p.waitForSelector('.rx-ecra.so', { timeout: 7000 }); ok(nome + ': os botões apagam-se sozinhos', true);
    if (op.hasTouch) await p.touchscreen.tap(200, 300); else await p.mouse.move(200, 300);
    ok(nome + ': um toque volta a mostrá-los', await p.locator('.rx-ecra.so').count() === 0);
    await p.click('[data-toca]'); ok(nome + ': dá para parar o som', await toca() === ''); await p.click('[data-toca]'); ok(nome + ': e para voltar a tocar', await toca() === 'mar');
    await p.click('.rx-ecra .rx-x'); await p.waitForSelector('.rx-ecra', { state: 'detached' });
    ok(nome + ': ao sair, o som continua e o ecrã fica livre', await toca() === 'mar' && !await inteiro() && await p.evaluate(() => !document.body.classList.contains('rx-on') && location.hash === '#/relaxar'));
    await p.click('[data-ecra=mar]'); await p.waitForSelector('.rx-ecra'); await p.waitForFunction(() => document.fullscreenElement); await p.waitForTimeout(200); await p.evaluate(() => document.exitFullscreen()); await p.waitForSelector('.rx-ecra', { state: 'detached' });
    ok(nome + ': voltar atrás no telemóvel sai do ecrã inteiro, com o som a tocar', await toca() === 'mar' && await p.evaluate(() => location.hash === '#/relaxar'));
    await p.evaluate(() => { document.documentElement.requestFullscreen = () => Promise.reject(new Error('não há')); });
    await p.click('[data-ecra=mar]'); await p.waitForSelector('.rx-ecra'); await p.waitForTimeout(200); await p.goBack(); await p.waitForSelector('.rx-ecra', { state: 'detached' });
    ok(nome + ': sem ecrã inteiro no aparelho, voltar atrás fecha só o vídeo', await toca() === 'mar' && await p.evaluate(() => location.hash === '#/relaxar'));
    await p.evaluate(() => { location.hash = '#/trabalho'; }); await p.waitForTimeout(600); ok(nome + ': noutra secção o som continua', await toca() === 'mar');
    ok(nome + ': sem erros ' + erros.join(' | '), !erros.length); await c.close();
  }
  const c = await b.newContext({ viewport: { width: 412, height: 915 }, serviceWorkers: 'block', reducedMotion: 'reduce' }); await c.route(/^https:/, (r) => r.abort()); const p = await c.newPage();
  await p.addInitScript(() => sessionStorage.setItem('fp-rx-tab', 'sons')); await p.goto('http://localhost:8765/#/relaxar'); await p.click('[data-tsom=chuva]'); await p.click('[data-ecra=chuva]'); await p.waitForSelector('.rx-ecra img.ve');
  ok('com «reduzir movimento» fica a fotografia', await p.locator('.rx-ecra video').count() === 0);
  await b.close(); const fs = require('fs'), { SONS } = { SONS: [...fs.readFileSync('js/sons.js', 'utf8').matchAll(/^ {2}\[?.*\['chuva', 'Chuva'\].*$/gm)][0][0].match(/\['(\w+)'/g).map((x) => x.slice(2, -1)) };
  ok('todos os sons têm a imagem grande, ao alto e ao largo', SONS.length === 11 && SONS.every((s) => ['t', 'l'].every((k) => fs.existsSync(`img/real/som-${s}-${k}.webp`) && (['tacas', 'trovoada'].includes(s) || fs.existsSync(`img/real/som-${s}-${k}.mp4`)))));
  process.exit(mal ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
