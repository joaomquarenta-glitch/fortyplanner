// Instagram · Projeto · Publicar: as stories de hoje, as publicações por ordem, o que falta aprovar e os destaques.
// As fotos e os vídeos são privados: ficam no balde «planner-projeto» e só abrem com ligações de 6 horas,
// pedidas à função planner-instagram pela própria conta. Nada disto está no repositório.
import { callFunction } from './sync.js';
import { icon } from './icones.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const DIAS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const data = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
export const diaCurto = (k) => { const d = data(k); return `${DIAS[d.getDay()]}, ${d.getDate()} ${MES[d.getMonth()]}`; };
const eVideo = (f) => /\.(mp4|mov)$/i.test(f);
const nomeDe = (f) => f.split('/').pop();

// ---------- ligações para os ficheiros ----------
let urls = {}; let ate = 0; const pedidos = new Map();
async function ligacoes(nomes) {
  if (Date.now() > ate) { urls = {}; ate = Date.now() + 5 * 3600e3; }
  const faltam = [...new Set(nomes)].filter((n) => !urls[n]);
  for (let i = 0; i < faltam.length; i += 150) {
    const lote = faltam.slice(i, i + 150), k = lote.join('|');
    if (!pedidos.has(k)) pedidos.set(k, callFunction('planner-instagram', { action: 'ficheiros', nomes: lote }).finally(() => pedidos.delete(k)));
    Object.assign(urls, (await pedidos.get(k)).urls || {});
  }
  return urls;
}
// Põe as imagens no sítio depois de cada pintura.
export async function poeFotos(root) {
  const xs = [...root.querySelectorAll('img[data-pf]')]; if (!xs.length) return;
  try {
    const u = await ligacoes(xs.map((x) => x.dataset.pf));
    xs.forEach((x) => { if (u[x.dataset.pf]) { x.src = u[x.dataset.pf]; x.removeAttribute('data-pf'); } else x.closest('.ip-img')?.classList.add('sem'); });
  } catch { xs.forEach((x) => x.closest('.ip-img')?.classList.add('sem')); }
}
export async function tocaVideo(botao) {
  const f = botao.dataset.pvideo, u = (await ligacoes([f]))[f]; if (!u) throw new Error('Este vídeo ainda não está na app.');
  const v = document.createElement('video'); v.src = u; v.controls = true; v.playsInline = true; v.autoplay = true; v.loop = botao.dataset.loop === '1'; v.className = 'ip-video';
  botao.replaceWith(v); v.play().catch(() => {});
}
// Guardar: descarrega para o aparelho, com o nome do ficheiro.
export async function guardaFicheiros(nomes) {
  const u = await ligacoes(nomes); const bons = nomes.filter((n) => u[n]); if (!bons.length) throw new Error('Os ficheiros ainda não estão na app.');
  for (const [i, n] of bons.entries()) {
    if (i) await new Promise((r) => setTimeout(r, 500)); // o browser ignora descargas todas ao mesmo tempo
    const a = document.createElement('a'); a.href = u[n] + '&download=' + encodeURIComponent(nomeDe(n)); a.download = nomeDe(n); a.rel = 'noopener'; document.body.append(a); a.click(); a.remove();
  }
  return bons.length;
}
// Partilhar: no telemóvel abre a lista de apps, e o Instagram recebe a foto ou o vídeo.
const prontos = new Map();
export const podePartilhar = () => { try { return !!navigator.canShare && navigator.canShare({ files: [new File(['x'], 'x.jpg', { type: 'image/jpeg' })] }); } catch { return false; } };
export async function partilha(nomes) {
  const k = nomes.join('|');
  if (!prontos.has(k)) {
    const u = await ligacoes(nomes);
    const fs = await Promise.all(nomes.filter((n) => u[n]).map(async (n) => { const r = await fetch(u[n]); if (!r.ok) throw new Error('Não consegui abrir o ficheiro.'); return new File([await r.blob()], nomeDe(n), { type: eVideo(n) ? 'video/mp4' : 'image/jpeg' }); }));
    if (!fs.length) throw new Error('Os ficheiros ainda não estão na app.');
    prontos.clear(); prontos.set(k, fs);
  }
  try { await navigator.share({ files: prontos.get(k) }); return 'feito'; } catch (e) {
    if (e.name === 'AbortError') return 'feito';
    if (e.name === 'NotAllowedError') return 'outra-vez'; // o toque expirou enquanto descarregava
    throw e;
  }
}

// ---------- vista ----------
const quadro = (v) => {
  const img = v.th ? `<img data-pf="${esc(v.th)}" alt="${esc(v.alt || '')}" loading="lazy">` : '';
  return v.video ? `<button class="ip-img vid" data-pvideo="${esc(v.video)}" aria-label="Ver o vídeo">${img}<i aria-hidden="true">${icon('play')}</i></button>` : `<div class="ip-img">${img}</div>`;
};
const imagens = (x) => { const vs = x.ver || []; return vs.length ? `<div class="ip-ims${vs.length > 1 ? ' varias' : ''}">${vs.map(quadro).join('')}</div>` : ''; };
export function botoesFicheiros(x) {
  const falta = new Set(x.falta || []); const gs = (x.guardar || []).map((g) => ({ ...g, fs: g.fs.filter((f) => !falta.has(f)) })).filter((g) => g.fs.length && g.t);
  const todos = (x.ficheiros || []).filter((f) => !falta.has(f)); const um = gs.length ? gs[0].fs : todos;
  if (!um.length) return '';
  return (podePartilhar() ? `<button class="btn small" data-ppartilha="${esc(um.join(','))}">Partilhar</button>` : '')
    + (gs.length ? gs : [{ fs: todos, t: todos.length > 1 ? `Guardar as ${todos.length} fotos` : 'Guardar' }]).map((g) => `<button class="btn small ghost" data-pguarda="${esc(g.fs.join(','))}">${esc(g.t)}</button>`).join('');
}
const legenda = (x) => (x.legenda ? `<details class="ip-leg"${matchMedia('(min-width: 861px)').matches ? ' open' : ''}><summary>Legenda</summary><p>${esc(x.legenda)}</p></details>` : '');
const linhas = (x) => ((x.linhas || []).length ? `<dl class="ip-li">${x.linhas.map(([a, b]) => `<div><dt>${esc(a)}</dt><dd>${esc(b)}</dd></div>`).join('')}</dl>` : '');
const textos = (x) => `${x.tipo ? `<p class="ip-sub">${esc(x.tipo)}</p>` : ''}${x.desc ? `<p>${esc(x.desc)}</p>` : ''}${linhas(x)}${(x.ver || []).filter((v) => v.nota).map((v) => `<p class="ip-nt">${esc(v.nota)}</p>`).join('')}`;
const copiar = (x, id) => (x.legenda ? `<button class="btn small ghost" data-pcopia="${esc(id)}">Copiar legenda</button>` : '');

function cartao(x, { n, topo, extra, cls = '' }) {
  return `<article class="card ip-pub ${cls}" id="ip-${esc(x.id)}">${imagens(x)}<div class="ip-pub-t"><header>${n ? `<span class="ip-n2">${n}</span>` : ''}<div>${topo ? `<p class="ip-qd">${topo}</p>` : ''}<h4>${esc(x.t)}</h4></div></header>${textos(x)}${legenda(x)}<div class="ip-ac">${extra}</div></div></article>`;
}

// Mostra os primeiros e guarda o resto atrás de um toque, para a página não ficar sem fim.
const corta = (xs, n, k, nome) => (xs.length <= n + 1 ? xs.join('') : xs.slice(0, n).join('') + `<details class="ip-mais ip-resto" data-k="${k}"><summary>${nome} (${xs.length - n})</summary>${xs.slice(n).join('')}</details>`);

export const postDe = (posts, x) => posts.find((p) => p.pag === x.id) || null;
// O primeiro dia livre a partir de amanhã, para uma aprovação entrar no fim da ordem.
export function diaLivre(posts, today, depois) {
  const cheio = new Set(posts.filter((p) => p.kind !== 'Story' && p.status !== 'Ideia').map((p) => p.date));
  const d = data(depois && depois > today ? depois : today);
  for (let i = 0; i < 120; i++) { d.setDate(d.getDate() + 1); const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; if (!cheio.has(k)) return k; }
  return today;
}

export function publicarHtml(d, E, posts, today) {
  const P = d.publicar; if (!P) return '<p class="hint">As fotos e os vídeos ainda não chegaram. Abre a app com internet e a sincronização ligada.</p>';
  const st = E.stories || {}, ap = E.aprovar || {};
  const hoje = (P.hoje || []).filter((x) => (x.ver || []).length);
  // Por ordem: a data que conta é a da agenda, porque a pessoa pode tê-la mudado.
  const plano = (P.plano || []).map((x) => { const p = postDe(posts, x); return { x, p, date: p ? p.date : x.date, time: p ? p.time : x.time }; }).filter((o) => o.date).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  const porFazer = plano.filter((o) => o.p && o.p.status !== 'Publicado'), feitas = plano.filter((o) => o.p && o.p.status === 'Publicado');
  const espera = (P.aprovar || []).filter((x) => !ap[x.id]), sim = (P.aprovar || []).filter((x) => ap[x.id] && ap[x.id].r === 'sim'), nao = (P.aprovar || []).filter((x) => ap[x.id] && ap[x.id].r === 'nao');
  const velho = P.dia !== today;
  return `<section class="ip-s"><div class="ip-h"><h3>Hoje</h3>${velho ? `<span class="ip-et">Preparado para ${diaCurto(P.dia).toLowerCase()}</span>` : ''}</div>
      ${hoje.map((x) => { const k = P.dia + ' ' + x.id, f = !!st[k]; return cartao(x, { cls: 'hoje' + (f ? ' ok' : ''), topo: 'Story', extra: botoesFicheiros(x) + copiar(x, x.id) + `<button class="btn small ghost" data-pstory="${esc(k)}" aria-pressed="${f}">${f ? '✓ Já publicaste' : 'Já publiquei'}</button>` }); }).join('')}
      ${porFazer.filter((o) => o.date === today).map((o) => `<a class="card ip-lig" href="#ip-${esc(o.x.id)}" data-pvai="${esc(o.x.id)}"><b>${esc(o.time)} · ${esc(o.x.t)}</b><span>Ver em baixo</span></a>`).join('')}</section>
    <section class="ip-s"><h3>Por ordem</h3><p class="ip-lead">Nada sai sozinho: guardas, copias a legenda e publicas no Instagram à hora marcada.</p>
      ${porFazer.length ? corta(porFazer.map((o, i) => { const x = o.x, atras = o.date < today; return cartao({ ...x, legenda: o.p.caption }, { n: i + 1, topo: `${o.date === today ? 'Hoje' : diaCurto(o.date)}, ${esc(o.time)} · ${esc(x.kind || o.p.kind)}${x.teste ? ' de teste' : ''}${atras ? ' · <b>já passou</b>' : ''}`, extra: botoesFicheiros(x) + (o.p.caption ? `<button class="btn small ghost" data-pcopia="${esc(x.id)}">Copiar legenda</button>` : '') + `<button class="btn small ghost" data-id="${esc(o.p.id)}">Mudar</button><button class="btn small ghost" data-ppubl="${esc(o.p.id)}">Já publiquei</button>` }); }), 4, 'ordem', 'Ver as seguintes') : '<p class="hint">Não falta publicar nada.</p>'}
      ${feitas.length ? `<details class="ip-mais" data-k="feitas"><summary>Já publicadas (${feitas.length})</summary>${feitas.map((o) => `<div class="ip-fe"><span>${diaCurto(o.date)} · ${esc(o.x.t)}</span><button class="btn small ghost" data-ppubl="${esc(o.p.id)}">Afinal não</button></div>`).join('')}</details>` : ''}</section>
    <section class="ip-s"><h3>Para aprovares</h3>
      ${espera.length ? corta(espera.map((x) => cartao(x, { extra: `<button class="btn small" data-psim="${esc(x.id)}">Sim, põe na agenda</button><button class="btn small ghost" data-pnao="${esc(x.id)}">Não quero</button>` + copiar(x, x.id) + botoesFicheiros(x).replace('class="btn small"', 'class="btn small ghost"') })), 3, 'aprovar', 'Ver as outras') : '<p class="hint">Já respondeste a tudo.</p>'}
      ${sim.concat(nao).length ? `<details class="ip-mais" data-k="resp"><summary>Já respondidas (${sim.length + nao.length})</summary>${sim.concat(nao).map((x) => { const p = postDe(posts, x); return `<div class="ip-fe"><span>${ap[x.id].r === 'sim' ? 'Sim' : 'Não'}${p ? ', ' + diaCurto(p.date).toLowerCase() : ''} · ${esc(x.t)}</span>${p ? `<button class="btn small ghost" data-id="${esc(p.id)}">Mudar</button>` : ''}<button class="btn small ghost" data-pvolta="${esc(x.id)}">Voltar atrás</button></div>`; }).join('')}</details>` : ''}</section>
    ${(P.destaques || []).length ? `<section class="ip-s"><h3>Destaques</h3><div class="ip-des">${P.destaques.map((x) => cartao(x, { cls: 'em-pe', extra: botoesFicheiros(x) })).join('')}</div></section>` : ''}`;
}

export function efeitosHtml(d, E) {
  const q = E.efeitos || {}, gs = d.efeitos || []; if (!gs.length) return '<p class="hint">Os efeitos ainda não chegaram.</p>';
  const n = gs.reduce((s, g) => s + g.itens.length, 0), esc2 = Object.keys(q).length;
  return `<p class="ip-lead">${n} efeitos para os teus Reels. Toca para ver a mexer e marca os que queres usar.${esc2 ? ` Escolheste ${esc2}.` : ''}</p>
    ${esc2 ? `<section class="ip-s"><h3>Os que escolheste</h3><div class="ip-ct">${gs.flatMap((g) => g.itens).filter((x) => q[x.n]).map((x) => `<button class="chip on" data-pefeito="${esc(x.n)}">${esc(x.t)} ×</button>`).join('')}</div></section>` : ''}
    ${gs.map((g) => `<section class="ip-s"><h3>${esc(g.t)}</h3><div class="ip-efs">${g.itens.map((x) => `<article class="card ip-ef"><button class="ip-img vid" data-loop="1" data-pvideo="efeitos/${esc(x.n)}.mp4" aria-label="Ver ${esc(x.t)}"><img data-pf="efeitos/${esc(x.n)}.jpg" alt="" loading="lazy"><i aria-hidden="true">${icon('play')}</i></button><div><b>${esc(x.t)}</b><button class="btn small ${q[x.n] ? '' : 'ghost'}" data-pefeito="${esc(x.n)}" aria-pressed="${!!q[x.n]}">${q[x.n] ? '✓ Quero' : 'Quero'}</button></div></article>`).join('')}</div></section>`).join('')}`;
}
