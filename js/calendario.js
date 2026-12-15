// Calendário: folha do dia para arrancar (com ilustração do mês), mês com todos os feriados
// portugueses, Carnaval opcional, Santo António (Lisboa), post-its nos dias e a agenda do dia.
import { db } from './db.js';

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const DIAS = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
const pad = (n) => String(n).padStart(2, '0');
const keyOf = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const fromKey = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const cap = (s) => s[0].toUpperCase() + s.slice(1);
const NOTE_COLORS = ['#ffe58a', '#ffc4d6', '#bfe6ff', '#c9f2d0', '#e3d4ff'];

// Domingo de Páscoa (algoritmo gregoriano anónimo).
export function easter(y) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4;
  const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(y, month - 1, day);
}

// Feriados de um ano: { 'AAAA-MM-DD': { name, kind: 'nacional' | 'facultativo' | 'municipal' } }
export function holidays(y, opts = { carnaval: true, lisboa: true }) {
  const out = {};
  const put = (d, name, kind = 'nacional') => { out[keyOf(d)] = { name, kind }; };
  const E = easter(y);
  put(new Date(y, 0, 1), 'Ano Novo');
  if (opts.carnaval) put(addDays(E, -47), 'Carnaval', 'facultativo');
  put(addDays(E, -2), 'Sexta-feira Santa');
  put(E, 'Páscoa');
  put(new Date(y, 3, 25), 'Dia da Liberdade');
  put(new Date(y, 4, 1), 'Dia do Trabalhador');
  put(addDays(E, 60), 'Corpo de Deus');
  put(new Date(y, 5, 10), 'Dia de Portugal');
  if (opts.lisboa) put(new Date(y, 5, 13), 'Santo António', 'municipal');
  put(new Date(y, 7, 15), 'Assunção de Nossa Senhora');
  put(new Date(y, 9, 5), 'Implantação da República');
  put(new Date(y, 10, 1), 'Dia de Todos os Santos');
  put(new Date(y, 11, 1), 'Restauração da Independência');
  put(new Date(y, 11, 8), 'Imaculada Conceição');
  put(new Date(y, 11, 25), 'Natal');
  return out;
}

// Ilustrações próprias, uma por mês (traço simples, cores vivas, sem castanhos).
const ART = [
  // janeiro: fogo de artifício
  '<circle cx="60" cy="40" r="3" fill="#ffd166"/><g stroke="#ffd166" stroke-width="3" stroke-linecap="round"><path d="M60 26v-10M60 54v10M46 40h-10M74 40h10M50 30l-7-7M70 50l7 7M70 30l7-7M50 50l-7 7"/></g><g stroke="#ff6b8b" stroke-width="3" stroke-linecap="round"><path d="M112 62v-7M112 82v7M102 72h-7M122 72h7M105 65l-5-5M119 79l5 5M119 65l5-5M105 79l-5 5"/></g><g stroke="#7cc6ff" stroke-width="2.5" stroke-linecap="round"><path d="M30 80v-5M30 94v5M23 87h-5M37 87h5"/></g>',
  // fevereiro: máscara de Carnaval e corações
  '<path d="M38 50c10-8 26-8 32 2 6-10 22-10 32-2-2 16-14 26-32 18-18 8-30-2-32-18z" fill="#8b6cff"/><ellipse cx="55" cy="54" rx="7" ry="5" fill="#1d2433"/><ellipse cx="85" cy="54" rx="7" ry="5" fill="#1d2433"/><path d="M100 46l18-14" stroke="#ffd166" stroke-width="4" stroke-linecap="round"/><path d="M30 92c-6-6 2-14 8-8 6-6 14 2 8 8l-8 8z" fill="#ff6b8b"/><path d="M110 98c-4-4 1-9 5-5 4-4 9 1 5 5l-5 5z" fill="#ff9ab3"/>',
  // março: amendoeira em flor
  '<path d="M70 100V60M70 74l-20-14M70 66l18-16" stroke="#3d4a5c" stroke-width="4" stroke-linecap="round"/><g fill="#ffc4d6"><circle cx="48" cy="56" r="9"/><circle cx="90" cy="48" r="10"/><circle cx="70" cy="44" r="8"/><circle cx="104" cy="66" r="7"/><circle cx="36" cy="72" r="6"/></g><g fill="#ff7fa8"><circle cx="48" cy="56" r="3"/><circle cx="90" cy="48" r="3"/><circle cx="70" cy="44" r="3"/></g>',
  // abril: cravo
  '<path d="M70 102V58" stroke="#2fa36b" stroke-width="4" stroke-linecap="round"/><path d="M70 80c-10-2-16-8-18-14 8 0 14 4 18 10" fill="#34c38f"/><path d="M52 50c2-12 10-16 18-10 8-6 16-2 18 10-6 8-30 8-36 0z" fill="#e63950"/><path d="M56 44l4-10 5 8 5-10 5 10 5-8 4 10" fill="#ff5a6e"/>',
  // maio: andorinhas
  '<g fill="#1d2433"><path d="M40 60c10-2 18 2 24 8-8-2-14 0-18 4l-4-6-12 2z"/><path d="M84 40c10-2 18 2 24 8-8-2-14 0-18 4l-4-6-12 2z"/></g><g fill="#ff6b8b"><circle cx="58" cy="64" r="2"/><circle cx="102" cy="44" r="2"/></g><path d="M20 98c20-8 40-8 60 0s40 8 60 0" stroke="#7cc6ff" stroke-width="3" fill="none"/>',
  // junho: manjerico e sardinha (Santo António)
  '<path d="M44 100h28l-4-22H48z" fill="#ff6b3d"/><circle cx="58" cy="66" r="16" fill="#34c38f"/><circle cx="50" cy="60" r="6" fill="#5be0a5"/><path d="M58 50v-8" stroke="#ff6b8b" stroke-width="3"/><circle cx="58" cy="40" r="4" fill="#ff6b8b"/><path d="M86 80c10-8 28-8 36 0-8 8-26 8-36 0z" fill="#9fb4c8"/><path d="M122 80l10-7v14z" fill="#9fb4c8"/><circle cx="94" cy="78" r="2" fill="#1d2433"/>',
  // julho: sol e mar
  '<circle cx="70" cy="52" r="18" fill="#ffd166"/><g stroke="#ffd166" stroke-width="3" stroke-linecap="round"><path d="M70 22v-8M70 82v8M40 52h-8M100 52h8M49 31l-6-6M91 73l6 6M91 31l6-6M49 73l-6 6"/></g><path d="M16 96c12-6 24-6 36 0s24 6 36 0 24-6 36 0" stroke="#3d8bff" stroke-width="4" fill="none" stroke-linecap="round"/>',
  // agosto: guarda-sol
  '<path d="M30 64c4-22 22-34 40-34s36 12 40 34z" fill="#ff6b8b"/><path d="M50 64c2-20 10-34 20-34M90 64c-2-20-10-34-20-34" stroke="#fff" stroke-width="3" fill="none"/><path d="M70 30v68" stroke="#1d2433" stroke-width="3"/><path d="M20 100h100" stroke="#ffd166" stroke-width="6" stroke-linecap="round"/>',
  // setembro: uvas (vindimas)
  '<path d="M70 34c0-8 6-12 12-12" stroke="#2fa36b" stroke-width="3" fill="none"/><path d="M76 30c10-6 22-2 24 8-10 2-18-2-24-8z" fill="#34c38f"/><g fill="#8b6cff"><circle cx="60" cy="48" r="8"/><circle cx="78" cy="48" r="8"/><circle cx="69" cy="62" r="8"/><circle cx="87" cy="62" r="8"/><circle cx="51" cy="62" r="8"/><circle cx="60" cy="76" r="8"/><circle cx="78" cy="76" r="8"/><circle cx="69" cy="90" r="8"/></g>',
  // outubro: folhas a cair
  '<path d="M44 40c14-4 24 6 20 20-14 4-24-6-20-20z" fill="#ff8a3d"/><path d="M88 58c12-2 20 8 16 20-12 2-20-8-16-20z" fill="#ffb84d"/><path d="M56 82c10-2 18 6 14 16-10 2-18-6-14-16z" fill="#ff5a5f"/><path d="M46 42l16 16M90 60l12 16M58 84l10 12" stroke="#fff" stroke-width="2"/>',
  // novembro: guarda-chuva e chuva
  '<path d="M34 62c2-20 18-32 36-32s34 12 36 32z" fill="#3d8bff"/><path d="M70 30v54c0 8-12 8-12 0" stroke="#1d2433" stroke-width="3" fill="none" stroke-linecap="round"/><g stroke="#7cc6ff" stroke-width="3" stroke-linecap="round"><path d="M30 76l-4 8M50 84l-4 8M98 80l-4 8M114 70l-4 8"/></g>',
  // dezembro: árvore e estrela
  '<path d="M70 22l6 12 13 2-9 9 2 13-12-6-12 6 2-13-9-9 13-2z" fill="#ffd166"/><path d="M70 50l26 30H44zM70 64l32 34H38z" fill="#2fa36b"/><g fill="#ff6b8b"><circle cx="60" cy="78" r="3"/><circle cx="82" cy="90" r="3"/><circle cx="72" cy="70" r="3"/></g><rect x="64" y="98" width="12" height="8" rx="2" fill="#ff6b3d"/>'
];
const artSvg = (m) => `<svg viewBox="0 0 140 112" class="cal-art" aria-hidden="true">${ART[m]}</svg>`;

export function renderCalendario(main) {
  let disposed = false;
  const todayK = keyOf(new Date());
  const st = { day: todayK, month: todayK.slice(0, 7), opts: { carnaval: true, lisboa: true } };
  let notes = {};
  let agenda = {};
  const hol = {};
  const holOf = (k) => { const y = Number(k.slice(0, 4)); if (!hol[y]) hol[y] = holidays(y, st.opts); return hol[y][k]; };

  main.innerHTML = `
    <div class="cal">
      <div class="page-head">
        <div><h1 class="title">Calendário</h1><div class="subtitle">Feriados de Portugal e de Lisboa, post-its nos dias e tudo o que tens marcado.</div></div>
        <div class="cal-head-actions">
          <label class="cal-opt"><input type="checkbox" id="cal-carnaval"> Carnaval</label>
          <label class="cal-opt"><input type="checkbox" id="cal-lisboa"> Santo António (Lisboa)</label>
          <button class="btn ghost" id="cal-today">Hoje</button>
        </div>
      </div>
      <div class="cal-grid">
        <section class="cal-pad-wrap" aria-label="Folha do dia">
          <div class="cal-rings" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
          <div class="cal-pad" id="cal-pad"></div>
          <div class="cal-pad-nav"><button class="icon-btn" data-step="-1" aria-label="Dia anterior">‹</button><span class="hint">Arranca a folha para passar ao dia seguinte</span><button class="icon-btn" data-step="1" aria-label="Dia seguinte">›</button></div>
        </section>
        <section class="card cal-month" id="cal-month"></section>
        <section class="card cal-day" id="cal-day"></section>
      </div>
    </div>`;
  const $ = (s) => main.querySelector(s);

  async function load() {
    const [settings, tasks, posts, fam, saude, diario] = await Promise.all(['settings', 'trabalho', 'instagram', 'familia', 'saude', 'diario'].map((s) => db.all(s).catch(() => [])));
    const sget = (k) => (settings.find(([kk]) => kk === k) || [])[1];
    st.opts = { carnaval: sget('cal-carnaval') !== false, lisboa: sget('cal-lisboa') !== false };
    for (const y of Object.keys(hol)) delete hol[y];
    notes = {};
    settings.forEach(([k, v]) => { if (String(k).startsWith('cal:') && Array.isArray(v) && v.length) notes[k.slice(4)] = v; });
    agenda = {};
    const add = (k, item) => { if (k) (agenda[k] = agenda[k] || []).push(item); };
    tasks.forEach(([, t]) => { if (t && t.status !== 'done') add(t.due || t.plan, { kind: 'tarefa', t: t.title, sub: t.due ? 'Prazo' : 'Planeada', href: '#/trabalho', pr: t.priority }); });
    posts.forEach(([k, p]) => { if (!String(k).includes(':') && p && p.date) add(p.date, { kind: 'post', t: p.kind + ' às ' + p.time, sub: p.status, href: '#/instagram' }); });
    const years = [Number(st.month.slice(0, 4)) - 1, Number(st.month.slice(0, 4)), Number(st.month.slice(0, 4)) + 1];
    fam.forEach(([, c]) => { if (c && c.bDay && c.bMonth) years.forEach((y) => add(`${y}-${pad(c.bMonth)}-${pad(c.bDay)}`, { kind: 'anos', t: 'Aniversário: ' + c.name, sub: c.bYear ? (y - c.bYear) + ' anos' : '', href: '#/familia' })); });
    saude.forEach(([k, c]) => { if (String(k).startsWith('consulta:') && c && !c.done) add(c.date, { kind: 'consulta', t: 'Consulta às ' + c.time, sub: 'Saúde', href: '#/saude' }); });
    st.diario = new Set(diario.map(([k]) => k));
    if (!disposed) paint();
  }

  function paintPad(tear) {
    const d = fromKey(st.day);
    const h = holOf(st.day);
    const html = `<div class="cal-sheet${h ? ' hol' : ''}${d.getDay() === 0 ? ' sun' : ''}">
      <div class="cal-sheet-top"><span>${cap(MESES[d.getMonth()])}</span><span>${d.getFullYear()}</span></div>
      ${artSvg(d.getMonth())}
      <div class="cal-sheet-num">${d.getDate()}</div>
      <div class="cal-sheet-wd">${cap(DIAS[d.getDay()])}</div>
      ${h ? `<div class="cal-sheet-hol">${esc(h.name)}${h.kind !== 'nacional' ? ` <small>${h.kind === 'facultativo' ? 'facultativo' : 'feriado de Lisboa'}</small>` : ''}</div>` : `<div class="cal-sheet-hol empty">${st.day === todayK ? 'Hoje' : ''}</div>`}
      <div class="cal-sheet-foot">Semana ${weekNo(d)} · dia ${dayOfYear(d)} de ${isLeap(d.getFullYear()) ? 366 : 365}</div>
    </div>`;
    const padEl = $('#cal-pad');
    if (tear && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const old = padEl.firstElementChild;
      if (old) { old.classList.add(tear > 0 ? 'tear' : 'back'); old.style.zIndex = 2; }
      padEl.insertAdjacentHTML('afterbegin', html);
      setTimeout(() => { if (old && old.parentNode) old.remove(); }, 650);
    } else padEl.innerHTML = html;
  }
  const isLeap = (y) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
  const dayOfYear = (d) => Math.round((d - new Date(d.getFullYear(), 0, 1)) / 864e5) + 1;
  function weekNo(d) { const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())); const n = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - n); const y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1)); return Math.ceil(((t - y0) / 864e5 + 1) / 7); }

  function paintMonth() {
    const [y, m] = st.month.split('-').map(Number);
    const first = new Date(y, m - 1, 1);
    const lead = (first.getDay() + 6) % 7;
    const days = new Date(y, m, 0).getDate();
    let cells = '';
    for (let i = 0; i < lead; i++) cells += '<span class="cal-cell blank"></span>';
    const monthHols = [];
    for (let d = 1; d <= days; d++) {
      const k = st.month + '-' + pad(d);
      const h = holOf(k);
      if (h) monthHols.push([k, h]);
      const ag = agenda[k] || [];
      const n = notes[k] || [];
      const wd = new Date(y, m - 1, d).getDay();
      cells += `<button class="cal-cell${k === todayK ? ' today' : ''}${k === st.day ? ' sel' : ''}${h ? ' hol ' + h.kind : ''}${wd === 0 || wd === 6 ? ' we' : ''}" data-day="${k}" aria-label="${d} de ${MESES[m - 1]}${h ? ', ' + h.name : ''}${n.length ? ', ' + n.length + ' post-its' : ''}${ag.length ? ', ' + ag.length + ' marcações' : ''}">
        <span class="cal-n">${d}</span>
        ${n.length ? `<span class="cal-postit" style="--c:${n[0].color}" aria-hidden="true"></span>` : ''}
        <span class="cal-dots" aria-hidden="true">${ag.slice(0, 4).map((a) => `<i class="k-${a.kind}"></i>`).join('')}${st.diario && st.diario.has(k) ? '<i class="k-diario"></i>' : ''}</span>
      </button>`;
    }
    $('#cal-month').innerHTML = `
      <div class="cal-bar"><button class="icon-btn" data-mnav="-1" aria-label="Mês anterior">‹</button><h2 class="card-title">${cap(MESES[m - 1])} ${y}</h2><button class="icon-btn" data-mnav="1" aria-label="Mês seguinte">›</button></div>
      <div class="cal-wk"><span>Seg</span><span>Ter</span><span>Qua</span><span>Qui</span><span>Sex</span><span>Sáb</span><span>Dom</span></div>
      <div class="cal-days">${cells}</div>
      <div class="cal-legend"><span><i class="lg-hol"></i>Feriado</span><span><i class="k-tarefa"></i>Tarefa</span><span><i class="k-post"></i>Instagram</span><span><i class="k-anos"></i>Aniversário</span><span><i class="k-consulta"></i>Consulta</span><span><i class="k-diario"></i>Diário</span></div>
      ${monthHols.length ? `<ul class="cal-hols">${monthHols.map(([k, h]) => `<li><button data-day="${k}"><b>${Number(k.slice(8))}</b><span>${esc(h.name)}</span>${h.kind !== 'nacional' ? `<em>${h.kind === 'facultativo' ? 'facultativo' : 'Lisboa'}</em>` : ''}</button></li>`).join('')}</ul>` : '<p class="hint">Sem feriados este mês.</p>'}`;
  }

  function paintDay() {
    const d = fromKey(st.day);
    const ag = agenda[st.day] || [];
    const n = notes[st.day] || [];
    const focusId = document.activeElement && document.activeElement.dataset && document.activeElement.dataset.note;
    $('#cal-day').innerHTML = `
      <div class="cal-bar"><h2 class="card-title">${cap(DIAS[d.getDay()])}, ${d.getDate()} de ${MESES[d.getMonth()]}</h2></div>
      <span class="eyebrow">Marcado</span>
      ${ag.length || (st.diario && st.diario.has(st.day)) ? `<ul class="cal-agenda">${ag.map((a) => `<li><a href="${a.href}"><i class="k-${a.kind}"></i><span><b>${esc(a.t)}</b>${a.sub ? `<small>${esc(a.sub)}</small>` : ''}</span></a></li>`).join('')}${st.diario && st.diario.has(st.day) ? '<li><a href="#/diario"><i class="k-diario"></i><span><b>Escreveste no Diário</b></span></a></li>' : ''}</ul>` : '<p class="hint">Nada marcado para este dia.</p>'}
      <div class="cal-notes-head"><span class="eyebrow">Post-its</span><button class="btn ghost small" id="cal-note-new">Novo post-it</button></div>
      <div class="cal-notes">${n.map((x, i) => `<div class="cal-note" style="--c:${x.color};--rot:${(i % 3 - 1) * 1.6}deg"><textarea data-note="${x.id}" rows="3" maxlength="240" aria-label="Post-it" placeholder="Escreve aqui…">${esc(x.text)}</textarea><div class="cal-note-tools">${NOTE_COLORS.map((c) => `<button class="cal-sw${c === x.color ? ' on' : ''}" style="--c:${c}" data-color="${c}" data-for="${x.id}" aria-label="Mudar cor"></button>`).join('')}<button class="icon-btn sm" data-delnote="${x.id}" aria-label="Apagar post-it">✕</button></div></div>`).join('') || '<p class="hint">Cola aqui lembretes para este dia.</p>'}</div>`;
    if (focusId) { const el = main.querySelector(`[data-note="${focusId}"]`); if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); } }
  }

  function paint(tear) {
    $('#cal-carnaval').checked = st.opts.carnaval;
    $('#cal-lisboa').checked = st.opts.lisboa;
    paintPad(tear); paintMonth(); paintDay();
  }

  const saveNotes = async (k) => { const list = (notes[k] || []).filter((x) => x.text.trim()); if (list.length) await db.set('settings', 'cal:' + k, list.map(({ fresh, ...x }) => x)); else await db.del('settings', 'cal:' + k); };
  const timers = new Map();
  const onInput = (e) => {
    const id = e.target.dataset && e.target.dataset.note;
    if (!id) return;
    const x = (notes[st.day] || []).find((n) => n.id === id);
    if (!x) return;
    x.text = e.target.value;
    const k = st.day;
    clearTimeout(timers.get(id)); timers.set(id, setTimeout(() => { timers.delete(id); saveNotes(k); }, 500));
  };
  const flush = () => { if (timers.size) { timers.forEach((t) => clearTimeout(t)); timers.clear(); saveNotes(st.day); } };

  const go = (k, tear) => { flush(); const dir = tear ?? (k > st.day ? 1 : -1); st.day = k; st.month = k.slice(0, 7); paint(dir); };
  const onClick = async (e) => {
    const b = e.target.closest('button');
    if (!b || !main.contains(b)) {
      // tocar na folha também a arranca
      if (e.target.closest('.cal-sheet')) go(keyOf(addDays(fromKey(st.day), 1)), 1);
      return;
    }
    if (b.dataset.step) { go(keyOf(addDays(fromKey(st.day), Number(b.dataset.step))), Number(b.dataset.step)); return; }
    if (b.dataset.day) { if (b.dataset.day !== st.day) go(b.dataset.day); return; }
    if (b.dataset.mnav) { const [y, m] = st.month.split('-').map(Number); st.month = keyOf(new Date(y, m - 1 + Number(b.dataset.mnav), 1)).slice(0, 7); paintMonth(); return; }
    if (b.id === 'cal-today') { go(todayK); return; }
    if (b.id === 'cal-note-new') {
      const list = notes[st.day] = notes[st.day] || [];
      const id = crypto.randomUUID ? crypto.randomUUID() : String(Date.now());
      list.push({ id, text: '', color: NOTE_COLORS[list.length % NOTE_COLORS.length], fresh: true });
      paintDay(); paintMonth();
      const el = main.querySelector(`[data-note="${id}"]`); if (el) el.focus();
      return;
    }
    if (b.dataset.color) { const x = (notes[st.day] || []).find((n) => n.id === b.dataset.for); if (x) { x.color = b.dataset.color; await saveNotes(st.day); paintDay(); paintMonth(); } return; }
    if (b.dataset.delnote) { notes[st.day] = (notes[st.day] || []).filter((n) => n.id !== b.dataset.delnote); await saveNotes(st.day); paintDay(); paintMonth(); }
  };
  const onChange = async (e) => {
    if (e.target.id === 'cal-carnaval' || e.target.id === 'cal-lisboa') {
      await db.set('settings', e.target.id, e.target.checked);
      load();
    }
  };
  const onKey = (e) => {
    if (e.target.closest && e.target.closest('textarea, input')) return;
    if (e.key === 'ArrowRight') go(keyOf(addDays(fromKey(st.day), 1)), 1);
    else if (e.key === 'ArrowLeft') go(keyOf(addDays(fromKey(st.day), -1)), -1);
  };
  // arrastar a folha para o lado também a arranca (telemóvel)
  let sx = null;
  const onTs = (e) => { if (e.target.closest('.cal-sheet')) sx = e.touches[0].clientX; };
  const onTe = (e) => { if (sx == null) return; const dx = e.changedTouches[0].clientX - sx; sx = null; if (Math.abs(dx) > 50) { e.preventDefault(); go(keyOf(addDays(fromKey(st.day), dx < 0 ? 1 : -1)), dx < 0 ? 1 : -1); } };
  main.addEventListener('click', onClick);
  main.addEventListener('input', onInput);
  main.addEventListener('change', onChange);
  main.addEventListener('touchstart', onTs, { passive: true });
  main.addEventListener('touchend', onTe);
  document.addEventListener('keydown', onKey);
  const onHide = () => { if (document.hidden) flush(); };
  document.addEventListener('visibilitychange', onHide);
  load();
  return () => {
    disposed = true; flush();
    main.removeEventListener('click', onClick); main.removeEventListener('input', onInput); main.removeEventListener('change', onChange);
    main.removeEventListener('touchstart', onTs); main.removeEventListener('touchend', onTe);
    document.removeEventListener('keydown', onKey); document.removeEventListener('visibilitychange', onHide);
  };
}
