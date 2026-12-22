import { comAnular } from './anular.js';
import { db } from './db.js';
import { palavras } from './cofre.js';
import { mountDia } from './dia.js';
import { mountMetas } from './metas.js';
import { montaPaisagem } from './paisagem.js';
import { icon, weatherSvg } from './icones.js';
import { vibra } from './toque.js';
import { eNuvens, montaPalco } from './nv-palco.js';
import { initBento } from './bento.js';

// Painel (Início): tudo num só ecrã. Saudação e lema do ano, o meu dia, o ano em números, hábitos por área,
// equilíbrio de vida, escrita no Diário, Instagram, Família, Saúde, objetivos com passos e post-its. Tem modo Ecrã para TV.
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const DIAS = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
const DIAS_CURTOS = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
const CORES = ['amarelo', 'rosa', 'verde', 'azul', 'lilas'];
export const AREAS = [
  ['saude', 'Saúde', '#34c38f'],
  ['mente', 'Mente', '#8b6cff'],
  ['dinheiro', 'Dinheiro', '#f2b632'],
  ['vida', 'Vida', '#ff6b8b'],
  ['trabalho', 'Trabalho', '#3d8bff'],
  ['viagens', 'Viagens', '#22c3d6']
];
const areaOf = (id) => AREAS.find((a) => a[0] === id) || AREAS[3];
const TEMPO = { 0: 'Céu limpo', 1: 'Pouco nublado', 2: 'Parcialmente nublado', 3: 'Nublado', 45: 'Nevoeiro', 48: 'Nevoeiro', 51: 'Chuvisco', 53: 'Chuvisco', 55: 'Chuvisco', 61: 'Chuva fraca', 63: 'Chuva', 65: 'Chuva forte', 80: 'Aguaceiros', 81: 'Aguaceiros', 82: 'Aguaceiros fortes', 95: 'Trovoada', 96: 'Trovoada', 99: 'Trovoada', 71: 'Neve', 73: 'Neve', 75: 'Neve' };

const pad = (n) => String(n).padStart(2, '0');
const keyOf = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const fromKey = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2));
const num = (n) => Number(n || 0).toLocaleString('pt-PT', { maximumFractionDigits: 2 });
const greet = (h) => h < 6 ? 'Boa noite' : h < 13 ? 'Bom dia' : h < 20 ? 'Boa tarde' : 'Boa noite';
const dayDiff = (k) => Math.round((fromKey(k) - fromKey(keyOf(new Date()))) / 86400000);
const whenLabel = (n) => n === 0 ? 'hoje' : n === 1 ? 'amanhã' : 'daqui a ' + n + ' dias';
const addDays = (k, n) => { const d = fromKey(k); d.setDate(d.getDate() + n); return keyOf(d); };
const PC = matchMedia('(min-width: 861px)');
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

function nextBirthday(c) {
  if (!c.bMonth || !c.bDay) return null;
  const t = fromKey(keyOf(new Date()));
  const at = (y) => new Date(y, c.bMonth - 1, Math.min(c.bDay, new Date(y, c.bMonth, 0).getDate()));
  let d = at(t.getFullYear()); if (d < t) d = at(t.getFullYear() + 1);
  return d;
}

// Tempo em Lisboa (Open-Meteo, gratuito e sem conta). Guardado 30 minutos.
async function weather() {
  try { const c = JSON.parse(localStorage.getItem('fp-tempo') || 'null'); if (c && Date.now() - c.at < 30 * 60 * 1000) return c.data; } catch (e) { /* ignora */ }
  try {
    const r = await fetch('https://api.open-meteo.com/v1/forecast?latitude=38.72&longitude=-9.14&current=temperature_2m,weather_code&daily=temperature_2m_max,temperature_2m_min&timezone=Europe%2FLisbon&forecast_days=1');
    if (!r.ok) return null;
    const j = await r.json();
    const data = { t: Math.round(j.current.temperature_2m), code: j.current.weather_code, max: Math.round(j.daily.temperature_2m_max[0]), min: Math.round(j.daily.temperature_2m_min[0]) };
    localStorage.setItem('fp-tempo', JSON.stringify({ at: Date.now(), data }));
    return data;
  } catch (e) { return null; }
}

const goalPct = (g) => g.steps && g.steps.length ? Math.round(g.steps.filter((s) => s.done).length / g.steps.length * 100) : (g.target ? Math.min(100, Math.round((g.current || 0) / g.target * 100)) : 0);
const habitOn = (h, k) => !h.days || h.days.length === 0 || h.days.includes(fromKey(k).getDay());

async function gather() {
  // Saúde e Dinheiro carregam em paralelo com o resto (só os números que o Painel precisa).
  const extras = Promise.all([
    import('./saude.js').then((m) => m.saudeAlerts()).catch(() => ({ consultas: [], late: [] })),
    import('./dinheiro.js').then((m) => m.dinheiroScore()).catch(() => null)
  ]);
  const today = keyOf(new Date());
  const year = today.slice(0, 4);
  const [tasks, posts, fam, diario, settings] = await Promise.all(['trabalho', 'instagram', 'familia', 'diario', 'settings'].map((s) => (s === 'diario' ? db.resumos(s) : db.all(s)).catch(() => [])));
  const S = new Map(settings);
  const t = tasks.map(([, v]) => v);
  const plan = (x) => x.plan || x.due || x.assigned;
  const prio = { Alta: 0, 'Média': 1, Baixa: 2 };
  const open = t.filter((x) => x.status !== 'done');
  const hoje = open.filter((x) => plan(x) && plan(x) <= today).sort((a, b) => (prio[a.priority] ?? 1) - (prio[b.priority] ?? 1));
  const feitasHoje = t.filter((x) => x.status === 'done' && x.doneDate === today).length;
  const feitasL = t.filter((x) => x.status === 'done' && x.doneDate === today);
  const atrasadas = open.filter((x) => x.due && x.due < today).length;
  const tarefasAno = t.filter((x) => x.status === 'done' && (x.doneDate || '').startsWith(year)).length;
  const allPosts = posts.filter(([k]) => !String(k).includes(':')).map(([, v]) => v);
  const up = allPosts.filter((p) => p.date >= today && p.status !== 'Publicado').sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  const publicadosAno = allPosts.filter((p) => p.status === 'Publicado' && p.date.startsWith(year)).length;
  const bdays = fam.map(([, v]) => v).map((c) => ({ c, d: nextBirthday(c) })).filter((x) => x.d).sort((a, b) => a.d - b.d);
  const words = {};
  diario.forEach(([k, v]) => { words[k] = palavras(v); });
  const diasEscritosAno = Object.keys(words).filter((k) => k.startsWith(year) && words[k] > 0).length;
  const pick = (p) => settings.filter(([k]) => String(k).startsWith(p)).map(([, v]) => v);
  const notas = pick('nota:').sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || (a.created || '').localeCompare(b.created || ''));
  const objetivos = pick('objetivo:').sort((a, b) => (a.created || '').localeCompare(b.created || ''));
  const habitos = pick('habito:').sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || (a.created || '').localeCompare(b.created || ''));
  const feitos = {};
  settings.forEach(([k, v]) => { if (String(k).startsWith('hfeito:')) feitos[k.slice(7)] = v; });
  const habitosAno = Object.entries(feitos).filter(([k, v]) => k.startsWith(year) && v).length;
  const [saude, dinScore] = await extras;
  return { dinScore, today, year, hoje, feitasHoje, feitasL, atrasadas, tarefasAno, up, publicadosAno, bdays, words, diasEscritosAno, notas, objetivos, habitos, feitos, habitosAno, saude, nome: S.get('nome') || '', lema: S.get('lema') || '', energia: S.get('energia:' + today), rodaEu: S.get('roda-eu') || null, rodaModo: S.get('roda-modo') || 'auto' };
}

// ---------- Gráficos (SVG feitos à mão, sem bibliotecas) ----------
function wordChart(words) {
  const days = [];
  const d = new Date(); d.setDate(d.getDate() - 29);
  for (let i = 0; i < 30; i++) { days.push([keyOf(d), words[keyOf(d)] || 0]); d.setDate(d.getDate() + 1); }
  const max = Math.max(50, ...days.map(([, n]) => n));
  const total = days.reduce((s, [, n]) => s + n, 0);
  const written = days.filter(([, n]) => n > 0).length;
  let streak = 0;
  const startAt = days[29][1] > 0 ? 29 : 28; // se hoje ainda não escreveu, conta a partir de ontem
  for (let i = startAt; i >= 0 && days[i][1] > 0; i--) streak++;
  const w = 300, h = 90, bw = w / 30;
  const bars = days.map(([k, n], i) => { const bh = Math.max(3, n / max * h); return `<rect x="${(i * bw + 1.6).toFixed(1)}" y="${(h - bh).toFixed(1)}" width="${(bw - 3.2).toFixed(1)}" height="${bh.toFixed(1)}" rx="2.5" class="${n ? 'on' : ''}" style="--i:${i}"><title>${fromKey(k).getDate()} ${MESES[fromKey(k).getMonth()].slice(0, 3)}: ${n} palavras</title></rect>`; }).join('');
  return { svg: `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" class="in-bars" role="img" aria-label="Palavras escritas no Diário nos últimos 30 dias">${bars}</svg>`, total, written, streak };
}

// Semana ISO 8601 (a mesma do Calendário e das agendas em Portugal).
function isoWeek(d) { const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())); const n = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - n); const y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1)); return Math.ceil(((t - y0) / 864e5 + 1) / 7); }

// Roda do equilíbrio: uma pétala por área; o raio mostra a percentagem.
// Cada área tem um "trilho" suave até 100%, para a forma ler-se mesmo com valores baixos.
function balanceWheel(scores) {
  const cx = 120, cy = 120, R = 112, r0 = 26, n = scores.length;
  const step = (Math.PI * 2) / n;
  const pt = (a, r) => [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
  const petal = (a0, a1, rr) => {
    const [x0, y0] = pt(a0, r0), [x1, y1] = pt(a0, rr), [x2, y2] = pt(a1, rr), [x3, y3] = pt(a1, r0);
    return `M${x0.toFixed(1)} ${y0.toFixed(1)} L${x1.toFixed(1)} ${y1.toFixed(1)} A${rr.toFixed(1)} ${rr.toFixed(1)} 0 0 1 ${x2.toFixed(1)} ${y2.toFixed(1)} L${x3.toFixed(1)} ${y3.toFixed(1)} A${r0} ${r0} 0 0 0 ${x0.toFixed(1)} ${y0.toFixed(1)}Z`;
  };
  let tracks = '', petals = '', legend = '';
  scores.forEach(([id, name, color, pct], i) => {
    const a0 = -Math.PI / 2 + i * step + 0.035, a1 = a0 + step - 0.07;
    tracks += `<path d="${petal(a0, a1, R)}" fill="${color}" class="track"></path>`;
    const rr = r0 + (R - r0) * Math.max(0.06, pct / 100);
    petals += `<path d="${petal(a0, a1, rr)}" fill="url(#g-${id})" style="--i:${i}" class="petal"><title>${name}: ${pct}%</title></path>`;
    legend += `<li style="--c:${color}"><i></i><span>${name}</span><b>${pct}%</b></li>`;
  });
  const defs = scores.map(([id, , color]) => `<radialGradient id="g-${id}" cx="${cx}" cy="${cy}" r="${R}" gradientUnits="userSpaceOnUse"><stop offset="0.2" stop-color="${color}" stop-opacity=".35"></stop><stop offset="1" stop-color="${color}"></stop></radialGradient>`).join('');
  const avg = Math.round(scores.reduce((s, x) => s + x[3], 0) / n);
  return `<div class="in-wheel-wrap"><svg viewBox="0 0 240 240" class="in-wheel" role="img" aria-label="Equilíbrio de vida: média ${avg}%"><defs>${defs}</defs><g>${tracks}</g><g class="petals">${petals}</g><circle cx="${cx}" cy="${cy}" r="${r0 - 3}" class="hub"></circle><text x="${cx}" y="${cy - 3}" text-anchor="middle" dominant-baseline="middle" class="avg">${avg}</text><text x="${cx}" y="${cy + 11}" text-anchor="middle" class="avg-l">média</text></svg></div><ul class="in-legend">${legend}</ul>`;
}

const ring = (pct, cls = '') => `<svg viewBox="0 0 44 44" class="in-ring ${cls}" aria-hidden="true"><circle cx="22" cy="22" r="18" class="bg"></circle><circle cx="22" cy="22" r="18" class="fg" stroke-dasharray="${(pct / 100 * 113.1).toFixed(1)} 113.1"></circle></svg>`;

export function renderInicio(main) {
  let disposed = false;
  let data = null;
  let clockTimer = null, paisStop = null, tempoAtual = null;
  let refreshTimer = null;
  let wakeLock = null;
  let firstPaint = true;
  const offs = [];
  const on = (el, ev, fn) => { el.addEventListener(ev, fn); offs.push(() => el.removeEventListener(ev, fn)); };

  main.innerHTML = '<div class="in" id="in"></div><div class="toast" id="in-toast" role="status" aria-live="polite"></div>' + `
    <dialog class="ig-dialog card in-dialog" id="in-dialog" aria-labelledby="in-dlg-title"><form method="dialog" id="in-form"></form></dialog>`;
  const $ = (s) => main.querySelector(s);
  const dlg = $('#in-dialog'); const form = $('#in-form');
  let editing = null;
  let diaCards = null;
  let metasCards = null;
  let palco = null; // só no tema «Nuvens»
  let pc = null, faixa = null; // os desenhos em grande (inicio-pc.js) e a faixa, só no computador
  const grande = () => (PC.matches ? pc : null);
  const bento = initBento(main);
  const toast = (msg) => { const t = $('#in-toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 2400); };
  const screen = () => document.body.classList.contains('screen-mode');
  const clockText = () => { const n = new Date(); return { time: pad(n.getHours()) + ':' + pad(n.getMinutes()), date: DIAS[n.getDay()] + ', ' + n.getDate() + ' de ' + MESES[n.getMonth()] }; };

  // Pontuação de cada área: média entre os hábitos dos últimos 7 dias e o progresso dos objetivos dessa área.
  function areaScores() {
    return AREAS.map(([id, name, color]) => {
      const hs = data.habitos.filter((h) => (h.area || 'vida') === id);
      let due = 0, done = 0;
      for (let i = 0; i < 7; i++) { const k = addDays(data.today, -i); hs.forEach((h) => { if (habitOn(h, k)) { due += h.goal || 1; done += Math.min(h.goal || 1, data.feitos[k + ':' + h.id] || 0); } }); }
      const gs = data.objetivos.filter((g) => (g.area || 'vida') === id);
      const parts = [];
      if (due) parts.push(done / due * 100);
      if (gs.length) parts.push(gs.reduce((s, g) => s + goalPct(g), 0) / gs.length);
      if (id === 'dinheiro' && data.dinScore != null) parts.push(data.dinScore);
      return [id, name, color, parts.length ? Math.round(parts.reduce((a, b) => a + b, 0) / parts.length) : 0];
    });
  }

  // Roda preenchida à mão (0 a 10 por área), como no painel "2027": desliza a barra.
  function rodaEu() {
    const v = { ...Object.fromEntries(AREAS.map(([id]) => [id, 5])), ...(data.rodaEu || {}) };
    const sc = AREAS.map(([id, name, color]) => [id, name, color, Math.round(Number(v[id]) * 10)]);
    const low = sc.slice().sort((a, b) => a[3] - b[3])[0];
    return balanceWheel(sc).replace(/<ul class="in-legend">[\s\S]*<\/ul>$/, '') + `<div class="in-roda-eu">${AREAS.map(([id, name, color]) => `<label style="--c:${color}"><span>${name}</span><input type="range" min="0" max="10" step="1" value="${v[id]}" data-rodaeu="${id}" aria-label="${name}: de 0 a 10"><b>${v[id]}</b></label>`).join('')}</div><p class="hint in-roda-low">Mais baixo agora: <b>${low[1]}</b>. Começa por aí.</p>`;
  }

  function yearNumbers() {
    const now = new Date();
    const end = new Date(now.getFullYear(), 11, 31);
    const start = new Date(now.getFullYear(), 0, 1);
    const daysLeft = Math.round((end - fromKey(data.today)) / 86400000);
    const weeksLeft = Math.ceil(daysLeft / 7);
    const yearPct = Math.round((fromKey(data.today) - start) / (end - start) * 100);
    const weekNow = Math.min(52, Math.floor((fromKey(data.today) - start) / 86400000 / 7) + 1);
    const goalsDone = data.objetivos.filter((g) => goalPct(g) >= 100).length;
    return { weeksLeft, daysLeft, yearPct, weekNow, goalsDone };
  }

  function habitsCard() {
    const k = data.today;
    const todays = data.habitos.filter((h) => habitOn(h, k));
    const week = Array.from({ length: 7 }, (_, i) => addDays(k, i - 6));
    const doneCount = todays.filter((h) => (data.feitos[k + ':' + h.id] || 0) >= (h.goal || 1)).length;
    const streak = (h) => {
      let s = 0; let d = k;
      if ((data.feitos[d + ':' + h.id] || 0) < (h.goal || 1)) d = addDays(d, -1);
      for (let i = 0; i < 400; i++) {
        if (!habitOn(h, d)) { d = addDays(d, -1); continue; }
        if ((data.feitos[d + ':' + h.id] || 0) >= (h.goal || 1)) { s++; d = addDays(d, -1); } else break;
      }
      return s;
    };
    // Planta que cresce com a semana: 0 a 4 (vaso, rebento, folhas, botão, flor).
    const planta = (n, cor) => {
      const st = n >= 6 ? 4 : n >= 4 ? 3 : n >= 2 ? 2 : n >= 1 ? 1 : 0;
      const caule = [0, 10, 16, 22, 26][st];
      return `<svg class="in-planta s${st}" viewBox="0 0 40 48" aria-hidden="true">
        ${st ? `<path d="M20 36V${36 - caule}" class="pl-c"/>` : ''}
        ${st >= 1 ? `<path d="M20 ${36 - Math.min(caule, 10)} q-8 -2 -10 -9 q8 0 10 7z" class="pl-f"/>` : ''}
        ${st >= 2 ? `<path d="M20 ${36 - caule + 6} q8 -3 10 -10 q-8 0 -10 8z" class="pl-f"/>` : ''}
        ${st === 3 ? `<ellipse cx="20" cy="${36 - caule - 3}" rx="3.5" ry="5" style="fill:${cor}"/>` : ''}
        ${st === 4 ? `<g transform="translate(20 ${36 - caule - 3})" class="pl-flor">${[0, 72, 144, 216, 288].map((r) => `<ellipse rx="3.6" ry="6" cy="-5" transform="rotate(${r})" style="fill:${cor}"/>`).join('')}<circle r="3" fill="#ffd75e"/></g>` : ''}
        <path d="M11 36h18l-2.5 10h-13z" class="pl-v"/><rect x="9.5" y="34" width="21" height="4" rx="2" class="pl-b"/>
      </svg>`;
    };
    const row = (h) => {
      const [, an, ac] = areaOf(h.area);
      const v = data.feitos[k + ':' + h.id] || 0;
      const g = h.goal || 1;
      const ok = v >= g;
      const st = streak(h);
      const semana = week.filter((d) => (data.feitos[d + ':' + h.id] || 0) >= g).length;
      const ctrl = g > 1
        ? `<span class="in-count" role="group" aria-label="${esc(h.name)}">${Array.from({ length: g }, (_, i) => `<button class="in-drop${i < v ? ' on' : ''}" data-hcount="${h.id}" data-n="${i + 1}" aria-label="${i + 1} de ${g}"></button>`).join('')}</span>`
        : `<button class="in-check${ok ? ' on' : ''}" data-htoggle="${h.id}" aria-pressed="${ok}" aria-label="Marcar ${esc(h.name)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"></path></svg></button>`;
      return `<div class="in-hab${ok ? ' done' : ''}${g > 1 ? ' multi' : ''}" style="--ac:${ac}">
        <div class="in-hab-top">${ctrl}<span class="in-hab-st" title="dias seguidos">${st > 0 ? icon('fogo', 'ic-inline') + st : ''}</span></div>
        <button class="in-hab-name" data-hedit="${h.id}"><b>${h.icon ? esc(h.icon) + ' ' : ''}${esc(h.name)}</b><span>${g > 1 ? v + '/' + g + ' · ' : ''}${semana}/7 esta semana</span></button>
        ${planta(semana, ac)}
      </div>`;
    };
    if (grande()) return grande().habitos(todays.map((h) => ({ id: h.id, nome: h.name, icone: h.icon, cor: areaOf(h.area)[2], v: data.feitos[k + ':' + h.id] || 0, meta: h.goal || 1, semana: week.filter((d) => (data.feitos[d + ':' + h.id] || 0) >= (h.goal || 1)).length, seguidos: streak(h) })), { feitos: doneCount, resto: data.habitos.length - todays.length });
    return `<section class="card in-habits in-a" style="--d:4">
      <div class="in-card-head"><div><span class="eyebrow">Hábitos de hoje</span><div class="in-sub-num">${todays.length ? doneCount + ' de ' + todays.length : 'Sem hábitos'}</div></div>
        <div class="in-head-tools">${todays.length ? ring(Math.round(doneCount / todays.length * 100), 'small') : ''}<button class="btn ghost small" data-new="habito">Novo hábito</button></div></div>
      <div class="in-hab-grid">${todays.length ? todays.map(row).join('') : '<p class="empty small">Cria hábitos por área (beber água, ler 10 páginas, poupar, caminhar…) e marca-os aqui num toque.</p>'}</div>
      ${data.habitos.length > todays.length ? `<p class="hint">${data.habitos.length - todays.length} ${data.habitos.length - todays.length === 1 ? 'hábito não é' : 'hábitos não são'} para hoje.</p>` : ''}
    </section>`;
  }

  function goalsCard() {
    const list = data.objetivos;
    return `<section class="card in-goals in-a" style="--d:9">
      <div class="in-card-head"><div><span class="eyebrow">Objetivos de ${data.year}</span><div class="in-sub-num">${list.length ? list.filter((g) => goalPct(g) >= 100).length + ' de ' + list.length + ' cumpridos' : 'Sem objetivos'}</div></div><button class="btn ghost small" data-new="objetivo">Novo objetivo</button></div>
      <div class="in-goal-list">${list.length ? list.map((g) => {
        const pct = goalPct(g); const [, an, ac] = areaOf(g.area); const next = g.steps && g.steps.find((s) => !s.done);
        const sub = g.steps && g.steps.length
          ? (pct >= 100 ? 'Cumprido!' : 'Próximo passo: ' + esc(next ? next.t : '')) + ' · ' + g.steps.filter((s) => s.done).length + '/' + g.steps.length
          : num(g.current) + ' de ' + num(g.target) + ' ' + esc(g.unit || '');
        return `
        <button class="in-goal" data-goal="${g.id}" style="--ac:${ac}">
          <span class="in-goal-ring">${ring(pct, 'goal')}<b>${pct}%</b></span>
          <span class="in-goal-text">
            <span class="in-goal-top"><b>${esc(g.title)}</b><span class="in-tag">${an}</span></span>
            <span class="in-goal-sub">${sub}</span>
            <span class="in-bar"><span style="width:${pct}%"></span></span>
          </span>
        </button>`; }).join('') : '<p class="empty small">Junta objetivos para o ano, com passos (ex.: Viagem ao Japão: escolher datas, comprar voos, reservar hotel) ou com um valor a atingir (ex.: poupar 4000 €).</p>'}</div>
    </section>`;
  }

  function paint() {
    if (!data || disposed) return;
    const act = document.activeElement;
    const focusNote = act && act.closest && act.closest('.in-note') ? [act.closest('.in-note').dataset.note, act.selectionStart] : null;
    paintInner();
    if (focusNote) { const ta = main.querySelector(`[data-note="${focusNote[0]}"] textarea`); if (ta) { ta.focus(); ta.setSelectionRange(focusNote[1], focusNote[1]); } }
    if (firstPaint && !reduced()) { $('#in').classList.add('enter'); countUp(); }
    firstPaint = false;
  }

  // Números que sobem até ao valor (só na primeira vez; acompanha a taxa de atualização do ecrã).
  function countUp() {
    main.querySelectorAll('[data-count]').forEach((el) => {
      const to = Number(el.dataset.count); if (!to) return;
      const t0 = performance.now(); const dur = 900;
      const stepFn = (t) => { const p = Math.min(1, (t - t0) / dur); el.textContent = Math.round(to * (1 - Math.pow(1 - p, 3))).toLocaleString('pt-PT'); if (p < 1 && !disposed) requestAnimationFrame(stepFn); };
      requestAnimationFrame(stepFn);
    });
  }

  function paintInner() {
    const c = clockText();
    const h = new Date().getHours();
    const chart = wordChart(data.words);
    const nextPost = data.up[0];
    const nextB = data.bdays[0];
    const sd = data.saude;
    const nextCons = sd.consultas[0];
    const n = data.hoje.length;
    const yn = yearNumbers();
    const scores = areaScores();
    const resumo = [
      n ? `${n} ${n === 1 ? 'tarefa' : 'tarefas'}` : '',
      nextPost && dayDiff(nextPost.date) === 0 ? 'uma publicação às ' + nextPost.time : '',
      nextB && dayDiff(keyOf(nextB.d)) === 0 ? esc(nextB.c.name) + ' faz anos' : '',
      sd.late.length ? sd.late.length + (sd.late.length === 1 ? ' toma' : ' tomas') + ' por marcar' : ''
    ].filter(Boolean);
    const weeks = Array.from({ length: 52 }, (_, i) => `<i class="${i + 1 < yn.weekNow ? 'past' : i + 1 === yn.weekNow ? 'now' : ''}"></i>`).join('');
    const prioCls = (p) => (p || 'Média').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
    const G = grande(), cena = localStorage.getItem('fp-pais') !== '0', manha = h >= 5 && h < 13 && localStorage.getItem('fp-manha') !== data.today;
    const ola = `${greet(h)}${data.nome ? ', ' + esc(data.nome) : ''}.`, dataTxt = `${c.date} · semana ${isoWeek(fromKey(data.today))}`;
    const resumoTxt = resumo.length ? 'Hoje tens ' + resumo.join(', ').replace(/, ([^,]*)$/, ' e $1') + '.' : 'Hoje não tens tarefas pendentes.';
    $('#in').classList.toggle('grande', !!G);
    $('#in').innerHTML = `
      ${G ? G.capa({ ola, data: dataTxt, resumo: resumoTxt, hora: c.time, cena, manha }) : `
      <header class="in-head in-a${cena ? ' com-cena' : ''}" style="--d:0">${cena ? '<div class="in-cena" id="in-cena"></div>' : ''}
        <div class="in-head-main">
          <div class="eyebrow">${dataTxt}</div>
          <h1 class="title"><button class="in-name" id="in-name" title="Mudar o nome">${ola}</button></h1>
          <div class="subtitle">${resumoTxt}</div>
        </div>
        <div class="in-head-actions">
          <div class="in-clock"><b id="in-time">${c.time}</b><span id="in-weather" class="in-weather"></span></div>
          <div class="in-btns" role="group" aria-label="Início">
            <button class="in-btn in-org" id="in-org" title="Mudar a ordem e o tamanho dos cartões">${icon('grelha')}<span>Organizar</span></button>
            <button class="in-btn" id="in-screen" title="Painel em ecrã inteiro para a TV">${icon('ecra')}<span>Modo Ecrã</span></button>
          </div>
        </div>
      </header>
      ${manha ? `<div class="in-manha in-a" style="--d:1"><button class="btn" id="in-manha">${icon('som')}<span>Ouvir o resumo da manhã</span></button><button class="icon-btn sm" id="in-manha-x" aria-label="Hoje não">✕</button></div>` : ''}`}
      <button class="in-lema in-a" style="--d:1" id="in-lema">${data.lema ? '“' + esc(data.lema) + '”' : '<span>Escreve aqui o teu lema para ' + data.year + '…</span>'}</button>
      <div class="in-dash">
        <div class="dia-slot" id="dia-slot"></div>
        <div class="dia-slot mt-slot" id="mt-slot"></div>
        <div class="dia-slot" id="bt-mais"></div>
        ${G ? G.hero(data) : `<section class="card in-hero in-a" style="--d:2">
          <div class="in-nuvem" aria-hidden="true"></div>
          <div class="in-hero-text">
            <div class="eyebrow">O meu dia</div>
            <div class="in-hero-big">${n ? '<span data-count="' + n + '">' + n + '</span> ' + (n === 1 ? 'tarefa' : 'tarefas') : 'Tudo em dia'}</div>
            <div class="in-hero-sub">${data.feitasHoje ? data.feitasHoje + ' feita' + (data.feitasHoje === 1 ? '' : 's') + ' hoje' : 'Ainda nenhuma feita hoje'}${data.atrasadas ? ' · <b class="warn">' + data.atrasadas + ' atrasada' + (data.atrasadas === 1 ? '' : 's') + '</b>' : ''}${data.energia ? ' · energia ' + data.energia + '%' : ''}</div>
            ${n ? `<ul class="in-today">${data.hoje.slice(0, 3).map((t) => `<li><i class="p-${prioCls(t.priority)}"></i>${esc(t.title)}</li>`).join('')}</ul>` : ''}
            <a class="btn small in-on-hero" href="#/trabalho">Abrir o Trabalho</a>
          </div>
        </section>`}
        ${G ? G.numeros(data, yn) : `<section class="card in-year in-a" style="--d:3">
          <div class="in-card-head"><span class="eyebrow">${data.year} em números</span><span class="in-year-pct">${yn.yearPct}% do ano</span></div>
          <div class="in-weeks" role="img" aria-label="Semana ${yn.weekNow} de 52">${weeks}</div>
          <div class="in-nums">
            <div><b data-count="${yn.weeksLeft}">${yn.weeksLeft}</b><span>${yn.weeksLeft === 1 ? "semana até ao fim do ano" : "semanas até ao fim do ano"}</span></div>
            <div><b data-count="${yn.goalsDone}">${yn.goalsDone}</b><span>objetivos cumpridos</span></div>
            <div><b data-count="${data.habitosAno}">${data.habitosAno}</b><span>hábitos feitos</span></div>
            <div><b data-count="${data.diasEscritosAno}">${data.diasEscritosAno}</b><span>dias escritos</span></div>
            <div><b data-count="${data.tarefasAno}">${data.tarefasAno}</b><span>tarefas finalizadas</span></div>
            <div><b data-count="${data.publicadosAno}">${data.publicadosAno}</b><span>publicações</span></div>
          </div>
        </section>`}
        ${habitsCard()}
        <section class="card in-balance in-a" style="--d:5">
          <div class="in-card-head"><span class="eyebrow">Equilíbrio de vida</span><div class="seg seg-mini" role="tablist" aria-label="Como se calcula"><button role="tab" data-roda="auto" aria-selected="${data.rodaModo !== 'eu'}">Automático</button><button role="tab" data-roda="eu" aria-selected="${data.rodaModo === 'eu'}">Como me sinto</button></div></div>
          ${data.rodaModo === 'eu' ? rodaEu() : balanceWheel(scores) + '<p class="hint">Dos teus hábitos e objetivos nos últimos 7 dias.</p>'}
        </section>
        ${G ? G.diario(data, chart) : `<section class="card in-pulse in-a" style="--d:6">
          <div class="in-card-head"><span class="eyebrow">Diário · 30 dias</span><a href="#/diario" class="in-link">Escrever</a></div>
          <div class="in-pulse-num"><b data-count="${chart.total}">${chart.total.toLocaleString('pt-PT')}</b><span>palavras em ${chart.written} ${chart.written === 1 ? 'dia' : 'dias'}${chart.streak > 1 ? ' · ' + icon('fogo', 'ic-inline') + chart.streak + ' seguidos' : ''}</span></div>
          ${chart.svg}
        </section>`}
        ${G ? G.ig(data) : `<a class="card in-kpi in-kpi-ig in-a" style="--d:7" href="#/instagram"><span class="in-kpi-k">Instagram</span><b>${nextPost ? nextPost.time + ' · ' + whenLabel(dayDiff(nextPost.date)) : 'Nada agendado'}</b><span>${nextPost ? esc(nextPost.kind) + ' · ' + esc((nextPost.caption || 'sem legenda').slice(0, 60)) : 'Agenda a próxima publicação'}</span></a>`}
        ${G ? G.anos(data) : `<a class="card in-kpi in-kpi-fam in-kpi-invert in-a" style="--d:7.5" href="#/familia"><span class="in-kpi-k">Próximo aniversário</span><b>${nextB ? esc(nextB.c.name) : 'Sem aniversários'}</b><span>${nextB ? nextB.d.getDate() + ' de ' + MESES[nextB.d.getMonth()] + ' · ' + whenLabel(dayDiff(keyOf(nextB.d))) : 'Junta a família'}</span></a>`}
        ${G ? G.saude(data) : `<a class="card in-kpi in-kpi-sd in-a" style="--d:8" href="#/saude"><span class="in-kpi-k">Saúde</span><b>${sd.late.length ? sd.late.length + (sd.late.length === 1 ? ' toma por marcar' : ' tomas por marcar') : 'Medicação em dia'}</b><span>${nextCons ? 'Consulta ' + whenLabel(dayDiff(nextCons.date)) + ' às ' + nextCons.time : 'Sem consultas nos próximos dias'}</span></a>`}
        ${goalsCard()}
        <section class="card in-board in-a" style="--d:10">
          <div class="in-card-head"><span class="eyebrow">Post-its</span><button class="btn ghost small" id="in-note-new">Novo post-it</button></div>
          <div class="in-notes" id="in-notes">${data.notas.length ? data.notas.map((nt, i) => `
            <div class="in-note c-${nt.color || 'amarelo'}" style="--tilt:${[-2.2, 1.6, -1, 2.4, -1.8, 1][i % 6]}deg" data-note="${nt.id}">
              <span class="in-pin" aria-hidden="true"></span>
              <textarea aria-label="Post-it" maxlength="280" placeholder="Escreve aqui…">${esc(nt.text)}</textarea>
              <span class="in-note-tools"><button class="in-note-btn" data-color="${nt.id}" aria-label="Mudar a cor">●</button><button class="in-note-btn" data-delnote="${nt.id}" aria-label="Apagar post-it">✕</button></span>
            </div>`).join('') : '<p class="empty small">Ideias rápidas, lembretes, listas de compras. Carrega em "Novo post-it".</p>'}</div>
        </section>
        ${G ? '<div class="dia-slot" id="fx-slot"></div>' : ''}
      </div>${G ? G.rodape() : ''}`;
    if (!diaCards) diaCards = mountDia(main, { toast, grande });
    diaCards.attach($('#dia-slot'));
    if (!metasCards) metasCards = mountMetas(main, { toast });
    metasCards.attach($('#mt-slot'));
    if (eNuvens() && !palco) palco = montaPalco(main);
    if (palco) palco.poe(data);
    if (G && !faixa) faixa = G.montaFaixa();
    if (G) { faixa.poe($('#fx-slot')); faixa.atualiza(); }
    bento.pinta();
    if (paisStop) paisStop();
    paisStop = montaPaisagem($('#in-cena'), tempoAtual, G ? G.cenaSvg : undefined);
    paintWeather();
  }

  async function paintWeather() {
    const w = await weather();
    if (w && (!tempoAtual || tempoAtual.code !== w.code)) { tempoAtual = w; if (paisStop && paisStop.tempo) paisStop.tempo(w); }
    const el = $('#in-weather');
    if (!el) return;
    if (!w) { el.textContent = ''; return; }
    const txt = TEMPO[w.code] || '';
    el.innerHTML = `${weatherSvg(w.code, 'wx in-wx')} ${w.t}° <small>Lisboa · ${esc(txt)} · ${w.min}°/${w.max}°</small>`;
  }

  async function load() {
    if (PC.matches && !pc) pc = await import('./inicio-pc.js').catch(() => null);
    if (disposed) return;
    if (eNuvens() && !palco) palco = montaPalco(main);
    const [fresh] = await Promise.all([gather(), palco && firstPaint ? Promise.race([palco.pronto, new Promise((r) => setTimeout(r, 500))]) : null]);
    if (disposed) return;
    if (data) fresh.notas.forEach((nt) => { const mine = data.notas.find((x) => x.id === nt.id); if (mine) nt.text = mine.text; });
    data = fresh; paint();
  }

  // Modo Ecrã: painel próprio para TV (js/ecra.js), em ecrã inteiro e com o ecrã sempre ligado.
  function toggleScreen() { import('./ecra.js').then((m) => m.openEcra()); }

  // ---------- Editores ----------
  const actions = (canDelete) => `<div class="ig-dlg-actions">${canDelete ? '<button type="button" class="btn danger" id="in-del">Apagar</button>' : ''}<span class="spacer"></span><button type="button" class="btn ghost" id="in-cancel">Cancelar</button><button type="submit" class="btn">Guardar</button></div>`;
  const areaSelect = (v) => `<label>Área<select name="area">${AREAS.map(([id, nm]) => `<option value="${id}"${(v || 'vida') === id ? ' selected' : ''}>${nm}</option>`).join('')}</select></label>`;
  const stepRow = (s) => `<span class="in-step"><input type="checkbox" ${s.done ? 'checked' : ''} aria-label="Feito"><input name="step" value="${esc(s.t)}" placeholder="Passo"><button type="button" class="icon-btn sm" data-rmstep aria-label="Tirar passo">✕</button></span>`;

  function openEditor(type, item) {
    editing = { type, item: item || null };
    const v = item || {};
    if (type === 'habito') {
      const days = v.days && v.days.length ? v.days : [0, 1, 2, 3, 4, 5, 6];
      form.innerHTML = `<h2 id="in-dlg-title">${item ? 'Hábito' : 'Novo hábito'}</h2>
        <div class="row2"><label>Nome<input name="name" required value="${esc(v.name)}" placeholder="Ex.: Beber água, Ler 10 páginas"></label>${areaSelect(v.area)}</div>
        <div class="row2"><label>Símbolo<input name="icon" maxlength="4" value="${esc(v.icon || '')}" placeholder="💧 📚 🏃 💶"></label><label>Vezes por dia<input name="goal" type="number" min="1" max="12" value="${v.goal || 1}"></label></div>
        <fieldset class="in-days"><legend>Em que dias</legend>${[1, 2, 3, 4, 5, 6, 0].map((d) => `<label class="in-day"><input type="checkbox" name="day" value="${d}" ${days.includes(d) ? 'checked' : ''}><span>${DIAS[d].slice(0, 3)}</span></label>`).join('')}</fieldset>
        ${actions(!!item)}`;
    } else if (type === 'objetivo') {
      const mode = v.steps && v.steps.length ? 'passos' : (item ? 'valor' : 'passos');
      form.innerHTML = `<h2 id="in-dlg-title">${item ? 'Objetivo' : 'Novo objetivo'}</h2>
        <div class="row2"><label>Objetivo<input name="title" required value="${esc(v.title)}" placeholder="Ex.: Viagem ao Japão"></label>${areaSelect(v.area)}</div>
        <div class="seg in-mode" role="tablist"><button type="button" role="tab" data-mode="passos" aria-selected="${mode === 'passos'}">Com passos</button><button type="button" role="tab" data-mode="valor" aria-selected="${mode === 'valor'}">Com valor</button></div>
        <div class="in-mode-passos" ${mode === 'passos' ? '' : 'hidden'}><div class="in-steps" id="in-steps">${(v.steps && v.steps.length ? v.steps : [{ t: '', done: false }]).map(stepRow).join('')}</div><button type="button" class="btn ghost small" id="in-addstep">Juntar passo</button></div>
        <div class="in-mode-valor" ${mode === 'valor' ? '' : 'hidden'}><div class="row2"><label>Já tenho<input name="current" type="number" inputmode="decimal" step="any" min="0" value="${v.current ?? 0}"></label><label>Quero chegar a<input name="target" type="number" inputmode="decimal" step="any" min="0" value="${v.target ?? ''}"></label></div><label>Unidade<input name="unit" value="${esc(v.unit ?? '€')}" placeholder="€, km, livros…"></label></div>
        ${actions(!!item)}`;
      form.dataset.mode = mode;
    } else {
      form.innerHTML = `<h2 id="in-dlg-title">Lema do ano</h2><label>Uma frase para te guiar em ${data.year}<input name="lema" maxlength="120" value="${esc(data.lema)}" placeholder="Ex.: Escolho viver, não apenas cumprir."></label>${actions(false)}`;
    }
    dlg.showModal();
  }

  on(form, 'click', async (e) => {
    const t = e.target.closest('button');
    if (!t) return;
    if (t.id === 'in-cancel') { dlg.close(); return; }
    if (t.dataset.mode) {
      form.dataset.mode = t.dataset.mode;
      form.querySelectorAll('[data-mode]').forEach((b) => b.setAttribute('aria-selected', String(b === t)));
      form.querySelector('.in-mode-passos').hidden = t.dataset.mode !== 'passos';
      form.querySelector('.in-mode-valor').hidden = t.dataset.mode !== 'valor';
      return;
    }
    if (t.id === 'in-addstep') { $('#in-steps').insertAdjacentHTML('beforeend', stepRow({ t: '', done: false })); $('#in-steps').lastElementChild.querySelector('[name=step]').focus(); return; }
    if (t.hasAttribute('data-rmstep')) { t.parentElement.remove(); return; }
    if (t.id === 'in-del' && editing.item) {
      if (!confirm('Apagar de vez?')) return;
      await comAnular(editing.type === 'habito' ? 'Hábito apagado' : 'Objetivo apagado', () => db.del('settings', editing.type + ':' + editing.item.id));
      dlg.close(); load();
    }
  });
  on(form, 'submit', async (e) => {
    e.preventDefault();
    if (!form.reportValidity()) return;
    const id = editing.item ? editing.item.id : uid();
    const created = editing.item ? editing.item.created : new Date().toISOString();
    if (editing.type === 'habito') {
      const days = Array.from(form.querySelectorAll('[name=day]:checked')).map((i) => Number(i.value));
      if (!days.length) { alert('Escolhe pelo menos um dia.'); return; }
      await db.set('settings', 'habito:' + id, { id, created, name: form.name.value.trim(), area: form.area.value, icon: form.icon.value.trim(), goal: Math.max(1, Math.min(12, Number(form.goal.value) || 1)), days: days.length === 7 ? [] : days, order: editing.item ? editing.item.order : data.habitos.length });
      toast('Hábito guardado.');
    } else if (editing.type === 'objetivo') {
      const g = { id, created, title: form.title.value.trim(), area: form.area.value };
      if (form.dataset.mode === 'passos') {
        g.steps = Array.from(form.querySelectorAll('.in-step')).map((r) => ({ t: r.querySelector('[name=step]').value.trim(), done: r.querySelector('[type=checkbox]').checked })).filter((s) => s.t);
        if (!g.steps.length) { alert('Escreve pelo menos um passo.'); return; }
      } else {
        g.current = Number(form.current.value) || 0; g.target = Number(form.target.value); g.unit = form.unit.value.trim();
        if (!g.target) { alert('Escreve o valor a atingir.'); return; }
      }
      await db.set('settings', 'objetivo:' + id, g);
      toast(goalPct(g) >= 100 ? 'Objetivo cumprido!' : 'Objetivo guardado.');
    } else {
      await db.set('settings', 'lema', form.lema.value.trim());
    }
    dlg.close(); load();
  });

  const saveNote = async (nt) => { await db.set('settings', 'nota:' + nt.id, nt); };
  const noteTimers = new Map(); // um temporizador por post-it, para não perder nenhum
  const flushNotes = () => { noteTimers.forEach((tm, id) => { clearTimeout(tm); const nt = data && data.notas.find((x) => x.id === id); if (nt) saveNote(nt); }); noteTimers.clear(); };
  let rodaT = null;
  on(main, 'input', (e) => {
    if (e.target.dataset && e.target.dataset.rodaeu) {
      const r = { ...(data.rodaEu || {}) }; r[e.target.dataset.rodaeu] = Number(e.target.value); data.rodaEu = r;
      e.target.nextElementSibling.textContent = e.target.value;
      clearTimeout(rodaT); rodaT = setTimeout(async () => { await db.set('settings', 'roda-eu', data.rodaEu); paint(); }, 450);
      return;
    }
    const ta = e.target.closest('.in-note textarea');
    if (!ta) return;
    const id = ta.closest('.in-note').dataset.note;
    const nt = data.notas.find((x) => x.id === id);
    nt.text = ta.value;
    clearTimeout(noteTimers.get(id)); noteTimers.set(id, setTimeout(() => { noteTimers.delete(id); saveNote(nt); }, 500));
  });

  async function setHabit(id, value) {
    const k = 'hfeito:' + data.today + ':' + id;
    if (value) { await db.set('settings', k, value); data.feitos[data.today + ':' + id] = value; } else { await db.del('settings', k); delete data.feitos[data.today + ':' + id]; }
    vibra(value ? 'feito' : 'leve');
    data.habitosAno = Object.entries(data.feitos).filter(([kk, v]) => kk.startsWith(data.year) && v).length;
    paint();
  }

  // Marcar uma tarefa na folha de «O meu dia». Desmarcar devolve-a ao estado em que estava.
  const eraEstado = new Map();
  async function marcaTarefa(id) {
    const t = await db.get('trabalho', id); if (!t) { load(); return; }
    if (t.status === 'done') { t.status = eraEstado.get(id) || 'todo'; t.doneDate = null; } else { eraEstado.set(id, t.status); t.status = 'done'; t.doneDate = keyOf(new Date()); }
    vibra(t.status === 'done' ? 'feito' : 'leve');
    await db.set('trabalho', id, t); await load();
    main.querySelector(`[data-tarefa="${CSS.escape(id)}"]`)?.focus({ preventScroll: true });
  }

  on(main, 'click', async (e) => {
    const t = e.target.closest('button');
    if (!t || dlg.contains(t)) return;
    if (t.id === 'in-screen') { toggleScreen(); return; }
    if (t.dataset.pc) { pc.acao(t.dataset.pc, main); return; }
    if (t.dataset.tarefa) { marcaTarefa(t.dataset.tarefa); return; }
    if (t.id === 'in-manha' || t.id === 'in-manha-x') {
      localStorage.setItem('fp-manha', data.today); t.closest('.in-manha').remove();
      if (t.id === 'in-manha') { for (let i = 0; i < 60 && !document.querySelector('.voz-btn'); i++) await new Promise((ok) => setTimeout(ok, 100)); window.dispatchEvent(new CustomEvent('fp-angel', { detail: 'Bom dia' })); }
      return;
    }
    if (t.id === 'in-org') { bento.aberto() ? bento.fecha() : bento.abre(); return; }
    if (t.dataset.roda) { data.rodaModo = t.dataset.roda; await db.set('settings', 'roda-modo', data.rodaModo); paint(); return; }
    if (t.id === 'in-name') { const nome = prompt('Como te devo chamar?', data.nome || ''); if (nome !== null) { await db.set('settings', 'nome', nome.trim().slice(0, 30)); load(); } return; }
    if (t.id === 'in-lema') { openEditor('lema'); return; }
    if (t.dataset.new) { openEditor(t.dataset.new); return; }
    if (t.dataset.hedit) { openEditor('habito', data.habitos.find((h) => h.id === t.dataset.hedit)); return; }
    if (t.dataset.goal) { openEditor('objetivo', data.objetivos.find((g) => g.id === t.dataset.goal)); return; }
    if (t.dataset.htoggle) { const h = data.habitos.find((x) => x.id === t.dataset.htoggle); setHabit(h.id, (data.feitos[data.today + ':' + h.id] || 0) >= 1 ? 0 : 1); return; }
    if (t.dataset.hcount) { const cur = data.feitos[data.today + ':' + t.dataset.hcount] || 0; const nn = Number(t.dataset.n); setHabit(t.dataset.hcount, cur === nn ? nn - 1 : nn); return; }
    if (t.id === 'in-note-new') {
      const nt = { id: uid(), text: '', color: CORES[data.notas.length % CORES.length], created: new Date().toISOString(), order: data.notas.length };
      await saveNote(nt); data.notas.push(nt); paint();
      const ta = main.querySelector(`[data-note="${nt.id}"] textarea`); if (ta) ta.focus();
      return;
    }
    if (t.dataset.color) { const nt = data.notas.find((x) => x.id === t.dataset.color); nt.color = CORES[(CORES.indexOf(nt.color) + 1) % CORES.length]; await saveNote(nt); paint(); return; }
    if (t.dataset.delnote) {
      const nt = data.notas.find((x) => x.id === t.dataset.delnote);
      if (nt.text && !confirm('Apagar este post-it?')) return;
      if (nt.text) await comAnular('Post-it apagado', () => db.del('settings', 'nota:' + nt.id)); else await db.del('settings', 'nota:' + nt.id);
      data.notas = data.notas.filter((x) => x !== nt); paint();
    }
  });
  on(document, 'visibilitychange', async () => {
    if (document.hidden) { flushNotes(); return; }
    load();
  });
  on(window, 'fp-sync', () => load());

  let lastHour = new Date().getHours();
  clockTimer = setInterval(() => {
    const el = $('#in-time');
    if (el) el.textContent = clockText().time;
    const hr = new Date().getHours();
    if (hr !== lastHour) { lastHour = hr; load(); } // muda a saudação e o resumo à hora certa
  }, 5000);
  load();

  // Passar de janela larga a estreita (ou ao contrário) troca os desenhos.
  const troca = () => load().then(() => { if (diaCards) diaCards.refresh(); });
  PC.addEventListener('change', troca); offs.push(() => PC.removeEventListener('change', troca));

  // Mudar de tema com o Início aberto põe ou tira a fila e os passos.
  on(window, 'fp-tema', () => { if (palco && !eNuvens()) { palco.fim(); palco = null; } paint(); });

  return () => {
    disposed = true;
    offs.forEach((f) => f());
    if (diaCards) diaCards.destroy();
    if (metasCards) metasCards.destroy();
    bento.destroy(); if (palco) palco.fim(); if (faixa) faixa.fim();
    clearInterval(clockTimer); if (paisStop) paisStop(); clearInterval(refreshTimer); flushNotes();
    if (screen() && !document.querySelector('.ec')) { document.body.classList.remove('screen-mode'); wakeLock?.release().catch(() => {}); if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); }
    if (dlg.open) dlg.close();
  };
}
