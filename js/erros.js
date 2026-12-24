// Toma nota dos erros da app, só neste aparelho, para o «Estado da app» (js/estado.js) os mostrar. Nada disto sai daqui.
const LS = 'fp-erros', MAX = 20;
// Falta de rede, pedidos interrompidos e o aviso inofensivo do ResizeObserver não são avarias da app.
const CALA = /failed to fetch|networkerror|load failed|dynamically imported module|abort|resizeobserver|user gesture|play\(\) request/i;
export const erros = () => { try { return JSON.parse(localStorage.getItem(LS) || '[]'); } catch (e) { return []; } };
export const limpaErros = () => localStorage.removeItem(LS);
function nota(e, onde) {
  const m = String(e?.message || e || '').slice(0, 200); if (!m || CALA.test(m) || CALA.test(e?.name || '')) return;
  const sitio = onde || (String(e?.stack || '').match(/js\/[\w-]+\.js:\d+/) || [''])[0];
  const l = erros(), ja = l.find((x) => x.m === m && x.s === sitio);
  if (ja) { ja.n++; ja.t = Date.now(); } else l.push({ m, s: sitio, r: location.hash.slice(2, 40).split('/')[0], t: Date.now(), n: 1 });
  try { localStorage.setItem(LS, JSON.stringify(l.sort((a, b) => b.t - a.t).slice(0, MAX))); } catch (er) { /* sem espaço */ }
}
addEventListener('error', (e) => { if (e.error || e.message) nota(e.error || e.message, e.filename ? e.filename.split('/').slice(-2).join('/') + ':' + e.lineno : ''); });
addEventListener('unhandledrejection', (e) => nota(e.reason));
