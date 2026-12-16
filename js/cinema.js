// Cinema: o que está em cartaz em Portugal (TMDB, região PT), o que vem aí, a minha lista
// (quero ver, vistos, séries) e os cinemas de Lisboa e da Amadora com ligação para as sessões.
// Store 'cinema': 'f:<id>' {id, tmdb, tipo filme|serie, title, orig, year, poster, overview, status quero|visto|a-ver, rating, data, onde, notas}
// A chave do TMDB fica em settings 'tmdb-key' (cifrada na sincronização); nunca sai daqui a não ser para o TMDB.
import { db } from './db.js';
import { vibra } from './toque.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2));
const MES3 = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const hoje = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const dlabel = (k) => { if (!k) return ''; const [y, m, d] = k.split('-'); return Number(d) + ' ' + MES3[Number(m) - 1] + (y !== String(new Date().getFullYear()) ? ' ' + y : ''); };
const IMG = 'https://image.tmdb.org/t/p/';
const stars = (n) => '★'.repeat(n || 0) + '☆'.repeat(5 - (n || 0));

// Cinemas de Lisboa e Amadora (páginas oficiais das cadeias, onde estão as sessões de cada sala).
export const CINEMAS = [
  ['Lisboa', 'Cinemas NOS Amoreiras', 'https://cinemas.nos.pt/'],
  ['Lisboa', 'Cinemas NOS Colombo', 'https://cinemas.nos.pt/'],
  ['Lisboa', 'Cinemas NOS Vasco da Gama', 'https://cinemas.nos.pt/'],
  ['Lisboa', 'Cinemas NOS Alvaláxia', 'https://cinemas.nos.pt/'],
  ['Lisboa', 'UCI El Corte Inglés', 'https://www.ucicinemas.pt/'],
  ['Lisboa', 'Cinema City Alvalade', 'https://www.cinemacity.pt/'],
  ['Lisboa', 'Cinema City Campo Pequeno', 'https://www.cinemacity.pt/'],
  ['Lisboa', 'Cinema Ideal', 'https://www.cinemaideal.pt/'],
  ['Lisboa', 'Cinema Nimas', 'https://www.medeiafilmes.com/'],
  ['Amadora', 'UCI Ubbo', 'https://www.ucicinemas.pt/'],
  ['Amadora', 'Cinemas NOS Dolce Vita Tejo', 'https://cinemas.nos.pt/']
];
const sessoes = (t) => 'https://www.google.com/search?q=' + encodeURIComponent(`${t} sessões cinema Lisboa Amadora`);

export function renderCinema(main) {
  let disposed = false;
  let lista = [], key = '', cartaz = null, breve = null, erro = '';
  const st = { tab: sessionStorage.getItem('fp-cin-tab') || 'cartaz', filtro: 'quero' };
  main.innerHTML = `<div class="cn">
    <div class="page-head cn-head">
      <div><h1 class="title">Cinema</h1><div class="subtitle">O que está em cartaz, o que quero ver e o que já vi.</div></div>
      <div class="wk-head-actions">
        <div class="seg" role="tablist" aria-label="Vista">${[['cartaz', 'Em cartaz'], ['breve', 'Brevemente'], ['lista', 'A minha lista'], ['cinemas', 'Cinemas']].map(([v, l]) => `<button role="tab" data-tab="${v}">${l}</button>`).join('')}</div>
        <button class="btn" id="cn-add">Juntar filme ou série</button>
      </div>
    </div>
    <div id="cn-body"></div>
  </div>
  <div class="toast" id="cn-toast" role="status" aria-live="polite"></div>`;
  const $ = (s) => main.querySelector(s);
  const toast = (m) => { const t = $('#cn-toast'); if (!t) return; t.textContent = m; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 2400); };

  async function tmdb(path, params = {}) {
    const u = new URL('https://api.themoviedb.org/3' + path);
    Object.entries({ language: 'pt-PT', ...params }).forEach(([k, v]) => u.searchParams.set(k, v));
    const v4 = key.length > 40;
    if (!v4) u.searchParams.set('api_key', key);
    const cacheK = 'fp-tmdb:' + path + JSON.stringify(params);
    try { const c = JSON.parse(sessionStorage.getItem(cacheK) || 'null'); if (c && Date.now() - c.t < 3 * 3600e3) return c.d; } catch (e) { /* sem cache */ }
    const r = await fetch(u, v4 ? { headers: { Authorization: 'Bearer ' + key } } : {});
    if (r.status === 401) throw new Error('chave');
    if (!r.ok) throw new Error('rede');
    const d = await r.json();
    try { sessionStorage.setItem(cacheK, JSON.stringify({ t: Date.now(), d })); } catch (e) { /* cheio */ }
    return d;
  }
  const doTmdb = (m, tipo = 'filme') => ({ tmdb: m.id, tipo, title: m.title || m.name, orig: m.original_title || m.original_name, year: (m.release_date || m.first_air_date || '').slice(0, 4), estreia: m.release_date || '', poster: m.poster_path ? IMG + 'w342' + m.poster_path : '', overview: m.overview || '', nota: m.vote_average ? Math.round(m.vote_average * 10) / 10 : null });

  async function load() {
    const [all, k] = await Promise.all([db.all('cinema').catch(() => []), db.get('settings', 'tmdb-key').catch(() => '')]);
    if (disposed) return;
    lista = all.map(([, v]) => v).filter((v) => v && v.id);
    key = k || '';
    paint();
    if (key && (st.tab === 'cartaz' || st.tab === 'breve')) carregaTmdb();
  }
  async function carregaTmdb() {
    erro = '';
    try {
      if (st.tab === 'cartaz' && !cartaz) { const d = await tmdb('/movie/now_playing', { region: 'PT' }); cartaz = (d.results || []).map((m) => doTmdb(m)); }
      if (st.tab === 'breve' && !breve) { const d = await tmdb('/movie/upcoming', { region: 'PT' }); breve = (d.results || []).map((m) => doTmdb(m)).filter((m) => !m.estreia || m.estreia >= hoje()).sort((a, b) => a.estreia.localeCompare(b.estreia)); }
    } catch (e) { erro = e.message === 'chave' ? 'A chave do TMDB não foi aceite. Confirma-a em «Ligar ao TMDB».' : 'Sem ligação. Tenta outra vez daqui a pouco.'; }
    paint();
  }

  const naLista = (tmdbId) => lista.find((x) => x.tmdb && x.tmdb === tmdbId);
  const poster = (m) => m.poster ? `<img src="${esc(m.poster)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : `<span class="cn-noposter">${esc((m.title || '?').slice(0, 1))}</span>`;

  function ligar() {
    return `<section class="card cn-ligar"><h2>Ver o que está em cartaz</h2>
      <p>A lista vem do TMDB, uma base de dados de filmes gratuita, com os filmes em exibição em Portugal, cartazes e sinopses em português. Precisas de uma chave grátis, criada uma vez:</p>
      <ol><li>Cria conta em <a href="https://www.themoviedb.org/signup" target="_blank" rel="noopener">themoviedb.org</a>.</li><li>Em Definições, API, pede uma chave para uso pessoal.</li><li>Copia a «Chave da API» e cola-a aqui. Fica só na tua app.</li></ol>
      <form class="cn-key" id="cn-key"><input name="k" autocomplete="off" spellcheck="false" placeholder="Cola aqui a chave da API" aria-label="Chave da API do TMDB" required><button class="btn">Ligar</button></form>
      <p class="hint">Enquanto isso, os cinemas de Lisboa e da Amadora estão no separador «Cinemas».</p></section>`;
  }

  function grelha(list, vazioTxt) {
    if (erro) return `<section class="card cn-msg"><p>${esc(erro)}</p><button class="btn ghost small" data-retry="1">Tentar outra vez</button> <button class="btn ghost small" data-chave="1">Ligar ao TMDB</button></section>`;
    if (!list) return '<div class="sec-loading" aria-busy="true"><span></span><span></span><span></span></div>';
    if (!list.length) return `<p class="hint">${vazioTxt}</p>`;
    return `<div class="cn-grid">${list.map((m) => { const l = naLista(m.tmdb); return `<article class="cn-card">
      <button class="cn-poster" data-info="${m.tmdb}">${poster(m)}${m.nota ? `<span class="cn-nota">${String(m.nota).replace('.', ',')}</span>` : ''}${l ? `<span class="cn-tag">${l.status === 'visto' ? 'Visto' : 'Na lista'}</span>` : ''}</button>
      <b>${esc(m.title)}</b><small>${st.tab === 'breve' && m.estreia ? 'Estreia ' + dlabel(m.estreia) : esc(m.year)}</small>
      <div class="cn-acts">${l ? '' : `<button class="btn small" data-quero="${m.tmdb}">Quero ver</button>`}${st.tab === 'cartaz' ? `<a class="btn ghost small" href="${sessoes(m.title)}" target="_blank" rel="noopener">Sessões</a>` : ''}</div>
    </article>`; }).join('')}</div><p class="cn-fonte">Dados do <a href="https://www.themoviedb.org/" target="_blank" rel="noopener">TMDB</a>. Este produto usa a API do TMDB mas não é aprovado nem certificado pelo TMDB.</p>`;
  }

  function minhaLista() {
    const ano = String(new Date().getFullYear());
    const vistosAno = lista.filter((x) => x.status === 'visto' && (x.data || '').startsWith(ano)).length;
    const F = [['quero', 'Quero ver'], ['a-ver', 'A ver (séries)'], ['visto', 'Vistos']];
    const list = lista.filter((x) => x.status === st.filtro).sort((a, b) => st.filtro === 'visto' ? String(b.data).localeCompare(String(a.data)) : String(b.created).localeCompare(String(a.created)));
    return `<div class="cn-lhead"><div class="seg seg-mini" role="tablist" aria-label="Lista">${F.map(([v, l]) => `<button role="tab" data-filtro="${v}" aria-selected="${st.filtro === v}">${l} · ${lista.filter((x) => x.status === v).length}</button>`).join('')}</div><span class="hint">${vistosAno} ${vistosAno === 1 ? 'visto' : 'vistos'} em ${ano}</span></div>
      ${list.length ? `<div class="cn-rows">${list.map((x) => `<button class="card cn-row" data-edit="${x.id}"><span class="cn-mini">${poster(x)}</span><span class="cn-row-t"><b>${esc(x.title)}</b><small>${[x.tipo === 'serie' ? 'Série' : 'Filme', x.year, x.status === 'visto' && x.data ? 'visto a ' + dlabel(x.data) : '', x.onde].filter(Boolean).map(esc).join(' · ')}</small>${x.rating ? `<em aria-label="${x.rating} de 5">${stars(x.rating)}</em>` : ''}</span></button>`).join('')}</div>`
        : `<section class="card lv-empty"><h2>${st.filtro === 'visto' ? 'Ainda nada visto' : 'Lista vazia'}</h2><p>Carrega em «Quero ver» num filme em cartaz, ou junta um filme ou uma série que te recomendaram.</p><button class="btn" data-novo="1">Juntar filme ou série</button></section>`}`;
  }

  function cinemas() {
    return ['Lisboa', 'Amadora'].map((c) => `<section class="card cn-cines"><h2 class="card-title">${c}</h2><ul>${CINEMAS.filter((x) => x[0] === c).map(([, n, u]) => `<li><a href="${u}" target="_blank" rel="noopener"><b>${esc(n)}</b><span>Ver sessões ›</span></a></li>`).join('')}</ul></section>`).join('') + '<p class="hint">As sessões de cada sala estão no site da cadeia. Num filme em cartaz, «Sessões» mostra logo os horários em Lisboa e na Amadora.</p>';
  }

  function paint() {
    if (disposed) return;
    main.querySelectorAll('[data-tab]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === st.tab)));
    const body = $('#cn-body');
    if (st.tab === 'cartaz') body.innerHTML = key ? grelha(cartaz, 'Sem filmes em cartaz neste momento.') : ligar();
    else if (st.tab === 'breve') body.innerHTML = key ? grelha(breve, 'Sem estreias anunciadas.') : ligar();
    else if (st.tab === 'lista') body.innerHTML = minhaLista();
    else body.innerHTML = cinemas();
  }

  // ---- janelas ----
  function shell(title, html) {
    const d = document.createElement('dialog'); d.className = 'ig-dialog card lx-dialog cn-dlg'; d.setAttribute('aria-label', title);
    d.innerHTML = `<form method="dialog" class="lx-cf" autocomplete="off"><h2>${esc(title)}</h2>${html}</form>`;
    document.body.appendChild(d); d.addEventListener('close', () => setTimeout(() => d.remove(), 300)); d.showModal(); return d;
  }
  async function guardar(x) { await db.set('cinema', 'f:' + x.id, x); }
  async function quero(m) { const x = { ...m, id: uid(), status: 'quero', created: new Date().toISOString() }; await guardar(x); lista.push(x); vibra('leve'); toast('Juntei à lista «Quero ver».'); paint(); }

  function info(tmdbId) {
    const m = [...(cartaz || []), ...(breve || [])].find((x) => x.tmdb === tmdbId); if (!m) return;
    const l = naLista(tmdbId);
    const d = shell(m.title, `<div class="cn-info">${m.poster ? `<img src="${esc(m.poster)}" alt="" referrerpolicy="no-referrer">` : ''}<div><p class="hint">${esc([m.orig !== m.title ? m.orig : '', m.estreia ? 'estreia ' + dlabel(m.estreia) : m.year, m.nota ? 'nota TMDB ' + String(m.nota).replace('.', ',') : ''].filter(Boolean).join(' · '))}</p><p>${esc(m.overview || 'Sem sinopse em português.')}</p></div></div>
      <div class="ig-dlg-actions"><a class="btn ghost" href="${sessoes(m.title)}" target="_blank" rel="noopener">Sessões em Lisboa</a><span class="spacer"></span>${l ? `<button type="button" class="btn" data-a="abrir">Abrir na lista</button>` : '<button type="button" class="btn ghost" data-a="visto">Já vi</button><button type="button" class="btn" data-a="quero">Quero ver</button>'}</div>`);
    d.addEventListener('click', async (e) => {
      const a = e.target.closest('[data-a]')?.dataset.a; if (!a) return;
      d.close();
      if (a === 'quero') quero(m);
      if (a === 'visto') { const x = { ...m, id: uid(), status: 'visto', data: hoje(), onde: 'Cinema', created: new Date().toISOString() }; await guardar(x); lista.push(x); editar(x); }
      if (a === 'abrir') editar(l);
    });
  }

  function editar(x) {
    const novo = !x;
    x = x || { tipo: 'filme', status: 'quero', title: '', year: '', rating: 0, data: '', onde: '', notas: '' };
    const d = shell(novo ? 'Juntar filme ou série' : x.title, `
      ${novo && key ? `<label>Procurar no TMDB<input name="q" placeholder="Título, ex.: Pensa Num Número" autocomplete="off"></label><div class="cn-res" id="cn-res"></div>` : ''}
      <div class="row2"><label>Título<input name="title" maxlength="120" required value="${esc(x.title)}"></label><label>Tipo<select name="tipo"><option value="filme"${x.tipo !== 'serie' ? ' selected' : ''}>Filme</option><option value="serie"${x.tipo === 'serie' ? ' selected' : ''}>Série</option></select></label></div>
      <div class="row2"><label>Estado<select name="status"><option value="quero"${x.status === 'quero' ? ' selected' : ''}>Quero ver</option><option value="a-ver"${x.status === 'a-ver' ? ' selected' : ''}>A ver</option><option value="visto"${x.status === 'visto' ? ' selected' : ''}>Visto</option></select></label><label>Ano<input name="year" inputmode="numeric" maxlength="4" value="${esc(x.year)}"></label></div>
      <div class="row2"><label>Visto a<input type="date" name="data" value="${esc(x.data)}"></label><label>Onde<input name="onde" maxlength="40" list="cn-onde" value="${esc(x.onde)}" placeholder="Cinema, Netflix…"><datalist id="cn-onde"><option>Cinema</option><option>Netflix</option><option>HBO Max</option><option>Disney+</option><option>Prime Video</option><option>Apple TV+</option><option>Filmin</option><option>RTP Play</option><option>Televisão</option></datalist></label></div>
      <div><span class="lbl">A minha nota</span><div class="cn-stars" role="radiogroup" aria-label="Nota">${[1, 2, 3, 4, 5].map((n) => `<button type="button" role="radio" data-n="${n}" aria-checked="${x.rating === n}" aria-label="${n} de 5">${n <= (x.rating || 0) ? '★' : '☆'}</button>`).join('')}</div></div>
      <label>Notas<textarea name="notas" rows="3" maxlength="2000" placeholder="O que achaste, quem recomendou…">${esc(x.notas)}</textarea></label>
      <div class="ig-dlg-actions">${novo ? '' : '<button type="button" class="btn danger" data-a="del">Apagar</button>'}<span class="spacer"></span><button type="button" class="btn ghost" data-a="cancel">Cancelar</button><button type="submit" class="btn">Guardar</button></div>`);
    const f = d.querySelector('form'); let rating = x.rating || 0; let escolhido = null;
    const pintaStars = () => d.querySelectorAll('.cn-stars button').forEach((b) => { const n = Number(b.dataset.n); b.textContent = n <= rating ? '★' : '☆'; b.setAttribute('aria-checked', String(n === rating)); });
    f.status.addEventListener('change', () => { if (f.status.value === 'visto' && !f.data.value) f.data.value = hoje(); });
    if (f.q) {
      let t;
      f.q.addEventListener('input', () => { clearTimeout(t); t = setTimeout(async () => {
        const q = f.q.value.trim(); const box = d.querySelector('#cn-res'); if (q.length < 2) { box.innerHTML = ''; return; }
        try { const r = await tmdb('/search/multi', { query: q, region: 'PT' }); const res = (r.results || []).filter((m) => m.media_type === 'movie' || m.media_type === 'tv').slice(0, 6);
          box.innerHTML = res.map((m, i) => { const z = doTmdb(m, m.media_type === 'tv' ? 'serie' : 'filme'); return `<button type="button" class="cn-resb" data-i="${i}">${z.poster ? `<img src="${esc(z.poster.replace('w342', 'w92'))}" alt="" referrerpolicy="no-referrer">` : '<span></span>'}<b>${esc(z.title)}</b><small>${z.tipo === 'serie' ? 'Série' : 'Filme'}${z.year ? ' · ' + z.year : ''}</small></button>`; }).join('') || '<p class="hint">Nada encontrado.</p>';
          box.onclick = (e) => { const b = e.target.closest('[data-i]'); if (!b) return; const m = res[Number(b.dataset.i)]; escolhido = doTmdb(m, m.media_type === 'tv' ? 'serie' : 'filme'); f.title.value = escolhido.title; f.year.value = escolhido.year; f.tipo.value = escolhido.tipo; box.querySelectorAll('.cn-resb').forEach((x2) => x2.classList.toggle('on', x2 === b)); };
        } catch (e) { box.innerHTML = '<p class="hint">Não consegui procurar agora. Escreve o título à mão.</p>'; }
      }, 350); });
    }
    d.addEventListener('click', async (e) => {
      const s = e.target.closest('[data-n]'); if (s) { rating = Number(s.dataset.n) === rating ? 0 : Number(s.dataset.n); pintaStars(); return; }
      const a = e.target.closest('[data-a]')?.dataset.a;
      if (a === 'cancel') d.close();
      if (a === 'del' && confirm('Apagar da lista?')) { await db.del('cinema', 'f:' + x.id); d.close(); load(); }
    });
    f.addEventListener('submit', async (e) => {
      e.preventDefault();
      const nx = { ...x, ...(escolhido || {}), id: x.id || uid(), created: x.created || new Date().toISOString(), title: f.title.value.trim(), tipo: f.tipo.value, status: f.status.value, year: f.year.value.trim(), data: f.data.value, onde: f.onde.value.trim(), rating, notas: f.notas.value };
      if (nx.status === 'visto' && x.status !== 'visto') vibra('feito');
      await guardar(nx); d.close(); st.filtro = nx.status; st.tab = 'lista'; sessionStorage.setItem('fp-cin-tab', 'lista'); toast('Guardado.'); load();
    });
    (f.q || f.title).focus();
  }

  const onClick = async (e) => {
    const b = e.target.closest('button'); if (!b || !main.contains(b)) return;
    if (b.dataset.tab) { st.tab = b.dataset.tab; sessionStorage.setItem('fp-cin-tab', st.tab); paint(); if (key) carregaTmdb(); return; }
    if (b.id === 'cn-add' || b.dataset.novo) { editar(null); return; }
    if (b.dataset.filtro) { st.filtro = b.dataset.filtro; paint(); return; }
    if (b.dataset.edit) { editar(lista.find((x) => x.id === b.dataset.edit)); return; }
    if (b.dataset.info) { info(Number(b.dataset.info)); return; }
    if (b.dataset.quero) { const m = [...(cartaz || []), ...(breve || [])].find((x) => x.tmdb === Number(b.dataset.quero)); if (m) quero(m); return; }
    if (b.dataset.retry) { cartaz = null; breve = null; carregaTmdb(); paint(); return; }
    if (b.dataset.chave) { key = ''; paint(); }
  };
  const onSubmit = async (e) => {
    if (e.target.id !== 'cn-key') return;
    e.preventDefault(); const k = e.target.k.value.trim(); if (!k) return;
    key = k; cartaz = null; breve = null; await db.set('settings', 'tmdb-key', k); paint(); carregaTmdb();
  };
  main.addEventListener('click', onClick); main.addEventListener('submit', onSubmit);
  load();
  return () => { disposed = true; main.removeEventListener('click', onClick); main.removeEventListener('submit', onSubmit); };
}
