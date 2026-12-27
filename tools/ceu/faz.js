// Desenha as nuvens de img/ceu-*.webp: primeiro a luz e a forma (nuvens.html, em WebGL), depois as cores de cada hora (cores.py).
// Correr: node tools/ceu/faz.js   (precisa do playwright e de python3 com numpy e pillow; demora cerca de um minuto)
const { chromium } = require('playwright'); const fs = require('fs'), os = require('os'), path = require('path'); const { execFileSync } = require('child_process');
const MOLDES = [
  ['frente', 3000, 1134, { seed: 0.71, scale: 0.7, topo: 0.8, var: 1.8 }], ['fundo', 3000, 1134, { seed: 0.37, scale: 1, topo: 0.6, var: 2.2 }],
  ['solta1', 1400, 900, { seed: 0.41, scale: 0.8, topo: 0, var: 0, solta: 3.2 }], ['solta2', 1400, 760, { seed: 0.83, scale: 0.9, topo: 0, var: 0, solta: 3.2 }], ['solta3', 1400, 700, { seed: 0.17, scale: 1, topo: 0, var: 0, solta: 3.2 }]
];
(async () => {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'ceu-')), b = await chromium.launch({ args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage();
  await p.goto('file://' + path.join(__dirname, 'nuvens.html'));
  for (const [nome, w, h, o] of MOLDES) fs.writeFileSync(path.join(pasta, nome + '.png'), Buffer.from((await p.evaluate(([W, H, x]) => faz(W, H, x), [w, h, o])).split(',')[1], 'base64'));
  await b.close();
  console.log(execFileSync('python3', [path.join(__dirname, 'cores.py'), pasta, path.join(__dirname, '../../img')], { encoding: 'utf8' }));
})();
