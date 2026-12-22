// Tarefas repetidas do Trabalho: um modelo («todas as segundas», «todo o dia 1») cria a tarefa sozinho.
// Modelos em settings 'tarefa-modelo:<id>'. Cada modelo tem só uma tarefa aberta de cada vez: a seguinte
// aparece quando a anterior fica feita, por isso nada se acumula. O id da tarefa (rep-<modelo>-<dia>) é igual
// em todos os aparelhos e «ultimo» impede que uma tarefa apagada volte.
import { comAnular } from './anular.js';
import { db } from './db.js';
import { syncState } from './sync.js';

const pad = (n) => String(n).padStart(2, '0');
const keyOf = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const mais = (k, n) => { const [y, m, d] = k.split('-').map(Number); return keyOf(new Date(y, m - 1, d + n)); };
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2));
const SEM = [[1, 'Seg', 'segundas'], [2, 'Ter', 'terças'], [3, 'Qua', 'quartas'], [4, 'Qui', 'quintas'], [5, 'Sex', 'sextas'], [6, 'Sáb', 'sábados'], [0, 'Dom', 'domingos']];

export function calha(m, k) {
  const [y, mm, d] = k.split('-').map(Number); const dt = new Date(y, mm - 1, d);
  if (m.cada === 'semana') return (m.dias || []).includes(dt.getDay());
  return d === Math.min(Number(m.dia) || 1, new Date(y, mm, 0).getDate()); // dia 31 (ou «último dia») nos meses curtos
}
export function proximo(m, hoje) { let k = m.ultimo && m.ultimo >= hoje ? mais(m.ultimo, 1) : hoje; for (let i = 0; i < 70; i++, k = mais(k, 1)) if (calha(m, k)) return k; return null; }
export function quandoTxt(m) {
  if (m.cada === 'mes') return Number(m.dia) === 31 ? 'No último dia do mês' : 'Todo o dia ' + m.dia;
  const ds = m.dias || []; if (ds.length === 7) return 'Todos os dias'; if (ds.length === 5 && !ds.includes(0) && !ds.includes(6)) return 'Dias úteis';
  const n = SEM.filter((s) => ds.includes(s[0])).map((s) => s[2]); const masc = /s[áo]b|dom/.test(n[0]); return (masc ? 'Todos os ' : 'Todas as ') + (n.length > 1 ? n.slice(0, -1).join(', ') + ' e ' + n.at(-1) : n[0]);
}
export const loadModelos = async () => (await db.all('settings').catch(() => [])).filter(([k]) => String(k).startsWith('tarefa-modelo:')).map(([, v]) => v).filter(Boolean).sort((a, b) => a.title.localeCompare(b.title, 'pt'));

// Antes da primeira sincronização desta abertura não cria nada: outro aparelho pode já a ter feito.
const porSincronizar = () => { const s = syncState(); return s.signedIn && navigator.onLine && !s.error && !(s.last && +new Date(s.last) >= performance.timeOrigin); };
let fila = Promise.resolve();
export function gerarTarefas(hoje = keyOf(new Date())) { return (fila = fila.then(() => gera(hoje)).catch(() => 0)); }
async function gera(hoje) {
  const modelos = (await loadModelos()).filter((m) => m.ativo !== false); if (!modelos.length || porSincronizar()) return 0;
  const tarefas = (await db.all('trabalho')).map(([, v]) => v).filter(Boolean); let n = 0;
  for (const m of modelos) {
    if (tarefas.some((t) => t.modelo === m.id && t.status !== 'done')) continue;
    const k = proximo(m, hoje); if (!k || k > mais(hoje, 31)) continue;
    const id = `rep-${m.id}-${k}`; const agora = new Date().toISOString();
    if (!tarefas.some((t) => t.id === id)) { await db.set('trabalho', id, { id, modelo: m.id, title: m.title, tag: m.tag || '', priority: m.priority || 'Média', status: 'todo', assigned: hoje, plan: k, due: k, doneDate: null, notes: m.notes || '', created: agora, updated: agora }); n++; }
    await db.set('settings', 'tarefa-modelo:' + m.id, { ...m, ultimo: k });
  }
  return n;
}

export function openModelos({ onChange } = {}) {
  const d = document.createElement('dialog'); d.className = 'ig-dialog card lx-dialog tm-dlg'; d.setAttribute('aria-label', 'Tarefas repetidas'); document.body.appendChild(d); d.addEventListener('close', () => setTimeout(() => d.remove(), 300));
  const hoje = keyOf(new Date());
  async function lista() {
    const ms = await loadModelos();
    d.innerHTML = `<form class="lx-cf" onsubmit="return false"><h2>Tarefas repetidas</h2><p class="hint">Aparecem sozinhas no quadro. A seguinte só chega quando acabas a anterior.</p>
      ${ms.length ? `<ul class="tm-l">${ms.map((m) => `<li class="${m.ativo === false ? 'off' : ''}"><button type="button" class="tm-ab" data-ed="${m.id}"><b>${esc(m.title)}</b><small>${quandoTxt(m)}${m.ativo === false ? ' · em pausa' : ''}</small></button><button type="button" class="switch ${m.ativo === false ? '' : 'on'}" role="switch" aria-checked="${m.ativo !== false}" aria-label="${esc(m.title)} ativa" data-liga="${m.id}"><i></i></button></li>`).join('')}</ul>`
        : `<div class="tm-ex"><span>Começa por um exemplo ou cria a tua:</span>${[['Planear a semana', 'semana', '1'], ['Rever as contas do mês', 'mes', '1'], ['Fechar a semana', 'semana', '5']].map(([t, c, v]) => `<button type="button" class="btn ghost small" data-ex="${c}|${v}|${t}">${t} · ${c === 'mes' ? 'dia 1' : v === '1' ? 'segundas' : 'sextas'}</button>`).join('')}</div>`}
      <div class="ig-dlg-actions"><span class="spacer"></span><button type="button" class="btn ghost" data-a="fechar">Fechar</button><button type="button" class="btn" data-a="novo">Nova repetida</button></div></form>`;
  }
  function editor(m) {
    const x = m || { title: '', cada: 'semana', dias: [1], dia: 1, priority: 'Média', tag: '', notes: '' }; const novo = !x.id;
    d.innerHTML = `<form class="lx-cf"><h2>${novo ? 'Nova tarefa repetida' : 'Editar tarefa repetida'}</h2>
      <label>Tarefa<input name="title" required maxlength="160" placeholder="Ex.: Enviar o relatório" value="${esc(x.title)}"></label>
      <div class="seg small tm-seg" role="radiogroup" aria-label="Repete">${[['semana', 'Por semana'], ['mes', 'Por mês']].map(([v, l]) => `<button type="button" role="radio" data-cada="${v}" aria-checked="${x.cada === v}" aria-selected="${x.cada === v}">${l}</button>`).join('')}</div>
      <div class="tm-dias" data-v="semana" ${x.cada === 'semana' ? '' : 'hidden'}>${SEM.map(([v, l]) => `<label><input type="checkbox" name="d" value="${v}" ${(x.dias || []).includes(v) ? 'checked' : ''}><span>${l}</span></label>`).join('')}</div>
      <label data-v="mes" ${x.cada === 'mes' ? '' : 'hidden'}>Dia do mês<select name="dia">${Array.from({ length: 30 }, (_, i) => `<option value="${i + 1}"${Number(x.dia) === i + 1 ? ' selected' : ''}>Dia ${i + 1}</option>`).join('')}<option value="31"${Number(x.dia) === 31 ? ' selected' : ''}>Último dia</option></select></label>
      <div class="row2"><label>Etiqueta<input name="tag" maxlength="40" value="${esc(x.tag)}" placeholder="Ex.: Cliente"></label><label>Prioridade<select name="priority">${['Alta', 'Média', 'Baixa'].map((p) => `<option${p === x.priority ? ' selected' : ''}>${p}</option>`).join('')}</select></label></div>
      <label>Notas<textarea name="notes" rows="2" maxlength="2000">${esc(x.notes)}</textarea></label>
      <div class="ig-dlg-actions">${novo ? '' : '<button type="button" class="btn danger" data-a="del">Apagar</button>'}<span class="spacer"></span><button type="button" class="btn ghost" data-a="volta">Cancelar</button><button type="submit" class="btn">Guardar</button></div></form>`;
    const f = d.querySelector('form'); let cada = x.cada; d.modelo = x;
    f.addEventListener('click', (e) => { const b = e.target.closest('[data-cada]'); if (!b) return; cada = b.dataset.cada; f.querySelectorAll('[data-cada]').forEach((y) => { y.setAttribute('aria-checked', String(y === b)); y.setAttribute('aria-selected', String(y === b)); }); f.querySelectorAll('[data-v]').forEach((y) => { y.hidden = y.dataset.v !== cada; }); });
    f.addEventListener('submit', async (e) => {
      e.preventDefault(); const dias = [...f.querySelectorAll('[name=d]:checked')].map((y) => Number(y.value)); const t1 = f.querySelector('[name=d]');
      if (cada === 'semana' && !dias.length) { t1.setCustomValidity('Escolhe pelo menos um dia.'); t1.reportValidity(); t1.setCustomValidity(''); return; }
      const nx = { ...x, id: x.id || uid(), title: f.elements.title.value.trim(), cada, dias, dia: Number(f.elements.dia.value), tag: f.elements.tag.value.trim(), priority: f.elements.priority.value, notes: f.elements.notes.value.trim(), ativo: x.ativo !== false, created: x.created || new Date().toISOString() };
      if (novo || nx.cada !== x.cada || nx.dia !== x.dia || String(nx.dias) !== String(x.dias)) {
        // Mudou o ritmo: a tarefa que ainda não começou dá lugar à da data nova.
        delete nx.ultimo; for (const [k, t] of await db.all('trabalho')) if (!novo && t && t.modelo === nx.id && t.status === 'todo' && t.plan >= hoje) await db.del('trabalho', k);
      }
      await db.set('settings', 'tarefa-modelo:' + nx.id, nx); await gerarTarefas(); onChange?.(); lista();
    });
    if (novo) f.elements.title.focus();
  }
  d.addEventListener('click', async (e) => {
    const b = e.target.closest('button'); if (!b) return; const s = b.dataset;
    if (s.a === 'fechar') d.close(); if (s.a === 'novo') editor(null); if (s.a === 'volta') lista();
    if (s.ex) { const [c, v, t] = s.ex.split('|'); editor({ title: t, cada: c, dias: c === 'semana' ? [Number(v)] : [1], dia: 1, priority: 'Média', tag: '', notes: '' }); }
    if (s.ed) editor((await loadModelos()).find((m) => m.id === s.ed));
    if (s.liga) { const m = (await loadModelos()).find((y) => y.id === s.liga); await db.set('settings', 'tarefa-modelo:' + m.id, { ...m, ativo: m.ativo === false }); await gerarTarefas(); onChange?.(); lista(); }
    if (s.a === 'del' && confirm('Apagar esta repetição? As tarefas já criadas ficam.')) { await comAnular('Repetição apagada', () => db.del('settings', 'tarefa-modelo:' + d.modelo.id), { depois: () => onChange?.() }); onChange?.(); lista(); }
  });
  lista().then(() => d.showModal());
}
