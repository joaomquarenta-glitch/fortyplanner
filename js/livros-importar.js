// Trazer a biblioteca do Goodreads ou do StoryGraph (o CSV que cada site deixa descarregar).
// O que já existe na app não é alterado; importar duas vezes não duplica.
import { db } from './db.js';
import { icon } from './icones.js';
import { lerTabela, lerNumero, lerData, semAcentos } from './tabela.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const hash = (s) => { let a = 0x811c9dc5, b = 0x1000193; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 0x01000193); b = Math.imul(b ^ c, 0x5bd1e995); } return (a >>> 0).toString(36) + (b >>> 0).toString(36); };
const limpo = (s) => String(s ?? '').replace(/^="?|"$/g, '').trim();
const texto = (s) => String(s || '').replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").trim();
const tituloBase = (t) => semAcentos(t).replace(/\(.*?\)/g, '').split(':')[0].replace(/[^a-z0-9]+/g, ' ').trim();
const apelido = (a) => semAcentos(a).replace(/[^a-z ]/g, ' ').trim().split(/\s+/).at(-1) || '';
export const chaveLivro = (b) => tituloBase(b.title) + '|' + apelido(b.author);

export function lerBiblioteca(rows) {
  const i0 = rows.findIndex((r) => { const h = r.map(semAcentos); return h.includes('title') && h.some((x) => /^authors?$/.test(x)); });
  if (i0 < 0) return { erro: 'Este ficheiro não parece ser do Goodreads nem do StoryGraph (faltam as colunas Title e Author).' };
  const h = rows[i0].map(semAcentos); const col = (...n) => h.findIndex((x) => n.includes(x));
  const C = { t: col('title'), a: col('author', 'authors'), i13: col('isbn13'), i: col('isbn', 'isbn/uid'), est: col('exclusive shelf', 'read status'), r: col('my rating', 'star rating'), pag: col('number of pages', 'pages'), fim: col('date read', 'last date read'), datas: col('dates read'), junto: col('date added'), f: col('binding', 'format'), rev: col('my review', 'review'), nota: col('private notes') };
  const fonte = col('exclusive shelf') >= 0 ? 'Goodreads' : 'StoryGraph'; const livros = new Map();
  for (const r of rows.slice(i0 + 1)) {
    const v = (k) => (C[k] >= 0 ? r[C[k]] ?? '' : ''); let title = limpo(v('t')); if (!title) continue;
    // «A Rapariga (Saga, #2)» → título, saga e número.
    let series = '', seriesNo = null; const m = title.match(/^(.+?)\s*\(([^()]+?),?\s*#\s*(\d+(?:\.\d+)?)[^()]*\)$/); if (m) { title = m[1].trim(); series = m[2].trim(); seriesNo = Number(m[3]); }
    const e = semAcentos(v('est')); const largado = /did-?not-?finish|dnf|abandon/.test(e);
    const status = e === 'read' ? 'lido' : /current/.test(e) ? 'a-ler' : 'por-ler';
    const intervalo = String(v('datas')).split(',').at(-1).trim().match(/^(\d{4}\/\d{1,2}\/\d{1,2})\s*-\s*(\d{4}\/\d{1,2}\/\d{1,2})$/);
    const isbn = [limpo(v('i13')), limpo(v('i'))].map((x) => x.replace(/-/g, '')).find((x) => /^(\d{13}|\d{9}[\dXx])$/.test(x)) || '';
    const f = semAcentos(v('f')); const junto = lerData(v('junto'));
    const b = {
      title, author: limpo(v('a')).split(',')[0].replace(/\s+/g, ' '), series, seriesNo, hero: '', status, pages: lerNumero(v('pag')) || null,
      start: intervalo ? lerData(intervalo[1]) : null, end: status === 'lido' ? (intervalo ? lerData(intervalo[2]) : lerData(v('fim'))) : null, cover: '', isbn,
      notes: [largado ? 'Deixado a meio.' : '', texto(v('rev')), texto(v('nota'))].filter(Boolean).join('\n\n'), format: /audio/.test(f) ? 'Audiolivro' : /kindle|ebook|digital|e-book|nook/.test(f) ? 'eBook' : 'Papel',
      rating: Math.max(0, Math.min(5, Math.round(Number(String(v('r')).replace(',', '.')) || 0))), tags: [], via: fonte, junto
    };
    const k = chaveLivro(b); if (!livros.has(k)) livros.set(k, { ...b, id: 'imp-' + hash(k) });
  }
  return livros.size ? { fonte, livros: [...livros.values()] } : { erro: 'O ficheiro não tem livros.' };
}

const GRUPOS = [['lido', 'Lidos'], ['a-ler', 'A ler'], ['por-ler', 'Por ler']];
export function openImportarLivros({ onDone } = {}) {
  const d = document.createElement('dialog'); d.className = 'ig-dialog card lx-dialog dx-dlg'; d.setAttribute('aria-label', 'Importar biblioteca');
  document.body.appendChild(d); d.addEventListener('close', () => setTimeout(() => d.remove(), 300)); let L = [];
  const inicio = (erro) => {
    d.innerHTML = `<form class="lx-cf" onsubmit="return false"><h2>Importar biblioteca</h2>
      <p class="hint"><b>Goodreads:</b> no computador, abre <a href="https://www.goodreads.com/review/import" target="_blank" rel="noopener noreferrer">esta página</a> e carrega em «Export Library».<br><b>StoryGraph:</b> em Manage Account, escolhe «Export StoryGraph Library».</p>
      <label class="dx-drop"><span class="dx-ic">${icon('livro')}</span><b>Escolher o ficheiro</b><small>o CSV que descarregaste</small><input type="file" class="sr-only" accept=".csv,text/csv"></label>
      ${erro ? `<p class="dx-erro" role="alert">${esc(erro)}</p>` : ''}
      <div class="ig-dlg-actions"><span class="spacer"></span><button type="button" class="btn ghost" data-a="fechar">Cancelar</button></div></form>`;
  };
  const escolhidos = () => { const g = [...d.querySelectorAll('[data-g]:checked')].map((x) => x.dataset.g); return L.filter((b) => g.includes(b.status)); };
  const conta = () => { const n = escolhidos().length; const b = d.querySelector('[data-a=guardar]'); b.textContent = n ? `Juntar ${n} ${n === 1 ? 'livro' : 'livros'}` : 'Nada para juntar'; b.disabled = !n; };
  async function abre(file) {
    if (!file) return;
    try {
      const r = lerBiblioteca(await lerTabela(file)); if (r.erro) return inicio(r.erro);
      const tenho = (await db.all('livros')).filter(([k]) => !String(k).includes(':')).map(([, v]) => v).filter(Boolean);
      const ks = new Set(tenho.map(chaveLivro)), isbns = new Set(tenho.map((b) => String(b.isbn || '').replace(/-/g, '')).filter(Boolean)), ids = new Set(tenho.map((b) => b.id));
      L = r.livros.filter((b) => !ids.has(b.id) && !ks.has(chaveLivro(b)) && !(b.isbn && isbns.has(b.isbn))); const velhos = r.livros.length - L.length;
      d.innerHTML = `<form class="lx-cf" onsubmit="return false"><h2>${L.length ? `${L.length} ${L.length === 1 ? 'livro novo' : 'livros novos'}` : 'Já tens estes livros todos'}</h2>
        <p class="hint">Do ${r.fonte}, com estrelas, datas e notas.${velhos ? ` ${velhos} já ${velhos === 1 ? 'estava' : 'estavam'} na tua biblioteca e não ${velhos === 1 ? 'muda' : 'mudam'}.` : ''}</p>
        <div class="dx-list">${GRUPOS.map(([g, n]) => { const xs = L.filter((b) => b.status === g); return xs.length ? `<section class="dx-g"><label class="ig-inline dx-gl"><input type="checkbox" data-g="${g}" checked><b>${n}</b> <span class="lv-count">${xs.length}</span></label><ul class="dx-livros">${xs.map((b) => `<li><b>${esc(b.title)}</b><small>${esc(b.author)}${b.series ? ` · ${esc(b.series)}${b.seriesNo ? ' #' + b.seriesNo : ''}` : ''}</small><span aria-label="${b.rating} estrelas">${'★'.repeat(b.rating)}</span></li>`).join('')}</ul></section>` : ''; }).join('')}</div>
        <div class="ig-dlg-actions"><button type="button" class="btn ghost" data-a="outro">Outro ficheiro</button><span class="spacer"></span><button type="button" class="btn" data-a="guardar"></button></div></form>`;
      conta();
    } catch (e) { inicio(e.message && /[ãçéí. ]/.test(e.message) ? e.message : 'Não consegui ler este ficheiro.'); }
  }
  async function guarda() {
    const agora = new Date().toISOString(); const xs = escolhidos();
    for (const { junto, ...b } of xs) await db.set('livros', b.id, { ...b, created: junto ? junto + 'T12:00:00.000Z' : agora, updated: agora });
    d.close(); onDone?.(xs.length);
  }
  d.addEventListener('change', (e) => { if (e.target.type === 'file') abre(e.target.files[0]); else if (e.target.dataset.g) conta(); });
  d.addEventListener('click', (e) => { const b = e.target.closest('[data-a]'); if (!b) return; const a = b.dataset.a; if (a === 'fechar') d.close(); if (a === 'outro') inicio(); if (a === 'guardar') { b.disabled = true; guarda(); } });
  d.addEventListener('dragover', (e) => { e.preventDefault(); d.querySelector('.dx-drop')?.classList.add('sobre'); });
  d.addEventListener('dragleave', () => d.querySelector('.dx-drop')?.classList.remove('sobre'));
  d.addEventListener('drop', (e) => { e.preventDefault(); if (d.querySelector('.dx-drop')) abre(e.dataTransfer.files[0]); });
  inicio(); d.showModal();
}
