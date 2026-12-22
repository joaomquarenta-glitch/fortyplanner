// Sugestões de filmes e séries, grátis e sem chave:
// - semelhantes a um título: catálogos por género do Cinemeta, pontuados por géneros em comum, elenco em comum, nota IMDb e ano;
// - com um ator ou realizador: Wikidata (filmografia com o ID do IMDb), notas do Cinemeta;
// - «Para ti»: as mesmas regras, a partir do que viste e da tua nota.
import { filmografiaSegura } from './sv-pessoa.js';
const META = 'https://v3-cinemeta.strem.io';
const WD = 'https://www.wikidata.org/w/api.php';
const SPARQL = 'https://query.wikidata.org/sparql';
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const url = (u) => (typeof u === 'string' && /^https:\/\/[^\s"'()<>\\]+$/.test(u) ? u : '');
const posterDe = (id) => (/^tt\d+$/.test(id) ? `https://images.metahub.space/poster/medium/${id}/img` : '');
const anoN = (y) => parseInt(String(y || ''), 10) || 0;
const num1 = (n) => Number(n || 0).toLocaleString('pt-PT', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

// Estado da página (fica entre redesenhos da secção).
const S = { gen: (g) => g, seeds: [], tipo: 'series', res: null, aCalcular: false, paraTi: null, erro: '' };

async function getJSON(u, horas = 12) {
  const k = 'fp-svs:' + u;
  try { const c = JSON.parse(sessionStorage.getItem(k) || 'null'); if (c && Date.now() - c.t < horas * 3600e3) return c.d; } catch (e) { /* sem cache */ }
  const r = await fetch(u, { headers: { Accept: 'application/json' } });
  if (!r.ok) throw new Error('rede');
  const d = await r.json();
  try { sessionStorage.setItem(k, JSON.stringify({ t: Date.now(), d })); } catch (e) { /* cheio */ }
  return d;
}
const meta = async (type, id) => (await getJSON(`${META}/meta/${type}/${encodeURIComponent(id)}.json`, 72)).meta || null;
export async function catalogo(type, genero) {
  const out = [];
  for (const cat of ['top', 'imdbRating']) {
    try { const d = await getJSON(`${META}/catalog/${type}/${cat}/genre=${encodeURIComponent(genero)}.json`); out.push(...(d.metas || []).map((m) => ({ ...m, type }))); } catch (e) { /* um catálogo pode faltar */ }
  }
  return out;
}
async function procuraTitulos(q) {
  const r = await Promise.all(['series', 'movie'].map(async (t) => { try { return ((await getJSON(`${META}/catalog/${t}/top/search=${encodeURIComponent(q)}.json`, 2)).metas || []).slice(0, 5).map((m) => ({ ...m, type: t })); } catch (e) { return []; } }));
  return r.flat();
}
const PROF = /actor|actress|ator|atriz|film director|director|realizador|comedian|filmmaker|presenter/i;
async function procuraPessoas(q) {
  try {
    const d = await getJSON(`${WD}?action=wbsearchentities&search=${encodeURIComponent(q)}&language=en&uselang=pt&type=item&limit=10&format=json&origin=*`, 24);
    return (d.search || []).filter((p) => PROF.test(p.description || '')).slice(0, 4).map((p) => ({ qid: p.id, nome: p.label, desc: p.description || '' }));
  } catch (e) { return []; }
}
const FILME = ['Q11424', 'Q506240', 'Q24869'], SERIE = ['Q5398426', 'Q1259759', 'Q526877'];
async function filmografia(qid) {
  if (!/^Q\d+$/.test(qid)) return [];
  const q = `SELECT ?imdb ?label ?tipo (MIN(?d) AS ?data) WHERE {
    VALUES ?tipo { ${[...FILME, ...SERIE].map((t) => 'wd:' + t).join(' ')} }
    { ?item wdt:P161 wd:${qid} } UNION { ?item wdt:P57 wd:${qid} }
    ?item wdt:P31 ?tipo; wdt:P345 ?imdb. OPTIONAL { ?item wdt:P577 ?d }
    ?item rdfs:label ?label FILTER(lang(?label) = "en")
  } GROUP BY ?imdb ?label ?tipo`;
  const d = await getJSON(`${SPARQL}?format=json&query=${encodeURIComponent(q)}`, 72);
  const m = new Map();
  for (const b of d.results?.bindings || []) {
    const id = b.imdb?.value; if (!/^tt\d+$/.test(id || '')) continue;
    const t = b.tipo.value.split('/').pop();
    m.set(id, { id, name: b.label.value, type: SERIE.includes(t) ? 'series' : 'movie', year: (b.data?.value || '').slice(0, 4) });
  }
  return [...m.values()];
}

// Junta candidatos de várias sementes: quem aparece por mais razões sobe.
function soma(mapa, c, pts, porque) {
  if (!c || !/^tt\d+$/.test(c.id || '')) return;
  const x = mapa.get(c.id) || { id: c.id, type: c.type, name: c.name, poster: url(c.poster) || posterDe(c.id), year: c.releaseInfo || c.year || '', imdb: parseFloat(c.imdbRating) || 0, genres: c.genres || c.genre || [], pts: 0, porque: [] };
  x.pts += pts; if (porque && !x.porque.includes(porque)) x.porque.push(porque);
  if (!x.imdb && c.imdbRating) x.imdb = parseFloat(c.imdbRating) || 0;
  mapa.set(c.id, x);
}
async function porTitulo(seed, tipos, mapa) {
  const m = await meta(seed.type, seed.id).catch(() => null);
  const gs = (m?.genres || m?.genre || seed.genres || []).slice(0, 3); if (!gs.length) return;
  const elenco = new Set((m?.cast || []).slice(0, 6));
  for (const type of tipos) {
    const cands = (await Promise.all(gs.slice(0, 2).map((g) => catalogo(type, g)))).flat();
    const vistos = new Set();
    for (const c of cands) {
      if (c.id === seed.id || vistos.has(c.id)) continue; vistos.add(c.id);
      const cg = c.genres || c.genre || []; const comuns = gs.filter((g) => cg.includes(g)).length;
      if (!comuns) continue;
      const elencoC = (c.cast || []).filter((a) => elenco.has(a)).length;
      const ano = anoN(c.releaseInfo || c.year), r = parseFloat(c.imdbRating) || 6.5;
      const pts = (comuns / gs.length) * 3 + elencoC * 2 + (r - 6.5) * 0.6 + (ano >= 2015 ? 0.4 : 0) + (type === seed.type ? 0.4 : 0);
      soma(mapa, c, pts, `Parecida com ${seed.name}`);
    }
  }
}
async function porPessoa(seed, tipos, mapa) {
  const obras = (await filmografiaSegura(seed.qid)).filter((o) => o.tt).filter((o) => tipos.includes(o.type));
  obras.sort((a, b) => anoN(b.year) - anoN(a.year));
  const top = obras.slice(0, 30);
  // notas do IMDb via Cinemeta, poucas de cada vez
  const fila = [...top];
  const trab = async () => { while (fila.length) { const o = fila.shift(); try { const m = await meta(o.type, o.id); if (m) { o.imdbRating = m.imdbRating; o.genres = m.genres || m.genre || []; o.poster = m.poster; } } catch (e) { /* sem nota */ } } };
  await Promise.all([trab(), trab(), trab(), trab()]);
  for (const o of top) { const r = parseFloat(o.imdbRating) || 6; soma(mapa, o, 2.2 + (r - 6.5) * 0.7 + (anoN(o.year) >= 2015 ? 0.3 : 0), `Com ${seed.nome}`); }
}

export async function calcula(seeds, tipo, jaTenho) {
  const tipos = tipo === 'ambos' ? ['series', 'movie'] : [tipo];
  const mapa = new Map();
  await Promise.all(seeds.map((s) => (s.qid ? porPessoa(s, tipos, mapa) : porTitulo(s, tipos, mapa)).catch(() => null)));
  const fora = new Set([...jaTenho, ...seeds.map((s) => s.id).filter(Boolean)]);
  return [...mapa.values()].filter((x) => !fora.has(x.id) && tipos.includes(x.type))
    .map((x) => ({ ...x, pts: x.pts + (x.porque.length - 1) * 2.5 }))
    .sort((a, b) => b.pts - a.pts).slice(0, 30);
}

// Sementes automáticas a partir da biblioteca.
export function sementesAuto(lista, estadoDe) {
  const peso = (x) => (x.nota || 0) * 2 + (estadoDe(x) === 'visto' ? 2 : estadoDe(x) === 'aver' ? 1 : 0) + Math.min(4, (x.overall || 0) / 3.6e7) + (x.imdb >= 8 ? 1 : 0) - (estadoDe(x) === 'desisti' ? 9 : 0);
  const vistos = lista.filter((x) => ['visto', 'aver'].includes(estadoDe(x)) && !x.oculto);
  const tit = [...vistos].sort((a, b) => peso(b) - peso(a)).slice(0, 3).map((x) => ({ id: x.id, type: x.type, name: x.name, genres: x.genres || [] }));
  return tit;
}

const cartao = (x) => `<div class="svs-card">
  <button class="sv-post" data-svs-ver="${esc(x.id)}" data-type="${x.type}" aria-label="${esc(x.name)}"><span class="sv-pimg">${url(x.poster) ? `<img src="${esc(x.poster)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">` : ''}<span class="sv-pnome">${esc(x.name)}</span>${x.imdb ? `<span class="sv-imdb">★ ${num1(x.imdb)}</span>` : ''}<span class="sv-est e-quero">${x.type === 'series' ? 'Série' : 'Filme'}</span></span></button>
  <div class="sv-ptxt"><b>${esc(x.name)}</b><small>${esc([anoN(x.year) || '', (x.genres || []).slice(0, 2).map(S.gen).join(', ')].filter(Boolean).join(' · '))}</small><span class="svs-porque">${esc(x.porque.slice(0, 2).join(' · '))}</span></div>
  <div class="svs-acts"><button class="btn small" data-svs-quero="${esc(x.id)}">Quero ver</button><a class="btn ghost small" href="stremio:///detail/${x.type}/${encodeURIComponent(x.id)}" aria-label="Abrir ${esc(x.name)} no Stremio">Stremio</a></div></div>`;

export function sugereHtml(temLista, gen) {
  if (gen) S.gen = gen;
  const chips = S.seeds.map((s, i) => `<span class="svs-chip ${s.qid ? 'p' : 't'}">${s.qid ? '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>' : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h18v12H3z M10 9.5v5l4.5-2.5z"/></svg>'}${esc(s.qid ? s.nome : s.name)}<button data-svs-tira="${i}" aria-label="Tirar">×</button></span>`).join('');
  return `<section class="svs-procura">
      <div class="svs-ptopo"><div><p class="sv-eyebrow">Sugestões à medida</p><h2>Do que gostas?</h2><p class="hint">Junta séries, filmes, atores ou realizadores. Ex.: MobLand e Tom Hardy.</p></div>
        <div class="seg seg-mini" role="group" aria-label="Quero">${[['series', 'Séries'], ['movie', 'Filmes'], ['ambos', 'Os dois']].map(([v, l]) => `<button data-svs-tipo="${v}" aria-checked="${S.tipo === v}">${l}</button>`).join('')}</div></div>
      <div class="svs-campo"><div class="svs-chips">${chips}<input id="svs-q" placeholder="${S.seeds.length ? 'Juntar mais…' : 'Escreve uma série, um filme ou um ator'}" autocomplete="off" aria-label="Gosto de"></div>
        <button class="btn" data-svs-ir="1"${S.seeds.length ? '' : ' disabled'}>Encontrar</button></div>
      <div class="svs-sug" id="svs-sug" hidden></div>
    </section>
    <div id="svs-res">${resultados()}</div>
    ${temLista ? `<section class="sv-fila svs-parati"><header><h2>Para ti</h2><span class="hint">A partir do que viste e das tuas notas</span></header><div id="svs-parati">${S.paraTi ? (S.paraTi.length ? `<div class="sv-rail svs-rail">${S.paraTi.map(cartao).join('')}</div>` : '<p class="hint">Ainda não tenho pistas suficientes. Vê e dá notas a mais títulos.</p>') : '<div class="svs-load"><span></span><span></span><span></span></div>'}</div></section>` : ''}
    <p class="sv-rodape">Sugestões grátis feitas a partir do Cinemeta (géneros, elenco e notas do IMDb) e da Wikidata (filmografias).</p>`;
}
function resultados() {
  if (S.aCalcular) return '<div class="svs-load"><span></span><span></span><span></span></div><p class="hint svs-c">A procurar o que combina com o que escolheste…</p>';
  if (S.erro) return `<p class="hint svs-c">${esc(S.erro)}</p>`;
  if (!S.res) return '';
  const tit = S.seeds.map((s) => s.qid ? s.nome : s.name).join(' + ');
  return S.res.length ? `<section class="sv-fila"><header><h2>Porque gostas de ${esc(tit)}</h2></header><div class="svs-grelha">${S.res.map(cartao).join('')}</div></section>` : '<p class="hint svs-c">Não encontrei nada que combine. Experimenta outro título ou junta um ator.</p>';
}

// Liga os eventos dentro do separador. ctx: {lista(), estadoDe, junta(x), repinta()}
export function ligaSugere(root, ctx) {
  const jaTenho = () => ctx.lista().map((x) => x.id);
  const pintaRes = () => { const r = root.querySelector('#svs-res'); if (r) r.innerHTML = resultados(); };
  if (!S.paraTi && ctx.lista().length && !S._pt) {
    S._pt = true;
    const seeds = sementesAuto(ctx.lista(), ctx.estadoDe);
    const tipoAuto = ctx.lista().filter((x) => x.type === 'series').length >= ctx.lista().filter((x) => x.type === 'movie').length ? 'ambos' : 'ambos';
    calcula(seeds, tipoAuto, jaTenho()).then((r) => { S.paraTi = r.slice(0, 18); S._pt = false; const box = root.isConnected && root.querySelector('#svs-parati'); if (box) ctx.repinta(); }).catch(() => { S.paraTi = []; S._pt = false; });
  }
  let t;
  const onInput = (e) => {
    if (e.target.id !== 'svs-q') return;
    clearTimeout(t); const q = e.target.value.trim(); const box = root.querySelector('#svs-sug');
    if (q.length < 2) { box.hidden = true; return; }
    t = setTimeout(async () => {
      box.hidden = false; box.innerHTML = '<p class="hint">A procurar…</p>';
      const [tit, pes] = await Promise.all([procuraTitulos(q), procuraPessoas(q)]);
      if (e.target.value.trim() !== q) return;
      S._tit = tit; S._pes = pes;
      box.innerHTML = (pes.length ? `<p class="svs-grp">Pessoas</p>${pes.map((p, i) => `<button class="svs-op" data-svs-p="${i}"><span class="sv-foto" data-pessoa="${esc(p.nome)}" aria-hidden="true">${esc(p.nome.slice(0, 1))}</span><b>${esc(p.nome)}</b><small>${esc(p.desc)}</small></button>`).join('')}` : '')
        + (tit.length ? `<p class="svs-grp">Séries e filmes</p>${tit.map((m, i) => `<button class="svs-op" data-svs-t="${i}">${url(m.poster) ? `<img src="${esc(m.poster)}" alt="" referrerpolicy="no-referrer">` : '<span class="svs-av"></span>'}<b>${esc(m.name)}</b><small>${m.type === 'series' ? 'Série' : 'Filme'}${m.releaseInfo ? ' · ' + esc(m.releaseInfo) : ''}</small></button>`).join('')}` : '')
        || '<p class="hint">Nada encontrado.</p>';
      ctx.fotos?.(box);
    }, 320);
  };
  const onClick = async (e) => {
    const b = e.target.closest('button, a'); if (!b || !root.contains(b)) return;
    const d = b.dataset;
    if (d.svsP !== undefined || d.svsT !== undefined) {
      const s = d.svsP !== undefined ? S._pes[+d.svsP] : S._tit[+d.svsT];
      if (s && !S.seeds.some((x) => (x.qid && x.qid === s.qid) || (x.id && x.id === s.id))) S.seeds.push(d.svsP !== undefined ? s : { id: s.id, type: s.type, name: s.name, genres: s.genres || s.genre || [] });
      if (d.svsT !== undefined && S.seeds.every((x) => x.qid || x.type === s.type) && S.tipo !== 'ambos') S.tipo = s.type;
      ctx.repinta(); root.querySelector('#svs-q')?.focus(); return;
    }
    if (d.svsTira !== undefined) { S.seeds.splice(+d.svsTira, 1); ctx.repinta(); return; }
    if (d.svsTipo) { S.tipo = d.svsTipo; if (S.res) { S.res = null; } ctx.repinta(); return; }
    if (d.svsIr) {
      if (!S.seeds.length) return;
      S.aCalcular = true; S.erro = ''; pintaRes();
      try { S.res = await calcula(S.seeds, S.tipo, jaTenho()); } catch (err) { S.erro = 'Não consegui ir buscar sugestões agora. Verifica a internet.'; }
      S.aCalcular = false; if (root.isConnected) pintaRes();
      return;
    }
    if (d.svsQuero) {
      const x = [...(S.res || []), ...(S.paraTi || [])].find((y) => y.id === d.svsQuero); if (!x) return;
      await ctx.junta(x); b.textContent = 'Juntei'; b.disabled = true; return;
    }
    if (d.svsVer) { ctx.abrir({ id: d.svsVer, type: d.type, ...([...(S.res || []), ...(S.paraTi || [])].find((y) => y.id === d.svsVer) || {}) }); }
  };
  const onKey = (e) => { if (e.key === 'Enter' && e.target.id === 'svs-q') { e.preventDefault(); root.querySelector('.svs-op')?.click(); } };
  root.addEventListener('input', onInput); root.addEventListener('click', onClick); root.addEventListener('keydown', onKey);
}
