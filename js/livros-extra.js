// Livros, parte 2 (ideias da app Fable e do vídeo «livros que viram competências"):
// avaliação guiada (nota, como te fez sentir, suspense, picante, como descreves, avisos),
// progresso da leitura por página, números do ano (gráficos, mapa de dias, perfil de leitor, o teu ano em livros),
// lições e citações que viram hábitos ou tarefas, e clubes de leitura com plano por capítulos e votação.
import { comAnular } from './anular.js';
import { db } from './db.js';

const MES3 = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const pad = (n) => String(n).padStart(2, '0');
const keyOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const todayKey = () => keyOf(new Date());
const fromKey = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2));
const dlabel = (k) => { if (!k) return ''; const [y, m, d] = k.split('-').map(Number); return `${d} ${MES3[m - 1]} ${y}`; };
const fmt = (n) => Math.round(n).toLocaleString('pt-PT');
// Cores dos gráficos: azuis, rosas, verdes, amarelo e roxos (nunca castanho).
const PAL = ['#3d8bff', '#ff6b8b', '#34c38f', '#f2b632', '#8b6cff', '#22c3d6', '#ff8fd1', '#7bd88f'];

export const SENTIR = [['😢', 'Triste'], ['😕', 'Desiludido'], ['😐', 'Indiferente'], ['🙂', 'Contente'], ['😍', 'Apaixonado']];
export const SUSPENSE = ['Nenhum', 'Algum', 'Muito', 'Não larguei'];
export const PICANTE = ['Nada', 'Pouco', 'Picante', 'Muito picante'];
export const DESCREVE = {
  Ambiente: ['sombrio', 'tenso', 'misterioso', 'emotivo', 'divertido', 'inspirador', 'reflexivo', 'aventureiro', 'relaxante', 'triste', 'romântico', 'arrepiante'],
  Enredo: ['viciante', 'reviravoltas', 'surpreendente', 'previsível', 'lento', 'ritmo rápido', 'final em aberto', 'final perfeito', 'várias linhas de tempo'],
  Personagens: ['memoráveis', 'complexas', 'protagonista forte', 'vilão marcante', 'desenvolvimento lento', 'difíceis de gostar', 'química entre personagens'],
  Escrita: ['bem estruturado', 'fluido', 'descritivo', 'diálogos fortes', 'capítulos curtos', 'confuso', 'poético', 'bem traduzido'],
  Avisos: ['violência', 'morte', 'abuso', 'abuso infantil', 'drogas', 'suicídio', 'automutilação', 'violência doméstica', 'sexo explícito', 'linguagem forte', 'tortura', 'doença']
};
const AVISO_SET = new Set(DESCREVE.Avisos);

// Perfil de leitor a partir dos géneros e do ambiente dos livros que mais gostaste.
const PERFIS = [
  [/policial|investiga|assassino/, 'Detetive de sofá', 'Não descansas enquanto não descobres quem foi.'],
  [/psicol/, 'Leitor de mentes', 'Gostas de entrar na cabeça das personagens.'],
  [/fantasia|ficção científica/, 'Viajante de mundos', 'Um bom livro é um bilhete para outro universo.'],
  [/romance/, 'Coração mole', 'As histórias de amor nunca te cansam.'],
  [/hist/, 'Viajante no tempo', 'Lês para visitar outras épocas.'],
  [/não ficção/, 'Curioso insaciável', 'Cada livro tem de te ensinar alguma coisa.'],
  [/humor/, 'Riso fácil', 'Um livro tem de te pôr a sorrir.'],
  [/clássico/, 'Guardião dos clássicos', 'Os grandes livros nunca passam de moda.']
];

// ---------- pequenas peças de interface ----------
function dialogShell(cls, title, body) {
  const d = document.createElement('dialog');
  d.className = 'ig-dialog card lx-dialog ' + cls;
  d.setAttribute('aria-label', title);
  d.innerHTML = body;
  document.body.appendChild(d);
  d.addEventListener('close', () => setTimeout(() => d.remove(), 300));
  d.showModal();
  return d;
}
const chip = (t, on, attr) => `<button type="button" class="foco-chip${on ? ' on' : ''}" aria-pressed="${on}" ${attr}="${esc(t)}">${esc(t)}</button>`;
const save = async (b) => { b.updated = new Date().toISOString(); await db.set('livros', b.id, b); window.dispatchEvent(new CustomEvent('fp-sync', { detail: { stores: ['livros'] } })); };

// ---------- Avaliação guiada (quando acabas um livro) ----------
export function openReview(b, opts = {}) {
  const r = { feel: 3, suspense: null, spice: null, moods: [], desc: [], warn: [], ...(b.review || {}) };
  let rating = b.rating || 0;
  let step = 0;
  const steps = ['nota', 'sentir', 'intensidade', 'descreve', 'licoes'];
  let tab = 'Ambiente';
  const licoes = (b.licoes || []).map((x) => ({ ...x }));
  const d = dialogShell('lx-review', 'Avaliar livro', '<div class="lx-rv"></div>');
  const host = d.querySelector('.lx-rv');
  const dots = () => `<div class="lx-dots" aria-hidden="true">${steps.map((_, i) => `<i class="${i === step ? 'on' : i < step ? 'done' : ''}"></i>`).join('')}</div>`;
  const head = (q) => `<div class="lx-rv-top">${dots()}<button type="button" class="lx-x" data-rv="close" aria-label="Fechar">✕</button></div><p class="lx-rv-k">${esc(b.title)}</p><h2>${q}</h2>`;
  const nav = (last) => `<div class="lx-rv-nav">${step ? '<button type="button" class="btn ghost" data-rv="back">Anterior</button>' : '<span></span>'}<button type="button" class="btn" data-rv="${last ? 'save' : 'next'}">${last ? 'Guardar avaliação' : 'Seguinte'}</button></div>`;
  function paint() {
    const s = steps[step];
    if (s === 'nota') host.innerHTML = head('Que nota lhe dás?') + `<div class="lx-stars" role="radiogroup" aria-label="Nota">${[1, 2, 3, 4, 5].map((n) => `<button type="button" role="radio" aria-checked="${n === rating}" data-star="${n}" class="${n <= rating ? 'on' : ''}" aria-label="${n} ${n === 1 ? 'estrela' : 'estrelas'}">★</button>`).join('')}</div><p class="lx-cap">${['Toca nas estrelas', 'Não gostei', 'Fraquinho', 'Bom', 'Muito bom', 'Obra-prima'][rating]}</p>` + nav();
    if (s === 'sentir') host.innerHTML = head('Como te fez sentir?') + `<div class="lx-emoji" aria-hidden="true">${SENTIR[r.feel][0]}</div><p class="lx-cap">${SENTIR[r.feel][1]}</p><input type="range" class="lx-range" min="0" max="4" step="1" value="${r.feel}" data-k="feel" aria-label="Como te fez sentir" aria-valuetext="${SENTIR[r.feel][1]}">` + nav();
    if (s === 'intensidade') {
      const scale = (k, arr, ico, label) => `<div class="lx-scale"><div class="lx-scale-h"><b>${label}</b><button type="button" class="lx-na${r[k] == null ? ' on' : ''}" data-na="${k}">Não se aplica</button></div><div class="lx-scale-ico" aria-hidden="true">${arr.map((_, i) => `<span class="${r[k] != null && i <= r[k] ? 'on' : ''}">${ico}</span>`).join('')}</div><input type="range" class="lx-range" min="0" max="${arr.length - 1}" step="1" value="${r[k] ?? 0}" data-k="${k}" aria-label="${label}" aria-valuetext="${r[k] == null ? 'Não se aplica' : arr[r[k]]}"><p class="lx-cap">${r[k] == null ? 'Não se aplica' : arr[r[k]]}</p></div>`;
      host.innerHTML = head('Quão intenso foi?') + scale('suspense', SUSPENSE, '🔎', 'Suspense') + scale('spice', PICANTE, '🌶️', 'Picante') + nav();
    }
    if (s === 'descreve') {
      const sel = tab === 'Avisos' ? r.warn : tab === 'Ambiente' ? r.moods : r.desc;
      host.innerHTML = head('Como descreves este livro?') + `<div class="seg small lx-tabs" role="tablist">${Object.keys(DESCREVE).map((t) => `<button type="button" role="tab" aria-selected="${t === tab}" data-dtab="${t}">${t === 'Avisos' ? 'Avisos de conteúdo' : t}</button>`).join('')}</div><div class="lx-chips">${DESCREVE[tab].map((t) => chip(t, sel.includes(t), 'data-dchip')).join('')}</div><p class="hint">${tab === 'Avisos' ? 'Para te lembrares (e avisares quem o vá ler) de temas difíceis.' : 'Escolhe quantos quiseres.'}</p>` + nav();
    }
    if (s === 'licoes') host.innerHTML = head('O que levas deste livro?') + `<p class="hint">Ideias, lições ou citações. Depois podes transformar uma lição num hábito do Início ou numa tarefa.</p><ul class="lx-lic">${licoes.map((l, i) => `<li><span class="lx-lic-k">${l.kind === 'citacao' ? '❝' : '💡'}</span><span>${esc(l.text)}${l.page ? ` <small>p. ${esc(l.page)}</small>` : ''}</span><button type="button" class="lx-x" data-ldel="${i}" aria-label="Apagar">✕</button></li>`).join('')}</ul><div class="lx-lic-add"><select data-lkind aria-label="Tipo"><option value="licao">Lição</option><option value="citacao">Citação</option></select><input data-ltext maxlength="400" placeholder="Ex.: Pequenos hábitos todos os dias" aria-label="Texto"><input data-lpage maxlength="6" placeholder="Pág." aria-label="Página" inputmode="numeric"><button type="button" class="btn small" data-rv="ladd">Juntar</button></div>` + nav(true);
  }
  paint();
  d.addEventListener('input', (e) => {
    const k = e.target.dataset.k; if (!k) return;
    r[k] = Number(e.target.value);
    const pos = e.target.value; paint(); const nr = host.querySelector(`[data-k="${k}"]`); if (nr) { nr.value = pos; nr.focus(); }
  });
  d.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.matches('[data-ltext],[data-lpage]')) { e.preventDefault(); host.querySelector('[data-rv="ladd"]').click(); } });
  d.addEventListener('click', async (e) => {
    const t = e.target.closest('button'); if (!t) return;
    if (t.dataset.star) { rating = Number(t.dataset.star); paint(); host.querySelector(`[data-star="${rating}"]`).focus(); return; }
    if (t.dataset.na) { const k = t.dataset.na; r[k] = r[k] == null ? 0 : null; paint(); return; }
    if (t.dataset.dtab) { tab = t.dataset.dtab; paint(); return; }
    if (t.dataset.dchip) { const arr = tab === 'Avisos' ? r.warn : tab === 'Ambiente' ? r.moods : r.desc; const v = t.dataset.dchip; const i = arr.indexOf(v); if (i >= 0) arr.splice(i, 1); else arr.push(v); paint(); return; }
    if (t.dataset.ldel) { licoes.splice(Number(t.dataset.ldel), 1); paint(); return; }
    const a = t.dataset.rv;
    if (a === 'close') d.close();
    if (a === 'back') { step--; paint(); }
    if (a === 'next') { step++; paint(); }
    if (a === 'ladd') { const tx = host.querySelector('[data-ltext]').value.trim(); if (!tx) return; licoes.push({ id: uid(), kind: host.querySelector('[data-lkind]').value, text: tx, page: host.querySelector('[data-lpage]').value.trim() }); paint(); host.querySelector('[data-ltext]').focus(); }
    if (a === 'save') {
      const pend = host.querySelector('[data-ltext]')?.value.trim();
      if (pend) licoes.push({ id: uid(), kind: host.querySelector('[data-lkind]').value, text: pend, page: host.querySelector('[data-lpage]').value.trim() });
      b.review = { ...r, date: todayKey() }; if (rating) b.rating = rating; b.licoes = licoes;
      await save(b); d.close(); opts.onSaved && opts.onSaved(b);
    }
  });
  return d;
}

// ---------- Progresso da leitura ----------
export function lastPage(b) { const l = b.log || []; return l.length ? l[l.length - 1].page : 0; }
export function openProgresso(b, opts = {}) {
  const total = Number(b.pages) || 0;
  const cur = lastPage(b);
  const d = dialogShell('lx-prog', 'Onde vais', `<form method="dialog" class="lx-pg">
    <h2>Onde vais?</h2><p class="lx-rv-k">${esc(b.title)}</p>
    <div class="lx-pg-big"><input type="number" name="page" min="0" ${total ? `max="${total}"` : ''} value="${cur}" aria-label="Página onde vais" inputmode="numeric"><span>${total ? 'de ' + total + ' páginas' : 'páginas'}</span></div>
    ${total ? `<input type="range" class="lx-range" name="r" min="0" max="${total}" value="${cur}" aria-label="Página">` : ''}
    <p class="lx-cap" data-pct></p>
    <div class="ig-dlg-actions"><span class="spacer"></span><button type="button" class="btn ghost" data-pg="cancel">Cancelar</button><button type="submit" class="btn">Guardar</button></div>
  </form>`);
  const f = d.querySelector('form');
  const upd = () => { const p = Number(f.page.value) || 0; const pct = total ? Math.min(100, Math.round(p / total * 100)) : 0; const days = b.start ? Math.max(1, Math.round((new Date() - fromKey(b.start)) / 864e5) + 1) : 0; const ritmo = days && p ? p / days : 0; d.querySelector('[data-pct]').textContent = total ? `${pct}% lido${ritmo ? ` · ${fmt(ritmo)} páginas por dia${p < total ? `, acabas daqui a ~${Math.ceil((total - p) / ritmo)} dias` : ''}` : ''}` : ''; };
  upd();
  f.addEventListener('input', (e) => { if (e.target.name === 'r') f.page.value = e.target.value; if (e.target.name === 'page' && f.r) f.r.value = e.target.value; upd(); });
  d.querySelector('[data-pg="cancel"]').addEventListener('click', () => d.close());
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const p = Math.max(0, Math.min(total || 99999, Number(f.page.value) || 0));
    const log = (b.log || []).filter((x) => x.date !== todayKey());
    log.push({ date: todayKey(), page: p });
    b.log = log.sort((a, z) => a.date.localeCompare(z.date));
    if (!b.start) b.start = todayKey();
    if (b.status === 'por-ler') b.status = 'a-ler';
    let acabou = false;
    if (total && p >= total && b.status !== 'lido') { acabou = confirm('Chegaste ao fim! Marcar como lido?'); if (acabou) { b.status = 'lido'; b.end = todayKey(); } }
    await save(b); d.close();
    opts.onSaved && opts.onSaved(b);
    if (acabou) setTimeout(() => openReview(b, opts), 350);
  });
  return d;
}

// ---------- Lições que viram hábitos ou tarefas ----------
export async function licaoParaHabito(b, l) {
  const id = uid();
  await db.set('settings', 'habito:' + id, { id, created: new Date().toISOString(), name: l.text.slice(0, 60), area: /dinheiro|poup|invest|gast/i.test(l.text) ? 'dinheiro' : /saúde|saude|corr|dorm|comer|beber/i.test(l.text) ? 'saude' : 'mente', icon: '📖', goal: 1, days: [], order: 999, from: b.title });
  window.dispatchEvent(new CustomEvent('fp-sync', { detail: { stores: ['settings'] } }));
}
export async function licaoParaTarefa(b, l) {
  const id = uid(); const t = todayKey();
  await db.set('trabalho', id, { id, created: new Date().toISOString(), updated: new Date().toISOString(), title: l.text.slice(0, 120), tag: 'livro', priority: 'Média', status: 'todo', assigned: t, plan: t, due: null, notes: 'Do livro «' + b.title + '».' });
  window.dispatchEvent(new CustomEvent('fp-sync', { detail: { stores: ['trabalho'] } }));
}
export const licoesHtml = (b) => (b.licoes || []).length ? `<div class="lx-rlic"><span class="lv-rp-k">O que levo deste livro</span><ul>${b.licoes.map((l) => `<li><span class="lx-lic-k">${l.kind === 'citacao' ? '❝' : '💡'}</span><span>${esc(l.text)}${l.page ? ` <small>p. ${esc(l.page)}</small>` : ''}</span>${l.kind !== 'citacao' ? `<span class="lx-lic-b"><button class="btn ghost small" data-lhab="${b.id}|${l.id}">Hábito</button><button class="btn ghost small" data-ltar="${b.id}|${l.id}">Tarefa</button></span>` : ''}</li>`).join('')}</ul></div>` : '';
export const reviewHtml = (b) => {
  const r = b.review; if (!r) return '';
  const tags = [...(r.moods || []), ...(r.desc || [])];
  return `<div class="lx-rrev"><span class="lx-rrev-e" title="${esc(SENTIR[r.feel]?.[1] || '')}">${SENTIR[r.feel]?.[0] || ''}</span><div>${r.suspense != null ? `<span>🔎 ${esc(SUSPENSE[r.suspense])}</span>` : ''}${r.spice != null ? `<span>🌶️ ${esc(PICANTE[r.spice])}</span>` : ''}${tags.slice(0, 6).map((t) => `<span>${esc(t)}</span>`).join('')}${(r.warn || []).length ? `<span class="warn">⚠ ${esc(r.warn.join(', '))}</span>` : ''}</div></div>`;
};

// ---------- Números (estatísticas do ano) ----------
const lidosDoAno = (books, y) => books.filter((b) => b.status === 'lido' && (b.end || '').startsWith(y));
function diasLeitura(b) { if (!b.start || !b.end) return null; return Math.max(1, Math.round((fromKey(b.end) - fromKey(b.start)) / 864e5) + 1); }
function bars(vals, labels, unit, cls = '') {
  const max = Math.max(1, ...vals);
  return `<div class="lx-bars ${cls}">${vals.map((v, i) => `<div class="lx-bar" title="${esc(labels[i])}: ${fmt(v)} ${unit}"><b style="--v:${(v / max * 100).toFixed(1)}%">${v ? `<em>${fmt(v)}</em>` : ''}</b><span>${esc(labels[i])}</span></div>`).join('')}</div>`;
}
function donut(entries, center, sub) {
  const tot = entries.reduce((s, [, v]) => s + v, 0);
  if (!tot) return '<p class="hint">Ainda sem dados. Avalia os livros que acabas para isto se encher.</p>';
  let a = 0; const R = 42, C = 2 * Math.PI * R;
  const arcs = entries.map(([, v], i) => { const len = v / tot * C; const s = `<circle r="${R}" cx="60" cy="60" fill="none" stroke="${PAL[i % PAL.length]}" stroke-width="16" stroke-dasharray="${Math.max(0, len - 2).toFixed(2)} ${C.toFixed(2)}" stroke-dashoffset="${(-a).toFixed(2)}" transform="rotate(-90 60 60)"/>`; a += len; return s; }).join('');
  return `<div class="lx-donut"><svg viewBox="0 0 120 120" aria-hidden="true"><circle r="${R}" cx="60" cy="60" fill="none" stroke="var(--line)" stroke-width="16"/>${arcs}<text x="60" y="58" text-anchor="middle" class="lx-dn-v">${esc(center)}</text><text x="60" y="74" text-anchor="middle" class="lx-dn-s">${esc(sub)}</text></svg><ul>${entries.map(([k, v], i) => `<li><i style="background:${PAL[i % PAL.length]}"></i>${esc(k)}<b>${Math.round(v / tot * 100)}%</b></li>`).join('')}</ul></div>`;
}
const count = (arr) => { const m = {}; arr.forEach((x) => { m[x] = (m[x] || 0) + 1; }); return Object.entries(m).sort((a, b) => b[1] - a[1]); };
const top = (e, n = 5) => { const t = e.slice(0, n); const rest = e.slice(n).reduce((s, [, v]) => s + v, 0); return rest ? [...t, ['outros', rest]] : t; };

export function numerosHtml(books, meta, y) {
  const lidos = lidosDoAno(books, y);
  const pags = lidos.reduce((s, b) => s + (Number(b.pages) || 0), 0);
  const dias = lidos.map(diasLeitura).filter(Boolean);
  const mediaDias = dias.length ? dias.reduce((s, v) => s + v, 0) / dias.length : 0;
  const comPag = lidos.filter((b) => Number(b.pages));
  const mediaPag = comPag.length ? pags / comPag.length : 0;
  const pct = Math.min(100, Math.round(lidos.length / Math.max(1, meta) * 100));
  // Páginas lidas por dia: do registo de progresso (diferenças) e, sem registo, espalhadas entre o início e o fim.
  const porDia = {};
  books.forEach((b) => {
    const log = b.log || [];
    if (log.length) { let prev = 0; log.forEach((x) => { const dlt = Math.max(0, x.page - prev); prev = Math.max(prev, x.page); if (dlt) porDia[x.date] = (porDia[x.date] || 0) + dlt; }); if (b.status === 'lido' && b.end && Number(b.pages) > prev) porDia[b.end] = (porDia[b.end] || 0) + (Number(b.pages) - prev); return; }
    if (b.status === 'lido' && b.start && b.end && Number(b.pages)) { const n = diasLeitura(b); for (let i = 0; i < n; i++) { const d = fromKey(b.start); d.setDate(d.getDate() + i); const k = keyOf(d); porDia[k] = (porDia[k] || 0) + Number(b.pages) / n; } }
  });
  const livMes = Array(12).fill(0); lidos.forEach((b) => { livMes[Number(b.end.slice(5, 7)) - 1]++; });
  const pagMes = Array(12).fill(0); Object.entries(porDia).forEach(([k, v]) => { if (k.startsWith(y)) pagMes[Number(k.slice(5, 7)) - 1] += v; });
  const notas = [1, 2, 3, 4, 5].map((n) => lidos.filter((b) => b.rating === n).length);
  const generos = top(count(lidos.flatMap((b) => (b.tags || []).filter((t) => t !== 'personagem recorrente'))));
  const ambiente = top(count(lidos.flatMap((b) => b.review?.moods || [])));
  const spice = PICANTE.map((p, i) => [p, lidos.filter((b) => b.review?.spice === i).length]).filter(([, v]) => v);
  const susp = SUSPENSE.map((p, i) => [p, lidos.filter((b) => b.review?.suspense === i).length]).filter(([, v]) => v);
  const autores = count(lidos.map((b) => b.author).filter(Boolean)).slice(0, 5);
  const formatos = count(lidos.map((b) => b.format || 'Papel'));
  const sentir = SENTIR.map((_, i) => lidos.filter((b) => b.review?.feel === i).length);
  // Mapa de dias de leitura (estilo calendário)
  const y0 = new Date(Number(y), 0, 1); const off = (y0.getDay() + 6) % 7; const nd = (Number(y) % 4 === 0 && Number(y) % 100 !== 0) || Number(y) % 400 === 0 ? 366 : 365;
  const maxD = Math.max(1, ...Object.entries(porDia).filter(([k]) => k.startsWith(y)).map(([, v]) => v));
  let cells = ''; for (let i = 0; i < off; i++) cells += '<i class="e"></i>';
  for (let i = 0; i < nd; i++) { const d = new Date(y0); d.setDate(i + 1); const k = keyOf(d); const v = porDia[k] || 0; const lv = v ? Math.min(4, Math.ceil(v / maxD * 4)) : 0; cells += `<i class="l${lv}${k === todayKey() ? ' t' : ''}" title="${d.getDate()} ${MES3[d.getMonth()]}${v ? ': ' + fmt(v) + ' pág.' : ''}"></i>`; }
  const diasLidos = Object.keys(porDia).filter((k) => k.startsWith(y)).length;
  // Perfil de leitor
  const gostei = lidos.filter((b) => (b.rating || 0) >= 4);
  const base = (gostei.length ? gostei : lidos).flatMap((b) => b.tags || []).join(' ');
  const perfil = PERFIS.find(([re]) => re.test(base)) || [null, 'Leitor eclético', 'Lês um pouco de tudo, e ainda bem.'];
  const humor = ambiente[0]?.[0];
  // O teu ano em livros
  const best = lidos.filter((b) => b.rating).sort((a, b) => b.rating - a.rating || (b.end || '').localeCompare(a.end || ''))[0];
  const maior = comPag.slice().sort((a, b) => b.pages - a.pages)[0];
  const rapido = lidos.filter(diasLeitura).sort((a, b) => diasLeitura(a) - diasLeitura(b))[0];
  const mesTop = livMes.indexOf(Math.max(...livMes));
  const wrap = [
    best && ['Melhor nota', best.title, '★'.repeat(best.rating)],
    maior && ['O mais comprido', maior.title, fmt(maior.pages) + ' páginas'],
    rapido && ['O mais rápido', rapido.title, diasLeitura(rapido) === 1 ? 'num dia' : 'em ' + diasLeitura(rapido) + ' dias'],
    autores[0] && ['Autor do ano', autores[0][0], autores[0][1] + (autores[0][1] === 1 ? ' livro' : ' livros')],
    Math.max(...livMes) > 1 && ['Mês com mais leitura', ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'][mesTop], livMes[mesTop] + (livMes[mesTop] === 1 ? ' livro' : ' livros')]
  ].filter(Boolean);
  const anos = [...new Set(books.map((b) => (b.end || '').slice(0, 4)).filter(Boolean).concat(String(new Date().getFullYear())))].sort().reverse();
  const petal = Array.from({ length: 10 }, (_, i) => `<ellipse cx="60" cy="30" rx="11" ry="22" transform="rotate(${i * 36} 60 60)" class="${i < Math.round(pct / 10) ? 'on' : ''}"/>`).join('');
  return `<div class="lx-num">
    <div class="lx-num-bar"><div class="seg small" role="tablist" aria-label="Ano">${anos.map((a) => `<button role="tab" data-lxano="${a}" aria-selected="${a === y}">${a}</button>`).join('')}</div></div>
    <div class="lx-hero">
      <div class="card lx-goal"><svg viewBox="0 0 120 120" class="lx-flower" aria-hidden="true">${petal}<circle cx="60" cy="60" r="18" class="lx-fc"/></svg><div><b>${lidos.length} de ${meta}</b><span>meta de ${y}${pct >= 100 ? ' · cumprida!' : ''}</span></div></div>
      <div class="card lx-big"><span>Páginas lidas</span><b>${fmt(pags)}</b><em>em ${y}</em></div>
      <div class="card lx-big"><span>Em média, cada livro leva</span><b>${mediaDias ? mediaDias.toFixed(1).replace('.', ',') + ' dias' : '—'}</b><em>do início ao fim</em></div>
      <div class="card lx-big"><span>Em média, cada livro tem</span><b>${mediaPag ? fmt(mediaPag) + ' pág.' : '—'}</b><em>${diasLidos ? diasLidos + ' dias com leitura' : 'regista onde vais para veres mais'}</em></div>
    </div>
    <div class="card lx-perfil"><span class="lv-rp-k">O teu perfil de leitor</span><h3>${esc(perfil[1])}</h3><p>${esc(perfil[2])}${humor ? ` Preferes livros <b>${esc(humor)}s</b>.` : ''}</p></div>
    ${wrap.length ? `<section class="lx-wrap" aria-label="O teu ano em livros"><h2 class="card-title">O teu ano em livros</h2><div class="lx-wrap-row">${wrap.map(([k, t, s], i) => `<div class="lx-wcard" style="--c:${PAL[i % PAL.length]}"><span>${esc(k)}</span><b>${esc(t)}</b><em>${esc(s)}</em></div>`).join('')}</div></section>` : ''}
    <div class="lx-grid">
      <section class="card"><h2 class="card-title">Livros acabados por mês</h2>${bars(livMes, MES3, 'livros')}</section>
      <section class="card"><h2 class="card-title">Páginas por mês</h2>${bars(pagMes.map(Math.round), MES3, 'páginas', 'pink')}</section>
      <section class="card"><h2 class="card-title">As minhas notas</h2>${bars(notas, ['1★', '2★', '3★', '4★', '5★'], 'livros', 'gold')}</section>
      <section class="card lx-heat-c"><h2 class="card-title">Dias de leitura <span class="lv-count">${diasLidos}</span></h2><div class="lx-heat-wrap"><div class="lx-heat">${cells}</div></div><div class="lx-heat-lg"><span>menos</span><i class="l0"></i><i class="l1"></i><i class="l2"></i><i class="l3"></i><i class="l4"></i><span>mais</span></div></section>
      <section class="card"><h2 class="card-title">Autores mais lidos</h2>${autores.length ? `<ol class="lx-rank">${autores.map(([a, n]) => `<li><span>${esc(a)}</span><b>${n}</b></li>`).join('')}</ol>` : '<p class="hint">Ainda sem livros lidos este ano.</p>'}</section>
      <section class="card"><h2 class="card-title">Géneros mais lidos</h2>${donut(generos, generos[0]?.[0] || '—', 'o teu favorito')}</section>
      <section class="card"><h2 class="card-title">Ambiente dos livros</h2>${donut(ambiente, ambiente[0]?.[0] || '—', 'o mais comum')}</section>
      <section class="card"><h2 class="card-title">Como te fizeram sentir</h2>${sentir.some((v) => v) ? `<div class="lx-feel">${SENTIR.map(([e, l], i) => `<div title="${l}"><span style="--v:${(sentir[i] / Math.max(1, ...sentir) * 100).toFixed(0)}%"><i></i></span><b aria-hidden="true">${e}</b><em>${sentir[i]}</em></div>`).join('')}</div>` : '<p class="hint">Avalia os livros que acabas para isto se encher.</p>'}</section>
      <section class="card"><h2 class="card-title">Suspense 🔎</h2>${donut(susp, susp.length ? susp.slice().sort((a, b) => b[1] - a[1])[0][0] : '—', 'o mais comum')}</section>
      <section class="card"><h2 class="card-title">Nível de picante 🌶️</h2>${donut(spice, spice.length ? spice.slice().sort((a, b) => b[1] - a[1])[0][0] : '—', 'o mais comum')}</section>
      <section class="card"><h2 class="card-title">Formatos</h2>${donut(formatos, formatos[0]?.[0] || '—', 'o mais usado')}</section>
    </div>
  </div>`;
}

// ---------- Clubes de leitura ----------
// Guardados em livros 'clube:<id>': nome, membros, livro atual, plano por partes (com notas sem spoilers) e votação do próximo.
export async function loadClubes() { return (await db.all('livros')).filter(([k]) => String(k).startsWith('clube:')).map(([, v]) => v).filter(Boolean).sort((a, b) => (b.updated || '').localeCompare(a.updated || '')); }
const saveClube = async (c) => { c.updated = new Date().toISOString(); await db.set('livros', 'clube:' + c.id, c); window.dispatchEvent(new CustomEvent('fp-sync', { detail: { stores: ['livros'] } })); };

export function clubesHtml(clubes, books, openId) {
  const c = clubes.find((x) => x.id === openId);
  if (!c) {
    return `<div class="lx-clubs">
      <div class="lx-clubs-head"><p class="hint">Um clube de leitura teu: o livro do mês, um plano por capítulos, as notas de cada parte e a votação do próximo livro.</p><button class="btn" data-club-new="1">Novo clube</button></div>
      ${clubes.length ? `<div class="lx-club-list">${clubes.map((x) => { const b = books.find((y) => y.id === x.bookId); const done = (x.plan || []).filter((p) => p.done).length; const tot = (x.plan || []).length; return `<button class="card lx-club-card" data-club="${x.id}"><span class="lx-club-cv">${b?.cover ? `<img src="${esc(b.cover)}" alt="" referrerpolicy="no-referrer">` : '📚'}</span><span><b>${esc(x.name)}</b><em>${esc(b?.title || x.bookTitle || 'Sem livro escolhido')}</em><small>${x.members ? esc(x.members) + ' · ' : ''}${tot ? `${done} de ${tot} partes` : 'sem plano'}</small></span>${tot ? `<i class="lx-club-pg" style="--p:${Math.round(done / tot * 100)}%"></i>` : ''}</button>`; }).join('')}</div>` : `<section class="card lv-empty"><h2>Ainda não tens clubes</h2><p>Lês com amigos, com a família ou num grupo? Cria o clube e organiza a leitura por partes, sem spoilers.</p><button class="btn" data-club-new="1">Criar o primeiro clube</button></section>`}
    </div>`;
  }
  const b = books.find((y) => y.id === c.bookId);
  const plan = c.plan || [];
  const next = plan.find((p) => !p.done);
  const votos = (c.poll || []).slice().sort((x, y) => y.votes - x.votes);
  const porLer = books.filter((x) => x.status === 'por-ler' && x.id !== c.bookId && !(c.poll || []).some((p) => p.bookId === x.id));
  return `<div class="lx-club">
    <div class="lx-club-top"><button class="btn ghost small" data-club-back="1">← Clubes</button><span class="spacer"></span><button class="btn ghost small" data-club-edit="${c.id}">Editar</button></div>
    <section class="card lx-club-hero">
      <span class="lx-club-cv big">${b?.cover ? `<img src="${esc(b.cover)}" alt="" referrerpolicy="no-referrer">` : '📚'}</span>
      <div><span class="lv-rp-k">${esc(c.name)}</span><h2>${esc(b?.title || c.bookTitle || 'Escolhe o livro')}</h2><p class="hint">${esc(b?.author || '')}${c.members ? ' · com ' + esc(c.members) : ''}</p>
      ${next ? `<p class="lx-club-next">A seguir: <b>${esc(next.label)}</b>${next.date ? ' até ' + dlabel(next.date) : ''}</p>` : plan.length ? '<p class="lx-club-next">Plano concluído. Hora de votar o próximo.</p>' : ''}</div>
    </section>
    <div class="lx-grid two">
      <section class="card"><div class="lx-sec-h"><h2 class="card-title">Plano de leitura</h2><button class="btn ghost small" data-club-plan="${c.id}">${plan.length ? 'Refazer plano' : 'Criar plano'}</button></div>
        ${plan.length ? `<ol class="lx-plan">${plan.map((p, i) => `<li class="${p.done ? 'done' : ''}"><button class="lx-chk" data-club-done="${i}" aria-pressed="${!!p.done}" aria-label="${p.done ? 'Lido' : 'Marcar como lido'}">${p.done ? '✓' : i + 1}</button><div><b>${esc(p.label)}</b>${p.date ? `<small>até ${dlabel(p.date)}</small>` : ''}<textarea data-club-note="${i}" rows="${p.notes ? 2 : 1}" maxlength="2000" placeholder="Notas desta parte (sem spoilers do que vem a seguir)">${esc(p.notes || '')}</textarea></div></li>`).join('')}</ol>` : '<p class="hint">Divide o livro em partes (por capítulos ou páginas) com datas. Cada parte tem as suas notas, para discutir sem estragar o resto.</p>'}
      </section>
      <section class="card"><h2 class="card-title">Votação do próximo livro</h2>
        ${votos.length ? `<ul class="lx-poll">${votos.map((p) => { const max = Math.max(1, ...votos.map((v) => v.votes)); return `<li><div class="lx-poll-b" style="--v:${(p.votes / max * 100).toFixed(0)}%"><b>${esc(p.title)}</b><span>${p.votes} ${p.votes === 1 ? 'voto' : 'votos'}</span></div><button class="btn ghost small" data-vote="${p.id}|-1" aria-label="Tirar um voto">−</button><button class="btn small" data-vote="${p.id}|1" aria-label="Mais um voto">+</button></li>`; }).join('')}</ul>` : '<p class="hint">Junta candidatos e conta os votos de cada um.</p>'}
        <div class="lx-poll-add"><select data-poll-sel aria-label="Candidato"><option value="">Escolher da tua lista Por ler…</option>${porLer.map((x) => `<option value="${x.id}">${esc(x.title)}</option>`).join('')}</select><input data-poll-txt maxlength="160" placeholder="…ou escreve um título" aria-label="Título"><button class="btn small" data-poll-add="1">Juntar</button></div>
        ${votos.length ? `<button class="btn ghost small lx-poll-win" data-poll-win="1">Escolher o mais votado como próximo livro</button>` : ''}
      </section>
    </div>
  </div>`;
}

export function openClubeEditor(c, books, onSaved) {
  const x = c || { id: uid(), name: '', members: '', bookId: '', plan: [], poll: [], created: new Date().toISOString() };
  const opts = books.filter((b) => b.status !== 'lido' || b.id === x.bookId).sort((a, b) => a.title.localeCompare(b.title));
  const d = dialogShell('lx-cdlg', c ? 'Editar clube' : 'Novo clube', `<form method="dialog" class="lx-cf">
    <h2>${c ? 'Editar clube' : 'Novo clube'}</h2>
    <label>Nome do clube<input name="name" required maxlength="80" value="${esc(x.name)}" placeholder="Ex.: Clube dos policiais"></label>
    <label>Quem participa<input name="members" maxlength="200" value="${esc(x.members)}" placeholder="Ex.: Ana, Rui e a mãe"></label>
    <label>Livro atual<select name="bookId"><option value="">— escolher —</option>${opts.map((b) => `<option value="${b.id}"${b.id === x.bookId ? ' selected' : ''}>${esc(b.title)}${b.author ? ' · ' + esc(b.author) : ''}</option>`).join('')}</select></label>
    <label>…ou um livro que ainda não tens<input name="bookTitle" maxlength="160" value="${esc(x.bookTitle || '')}"></label>
    <div class="ig-dlg-actions">${c ? '<button type="button" class="btn danger" data-cf="del">Apagar</button>' : ''}<span class="spacer"></span><button type="button" class="btn ghost" data-cf="cancel">Cancelar</button><button type="submit" class="btn">Guardar</button></div>
  </form>`);
  const f = d.querySelector('form');
  d.addEventListener('click', async (e) => {
    const t = e.target.closest('[data-cf]'); if (!t) return;
    if (t.dataset.cf === 'cancel') d.close();
    if (t.dataset.cf === 'del' && confirm('Apagar este clube?')) { await comAnular('Clube apagado', () => db.del('livros', 'clube:' + x.id)); window.dispatchEvent(new CustomEvent('fp-sync', { detail: { stores: ['livros'] } })); d.close(); onSaved && onSaved(null); }
  });
  f.addEventListener('submit', async (e) => {
    e.preventDefault(); if (!f.reportValidity()) return;
    Object.assign(x, { name: f.name.value.trim(), members: f.members.value.trim(), bookId: f.bookId.value, bookTitle: f.bookId.value ? '' : f.bookTitle.value.trim() });
    await saveClube(x); d.close(); onSaved && onSaved(x);
  });
}

export function openPlano(c, book, onSaved) {
  const d = dialogShell('lx-cdlg', 'Plano de leitura', `<form method="dialog" class="lx-cf">
    <h2>Plano de leitura</h2>
    <div class="row2"><label>Dividir por<select name="by"><option value="cap">Capítulos</option><option value="pag">Páginas</option></select></label><label>Total<input name="total" type="number" min="1" max="5000" required value="${book?.pages ? '' : ''}" placeholder="Ex.: 40 capítulos"></label></div>
    <div class="row2"><label>Em quantas partes<input name="parts" type="number" min="1" max="52" required value="4"></label><label>Uma parte a cada<select name="every"><option value="7">semana</option><option value="3">3 dias</option><option value="14">2 semanas</option><option value="1">dia</option></select></label></div>
    <label>Começa em<input name="start" type="date" required value="${todayKey()}"></label>
    <p class="hint">Fica algo como «Capítulos 1 a 10, até 23 dez». As partes que já tinham notas são substituídas.</p>
    <div class="ig-dlg-actions"><span class="spacer"></span><button type="button" class="btn ghost" data-cf="cancel">Cancelar</button><button type="submit" class="btn">Criar plano</button></div>
  </form>`);
  const f = d.querySelector('form');
  if (book?.pages) { f.by.value = 'pag'; f.total.value = book.pages; }
  d.querySelector('[data-cf="cancel"]').addEventListener('click', () => d.close());
  f.addEventListener('submit', async (e) => {
    e.preventDefault(); if (!f.reportValidity()) return;
    const tot = Number(f.total.value), parts = Math.min(tot, Number(f.parts.value)), every = Number(f.every.value);
    const word = f.by.value === 'cap' ? ['Capítulo', 'Capítulos'] : ['Página', 'Páginas'];
    const plan = []; let from = 1;
    for (let i = 0; i < parts; i++) {
      const to = Math.round(tot * (i + 1) / parts);
      const dd = fromKey(f.start.value); dd.setDate(dd.getDate() + every * (i + 1) - 1);
      plan.push({ id: uid(), label: from === to ? `${word[0]} ${from}` : `${word[1]} ${from} a ${to}`, date: keyOf(dd), done: false, notes: '' });
      from = to + 1;
    }
    c.plan = plan; await saveClube(c); d.close(); onSaved && onSaved(c);
  });
}

// Ações dentro de um clube aberto (devolve true se tratou o clique).
export async function clubeAcao(t, c, books) {
  if (t.dataset.clubDone != null) { const p = c.plan[Number(t.dataset.clubDone)]; p.done = !p.done; await saveClube(c); return true; }
  if (t.dataset.vote) { const [id, n] = t.dataset.vote.split('|'); const p = c.poll.find((x) => x.id === id); if (p) { p.votes = Math.max(0, p.votes + Number(n)); await saveClube(c); } return true; }
  if (t.dataset.pollAdd) {
    const root = t.closest('.lx-poll-add'); const sel = root.querySelector('[data-poll-sel]').value; const txt = root.querySelector('[data-poll-txt]').value.trim();
    const b = books.find((x) => x.id === sel); if (!b && !txt) return true;
    c.poll = [...(c.poll || []), { id: uid(), bookId: b?.id || '', title: b ? b.title : txt, votes: 0 }]; await saveClube(c); return true;
  }
  if (t.dataset.pollWin) {
    const w = (c.poll || []).slice().sort((x, y) => y.votes - x.votes)[0]; if (!w) return true;
    if (!confirm(`Passar a ler «${w.title}» no clube? O plano atual fica arquivado nas notas.`)) return true;
    c.history = [...(c.history || []), { bookId: c.bookId, bookTitle: c.bookTitle, plan: c.plan, ended: todayKey() }];
    c.bookId = w.bookId || ''; c.bookTitle = w.bookId ? '' : w.title; c.plan = []; c.poll = (c.poll || []).filter((p) => p.id !== w.id).map((p) => ({ ...p, votes: 0 }));
    await saveClube(c); return true;
  }
  return false;
}
export async function clubeNota(i, value, c) { c.plan[i].notes = value; await saveClube(c); }
