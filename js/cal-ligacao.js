// Calendário do telemóvel: ligação de subscrição (os eventos aparecem sozinhos no Google Calendar ou no iPhone)
// e importação de calendários (.ics, ou o .zip que o Google exporta).
// A ligação é opcional. Os dados da sincronização vão cifrados; estes não podem ir, porque o Google tem de os ler.
// Só entram os eventos (e, se a pessoa quiser, os aniversários). Nunca o Diário nem a Saúde.
import { db } from './db.js';
import { icon } from './icones.js';
import { loadEventos, occursOn, emBloco, EV_COLORS, LEMBRETES } from './eventos.js';
import { syncApi, syncState, URL_BASE } from './sync.js';
import { abreZip, descodifica, semAcentos } from './tabela.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = (n) => String(n).padStart(2, '0');
const keyOf = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const mais = (k, n) => { const [y, m, d] = k.split('-').map(Number); return keyOf(new Date(y, m - 1, d + n)); };
const hash = (s) => { let a = 0x811c9dc5, b = 0x1000193; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 0x01000193); b = Math.imul(b ^ c, 0x5bd1e995); } return (a >>> 0).toString(36) + (b >>> 0).toString(36); };

// ---------- escrever ----------
const FUSO = ['BEGIN:VTIMEZONE', 'TZID:Europe/Lisbon', 'BEGIN:DAYLIGHT', 'TZOFFSETFROM:+0000', 'TZOFFSETTO:+0100', 'TZNAME:WEST', 'DTSTART:19960331T010000', 'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU', 'END:DAYLIGHT', 'BEGIN:STANDARD', 'TZOFFSETFROM:+0100', 'TZOFFSETTO:+0000', 'TZNAME:WET', 'DTSTART:19961027T020000', 'RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU', 'END:STANDARD', 'END:VTIMEZONE'];
const txt = (s) => String(s).replace(/[\\;,]/g, (c) => '\\' + c).replace(/\r?\n/g, '\\n');
// As linhas não podem passar 75 bytes; a continuação começa por um espaço.
const dobra = (l) => { const e = new TextEncoder(); let out = '', n = 0; for (const ch of l) { const t = e.encode(ch).length; if (n + t > 74) { out += '\r\n '; n = 1; } out += ch; n += t; } return out; };
const carimbo = (s) => new Date(s || 0).toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
export function icsFeed(eventos, anos = []) {
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//FortyPlanner//PT', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:FortyPlanner', 'X-WR-TIMEZONE:Europe/Lisbon', 'REFRESH-INTERVAL;VALUE=DURATION:PT1H', 'X-PUBLISHED-TTL:PT1H', ...FUSO];
  for (const e of [...eventos].sort((a, b) => String(a.id).localeCompare(String(b.id)))) {
    const dia = e.allDay || !e.start; const d8 = (k) => k.replace(/-/g, ''); const h = (t) => 'T' + t.replace(':', '') + '00';
    let ini = e.date; for (let i = 0; i < 400 && !occursOn(e, ini); i++) ini = mais(ini, 1);
    if (!occursOn(e, ini)) continue;
    const bloco = emBloco(e) && !(e.skip || []).length; // férias: um só evento seguido, não um por dia
    const dt = (nome, k, t) => (dia ? `${nome};VALUE=DATE:${d8(k)}` : `${nome};TZID=Europe/Lisbon:${d8(k)}${h(t)}`);
    L.push('BEGIN:VEVENT', 'UID:fp-ev-' + e.id + '@fortyplanner', 'DTSTAMP:' + carimbo(e.updated || e.created), dt('DTSTART', ini, e.start), dia ? dt('DTEND', mais(bloco ? e.until : ini, 1)) : dt('DTEND', ini, e.end && e.end > e.start ? e.end : e.start), 'SUMMARY:' + txt(e.title || 'Evento'));
    if (e.notes) L.push('DESCRIPTION:' + txt(e.notes));
    const n = Number(e.date.slice(8));
    // Dia 29, 30 ou 31: nos meses mais curtos conta o último dia, como na app.
    const rr = { daily: 'FREQ=DAILY', weekdays: 'FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR', weekly: 'FREQ=WEEKLY', yearly: 'FREQ=YEARLY', monthly: n > 28 ? `FREQ=MONTHLY;BYMONTHDAY=${[28, 29, 30, 31].filter((x) => x <= n).join(',')};BYSETPOS=-1` : 'FREQ=MONTHLY' }[e.repeat];
    if (rr && !bloco) { L.push('RRULE:' + rr + (e.until ? ';UNTIL=' + d8(e.until) + (dia ? '' : 'T235959Z') : '')); for (const k of (e.skip || []).filter((k) => k > ini)) L.push(dt('EXDATE', k, e.start)); }
    L.push('END:VEVENT');
  }
  for (const c of anos) { const y = c.bYear || 2000, k = `${y}-${pad(c.bMonth)}-${pad(c.bDay)}`; L.push('BEGIN:VEVENT', 'UID:fp-anos-' + c.id + '@fortyplanner', 'DTSTAMP:20260101T000000Z', 'DTSTART;VALUE=DATE:' + k.replace(/-/g, ''), 'DTEND;VALUE=DATE:' + mais(k, 1).replace(/-/g, ''), 'SUMMARY:' + txt('Aniversário: ' + c.name), 'RRULE:FREQ=YEARLY', 'TRANSP:TRANSPARENT', 'END:VEVENT'); }
  L.push('END:VCALENDAR'); return L.map(dobra).join('\r\n') + '\r\n';
}

// ---------- ligação ----------
const cfgFeed = () => db.get('settings', 'cal-feed').catch(() => null);
export const feedUrl = (t) => `${URL_BASE}/functions/v1/planner-ics/${t}.ics`;
const novoToken = () => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
async function envia(cfg) {
  const anos = cfg.anos ? (await db.all('familia')).map(([, c]) => c).filter((c) => c && c.name && c.bDay && c.bMonth) : [];
  const ics = icsFeed(await loadEventos(), anos); const h = hash(cfg.token + ics); if (localStorage.getItem('fp-cal-feed') === h) return false;
  await syncApi('/rest/v1/planner_ics_feed?on_conflict=user_id', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: { token: cfg.token, ics, updated_at: new Date().toISOString() } });
  localStorage.setItem('fp-cal-feed', h); return true;
}
// Mantém a ligação em dia: corre no arranque e sempre que um evento muda.
let tm;
export function manterFeed(ms = 4000) { clearTimeout(tm); tm = setTimeout(async () => { try { const c = await cfgFeed(); if (c && c.on && syncState().signedIn) await envia(c); } catch (e) { /* sem rede: tenta na próxima */ } }, ms); }

// ---------- ler .ics ----------
const DIAS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
const localDe = (d) => ({ k: keyOf(d), t: pad(d.getHours()) + ':' + pad(d.getMinutes()) });
function emFuso(k, t, tz) {
  // Hora de parede noutro fuso → hora deste aparelho.
  try {
    const u = Date.parse(`${k}T${t}:00Z`); const f = new Intl.DateTimeFormat('en-CA', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
    const p = Object.fromEntries(f.formatToParts(new Date(u)).map((x) => [x.type, x.value])); const dif = Date.parse(`${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:00Z`) - u;
    return localDe(new Date(u - dif));
  } catch (e) { return { k, t }; }
}
function quando(v, par = '') {
  const m = String(v).match(/^(\d{4})(\d\d)(\d\d)(?:T(\d\d)(\d\d)\d\d(Z)?)?/); if (!m) return null; const k = `${m[1]}-${m[2]}-${m[3]}`; if (!m[4]) return { k, t: '' };
  const t = m[4] + ':' + m[5]; if (m[6]) return localDe(new Date(`${k}T${t}:00Z`));
  const tz = (par.match(/TZID="?([^";:]+)/) || [])[1]; return tz && tz !== Intl.DateTimeFormat().resolvedOptions().timeZone && tz !== 'Europe/Lisbon' ? emFuso(k, t, tz) : { k, t };
}
export function lerIcs(texto, hoje = keyOf(new Date())) {
  const un = (s) => s.replace(/\\n/gi, '\n').replace(/\\([\\;,])/g, '$1'); const evs = []; let e = null, alarme = false;
  for (const l of texto.replace(/\r?\n[ \t]/g, '').split(/\r?\n/)) {
    const m = l.match(/^([A-Z-]+)((?:;[^:"]*(?:"[^"]*")?[^:"]*)*):(.*)$/i); if (!m) continue; const [, n0, par, v] = m; const n = n0.toUpperCase();
    if (n === 'BEGIN' && v === 'VEVENT') { e = { ex: [], cor: 0 }; continue; } if (!e) continue;
    if (n === 'BEGIN' && v === 'VALARM') { alarme = true; continue; } if (n === 'END' && v === 'VALARM') { alarme = false; continue; }
    if (n === 'END' && v === 'VEVENT') { if (e.ini) evs.push(e); e = null; continue; }
    if (alarme) { if (n === 'TRIGGER' && e.alarme == null) { const a = v.match(/^-P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?)?/); e.alarme = a ? (a[1] || 0) * 10080 + (a[2] || 0) * 1440 + (a[3] || 0) * 60 + Number(a[4] || 0) : /^-?PT0/.test(v) ? 0 : null; } continue; }
    if (n === 'UID') e.uid = v; else if (n === 'SUMMARY') e.titulo = un(v).trim(); else if (n === 'DESCRIPTION') e.desc = un(v).replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '').trim(); else if (n === 'LOCATION') e.local = un(v).trim();
    else if (n === 'DTSTART') e.ini = quando(v, par); else if (n === 'DTEND') e.fim = quando(v, par); else if (n === 'RRULE') e.rr = Object.fromEntries(v.split(';').map((x) => x.split('=')));
    else if (n === 'EXDATE') v.split(',').forEach((x) => { const q = quando(x, par); if (q) e.ex.push(q.k); }); else if (n === 'RECURRENCE-ID') e.rec = quando(v, par)?.k; else if (n === 'STATUS') e.st = v.toUpperCase();
  }
  // Uma ocorrência alterada à parte: sai da série e entra sozinha.
  evs.filter((x) => x.rec).forEach((x) => { const s = evs.find((y) => y.uid === x.uid && !y.rec); if (s) s.ex.push(x.rec); });
  const out = []; const fimAno = mais(hoje, 366);
  for (const x of evs) {
    if (x.st === 'CANCELLED') continue; const uid = x.uid || x.titulo + x.ini.k + x.ini.t; const proprio = uid.match(/^fp-ev-(.+)@fortyplanner$/);
    const dia = !x.ini.t; const mins = LEMBRETES.map((l) => l[0]).filter((v) => v >= 0);
    const base = { title: (x.titulo || 'Sem título').slice(0, 160), date: x.ini.k, start: x.ini.t, end: dia ? '' : x.fim && x.fim.k === x.ini.k ? x.fim.t : x.fim ? '23:59' : '', allDay: dia, remind: x.alarme == null ? -1 : mins.reduce((a, b) => (Math.abs(b - x.alarme) < Math.abs(a - x.alarme) ? b : a)), sound: true, repeat: 'none', until: null, skip: x.ex, color: EV_COLORS[parseInt(hash(semAcentos(x.titulo)).slice(0, 5), 36) % EV_COLORS.length], notes: [x.local, x.desc].filter(Boolean).join('\n').slice(0, 1000) };
    const poe = (extra, suf = '') => { const y = { ...base, ...extra }; y.id = proprio && !suf && !x.rec ? proprio[1] : 'ics-' + hash(uid + (x.rec || '') + suf); out.push(y); };
    if (!x.rr) {
      // Vários dias inteiros seguidos (férias): repete todos os dias até ao último.
      const ult = dia && x.fim ? mais(x.fim.k, -1) : x.ini.k; poe(ult > x.ini.k ? { repeat: 'daily', until: ult, seguido: true } : {}); continue;
    }
    const r = x.rr, cada = Number(r.INTERVAL) || 1; const by = (r.BYDAY || '').split(',').filter(Boolean);
    const rep = { DAILY: 'daily', WEEKLY: 'weekly', MONTHLY: 'monthly', YEARLY: 'yearly' }[r.FREQ]; let until = r.UNTIL ? quando(r.UNTIL)?.k || null : null;
    if (!rep) { poe({}); continue; }
    const s0 = new Date(x.ini.k + 'T12:00'); const inicioSemana = mais(x.ini.k, -((s0.getDay() + 6) % 7));
    // Quando acontece? Serve para «N vezes» e para ritmos que a app não tem (de 2 em 2 semanas, 2.ª terça do mês…).
    const calha = (k) => {
      const d = new Date(k + 'T12:00'), dw = DIAS[d.getDay()]; const dif = Math.round((d - s0) / 864e5);
      if (rep === 'daily') return dif % cada === 0 && (!by.length || by.includes(dw));
      if (rep === 'weekly') return Math.floor(Math.round((d - new Date(inicioSemana + 'T12:00')) / 864e5) / 7) % cada === 0 && (by.length ? by.includes(dw) : d.getDay() === s0.getDay());
      const nm = (d.getFullYear() - s0.getFullYear()) * 12 + d.getMonth() - s0.getMonth(); const ult = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
      if (rep === 'yearly') return (d.getFullYear() - s0.getFullYear()) % cada === 0 && d.getMonth() === s0.getMonth() && d.getDate() === s0.getDate();
      if (nm % cada) return false; if (by.length) return by.some((b) => { const q = b.match(/^(-?\d)?(\w\w)$/); return q && q[2] === dw && (!q[1] || (Number(q[1]) > 0 ? Math.ceil(d.getDate() / 7) === Number(q[1]) : Math.ceil((ult - d.getDate() + 1) / 7) === -Number(q[1]))); });
      return d.getDate() === Number(r.BYMONTHDAY || s0.getDate());
    };
    if (r.COUNT) { let n = Number(r.COUNT), k = x.ini.k; for (let i = 0; i < 4000 && n > 0; i++) { if (calha(k)) { n--; until = k; } k = mais(k, 1); } }
    const uteis = rep === 'weekly' && by.length === 5 && ['MO', 'TU', 'WE', 'TH', 'FR'].every((d) => by.includes(d));
    if (cada === 1 && uteis) poe({ repeat: 'weekdays', until });
    else if (cada === 1 && rep === 'weekly' && by.length > 1) by.forEach((b, i) => { let k = x.ini.k; while (DIAS[new Date(k + 'T12:00').getDay()] !== b) k = mais(k, 1); poe({ repeat: 'weekly', date: k, until }, i ? '|' + b : ''); });
    else if (cada === 1 && (!by.length || (rep === 'weekly' && by[0] === DIAS[s0.getDay()])) && !/,|-/.test(r.BYMONTHDAY || '')) poe({ repeat: rep, until });
    else { let k = x.ini.k > hoje ? x.ini.k : hoje, n = 0; for (; k <= fimAno && n < 60 && (!until || k <= until); k = mais(k, 1)) if (calha(k) && !x.ex.includes(k)) { poe({ date: k, skip: [] }, '|' + k); n++; } }
  }
  return out;
}
const acabou = (e, hoje) => (e.repeat === 'none' ? e.date < hoje : !!e.until && e.until < hoje);

// ---------- janela ----------
export function openLigacao({ onDone } = {}) {
  const d = document.createElement('dialog'); d.className = 'ig-dialog card lx-dialog dx-dlg cl-dlg'; d.setAttribute('aria-label', 'Ligar ao calendário do telemóvel'); document.body.appendChild(d); d.addEventListener('close', () => setTimeout(() => d.remove(), 300));
  let msg = '', erro = '', novos = null, busy = false;
  const pinta = async () => {
    const c = await cfgFeed(); const on = !!(c && c.on), dentro = syncState().signedIn; const url = on ? feedUrl(c.token) : '';
    d.innerHTML = `<form class="lx-cf" onsubmit="return false"><h2>Calendário do telemóvel</h2>
      <section class="cl-box"><div class="push-row"><div><h3>Mostrar os meus eventos no telemóvel</h3><p class="hint">Os eventos da app aparecem no Google Calendar e atualizam-se sozinhos.</p></div><button type="button" class="switch ${on ? 'on' : ''}" role="switch" aria-checked="${on}" aria-label="Mostrar os meus eventos no telemóvel" data-a="liga" ${busy || !dentro ? 'disabled' : ''}><i></i></button></div>
      ${!dentro ? '<p class="hint">Primeiro entra na Sincronização.</p>' : on ? `<ol class="cl-passos"><li>No computador, carrega em <b>Juntar ao Google Calendar</b> e confirma. Só uma vez.</li><li>No telemóvel aparece sozinho, na conta Google com que confirmaste.</li></ol>
        <div class="cl-b"><a class="btn" href="https://calendar.google.com/calendar/render?cid=${encodeURIComponent(url.replace(/^https/, 'webcal'))}" target="_blank" rel="noopener noreferrer">Juntar ao Google Calendar</a><button type="button" class="btn ghost" data-a="copia">Copiar a ligação</button></div>
        <label class="ig-inline"><input type="checkbox" data-anos ${c.anos ? 'checked' : ''}> Incluir os aniversários da Família</label>
        <p class="hint">O Google decide quando atualiza: pode demorar algumas horas, até um dia. Os lembretes continuam a vir da app.</p>
        <p class="hint">${icon('cadeado')} Quem tiver esta ligação vê os teus eventos, por isso não a partilhes. <button type="button" class="cl-lk" data-a="troca">Criar uma nova e anular esta</button></p>` : '<p class="hint">Ao contrário do resto, estes eventos ficam sem cifra na tua conta, porque o Google precisa de os ler. O Diário e a Saúde nunca entram. Podes desligar quando quiseres.</p>'}</section>
      <section class="cl-box"><h3>Trazer eventos para a app</h3><p class="hint">Um ficheiro .ics, ou o .zip que o Google Calendar cria em Definições, «Importar e exportar».</p>
      ${novos ? `<p class="cl-n"><b>${novos.lista.length}</b> ${novos.lista.length === 1 ? 'evento novo' : 'eventos novos'}${novos.velhos ? `, ${novos.velhos} já cá ${novos.velhos === 1 ? 'estava' : 'estavam'}` : ''}${novos.passados ? `, ${novos.passados} já ${novos.passados === 1 ? 'passou' : 'passaram'} e ${novos.passados === 1 ? 'fica' : 'ficam'} de fora` : ''}.</p><ul class="cl-l">${novos.lista.slice(0, 6).map((e) => `<li><b>${esc(e.title)}</b><small>${esc(e.date.split('-').reverse().join('/'))}${e.start ? ' · ' + e.start : ''}</small></li>`).join('')}${novos.lista.length > 6 ? `<li><small>e mais ${novos.lista.length - 6}</small></li>` : ''}</ul><div class="cl-b">${novos.lista.length ? `<button type="button" class="btn" data-a="guarda">Juntar à agenda</button>` : ''}<button type="button" class="btn ghost" data-a="limpa">Outro ficheiro</button></div>` : `<label class="btn ghost cl-f">Escolher ficheiro<input type="file" class="sr-only" accept=".ics,.zip,text/calendar"></label>`}</section>
      ${erro ? `<p class="dx-erro" role="alert">${esc(erro)}</p>` : msg ? `<p class="cl-ok" role="status">${esc(msg)}</p>` : ''}
      <div class="ig-dlg-actions"><span class="spacer"></span><button type="button" class="btn ghost" data-a="fechar">Fechar</button></div></form>`;
  };
  const tenta = async (fn) => { busy = true; erro = ''; msg = ''; try { await fn(); } catch (e) { erro = e instanceof TypeError ? 'Sem ligação à internet.' : 'Não consegui agora. Tenta outra vez daqui a pouco.'; } busy = false; await pinta(); };
  const liga = async (c) => { await envia(c); await db.set('settings', 'cal-feed', c); };
  async function abre(file) {
    erro = ''; msg = '';
    try {
      if (file.size > 25e6) throw 0; const buf = await file.arrayBuffer(); const b = new Uint8Array(buf, 0, Math.min(4, buf.byteLength)); let textos;
      if (b[0] === 0x50 && b[1] === 0x4b) { const z = await abreZip(buf); textos = await Promise.all(z.nomes.filter((n) => /\.ics$/i.test(n)).map((n) => z.texto(n))); } else textos = [descodifica(buf)];
      if (!textos.some((t) => /BEGIN:VCALENDAR/i.test(t))) throw 0;
      const hoje = keyOf(new Date()); const ids = new Set((await loadEventos()).map((e) => e.id)); const vistos = new Set(); const todos = textos.flatMap((t) => lerIcs(t, hoje)).filter((e) => !vistos.has(e.id) && vistos.add(e.id));
      const vivos = todos.filter((e) => !acabou(e, hoje)); novos = { lista: vivos.filter((e) => !ids.has(e.id)).sort((x, y) => x.date.localeCompare(y.date)), velhos: vivos.filter((e) => ids.has(e.id)).length, passados: todos.length - vivos.length };
    } catch (e) { novos = null; erro = 'Este ficheiro não é um calendário (.ics).'; }
    pinta();
  }
  d.addEventListener('change', async (e) => {
    if (e.target.type === 'file') { if (e.target.files[0]) abre(e.target.files[0]); return; }
    if ('anos' in e.target.dataset) { const v = e.target.checked; tenta(async () => { await liga({ ...(await cfgFeed()), anos: v }); msg = v ? 'Aniversários incluídos.' : 'Aniversários retirados.'; }); }
  });
  d.addEventListener('click', async (e) => {
    const a = e.target.closest('[data-a]')?.dataset.a; if (!a) return;
    if (a === 'fechar') d.close();
    if (a === 'limpa') { novos = null; msg = ''; pinta(); }
    if (a === 'liga') tenta(async () => { const c = await cfgFeed(); if (c && c.on) { await syncApi('/rest/v1/planner_ics_feed?token=eq.' + c.token, { method: 'DELETE' }); await db.set('settings', 'cal-feed', { on: false, anos: !!c.anos }); localStorage.removeItem('fp-cal-feed'); msg = 'Desligado. A ligação deixou de funcionar.'; } else await liga({ on: true, token: novoToken(), anos: !!(c && c.anos) }); });
    if (a === 'troca') { if (!confirm('A ligação atual deixa de funcionar e tens de juntar a nova ao Google Calendar. Continuar?')) return; tenta(async () => { await liga({ ...(await cfgFeed()), on: true, token: novoToken() }); msg = 'Ligação nova criada.'; }); }
    if (a === 'copia') { try { await navigator.clipboard.writeText(feedUrl((await cfgFeed()).token)); msg = 'Ligação copiada.'; } catch (x) { erro = 'Não consegui copiar.'; } pinta(); }
    if (a === 'guarda') { const xs = novos.lista; const agora = new Date().toISOString(); for (const x of xs) await db.set('settings', 'evento:' + x.id, { ...x, created: agora, updated: agora }); novos = null; msg = xs.length === 1 ? '1 evento juntado à agenda.' : xs.length + ' eventos juntados à agenda.'; window.dispatchEvent(new CustomEvent('fp-eventos')); onDone?.(); pinta(); }
  });
  pinta().then(() => d.showModal());
}
