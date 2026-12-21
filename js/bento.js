// Início à tua medida: escolher, ordenar e alargar os cartões do Início.
// A disposição é só CSS (order, largura, esconder), por isso sobrevive a cada redesenho dos cartões.
// Guarda-se em settings 'inicio-layout' (vai para os outros aparelhos) e em localStorage para abrir logo certo.
import { db } from './db.js';
import { vibra } from './toque.js';

// [id, seletor do cartão, nome, largura por omissão em colunas de 12]
export const TILES = [
  ['cabeca', '.dia-cabeca', 'Despejar a cabeça', 7],
  ['top3', '.dia-top', 'Top 3 de hoje', 5],
  ['agua', '.dia-agua', 'Água', 4],
  ['sono', '.dia-sono', 'Sono', 4],
  ['mov', '.dia-mov', 'Movimento', 4],
  ['check', '.dia-check', 'Check-in', 5],
  ['arvore', '.dia-arvore', 'Floresta do foco', 5],
  ['ano', '.dia-ano', 'Ano dia a dia', 7],
  ['contadores', '.mt-trk', 'Contadores', 12],
  ['consist', '.mt-cons', 'Consistência do mês', 7],
  ['revisao', '.mt-rev', 'Revisão do mês', 5],
  ['hero', '.in-hero', 'O meu dia', 7],
  ['numeros', '.in-year', 'Ano em números', 5],
  ['habitos', '.in-habits', 'Hábitos', 6],
  ['roda', '.in-balance', 'Equilíbrio de vida', 3],
  ['diario', '.in-pulse', 'Diário · 30 dias', 3],
  ['ig', '.in-kpi-ig', 'Instagram', 4],
  ['anos', '.in-kpi-fam', 'Próximo aniversário', 4],
  ['saude', '.in-kpi-sd', 'Saúde', 4],
  ['objetivos', '.in-goals', 'Objetivos', 5],
  ['postits', '.in-board', 'Post-its', 7]
];
const SIZES = [3, 4, 5, 6, 7, 8, 12];
const LS = 'fp-inicio-layout';
const T = Object.fromEntries(TILES.map((t) => [t[0], t]));
const largura = (s) => ({ 3: '¼', 4: '⅓', 5: '5/12', 6: '½', 7: '7/12', 8: '⅔', 12: 'toda' })[s];

function normaliza(L) {
  const l = { order: [], span: {}, hidden: [], ...(L || {}) };
  l.order = l.order.filter((id) => T[id]);
  TILES.forEach(([id]) => { if (!l.order.includes(id)) l.order.push(id); });
  l.hidden = l.hidden.filter((id) => T[id]);
  Object.keys(l.span).forEach((id) => { if (!T[id] || !SIZES.includes(l.span[id])) delete l.span[id]; });
  return l;
}
const spanDe = (L, id) => L.span[id] || T[id][3];

function css(L) {
  let r = '';
  L.order.forEach((id, i) => {
    const sel = '#in .in-dash ' + T[id][1];
    r += `${sel}{order:${i}}`;
    if (L.hidden.includes(id)) r += `#in:not(.in-editing) .in-dash ${T[id][1]}{display:none}#in.in-editing .in-dash ${T[id][1]}{opacity:.38}`;
    const s = L.span[id];
    if (s) {
      r += `@media (min-width:1241px){${sel}{grid-column:span ${s}}}`;
      r += `@media (min-width:861px) and (max-width:1240px){${sel}{grid-column:span ${s <= 6 ? 6 : 12}}}`;
      r += `@media (max-width:860px){${sel}{grid-column:span ${s <= 3 ? 6 : 12}}}`;
    }
  });
  return r;
}

function aplica(L) {
  let st = document.getElementById('fp-bento');
  if (!st) { st = document.createElement('style'); st.id = 'fp-bento'; document.head.appendChild(st); }
  st.textContent = css(L);
}

// Anima a mudança de lugar dos cartões (técnica FLIP): sem saltos, mesmo a 144 Hz.
function flip(host, mudar) {
  const els = [...host.querySelectorAll(TILES.map((t) => t[1]).join(','))];
  const antes = new Map(els.map((e) => [e, e.getBoundingClientRect()]));
  mudar();
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || localStorage.getItem('fp-anim') === '0') return;
  els.forEach((e) => {
    const a = antes.get(e), d = e.getBoundingClientRect();
    const dx = a.left - d.left, dy = a.top - d.top;
    if (Math.abs(dx) > 1 || Math.abs(dy) > 1 || Math.abs(a.width - d.width) > 1) {
      e.animate([{ transform: `translate(${dx}px, ${dy}px)`, transformOrigin: 'top left' }, { transform: 'none', transformOrigin: 'top left' }], { duration: 280, easing: 'cubic-bezier(.2,.8,.2,1)' });
    }
  });
}

export function initBento(main) {
  let L = normaliza(JSON.parse(localStorage.getItem(LS) || 'null'));
  aplica(L);
  db.get('settings', 'inicio-layout').then((v) => { if (v) { L = normaliza(v); localStorage.setItem(LS, JSON.stringify(L)); aplica(L); if (panel) lista(); } }).catch(() => {});

  let panel = null, sel = null;
  const $in = () => main.querySelector('#in');
  const guarda = () => { localStorage.setItem(LS, JSON.stringify(L)); db.set('settings', 'inicio-layout', L).catch(() => {}); };
  const muda = (fn) => { const host = $in(); if (host) flip(host, () => { fn(); aplica(L); }); else { fn(); aplica(L); } guarda(); };
  const tileDe = (el) => { for (const [id, s] of TILES) { const c = el.closest(s); if (c && $in()?.contains(c)) return [id, c]; } return [null, null]; };

  function linha(id, i) {
    const s = spanDe(L, id), esc = L.hidden.includes(id);
    return `<li class="bt-row${esc ? ' off' : ''}${sel === id ? ' sel' : ''}" data-bt="${id}">
      <span class="bt-handle" aria-hidden="true" title="Arrastar"><i></i><i></i><i></i></span>
      <button type="button" class="switch bt-sw${esc ? '' : ' on'}" role="switch" aria-checked="${!esc}" aria-label="Mostrar ${T[id][2]}" data-bt-vis="${id}"><i></i></button>
      <b>${T[id][2]}</b>
      <span class="bt-size"><button type="button" data-bt-w="-1" data-id="${id}" aria-label="Mais estreito" ${s === SIZES[0] ? 'disabled' : ''}>−</button><em>${largura(s)}</em><button type="button" data-bt-w="1" data-id="${id}" aria-label="Mais largo" ${s === 12 ? 'disabled' : ''}>+</button></span>
      <span class="bt-move"><button type="button" data-bt-up="${id}" aria-label="Subir ${T[id][2]}" ${i === 0 ? 'disabled' : ''}>↑</button><button type="button" data-bt-down="${id}" aria-label="Descer ${T[id][2]}" ${i === L.order.length - 1 ? 'disabled' : ''}>↓</button></span>
    </li>`;
  }
  function lista() {
    if (!panel) return;
    panel.querySelector('.bt-list').innerHTML = L.order.map(linha).join('');
    panel.querySelector('.bt-count').textContent = (L.order.length - L.hidden.length) + ' de ' + L.order.length + ' cartões à vista';
  }

  function abre() {
    if (panel) return;
    $in()?.classList.add('in-editing');
    document.body.classList.add('bento-on');
    panel = document.createElement('aside');
    panel.className = 'card bt-panel';
    panel.setAttribute('aria-label', 'Organizar o Início');
    panel.innerHTML = `<div class="bt-head"><div><h2>Organizar o Início</h2><span class="bt-count"></span></div><button type="button" class="btn small" data-bt-fim>Feito</button></div>
      <p class="hint">${matchMedia('(max-width: 860px)').matches ? 'Arrasta pela pega ou usa as setas. O interruptor esconde o cartão. A largura muda-se no computador.' : 'Arrasta os cartões, no próprio Início ou nesta lista. O interruptor esconde, o − e o + mudam a largura.'}</p>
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
    if (b.hasAttribute('data-bt-repor')) { if (!confirm('Repor o Início como estava de origem?')) return; muda(() => { L = normaliza(null); }); lista(); return; }
    if (b.dataset.btW) { const id = b.dataset.id; const i = SIZES.indexOf(spanDe(L, id)); const n = SIZES[Math.max(0, Math.min(SIZES.length - 1, i + Number(b.dataset.btW)))]; muda(() => { if (n === T[id][3]) delete L.span[id]; else L.span[id] = n; }); sel = id; lista(); return; }
    const up = b.dataset.btUp, down = b.dataset.btDown;
    if (up || down) { const id = up || down; const i = L.order.indexOf(id), j = i + (up ? -1 : 1); if (j < 0 || j >= L.order.length) return; muda(() => { L.order.splice(i, 1); L.order.splice(j, 0, id); }); sel = id; lista(); panel.querySelector(`[data-bt="${id}"] [data-bt-${up ? 'up' : 'down'}]`)?.focus(); }
  }

  // Arrastar na lista (pela pega, funciona com o dedo).
  function onHandle(e) {
    const h = e.target.closest('.bt-handle'); if (!h) return;
    e.preventDefault();
    const row = h.closest('.bt-row'); const id = row.dataset.bt;
    row.classList.add('drag'); h.setPointerCapture(e.pointerId); vibra('toque');
    const move = (ev) => {
      const over = document.elementFromPoint(ev.clientX, ev.clientY)?.closest('.bt-row');
      if (!over || over === row) return;
      const to = L.order.indexOf(over.dataset.bt);
      const r = over.getBoundingClientRect();
      over.parentNode.insertBefore(row, ev.clientY > r.top + r.height / 2 ? over.nextSibling : over);
      muda(() => { L.order.splice(L.order.indexOf(id), 1); L.order.splice(to, 0, id); });
    };
    const up = () => { row.classList.remove('drag'); h.removeEventListener('pointermove', move); h.removeEventListener('pointerup', up); h.removeEventListener('pointercancel', up); lista(); };
    h.addEventListener('pointermove', move); h.addEventListener('pointerup', up); h.addEventListener('pointercancel', up);
  }

  // Arrastar no próprio Início (rato ou caneta). Um toque simples escolhe o cartão na lista.
  function onGrid(e) {
    if (!panel || e.button) return;
    const [id, card] = tileDe(e.target); if (!id) return;
    e.preventDefault();
    const x0 = e.clientX, y0 = e.clientY; let drag = false;
    const move = (ev) => {
      if (!drag && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 6) return;
      if (e.pointerType === 'touch') return; // no telemóvel a página tem de deslizar: usa a lista
      if (!drag) { drag = true; card.classList.add('bt-drag'); }
      card.style.pointerEvents = 'none';
      const [oid] = tileDe(document.elementFromPoint(ev.clientX, ev.clientY) || document.body);
      card.style.pointerEvents = '';
      if (!oid || oid === id) return;
      const to = L.order.indexOf(oid);
      muda(() => { L.order.splice(L.order.indexOf(id), 1); L.order.splice(to, 0, id); });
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
  const onSync = () => db.get('settings', 'inicio-layout').then((v) => { if (v && JSON.stringify(normaliza(v)) !== JSON.stringify(L)) { L = normaliza(v); localStorage.setItem(LS, JSON.stringify(L)); aplica(L); lista(); } }).catch(() => {});

  main.addEventListener('pointerdown', onGrid);
  main.addEventListener('click', trava, true);
  document.addEventListener('keydown', onKey);
  window.addEventListener('fp-sync', onSync);
  return {
    abre, fecha,
    aberto: () => !!panel,
    reaplica: () => { if (panel) $in()?.classList.add('in-editing'); },
    destroy() { fecha(); main.removeEventListener('pointerdown', onGrid); main.removeEventListener('click', trava, true); document.removeEventListener('keydown', onKey); window.removeEventListener('fp-sync', onSync); }
  };
}
