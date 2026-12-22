// Pesquisa em tudo: tarefas, agenda, Instagram, Família, Livros, Dinheiro, filmes e séries, post-its, objetivos, hábitos,
// e também ações rápidas e secções. Diário e Saúde só entram quando estão desbloqueados.
import { db } from './db.js';
import { isUnlocked } from './lock.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const norm = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const MESES3 = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const dataTxt = (k) => (k && /^\d{4}-\d\d-\d\d/.test(k) ? Number(k.slice(8, 10)) + ' ' + MESES3[Number(k.slice(5, 7)) - 1] + ' ' + k.slice(0, 4) : '');

const ACOES = [
  ['Despejar a cabeça', 'Escrever ideias e organizar', () => import('./atalhos.js').then((m) => m.runAtalho('cabeca'))],
  ['Novo evento', 'Marcar na agenda com lembrete', () => import('./atalhos.js').then((m) => m.runAtalho('evento'))],
  ['Registar despesa', 'Juntar um gasto ao Dinheiro', () => import('./atalhos.js').then((m) => m.runAtalho('despesa'))],
  ['Falar com a Angel', 'Assistente por voz', () => import('./atalhos.js').then((m) => m.runAtalho('angel'))],
  ['Modo Ecrã', 'Painel para a TV', () => import('./ecra.js').then((m) => m.openEcra())],
  ['Personalizar', 'Cores, letras e estilo', () => { location.hash = '#/personalizar'; }]
];
const SECCOES = [['inicio', 'Início'], ['diario', 'Diário'], ['instagram', 'Instagram'], ['trabalho', 'Trabalho'], ['familia', 'Família'], ['saude', 'Saúde'], ['livros', 'Livros'], ['religiao', 'Religião'], ['dinheiro', 'Dinheiro'], ['calendario', 'Calendário'], ['revisao', 'Revisão'], ['herois', 'Heróis'], ['filmes', 'Filmes e séries']];

// Junta tudo num índice simples: [{ grupo, titulo, sub, texto, ir }]
async function indice() {
  const all = async (s) => db.all(s).catch(() => []);
  const [settings, trabalho, instagram, familia, livros, dinheiro, cinema, herois] = await Promise.all(['settings', 'trabalho', 'instagram', 'familia', 'livros', 'dinheiro', 'cinema', 'herois'].map(all));
  const out = [];
  const add = (grupo, titulo, sub, texto, ir) => out.push({ grupo, titulo: String(titulo || ''), sub, n: norm(titulo + ' ' + (texto || '')), ir });
  const ST = { todo: 'Tarefa', doing: 'Em curso', done: 'Finalizada' };
  trabalho.forEach(([, t]) => t && t.title && add('Trabalho', t.title, (ST[t.status] || 'Tarefa') + (t.due ? ' · prazo ' + dataTxt(t.due) : t.plan ? ' · ' + dataTxt(t.plan) : ''), [t.tag, t.notes].join(' '), '#/trabalho'));
  settings.forEach(([k, v]) => {
    const sk = String(k);
    if (sk.startsWith('evento:') && v) add('Agenda', v.title, dataTxt(v.date) + (v.start ? ' às ' + v.start : '') + (v.repeat && v.repeat !== 'none' ? ' · repete' : ''), v.notes, { evento: v });
    else if (sk.startsWith('nota:') && v && v.text) add('Post-its', v.text.slice(0, 80), 'Post-it no Início', v.text, '#/inicio/postits');
    else if (/^revisao(-sem)?:/.test(sk) && v) { const sem = sk.startsWith('revisao-sem:'); const t = [v.certo, v.travou, v.repetir, v.mudar].filter(Boolean).join(' '); if (t) add('Revisão', t.slice(0, 80), sem ? 'Semana de ' + dataTxt(sk.slice(12)) : 'Mês ' + sk.slice(13) + '/' + sk.slice(8, 12), t, '#/revisao/' + (sem ? 'semana' : 'mes')); }
    else if (sk.startsWith('objetivo:') && v) add('Objetivos', v.title, 'Objetivo', (v.steps || []).map((s) => s.t).join(' '), '#/inicio/objetivos');
    else if (sk.startsWith('habito:') && v) add('Hábitos', (v.icon ? v.icon + ' ' : '') + v.name, 'Hábito', '', '#/inicio');
    else if (sk.startsWith('top3:') && Array.isArray(v)) v.forEach((x) => add('Top 3', x.t, 'Top 3 de ' + dataTxt(sk.slice(5)), '', '#/inicio'));
  });
  instagram.forEach(([k, v]) => {
    if (!v) return;
    const sk = String(k);
    if (sk.startsWith('ideia:')) add('Instagram', v.title, 'Ideia · ' + (v.kind || ''), [v.hook, v.script, v.caption].join(' '), '#/instagram');
    else if (!sk.includes(':') && v.date) add('Instagram', (v.caption || v.kind || 'Publicação').slice(0, 80), (v.status || '') + ' · ' + dataTxt(v.date) + (v.time ? ' às ' + v.time : ''), v.caption, '#/instagram');
  });
  familia.forEach(([, c]) => c && c.name && add('Família', c.name, [c.relation, c.phone].filter(Boolean).join(' · '), [c.notes, c.phone].join(' '), '#/familia'));
  livros.forEach(([k, b]) => {
    if (!b || String(k).includes(':')) return;
    add('Livros', b.title, [b.author, { lido: 'Lido', 'a-ler': 'A ler', 'por-ler': 'Por ler' }[b.status]].filter(Boolean).join(' · '), [b.author, b.series, b.hero, (b.tags || []).join(' '), b.notes].join(' '), '#/livros');
  });
  dinheiro.forEach(([k, v]) => {
    const sk = String(k);
    if (sk.startsWith('mov:') && v) add('Dinheiro', v.desc || v.cat, (v.kind === 'receita' ? 'Receita' : 'Despesa') + ' · ' + dataTxt(v.date) + ' · ' + Number(v.amount || 0).toLocaleString('pt-PT', { style: 'currency', currency: 'EUR' }), v.cat, '#/dinheiro');
    else if (sk.startsWith('fixa:') && v) add('Dinheiro', v.name, 'Conta fixa · dia ' + (v.day || 1), v.cat, '#/dinheiro');
  });
  cinema.forEach(([k, x]) => {
    if (!String(k).startsWith('sv:') || !x || x.oculto || !x.name) return;
    add('Filmes e séries', x.name, [x.type === 'series' ? 'Série' : 'Filme', x.year].filter(Boolean).join(' · '), [x.orig, (x.cast || []).join(' '), (x.director || []).join(' '), x.notas].join(' '), '#/filmes');
  });
  herois.forEach(([k, v]) => {
    const sk = String(k);
    if (sk.startsWith('cap:') && v) add('Heróis', v.titulo || 'Capítulo sem título', 'Capítulo', [v.texto, v.notas].join(' '), '#/herois');
    else if (sk.startsWith('resp:') && v) add('Heróis', v.q, 'Resposta', v.txt, '#/herois');
    else if (sk.startsWith('ent:') && v) add('Heróis', v.titulo || 'Entrevista', 'Entrevista · ' + dataTxt(v.data), [v.notas, ...(v.segs || []).map((s) => s.txt)].join(' '), '#/herois');
  });
  const { ORACOES } = await import('./rel-oracoes-txt.js');
  ORACOES.forEach((o) => add('Orações', o.nome, o.quando, o.t, '#/religiao/oracoes/' + o.id));
  if (isUnlocked()) {
    const [diario, saude] = await Promise.all([all('diario'), all('saude')]);
    diario.forEach(([k, v]) => v && v.text && add('Diário', dataTxt(k), '', v.text, '#/diario'));
    saude.forEach(([k, v]) => {
      if (!v || String(k).startsWith('toma:')) return;
      if (v.type === 'consulta') add('Saúde', 'Consulta: ' + (v.specialty || 'médico'), dataTxt(v.date) + (v.time ? ' às ' + v.time : ''), [v.doctor, v.place, v.notes].join(' '), '#/saude');
      else if (v.type === 'med') add('Saúde', v.name, 'Medicação' + (v.dose ? ' · ' + v.dose : ''), v.notes, '#/saude');
      else if (v.type === 'doc') add('Saúde', v.title, 'Documento · ' + dataTxt(v.date), v.notes, '#/saude');
    });
  }
  return out;
}
const diarioTexto = new Map();

function excerto(texto, q) {
  const n = norm(texto); const i = n.indexOf(q);
  if (i < 0) return texto.slice(0, 90);
  const a = Math.max(0, i - 40);
  return (a ? '…' : '') + texto.slice(a, i + q.length + 50).replace(/\s+/g, ' ') + '…';
}

function marca(txt, q) {
  if (!q) return esc(txt);
  const n = norm(txt); const i = n.indexOf(q);
  if (i < 0) return esc(txt);
  return esc(txt.slice(0, i)) + '<mark>' + esc(txt.slice(i, i + q.length)) + '</mark>' + esc(txt.slice(i + q.length));
}

let dlg = null;
export async function openPesquisa(inicial = '') {
  if (dlg && dlg.open) { const i = dlg.querySelector('input'); i.value = inicial || i.value; i.dispatchEvent(new Event('input')); i.focus(); return; }
  dlg = document.createElement('dialog');
  dlg.className = 'card pq-dialog';
  dlg.setAttribute('aria-label', 'Pesquisar');
  dlg.innerHTML = `
    <div class="pq-bar"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>
      <input type="search" placeholder="Pesquisar em tudo…" aria-label="Pesquisar em tudo" autocomplete="off" enterkeyhint="search" role="combobox" aria-expanded="true" aria-controls="pq-list">
      <button class="pq-close" type="button" aria-label="Fechar">Esc</button></div>
    <div class="pq-list" id="pq-list" role="listbox"></div>
    <p class="pq-foot">${isUnlocked() ? 'A pesquisar também no Diário e na Saúde.' : 'O Diário e a Saúde estão trancados e ficam de fora.'} <span class="pq-keys">↑ ↓ para escolher · Enter para abrir</span></p>`;
  document.body.appendChild(dlg);
  const input = dlg.querySelector('input'); const list = dlg.querySelector('.pq-list');
  let idx = [];
  let res = [];
  let sel = 0;
  // O Diário guarda o texto completo à parte, para os excertos.
  diarioTexto.clear();
  if (isUnlocked()) (await db.all('diario').catch(() => [])).forEach(([k, v]) => v && v.text && diarioTexto.set(dataTxt(k), v.text));
  idx = await indice();

  const go = (r) => {
    dlg.close();
    if (r.acao) { r.acao(); return; }
    if (r.ir && r.ir.evento) { location.hash = '#/calendario'; import('./eventos.js').then((m) => setTimeout(() => m.openEventoEditor(r.ir.evento), 300)); return; }
    location.hash = r.ir;
  };
  const paint = () => {
    const q = norm(input.value.trim());
    if (!q) {
      res = ACOES.map(([t, s, f]) => ({ grupo: 'Ações rápidas', titulo: t, sub: s, acao: f })).concat(SECCOES.map(([id, n]) => ({ grupo: 'Secções', titulo: n, sub: 'Abrir', ir: '#/' + id })));
    } else {
      const words = q.split(/\s+/).filter(Boolean);
      const hit = (s) => words.every((w) => s.includes(w));
      res = ACOES.filter(([t, s]) => hit(norm(t + ' ' + s))).map(([t, s, f]) => ({ grupo: 'Ações rápidas', titulo: t, sub: s, acao: f }))
        .concat(SECCOES.filter(([, n]) => hit(norm(n))).map(([id, n]) => ({ grupo: 'Secções', titulo: n, sub: 'Abrir', ir: '#/' + id })))
        .concat(idx.filter((r) => hit(r.n)).sort((a, b) => (norm(b.titulo).startsWith(words[0]) ? 1 : 0) - (norm(a.titulo).startsWith(words[0]) ? 1 : 0)).slice(0, 60)
          .map((r) => (r.grupo === 'Diário' ? { ...r, sub: excerto(diarioTexto.get(r.titulo) || '', words[0]) } : r)));
    }
    sel = Math.min(sel, Math.max(0, res.length - 1));
    if (!res.length) { list.innerHTML = `<p class="pq-empty">Nada encontrado para «${esc(input.value.trim())}».</p>`; return; }
    let last = ''; let html = '';
    res.forEach((r, i) => {
      if (r.grupo !== last) { html += `<div class="pq-group">${esc(r.grupo)}</div>`; last = r.grupo; }
      html += `<button type="button" class="pq-item${i === sel ? ' on' : ''}" role="option" aria-selected="${i === sel}" data-i="${i}"><b>${marca(r.titulo, words0())}</b>${r.sub ? `<span>${marca(r.sub, words0())}</span>` : ''}</button>`;
    });
    list.innerHTML = html;
    list.querySelector('.pq-item.on')?.scrollIntoView({ block: 'nearest' });
  };
  const words0 = () => norm(input.value.trim()).split(/\s+/)[0] || '';
  input.addEventListener('input', () => { sel = 0; paint(); });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); sel = Math.min(res.length - 1, sel + 1); paint(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); sel = Math.max(0, sel - 1); paint(); }
    else if (e.key === 'Enter' && res[sel]) { e.preventDefault(); go(res[sel]); }
  });
  list.addEventListener('click', (e) => { const b = e.target.closest('.pq-item'); if (b) go(res[Number(b.dataset.i)]); });
  dlg.querySelector('.pq-close').addEventListener('click', () => dlg.close());
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
  dlg.addEventListener('close', () => { dlg.remove(); dlg = null; diarioTexto.clear(); });
  input.value = inicial;
  paint();
  dlg.showModal();
  input.focus();
}

