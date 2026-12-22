// Início à tua medida: escolher, ordenar e alargar os cartões do Início.
// A disposição é só CSS (order, largura, esconder), por isso sobrevive a cada redesenho dos cartões.
// No telemóvel só o essencial fica aberto; os outros cartões são botões em «Mais cartões», com o resumo à vista, e abrem no sítio.
// Guarda-se em settings 'inicio-layout' {order, span, hidden, dobra, pcOrdem, pcLargo} (vai para os outros aparelhos) e em localStorage para abrir logo certo.
import { re } from './reais.js';
import { db } from './db.js';
import { vibra } from './toque.js';
import { icon } from './icones.js';

// [id, seletor do cartão, nome, largura por omissão em colunas de 12]
export const TILES = [
  ['cabeca', '.dia-cabeca', 'Despejar a cabeça', 7],
  ['top3', '.dia-top', 'Top 3 de hoje', 5],
  ['agua', '.dia-agua', 'Água', 4],
  ['sono', '.dia-sono', 'Sono', 4],
  ['mov', '.dia-mov', 'Movimento', 4],
  ['check', '.dia-check', 'Check-in', 5],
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
  ['postits', '.in-board', 'Post-its', 7],
  ['faixa', '.in-faixa', 'Faixa com setas', 12]
];
const SO_PC = ['faixa']; // não existe no telemóvel
// No computador as caixas são grandes: metade da janela ou toda. Têm ordem e largura próprias (pcOrdem, pcLargo).
const PC_ORDEM = ['hero', 'sono', 'agua', 'mov', 'faixa', 'anos', 'diario', 'habitos', 'numeros', 'ig', 'saude', 'top3', 'cabeca', 'check', 'roda', 'ano', 'consist', 'revisao', 'contadores', 'objetivos', 'postits'];
const PC_TODA = ['faixa', 'ano', 'contadores'];
const FIXOS = ['top3', 'hero', 'habitos']; // sempre abertos no telemóvel, por omissão
const TEL = '(max-width: 860px)';
const telemovel = () => matchMedia(TEL).matches;

// Botões de «Mais cartões»: [ícone, resumo tirado do próprio cartão, secção para onde vai (se não abrir no sítio)].
const txt = (c, s) => (c.querySelector(s)?.textContent || '').trim();
const MAIS = {
  cabeca: ['lampada', (c) => { const n = (c.querySelector('textarea')?.value || '').split('\n').filter((l) => l.trim()).length; return n ? n + (n === 1 ? ' ideia por organizar' : ' ideias por organizar') : 'Escrever ideias'; }],
  agua: ['gota', (c) => txt(c, '.dia-meta')],
  sono: ['lua', (c) => { const h = txt(c, '.so-h'); return !h || h === '0h' ? 'Por registar' : h; }],
  mov: ['corrida', (c) => txt(c, '.dia-ring b') + ' min'],
  check: ['pulso', (c) => [...c.querySelectorAll('.dia-ci.on')].map((b) => (b.dataset.ci === 'humor' ? 'Humor ' : 'Energia ') + txt(b, 'small').toLowerCase()).join(' · ') || 'Como estás hoje?'],
  ano: ['calendario', (c) => txt(c, '.dia-meta')],
  contadores: ['mais', (c) => (c.querySelector('.mt-cards') ? txt(c, '.dia-meta') : 'Criar o primeiro')],
  consist: ['grafico', (c) => txt(c, '.mt-cons-top b') || 'Ainda sem dados'],
  revisao: ['caderno', (c) => { const n = txt(c, '.mt-nota .on'); return c.querySelector('.mt-hora') ? 'Está na hora' : n ? 'Nota ' + n : 'Por fazer'; }],
  hero: ['pasta', (c) => txt(c, '.in-hero-big')],
  top3: ['estrela', (c) => txt(c, '.dia-meta') + ' feitas'],
  numeros: ['calendario', (c) => txt(c, '.in-year-pct')],
  habitos: ['visto', (c) => txt(c, '.in-sub-num')],
  roda: ['roda', (c) => 'Média ' + txt(c, '.avg') + '%'],
  diario: ['livro', (c) => { const n = Number(c.querySelector('[data-count]')?.dataset.count || 0); return n.toLocaleString('pt-PT') + (n === 1 ? ' palavra' : ' palavras'); }],
  ig: ['camara', (c) => txt(c, 'b'), 'instagram'],
  anos: ['bolo', (c) => txt(c, 'b'), 'familia'],
  saude: ['cruz', (c) => txt(c, 'b'), 'saude'],
  objetivos: ['alvo', (c) => txt(c, '.in-sub-num')],
  postits: ['postit', (c) => { const n = c.querySelectorAll('.in-note').length; return n ? n + (n === 1 ? ' post-it' : ' post-its') : 'Nenhum'; }]
};
const FOTO = { cabeca: 'sonhos', agua: 'agua', sono: 'sono-dia', mov: 'corrida', check: 'mente', ano: 'calendario', contadores: 'cascata', consist: 'acores', revisao: 'revisao', hero: 'trabalho', top3: 'trabalho', numeros: 'fogo', habitos: 'planta', roda: 'lisboa-dia', diario: 'escrever', ig: 'instagram', anos: 'bolo', saude: 'saude', objetivos: 'madeira-4', postits: 'reunioes' };
const chama = (id, v) => (id === 'revisao' && v === 'Está na hora') || (id === 'saude' && v.includes('por marcar'));
const SIZES = [3, 4, 5, 6, 7, 8, 12];
const LS = 'fp-inicio-layout';
const T = Object.fromEntries(TILES.map((t) => [t[0], t]));
const largura = (s) => ({ 3: '¼', 4: '⅓', 5: '5/12', 6: '½', 7: '7/12', 8: '⅔', 12: 'toda' })[s];

function normaliza(L) {
  const l = { order: [], span: {}, hidden: [], ...(L || {}) };
  l.order = l.order.filter((id) => T[id] && !SO_PC.includes(id));
  TILES.forEach(([id]) => { if (!l.order.includes(id) && !SO_PC.includes(id)) l.order.push(id); });
  l.pcOrdem = (Array.isArray(l.pcOrdem) ? l.pcOrdem : []).filter((id) => T[id]);
  PC_ORDEM.forEach((id, i) => { if (!l.pcOrdem.includes(id)) l.pcOrdem.splice(i, 0, id); });
  l.pcLargo = Object.fromEntries(Object.entries(l.pcLargo || {}).filter(([id, s]) => T[id] && (s === 6 || s === 12)));
  l.hidden = l.hidden.filter((id) => T[id]);
  // Quem já tinha uma disposição guardada fica com a mesma ordem e os mesmos cartões escondidos.
  l.dobra = Array.isArray(l.dobra) ? l.dobra.filter((id) => T[id] && !SO_PC.includes(id)) : TILES.map((t) => t[0]).filter((id) => !FIXOS.includes(id) && !SO_PC.includes(id));
  Object.keys(l.span).forEach((id) => { if (!T[id] || !SIZES.includes(l.span[id])) delete l.span[id]; });
  return l;
}
const largoPC = (L, id) => L.pcLargo[id] || (PC_TODA.includes(id) ? 12 : 6);
const spanDe = (L, id) => (telemovel() ? L.span[id] || T[id][3] : largoPC(L, id));
const tamanhos = () => (telemovel() ? SIZES : [6, 12]);
const ordem = (L) => (telemovel() ? L.order : L.pcOrdem);

function css(L, aberto) {
  let r = '', pc = '', tel = '#in .in-dash .bt-mais-t{order:99}';
  L.order.forEach((id, i) => {
    const sel = '#in .in-dash ' + T[id][1];
    tel += `${sel}{order:${i}}`;
    const s = L.span[id];
    if (s) tel += `${sel}{grid-column:span ${s <= 3 ? 6 : 12}}`;
    if (L.dobra.includes(id)) {
      tel += `#in .in-dash [data-bt-mais="${id}"]{order:${100 + i * 2}}${sel}{order:${101 + i * 2}}`;
      tel += id === aberto ? `${sel}{grid-column:span 12;animation:none}` : `${sel}{display:none}`;
    }
  });
  L.hidden.forEach((id) => { r += `#in:not(.in-editing) .in-dash ${T[id][1]}{display:none}#in.in-editing .in-dash ${T[id][1]}{opacity:.38}`; });
  // Uma caixa de meia janela sem par ao lado fica com a linha toda, para não deixar um buraco.
  let meia = null;
  const larg = {};
  const nuvens = (document.documentElement.dataset.theme || '').startsWith('nuvens'); // aí «Despejar a cabeça» fica logo por baixo da saudação
  L.pcOrdem.filter((id) => !L.hidden.includes(id) && !(nuvens && id === 'cabeca')).forEach((id) => {
    larg[id] = largoPC(L, id);
    if (larg[id] === 12) { if (meia) larg[meia] = 12; meia = null; } else meia = meia ? null : id;
  });
  if (meia) larg[meia] = 12;
  L.pcOrdem.forEach((id, i) => { pc += `#in .in-dash ${T[id][1]}{order:${i};grid-column:span ${larg[id] || largoPC(L, id)}}`; });
  return r + `@media ${TEL}{${tel}}@media (min-width:861px){${pc}}@media (min-width:861px) and (max-width:980px){#in .in-dash .card{grid-column:1/-1}}`;
}

function aplica(L, aberto) {
  let st = document.getElementById('fp-bento');
  if (!st) { st = document.createElement('style'); st.id = 'fp-bento'; document.head.appendChild(st); }
  st.textContent = css(L, aberto);
}

// Anima a mudança de lugar dos cartões (técnica FLIP): sem saltos, mesmo a 144 Hz.
function flip(host, mudar) {
  const els = [...host.querySelectorAll(TILES.map((t) => t[1]).join(',') + ',.bt-mais-b')];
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
  let aberto = null, pedido = location.hash.split('/')[2] || null; // #/inicio/postits abre logo os post-its
  aplica(L);
  db.get('settings', 'inicio-layout').then((v) => { if (v) { L = normaliza(v); localStorage.setItem(LS, JSON.stringify(L)); aplica(L, aberto); mais(); if (panel) lista(); } }).catch(() => {});

  let panel = null, sel = null;
  const $in = () => main.querySelector('#in');
  const guarda = () => { localStorage.setItem(LS, JSON.stringify(L)); db.set('settings', 'inicio-layout', L).catch(() => {}); };
  const muda = (fn) => { const host = $in(); if (host) flip(host, () => { fn(); aplica(L, aberto); mais(); }); else { fn(); aplica(L, aberto); } guarda(); };
  const tileDe = (el) => { for (const [id, s] of TILES) { const c = el.closest(s); if (c && $in()?.contains(c)) return [id, c]; } return [null, null]; };

  // ---------- «Mais cartões» (telemóvel) ----------
  let htmlMais = '';
  function mais() {
    const host = $in()?.querySelector('#bt-mais'); if (!host || !telemovel()) return;
    const ids = L.order.filter((id) => L.dobra.includes(id) && !L.hidden.includes(id));
    const h = ids.map((id) => {
      const c = $in().querySelector(T[id][1]); if (!c) return '';
      const [ic, resumo, ir] = MAIS[id], v = resumo(c);
      const dentro = `${re(FOTO[id], 'mini m')}<span class="dia-ic" aria-hidden="true">${icon(ic)}</span><span class="bt-mais-x"><b>${T[id][2]}</b><small></small></span>`;
      const cls = `bt-mais-b${chama(id, v) ? ' chama' : ''}`;
      return (ir ? `<a class="${cls}" href="#/${ir}" data-bt-mais="${id}">${dentro}</a>` : `<button type="button" class="${cls}" data-bt-mais="${id}" aria-expanded="${id === aberto}">${dentro}</button>`) + `<!--${encodeURIComponent(v)}-->`;
    }).join('');
    const tudo = h && `<h2 class="bt-mais-t">Mais cartões</h2>${h}`;
    if (tudo === htmlMais && host.childElementCount) return;
    const foco = host.contains(document.activeElement) ? document.activeElement.dataset.btMais : null;
    htmlMais = tudo; host.innerHTML = tudo;
    host.querySelectorAll('[data-bt-mais]').forEach((b) => { b.querySelector('small').textContent = MAIS[b.dataset.btMais][1]($in().querySelector(T[b.dataset.btMais][1])); });
    if (foco) host.querySelector(`[data-bt-mais="${foco}"]`)?.focus({ preventScroll: true });
  }
  // Abre um cartão no sítio, por baixo do botão. Só um de cada vez, para a página ficar curta.
  function abreCartao(id) {
    const host = $in(); if (!host) return;
    const muda1 = () => { aberto = id; aplica(L, aberto); mais(); };
    flip(host, muda1);
    if (!id) return;
    const c = host.querySelector(T[id][1]), b = host.querySelector(`[data-bt-mais="${id}"]`); if (!c) return;
    const ano = c.querySelector('.dia-heat'), hoje = ano && ano.querySelector('.now'); // o ano abre no dia de hoje, não em janeiro
    if (hoje) ano.scrollLeft = hoje.offsetLeft - ano.offsetLeft - ano.clientWidth + 60;
    const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches || localStorage.getItem('fp-anim') === '0';
    if (!calmo) c.animate([{ opacity: 0, transform: 'translateY(-10px)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.2,.8,.2,1)' });
    // offsetTop não conta com a animação dos botões: a página vai logo para o sítio final.
    const topo = (e) => { let y = 0; for (; e; e = e.offsetParent) y += e.offsetTop; return y; };
    const y = topo(b || c) - 12, fim = topo(c) + c.offsetHeight + 110;
    if (y < scrollY || fim > scrollY + innerHeight) scrollTo({ top: Math.min(y, Math.max(scrollY, fim - innerHeight)), behavior: calmo ? 'auto' : 'smooth' });
  }
  const mostra = (id) => { if (T[id] && telemovel() && L.dobra.includes(id) && !L.hidden.includes(id) && aberto !== id) abreCartao(id); };
  const onMais = (e) => { const b = e.target.closest('button[data-bt-mais]'); if (!b || panel) return; vibra('leve'); abreCartao(aberto === b.dataset.btMais ? null : b.dataset.btMais); };
  const onMostra = (e) => mostra(e.detail);
  // Os cartões redesenham-se sozinhos: os resumos acompanham.
  let espera = null;
  const obs = new MutationObserver(() => { if (!espera) espera = setTimeout(() => { espera = null; mais(); }, 60); });
  const onTel = () => { mais(); lista(); };
  const mq = matchMedia(TEL); mq.addEventListener('change', onTel);

  function linha(id, i) {
    const s = spanDe(L, id), esc = L.hidden.includes(id), O = ordem(L), S = tamanhos();
    return `<li class="bt-row${esc ? ' off' : ''}${sel === id ? ' sel' : ''}" data-bt="${id}">
      <span class="bt-handle" aria-hidden="true" title="Arrastar"><i></i><i></i><i></i></span>
      <button type="button" class="switch bt-sw${esc ? '' : ' on'}" role="switch" aria-checked="${!esc}" aria-label="Mostrar ${T[id][2]}" data-bt-vis="${id}"><i></i></button>
      <b>${T[id][2]}</b>
      <button type="button" class="bt-pin" data-bt-pin="${id}" aria-pressed="${!L.dobra.includes(id)}" aria-label="Manter ${T[id][2]} sempre aberto" ${esc ? 'disabled' : ''}>${icon('alfinete')}</button>
      <span class="bt-size"><button type="button" data-bt-w="-1" data-id="${id}" aria-label="Mais estreito" ${s === S[0] ? 'disabled' : ''}>−</button><em>${largura(s)}</em><button type="button" data-bt-w="1" data-id="${id}" aria-label="Mais largo" ${s === 12 ? 'disabled' : ''}>+</button></span>
      <span class="bt-move"><button type="button" data-bt-up="${id}" aria-label="Subir ${T[id][2]}" ${i === 0 ? 'disabled' : ''}>↑</button><button type="button" data-bt-down="${id}" aria-label="Descer ${T[id][2]}" ${i === O.length - 1 ? 'disabled' : ''}>↓</button></span>
    </li>`;
  }
  function lista() {
    if (!panel) return;
    panel.querySelector('.bt-list').innerHTML = ordem(L).map(linha).join('');
    panel.querySelector('.bt-count').textContent = telemovel()
      ? `${L.order.filter((id) => !L.hidden.includes(id) && !L.dobra.includes(id)).length} sempre abertos, ${L.order.filter((id) => !L.hidden.includes(id) && L.dobra.includes(id)).length} em «Mais cartões»`
      : (L.pcOrdem.length - L.hidden.length) + ' de ' + L.pcOrdem.length + ' caixas à vista';
  }

  function abre() {
    if (panel) return;
    $in()?.classList.add('in-editing');
    document.body.classList.add('bento-on');
    panel = document.createElement('aside');
    panel.className = 'card bt-panel';
    panel.setAttribute('aria-label', 'Organizar o Início');
    panel.innerHTML = `<div class="bt-head"><div><h2>Organizar o Início</h2><span class="bt-count"></span></div><button type="button" class="btn small" data-bt-fim>Feito</button></div>
      <p class="hint">${matchMedia('(max-width: 860px)').matches ? 'O alfinete deixa o cartão sempre aberto; sem ele fica em «Mais cartões», a um toque. O interruptor esconde. Arrasta pela pega ou usa as setas para mudar a ordem.' : 'Arrasta as caixas, no próprio Início ou nesta lista. O interruptor esconde, o − e o + mudam entre meia janela e a janela toda.'}</p>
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
    if (b.dataset.btPin) {
      const id = b.dataset.btPin;
      muda(() => { L.dobra = L.dobra.includes(id) ? L.dobra.filter((x) => x !== id) : [...L.dobra, id]; if (aberto === id) aberto = null; });
      vibra('leve'); sel = id; lista(); panel.querySelector(`[data-bt-pin="${id}"]`)?.focus(); return;
    }
    if (b.hasAttribute('data-bt-fim')) { fecha(); return; }
    if (b.hasAttribute('data-bt-repor')) { if (!confirm('Repor o Início como estava de origem?')) return; muda(() => { L = normaliza(telemovel() ? { pcOrdem: L.pcOrdem, pcLargo: L.pcLargo } : { ...L, pcOrdem: null, pcLargo: null, hidden: [] }); }); lista(); return; }
    if (b.dataset.btW) {
      const id = b.dataset.id, S = tamanhos(), n = S[Math.max(0, Math.min(S.length - 1, S.indexOf(spanDe(L, id)) + Number(b.dataset.btW)))];
      muda(() => { if (!telemovel()) L.pcLargo[id] = n; else if (n === T[id][3]) delete L.span[id]; else L.span[id] = n; });
      sel = id; lista(); return;
    }
    const up = b.dataset.btUp, down = b.dataset.btDown;
    if (up || down) { const id = up || down; const O = ordem(L), i = O.indexOf(id), j = i + (up ? -1 : 1); if (j < 0 || j >= O.length) return; muda(() => { O.splice(i, 1); O.splice(j, 0, id); }); sel = id; lista(); panel.querySelector(`[data-bt="${id}"] [data-bt-${up ? 'up' : 'down'}]`)?.focus(); }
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
      const O = ordem(L), to = O.indexOf(over.dataset.bt);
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
      const O = ordem(L), to = O.indexOf(oid);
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
  const trava = (e) => { if (panel && $in()?.contains(e.target) && (tileDe(e.target)[0] || e.target.closest('[data-bt-mais]'))) { e.preventDefault(); e.stopPropagation(); } };
  const onKey = (e) => { if (panel && e.key === 'Escape') fecha(); };
  const onSync = () => db.get('settings', 'inicio-layout').then((v) => { if (v && JSON.stringify(normaliza(v)) !== JSON.stringify(L)) { L = normaliza(v); localStorage.setItem(LS, JSON.stringify(L)); aplica(L, aberto); mais(); lista(); } }).catch(() => {});

  main.addEventListener('pointerdown', onGrid);
  main.addEventListener('click', trava, true);
  main.addEventListener('click', onMais);
  window.addEventListener('fp-inicio-abre', onMostra);
  document.addEventListener('keydown', onKey);
  window.addEventListener('fp-sync', onSync);
  const onTema = () => aplica(L, aberto);
  window.addEventListener('fp-tema', onTema);
  return {
    abre, fecha,
    aberto: () => !!panel,
    // Depois de cada redesenho do Início: volta a pôr os botões de «Mais cartões».
    pinta() {
      const d = $in()?.querySelector('.in-dash'); if (!d) return;
      htmlMais = ''; mais(); obs.disconnect(); obs.observe(d, { childList: true, subtree: true });
      if (pedido) { const id = pedido; pedido = null; setTimeout(() => mostra(id), 350); }
    },
    destroy() { fecha(); obs.disconnect(); clearTimeout(espera); mq.removeEventListener('change', onTel); main.removeEventListener('click', onMais); window.removeEventListener('fp-inicio-abre', onMostra); main.removeEventListener('pointerdown', onGrid); main.removeEventListener('click', trava, true); document.removeEventListener('keydown', onKey); window.removeEventListener('fp-sync', onSync); window.removeEventListener('fp-tema', onTema); }
  };
}
