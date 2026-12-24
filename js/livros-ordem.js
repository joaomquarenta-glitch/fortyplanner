// A ordem dos livros à tua maneira: arrasta-se um livro para o lugar que se quer.
// Com o rato arrasta-se logo; com o dedo, mantém-se o dedo em cima do livro um instante (para não estorvar o deslizar da página).
// Com o teclado: Alt + setas no livro escolhido.
// Guarda-se em settings 'livros-ordem:<grupo>' (lista de ids), que vai para os outros aparelhos com a sincronização.
// No HTML: a lista tem data-ord="<grupo>" e data-ord-p="<ordem de origem>"; cada livro tem data-oid="<id>".
import { db } from './db.js';
import { vibra, animOn } from './toque.js';

const PRE = 'livros-ordem:';
const GRUPOS = ['a-ler', 'por-ler', 'lido', 'audio', 'desejo'];
const PRIO = { Alta: 0, 'Média': 1, Baixa: 2, '': 3 };
const ESPERA = 320; // ms com o dedo parado até pegar no livro
const FOLGA = 6; // px do rato até começar a arrastar

const porSaga = (a, b) => (a.series || a.author || '').localeCompare(b.series || b.author || '') || (a.seriesNo || 0) - (b.seriesNo || 0);
// A ordem de cada vista enquanto não se mexer em nada.
const ORIGEM = {
  data: (a, b) => (b.end || b.updated || '').localeCompare(a.end || a.updated || ''),
  saga: porSaga,
  genero: (a, b) => (a.tags?.[0] || '').localeCompare(b.tags?.[0] || '') || porSaga(a, b),
  desejo: (a, b) => (PRIO[a.prioridade || ''] - PRIO[b.prioridade || '']) || String(a.lancamento || '9999').localeCompare(String(b.lancamento || '9999')),
  chegada: () => 0
};
const doGrupo = (g, b) => (g === 'desejo' ? !!b.desejo : g === 'audio' ? b.format === 'Audiolivro' : b.status === g);

let ordens = {};
export async function loadOrdens() {
  const v = await Promise.all(GRUPOS.map((g) => db.get('settings', PRE + g).catch(() => null)));
  ordens = Object.fromEntries(GRUPOS.map((g, i) => [g, Array.isArray(v[i]) ? v[i] : null]));
}
// Os livros que ainda não têm lugar (acabados de juntar ou de mudar de estado) ficam no princípio.
export function ordena(grupo, livros, origem) {
  const xs = livros.slice().sort(ORIGEM[origem]);
  const o = ordens[grupo]; if (!o) return xs;
  const lugar = new Map(o.map((id, i) => [id, i]));
  return xs.sort((a, b) => (lugar.get(a.id) ?? -1) - (lugar.get(b.id) ?? -1));
}
export const temOrdem = (grupos) => grupos.some((g) => ordens[g]);
export async function reporOrdem(grupos) {
  for (const g of grupos) if (ordens[g]) { ordens[g] = null; await db.del('settings', PRE + g); }
}

// Os que estão à vista trocam só entre si; os outros do grupo (escondidos por um filtro) não saem do lugar.
function guarda(grupo, origem, ids, livros) {
  const vistos = new Set(ids); let i = 0;
  ordens[grupo] = ordena(grupo, livros.filter((b) => doGrupo(grupo, b)), origem).map((b) => (vistos.has(b.id) ? ids[i++] : b.id));
  return db.set('settings', PRE + grupo, ordens[grupo]);
}

// raiz: elemento que não muda enquanto a secção está aberta. livros(): lista atual. depois(): chamada ao guardar.
export function initOrdenar(raiz, { livros, depois }) {
  const main = document.getElementById('main');
  const livre = () => { if (main.dataset.ocupado === 'ordem') delete main.dataset.ocupado; };
  let pega = null; // livro debaixo do dedo ou do rato, ainda sem arrastar
  let a = null; // arrasto em curso
  let fimEm = 0;
  const listas = (g) => [...raiz.querySelectorAll(`[data-ord="${g}"]`)];
  const itens = (g) => listas(g).flatMap((l) => [...l.querySelectorAll('[data-oid]')]);
  const reduz = () => !animOn() || matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Muda o livro de lugar no ecrã; os outros deslizam até ao lugar novo.
  function poe(el, alvo, antes, anima) {
    const g = el.closest('[data-ord]').dataset.ord, todos = itens(g);
    const de = new Map(todos.map((x) => [x, x.getBoundingClientRect()]));
    todos.forEach((x) => x.getAnimations().forEach((n) => n.id === 'ord' && n.cancel()));
    const pai = alvo.parentNode, ref = antes ? alvo : alvo.nextSibling;
    if (ref !== el) { if (pai.moveBefore) pai.moveBefore(el, ref); else pai.insertBefore(el, ref); }
    if (!anima || reduz()) return;
    todos.forEach((x) => {
      const p = de.get(x), q = x.getBoundingClientRect(), dx = p.left - q.left, dy = p.top - q.top;
      if (x !== el && (dx || dy)) x.animate([{ transform: `translate(${dx}px,${dy}px)` }, { transform: 'none' }], { duration: 220, easing: 'cubic-bezier(.2,.8,.2,1)', id: 'ord' });
    });
  }
  // Lugar de repouso de um livro, sem contar com o deslizar.
  function caixa(x) {
    const r = x.getBoundingClientRect(); let dx = 0, dy = 0;
    if (x.getAnimations().some((n) => n.id === 'ord')) { const m = new DOMMatrix(getComputedStyle(x).transform); dx = m.e; dy = m.f; }
    return { x: r.left - dx, y: r.top - dy, w: r.width, h: r.height };
  }

  function comeca() {
    const { el, x, y, id } = pega, r = el.getBoundingClientRect(), lista = el.closest('[data-ord]');
    clearTimeout(pega.t); feito = '';
    a = { el, id, x, y, dx: x - r.left, dy: y - r.top, lista, g: lista.dataset.ord, antes: itens(lista.dataset.ord).map((i) => i.dataset.oid), raf: 0 };
    pega = null;
    const v = document.createElement('div'); v.className = 'lv ord-voa'; v.setAttribute('aria-hidden', 'true');
    const c = el.cloneNode(true); c.style.width = r.width + 'px'; c.style.height = r.height + 'px'; c.tabIndex = -1;
    const l = lista.cloneNode(false); l.style.cssText = `display:block;overflow:visible;margin:0;padding:0;width:${r.width}px;height:${r.height}px`; // a mesma lista, para o livro manter o aspeto
    l.append(c); v.append(l); document.body.append(v); a.voa = v;
    main.dataset.ocupado = 'ordem'; // os dados de outro aparelho esperam que largues o livro
    el.classList.add('ord-vazio'); document.documentElement.classList.add('ord-on');
    getSelection()?.removeAllRanges(); vibra('toque');
    segue(); a.raf = requestAnimationFrame(ciclo);
  }
  const segue = () => { a.voa.style.transform = `translate3d(${a.x - a.dx}px,${a.y - a.dy}px,0)`; };

  let feito = '';
  function procura() {
    const agora = [a.x, a.y, scrollY, ...listas(a.g).map((l) => l.scrollLeft)].join(); if (agora === feito) return; feito = agora; // nada mexeu
    const perto = (r, f = 0) => Math.hypot(Math.max(r.x - f - a.x, 0, a.x - r.x - r.w - f), Math.max(r.y - f - a.y, 0, a.y - r.y - r.h - f));
    const dentro = listas(a.g).some((l) => { const r = l.getBoundingClientRect(); return !perto({ x: r.left, y: r.top, w: r.width, h: r.height }, 36); });
    if (!dentro) return;
    const todos = itens(a.g); let alvo = null, melhor = Infinity, cx = null;
    todos.forEach((x) => { const r = caixa(x), d = perto(r); if (d < melhor) { melhor = d; alvo = x; cx = r; } });
    if (!alvo || alvo === a.el) return;
    const lombadas = 'ordLombadas' in alvo.closest('[data-ord]').dataset;
    // Capas: fica com o lugar do livro por baixo. Lombadas (larguras diferentes): antes ou depois do meio.
    const antes = lombadas ? a.x < cx.x + cx.w / 2 : todos.indexOf(alvo) < todos.indexOf(a.el);
    const i = todos.indexOf(alvo) + (antes ? -1 : 1);
    if (todos[i] === a.el && alvo.parentNode === a.el.parentNode && lombadas) return;
    poe(a.el, alvo, antes, true);
  }
  // Perto das pontas, a página (ou a prateleira) desliza sozinha.
  function ciclo() {
    if (!a) return;
    if (!a.el.isConnected) { larga(false); return; }
    const forca = (p, ini, fim, z) => (p < ini + z ? p - ini - z : p > fim - z ? p - fim + z : 0);
    const passo = (d) => Math.max(-14, Math.min(14, d / 5));
    const y = forca(a.y, 0, innerHeight - (innerWidth <= 860 ? 60 : 0), 80); // no telemóvel, conta com a barra de baixo
    if (y) window.scrollBy(0, passo(y));
    listas(a.g).forEach((l) => {
      if (l.scrollWidth <= l.clientWidth) return;
      const r = l.getBoundingClientRect(); if (a.y < r.top || a.y > r.bottom) return;
      const x = forca(a.x, r.left, r.right, 44); if (x) l.scrollLeft += passo(x);
    });
    procura();
    a.raf = requestAnimationFrame(ciclo);
  }

  function larga(fica) {
    const f = a; a = null; if (!f) return;
    cancelAnimationFrame(f.raf); fimEm = Date.now(); livre();
    document.documentElement.classList.remove('ord-on');
    const limpa = () => { f.voa.remove(); f.el.classList.remove('ord-vazio'); };
    const ids = itens(f.g).map((i) => i.dataset.oid);
    const mudou = fica && ids.join() !== f.antes.join();
    if (f.el.isConnected && !reduz()) {
      const r = caixa(f.el);
      f.voa.animate([{ transform: f.voa.style.transform }, { transform: `translate3d(${r.x}px,${r.y}px,0)` }], { duration: 170, easing: 'ease-out', fill: 'forwards' }); setTimeout(limpa, 180);
    } else limpa();
    if (mudou) { vibra('leve'); guarda(f.g, f.lista.dataset.ordP, ids, livros()); }
    depois(mudou, !fica);
  }

  const solta = () => { if (pega) { clearTimeout(pega.t); pega = null; } };
  const onDown = (e) => {
    fimEm = 0; // o clique a ignorar é só o de largar; um toque novo, por mais rápido que seja, conta
    if (a || e.button || !e.isPrimary) return;
    const el = e.target.closest('[data-oid]'); if (!el || !el.closest('[data-ord]')) return;
    if (e.target.closest('a, [data-tenho]')) return;
    solta();
    pega = { el, x: e.clientX, y: e.clientY, id: e.pointerId, rato: e.pointerType === 'mouse' };
    if (!pega.rato) pega.t = setTimeout(comeca, ESPERA);
  };
  const onMove = (e) => {
    if (a && e.pointerId === a.id) { a.x = e.clientX; a.y = e.clientY; segue(); return; }
    if (!pega || e.pointerId !== pega.id) return;
    const d = Math.hypot(e.clientX - pega.x, e.clientY - pega.y);
    if (pega.rato) { if (d > FOLGA) { comeca(); a.x = e.clientX; a.y = e.clientY; segue(); } } else if (d > 10) solta();
  };
  const onUp = (e) => { if (a && e.pointerId === a.id) { procura(); larga(true); } else solta(); };
  const onCancel = (e) => { if (a && e.pointerId === a.id) larga(true); else solta(); };
  const onTouch = (e) => { if (a && e.cancelable) e.preventDefault(); }; // já com o livro na mão, a página não desliza
  const onMenu = (e) => { if (a || (pega && !pega.rato)) e.preventDefault(); };
  const onNativo = (e) => { if (e.target.closest?.('[data-oid]')) e.preventDefault(); }; // o arrastar de imagens do browser
  const onClick = (e) => { if (Date.now() - fimEm < 350 && e.target.closest('[data-oid]')) { e.preventDefault(); e.stopPropagation(); } };
  const onKey = (e) => {
    if (a) { if (e.key === 'Escape') { e.preventDefault(); larga(false); } return; }
    const passo = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[e.key];
    const el = e.altKey && passo && e.target.closest?.('[data-oid]'); if (!el) return;
    const lista = el.closest('[data-ord]'); if (!lista) return;
    e.preventDefault();
    const todos = itens(lista.dataset.ord), alvo = todos[todos.indexOf(el) + passo]; if (!alvo) return;
    const foco = document.activeElement;
    poe(el, alvo, passo < 0, true); foco.focus({ preventScroll: true }); el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    guarda(lista.dataset.ord, lista.dataset.ordP, itens(lista.dataset.ord).map((i) => i.dataset.oid), livros());
    depois(true, false);
  };
  raiz.addEventListener('pointerdown', onDown); raiz.addEventListener('touchmove', onTouch, { passive: false });
  raiz.addEventListener('contextmenu', onMenu); raiz.addEventListener('dragstart', onNativo);
  raiz.addEventListener('click', onClick, true);
  window.addEventListener('pointermove', onMove); window.addEventListener('pointerup', onUp); window.addEventListener('pointercancel', onCancel);
  document.addEventListener('keydown', onKey);
  return {
    ativo: () => !!a,
    destroy() {
      solta(); if (a) { cancelAnimationFrame(a.raf); a.voa.remove(); a = null; livre(); } document.documentElement.classList.remove('ord-on');
      raiz.removeEventListener('pointerdown', onDown); raiz.removeEventListener('touchmove', onTouch);
      raiz.removeEventListener('contextmenu', onMenu); raiz.removeEventListener('dragstart', onNativo); raiz.removeEventListener('click', onClick, true);
      window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerup', onUp); window.removeEventListener('pointercancel', onCancel);
      document.removeEventListener('keydown', onKey);
    }
  };
}
