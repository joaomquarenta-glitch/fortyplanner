import { comAnular } from './anular.js';
import { db } from './db.js';

// Fichas da Saúde: relatórios (com PDF e fotos), consultas e medicamentos. A Saúde e o Goal 80 usam as mesmas,
// por isso o que se guarda num lado aparece no outro.
export const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const DIAS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
export const TIPOS_DOC = ['Exame', 'Análises', 'Operação', 'Relatório médico', 'Receita', 'Vacina', 'Outro'];
const AVISO_CONSULTA = [['1', 'Na véspera e 2 horas antes'], ['0', '2 horas antes'], ['7', 'Uma semana antes e na véspera'], ['off', 'Sem aviso']];
export const PLURAL = { Exame: ['exame', 'exames'], 'Análises': ['análise', 'análises'], 'Operação': ['operação', 'operações'], 'Relatório médico': ['relatório', 'relatórios'], Receita: ['receita', 'receitas'], Vacina: ['vacina', 'vacinas'], Outro: ['outro', 'outros'] };
const MAX_FILE = 60 * 1024 * 1024;

export const pad = (n) => String(n).padStart(2, '0');
export const keyOf = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
export const fromKey = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
export const todayKey = () => keyOf(new Date());
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2));
export const nice = (k) => { if (!k) return ''; const d = fromKey(k); return d.getDate() + ' de ' + MESES[d.getMonth()] + ' de ' + d.getFullYear(); };
export const short = (k) => { const d = fromKey(k); return DIAS[d.getDay()] + ', ' + d.getDate() + ' ' + MESES[d.getMonth()].slice(0, 3); };
export const daysUntil = (k) => Math.round((fromKey(k) - fromKey(todayKey())) / 86400000);
export const whenLabel = (k) => { const n = daysUntil(k); return n === 0 ? 'hoje' : n === 1 ? 'amanhã' : n < 0 ? 'há ' + (-n) + ' dias' : 'daqui a ' + n + ' dias'; };
const size = (b) => b > 1048576 ? (b / 1048576).toFixed(1).replace('.', ',') + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB';

export const ICON = {
  doc: 'M7 3h7l5 5v13H7z M14 3v5h5 M10 13h6 M10 17h6',
  cal: 'M4 6h16v14H4z M4 10h16 M8 3v4 M16 3v4',
  pill: 'M10.5 20.5a5 5 0 0 1-7-7l6-6a5 5 0 0 1 7 7z M8.5 8.5l7 7',
  plus: 'M12 5v14 M5 12h14',
  heart: 'M12 20s-7-4.4-7-9.6A4 4 0 0 1 12 8a4 4 0 0 1 7 2.4c0 5.2-7 9.6-7 9.6z M6 12h3l1.5-2 2 4 1.5-2h3'
};
export const svg = (d) => `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"></path></svg>`;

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

export const docRow = (d) => `<button class="sd-doc" data-doc="${d.id}">
    <span class="sd-doc-ic k-${slug(d.kind)}">${svg(ICON.doc)}</span>
    <span class="sd-doc-text"><b>${esc(d.title)}</b><span>${esc(d.kind)} · ${d.date ? nice(d.date) : 'sem data'}${d.place ? ' · ' + esc(d.place) : ''}</span></span>
    <span class="sd-doc-files">${(d.files || []).length ? (d.files.length === 1 ? '1 ficheiro' : d.files.length + ' ficheiros') : ''}</span>
  </button>`;
export const consultaRow = (c) => { const d = fromKey(c.date); return `<button class="sd-cons${c.date < todayKey() || c.done ? ' past' : ''}" data-cons="${c.id}">
    <span class="sd-date"><b>${d.getDate()}</b><span>${MESES[d.getMonth()].slice(0, 3)}</span></span>
    <span class="sd-cons-text"><b>${esc(c.specialty || 'Consulta')}</b><span>${c.time}${c.doctor ? ' · ' + esc(c.doctor) : ''}${c.place ? ' · ' + esc(c.place) : ''}</span></span>
    <span class="sd-when">${c.done ? 'feita' : whenLabel(c.date)}</span>
  </button>`; };

// Ficheiros escolhidos no aparelho, prontos a guardar. Os grandes demais ficam de fora, com aviso.
export const paraGuardar = (list, toast) => [...list].filter((f) => f.size <= MAX_FILE || toast(f.name + ' é grande demais (máximo 60 MB).')).map((f) => ({ name: f.name, mime: f.type || 'application/octet-stream', size: f.size, blob: f }));

// Põe a janela das fichas dentro de `main`. `load` volta a ler os registos; `aoFechar(guardou)` corre quando a janela fecha.
export function fichas({ main, on, toast, load, aoFechar }) {
  let editing = null, pendingFiles = [], urls = [];
  const freeUrls = () => { urls.forEach((u) => URL.revokeObjectURL(u)); urls = []; };
  main.insertAdjacentHTML('beforeend', '<dialog class="ig-dialog card sd-dialog" id="sd-dialog" aria-labelledby="sd-dlg-title"><form method="dialog" id="sd-form"></form></dialog>');
  const $ = (s) => main.querySelector(s), dlg = $('#sd-dialog'), form = $('#sd-form');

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

  // `novo`: o que já vem preenchido numa ficha nova (nome, especialidade, ficheiros…).
  function openEditor(type, item, novo) {
    editing = { type, item: item || null, guardou: false };
    const v = item || novo || {};
    if (type === 'doc') {
      pendingFiles = (v.files || []).slice();
      form.innerHTML = `
        <h2 id="sd-dlg-title">${item ? 'Relatório' : 'Juntar relatório'}</h2>
        <div class="row2">
          <label>Tipo<select name="kind">${TIPOS_DOC.map((k) => `<option${v.kind === k ? ' selected' : ''}>${k}</option>`).join('')}</select></label>
          <label>Data<input type="date" name="date" value="${v.date || (v.semData ? '' : todayKey())}"></label>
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
    pendingFiles.push(...paraGuardar(list, toast));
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
      await comAnular('Apagado', async () => { await db.del('saude', editing.item.id); if (editing.type === 'doc') for (const [k] of await db.resumos('saude')) if (/^(?:gold:(?:leitura|dados|controlo)|pilates:exame):/.test(k) && k.endsWith(':' + editing.item.id)) await db.del('saude', k); });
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
    editing.guardou = true; dlg.close();
    toast(editing.type === 'doc' ? 'Relatório guardado.' : editing.type === 'consulta' ? 'Consulta guardada.' : 'Medicamento guardado.');
    load();
  });
  on(dlg, 'close', () => { freeUrls(); if (aoFechar) aoFechar(!!(editing && editing.guardou)); });

  // A lista não traz os ficheiros: abre-se aqui o relatório inteiro.
  async function abreDoc(d) {
    try { const inteiro = (await db.get('saude', d.id)) || d; if (dlg.isConnected) openEditor('doc', inteiro); } catch (err) { toast('Este relatório está guardado, mas não abriu. Tranca e abre outra vez.'); }
  }
  return { dlg, openEditor, abreDoc, freeUrls };
}
