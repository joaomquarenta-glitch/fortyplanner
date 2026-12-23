// Início à tua medida: escolher, ordenar e alargar as caixas do Início. A ordem é a mesma no computador e no telemóvel;
// a largura só conta em janelas largas, porque no telemóvel cada caixa ocupa a largura toda.
// A disposição é só CSS (order, largura, esconder), por isso sobrevive a cada redesenho das caixas.
// Guarda-se em settings 'inicio-layout' {pcOrdem, pcLargo, hidden} (vai para os outros aparelhos) e em localStorage para abrir logo certo.
// Os campos order, span e dobra eram do telemóvel, até dezembro de 2026: ficam guardados mas já não contam.
import { db } from './db.js';
import { vibra } from './toque.js';
import { icon } from './icones.js';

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
  ['diario', '.in-pulse', 'Diário · 30 dias'],
  ['ig', '.in-kpi-ig', 'Instagram'],
  ['anos', '.in-kpi-fam', 'Próximo aniversário'],
  ['saude', '.in-kpi-sd', 'Saúde'],
  ['faixa', '.in-faixa', 'Faixa com setas']
];
// Cada caixa ocupa metade da janela ou toda.
const PC_ORDEM = ['hero', 'sono', 'agua', 'mov', 'faixa', 'anos', 'diario', 'habitos', 'numeros', 'ig', 'saude', 'roda', 'revisao'];
const PC_TODA = ['faixa'];
const TEL = '(max-width: 860px)';
const LS = 'fp-inicio-layout';
const T = Object.fromEntries(TILES.map((t) => [t[0], t]));
const largura = (s) => (s === 6 ? '½' : 'toda');

function normaliza(L) {
  const l = { hidden: [], ...(L || {}) };
  l.pcOrdem = (Array.isArray(l.pcOrdem) ? l.pcOrdem : []).filter((id) => T[id]);
  PC_ORDEM.forEach((id, i) => { if (!l.pcOrdem.includes(id)) l.pcOrdem.splice(i, 0, id); });
  l.pcLargo = Object.fromEntries(Object.entries(l.pcLargo || {}).filter(([id, s]) => T[id] && (s === 6 || s === 12)));
  l.hidden = l.hidden.filter((id) => T[id]);
  return l;
}
const largoPC = (L, id) => L.pcLargo[id] || (PC_TODA.includes(id) ? 12 : 6);
const TAMANHOS = [6, 12];

function css(L) {
  let r = '', pc = '';
  L.pcOrdem.forEach((id, i) => { r += `#in .in-dash ${T[id][1]}{order:${i}}`; });
  L.hidden.forEach((id) => { r += `#in:not(.in-editing) .in-dash ${T[id][1]}{display:none}#in.in-editing .in-dash ${T[id][1]}{opacity:.38}`; });
  // Uma caixa de meia janela sem par ao lado fica com a linha toda, para não deixar um buraco.
  let meia = null;
  const larg = {};
  L.pcOrdem.filter((id) => !L.hidden.includes(id)).forEach((id) => {
    larg[id] = largoPC(L, id);
    if (larg[id] === 12) { if (meia) larg[meia] = 12; meia = null; } else meia = meia ? null : id;
  });
  if (meia) larg[meia] = 12;
  L.pcOrdem.forEach((id) => { pc += `#in .in-dash ${T[id][1]}{grid-column:span ${larg[id] || largoPC(L, id)}}`; });
  return r + `@media (min-width:981px){${pc}}@media (max-width:980px){#in .in-dash .card{grid-column:1/-1}}`;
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
    if (!a.width || !d.width) return; // estava ou ficou recolhido
    const dx = a.left - d.left, dy = a.top - d.top;
    if (Math.abs(dx) > 1 || Math.abs(dy) > 1 || Math.abs(a.width - d.width) > 1) {
      e.animate([{ transform: `translate(${dx}px, ${dy}px)`, transformOrigin: 'top left' }, { transform: 'none', transformOrigin: 'top left' }], { duration: 280, easing: 'cubic-bezier(.2,.8,.2,1)' });
    }
  });
}

export function initBento(main) {
  let L = normaliza(JSON.parse(localStorage.getItem(LS) || 'null'));
  let pedido = location.hash.split('/')[2] || null; // #/inicio/revisao abre logo a revisão do mês
  aplica(L);
  db.get('settings', 'inicio-layout').then((v) => { if (v) { L = normaliza(v); localStorage.setItem(LS, JSON.stringify(L)); aplica(L); if (panel) lista(); } }).catch(() => {});

  let panel = null, sel = null;
  const $in = () => main.querySelector('#in');
  const guarda = () => { localStorage.setItem(LS, JSON.stringify(L)); db.set('settings', 'inicio-layout', L).catch(() => {}); };
  const muda = (fn) => { const host = $in(), f = () => { fn(); aplica(L); }; if (host) flip(host, f); else f(); guarda(); };
  const tileDe = (el) => { for (const [id, s] of TILES) { const c = el.closest(s); if (c && $in()?.contains(c)) return [id, c]; } return [null, null]; };

  // #/inicio/revisao vai logo para a revisão do mês.
  function mostra(id) {
    const c = T[id] && !L.hidden.includes(id) && $in()?.querySelector(T[id][1]); if (!c) return;
    const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches || localStorage.getItem('fp-anim') === '0';
    c.scrollIntoView({ block: 'start', behavior: calmo ? 'auto' : 'smooth' });
  }

  function linha(id, i) {
    const s = largoPC(L, id), esc = L.hidden.includes(id);
    return `<li class="bt-row${esc ? ' off' : ''}${sel === id ? ' sel' : ''}" data-bt="${id}">
      <span class="bt-handle" aria-hidden="true" title="Arrastar"><i></i><i></i><i></i></span>
      <button type="button" class="switch bt-sw${esc ? '' : ' on'}" role="switch" aria-checked="${!esc}" aria-label="Mostrar ${T[id][2]}" data-bt-vis="${id}"><i></i></button>
      <b>${T[id][2]}</b>
      <span class="bt-size"><button type="button" data-bt-w="-1" data-id="${id}" aria-label="Mais estreito" ${s === 6 ? 'disabled' : ''}>−</button><em>${largura(s)}</em><button type="button" data-bt-w="1" data-id="${id}" aria-label="Mais largo" ${s === 12 ? 'disabled' : ''}>+</button></span>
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
      <p class="hint">${matchMedia(TEL).matches ? 'Arrasta pela pega ou usa as setas para mudar a ordem. O interruptor esconde. No computador fica igual.' : 'Arrasta as caixas, no próprio Início ou nesta lista. O interruptor esconde, o − e o + mudam entre meia janela e a janela toda. A ordem é a mesma no telemóvel.'}</p>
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
    if (b.hasAttribute('data-bt-repor')) { if (!confirm('Repor o Início como estava de origem?')) return; muda(() => { L = normaliza({ ...L, pcOrdem: null, pcLargo: null, hidden: [] }); }); lista(); return; }
    if (b.dataset.btW) {
      const id = b.dataset.id, n = TAMANHOS[Math.max(0, Math.min(1, TAMANHOS.indexOf(largoPC(L, id)) + Number(b.dataset.btW)))];
      muda(() => { L.pcLargo[id] = n; });
      sel = id; lista(); return;
    }
    const up = b.dataset.btUp, down = b.dataset.btDown;
    if (up || down) { const id = up || down; const O = L.pcOrdem, i = O.indexOf(id), j = i + (up ? -1 : 1); if (j < 0 || j >= O.length) return; muda(() => { O.splice(i, 1); O.splice(j, 0, id); }); sel = id; lista(); panel.querySelector(`[data-bt="${id}"] [data-bt-${up ? 'up' : 'down'}]`)?.focus(); }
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
      const O = L.pcOrdem, to = O.indexOf(over.dataset.bt);
      const r = over.getBoundingClientRect();
      over.parentNode.insertBefore(row, ev.clientY > r.top + r.height / 2 ? over.nextSibling : over);
      muda(() => { O.splice(O.indexOf(id), 1); O.splice(to, 0, id); });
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
      const O = L.pcOrdem, to = O.indexOf(oid);
      muda(() => { O.splice(O.indexOf(id), 1); O.splice(to, 0, id); });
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
    pinta() { if (pedido && $in()?.querySelector('.in-dash')) { const id = pedido; pedido = null; setTimeout(() => mostra(id), 350); } },
    destroy() { fecha(); main.removeEventListener('pointerdown', onGrid); main.removeEventListener('click', trava, true); document.removeEventListener('keydown', onKey); window.removeEventListener('fp-sync', onSync); }
  };
}
