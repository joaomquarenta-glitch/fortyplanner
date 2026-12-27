import { comAnular } from './anular.js';
import { db } from './db.js';
import { icon } from './icones.js';
import { aEspera, cartaoEspera, openAniversarios, temContactos, escolheContactos, resumo, porCompletar, completaContactos, cartaoCompleta, resumoCompleta, temApp, semGrande, cartaoFotos, cartaoFeito, trazFotos, ligaApp } from './fam-importar.js';

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const AVISOS = [['0', 'No próprio dia'], ['1', 'Na véspera e no dia'], ['7', 'Uma semana antes e no dia'], ['off', 'Sem aviso']];
const DAY = 86400000;

const pad = (n) => String(n).padStart(2, '0');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2));
// Lembrete de contacto: de quantos em quantos dias quer falar com esta pessoa.
const FALAR = [['0', 'Sem lembrete'], ['7', 'Todas as semanas'], ['14', 'De 2 em 2 semanas'], ['30', 'Uma vez por mês'], ['60', 'De 2 em 2 meses'], ['90', 'De 3 em 3 meses']];
const hojeK = (d = new Date()) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
export function semFalar(c, agora = new Date()) {
  const cada = Number(c && c.contactoCada) || 0; const ref = c && (c.ultimoContacto || c.contactoDesde); if (!cada || !ref) return null;
  const [y, m, d] = ref.split('-').map(Number); const h = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate());
  const dias = Math.round((h - new Date(y, m - 1, d)) / DAY); return { dias, cada, falta: cada - dias, limite: new Date(y, m - 1, d + cada), sabe: !!c.ultimoContacto };
}
export const contactosAtrasados = async () => (await loadContacts()).map((c) => ({ c, s: semFalar(c) })).filter((x) => x.c && x.s && x.s.falta <= 0).sort((a, b) => a.s.falta - b.s.falta);
const midnight = (d = new Date()) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const initials = (n) => String(n || '?').trim().split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('') || '?';

// Data do próximo aniversário (29 de fevereiro passa a 28 nos anos que não são bissextos).
function nextBirthday(c, from = midnight()) {
  if (!c.bMonth || !c.bDay) return null;
  const at = (y) => {
    const last = new Date(y, c.bMonth, 0).getDate();
    return new Date(y, c.bMonth - 1, Math.min(c.bDay, last));
  };
  let d = at(from.getFullYear());
  if (d < from) d = at(from.getFullYear() + 1);
  return d;
}
const daysTo = (c) => { const d = nextBirthday(c); return d ? Math.round((d - midnight()) / DAY) : null; };
const turning = (c) => { const d = nextBirthday(c); return d && c.bYear ? d.getFullYear() - c.bYear : null; };
const bdayLabel = (c) => c.bMonth ? c.bDay + ' de ' + MESES[c.bMonth - 1] + (c.bYear ? ' de ' + c.bYear : '') : 'Sem data';
function inDaysLabel(n) {
  if (n === null) return 'sem data de aniversário';
  if (n === 0) return 'é hoje!';
  if (n === 1) return 'amanhã';
  return 'daqui a ' + n + ' dias';
}

// Números portugueses com 9 dígitos ganham o indicativo 351; o resto fica como foi escrito.
function phoneDigits(p) {
  let s = String(p || '').replace(/[^\d+]/g, '');
  if (s.startsWith('00')) s = '+' + s.slice(2);
  if (s.startsWith('+')) return s.slice(1);
  if (/^[29]\d{8}$/.test(s)) return '351' + s;
  return s;
}
const telHref = (p) => { const d = phoneDigits(p); return d ? 'tel:+' + d : '#'; };
const waHref = (p) => { const d = phoneDigits(p); return d ? 'https://wa.me/' + d : '#'; };
function prettyPhone(p) {
  const d = phoneDigits(p);
  if (/^351\d{9}$/.test(d)) return '+351 ' + d.slice(3, 6) + ' ' + d.slice(6, 9) + ' ' + d.slice(9);
  return p || '';
}

function resizeImage(file, max = 1600) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const s = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(img.src);
      resolve(c.toDataURL('image/jpeg', 0.86));
    };
    img.onerror = reject;
    img.src = URL.createObjectURL(file);
  });
}

// Ficheiro .ics com repetição anual e alarme: o calendário do telemóvel avisa todos os anos, mesmo com a app fechada.
function icsFor(c) {
  const d = nextBirthday(c);
  const ymd = (x) => x.getFullYear() + pad(x.getMonth() + 1) + pad(x.getDate());
  const end = new Date(d); end.setDate(end.getDate() + 1);
  const before = c.notify === '7' ? 7 : c.notify === '1' ? 1 : 0;
  const alarm = (desc, trig) => ['BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + desc, 'TRIGGER:' + trig, 'END:VALARM'];
  const txt = (s) => String(s).replace(/[\\;,]/g, (m) => '\\' + m).replace(/\n/g, '\\n');
  const lines = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//FortyPlanner//Familia//PT', 'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT', 'UID:fp-' + c.id + '@fortyplanner', 'DTSTAMP:' + new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z',
    'DTSTART;VALUE=DATE:' + ymd(d), 'DTEND;VALUE=DATE:' + ymd(end),
    'RRULE:FREQ=YEARLY' + (c.bMonth === 2 && c.bDay === 29 ? ';BYMONTH=2;BYMONTHDAY=-1' : ''),
    'SUMMARY:' + txt('Aniversário de ' + c.name), 'DESCRIPTION:' + txt(c.phone ? 'Telemóvel: ' + prettyPhone(c.phone) : 'FortyPlanner'),
    'TRANSP:TRANSPARENT',
    ...alarm(txt('Hoje faz anos: ' + c.name), 'PT9H')
  ];
  if (before) lines.push(...alarm(txt((before === 1 ? 'Amanhã' : 'Daqui a uma semana') + ' faz anos: ' + c.name), before === 1 ? '-PT15H' : '-P6DT15H'));
  lines.push('END:VEVENT', 'END:VCALENDAR');
  return lines.join('\r\n') + '\r\n';
}
function googleCalUrl(c) {
  const d = nextBirthday(c);
  const end = new Date(d); end.setDate(end.getDate() + 1);
  const ymd = (x) => x.getFullYear() + pad(x.getMonth() + 1) + pad(x.getDate());
  const q = new URLSearchParams({ action: 'TEMPLATE', text: 'Aniversário de ' + c.name, dates: ymd(d) + '/' + ymd(end), recur: 'RRULE:FREQ=YEARLY', details: c.phone ? 'Telemóvel: ' + prettyPhone(c.phone) : 'FortyPlanner' });
  return 'https://calendar.google.com/calendar/render?' + q.toString();
}

async function loadContacts() {
  return (await db.all('familia')).map(([, v]) => v);
}

// Aniversários que pedem aviso hoje (dia, véspera ou semana antes, conforme cada contacto).
export async function birthdayAlerts() {
  const list = await loadContacts();
  return list.filter((c) => {
    const n = daysTo(c);
    if (n === null || c.notify === 'off') return false;
    return n === 0 || (c.notify === '1' && n === 1) || (c.notify === '7' && n === 7);
  }).map((c) => ({ c, n: daysTo(c) }));
}

// Mostra a notificação do sistema uma vez por dia e por contacto (quando a app é aberta).
export async function notifyBirthdays() {
  let alerts = [];
  try { alerts = await birthdayAlerts(); } catch (e) { return []; }
  const link = document.querySelector('[href="#/familia"]');
  document.querySelectorAll('[data-id="familia"]').forEach((a) => a.classList.toggle('has-dot', alerts.some((x) => x.n === 0)));
  if (!link || !('Notification' in window) || Notification.permission !== 'granted') return alerts;
  const now = new Date();
  const today = now.getFullYear() + '-' + pad(now.getMonth() + 1) + '-' + pad(now.getDate());
  for (const { c, n } of alerts) {
    const key = 'fam-aviso:' + c.id + ':' + today;
    if (await db.get('settings', key)) continue;
    const body = n === 0 ? (turning(c) ? 'Faz ' + turning(c) + ' anos hoje.' : 'Faz anos hoje.') : (n === 1 ? 'Faz anos amanhã.' : 'Faz anos daqui a uma semana.');
    try {
      const reg = await navigator.serviceWorker?.getRegistration();
      const opts = { body: body + ' Liga ou manda mensagem.', icon: 'icons/forty-192.png', badge: 'icons/badge-96.png', tag: key, data: { url: './#/familia' } };
      if (reg) await reg.showNotification(c.name, opts); else new Notification(c.name, opts);
      await db.set('settings', key, true);
    } catch (e) { /* sem notificações neste aparelho */ }
  }
  return alerts;
}

const ICON_CALL = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"></path></svg>';
const ICON_WA = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20l1.3-3.9A8 8 0 1 1 8 19z M9 9.5c0 3 2.5 5.5 5.5 5.5l1-1.5-2-1-1 1a4 4 0 0 1-2-2l1-1-1-2z"></path></svg>';
const ICON_EXPAND = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9V4h5 M20 9V4h-5 M4 15v5h5 M20 15v5h-5"></path></svg>';

export function renderFamilia(main) {
  let disposed = false;
  let contacts = [];
  const st = { sel: null, sort: 'proximos', detail: false, fotos: '', feito: null };
  const liga = (location.search.match(/[?&]fotos=(\d{4,5}-[0-9a-f]{32})(&|$)/) || [])[1];
  if (/[?&]fotos=/.test(location.search)) history.replaceState(null, '', location.pathname + location.hash); // vem da app das fotografias

  main.innerHTML = `
    <div class="fam">
      <div class="page-head">
        <div><span class="eyebrow vz-so">Família</span><h1 class="title">Família</h1><div class="subtitle">Contactos, aniversários com aviso e chamadas num toque.</div></div>
        <div class="fam-head-actions">
          <button class="btn ghost" id="fam-notif" hidden>Ativar avisos</button>
          ${temContactos() ? '<button class="btn ghost" id="fam-tel">Dos contactos do telemóvel</button>' : ''}
          <button class="btn" id="fam-new">Novo contacto</button>
        </div>
      </div>
      <div id="fi-slot"></div>
      <div id="fam-today"></div>
      <div class="fam-grid">
        <section class="card fam-list" aria-labelledby="fam-list-title">
          <div class="fam-list-head">
            <h2 id="fam-list-title" class="card-title">Contactos</h2>
            <div class="seg small" role="tablist" aria-label="Ordenar">
              <button role="tab" data-sort="proximos">Aniversários</button><button role="tab" data-sort="nome">A–Z</button>
            </div>
          </div>
          <div id="fam-rows" class="fam-rows"></div>
        </section>
        <section class="fam-detail" id="fam-detail" aria-live="polite"></section>
      </div>
    </div>
    <div class="fam-viewer" id="fam-viewer" hidden><img alt=""><button class="icon-btn" id="fam-viewer-close" aria-label="Fechar foto">✕</button></div>
    <input type="file" accept="image/*" id="fam-trocar-f" hidden>
    <div class="toast" id="fam-toast" role="status" aria-live="polite"></div>
    <dialog class="ig-dialog card" id="fam-dialog" aria-labelledby="fam-dlg-title">
      <form method="dialog" id="fam-form">
        <h2 id="fam-dlg-title">Novo contacto</h2>
        <div class="ig-form-grid">
          <label class="ig-photo fam-photo-pick" id="fam-photo">
            <input type="file" accept="image/*" id="fam-file" class="visually-hidden">
            <span class="ig-photo-empty">Escolher foto<br><small>fica em ecrã inteiro</small></span>
          </label>
          <div class="ig-fields">
            <label>Nome<input name="name" required autocomplete="off" placeholder="Ex.: Mãe"></label>
            <label>Relação<input name="relation" autocomplete="off" placeholder="Ex.: Mãe, irmão, avó…"></label>
            <label>Telemóvel<input name="phone" type="tel" inputmode="tel" autocomplete="off" placeholder="912 345 678"></label>
          </div>
        </div>
        <fieldset class="fam-bday">
          <legend>Aniversário</legend>
          <div class="row3">
            <label>Dia<select name="bDay"><option value="">—</option>${Array.from({ length: 31 }, (_, i) => `<option>${i + 1}</option>`).join('')}</select></label>
            <label>Mês<select name="bMonth"><option value="">—</option>${MESES.map((m, i) => `<option value="${i + 1}">${m}</option>`).join('')}</select></label>
            <label>Ano <small>(opcional)</small><input name="bYear" type="number" inputmode="numeric" min="1900" max="2100" placeholder="1960"></label>
          </div>
          <label>Aviso<select name="notify">${AVISOS.map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select></label>
        </fieldset>
        <label>Lembrar-me de falar<select name="falar">${FALAR.map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select></label>
        <label>Notas<textarea name="notes" rows="3" placeholder="Prendas de que gosta, tamanhos, coisas para lembrar…"></textarea></label>
        <div class="ig-dlg-actions">
          <button type="button" class="btn danger" id="fam-del">Apagar</button>
          <span class="spacer"></span>
          <button type="button" class="btn ghost" id="fam-cancel">Cancelar</button>
          <button type="submit" class="btn" value="save">Guardar</button>
        </div>
      </form>
    </dialog>`;

  const $ = (s) => main.querySelector(s);
  const dlg = $('#fam-dialog');
  const form = $('#fam-form');
  const viewer = $('#fam-viewer');
  let editing = null;
  let photoData = null;
  const toast = (msg) => { const t = $('#fam-toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 2600); };

  const sorted = () => contacts.slice().sort((a, b) => {
    if (st.sort === 'nome') return a.name.localeCompare(b.name, 'pt');
    const da = daysTo(a), dbb = daysTo(b);
    return (da ?? 999) - (dbb ?? 999) || a.name.localeCompare(b.name, 'pt');
  });

  const avatar = (c, cls = '') => c.photo && !c.mini // a miniatura do Android (cerca de 100 px, achatada) nunca se mostra
    ? `<span class="fam-av ${cls}" style="background-image:url('${c.photo}')"></span>`
    : `<span class="fam-av fam-av-empty ${cls}" aria-hidden="true">${esc(initials(c.name))}</span>`;

  function paintToday() {
    const today = contacts.filter((c) => daysTo(c) === 0);
    const soon = contacts.filter((c) => { const n = daysTo(c); return n !== null && n > 0 && n <= 7; });
    const box = $('#fam-today');
    const falar = contacts.map((c) => ({ c, s: semFalar(c) })).filter((x) => x.s && x.s.falta <= 0).sort((a, b) => a.s.falta - b.s.falta).slice(0, 4);
    const falarHtml = falar.map(({ c, s }) => `<div class="card fam-alert fam-falar">${avatar(c)}<div class="fam-alert-text"><b>${s.sabe ? `Não falas com ${esc(c.name)} há ${s.dias} dias` : `Já é altura de falar com ${esc(c.name)}`}</b><span>${esc(FALAR.find((f) => f[0] === String(s.cada))?.[1] || '')}</span></div><div class="fam-falar-b">${c.phone ? `<a class="btn small" data-falei="${c.id}" href="${telHref(c.phone)}">${ICON_CALL}Ligar</a><a class="btn ghost small" data-falei="${c.id}" href="${waHref(c.phone)}" target="_blank" rel="noopener">${ICON_WA}WhatsApp</a>` : ''}<button class="btn ghost small" data-falei="${c.id}">Já falei</button></div></div>`).join('');
    if (!today.length && !soon.length) { box.innerHTML = falarHtml; return; }
    box.innerHTML = falarHtml + `<div class="card fam-alert">
      <span class="fam-alert-icon" aria-hidden="true">${icon('bolo')}</span>
      <div class="fam-alert-text">
        ${today.map((c) => `<b>${esc(c.name)} faz ${turning(c) ? turning(c) + ' anos' : 'anos'} hoje.</b>`).join(' ')}
        ${soon.length ? `<span>Esta semana: ${soon.map((c) => esc(c.name) + ' (' + inDaysLabel(daysTo(c)) + ')').join(', ')}.</span>` : ''}
      </div>
      ${today[0] && today[0].phone ? `<a class="btn small" href="${telHref(today[0].phone)}">${ICON_CALL}Ligar a ${esc(today[0].name.split(' ')[0])}</a>` : ''}
    </div>`;
  }

  // Sem contactos: o topo cresce e as duas colunas vazias não aparecem.
  function paintTopo() {
    const v = !contacts.length, h = main.querySelector('.fam > .page-head');
    main.querySelector('.fam').classList.toggle('vazia', v); h.classList.toggle('vz', v);
    h.querySelector('.title').textContent = v ? 'Quem mais importa?' : 'Família';
    h.querySelector('.subtitle').textContent = v ? 'Junta as pessoas com foto, telemóvel e aniversário. Ligas num toque e nenhuma data passa em branco.' : 'Contactos, aniversários com aviso e chamadas num toque.';
  }

  function paintList() {
    paintTopo();
    main.querySelectorAll('[data-sort]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.sort === st.sort)));
    const list = sorted();
    $('#fam-rows').innerHTML = list.length ? list.map((c) => {
      const n = daysTo(c);
      return `<button class="fam-row${st.sel === c.id ? ' on' : ''}" data-id="${c.id}">
        ${avatar(c)}
        <span class="fam-row-text"><b>${esc(c.name)}</b><span>${c.relation ? esc(c.relation) + ' · ' : ''}${n === null ? 'sem aniversário' : (n === 0 ? '<em>faz anos hoje</em>' : 'faz anos ' + inDaysLabel(n))}</span></span>
      </button>`;
    }).join('') : '<p class="empty">Ainda não tens contactos. Carrega em "Novo contacto" e junta quem mais importa, com foto, telemóvel e aniversário.</p>';
  }

  function paintDetail() {
    const box = $('#fam-detail');
    const c = contacts.find((x) => x.id === st.sel);
    main.querySelector('.fam').classList.toggle('show-detail', !!(c && st.detail));
    if (!c) {
      box.className = 'fam-detail fam-detail-empty card';
      box.style.backgroundImage = '';
      box.innerHTML = '<p class="empty">Escolhe um contacto para o veres em ecrã inteiro.</p>';
      return;
    }
    const n = daysTo(c);
    const age = turning(c);
    const notify = (AVISOS.find((a) => a[0] === (c.notify || '0')) || AVISOS[0])[1];
    const grande = c.photo && !c.mini;
    box.className = 'fam-detail' + (grande ? ' has-photo' : '');
    box.style.backgroundImage = grande ? `url('${c.photo}')` : '';
    box.style.backgroundPosition = grande ? `${c.px ?? 50}% ${c.py ?? 30}%` : '';
    box.innerHTML = `
      <div class="fam-top">
        <button class="fam-pill fam-back" id="fam-back">‹ Contactos</button>
        <span class="spacer"></span>
        ${grande ? `<button class="fam-pill" id="fam-full">${ICON_EXPAND}Ecrã inteiro</button>` : ''}
        <button class="fam-pill" id="fam-edit">Editar</button>
      </div>
      ${grande ? '' : `<button class="fam-escolhe" id="fam-trocar"><span class="fam-escolhe-i" aria-hidden="true">${icon('foto')}</span><b>Escolher fotografia</b><span>Da galeria, para ocupar o ecrã todo</span></button>${temApp() ? `<a class="fam-pill fam-traz" id="fam-traz" href="${esc(ligaApp())}">Trazer dos contactos</a>` : ''}`}
      <div class="fam-glass">
        <div class="fam-who">
          <div class="fam-who-t">
            ${c.relation ? `<div class="fam-rel">${esc(c.relation)}</div>` : ''}
            <div class="fam-name">${esc(c.name)}</div>
            ${c.phone ? `<div class="fam-phone">${esc(prettyPhone(c.phone))}</div>` : '<div class="fam-phone muted">Sem telemóvel</div>'}
          </div>
          ${c.phone ? `<div class="fam-actions">
            <a class="fam-call" data-falei="${c.id}" href="${telHref(c.phone)}">${ICON_CALL}Ligar</a>
            <a class="fam-wa" data-falei="${c.id}" href="${waHref(c.phone)}" target="_blank" rel="noopener">${ICON_WA}WhatsApp</a>
          </div>` : ''}
        </div>
        <div class="fam-tiles">
          <div class="fam-tile">
            <div class="fam-tile-k">Aniversário</div>
            <div class="fam-tile-v">${bdayLabel(c)}</div>
            <div class="fam-tile-k">${n === null ? 'Junta a data em Editar' : 'Repete todos os anos · ' + inDaysLabel(n) + (age ? ' · faz ' + age : '')}</div>
          </div>
          <div class="fam-tile">
            <div class="fam-tile-k">Aviso</div>
            <div class="fam-tile-v">${notify}</div>
          </div>
          ${(() => { const s = semFalar(c); return s ? `<div class="fam-tile fam-tile-l"><div><div class="fam-tile-k">Falar</div><div class="fam-tile-v">${s.sabe ? (s.dias === 0 ? 'Falaste hoje' : s.dias === 1 ? 'Falaste ontem' : `Falaste há ${s.dias} dias`) : 'Ainda sem registo'}</div><div class="fam-tile-k">${s.falta > 0 ? 'Aviso daqui a ' + s.falta + (s.falta === 1 ? ' dia' : ' dias') : 'Já é altura de falar'}</div></div>${s.dias === 0 && s.sabe ? '' : `<button class="fam-mini" data-falei="${c.id}">Falei hoje</button>`}</div>` : ''; })()}
        </div>
        ${n === null || c.notify === 'off' ? '' : `<div class="fam-cal"><button class="fam-mini" id="fam-ics">Alarme no telemóvel</button><a class="fam-mini" href="${googleCalUrl(c)}" target="_blank" rel="noopener">Google Calendar</a></div>`}
        ${c.notes ? `<p class="fam-notes">${esc(c.notes)}</p>` : ''}
      </div>`;
  }

  function paintNotifBtn() {
    const b = $('#fam-notif');
    b.hidden = !('Notification' in window) || Notification.permission !== 'default' || !contacts.length;
  }

  // Só no telemóvel: oferece as fotografias grandes, e os números de quem ainda não os tem.
  function paintCompleta() {
    const s = $('#fi-slot'); if (s.querySelector('#fi-ver')) return;
    // Quem já se procurou e não tem fotografia nos contactos não volta a pedir; alguém novo sim.
    let ja = []; try { ja = JSON.parse(localStorage.getItem('fp-fam-sem')) || []; } catch (e) { /* recomeça */ }
    const n = semGrande(contacts).filter((c) => !ja.includes(c.id)).length; const fotos = st.feito ? cartaoFeito(st.feito) : n && (st.fotos || temApp()) ? cartaoFotos(n, st.fotos) : '';
    s.innerHTML = fotos + (temContactos() && porCompletar(contacts).length && !localStorage.getItem('fp-fam-comp') ? cartaoCompleta() : '');
  }

  function paint() { paintCompleta(); paintToday(); paintList(); paintDetail(); paintNotifBtn(); }

  async function load() {
    contacts = await loadContacts();
    if (disposed) return;
    if (!contacts.find((c) => c.id === st.sel)) st.sel = sorted()[0]?.id || null;
    paint();
  }

  function paintPhoto() {
    const box = $('#fam-photo');
    box.style.backgroundImage = photoData ? `url('${photoData}')` : '';
    box.classList.toggle('has', !!photoData);
  }

  function openEditor(c) {
    editing = c || null;
    photoData = c && !c.mini ? c.photo || null : null;
    $('#fam-dlg-title').textContent = c ? 'Editar contacto' : 'Novo contacto';
    form.name.value = c ? c.name : '';
    form.relation.value = c ? c.relation || '' : '';
    form.phone.value = c ? c.phone || '' : '';
    form.bDay.value = c && c.bDay ? String(c.bDay) : '';
    form.bMonth.value = c && c.bMonth ? String(c.bMonth) : '';
    form.bYear.value = c && c.bYear ? String(c.bYear) : '';
    form.notify.value = c ? c.notify || '0' : '1';
    form.falar.value = c && c.contactoCada ? String(c.contactoCada) : '0';
    form.notes.value = c ? c.notes || '' : '';
    $('#fam-del').hidden = !c;
    paintPhoto();
    dlg.showModal();
    if (!c) form.name.focus();
  }

  function downloadIcs(c) {
    const blob = new Blob([icsFor(c)], { type: 'text/calendar;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'aniversario-' + c.name.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w]+/g, '-').toLowerCase() + '.ics';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    toast('Abre o ficheiro para o juntar ao calendário com alarme anual.');
  }

  // Pessoas juntadas do Google Calendar ou dos contactos do telemóvel.
  const feito = async (r) => { if (disposed) return; $('#fi-slot').innerHTML = ''; await load(); if (r) { if (r.novos) { localStorage.removeItem('fp-fam-comp'); } paintCompleta(); toast(resumo(r) + '.'); import('./push.js').then((m) => m.schedulePush(false, 1500)).catch(() => {}); } };
  aEspera().then((xs) => { if (xs && !disposed) $('#fi-slot').innerHTML = cartaoEspera(xs.length); });
  const onClick = async (e) => {
    const t = e.target.closest('button');
    if (!t || !main.contains(t) || dlg.contains(t)) return;
    const c = contacts.find((x) => x.id === st.sel);
    if (t.dataset.sort) { st.sort = t.dataset.sort; paintList(); return; }
    if (t.dataset.id) { st.sel = t.dataset.id; st.detail = true; paintList(); paintDetail(); if (matchMedia('(max-width: 860px)').matches) window.scrollTo({ top: 0 }); return; }
    if (t.id === 'fam-new') { openEditor(null); return; }
    if (t.id === 'fi-ver') { const xs = await aEspera(); if (xs) openAniversarios(xs, { onDone: feito }); return; }
    if (t.id === 'fi-comp') { try { const r = await completaContactos(resizeImage); if (r && !disposed) { if (r.fotos || r.numeros) localStorage.setItem('fp-fam-comp', '1'); await load(); toast(resumoCompleta(r) + '.'); } } catch (x) { toast('Não consegui abrir os contactos do telemóvel.'); } return; }
    if (t.id === 'fi-ok') { st.feito = null; paintCompleta(); return; }
    if (t.id === 'fam-tel') { try { const r = await escolheContactos(resizeImage); if (r) feito(r); } catch (x) { toast('Não consegui abrir os contactos do telemóvel.'); } return; }
    if (t.id === 'fam-edit' && c) { openEditor(c); return; }
    if (t.id === 'fam-trocar' && c) { const f = $('#fam-trocar-f'); f.dataset.c = c.id; f.click(); return; }
    if (t.id === 'fam-back') { st.detail = false; paintDetail(); return; }
    if (t.id === 'fam-ics' && c) { downloadIcs(c); return; }
    if (t.id === 'fam-full' && c) { viewer.querySelector('img').src = c.photo; viewer.querySelector('img').alt = 'Foto de ' + c.name; viewer.hidden = false; $('#fam-viewer-close').focus(); return; }
    if (t.id === 'fam-viewer-close') { viewer.hidden = true; return; }
    if (t.id === 'fam-notif') {
      const r = await Notification.requestPermission();
      paintNotifBtn();
      if (r === 'granted') { toast('Avisos ativos. Vais ser avisado quando abrires a app.'); notifyBirthdays(); } else toast('Os avisos ficaram desligados.');
    }
  };
  // «Ligar», «WhatsApp» e «Já falei» contam como contacto de hoje.
  const onFalei = async (e) => {
    const b = e.target.closest('[data-falei]'); if (!b) return; const c = contacts.find((x) => x.id === b.dataset.falei); if (!c) return;
    const antes = c.ultimoContacto; if (antes === hojeK()) return;
    c.ultimoContacto = hojeK(); await db.set('familia', c.id, c); if (Number(c.contactoCada)) toast('Registado: falaste com ' + c.name + ' hoje.'); setTimeout(() => { if (!disposed) paint(); }, 60);
  };
  main.addEventListener('click', onFalei);
  main.addEventListener('click', onClick);
  viewer.addEventListener('click', (e) => { if (e.target === viewer || e.target.tagName === 'IMG') viewer.hidden = true; });
  const onKey = (e) => { if (e.key === 'Escape' && !viewer.hidden) viewer.hidden = true; };
  document.addEventListener('keydown', onKey);

  $('#fam-file').addEventListener('change', async (e) => {
    const f = e.target.files[0];
    if (f) { photoData = await resizeImage(f); paintPhoto(); }
    e.target.value = '';
  });
  // Arrastar a fotografia grande, para pôr a cara onde se quer.
  const cx = $('#fam-detail'); let arr = null;
  cx.addEventListener('pointerdown', (e) => {
    const c = contacts.find((x) => x.id === st.sel); if (!c || !cx.classList.contains('has-photo') || e.target.closest('button, a, .fam-glass')) return;
    const im = new Image(); im.src = c.photo; arr = { c, im, x: e.clientX, y: e.clientY, px: c.px ?? 50, py: c.py ?? 30, id: e.pointerId }; cx.setPointerCapture(e.pointerId);
  });
  cx.addEventListener('pointermove', (e) => {
    if (!arr || e.pointerId !== arr.id || !arr.im.naturalWidth) return; const { im, c } = arr, w = cx.clientWidth, h = cx.clientHeight, k = Math.max(w / im.naturalWidth, h / im.naturalHeight), sx = im.naturalWidth * k - w, sy = im.naturalHeight * k - h;
    const vai = (v, d, s) => (s > 1 ? Math.min(100, Math.max(0, v - d / s * 100)) : v); c.px = vai(arr.px, e.clientX - arr.x, sx); c.py = vai(arr.py, e.clientY - arr.y, sy); arr.mexeu = true; cx.style.backgroundPosition = `${c.px}% ${c.py}%`;
  });
  const larga = async (e) => { if (!arr || e.pointerId !== arr.id) return; const { c, mexeu } = arr; arr = null; if (mexeu) await db.set('familia', c.id, { ...c, updated: new Date().toISOString() }); };
  cx.addEventListener('pointerup', larga); cx.addEventListener('pointercancel', larga);
  // «Escolher fotografia» na página da pessoa: um toque, sem abrir o editor.
  $('#fam-trocar-f').addEventListener('change', async (e) => {
    const f = e.target.files[0], c = contacts.find((x) => x.id === e.target.dataset.c); e.target.value = ''; if (!f || !c) return;
    try { const photo = await resizeImage(f); await db.set('familia', c.id, { ...c, photo, mini: false, px: 50, py: 30, updated: new Date().toISOString() }); if (disposed) return; await load(); toast('Fotografia guardada. Arrasta-a para a ajustar.'); } catch (x) { toast('Não consegui abrir essa fotografia.'); }
  });
  $('#fam-cancel').addEventListener('click', () => dlg.close());
  $('#fam-del').addEventListener('click', async () => {
    if (!editing || !confirm('Apagar ' + editing.name + ' dos contactos?')) return;
    await comAnular('Contacto apagado', () => db.del('familia', editing.id));
    st.sel = null; st.detail = false;
    dlg.close(); load();
  });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!form.reportValidity()) return;
    const bDay = Number(form.bDay.value) || null;
    const bMonth = Number(form.bMonth.value) || null;
    if ((bDay && !bMonth) || (!bDay && bMonth)) { alert('Escolhe o dia e o mês do aniversário (ou deixa os dois vazios).'); return; }
    if (bDay && bDay > new Date(2024, bMonth, 0).getDate()) { alert(MESES[bMonth - 1][0].toUpperCase() + MESES[bMonth - 1].slice(1) + ' não tem dia ' + bDay + '.'); return; }
    const cada = Number(form.falar.value) || 0;
    const c = {
      ...(editing || {}), contactoCada: cada, contactoDesde: cada ? (editing && editing.contactoCada && editing.contactoDesde) || hojeK() : null,
      id: editing ? editing.id : uid(),
      name: form.name.value.trim(), relation: form.relation.value.trim(), phone: form.phone.value.trim(),
      bDay, bMonth, bYear: Number(form.bYear.value) || null, notify: form.notify.value,
      notes: form.notes.value.trim(), photo: photoData, ...(editing && editing.photo === photoData ? {} : { px: 50, py: 30 }), mini: false, updated: new Date().toISOString()
    };
    await db.set('familia', c.id, c);
    st.sel = c.id; st.detail = true;
    dlg.close(); await load();
    notifyBirthdays();
  });

  load().then(async () => {
    if (!liga || disposed) return; st.fotos = 'vem'; paintCompleta(); const r = await trazFotos(liga); st.fotos = r ? '' : 'nao';
    if (r) { localStorage.setItem('fp-fam-sem', JSON.stringify(r.semIds)); st.feito = r; } if (!disposed) await load();
  });
  return () => {
    disposed = true;
    main.removeEventListener('click', onClick); main.removeEventListener('click', onFalei);
    document.removeEventListener('keydown', onKey);
    if (dlg.open) dlg.close();
  };
}
