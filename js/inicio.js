import { db } from './db.js';
import { saudeAlerts } from './saude.js';

// Início: saudação, resumo do dia de todas as secções, objetivos, post-its e modo Ecrã (para TV ou monitor).
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const DIAS = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
const CORES = ['amarelo', 'rosa', 'verde', 'azul', 'lilas'];
const TEMPO = { 0: ['Céu limpo', '☀️'], 1: ['Pouco nublado', '🌤️'], 2: ['Parcialmente nublado', '⛅'], 3: ['Nublado', '☁️'], 45: ['Nevoeiro', '🌫️'], 48: ['Nevoeiro', '🌫️'], 51: ['Chuvisco', '🌦️'], 53: ['Chuvisco', '🌦️'], 55: ['Chuvisco', '🌦️'], 61: ['Chuva fraca', '🌧️'], 63: ['Chuva', '🌧️'], 65: ['Chuva forte', '🌧️'], 80: ['Aguaceiros', '🌦️'], 81: ['Aguaceiros', '🌦️'], 82: ['Aguaceiros fortes', '⛈️'], 95: ['Trovoada', '⛈️'], 96: ['Trovoada', '⛈️'], 99: ['Trovoada', '⛈️'], 71: ['Neve', '🌨️'], 73: ['Neve', '🌨️'], 75: ['Neve', '🌨️'] };

const pad = (n) => String(n).padStart(2, '0');
const keyOf = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const fromKey = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2));
const euro = (n) => Number(n || 0).toLocaleString('pt-PT', { maximumFractionDigits: 2 });
const greet = (h) => h < 6 ? 'Boa noite' : h < 13 ? 'Bom dia' : h < 20 ? 'Boa tarde' : 'Boa noite';
const dayDiff = (k) => Math.round((fromKey(k) - fromKey(keyOf(new Date()))) / 86400000);
const whenLabel = (n) => n === 0 ? 'hoje' : n === 1 ? 'amanhã' : 'daqui a ' + n + ' dias';

function nextBirthday(c) {
  if (!c.bMonth || !c.bDay) return null;
  const t = fromKey(keyOf(new Date()));
  const at = (y) => new Date(y, c.bMonth - 1, Math.min(c.bDay, new Date(y, c.bMonth, 0).getDate()));
  let d = at(t.getFullYear()); if (d < t) d = at(t.getFullYear() + 1);
  return d;
}

// Tempo em Lisboa (Open-Meteo, gratuito e sem conta). Guardado 30 minutos para não pedir sempre.
async function weather() {
  try {
    const c = JSON.parse(localStorage.getItem('fp-tempo') || 'null');
    if (c && Date.now() - c.at < 30 * 60 * 1000) return c.data;
  } catch (e) { /* ignora */ }
  try {
    const r = await fetch('https://api.open-meteo.com/v1/forecast?latitude=38.72&longitude=-9.14&current=temperature_2m,weather_code&daily=temperature_2m_max,temperature_2m_min&timezone=Europe%2FLisbon&forecast_days=1');
    if (!r.ok) return null;
    const j = await r.json();
    const data = { t: Math.round(j.current.temperature_2m), code: j.current.weather_code, max: Math.round(j.daily.temperature_2m_max[0]), min: Math.round(j.daily.temperature_2m_min[0]) };
    localStorage.setItem('fp-tempo', JSON.stringify({ at: Date.now(), data }));
    return data;
  } catch (e) { return null; }
}

async function gather() {
  const today = keyOf(new Date());
  const [tasks, posts, fam, diario, settings] = await Promise.all(['trabalho', 'instagram', 'familia', 'diario', 'settings'].map((s) => db.all(s).catch(() => [])));
  const t = tasks.map(([, v]) => v);
  const plan = (x) => x.plan || x.due || x.assigned;
  const open = t.filter((x) => x.status !== 'done');
  const hoje = open.filter((x) => plan(x) && plan(x) <= today);
  const feitasHoje = t.filter((x) => x.status === 'done' && x.doneDate === today).length;
  const atrasadas = open.filter((x) => x.due && x.due < today).length;
  const up = posts.map(([, v]) => v).filter((p) => p.date >= today && p.status !== 'Publicado').sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  const bdays = fam.map(([, v]) => v).map((c) => ({ c, d: nextBirthday(c) })).filter((x) => x.d).sort((a, b) => a.d - b.d);
  const words = {};
  diario.forEach(([k, v]) => { words[k] = (String(v.text || '').match(/[\p{L}\p{N}]+/gu) || []).length; });
  const notas = settings.filter(([k]) => String(k).startsWith('nota:')).map(([, v]) => v).sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || (a.created || '').localeCompare(b.created || ''));
  const objetivos = settings.filter(([k]) => String(k).startsWith('objetivo:')).map(([, v]) => v).sort((a, b) => (a.created || '').localeCompare(b.created || ''));
  const nome = (settings.find(([k]) => k === 'nome') || [])[1] || '';
  let saude = { consultas: [], late: [] };
  try { saude = await saudeAlerts(); } catch (e) { /* sem saúde */ }
  return { today, hoje, feitasHoje, atrasadas, up, bdays, words, notas, objetivos, nome, saude, energia: (settings.find(([k]) => k === 'energia:' + today) || [])[1] };
}

function wordChart(words) {
  const days = [];
  const d = new Date(); d.setDate(d.getDate() - 29);
  for (let i = 0; i < 30; i++) { days.push([keyOf(d), words[keyOf(d)] || 0]); d.setDate(d.getDate() + 1); }
  const max = Math.max(50, ...days.map(([, n]) => n));
  const total = days.reduce((s, [, n]) => s + n, 0);
  const written = days.filter(([, n]) => n > 0).length;
  let streak = 0; for (let i = days.length - 1; i >= 0 && days[i][1] > 0; i--) streak++;
  const w = 300, h = 90, bw = w / 30;
  const bars = days.map(([k, n], i) => `<rect x="${(i * bw + 1.5).toFixed(1)}" y="${(h - Math.max(2, n / max * h)).toFixed(1)}" width="${(bw - 3).toFixed(1)}" height="${Math.max(2, n / max * h).toFixed(1)}" rx="2.5" class="${n ? 'on' : ''}"><title>${fromKey(k).getDate()} ${MESES[fromKey(k).getMonth()].slice(0, 3)}: ${n} palavras</title></rect>`).join('');
  return { svg: `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" class="in-bars" role="img" aria-label="Palavras escritas no Diário nos últimos 30 dias">${bars}</svg>`, total, written, streak };
}

export function renderInicio(main) {
  let disposed = false;
  let data = null;
  let clockTimer = null;
  let refreshTimer = null;
  let wakeLock = null;
  const offs = [];
  const on = (el, ev, fn) => { el.addEventListener(ev, fn); offs.push(() => el.removeEventListener(ev, fn)); };

  main.innerHTML = '<div class="in" id="in"></div><div class="toast" id="in-toast" role="status" aria-live="polite"></div>' + `
    <dialog class="ig-dialog card" id="in-dialog" aria-labelledby="in-dlg-title"><form method="dialog" id="in-form">
      <h2 id="in-dlg-title">Novo objetivo</h2>
      <label>Objetivo<input name="title" required placeholder="Ex.: Viagem ao Japão, fundo de emergência"></label>
      <div class="row2">
        <label>Já tenho<input name="current" type="number" inputmode="decimal" step="any" min="0" value="0"></label>
        <label>Quero chegar a<input name="target" type="number" inputmode="decimal" step="any" min="0.01" required></label>
      </div>
      <label>Unidade<input name="unit" value="€" placeholder="€, km, livros…"></label>
      <div class="ig-dlg-actions"><button type="button" class="btn danger" id="in-del">Apagar</button><span class="spacer"></span><button type="button" class="btn ghost" id="in-cancel">Cancelar</button><button type="submit" class="btn">Guardar</button></div>
    </form></dialog>`;
  const $ = (s) => main.querySelector(s);
  const dlg = $('#in-dialog'); const form = $('#in-form');
  let editingGoal = null;
  const toast = (msg) => { const t = $('#in-toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 2400); };
  const screen = () => document.body.classList.contains('screen-mode');

  function clockText() {
    const n = new Date();
    return { time: pad(n.getHours()) + ':' + pad(n.getMinutes()), date: DIAS[n.getDay()] + ', ' + n.getDate() + ' de ' + MESES[n.getMonth()] };
  }

  function paint() {
    if (!data || disposed) return;
    // Mantém o cursor no post-it que estava a ser escrito quando o ecrã é redesenhado.
    const act = document.activeElement;
    const focusNote = act && act.closest && act.closest('.in-note') ? [act.closest('.in-note').dataset.note, act.selectionStart] : null;
    paintInner();
    if (focusNote) { const ta = main.querySelector(`[data-note="${focusNote[0]}"] textarea`); if (ta) { ta.focus(); ta.setSelectionRange(focusNote[1], focusNote[1]); } }
  }

  function paintInner() {
    const c = clockText();
    const h = new Date().getHours();
    const chart = wordChart(data.words);
    const nextPost = data.up[0];
    const nextB = data.bdays[0];
    const sd = data.saude;
    const nextCons = sd.consultas[0];
    const tasksLeft = data.hoje.length;
    const resumo = [
      tasksLeft ? `${tasksLeft} ${tasksLeft === 1 ? 'tarefa' : 'tarefas'}` : 'nenhuma tarefa pendente',
      nextPost && dayDiff(nextPost.date) === 0 ? 'uma publicação às ' + nextPost.time : '',
      nextB && dayDiff(keyOf(nextB.d)) === 0 ? esc(nextB.c.name) + ' faz anos' : '',
      sd.late.length ? sd.late.length + (sd.late.length === 1 ? ' toma' : ' tomas') + ' por marcar' : ''
    ].filter(Boolean);
    $('#in').innerHTML = `
      <div class="page-head in-head">
        <div>
          <div class="eyebrow">${c.date}</div>
          <h1 class="title"><button class="in-name" id="in-name" title="Mudar o nome">${greet(h)}${data.nome ? ', ' + esc(data.nome) : ''}.</button></h1>
          <div class="subtitle">Hoje tens ${resumo.join(', ').replace(/, ([^,]*)$/, ' e $1')}.</div>
        </div>
        <div class="in-head-actions">
          <div class="in-clock" aria-label="Hora"><b id="in-time">${c.time}</b><span id="in-weather" class="in-weather"></span></div>
          <button class="btn ${screen() ? '' : 'ghost'}" id="in-screen">${screen() ? 'Sair do modo Ecrã' : 'Modo Ecrã'}</button>
        </div>
      </div>
      <div class="in-hero-row">
        <section class="card in-hero">
          <div class="in-blob" aria-hidden="true"><span></span><span></span><span></span></div>
          <div class="in-hero-text">
            <div class="eyebrow">O meu dia</div>
            <div class="in-hero-big">${tasksLeft ? tasksLeft + (tasksLeft === 1 ? ' tarefa' : ' tarefas') : 'Tudo em dia'}</div>
            <div class="in-hero-sub">${data.feitasHoje ? data.feitasHoje + ' feita' + (data.feitasHoje === 1 ? '' : 's') + ' hoje' : 'Ainda nenhuma feita hoje'}${data.atrasadas ? ' · ' + data.atrasadas + ' atrasada' + (data.atrasadas === 1 ? '' : 's') : ''}${data.energia ? ' · energia ' + data.energia + '%' : ''}</div>
            <a class="btn small in-on-hero" href="#/trabalho">Abrir o Trabalho</a>
          </div>
        </section>
        <section class="card in-pulse">
          <div class="in-card-head"><span class="eyebrow">Diário · últimos 30 dias</span><a href="#/diario" class="in-link">Escrever</a></div>
          <div class="in-pulse-num"><b>${chart.total.toLocaleString('pt-PT')}</b><span>palavras em ${chart.written} ${chart.written === 1 ? 'dia' : 'dias'}${chart.streak > 1 ? ' · ' + chart.streak + ' dias seguidos' : ''}</span></div>
          ${chart.svg}
        </section>
      </div>
      <div class="in-kpis">
        <a class="card in-kpi" href="#/instagram"><span class="in-kpi-k">Instagram</span><b>${nextPost ? nextPost.time + ' · ' + whenLabel(dayDiff(nextPost.date)) : 'Nada agendado'}</b><span>${nextPost ? esc(nextPost.kind) + ' · ' + esc((nextPost.caption || 'sem legenda').slice(0, 60)) : 'Agenda a próxima publicação'}</span></a>
        <a class="card in-kpi in-kpi-invert" href="#/familia"><span class="in-kpi-k">Próximo aniversário</span><b>${nextB ? esc(nextB.c.name) : 'Sem aniversários'}</b><span>${nextB ? nextB.d.getDate() + ' de ' + MESES[nextB.d.getMonth()] + ' · ' + whenLabel(dayDiff(keyOf(nextB.d))) : 'Junta a família'}</span></a>
        <a class="card in-kpi" href="#/saude"><span class="in-kpi-k">Saúde</span><b>${sd.late.length ? sd.late.length + (sd.late.length === 1 ? ' toma por marcar' : ' tomas por marcar') : 'Medicação em dia'}</b><span>${nextCons ? 'Consulta ' + whenLabel(dayDiff(nextCons.date)) + ' às ' + nextCons.time : 'Sem consultas nos próximos dias'}</span></a>
      </div>
      <div class="in-grid">
        <section class="card in-goals">
          <div class="in-card-head"><h2 class="card-title">Objetivos</h2><button class="btn ghost small" id="in-goal-new">Novo objetivo</button></div>
          ${data.objetivos.length ? data.objetivos.map((g) => { const pct = Math.min(100, Math.round((g.current / g.target) * 100) || 0); return `
            <button class="in-goal" data-goal="${g.id}">
              <span class="in-goal-top"><b>${esc(g.title)}</b><span>${pct}%</span></span>
              <span class="in-bar"><span style="width:${pct}%"></span></span>
              <span class="in-goal-sub">${euro(g.current)} de ${euro(g.target)} ${esc(g.unit || '')}</span>
            </button>`; }).join('') : '<p class="empty small">Junta um objetivo (poupar para uma viagem, ler 20 livros…) e acompanha o progresso aqui e no modo Ecrã.</p>'}
        </section>
        <section class="card in-board">
          <div class="in-card-head"><h2 class="card-title">Post-its</h2><button class="btn ghost small" id="in-note-new">Novo post-it</button></div>
          <div class="in-notes" id="in-notes">${data.notas.length ? data.notas.map((n, i) => `
            <div class="in-note c-${n.color || 'amarelo'}" style="--tilt:${[-2.2, 1.6, -1, 2.4, -1.8, 1][i % 6]}deg" data-note="${n.id}">
              <span class="in-pin" aria-hidden="true"></span>
              <textarea aria-label="Post-it" maxlength="280" placeholder="Escreve aqui…">${esc(n.text)}</textarea>
              <span class="in-note-tools"><button class="in-note-btn" data-color="${n.id}" aria-label="Mudar a cor">●</button><button class="in-note-btn" data-delnote="${n.id}" aria-label="Apagar post-it">✕</button></span>
            </div>`).join('') : '<p class="empty small">Ideias rápidas, lembretes, listas de compras. Carrega em "Novo post-it".</p>'}</div>
        </section>
      </div>`;
    paintWeather();
  }

  async function paintWeather() {
    const w = await weather();
    const el = $('#in-weather');
    if (!el) return;
    if (!w) { el.textContent = ''; return; }
    const [txt, ic] = TEMPO[w.code] || ['', '🌡️'];
    el.innerHTML = `<span aria-hidden="true">${ic}</span> ${w.t}° <small>Lisboa · ${esc(txt)} · ${w.min}°/${w.max}°</small>`;
  }

  async function load() {
    const fresh = await gather();
    if (data) fresh.notas.forEach((n) => { const mine = data.notas.find((x) => x.id === n.id); if (mine) n.text = mine.text; }); // não perde o que ainda não foi guardado
    data = fresh; paint();
  }

  async function toggleScreen() {
    const enter = !screen();
    document.body.classList.toggle('screen-mode', enter);
    if (enter) {
      try { await document.documentElement.requestFullscreen?.(); } catch (e) { /* sem ecrã inteiro */ }
      try { wakeLock = await navigator.wakeLock?.request('screen'); } catch (e) { wakeLock = null; }
      refreshTimer = setInterval(load, 60 * 1000);
    } else {
      clearInterval(refreshTimer); refreshTimer = null;
      try { await wakeLock?.release(); } catch (e) { /* já libertado */ }
      wakeLock = null;
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    }
    paint();
  }

  const saveNote = async (n) => { await db.set('settings', 'nota:' + n.id, n); };
  const noteTimers = new Map(); // um temporizador por post-it, para não perder nenhum
  const flushNotes = () => { noteTimers.forEach((tm, id) => { clearTimeout(tm); const n = data && data.notas.find((x) => x.id === id); if (n) saveNote(n); }); noteTimers.clear(); };
  on(main, 'input', (e) => {
    const ta = e.target.closest('.in-note textarea');
    if (!ta) return;
    const id = ta.closest('.in-note').dataset.note;
    const n = data.notas.find((x) => x.id === id);
    n.text = ta.value;
    clearTimeout(noteTimers.get(id)); noteTimers.set(id, setTimeout(() => { noteTimers.delete(id); saveNote(n); }, 500));
  });

  on(main, 'click', async (e) => {
    const t = e.target.closest('button');
    if (!t || dlg.contains(t)) return;
    if (t.id === 'in-screen') { toggleScreen(); return; }
    if (t.id === 'in-name') {
      const nome = prompt('Como te devo chamar?', data.nome || '');
      if (nome !== null) { await db.set('settings', 'nome', nome.trim().slice(0, 30)); load(); }
      return;
    }
    if (t.id === 'in-note-new') {
      const n = { id: uid(), text: '', color: CORES[data.notas.length % CORES.length], created: new Date().toISOString(), order: data.notas.length };
      await saveNote(n); data.notas.push(n); paint();
      const ta = main.querySelector(`[data-note="${n.id}"] textarea`); if (ta) ta.focus();
      return;
    }
    if (t.dataset.color) { const n = data.notas.find((x) => x.id === t.dataset.color); n.color = CORES[(CORES.indexOf(n.color) + 1) % CORES.length]; await saveNote(n); paint(); return; }
    if (t.dataset.delnote) {
      const n = data.notas.find((x) => x.id === t.dataset.delnote);
      if (n.text && !confirm('Apagar este post-it?')) return;
      await db.del('settings', 'nota:' + n.id); data.notas = data.notas.filter((x) => x !== n); paint(); return;
    }
    if (t.id === 'in-goal-new' || t.dataset.goal) {
      editingGoal = t.dataset.goal ? data.objetivos.find((g) => g.id === t.dataset.goal) : null;
      $('#in-dlg-title').textContent = editingGoal ? 'Objetivo' : 'Novo objetivo';
      form.title.value = editingGoal ? editingGoal.title : '';
      form.current.value = editingGoal ? editingGoal.current : 0;
      form.target.value = editingGoal ? editingGoal.target : '';
      form.unit.value = editingGoal ? editingGoal.unit || '' : '€';
      $('#in-del').hidden = !editingGoal;
      dlg.showModal();
    }
  });
  on($('#in-cancel'), 'click', () => dlg.close());
  on($('#in-del'), 'click', async () => { if (editingGoal && confirm('Apagar este objetivo?')) { await db.del('settings', 'objetivo:' + editingGoal.id); dlg.close(); load(); } });
  on(form, 'submit', async (e) => {
    e.preventDefault();
    if (!form.reportValidity()) return;
    const g = { id: editingGoal ? editingGoal.id : uid(), title: form.title.value.trim(), current: Number(form.current.value) || 0, target: Number(form.target.value), unit: form.unit.value.trim(), created: editingGoal ? editingGoal.created : new Date().toISOString() };
    await db.set('settings', 'objetivo:' + g.id, g);
    dlg.close(); toast(g.current >= g.target ? 'Objetivo cumprido! 🎉' : 'Objetivo guardado.'); load();
  });
  on(document, 'keydown', (e) => { if (e.key === 'Escape' && screen() && !dlg.open) toggleScreen(); });
  on(document, 'visibilitychange', async () => {
    if (document.hidden) { flushNotes(); return; }
    if (screen() && !wakeLock) { try { wakeLock = await navigator.wakeLock?.request('screen'); } catch (err) { /* ignora */ } }
    load();
  });

  let lastHour = new Date().getHours();
  clockTimer = setInterval(() => {
    const el = $('#in-time');
    if (el) el.textContent = clockText().time;
    const hr = new Date().getHours();
    if (hr !== lastHour) { lastHour = hr; load(); } // muda a saudação e o resumo à hora certa
  }, 5000);
  load();

  return () => {
    disposed = true;
    offs.forEach((f) => f());
    clearInterval(clockTimer); clearInterval(refreshTimer); flushNotes();
    if (screen()) { document.body.classList.remove('screen-mode'); wakeLock?.release().catch(() => {}); if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); }
    if (dlg.open) dlg.close();
  };
}
