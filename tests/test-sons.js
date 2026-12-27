// Sons do Relaxar: as gravações existem, ouvem-se, repetem sem corte, não se confundem e tocam sem internet.
const { chromium } = require('/opt/node-tools/node_modules/playwright');
const NATUREZA = ['chuva', 'trovoada', 'mar', 'vento', 'lareira', 'passaros', 'grilos'];
let mal = 0; const ok = (n, bem, x = '') => { if (!bem) mal = 1; console.log(bem ? '✓' : '✗ FALHOU', n, x); };
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
  const ctx = await b.newContext({ viewport: { width: 412, height: 900 }, hasTouch: true, isMobile: true });
  const p = await ctx.newPage();
  // Escuta o que sai para as colunas.
  await p.addInitScript(() => {
    const liga = AudioNode.prototype.connect;
    AudioNode.prototype.connect = function (d, ...x) {
      if (d instanceof AudioDestinationNode) { const a = this.context.createAnalyser(); a.fftSize = 32768; liga.call(this, a); window.__escuta = a; }
      return liga.call(this, d, ...x);
    };
    window.__nivel = () => { if (!window.__escuta) return 0; const v = new Float32Array(32768); window.__escuta.getFloatTimeDomainData(v); return Math.sqrt(v.reduce((s, y) => s + y * y, 0) / v.length); };
  });
  await p.goto('http://localhost:8765/#/relaxar'); await p.waitForSelector('[data-tab="sons"]');

  // Energia por oitava (dB em relação ao total) e diferença no ponto onde o som repete.
  const med = {};
  for (const id of NATUREZA) {
    med[id] = await p.evaluate(async (id) => {
      const r = await fetch(`sons/${id}.mp3`); if (!r.ok) return null;
      const c = new OfflineAudioContext(1, 1, 44100); const buf = await c.decodeAudioData(await r.arrayBuffer());
      const M = 0.25, d = buf.getChannelData(0), i = Math.round(M * 44100), n = Math.round(buf.duration - 2 * M) * 44100;
      let dif = 0, aqui = 0, tudo = 0; for (let k = -2000; k < 2000; k++) { dif += (d[i + k] - d[i + n + k]) ** 2 / 4000; aqui += d[i + k] ** 2 / 4000; }
      for (const v of d) tudo += v * v / d.length;
      const bandas = await Promise.all([90, 180, 350, 700, 1400, 2800, 5600].map(async (f) => {
        const o = new OfflineAudioContext(1, 44100 * 30, 44100); const s = o.createBufferSource(); s.buffer = buf; s.loop = true; let x = s;
        for (let k = 0; k < 2; k++) { const q = o.createBiquadFilter(); q.type = 'bandpass'; q.frequency.value = f; q.Q.value = 1.4; x.connect(q); x = q; }
        x.connect(o.destination); s.start(); const y = (await o.startRendering()).getChannelData(0); let e = 0; for (const v of y) e += v * v; return e;
      }));
      const soma = bandas.reduce((a, v) => a + v, 0);
      return { s: buf.duration, corte: Math.sqrt(dif / Math.max(aqui, tudo)), db: bandas.map((v) => Math.max(-40, 10 * Math.log10(v / soma + 1e-9))) };
    }, id);
    ok(`${id}: existe e dura pelo menos 40 s`, med[id] && med[id].s > 40, med[id] && med[id].s.toFixed(1) + ' s');
    // O MP3 sozinho dá até 0,5 (perde detalhe do chiado); pontas que não encaixam dão mais de 1.
    if (med[id]) ok(`${id}: repete sem corte`, med[id].corte < 0.6, med[id].corte.toFixed(2));
  }
  const dist = (x, y) => Math.sqrt(x.db.reduce((s, v, i) => s + (v - y.db[i]) ** 2, 0) / x.db.length);
  const quatro = ['chuva', 'mar', 'vento', 'lareira'];
  quatro.forEach((x, i) => quatro.slice(i + 1).forEach((y) => { const d = med[x] && med[y] ? dist(med[x], med[y]) : 0; ok(`${x} e ${y} não se confundem`, d > 6, d.toFixed(1) + ' dB'); }));

  // Tocar pelos botões, ligar e desligar.
  await p.click('[data-tab="sons"]');
  const ids = await p.$$eval('[data-tsom]', (l) => l.map((x) => x.dataset.tsom));
  ok('todas as gravações têm botão', NATUREZA.every((x) => ids.includes(x)), ids.join(' '));
  const ouve = () => p.waitForFunction(() => window.__nivel() > 0.003, null, { timeout: 12000 }).then(() => true, () => false);
  const cala = () => p.waitForFunction(() => window.__nivel() < 0.0005, null, { timeout: 12000 }).then(() => true, () => false);
  for (const id of NATUREZA) {
    await p.click(`[data-tsom="${id}"]`); const o = await ouve(); await p.click(`[data-tsom="${id}"]`); const c = await cala();
    ok(`${id}: ouve-se ao tocar e cala-se ao desligar`, o && c, `${o} ${c}`);
  }
  await p.evaluate(async () => { const s = await import('./js/sons.js'); s.tocar('mar'); s.parar('mar'); }); await p.waitForTimeout(2500);
  ok('desligar antes de o som chegar não o deixa a tocar', await p.evaluate(() => window.__nivel()) < 0.0005);

  // Guardados no aparelho: abre a secção outra vez já com o sw.js a mandar, e corta a rede.
  await p.waitForFunction(() => navigator.serviceWorker.controller, null, { timeout: 30000 }).catch(() => {});
  await p.reload(); await p.waitForSelector('[data-tab="sons"]');
  const g = await p.waitForFunction(async (n) => (await (await caches.open('fortyplanner-sons-1')).keys()).length === n, NATUREZA.length, { timeout: 30000, polling: 500 }).then(() => true, () => false);
  ok('abrir a secção guarda as gravações no aparelho', g);
  await ctx.setOffline(true); await p.reload(); await p.click('[data-tab="sons"]'); await p.click('[data-tsom="chuva"]');
  ok('sem internet, a chuva toca', await ouve()); await p.click('[data-tsom="chuva"]'); await cala();
  await p.evaluate(() => caches.delete('fortyplanner-sons-1')); await p.click('[data-tsom="mar"]'); await p.waitForTimeout(1500);
  ok('som por guardar e sem internet: avisa e o botão desliga-se', await p.getAttribute('[data-tsom="mar"]', 'aria-pressed') === 'false' && /internet/.test(await p.textContent('#rx-toast')));
  await b.close(); process.exit(mal);
})().catch((e) => { console.log('✗ FALHOU', e); process.exit(1); });
