// Filmes e séries: o que está nos cinemas e a tua biblioteca do Stremio (o que vês, onde ficaste, quantas horas), com fichas
// do Cinemeta (géneros, ano, elenco, realização, nota IMDb), a tua nota e notas, e análises.
// O separador «Em cartaz» (cinemas em Portugal) está em cinema.js.
// Store 'cinema': 'sv:<id IMDb>' {id, type movie|series, name, poster, bg, logo, year, genres[], runtime, imdb,
//   director[], cast[], country, desc, descPt, temporadas[], lastWatched, ctime, overall, offset, duration, times,
//   flagged, season, episode, videoId, fonte stremio|manual, estado null|visto|aver|quero|desisti, nota 0-5, notas,
//   hist {AAAA-MM: ms}, oculto, metaAt, tmdb, onde}. Sem número do IMDb, o id é 'tm-m-<tmdb>', 'tm-s-<tmdb>' ou 'mao-<id>'.
// Ligação: a palavra-passe vai só para api.strem.io e nunca é guardada. Fica só a chave de sessão (authKey)
// em localStorage 'fp-stremio', neste aparelho (não é sincronizada).
import { db } from './db.js';
import { vibra } from './toque.js';
import { atualizaEpisodios, estadoDe, novosEpisodios, proximosDe, segue } from './episodios.js';
import { sugereHtml, ligaSugere } from './sv-sugere.js';
import { ligaGeneros } from './sv-generos.js';
import { fotosPessoas, abrePessoa, abreObra, traduz as traduzPT } from './sv-pessoa.js';
import { criaCartaz, migraCinema, funde, itemDeTmdb, naBiblioteca, novoItem, semImdb } from './cinema.js';

const API = 'https://api.strem.io/api/';
const META = 'https://v3-cinemeta.strem.io';
const LS = 'fp-stremio';
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const url = (u) => (typeof u === 'string' && /^https:\/\/[^\s"'()<>\\]+$/.test(u) ? u : '');
const MES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const MES3 = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const DIAS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const mesK = (d) => { const x = d ? new Date(d) : new Date(); return isNaN(x) ? mesK() : x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0'); };
const num = (n, c = 0) => Number(n || 0).toLocaleString('pt-PT', { maximumFractionDigits: c, minimumFractionDigits: c });
const GEN = { Action: 'Ação', Adventure: 'Aventura', Animation: 'Animação', Biography: 'Biografia', Comedy: 'Comédia', Crime: 'Crime', Documentary: 'Documentário', Drama: 'Drama', Family: 'Família', Fantasy: 'Fantasia', History: 'História', Horror: 'Terror', Music: 'Música', Musical: 'Musical', Mystery: 'Mistério', Romance: 'Romance', 'Sci-Fi': 'Ficção científica', 'Science Fiction': 'Ficção científica', Sport: 'Desporto', Thriller: 'Thriller', War: 'Guerra', Western: 'Western', 'Reality-TV': 'Reality', 'Talk-Show': 'Talk-show', 'Game-Show': 'Concurso', News: 'Notícias', 'Film-Noir': 'Film noir', Short: 'Curta', 'Action & Adventure': 'Ação', Kids: 'Infantil', Soap: 'Novela' };
const gen = (g) => GEN[g] || g;
const ESTADOS = [['aver', 'A ver'], ['visto', 'Visto'], ['quero', 'Quero ver'], ['desisti', 'Desisti']];
const ESTL = Object.fromEntries(ESTADOS);

// ---------- Stremio ----------
export function conta() { try { return JSON.parse(localStorage.getItem(LS) || 'null'); } catch (e) { return null; } }
async function api(metodo, body) {
  let r;
  try { r = await fetch(API + metodo, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); } catch (e) { throw new Error('rede'); }
  let d = null; try { d = await r.json(); } catch (e) { /* resposta vazia */ }
  if (d && d.error) { const m = String(d.error.message || d.error); const err = new Error(/session/i.test(m) ? 'sessao' : /facebook/i.test(m) ? 'facebook' : /password|passw/i.test(m) ? 'pass' : /user|email|not found/i.test(m) ? 'user' : m); throw err; }
  if (!r.ok || !d) throw new Error('rede');
  return d.result;
}
export async function stremioLogin(email, password) {
  const res = await api('login', { type: 'Login', email, password, facebook: false });
  if (!res || !res.authKey) throw new Error('user');
  const c = { authKey: res.authKey, email: res.user?.email || email, at: 0 };
  localStorage.setItem(LS, JSON.stringify(c));
  return c;
}
export async function stremioLogout() {
  const c = conta(); localStorage.removeItem(LS);
  if (c?.authKey) { try { await api('logout', { type: 'Logout', authKey: c.authKey }); } catch (e) { /* já saiu */ } }
}
async function biblioteca(authKey) {
  const r = await api('datastoreGet', { type: 'DatastoreGet', authKey, collection: 'libraryItem', ids: [], all: true });
  return Array.isArray(r) ? r : [];
}

// Junta um item do Stremio ao registo local, sem perder a nota, as notas, o estado escolhido nem a ficha.
function junta(raw, old) {
  const s = raw.state || {};
  const iso = (v) => (v ? new Date(v).toISOString() : null);
  const novo = {
    id: raw._id, type: raw.type === 'series' ? 'series' : 'movie', name: raw.name || old?.name || '',
    poster: url(raw.poster) || old?.poster || '',
    lastWatched: iso(s.lastWatched) || old?.lastWatched || null, ctime: iso(raw._ctime) || old?.ctime || null,
    overall: Number(s.overallTimeWatched) || 0, offset: Number(s.timeOffset) || 0, duration: Number(s.duration) || 0,
    times: Number(s.timesWatched) || 0, flagged: Number(s.flaggedWatched) || 0,
    season: Number(s.season) || 0, episode: Number(s.episode) || 0, videoId: s.video_id || s.videoId || null,
    removed: !!raw.removed, temp: !!raw.temp, fonte: 'stremio'
  };
  const hist = { ...(old?.hist || {}) };
  const delta = novo.overall - (old?.overall || 0);
  if (delta > 0) { const k = mesK(novo.lastWatched || novo.ctime); hist[k] = (hist[k] || 0) + delta; }
  // Dias em que se viu alguma coisa (o Stremio só guarda o último): a Revisão precisa deles.
  const dias = [...new Set([...(old?.dias || []), ...[old?.lastWatched, delta > 0 ? novo.lastWatched : null].filter(Boolean).map((d) => diaK(new Date(d)))])].sort().slice(-400);
  return { estado: null, nota: 0, notas: '', ...(old || {}), ...novo, hist, dias };
}
const mesmo = (a, b) => ['name', 'poster', 'lastWatched', 'overall', 'offset', 'duration', 'times', 'flagged', 'season', 'episode', 'removed', 'temp'].every((k) => a?.[k] === b?.[k]);

// ---------- Cinemeta (fichas grátis, sem chave) ----------
async function meta(type, id) {
  const r = await fetch(`${META}/meta/${type}/${encodeURIComponent(id)}.json`);
  if (!r.ok) throw new Error('rede');
  return (await r.json()).meta || null;
}
function comMeta(x, m) {
  if (!m) return { ...x, metaAt: Date.now() };
  const temporadas = [];
  (m.videos || []).forEach((v) => { const s = Number(v.season) || 0; if (s > 0) temporadas[s - 1] = (temporadas[s - 1] || 0) + 1; });
  const rt = parseInt(m.runtime, 10);
  return {
    ...x, name: x.name || m.name, poster: x.poster || url(m.poster), bg: url(m.background) || x.bg || '', logo: url(m.logo) || x.logo || '',
    year: String(m.releaseInfo || m.year || x.year || ''), genres: (m.genres || m.genre || []).slice(0, 6),
    runtime: isNaN(rt) ? (x.runtime || 0) : rt, imdb: parseFloat(m.imdbRating) || x.imdb || 0,
    director: (m.director || []).slice(0, 4), cast: (m.cast || []).slice(0, 8), country: m.country || '',
    desc: m.description || x.desc || '', temporadas: temporadas.map((n) => n || 0), metaAt: Date.now(), ...(x.type === 'series' ? { prox: proximosDe(m), epAt: Date.now() } : {})
  };
}
async function procura(q) {
  const tipos = await Promise.all(['movie', 'series'].map(async (t) => {
    try { const r = await fetch(`${META}/catalog/${t}/top/search=${encodeURIComponent(q)}.json`); if (!r.ok) return []; return ((await r.json()).metas || []).slice(0, 6).map((m) => ({ ...m, type: t })); } catch (e) { return []; }
  }));
  return tipos.flat();
}

// ---------- contas ----------
export { estadoDe };
function progresso(x) {
  const e = estadoDe(x);
  if (e === 'visto') return 1;
  if (x.type === 'movie') return x.duration ? Math.min(1, x.offset / x.duration) : 0;
  const t = x.temporadas || []; const tot = t.reduce((a, b) => a + b, 0);
  if (!tot || !x.season) return 0;
  return Math.min(1, (t.slice(0, x.season - 1).reduce((a, b) => a + b, 0) + x.episode) / tot);
}
const horasDe = (x) => (x.overall ? x.overall / 3.6e6 : (estadoDe(x) === 'visto' && x.type === 'movie' && x.runtime ? x.runtime / 60 : 0));
function onde(x) {
  if (x.type === 'series') return x.season ? `T${x.season} · E${x.episode}` : '';
  if (x.duration && x.offset) { const f = Math.max(0, Math.round((x.duration - x.offset) / 60000)); return f ? `faltam ${f} min` : ''; }
  return '';
}
const quando = (iso) => { if (!iso) return ''; const d = new Date(iso); const dias = Math.floor((Date.now() - d) / 864e5); return dias <= 0 ? 'hoje' : dias === 1 ? 'ontem' : dias < 7 ? `há ${dias} dias` : `${d.getDate()} ${MES3[d.getMonth()]}${d.getFullYear() !== new Date().getFullYear() ? ' ' + d.getFullYear() : ''}`; };
const linkApp = (x) => (semImdb(x.id) ? `stremio:///search?search=${encodeURIComponent(x.orig || x.name)}` : `stremio:///detail/${x.type}/${encodeURIComponent(x.id)}`);
const linkWeb = (x) => `https://web.stremio.com/#/detail/${x.type}/${encodeURIComponent(x.id)}`;
const pessoasLinks = (arr) => arr.map((n) => `<button type="button" class="sv-plink" data-abrepessoa="${esc(n)}">${esc(n)}</button>`).join(', ');
const diaK = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const anoN = (x) => parseInt(String(x.year || ''), 10) || 0;
const conta1 = (arr) => { const m = new Map(); arr.forEach((k) => k && m.set(k, (m.get(k) || 0) + 1)); return [...m].sort((a, b) => b[1] - a[1]); };

export function renderFilmes(main) {
  let disposed = false;
  let lista = [];
  const st = { tab: sessionStorage.getItem('fp-sv-tab') || 'painel', est: 'todos', gen: '', ord: 'recente', q: '', syncing: false };
  main.innerHTML = `<div class="sv">
    <section class="sv-hero" id="sv-hero" aria-label="Destaque"></section>
    <div class="sv-bar">
      <div class="seg sv-abas" role="tablist" aria-label="Vista">${[['painel', 'Painel'], ['cartaz', 'Em cartaz'], ['filmes', 'Filmes'], ['series', 'Séries'], ['quero', 'Quero ver'], ['sugere', 'Sugestões'], ['analises', 'Análises']].map(([v, l]) => `<button role="tab" data-tab="${v}">${l}</button>`).join('')}</div>
      <div class="sv-acts"><button class="btn ghost small" id="sv-add">Juntar à mão</button><button class="btn small sv-conta" id="sv-conta"></button></div>
    </div>
    <div id="sv-body"></div>
  </div>
  <div class="toast" id="sv-toast" role="status" aria-live="polite"></div>`;
  const $ = (s) => main.querySelector(s);
  const toast = (m) => { const t = $('#sv-toast'); if (!t) return; t.textContent = m; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 2800); };
  const visiveis = () => lista.filter((x) => !x.oculto && !(x.removed && !x.temp && !x.overall && !x.times && !x.estado));

  async function load() {
    const [rows] = await Promise.all([db.all('cinema'), cart.abre()]);
    if (disposed) return;
    lista = await migraCinema(rows, estadoDe);
    if (disposed) return;
    paint();
    if (st.tab === 'cartaz') cart.carrega(); else if (st.tab === 'painel') cart.carrega('cartaz');
    const c = conta();
    if (c && Date.now() - (c.at || 0) > 30 * 60e3) sincroniza(true);
    else enriquece();
  }

  async function sincroniza(calado) {
    const c = conta(); if (!c || st.syncing) return;
    st.syncing = true; paintConta();
    try {
      const itens = await biblioteca(c.authKey);
      if (disposed) return;
      const porId = new Map(lista.map((x) => [x.id, x]));
      let mud = 0;
      for (const raw of itens) {
        if (!raw || !raw._id || !/^(movie|series)$/.test(raw.type)) continue;
        const old = porId.get(raw._id);
        if (old && old.fonte === 'stremio' && mesmo(old, junta(raw, old))) continue;
        const x = junta(raw, old);
        porId.set(x.id, x); await db.set('cinema', 'sv:' + x.id, x); mud++;
      }
      lista = [...porId.values()];
      localStorage.setItem(LS, JSON.stringify({ ...c, at: Date.now() }));
      if (!calado || mud) toast(mud ? `Stremio sincronizado: ${mud} ${mud === 1 ? 'título atualizado' : 'títulos atualizados'}.` : 'Já estava tudo em dia.');
    } catch (e) {
      if (e.message === 'sessao') { localStorage.removeItem(LS); toast('A sessão do Stremio terminou. Liga outra vez.'); }
      else toast('Não consegui falar com o Stremio agora. Tenta daqui a pouco.');
    }
    st.syncing = false;
    if (!disposed) { paint(); enriquece(); }
  }

  // Vai buscar as fichas que faltam, poucas de cada vez, e redesenha aos bocados.
  let enriquecendo = false;
  async function enriquece() {
    if (enriquecendo) return; enriquecendo = true;
    const velho = (x) => (semImdb(x.id) ? x.id.startsWith('tm-') && cart.temChave() && (!x.metaAt || Date.now() - x.metaAt > 7 * 864e5) : !x.metaAt || Date.now() - x.metaAt > (x.type === 'series' && estadoDe(x) === 'aver' ? 7 : 45) * 864e5);
    const fila = visiveis().filter(velho).sort((a, b) => String(b.lastWatched || '').localeCompare(String(a.lastWatched || ''))).slice(0, 80);
    let feitos = 0;
    const trabalha = async () => {
      while (fila.length && !disposed) {
        const x = fila.shift();
        if (semImdb(x.id)) { try { await comImdb(x); } catch (e) { /* sem rede: fica para a próxima */ } if (++feitos % 8 === 0 && !disposed && !document.querySelector('dialog[open]')) paint(); continue; }
        try { const m = await meta(x.type, x.id); const nx = comMeta(lista.find((y) => y.id === x.id) || x, m); await db.set('cinema', 'sv:' + nx.id, nx); lista = lista.map((y) => (y.id === nx.id ? nx : y)); } catch (e) { /* sem rede: fica para a próxima */ }
        if (++feitos % 8 === 0 && !disposed && !document.querySelector('dialog[open]')) paint();
      }
    };
    await Promise.all([trabalha(), trabalha(), trabalha()]);
    enriquecendo = false;
    if (feitos && !disposed && !document.querySelector('dialog[open]')) paint();
    const n = await atualizaEpisodios(); if (n && !disposed) { const novas = new Map((await db.all('cinema')).filter(([k]) => String(k).startsWith('sv:')).map(([, x]) => [x.id, x])); lista = lista.map((x) => (segue(x) && novas.has(x.id) ? { ...x, prox: novas.get(x.id).prox, epAt: novas.get(x.id).epAt } : x)); if (!document.querySelector('dialog[open]')) paint(); }
  }

  // Um título do TMDB passa a usar o número do IMDb: ganha ficha e junta-se ao mesmo título vindo do Stremio.
  async function comImdb(x) {
    const id = await cart.imdbDe(x.tmdb, x.type === 'series');
    x = lista.find((y) => y.id === x.id); if (!x) return;
    if (!id) { const nx = { ...x, metaAt: Date.now() }; await db.set('cinema', 'sv:' + nx.id, nx); lista = lista.map((y) => (y.id === nx.id ? nx : y)); return; }
    const old = lista.find((y) => y.id === id);
    let nx = old ? funde(old, x, estadoDe) : { ...x, id };
    if (!nx.metaAt || !old) { try { nx = comMeta(nx, await meta(nx.type, id)); } catch (e) { /* a ficha vem depois */ } }
    await db.set('cinema', 'sv:' + id, nx); await db.del('cinema', 'sv:' + x.id);
    lista = lista.filter((y) => y.id !== x.id && y.id !== id).concat(nx);
  }
  // Junta à biblioteca um filme ou série do TMDB. Devolve o id com que ficou.
  async function juntaTmdb(m, estado) {
    let x = itemDeTmdb(m, estado);
    try { const id = await cart.imdbDe(m.tmdb, m.tipo === 'serie'); if (id) x = comMeta({ ...x, id }, await meta(x.type, id)); } catch (e) { /* sem ficha por agora */ }
    const old = lista.find((y) => y.id === x.id) || naBiblioteca(m, lista);
    if (old) x = funde(old, x, estadoDe);
    await db.set('cinema', 'sv:' + x.id, x); lista = lista.filter((y) => y.id !== x.id).concat(x);
    vibra(estado === 'visto' ? 'feito' : 'leve'); toast(estado === 'visto' ? `Marquei «${x.name}» como visto.` : `Juntei «${x.name}» a Quero ver.`); paint();
    return x.id;
  }

  // ---------- desenho ----------
  const img = (u, cls = '', alt = '') => (url(u) ? `<img class="${cls}" src="${esc(url(u))}" alt="${esc(alt)}" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.remove()">` : '');
  const barra = (p) => (p > 0 && p < 1 ? `<span class="sv-prog"><i style="width:${Math.round(p * 100)}%"></i></span>` : '');
  const estrelas = (n) => (n ? `<span class="sv-minhas" aria-label="A minha nota: ${n} de 5">${'★'.repeat(n)}</span>` : '');

  function poster(x) {
    const e = estadoDe(x);
    return `<button class="sv-post" data-det="${esc(x.id)}" aria-label="${esc(x.name)}">
      <span class="sv-pimg">${img(x.poster)}<span class="sv-pnome">${esc(x.name)}</span>${x.imdb ? `<span class="sv-imdb">★ ${num(x.imdb, 1)}</span>` : ''}<span class="sv-est e-${e}">${ESTL[e]}</span>${barra(progresso(x))}</span>
      <span class="sv-ptxt"><b>${esc(x.name)}</b><small>${esc([anoN(x) || '', x.type === 'series' ? 'Série' : 'Filme', onde(x)].filter(Boolean).join(' · '))}</small>${estrelas(x.nota)}</span></button>`;
  }
  function cartao(x) {
    return `<button class="sv-cont" data-det="${esc(x.id)}" aria-label="${esc(x.name)}">
      <span class="sv-cimg">${img(x.bg || x.poster)}${x.logo ? img(x.logo, 'sv-clogo', x.name) : `<span class="sv-ctit">${esc(x.name)}</span>`}<span class="sv-play" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg></span></span>
      <span class="sv-ctxt"><b>${esc(x.name)}</b><small>${esc([onde(x), quando(x.lastWatched)].filter(Boolean).join(' · '))}</small></span>${barra(progresso(x)) || '<span class="sv-prog"><i style="width:2%"></i></span>'}</button>`;
  }
  // Próximos episódios: os que saíram e ainda não foram vistos, e os dos próximos 30 dias.
  const diaEp = (g) => { const n = Math.round((new Date(g.k + 'T12:00') - new Date(diaK(new Date()) + 'T12:00')) / 864e5); return n === 0 ? 'Hoje' : n === 1 ? 'Amanhã' : n === -1 ? 'Saiu ontem' : n < 0 ? `Saiu há ${-n} dias` : n < 7 ? ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'][g.d.getDay()] : `${g.d.getDate()} ${MES3[g.d.getMonth()]}`; };
  const cartaoEp = (g) => `<button class="sv-cont sv-ep${g.k <= diaK(new Date()) ? ' ja' : ''}" data-det="${esc(g.x.id)}" aria-label="${esc(`${g.x.name}, ${g.txt}, ${diaEp(g)}`)}">
      <span class="sv-cimg">${img(g.x.bg || g.x.poster)}${g.x.logo ? img(g.x.logo, 'sv-clogo', g.x.name) : `<span class="sv-ctit">${esc(g.x.name)}</span>`}<span class="sv-epd">${diaEp(g)}</span></span>
      <span class="sv-ctxt"><b>${esc(g.x.name)}</b><small>${esc([g.txt, g.nome].filter(Boolean).join(' · '))}</small></span></button>`;
  const proximos = (v) => { const vistas = new Set(); return novosEpisodios(v).filter((g) => g.d < Date.now() + 30 * 864e5 && (g.saiu || !vistas.has(g.x.id)) && (g.saiu || vistas.add(g.x.id))).slice(0, 16); };
  const fila = (titulo, itens, fn = poster, extra = '') => (itens.length ? `<section class="sv-fila"><header><h2>${titulo}</h2>${extra}</header><div class="sv-rail">${itens.map(fn).join('')}</div></section>` : '');

  function paintConta() {
    const b = $('#sv-conta'); if (!b) return;
    const c = conta();
    b.innerHTML = c ? `<span class="sv-dot${st.syncing ? ' on' : ''}"></span>${st.syncing ? 'A sincronizar…' : 'Stremio ligado'}` : 'Ligar ao Stremio';
    b.classList.toggle('ghost', !!c);
  }

  function paintHero() {
    const h = $('#sv-hero'); const v = visiveis();
    const nosCinemas = st.tab === 'cartaz' && cart.hero();
    if (nosCinemas) { h.className = 'sv-hero'; h.style.setProperty('--sv-bg', url(nosCinemas.bg) ? `url("${url(nosCinemas.bg)}")` : 'none'); h.innerHTML = nosCinemas.html; return; }
    const ord = [...v].sort((a, b) => String(b.lastWatched || '').localeCompare(String(a.lastWatched || '')));
    const cont = ord.filter((x) => estadoDe(x) === 'aver');
    const x = cont[0] || ord.find((y) => y.lastWatched) || ord[0];
    if (!x) {
      h.className = 'sv-hero vazio';
      h.innerHTML = `<div class="sv-hfundo" aria-hidden="true"><span></span><span></span><span></span><span></span><span></span><span></span></div>
        <div class="sv-hin"><p class="sv-eyebrow">Filmes e séries</p><h1 class="sv-htit">Tudo o que vês, num só sítio.</h1>
        <p class="sv-hdesc">Liga a tua conta do Stremio e a app traz a tua biblioteca: onde ficaste em cada série, o que já viste, quantas horas, os teus géneros e as tuas notas.</p>
        <div class="sv-hbtns"><button class="btn" data-ligar="1">Ligar ao Stremio</button><button class="btn ghost" data-novo="1">Juntar à mão</button></div></div>`;
      return;
    }
    const p = progresso(x);
    const meta1 = [anoN(x) || '', (x.genres || []).slice(0, 2).map(gen).join(', '), x.type === 'movie' && x.runtime ? `${Math.floor(x.runtime / 60) ? Math.floor(x.runtime / 60) + ' h ' : ''}${x.runtime % 60} min` : x.type === 'series' && x.temporadas?.length ? `${x.temporadas.length} ${x.temporadas.length === 1 ? 'temporada' : 'temporadas'}` : ''].filter(Boolean);
    h.className = 'sv-hero';
    h.style.setProperty('--sv-bg', url(x.bg || x.poster) ? `url("${url(x.bg || x.poster)}")` : 'none');
    h.innerHTML = `<div class="sv-hbg" aria-hidden="true"></div>
      <div class="sv-hin">
        <p class="sv-eyebrow">${estadoDe(x) === 'aver' ? 'Continuar a ver' : 'Visto recentemente'}${x.lastWatched ? ' · ' + quando(x.lastWatched) : ''}</p>
        ${x.logo ? `<h1 class="sv-htit sv-hlogo"><img src="${esc(x.logo)}" alt="${esc(x.name)}" referrerpolicy="no-referrer" onerror="this.parentNode.textContent=this.alt"></h1>` : `<h1 class="sv-htit">${esc(x.name)}</h1>`}
        <p class="sv-hmeta">${x.imdb ? `<span class="sv-hstar">IMDb ${num(x.imdb, 1)}</span>` : ''}${meta1.map((m) => `<span>${esc(m)}</span>`).join('')}</p>
        ${p > 0 && p < 1 ? `<div class="sv-hprog"><span class="sv-prog"><i style="width:${Math.round(p * 100)}%"></i></span><small>${esc(onde(x) || Math.round(p * 100) + '%')}</small></div>` : ''}
        ${x.desc ? `<p class="sv-hdesc">${esc((x.descPt || x.desc).slice(0, 220))}${(x.descPt || x.desc).length > 220 ? '…' : ''}</p>` : ''}
        <div class="sv-hbtns"><a class="btn sv-hplay" href="${esc(linkApp(x))}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>${estadoDe(x) === 'aver' ? 'Continuar no Stremio' : 'Abrir no Stremio'}</a><button class="btn ghost" data-det="${esc(x.id)}">Detalhes</button></div>
      </div>
      <div class="sv-hlado">${cont.slice(1, 4).map((y) => `<button class="sv-hmini" data-det="${esc(y.id)}" aria-label="${esc(y.name)}">${img(y.poster)}${barra(progresso(y))}</button>`).join('')}</div>`;
  }

  function kpis(v) {
    const vistos = v.filter((x) => estadoDe(x) === 'visto');
    const filmes = vistos.filter((x) => x.type === 'movie').length;
    const series = v.filter((x) => x.type === 'series' && ['visto', 'aver'].includes(estadoDe(x))).length;
    const horas = v.reduce((a, x) => a + horasDe(x), 0);
    const ano = String(new Date().getFullYear());
    const horasAno = v.reduce((a, x) => a + Object.entries(x.hist || {}).filter(([k]) => k.startsWith(ano)).reduce((s, [, ms]) => s + ms, 0), 0) / 3.6e6;
    const notas = vistos.filter((x) => x.imdb); const media = notas.length ? notas.reduce((a, x) => a + x.imdb, 0) / notas.length : 0;
    const g = conta1(v.filter((x) => estadoDe(x) !== 'quero').flatMap((x) => x.genres || []))[0];
    const k = [['Filmes vistos', num(filmes), 'k1'], ['Séries', num(series), 'k2'], ['Horas a ver', num(horas), 'k3'], [`Horas em ${ano}`, num(horasAno), 'k4'], ['IMDb médio', media ? num(media, 1) : '–', 'k5'], ['Género favorito', g ? gen(g[0]) : '–', 'k6']];
    return `<div class="sv-kpis">${k.map(([l, n, c]) => `<div class="sv-kpi ${c}"><b>${esc(n)}</b><span>${l}</span></div>`).join('')}</div>`;
  }

  function painel(v) {
    const ord = [...v].sort((a, b) => String(b.lastWatched || '').localeCompare(String(a.lastWatched || '')));
    const cont = ord.filter((x) => estadoDe(x) === 'aver');
    const vistos = ord.filter((x) => estadoDe(x) === 'visto' && x.lastWatched);
    const quero = [...v].filter((x) => estadoDe(x) === 'quero').sort((a, b) => String(b.ctime || '').localeCompare(String(a.ctime || '')));
    const gens = conta1(v.flatMap((x) => x.genres || [])).slice(0, 10);
    const melhores = [...v].filter((x) => x.nota >= 4 || (estadoDe(x) === 'visto' && x.imdb >= 8)).sort((a, b) => (b.nota - a.nota) || (b.imdb - a.imdb)).slice(0, 14);
    const c = conta();
    return `${kpis(v)}
      ${fila('Continuar a ver', cont.slice(0, 14), cartao)}
      ${fila('Próximos episódios', proximos(v), cartaoEp)}
      ${cart.fila()}
      ${fila('Vistos recentemente', vistos.slice(0, 16))}
      ${gens.length ? `<section class="sv-fila"><header><h2>Por género</h2></header><div class="sv-gens">${gens.map(([g, n], i) => `<button class="sv-gen g${i % 6}" data-gen="${esc(g)}"><span><b>${esc(gen(g))}</b><i></i></span><small>${n}</small></button>`).join('')}</div></section>` : ''}
      ${fila('Quero ver', quero.slice(0, 16), poster, `<button class="sv-link" data-tab="quero">Ver todos</button>`)}
      ${fila('Os melhores', melhores)}
      <p class="sv-rodape">${c ? `Ligado ao Stremio como ${esc(c.email)}${c.at ? ' · sincronizado ' + quando(new Date(c.at).toISOString()).replace('hoje', 'hoje às ' + new Date(c.at).toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' })) : ''} · <button class="sv-link" data-sync="1">Sincronizar agora</button>` : 'As fichas vêm do Cinemeta (grátis). Liga o Stremio para trazer a tua biblioteca automaticamente.'}</p>`;
  }

  function grelha(v, tipo) {
    let xs = v.filter((x) => (tipo === 'quero' ? estadoDe(x) === 'quero' : x.type === tipo));
    const gensAll = conta1(xs.flatMap((x) => x.genres || [])).map(([g]) => g);
    if (tipo !== 'quero' && st.est !== 'todos') xs = xs.filter((x) => estadoDe(x) === st.est);
    if (st.gen) xs = xs.filter((x) => (x.genres || []).includes(st.gen));
    if (st.q) { const q = st.q.toLowerCase(); xs = xs.filter((x) => [x.name, ...(x.cast || []), ...(x.director || [])].join(' ').toLowerCase().includes(q)); }
    const ords = { recente: (a, b) => String(b.lastWatched || b.ctime || '').localeCompare(String(a.lastWatched || a.ctime || '')), imdb: (a, b) => (b.imdb || 0) - (a.imdb || 0), nota: (a, b) => (b.nota || 0) - (a.nota || 0) || (b.imdb || 0) - (a.imdb || 0), ano: (a, b) => anoN(b) - anoN(a), nome: (a, b) => a.name.localeCompare(b.name, 'pt') };
    xs.sort(ords[st.ord] || ords.recente);
    const cont = (e) => v.filter((x) => x.type === tipo && (e === 'todos' || estadoDe(x) === e)).length;
    return `<div class="sv-filtros">
      ${tipo !== 'quero' ? `<div class="sv-chips" role="group" aria-label="Estado">${[['todos', 'Todos'], ...ESTADOS].map(([e, l]) => `<button class="sv-chip${st.est === e ? ' on' : ''}" data-est="${e}">${l}<small>${cont(e)}</small></button>`).join('')}</div>` : ''}
      <div class="sv-fdir">
        <label class="sv-q"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg><input id="sv-q" type="search" placeholder="Título, ator, realizador…" value="${esc(st.q)}" aria-label="Procurar"></label>
        <select id="sv-gen" aria-label="Género"><option value="">Todos os géneros</option>${gensAll.map((g) => `<option value="${esc(g)}"${st.gen === g ? ' selected' : ''}>${esc(gen(g))}</option>`).join('')}</select>
        <select id="sv-ord" aria-label="Ordenar">${[['recente', 'Vistos há menos tempo'], ['imdb', 'Nota IMDb'], ['nota', 'A minha nota'], ['ano', 'Ano'], ['nome', 'Nome']].map(([o, l]) => `<option value="${o}"${st.ord === o ? ' selected' : ''}>${l}</option>`).join('')}</select>
      </div></div>
      ${xs.length ? `<div class="sv-grelha">${xs.map(poster).join('')}</div>` : `<div class="sv-vazio"><p>${v.length ? 'Nada com estes filtros.' : 'Ainda não tens nada aqui.'}</p>${v.length ? '' : '<button class="btn" data-ligar="1">Ligar ao Stremio</button>'}</div>`}`;
  }

  function barras(dados, fmt = (n) => num(n)) {
    const max = Math.max(1, ...dados.map((d) => d[1]));
    return `<div class="sv-barras">${dados.map(([l, n, on]) => `<div class="sv-bcol${on ? ' on' : ''}"><span class="sv-bval">${n ? esc(fmt(n)) : ''}</span><span class="sv-bh" style="--h:${Math.max(n ? 4 : 0, Math.round((n / max) * 100))}%"></span><small>${esc(l)}</small></div>`).join('')}</div>`;
  }
  function donut(fatias) {
    const tot = fatias.reduce((a, f) => a + f[1], 0) || 1; let acc = 0;
    const C = 2 * Math.PI * 42;
    const arcs = fatias.map(([, n], i) => { const len = (n / tot) * C; const s = `<circle r="42" cx="60" cy="60" class="d${i}" stroke-dasharray="${len.toFixed(2)} ${(C - len).toFixed(2)}" stroke-dashoffset="${(-acc).toFixed(2)}"/>`; acc += len; return s; }).join('');
    return `<div class="sv-donut"><svg viewBox="0 0 120 120" role="img" aria-label="Géneros"><g transform="rotate(-90 60 60)">${arcs}</g><text x="60" y="58" text-anchor="middle" class="t1">${tot}</text><text x="60" y="74" text-anchor="middle" class="t2">títulos</text></svg>
      <ul>${fatias.map(([l, n], i) => `<li><i class="d${i}"></i>${esc(l)}<b>${Math.round((n / tot) * 100)}%</b></li>`).join('')}</ul></div>`;
  }
  function perfil(v, vistos) {
    const fH = v.filter((x) => x.type === 'movie').reduce((a, x) => a + horasDe(x), 0);
    const sH = v.filter((x) => x.type === 'series').reduce((a, x) => a + horasDe(x), 0);
    const g = (conta1(vistos.flatMap((x) => x.genres || []))[0] || [])[0];
    const T = { Crime: ['Detetive de sofá', 'Não há mistério que te escape: crime e investigação são a tua casa.'], Thriller: ['Detetive de sofá', 'Gostas de tensão até ao último minuto.'], Mystery: ['Detetive de sofá', 'Pistas, reviravoltas e um culpado no fim: é contigo.'], Horror: ['Coração de aço', 'O terror não te assusta, chama-te.'], Comedy: ['Caçador de gargalhadas', 'Vês para te rires, e fazes bem.'], 'Sci-Fi': ['Viajante de mundos', 'Futuro, espaço e outras realidades são o teu destino.'], Fantasy: ['Viajante de mundos', 'Dragões, magia e reinos inventados.'], Drama: ['Alma de drama', 'Histórias fortes e personagens que ficam contigo.'], Animation: ['Criança grande', 'A animação não tem idade, e tu sabes disso.'], Documentary: ['Curioso do real', 'Preferes a vida real a qualquer guião.'], Action: ['Adrenalina pura', 'Explosões, perseguições e heróis improváveis.'], Romance: ['Romântico assumido', 'Uma boa história de amor nunca falha.'] };
    const [t, d] = T[g] || ['Espectador eclético', 'Vês de tudo um pouco, sem preconceitos.'];
    const anos = vistos.map(anoN).filter(Boolean).sort((a, b) => a - b);
    const med = anos.length ? anos[Math.floor(anos.length / 2)] : 0;
    const recentes = anos.filter((a) => a >= new Date().getFullYear() - 2).length / (anos.length || 1);
    const ritmo = sH > fH * 1.5 ? 'Maratonista de séries: passas mais horas em séries do que em filmes.' : fH > sH * 1.5 ? 'Gente de cinema: os filmes ganham às séries.' : 'Equilibrado entre filmes e séries.';
    const epoca = med && med < 1995 ? 'Tens alma clássica: metade do que vês é anterior a ' + (med + 1) + '.' : recentes > 0.55 ? 'Estás sempre em dia com as estreias.' : med ? `O ano do meio do que vês é ${med}.` : '';
    return `<div class="sv-perfil"><span class="sv-pbadge" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M3 6h18v13H3z M3 10h18 M7 6l2 4 M12 6l2 4 M17 6l2 4"/></svg></span><div><p class="sv-eyebrow">O teu perfil</p><h3>${esc(t)}</h3><p>${esc(d)}</p><p class="hint">${esc(ritmo)} ${esc(epoca)}</p></div></div>`;
  }

  function analises(v) {
    if (!v.length) return '<div class="sv-vazio"><p>As análises aparecem quando tiveres filmes ou séries.</p><button class="btn" data-ligar="1">Ligar ao Stremio</button></div>';
    const ano = new Date().getFullYear();
    const vistos = v.filter((x) => ['visto', 'aver'].includes(estadoDe(x)));
    const meses = []; const d0 = new Date(); d0.setDate(1);
    for (let i = 11; i >= 0; i--) { const d = new Date(d0.getFullYear(), d0.getMonth() - i, 1); const k = mesK(d); meses.push([MES3[d.getMonth()], v.reduce((a, x) => a + ((x.hist || {})[k] || 0), 0) / 3.6e6, i === 0]); }
    const g = conta1(vistos.flatMap((x) => x.genres || []));
    const fatias = g.slice(0, 5).map(([k, n]) => [gen(k), n]); const resto = g.slice(5).reduce((a, x) => a + x[1], 0); if (resto) fatias.push(['Outros', resto]);
    const dec = conta1(vistos.map((x) => { const a = anoN(x); return a ? Math.floor(a / 10) * 10 : 0; })).sort((a, b) => a[0] - b[0]).map(([d, n]) => [`${String(d).slice(2)}s`, n]);
    const dias = [1, 2, 3, 4, 5, 6, 0].map((w) => [DIAS[w], vistos.filter((x) => x.lastWatched && new Date(x.lastWatched).getDay() === w).length]);
    const dirs = conta1(vistos.filter((x) => x.type === 'movie').flatMap((x) => x.director || [])).filter(([, n]) => n > 0).slice(0, 6);
    const atores = conta1(vistos.flatMap((x) => (x.cast || []).slice(0, 5))).slice(0, 8);
    const fH = v.filter((x) => x.type === 'movie').reduce((a, x) => a + horasDe(x), 0); const sH = v.filter((x) => x.type === 'series').reduce((a, x) => a + horasDe(x), 0);
    const pf = Math.round((fH / ((fH + sH) || 1)) * 100);
    const doAno = v.filter((x) => Object.keys(x.hist || {}).some((k) => k.startsWith(String(ano))) || (x.lastWatched || '').startsWith(String(ano)));
    const hAno = v.reduce((a, x) => a + Object.entries(x.hist || {}).filter(([k]) => k.startsWith(String(ano))).reduce((s, [, ms]) => s + ms, 0), 0) / 3.6e6;
    const topSerie = [...doAno].filter((x) => x.type === 'series').sort((a, b) => horasDe(b) - horasDe(a))[0];
    const topFilme = [...doAno].filter((x) => x.type === 'movie').sort((a, b) => (b.nota - a.nota) || (b.imdb - a.imdb))[0];
    const revistos = v.filter((x) => x.times > 1).sort((a, b) => b.times - a.times).slice(0, 6);
    const comNota = v.filter((x) => x.nota && x.imdb); const dif = comNota.length ? comNota.reduce((a, x) => a + (x.nota * 2 - x.imdb), 0) / comNota.length : null;
    const lista2 = (arr) => (arr.length ? `<ol class="sv-top">${arr.map(([n, c], i) => `<li><button class="sv-tbtn" data-abrepessoa="${esc(n)}"><span class="sv-foto" data-pessoa="${esc(n)}" aria-hidden="true">${esc(n.slice(0, 1))}<i>${i + 1}</i></span><span class="sv-tnome">${esc(n)}</span><b>${c} ${c === 1 ? 'título' : 'títulos'}</b></button></li>`).join('')}</ol>` : '<p class="hint">Aparece quando houver fichas com elenco.</p>');
    return `<section class="sv-wrap">
        <div class="sv-wbg" aria-hidden="true">${doAno.slice(0, 12).map((x) => img(x.poster)).join('')}</div>
        <div class="sv-win"><p class="sv-eyebrow">O teu ${ano} em filmes e séries</p>
          <div class="sv-wnums"><div><b>${num(hAno)}</b><span>horas</span></div><div><b>${doAno.filter((x) => x.type === 'movie').length}</b><span>filmes</span></div><div><b>${doAno.filter((x) => x.type === 'series').length}</b><span>séries</span></div></div>
          <p class="sv-wtxt">${topSerie ? `A série que mais te prendeu foi <b>${esc(topSerie.name)}</b>. ` : ''}${topFilme ? `O filme em destaque: <b>${esc(topFilme.name)}</b>. ` : ''}${g[0] ? `O teu género: <b>${esc(gen(g[0][0]))}</b>.` : ''}</p></div>
      </section>
      <div class="sv-an">
        <section class="card sv-ac sv-a2"><h3>Horas por mês</h3>${barras(meses, (n) => num(n, n < 10 ? 1 : 0))}<p class="hint">Conta a partir do momento em que ligaste o Stremio a esta app; o histórico anterior fica no mês do último visionamento.</p></section>
        <section class="card sv-ac">${perfil(v, vistos)}</section>
        <section class="card sv-ac"><h3>Géneros</h3>${fatias.length ? donut(fatias) : '<p class="hint">As fichas ainda estão a chegar.</p>'}</section>
        <section class="card sv-ac"><h3>Filmes ou séries</h3><div class="sv-split"><span style="width:${pf}%"></span></div><div class="sv-splitl"><span><b>${num(fH)} h</b> filmes</span><span><b>${num(sH)} h</b> séries</span></div>
          ${dif !== null ? `<h3 class="sv-mt">As tuas notas e o IMDb</h3><p class="sv-big">${dif >= 0 ? '+' : ''}${num(dif, 1)}</p><p class="hint">${Math.abs(dif) < 0.5 ? 'Concordas quase sempre com o IMDb.' : dif > 0 ? 'Dás notas mais generosas do que o IMDb.' : 'És mais exigente do que o IMDb.'}</p>` : ''}</section>
        <section class="card sv-ac"><h3>Décadas</h3>${dec.length ? barras(dec) : '<p class="hint">Sem dados.</p>'}</section>
        <section class="card sv-ac"><h3>Dia da semana</h3>${barras(dias)}<p class="hint">Pelo último visionamento de cada título.</p></section>
        <section class="card sv-ac"><h3>Realizadores</h3>${lista2(dirs)}</section>
        <section class="card sv-ac"><h3>Atores que mais vês</h3>${lista2(atores)}</section>
        ${revistos.length ? `<section class="card sv-ac sv-a3"><h3>Os que viste mais de uma vez</h3><div class="sv-rail">${revistos.map((x) => poster(x).replace('</b>', `</b><em>${x.times}×</em>`)).join('')}</div></section>` : ''}
      </div>`;
  }

  function paint() {
    if (disposed) return;
    const v = visiveis();
    paintHero(); paintConta();
    main.querySelectorAll('.sv-abas [data-tab]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === st.tab)));
    const body = $('#sv-body');
    const foco = document.activeElement?.id === 'sv-q' ? document.activeElement.selectionStart : null;
    if (st.tab === 'painel') { body.innerHTML = painel(v); ligaGeneros(body.querySelector('.sv-gens'), v); }
    else if (st.tab === 'cartaz') body.innerHTML = cart.html();
    else if (st.tab === 'filmes') body.innerHTML = grelha(v, 'movie');
    else if (st.tab === 'series') body.innerHTML = grelha(v, 'series');
    else if (st.tab === 'quero') body.innerHTML = grelha(v, 'quero');
    else if (st.tab === 'sugere') { body.innerHTML = `<div id="svs-root">${sugereHtml(v.length > 0, gen)}</div>`; ligaSugere(body.firstElementChild, { lista: visiveis, estadoDe, junta: juntaSugestao, abrir: preVer, repinta: paint, fotos: fotosPessoas }); }
    else body.innerHTML = analises(v);
    fotosPessoas(body);
    if (foco !== null) { const q = $('#sv-q'); if (q) { q.focus(); q.setSelectionRange(foco, foco); } }
  }

  // ---------- janelas ----------
  function shell(title, html, cls = '') {
    const d = document.createElement('dialog'); d.className = 'ig-dialog card lx-dialog sv-dlg ' + cls; d.setAttribute('aria-label', title);
    d.innerHTML = `<form method="dialog" class="lx-cf" autocomplete="off">${html}</form>`;
    document.body.appendChild(d); d.addEventListener('close', () => setTimeout(() => d.remove(), 300)); d.showModal(); return d;
  }

  function ligar() {
    const c = conta();
    if (c) {
      const d = shell('Stremio', `<h2>Stremio</h2><p>Ligado como <b>${esc(c.email)}</b>.</p><p class="hint">${visiveis().filter((x) => x.fonte === 'stremio').length} títulos da tua biblioteca${c.at ? ' · última sincronização ' + new Date(c.at).toLocaleString('pt-PT', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : ''}. A app só lê a biblioteca, não muda nada no Stremio.</p>
        <div class="ig-dlg-actions"><button type="button" class="btn danger" data-a="sair">Desligar</button><span class="spacer"></span><button type="button" class="btn ghost" data-a="x">Fechar</button><button type="button" class="btn" data-a="sync">Sincronizar agora</button></div>`);
      d.addEventListener('click', async (e) => {
        const a = e.target.closest('[data-a]')?.dataset.a; if (!a) return;
        d.close();
        if (a === 'sync') sincroniza(false);
        if (a === 'sair') { await stremioLogout(); toast('Desliguei o Stremio. Os títulos ficam na app.'); paint(); }
      });
      return;
    }
    const d = shell('Ligar ao Stremio', `<div class="sv-lhead"><span class="sv-llogo" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 2l9 10-9 10-9-10z"/><path d="M10 8.5v7l5.5-3.5z" fill="currentColor" stroke="none"/></svg></span><div><h2>Ligar ao Stremio</h2><p class="hint">Entra com o email e a palavra-passe da tua conta Stremio.</p></div></div>
      <label>Email<input name="email" type="email" autocomplete="username" required maxlength="200"></label>
      <label>Palavra-passe<input name="pass" type="password" autocomplete="current-password" required maxlength="200"></label>
      <p class="sv-seg"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l7 3v5c0 4.5-3 8.2-7 10-4-1.8-7-5.5-7-10V6z"/><path d="M9 12l2 2 4-4"/></svg><span>A palavra-passe vai diretamente para o Stremio e não fica guardada. Neste aparelho fica só uma chave de sessão. A app só lê a tua biblioteca.</span></p>
      <p class="sv-erro" id="sv-erro" role="alert"></p>
      <div class="ig-dlg-actions"><a class="btn ghost" href="https://www.stremio.com/register" target="_blank" rel="noopener">Criar conta grátis</a><span class="spacer"></span><button type="button" class="btn ghost" data-a="x">Cancelar</button><button type="submit" class="btn">Ligar</button></div>`);
    const f = d.querySelector('form'); const email = f.email; const pass = f.pass;
    d.addEventListener('click', (e) => { if (e.target.closest('[data-a="x"]')) d.close(); });
    f.addEventListener('submit', async (e) => {
      e.preventDefault();
      const b = f.querySelector('[type=submit]'); b.disabled = true; b.textContent = 'A ligar…';
      try {
        await stremioLogin(email.value.trim(), pass.value);
        pass.value = ''; d.close(); vibra('feito'); toast('Stremio ligado. A trazer a tua biblioteca…'); paintConta(); sincroniza(true);
      } catch (err) {
        pass.value = '';
        d.querySelector('#sv-erro').textContent = err.message === 'facebook' ? 'A tua conta Stremio foi criada com o Facebook, por isso não tem palavra-passe própria (a do Facebook não serve aqui). No Stremio, no ecrã de entrada, carrega em «Esqueci-me da palavra-passe» com este email: recebes um email para criar uma palavra-passe do Stremio. Depois usa-a aqui.' : err.message === 'pass' ? 'A palavra-passe não está certa.' : err.message === 'user' ? 'Não encontrei uma conta Stremio com esse email.' : err.message === 'rede' ? 'Não consegui falar com o Stremio. Verifica a internet e tenta outra vez.' : 'O Stremio respondeu: ' + err.message;
        b.disabled = false; b.textContent = 'Ligar'; pass.focus();
      }
    });
    email.focus();
  }

  async function traduz(x) {
    if (!x.desc || x.descPt2) return null;
    return traduzPT(x.desc);
  }

  async function detalhe(id) {
    let x = lista.find((y) => y.id === id); if (!x) return;
    if (!x.metaAt && !semImdb(x.id)) { try { x = comMeta(x, await meta(x.type, x.id)); await db.set('cinema', 'sv:' + x.id, x); lista = lista.map((y) => (y.id === x.id ? x : y)); } catch (e) { /* sem ficha */ } }
    const e0 = estadoDe(x); const p = progresso(x);
    let nota = x.nota || 0; let estado = x.estado;
    const manual = x.fonte === 'manual'; const aMao = x.id.startsWith('mao-');
    const dia0 = x.lastWatched ? diaK(new Date(x.lastWatched)) : '';
    const meta1 = [anoN(x) ? x.year : '', x.type === 'series' ? 'Série' : 'Filme', x.runtime ? x.runtime + ' min' : '', x.country].filter(Boolean);
    const d = shell(x.name, `<div class="sv-dtopo" style="--sv-bg:${url(x.bg || x.poster) ? `url('${url(x.bg || x.poster)}')` : 'none'}"><div class="sv-dbg"></div>
        <div class="sv-dcab">${img(x.poster, 'sv-dpost')}<div><h2>${esc(x.name)}</h2><p class="sv-hmeta">${x.imdb ? `<span class="sv-hstar">IMDb ${num(x.imdb, 1)}</span>` : ''}${meta1.map((m) => `<span>${esc(m)}</span>`).join('')}</p>
        <div class="sv-dgens">${(x.genres || []).map((g) => `<span>${esc(gen(g))}</span>`).join('')}</div></div></div></div>
      ${p > 0 && p < 1 ? `<div class="sv-hprog"><span class="sv-prog"><i style="width:${Math.round(p * 100)}%"></i></span><small>${esc(onde(x) || Math.round(p * 100) + '%')}</small></div>` : ''}
      ${x.desc ? `<p class="sv-ddesc" id="sv-ddesc">${esc(x.descPt || x.desc)}</p>` : ''}
      ${x.director?.length || x.cast?.length ? `<dl class="sv-dfic">${x.director?.length ? `<dt>Realização</dt><dd>${pessoasLinks(x.director)}</dd>` : ''}${x.cast?.length ? `<dt>Elenco</dt><dd>${pessoasLinks(x.cast)}</dd>` : ''}${x.overall ? `<dt>Tempo a ver</dt><dd>${num(x.overall / 3.6e6, 1)} h${x.times > 1 ? ` · ${x.times} vezes` : ''}</dd>` : ''}${x.lastWatched ? `<dt>Última vez</dt><dd>${quando(x.lastWatched)}</dd>` : ''}</dl>` : ''}
      <div><span class="lbl">Estado</span><div class="sv-chips" role="radiogroup" aria-label="Estado">${ESTADOS.map(([k, l]) => `<button type="button" role="radio" class="sv-chip${e0 === k ? ' on' : ''}" data-e="${k}" aria-checked="${e0 === k}">${l}</button>`).join('')}${x.estado && x.fonte !== 'manual' ? '<button type="button" class="sv-link" data-e="">Usar o do Stremio</button>' : ''}</div></div>
      <div><span class="lbl">A minha nota</span><div class="cn-stars sv-stars" role="radiogroup" aria-label="Nota">${[1, 2, 3, 4, 5].map((n) => `<button type="button" role="radio" data-n="${n}" aria-checked="${nota === n}" aria-label="${n} de 5">${n <= nota ? '★' : '☆'}</button>`).join('')}</div></div>
      ${aMao ? `<div class="row2"><label>Título<input name="titulo" maxlength="120" required value="${esc(x.name)}"></label><label>Ano<input name="ano" inputmode="numeric" maxlength="4" value="${esc(x.year)}"></label></div>` : ''}
      <div class="${manual ? 'row2' : ''}">${manual ? `<label>Visto a<input type="date" name="dia" value="${dia0}"></label>` : ''}<label>Onde<input name="onde" maxlength="40" list="sv-onde" value="${esc(x.onde)}" placeholder="Cinema, Netflix…"><datalist id="sv-onde">${['Cinema', 'Netflix', 'HBO Max', 'Disney+', 'Prime Video', 'Apple TV+', 'Filmin', 'RTP Play', 'Televisão'].map((o) => `<option>${o}</option>`).join('')}</datalist></label></div>
      ${x.type === 'series' && !semImdb(x.id) ? `<label class="ig-inline"><input type="checkbox" name="avisa" ${x.avisaEp !== false ? 'checked' : ''}> Avisar quando sair um episódio novo</label>` : ''}
      <label>As minhas notas<textarea name="notas" rows="3" maxlength="3000" placeholder="O que achaste, quem recomendou, com quem viste…">${esc(x.notas)}</textarea></label>
      <div class="ig-dlg-actions"><button type="button" class="btn danger" data-a="del">${x.fonte === 'manual' ? 'Apagar' : 'Esconder'}</button><span class="spacer"></span>${semImdb(x.id) ? '' : '<button type="button" class="btn ghost" data-ficha="1">Ficha completa</button>'}<a class="btn ghost" href="${esc(linkApp(x))}">${semImdb(x.id) ? 'Procurar' : 'Abrir'} no Stremio</a><button type="submit" class="btn">Guardar</button></div>`, 'sv-det');
    d.dataset.id = x.id;
    const f = d.querySelector('form'); const notasEl = f.notas; const diaEl = f.dia, ondeEl = f.onde, titEl = f.titulo, anoEl = f.ano, avisaEl = f.avisa;
    traduz(x).then((t) => { if (!t) return; x = { ...x, descPt: t, descPt2: 1 }; const el = d.querySelector('#sv-ddesc'); if (el) el.textContent = t; db.set('cinema', 'sv:' + x.id, x); lista = lista.map((y) => (y.id === x.id ? x : y)); });
    d.addEventListener('click', async (ev) => {
      const s = ev.target.closest('[data-n]'); if (s) { nota = Number(s.dataset.n) === nota ? 0 : Number(s.dataset.n); d.querySelectorAll('.sv-stars button').forEach((b) => { const n = Number(b.dataset.n); b.textContent = n <= nota ? '★' : '☆'; b.setAttribute('aria-checked', String(n === nota)); }); return; }
      const eb = ev.target.closest('[data-e]'); if (eb) { estado = eb.dataset.e || null; const ef = estado || estadoDe({ ...x, estado: null }); d.querySelectorAll('.sv-chip[data-e]').forEach((b) => { b.classList.toggle('on', b.dataset.e === ef); b.setAttribute('aria-checked', String(b.dataset.e === ef)); }); if (ef === 'visto' && diaEl && !diaEl.value) diaEl.value = diaK(new Date()); return; }
      if (ev.target.closest('[data-a="del"]')) {
        if (x.fonte === 'manual') { if (!confirm('Apagar da lista?')) return; await db.del('cinema', 'sv:' + x.id); lista = lista.filter((y) => y.id !== x.id); }
        else { const nx = { ...x, oculto: true }; await db.set('cinema', 'sv:' + x.id, nx); lista = lista.map((y) => (y.id === x.id ? nx : y)); toast('Escondido. Continua no teu Stremio.'); }
        d.close(); paint();
      }
    });
    f.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const nx = { ...lista.find((y) => y.id === x.id), descPt: x.descPt, nota, estado, notas: notasEl.value, onde: ondeEl.value.trim() };
      if (diaEl && diaEl.value !== dia0) nx.lastWatched = diaEl.value ? new Date(diaEl.value + 'T12:00').toISOString() : null;
      if (avisaEl) { if (avisaEl.checked) delete nx.avisaEp; else nx.avisaEp = false; }
      if (titEl) { nx.name = titEl.value.trim() || x.name; nx.year = anoEl.value.trim(); }
      if (estadoDe(nx) === 'visto' && e0 !== 'visto') vibra('feito');
      await db.set('cinema', 'sv:' + nx.id, nx); lista = lista.map((y) => (y.id === nx.id ? nx : y)); d.close(); toast('Guardado.'); paint();
    });
  }

  async function juntaSugestao(m, estado = 'quero') {
    let x = { id: m.id, type: m.type, name: m.name, poster: url(m.poster), year: m.year || '', fonte: 'manual', estado, nota: 0, notas: '', ctime: new Date().toISOString(), lastWatched: estado === 'visto' ? new Date().toISOString() : null, overall: 0, offset: 0, duration: 0, times: 0, flagged: 0, season: 0, episode: 0, hist: {} };
    try { x = comMeta(x, await meta(x.type, x.id)); } catch (err) { /* fica sem ficha */ }
    await db.set('cinema', 'sv:' + x.id, x); lista = lista.filter((y) => y.id !== x.id).concat(x);
    vibra('leve'); toast(estado === 'visto' ? `Marquei «${x.name}» como visto.` : `Juntei «${x.name}» a Quero ver.`); paintHero();
  }
  async function preVer(m) {
    if (lista.some((y) => y.id === m.id)) { detalhe(m.id); return; }
    if (m.type && /^tt\d+$/.test(m.id)) { abreObra(m.type, m.id, ctxP); return; }
    let x = { ...m, genres: m.genres || [] };
    try { x = comMeta(x, await meta(m.type, m.id)); } catch (e) { /* sem ficha */ }
    const d = shell(x.name, `<div class="sv-dtopo" style="--sv-bg:${url(x.bg || x.poster) ? `url('${url(x.bg || x.poster)}')` : 'none'}"><div class="sv-dbg"></div>
        <div class="sv-dcab">${img(x.poster, 'sv-dpost')}<div><h2>${esc(x.name)}</h2><p class="sv-hmeta">${x.imdb ? `<span class="sv-hstar">IMDb ${num(x.imdb, 1)}</span>` : ''}${[anoN(x) ? x.year : '', x.type === 'series' ? 'Série' : 'Filme', x.runtime ? x.runtime + ' min' : ''].filter(Boolean).map((t) => `<span>${esc(t)}</span>`).join('')}</p>
        <div class="sv-dgens">${(x.genres || []).map((g) => `<span>${esc(gen(g))}</span>`).join('')}</div></div></div></div>
      ${m.porque?.length ? `<p class="svs-porque">${esc(m.porque.join(' · '))}</p>` : ''}
      ${x.desc ? `<p class="sv-ddesc" id="sv-ddesc">${esc(x.desc)}</p>` : ''}
      ${x.director?.length || x.cast?.length ? `<dl class="sv-dfic">${x.director?.length ? `<dt>Realização</dt><dd>${pessoasLinks(x.director)}</dd>` : ''}${x.cast?.length ? `<dt>Elenco</dt><dd>${pessoasLinks(x.cast)}</dd>` : ''}</dl>` : ''}
      <div class="ig-dlg-actions"><button type="button" class="btn ghost" data-a="x">Fechar</button><span class="spacer"></span><a class="btn ghost" href="${esc(linkApp(x))}">Abrir no Stremio</a><button type="button" class="btn ghost" data-a="visto">Já vi</button><button type="button" class="btn" data-a="quero">Quero ver</button></div>`, 'sv-det');
    traduz(x).then((t) => { const el = t && d.querySelector('#sv-ddesc'); if (el) el.textContent = t; });
    d.addEventListener('click', async (e) => {
      const a = e.target.closest('[data-a]')?.dataset.a; if (!a) return;
      d.close(); if (a === 'quero' || a === 'visto') await juntaSugestao(x, a);
    });
  }

  function juntar() {
    const d = shell('Juntar filme ou série', `<h2>Juntar filme ou série</h2><label>Procurar<input name="q" placeholder="Título, ex.: Mindhunter" autocomplete="off"></label><div class="sv-res" id="sv-res"><p class="hint">Escreve pelo menos duas letras.</p></div>
      <div class="ig-dlg-actions"><span class="spacer"></span><button type="button" class="btn ghost" data-a="x">Fechar</button></div>`);
    const f = d.querySelector('form'); const q = f.q; let res = []; let t;
    q.addEventListener('input', () => { clearTimeout(t); t = setTimeout(async () => {
      const box = d.querySelector('#sv-res'); const s = q.value.trim(); if (s.length < 2) { box.innerHTML = '<p class="hint">Escreve pelo menos duas letras.</p>'; return; }
      box.innerHTML = '<p class="hint">A procurar…</p>';
      let tm = null;
      if (cart.temChave()) tm = await cart.procura(s).catch(() => null); // com a chave do TMDB, a procura aceita títulos em português
      const achados = tm ? tm.map((m) => ({ tm: m, id: '', name: m.title, type: m.tipo === 'serie' ? 'series' : 'movie', poster: m.poster, releaseInfo: m.year })) : await procura(s);
      if (q.value.trim() !== s) return;
      res = achados;
      box.innerHTML = res.length ? res.map((m, i) => { const ja = m.tm ? naBiblioteca(m.tm, visiveis()) : lista.find((y) => y.id === m.id); return `<div class="sv-resl">${img(m.poster)}<div><b>${esc(m.name)}</b><small>${m.type === 'series' ? 'Série' : 'Filme'}${m.releaseInfo ? ' · ' + esc(m.releaseInfo) : ''}</small></div>${ja ? '<span class="hint">Já está</span>' : `<button type="button" class="btn ghost small" data-j="${i}" data-e="visto">Já vi</button><button type="button" class="btn small" data-j="${i}" data-e="quero">Quero ver</button>`}</div>`; }).join('') : '<p class="hint">Nada encontrado (ou sem internet).</p>';
      box.insertAdjacentHTML('beforeend', `<div class="sv-resl sv-amao"><div><b>Não está aqui?</b><small>Juntar «${esc(s)}» sem ficha</small></div><button type="button" class="btn ghost small" data-mao="movie">Filme</button><button type="button" class="btn ghost small" data-mao="series">Série</button></div>`);
    }, 350); });
    d.addEventListener('click', async (e) => {
      if (e.target.closest('[data-a="x"]')) { d.close(); return; }
      const mao = e.target.closest('[data-mao]');
      if (mao) {
        const x = novoItem({ id: 'mao-' + (crypto.randomUUID ? crypto.randomUUID() : Date.now()), type: mao.dataset.mao, name: q.value.trim().slice(0, 120) });
        await db.set('cinema', 'sv:' + x.id, x); lista = lista.concat(x); d.close(); vibra('leve'); paint(); detalhe(x.id); return;
      }
      const b = e.target.closest('[data-j]'); if (!b) return;
      const m = res[Number(b.dataset.j)];
      if (m?.tm) { const linhaR = b.parentNode; linhaR.querySelectorAll('[data-j]').forEach((y) => y.remove()); await juntaTmdb(m.tm, b.dataset.e); linhaR.insertAdjacentHTML('beforeend', '<span class="hint">Juntei</span>'); return; }
      if (!m || !/^tt\d+$|^[\w:.-]+$/.test(m.id)) return;
      let x = { id: m.id, type: m.type, name: m.name, poster: url(m.poster), year: m.releaseInfo || '', fonte: 'manual', estado: b.dataset.e, nota: 0, notas: '', ctime: new Date().toISOString(), lastWatched: b.dataset.e === 'visto' ? new Date().toISOString() : null, overall: 0, offset: 0, duration: 0, times: 0, flagged: 0, season: 0, episode: 0, hist: {} };
      try { x = comMeta(x, await meta(x.type, x.id)); } catch (err) { /* fica sem ficha */ }
      await db.set('cinema', 'sv:' + x.id, x); lista = lista.filter((y) => y.id !== x.id).concat(x);
      b.parentNode.querySelectorAll('[data-j]').forEach((y) => y.remove()); b.parentNode?.insertAdjacentHTML('beforeend', '<span class="hint">Juntei</span>');
      vibra('leve'); paint();
    });
    q.focus();
  }

  const cart = criaCartaz({ lista: visiveis, estadoDe, junta: juntaTmdb, abrir: (id) => detalhe(id), ficha: (t, id) => abreObra(t, id, ctxP), shell, repinta: () => paint(), vivo: () => !disposed, comChave: () => enriquece() });
  const ctxP = { lista: visiveis, estadoDe, quero: (o) => juntaSugestao(o, 'quero'), abrirLocal: (id) => detalhe(id) };
  const onPessoa = (e) => {
    const b = e.target.closest('[data-abrepessoa]'); if (!b || b.closest('.svp-dlg')) return;
    if (!main.contains(b) && !b.closest('.sv-dlg')) return;
    e.preventDefault(); abrePessoa(b.dataset.abrepessoa, ctxP); return;
  };
  const onFicha = (e) => { const b = e.target.closest('.sv-dlg [data-ficha]'); if (!b) return; const id = b.closest('dialog').dataset.id; const x = lista.find((y) => y.id === id); if (x) abreObra(x.type, x.id, ctxP); };
  document.addEventListener('click', onPessoa); document.addEventListener('click', onFicha);

  // ---------- eventos ----------
  const onClick = (e) => {
    const b = e.target.closest('button'); if (!b || !main.contains(b)) return;
    if (cart.clique(b)) return;
    if (b.dataset.tab) { st.tab = b.dataset.tab; st.est = 'todos'; sessionStorage.setItem('fp-sv-tab', st.tab); paint(); window.scrollTo({ top: Math.min(window.scrollY, $('#sv-body').offsetTop - 80), behavior: 'smooth' }); if (st.tab === 'cartaz') cart.carrega(); return; }
    if (b.dataset.det) { detalhe(b.dataset.det); return; }
    if (b.id === 'sv-conta' || b.dataset.ligar) { ligar(); return; }
    if (b.id === 'sv-add' || b.dataset.novo) { juntar(); return; }
    if (b.dataset.sync) { sincroniza(false); return; }
    if (b.dataset.est) { st.est = b.dataset.est; paint(); return; }
    if (b.dataset.gen) { st.gen = b.dataset.gen; st.tab = 'filmes'; st.est = 'todos'; sessionStorage.setItem('fp-sv-tab', 'filmes'); paint(); }
  };
  const onInput = (e) => {
    if (e.target.id === 'sv-q') { st.q = e.target.value; clearTimeout(onInput.t); onInput.t = setTimeout(paint, 200); }
  };
  const onChange = (e) => {
    if (e.target.id === 'sv-gen') { st.gen = e.target.value; paint(); }
    if (e.target.id === 'sv-ord') { st.ord = e.target.value; paint(); }
  };
  main.addEventListener('click', onClick); main.addEventListener('input', onInput); main.addEventListener('change', onChange); main.addEventListener('submit', cart.submete);
  load();
  return () => { disposed = true; document.removeEventListener('click', onPessoa); document.removeEventListener('click', onFicha); main.removeEventListener('click', onClick); main.removeEventListener('input', onInput); main.removeEventListener('change', onChange); main.removeEventListener('submit', cart.submete); };
}
