// «Por género» do Painel: cada género mostra a imagem de um filme que é mesmo desse género.
import { catalogo } from './sv-sugere.js';

const url = (u) => (typeof u === 'string' && /^https:\/\/[^\s"'()<>\\]+$/.test(u) ? u : '');
const fundo = (x) => url(x.bg || x.background) || url(x.poster);

// Quanto um filme representa o género: poucos géneros na ficha, género à cabeça, boa nota.
function peso(x, g) {
  const gs = x.genres || [];
  return 4 / gs.length + (gs[0] === g ? 1 : 0) + (Number(x.imdb) || 0) / 10 + (Number(x.nota) || 0) / 10 + (url(x.bg) ? 1 : 0);
}

// Filmes candidatos de cada género, do melhor para o pior. Sem filmes, ficam as séries.
export function candidatos(lista, generos) {
  const m = new Map();
  for (const g of generos) {
    const com = lista.filter((x) => (x.genres || []).includes(g) && fundo(x)).sort((a, b) => peso(b, g) - peso(a, g) || String(a.id).localeCompare(String(b.id)));
    m.set(g, { filmes: com.filter((x) => x.type === 'movie'), series: com.filter((x) => x.type !== 'movie') });
  }
  return m;
}

// Põe as imagens nos cartões. Nenhum título se repete; se uma imagem falhar, entra o filme seguinte.
export async function ligaGeneros(caixa, lista) {
  if (!caixa) return;
  const botoes = [...caixa.querySelectorAll('[data-gen]')];
  const cand = candidatos(lista, botoes.map((b) => b.dataset.gen));
  const usados = new Set();
  const mostra = (b, fila, acabou) => {
    const x = fila.find((y) => !usados.has(y.id));
    if (!x) { acabou(); return; }
    usados.add(x.id);
    const im = new Image();
    im.alt = ''; im.decoding = 'async'; im.referrerPolicy = 'no-referrer';
    im.onerror = () => { im.remove(); b.classList.remove('com'); b.querySelector('i').textContent = ''; delete b.dataset.filme; if (b.isConnected) mostra(b, fila, acabou); };
    im.src = fundo(x);
    b.prepend(im); b.classList.add('com'); b.dataset.filme = x.id;
    b.querySelector('i').textContent = x.name || '';
  };
  const doCatalogo = async (b, series) => {
    const g = b.dataset.gen;
    const r = (await catalogo('movie', g)).filter((x) => (x.genres || x.genre || [g]).includes(g) && fundo(x));
    if (b.isConnected) mostra(b, r, () => mostra(b, series, () => {}));
  };
  // Os géneros com menos filmes escolhem primeiro, para não ficarem sem nenhum.
  const ordem = [...botoes].sort((a, b) => cand.get(a.dataset.gen).filmes.length - cand.get(b.dataset.gen).filmes.length);
  for (const b of ordem) {
    const { filmes, series } = cand.get(b.dataset.gen);
    mostra(b, filmes, () => doCatalogo(b, series));
  }
}
