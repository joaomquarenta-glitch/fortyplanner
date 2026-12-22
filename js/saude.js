import { comAnular } from './anular.js';
import { db } from './db.js';
import { montaValores } from './saude-valores.js';
import { showLock as lockScreen, isUnlocked, lockNow, LOCK_SVG } from './lock.js';

// Saúde: relatórios (exames, análises, operações…), consultas, medicação e registo das tomas.
// Tudo fica neste aparelho (IndexedDB). Os PDF e as fotos são guardados como ficheiros, sem perder qualidade.
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const DIAS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const TIPOS_DOC = ['Exame', 'Análises', 'Operação', 'Relatório médico', 'Receita', 'Vacina', 'Outro'];
const AVISO_CONSULTA = [['1', 'Na véspera e 2 horas antes'], ['0', '2 horas antes'], ['7', 'Uma semana antes e na véspera'], ['off', 'Sem aviso']];
const PLURAL = { Exame: ['exame', 'exames'], 'Análises': ['análise', 'análises'], 'Operação': ['operação', 'operações'], 'Relatório médico': ['relatório', 'relatórios'], Receita: ['receita', 'receitas'], Vacina: ['vacina', 'vacinas'], Outro: ['outro', 'outros'] };
const MAX_FILE = 60 * 1024 * 1024;

const pad = (n) => String(n).padStart(2, '0');
const keyOf = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const fromKey = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const todayKey = () => keyOf(new Date());
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2));
const nice = (k) => { if (!k) return ''; const d = fromKey(k); return d.getDate() + ' de ' + MESES[d.getMonth()] + ' de ' + d.getFullYear(); };
const short = (k) => { const d = fromKey(k); return DIAS[d.getDay()] + ', ' + d.getDate() + ' ' + MESES[d.getMonth()].slice(0, 3); };
const daysUntil = (k) => Math.round((fromKey(k) - fromKey(todayKey())) / 86400000);
const whenLabel = (k) => { const n = daysUntil(k); return n === 0 ? 'hoje' : n === 1 ? 'amanhã' : n < 0 ? 'há ' + (-n) + ' dias' : 'daqui a ' + n + ' dias'; };
const size = (b) => b > 1048576 ? (b / 1048576).toFixed(1).replace('.', ',') + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB';

const ICON = {
  doc: 'M7 3h7l5 5v13H7z M14 3v5h5 M10 13h6 M10 17h6',
  cal: 'M4 6h16v14H4z M4 10h16 M8 3v4 M16 3v4',
  pill: 'M10.5 20.5a5 5 0 0 1-7-7l6-6a5 5 0 0 1 7 7z M8.5 8.5l7 7',
  plus: 'M12 5v14 M5 12h14',
  heart: 'M12 20s-7-4.4-7-9.6A4 4 0 0 1 12 8a4 4 0 0 1 7 2.4c0 5.2-7 9.6-7 9.6z M6 12h3l1.5-2 2 4 1.5-2h3'
};
const svg = (d) => `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"></path></svg>`;

async function loadAll(rows) {
  rows = rows || await db.all('saude');
  const out = { docs: [], consultas: [], meds: [], valores: [], tomas: {} };
  rows.forEach(([k, v]) => {
    if (k.startsWith('toma:')) out.tomas[k] = v;
    else if (v.type === 'doc') out.docs.push(v);
    else if (v.type === 'consulta') out.consultas.push(v);
    else if (v.type === 'med') out.meds.push(v);
    else if (v.type === 'valor') out.valores.push(v);
  });
  out.docs.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  out.consultas.sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  out.meds.sort((a, b) => (a.name || '').localeCompare(b.name || '', 'pt'));
  return out;
}

const medActive = (m, k = todayKey()) => m.active !== false && (!m.start || m.start <= k) && (!m.end || m.end >= k);
const tomaKey = (k, m, t) => 'toma:' + k + ':' + m.id + ':' + t;

// Ficheiro de calendário com alarmes, para o telemóvel avisar mesmo com a app fechada.
function icsText(events) {
  const txt = (s) => String(s || '').replace(/[\\;,]/g, (m) => '\\' + m).replace(/\n/g, '\\n');
  const stamp = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//FortyPlanner//Saude//PT', 'CALSCALE:GREGORIAN'];
  events.forEach((e) => {
    lines.push('BEGIN:VEVENT', 'UID:' + e.uid + '@fortyplanner', 'DTSTAMP:' + stamp, 'DTSTART:' + e.start, 'DTEND:' + e.end);
    if (e.rrule) lines.push('RRULE:' + e.rrule);
    lines.push('SUMMARY:' + txt(e.title));
    if (e.place) lines.push('LOCATION:' + txt(e.place));
    if (e.desc) lines.push('DESCRIPTION:' + txt(e.desc));
    e.alarms.forEach((a) => lines.push('BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + txt(e.title), 'TRIGGER:' + a, 'END:VALARM'));
    lines.push('END:VEVENT');
  });
  lines.push('END:VCALENDAR');
  return lines.join('\r\n') + '\r\n';
}
const icsLocal = (k, t) => k.replace(/-/g, '') + 'T' + t.replace(':', '') + '00';
function addMinutes(k, t, mins) {
  const [h, m] = t.split(':').map(Number);
  const d = fromKey(k); d.setHours(h, m + mins);
  return [keyOf(d), pad(d.getHours()) + ':' + pad(d.getMinutes())];
}
function download(name, text) {
  const blob = new Blob([text], { type: 'text/calendar;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
const slug = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w]+/g, '-').replace(/^-|-$/g, '').toLowerCase() || 'saude';

function consultaIcs(c) {
  const [ek, et] = addMinutes(c.date, c.time, 60);
  const alarms = c.notify === 'off' ? [] : c.notify === '7' ? ['-P7D', '-P1D'] : c.notify === '0' ? ['-PT2H'] : ['-P1D', '-PT2H'];
  return icsText([{ uid: 'fp-c-' + c.id, start: icsLocal(c.date, c.time), end: icsLocal(ek, et), title: 'Consulta: ' + (c.specialty || 'médico'), place: c.place, desc: [c.doctor, c.notes].filter(Boolean).join('\n'), alarms }]);
}
function medIcs(m) {
  const from = m.start && m.start > todayKey() ? m.start : todayKey();
  return icsText((m.times || []).map((t) => {
    const [ek, et] = addMinutes(from, t, 10);
    return { uid: 'fp-m-' + m.id + '-' + t.replace(':', ''), start: icsLocal(from, t), end: icsLocal(ek, et), rrule: 'FREQ=DAILY' + (m.end ? ';UNTIL=' + m.end.replace(/-/g, '') + 'T235959' : ''), title: 'Tomar ' + m.name + (m.dose ? ' (' + m.dose + ')' : ''), desc: m.notes, alarms: ['PT0M'] };
  }));
}

// Avisos quando a app é aberta: consultas próximas e tomas em atraso. O texto não mostra pormenores de saúde no ecrã bloqueado.
export async function saudeAlerts() {
  const data = await loadAll(await db.resumos('saude')); // funciona com a Saúde trancada: só datas e horas
  const today = todayKey();
  const now = new Date(); const hm = pad(now.getHours()) + ':' + pad(now.getMinutes());
  const consultas = data.consultas.filter((c) => !c.done && c.notify !== 'off' && c.date >= today && daysUntil(c.date) <= (c.notify === '7' ? 7 : 1));
  const late = [];
  data.meds.filter((m) => medActive(m)).forEach((m) => (m.times || []).forEach((t) => { if (t <= hm && !data.tomas[tomaKey(today, m, t)]) late.push({ m, t }); }));
  return { consultas, late };
}

export async function notifySaude() {
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  let a;
  try { a = await saudeAlerts(); } catch (e) { return; }
  const today = todayKey();
  const reg = await navigator.serviceWorker?.getRegistration();
  const show = async (key, title, body) => {
    if (await db.get('settings', key)) return;
    try {
      const opts = { body, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', tag: key, data: { url: './#/saude' } };
      if (reg) await reg.showNotification(title, opts); else new Notification(title, opts);
      await db.set('settings', key, true);
    } catch (e) { /* sem notificações */ }
  };
  for (const c of a.consultas) await show('saude-aviso:c:' + c.id + ':' + today, 'Consulta ' + whenLabel(c.date), 'Às ' + c.time + '. Abre a Saúde para veres os pormenores.');
  if (a.late.length) await show('saude-aviso:m:' + today + ':' + a.late.map((x) => x.t).join(','), 'Medicação por tomar', a.late.length === 1 ? 'Tens 1 toma por marcar.' : 'Tens ' + a.late.length + ' tomas por marcar.');
}

export function renderSaude(main) {
  let disposed = false;
  const offs = [];
  const on = (el, ev, fn, opt) => { el.addEventListener(ev, fn, opt); offs.push(() => el.removeEventListener(ev, fn, opt)); };
  const teardown = () => { offs.splice(0).forEach((f) => f()); };
  let urls = [];
  const freeUrls = () => { urls.forEach((u) => URL.revokeObjectURL(u)); urls = []; };

  const showLock = () => lockScreen(main, on, () => disposed, 'Saúde', () => { teardown(); showApp(); });

  function showApp() {
    let data = { docs: [], consultas: [], meds: [], valores: [], tomas: {} };
    const st = { tab: 'resumo', filter: 'Todos', q: '', day: todayKey() };
    let editing = null;
    let pendingFiles = [];

    main.innerHTML = `
      <div class="sd">
        <div class="page-head">
          <div><div class="eyebrow">O meu historial</div><h1 class="title">Saúde</h1><div class="subtitle">Relatórios, consultas e medicação, num só sítio e só neste aparelho.</div></div>
          <div class="sd-head-actions">
            <div class="seg" role="tablist" aria-label="Secções da Saúde">
              <button role="tab" data-tab="resumo">Resumo</button><button role="tab" data-tab="docs">Relatórios</button><button role="tab" data-tab="valores">Análises</button><button role="tab" data-tab="consultas">Consultas</button><button role="tab" data-tab="meds">Medicação</button>
            </div>
            <button class="icon-btn" id="sd-lock" aria-label="Trancar a Saúde">${LOCK_SVG}</button>
          </div>
        </div>
        <div id="sd-body"></div>
      </div>
      <div class="toast" id="sd-toast" role="status" aria-live="polite"></div>
      <dialog class="ig-dialog card sd-dialog" id="sd-dialog" aria-labelledby="sd-dlg-title"><form method="dialog" id="sd-form"></form></dialog>`;

    const $ = (s) => main.querySelector(s);
    const dlg = $('#sd-dialog');
    const form = $('#sd-form');
    const toast = (msg) => { const t = $('#sd-toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 2800); };

    async function load() { try { data = await loadAll(); } catch (e) { if (e.trancado) return; throw e; } if (!disposed) paint(); }

    // ---------- Pedaços ----------
    const docRow = (d) => `<button class="sd-doc" data-doc="${d.id}">
        <span class="sd-doc-ic k-${slug(d.kind)}">${svg(ICON.doc)}</span>
        <span class="sd-doc-text"><b>${esc(d.title)}</b><span>${esc(d.kind)} · ${d.date ? nice(d.date) : 'sem data'}${d.place ? ' · ' + esc(d.place) : ''}</span></span>
        <span class="sd-doc-files">${(d.files || []).length ? (d.files.length === 1 ? '1 ficheiro' : d.files.length + ' ficheiros') : ''}</span>
      </button>`;
    const consultaRow = (c) => { const d = fromKey(c.date); return `<button class="sd-cons${c.date < todayKey() || c.done ? ' past' : ''}" data-cons="${c.id}">
        <span class="sd-date"><b>${d.getDate()}</b><span>${MESES[d.getMonth()].slice(0, 3)}</span></span>
        <span class="sd-cons-text"><b>${esc(c.specialty || 'Consulta')}</b><span>${c.time}${c.doctor ? ' · ' + esc(c.doctor) : ''}${c.place ? ' · ' + esc(c.place) : ''}</span></span>
        <span class="sd-when">${c.done ? 'feita' : whenLabel(c.date)}</span>
      </button>`; };

    function todayDoses(k = todayKey()) {
      const out = [];
      data.meds.filter((m) => medActive(m, k)).forEach((m) => (m.times || []).forEach((t) => out.push({ m, t, done: !!data.tomas[tomaKey(k, m, t)] })));
      return out.sort((a, b) => a.t.localeCompare(b.t));
    }
    const doseList = (k) => {
      const list = todayDoses(k);
      const now = new Date(); const hm = pad(now.getHours()) + ':' + pad(now.getMinutes());
      return list.length ? list.map(({ m, t, done }) => `<label class="sd-dose${done ? ' done' : ''}${!done && k === todayKey() && t <= hm ? ' late' : ''}">
          <input type="checkbox" data-toma="${m.id}|${t}" ${done ? 'checked' : ''}>
          <span class="sd-dose-t">${t}</span><span class="sd-dose-n"><b>${esc(m.name)}</b>${m.dose ? `<span>${esc(m.dose)}</span>` : ''}</span>
          <span class="sd-dose-s">${done ? 'tomado' : (k === todayKey() && t <= hm ? 'por tomar' : '')}</span>
        </label>`).join('') : '<p class="empty small">Sem medicação para este dia.</p>';
    };

    function paintResumo() {
      const today = todayKey();
      const next = data.consultas.find((c) => !c.done && c.date >= today);
      const doses = todayDoses();
      const done = doses.filter((d) => d.done).length;
      const pct = doses.length ? Math.round(done / doses.length * 100) : 0;
      const ring = `<svg viewBox="0 0 44 44" class="sd-ring" aria-hidden="true"><circle cx="22" cy="22" r="18" class="bg"></circle><circle cx="22" cy="22" r="18" class="fg" stroke-dasharray="${(pct / 100 * 113.1).toFixed(1)} 113.1"></circle></svg>`;
      const byKind = TIPOS_DOC.map((k) => [k, data.docs.filter((d) => d.kind === k).length]).filter(([, n]) => n);
      return `
        <div class="sd-kpis">
          <section class="card sd-kpi sd-invert">
            <div class="sd-kpi-k">${svg(ICON.cal)}Próxima consulta</div>
            ${next ? `<div class="sd-kpi-v">${esc(next.specialty || 'Consulta')}</div><div class="sd-kpi-s">${short(next.date)} às ${next.time} · ${whenLabel(next.date)}</div>
            <button class="btn small sd-on-invert" data-cons="${next.id}">Ver consulta</button>` : `<div class="sd-kpi-v">Nenhuma marcada</div><button class="btn small sd-on-invert" data-new="consulta">Marcar consulta</button>`}
          </section>
          <section class="card sd-kpi">
            <div class="sd-kpi-k">${svg(ICON.pill)}Medicação de hoje</div>
            <div class="sd-kpi-row">${ring}<div><div class="sd-kpi-v">${done} de ${doses.length}</div><div class="sd-kpi-s">${doses.length ? (done === doses.length ? 'Tudo tomado' : (doses.length - done) + ' por tomar') : 'Sem tomas hoje'}</div></div></div>
          </section>
          <section class="card sd-kpi">
            <div class="sd-kpi-k">${svg(ICON.doc)}Relatórios guardados</div>
            <div class="sd-kpi-v">${data.docs.length}</div>
            <div class="sd-kpi-s">${byKind.length ? byKind.map(([k, n]) => n + ' ' + PLURAL[k][n === 1 ? 0 : 1]).join(' · ') : 'Ainda sem relatórios'}</div>
          </section>
        </div>
        <div class="sd-grid">
          <section class="card sd-panel">
            <div class="sd-panel-head"><h2 class="card-title">Tomas de hoje</h2><button class="btn ghost small" data-new="med">Juntar medicamento</button></div>
            <div class="sd-doses">${doseList(today)}</div>
          </section>
          <section class="card sd-panel">
            <div class="sd-panel-head"><h2 class="card-title">Próximas consultas</h2><button class="btn ghost small" data-new="consulta">Nova consulta</button></div>
            <div class="sd-list">${data.consultas.filter((c) => !c.done && c.date >= today).slice(0, 4).map(consultaRow).join('') || '<p class="empty small">Sem consultas marcadas.</p>'}</div>
          </section>
          <section class="card sd-panel sd-wide">
            <div class="sd-panel-head"><h2 class="card-title">Últimos relatórios</h2><button class="btn ghost small" data-new="doc">Juntar relatório</button></div>
            <div class="sd-list">${data.docs.slice(0, 5).map(docRow).join('') || '<p class="empty small">Junta aqui os relatórios de exames, análises e operações, em PDF ou fotografia.</p>'}</div>
          </section>
        </div>`;
    }

    function paintDocs() {
      const q = st.q.trim().toLowerCase();
      const list = data.docs.filter((d) => (st.filter === 'Todos' || d.kind === st.filter) && (!q || [d.title, d.kind, d.place, d.doctor, d.notes].join(' ').toLowerCase().includes(q)));
      const years = new Map(); // Map mantém a ordem (do mais recente para o mais antigo)
      list.forEach((d) => { const y = d.date ? d.date.slice(0, 4) : 'Sem data'; if (!years.has(y)) years.set(y, []); years.get(y).push(d); });
      return `
        <section class="card sd-panel">
          <div class="sd-panel-head sd-docs-head">
            <div class="sd-chips">${['Todos', ...TIPOS_DOC].map((k) => `<button class="chip${st.filter === k ? ' on' : ''}" data-filter="${k}">${k}</button>`).join('')}</div>
            <span class="spacer"></span>
            <input type="search" id="sd-q" placeholder="Procurar…" value="${esc(st.q)}" aria-label="Procurar nos relatórios">
            <button class="btn small" data-new="doc">${svg(ICON.plus)}Juntar relatório</button>
          </div>
          ${years.size ? [...years].map(([y, ds]) => `<div class="sd-year"><h3>${y}</h3><div class="sd-list">${ds.map(docRow).join('')}</div></div>`).join('') : '<p class="empty">Nada encontrado. Junta exames, análises, relatórios de operações ou receitas, em PDF ou fotografia.</p>'}
        </section>`;
    }

    function paintConsultas() {
      const today = todayKey();
      const up = data.consultas.filter((c) => !c.done && c.date >= today);
      const past = data.consultas.filter((c) => c.done || c.date < today).reverse();
      return `
        <div class="sd-grid">
          <section class="card sd-panel">
            <div class="sd-panel-head"><h2 class="card-title">Próximas consultas</h2><button class="btn small" data-new="consulta">${svg(ICON.plus)}Nova consulta</button></div>
            <div class="sd-list">${up.map(consultaRow).join('') || '<p class="empty small">Sem consultas marcadas.</p>'}</div>
          </section>
          <section class="card sd-panel">
            <div class="sd-panel-head"><h2 class="card-title">Consultas passadas</h2></div>
            <div class="sd-list">${past.map(consultaRow).join('') || '<p class="empty small">As consultas já feitas ficam aqui, para o teu historial.</p>'}</div>
          </section>
        </div>`;
    }

    function paintMeds() {
      const k = st.day;
      const act = data.meds.filter((m) => medActive(m));
      const old = data.meds.filter((m) => !medActive(m));
      const medRow = (m) => `<button class="sd-med" data-med="${m.id}">
          <span class="sd-doc-ic">${svg(ICON.pill)}</span>
          <span class="sd-doc-text"><b>${esc(m.name)}${m.dose ? ' · ' + esc(m.dose) : ''}</b><span>${(m.times || []).join(', ') || 'sem horário'}${m.reason ? ' · ' + esc(m.reason) : ''}${m.end ? ' · até ' + nice(m.end) : ''}</span></span>
        </button>`;
      return `
        <div class="sd-grid">
          <section class="card sd-panel">
            <div class="sd-panel-head">
              <button class="icon-btn sm" data-dnav="-1" aria-label="Dia anterior">‹</button>
              <h2 class="card-title">Tomas · ${k === todayKey() ? 'hoje' : short(k)}</h2>
              <button class="icon-btn sm" data-dnav="1" aria-label="Dia seguinte">›</button>
              <span class="spacer"></span>
              ${k !== todayKey() ? '<button class="btn ghost small" data-dnav="0">Hoje</button>' : ''}
            </div>
            <div class="sd-doses">${doseList(k)}</div>
          </section>
          <section class="card sd-panel">
            <div class="sd-panel-head"><h2 class="card-title">Medicação que faço</h2><button class="btn small" data-new="med">${svg(ICON.plus)}Juntar</button></div>
            <div class="sd-list">${act.map(medRow).join('') || '<p class="empty small">Junta os medicamentos que tomas, com a dose e as horas.</p>'}</div>
            ${old.length ? `<h3 class="sd-sub">Já não tomo</h3><div class="sd-list">${old.map(medRow).join('')}</div>` : ''}
          </section>
        </div>`;
    }

    function paint() {
      main.querySelectorAll('[data-tab]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === st.tab)));
      freeUrls();
      const body = $('#sd-body');
      if (st.tab === 'valores') { montaValores(body, data.valores, { onChange: () => { if (!disposed) load(); } }); return; }
      body.innerHTML = st.tab === 'docs' ? paintDocs() : st.tab === 'consultas' ? paintConsultas() : st.tab === 'meds' ? paintMeds() : paintResumo();
      const q = $('#sd-q');
      if (q) q.addEventListener('input', () => { st.q = q.value; const pos = q.selectionStart; paint(); const n = $('#sd-q'); n.focus(); n.setSelectionRange(pos, pos); });
    }

    // ---------- Editor ----------
    const actions = (canDelete, extra = '') => `<div class="ig-dlg-actions">
        ${canDelete ? '<button type="button" class="btn danger" id="sd-del">Apagar</button>' : ''}${extra}
        <span class="spacer"></span>
        <button type="button" class="btn ghost" id="sd-cancel">Cancelar</button>
        <button type="submit" class="btn">Guardar</button>
      </div>`;

    function filesBox() {
      return pendingFiles.length ? pendingFiles.map((f, i) => {
        const isImg = f.mime.startsWith('image/');
        let thumb = '';
        if (isImg) { const u = URL.createObjectURL(f.blob); urls.push(u); thumb = `<span class="sd-file-thumb" style="background-image:url('${u}')"></span>`; } else thumb = `<span class="sd-file-thumb pdf">${f.mime === 'application/pdf' ? 'PDF' : 'DOC'}</span>`;
        return `<div class="sd-file">${thumb}<span class="sd-file-n"><b>${esc(f.name)}</b><span>${size(f.size)}</span></span>
          <button type="button" class="btn ghost small" data-open-file="${i}">Abrir</button>
          <button type="button" class="icon-btn sm" data-rm-file="${i}" aria-label="Tirar ${esc(f.name)}">✕</button></div>`;
      }).join('') : '<p class="empty small">Sem ficheiros. Podes juntar PDF e fotografias (até 60 MB cada).</p>';
    }

    function openEditor(type, item) {
      editing = { type, item: item || null };
      const v = item || {};
      if (type === 'doc') {
        pendingFiles = (v.files || []).slice();
        form.innerHTML = `
          <h2 id="sd-dlg-title">${item ? 'Relatório' : 'Juntar relatório'}</h2>
          <div class="row2">
            <label>Tipo<select name="kind">${TIPOS_DOC.map((k) => `<option${v.kind === k ? ' selected' : ''}>${k}</option>`).join('')}</select></label>
            <label>Data<input type="date" name="date" value="${v.date || todayKey()}"></label>
          </div>
          <label>Título<input name="title" required value="${esc(v.title)}" placeholder="Ex.: Ressonância ao joelho"></label>
          <div class="row2">
            <label>Hospital ou clínica<input name="place" value="${esc(v.place)}"></label>
            <label>Médico<input name="doctor" value="${esc(v.doctor)}"></label>
          </div>
          <label>Notas<textarea name="notes" rows="3" placeholder="Resultado, o que o médico disse, próximos passos…">${esc(v.notes)}</textarea></label>
          <div class="sd-files-head"><b>Ficheiros</b><label class="btn ghost small sd-pick">Juntar PDF ou foto<input type="file" id="sd-file" accept="application/pdf,image/*" multiple class="visually-hidden"></label></div>
          <div class="sd-files" id="sd-files">${filesBox()}</div>
          ${actions(!!item)}`;
      } else if (type === 'consulta') {
        form.innerHTML = `
          <h2 id="sd-dlg-title">${item ? 'Consulta' : 'Nova consulta'}</h2>
          <div class="row2">
            <label>Dia<input type="date" name="date" required value="${v.date || todayKey()}"></label>
            <label>Hora<input type="time" name="time" required value="${v.time || '10:00'}"></label>
          </div>
          <label>Especialidade<input name="specialty" required value="${esc(v.specialty)}" placeholder="Ex.: Cardiologia, Médico de família"></label>
          <div class="row2">
            <label>Médico<input name="doctor" value="${esc(v.doctor)}"></label>
            <label>Onde<input name="place" value="${esc(v.place)}" placeholder="Hospital, centro de saúde…"></label>
          </div>
          <label>Aviso<select name="notify">${AVISO_CONSULTA.map(([k, t]) => `<option value="${k}"${(v.notify || '1') === k ? ' selected' : ''}>${t}</option>`).join('')}</select></label>
          <label>Notas<textarea name="notes" rows="3" placeholder="Perguntas a fazer, exames a levar…">${esc(v.notes)}</textarea></label>
          ${item ? `<label class="sd-check"><input type="checkbox" name="done" ${v.done ? 'checked' : ''}> Consulta feita</label>` : ''}
          ${actions(!!item, item ? '<button type="button" class="btn ghost" id="sd-ics">Alarme no telemóvel</button>' : '')}`;
      } else {
        form.innerHTML = `
          <h2 id="sd-dlg-title">${item ? 'Medicamento' : 'Juntar medicamento'}</h2>
          <div class="row2">
            <label>Nome<input name="name" required value="${esc(v.name)}" placeholder="Ex.: Ben-u-ron"></label>
            <label>Dose<input name="dose" value="${esc(v.dose)}" placeholder="Ex.: 1 comprimido, 500 mg"></label>
          </div>
          <label>Para quê<input name="reason" value="${esc(v.reason)}" placeholder="Opcional"></label>
          <div class="sd-times-head"><b>Horas das tomas</b><button type="button" class="btn ghost small" id="sd-add-time">Juntar hora</button></div>
          <div class="sd-times" id="sd-times">${(v.times && v.times.length ? v.times : ['08:00']).map((t) => `<span class="sd-time"><input type="time" name="t" value="${t}" required><button type="button" class="icon-btn sm" data-rm-time aria-label="Tirar hora">✕</button></span>`).join('')}</div>
          <div class="row2">
            <label>Começa<input type="date" name="start" value="${v.start || todayKey()}"></label>
            <label>Acaba <small>(vazio = sempre)</small><input type="date" name="end" value="${v.end || ''}"></label>
          </div>
          <label>Notas<textarea name="notes" rows="2" placeholder="Em jejum, com a refeição…">${esc(v.notes)}</textarea></label>
          ${item ? `<label class="sd-check"><input type="checkbox" name="stopped" ${v.active === false ? 'checked' : ''}> Já não tomo</label>` : ''}
          ${actions(!!item, item ? '<button type="button" class="btn ghost" id="sd-ics">Alarmes no telemóvel</button>' : '')}`;
      }
      dlg.showModal();
    }

    async function addFiles(list) {
      for (const f of list) {
        if (f.size > MAX_FILE) { toast(f.name + ' é grande demais (máximo 60 MB).'); continue; }
        pendingFiles.push({ name: f.name, mime: f.type || 'application/octet-stream', size: f.size, blob: f });
      }
      freeUrls();
      $('#sd-files').innerHTML = filesBox();
    }

    function openFile(f) {
      const u = URL.createObjectURL(f.blob);
      const w = window.open(u, '_blank');
      if (!w) { const a = document.createElement('a'); a.href = u; a.download = f.name; a.click(); }
      setTimeout(() => URL.revokeObjectURL(u), 60000);
    }

    on(form, 'click', async (e) => {
      const t = e.target.closest('button');
      if (!t) return;
      if (t.id === 'sd-cancel') { dlg.close(); return; }
      if (t.dataset.openFile !== undefined) { openFile(pendingFiles[Number(t.dataset.openFile)]); return; }
      if (t.dataset.rmFile !== undefined) { pendingFiles.splice(Number(t.dataset.rmFile), 1); freeUrls(); $('#sd-files').innerHTML = filesBox(); return; }
      if (t.id === 'sd-add-time') { const s = document.createElement('span'); s.className = 'sd-time'; s.innerHTML = '<input type="time" name="t" value="20:00" required><button type="button" class="icon-btn sm" data-rm-time aria-label="Tirar hora">✕</button>'; $('#sd-times').append(s); return; }
      if (t.hasAttribute('data-rm-time')) { if (form.querySelectorAll('[name=t]').length > 1) t.parentElement.remove(); return; }
      if (t.id === 'sd-ics' && editing.item) {
        const it = editing.item;
        if (editing.type === 'consulta') download('consulta-' + slug(it.specialty) + '-' + it.date + '.ics', consultaIcs(it));
        else download('medicacao-' + slug(it.name) + '.ics', medIcs(it));
        toast('Abre o ficheiro para o juntar ao calendário do telemóvel com alarme.');
        return;
      }
      if (t.id === 'sd-del' && editing.item) {
        if (!confirm('Apagar de vez?')) return;
        await comAnular('Apagado', () => db.del('saude', editing.item.id));
        dlg.close(); load();
      }
    });
    on(form, 'change', (e) => { if (e.target.id === 'sd-file') { addFiles(Array.from(e.target.files)); e.target.value = ''; } });
    on(form, 'submit', async (e) => {
      e.preventDefault();
      if (!form.reportValidity()) return;
      const f = form;
      const base = { id: editing.item ? editing.item.id : (editing.type + ':' + uid()), type: editing.type, updated: new Date().toISOString() };
      let rec;
      if (editing.type === 'doc') rec = { ...base, kind: f.kind.value, date: f.date.value, title: f.title.value.trim(), place: f.place.value.trim(), doctor: f.doctor.value.trim(), notes: f.notes.value.trim(), files: pendingFiles };
      else if (editing.type === 'consulta') rec = { ...base, date: f.date.value, time: f.time.value, specialty: f.specialty.value.trim(), doctor: f.doctor.value.trim(), place: f.place.value.trim(), notify: f.notify.value, notes: f.notes.value.trim(), done: f.done ? f.done.checked : false };
      else {
        const times = [...new Set(Array.from(f.querySelectorAll('[name=t]')).map((i) => i.value).filter(Boolean))].sort();
        if (f.end.value && f.end.value < f.start.value) { alert('A data em que acaba tem de ser depois da data em que começa.'); return; }
        rec = { ...base, name: f.name.value.trim(), dose: f.dose.value.trim(), reason: f.reason.value.trim(), times, start: f.start.value, end: f.end.value, notes: f.notes.value.trim(), active: f.stopped ? !f.stopped.checked : true };
      }
      try { await db.set('saude', rec.id, rec); } catch (err) { alert('Não foi possível guardar. O aparelho pode estar sem espaço.'); return; }
      dlg.close();
      toast(editing.type === 'doc' ? 'Relatório guardado.' : editing.type === 'consulta' ? 'Consulta guardada.' : 'Medicamento guardado.');
      load();
    });
    on(dlg, 'close', freeUrls);

    on(main, 'click', async (e) => {
      const t = e.target.closest('button');
      if (!t || dlg.contains(t)) return;
      if (t.dataset.tab) { st.tab = t.dataset.tab; paint(); return; }
      if (t.id === 'sd-lock') { lockNow(); teardown(); showLock(); return; }
      if (t.dataset.new) { openEditor(t.dataset.new); return; }
      if (t.dataset.doc) { // a lista não traz os ficheiros: abre-se aqui o relatório inteiro
        const d = data.docs.find((x) => x.id === t.dataset.doc);
        try { const inteiro = (await db.get('saude', d.id)) || d; if (!disposed) openEditor('doc', inteiro); } catch (err) { toast('Este relatório está guardado, mas não abriu. Tranca a Saúde e abre outra vez.'); }
        return;
      }
      if (t.dataset.cons) { openEditor('consulta', data.consultas.find((d) => d.id === t.dataset.cons)); return; }
      if (t.dataset.med) { openEditor('med', data.meds.find((d) => d.id === t.dataset.med)); return; }
      if (t.dataset.filter) { st.filter = t.dataset.filter; paint(); return; }
      if (t.dataset.dnav !== undefined) { const n = Number(t.dataset.dnav); if (!n) st.day = todayKey(); else { const d = fromKey(st.day); d.setDate(d.getDate() + n); st.day = keyOf(d); } paint(); }
    });
    on(main, 'change', async (e) => {
      const c = e.target;
      if (!c.dataset || !c.dataset.toma) return;
      const [id, t] = c.dataset.toma.split('|');
      const m = data.meds.find((x) => x.id === id);
      const k = tomaKey(st.tab === 'meds' ? st.day : todayKey(), m, t);
      if (c.checked) { data.tomas[k] = new Date().toISOString(); await db.set('saude', k, data.tomas[k]); } else { delete data.tomas[k]; await db.del('saude', k); }
      paint();
    });

    load();
  }

  if (isUnlocked()) showApp(); else showLock();
  return () => { disposed = true; teardown(); freeUrls(); const d = main.querySelector('#sd-dialog'); if (d && d.open) d.close(); };
}
