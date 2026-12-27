// Leitor dos Livros · o ecrã de leitura, ao estilo de um Kindle. Abre por cima da app e fecha com a seta, Esc ou voltar atrás.
// O livro (js/leitor-livro.js) é uma lista de palavras: sublinhados, notas e a página onde se vai guardam-se pelo número da
// palavra, por isso servem em qualquer ecrã e tamanho de letra. Só está no ecrã a parte que se está a ler.
import { db } from './db.js';
import { abreLivro, PAL_PAG } from './leitor-livro.js';
import { vozPT } from './rel-comum.js';
import { vibra } from './toque.js';

const es = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
const lp = (w) => w.toLowerCase().replace(/^[^\p{L}\d]+|[^\p{L}\d]+$/gu, '');
const semA = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const hoje = () => { const d = new Date(), p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
const CORES = [['y', 'amarelo'], ['b', 'azul'], ['p', 'rosa'], ['g', 'verde']];
const LINGUAS = { pt: 'Português', en: 'Inglês', es: 'Espanhol', fr: 'Francês', it: 'Italiano', de: 'Alemão' };
export const NOVO = { pos: 0, hs: [], ms: [], wpm: 230, min: 0, max: 0, t: 0 };
export const chaveFicheiro = (id) => 'ficheiro:' + id, chaveEstado = (id) => 'leitor:' + id;
const ERROS = {
  tipo: 'Este ficheiro não é um livro que eu saiba abrir. Servem EPUB, PDF e os do Kindle (MOBI e AZW3).',
  protegido: 'Este livro tem proteção da loja, por isso só abre na app onde foi comprado.',
  estragado: 'Não consegui abrir este ficheiro. Pode estar incompleto.', vazio: 'Este ficheiro não tem texto.', rede: 'Preciso de internet para abrir o primeiro PDF. Tenta outra vez com rede.'
};
export const erroLivro = (e) => ERROS[e?.cod] || 'Não consegui abrir este livro. Tenta outra vez.';

const I = { volta: 'M15 5l-7 7 7 7', lupa: 'M11 17.500a6.500 6.500 0 1 0 0-13 6.500 6.500 0 0 0 0 13zM16 16l4.500 4.500', marca: 'M7 4h10v16l-5-4-5 4z', x: 'M6 6l12 12M18 6L6 18', indice: 'M9 6h11M9 12h11M9 18h11M4 6h.5M4 12h.5M4 18h.5', letra: 'M3 19L8.500 5 14 19M5 14.500h7M20.500 12v7M20.500 15.500a2.800 3.200 0 1 1-5.600 0 2.800 3.200 0 0 1 5.600 0', quem: 'M9 11.500a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7zM3 20c0-4 2.500-6 6-6s6 2 6 6M16 5a3.500 3.500 0 0 1 0 6.500M18 14.500c2 .8 3 2.700 3 5.500', resumo: 'M4 12a8 8 0 1 0 2.500-5.800M4 4v4.500h4.500M12 8v4.500l3 2', ouvir: 'M4 14v-2a8 8 0 0 1 16 0v2M4 14h3v6H5.500A1.500 1.500 0 0 1 4 18.500zM20 14h-3v6h1.500a1.500 1.500 0 0 0 1.500-1.500z' };
const svg = (n) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${I[n]}"/></svg>`;

let aberto = null, aAbrir = false;
export const fechaLeitor = () => aberto?.();

/** Abre o livro `id` no leitor. aoSair(livro) corre ao fechar, já com a página guardada. Lança {cod} se o ficheiro não abrir. */
export async function abreLeitor(id, op = {}) {
  if (aberto || aAbrir) return; aAbrir = true; try { await abre(id, op); } finally { aAbrir = false; }
}
async function abre(id, { aoSair } = {}) {
  const [bk, f] = await Promise.all([db.get('livros', id), db.get('livros', chaveFicheiro(id))]);
  if (!bk || !f?.blob) throw Object.assign(new Error('sem ficheiro'), { cod: 'falta' });
  const D = document.createElement('dialog'); D.className = 'le'; D.setAttribute('aria-label', bk.title); D.innerHTML = '<p class="le-espera" role="status">A abrir o livro…</p>';
  document.body.append(D); D.showModal();
  let L; try { L = await abreLivro(f.blob); } catch (e) { D.close(); D.remove(); throw e; }
  if (!D.open) { D.remove(); L.pdf?.fecha(); return; }
  const { W, G, B, P } = L, N = W.length, ling = (L.lingua || bk.ebook?.lingua || 'pt').slice(0, 2).toLowerCase();
  const S = { ...NOVO, ...await db.get('settings', chaveEstado(id)) };
  let T = { fs: innerWidth < 600 ? 19 : 21, f: 'Literata', lh: 1.6, mg: 1, al: 'justify', tom: 'linho', luz: 0, vel: 1 };
  try { T = { ...T, ...JSON.parse(localStorage.getItem('fp-leitor') || '{}') }; } catch (e) { /* fica como de origem */ }
  if (S.pos >= N) S.pos = Math.max(0, N - 1);
  if (!S.t && P[1] && B.slice(P[0].k, P[0].k + P[0].n).every((b) => b.c === 'i') && bk.ebook?.gut) S.pos = P[1].a; // a capa já se viu na estante
  const temPag = !!L.pdf; let tal = temPag && (L.soPagina || S.tal);

  D.innerHTML = `<main class="le-ler" tabindex="-1">
    <div class="le-jan"><div class="le-fl" lang="${es(L.lingua || 'pt-PT')}"></div></div>${temPag ? '<div class="le-pdf" hidden><canvas></canvas></div>' : ''}
    <div class="le-bar le-top"><button class="le-ib" data-sai aria-label="Voltar aos Livros">${svg('volta')}</button><button class="le-ib" data-f="procurar" aria-label="Procurar no livro">${svg('lupa')}</button><b></b><span class="le-ib"></span><button class="le-ib" data-marca aria-label="Marcar esta página" aria-pressed="false">${svg('marca')}</button></div>
    <div class="le-bar le-pe"><span></span><span></span><span></span></div>
    <div class="le-bar le-fer"><div>${[['indice', 'Índice'], ['letra', 'Letra'], ['quem', 'Quem é'], ['resumo', 'Até aqui'], ['ouvir', 'Ouvir']].map(([k, n]) => `<button data-f="${k}">${svg(k)}${n}</button>`).join('')}</div></div><div class="le-fio"></div></main>
    <div class="le-pop" role="dialog" aria-label="Palavra escolhida" hidden></div><aside class="le-fol" role="dialog" hidden></aside><div class="le-luz"></div>`;
  const $ = (s) => D.querySelector(s), K = $('.le-ler'), fl = $('.le-fl'), jan = $('.le-jan'), pop = $('.le-pop'), fol = $('.le-fol'), [pFalta, pPag, pPc] = $('.le-pe').children;

  // ---------- guardar ----------
  let sujo = 0, inicio = S.t;
  const grava = async () => { clearTimeout(sujo); sujo = 0; S.t = Date.now(); inicio = S.t; await db.set('settings', chaveEstado(id), { ...S }); };
  const save = (ja) => { if (ja) { grava(); return; } if (!sujo) sujo = setTimeout(grava, 4000); };
  const pagina = (i) => temPag ? Math.max(0, L.pdf.inicio.findLastIndex((x) => x <= i)) + 1 : Math.floor(i / PAL_PAG) + 1;
  async function registo(fim) {
    const b = await db.get('livros', id); if (!b) return null; const p = fim ? L.paginas : Math.min(L.paginas, tal ? pg + 1 : pagina(S.pos));
    const ant = (b.log || []).filter((x) => x.date < hoje()).at(-1)?.page || 0;
    if (p !== ant || (b.log || []).some((x) => x.date === hoje())) b.log = [...(b.log || []).filter((x) => x.date !== hoje()), { date: hoje(), page: p }].sort((x, y) => x.date.localeCompare(y.date));
    if (b.status === 'por-ler') b.status = 'a-ler'; b.desejo = false; if (!b.start) b.start = hoje(); if (!b.pages) b.pages = L.paginas; b.updated = new Date().toISOString();
    await db.set('livros', id, b); return b;
  }

  // ---------- pôr a parte no ecrã e medir as páginas ----------
  let q = -1, E = [], pos0 = 0, X = [], pags = 1, pg = 0, larg = 1, t0 = Date.now(); const urls = new Map();
  const qual = (i) => { const k = P.findLastIndex((p) => p.a <= i); return k < 0 ? 0 : k; };
  const cap = (i) => { const k = L.toc.findLastIndex((x) => x.i <= i); if (k < 0) return { t: bk.title, a: 0, z: L.toc[0] ? L.toc[0].i - 1 : N - 1 }; const c = L.toc[k]; let pai = null; if (c.n) for (let j = k; j >= 0; j--) if (L.toc[j].n < c.n) { pai = L.toc[j]; break; } const z = L.toc.find((x) => x.i > c.i); return { t: pai ? pai.t + ' · ' + c.t : c.t, a: c.i, z: z ? z.i - 1 : N - 1 }; };
  function monta(k) {
    if (q === k) return; q = k; const p = P[k], T2 = { h: 'h2', k: 'h3', p: 'p', q: 'p', l: 'p', s: 'p', i: 'figure' };
    if (!p) return;
    fl.innerHTML = B.slice(p.k, p.k + p.n).map((b) => {
      if (b.c === 'i') return `<figure><i data-i="${b.a}"><img alt="" data-u="${es(b.url)}"></i></figure>`;
      let h = `<${T2[b.c]}${'qls'.includes(b.c) ? ` class="le-${b.c}"` : ''}>`; for (let i = b.a; i <= b.z; i++) h += `<i data-i="${i}"${G[i] ? ` class="${G[i] & 1 ? 'it' : ''}${G[i] & 2 ? ' ng' : ''}"` : ''}>${es(W[i])} </i>`; return h + `</${T2[b.c]}>`;
    }).join('');
    E = [...fl.querySelectorAll('i[data-i]')]; pos0 = p.a; pinta();
    fl.querySelectorAll('img[data-u]').forEach(async (im) => { const u = im.dataset.u; try { if (!urls.has(u)) urls.set(u, URL.createObjectURL(await L.imagem(u))); im.onload = () => { if (im.isConnected) mede(); }; im.src = urls.get(u); } catch (e) { im.closest('figure')?.remove(); } });
  }
  const el = (i) => E[i - pos0];
  function mede() {
    if (tal) { vaiPag(pg); return; }
    const w = D.clientWidth, m = w < 600 ? [16, 26, 42][T.mg] : [40, 72, 120][T.mg], duas = w >= 900, La = Math.floor(Math.min(w - 2 * m, duas ? 1240 : 680)), Ga = duas ? 72 : 40;
    jan.style.width = La + 'px'; jan.style.left = Math.round((w - La) / 2) + 'px'; fl.style.columnGap = Ga + 'px'; fl.style.columnWidth = (duas ? (La - Ga) / 2 : La) + 'px'; larg = La + Ga;
    X = E.map((e) => Math.max(0, Math.floor((e.offsetLeft + 2) / larg))); pags = (X.at(-1) || 0) + 1; mostra(X[S.pos - pos0] || 0, false, true);
  }
  function veste() { D.dataset.tom = T.tom; const s = fl.style; s.setProperty('--f', `"${T.f}"`); s.setProperty('--fs', T.fs + 'px'); s.setProperty('--lh', T.lh); s.setProperty('--al', T.al); $('.le-luz').style.opacity = T.luz / 100; try { localStorage.setItem('fp-leitor', JSON.stringify(T)); } catch (e) { /* sem espaço */ } }
  const primeira = () => { const k = X.indexOf(pg); return pos0 + Math.max(0, k); }, ultima = () => pos0 + Math.max(0, X.lastIndexOf(pg));
  const desl = (x, an) => { fl.classList.toggle('an', !!an); fl.style.transform = `translateX(${x}px)`; };
  function mostra(n, an, fica) {
    pg = Math.max(0, Math.min(pags - 1, n)); desl(-pg * larg, an); if (!fica) S.pos = primeira();
    S.max = Math.max(S.max, ultima()); rodape();
  }
  // O ritmo de leitura mede-se pelas páginas viradas a um tempo normal.
  function conta() { const dt = (Date.now() - t0) / 6e4, li = tal ? 0 : ultima() - primeira(); t0 = Date.now(); if (dt < .06 || dt > 5) return; S.min += dt; const v = li / dt; if (v > 90 && v < 600) S.wpm = Math.round(S.wpm * .7 + v * .3); }
  let acabou = false;
  function vira(d) {
    if (tal) { if (d > 0) { conta(); if (pg === L.pdf.n - 1) { fimLivro(); return; } } vaiPag(pg + d); save(); return; }
    if (d > 0) conta(); else t0 = Date.now();
    const n = pg + d;
    if (n >= 0 && n < pags) { mostra(n, true); save(); return; }
    if (!P[q + d]) { mostra(pg, true, true); if (d > 0) fimLivro(); return; }
    monta(q + d); S.pos = d > 0 ? P[q].a : P[q].z; mede(); const alvo = pg; desl(-(alvo - d) * larg, false); fl.getBoundingClientRect(); mostra(alvo, true); save();
  }
  function vai(i, { an = false } = {}) { i = Math.max(0, Math.min(N - 1, i)); S.pos = i; t0 = Date.now(); if (tal) { vaiPag(pagina(i) - 1); save(); return; } const k = qual(i), igual = k === q; monta(k); if (igual) mostra(X[i - pos0] || 0, an, true); else mede(); save(); }
  function rodape() {
    const u = tal ? 0 : ultima(), c = tal ? cap(L.pdf.inicio[pg] ?? 0) : cap(u), pc = tal ? (pg + 1) / L.pdf.n : N > 1 ? (u + 1) / N : 1, m = Math.max(1, Math.round((c.z - u) / S.wpm));
    $('.le-top b').textContent = c.t; pFalta.textContent = tal ? '' : u >= c.z ? 'Fim do capítulo' : `${m} min no capítulo`;
    pPag.textContent = `Página ${tal ? pg + 1 : pagina(S.pos)} de ${L.paginas}`; pPc.textContent = Math.floor(pc * 100) + '%'; $('.le-fio').style.width = pc * 100 + '%';
    const a = tal ? L.pdf.inicio[pg] : primeira(), z = tal ? (L.pdf.inicio[pg + 1] ?? N) - 1 : u; $('[data-marca]').setAttribute('aria-pressed', S.ms.some((i) => i >= a && i <= z));
  }
  // PDF: a página tal como foi feita.
  let pint = 0, zoom = 1;
  async function vaiPag(n) {
    pg = Math.max(0, Math.min(L.pdf.n - 1, n)); S.pagPdf = pg; S.pos = Math.min(Math.max(0, N - 1), L.pdf.inicio[pg] || 0); rodape(); const vez = ++pint, cx = $('.le-pdf'), cv = document.createElement('canvas');
    try { await L.pdf.pinta(pg, (D.clientWidth - 16) * zoom, (D.clientHeight - 152) * (zoom > 1 ? 9 : 1), cv, Math.min(3, devicePixelRatio || 1)); } catch (e) { return; }
    if (vez === pint && D.open) { cx.replaceChildren(cv); cx.scrollTop = 0; cx.classList.toggle('zoom', zoom > 1); }
  }
  function modo(t) { tal = S.tal = t; zoom = 1; jan.hidden = t; if (temPag) $('.le-pdf').hidden = !t; K.classList.toggle('le-tal', t); if (t) vaiPag(S.pagPdf ?? pagina(S.pos) - 1); else { monta(qual(S.pos)); mede(); } }

  // ---------- sublinhar, notas, dicionário ----------
  function pinta() { if (!P[q]) return; for (const e of E) e.classList.remove('h-y', 'h-b', 'h-p', 'h-g', 'nt'); for (const h of S.hs) for (let i = Math.max(h.a, P[q].a); i <= Math.min(h.b, P[q].z); i++) { el(i)?.classList.add('h-' + h.c); if (h.n) el(i)?.classList.add('nt'); } }
  const txt = (a, b) => W.slice(a, b + 1).join(' ');
  let sel = null;
  function selec(a, b) { fl.querySelectorAll('.sel').forEach((e) => e.classList.remove('sel')); if (a == null) { sel = null; pop.hidden = true; return; } sel = [Math.min(a, b), Math.max(a, b)]; for (let i = sel[0]; i <= sel[1]; i++) el(i)?.classList.add('sel'); }
  const lugar = () => { const r = el(sel[0]).getBoundingClientRect(), z = el(sel[1]).getBoundingClientRect(), H = pop.offsetHeight; pop.style.top = (z.bottom + 12 + H < innerHeight ? z.bottom + 12 : Math.max(12, r.top - H - 12)) + 'px'; if (innerWidth >= 900) pop.style.left = Math.max(12, Math.min(innerWidth - 432, r.left)) + 'px'; else pop.style.left = ''; };
  function popup() {
    const [a, b] = sel, h = S.hs.find((x) => x.a <= b && x.b >= a), um = a === b, nm = um && nomes(ultima()).find((x) => x.ps.includes(lp(W[a]).replace(/['’]s$/, '')) && /^[^\p{L}]*\p{Lu}/u.test(W[a]));
    pop.innerHTML = `<div class="le-cor">${CORES.map(([c, n]) => `<button class="h-${c}" data-c="${c}" aria-label="Sublinhar a ${n}"></button>`).join('')}<span></span><button class="le-bt" data-n>Nota</button><button class="le-bt" data-cp>Copiar</button></div>
      ${h?.n ? `<p>${es(h.n)}</p>` : ''}${nm ? `<h3>${es(nm.t)}</h3><p class="le-m">Aparece ${nm.n} ${nm.n === 1 ? 'vez' : 'vezes'} até aqui. A primeira: «${es(frase(nm.i))}»</p>` : um ? `<h3>${es(lp(W[a]) || W[a])}</h3><div data-dic><p class="le-m">A procurar o significado…</p></div>` : ''}
      ${h || !um ? `<div class="le-lin">${h ? '<button class="le-bt" data-x>Tirar sublinhado</button>' : ''}${um ? '' : `<a class="le-bt" href="https://translate.google.com/?sl=auto&tl=pt-PT&op=translate&text=${encodeURIComponent(txt(a, b).slice(0, 1500))}" target="_blank" rel="noopener">Traduzir</a>`}</div>` : ''}`;
    pop.hidden = false; lugar();
    if (um && !nm) { const eu = sel; dicionario(lp(W[a]), ling).then((d) => { const c = pop.querySelector('[data-dic]'); if (!c || sel !== eu) return; c.innerHTML = d.ls?.length ? `<p class="le-m">${es(d.tipo)}</p>${d.ls.map((x) => `<p>${es(x)}</p>`).join('')}<p class="le-m">Wikcionário</p>` : `<p class="le-m">${d.rede ? 'Sem ligação ao dicionário.' : 'Esta palavra não vem no Wikcionário.'}</p>`; lugar(); }); }
  }
  function sub(c, n) { const [a, b] = sel, v = S.hs.find((h) => h.a <= b && h.b >= a); S.hs = S.hs.filter((h) => h.b < a || h.a > b); const x = { a, b, c: c || v?.c || 'y', n: n ?? v?.n ?? '' }; if (v && a === b) { x.a = v.a; x.b = v.b; } S.hs.push(x); S.hs.sort((p, r) => p.a - r.a); pinta(); save(true); return x; }
  pop.addEventListener('click', async (e) => {
    const t = e.target.closest('button'); if (!t) return; const s = t.dataset;
    if (s.c) { sub(s.c); selec(); } else if ('x' in s) { const [a, b] = sel; S.hs = S.hs.filter((h) => h.b < a || h.a > b); pinta(); save(true); selec(); }
    else if ('cp' in s) { const v = txt(...sel); try { await navigator.clipboard.writeText(v); t.textContent = 'Copiado'; } catch (er) { t.textContent = 'Não deu'; } }
    else if ('n' in s) {
      const h = sub(); selec(); pop.hidden = false; pop.innerHTML = `<form><p class="le-m">«${es(txt(h.a, h.b).slice(0, 90))}»</p><input class="le-in" aria-label="A tua nota" placeholder="Escreve a tua nota" maxlength="600" value="${es(h.n)}"><div class="le-lin"><button class="le-go">Guardar nota</button></div></form>`;
      const i = pop.querySelector('input'); i.focus(); pop.querySelector('form').onsubmit = (ev) => { ev.preventDefault(); h.n = i.value.trim(); pinta(); save(true); pop.hidden = true; };
    }
  });

  // ---------- dedo, rato e teclas ----------
  let d = null; const em = (x, y) => document.elementFromPoint(x, y)?.closest?.('.le-fl i[data-i]');
  K.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button') || e.button || d) return;
    if (!fol.hidden || !pop.hidden) { fecha(); selec(); return; }
    if (tal && zoom > 1) { d = { x: e.clientX, y: e.clientY, z: 1, sl: $('.le-pdf').scrollLeft, st: $('.le-pdf').scrollTop, t: Date.now() }; K.setPointerCapture(e.pointerId); return; }
    const w = tal ? null : em(e.clientX, e.clientY); d = { x: e.clientX, y: e.clientY, m: e.pointerType === 'mouse', w: w ? +w.dataset.i : null, s: 0, v: 0, t: Date.now() };
    try { K.setPointerCapture(e.pointerId); } catch (_) { /* o dedo já saiu */ }
    if (!d.m && w) d.h = setTimeout(() => { if (d && !d.v) { d.s = 1; selec(d.w, d.w); vibra(); } }, 360);
  });
  K.addEventListener('pointermove', (e) => {
    if (!d) return; const dx = e.clientX - d.x, dy = e.clientY - d.y;
    if (d.z) { const c = $('.le-pdf'); c.scrollLeft = d.sl - dx; c.scrollTop = d.st - dy; return; }
    if (d.s) { const w = em(e.clientX, e.clientY); if (w) selec(d.w, +w.dataset.i); return; }
    if (Math.hypot(dx, dy) < 8) return; if (d.m) { if (d.w != null) d.s = 1; return; }
    clearTimeout(d.h); d.v = 1; if (!tal) desl(-pg * larg + dx * ((pg === 0 && dx > 0 && !P[q - 1]) || (pg === pags - 1 && dx < 0 && !P[q + 1]) ? .25 : 1));
  });
  let toque = 0;
  K.addEventListener('pointerup', (e) => {
    if (!d) return; clearTimeout(d.h); const o = d, dx = e.clientX - o.x, dy = e.clientY - o.y; d = null;
    if (tal && Math.hypot(dx, dy) < 8) { if (Date.now() - toque < 320) { toque = 0; zoom = zoom > 1 ? 1 : 2; vaiPag(pg); return; } toque = Date.now(); }
    if (o.z) return;
    if (o.s) { popup(); return; }
    if (o.v) { const r = Math.abs(dx) > 60 || (Math.abs(dx) > 18 && Date.now() - o.t < 260); if (r) { K.classList.add('limpo'); vira(dx < 0 ? 1 : -1); } else if (!tal) mostra(pg, true, true); return; }
    const J = (tal ? $('.le-pdf canvas') || jan : jan).getBoundingClientRect(), x = o.m ? (e.clientX < J.left ? 0 : e.clientX > J.right ? 1 : .5) : e.clientX / innerWidth;
    if (x < .22 || x > .78) { K.classList.add('limpo'); vira(x < .5 ? -1 : 1); return; }
    const w = tal ? null : em(e.clientX, e.clientY);
    if (w && S.hs.some((h) => h.a <= +w.dataset.i && h.b >= +w.dataset.i)) { selec(+w.dataset.i, +w.dataset.i); popup(); } else K.classList.toggle('limpo');
  });
  K.addEventListener('pointercancel', () => { if (!d) return; clearTimeout(d.h); d = null; if (!tal) mostra(pg, true, true); });
  K.addEventListener('contextmenu', (e) => e.preventDefault());
  K.addEventListener('dblclick', (e) => { if (tal) return; const w = em(e.clientX, e.clientY); if (w) { selec(+w.dataset.i, +w.dataset.i); popup(); } });
  let rd = 0; D.addEventListener('wheel', (e) => { if (e.target.closest('.le-fol') || (tal && zoom > 1) || Date.now() - rd < 350 || Math.abs(e.deltaY) + Math.abs(e.deltaX) < 8) return; rd = Date.now(); vira((e.deltaY || e.deltaX) > 0 ? 1 : -1); }, { passive: true });
  const onTecla = (e) => { if (e.key === 'Escape' || e.key === 'Tab') return; e.stopPropagation(); if (e.target.matches?.('input')) return; if (['ArrowRight', 'PageDown', ' '].includes(e.key) && !e.target.closest?.('button, a')) { e.preventDefault(); K.classList.add('limpo'); vira(1); } else if (['ArrowLeft', 'PageUp'].includes(e.key)) { e.preventDefault(); vira(-1); } };
  // Esc e o gesto de voltar atrás fecham primeiro o que estiver aberto por cima.
  D.addEventListener('cancel', (e) => { e.preventDefault(); if (!fol.hidden || !pop.hidden) { fecha(); selec(); pop.hidden = true; } else sai(); });
  D.addEventListener('close', () => sai());

  // ---------- painéis ----------
  let aba = ''; const fecha = () => { if (fol.contains(document.activeElement)) K.focus({ preventScroll: true }); fol.hidden = true; fl.querySelectorAll('.ach').forEach((e) => e.classList.remove('ach')); };
  const cab = (t) => `<header><h2>${t}</h2><button class="le-ib" data-fe aria-label="Fechar">${svg('x')}</button></header>`;
  const ir = (i, a, b = '', c = '') => `<button class="le-li ${c}" data-ir="${i}"><span>${a}</span>${b ? `<span class="le-m">${b}</span>` : ''}</button>`;
  const op = (k, xs) => `<div class="le-op">${xs.map(([v, n, st = '']) => `<button data-k="${k}" data-v="${v}" aria-pressed="${String(T[k]) === String(v)}"${st ? ` style="${st}"` : ''}>${n}</button>`).join('')}</div>`;
  const comeca = new Set(B.map((b) => b.a)), inic = (i) => { let a = i; while (a > 0 && i - a < 40 && !comeca.has(a) && !/[.!?…]["»”]?$/.test(W[a - 1])) a--; return a; };
  const frase = (i) => { const a = Math.max(inic(i), i - 14); let z = i; while (z < N - 1 && z - i < 16 && !comeca.has(z + 1) && !/[.!?…]["»”]?$/.test(W[z])) z++; return (a > inic(i) ? '… ' : '') + txt(a, z) + (/[.!?…]["»”]?$/.test(W[z]) ? '' : ' …'); };
  const nomes = (u) => { if (nomes.u !== u) { nomes.u = u; nomes.r = acheNomes(W, B, u, { de: P.find((p) => p.z - p.a > 400)?.a || 0, titulo: bk.title + ' ' + (L.titulo || '') }); } return nomes.r; };
  const V = {
    indice: () => { const c = cap(S.pos), m = tal ? L.pdf.n - 1 : N - 1; return cab('Índice') + `<input type="range" data-salta aria-label="Avançar no livro" min="0" max="${m}" value="${tal ? pg : S.pos}">` + L.toc.map((x) => ir(x.i, es(x.t), 'página ' + pagina(x.i), (x.i === c.a ? 'on ' : '') + 'n' + x.n)).join('') + (S.ms.length ? '<h2>Páginas marcadas</h2>' + S.ms.map((i) => ir(i, es(txt(i, i + 7)) + '…', 'página ' + pagina(i))).join('') : '') + '<h2>Sublinhados e notas</h2>' + (S.hs.length ? S.hs.map((h) => ir(h.a, `<i class="h-${h.c}">${es(txt(h.a, h.b))}</i>`, (h.n ? es(h.n) + ' · ' : '') + 'página ' + pagina(h.a))).join('') + '<div class="le-lin"><button class="le-bt" data-copia>Copiar tudo</button></div>' : '<p class="le-m">Carrega e segura numa palavra e arrasta para sublinhar.</p>'); },
    letra: () => cab('Letra e página') + (temPag && !L.soPagina ? `Livro em PDF<div class="le-op"><button data-tal="0" aria-pressed="${!tal}">Só o texto</button><button data-tal="1" aria-pressed="${tal}">Página original</button></div>` : '') + 'Fundo' + op('tom', [['papel', 'Branco', 'background:#fbfbf9;color:#1b1d22'], ['linho', 'Linho', 'background:#f5f0e3;color:#22252c'], ['cinza', 'Cinza', 'background:#3a3d44;color:#eceef1'], ['noite', 'Noite', 'background:#000;color:#c9ccd2']]) + `<label>Escurecer o ecrã<input type="range" data-r="luz" min="0" max="70" value="${T.luz}"></label>` + (tal ? '<p class="le-m">Toca duas vezes na página para a aumentar.</p>' : `<label>Tamanho<input type="range" data-r="fs" min="15" max="38" value="${T.fs}"></label>Tipo de letra` + op('f', ['Literata', 'Source Serif 4', 'Atkinson Hyperlegible', 'Inter'].map((f) => [f, f.split(' ')[0], `font-family:'${f}'`])) + 'Espaço entre linhas' + op('lh', [[1.4, 'Curto'], [1.6, 'Médio'], [1.85, 'Largo']]) + 'Margens' + op('mg', [[0, 'Curtas'], [1, 'Médias'], [2, 'Largas']]) + 'Alinhamento' + op('al', [['justify', 'Justificado'], ['left', 'À esquerda']])),
    quem: () => { const r = nomes(tal ? S.pos : ultima()).filter((x) => x.n > 1).slice(0, 40); return cab('Quem é quem') + '<p class="le-m">Pessoas e sítios que já apareceram até esta página. O que vem a seguir fica de fora, para não estragar a história.</p>' + (r.length ? r.map((x) => ir(x.i, `<b>${es(x.t)}</b>`, `${x.n} vezes até aqui.<br>«${es(frase(x.i))}»`)).join('') : '<p>Ainda não apareceu ninguém.</p>'); },
    resumo: () => cab('A história até aqui') + '<div data-rs></div>',
    procurar: () => cab('Procurar no livro') + '<input class="le-in" data-q aria-label="Palavra a procurar" placeholder="Palavra ou frase" enterkeyhint="search"><div data-qr></div>',
    ouvir: () => cab('Ouvir o livro') + `<p data-ov>${voz() ? 'Lê em voz alta a partir desta página, marca a frase e vira a página sozinho.' : semVoz()}</p><div class="le-lin"><button class="le-go" data-play${voz() ? '' : ' disabled'}>${lendo ? 'Parar' : 'Começar a ouvir'}</button></div><label class="le-vel">Velocidade<input type="range" data-r="vel" min="0.7" max="1.8" step="0.1" value="${T.vel}"></label>`
  };
  function painel(n) { aba = n; selec(); fol.innerHTML = V[n](); fol.hidden = false; fol.scrollTop = 0; fol.setAttribute('aria-label', fol.querySelector('h2').textContent); if (n === 'procurar') fol.querySelector('input').focus(); if (n === 'indice') { const o = fol.querySelector('.on'); if (o) fol.scrollTop = Math.max(0, o.offsetTop - fol.clientHeight / 2); } if (n === 'resumo') ateAqui(); }
  K.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.f) painel(b.dataset.f); else if ('sai' in b.dataset) sai(); else if ('marca' in b.dataset) { const a = tal ? L.pdf.inicio[pg] : primeira(), z = tal ? (L.pdf.inicio[pg + 1] ?? N) - 1 : ultima(), m = S.ms.filter((i) => i < a || i > z); S.ms = m.length < S.ms.length ? m : [...S.ms, a].sort((x, y) => x - y); rodape(); save(true); } });
  fol.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return; const s = b.dataset;
    if ('fe' in s) fecha();
    if (s.ir) { const i = +s.ir, de = aba; fecha(); vai(i); if (de === 'procurar' || de === 'quem') el(i)?.classList.add('ach'); K.classList.add('limpo'); }
    if (s.tal) { modo(s.tal === '1'); painel('letra'); save(); }
    if (s.k) { T[s.k] = isNaN(s.v) ? s.v : +s.v; veste(); mede(); const y = fol.scrollTop; painel('letra'); fol.scrollTop = y; if (s.k === 'f') document.fonts.load(`20px "${T.f}"`).then(mede, () => {}); }
    if ('copia' in s) navigator.clipboard.writeText(`${bk.title}${bk.author ? ', ' + bk.author : ''}\n\n` + S.hs.map((h) => `«${txt(h.a, h.b)}»${h.n ? '\n' + h.n : ''}`).join('\n\n')).then(() => { b.textContent = 'Copiado'; }, () => { b.textContent = 'Não deu para copiar'; });
    if ('play' in s) { if (lendo) { para(); painel('ouvir'); } else fala(); }
    if ('rsmais' in s) ateAqui(true, s.rsmais === 'aberto');
  });
  let tq = 0;
  fol.addEventListener('input', (e) => { const t = e.target; if (t.dataset.r) { T[t.dataset.r] = +t.value; veste(); if (t.dataset.r === 'fs') mede(); } if ('salta' in t.dataset) { if (tal) vaiPag(+t.value); else vai(+t.value); } if ('q' in t.dataset) { clearTimeout(tq); tq = setTimeout(() => procura(t.value), 120); } });
  let NW = null;
  function procura(v) {
    const r = fol.querySelector('[data-qr]'); if (!r) return; const ks = semA(v.trim()).split(/\s+/).filter(Boolean), n = ks.length; if (!n || ks.join('').length < 2) { r.innerHTML = ''; return; }
    NW ||= W.map((w) => semA(w).replace(/^[^\p{L}\d]+/u, '')); const lim = (s) => s.replace(/[^\p{L}\d]+$/u, ''), m = [];
    for (let i = 0; i <= N - n; i++) { if (!NW[i].startsWith(ks[0])) continue; let ok = true; for (let j = 0; j < n && ok; j++) ok = j === n - 1 ? NW[i + j].startsWith(ks[j]) : lim(NW[i + j]) === lim(ks[j]); if (ok) m.push(i); }
    r.innerHTML = `<p class="le-m">${m.length === 1 ? '1 resultado' : m.length + ' resultados'}${m.length > 60 ? ', aqui estão os primeiros 60' : ''}</p>` + m.slice(0, 60).map((i) => ir(i, es(txt(Math.max(0, i - 4), i - 1)) + ` <b>${es(txt(i, i + n - 1))}</b> ` + es(txt(i + n, i + n + 6)), 'página ' + pagina(i))).join('');
  }

  // ---------- a história até aqui ----------
  async function ateAqui(ja, livre) {
    const c = () => fol.querySelector('[data-rs]'), { resumoHtml, continuaResumo } = await import('./leitor-resumo.js'); if (!c()) return;
    const u = tal ? (L.pdf.inicio[pg + 1] ?? N) - 1 : ultima(), estado = { S, W, u, cap, livre: livre || !!bk.ebook?.gut, titulo: bk.title };
    c().innerHTML = resumoHtml(estado); if (!ja) return;
    await continuaResumo(estado, (extra) => { if (c() && !fol.hidden) c().innerHTML = resumoHtml(estado, extra); }, () => D.open && !fol.hidden && aba === 'resumo', () => save(true));
  }

  // ---------- ouvir ----------
  let lendo = 0; const ss = window.speechSynthesis;
  const voz = () => ling === 'pt' ? vozPT() : (ss?.getVoices() || []).find((v) => v.lang.toLowerCase().startsWith(ling)) || null;
  const semVoz = () => `Este aparelho não tem uma voz ${({ pt: 'portuguesa', en: 'inglesa', es: 'espanhola', fr: 'francesa' })[ling] || 'desta língua'} instalada.`;
  ss?.getVoices();
  const limpaV = () => fl.querySelectorAll('.voz').forEach((e) => e.classList.remove('voz'));
  function para() { lendo++; lendo = 0; ss?.cancel(); limpaV(); }
  function fala() {
    const v = voz(); if (!v) return; const vez = lendo = Date.now(); if (tal) modo(false); fecha(); K.classList.add('limpo'); let i = inic(primeira());
    const nx = () => {
      if (lendo !== vez || !D.open) return; while (i < N && !W[i]) i++; if (i >= N) { para(); return; }
      const bl = B.findLast((b) => b.a <= i), fimB = Math.max(i, bl?.z ?? i); let z = i; while (z < fimB && z - i < 45 && !/[.!?…]["»”]?$/.test(W[z])) z++;
      if (i < P[q].a || i > P[q].z || X[i - pos0] !== pg) vai(i, { an: true }); limpaV(); for (let k = i; k <= z; k++) el(k)?.classList.add('voz');
      const u = new SpeechSynthesisUtterance(txt(i, z)); u.voice = v; u.lang = v.lang; u.rate = T.vel; u.onend = () => { i = z + 1; nx(); }; u.onerror = () => { if (lendo === vez) para(); }; ss.speak(u);
    }; nx();
  }

  // ---------- fim e saída ----------
  async function fimLivro() {
    if (acabou || bk.status === 'lido') return; acabou = true; fol.innerHTML = cab('Chegaste ao fim') + `<p>Acabaste «${es(bk.title)}».</p><div class="le-lin"><button class="le-go" data-lido>Marcar como lido</button></div>`; fol.hidden = false; fol.setAttribute('aria-label', 'Chegaste ao fim');
    fol.querySelector('[data-lido]').onclick = async () => { const b = await registo(true); if (b) { b.status = 'lido'; b.end = hoje(); await db.set('livros', id, b); } sai(b); };
  }
  let luz = null; const acende = async () => { try { if (!document.hidden && aberto) luz = await navigator.wakeLock?.request('screen'); } catch (e) { /* o ecrã apaga-se como de costume */ } };
  // Ao voltar à app, se se leu mais noutro aparelho, segue-se daí.
  const deFora = async () => { const s = await db.get('settings', chaveEstado(id)); if (!s || s.t <= inicio || !D.open) return; clearTimeout(sujo); sujo = 0; Object.assign(S, s); inicio = s.t; if (tal) vaiPag(S.pagPdf ?? 0); else { vai(S.pos); clearTimeout(sujo); sujo = 0; pinta(); } };
  const onVe = () => { if (document.hidden) { if (sujo) grava(); registo(); } else { t0 = Date.now(); acende(); deFora(); } };
  const onSync = (e) => { if ((e.detail?.stores || []).includes('settings') && !d) deFora(); };
  let rz; const onRz = () => { clearTimeout(rz); rz = setTimeout(mede, 120); }, onHash = () => sai();
  document.addEventListener('visibilitychange', onVe); document.addEventListener('keydown', onTecla, true); addEventListener('resize', onRz); addEventListener('hashchange', onHash); addEventListener('fp-sync', onSync);
  let saiu = false;
  async function sai(lido) {
    if (saiu) return; saiu = true; aberto = null; para(); luz?.release?.(); clearTimeout(rz);
    document.removeEventListener('visibilitychange', onVe); document.removeEventListener('keydown', onTecla, true); removeEventListener('resize', onRz); removeEventListener('hashchange', onHash); removeEventListener('fp-sync', onSync);
    if (D.open) D.close(); D.remove(); urls.forEach((u) => URL.revokeObjectURL(u)); await grava(); const b = lido?.id ? lido : await registo(); L.pdf?.fecha(); aoSair?.(b, !!lido?.id);
  }
  aberto = sai;
  veste(); monta(qual(S.pos)); K.classList.toggle('limpo', S.t > 0); modo(!!tal); acende(); document.fonts.load(`${T.fs}px "${T.f}"`).then(() => { if (D.open) mede(); }, () => {}); K.focus({ preventScroll: true });
}

// ---------- quem é quem: nomes próprios encontrados no aparelho, pelas maiúsculas ----------
const LIGA = new Set(['de', 'da', 'do', 'dos', 'das', 'of', 'von', 'van', 'del', 'du', 'des']);
const TRAT = new Set(['mr', 'mrs', 'miss', 'ms', 'dr', 'sir', 'lady', 'lord', 'madame', 'monsieur', 'mademoiselle', 'm', 'mme', 'sr', 'sra', 'senhor', 'senhora', 'd', 'dom', 'dona', 'don', 'doña', 'señor', 'señora', 'inspector', 'inspetor', 'inspetora', 'professor', 'colonel', 'captain', 'the', 'o', 'a', 'os', 'as']);
const FORA = new Set('i i’m i\'m i’ll i\'ll i’ve i\'ve i’d i\'d god lord deus dios dieu yes no oh ah sim não segunda terça quarta quinta sexta sábado domingo monday tuesday wednesday thursday friday saturday sunday january february march april may june july august september october november december janeiro fevereiro março abril maio junho julho agosto setembro outubro novembro dezembro english french português francês inglês chapter capítulo v. exc'.split(' '));
export function acheNomes(W, B, u, { de = 0, titulo = '' } = {}) {
  const noTit = ' ' + titulo.toLowerCase().replace(/[^\p{L}]+/gu, ' ') + ' ';
  const baixas = new Map(), m = new Map(), abre = new Set(B.map((b) => b.a)), tit = new Set(); for (const b of B) { if (b.a > u) break; if (b.c === 'h' || b.c === 'k') for (let i = b.a; i <= b.z; i++) tit.add(i); }
  const base = (w) => w.replace(/^[^\p{L}]+|[^\p{L}]+$/gu, '').replace(/['’]s$/, ''), mai = (w) => /^[^\p{L}]*\p{Lu}\p{Ll}/u.test(w) || /^[^\p{L}]*D\.$/.test(w), fecha = (w) => /[.,;:!?…"»”)]$/.test(w) && !/^\p{Lu}\p{Ll}{0,3}\.$/u.test(w);
  for (let i = 0; i <= u; i++) { const w = W[i]; if (/^\p{Ll}/u.test(w)) { const k = base(w).toLowerCase(); baixas.set(k, (baixas.get(k) || 0) + 1); } }
  const poe = (ps, i, ini) => { while (ps.length && TRAT.has(ps[0].toLowerCase())) { ps.shift(); } while (ps.length && LIGA.has(ps.at(-1).toLowerCase())) ps.pop(); if (!ps.length || ps.length > 5) return; const k = ps.join(' ').toLowerCase(); if (FORA.has(k) || (ps.length > 2 && noTit.includes(' ' + k + ' ')) || (ps.length === 1 && (ps[0].length < 3 || (baixas.get(k) || 0) > 1))) return; let x = m.get(k); if (!x) m.set(k, x = { t: ps.join(' '), ps: ps.map((p) => p.toLowerCase()).filter((p) => !LIGA.has(p)), n: 0, meio: 0, i }); x.n++; if (!ini) x.meio++; };
  for (let i = de; i <= u; i++) {
    if (tit.has(i) || !mai(W[i])) continue; const ini = abre.has(i) || /[.!?:…—–]["»”]?$/.test(W[i - 1] || '.') || /^["«“'‘—–(\[]/.test(W[i]), a = i, ps = [base(W[i])];
    while (i < u && !fecha(W[i]) && !tit.has(i + 1) && !abre.has(i + 1) && (mai(W[i + 1]) || (LIGA.has(W[i + 1]) && i + 1 < u && mai(W[i + 2])))) { i++; ps.push(base(W[i])); }
    poe(ps.filter(Boolean), a, ini);
  }
  // Só conta quem também aparece a meio de uma frase. «Holmes» junta-se a «Sherlock Holmes» quando não há dúvida.
  const xs = [...m.values()].filter((x) => x.meio || x.ps.length > 1), fora = new Set();
  for (const x of xs) if (x.ps.length === 1) { const g = xs.filter((y) => y.ps.length > 1 && y.ps.length < 4 && y.ps.includes(x.ps[0])).sort((y, z) => z.n - y.n); if (g.length && (g.length === 1 || g[0].n >= 3 * g[1].n)) { g[0].n += x.n; g[0].i = Math.min(g[0].i, x.i); fora.add(x); } }
  return xs.filter((x) => !fora.has(x)).sort((a, b) => b.n - a.n);
}

// ---------- dicionário: Wikcionário em português, que também explica palavras de outras línguas ----------
const vistas = new Map();
export async function dicionario(p, ling) {
  const k = ling + ' ' + p; if (vistas.has(k)) return vistas.get(k); if (!p) return {};
  const tenta = [p, ling === 'pt' || ling === 'es' ? p.replace(/(?<=[aeiouãé])s$/, '') : p.replace(/['’]s$|(?<=\w{3})s$/, '')].filter((x, i, a) => x && a.indexOf(x) === i);
  try {
    for (const w of tenta) {
      const r = await fetch('https://pt.wiktionary.org/w/api.php?' + new URLSearchParams({ action: 'query', prop: 'extracts', explaintext: '1', redirects: '1', format: 'json', formatversion: '2', origin: '*', titles: w }), { signal: AbortSignal.timeout(8000) });
      const d = r.ok && leVerbete((await r.json()).query?.pages?.[0]?.extract || '', LINGUAS[ling] || 'Português'); if (d) { vistas.set(k, d); return d; }
    }
    const nada = {}; vistas.set(k, nada); return nada;
  } catch (e) { return { rede: true }; }
}
export function leVerbete(t, lingua) {
  const secs = []; for (const l of t.split('\n').map((x) => x.trim())) { const h = /^(=+)\s*(.+?)\s*\1$/.exec(l); if (h) secs.push({ n: h[1].length, t: h[2], ls: [] }); else if (l && secs.length) secs.at(-1).ls.push(l); }
  const i = secs.findIndex((s) => s.n === 1 && semA(s.t) === semA(lingua)); if (i < 0) return null;
  for (let k = i + 1; k < secs.length && secs[k].n > 1; k++) { const s = secs[k]; if (!/^(substantivo|verbo|adjetivo|adjectivo|advérbio|pronome|preposição|conjunção|interjeição|numeral|artigo|locução|forma)/i.test(s.t)) continue; const ls = s.ls.filter((x, j) => j && !/^(singular|plural|masculino|feminino|conjugação)/i.test(x) && x.length > 3).map((x) => x.slice(0, 220)).slice(0, 3); if (ls.length) return { tipo: s.t.replace(/[¹²³\d]+$/, '').trim(), ls }; }
  return null;
}
