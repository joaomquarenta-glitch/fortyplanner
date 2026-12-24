// Música: ligação ao Spotify (o que está a tocar, comandos, o meu top, playlists) + discos para ouvir
// e a canção de cada dia, guardados na app.
// Spotify: Web API com PKCE (sem segredo). O utilizador cria a sua app em developer.spotify.com e cola o Client ID.
// O Client ID fica em settings 'spotify-client'; as chaves de acesso ficam só neste aparelho (localStorage 'fp-sp').
// Store 'musica': 'disco:<id>' {id,title,artist,year,cover,spotify,status quero|ouvido,rating,data,notas,created}
//                 'dia:YYYY-MM-DD' {title,artist,cover,spotify,nota}
import { comAnular } from './anular.js';
import { db } from './db.js';
import { vibra } from './toque.js';
import { icon } from './icones.js';
import { caixaVazia } from './vazio.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2));
const MES3 = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const dkey = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const hoje = () => dkey(new Date());
const dlabel = (k) => { const [y, m, d] = k.split('-'); return Number(d) + ' ' + MES3[Number(m) - 1] + (y !== String(new Date().getFullYear()) ? ' ' + y : ''); };
const mmss = (ms) => { const s = Math.round((ms || 0) / 1000); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
const stars = (n) => '★'.repeat(n || 0) + '☆'.repeat(5 - (n || 0));

// ---------- Spotify (PKCE) ----------
const AUTH = 'https://accounts.spotify.com/authorize';
const TOKEN = 'https://accounts.spotify.com/api/token';
const API = 'https://api.spotify.com/v1';
const SCOPES = 'user-read-currently-playing user-read-playback-state user-modify-playback-state user-read-recently-played user-top-read playlist-read-private';
export const spRedirect = () => location.origin + location.pathname;
const b64url = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const rnd = (n) => b64url(crypto.getRandomValues(new Uint8Array(n)));
const tok = () => { try { return JSON.parse(localStorage.getItem('fp-sp') || 'null'); } catch (e) { return null; } };
const setTok = (t) => (t ? localStorage.setItem('fp-sp', JSON.stringify(t)) : localStorage.removeItem('fp-sp'));
export const spLigado = () => !!tok()?.refresh;

export async function spLogin(clientId) {
  const ver = rnd(48);
  const chal = b64url(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(ver)));
  const state = 'sp.' + rnd(12);
  localStorage.setItem('fp-sp-ver', ver); localStorage.setItem('fp-sp-state', state); localStorage.setItem('fp-sp-client', clientId);
  const u = new URL(AUTH);
  u.search = new URLSearchParams({ client_id: clientId, response_type: 'code', redirect_uri: spRedirect(), code_challenge_method: 'S256', code_challenge: chal, scope: SCOPES, state }).toString();
  location.assign(u.toString());
}

async function pedeToken(body) {
  const r = await fetch(TOKEN, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(body) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || 'token');
  const old = tok() || {};
  const t = { access: d.access_token, refresh: d.refresh_token || old.refresh, exp: Date.now() + (d.expires_in || 3600) * 1000, client: body.client_id };
  setTok(t); return t;
}

// Volta da página do Spotify com ?code=…&state=sp.… (chamado pelo app.js).
export async function handleSpotifyRedirect() {
  const q = new URLSearchParams(location.search);
  const clean = () => history.replaceState(null, '', location.pathname + '#/musica');
  const expected = localStorage.getItem('fp-sp-state'); const ver = localStorage.getItem('fp-sp-ver'); const client = localStorage.getItem('fp-sp-client');
  ['fp-sp-state', 'fp-sp-ver', 'fp-sp-client'].forEach((k) => localStorage.removeItem(k));
  if (q.has('error')) { clean(); return { error: 'Ligação ao Spotify cancelada.' }; }
  if (!expected || q.get('state') !== expected || !ver || !client) { clean(); return { error: 'O pedido de ligação não veio desta app. Tenta outra vez.' }; }
  const code = q.get('code'); clean(); sessionStorage.setItem('fp-mu-tab', 'agora');
  try { await pedeToken({ grant_type: 'authorization_code', code, redirect_uri: spRedirect(), client_id: client, code_verifier: ver }); return { ok: true, msg: 'Spotify ligado.' }; } catch (e) { return { error: 'O Spotify recusou a ligação. Confirma o Client ID e o endereço de redirecionamento.' }; }
}

async function acesso() {
  let t = tok(); if (!t?.refresh) throw new Error('desligado');
  if (Date.now() > t.exp - 60e3) {
    try { t = await pedeToken({ grant_type: 'refresh_token', refresh_token: t.refresh, client_id: t.client }); } catch (e) { setTok(null); throw new Error('desligado'); }
  }
  return t.access;
}

export async function sp(path, opts = {}, again = true) {
  const a = await acesso();
  const r = await fetch(API + path, { ...opts, headers: { Authorization: 'Bearer ' + a, ...(opts.body ? { 'Content-Type': 'application/json' } : {}) } });
  if (r.status === 401 && again) { const t = tok(); if (t) { t.exp = 0; setTok(t); } return sp(path, opts, false); }
  if (r.status === 204 || r.status === 202) return null;
  if (r.status === 404 && path.startsWith('/me/player')) throw new Error('sem-aparelho');
  if (r.status === 403) throw new Error(path.startsWith('/me/player') ? 'premium' : 'acesso');
  if (r.status === 429) throw new Error('limite');
  if (!r.ok) throw new Error('rede');
  const txt = await r.text(); return txt ? JSON.parse(txt) : null;
}
const ERROS = {
  'sem-aparelho': 'Abre o Spotify no telemóvel ou no PC e começa a tocar qualquer coisa; depois já consigo comandar.',
  premium: 'Os comandos (tocar, pausa, seguinte) só funcionam com Spotify Premium.',
  acesso: 'O Spotify não deixou ver isto. Confirma que a tua conta está na lista de utilizadores da tua app Spotify.',
  limite: 'O Spotify pediu para esperar um bocadinho. Tenta daqui a um minuto.',
  desligado: 'A ligação ao Spotify expirou. Liga outra vez.',
  rede: 'Sem ligação ao Spotify agora.'
};
const errMsg = (e) => ERROS[e?.message] || ERROS.rede;
const img = (arr, min = 64) => { const a = (arr || []).slice().sort((x, y) => (x.width || 0) - (y.width || 0)); return (a.find((i) => (i.width || 999) >= min) || a[a.length - 1] || {}).url || ''; };
const faixa = (t) => t && ({ title: t.name, artist: (t.artists || []).map((a) => a.name).join(', '), cover: img(t.album?.images, 300), spotify: t.id, album: t.album?.name, url: t.external_urls?.spotify || 'https://open.spotify.com/track/' + t.id, dur: t.duration_ms });
const spId = (s) => { const m = String(s || '').match(/(track|album|playlist|artist|episode|show)[/:]([A-Za-z0-9]{22})/); return m ? { tipo: m[1], id: m[2] } : null; };
const embed = (tipo, id, h = 152) => `<iframe class="mu-embed" title="Leitor Spotify" src="https://open.spotify.com/embed/${tipo}/${esc(id)}?utm_source=generator" height="${h}" loading="lazy" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"></iframe>`;

export function renderMusica(main) {
  let disposed = false;
  let client = '', guardadas = [], discos = [], dias = [], agora = null, recentes = null, top = null, playlists = null, erro = '', aberta = null;
  const st = { tab: sessionStorage.getItem('fp-mu-tab') || 'playlists', periodo: sessionStorage.getItem('fp-mu-per') || 'short_term', tipoTop: 'tracks', filtro: 'quero' };
  const TABS = () => [...(spLigado() ? [['agora', 'Agora'], ['top', 'O meu top']] : []), ['playlists', 'Playlists'], ['discos', 'Discos'], ['dias', 'Canção do dia']];
  const TIPO = { playlist: 'Playlist', album: 'Álbum', artist: 'Artista', track: 'Canção', episode: 'Episódio', show: 'Podcast' };
  main.innerHTML = `<div class="mu">
    <div class="page-head cn-head">
      <div><h1 class="title">Música</h1><div class="subtitle">O que estou a ouvir, o que gosto e o que quero descobrir.</div></div>
      <div class="wk-head-actions">
        <div class="seg" role="tablist" aria-label="Vista" id="mu-tabs"></div>
      </div>
    </div>
    <div id="mu-body"></div>
  </div>
  <div class="toast" id="mu-toast" role="status" aria-live="polite"></div>`;
  const $ = (s) => main.querySelector(s);
  const toast = (m) => { const t = $('#mu-toast'); if (!t) return; t.textContent = m; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 2800); };

  async function load() {
    const all = await db.all('musica').catch(() => []);
    client = (await db.get('settings', 'spotify-client').catch(() => '')) || '';
    guardadas = all.filter(([k]) => String(k).startsWith('pl:')).map(([, v]) => v).filter((v) => v && v.sid).sort((a, b) => String(b.created).localeCompare(String(a.created)));
    discos = all.filter(([k]) => String(k).startsWith('disco:')).map(([, v]) => v).filter((v) => v && v.id);
    dias = all.filter(([k]) => String(k).startsWith('dia:')).map(([k, v]) => ({ ...v, dia: String(k).slice(4) })).filter((x) => x.title).sort((a, b) => b.dia.localeCompare(a.dia));
    if (disposed) return;
    paint(); carregaSp();
  }

  async function carregaSp() {
    if (!spLigado()) return;
    erro = '';
    try {
      if (st.tab === 'agora') {
        const [a, r] = await Promise.all([sp('/me/player/currently-playing').catch((e) => (e.message === 'acesso' ? null : Promise.reject(e))), recentes ? Promise.resolve(null) : sp('/me/player/recently-played?limit=20')]);
        agora = a && a.item ? { ...faixa(a.item), tocar: a.is_playing, pos: a.progress_ms } : null;
        if (r) recentes = (r.items || []).map((i) => ({ ...faixa(i.track), quando: i.played_at }));
      } else if (st.tab === 'top' && !top?.[st.tipoTop + st.periodo]) {
        const d = await sp(`/me/top/${st.tipoTop}?time_range=${st.periodo}&limit=20`);
        top = { ...(top || {}), [st.tipoTop + st.periodo]: d.items || [] };
      } else if (st.tab === 'playlists' && !playlists) {
        const d = await sp('/me/playlists?limit=50');
        playlists = (d.items || []).filter(Boolean).map((p) => ({ id: p.id, name: p.name, cover: img(p.images, 200), n: p.items?.total ?? p.tracks?.total ?? '', dono: p.owner?.display_name || '' }));
      }
    } catch (e) { erro = errMsg(e); if (e.message === 'desligado') setTok(null); }
    if (!disposed) paint();
  }

  // ---- vistas ----
  function ligar() {
    return `<details class="card cn-ligar mu-ligar"><summary>Ligação completa ao Spotify (só para contas Premium)</summary>
      <p>O Spotify só deixa fazer esta ligação a contas <b>Premium</b>. Com ela vês aqui o que está a tocar, comandas a música e tens o teu top. Sem Premium, tudo o resto desta página funciona na mesma.</p>
      <ol>
        <li>Entra em <a href="https://developer.spotify.com/dashboard" target="_blank" rel="noopener">developer.spotify.com/dashboard</a> com a tua conta Spotify e carrega em <b>Create app</b>.</li>
        <li>Nome: <b>FortyPlanner</b>. Em <b>Redirect URIs</b> cola exatamente: <code class="mu-uri">${esc(spRedirect())}</code> <button type="button" class="btn ghost small" data-copiar="1">Copiar</button></li>
        <li>Em <b>Which API/SDKs</b> escolhe <b>Web API</b>, aceita os termos e guarda.</li>
        <li>Abre a app criada, copia o <b>Client ID</b> (não é preciso o «Client secret») e cola-o aqui.</li>
      </ol>
      <form class="cn-key" id="mu-key"><input name="k" placeholder="Client ID" value="${esc(client)}" autocomplete="off" spellcheck="false" maxlength="64" aria-label="Client ID do Spotify"><button class="btn">Ligar</button></form>
      <p class="hint">O Client ID não é secreto. A chave de acesso fica só neste aparelho.</p>
    </details>`;
  }
  const linha = (t, extra = '') => `<div class="mu-row">${t.cover ? `<img src="${esc(t.cover)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : '<span class="mu-nocover"></span>'}<div class="mu-row-t"><b>${esc(t.title)}</b><small>${esc(t.artist)}</small></div>${extra}</div>`;
  const acoesFaixa = (t) => `<span class="mu-row-a"><button class="icon-btn" data-dia="${esc(t.spotify)}" title="Canção do dia" aria-label="Guardar como canção do dia">${icon('nota')}</button><a class="icon-btn" href="${esc(t.url)}" target="_blank" rel="noopener" title="Abrir no Spotify" aria-label="Abrir no Spotify">${icon('externo')}</a></span>`;
  const msgErro = () => (erro ? `<section class="card cn-msg"><p>${esc(erro)}</p><button class="btn ghost" data-retry="1">Tentar outra vez</button></section>` : '');

  function vistaAgora() {
    if (!spLigado()) return ligar();
    const a = agora;
    const cartao = a ? `<section class="card mu-now">
        <img class="mu-capa" src="${esc(a.cover)}" alt="" referrerpolicy="no-referrer">
        <div class="mu-now-t"><span class="eyebrow">${a.tocar ? 'A tocar agora' : 'Em pausa'}</span><h2>${esc(a.title)}</h2><p>${esc(a.artist)}${a.album ? ' · ' + esc(a.album) : ''}</p>
          <div class="mu-bar"><i style="width:${Math.min(100, Math.round(100 * (a.pos || 0) / (a.dur || 1)))}%"></i></div><small class="hint">${mmss(a.pos)} / ${mmss(a.dur)}</small>
          <div class="mu-ctrl"><button class="icon-btn" data-ctrl="previous" aria-label="Anterior">${icon('anterior')}</button><button class="btn mu-play" data-ctrl="${a.tocar ? 'pause' : 'play'}" aria-label="${a.tocar ? 'Pausa' : 'Tocar'}">${icon(a.tocar ? 'pausa' : 'play')}</button><button class="icon-btn" data-ctrl="next" aria-label="Seguinte">${icon('seguinte')}</button>
          <span class="spacer"></span><button class="btn ghost small" data-dia="${esc(a.spotify)}">Canção do dia</button><button class="btn ghost small" data-refresh="1">Atualizar</button></div></div>
      </section>` : `<section class="card mu-now mu-now-vazio"><div><span class="eyebrow">Spotify ligado</span><h2>Nada a tocar</h2><p class="hint">Põe música a tocar no telemóvel, no PC ou na TV e carrega em Atualizar.</p></div><button class="btn ghost" data-refresh="1">Atualizar</button></section>`;
    return msgErro() + cartao + (recentes?.length ? `<section class="card mu-list"><h2 class="card-title">Ouvi há pouco</h2>${recentes.map((t) => linha(t, acoesFaixa(t))).join('')}</section>` : '') + `<p class="cn-fonte">Dados do Spotify. <button class="linkish" data-sair="1">Desligar o Spotify</button></p>`;
  }

  function vistaTop() {
    if (!spLigado()) return ligar();
    const P = [['short_term', '4 semanas'], ['medium_term', '6 meses'], ['long_term', '1 ano']];
    const lista = top?.[st.tipoTop + st.periodo];
    const head = `<div class="cn-lhead"><div class="seg seg-mini" role="tablist" aria-label="Tipo">${[['tracks', 'Canções'], ['artists', 'Artistas']].map(([v, l]) => `<button role="tab" data-ttop="${v}" aria-selected="${st.tipoTop === v}">${l}</button>`).join('')}</div><div class="seg seg-mini" role="tablist" aria-label="Período">${P.map(([v, l]) => `<button role="tab" data-per="${v}" aria-selected="${st.periodo === v}">${l}</button>`).join('')}</div></div>`;
    if (!lista) return head + (msgErro() || '<p class="hint">A carregar…</p>');
    if (!lista.length) return head + '<section class="card cn-msg"><p>O Spotify ainda não tem dados suficientes para este período.</p></section>';
    if (st.tipoTop === 'artists') return head + `<div class="mu-artists">${lista.map((a, i) => `<a class="mu-art" href="${esc(a.external_urls?.spotify || '#')}" target="_blank" rel="noopener"><span class="mu-art-img">${img(a.images, 200) ? `<img src="${esc(img(a.images, 200))}" alt="" loading="lazy" referrerpolicy="no-referrer">` : ''}<em>${i + 1}</em></span><b>${esc(a.name)}</b><small>${esc((a.genres || []).slice(0, 2).join(', '))}</small></a>`).join('')}</div>`;
    return head + `<section class="card mu-list">${lista.map((t, i) => { const f = faixa(t); return linha({ ...f, title: (i + 1) + '. ' + f.title }, acoesFaixa(f)); }).join('')}</section>`;
  }

  function vistaPlaylists() {
    const doSp = (playlists || []).map((p) => ({ id: 'sp-' + p.id, tipo: 'playlist', sid: p.id, nome: p.name, capa: p.cover, n: p.n }));
    const ab = aberta && [...guardadas, ...doSp].find((x) => x.id === aberta);
    const cartao = (x, apagar) => `<div class="mu-pl${x.id === aberta ? ' on' : ''}"><button class="mu-pl-b" data-pl="${esc(x.id)}"><span class="mu-pl-img${x.tipo === 'artist' ? ' redondo' : ''}">${x.capa ? `<img src="${esc(x.capa)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : `<i>${icon('nota')}</i>`}</span><b>${esc(x.nome)}</b><small>${TIPO[x.tipo] || ''}${x.n ? ' · ' + x.n + ' músicas' : ''}</small></button>${apagar ? `<button class="mu-pl-x" data-delpl="${esc(x.id)}" aria-label="Tirar ${esc(x.nome)}">${icon('fechar')}</button>` : ''}</div>`;
    return (ab ? `<section class="card mu-player"><div class="mu-player-h"><b>${esc(ab.nome)}</b><span><a class="btn ghost small" href="https://open.spotify.com/${esc(ab.tipo)}/${esc(ab.sid)}" target="_blank" rel="noopener">Abrir no Spotify</a> <button class="btn ghost small" data-fechar="1">Fechar</button></span></div>${embed(ab.tipo, ab.sid, ab.tipo === 'track' || ab.tipo === 'episode' ? 152 : 380)}</section>` : '') +
      `<section class="card mu-addlink"><form id="mu-link" class="cn-key"><input name="u" placeholder="Cola aqui o link de uma playlist, álbum, artista ou canção" autocomplete="off" aria-label="Link do Spotify"><button class="btn">Guardar</button></form>
        <p class="hint">No Spotify (conta grátis serve): toca em ⋯, depois Partilhar e Copiar link. Se tiveres sessão iniciada no Spotify neste navegador, ouves aqui as músicas; sem sessão, o leitor toca excertos.</p></section>` +
      (guardadas.length ? `<h2 class="mu-h2">As minhas</h2><div class="mu-pls">${guardadas.map((x) => cartao(x, true)).join('')}</div>` : caixaVazia('corrida', 'Ainda sem playlists guardadas', 'Guarda aqui as playlists que ouves para estudar, treinar, relaxar ou conduzir, e toca-as sem sair da app.')) +
      (spLigado() ? `<h2 class="mu-h2">Do teu Spotify</h2>${msgErro()}${playlists ? `<div class="mu-pls">${doSp.map((x) => cartao(x, false)).join('')}</div>` : '<p class="hint">A carregar…</p>'}` : ligar());
  }

  async function guardaLink(u) {
    const id = spId(u);
    if (!id) { toast('Esse link não é do Spotify. Copia-o em Partilhar, Copiar link.'); return false; }
    if (guardadas.some((x) => x.sid === id.id)) { toast('Já está guardada.'); aberta = guardadas.find((x) => x.sid === id.id).id; paint(); return true; }
    let nome = TIPO[id.tipo], capa = '';
    try { const r = await fetch('https://open.spotify.com/oembed?url=' + encodeURIComponent(`https://open.spotify.com/${id.tipo}/${id.id}`)); if (r.ok) { const d = await r.json(); nome = d.title || nome; capa = d.thumbnail_url || ''; } } catch (e) { /* sem nome: fica o tipo */ }
    const x = { id: uid(), tipo: id.tipo, sid: id.id, nome, capa, created: new Date().toISOString() };
    await db.set('musica', 'pl:' + x.id, x); vibra('leve'); toast('Guardada.'); aberta = x.id; await load(); return true;
  }

  function vistaDiscos() {
    const F = [['quero', 'Quero ouvir'], ['ouvido', 'Ouvidos']];
    const ano = new Date().getFullYear();
    const n = discos.filter((x) => x.status === 'ouvido' && String(x.data || '').startsWith(String(ano))).length;
    const list = discos.filter((x) => x.status === st.filtro).sort((a, b) => String(b.data || b.created).localeCompare(String(a.data || a.created)));
    return `<div class="cn-lhead"><div class="seg seg-mini" role="tablist" aria-label="Discos">${F.map(([v, l]) => `<button role="tab" data-filtro="${v}" aria-selected="${st.filtro === v}">${l} · ${discos.filter((x) => x.status === v).length}</button>`).join('')}</div><span class="hint">${n} ${n === 1 ? 'disco ouvido' : 'discos ouvidos'} em ${ano}</span><button class="btn" data-novodisco="1">Juntar disco</button></div>` +
      (list.length ? `<div class="mu-discos">${list.map((x) => `<button class="mu-disco" data-disco="${esc(x.id)}"><span class="mu-vinil"><span class="mu-capa-s">${x.cover ? `<img src="${esc(x.cover)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : `<i>${esc((x.title || '?')[0])}</i>`}</span></span><b>${esc(x.title)}</b><small>${esc(x.artist)}${x.year ? ' · ' + esc(x.year) : ''}</small>${x.rating ? `<em>${stars(x.rating)}</em>` : ''}</button>`).join('')}</div>`
        : `<section class="card lv-empty"><h2>${st.filtro === 'quero' ? 'Nenhum disco na lista' : 'Ainda nenhum disco ouvido'}</h2><p>Junta álbuns que te recomendaram ou que queres ouvir com calma, do princípio ao fim.</p><button class="btn" data-novodisco="1">Juntar disco</button></section>`);
  }

  function vistaDias() {
    const h = hoje(); const dh = dias.find((x) => x.dia === h);
    return `<section class="card mu-hoje"><div><span class="eyebrow">${dlabel(h)}</span><h2>${dh ? esc(dh.title) : 'Qual é a canção de hoje?'}</h2><p class="hint">${dh ? esc(dh.artist) + (dh.nota ? ' · ' + esc(dh.nota) : '') : 'A música que marcou o dia. Daqui a um ano tens a banda sonora do teu ano.'}</p></div><button class="btn" data-novodia="1">${dh ? 'Mudar' : 'Escolher'}</button></section>
      ${dh?.spotify ? embed('track', dh.spotify, 80) : ''}
      ${dias.filter((x) => x.dia !== h).length ? `<section class="card mu-list"><h2 class="card-title">Banda sonora</h2>${dias.filter((x) => x.dia !== h).map((x) => linha(x, `<span class="mu-row-a"><small class="hint">${dlabel(x.dia)}</small>${x.spotify ? `<a class="icon-btn" href="https://open.spotify.com/track/${esc(x.spotify)}" target="_blank" rel="noopener" aria-label="Abrir no Spotify">${icon('externo')}</a>` : ''}<button class="icon-btn" data-deldia="${x.dia}" aria-label="Apagar">${icon('fechar')}</button></span>`)).join('')}</section>` : ''}`;
  }

  function paint() {
    if (disposed) return;
    if (!spLigado() && (st.tab === 'agora' || st.tab === 'top')) st.tab = 'playlists';
    $('#mu-tabs').innerHTML = TABS().map(([v, l]) => `<button role="tab" data-tab="${v}" aria-selected="${v === st.tab}">${l}</button>`).join('');
    const V = { agora: vistaAgora, top: vistaTop, playlists: vistaPlaylists, discos: vistaDiscos, dias: vistaDias };
    $('#mu-body').innerHTML = (V[st.tab] || vistaPlaylists)();
  }

  // ---- janelas ----
  function shell(title, html) {
    const d = document.createElement('dialog'); d.className = 'ig-dialog card lx-dialog cn-dlg'; d.setAttribute('aria-label', title);
    d.innerHTML = `<form method="dialog" class="lx-cf" autocomplete="off"><h2>${esc(title)}</h2>${html}</form>`;
    document.body.appendChild(d); d.addEventListener('close', () => setTimeout(() => d.remove(), 300)); d.showModal(); return d;
  }
  // Procura no Spotify (se ligado) para preencher; sem ligação escreve-se à mão ou cola-se um link.
  function procura(d, tipo, onPick) {
    const f = d.querySelector('form'); const box = d.querySelector('.cn-res'); if (!f.q) return;
    let t;
    f.q.addEventListener('input', () => { clearTimeout(t); t = setTimeout(async () => {
      const q = f.q.value.trim(); if (q.length < 2) { box.innerHTML = ''; return; }
      const link = spId(q); if (link) { box.innerHTML = '<p class="hint">Link do Spotify reconhecido.</p>'; onPick({ spotify: link.id }); return; }
      if (!spLigado()) { box.innerHTML = ''; return; }
      try {
        const r = await sp(`/search?type=${tipo}&limit=8&q=${encodeURIComponent(q)}`);
        const res = (tipo === 'album' ? r.albums?.items : r.tracks?.items) || [];
        const map = res.map((x) => (tipo === 'album' ? { title: x.name, artist: (x.artists || []).map((a) => a.name).join(', '), year: String(x.release_date || '').slice(0, 4), cover: img(x.images, 300), spotify: x.id } : faixa(x)));
        box.innerHTML = map.map((m, i) => `<button type="button" class="cn-resb" data-i="${i}">${m.cover ? `<img src="${esc(m.cover)}" alt="" referrerpolicy="no-referrer">` : '<span></span>'}<b>${esc(m.title)}</b><small>${esc(m.artist)}</small></button>`).join('') || '<p class="hint">Nada encontrado.</p>';
        box.onclick = (e) => { const b = e.target.closest('[data-i]'); if (!b) return; const m = map[Number(b.dataset.i)]; onPick(m); box.querySelectorAll('.cn-resb').forEach((x) => x.classList.toggle('on', x === b)); };
      } catch (e) { box.innerHTML = `<p class="hint">${esc(errMsg(e))}</p>`; }
    }, 350); });
  }

  function editarDisco(x) {
    const novo = !x; x = x || { status: 'quero', title: '', artist: '', year: '', rating: 0, data: '', notas: '' };
    const d = shell(novo ? 'Juntar disco' : x.title, `
      ${novo ? `<label>${spLigado() ? 'Procurar no Spotify ou colar link' : 'Colar link do Spotify (opcional)'}<input name="q" placeholder="${spLigado() ? 'Álbum ou artista' : 'https://open.spotify.com/album/…'}"></label><div class="cn-res"></div>` : ''}
      <div class="row2"><label>Álbum<input name="title" maxlength="120" required value="${esc(x.title)}"></label><label>Artista<input name="artist" maxlength="120" value="${esc(x.artist)}"></label></div>
      <div class="row2"><label>Estado<select name="status"><option value="quero"${x.status === 'quero' ? ' selected' : ''}>Quero ouvir</option><option value="ouvido"${x.status === 'ouvido' ? ' selected' : ''}>Ouvido</option></select></label><label>Ouvido a<input type="date" name="data" value="${esc(x.data)}"></label></div>
      <div><span class="lbl">A minha nota</span><div class="cn-stars" role="radiogroup" aria-label="Nota">${[1, 2, 3, 4, 5].map((n) => `<button type="button" role="radio" data-n="${n}" aria-checked="${x.rating === n}" aria-label="${n} de 5">${n <= (x.rating || 0) ? '★' : '☆'}</button>`).join('')}</div></div>
      ${x.spotify ? embed('album', x.spotify, 152) : ''}
      <label>Notas<textarea name="notas" rows="3" maxlength="2000" placeholder="Canções preferidas, quem recomendou…">${esc(x.notas)}</textarea></label>
      <div class="ig-dlg-actions">${novo ? '' : '<button type="button" class="btn danger" data-a="del">Apagar</button>'}<span class="spacer"></span><button type="button" class="btn ghost" data-a="cancel">Cancelar</button><button type="submit" class="btn">Guardar</button></div>`);
    const f = d.querySelector('form'); let rating = x.rating || 0; let pick = null;
    procura(d, 'album', (m) => { pick = m; if (m.title) { f.title.value = m.title; f.artist.value = m.artist; } });
    f.status.addEventListener('change', () => { if (f.status.value === 'ouvido' && !f.data.value) f.data.value = hoje(); });
    d.addEventListener('click', async (e) => {
      const s = e.target.closest('[data-n]'); if (s) { rating = Number(s.dataset.n) === rating ? 0 : Number(s.dataset.n); d.querySelectorAll('.cn-stars button').forEach((b) => { const n = Number(b.dataset.n); b.textContent = n <= rating ? '★' : '☆'; b.setAttribute('aria-checked', String(n === rating)); }); return; }
      const a = e.target.closest('[data-a]')?.dataset.a;
      if (a === 'cancel') d.close();
      if (a === 'del' && confirm('Apagar este disco?')) { await comAnular('Disco apagado', () => db.del('musica', 'disco:' + x.id)); d.close(); load(); }
    });
    f.addEventListener('submit', async (e) => {
      e.preventDefault();
      const nx = { ...x, ...(pick || {}), id: x.id || uid(), created: x.created || new Date().toISOString(), title: f.title.value.trim(), artist: f.artist.value.trim(), status: f.status.value, data: f.data.value, rating, notas: f.notas.value };
      if (nx.status === 'ouvido' && x.status !== 'ouvido') vibra('feito');
      await db.set('musica', 'disco:' + nx.id, nx); d.close(); st.filtro = nx.status; toast('Guardado.'); load();
    });
    (f.q || f.title).focus();
  }

  async function guardaDia(t, nota = '') {
    await db.set('musica', 'dia:' + hoje(), { title: t.title, artist: t.artist, cover: t.cover || '', spotify: t.spotify || '', nota });
    vibra('leve'); toast('Canção do dia guardada.');
  }
  function escolherDia() {
    const h = hoje(); const x = dias.find((y) => y.dia === h) || { title: '', artist: '', nota: '' };
    const d = shell('Canção de hoje', `
      <label>${spLigado() ? 'Procurar no Spotify ou colar link' : 'Colar link do Spotify (opcional)'}<input name="q" placeholder="${spLigado() ? 'Canção ou artista' : 'https://open.spotify.com/track/…'}"></label><div class="cn-res"></div>
      <div class="row2"><label>Canção<input name="title" maxlength="120" required value="${esc(x.title)}"></label><label>Artista<input name="artist" maxlength="120" value="${esc(x.artist)}"></label></div>
      <label>Porquê hoje<input name="nota" maxlength="140" value="${esc(x.nota)}" placeholder="Opcional"></label>
      <div class="ig-dlg-actions"><span class="spacer"></span><button type="button" class="btn ghost" data-a="cancel">Cancelar</button><button type="submit" class="btn">Guardar</button></div>`);
    const f = d.querySelector('form'); let pick = x.spotify ? { spotify: x.spotify, cover: x.cover } : null;
    procura(d, 'track', (m) => { pick = m; if (m.title) { f.title.value = m.title; f.artist.value = m.artist; } });
    d.addEventListener('click', (e) => { if (e.target.closest('[data-a="cancel"]')) d.close(); });
    f.addEventListener('submit', async (e) => { e.preventDefault(); await guardaDia({ ...(pick || {}), title: f.title.value.trim(), artist: f.artist.value.trim() }, f.nota.value.trim()); d.close(); load(); });
    f.q.focus();
  }

  const todasFaixas = () => [agora, ...(recentes || []), ...Object.values(top || {}).flat().filter((t) => t.type === 'track').map(faixa)].filter(Boolean);
  const onClick = async (e) => {
    const b = e.target.closest('button'); if (!b || !main.contains(b)) return;
    if (b.dataset.tab) { st.tab = b.dataset.tab; sessionStorage.setItem('fp-mu-tab', st.tab); erro = ''; paint(); carregaSp(); return; }
    if (b.dataset.copiar) { try { await navigator.clipboard.writeText(spRedirect()); toast('Endereço copiado.'); } catch (er) { toast('Seleciona e copia o endereço.'); } return; }
    if (b.dataset.ttop) { st.tipoTop = b.dataset.ttop; paint(); carregaSp(); return; }
    if (b.dataset.per) { st.periodo = b.dataset.per; sessionStorage.setItem('fp-mu-per', st.periodo); paint(); carregaSp(); return; }
    if (b.dataset.refresh || b.dataset.retry) { recentes = b.dataset.retry ? null : recentes; erro = ''; carregaSp(); return; }
    if (b.dataset.ctrl) {
      const c = b.dataset.ctrl;
      try { await sp('/me/player/' + c, { method: c === 'next' || c === 'previous' ? 'POST' : 'PUT' }); vibra('toque'); setTimeout(carregaSp, 600); } catch (er) { toast(errMsg(er)); }
      return;
    }
    if (b.dataset.dia) { const t = todasFaixas().find((x) => x.spotify === b.dataset.dia); if (t) { await guardaDia(t); load(); } return; }
    if (b.dataset.delpl) { if (confirm('Tirar esta playlist da lista?')) { await comAnular('Playlist tirada', () => db.del('musica', 'pl:' + b.dataset.delpl)); if (aberta === b.dataset.delpl) aberta = null; load(); } return; }
    if (b.dataset.pl) { aberta = aberta === b.dataset.pl ? null : b.dataset.pl; paint(); $('.mu-player')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); return; }
    if (b.dataset.fechar) { aberta = null; paint(); return; }
    if (b.dataset.sair) { if (confirm('Desligar o Spotify neste aparelho?')) { setTok(null); agora = recentes = top = playlists = null; paint(); } return; }
    if (b.dataset.filtro) { st.filtro = b.dataset.filtro; paint(); return; }
    if (b.dataset.novodisco) { editarDisco(null); return; }
    if (b.dataset.disco) { editarDisco(discos.find((x) => x.id === b.dataset.disco)); return; }
    if (b.dataset.novodia) { escolherDia(); return; }
    if (b.dataset.deldia) { if (confirm('Apagar esta canção do dia?')) { await comAnular('Canção apagada', () => db.del('musica', 'dia:' + b.dataset.deldia)); load(); } }
  };
  const onSubmit = async (e) => {
    if (e.target.id === 'mu-link') { e.preventDefault(); const u = e.target.u.value.trim(); if (u && await guardaLink(u)) e.target.reset?.(); return; }
    if (e.target.id !== 'mu-key') return;
    e.preventDefault(); const k = e.target.k.value.trim();
    if (!/^[A-Za-z0-9]{20,64}$/.test(k)) { toast('Esse Client ID não parece certo: são 32 letras e números.'); return; }
    await db.set('settings', 'spotify-client', k); spLogin(k);
  };
  // O que está a tocar muda sozinho: atualiza a cada 20 s enquanto a vista Agora está aberta e a app visível.
  const tick = setInterval(() => { if (st.tab === 'agora' && spLigado() && !document.hidden && !document.querySelector('dialog[open]')) carregaSp(); }, 20000);
  main.addEventListener('click', onClick); main.addEventListener('submit', onSubmit);
  load();
  return () => { disposed = true; clearInterval(tick); main.removeEventListener('click', onClick); main.removeEventListener('submit', onSubmit); };
}
