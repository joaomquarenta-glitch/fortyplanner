// Carregado antes de cada teste (node -r). Não é preciso mudar os testes para correrem no GitHub:
//  - usa o Playwright instalado, esteja onde estiver, e o Chromium dele quando não há Chrome no sítio esperado;
//  - corta a internet ao navegador, para o resultado não depender de sites de fora;
//  - faz falhar o teste quando a app dá um erro de JavaScript, mesmo que o teste só o escreva no ecrã.
const Module = require('module');
const fs = require('fs');
const FIXO = '/opt/node-tools/node_modules/playwright';
const resolve = Module._resolveFilename;
const PLAYWRIGHT = fs.existsSync(FIXO) ? require.resolve(FIXO) : require.resolve('playwright');
Module._resolveFilename = function (nome, ...resto) {
  return nome === FIXO || nome === 'playwright' ? PLAYWRIGHT : resolve.call(this, nome, ...resto);
};

const erros = [];
// Um erro só com linhas <anonymous> vem do código que o próprio teste mete na página, não da app.
const doTeste = (e) => { const at = e.split('\n').filter((l) => /^\s+at /.test(l)); return at.length > 0 && at.every((l) => /<anonymous>:\d+:\d+\)?$/.test(l)); };
const vigia = (ctx) => {
  ctx.on('weberror', (w) => { const e = String(w.error()?.stack || w.error()); if (!doTeste(e)) erros.push(e); });
  return ctx;
};
const { chromium } = require(FIXO);
const launch = chromium.launch.bind(chromium);
chromium.launch = async (op = {}) => {
  op = { ...op, args: [...(op.args || []), '--no-proxy-server', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1'] };
  if (op.executablePath && !fs.existsSync(op.executablePath)) { delete op.executablePath; op.channel = 'chromium'; }
  const b = await launch(op);
  const novoCtx = b.newContext.bind(b);
  b.newContext = async (...a) => vigia(await novoCtx(...a));
  // b.newPage() abre um contexto próprio sem passar por b.newContext.
  const novaPag = b.newPage.bind(b);
  b.newPage = async (...a) => { const p = await novaPag(...a); vigia(p.context()); return p; };
  return b;
};
process.on('exit', () => {
  if (!erros.length) return;
  console.log('ERRO DE JAVASCRIPT NA APP:\n' + [...new Set(erros)].join('\n'));
  if (!process.exitCode) process.exitCode = 1;
});
