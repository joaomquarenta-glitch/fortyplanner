const { chromium } = require('/opt/node-tools/node_modules/playwright'); const fs = require('fs');
(async () => { const [,, dir, lista, out] = process.argv; const l = fs.readFileSync(lista, 'utf8').trim().split('\n'); const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--no-proxy-server'] }); const p = await (await b.newContext()).newPage(); p.on('console', (m) => console.log(m.text().slice(0, 300)));
  await p.route('**/img-t/**', (r) => r.fulfill({ path: dir + '/' + decodeURIComponent(r.request().url().split('img-t/')[1]) })); await p.goto('http://localhost:8765/404.html');
  const r = await p.evaluate(async (l) => { const { olha, cabecas } = await import('/js/gal-ve.js'); const { categorias } = await import('/js/gal-arruma.js'); const cb = await cabecas(); const o = {}; let t0;
    // como na app Android: 800 px no lado maior
    const mini = async (id) => { const b = await (await fetch('/img-t/' + id)).blob(); const im = await createImageBitmap(b); const k = Math.min(1, 800 / Math.max(im.width, im.height)); const c = new OffscreenCanvas(im.width * k, im.height * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); return c.convertToBlob({ type: 'image/jpeg', quality: .85 }); };
    const z = await olha(l.map((id) => ({ id })), { aqui: () => true, comDados: true, mini, modelo: () => {}, guarda: async (vs) => { t0 ||= performance.now(); vs.forEach(([f, v]) => { o[f.id] = [v && [...v], categorias({ v }, null, cb)]; }); } });
    return { z, o, ms: (performance.now() - t0) / l.length }; }, l);
  console.log(r.z, 'ms por foto', r.ms); fs.writeFileSync(out, JSON.stringify(r.o)); await b.close(); })();
