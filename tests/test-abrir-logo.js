// A app abre da cópia guardada, sem esperar pela rede, e a versão nova entra sozinha sem apagar o que está a ser escrito.
const { chromium } = require('/opt/node-tools/node_modules/playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const RAIZ = path.join(__dirname, '..');
const TIPOS = { html: 'text/html', js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', json: 'application/json', webmanifest: 'application/json', svg: 'image/svg+xml', webp: 'image/webp', png: 'image/png' };
let mal = 0; const ok = (n, c, x = '') => { if (!c) mal = 1; console.log(c ? '✓' : '✗ FALHOU', n, x); };
let presa = false; const troca = {}; // presa: o servidor aceita o pedido e nunca responde; troca: ficheiro → conteúdo publicado
const srv = http.createServer((q, r) => {
  if (presa) return;
  let f = decodeURIComponent(q.url.split('?')[0]).slice(1) || 'index.html';
  fs.readFile(path.join(RAIZ, f), (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': TIPOS[path.extname(f).slice(1)] || 'text/plain', 'cache-control': 'no-cache' }); r.end(f in troca ? troca[f] : b); });
});
(async () => {
  await new Promise((s) => srv.listen(0, s)); const URLB = `http://localhost:${srv.address().port}/`;
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const c = await b.newContext({ viewport: { width: 412, height: 915 } });
  await c.route(/^https:/, (r) => r.abort());
  const erros = []; const nova = async () => { const p = await c.newPage(); p.on('pageerror', (e) => erros.push(e.message)); return p; };
  const versao = (p) => p.evaluate(async () => (await import('./js/update.js')).version());
  const pronta = (p) => p.waitForSelector('#main .title, #main .in-hello, #in', { timeout: 6000 });
  const publica = (v, extra = '') => { troca['sw.js'] = fs.readFileSync(path.join(RAIZ, 'sw.js'), 'utf8').replace(/VERSION = '[^']+'/, `VERSION = '${v}'`); troca['js/musica.js'] = fs.readFileSync(path.join(RAIZ, 'js/musica.js'), 'utf8') + '\n// ' + v + extra; };
  const guardado = (p, f) => p.evaluate(async (x) => { const k = (await caches.keys()).filter((n) => /^fortyplanner-t\d/.test(n)); return (await (await (await caches.open(k[0])).match(x)).text()).split('\n').pop(); }, f);
  const instala = (p) => p.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); await r.update(); for (let i = 0; i < 100 && !r.waiting; i++) await new Promise((s) => setTimeout(s, 100)); return !!r.waiting; });

  publica('t1');
  let p = await nova(); await p.goto(URLB);
  await p.waitForFunction(() => navigator.serviceWorker.controller, null, { timeout: 20000 });

  // 1. rede presa
  presa = true; const t0 = Date.now(); await p.reload({ waitUntil: 'commit' }); await pronta(p);
  const ms = Date.now() - t0; ok('com a rede presa, abre em menos de 3 s', ms < 3000, ms + ' ms');
  await p.goto(URLB + '?x=1#/musica', { waitUntil: 'commit' }); await p.waitForFunction(() => /M.sica/.test(document.querySelector('#main h1')?.textContent), null, { timeout: 6000 });
  ok('uma secção e uma morada com ? também abrem', true);
  presa = false; srv.closeAllConnections();
  await p.goto(URLB); await pronta(p);

  // 2. versão nova com a app aberta: avisa, não recarrega; ao abrir outra vez, entra sozinha
  publica('t2'); await p.evaluate(() => { window.__marca = 1; });
  ok('a versão nova fica pronta', await instala(p));
  await p.waitForSelector('#update-banner.on', { timeout: 5000 }); await p.waitForTimeout(500);
  ok('com a app aberta só avisa', await p.evaluate(() => window.__marca === 1) && await versao(p) === 't1');
  // Não se fala com o service worker enquanto se espera: ele só dá lugar ao novo quando fica sem trabalho.
  await p.evaluate(() => { window.__marca = 0; }); await p.reload(); await p.evaluate(() => { window.__marca = 'velha'; });
  for (let i = 0; i < 60 && await p.evaluate(() => window.__marca === 'velha').catch(() => true); i++) await p.waitForTimeout(250);
  await pronta(p); await p.waitForTimeout(1000);
  ok('ao abrir outra vez, a nova entra sozinha', await versao(p) === 't2', await versao(p));
  ok('e os ficheiros são os dela', (await guardado(p, 'js/musica.js')) === '// t2');

  // 2b. quem já está a mexer não é interrompido
  publica('t2b'); await instala(p); await p.reload(); await pronta(p); await p.evaluate(() => { window.__marca = 5; }); await p.keyboard.press('Shift'); await p.waitForTimeout(3000);
  ok('se já se mexeu na app, só avisa', await p.evaluate(() => window.__marca === 5 && !!document.querySelector('#update-banner.on')));

  // 2c. a nova chega com a app aberta: entra ao mudar de secção, mas não com texto escrito nem com um som a tocar
  const entrou = async () => { for (let i = 0; i < 24 && await p.evaluate(() => window.__marca === 6).catch(() => true); i++) await p.waitForTimeout(250); return !(await p.evaluate(() => window.__marca === 6).catch(() => true)); };
  const abreCom = async (v, antes) => { await p.goto('about:blank'); await p.goto(URLB); await pronta(p); await p.waitForTimeout(3500); await pronta(p); publica(v); await instala(p); await p.evaluate(() => { window.__marca = 6; }); await antes(); await p.evaluate(() => { location.hash = '#/musica'; }); };
  await abreCom('t2c', async () => {}); ok('ao mudar de secção, a nova entra', await entrou()); await pronta(p); await p.waitForTimeout(800);
  ok('e fica na secção para onde se ia', await versao(p) === 't2c' && await p.evaluate(() => location.hash === '#/musica' && /M.sica/.test(document.querySelector('#main h1').textContent)));
  await abreCom('t2d', () => p.evaluate(() => { const i = document.createElement('input'); document.body.append(i); i.dispatchEvent(new Event('input', { bubbles: true })); i.remove(); })); ok('com texto escrito, só avisa', !(await entrou()) && await p.evaluate(() => !!document.querySelector('#update-banner.on')));
  await abreCom('t2e', () => p.evaluate(() => { const a = document.createElement('a'); a.className = 'foco-pill'; document.body.append(a); })); ok('com um som ou gravação, só avisa', !(await entrou()));

  // 3. duas janelas: não recarrega a outra, onde se pode estar a escrever
  await p.evaluate(() => { window.__marca = 2; });
  publica('t3'); await instala(p);
  const q = await nova(); await q.goto(URLB); await pronta(q); await q.waitForTimeout(3000);
  ok('com outra janela aberta, essa não recarrega', await p.evaluate(() => window.__marca === 2));
  ok('e a janela nova mostra o aviso', await q.evaluate(() => !!document.querySelector('#update-banner.on')));
  await q.close();
  await Promise.all([p.waitForEvent('load', { timeout: 10000 }), p.click('#update-banner button')]); await pronta(p); await p.waitForTimeout(1500);
  ok('o botão Atualizar continua a funcionar', await versao(p) === 't3', await versao(p));

  // 4. cópia guardada com um ficheiro antigo (publicação apanhada a meio): corrige-se sozinha
  troca['js/musica.js'] += ' certo';
  const confere = () => p.evaluate(async () => { const k = (await caches.keys()).find((n) => /^fortyplanner-t\d/.test(n)); const c = await caches.open(k); await c.put('./__guardada', new Response('1')); navigator.serviceWorker.controller.postMessage('CONFERE'); for (let i = 0; i < 80 && await c.match('./__guardada'); i++) await new Promise((s) => setTimeout(s, 100)); return !(await c.match('./__guardada')); });
  ok('a conferência acaba', await confere());
  ok('um ficheiro guardado antigo é corrigido', (await guardado(p, 'js/musica.js')) === '// t3 certo', await guardado(p, 'js/musica.js'));
  publica('t4');
  ok('com outra versão já publicada, não mistura ficheiros', !(await confere()) && (await guardado(p, 'js/musica.js')) === '// t3 certo');

  ok('sem erros', !erros.length, erros.join(' | '));
  await b.close(); srv.close(); srv.closeAllConnections(); process.exit(mal);
})().catch((e) => { console.log('✗ FALHOU', e.message); process.exit(1); });
