// Erros de publicação: ficheiros em falta, css por gerar, versão por subir. Não abre o navegador.
const fs = require('fs'); const path = require('path'); const { execFileSync } = require('child_process');
const RAIZ = path.join(__dirname, '..'); const le = (f) => fs.readFileSync(path.join(RAIZ, f), 'utf8');
let mal = 0; const ok = (n, falta) => { if (falta.length) mal = 1; console.log(falta.length ? '✗ FALHOU' : '✓', n, falta.join(' ')); };
const sw = le('sw.js'); const versao = (t) => (t.match(/VERSION = '([^']+)'/) || [])[1];
const lista = [...sw.match(/const FILES = \[([^\]]*)\]/)[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
ok('ficheiros da lista do sw.js existem (sem um deles, a app não se atualiza)', lista.filter((f) => f !== './' && !fs.existsSync(path.join(RAIZ, f))));

ok('nenhum ficheiro está repetido na lista do sw.js (repetido, a app não se atualiza)', lista.map((f) => path.posix.normalize(f)).filter((f, i, l) => l.indexOf(f) !== i));

ok('a lista do sw.js não tem vírgulas a mais (um lugar vazio impede a app de se guardar)', sw.match(/const FILES = \[([^\]]*)\]/)[1].split(',').some((x) => !x.trim()) ? ['lugar vazio'] : []);

const js = fs.readdirSync(path.join(RAIZ, 'js')).filter((f) => f.endsWith('.js'));
const faltam = [], foraDaLista = [];
for (const f of js) for (const m of le('js/' + f).matchAll(/(?:from\s*|import\s*\(?\s*)['"](\.{1,2}\/[^'"?]+\.js)/g)) {
  const alvo = path.posix.normalize(path.posix.join('js', m[1]));
  if (!fs.existsSync(path.join(RAIZ, alvo))) faltam.push(`${f}→${alvo}`); else if (!lista.includes(alvo)) foraDaLista.push(alvo);
}
ok('imports apontam para ficheiros que existem', faltam);
ok('imports estão na lista do sw.js (senão falham sem internet)', [...new Set(foraDaLista)]);

const antes = le('css/app.min.css'); execFileSync('python3', ['tools/min-css.py'], { cwd: RAIZ }); const depois = le('css/app.min.css');
fs.writeFileSync(path.join(RAIZ, 'css/app.min.css'), antes);
ok('css/app.min.css está em dia (python3 tools/min-css.py)', antes === depois ? [] : ['desatualizado']);

// Só dentro de tests/ci/correr.js --base: a app mudou, por isso a versão tem de mudar, ou o telemóvel não avisa.
const base = process.env.FP_BASE, git = process.env.FP_GIT;
if (base && git) {
  const g = (...a) => execFileSync('git', ['-C', git, ...a], { encoding: 'utf8' });
  const mudou = g('diff', '--name-only', base, 'HEAD', '--', 'index.html', 'sw.js', 'manifest.webmanifest', 'js', 'css', 'img', 'icons', 'data').trim();
  ok('VERSION do sw.js subiu', mudou && versao(g('show', base + ':sw.js')) === versao(sw) ? ['continua ' + versao(sw)] : []);
}
process.exit(mal);
