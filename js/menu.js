// O menu à tua medida: escolher que secções aparecem e por que ordem.
// A mesma ordem serve o menu do computador e o do telemóvel (as primeiras 4 à vista ficam na barra de baixo).
// Guarda-se em settings 'menu-layout' (vai para os outros aparelhos) e em localStorage para abrir logo certo.
import { db } from './db.js';
import { vibra } from './toque.js';

const LS = 'fp-menu-layout';
export const NA_BARRA = 4;
export const TITULO = '~lazer'; // o título «Lazer e memórias» também se move e se esconde
const FIXA = 'inicio'; // o Início fica sempre à vista: é para lá que a app volta

let L, origem = [], nomes = {}, redesenha = () => {}, painel = null;

// Secções que se juntaram a outra: { antiga: nova }.
const JUNTAS = { cinema: 'filmes' };
// Num menu guardado antes da junção, a nova fica no lugar da primeira das duas que estava à vista, e só se esconde se ambas estavam escondidas.
function juntaSeccoes(v) {
  if (!v || !Array.isArray(v.order)) return v;
  let order = v.order, hidden = Array.isArray(v.hidden) ? v.hidden : [];
  Object.entries(JUNTAS).forEach(([de, para]) => {
    if (!order.includes(de)) return;
    const vistas = order.filter((id) => (id === de || id === para) && !hidden.includes(id));
    const lugar = vistas[0] || order.find((id) => id === de || id === para);
    order = order.map((id) => (id === lugar ? para : id === de || id === para ? null : id)).filter(Boolean);
    hidden = hidden.filter((id) => id !== de && (id !== para || !vistas.length));
    if (!vistas.length && !hidden.includes(para)) hidden = [...hidden, para];
  });
  return { ...v, order, hidden };
}
// Junta à disposição guardada as secções que apareceram depois, a seguir à vizinha de origem.
function normaliza(v) {
  v = juntaSeccoes(v);
  const l = { order: [], hidden: [] };
  if (v && Array.isArray(v.order)) l.order = [...new Set(v.order)].filter((id) => origem.includes(id));
  if (v && Array.isArray(v.hidden)) l.hidden = [...new Set(v.hidden)].filter((id) => origem.includes(id) && id !== FIXA);
  origem.forEach((id, i) => {
    if (l.order.includes(id)) return;
    const antes = i ? l.order.indexOf(origem[i - 1]) : -1;
    l.order.splice(antes + 1, 0, id);
  });
  return l;
}
const lido = () => { try { return JSON.parse(localStorage.getItem(LS) || 'null'); } catch (e) { return null; } };

export const ordem = () => L.order.filter((id) => id !== TITULO);
export const nomeDe = (id) => nomes[id] || id;
export const visiveis = () => L.order.filter((id) => !L.hidden.includes(id));

function guarda() {
  localStorage.setItem(LS, JSON.stringify(L));
  db.set('settings', 'menu-layout', L).catch(() => {});
}
async function rele() {
  const v = await db.get('settings', 'menu-layout').catch(() => null);
  if (!v) return;
  const n = normaliza(v);
  if (JSON.stringify(n) === JSON.stringify(L)) return;
  L = n; localStorage.setItem(LS, JSON.stringify(L));
  redesenha(); lista();
}

// secs: [[id, nome, grupo?]] pela ordem de origem. quando: chamada sempre que o menu muda.
export function initMenu(secs, quando) {
  const lazer = secs.findIndex((s) => s[2] === 'lazer');
  origem = secs.map((s) => s[0]);
  if (lazer >= 0) origem.splice(lazer, 0, TITULO);
  nomes = { ...Object.fromEntries(secs.map((s) => [s[0], s[1]])), [TITULO]: 'Lazer e memórias' };
  redesenha = quando;
  L = normaliza(lido());
  rele();
  window.addEventListener('fp-sync', (e) => {
    if (e.detail && e.detail.stores && !e.detail.stores.includes('settings')) return;
    rele();
  });
}

function linha(id) {
  const n = nomes[id], titulo = id === TITULO;
  return `<li class="bt-row mn-row${titulo ? ' mn-titulo' : ''}" data-mn="${id}">
    <span class="bt-handle" aria-hidden="true" title="Arrastar"><i></i><i></i><i></i></span>
    <button type="button" class="switch bt-sw" role="switch" aria-label="Mostrar ${titulo ? 'o título ' : ''}${n}" data-mn-vis="${id}" ${id === FIXA ? 'disabled title="O Início fica sempre à vista"' : ''}><i></i></button>
    <span class="mn-nome">${titulo ? `<b>${n}</b><em>título</em>` : `<a href="#/${id}"><b>${n}</b></a><em class="mn-barra">barra do telemóvel</em>`}</span>
    <span class="bt-move"><button type="button" data-mn-mv="-1" data-mn-id="${id}" aria-label="Subir ${n}">↑</button><button type="button" data-mn-mv="1" data-mn-id="${id}" aria-label="Descer ${n}">↓</button></span>
  </li>`;
}
function lista() {
  if (!painel) return;
  painel.querySelector('.bt-list').innerHTML = L.order.map(linha).join('');
  estado();
}
// Atualiza interruptores, setas e etiquetas sem refazer as linhas (para não interromper um arrasto).
function estado() {
  const barra = visiveis().filter((id) => id !== TITULO).slice(0, NA_BARRA);
  painel.querySelectorAll('.mn-row').forEach((r) => {
    const id = r.dataset.mn, off = L.hidden.includes(id), i = L.order.indexOf(id);
    r.classList.toggle('off', off);
    r.classList.toggle('na-barra', barra.includes(id));
    const sw = r.querySelector('.switch');
    sw.classList.toggle('on', !off); sw.setAttribute('aria-checked', String(!off));
    r.querySelector('[data-mn-mv="-1"]').disabled = i === 0;
    r.querySelector('[data-mn-mv="1"]').disabled = i === L.order.length - 1;
  });
  const total = ordem().length;
  painel.querySelector('.bt-count').textContent = `${ordem().filter((id) => !L.hidden.includes(id)).length} de ${total} secções à vista`;
}
function muda(fn) { fn(); guarda(); redesenha(); estado(); }

export function abreMenu() {
  if (painel) return;
  document.querySelector('[data-bt-fim]')?.click(); // fecha «Organizar o Início», que usa o mesmo lugar
  const antes = document.activeElement;
  painel = document.createElement('aside');
  painel.className = 'card bt-panel mn-panel';
  painel.setAttribute('aria-label', 'Organizar o menu');
  painel.innerHTML = `<div class="bt-head"><div><h2>Organizar o menu</h2><span class="bt-count" role="status"></span></div><button type="button" class="btn small" data-mn-fim>Feito</button></div>
    <p class="hint">Arrasta pela pega ou usa as setas. As ${NA_BARRA} primeiras ficam na barra do telemóvel. O que escondes não se apaga: toca no nome para abrir.</p>
    <ul class="bt-list"></ul>
    <div class="bt-foot"><button type="button" class="btn ghost small" data-mn-repor>Repor o menu original</button></div>`;
  document.body.appendChild(painel);
  document.body.classList.add('menu-on');
  lista();
  painel.addEventListener('click', onClick);
  painel.addEventListener('pointerdown', onPega);
  document.addEventListener('keydown', onTecla);
  document.addEventListener('click', onFora, true);
  painel.volta = antes;
  painel.querySelector('[data-mn-fim]').focus({ preventScroll: true });
}
function fecha() {
  if (!painel) return;
  const volta = painel.volta;
  painel.remove(); painel = null;
  document.body.classList.remove('menu-on');
  document.removeEventListener('keydown', onTecla);
  document.removeEventListener('click', onFora, true);
  if (volta && volta.isConnected) volta.focus({ preventScroll: true });
}
const onTecla = (e) => { if (e.key === 'Escape' && !document.querySelector('dialog[open]')) fecha(); };
const onFora = (e) => { if (e.target.closest('#in-org')) fecha(); };

function onClick(e) {
  const b = e.target.closest('button'); if (!b) return;
  if (b.hasAttribute('data-mn-fim')) { fecha(); return; }
  if (b.hasAttribute('data-mn-repor')) {
    if (!confirm('Repor o menu como estava de origem?')) return;
    muda(() => { L = normaliza(null); }); lista(); return;
  }
  if (b.dataset.mnVis) {
    const id = b.dataset.mnVis;
    muda(() => { L.hidden = L.hidden.includes(id) ? L.hidden.filter((x) => x !== id) : [...L.hidden, id]; });
    vibra('leve'); return;
  }
  if (b.dataset.mnMv) {
    const id = b.dataset.mnId, passo = Number(b.dataset.mnMv), i = L.order.indexOf(id), j = i + passo;
    if (j < 0 || j >= L.order.length) return;
    muda(() => { L.order.splice(i, 1); L.order.splice(j, 0, id); });
    lista();
    const r = painel.querySelector(`[data-mn="${id}"]`);
    r.scrollIntoView({ block: 'nearest' });
    (r.querySelector(`[data-mn-mv="${passo}"]:not(:disabled)`) || r.querySelector('[data-mn-mv]:not(:disabled)')).focus({ preventScroll: true });
  }
}

// Arrastar pela pega (rato ou dedo). A linha arrastada fica quieta no DOM e são as vizinhas que passam
// por ela: assim o dedo nunca perde o arrasto. Perto das pontas, a lista desliza sozinha.
function onPega(e) {
  const pega = e.target.closest('.bt-handle'); if (!pega || e.button) return;
  e.preventDefault();
  const row = pega.closest('.mn-row'), ul = row.parentNode;
  let y = e.clientY, raf = 0, mexeu = false;
  row.classList.add('drag'); vibra('toque');
  const passa = () => {
    for (let v; (v = row.previousElementSibling) && y < v.getBoundingClientRect().top + v.offsetHeight / 2;) { row.after(v); mexeu = true; }
    for (let v; (v = row.nextElementSibling) && y > v.getBoundingClientRect().top + v.offsetHeight / 2;) { row.before(v); mexeu = true; }
  };
  const ciclo = () => {
    const r = ul.getBoundingClientRect(), zona = 44;
    const d = y < r.top + zona ? y - r.top - zona : y > r.bottom - zona ? y - r.bottom + zona : 0;
    if (d) { ul.scrollTop += Math.max(-10, Math.min(10, d / 4)); passa(); }
    raf = requestAnimationFrame(ciclo);
  };
  const move = (ev) => { if (ev.pointerId === e.pointerId) { y = ev.clientY; passa(); } };
  const fim = (ev) => {
    if (ev.pointerId !== e.pointerId) return;
    cancelAnimationFrame(raf);
    window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', fim); window.removeEventListener('pointercancel', fim);
    row.classList.remove('drag');
    if (mexeu && painel) muda(() => { L.order = [...ul.children].map((x) => x.dataset.mn); });
  };
  window.addEventListener('pointermove', move); window.addEventListener('pointerup', fim); window.addEventListener('pointercancel', fim);
  raf = requestAnimationFrame(ciclo);
}
