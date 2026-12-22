import { comAnular } from './anular.js';
import { mountFoco } from './foco.js';
import { db } from './db.js';
import { makeXlsx } from './xlsx.js';
import { vibra } from './toque.js';
import { icon } from './icones.js';
import { gerarTarefas, openModelos } from './tarefas-modelo.js';

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const DIAS = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
const DIAS_CURTOS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const PRIOS = ['Alta', 'Média', 'Baixa'];
const PRIO_RANK = { Alta: 0, 'Média': 1, Baixa: 2 };
const COLS = [['todo', 'Tarefa'], ['doing', 'Em curso'], ['done', 'Finalizada']];
const ENERGIAS = [10, 30, 45, 75, 100];
const CAP = { 10: 1, 30: 2, 45: 3, 75: 5, 100: 7 };
const PALAVRA = { 10: 'DESCANSO', 30: 'BAIXA', 45: 'ESTÁVEL', 75: 'BOA', 100: 'EM CHEIO' };

const pad = (n) => String(n).padStart(2, '0');
const keyOf = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const fromKey = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (k, n) => { const d = fromKey(k); d.setDate(d.getDate() + n); return keyOf(d); };
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const curto = (k) => { if (!k) return ''; const d = fromKey(k); return d.getDate() + ' ' + MESES[d.getMonth()].slice(0, 3); };
const ptDate = (k) => { if (!k) return ''; const [y, m, d] = k.split('-'); return d + '/' + m + '/' + y; };
const plan = (t) => t.plan || t.due || t.assigned;
const isOpen = (t) => t.status !== 'done';
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2));

function range(period, a) {
  const d = fromKey(a);
  if (period === 'dia') return [a, a];
  if (period === 'semana') { const s = addDays(a, -((d.getDay() + 6) % 7)); return [s, addDays(s, 6)]; }
  if (period === 'mes') return [keyOf(new Date(d.getFullYear(), d.getMonth(), 1)), keyOf(new Date(d.getFullYear(), d.getMonth() + 1, 0))];
  return [d.getFullYear() + '-01-01', d.getFullYear() + '-12-31'];
}
function label(period, a) {
  const d = fromKey(a);
  if (period === 'dia') return 'Folha diária · ' + DIAS[d.getDay()] + ', ' + d.getDate() + ' de ' + MESES[d.getMonth()];
  if (period === 'semana') { const [s, e] = range('semana', a); const ds = fromKey(s); const de = fromKey(e); return 'Folha semanal · ' + ds.getDate() + (ds.getMonth() !== de.getMonth() ? ' de ' + MESES[ds.getMonth()] : '') + ' a ' + de.getDate() + ' de ' + MESES[de.getMonth()]; }
  if (period === 'mes') return 'Folha mensal · ' + MESES[d.getMonth()] + ' de ' + d.getFullYear();
  return 'Folha anual · ' + d.getFullYear();
}
function shift(period, a, n) {
  const d = fromKey(a);
  if (period === 'dia') return addDays(a, n);
  if (period === 'semana') return addDays(a, 7 * n);
  if (period === 'mes') return keyOf(new Date(d.getFullYear(), d.getMonth() + n, 1));
  return keyOf(new Date(d.getFullYear() + n, 0, 1));
}

export function renderTrabalho(main) {
  let disposed = false;
  let tasks = [];
  let energy = 75;
  const today = keyOf(new Date());
  const st = { period: 'dia', anchor: today };

  main.innerHTML = `
    <div class="wk">
      <div class="page-head">
        <div><h1 class="title">Trabalho</h1><div class="subtitle" id="wk-label"></div></div>
        <div class="wk-head-actions">
          <button class="btn ghost" id="wk-repetidas">Repetidas</button>
          <button class="btn ghost" id="wk-export">Exportar para Excel</button>
          <div class="seg" role="tablist" aria-label="Folha">
            <button role="tab" data-period="dia">Diária</button><button role="tab" data-period="semana">Semanal</button><button role="tab" data-period="mes">Mensal</button><button role="tab" data-period="ano">Anual</button>
          </div>
        </div>
      </div>
      <div class="wk-nav">
        <button class="icon-btn" data-shift="-1" aria-label="Anterior">‹</button>
        <button class="btn ghost small" data-shift="0">Hoje</button>
        <button class="icon-btn" data-shift="1" aria-label="Seguinte">›</button>
      </div>
      <div class="wk-kpis" id="wk-kpis"></div>
      <div class="wk-grid">
        <div class="wk-left">
          <section class="card wk-energy" id="wk-energy" aria-labelledby="wk-en-title"></section>
          <section class="card wk-prio" id="wk-prio"></section>
          <section class="card foco" id="wk-foco" aria-label="Temporizador de foco"></section>
        </div>
        <div class="wk-board" id="wk-board"></div>
      </div>
    </div>
    <dialog class="ig-dialog card" id="wk-dialog" aria-labelledby="wk-dlg-title">
      <form id="wk-form">
        <h2 id="wk-dlg-title">Nova tarefa</h2>
        <label>Tarefa<input name="title" required maxlength="160" placeholder="O que tens de fazer?"></label>
        <div class="row2">
          <label>Etiqueta<input name="tag" maxlength="40" placeholder="Ex.: Cliente, Equipa" list="wk-tags"></label>
          <label>Prioridade<select name="priority">${PRIOS.map((p) => `<option>${p}</option>`).join('')}</select></label>
        </div>
        <datalist id="wk-tags"></datalist>
        <div class="row2">
          <label>Estado<select name="status">${COLS.map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}</select></label>
          <label>Atribuída a<input type="date" name="assigned" required></label>
        </div>
        <div class="row2">
          <label>Dia para fazer<input type="date" name="plan"></label>
          <label>Prazo<input type="date" name="due"></label>
        </div>
        <label>Notas<textarea name="notes" rows="3" maxlength="2000"></textarea></label>
        <div class="ig-dlg-actions">
          <button type="button" class="btn danger" id="wk-del">Apagar</button>
          <span class="spacer"></span>
          <button type="button" class="btn ghost" id="wk-cancel">Cancelar</button>
          <button type="submit" class="btn">Guardar</button>
        </div>
      </form>
    </dialog>
    <div class="toast" id="wk-toast" role="status" aria-live="polite"></div>`;

  const $ = (s) => main.querySelector(s);
  const dlg = $('#wk-dialog');
  const form = $('#wk-form');
  let editing = null;

  const toast = (msg) => { const t = $('#wk-toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 2600); };

  async function load() {
    await gerarTarefas(today);
    tasks = (await db.all('trabalho')).map(([, v]) => v);
    const e = await db.get('settings', 'energia:' + today);
    if (e) energy = e;
    if (!disposed) paint();
  }

  function inPeriod() {
    const [s, e] = range(st.period, st.anchor);
    const hasToday = s <= today && today <= e;
    return tasks.filter((t) => {
      if (!isOpen(t)) return t.doneDate >= s && t.doneDate <= e;
      const p = plan(t);
      if (p >= s && p <= e) return true;
      if (t.due && t.due >= s && t.due <= e) return true;
      return hasToday && p < s;
    });
  }

  // Tarefas abertas que contam para um dia (as atrasadas contam para hoje).
  const loadOf = (k) => tasks.filter((t) => isOpen(t) && (plan(t) === k || (k === today && plan(t) < today))).length;

  function energyPlan() {
    const cap = CAP[energy];
    const todays = tasks.filter((t) => isOpen(t) && plan(t) <= today);
    const movable = todays.filter((t) => t.due !== today && !(t.due && t.due < today)).sort((a, b) => (PRIO_RANK[b.priority] - PRIO_RANK[a.priority]) || ((b.due || '9999').localeCompare(a.due || '9999')));
    const excess = Math.max(0, todays.length - cap);
    const days = [];
    for (let i = 1; i <= 6; i++) days.push(addDays(today, i));
    const targets = days.filter((k) => { const g = fromKey(k).getDay(); return g !== 0 && g !== 6; });
    const extra = {};
    const moves = [];
    movable.slice(0, excess).forEach((t) => {
      let best = targets[0];
      targets.forEach((k) => { if (loadOf(k) + (extra[k] || 0) < loadOf(best) + (extra[best] || 0)) best = k; });
      extra[best] = (extra[best] || 0) + 1;
      moves.push([t, best]);
    });
    return { cap, todayCount: todays.length, moves, extra, days: [today, ...days], stuck: excess - moves.length };
  }

  function paintKpis(list) {
    const open = list.filter(isOpen);
    const k = [
      ['Total', list.length, 'tarefas'],
      ['Para fazer', open.filter((t) => plan(t) <= today).length, 'hoje'],
      ['Prazos', open.filter((t) => t.due && t.due >= today && t.due <= addDays(today, 7)).length, 'próximos 7 dias'],
      ['Em curso', list.filter((t) => t.status === 'doing').length, 'tarefas'],
      ['Finalizadas', list.filter((t) => t.status === 'done').length, 'tarefas'],
      ['Atrasadas', open.filter((t) => t.due && t.due < today).length, 'a rever']
    ];
    const pct = list.length ? Math.round(list.filter((t) => t.status === 'done').length / list.length * 100) : 0;
    $('#wk-kpis').innerHTML = k.map(([l, v, s], i) => `<div class="card wk-kpi${i === 5 && v > 0 ? ' warn' : ''}"><div class="wk-kpi-l">${l}</div><div class="wk-kpi-v">${v}</div><div class="wk-kpi-s">${s}</div></div>`).join('') +
      `<div class="card wk-kpi wk-ring"><svg viewBox="0 0 60 60" role="img" aria-label="Progresso ${pct}%"><circle cx="30" cy="30" r="24" class="ring-bg"/><circle cx="30" cy="30" r="24" class="ring-fg" stroke-dasharray="${(150.8 * pct / 100).toFixed(1)} 151" transform="rotate(-90 30 30)"/></svg><div><div class="wk-ring-v">${pct}%</div><div class="wk-kpi-s">concluído</div></div></div>`;
  }

  function paintEnergy() {
    const ep = energyPlan();
    const dash = (251.3 * energy / 100).toFixed(1);
    const ang = Math.PI * (1 - energy / 100);
    const lit = 'M 7 95 A 93 93 0 0 1 ' + (100 + 93 * Math.cos(ang)).toFixed(2) + ' ' + (95 - 93 * Math.sin(ang)).toFixed(2);
    const moved = ep.moves.length;
    const txt = ep.todayCount <= ep.cap
      ? (ep.cap === 1 ? 'Hoje cabe 1 tarefa. ' : 'Hoje cabem ' + ep.cap + ' tarefas. ') + (ep.todayCount ? 'Tens espaço para tudo o que está planeado.' : 'Ainda não tens nada planeado para hoje.')
      : (ep.cap === 1 ? 'Hoje cabe 1 tarefa. ' : 'Hoje cabem ' + ep.cap + ' tarefas. ') + (moved === 1 ? 'Uma passa' : moved + ' passam') + ' para os dias mais leves (círculos vazios).' + (ep.stuck > 0 ? ' As restantes têm prazo hoje ou já estão atrasadas, por isso ficam.' : '');
    const dots = ep.days.map((k, i) => {
      let html = '';
      const base = loadOf(k);
      const keep = i === 0 ? base - moved : base;
      for (let j = 0; j < Math.min(keep, 8); j++) html += '<span class="dot on"></span>';
      for (let j = 0; j < Math.min(ep.extra[k] || 0, 4); j++) html += '<span class="dot ghost"></span>';
      if (i === 0) for (let j = keep; j < ep.cap && j < 8; j++) html += '<span class="dot free"></span>';
      const g = fromKey(k).getDay();
      return `<div class="wk-day${i === 0 ? ' today' : ''}"><div class="wk-dots">${html}</div><span>${i === 0 ? 'Hoje' : DIAS_CURTOS[g]}</span></div>`;
    }).join('');
    $('#wk-energy').innerHTML = `
      <h2 id="wk-en-title" class="card-title">Como está a tua energia hoje?</h2>
      <div class="gauge">
        <svg viewBox="0 0 200 105" aria-hidden="true">
          <path d="M 7 95 A 93 93 0 0 1 193 95" class="g-dots"/><path d="${lit}" class="g-dots on"/>
          <path d="M 20 95 A 80 80 0 0 1 180 95" class="g-bg"/><path d="M 20 95 A 80 80 0 0 1 180 95" class="g-fg" stroke-dasharray="${dash} 252"/>
        </svg>
        <div class="gauge-v"><b>${energy}%</b><span>${PALAVRA[energy]}</span></div>
      </div>
      <div class="energy-opts" role="radiogroup" aria-label="Nível de energia">${ENERGIAS.map((e) => `<button role="radio" aria-checked="${e === energy}" data-energy="${e}">${e}%</button>`).join('')}</div>
      <p class="energy-txt">${txt}</p>
      <div class="wk-week">${dots}</div>
      <button class="btn" id="wk-confirm" ${moved ? '' : 'disabled'}>Confirmar novo plano</button>`;
  }

  function paintPrio(list) {
    const n = PRIOS.map((p) => list.filter((t) => t.priority === p).length);
    const total = n.reduce((a, b) => a + b, 0);
    $('#wk-prio').innerHTML = `<h2 class="card-title">Por prioridade</h2>
      <div class="prio-bar">${total ? PRIOS.map((p, i) => n[i] ? `<span class="p-${i}" style="flex:${n[i]}"></span>` : '').join('') : '<span class="p-none"></span>'}</div>
      <div class="prio-leg">${PRIOS.map((p, i) => `<span><i class="p-${i}"></i>${p} · ${n[i]}</span>`).join('')}</div>`;
  }

  function card(t) {
    const late = isOpen(t) && t.due && t.due < today;
    const idx = COLS.findIndex((c) => c[0] === t.status);
    return `<article class="wk-card" draggable="true" data-id="${t.id}">
      <button class="wk-card-open" data-edit="${t.id}" aria-label="Editar ${esc(t.title)}"></button>
      <div class="wk-card-top"><span class="chip p-${PRIO_RANK[t.priority]}">${t.priority}</span>${t.tag ? `<span class="wk-tag">${esc(t.tag)}</span>` : ''}${t.modelo ? `<span class="wk-rep" title="Tarefa repetida">${icon('repetir')}<span class="sr-only">Repetida</span></span>` : ''}</div>
      <div class="wk-card-title">${esc(t.title)}</div>
      <div class="wk-card-dates"><span>Atribuída: <b>${curto(t.assigned)}</b></span>${t.status === 'done' ? `<span>Finalizada: <b>${curto(t.doneDate)}</b></span>` : t.due ? `<span class="${late ? 'late' : ''}">Prazo: <b>${curto(t.due)}</b></span>` : ''}</div>
      <div class="wk-card-move">
        ${idx > 0 ? `<button data-move="${t.id}" data-to="${COLS[idx - 1][0]}" aria-label="Mover para ${COLS[idx - 1][1]}">‹ ${COLS[idx - 1][1]}</button>` : '<span></span>'}
        ${idx < 2 ? `<button data-move="${t.id}" data-to="${COLS[idx + 1][0]}" aria-label="Mover para ${COLS[idx + 1][1]}">${COLS[idx + 1][1]} ›</button>` : ''}
      </div>
    </article>`;
  }

  function paintBoard(list) {
    const sorted = [...list].sort((a, b) => (PRIO_RANK[a.priority] - PRIO_RANK[b.priority]) || ((a.due || '9999').localeCompare(b.due || '9999')));
    $('#wk-board').innerHTML = COLS.map(([v, l]) => {
      const items = sorted.filter((t) => t.status === v);
      return `<section class="card wk-col" data-col="${v}" aria-label="${l}">
        <h2 class="wk-col-h"><i class="c-${v}"></i>${l}<span>${items.length}</span></h2>
        <div class="wk-col-list">${items.map(card).join('') || '<p class="empty small">Nada por aqui.</p>'}</div>
        ${v === 'todo' ? '<button class="wk-add" id="wk-add">+ Nova tarefa</button>' : ''}
      </section>`;
    }).join('');
  }

  function paint() {
    main.querySelectorAll('[data-period]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.period === st.period)));
    $('#wk-label').textContent = label(st.period, st.anchor);
    const list = inPeriod();
    paintKpis(list); paintEnergy(); paintPrio(list); paintBoard(list);
    $('#wk-tags').innerHTML = [...new Set(tasks.map((t) => t.tag).filter(Boolean))].map((t) => `<option value="${esc(t)}">`).join('');
  }

  async function setStatus(id, to) {
    const t = tasks.find((x) => x.id === id);
    if (!t || t.status === to) return;
    t.status = to;
    t.doneDate = to === 'done' ? today : null;
    if (to === 'done') vibra('feito');
    t.updated = new Date().toISOString();
    await db.set('trabalho', t.id, t);
    paint();
    if (to === 'done' && t.modelo) { await gerarTarefas(today); if (!disposed) load(); }
  }

  function openEditor(t) {
    editing = t || null;
    $('#wk-dlg-title').textContent = t ? 'Editar tarefa' : 'Nova tarefa';
    form.title.value = t ? t.title : '';
    form.tag.value = t ? t.tag || '' : '';
    form.priority.value = t ? t.priority : 'Média';
    form.status.value = t ? t.status : 'todo';
    form.assigned.value = t ? t.assigned : today;
    form.plan.value = t ? t.plan || '' : (st.period === 'dia' ? st.anchor : '');
    form.due.value = t ? t.due || '' : '';
    form.notes.value = t ? t.notes || '' : '';
    $('#wk-del').hidden = !t;
    dlg.showModal();
    form.title.focus();
  }

  function exportXlsx() {
    const list = inPeriod().sort((a, b) => plan(a).localeCompare(plan(b)));
    const est = { todo: 'Tarefa', doing: 'Em curso', done: 'Finalizada' };
    const rows = [['Tarefa', 'Etiqueta', 'Prioridade', 'Estado', 'Atribuída', 'Dia para fazer', 'Prazo', 'Finalizada', 'Notas'],
      ...list.map((t) => [t.title, t.tag || '', t.priority, est[t.status], ptDate(t.assigned), ptDate(t.plan), ptDate(t.due), ptDate(t.doneDate), t.notes || ''])];
    const blob = makeXlsx('Trabalho', rows, [40, 16, 11, 12, 12, 14, 12, 12, 40]);
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'trabalho-' + st.period + '-' + st.anchor + '.xlsx';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    toast(list.length + (list.length === 1 ? ' tarefa exportada.' : ' tarefas exportadas.'));
  }

  const onClick = async (e) => {
    const b = e.target.closest('button');
    if (!b || !main.contains(b) || dlg.contains(b)) return;
    if (b.dataset.period) { st.period = b.dataset.period; paint(); return; }
    if (b.dataset.shift !== undefined) { st.anchor = b.dataset.shift === '0' ? today : shift(st.period, st.anchor, Number(b.dataset.shift)); paint(); return; }
    if (b.dataset.energy) { energy = Number(b.dataset.energy); await db.set('settings', 'energia:' + today, energy); paint(); return; }
    if (b.dataset.edit) { openEditor(tasks.find((t) => t.id === b.dataset.edit)); return; }
    if (b.dataset.move) { setStatus(b.dataset.move, b.dataset.to); return; }
    if (b.id === 'wk-add') { openEditor(null); return; }
    if (b.id === 'wk-repetidas') { openModelos({ onChange: () => { if (!disposed) load(); } }); return; }
    if (b.id === 'wk-export') { exportXlsx(); return; }
    if (b.id === 'wk-confirm') {
      const ep = energyPlan();
      for (const [t, day] of ep.moves) { t.plan = day; t.updated = new Date().toISOString(); await db.set('trabalho', t.id, t); }
      toast(ep.moves.length === 1 ? '1 tarefa passou para outro dia.' : ep.moves.length + ' tarefas passaram para outros dias.');
      paint();
    }
  };
  main.addEventListener('click', onClick);

  // Arrastar e largar entre colunas (no computador).
  let dragId = null;
  const onDragStart = (e) => { const c = e.target.closest('.wk-card'); if (!c) return; dragId = c.dataset.id; c.classList.add('dragging'); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', dragId); };
  const onDragEnd = (e) => { const c = e.target.closest('.wk-card'); if (c) c.classList.remove('dragging'); main.querySelectorAll('.wk-col.over').forEach((x) => x.classList.remove('over')); };
  const onDragOver = (e) => { const col = e.target.closest('.wk-col'); if (!col || !dragId) return; e.preventDefault(); main.querySelectorAll('.wk-col.over').forEach((x) => x !== col && x.classList.remove('over')); col.classList.add('over'); };
  const onDrop = (e) => { const col = e.target.closest('.wk-col'); if (!col || !dragId) return; e.preventDefault(); const id = dragId; dragId = null; setStatus(id, col.dataset.col); };
  main.addEventListener('dragstart', onDragStart);
  main.addEventListener('dragend', onDragEnd);
  main.addEventListener('dragover', onDragOver);
  main.addEventListener('drop', onDrop);

  $('#wk-cancel').addEventListener('click', () => dlg.close());
  $('#wk-del').addEventListener('click', async () => {
    if (!editing || !confirm('Apagar esta tarefa?')) return;
    await comAnular('Tarefa apagada', () => db.del('trabalho', editing.id));
    tasks = tasks.filter((t) => t.id !== editing.id);
    dlg.close(); paint();
  });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!form.reportValidity()) return;
    const status = form.status.value;
    const t = Object.assign(editing || { id: uid(), created: new Date().toISOString() }, {
      title: form.title.value.trim(), tag: form.tag.value.trim(), priority: form.priority.value, status,
      assigned: form.assigned.value, plan: form.plan.value || null, due: form.due.value || null, notes: form.notes.value,
      updated: new Date().toISOString()
    });
    if (status === 'done' && !t.doneDate) t.doneDate = today;
    if (status !== 'done') t.doneDate = null;
    await db.set('trabalho', t.id, t);
    if (!editing) tasks.push(t);
    dlg.close(); paint();
    if (status === 'done' && t.modelo) load();
  });

  const foco = mountFoco($('#wk-foco'), () => tasks);
  load().then(() => foco.refresh());
  return () => {
    disposed = true;
    foco.destroy();
    main.removeEventListener('click', onClick);
    main.removeEventListener('dragstart', onDragStart); main.removeEventListener('dragend', onDragEnd);
    main.removeEventListener('dragover', onDragOver); main.removeEventListener('drop', onDrop);
    if (dlg.open) dlg.close();
  };
}
