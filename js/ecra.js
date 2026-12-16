// Modo Ecrã (TV): painel escuro em vidro fosco, um ecrã por área (Hoje, Trabalho, Instagram, Leitura),
// a rodar sozinho. Topo com saudação, a Angel ao centro, «precisam de ti», tempo com qualidade do ar e relógio.
// Saúde é privada: no ecrã só aparecem contagens, nunca nomes de medicamentos ou especialidades.
import { db } from './db.js';
import { saudeAlerts } from './saude.js';
import { holidays } from './calendario.js';
import { eventosDoDia } from './eventos.js';
import { getFoco, remaining, startFoco, pauseFoco } from './foco.js';

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const DIAS = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
const SCREENS = [['hoje', 'Hoje'], ['trabalho', 'Trabalho'], ['instagram', 'Instagram'], ['leitura', 'Leitura']];
const ROTATE_MS = 25000;

const pad = (n) => String(n).padStart(2, '0');
const keyOf = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const fromKey = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (k, n) => { const d = fromKey(k); d.setDate(d.getDate() + n); return keyOf(d); };
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const curto = (k) => { const d = fromKey(k); return d.getDate() + ' ' + MESES[d.getMonth()].slice(0, 3); };
const fmt = (n) => Number(n || 0).toLocaleString('pt-PT');
const greet = (h) => h < 6 ? 'Boa noite' : h < 13 ? 'Bom dia' : h < 20 ? 'Boa tarde' : 'Boa noite';
const plural = (n, a, b) => n + ' ' + (n === 1 ? a : b);
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// Ícones desenhados para o FortyPlanner (traço fino, cantos redondos).
const P = {
  close: 'M6 6l12 12M18 6L6 18',
  play: 'M8 5.5v13l10.5-6.5z',
  pause: 'M8 5v14M16 5v14',
  rotate: 'M4.5 12a7.5 7.5 0 0 1 13-5.1M19.5 12a7.5 7.5 0 0 1-13 5.1M17.5 3.5v3.6h-3.6M6.5 20.5v-3.6h3.6',
  alert: 'M12 3.5l9 16H3zM12 10v4.2M12 17.2v.1',
  task: 'M5 12.5l4 4 10-10',
  post: 'M4.5 6.5a2 2 0 0 1 2-2h11a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2h-11a2 2 0 0 1-2-2zM9.5 9.5a1 1 0 1 0 0 .1M19.5 15l-4.5-4.5-8 9',
  heart: 'M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.6 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z',
  cake: 'M4.5 20.5h15v-7a2 2 0 0 0-2-2h-11a2 2 0 0 0-2 2zM4.5 15.5c2.5 1.5 5 1.5 7.5 0s5-1.5 7.5 0M12 11.5V8M12 5.5v.1',
  pin: 'M14.5 4.5l5 5-3 1-3.5 3.5.5 4-1.5 1.5-7-7L6.5 11l4 .5L14 8z M8.5 15.5l-4 4',
  flag: 'M5.5 20.5v-16M5.5 5h11l-2 4 2 4h-11',
  book: 'M5 5.5A1.5 1.5 0 0 1 6.5 4H19v14H6.5A1.5 1.5 0 0 0 5 19.5zM5 19.5A1.5 1.5 0 0 0 6.5 21H19',
  timer: 'M12 21a7.5 7.5 0 1 0 0-15 7.5 7.5 0 0 0 0 15zM12 9.5v4l2.5 1.5M9.5 2.5h5',
  star: 'M12 3.8l2.5 5.1 5.6.8-4 4 .9 5.6-5-2.7-5 2.7.9-5.6-4-4 5.6-.8z'
};
const ic = (k, cls = '') => `<svg class="ec-ic ${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="${P[k]}"></path></svg>`;

// Tempo: ícone próprio a partir do código WMO.
function weatherIcon(code) {
  const sun = '<circle cx="16" cy="13" r="5" class="sun"></circle>';
  const cloud = '<path class="cl" d="M9 26h15.5a5.5 5.5 0 0 0 0-11 7.5 7.5 0 0 0-14.3 2A4.5 4.5 0 0 0 9 26z"></path>';
  const rain = '<path class="rn" d="M12 29l-1.5 3M17.5 29L16 32M23 29l-1.5 3"></path>';
  const snow = '<path class="rn" d="M12 30.5v.1M17.5 31v.1M23 30.5v.1"></path>';
  const bolt = '<path class="bt" d="M18 26l-3 5h4l-2 4"></path>';
  let inner = sun;
  if (code === 1 || code === 2) inner = sun + cloud;
  else if (code === 3 || code === 45 || code === 48) inner = cloud;
  else if (code >= 51 && code <= 67 || code >= 80 && code <= 82) inner = cloud + rain;
  else if (code >= 71 && code <= 77) inner = cloud + snow;
  else if (code >= 95) inner = cloud + bolt;
  return `<svg class="ec-wx" viewBox="0 0 36 36" aria-hidden="true">${inner}</svg>`;
}
const TEMPO = { 0: 'Céu limpo', 1: 'Pouco nublado', 2: 'Parcialmente nublado', 3: 'Nublado', 45: 'Nevoeiro', 48: 'Nevoeiro', 51: 'Chuvisco', 53: 'Chuvisco', 55: 'Chuvisco', 61: 'Chuva fraca', 63: 'Chuva', 65: 'Chuva forte', 80: 'Aguaceiros', 81: 'Aguaceiros', 82: 'Aguaceiros fortes', 95: 'Trovoada', 96: 'Trovoada', 99: 'Trovoada', 71: 'Neve', 73: 'Neve', 75: 'Neve' };

// Tempo e qualidade do ar em Lisboa (Open-Meteo, grátis e sem conta). Guardado 30 minutos.
async function weather() {
  try { const c = JSON.parse(localStorage.getItem('fp-tempo-ec') || 'null'); if (c && Date.now() - c.at < 30 * 60 * 1000) return c.data; } catch (e) { /* ignora */ }
  const get = (u) => fetch(u).then((r) => r.ok ? r.json() : null).catch(() => null);
  const [w, a] = await Promise.all([
    get('https://api.open-meteo.com/v1/forecast?latitude=38.72&longitude=-9.14&current=temperature_2m,weather_code&daily=temperature_2m_max,temperature_2m_min&timezone=Europe%2FLisbon&forecast_days=1'),
    get('https://air-quality-api.open-meteo.com/v1/air-quality?latitude=38.72&longitude=-9.14&current=european_aqi&timezone=Europe%2FLisbon')
  ]);
  if (!w || !w.current) return null;
  const data = { t: Math.round(w.current.temperature_2m), code: w.current.weather_code, max: Math.round(w.daily.temperature_2m_max[0]), min: Math.round(w.daily.temperature_2m_min[0]), aqi: a && a.current ? Math.round(a.current.european_aqi) : null };
  localStorage.setItem('fp-tempo-ec', JSON.stringify({ at: Date.now(), data }));
  return data;
}
const aqiLabel = (v) => v == null ? '' : v <= 20 ? 'ar bom' : v <= 40 ? 'ar razoável' : v <= 60 ? 'ar moderado' : v <= 80 ? 'ar fraco' : 'ar mau';

function nextBirthday(c, today) {
  if (!c.bMonth || !c.bDay) return null;
  const t = fromKey(today);
  const at = (y) => new Date(y, c.bMonth - 1, Math.min(c.bDay, new Date(y, c.bMonth, 0).getDate()));
  let d = at(t.getFullYear()); if (d < t) d = at(t.getFullYear() + 1);
  return keyOf(d);
}

async function gather() {
  const today = keyOf(new Date());
  const year = today.slice(0, 4);
  const all = (s) => db.all(s).catch(() => []);
  const [tasksR, igR, famR, diarioR, setR, livR] = await Promise.all(['trabalho', 'instagram', 'familia', 'diario', 'settings', 'livros'].map(all));
  const S = new Map(setR);
  const tasks = tasksR.map(([, v]) => v);
  const plan = (x) => x.plan || x.due || x.assigned;
  const prio = { Alta: 0, 'Média': 1, Baixa: 2 };
  const open = tasks.filter((t) => t.status !== 'done');
  const hoje = open.filter((t) => plan(t) && plan(t) <= today).sort((a, b) => (prio[a.priority] ?? 1) - (prio[b.priority] ?? 1));
  const atrasadas = open.filter((t) => t.due && t.due < today);
  const weekAgo = addDays(today, -6);
  const feitas7 = tasks.filter((t) => t.status === 'done' && (t.doneDate || '') >= weekAgo).sort((a, b) => (b.doneDate || '').localeCompare(a.doneDate || ''));
  const posts = igR.filter(([k]) => !String(k).includes(':')).map(([, v]) => v);
  const up = posts.filter((p) => p.date >= today && p.status !== 'Publicado').sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  const pub30 = posts.filter((p) => p.status === 'Publicado' && p.date >= addDays(today, -29) && p.date <= today);
  const contas = igR.filter(([k]) => String(k).startsWith('conta:')).map(([, v]) => v).filter((c) => c && c.date && c.followers != null).sort((a, b) => a.date.localeCompare(b.date));
  const fam = famR.map(([, v]) => v);
  const anosHoje = fam.filter((c) => nextBirthday(c, today) === today);
  const proxAnos = fam.map((c) => ({ c, k: nextBirthday(c, today) })).filter((x) => x.k).sort((a, b) => a.k.localeCompare(b.k)).slice(0, 3);
  const words = {};
  diarioR.forEach(([k, v]) => { words[k] = (String(v.text || '').match(/[\p{L}\p{N}]+/gu) || []).length; });
  const pick = (p) => setR.filter(([k]) => String(k).startsWith(p)).map(([, v]) => v);
  const objetivos = pick('objetivo:');
  const habitos = pick('habito:');
  const feitos = {};
  setR.forEach(([k, v]) => { if (String(k).startsWith('hfeito:')) feitos[k.slice(7)] = v; });
  const evAll = pick('evento:').filter((e) => e && e.date);
  const calNotes = eventosDoDia(evAll, today);
  const evProx = [];
  for (let i = 1; i <= 14 && evProx.length < 4; i++) { const k = addDays(today, i); eventosDoDia(evAll, k).forEach((e) => evProx.push({ e, k })); }
  const fer = holidays(Number(year), { carnaval: S.get('cal-carnaval') !== false, lisboa: S.get('cal-lisboa') !== false })[today] || null;
  let saude = { consultas: [], late: [] };
  try { saude = await saudeAlerts(); } catch (e) { /* sem saúde */ }
  const books = livR.filter(([k]) => !String(k).includes(':')).map(([, v]) => v);
  const focoHoje = S.get('foco:' + today) || { min: 0, n: 0 };
  return { today, year, tasks, open, hoje, atrasadas, feitas7, up, pub30, contas, anosHoje, proxAnos, words, objetivos, habitos, feitos, calNotes, evProx, fer, saude, books, focoHoje, nome: S.get('nome') || '', livrosMeta: Number(S.get('livros-meta')) || 12, igMeta: Number(S.get('ig-meta-seguidores')) || 0 };
}

const goalPct = (g) => g.steps && g.steps.length ? Math.round(g.steps.filter((s) => s.done).length / g.steps.length * 100) : (g.target ? Math.min(100, Math.round((g.current || 0) / g.target * 100)) : 0);
const habitOn = (h, k) => !h.days || h.days.length === 0 || h.days.includes(fromKey(k).getDay());
function habitPct(d, k) {
  let due = 0, done = 0;
  d.habitos.forEach((h) => { if (habitOn(h, k)) { const g = h.goal || 1; due += g; done += Math.min(g, d.feitos[k + ':' + h.id] || 0); } });
  return due ? Math.round(done / due * 100) : null;
}

const ring = (pct, size = 'm') => `<svg viewBox="0 0 44 44" class="ec-ring ${size}" aria-hidden="true"><circle cx="22" cy="22" r="18" class="bg"></circle><circle cx="22" cy="22" r="18" class="fg" stroke-dasharray="${(Math.max(0, Math.min(100, pct)) / 100 * 113.1).toFixed(1)} 113.1"></circle></svg>`;

// Barras verticais (série diária ou mensal).
function bars(series, label) {
  const max = Math.max(1, ...series.map((s) => s.v || 0));
  const w = 600, h = 200, n = series.length, bw = w / n;
  const r = series.map((s, i) => {
    const bh = s.v ? Math.max(6, s.v / max * (h - 8)) : 4;
    return `<rect x="${(i * bw + bw * 0.22).toFixed(1)}" y="${(h - bh).toFixed(1)}" width="${(bw * 0.56).toFixed(1)}" height="${bh.toFixed(1)}" rx="${Math.min(6, bw * 0.28).toFixed(1)}" class="${s.v ? 'on' : ''}${s.now ? ' now' : ''}" style="--i:${i}"><title>${esc(s.t)}: ${s.label ?? s.v}</title></rect>`;
  }).join('');
  return `<svg class="ec-bars" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" role="img" aria-label="${esc(label)}"><defs><linearGradient id="ec-bar-g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--ec-acc)"></stop><stop offset="1" stop-color="var(--ec-acc)" stop-opacity=".35"></stop></linearGradient></defs>${r}</svg>`;
}

// Linha suave com área e ponto final a brilhar (seguidores).
function line(points, label) {
  const w = 600, h = 220;
  if (points.length < 2) return `<div class="ec-empty">${points.length ? 'Regista mais um dia de seguidores para veres a curva.' : 'Ainda sem números de seguidores. Regista-os no Instagram, separador Números.'}</div>`;
  const vs = points.map((p) => p.v); const mn = Math.min(...vs), mx = Math.max(...vs);
  const t0 = fromKey(points[0].k).getTime(), t1 = fromKey(points[points.length - 1].k).getTime();
  const xy = points.map((p) => [((fromKey(p.k).getTime() - t0) / Math.max(1, t1 - t0)) * (w - 16) + 8, h - 18 - (mx === mn ? 0.5 : (p.v - mn) / (mx - mn)) * (h - 50)]);
  let d = `M${xy[0][0].toFixed(1)} ${xy[0][1].toFixed(1)}`;
  for (let i = 1; i < xy.length; i++) { const [x0, y0] = xy[i - 1], [x1, y1] = xy[i]; const cx = (x0 + x1) / 2; d += ` C${cx.toFixed(1)} ${y0.toFixed(1)} ${cx.toFixed(1)} ${y1.toFixed(1)} ${x1.toFixed(1)} ${y1.toFixed(1)}`; }
  const [lx, ly] = xy[xy.length - 1];
  return `<svg class="ec-line" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" role="img" aria-label="${esc(label)}"><defs><linearGradient id="ec-area-g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--ec-acc)" stop-opacity=".38"></stop><stop offset="1" stop-color="var(--ec-acc)" stop-opacity="0"></stop></linearGradient></defs>
    <path d="${d} L${lx.toFixed(1)} ${h} L${xy[0][0].toFixed(1)} ${h}Z" fill="url(#ec-area-g)"></path><path d="${d}" class="ln" vector-effect="non-scaling-stroke"></path></svg>
    <i class="ec-dot" style="left:${(lx / w * 100).toFixed(2)}%;top:${(ly / h * 100).toFixed(2)}%"></i>`;
}

export function openEcra() {
  if (document.querySelector('.ec')) return;
  const el = document.createElement('div');
  el.className = 'ec'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Modo Ecrã');
  document.body.appendChild(el);
  document.body.classList.add('screen-mode', 'ec-open');
  let data = null, wx = null, idx = Math.max(0, SCREENS.findIndex((s) => s[0] === sessionStorage.getItem('fp-ec-screen')));
  let auto = localStorage.getItem('fp-ec-auto') !== 'off';
  let range = { hoje: 30, instagram: 30 };
  let rotT = null, clockT = null, dataT = null, wake = null, needOpen = false, closed = false;
  const $ = (s) => el.querySelector(s);

  const needs = () => {
    if (!data) return [];
    const n = [];
    if (data.atrasadas.length) n.push(['alert', plural(data.atrasadas.length, 'tarefa atrasada', 'tarefas atrasadas'), data.atrasadas.slice(0, 3).map((t) => t.title).join(' · '), 'trabalho']);
    if (data.saude.late.length) n.push(['heart', plural(data.saude.late.length, 'toma por marcar', 'tomas por marcar'), 'Abre a Saúde para marcar', 'saude']);
    data.saude.consultas.forEach((c) => n.push(['heart', 'Consulta ' + (c.date === data.today ? 'hoje' : 'amanhã'), 'Às ' + c.time, 'saude']));
    data.anosHoje.forEach((c) => n.push(['cake', esc(c.name) + ' faz anos hoje', 'Liga ou manda mensagem', 'familia']));
    data.up.filter((p) => p.date === data.today && p.status !== 'Agendado').forEach((p) => n.push(['post', 'Publicação às ' + p.time + ' ainda em ' + p.status.toLowerCase(), (p.caption || '').slice(0, 60), 'instagram']));
    return n;
  };

  function head() {
    const now = new Date();
    const n = needs();
    return `<header class="ec-top">
      <div class="ec-hello"><span class="ec-date">${DIAS[now.getDay()]}, ${now.getDate()} de ${MESES[now.getMonth()]}</span><h1>${greet(now.getHours())}${data.nome ? ', ' + esc(data.nome) : ''}</h1></div>
      <button class="ec-orb" id="ec-orb" aria-label="Falar com a Angel"><span></span></button>
      <div class="ec-tr">
        <div class="ec-need-wrap">
          <button class="ec-need${n.length ? ' on' : ''}" id="ec-need" aria-expanded="${needOpen}">${n.length ? plural(n.length, 'precisa de ti', 'precisam de ti') : 'Tudo em dia'}</button>
          ${needOpen && n.length ? `<div class="ec-need-pop" role="list">${n.map(([i, t, s, go]) => `<a role="listitem" href="#/${go}" data-go="${go}">${ic(i)}<span><b>${t}</b><em>${esc(s)}</em></span></a>`).join('')}</div>` : ''}
        </div>
        <div class="ec-wxbox" id="ec-wx">${wxHtml()}</div>
        <div class="ec-clock" id="ec-clock">${pad(now.getHours())}:${pad(now.getMinutes())}</div>
        <button class="ec-x" id="ec-x" aria-label="Sair do modo Ecrã">${ic('close')}</button>
      </div>
    </header>`;
  }
  function wxHtml() {
    if (!wx) return '';
    return `${weatherIcon(wx.code)}<span class="ec-wx-t"><b>${wx.t}°</b><em>${esc(TEMPO[wx.code] || '')}${wx.aqi != null ? ' · AQI ' + wx.aqi : ''}</em></span>`;
  }

  function focoPill() {
    const s = getFoco(); const left = remaining(s); const running = !!s.end;
    const mm = Math.ceil(left); const label = pad(Math.floor(mm / 60)) + ':' + pad(mm % 60);
    return `<button class="ec-foco${running ? ' run' : ''}" id="ec-foco">${ic(running ? 'pause' : 'timer')}<span>${running ? (s.mode === 'pausa' ? 'Pausa · ' : 'Foco · ') + label : 'Começar foco 25 min'}</span></button>`;
  }

  function subbar() {
    const sid = SCREENS[idx][0];
    const d = data;
    const chips = {
      hoje: [[d.hoje.length, 'para hoje'], [d.atrasadas.length, 'atrasadas', 'warn'], [d.up.filter((p) => p.date === d.today).length, d.up.filter((p) => p.date === d.today).length === 1 ? 'publicação hoje' : 'publicações hoje'], [d.focoHoje.min || 0, 'min de foco']],
      trabalho: [[d.open.filter((t) => t.status === 'todo').length, 'por fazer'], [d.open.filter((t) => t.status === 'doing').length, 'em curso'], [d.atrasadas.length, 'atrasadas', 'warn'], [d.feitas7.length, 'feitas em 7 dias', 'ok']],
      instagram: [[d.up.length, 'agendadas'], [d.pub30.length, 'publicadas em 30 dias'], [d.up.filter((p) => p.status === 'Ideia' || p.status === 'Rascunho').length, 'por preparar', 'warn']],
      leitura: [[d.books.filter((b) => b.status === 'a-ler').length, 'a ler'], [d.books.filter((b) => b.status === 'lido' && (b.end || '').startsWith(d.year)).length, 'lidos este ano', 'ok'], [d.books.filter((b) => b.status === 'por-ler').length, 'por ler']]
    }[sid];
    return `<div class="ec-sub">
      <div class="ec-tabs" role="tablist">${SCREENS.map(([id, nm], i) => `<button role="tab" aria-selected="${i === idx}" data-scr="${i}">${nm}</button>`).join('')}</div>
      <div class="ec-chips">${chips.map(([n, t, c]) => `<span class="${n && c ? c : ''}"><b>${fmt(n)}</b> ${t}</span>`).join('')}</div>
      <span class="ec-sp"></span>
      <button class="ec-auto${auto ? ' on' : ''}" id="ec-auto" aria-pressed="${auto}" title="Rodar os ecrãs sozinho">${ic('rotate')}<span>${auto ? 'A rodar' : 'Parado'}</span></button>
      ${focoPill()}
    </div>`;
  }

  const rangeSeg = (scr, opts) => `<div class="ec-seg">${opts.map(([v, l]) => `<button data-range="${scr}:${v}" aria-pressed="${range[scr] === v}">${l}</button>`).join('')}</div>`;

  // ---------- Ecrã Hoje ----------
  function scrHoje() {
    const d = data;
    // Linha do dia: só o que tem hora.
    const ev = [];
    d.up.filter((p) => p.date === d.today && p.time).forEach((p) => ev.push({ t: p.time, k: 'post', title: (p.kind || 'Publicação') + (p.caption ? ': ' + p.caption.slice(0, 40) : ''), sub: p.status }));
    d.saude.consultas.filter((c) => c.date === d.today).forEach((c) => ev.push({ t: c.time, k: 'heart', title: 'Consulta', sub: 'Saúde' }));
    d.calNotes.filter((x) => !x.allDay && x.start).forEach((x) => ev.push({ t: x.start, k: 'pin', title: x.title, sub: x.end ? 'até às ' + x.end : 'Agenda' }));
    const top = [d.fer ? `<span class="ec-allday fer">${ic('flag')}${esc(d.fer.name)}</span>` : '', ...d.anosHoje.map((c) => `<span class="ec-allday">${ic('cake')}${esc(c.name)} faz anos</span>`), ...d.calNotes.filter((x) => x.allDay || !x.start).map((x) => `<span class="ec-allday note">${ic('pin')}${esc(x.title)}</span>`)].join('');
    const now = new Date(); const nowMin = now.getHours() * 60 + now.getMinutes();
    const H0 = 7, H1 = 24, SPAN = (H1 - H0) * 60;
    const evHtml = ev.sort((a, b) => a.t.localeCompare(b.t)).map((e) => { const [h, m] = e.t.split(':').map(Number); const at = Math.max(0, Math.min(SPAN - 30, h * 60 + m - H0 * 60)); return `<div class="ec-ev k-${e.k}" style="top:${(at / SPAN * 100).toFixed(2)}%">${ic(e.k)}<span><b>${esc(e.t)} · ${esc(e.title)}</b><em>${esc(e.sub)}</em></span></div>`; }).join('');
    const hours = Array.from({ length: H1 - H0 }, (_, i) => `<i style="top:${(i * 60 / SPAN * 100).toFixed(2)}%"><span>${pad(H0 + i)}:00</span></i>`).filter((_, i) => i % 2 === 0).join('');
    const nowTop = (nowMin - H0 * 60) / SPAN * 100;

    // Gráfico principal: hábitos (% por dia) ou, sem hábitos, palavras no Diário.
    const useHab = d.habitos.length > 0;
    const R = range.hoje;
    let series = [];
    if (R === 365) {
      for (let i = 11; i >= 0; i--) {
        const m = new Date(); m.setDate(1); m.setMonth(m.getMonth() - i); const pre = keyOf(m).slice(0, 7);
        const days = useHab ? [] : Object.keys(d.words).filter((k) => k.startsWith(pre));
        let v;
        if (useHab) { const ks = []; const dd = new Date(m); while (keyOf(dd).startsWith(pre) && keyOf(dd) <= d.today) { ks.push(keyOf(dd)); dd.setDate(dd.getDate() + 1); } const ps = ks.map((k) => habitPct(d, k)).filter((x) => x != null); v = ps.length ? Math.round(ps.reduce((a, b) => a + b, 0) / ps.length) : 0; } else v = days.reduce((s, k) => s + d.words[k], 0);
        series.push({ t: MESES[m.getMonth()], v, now: i === 0, label: useHab ? v + '%' : fmt(v) + ' palavras' });
      }
    } else {
      for (let i = R - 1; i >= 0; i--) { const k = addDays(d.today, -i); const v = useHab ? (habitPct(d, k) ?? 0) : (d.words[k] || 0); series.push({ t: curto(k), v, now: i === 0, label: useHab ? v + '%' : fmt(v) + ' palavras' }); }
    }
    const vals = series.map((s) => s.v);
    const avg = vals.length ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length) : 0;
    const big = useHab ? (habitPct(d, d.today) ?? 0) + '%' : fmt(vals.reduce((a, b) => a + b, 0));
    const sub = useHab ? avg + '% de média em ' + (R === 365 ? '12 meses' : R + ' dias') : 'palavras no Diário em ' + (R === 365 ? '12 meses' : R + ' dias');

    const goals = d.objetivos.slice().sort((a, b) => goalPct(b) - goalPct(a));
    const gAvg = goals.length ? Math.round(goals.reduce((s, g) => s + goalPct(g), 0) / goals.length) : 0;
    return `<div class="ec-grid g-hoje">
      <section class="ec-card ec-day">
        <div class="ec-ch"><h2>Hoje <small>${curto(d.today)}</small></h2><span class="ec-muted">${plural(ev.length, 'marcação', 'marcações')}</span></div>
        ${top ? `<div class="ec-alldays">${top}</div>` : ''}
        <div class="ec-tl">${hours}${nowTop >= 0 && nowTop <= 100 ? `<b class="ec-now" style="top:${nowTop.toFixed(2)}%"><span>${pad(now.getHours())}:${pad(now.getMinutes())}</span></b>` : ''}${evHtml || '<p class="ec-empty sm">Nada com hora marcada hoje.</p>'}</div>
      </section>
      <section class="ec-card ec-main">
        <div class="ec-ch"><h2>${ic(useHab ? 'task' : 'book', 'h')}${useHab ? 'Hábitos' : 'Diário'} <small>${R === 365 ? 'últimos 12 meses' : 'últimos ' + R + ' dias'}</small></h2>${rangeSeg('hoje', [[7, '7 dias'], [30, '30 dias'], [365, '12 meses']])}</div>
        <div class="ec-big"><b>${big}</b><span>${sub}</span></div>
        <div class="ec-chart">${bars(series, useHab ? 'Hábitos cumpridos por dia' : 'Palavras escritas por dia')}</div>
      </section>
      <div class="ec-side">
        <section class="ec-card ec-goals">
          <div class="ec-ch"><h2>Objetivos</h2><span class="ec-muted">${goals.filter((g) => goalPct(g) >= 100).length} de ${goals.length}</span></div>
          <div class="ec-goal-top"><span class="ec-ring-w">${ring(gAvg, 'l')}<b>${gAvg}%</b></span><div>${goals.slice(0, 3).map((g) => `<p><span>${esc(g.title)}</span><i><u style="width:${goalPct(g)}%"></u></i></p>`).join('') || '<p class="ec-muted">Junta objetivos no Início.</p>'}</div></div>
        </section>
        <section class="ec-card ec-todo">
          <div class="ec-ch"><h2>Por fazer <small>${d.hoje.length ? d.hoje.length + ' hoje' : ''}</small></h2></div>
          <ul>${d.hoje.slice(0, 5).map((t) => `<li><button data-done="${esc(t.id)}" aria-label="Marcar como feita: ${esc(t.title)}"><i class="p-${(t.priority || 'Média').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()}"></i></button><span>${esc(t.title)}${t.due && t.due < d.today ? ' <em class="late">atrasada</em>' : ''}</span></li>`).join('') || '<li class="ec-muted">Tudo em dia. 🎉</li>'}</ul>
        </section>
        <section class="ec-card ec-next">
          <div class="ec-ch"><h2>A seguir</h2></div>
          <ul>${aSeguir().map(([i, t, w]) => `<li>${ic(i)}<span>${t}</span><em>${w}</em></li>`).join('') || '<li class="ec-muted">Nada nos próximos dias.</li>'}</ul>
        </section>
      </div>
    </div>`;
  }

  function aSeguir() {
    const d = data; const out = [];
    const quando = (k) => { const n = Math.round((fromKey(k) - fromKey(d.today)) / 864e5); return n === 0 ? 'hoje' : n === 1 ? 'amanhã' : n < 7 ? DIAS[fromKey(k).getDay()].replace('-feira', '') : curto(k); };
    d.proxAnos.filter((x) => x.k !== d.today).forEach((x) => out.push([x.k, 'cake', esc(x.c.name) + ' faz anos', quando(x.k)]));
    d.up.filter((p) => p.date > d.today).slice(0, 2).forEach((p) => out.push([p.date, 'post', esc(p.kind || 'Publicação') + ' às ' + esc(p.time || ''), quando(p.date)]));
    d.saude.consultas.filter((c) => c.date > d.today).forEach((c) => out.push([c.date, 'heart', 'Consulta às ' + esc(c.time), quando(c.date)]));
    d.evProx.forEach(({ e, k }) => out.push([k + (e.start || ''), 'pin', esc(e.title) + (e.start && !e.allDay ? ' às ' + esc(e.start) : ''), quando(k)]));
    return out.sort((a, b) => a[0].localeCompare(b[0])).slice(0, 4).map((x) => x.slice(1));
  }

  // ---------- Ecrã Trabalho ----------
  function scrTrabalho() {
    const d = data;
    const prio = { Alta: 0, 'Média': 1, Baixa: 2 };
    const sort = (a, b) => (prio[a.priority] ?? 1) - (prio[b.priority] ?? 1) || (a.due || '9').localeCompare(b.due || '9');
    const card = (t) => {
      const late = t.status !== 'done' && t.due && t.due < d.today;
      return `<article class="ec-task${late ? ' late' : ''}"><span class="ec-task-k"><i class="p-${(t.priority || 'Média').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()}"></i>${esc(t.tag || t.priority || '')}</span><b>${esc(t.title)}</b><em>${t.status === 'done' ? 'Feita a ' + curto(t.doneDate) : late ? 'Atrasada desde ' + curto(t.due) : t.due ? 'Prazo ' + curto(t.due) : 'Sem prazo'}</em></article>`;
    };
    const cols = [['Tarefa', d.open.filter((t) => t.status === 'todo').sort(sort)], ['Em curso', d.open.filter((t) => t.status === 'doing').sort(sort)], ['Finalizada', d.feitas7]];
    return `<div class="ec-grid g-trab">
      ${cols.map(([nm, list]) => `<section class="ec-card ec-col"><div class="ec-ch"><h2>${nm}</h2><span class="ec-count">${list.length}</span></div><div class="ec-col-list">${list.slice(0, 7).map(card).join('') || '<p class="ec-empty sm">Nada aqui.</p>'}${list.length > 7 ? `<p class="ec-muted">+ ${list.length - 7}</p>` : ''}</div></section>`).join('')}
      <section class="ec-card ec-fococard">
        <div class="ec-ch"><h2>${ic('timer', 'h')}Foco</h2></div>
        <div class="ec-big"><b>${d.focoHoje.min || 0}<small> min</small></b><span>${plural(d.focoHoje.n || 0, 'sessão', 'sessões')} hoje</span></div>
        <div class="ec-foco-btns"><button data-foco="25">25 min</button><button data-foco="45">45 min</button><button data-foco="5">Pausa 5</button></div>
      </section>
    </div>`;
  }

  // ---------- Ecrã Instagram ----------
  function scrInstagram() {
    const d = data;
    const R = range.instagram;
    const from = addDays(d.today, -(R - 1));
    const pts = d.contas.filter((c) => c.date >= from).map((c) => ({ k: c.date, v: Number(c.followers) }));
    const last = d.contas[d.contas.length - 1];
    const first = pts[0];
    const ganho = last && first ? last.followers - first.v : 0;
    const meta = d.igMeta;
    const pct = meta && last ? Math.min(100, Math.round(last.followers / meta * 100)) : 0;
    const shortN = (n) => n >= 1000 ? (n / 1000).toLocaleString('pt-PT', { maximumFractionDigits: 1 }) + ' mil' : fmt(n);
    return `<div class="ec-grid g-ig">
      <section class="ec-card ec-main">
        <div class="ec-ch"><h2>${ic('post', 'h')}Seguidores <small>@jmquarenta</small></h2>${rangeSeg('instagram', [[7, '7 dias'], [30, '30 dias'], [365, '12 meses']])}</div>
        <div class="ec-big"><b>${last ? fmt(last.followers) : '—'}</b><span>${last && pts.length > 1 ? (ganho >= 0 ? '+' : '') + fmt(ganho) + ' em ' + (R === 365 ? '12 meses' : R + ' dias') : 'Regista os seguidores no separador Números'}</span></div>
        <div class="ec-chart ec-linew">${line(pts, 'Seguidores ao longo do tempo')}</div>
      </section>
      <div class="ec-side">
        <section class="ec-card ec-meta">
          <button class="ec-meta-b" id="ec-igmeta" title="Mudar a meta">${ring(pct, 'm')}<span><b>${meta ? shortN(last ? last.followers : 0) + ' de ' + shortN(meta) : 'Definir meta'}</b><em>${meta ? pct + '% da meta de seguidores' : 'Toca para escolher quantos seguidores queres'}</em></span></button>
        </section>
        <section class="ec-card ec-posts">
          <div class="ec-ch"><h2>Próximas publicações</h2><span class="ec-muted">${d.up.length}</span></div>
          <ul>${d.up.slice(0, 5).map((p) => `<li>${p.image ? `<img src="${esc(p.image)}" alt="">` : `<span class="ec-pthumb">${ic('post')}</span>`}<span><b>${p.date === d.today ? 'Hoje' : curto(p.date)} · ${esc(p.time || '')} · ${esc(p.kind || '')}</b><em>${esc((p.caption || 'Sem legenda').slice(0, 70))}</em></span><i class="st st-${esc((p.status || '').toLowerCase())}">${esc(p.status || '')}</i></li>`).join('') || '<li class="ec-muted">Nada agendado. Planeia no Instagram.</li>'}</ul>
        </section>
      </div>
    </div>`;
  }

  // ---------- Ecrã Leitura ----------
  function scrLeitura() {
    const d = data;
    const lidos = d.books.filter((b) => b.status === 'lido' && (b.end || '').startsWith(d.year)).sort((a, b) => (b.end || '').localeCompare(a.end || ''));
    const aler = d.books.filter((b) => b.status === 'a-ler');
    const pct = Math.min(100, Math.round(lidos.length / Math.max(1, d.livrosMeta) * 100));
    const pags = lidos.reduce((s, b) => s + (Number(b.pages) || 0), 0);
    const hue = (s) => { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return [200, 214, 228, 245, 262, 280, 300, 322, 340, 165, 178, 190][h % 12]; };
    const cover = (b) => b.cover ? `<img src="${esc(b.cover)}" alt="" referrerpolicy="no-referrer" loading="lazy">` : `<span class="ec-fake" style="--h:${hue(b.title)}"><b>${esc(b.title)}</b><em>${esc(b.author || '')}</em></span>`;
    return `<div class="ec-grid g-ler">
      <section class="ec-card ec-lermeta">
        <div class="ec-ch"><h2>${ic('book', 'h')}Livros em ${d.year}</h2></div>
        <div class="ec-ring-big">${ring(pct, 'xl')}<div><b>${lidos.length}</b><span>de ${d.livrosMeta}</span></div></div>
        <p class="ec-muted center">${fmt(pags)} páginas lidas este ano</p>
      </section>
      <section class="ec-card ec-aler">
        <div class="ec-ch"><h2>A ler agora</h2><span class="ec-muted">${aler.length}</span></div>
        <div class="ec-covers">${aler.slice(0, 4).map((b) => `<figure>${cover(b)}<figcaption><b>${esc(b.title)}</b><em>${esc(b.author || '')}${b.series ? ' · ' + esc(b.series) + (b.seriesNo ? ' nº ' + b.seriesNo : '') : ''}</em></figcaption></figure>`).join('') || '<p class="ec-empty">Escolhe o próximo livro na Biblioteca.</p>'}</div>
      </section>
      <section class="ec-card ec-lidos">
        <div class="ec-ch"><h2>Últimos lidos</h2></div>
        <ul>${lidos.slice(0, 5).map((b) => `<li><span class="ec-mini">${cover(b)}</span><span><b>${esc(b.title)}</b><em>${esc(b.author || '')} · ${curto(b.end)}</em></span><i class="ec-stars">${'★'.repeat(b.rating || 0)}<s>${'★'.repeat(5 - (b.rating || 0))}</s></i></li>`).join('') || '<li class="ec-muted">Ainda nenhum livro acabado este ano.</li>'}</ul>
      </section>
    </div>`;
  }

  function paint() {
    if (closed || !data) return;
    const sid = SCREENS[idx][0];
    const body = { hoje: scrHoje, trabalho: scrTrabalho, instagram: scrInstagram, leitura: scrLeitura }[sid]();
    el.innerHTML = `<div class="ec-glow" aria-hidden="true"></div>${head()}${subbar()}<div class="ec-body" data-scr="${sid}">${body}</div>
      <div class="ec-dots" aria-hidden="true">${SCREENS.map((_, i) => `<i class="${i === idx ? 'on' : ''}">${i === idx && auto && !reduced() ? `<u style="animation-duration:${ROTATE_MS}ms"></u>` : ''}</i>`).join('')}</div>`;
  }
  const paintTop = () => { const c = $('#ec-clock'); if (c) { const n = new Date(); c.textContent = pad(n.getHours()) + ':' + pad(n.getMinutes()); } const f = $('#ec-foco'); if (f) f.outerHTML = focoPill(); };

  function go(i) { idx = (i + SCREENS.length) % SCREENS.length; sessionStorage.setItem('fp-ec-screen', SCREENS[idx][0]); needOpen = false; paint(); schedule(); }
  function schedule() { clearTimeout(rotT); if (auto) rotT = setTimeout(() => go(idx + 1), ROTATE_MS); }

  async function load() { data = await gather(); paint(); }

  const onClick = async (e) => {
    const b = e.target.closest('button, a'); if (!b) { if (needOpen) { needOpen = false; paint(); } return; }
    if (b.id === 'ec-x') return close();
    if (b.id === 'ec-orb') { document.querySelector('.voz-btn')?.click(); return; }
    if (b.id === 'ec-need') { needOpen = !needOpen; paint(); return; }
    if (b.dataset.go) { e.preventDefault(); close(); location.hash = '#/' + b.dataset.go; return; }
    if (b.dataset.scr) { go(Number(b.dataset.scr)); return; }
    if (b.id === 'ec-auto') { auto = !auto; localStorage.setItem('fp-ec-auto', auto ? 'on' : 'off'); paint(); schedule(); return; }
    if (b.dataset.range) { const [s, v] = b.dataset.range.split(':'); range[s] = Number(v); paint(); schedule(); return; }
    if (b.id === 'ec-foco') { const s = getFoco(); if (s.end) pauseFoco(); else startFoco(25, data.hoje[0]?.title || ''); paintTop(); return; }
    if (b.dataset.foco) { startFoco(Number(b.dataset.foco), data.hoje[0]?.title || ''); paintTop(); return; }
    if (b.dataset.done) {
      const t = data.tasks.find((x) => String(x.id) === b.dataset.done); if (!t) return;
      t.status = 'done'; t.doneDate = data.today; await db.set('trabalho', t.id, t); await load(); return;
    }
    if (b.id === 'ec-igmeta') {
      const v = prompt('Quantos seguidores queres ter?', data.igMeta ? String(data.igMeta) : '10000');
      const n = Math.round(Number(String(v || '').replace(/\D/g, '')));
      if (v !== null && n > 0) { await db.set('settings', 'ig-meta-seguidores', n); await load(); }
    }
  };
  const onKey = (e) => {
    if (document.querySelector('dialog[open]')) return;
    if (e.key === 'Escape') { if (needOpen) { needOpen = false; paint(); } else close(); }
    else if (e.key === 'ArrowRight' || e.key === 'PageDown') go(idx + 1);
    else if (e.key === 'ArrowLeft' || e.key === 'PageUp') go(idx - 1);
  };
  let sx = null;
  const onTs = (e) => { sx = e.touches[0].clientX; };
  const onTe = (e) => { if (sx == null) return; const dx = e.changedTouches[0].clientX - sx; sx = null; if (Math.abs(dx) > 70) go(idx + (dx < 0 ? 1 : -1)); };
  const onSync = () => load();
  const onFoco = () => paintTop();
  const onVis = async () => { if (document.visibilityState === 'visible' && !closed) { try { wake = await navigator.wakeLock?.request('screen'); } catch (e) { /* sem wake lock */ } load(); } };
  const onFs = () => { if (!document.fullscreenElement && closed === false && el.dataset.fs === '1') { el.dataset.fs = '0'; } };

  async function close() {
    if (closed) return; closed = true;
    clearTimeout(rotT); clearInterval(clockT); clearInterval(dataT);
    el.removeEventListener('click', onClick); el.removeEventListener('touchstart', onTs); el.removeEventListener('touchend', onTe);
    document.removeEventListener('keydown', onKey); window.removeEventListener('fp-sync', onSync); window.removeEventListener('fp-foco', onFoco);
    document.removeEventListener('visibilitychange', onVis); document.removeEventListener('fullscreenchange', onFs);
    try { await wake?.release(); } catch (e) { /* já libertado */ }
    el.remove(); document.body.classList.remove('screen-mode', 'ec-open');
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    window.dispatchEvent(new CustomEvent('fp-ecra-fechou'));
  }

  el.addEventListener('click', onClick);
  el.addEventListener('touchstart', onTs, { passive: true }); el.addEventListener('touchend', onTe);
  document.addEventListener('keydown', onKey);
  window.addEventListener('fp-sync', onSync); window.addEventListener('fp-foco', onFoco);
  document.addEventListener('visibilitychange', onVis); document.addEventListener('fullscreenchange', onFs);
  clockT = setInterval(paintTop, 1000);
  dataT = setInterval(load, 60 * 1000);
  (async () => { try { await document.documentElement.requestFullscreen?.(); el.dataset.fs = '1'; } catch (e) { /* sem ecrã inteiro */ } try { wake = await navigator.wakeLock?.request('screen'); } catch (e) { wake = null; } })();
  el.innerHTML = '<div class="ec-glow" aria-hidden="true"></div><div class="ec-loading">A preparar o ecrã…</div>';
  load().then(schedule);
  weather().then((w) => { wx = w; const b = $('#ec-wx'); if (b) b.innerHTML = wxHtml(); });
  return close;
}
