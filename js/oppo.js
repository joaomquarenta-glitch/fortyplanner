// O meu OPPO: a ficha do Find X10 Pro Max com um vídeo por capítulo, e as salas que tiram partido dele (cinema, som, câmara e ecrã).
// Cada sala é um ficheiro à parte e só se carrega quando se abre. Aqui não há dados pessoais nem pedidos à internet, a não ser os filmes da OPPO, e só depois de um toque.
import { CAPS, LENTES, FICHA, FILMES, FONTES } from './oppo-dados.js';
import { re } from './reais.js';
import { icon } from './icones.js';
import { vibra } from './toque.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const TABS = [['ficha', 'Ficha'], ['cinema', 'Cinema'], ['som', 'Som'], ['camara', 'Câmara'], ['ecra', 'Ecrã']];
const SALAS = { cinema: () => import('./op-cinema.js').then((m) => m.paginaCinema), som: () => import('./op-som.js').then((m) => m.paginaSom), camara: () => import('./op-camara.js').then((m) => m.paginaCamara), ecra: () => import('./op-ecra.js').then((m) => m.paginaEcra) };
const calmo = () => matchMedia('(prefers-reduced-motion: reduce)').matches || localStorage.getItem('fp-anim') === '0';

// ---------- a ficha ----------
const factos = (f) => `<dl class="op-f">${f.map(([n, d]) => `<div><dt>${esc(n)}</dt><dd>${esc(d)}</dd></div>`).join('')}</dl>`;
const fontes = (s) => `<p class="op-src">${s.map((k) => `<a href="${FONTES[k][1]}" target="_blank" rel="noopener">${esc(FONTES[k][0])}</a>`).join('')}</p>`;
const lentes = (i) => `<div class="op-lentes"><div class="op-cena">${re('lisboa-dia', 'limpo')}${LENTES.map(([mm], k) => `<i class="op-q" data-q="${k}" style="--e:${(13 / mm * 100).toFixed(2)}%"${k === i ? ' data-on' : ''}><b>${mm} mm</b></i>`).join('')}</div>
  <div class="op-lt"><div class="op-fichas" role="group" aria-label="Distâncias">${LENTES.map(([mm], k) => `<button class="chip${k === i ? ' on' : ''}" data-lente="${k}" aria-pressed="${k === i}">${mm} mm</button>`).join('')}</div><p class="op-ln" role="status"><b>${esc(LENTES[i][1])}</b><span>${esc(LENTES[i][2])}</span></p></div></div>`;
const capitulo = (c, i) => `<article class="card op-cap${c.lentes ? ' larga' : ''}${i === 0 ? ' larga' : ''}" id="op-${c.id}">
  ${c.lentes ? `<header class="op-ct"><div class="eyebrow">${esc(c.o)}</div><h2>${esc(c.n)}</h2><p>${esc(c.t)}</p></header>${lentes(1)}` : `<div class="op-v">${re(c.v)}<header><div class="eyebrow">${esc(c.o)}</div><h2>${esc(c.n)}</h2><p>${esc(c.t)}</p></header></div>`}
  <div class="op-cc">${c.f ? factos(c.f) : ''}${c.usa ? `<p class="op-usa"><b>Tira partido</b>${esc(c.usa)}</p>` : ''}${c.ver ? `<button class="btn ghost" data-vai="${c.ver[0]}">${esc(c.ver[1])}</button>` : ''}${fontes(c.src)}</div></article>`;

function paginaFicha(el) {
  el.innerHTML = `<nav class="op-idx" aria-label="Capítulos">${CAPS.map((c) => `<button class="chip" data-cap="${c.id}">${esc(c.o)}</button>`).join('')}</nav>
    <div class="op-caps">${CAPS.map(capitulo).join('')}</div>
    <section class="card sd-panel op-tab"><h2 class="card-title">Todas as especificações</h2><div class="op-tabela">${FICHA.map(([n, l]) => `<section><h3>${esc(n)}</h3><dl>${l.map(([a, b]) => `<div><dt>${esc(a)}</dt><dd>${esc(b)}</dd></div>`).join('')}</dl></section>`).join('')}</div></section>
    <section class="card sd-panel"><h2 class="card-title">Filmes oficiais da OPPO</h2><div class="op-filmes">${FILMES.map(([id, t, q]) => `<div class="op-filme"><button data-yt="${id}">${re('op-metal', 'mini')}<span class="op-pl">${icon('play')}</span><b>${esc(t)}</b><small>${esc(q)}, no YouTube</small></button></div>`).join('')}</div></section>
    <p class="hint op-nota">Os vídeos dos capítulos ilustram cada característica e não foram feitos com o telemóvel. Os números vêm das páginas da OPPO, lidas a 28 de dezembro de 2026. Os que são da GSMArena estão assinalados.</p>`;
  el.addEventListener('click', (e) => {
    const c = e.target.closest('[data-cap]'); if (c) { document.getElementById('op-' + c.dataset.cap)?.scrollIntoView({ behavior: calmo() ? 'auto' : 'smooth', block: 'start' }); return; }
    const l = e.target.closest('[data-lente], [data-q]'); if (l) { const k = Number(l.dataset.lente ?? l.dataset.q); vibra('leve'); el.querySelectorAll('[data-lente]').forEach((b, i) => { b.classList.toggle('on', i === k); b.setAttribute('aria-pressed', i === k); }); el.querySelectorAll('.op-q').forEach((q, i) => q.toggleAttribute('data-on', i === k)); el.querySelector('.op-ln').innerHTML = `<b>${esc(LENTES[k][1])}</b><span>${esc(LENTES[k][2])}</span>`; return; }
    const y = e.target.closest('[data-yt]'); if (y) y.parentElement.innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${y.dataset.yt}?autoplay=1&playsinline=1&rel=0" title="${esc(FILMES.find((f) => f[0] === y.dataset.yt)[1])}" allow="autoplay; fullscreen; encrypted-media; picture-in-picture" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>`;
  });
  return () => {};
}

// ---------- a moldura ----------
export function renderOppo(main) {
  let fora = false, limpa = null, vez = 0; const pedido = location.hash.split('/')[2] || '', inicial = TABS.some(([k]) => k === pedido) ? pedido : 'ficha';
  main.innerHTML = `<div class="gd op"><div class="page-head"><div><div class="eyebrow">Find X10 Pro Max</div><h1 class="title">O meu OPPO</h1><div class="subtitle">Tudo o que ele sabe fazer, e como o pôr a dar o máximo.</div></div>
    <div class="sd-head-actions"><div class="seg" role="tablist" aria-label="Partes do meu OPPO">${TABS.map(([k, n]) => `<button role="tab" data-tab="${k}" aria-selected="false">${n}</button>`).join('')}</div></div></div><div class="op-corpo" role="tabpanel"></div></div><div class="toast" id="op-toast" role="status" aria-live="polite"></div>`;
  const corpo = () => main.querySelector('.op-corpo');
  const toast = (m) => { const t = main.querySelector('#op-toast'); if (!t) return; t.textContent = m; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 3200); };
  async function abre(tab, sobe) {
    const n = ++vez; limpa?.(); limpa = null; delete main.dataset.ocupado;
    main.querySelectorAll('[data-tab]').forEach((b) => b.setAttribute('aria-selected', b.dataset.tab === tab));
    // Um corpo novo de cada vez: assim os ouvintes da sala anterior vão com ele.
    const el = document.createElement('div'); el.className = 'op-corpo op-s-' + tab; el.setAttribute('role', 'tabpanel'); corpo().replaceWith(el);
    history.replaceState(history.state, '', tab === 'ficha' ? '#/oppo' : '#/oppo/' + tab); if (sobe) scrollTo({ top: 0, behavior: 'instant' });
    if (tab === 'ficha') { limpa = paginaFicha(el); return; }
    el.innerHTML = '<div class="sec-loading" aria-busy="true"><span></span><span></span><span></span></div>';
    try { const f = await SALAS[tab](); if (fora || n !== vez) return; el.innerHTML = ''; limpa = f(el, { toast, ocupa: (s) => { if (s) main.dataset.ocupado = '1'; else delete main.dataset.ocupado; } }); }
    catch { if (!fora && n === vez) el.innerHTML = '<section class="card placeholder"><h2>Não foi possível abrir</h2><p>Verifica a ligação à internet e tenta outra vez.</p></section>'; }
  }
  const onClick = (e) => { const b = e.target.closest('[data-tab], [data-vai]'); if (b && main.contains(b)) { const t = b.dataset.tab || b.dataset.vai; if (TABS.some(([k]) => k === t)) abre(t, !!b.dataset.vai); } };
  const topo = main.querySelector('.op'); topo.addEventListener('click', onClick);
  abre(inicial);
  return () => { fora = true; vez++; limpa?.(); clearTimeout(toast.t); delete main.dataset.ocupado; };
}
