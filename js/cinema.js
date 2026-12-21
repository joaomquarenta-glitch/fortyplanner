// Separador «Em cartaz» dos Filmes e séries: o que está nos cinemas em Portugal (TMDB, região PT), o que
// vem aí e os cinemas de Lisboa e da Amadora com ligação para as sessões. Quem desenha a página é filmes.js.
// A chave do TMDB fica em settings 'tmdb-key' (cifrada na sincronização); nunca sai daqui a não ser para o TMDB.
//
// Também traz para a biblioteca a lista da antiga secção Cinema. Store 'cinema':
//   'f:<id>' (antigo) {id, tmdb, tipo filme|serie, title, year, poster, overview, status quero|visto|a-ver, rating, data, onde, notas}
//   passa a 'sv:<id>' com id 'tm-m-<tmdb>' / 'tm-s-<tmdb>' (ou 'mao-<id>' sem TMDB). O antigo não se apaga: fica com
//   'migrado', para não voltar a entrar. Havendo chave, filmes.js troca o id 'tm-' pelo do IMDb e junta os repetidos.
import { db } from './db.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const MES3 = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const hoje = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const dlabel = (k) => { if (!k) return ''; const [y, m, d] = k.split('-'); return Number(d) + ' ' + MES3[Number(m) - 1] + (y !== String(new Date().getFullYear()) ? ' ' + y : ''); };
const norm = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const nota1 = (n) => String(n).replace('.', ',');
const IMG = 'https://image.tmdb.org/t/p/';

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

// ---------- itens da biblioteca que não vêm do Stremio ----------
export const semImdb = (id) => /^(tm|mao)-/.test(id);
export const novoItem = (o) => ({ year: '', poster: '', fonte: 'manual', estado: 'quero', nota: 0, notas: '', ctime: new Date().toISOString(), lastWatched: o.estado === 'visto' ? new Date().toISOString() : null, overall: 0, offset: 0, duration: 0, times: 0, flagged: 0, season: 0, episode: 0, hist: {}, ...o });
const deTmdb = (m, tipo = 'filme') => ({ tmdb: m.id, tipo, title: m.title || m.name, orig: m.original_title || m.original_name, year: (m.release_date || m.first_air_date || '').slice(0, 4), estreia: m.release_date || '', poster: m.poster_path ? IMG + 'w342' + m.poster_path : '', bg: m.backdrop_path ? IMG + 'w1280' + m.backdrop_path : '', overview: m.overview || '', nota: m.vote_average ? Math.round(m.vote_average * 10) / 10 : null });
const base = (m) => ({
  id: m.tmdb ? `tm-${m.tipo === 'serie' ? 's' : 'm'}-${m.tmdb}` : 'mao-' + m.id, type: m.tipo === 'serie' ? 'series' : 'movie',
  tmdb: m.tmdb || null, name: m.title || '', orig: m.orig || '', year: String(m.year || ''), poster: m.poster || '', bg: m.bg || '',
  desc: m.overview || '', ...(m.overview ? { descPt: m.overview, descPt2: 1 } : {})
});
export const itemDeTmdb = (m, estado) => novoItem({ ...base(m), estado });

// Junta dois registos do mesmo título. Manda o que já lá estava; o outro só preenche o que falta.
export function funde(old, n, estadoDe) {
  const notas = !n.notas || (old.notas || '').includes(n.notas) ? old.notas || '' : [old.notas, n.notas].filter(Boolean).join('\n\n');
  return {
    ...old, tmdb: old.tmdb || n.tmdb || null, orig: old.orig || n.orig || '', poster: old.poster || n.poster, bg: old.bg || n.bg,
    estado: estadoDe(old) === 'quero' ? n.estado : old.estado, nota: old.nota || n.nota || 0, notas, onde: old.onde || n.onde || '',
    lastWatched: old.lastWatched || n.lastWatched || null, desc: old.desc || n.desc || '',
    ...(!old.descPt2 && n.descPt2 ? { descPt: n.descPt, descPt2: 1 } : {}), oculto: false
  };
}

const anoDe = (y) => parseInt(String(y || ''), 10) || 0;
// O mesmo título na biblioteca: pelo número do TMDB ou, vindo do Stremio, pelo nome e ano.
export function naBiblioteca(m, lista) {
  const type = m.tipo === 'serie' ? 'series' : 'movie';
  const nomes = [norm(m.title), norm(m.orig)].filter(Boolean), ano = anoDe(m.year);
  return lista.find((x) => x.type === type && m.tmdb && x.tmdb === m.tmdb)
    || lista.find((x) => x.type === type && !(x.tmdb && m.tmdb) && ano && Math.abs(anoDe(x.year) - ano) <= 1 && nomes.includes(norm(x.name)));
}

// Passa a lista da antiga secção Cinema para a biblioteca. Devolve a biblioteca já completa.
export async function migraCinema(rows, estadoDe) {
  const lista = rows.filter(([k, v]) => String(k).startsWith('sv:') && v).map(([, v]) => v);
  for (const [k, f] of rows) {
    if (!String(k).startsWith('f:') || !f || !f.id || f.migrado) continue;
    const visto = f.data ? new Date(f.data + 'T12:00') : null;
    const n = novoItem({
      ...base(f), estado: { 'a-ver': 'aver', visto: 'visto' }[f.status] || 'quero', nota: f.rating || 0, notas: f.notas || '', onde: f.onde || '',
      ctime: f.created || new Date().toISOString(), lastWatched: visto && !isNaN(visto) ? visto.toISOString() : null
    });
    const old = lista.find((x) => x.id === n.id) || naBiblioteca(f, lista);
    const x = old ? funde(old, n, estadoDe) : n;
    await db.set('cinema', 'sv:' + x.id, x);
    await db.set('cinema', k, { ...f, migrado: x.id });
    if (old) lista[lista.indexOf(old)] = x; else lista.push(x);
  }
  return lista;
}

// ---------- o separador ----------
// ctx: { lista(), estadoDe, junta(filme, estado), abrir(id), ficha(tipo, idImdb), shell(titulo, html, classe), repinta(), vivo(), comChave() }
export function criaCartaz(ctx) {
  let key = '', cartaz = null, breve = null, erro = '';
  let vista = sessionStorage.getItem('fp-cin-vista') || 'cartaz';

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

  async function carrega(qual = vista) {
    if (!key || qual === 'cinemas') return;
    erro = '';
    try {
      if (qual === 'cartaz' && !cartaz) { const d = await tmdb('/movie/now_playing', { region: 'PT' }); cartaz = (d.results || []).map((m) => deTmdb(m)); }
      if (qual === 'breve' && !breve) { const d = await tmdb('/movie/upcoming', { region: 'PT' }); breve = (d.results || []).map((m) => deTmdb(m)).filter((m) => !m.estreia || m.estreia >= hoje()).sort((a, b) => a.estreia.localeCompare(b.estreia)); }
    } catch (e) { erro = e.message === 'chave' ? 'A chave do TMDB não foi aceite. Confirma-a em «Ligar ao TMDB».' : 'Sem ligação ao TMDB. Tenta outra vez daqui a pouco.'; }
    if (ctx.vivo()) ctx.repinta();
  }
  // Número do IMDb de um título do TMDB (é por ele que o Stremio e as fichas o conhecem).
  async function imdbDe(id, serie) {
    const d = await tmdb(`/${serie ? 'tv' : 'movie'}/${id}/external_ids`);
    return /^tt\d+$/.test(d.imdb_id || '') ? d.imdb_id : null;
  }

  const acha = (id) => [...(cartaz || []), ...(breve || [])].find((x) => x.tmdb === Number(id));
  const meu = (m) => naBiblioteca(m, ctx.lista());
  const etiqueta = (x) => ({ visto: 'Visto', aver: 'A ver', desisti: 'Desisti' }[ctx.estadoDe(x)] || 'Na lista');
  const poster = (m) => (m.poster ? `<img src="${esc(m.poster)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : `<span class="cn-noposter">${esc((m.title || '?').slice(0, 1))}</span>`);

  function ligar() {
    return `<section class="card cn-ligar"><h2>Ver o que está em cartaz</h2>
      <p>A lista vem do TMDB, uma base de dados de filmes gratuita, com os filmes em exibição em Portugal, cartazes e sinopses em português. Precisas de uma chave grátis, criada uma vez:</p>
      <ol><li>Cria conta em <a href="https://www.themoviedb.org/signup" target="_blank" rel="noopener">themoviedb.org</a>.</li><li>Em Definições, API, pede uma chave para uso pessoal.</li><li>Copia a «Chave da API» e cola-a aqui. Fica só na tua app.</li></ol>
      <form class="cn-key" id="cn-key"><input name="k" autocomplete="off" spellcheck="false" placeholder="Cola aqui a chave da API" aria-label="Chave da API do TMDB" required><button class="btn">Ligar</button></form>
      <p class="hint">Enquanto isso, os cinemas de Lisboa e da Amadora estão em «Cinemas».</p></section>`;
  }
  function grelha(list, vazioTxt) {
    if (erro) return `<section class="card cn-msg"><p>${esc(erro)}</p><button class="btn ghost small" data-cn="retry">Tentar outra vez</button> <button class="btn ghost small" data-cn="chave">Ligar ao TMDB</button></section>`;
    if (!list) return '<div class="sec-loading" aria-busy="true"><span></span><span></span><span></span></div>';
    if (!list.length) return `<p class="hint">${vazioTxt}</p>`;
    return `<div class="cn-grid">${list.map((m) => { const l = meu(m); return `<article class="cn-card">
      <button class="cn-poster" data-cn="info" data-id="${m.tmdb}" aria-label="${esc(m.title)}">${poster(m)}${m.nota ? `<span class="cn-nota">${nota1(m.nota)}</span>` : ''}${l ? `<span class="cn-tag">${etiqueta(l)}</span>` : ''}</button>
      <b>${esc(m.title)}</b><small>${vista === 'breve' && m.estreia ? 'Estreia ' + dlabel(m.estreia) : esc(m.year)}</small>
      <div class="cn-acts">${l ? '' : `<button class="btn small" data-cn="quero" data-id="${m.tmdb}">Quero ver</button>`}${vista === 'cartaz' ? `<a class="btn ghost small" href="${sessoes(m.title)}" target="_blank" rel="noopener">Sessões</a>` : ''}</div>
    </article>`; }).join('')}</div><p class="cn-fonte">Dados do <a href="https://www.themoviedb.org/" target="_blank" rel="noopener">TMDB</a>. Este produto usa a API do TMDB mas não é aprovado nem certificado pelo TMDB.</p>`;
  }
  function cinemas() {
    return ['Lisboa', 'Amadora'].map((c) => `<section class="card cn-cines"><h2 class="card-title">${c}</h2><ul>${CINEMAS.filter((x) => x[0] === c).map(([, n, u]) => `<li><a href="${u}" target="_blank" rel="noopener"><b>${esc(n)}</b><span>Ver sessões ›</span></a></li>`).join('')}</ul></section>`).join('') + '<p class="hint">As sessões de cada sala estão no site da cadeia. Num filme em exibição, «Sessões» mostra logo os horários em Lisboa e na Amadora.</p>';
  }
  function html() {
    const corpo = vista === 'cinemas' ? cinemas() : !key ? ligar() : vista === 'breve' ? grelha(breve, 'Sem estreias anunciadas.') : grelha(cartaz, 'Sem filmes em cartaz neste momento.');
    return `<div class="cn"><div class="seg cn-vistas" role="tablist" aria-label="Em cartaz">${[['cartaz', 'Em exibição'], ['breve', 'Brevemente'], ['cinemas', 'Cinemas']].map(([v, l]) => `<button role="tab" data-cn="vista" data-v="${v}" aria-selected="${v === vista}">${l}</button>`).join('')}</div>${corpo}</div>`;
  }

  // Destaque no topo da página: o primeiro filme em exibição com imagem larga.
  function hero() {
    if (!cartaz || !cartaz.length || !key) return null;
    const m = cartaz.find((x) => x.bg && !meu(x)) || cartaz.find((x) => x.bg) || cartaz[0];
    const l = meu(m);
    return {
      bg: m.bg || m.poster,
      html: `<div class="sv-hbg" aria-hidden="true"></div>
      <div class="sv-hin"><p class="sv-eyebrow">Nos cinemas${m.estreia ? ' · estreia ' + dlabel(m.estreia) : ''}</p>
        <h1 class="sv-htit">${esc(m.title)}</h1>
        <p class="sv-hmeta">${m.nota ? `<span class="sv-hstar">TMDB ${nota1(m.nota)}</span>` : ''}${m.year ? `<span>${esc(m.year)}</span>` : ''}${l ? `<span>${etiqueta(l)}</span>` : ''}</p>
        ${m.overview ? `<p class="sv-hdesc">${esc(m.overview.slice(0, 220))}${m.overview.length > 220 ? '…' : ''}</p>` : ''}
        <div class="sv-hbtns"><a class="btn sv-hplay" href="${sessoes(m.title)}" target="_blank" rel="noopener">Ver sessões</a>${l ? '' : `<button class="btn ghost" data-cn="quero" data-id="${m.tmdb}">Quero ver</button>`}<button class="btn ghost" data-cn="info" data-id="${m.tmdb}">Detalhes</button></div></div>
      <div class="sv-hlado">${cartaz.filter((x) => x !== m && x.poster).slice(0, 3).map((x) => `<button class="sv-hmini" data-cn="info" data-id="${x.tmdb}" aria-label="${esc(x.title)}">${poster(x)}</button>`).join('')}</div>`
    };
  }
  // Faixa «Nos cinemas» do Painel.
  function fila() {
    if (!key || !cartaz || !cartaz.length) return '';
    return `<section class="sv-fila"><header><h2>Nos cinemas</h2><button class="sv-link" data-tab="cartaz">Ver todos</button></header><div class="sv-rail">${cartaz.slice(0, 12).map((m) => { const l = meu(m); return `<button class="sv-post" data-cn="info" data-id="${m.tmdb}" aria-label="${esc(m.title)}"><span class="sv-pimg">${m.poster ? poster(m) : ''}<span class="sv-pnome">${esc(m.title)}</span>${l ? `<span class="sv-est e-${ctx.estadoDe(l)}">${etiqueta(l)}</span>` : ''}</span><span class="sv-ptxt"><b>${esc(m.title)}</b><small>${esc([m.year, m.nota ? 'TMDB ' + nota1(m.nota) : ''].filter(Boolean).join(' · '))}</small></span></button>`; }).join('')}</div></section>`;
  }

  function info(m) {
    const l = meu(m), exibe = (cartaz || []).includes(m);
    const d = ctx.shell(m.title, `<div class="sv-dtopo" style="--sv-bg:${m.bg || m.poster ? `url('${esc(m.bg || m.poster)}')` : 'none'}"><div class="sv-dbg"></div>
        <div class="sv-dcab">${m.poster ? `<img class="sv-dpost" src="${esc(m.poster)}" alt="" referrerpolicy="no-referrer">` : ''}<div><h2>${esc(m.title)}</h2><p class="sv-hmeta">${m.nota ? `<span class="sv-hstar">TMDB ${nota1(m.nota)}</span>` : ''}${[m.orig !== m.title ? m.orig : '', m.estreia ? 'estreia ' + dlabel(m.estreia) : m.year].filter(Boolean).map((t) => `<span>${esc(t)}</span>`).join('')}</p></div></div></div>
      <p class="sv-ddesc">${esc(m.overview || 'Sem sinopse em português.')}</p>
      <div class="ig-dlg-actions"><button type="button" class="btn ghost" data-a="ficha">Ficha completa</button><span class="spacer"></span>${exibe ? `<a class="btn ghost" href="${sessoes(m.title)}" target="_blank" rel="noopener">Sessões em Lisboa</a>` : ''}${l ? '<button type="button" class="btn" data-a="abrir">Abrir na biblioteca</button>' : '<button type="button" class="btn ghost" data-a="visto">Já vi</button><button type="button" class="btn" data-a="quero">Quero ver</button>'}</div>`, 'sv-det');
    d.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-a]'); const a = b?.dataset.a; if (!a) return;
      if (a === 'ficha') {
        b.disabled = true;
        const id = await imdbDe(m.tmdb).catch(() => null);
        if (!d.open) return;
        if (!id) { b.textContent = 'Ainda sem ficha'; return; }
        d.close(); ctx.ficha('movie', id); return;
      }
      d.close();
      if (a === 'abrir') ctx.abrir(l.id);
      else { const id = await ctx.junta(m, a); if (a === 'visto' && id && ctx.vivo()) ctx.abrir(id); }
    });
  }

  // Devolve true quando o clique era deste separador.
  function clique(b) {
    const a = b.dataset.cn; if (!a) return false;
    if (a === 'vista') { vista = b.dataset.v; sessionStorage.setItem('fp-cin-vista', vista); erro = ''; ctx.repinta(); carrega(); }
    if (a === 'info') { const m = acha(b.dataset.id); if (m) info(m); }
    if (a === 'quero') { const m = acha(b.dataset.id); if (m) { b.disabled = true; ctx.junta(m, 'quero'); } }
    if (a === 'retry') { cartaz = null; breve = null; erro = ''; ctx.repinta(); carrega(); }
    if (a === 'chave') { key = ''; erro = ''; ctx.repinta(); }
    return true;
  }
  async function submete(e) {
    if (e.target.id !== 'cn-key') return;
    e.preventDefault(); const k = e.target.k.value.trim(); if (!k) return;
    key = k; cartaz = null; breve = null; await db.set('settings', 'tmdb-key', k); ctx.repinta(); await carrega();
    if (!erro) ctx.comChave();
  }

  return {
    async abre() { key = (await db.get('settings', 'tmdb-key').catch(() => '')) || ''; },
    temChave: () => !!key,
    async procura(q) {
      const r = await tmdb('/search/multi', { query: q, region: 'PT' });
      return (r.results || []).filter((m) => m.media_type === 'movie' || m.media_type === 'tv').slice(0, 10).map((m) => deTmdb(m, m.media_type === 'tv' ? 'serie' : 'filme'));
    },
    carrega, imdbDe, html, hero, fila, clique, submete
  };
}
