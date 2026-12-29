// O relógio do ecrã (js/ritmo.js): no Android as animações em canvas seguem o ecrã e não os 60 da página; e o cartão do telemóvel mostra os valores verdadeiros.
const { chromium } = require('/opt/node-tools/node_modules/playwright');
let mau = 0; const ok = (t, v, x = '') => { console.log((v ? '✓ ' : '✗ FALHOU ') + t + (v ? '' : ' ' + JSON.stringify(x))); if (!v) mau = 1; };
const UA = 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Mobile Safari/537.36';
(async () => {
  const b = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
  const novo = async (antes) => { const c = await b.newContext({ viewport: { width: 412, height: 915 }, userAgent: UA, isMobile: true, hasTouch: true, locale: 'pt-PT' }); await c.route(/^https:/, (r) => r.abort()); if (antes) await c.addInitScript(antes); const p = await c.newPage(), errs = []; p.setDefaultTimeout(15000); p.on('pageerror', (e) => errs.push(e.message)); return { c, p, errs }; };
  const bate = (p) => p.evaluate(async () => { const { pede, larga } = await import('./js/ritmo.js'); let morto = false; larga(pede(() => { morto = true; })); const l = await new Promise((r) => { const a = []; const f = (t) => { a.push(t); if (a.length < 30) pede(f); else r(a); }; pede(f); setTimeout(() => r(a), 6000); }); await new Promise((r) => setTimeout(r, 100)); return { n: l.length, sobe: l.every((x, i) => !i || x >= l[i - 1]), perto: Math.abs(l.at(-1) - performance.now()) < 3000, morto }; });
  // o desenho mexe-se mesmo no ecrã
  // (fotografia da página recortada: a do elemento espera que ele pare quieto, e numa máquina sem placa gráfica isso pode não chegar)
  const mexe = async (p, s) => { const e = p.locator(s).first(); await e.evaluate((x) => x.scrollIntoView({ block: 'nearest' })); const q = await e.boundingBox(), y = Math.max(0, q.y), clip = { x: Math.max(0, q.x), y, width: Math.min(412, q.width), height: Math.min(915 - y, q.height) }, f = () => p.screenshot({ clip, timeout: 40000 }), a = await f(); for (let i = 0; i < 4; i++) { await p.waitForTimeout(400); if (!a.equals(await f())) return true; } return false; };

  { const { c, p, errs } = await novo(() => Object.defineProperty(navigator, 'userAgentData', { value: { platform: 'Android', mobile: true, brands: [], getHighEntropyValues: async () => ({ model: 'CPH2913' }) } }));
    await p.goto('http://localhost:8765/#/oppo/ecra'); await p.waitForSelector('.op-vivo dt'); const r = await bate(p); ok('o relógio bate, por ordem e à hora da página', r.n === 30 && r.sobe && r.perto, r); ok('um pedido largado não corre', !r.morto);
    const t = await p.textContent('.op-vivo'); ok('o cartão mostra os valores verdadeiros', /2772 × 1272/.test(t) && /12 GB/.test(t) && /7150 mAh/.test(t) && /Dimensity 9600 Pro/.test(t), t); ok('sem valores arredondados pelo navegador', !/ou mais|dedos/.test(t), t);
    ok('reconhece o telemóvel pelo ecrã, se o modelo não vier', await p.evaluate(async () => { const { eMeu } = await import('./js/op-ecra.js'); return eMeu('', 2773, 1273) && !eMeu('', 2400, 1080) && !eMeu('SM-S938B', 2772, 1272); }));
    await p.waitForFunction(() => /^\d+$/.test(document.querySelector('[data-l=hz]').textContent)); ok('três pistas a andar', await p.evaluate(() => [...document.querySelectorAll('.op-pistas i')].every((i) => i.getAnimations().length === 1)));
    await p.click('.op [data-tab=som]'); await p.click('[data-m=exemplo]'); await p.waitForTimeout(800); ok('o desenho do som mexe-se', await mexe(p, '.op-vis')); await p.click('[data-m=toca]');
    await p.click('.voz-btn', { force: true }).catch(() => {}); await p.waitForSelector('.voz-canvas', { state: 'visible' }); await p.waitForTimeout(600); ok('o globo da Angel mexe-se', await mexe(p, '.voz-canvas')); ok('sem erros', !errs.length, errs); await c.close(); }

  { const { c, p, errs } = await novo(); await p.goto('http://localhost:8765/#/relaxar'); await p.click('[data-tab="meditar"]'); await p.click('[data-meditar]'); await p.click('.rx-caras[data-g=antes] [data-v="2"]'); await p.click('[data-go]');
    const ha = await p.waitForSelector('.rx-cv', { timeout: 8000 }).then(() => true, () => false); ok('o Relaxar abre', ha); if (ha) ok('o Relaxar mexe-se', await mexe(p, '.rx-cv')); ok('Relaxar sem erros', !errs.length, errs); await c.close(); }

  { const { c, p, errs } = await novo(); await p.goto('http://localhost:8765/#/saude/corpo'); const ha = await p.waitForSelector('.keypad, .cp-palco.pronto', { timeout: 30000 }).then(() => true, () => false);
    if (ha && await p.locator('.keypad').count()) for (let v = 0; v < 2; v++) { for (const k of '123456') await p.click(`[data-k="${k}"]`); await p.waitForTimeout(400); }
    const pronto = await p.waitForSelector('.cp-palco.pronto', { timeout: 40000 }).then(() => true, () => false); ok('o corpo em 3D abre', pronto); if (pronto) { await p.waitForTimeout(3200); ok('o corpo em 3D mexe-se', await mexe(p, '.cp-palco')); } ok('corpo sem erros', !errs.length, errs); await c.close(); }

  { const { c, p } = await novo(); await p.goto('http://localhost:8765/#/trabalho'); const r = await p.evaluate(async () => { const { pede } = await import('./js/ritmo.js'); let d = 0, g = 0, fim = false; const f = () => { d++; const t = performance.now(); while (performance.now() - t < 60); if (!fim) pede(f); }, v = () => { g++; if (!fim) requestAnimationFrame(v); }; requestAnimationFrame(v); pede(f); await new Promise((o) => setTimeout(o, 4000)); fim = true; return { d, g }; }); ok('com um desenho pesado, a página continua a ter vez', r.d > 5 && r.g >= r.d * .7, r); await c.close(); }

  // Se o trabalhador não existir, ou nunca responder, a página continua ao ritmo dela.
  for (const [n, f] of [['sem trabalhador', () => { window.Worker = function () { throw new Error('não'); }; }], ['trabalhador calado', () => { window.Worker = class { postMessage() {} terminate() {} }; }]]) { const { c, p } = await novo(f); await p.goto('http://localhost:8765/#/trabalho'); const r = await bate(p); ok(`${n}: as animações continuam`, r.n === 30, r); await c.close(); }
  await b.close(); process.exit(mau);
})().catch((e) => { console.error(e); process.exit(1); });
