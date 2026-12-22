// Corre todos os testes e diz se é seguro publicar.
//   node tests/ci/correr.js [--base <commit>] [--parte 1/3] [--so test-a.js,test-b.js]
// Um teste que falha volta a correr sozinho, até 2 vezes. Com --base, o que continuar a falhar corre também
// na versão antiga da app: se já lá falhava, fica avisado mas não bloqueia a publicação.
const { spawn, spawnSync, execFileSync } = require('child_process');
const fs = require('fs'); const os = require('os'); const path = require('path'); const http = require('http');
const RAIZ = path.resolve(__dirname, '../..');
const arg = (n) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : ''; };
const PORTA = 8765, LIMITE = 170000, AO_MESMO_TEMPO = +process.env.FP_PARALELO || Math.max(2, os.cpus().length);
const SOZINHOS = ['test-upd.js', 'test-fluidez.js']; // um muda o sw.js, o outro mede a fluidez
const TIPOS = { html: 'text/html', js: 'text/javascript', mjs: 'text/javascript', wasm: 'application/wasm', css: 'text/css', json: 'application/json', webmanifest: 'application/manifest+json', svg: 'image/svg+xml', png: 'image/png', webp: 'image/webp', jpg: 'image/jpeg' };

// Os testes correm numa cópia: o test-upd.js muda o sw.js da pasta onde está.
function copia(ref) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fp-app-'));
  if (ref) {
    const tar = dir + '.tar';
    execFileSync('git', ['-C', RAIZ, 'archive', '--format=tar', '-o', tar, ref]); execFileSync('tar', ['-xf', tar, '-C', dir]); fs.rmSync(tar);
  } else fs.cpSync(RAIZ, dir, { recursive: true, filter: (f) => !['.git', 'node_modules'].includes(path.basename(f)) });
  return dir;
}
function serve(dir) {
  const s = http.createServer((q, r) => {
    let f = path.normalize(path.join(dir, decodeURIComponent(new URL(q.url, 'http://x').pathname)));
    if (!f.startsWith(dir)) { r.writeHead(403).end(); return; }
    if (f.endsWith(path.sep)) f += 'index.html';
    fs.readFile(f, (e, d) => { if (e) { r.writeHead(404).end(); return; } r.writeHead(200, { 'content-type': TIPOS[path.extname(f).slice(1)] || 'application/octet-stream' }); r.end(d); });
  });
  return new Promise((ok, mal) => { s.on('error', mal); s.listen(PORTA, () => ok(s)); });
}
// Imagens e PDF de exemplo que alguns testes esperam encontrar em /tmp.
function exemplos() {
  const cor = { 'capa.jpg': ['600x900', '0x24508a', '0xf2b6cc'], 'capa1.jpg': ['400x600', '0x1c6b52', '0xe8d9a0'], 'capa2.jpg': ['400x600', '0x8a2440', '0xf0d0a0'], 'face.jpg': ['800x800', '0xd9a58a', '0x5a7fb0'], 'v1.jpg': ['1200x900', '0x7a4fa0', '0xf0c060'], 'poster.jpg': ['600x900', '0xb03050', '0x203060'] };
  for (const [f, [s, a, b]] of Object.entries(cor)) {
    if (!fs.existsSync('/tmp/' + f)) execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'lavfi', '-i', `gradients=s=${s}:c0=${a}:c1=${b}:d=1`, '-frames:v', '1', '/tmp/' + f]);
  }
  if (!fs.existsSync('/tmp/relatorio.pdf')) fs.writeFileSync('/tmp/relatorio.pdf', '%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n');
}
const corre = (dir, t, base = '') => new Promise((ok) => {
  let txt = ''; const t0 = Date.now(); let fora = false;
  const c = spawn(process.execPath, ['-r', path.join(__dirname, 'prepara.js'), path.join(dir, 'tests', t)], { cwd: dir, detached: true, env: { ...process.env, FP_BASE: base, FP_GIT: RAIZ } });
  const mata = setTimeout(() => { fora = true; try { process.kill(-c.pid, 'SIGKILL'); } catch (e) { /* já acabou */ } }, LIMITE);
  c.stdout.on('data', (d) => { txt += d; }); c.stderr.on('data', (d) => { txt += d; });
  c.on('close', (cod) => { clearTimeout(mata); ok({ t, bem: cod === 0, s: Math.round((Date.now() - t0) / 1000), txt: txt + (fora ? `\nPassou o limite de ${LIMITE / 1000} s.` : '') }); });
});
async function ronda(dir, lista, base) {
  const fila = lista.filter((t) => !SOZINHOS.includes(t)), res = [];
  const um = async (t) => { const r = await corre(dir, t, base); console.log(`${r.bem ? '✓' : '✗'} ${t} (${r.s} s)`); res.push(r); };
  await Promise.all(Array.from({ length: AO_MESMO_TEMPO }, async () => { while (fila.length) await um(fila.shift()); }));
  for (const t of lista.filter((x) => SOZINHOS.includes(x))) await um(t);
  return res;
}
async function teimosos(dir, lista, base) { // sozinhos e até 2 vezes: só sobra o que falha sempre
  const maus = [];
  for (const t of lista) {
    let r; for (let i = 0; i < 2; i++) { r = await corre(dir, t, base); if (r.bem) break; }
    console.log(`${r.bem ? '✓' : '✗'} ${t} (outra vez, sozinho)`); if (!r.bem) maus.push(r);
  }
  return maus;
}

(async () => {
  exemplos();
  const so = arg('--so').split(',').filter(Boolean), base = arg('--base');
  const dir = copia(); let srv = await serve(dir);
  const tudo = fs.readdirSync(path.join(dir, 'tests')).filter((f) => /^test-.*\.js$/.test(f) && (!so.length || so.includes(f))).sort();
  const [parte, partes] = (arg('--parte') || '1/1').split('/').map(Number);
  const todos = tudo.filter((_, i) => i % partes === parte - 1);
  if (!todos.length) throw new Error('Nenhum teste encontrado');
  const res = await ronda(dir, todos, base);
  const maus = await teimosos(dir, res.filter((r) => !r.bem).map((r) => r.t), base);
  srv.closeAllConnections(); await new Promise((r) => srv.close(r));

  const antigos = new Set();
  if (maus.length && base) {
    if (spawnSync('git', ['-C', RAIZ, 'cat-file', '-e', base + '^{commit}']).status) throw new Error('Versão anterior não encontrada: ' + base);
    console.log('\nA ver se já falhavam na versão anterior…');
    const velha = copia(base); srv = await serve(velha);
    const havia = maus.map((r) => r.t).filter((t) => fs.existsSync(path.join(velha, 'tests', t)));
    (await teimosos(velha, havia)).forEach((r) => antigos.add(r.t));
    srv.closeAllConnections(); srv.close(); fs.rmSync(velha, { recursive: true, force: true });
  }
  fs.rmSync(dir, { recursive: true, force: true });

  const novos = maus.filter((r) => !antigos.has(r.t));
  for (const r of maus) console.log(`\n===== ${r.t} =====\n${r.txt.slice(-6000)}`);
  const linhas = [`Passaram ${todos.length - maus.length} de ${todos.length} testes.`];
  if (novos.length) linhas.push('', 'Falhas novas, não publicar:', ...novos.map((r) => '- ' + r.t));
  if (antigos.size) linhas.push('', 'Já falhavam antes, não bloqueiam:', ...[...antigos].map((t) => '- ' + t));
  console.log('\n' + linhas.join('\n'));
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, linhas.join('\n') + '\n');
  process.exit(novos.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
