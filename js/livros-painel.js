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
const HUES = [200, 214, 228, 245, 262, 280, 300, 322, 340, 165, 178, 190];
const hueOf = (s) => { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) % 9973; return HUES[h % HUES.length]; };
const maisFrequente = (xs) => { const c = {}; xs.filter(Boolean).forEach((x) => { c[x] = (c[x] || 0) + 1; }); return Object.entries(c).sort((a, b) => b[1] - a[1])[0] || null; };

const capa = (b, coverHtml, extra = '') => `<button class="lp-capa" data-edit="${b.id}" title="${esc(b.title)}"><span class="lv-cover">${coverHtml(b)}${b.rating ? `<i class="lp-nota">★ ${b.rating}</i>` : ''}</span><b class="lp-tit">${esc(b.title)}</b>${extra}</button>`;

// Faixa do topo ao estilo do "Book Tracker": título em serifa e uma prateleira de lombadas em tons pastel.
const PASTEL = ['p1', 'p2', 'p3', 'p4', 'p5', 'p6'];
export function faixaHtml(nome) {
  const lomb = (n, seed) => Array.from({ length: n }, (_, i) => { const r = (seed * 7 + i * 13) % 17; return `<i class="${PASTEL[(seed + i * 5) % 6]}" style="--hh:${62 + r * 2}%;--w:${9 + (r % 4) * 2}px"></i>`; }).join('');
  const deco = '<span class="bt-vaso" aria-hidden="true"><i></i><i></i><i></i></span>';
  return `<header class="bt-faixa">
    <div class="bt-prat esq" aria-hidden="true"><div>${lomb(9, 3)}${deco}${lomb(6, 8)}</div></div>
    <div class="bt-faixa-t"><span>— O meu diário de leitura —</span><h1>${nome ? 'Os livros de ' + esc(nome) : 'Os meus livros'}</h1><em>cada página, cada história, cada ano</em></div>
    <div class="bt-prat dir" aria-hidden="true"><div>${lomb(5, 11)}<span class="bt-pilha"><i></i><i></i><i></i></span>${lomb(8, 4)}${deco}</div></div>
  </header>`;
}

export function painelHtml(books, meta, coverHtml, spineFn, op = {}) {
  const k = hoje();
  const anos = [...new Set(books.map((b) => (b.end || '').slice(0, 4)).filter(Boolean).concat(String(new Date().getFullYear())))].sort().reverse();
  const y = op.ano && anos.includes(op.ano) ? op.ano : String(new Date().getFullYear());
  const meus = books.filter((b) => !b.desejo);
  const lidos = meus.filter((b) => b.status === 'lido');
  const lidosAno = lidos.filter((b) => (b.end || '').startsWith(y)).sort((a, b) => String(b.end).localeCompare(String(a.end)));
  const aLer = meus.filter((b) => b.status === 'a-ler');
  const porLer = meus.filter((b) => b.status === 'por-ler');
  const desejos = books.filter((b) => b.desejo).sort((a, b) => (PRIO[a.prioridade || ''] - PRIO[b.prioridade || '']));
  const vemAi = books.filter((b) => b.lancamento && b.lancamento >= k).sort((a, b) => a.lancamento.localeCompare(b.lancamento)).slice(0, 8);
  const favoritos = lidos.filter((b) => b.rating >= 5 || (b.review && b.review.feel === 4)).sort((a, b) => String(b.end || '').localeCompare(String(a.end || ''))).slice(0, 12);
  const ultimos = lidos.slice().sort((a, b) => String(b.end || '').localeCompare(String(a.end || ''))).slice(0, 6);
  const pags = lidosAno.reduce((s, b) => s + (Number(b.pages) || 0), 0);
  const gasto = meus.reduce((s, b) => s + (Number(b.preco) || 0), 0);
  const custoDesejos = desejos.reduce((s, b) => s + (Number(b.preco) || 0), 0);
  const notas = lidosAno.filter((b) => b.rating);
  const media = notas.length ? notas.reduce((s, b) => s + b.rating, 0) / notas.length : 0;
  const autor = maisFrequente(lidosAno.map((b) => b.author));
  const genero = maisFrequente(lidosAno.flatMap((b) => (b.tags || []).filter((t) => t !== 'personagem recorrente')));
  const saga = maisFrequente(lidosAno.map((b) => b.series));
  const formato = maisFrequente(lidosAno.map((b) => b.format || 'Papel'));
  const porMes = Array.from({ length: 12 }, (_, m) => lidosAno.filter((b) => Number(b.end.slice(5, 7)) === m + 1).length);
  const melhorMes = porMes.some(Boolean) ? porMes.indexOf(Math.max(...porMes)) : -1;
  const durs = lidosAno.filter((b) => b.start && b.end && b.end >= b.start).map((b) => dias(b.start, b.end) + 1);
  const ritmo = durs.length ? Math.round(durs.reduce((a, b) => a + b, 0) / durs.length) : 0;
  const pct = Math.min(1, lidosAno.length / Math.max(1, meta));
  const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const mes = op.mes != null && op.mes !== '' ? Number(op.mes) : (y === String(new Date().getFullYear()) ? new Date().getMonth() : 11);
  const doMes = lidosAno.filter((b) => Number(b.end.slice(5, 7)) === mes + 1);

  const tit = (t, extra = '') => `<h3 class="bt-tit"><span>${t}</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/></svg>${extra}</h3>`;
  const capaB = (b, sub = '') => `<button class="bt-capa" data-report="${b.id}" title="${esc(b.title)}"><span class="lv-cover">${coverHtml(b)}</span>${b.rating ? `<span class="bt-est" aria-label="${b.rating} estrelas">${'★'.repeat(b.rating)}<i>${'★'.repeat(5 - b.rating)}</i></span>` : '<span class="bt-est" aria-hidden="true">&nbsp;</span>'}<b>${esc(b.title)}</b><small>${sub || esc(b.author || '')}</small></button>`;
  const capas = (xs, vazio, fn = (b) => capaB(b)) => xs.length ? `<div class="bt-capas">${xs.map(fn).join('')}</div>` : `<p class="bt-vazio">${vazio}</p>`;
  const caixa = (cor, l, v, s = '') => `<div class="bt-caixa ${cor}"><span>${l}</span><b>${v}</b>${s ? `<small>${s}</small>` : ''}</div>`;

  // Gráfico de barras: livros por estrelas; e anel com o estado da biblioteca.
  const porNota = [1, 2, 3, 4, 5].map((n) => lidosAno.filter((b) => b.rating === n).length);
  const mxN = Math.max(1, ...porNota);
  const barras = `<div class="bt-barras" role="img" aria-label="Livros por estrelas em ${y}">${porNota.map((n, i) => `<span><i class="${PASTEL[i]}" style="--v:${Math.max(4, n / mxN * 100)}%"><em>${n || ''}</em></i><small>${i + 1}★</small></span>`).join('')}</div>`;
  const fatias = [['Lidos', lidos.length, 'p4'], ['A ler', aLer.length, 'p1'], ['Por ler', porLer.length, 'p3'], ['Desejos', desejos.length, 'p2']];
  const tot = fatias.reduce((s, f) => s + f[1], 0) || 1; let acc = 0; const C = 2 * Math.PI * 34;
  const anel = `<div class="bt-anel"><svg viewBox="0 0 90 90" role="img" aria-label="Estado da biblioteca"><circle cx="45" cy="45" r="34" class="bt-anel-bg"/>${fatias.map(([, n, c]) => { const l = n / tot * C; const s = `<circle cx="45" cy="45" r="34" class="bt-fatia ${c}" stroke-dasharray="${Math.max(0, l - (n ? 1.5 : 0)).toFixed(1)} ${C.toFixed(1)}" stroke-dashoffset="${(-acc).toFixed(1)}" transform="rotate(-90 45 45)"/>`; acc += l; return n ? s : ''; }).join('')}<text x="45" y="49">${books.length}</text></svg>
    <ul>${fatias.map(([l, n, c]) => `<li><i class="${c}"></i>${l}<b>${n}</b></li>`).join('')}</ul></div>`;

  // A minha estante: lombadas pastel em duas prateleiras, com plantas e outros enfeites.
  const naEstante = lidos.slice().sort((a, b) => (a.tags?.[0] || '').localeCompare(b.tags?.[0] || '') || (a.series || a.author || '').localeCompare(b.series || b.author || '') || (a.seriesNo || 0) - (b.seriesNo || 0));
  const lombada = (b) => { let h = 0; for (const c of b.id + b.title) h = (h * 31 + c.charCodeAt(0)) % 9973; const w = Math.max(18, Math.min(34, Math.round((Number(b.pages) || 280) / 16))); return `<button class="bt-lomb ${PASTEL[h % 6]}${h % 3 === 0 ? ' faixas' : ''}" data-report="${b.id}" style="--w:${w}px;--hh:${78 + h % 20}%" title="${esc(b.title)}${b.author ? ' · ' + esc(b.author) : ''}"><span>${esc(b.title)}</span></button>`; };
  const ENF = ['<span class="bt-enf cato" aria-hidden="true"><i></i><i></i></span>', '<span class="bt-enf caneca" aria-hidden="true"><i></i></span>', '<span class="bt-enf vaso" aria-hidden="true"><i></i><i></i><i></i></span>', '<span class="bt-enf moldura" aria-hidden="true"><i></i></span>', '<span class="bt-enf laco" aria-hidden="true"></span>'];
  const prateleira = (xs, n) => { let h = ''; xs.forEach((b, i) => { h += lombada(b); if (i % 7 === 4) h += ENF[(n + i) % ENF.length]; }); if (xs.length < 5) h += ENF[n % ENF.length] + ENF[(n + 2) % ENF.length]; return `<div class="bt-prateleira"><div class="bt-lombs">${h}</div></div>`; };
  const metade = Math.ceil(naEstante.length / 2);
  const estante = naEstante.length ? prateleira(naEstante.slice(0, metade), 0) + prateleira(naEstante.slice(metade), 1) : prateleira([], 0) + prateleira([], 3);

  // Encontrar um livro: escolhe um e vês a ficha resumida.
  const sel = books.find((b) => b.id === op.achar) || aLer[0] || ultimos[0] || books[0];
  const achar = sel ? `<div class="bt-achar"><select data-lpachar aria-label="Escolher livro">${books.slice().sort((a, b) => a.title.localeCompare(b.title)).map((b) => `<option value="${b.id}"${b.id === sel.id ? ' selected' : ''}>${esc(b.title)}</option>`).join('')}</select>
      <div class="bt-achar-c"><button class="bt-achar-capa" data-report="${sel.id}"><span class="lv-cover">${coverHtml(sel)}</span></button>
        <dl><dt>Título</dt><dd>${esc(sel.title)}</dd><dt>Autor</dt><dd>${esc(sel.author || '—')}</dd>${sel.series ? `<dt>Saga</dt><dd>${esc(sel.series)}${sel.seriesNo ? ' #' + sel.seriesNo : ''}</dd>` : ''}<dt>Estado</dt><dd>${sel.desejo ? 'Desejo' : { lido: 'Lido', 'a-ler': 'A ler', 'por-ler': 'Por ler' }[sel.status]}</dd>${sel.pages ? `<dt>Páginas</dt><dd>${sel.pages}</dd>` : ''}<dt>Formato</dt><dd>${esc(sel.format || 'Papel')}</dd>${sel.end ? `<dt>Acabei</dt><dd>${dataCurta(sel.end)}</dd>` : ''}${sel.rating ? `<dt>Nota</dt><dd class="bt-dd-est">${estrelas(sel.rating)}</dd>` : ''}</dl></div></div>` : '<p class="bt-vazio">Junta o primeiro livro.</p>';

  return `<div class="bt">
    <section class="bt-bloco bt-ano">
      <div class="bt-ano-t"><h2>O meu ano em livros</h2><select data-lpano aria-label="Ano">${anos.map((a) => `<option${a === y ? ' selected' : ''}>${a}</option>`).join('')}</select></div>
      <button class="bt-meta" id="lv-meta" aria-label="Mudar a meta de leitura"><svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="50" class="bg"/><circle cx="60" cy="60" r="50" class="fg" stroke-dasharray="${(pct * 314.2).toFixed(1)} 314.2" transform="rotate(-90 60 60)"/></svg><span><b>${lidosAno.length}<small> / ${meta}</small></b><em>meta de ${y}</em></span></button>
      <div class="bt-meta-barra"><i style="width:${Math.round(pct * 100)}%"></i></div>
      <p class="bt-meta-p">${pct >= 1 ? 'Meta cumprida. Que ano!' : `Faltam ${Math.max(0, meta - lidosAno.length)} livros. Toca no anel para mudar a meta.`}</p>
    </section>
    <section class="bt-bloco bt-numeros">
      ${caixa('p1', 'Livros lidos', lidosAno.length, 'em ' + y)}
      ${caixa('p2', 'Páginas lidas', pags.toLocaleString('pt-PT'))}
      ${caixa('p3', 'Dias por livro', ritmo ? ritmo + ' dias' : '—', 'em média')}
      ${caixa('p4', 'Gasto em livros', eur(gasto))}
      ${caixa('p5', 'Lista de desejos', eur(custoDesejos), desejos.length + (desejos.length === 1 ? ' livro' : ' livros'))}
      ${caixa('p6', 'Nota média', media ? media.toFixed(1).replace('.', ',') + ' ★' : '—')}
      ${caixa('p3', 'Género preferido', genero ? esc(genero[0]) : '—')}
      ${caixa('p1', 'Autor preferido', autor ? esc(autor[0]) : '—')}
      ${caixa('p5', 'Melhor mês', melhorMes >= 0 ? MESES[melhorMes] : '—')}
      ${caixa('p2', 'Saga preferida', saga ? esc(saga[0]) : '—')}
      ${caixa('p4', 'Formato', formato ? esc(formato[0]) : '—')}
      ${caixa('p6', 'A ler agora', aLer.length, porLer.length + ' por ler')}
    </section>
    <section class="bt-bloco bt-graf">${tit('Estrelas')}${barras}${tit('A biblioteca')}${anel}</section>

    <section class="bt-bloco bt-span6">${tit('A ler agora')}${capas(aLer, 'Nenhum livro a ler. Escolhe um da estante.', (b) => { const p = Number(b.pages) || 0, l = lastPage(b); const pc = p ? Math.min(100, Math.round(l / p * 100)) : 0; return capaB(b, `<span class="bt-prog"><i style="width:${pc}%"></i></span>${pc ? pc + '% lido' : 'a começar'}`); })}</section>
    <section class="bt-bloco bt-span6">${tit('Lidos em', `<select data-lpmes aria-label="Mês">${MESES.map((m, i) => `<option value="${i}"${i === mes ? ' selected' : ''}>${m}</option>`).join('')}</select>`)}${capas(doMes, `Nenhum livro acabado em ${MESES[mes]} de ${y}.`)}</section>

    <section class="bt-bloco bt-span7 bt-estante-b">${tit('A minha estante', `<small>${lidos.length} ${lidos.length === 1 ? 'lido' : 'lidos'}</small>`)}<div class="bt-estante">${estante}</div></section>
    <section class="bt-bloco bt-span5">${tit('Quero comprar', `<small>${eur(custoDesejos)}</small>`)}${capas(desejos.slice(0, 8), 'A tua lista de desejos está vazia. Marca «Está na minha lista de desejos» num livro.', (b) => capaB(b, `${b.preco ? eur(b.preco) : ''}${b.prioridade ? ` <span class="bt-prio ${b.prioridade === 'Alta' ? 'alta' : ''}">${b.prioridade}</span>` : ''}`))}</section>

    <section class="bt-bloco bt-span4">${tit('Para breve')}${capas(vemAi, 'Sem lançamentos marcados. Põe a data «Sai a» num livro.', (b) => { const n = dias(k, b.lancamento); return capaB(b, n === 0 ? 'sai hoje' : n === 1 ? 'sai amanhã' : 'sai a ' + dataCurta(b.lancamento)); })}</section>
    <section class="bt-bloco bt-span4">${tit('Últimos lidos')}${capas(ultimos, 'Ainda não acabaste nenhum livro.', (b) => capaB(b, b.end ? dataCurta(b.end) : ''))}</section>
    <section class="bt-bloco bt-span4">${tit('Encontrar um livro')}${achar}</section>

    <section class="bt-bloco bt-span12">${tit('Favoritos', `<small>5 estrelas</small>`)}${capas(favoritos, 'Os livros a que deres 5 estrelas ficam aqui.')}</section>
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
