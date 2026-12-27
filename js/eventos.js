// Eventos da agenda (como no calendário do telemóvel): título, dia, início e fim, lembrete, alerta de som e repetições.
// Guardados em settings 'evento:<id>' (sincroniza). Os lembretes tocam na app enquanto está aberta;
// para tocar com a app fechada, o evento pode ir para o calendário do telemóvel (.ics com alarme).
import { comAnular } from './anular.js';
import { db } from './db.js';

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const DIAS = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
export const EV_COLORS = ['#3d8bff', '#ff6b8b', '#34c38f', '#f2b632', '#8b6cff', '#22c3d6'];
export const LEMBRETES = [[-1, 'Sem lembrete'], [0, 'Na hora'], [5, '5 minutos antes'], [10, '10 minutos antes'], [15, '15 minutos antes'], [30, '30 minutos antes'], [60, '1 hora antes'], [120, '2 horas antes'], [1440, '1 dia antes'], [2880, '2 dias antes'], [10080, '1 semana antes']];
export const REPETE = [['none', 'Uma vez'], ['daily', 'Todos os dias'], ['weekdays', 'Dias úteis (segunda a sexta)'], ['weekly', 'Todas as semanas'], ['monthly', 'Todos os meses'], ['yearly', 'Todos os anos']];
const ALLDAY_AT = '09:00'; // lembretes de eventos de dia inteiro contam a partir das 9h

const pad = (n) => String(n).padStart(2, '0');
export const keyOf = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const fromKey = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2));
const label = (arr, v) => (arr.find((x) => String(x[0]) === String(v)) || arr[0])[1];
export const lembreteLabel = (v) => label(LEMBRETES, v);
export const repeteLabel = (v) => label(REPETE, v);

export async function loadEventos() {
  return (await db.all('settings').catch(() => [])).filter(([k]) => String(k).startsWith('evento:')).map(([, v]) => v).filter((e) => e && e.date);
}
export async function saveEvento(ev) {
  const e = { ...ev, id: ev.id || uid(), updated: new Date().toISOString() };
  if (!e.created) e.created = e.updated;
  await db.set('settings', 'evento:' + e.id, e);
  window.dispatchEvent(new CustomEvent('fp-eventos'));
  return e;
}
const avisaEv = () => window.dispatchEvent(new CustomEvent('fp-eventos'));
export async function delEvento(id) { await db.del('settings', 'evento:' + id); window.dispatchEvent(new CustomEvent('fp-eventos')); }

// Dias inteiros seguidos (férias, viagens): guardam-se como «todos os dias» com último dia e a marca `seguido`. São um só compromisso, ao contrário de «tomar o remédio todos os dias até dia 10».
export const emBloco = (e) => !!e.seguido && e.repeat === 'daily' && !!e.until && e.until > e.date && (e.allDay || !e.start);
// O aviso de um bloco toca só antes do primeiro dia.
export const avisaNoDia = (e, k) => occursOn(e, k) && (!emBloco(e) || k === e.date);
export function diasDito(a, b) { const x = fromKey(a), y = fromKey(b), m = (d) => ' de ' + MESES[d.getMonth()] + (y.getFullYear() !== x.getFullYear() ? ' de ' + d.getFullYear() : ''); return `Do dia ${x.getDate()}${a.slice(0, 7) === b.slice(0, 7) ? '' : m(x)} ao dia ${y.getDate()}${m(y)}`; }
export const ritmo = (e) => (emBloco(e) ? diasDito(e.date, e.until) : !e.repeat || e.repeat === 'none' ? '' : repeteLabel(e.repeat) + (e.until ? ', até ' + fromKey(e.until).getDate() + ' de ' + MESES[fromKey(e.until).getMonth()] : ''));

// O evento acontece no dia k?
export function occursOn(e, k) {
  if (!e.date || k < e.date) return false;
  if (e.until && k > e.until) return false;
  if ((e.skip || []).includes(k)) return false;
  const r = e.repeat || 'none';
  if (r === 'none') return k === e.date;
  const d = fromKey(k), s = fromKey(e.date);
  if (r === 'daily') return true;
  if (r === 'weekdays') return d.getDay() >= 1 && d.getDay() <= 5;
  if (r === 'weekly') return d.getDay() === s.getDay();
  if (r === 'monthly') return d.getDate() === Math.min(s.getDate(), new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate());
  if (r === 'yearly') return d.getMonth() === s.getMonth() && d.getDate() === s.getDate();
  return false;
}
export const eventosDoDia = (list, k) => list.filter((e) => occursOn(e, k)).sort((a, b) => (a.allDay ? '00' : a.start || '99').localeCompare(b.allDay ? '00' : b.start || '99'));
export const horaTxt = (e) => e.allDay || !e.start ? 'Dia inteiro' : e.start + (e.end ? ' – ' + e.end : '');

// ---------- Post-its antigos passam a eventos (uma vez; mesmo id em todos os aparelhos) ----------
export async function migratePostits() {
  const all = await db.all('settings').catch(() => []);
  for (const [k, v] of all) {
    if (!String(k).startsWith('cal:') || !Array.isArray(v)) continue;
    const day = k.slice(4);
    for (const x of v) {
      const text = String(x.text || '').trim(); if (!text) continue;
      const m = text.match(/^(\d{2}:\d{2})\s·\s(?:(\d{2}:\d{2})\s)?(.*)$/);
      const start = x.time || (m && m[1]) || '';
      const end = (m && m[2]) || '';
      const title = (m ? m[3] : text).replace(/^(?:sess[ãa]o de\s)?/i, (s) => s).trim() || text;
      const id = 'pi-' + (x.id || day + '-' + title.slice(0, 20));
      if (await db.get('settings', 'evento:' + id)) continue;
      await db.set('settings', 'evento:' + id, { id, title: title.charAt(0).toUpperCase() + title.slice(1), date: day, start, end, allDay: !start, remind: start ? 60 : -1, sound: true, repeat: 'none', color: EV_COLORS[0], created: new Date().toISOString(), updated: new Date().toISOString() });
    }
    await db.del('settings', k);
  }
}

// ---------- Ficheiro .ics: o telemóvel põe o evento no calendário, com alarme ----------
function icsText(e) {
  const dt = (k, t) => k.replace(/-/g, '') + (t ? 'T' + t.replace(':', '') + '00' : '');
  const nextDay = (k) => { const d = fromKey(k); d.setDate(d.getDate() + 1); return keyOf(d); };
  const fold = (s) => String(s).replace(/[\\;,]/g, (c) => '\\' + c).replace(/\n/g, '\\n');
  const rr = { daily: 'FREQ=DAILY', weekdays: 'FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR', weekly: 'FREQ=WEEKLY', monthly: 'FREQ=MONTHLY', yearly: 'FREQ=YEARLY' }[e.repeat || 'none'];
  const allDay = e.allDay || !e.start, bloco = emBloco(e) && !(e.skip || []).length;
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//FortyPlanner//PT', 'CALSCALE:GREGORIAN', 'BEGIN:VEVENT',
    'UID:fp-ev-' + e.id + '@fortyplanner', 'DTSTAMP:' + new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, ''),
    allDay ? 'DTSTART;VALUE=DATE:' + dt(e.date) : 'DTSTART:' + dt(e.date, e.start),
    allDay ? 'DTEND;VALUE=DATE:' + dt(nextDay(bloco ? e.until : e.date)) : 'DTEND:' + dt(e.date, e.end && e.end > e.start ? e.end : e.start),
    'SUMMARY:' + fold(e.title)];
  if (e.notes) lines.push('DESCRIPTION:' + fold(e.notes));
  if (rr && !bloco) lines.push('RRULE:' + rr + (e.until ? ';UNTIL=' + dt(e.until) : ''));
  if (Number(e.remind) >= 0) {
    const mins = Number(e.remind) + (allDay ? -9 * 60 : 0); // dia inteiro: conta a partir das 9h
    const trig = mins >= 0 ? '-PT' + mins + 'M' : 'PT' + (-mins) + 'M';
    lines.push('BEGIN:VALARM', 'ACTION:' + (e.sound !== false ? 'AUDIO' : 'DISPLAY'), 'DESCRIPTION:' + fold(e.title), 'TRIGGER:' + trig, 'END:VALARM');
    if (e.sound !== false) lines.push('BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + fold(e.title), 'TRIGGER:' + trig, 'END:VALARM');
  }
  lines.push('END:VEVENT', 'END:VCALENDAR');
  return lines.join('\r\n');
}
export function downloadIcs(e) {
  const blob = new Blob([icsText(e)], { type: 'text/calendar;charset=utf-8' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
  a.download = (String(e.title).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w]+/g, '-').replace(/^-|-$/g, '').toLowerCase() || 'evento') + '.ics';
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}

// ---------- Editor (janela própria, abre a partir de qualquer secção) ----------
export function openEventoEditor(ev, opts = {}) {
  const isNew = !ev || !ev.id;
  const e = { title: '', date: opts.date || keyOf(new Date()), start: '', end: '', allDay: false, remind: 60, sound: true, repeat: 'none', color: EV_COLORS[0], notes: '', ...(ev || {}) };
  if (!e.id) e.id = uid();
  if (emBloco(e)) e.repeat = 'none'; // mostra-se como «uma vez», com último dia
  if (isNew && !e.start && !ev?.allDay) { const n = new Date(); n.setMinutes(0); n.setHours(Math.min(22, n.getHours() + 1)); e.start = pad(n.getHours()) + ':00'; e.end = pad(Math.min(23, n.getHours() + 1)) + ':00'; }
  const dlg = document.createElement('dialog');
  dlg.className = 'ig-dialog card ev-dialog';
  dlg.setAttribute('aria-labelledby', 'ev-title-h');
  dlg.innerHTML = `<form method="dialog" class="ev-form" autocomplete="off">
    <h2 id="ev-title-h">${isNew ? 'Novo evento' : 'Editar evento'}</h2>
    <label class="ev-big"><span class="sr-only">Título</span><input name="title" required maxlength="160" placeholder="Título, ex.: Acupuntura" value="${esc(e.title)}"></label>
    <div class="ev-when">
      <label>Dia<input type="date" name="date" required value="${esc(e.date)}"></label>
      <label class="ev-t">Início<input type="time" name="start" value="${esc(e.start)}"></label>
      <label class="ev-t">Fim<input type="time" name="end" value="${esc(e.end)}"></label>
    </div>
    <div class="ev-rows">
      <label class="ev-row"><span>Dia inteiro</span><input type="checkbox" name="allDay" class="ev-switch" ${e.allDay ? 'checked' : ''}></label>
      <label class="ev-row"><span data-ev-ult>Último dia</span><input type="date" name="until" min="${esc(e.date)}" value="${esc(e.until || '')}"></label>
      <label class="ev-row"><span>Lembrete</span><select name="remind">${LEMBRETES.map(([v, l]) => `<option value="${v}"${String(v) === String(e.remind) ? ' selected' : ''}>${l}</option>`).join('')}</select></label>
      <label class="ev-row"><span>Alerta de som</span><input type="checkbox" name="sound" class="ev-switch" ${e.sound !== false ? 'checked' : ''}></label>
      <label class="ev-row"><span>Repetições</span><select name="repeat">${REPETE.map(([v, l]) => `<option value="${v}"${v === e.repeat ? ' selected' : ''}>${l}</option>`).join('')}</select></label>
    </div>
    <fieldset class="ev-colors"><legend>Cor</legend>${EV_COLORS.map((c) => `<label style="--c:${c}"><input type="radio" name="color" value="${c}" ${c === e.color ? 'checked' : ''}><span class="sr-only">${c}</span></label>`).join('')}</fieldset>
    <label>Notas<textarea name="notes" rows="2" maxlength="1000" placeholder="Morada, o que levar…">${esc(e.notes || '')}</textarea></label>
    <p class="hint ev-hint">${localStorage.getItem('fp-push') === '1' ? 'O lembrete chega mesmo com a app fechada.' : 'O lembrete toca na app enquanto estiver aberta. Para chegar com a app fechada, liga «Avisos com a app fechada» na Sincronização.'}</p>
    <div class="ig-dlg-actions">
      ${isNew ? '' : '<button type="button" class="btn danger" data-ev="del">Apagar</button>'}
      <button type="button" class="btn ghost" data-ev="ics">Pôr no calendário do telemóvel</button>
      <span class="spacer"></span>
      <button type="button" class="btn ghost" data-ev="cancel">Cancelar</button>
      <button type="submit" class="btn">Guardar</button>
    </div>
  </form>`;
  document.body.appendChild(dlg);
  const f = dlg.querySelector('form');
  const syncAllDay = () => { const on = f.allDay.checked; f.start.disabled = on; f.end.disabled = on; dlg.querySelectorAll('.ev-t').forEach((x) => x.classList.toggle('off', on)); };
  const syncUlt = () => { f.until.min = f.date.value; dlg.querySelector('[data-ev-ult]').textContent = f.repeat.value === 'none' ? 'Último dia, se durar vários' : 'Repete até'; };
  syncUlt(); f.date.addEventListener('change', () => { if (f.until.value && f.until.value < f.date.value) f.until.value = ''; syncUlt(); }); f.repeat.addEventListener('change', syncUlt);
  syncAllDay();
  f.allDay.addEventListener('change', syncAllDay);
  f.start.addEventListener('change', () => { if (f.start.value && (!f.end.value || f.end.value <= f.start.value)) { const [h, m] = f.start.value.split(':').map(Number); f.end.value = pad(Math.min(23, h + 1)) + ':' + pad(m); } });
  const vai = () => (f.until.value > f.date.value ? f.until.value : '');
  const read = () => ({ ...e, title: f.title.value.trim(), date: f.date.value, start: f.allDay.checked ? '' : f.start.value, end: f.allDay.checked ? '' : f.end.value, allDay: f.allDay.checked || !f.start.value, remind: Number(f.remind.value), sound: f.sound.checked, repeat: f.repeat.value === 'none' && vai() ? 'daily' : f.repeat.value, until: vai(), seguido: f.repeat.value === 'none' && !!vai(), color: (f.querySelector('[name=color]:checked') || {}).value || EV_COLORS[0], notes: f.notes.value.trim() });
  const close = () => { dlg.close(); setTimeout(() => dlg.remove(), 300); };
  dlg.addEventListener('close', () => setTimeout(() => dlg.remove(), 300));
  dlg.addEventListener('click', async (ev2) => {
    const b = ev2.target.closest('[data-ev]'); if (!b) return;
    if (b.dataset.ev === 'cancel') close();
    if (b.dataset.ev === 'ics') { if (!f.reportValidity()) return; const x = read(); downloadIcs(x); }
    if (b.dataset.ev === 'del') {
      if (e.repeat && e.repeat !== 'none' && opts.date && opts.date !== e.date && confirm('Apagar só este dia? (Cancelar apaga todos os dias)')) { await comAnular('Dia apagado', () => saveEvento({ ...e, skip: [...(e.skip || []), opts.date] }), { depois: avisaEv }); }
      else if (confirm('Apagar este evento?')) await comAnular('Evento apagado', () => delEvento(e.id), { depois: avisaEv }); else return;
      close(); opts.onSaved && opts.onSaved();
    }
  });
  f.addEventListener('submit', async (ev2) => {
    ev2.preventDefault();
    if (!f.reportValidity()) return;
    const x = read();
    if (!x.allDay && x.end && x.end <= x.start) x.end = '';
    const saved = await saveEvento(x);
    if (saved.remind >= 0 && 'Notification' in window && Notification.permission === 'default') Notification.requestPermission().catch(() => {});
    close(); opts.onSaved && opts.onSaved(saved);
  });
  dlg.showModal();
  if (isNew) f.title.focus();
  return dlg;
}

// ---------- Lembretes enquanto a app está aberta ----------
let audio = null;
function chime() {
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === 'suspended') audio.resume();
    const t0 = audio.currentTime + 0.05;
    [[0, 988], [0.18, 1319], [0.36, 1568], [1.2, 988], [1.38, 1319], [1.56, 1568]].forEach(([dt, f]) => {
      const o = audio.createOscillator(); const v = audio.createGain();
      o.type = 'sine'; o.frequency.value = f;
      const t = t0 + dt;
      v.gain.setValueAtTime(0.0001, t); v.gain.exponentialRampToValueAtTime(0.25, t + 0.01); v.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
      o.connect(v).connect(audio.destination); o.start(t); o.stop(t + 1);
    });
  } catch (e) { /* sem som */ }
}

const startOf = (e, k) => { const [h, m] = (e.allDay || !e.start ? ALLDAY_AT : e.start).split(':').map(Number); const d = fromKey(k); d.setHours(h, m, 0, 0); return d; };
const quando = (e, k) => { if (e.corpo) return e.corpo; const t = keyOf(new Date()); const am = new Date(); am.setDate(am.getDate() + 1); const dia = k === t ? 'Hoje' : k === keyOf(am) ? 'Amanhã' : DIAS[fromKey(k).getDay()] + ', ' + fromKey(k).getDate() + ' de ' + MESES[fromKey(k).getMonth()]; return dia + (e.allDay || !e.start ? '' : ' às ' + e.start); };

let toastEl = null;
function showToast(e, k) {
  if (!toastEl) {
    toastEl = document.createElement('div'); toastEl.className = 'ev-toast'; toastEl.setAttribute('role', 'alert');
    document.body.appendChild(toastEl);
    toastEl.addEventListener('click', (x) => { if (x.target.closest('[data-evt="ok"]')) toastEl.classList.remove('on'); if (x.target.closest('[data-evt="ver"]')) { toastEl.classList.remove('on'); location.hash = '#/calendario'; } });
  }
  toastEl.innerHTML = `<i style="--c:${esc(e.color || EV_COLORS[0])}"></i><div><b>${esc(e.title)}</b><span>${esc(quando(e, k))}</span></div>${e.corpo ? '' : '<button class="btn small" data-evt="ver">Ver</button>'}<button class="btn ghost small" data-evt="ok">OK</button>`;
  toastEl.classList.add('on');
}

async function fire(e, k) {
  showToast(e, k);
  if (e.sound !== false) chime();
  if (navigator.vibrate) navigator.vibrate([250, 120, 250]);
  if ('Notification' in window && Notification.permission === 'granted') {
    const opts = { body: quando(e, k), icon: 'icons/forty-192.png', badge: 'icons/badge-96.png', tag: 'fp-ev-' + e.id + '-' + k, silent: e.sound === false, data: { url: e.url || './#/calendario' } };
    try { const reg = await navigator.serviceWorker?.getRegistration(); if (reg) await reg.showNotification(e.title, opts); else new Notification(e.title, opts); } catch (err) { /* sem notificações */ }
  }
}

export async function checkLembretes(now = new Date()) {
  const rel = await import('./rel-lembretes.js').then((m) => m.eventosRel(now)).catch(() => []);
  const mem = await import('./vg-memoria.js').then((m) => m.eventosMem()).catch(() => []); // o que se pediu à Angel para lembrar
  const list = (await loadEventos()).concat(rel, mem).filter((e) => Number(e.remind) >= 0);
  if (!list.length) return [];
  let done = {};
  try { done = JSON.parse(localStorage.getItem('fp-lemb') || '{}'); } catch (e) { done = {}; }
  const fired = [];
  const days = [0, 1, 2, 7].map((n) => { const d = new Date(now); d.setDate(d.getDate() + n); return keyOf(d); });
  for (const e of list) {
    // `folga` (minutos): quem só abre a app mais tarde ainda vê o aviso.
    for (const k of days.concat(Array.from({ length: Math.floor((e.folga || 0) / 1440) }, (_, i) => { const d = new Date(now); d.setDate(d.getDate() - i - 1); return keyOf(d); }))) {
      if (!avisaNoDia(e, k)) continue;
      const st = startOf(e, k); const at = new Date(st.getTime() - Number(e.remind) * 60000);
      const id = e.id + '@' + k;
      if (done[id]) continue;
      if (now >= at && now < new Date(e.janela ? at.getTime() + e.janela * 60000 : st.getTime() + (e.folga || 30) * 60000)) { done[id] = Date.now(); fired.push([e, k]); }
    }
  }
  const cut = Date.now() - 20 * 864e5; for (const x of Object.keys(done)) if (done[x] < cut) delete done[x];
  localStorage.setItem('fp-lemb', JSON.stringify(done));
  for (const [e, k] of fired) await fire(e, k);
  return fired;
}

export function initLembretes() {
  migratePostits().catch(() => {});
  const tick = () => checkLembretes().catch(() => {});
  setTimeout(tick, 2500);
  setInterval(tick, 20000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });
  window.addEventListener('fp-sync', () => migratePostits().catch(() => {}));
}
