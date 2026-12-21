// Livros: Painel (resumo visual ao estilo dos "book trackers") e Lista de desejos.
// Usa os campos do livro: status, rating, pages, start, end, tags, preco, desejo, prioridade, lancamento, loja,
// emprestado, emprestadoEm, log [{date,page}].
import { lastPage } from './livros-extra.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const MES3 = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const pad = (n) => String(n).padStart(2, '0');
const hoje = () => { const d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
const fromKey = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const dias = (a, b) => Math.round((fromKey(b) - fromKey(a)) / 864e5);
const eur = (n) => (Number(n) || 0).toLocaleString('pt-PT', { style: 'currency', currency: 'EUR' });
const estrelas = (n) => n ? '★'.repeat(Math.round(n)) + '☆'.repeat(5 - Math.round(n)) : '';
const wook = (q) => 'https://www.wook.pt/pesquisa?keyword=' + encodeURIComponent(q);
const dataCurta = (k) => { const d = fromKey(k); return `${d.getDate()} ${MES3[d.getMonth()]} ${d.getFullYear()}`; };
const maisFrequente = (xs) => { const c = {}; xs.filter(Boolean).forEach((x) => { c[x] = (c[x] || 0) + 1; }); return Object.entries(c).sort((a, b) => b[1] - a[1])[0] || null; };

const capa = (b, coverHtml, extra = '') => `<button class="lp-capa" data-edit="${b.id}" title="${esc(b.title)}"><span class="lv-cover">${coverHtml(b)}</span>${extra}</button>`;

export function painelHtml(books, meta, coverHtml) {
  const y = String(new Date().getFullYear()), k = hoje();
  const meus = books.filter((b) => !b.desejo);
  const lidosAno = meus.filter((b) => b.status === 'lido' && (b.end || '').startsWith(y)).sort((a, b) => String(b.end).localeCompare(String(a.end)));
  const aLer = meus.filter((b) => b.status === 'a-ler');
  const seguir = meus.filter((b) => b.status === 'por-ler').sort((a, b) => (a.series ? 0 : 1) - (b.series ? 0 : 1) || String(b.created).localeCompare(String(a.created))).slice(0, 8);
  const vemAi = books.filter((b) => b.desejo && b.lancamento && b.lancamento >= k).sort((a, b) => a.lancamento.localeCompare(b.lancamento)).slice(0, 6);
  const emprestados = meus.filter((b) => b.emprestado);
  const pags = lidosAno.reduce((s, b) => s + (Number(b.pages) || 0), 0);
  const gastoAno = meus.filter((b) => b.preco && String(b.start || b.end || b.created || '').startsWith(y)).reduce((s, b) => s + Number(b.preco), 0);
  const gastoTotal = meus.reduce((s, b) => s + (Number(b.preco) || 0), 0);
  const notas = meus.filter((b) => b.rating);
  const media = notas.length ? notas.reduce((s, b) => s + b.rating, 0) / notas.length : 0;
  const autor = maisFrequente(meus.filter((b) => b.status === 'lido').map((b) => b.author));
  const genero = maisFrequente(meus.filter((b) => b.status === 'lido').flatMap((b) => b.tags || []));
  const durs = lidosAno.filter((b) => b.start && b.end && b.end >= b.start).map((b) => dias(b.start, b.end) + 1);
  const ritmo = durs.length ? Math.round(durs.reduce((a, b) => a + b, 0) / durs.length) : 0;
  const pct = Math.min(1, lidosAno.length / Math.max(1, meta));
  const porMes = Array.from({ length: 12 }, (_, m) => lidosAno.filter((b) => Number(b.end.slice(5, 7)) === m + 1).length);
  const mx = Math.max(1, ...porMes), mesAtual = new Date().getMonth();
  const C = 2 * Math.PI * 52;
  const tile = (v, l, s = '') => `<div class="lp-tile"><b>${v}</b><span>${l}</span>${s ? `<small>${s}</small>` : ''}</div>`;
  const fila = (titulo, xs, vazio, fn) => `<section class="card lp-fila"><h3>${titulo}<small>${xs.length || ''}</small></h3>${xs.length ? `<div class="lp-capas">${xs.map(fn).join('')}</div>` : `<p class="hint">${vazio}</p>`}</section>`;
  return `<div class="lp">
    <section class="card lp-topo">
      <div class="lp-meta"><svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="52" class="bg"/><circle cx="60" cy="60" r="52" class="fg" stroke-dasharray="${(pct * C).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 60 60)"/></svg>
        <div><b>${lidosAno.length}<small>/${meta}</small></b><span>livros em ${y}</span></div></div>
      <div class="lp-tiles">
        ${tile(pags.toLocaleString('pt-PT'), 'páginas lidas', 'este ano')}
        ${tile(eur(gastoAno), 'gastos em livros', gastoTotal > gastoAno ? 'no total: ' + eur(gastoTotal) : 'este ano')}
        ${tile(media ? media.toFixed(1).replace('.', ',') + ' ★' : '—', 'média de estrelas', notas.length ? notas.length + ' avaliados' : '')}
        ${tile(ritmo ? ritmo + ' dias' : '—', 'por livro, em média', 'do início ao fim')}
        ${tile(autor ? esc(autor[0]) : '—', 'autor mais lido', autor ? autor[1] + (autor[1] === 1 ? ' livro' : ' livros') : '')}
        ${tile(genero ? esc(genero[0]) : '—', 'género favorito', genero ? genero[1] + (genero[1] === 1 ? ' livro' : ' livros') : '')}
      </div>
      <div class="lp-meses" role="img" aria-label="Livros acabados por mês em ${y}">${porMes.map((n, m) => `<span class="${m === mesAtual ? 'now' : ''}"><i style="height:${Math.max(n ? 12 : 4, n / mx * 100)}%">${n ? `<em>${n}</em>` : ''}</i><small>${MES3[m][0].toUpperCase()}</small></span>`).join('')}</div>
    </section>
    ${fila('A ler agora', aLer, 'Nenhum livro a ler. Escolhe um da lista «Quero ler a seguir».', (b) => { const p = Number(b.pages) || 0, l = lastPage(b); return capa(b, coverHtml, `<span class="lp-prog"><i style="width:${p ? Math.min(100, Math.round(l / p * 100)) : 0}%"></i></span><small class="lp-cap">${p && l ? Math.round(l / p * 100) + '%' : 'a começar'}</small>`); })}
    ${fila('Lidos em ' + y, lidosAno, 'Quando acabares um livro, aparece aqui com as tuas estrelas.', (b) => capa(b, coverHtml, `<small class="lp-cap lp-est">${estrelas(b.rating) || '&nbsp;'}</small>`))}
    ${fila('Quero ler a seguir', seguir, 'Junta livros «Por ler» à estante.', (b) => capa(b, coverHtml, b.series ? `<small class="lp-cap">${esc(b.series)}${b.seriesNo ? ' #' + b.seriesNo : ''}</small>` : ''))}
    ${vemAi.length ? fila('Vem aí', vemAi, '', (b) => { const n = dias(k, b.lancamento); return capa(b, coverHtml, `<small class="lp-cap lp-sai">${n === 0 ? 'sai hoje' : n === 1 ? 'sai amanhã' : 'daqui a ' + n + ' dias'}</small>`); }) : ''}
    ${emprestados.length ? `<section class="card lp-fila"><h3>Emprestados<small>${emprestados.length}</small></h3><ul class="lp-emp">${emprestados.map((b) => `<li><button data-edit="${b.id}"><b>${esc(b.title)}</b><span>está com ${esc(b.emprestado)}${b.emprestadoEm ? ' desde ' + dataCurta(b.emprestadoEm) + ' (' + dias(b.emprestadoEm, k) + ' dias)' : ''}</span></button></li>`).join('')}</ul></section>` : ''}
  </div>`;
}

const PRIO = { Alta: 0, 'Média': 1, Baixa: 2, '': 3 };
export function desejosHtml(books, coverHtml) {
  const k = hoje();
  const xs = books.filter((b) => b.desejo).sort((a, b) => (PRIO[a.prioridade || ''] - PRIO[b.prioridade || '']) || String(a.lancamento || '9999').localeCompare(String(b.lancamento || '9999')));
  const total = xs.reduce((s, b) => s + (Number(b.preco) || 0), 0);
  if (!xs.length) return `<section class="card lv-empty"><h2>A tua lista de desejos está vazia</h2><p>Ao adicionar um livro que ainda não tens, marca «Está na minha lista de desejos». Podes juntar o preço, a prioridade, a data de lançamento e onde o comprar. Quando o comprares, carrega em «Já o tenho».</p></section>`;
  return `<div class="lp-des">
    <section class="card lp-des-top"><div><b>${xs.length}</b><span>${xs.length === 1 ? 'livro desejado' : 'livros desejados'}</span></div><div><b>${eur(total)}</b><span>se comprasses todos</span></div><div><b>${xs.filter((b) => b.lancamento && b.lancamento > k).length}</b><span>ainda por sair</span></div></section>
    <ul class="lp-des-l">${xs.map((b) => { const n = b.lancamento ? dias(k, b.lancamento) : null; return `<li class="card">
      ${capa(b, coverHtml)}
      <div class="lp-des-t"><b>${esc(b.title)}</b><span>${esc(b.author || '')}${b.series ? ' · ' + esc(b.series) + (b.seriesNo ? ' #' + b.seriesNo : '') : ''}</span>
        <div class="lp-des-m">${b.prioridade ? `<i class="lp-prio p-${b.prioridade === 'Média' ? 'media' : b.prioridade.toLowerCase()}">${esc(b.prioridade)}</i>` : ''}${b.preco ? `<i>${eur(b.preco)}</i>` : ''}${n != null ? `<i class="${n > 0 ? 'lp-sai' : ''}">${n > 1 ? 'sai daqui a ' + n + ' dias' : n === 1 ? 'sai amanhã' : n === 0 ? 'sai hoje' : 'já saiu a ' + dataCurta(b.lancamento)}</i>` : ''}</div></div>
      <div class="lp-des-a"><a class="btn ghost small" href="${esc(b.loja || wook(b.title + ' ' + (b.author || '')))}" target="_blank" rel="noopener noreferrer">${b.loja ? 'Comprar' : 'Procurar na Wook'}</a><button class="btn small" data-tenho="${b.id}">Já o tenho</button></div>
    </li>`; }).join('')}</ul></div>`;
}
