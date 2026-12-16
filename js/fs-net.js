// Festivais na internet, só com fontes gratuitas e sem chave:
// - MusicBrainz (datas, local, site oficial e cartaz de cada edição; máximo 1 pedido por segundo)
// - Event Art Archive (cartazes/posters das edições, quando existem)
// - Wikipédia (imagem e resumo do festival)
// - Deezer (fotografia de cada artista, via JSONP porque a API não permite CORS)
// Tudo fica em cache no localStorage para não repetir pedidos.

const MB = 'https://musicbrainz.org/ws/2/';
const DIA = 864e5;
const hojeK = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };

function cacheGet(k, ttl) { try { const c = JSON.parse(localStorage.getItem(k) || 'null'); if (c && Date.now() - c.t < ttl) return c.d; } catch { /* sem cache */ } return undefined; }
function cacheSet(k, d) { try { localStorage.setItem(k, JSON.stringify({ t: Date.now(), d })); } catch { /* cheio: ignora */ } }

// Fila para respeitar o limite do MusicBrainz (1 pedido por segundo).
let fila = Promise.resolve(); let ultimo = 0;
function mb(path, ttl = DIA) {
  const k = 'fp-mb:' + path; const c = cacheGet(k, ttl); if (c !== undefined) return Promise.resolve(c);
  const p = fila.then(async () => {
    const espera = Math.max(0, ultimo + 1100 - Date.now()); if (espera) await new Promise((r) => setTimeout(r, espera));
    ultimo = Date.now();
    const r = await fetch(MB + path + (path.includes('?') ? '&' : '?') + 'fmt=json', { headers: { Accept: 'application/json' } });
    if (r.status === 503) { ultimo = Date.now() + 1500; throw new Error('ocupado'); }
    if (!r.ok) throw new Error('rede');
    const d = await r.json(); cacheSet(k, d); return d;
  });
  fila = p.catch(() => {});
  return p;
}

const limpa = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\b(meo|nos|vodafone|edp|super bock)\b/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim();
const ano = (e) => Number(String(e['life-span']?.begin || '').slice(0, 4)) || 0;

// Edições de um festival (eventos do tipo Festival), da mais antiga para a mais recente.
export async function edicoes(nome) {
  const q = `event:"${nome.replace(/"/g, '')}" AND type:Festival`;
  const d = await mb('event/?limit=50&query=' + encodeURIComponent(q));
  const alvo = limpa(nome);
  return (d.events || []).filter((e) => e['life-span']?.begin && (limpa(e.name).includes(alvo) || alvo.includes(limpa(e.name).replace(/\b(19|20)\d\d\b/g, '').trim())))
    .sort((a, b) => String(a['life-span'].begin).localeCompare(String(b['life-span'].begin)));
}

// A próxima edição (ou a última, se a próxima ainda não está anunciada).
export async function edicaoAtual(nome) {
  const l = await edicoes(nome); if (!l.length) return null;
  const h = hojeK();
  const prox = l.find((e) => String(e['life-span'].end || e['life-span'].begin) >= h);
  const e = prox || l[l.length - 1];
  return { mbid: e.id, nome: e.name, inicio: dataK(e['life-span'].begin), fim: dataK(e['life-span'].end || e['life-span'].begin), futura: !!prox, ano: ano(e) };
}
const dataK = (s) => (/^\d{4}-\d\d-\d\d$/.test(s || '') ? s : '');

// Pesquisa livre (qualquer festival do mundo).
export async function procura(texto) {
  const d = await mb('event/?limit=20&query=' + encodeURIComponent(`event:(${texto.replace(/[^\p{L}\p{N} ]/gu, ' ')}) AND type:Festival`));
  return (d.events || []).filter((e) => e['life-span']?.begin).sort((a, b) => String(b['life-span'].begin).localeCompare(String(a['life-span'].begin)))
    .slice(0, 12).map((e) => ({ mbid: e.id, nome: e.name, inicio: dataK(e['life-span'].begin), fim: dataK(e['life-span'].end || e['life-span'].begin), ano: ano(e) }));
}

// Detalhe de uma edição: local, site, cartaz (com cabeças de cartaz primeiro).
const PESO = { 'main performer': 0, headliner: 0, 'support act': 1, 'guest performer': 2 };
export async function edicao(mbid) {
  const e = await mb(`event/${mbid}?inc=artist-rels+place-rels+area-rels+url-rels`);
  const rels = e.relations || [];
  const place = rels.find((r) => r['target-type'] === 'place')?.place;
  const area = rels.find((r) => r['target-type'] === 'area')?.area;
  const site = rels.find((r) => r['target-type'] === 'url' && /official|homepage/i.test(r.type))?.url?.resource || '';
  const vistos = new Set();
  const artistas = rels.filter((r) => r['target-type'] === 'artist' && r.artist).map((r, i) => ({ nome: r.artist.name, mbid: r.artist.id, tipo: r.type, peso: PESO[r.type] ?? 3, dia: dataK(r.begin || ''), hora: /^\d\d:\d\d/.test(r.attributes?.time || r['attribute-values']?.time || '') ? (r.attributes?.time || r['attribute-values']?.time).slice(0, 5) : '', i }))
    .filter((a) => !vistos.has(a.mbid) && vistos.add(a.mbid))
    .sort((a, b) => a.peso - b.peso || a.i - b.i);
  return {
    mbid, nome: e.name, inicio: dataK(e['life-span']?.begin), fim: dataK(e['life-span']?.end || e['life-span']?.begin),
    local: [place?.name, area?.name].filter(Boolean).filter((x, i, a) => a.indexOf(x) === i).join(', '),
    site: /^https?:\/\//.test(site) ? site : '', artistas, cancelado: !!e.cancelled
  };
}

// Cartaz (imagem) da edição no Event Art Archive. Usado como <img src>, com recurso se falhar.
export const posterEAA = (mbid, tam = 500) => `https://eventartarchive.org/event/${mbid}/front-${tam}`;

// Imagem e resumo da Wikipédia (pt, depois en).
export async function wiki(nome) {
  const k = 'fp-wk:' + nome; const c = cacheGet(k, 7 * DIA); if (c !== undefined) return c;
  let out = null;
  for (const lang of ['pt', 'en']) {
    try {
      const r = await fetch(`https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(nome.replace(/ /g, '_'))}?redirect=true`);
      if (!r.ok) continue; const d = await r.json();
      if (d.type === 'disambiguation') continue;
      out = { img: d.originalimage?.source || d.thumbnail?.source || '', texto: d.extract || '', url: d.content_urls?.desktop?.page || '' }; break;
    } catch { /* tenta a seguinte */ }
  }
  cacheSet(k, out); return out;
}

// Fotografia de um artista (Deezer, JSONP). Devolve '' se não houver.
let nJ = 0; const emCurso = new Map(); let ativos = 0; const espera = [];
const vez = () => new Promise((r) => { if (ativos < 4) { ativos++; r(); } else espera.push(r); });
const solta = () => { const n = espera.shift(); if (n) n(); else ativos--; };
export function fotoArtista(nome) {
  const key = 'fp-art:' + nome.toLowerCase(); const c = cacheGet(key, 30 * DIA); if (c !== undefined) return Promise.resolve(c);
  if (emCurso.has(key)) return emCurso.get(key);
  const p = vez().then(() => new Promise((res) => {
    const cb = '__fpDz' + (++nJ); const s = document.createElement('script'); let feito = false;
    const fim = (url) => { if (feito) return; feito = true; delete window[cb]; s.remove(); clearTimeout(t); cacheSet(key, url); res(url); };
    const t = setTimeout(() => { feito = true; delete window[cb]; s.remove(); res(''); }, 8000);
    window[cb] = (d) => { const a = (d?.data || [])[0]; const ok = a && limpa(a.name) === limpa(nome); fim(ok ? (a.picture_medium || a.picture || '') : ''); };
    s.src = `https://api.deezer.com/search/artist?q=${encodeURIComponent(nome)}&limit=1&output=jsonp&callback=${cb}`;
    s.onerror = () => { if (!feito) { feito = true; delete window[cb]; s.remove(); clearTimeout(t); res(''); } };
    document.head.appendChild(s);
  })).finally(() => { solta(); emCurso.delete(key); });
  emCurso.set(key, p); return p;
}

// Preenche as <img data-artista="Nome"> dentro de um elemento, à medida que as fotos chegam.
export function carregaFotos(root) {
  root.querySelectorAll('[data-artista]:not([data-ok])').forEach((el) => {
    el.dataset.ok = '1';
    fotoArtista(el.dataset.artista).then((u) => { if (u && el.isConnected) { el.style.backgroundImage = `url("${u.replace(/"/g, '')}")`; el.classList.add('com-foto'); } });
  });
}
