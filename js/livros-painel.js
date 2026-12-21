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

export function painelHtml(books, meta, coverHtml, spineFn) {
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
  // Palco: estante ilustrada. Em cima, os livros a ler de frente; em baixo, os lidos do ano em lombadas e os lugares que faltam para a meta.
  const vagas = Math.max(0, Math.min(24, meta) - lidosAno.length);
  const frente = aLer.slice(0, 3).map((b, i) => { const p = Number(b.pages) || 0, l = lastPage(b); const pc = p ? Math.min(100, Math.round(l / p * 100)) : 0;
    return `<button class="lp-frente" data-edit="${b.id}" style="--r:${[-4, 3, -2][i]}deg" title="${esc(b.title)}"><span class="lv-cover">${coverHtml(b)}</span><span class="lp-marca" style="--p:${pc}%"><i></i></span><small>${pc ? pc + '%' : 'a começar'}</small></button>`; }).join('');
  const palco = `<section class="lp-palco">
      <div class="lp-palco-t"><span class="eyebrow">A minha estante</span><h2>${lidosAno.length ? `${lidosAno.length} ${lidosAno.length === 1 ? 'livro lido' : 'livros lidos'} em ${y}` : `O meu ${y} em livros`}</h2>
        <p>${vagas ? `Faltam ${vagas} para a meta de ${meta}. ${aLer.length ? 'Estás a ler ' + (aLer.length === 1 ? '«' + esc(aLer[0].title) + '»' : aLer.length + ' livros') + '.' : 'Escolhe o próximo.'}` : `Meta de ${meta} cumprida. Que ano!`}</p>
        <div class="lp-palco-meta"><span style="--p:${Math.round(pct * 100)}%"><i></i></span><b>${Math.round(pct * 100)}%</b></div></div>
      <div class="lp-cena" aria-label="Estante com os livros a ler e os lidos este ano">
        <div class="lp-luzes" aria-hidden="true">${Array.from({ length: 22 }, (_, i) => `<i style="--d:${(i * 0.41) % 2.6}s"></i>`).join('')}</div>
        <div class="lp-prat lp-prat-1"><div class="lp-livros">
          <span class="lp-planta" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span>
          ${frente || '<span class="lp-vazio">Nenhum livro a ler</span>'}
          <span class="lp-vela" aria-hidden="true"><i></i></span>
          <span class="lp-quadro" aria-hidden="true"><i></i></span>
        </div><div class="lp-tabua"></div></div>
        <div class="lp-prat lp-prat-2"><div class="lp-livros lp-lomb">
          ${lidosAno.slice().reverse().map((b) => spineFn ? spineFn(b) : '').join('')}
          ${Array.from({ length: vagas }, (_, i) => `<span class="lp-vaga" style="--hh:${78 + (i * 7) % 18}%" aria-hidden="true"></span>`).join('')}
          <span class="lp-gato" aria-hidden="true"><i></i></span>
        </div><div class="lp-tabua"></div></div>
      </div>
    </section>`;
  const icone = { pag: '<path d="M4 5a2 2 0 0 1 2-2h5v18H6a2 2 0 0 1-2-2zM13 3h5a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-5z"/>', eur: '<path d="M17 6.5A6.5 6.5 0 1 0 17 17.5M4 10h9M4 14h9"/>', est: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>', rel: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3 2"/>', aut: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/>', gen: '<path d="M20 12 12 20l-8-8V4h8z"/><circle cx="8.5" cy="8.5" r="1.5"/>' };
  const tileI = (ic, v, l, s = '') => `<div class="lp-tile"><span class="lp-ti"><svg viewBox="0 0 24 24" aria-hidden="true">${icone[ic]}</svg></span><b>${v}</b><span>${l}</span>${s ? `<small>${s}</small>` : ''}</div>`;
  // Pilhas de livros deitados por mês (cada bloco é um livro acabado).
  const pilhas = porMes.map((n, m) => { const xs = lidosAno.filter((b) => Number(b.end.slice(5, 7)) === m + 1);
    return `<span class="${m === mesAtual ? 'now' : ''}" title="${n} em ${MES3[m]}"><span class="lp-pilha">${xs.map((b, i) => `<i style="--h:${hueOf(b.title + b.author)};--w:${70 + ((i * 37 + b.title.length * 7) % 30)}%"></i>`).join('')}</span><small>${MES3[m][0].toUpperCase()}</small></span>`; }).join('');
  // Cartaz: o livro em destaque, com a capa esbatida por trás, como um cartaz de cinema.
  const dest = aLer[0] || lidosAno[0] || seguir[0];
  let cartaz = '';
  if (dest) {
    const p = Number(dest.pages) || 0, l = lastPage(dest), pc = p ? Math.min(100, Math.round(l / p * 100)) : 0;
    const estado = dest.status === 'a-ler' ? 'A ler agora' : dest.status === 'lido' ? 'Acabaste há pouco' : 'O próximo da lista';
    const img = dest.cover && /^(https?:|data:image\/)/.test(dest.cover) ? dest.cover.replace(/["'()\\]/g, '') : '';
    cartaz = `<section class="lp-cartaz${img ? '' : ' sem-img'}" style="${img ? `--img:url('${img}');` : ''}--h:${hueOf(dest.title + dest.author)}">
      <div class="lp-cartaz-bg" aria-hidden="true"></div>
      <button class="lp-cartaz-capa" data-report="${dest.id}" aria-label="Abrir a ficha de ${esc(dest.title)}"><span class="lv-cover">${coverHtml(dest)}</span></button>
      <div class="lp-cartaz-t">
        <span class="eyebrow">${estado}</span>
        <h2>${esc(dest.title)}</h2>
        <p class="lp-cartaz-a">${esc(dest.author || '')}${dest.series ? ` · <em>${esc(dest.series)}${dest.seriesNo ? ' #' + dest.seriesNo : ''}</em>` : ''}</p>
        ${dest.status === 'a-ler' ? `<div class="lp-cartaz-prog"><span><i style="width:${pc}%"></i></span><b>${pc}%</b>${p ? `<small>página ${l || 0} de ${p}</small>` : ''}</div>` : dest.rating ? `<p class="lp-cartaz-est">${estrelas(dest.rating)}</p>` : ''}
        <div class="lp-cartaz-b"><button class="btn" data-report="${dest.id}">${dest.status === 'a-ler' ? 'Continuar a ler' : 'Abrir a ficha'}</button><button class="btn ghost" data-edit="${dest.id}">Editar</button></div>
      </div>
    </section>`;
  }
  return `<div class="lp">
    ${cartaz}
    ${palco}
    <section class="card lp-topo">
      <div class="lp-meta"><svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="52" class="bg"/><circle cx="60" cy="60" r="52" class="fg" stroke-dasharray="${(pct * C).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 60 60)"/></svg>
        <div><b>${lidosAno.length}<small>/${meta}</small></b><span>livros em ${y}</span></div></div>
      <div class="lp-tiles">
        ${tileI('pag', pags.toLocaleString('pt-PT'), 'páginas lidas', 'este ano')}
        ${tileI('eur', eur(gastoAno), 'gastos em livros', gastoTotal > gastoAno ? 'no total: ' + eur(gastoTotal) : 'este ano')}
        ${tileI('est', media ? media.toFixed(1).replace('.', ',') + ' ★' : '—', 'média de estrelas', notas.length ? notas.length + ' avaliados' : '')}
        ${tileI('rel', ritmo ? ritmo + ' dias' : '—', 'por livro, em média', 'do início ao fim')}
        ${tileI('aut', autor ? esc(autor[0]) : '—', 'autor mais lido', autor ? autor[1] + (autor[1] === 1 ? ' livro' : ' livros') : '')}
        ${tileI('gen', genero ? esc(genero[0]) : '—', 'género favorito', genero ? genero[1] + (genero[1] === 1 ? ' livro' : ' livros') : '')}
      </div>
      <div class="lp-meses lp-meses-p" role="img" aria-label="Livros acabados por mês em ${y}">${pilhas}</div>
    </section>
    ${aLer.length > 3 ? fila('A ler agora', aLer, 'Nenhum livro a ler. Escolhe um da lista «Quero ler a seguir».', (b) => { const p = Number(b.pages) || 0, l = lastPage(b); return capa(b, coverHtml, `<span class="lp-prog"><i style="width:${p ? Math.min(100, Math.round(l / p * 100)) : 0}%"></i></span><small class="lp-cap">${p && l ? Math.round(l / p * 100) + '%' : 'a começar'}</small>`); }) : ''}
    ${fila('Lidos em ' + y, lidosAno, 'Quando acabares um livro, aparece aqui com as tuas estrelas.', (b) => capa(b, coverHtml, `<small class="lp-cap">${esc(b.author || '')}</small>`))}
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
