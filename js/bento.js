// Início à tua medida: escolher e ordenar as caixas do Início. A ordem é a mesma no computador e no telemóvel.
// As caixas de uma fila (filas.js) andam sempre juntas: dentro da fila troca-se a ordem, e a fila muda de lugar inteira.
// A disposição é só CSS (order, esconder), por isso sobrevive a cada redesenho das caixas.
// Guarda-se em settings 'inicio-layout' {pcOrdem, hidden} (vai para os outros aparelhos) e em localStorage para abrir logo certo.
// Os campos order, span, dobra e pcLargo são de disposições antigas, até dezembro de 2026: ficam guardados mas já não contam.
import { db } from './db.js';
import { vibra } from './toque.js';
import { icon } from './icones.js';
import { FILAS, filaDe } from './filas.js';

// [id, seletor da caixa, nome]
export const TILES = [
  ['agua', '.dia-agua', 'Água'],
  ['sono', '.dia-sono', 'Sono'],
  ['mov', '.dia-mov', 'Movimento'],
  ['revisao', '.mt-rev', 'Revisão do mês'],
  ['hero', '.in-hero', 'O meu dia'],
  ['numeros', '.in-year', 'Ano em números'],
  ['habitos', '.in-habits', 'Hábitos'],
  ['roda', '.in-balance', 'Equilíbrio de vida'],
  ['diario', '.in-pulse', 'Diário'],
  ['ig', '.in-kpi-ig', 'Instagram'],
  ['anos', '.in-kpi-fam', 'Família'],
  ['saude', '.in-kpi-sd', 'Saúde'],
  ['faixa', '.in-faixa', 'Viagens, filmes e mais']
];
const PC_ORDEM = ['hero', 'sono', 'agua', 'mov', 'faixa', 'anos', 'diario', 'habitos', 'ig', 'saude', 'numeros', 'roda', 'revisao'];
const TEL = '(max-width: 860px)';
const LS = 'fp-inicio-layout';
const T = Object.fromEntries(TILES.map((t) => [t[0], t]));

// A ordem repartida pelas filas: [[hero], [sono, agua, mov], [faixa], …]. Uma fila fica onde estiver a sua primeira caixa.
function grupos(O) {
  const m = new Map();
  O.forEach((id) => { const f = filaDe(id); m.set(f, [...(m.get(f) || []), id]); });
  return [...m.values()];
}
// Leva uma caixa para o lugar de outra: na mesma fila troca as duas de ordem, noutra fila muda a fila inteira.
function leva(O, id, alvo) {
  const f = filaDe(id), g = filaDe(alvo);
  if (f === g) { const r = O.filter((x) => x !== id); r.splice(O.indexOf(alvo), 0, id); return r; }
  const G = grupos(O), i = G.findIndex((x) => x.includes(id)), j = G.findIndex((x) => x.includes(alvo)), [bloco] = G.splice(i, 1);
  G.splice(j, 0, bloco); return G.flat();
}
// Só se troca no sentido em que o dedo ou o rato vai; senão, uma fila inteira que salta fica por baixo dele e voltava logo para trás.
const avanca = (O, id, alvo, passo) => (O.indexOf(alvo) > O.indexOf(id) ? passo > 0 : passo < 0);

function normaliza(L) {
  const l = { hidden: [], ...(L || {}) };
  l.pcOrdem = (Array.isArray(l.pcOrdem) ? l.pcOrdem : []).filter((id) => T[id]);
  PC_ORDEM.forEach((id, i) => { if (!l.pcOrdem.includes(id)) l.pcOrdem.splice(i, 0, id); });
  l.pcOrdem = grupos(l.pcOrdem).flat();
  l.hidden = l.hidden.filter((id) => T[id]);
  return l;
}

function css(L) {
  let r = '';
  const G = grupos(L.pcOrdem), fora = (id) => L.hidden.includes(id);
  L.pcOrdem.forEach((id, i) => { r += `#in .in-dash :is(${T[id][1]},[data-fl="${id}"]){order:${i}}`; });
  G.forEach((g) => { const f = filaDe(g[0]); if (FILAS.some((x) => x[0] === f)) r += `#in .in-dash [data-fila="${f}"]{order:${L.pcOrdem.indexOf(g[0])}}${g.every(fora) ? `#in:not(.in-editing) [data-fila="${f}"]{display:none}` : ''}`; });
  L.hidden.forEach((id) => { r += `#in:not(.in-editing) .in-dash :is(${T[id][1]},[data-fl="${id}"]){display:none}#in.in-editing .in-dash ${T[id][1]}{opacity:.38}`; });
  return r;
}

function aplica(L) {
  let st = document.getElementById('fp-bento');
  if (!st) { st = document.createElement('style'); st.id = 'fp-bento'; document.head.appendChild(st); }
  st.textContent = css(L);
}

// Anima a mudança de lugar dos cartões (técnica FLIP): sem saltos, mesmo a 144 Hz.
function flip(host, mudar) {
  const els = [...host.querySelectorAll('.in-fila,' + TILES.map((t) => t[1]).join(','))];
  // uma caixa mede-se dentro da sua fila: quando a fila muda de lugar, quem anda é a fila
  const mede = (e) => { const r = e.getBoundingClientRect(), f = e.parentElement.closest('.in-fila')?.getBoundingClientRect() || { left: 0, top: 0 }; return { left: r.left - f.left, top: r.top - f.top, width: r.width }; };
  const antes = new Map(els.map((e) => [e, mede(e)]));
  mudar();
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || localStorage.getItem('fp-anim') === '0') return;
  els.forEach((e) => {
    const a = antes.get(e), d = mede(e);
    if (!a.width || !d.width) return; // estava ou ficou recolhido
    const dx = a.left - d.left, dy = a.top - d.top;
    if (Math.abs(dx) > 1 || Math.abs(dy) > 1 || Math.abs(a.width - d.width) > 1) {
      e.animate([{ transform: `translate(${dx}px, ${dy}px)`, transformOrigin: 'top left' }, { transform: 'none', transformOrigin: 'top left' }], { duration: 280, easing: 'cubic-bezier(.2,.8,.2,1)' });
    }
  });
}

export function initBento(main, aoMudar = () => {}, abreFila = () => {}) {
  let L = normaliza(JSON.parse(localStorage.getItem(LS) || 'null'));
  let pedido = location.hash.split('/')[2] || null; // #/inicio/revisao abre logo a revisão do mês
  aplica(L);
  db.get('settings', 'inicio-layout').then((v) => { if (v) { L = normaliza(v); localStorage.setItem(LS, JSON.stringify(L)); aplica(L); aoMudar(); if (panel) lista(); } }).catch(() => {});

  let panel = null, sel = null;
  const $in = () => main.querySelector('#in');
  const guarda = () => { localStorage.setItem(LS, JSON.stringify(L)); db.set('settings', 'inicio-layout', L).catch(() => {}); };
  const muda = (fn) => { const host = $in(), f = () => { fn(); aplica(L); }; if (host) flip(host, f); else f(); guarda(); };
  const tileDe = (el) => { for (const [id, s] of TILES) { const c = el.closest(s); if (c && $in()?.contains(c)) return [id, c]; } return [null, null]; };

  // #/inicio/revisao vai logo para a revisão do mês.
  function mostra(id) {
    if (!T[id] || L.hidden.includes(id)) return;
    const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches || localStorage.getItem('fp-anim') === '0';
    // O Início ainda se pode redesenhar ou crescer a meio do caminho: confirma-se que se chegou, até a pessoa tocar no ecrã.
    let mexeu = false; const toque = () => { mexeu = true; }, G = ['pointerdown', 'wheel', 'keydown'];
    G.forEach((g) => window.addEventListener(g, toque, { passive: true }));
    const ir = (vezes) => {
      const c = !mexeu && $in()?.querySelector(T[id][1]);
      if (!c || !vezes) { G.forEach((g) => window.removeEventListener(g, toque)); return; }
      abreFila(id);
      const falta = c.getBoundingClientRect().top - (parseFloat(getComputedStyle(c).scrollMarginTop) || 0) - (parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0);
      if (Math.abs(falta) > 4) c.scrollIntoView({ block: 'start', behavior: calmo ? 'auto' : 'smooth' });
      setTimeout(() => ir(vezes - 1), 700);
    };
    ir(5);
  }

  function linha(id, i) {
    const esc = L.hidden.includes(id), corte = i > 0 && filaDe(id) !== filaDe(L.pcOrdem[i - 1]);
    return `<li class="bt-row${esc ? ' off' : ''}${sel === id ? ' sel' : ''}${corte ? ' corte' : ''}" data-bt="${id}">
      <span class="bt-handle" aria-hidden="true" title="Arrastar"><i></i><i></i><i></i></span>
      <button type="button" class="switch bt-sw${esc ? '' : ' on'}" role="switch" aria-checked="${!esc}" aria-label="Mostrar ${T[id][2]}" data-bt-vis="${id}"><i></i></button>
      <b>${T[id][2]}</b>
      <span class="bt-move"><button type="button" data-bt-up="${id}" aria-label="Subir ${T[id][2]}" ${i === 0 ? 'disabled' : ''}>↑</button><button type="button" data-bt-down="${id}" aria-label="Descer ${T[id][2]}" ${i === L.pcOrdem.length - 1 ? 'disabled' : ''}>↓</button></span>
    </li>`;
  }
  function lista() {
    if (!panel) return;
    panel.querySelector('.bt-list').innerHTML = L.pcOrdem.map(linha).join('');
    panel.querySelector('.bt-count').textContent = (L.pcOrdem.length - L.hidden.length) + ' de ' + L.pcOrdem.length + ' caixas à vista';
  }

  function abre() {
    if (panel) return;
    $in()?.classList.add('in-editing');
    document.body.classList.add('bento-on');
    panel = document.createElement('aside');
    panel.className = 'card bt-panel';
    panel.setAttribute('aria-label', 'Organizar o Início');
    panel.innerHTML = `<div class="bt-head"><div><h2>Organizar o Início</h2><span class="bt-count"></span></div><button type="button" class="btn small" data-bt-fim>Feito</button></div>
      <p class="hint">${matchMedia(TEL).matches ? 'Arrasta pela pega ou usa as setas para mudar a ordem.' : 'Arrasta as caixas, no próprio Início ou nesta lista.'} As caixas da mesma fila andam juntas. O interruptor esconde. Fica igual no telemóvel e no computador.</p>
      <ul class="bt-list"></ul>
      <div class="bt-foot"><button type="button" class="btn ghost small" data-bt-repor>Repor como estava</button></div>`;
    main.appendChild(panel);
    lista();
    panel.addEventListener('click', onPanel);
    panel.addEventListener('pointerdown', onHandle);
    panel.querySelector('[data-bt-fim]').focus();
  }
  function fecha() {
    if (!panel) return;
    panel.remove(); panel = null; sel = null;
    $in()?.classList.remove('in-editing');
    document.body.classList.remove('bento-on');
    main.querySelectorAll('.bt-sel').forEach((e) => e.classList.remove('bt-sel'));
  }

  function onPanel(e) {
    const t = e.target;
    if (e.type !== 'click') return;
    const b = t.closest('button'); if (!b) return;
    if (b.dataset.btVis) {
      const id = b.dataset.btVis, mostra = L.hidden.includes(id);
      muda(() => { L.hidden = mostra ? L.hidden.filter((x) => x !== id) : [...L.hidden, id]; });
      vibra('leve'); sel = id; lista(); panel.querySelector(`[data-bt-vis="${id}"]`)?.focus(); return;
    }
    if (b.hasAttribute('data-bt-fim')) { fecha(); return; }
    if (b.hasAttribute('data-bt-repor')) { if (!confirm('Repor o Início como estava de origem?')) return; muda(() => { L = normaliza({ ...L, pcOrdem: null, hidden: [] }); }); lista(); return; }
    const up = b.dataset.btUp, down = b.dataset.btDown;
    if (up || down) { const id = up || down; const O = L.pcOrdem, i = O.indexOf(id), j = i + (up ? -1 : 1); if (j < 0 || j >= O.length) return; muda(() => { L.pcOrdem = leva(O, id, O[j]); }); sel = id; lista(); panel.querySelector(`[data-bt="${id}"] [data-bt-${up ? 'up' : 'down'}]`)?.focus(); }
  }

  // Arrastar na lista (pela pega, funciona com o dedo).
  function onHandle(e) {
    const h = e.target.closest('.bt-handle'); if (!h) return;
    e.preventDefault();
    const row = h.closest('.bt-row'); const id = row.dataset.bt;
    let y = e.clientY;
    row.classList.add('drag'); h.setPointerCapture(e.pointerId); vibra('toque');
    const move = (ev) => {
      const passo = ev.clientY - y; y = ev.clientY;
      const over = document.elementFromPoint(ev.clientX, ev.clientY)?.closest('.bt-row');
      if (!over || over === row) return;
      const alvo = over.dataset.bt; if (!avanca(L.pcOrdem, id, alvo, passo)) return;
      muda(() => { L.pcOrdem = leva(L.pcOrdem, id, alvo); });
      // a linha que se arrasta não sai do sítio na página (perdia o dedo): são as outras que mudam à volta dela
      const ul = row.parentNode, i = L.pcOrdem.indexOf(id), li = (x) => ul.querySelector(`[data-bt="${x}"]`);
      row.before(...L.pcOrdem.slice(0, i).map(li)); row.after(...L.pcOrdem.slice(i + 1).map(li));
    };
    const up = () => { row.classList.remove('drag'); h.removeEventListener('pointermove', move); h.removeEventListener('pointerup', up); h.removeEventListener('pointercancel', up); lista(); };
    h.addEventListener('pointermove', move); h.addEventListener('pointerup', up); h.addEventListener('pointercancel', up);
  }

  // Arrastar no próprio Início (rato ou caneta). Um toque simples escolhe o cartão na lista.
  function onGrid(e) {
    if (!panel || e.button) return;
    const [id, card] = tileDe(e.target); if (!id) return;
    e.preventDefault();
    const x0 = e.clientX, y0 = e.clientY; let drag = false, x = x0, y = y0;
    const move = (ev) => {
      const dx = ev.clientX - x, dy = ev.clientY - y; x = ev.clientX; y = ev.clientY;
      if (!drag && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 6) return;
      if (e.pointerType === 'touch') return; // no telemóvel a página tem de deslizar: usa a lista
      if (!drag) { drag = true; card.classList.add('bt-drag'); }
      card.style.pointerEvents = 'none';
      const [oid] = tileDe(document.elementFromPoint(ev.clientX, ev.clientY) || document.body);
      card.style.pointerEvents = '';
      if (!oid || oid === id || !avanca(L.pcOrdem, id, oid, filaDe(oid) === filaDe(id) ? dx : dy)) return;
      muda(() => { L.pcOrdem = leva(L.pcOrdem, id, oid); });
    };
    const up = () => {
      document.removeEventListener('pointermove', move); document.removeEventListener('pointerup', up);
      card.classList.remove('bt-drag');
      if (!drag) { sel = id; main.querySelectorAll('.bt-sel').forEach((x) => x.classList.remove('bt-sel')); card.classList.add('bt-sel'); }
      lista();
      panel?.querySelector(`[data-bt="${id}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    };
    document.addEventListener('pointermove', move); document.addEventListener('pointerup', up);
  }
  // Enquanto se organiza, os cartões não abrem links nem botões.
  const trava = (e) => { if (panel && $in()?.contains(e.target) && tileDe(e.target)[0]) { e.preventDefault(); e.stopPropagation(); } };
  const onKey = (e) => { if (panel && e.key === 'Escape') fecha(); };
  const onSync = () => db.get('settings', 'inicio-layout').then((v) => { if (v && JSON.stringify(normaliza(v)) !== JSON.stringify(L)) { L = normaliza(v); localStorage.setItem(LS, JSON.stringify(L)); aplica(L); aoMudar(); lista(); } }).catch(() => {});

  main.addEventListener('pointerdown', onGrid);
  main.addEventListener('click', trava, true);
  document.addEventListener('keydown', onKey);
  window.addEventListener('fp-sync', onSync);
  return {
    abre, fecha,
    aberto: () => !!panel,
    pinta() { if (pedido && $in()?.querySelector('.in-dash')) { const id = pedido; pedido = null; setTimeout(() => mostra(id), 350); } },
    destroy() { fecha(); main.removeEventListener('pointerdown', onGrid); main.removeEventListener('click', trava, true); document.removeEventListener('keydown', onKey); window.removeEventListener('fp-sync', onSync); }
  };
}
