// Temporizador de foco: mostrador de cozinha (0–60 min), 25/45 min de foco, pausa de 5.
// O estado fica em localStorage (sobrevive a mudar de secção ou fechar a app);
// as sessões terminadas ficam em settings 'foco:AAAA-MM-DD' = { min, n } (sincroniza).
import { db } from './db.js';

const KEY = 'fp-foco';
const PRESETS = [['foco', 25, 'Foco 25'], ['foco', 45, 'Foco 45'], ['pausa', 5, 'Pausa 5']];
const pad = (n) => String(n).padStart(2, '0');
const dayKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export function getFoco() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    if (s && s.total > 0) return s;
  } catch { /* estado estragado: recomeça */ }
  return { mode: 'foco', total: 1500, left: 1500, end: null, task: '' };
}
function saveFoco(s) { localStorage.setItem(KEY, JSON.stringify(s)); window.dispatchEvent(new CustomEvent('fp-foco', { detail: s })); }
export function remaining(s, now = Date.now()) { return s.end ? Math.max(0, (s.end - now) / 1000) : s.left; }
const fmt = (sec) => { const t = Math.ceil(sec); return `${pad(Math.floor(t / 60))}:${pad(t % 60)}`; };

function start(s) { if (s.end) return s; const left = s.left > 0 ? s.left : s.total; s.end = Date.now() + left * 1000; askNotify(); return s; }
function pause(s) { if (!s.end) return s; s.left = remaining(s); s.end = null; return s; }
function reset(s) { s.end = null; s.left = s.total; return s; }
function setMinutes(s, min, mode) { s.total = Math.max(1, Math.min(60, Math.round(min))) * 60; s.left = s.total; s.end = null; if (mode) s.mode = mode; return s; }

function askNotify() {
  if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission().catch(() => {});
}

let audio;
function bell() {
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    const t0 = audio.currentTime + 0.05;
    for (let i = 0; i < 3; i++) {
      for (const [f, g] of [[880, 0.28], [1320, 0.12], [2210, 0.05]]) {
        const o = audio.createOscillator(); const v = audio.createGain();
        o.type = 'sine'; o.frequency.value = f;
        const t = t0 + i * 0.7;
        v.gain.setValueAtTime(0.0001, t); v.gain.exponentialRampToValueAtTime(g, t + 0.01); v.gain.exponentialRampToValueAtTime(0.0001, t + 1.1);
        o.connect(v).connect(audio.destination); o.start(t); o.stop(t + 1.2);
      }
    }
  } catch { /* sem som disponível */ }
}

async function finish(s) {
  const was = s.mode;
  const mins = Math.round(s.total / 60);
  if (was === 'foco') {
    const k = 'foco:' + dayKey();
    const cur = (await db.get('settings', k)) || { min: 0, n: 0 };
    await db.set('settings', k, { min: cur.min + mins, n: cur.n + 1 });
  }
  bell();
  if (navigator.vibrate) navigator.vibrate([300, 150, 300, 150, 600]);
  const msg = was === 'foco' ? `Terminaste ${mins} ${mins === 1 ? "minuto" : "minutos"} de foco${s.task ? ' em “' + s.task + '”' : ''}. Faz uma pausa.` : 'A pausa acabou. Vamos a mais uma?';
  if ('Notification' in window && Notification.permission === 'granted' && document.hidden) {
    try { new Notification('FortyPlanner', { body: msg, icon: 'icons/forty-192.png', tag: 'fp-foco' }); } catch { /* alguns telemóveis só aceitam via service worker */ }
  }
  // Prepara a fase seguinte, sem a arrancar sozinha.
  const next = was === 'foco' ? setMinutes(s, 5, 'pausa') : setMinutes(s, s.lastFoco || 25, 'foco');
  if (was === 'foco') next.lastFoco = mins;
  saveFoco(next);
  window.dispatchEvent(new CustomEvent('fp-foco-fim', { detail: { msg, mode: was } }));
}

// Corre sempre (em qualquer secção): termina a sessão e mostra a pílula flutuante.
export function initFoco() {
  const pill = document.createElement('a');
  pill.className = 'foco-pill'; pill.href = '#/trabalho'; pill.hidden = true;
  pill.setAttribute('aria-label', 'Temporizador de foco a correr');
  document.body.appendChild(pill);
  let busy = false;
  const tick = async () => {
    const s = getFoco();
    const onTrabalho = location.hash.startsWith('#/trabalho');
    if (s.end && remaining(s) <= 0 && !busy) { busy = true; await finish(s).finally(() => { busy = false; }); return; }
    pill.hidden = !s.end || onTrabalho;
    if (s.end) { pill.dataset.mode = s.mode; pill.innerHTML = `<i></i>${s.mode === 'foco' ? 'Foco' : 'Pausa'} <b>${fmt(remaining(s))}</b>`; }
  };
  const toast = document.createElement('div');
  toast.className = 'toast foco-toast'; toast.setAttribute('role', 'status'); toast.setAttribute('aria-live', 'polite');
  document.body.appendChild(toast);
  window.addEventListener('fp-foco-fim', (e) => { toast.textContent = e.detail.msg; toast.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => toast.classList.remove('on'), 6000); });
  setInterval(tick, 1000);
  window.addEventListener('hashchange', tick);
  window.addEventListener('fp-foco', tick);
  document.addEventListener('visibilitychange', tick);
  tick();
}

// Cartão no Trabalho. getTasks() devolve as tarefas para o seletor.
export function mountFoco(el, getTasks) {
  let raf = 0; let drag = false; let lastSec = -1;
  const C = 110; const R = 88;

  const pt = (deg, r) => { const a = (deg - 90) * Math.PI / 180; return [(C + r * Math.cos(a)).toFixed(2), (C + r * Math.sin(a)).toFixed(2)]; };
  const wedge = (sec) => {
    const deg = Math.min(359.99, sec / 3600 * 360);
    if (deg <= 0.01) return '';
    const [x, y] = pt(deg, R - 6);
    return `M ${C} ${C} L ${C} ${C - R + 6} A ${R - 6} ${R - 6} 0 ${deg > 180 ? 1 : 0} 1 ${x} ${y} Z`;
  };
  let ticks = '';
  for (let i = 0; i < 60; i++) {
    const big = i % 5 === 0;
    const [x1, y1] = pt(i * 6, R + 4); const [x2, y2] = pt(i * 6, big ? R + 13 : R + 9);
    ticks += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="${big ? 'big' : ''}"/>`;
    if (big) { const [tx, ty] = pt(i * 6, R - 16); ticks += `<text x="${tx}" y="${ty}">${i}</text>`; }
  }

  el.innerHTML = `
    <div class="foco-head"><h2 class="card-title">Temporizador de foco</h2><span class="foco-hoje" id="foco-hoje"></span></div>
    <div class="foco-dial" id="foco-dial" role="slider" tabindex="0" aria-label="Minutos do temporizador" aria-valuemin="1" aria-valuemax="60">
      <svg viewBox="-6 -6 232 232" aria-hidden="true">
        <circle cx="${C}" cy="${C}" r="${R + 18}" class="f-rim"/>
        <circle cx="${C}" cy="${C}" r="${R}" class="f-face"/>
        <path class="f-wedge" id="foco-wedge"/>
        <g class="f-ticks">${ticks}</g>
        <polygon points="${C - 7},${C - R - 22} ${C + 7},${C - R - 22} ${C},${C - R - 12}" class="f-mark"/>
        <circle cx="${C}" cy="${C}" r="30" class="f-knob"/>
        <line x1="${C}" y1="${C}" x2="${C}" y2="${C - R + 10}" class="f-hand" id="foco-hand"/>
        <circle cx="${C}" cy="${C}" r="5" class="f-pin"/>
      </svg>
    </div>
    <div class="foco-time" aria-live="off"><b id="foco-time">25:00</b><span id="foco-mode">foco</span></div>
    <div class="foco-presets">${PRESETS.map(([m, n, l]) => `<button class="foco-chip" data-foco-preset="${m}:${n}">${l}</button>`).join('')}</div>
    <label class="foco-task">Em que vais trabalhar?<input id="foco-task" list="foco-tasks" maxlength="120" placeholder="Opcional"></label>
    <datalist id="foco-tasks"></datalist>
    <div class="foco-actions"><button class="btn ghost" data-foco="reset">Repor</button><button class="btn" data-foco="toggle" id="foco-toggle">Começar</button></div>
    <div class="foco-week" id="foco-week" aria-label="Minutos de foco nos últimos 7 dias"></div>`;

  const $ = (s) => el.querySelector(s);
  const dial = $('#foco-dial');

  const draw = () => {
    const s = getFoco();
    const rem = remaining(s);
    $('#foco-wedge').setAttribute('d', wedge(rem));
    const deg = rem / 3600 * 360;
    const [hx, hy] = pt(deg, R - 10);
    const hand = $('#foco-hand'); hand.setAttribute('x2', hx); hand.setAttribute('y2', hy);
    const sec = Math.ceil(rem);
    if (sec !== lastSec) {
      lastSec = sec;
      $('#foco-time').textContent = fmt(rem);
      dial.setAttribute('aria-valuenow', String(Math.ceil(rem / 60)));
      dial.setAttribute('aria-valuetext', fmt(rem));
    }
    if (s.end) raf = requestAnimationFrame(draw); else raf = 0;
  };
  const paintState = () => {
    const s = getFoco();
    el.dataset.mode = s.mode; el.classList.toggle('running', !!s.end);
    $('#foco-mode').textContent = s.end ? (s.mode === 'foco' ? 'a focar' : 'em pausa') : (s.mode === 'foco' ? 'foco' : 'pausa');
    $('#foco-toggle').textContent = s.end ? 'Pausar' : (s.left < s.total ? 'Continuar' : 'Começar');
    const inp = $('#foco-task'); if (document.activeElement !== inp) inp.value = s.task || '';
    inp.disabled = !!s.end;
    el.querySelectorAll('[data-foco-preset]').forEach((b) => { const [m, n] = b.dataset.focoPreset.split(':'); b.classList.toggle('on', !s.end && m === s.mode && Number(n) * 60 === s.total); b.disabled = !!s.end; });
    lastSec = -1;
    cancelAnimationFrame(raf); draw();
  };
  const paintStats = async () => {
    const days = []; const d = new Date();
    for (let i = 6; i >= 0; i--) { const x = new Date(d); x.setDate(d.getDate() - i); days.push(x); }
    const vals = await Promise.all(days.map((x) => db.get('settings', 'foco:' + dayKey(x))));
    const today = vals[6] || { min: 0, n: 0 };
    $('#foco-hoje').textContent = today.n ? `Hoje: ${today.n} ${today.n === 1 ? 'sessão' : 'sessões'} · ${today.min} min` : 'Hoje: ainda nenhuma sessão';
    const max = Math.max(25, ...vals.map((v) => (v ? v.min : 0)));
    const L = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
    $('#foco-week').innerHTML = days.map((x, i) => { const m = vals[i] ? vals[i].min : 0; return `<div title="${m} min"><span class="${m ? '' : 'zero'}" style="height:${Math.round(m / max * 100)}%"></span><em>${i === 6 ? 'Hoje' : L[x.getDay()]}</em></div>`; }).join('');
    const list = (getTasks() || []).filter((t) => t.status !== 'done').slice(0, 30);
    $('#foco-tasks').innerHTML = list.map((t) => `<option value="${t.title.replace(/"/g, '&quot;')}">`).join('');
  };

  const update = (fn) => { const s = fn(getFoco()); saveFoco(s); paintState(); };
  const onClick = (e) => {
    const b = e.target.closest('button'); if (!b || !el.contains(b)) return;
    if (b.dataset.focoPreset) { const [m, n] = b.dataset.focoPreset.split(':'); update((s) => setMinutes(s, Number(n), m)); return; }
    if (b.dataset.foco === 'reset') update(reset);
    if (b.dataset.foco === 'toggle') update((s) => { s.task = $('#foco-task').value.trim(); if (s.mode === 'foco') s.lastFoco = Math.round(s.total / 60); return s.end ? pause(s) : start(s); });
  };
  const angleMin = (e) => {
    const r = dial.querySelector('svg').getBoundingClientRect();
    const x = e.clientX - (r.left + r.width / 2); const y = e.clientY - (r.top + r.height / 2);
    let deg = Math.atan2(x, -y) * 180 / Math.PI; if (deg < 0) deg += 360;
    return Math.max(1, Math.round(deg / 6)) || 60;
  };
  const onDown = (e) => { if (getFoco().end) return; drag = true; dial.setPointerCapture(e.pointerId); onMove(e); };
  const onMove = (e) => { if (!drag) return; e.preventDefault(); const m = angleMin(e); const s = getFoco(); if (s.total !== m * 60) { setMinutes(s, m); saveFoco(s); paintState(); } };
  const onUp = () => { drag = false; };
  const onKey = (e) => {
    const s = getFoco(); if (s.end) return;
    const step = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, PageUp: 5, PageDown: -5 }[e.key];
    if (step) { e.preventDefault(); update((x) => setMinutes(x, Math.round(x.total / 60) + step)); }
    else if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); $('#foco-toggle').click(); }
  };
  const onFoco = () => paintState();
  const onFim = () => { paintState(); paintStats(); };

  el.addEventListener('click', onClick);
  dial.addEventListener('pointerdown', onDown); dial.addEventListener('pointermove', onMove);
  dial.addEventListener('pointerup', onUp); dial.addEventListener('pointercancel', onUp);
  dial.addEventListener('keydown', onKey);
  window.addEventListener('fp-foco', onFoco);
  window.addEventListener('fp-foco-fim', onFim);
  paintState(); paintStats();

  return {
    refresh: paintStats,
    destroy() {
      cancelAnimationFrame(raf);
      window.removeEventListener('fp-foco', onFoco);
      window.removeEventListener('fp-foco-fim', onFim);
    }
  };
}

// Para o assistente de voz.
export function startFoco(min, task = '') {
  const s = getFoco();
  if (min) setMinutes(s, min, 'foco');
  if (task) s.task = task;
  if (s.mode === 'foco') s.lastFoco = Math.round(s.total / 60);
  saveFoco(start(s));
  return Math.round(remaining(s) / 60);
}
export function pauseFoco() { const s = getFoco(); const was = !!s.end; saveFoco(pause(s)); return was; }
