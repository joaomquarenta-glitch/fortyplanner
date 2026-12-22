// O reconhecimento verdadeiro (ve/), com três fotografias livres do scikit-image: um gato, um café e uma astronauta (NASA).
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] }); let mal = 0; const ok = (n, c, x) => { console.log((c ? 'OK   ' : 'FALHA ') + n, c ? '' : JSON.stringify(x)); if (!c) mal++; };
  const p = await (await b.newContext()).newPage(); await p.goto('http://localhost:8765/tests/ve/gato.jpg');
  const r = await p.evaluate(async () => {
    const { olha, cabecas } = await import('/js/gal-ve.js'), { categorias } = await import('/js/gal-arruma.js'), cb = await cabecas(), o = {}, partes = [];
    const ceu = new OffscreenCanvas(600, 400), x = ceu.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 400); g.addColorStop(0, '#345'); g.addColorStop(1, '#fa5'); x.fillStyle = g; x.fillRect(0, 0, 600, 400);
    const mini = async (id) => (id === 'ceu' ? ceu.convertToBlob({ type: 'image/jpeg' }) : id === 'estragada' ? new Blob(['x']) : (await fetch('/tests/ve/' + id + '.jpg')).blob());
    const corre = () => olha(['gato', 'cafe', 'pessoa', 'ceu', 'estragada'].map((id) => ({ id })), { aqui: () => true, mini, modelo: (n) => partes.push(n), guarda: async (vs) => vs.forEach(([f, v]) => { o[f.id] = v ? categorias({ v }, null, cb) : null; o.n = v ? v.length : o.n; }) });
    const fim = await corre(); return { fim, o, partes: partes.length, guardados: (await (await caches.open('fortyplanner-ve-1')).keys()).length };
  });
  ok('vê todas', r.fim === 'feito' && r.o.n === 512, r); ok('gato é um animal', r.o.gato?.includes('animais'), r.o); ok('café é comida, sem animais', r.o.cafe?.includes('comida') && !r.o.cafe.includes('animais'), r.o); ok('pessoa é um retrato, sem animais', r.o.pessoa?.includes('retratos') && !r.o.pessoa.includes('animais'), r.o);
  ok('um céu não é um animal', r.o.ceu && !r.o.ceu.includes('animais'), r.o); ok('uma fotografia estragada não para as outras', r.o.estragada === null, r.o); ok('o modelo fica guardado', r.guardados === 2, r.guardados);
  const RAIZ = path.join(__dirname, '..'); ok('nenhum ficheiro passa o limite do GitHub', ['modelo-1.bin', 'modelo-2.bin'].every((f) => fs.statSync(path.join(RAIZ, 've', f)).size < 5e7));
  await b.close(); process.exit(mal ? 1 : 0);
})().catch((e) => { console.log('FALHA', e.message); process.exit(1); });
