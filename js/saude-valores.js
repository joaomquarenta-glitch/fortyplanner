// Análises ao longo dos anos: um gráfico por valor (colesterol, glicose…), com o intervalo de referência do relatório.
// Store saude, 'valor:<id>' {id, type:'valor', name, unit, value, date, min, max}. Fica dentro da Saúde, atrás do código:
// nada daqui aparece no Início, nos avisos, na pesquisa ou no calendário.
import { comAnular } from './anular.js';
import { db } from './db.js';
import { lerNumero, semAcentos } from './tabela.js';
import { macia, passo } from './grafico.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2));
const MES3 = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const hoje = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const dia = (k) => `${Number(k.slice(8))} ${MES3[Number(k.slice(5, 7)) - 1]} ${k.slice(0, 4)}`;
const num = (v) => Number(v).toLocaleString('pt-PT', { maximumFractionDigits: 2 });
const T = (k) => Date.parse(k + 'T12:00');
// Só nomes e unidades habituais. Os valores de referência vêm sempre do relatório da pessoa: mudam com o laboratório e com cada caso.
const COMUNS = [['Colesterol total', 'mg/dL'], ['Colesterol LDL', 'mg/dL'], ['Colesterol HDL', 'mg/dL'], ['Triglicéridos', 'mg/dL'], ['Glicose', 'mg/dL'], ['Hemoglobina glicada (HbA1c)', '%'], ['Hemoglobina', 'g/dL'], ['Ferritina', 'ng/mL'], ['Vitamina D', 'ng/mL'], ['Vitamina B12', 'pg/mL'], ['TSH', 'mUI/L'], ['Creatinina', 'mg/dL'], ['Ácido úrico', 'mg/dL'], ['ALT (TGP)', 'U/L'], ['AST (TGO)', 'U/L'], ['Gama GT', 'U/L']];

export function grupos(vals) {
  const m = new Map(); vals.forEach((v) => { const k = semAcentos(v.name) + '|' + semAcentos(v.unit); if (!m.has(k)) m.set(k, { k, name: v.name, unit: v.unit || '', xs: [] }); m.get(k).xs.push(v); });
  const pos = (g) => { const i = COMUNS.findIndex((c) => c[0] === g.name); return i < 0 ? 99 : i; };
  return [...m.values()].map((g) => { g.xs.sort((a, b) => a.date.localeCompare(b.date)); const u = g.xs.at(-1); const r = [...g.xs].reverse().find((x) => x.min != null || x.max != null) || {}; return { ...g, u, min: r.min ?? null, max: r.max ?? null }; }).sort((a, b) => pos(a) - pos(b) || a.name.localeCompare(b.name, 'pt'));
}
const face = (v, min, max) => (min == null && max == null ? '' : max != null && v > max ? 'acima' : min != null && v < min ? 'abaixo' : 'dentro');
const FACE = { acima: '▲ Acima da referência', abaixo: '▼ Abaixo da referência', dentro: '✓ Dentro da referência' };
const refTxt = (g) => (g.min == null && g.max == null ? '' : g.min == null ? `até ${num(g.max)}` : g.max == null ? `a partir de ${num(g.min)}` : `${num(g.min)} a ${num(g.max)}`);

export function grafico(g, W, H = 190) {
  const L = 44, R = 16, C = H > 200 ? 28 : 14, B = H > 200 ? 38 : 28; const vs = g.xs.map((x) => x.value).concat([g.min, g.max].filter((x) => x != null)); let lo = Math.min(...vs), hi = Math.max(...vs);
  const folga = (hi - lo || Math.abs(hi) || 1) * 0.15; const st = passo((hi - lo + 2 * folga) / 3); lo = Math.max(vs.every((v) => v >= 0) ? 0 : -Infinity, Math.floor((lo - folga) / st) * st); hi = Math.ceil((hi + folga) / st) * st;
  let t0 = T(g.xs[0].date), t1 = T(g.u.date); if (t1 - t0 < 864e5 * (g.janela ? 40 : 60)) { const m = (t0 + t1) / 2; const j = 864e5 * (g.janela || 120); t0 = m - j; t1 = m + j; }
  const X = (t) => L + (t - t0) / (t1 - t0) * (W - L - R - 10) + 5, Y = (v) => C + (hi - v) / (hi - lo) * (H - C - B); const pts = g.xs.map((x) => [X(T(x.date)), Y(x.value), x]);
  const curva = macia(pts), ticks = []; for (let v = lo; v <= hi + st / 100; v += st) ticks.push(v);
  // Eixo do tempo: anos; se couber tudo num ano, os meses das pontas.
  const y0 = new Date(t0).getFullYear(), y1 = new Date(t1).getFullYear(); const cada = Math.max(1, Math.ceil((y1 - y0) / Math.max(1, Math.floor((W - L - R) / 52)))); const xs = [];
  for (let y = y0 + 1; y <= y1; y++) if ((y - y0 - 1) % cada === 0) xs.push([X(T(y + '-01-01')), String(y)]);
  if (xs.length < 2) { xs.length = 0; const a = g.xs[0].date, z = g.u.date; xs.push([X(T(a)), `${MES3[Number(a.slice(5, 7)) - 1]} ${a.slice(0, 4)}`]); if (X(T(z)) - X(T(a)) > 80) xs.push([X(T(z)), `${MES3[Number(z.slice(5, 7)) - 1]} ${z.slice(0, 4)}`]); }
  const banda = g.min != null || g.max != null ? `<rect class="vl-ref" x="${L}" width="${W - L - R}" y="${Y(g.max ?? hi).toFixed(1)}" height="${(Y(Math.max(lo, g.min ?? lo)) - Y(g.max ?? hi)).toFixed(1)}"/>` : '';
  return `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(`${g.name}: ${g.xs.length} ${g.xs.length === 1 ? 'valor' : 'valores'}, de ${dia(g.xs[0].date)} a ${dia(g.u.date)}. Último: ${num(g.u.value)} ${g.unit}.`)}">
    ${banda}${ticks.map((v) => `<line class="vl-g" x1="${L}" x2="${W - R}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}"/><text class="vl-t" x="${L - 8}" y="${(Y(v) + 4).toFixed(1)}" text-anchor="end">${num(v)}</text>`).join('')}
    ${xs.map(([x, l]) => `<text class="vl-t" x="${Math.min(W - R - 24, Math.max(L + 8, x)).toFixed(1)}" y="${H - (H > 200 ? 14 : 8)}" text-anchor="middle">${l}</text>`).join('')}
    <line class="vl-mira" y1="${C}" y2="${H - B}" x1="0" x2="0" visibility="hidden"/>
    ${pts.length > 1 ? `<path class="vl-a" d="${curva}L${pts.at(-1)[0].toFixed(1)},${H - B}L${pts[0][0].toFixed(1)},${H - B}Z"/><path class="vl-luz" d="${curva}"/><path class="vl-l" d="${curva}"/>` : ''}
    <circle class="vl-halo" cx="${pts.at(-1)[0].toFixed(1)}" cy="${pts.at(-1)[1].toFixed(1)}" r="12"/>
    ${pts.map((p) => `<circle class="vl-p" cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="${pts.length > 24 ? 3 : 4.5}"/>`).join('')}</svg><div class="vl-dica" hidden></div>`;
}

// Dica: o ponto mais próximo do dedo ou do rato.
export function dicas(root, qual) {
  const mostra = (e) => {
    const el = e.target.closest?.('.vl-g0'); root.querySelectorAll('.vl-dica').forEach((d) => { if (!el || !el.contains(d)) { d.hidden = true; d.parentNode.querySelector('.vl-mira')?.setAttribute('visibility', 'hidden'); } }); if (!el || !el.querySelector('.vl-p')) return;
    const g = qual(el), x = e.clientX - el.getBoundingClientRect().left; const cs = [...el.querySelectorAll('.vl-p')]; let i = 0; cs.forEach((c, j) => { if (Math.abs(c.cx.baseVal.value - x) < Math.abs(cs[i].cx.baseVal.value - x)) i = j; });
    const cx = cs[i].cx.baseVal.value, cy = cs[i].cy.baseVal.value, v = g.xs[i], d = el.querySelector('.vl-dica'), m = el.querySelector('.vl-mira'); m.setAttribute('x1', cx); m.setAttribute('x2', cx); m.setAttribute('visibility', 'visible');
    d.innerHTML = `<b>${num(v.value)} ${esc(v.unit || g.unit)}</b><span>${dia(v.date)}</span>`; d.hidden = false; const w = d.offsetWidth; d.style.left = Math.max(0, Math.min(el.clientWidth - w, cx - w / 2)) + 'px'; d.style.top = (cy > 70 ? cy - d.offsetHeight - 12 : cy + 14) + 'px';
  };
  root.addEventListener('pointermove', mostra); root.addEventListener('pointerdown', mostra); root.addEventListener('pointerleave', () => mostra({ target: root.parentNode || root }));
}

export function montaValores(host, vals, { onChange } = {}) {
  const G = grupos(vals); const root = document.createElement('div'); root.className = 'vl'; host.replaceChildren(root);
  root.innerHTML = `<div class="vl-top"><p class="hint">Os números dos teus relatórios, lado a lado ao longo do tempo. Não substitui a opinião do médico.</p><button class="btn" data-vl="novo">Juntar análises</button></div>
    ${G.length ? `<div class="vl-grid">${G.map((g, i) => { const f = face(g.u.value, g.u.min ?? g.min, g.u.max ?? g.max); const a = g.xs.at(-2); const dif = a ? Math.round((g.u.value - a.value) * 100) / 100 : 0; return `<section class="card vl-c" aria-label="${esc(g.name)}"><header><h2 class="card-title">${esc(g.name)}</h2>${f ? `<span class="vl-f ${f}">${FACE[f]}</span>` : ''}</header>
      <div class="vl-n"><b>${num(g.u.value)}</b><span>${esc(g.unit)}</span><small>${dia(g.u.date)}${a ? ` · ${dif === 0 ? 'igual à anterior' : `${dif > 0 ? '+' : '−'}${num(Math.abs(dif))} desde ${dia(a.date)}`}` : ''}</small></div>
      <div class="vl-g0" data-g="${i}"></div>
      ${refTxt(g) ? `<p class="vl-rl"><i></i>Referência do relatório: ${refTxt(g)} ${esc(g.unit)}</p>` : ''}
      <details><summary>Ver e corrigir os valores <span class="lv-count">${g.xs.length}</span></summary><ul class="vl-xs">${[...g.xs].reverse().map((x) => `<li><button type="button" data-vl-ed="${esc(x.id)}"><span>${dia(x.date)}</span><b>${num(x.value)} ${esc(x.unit)}</b></button></li>`).join('')}</ul></details></section>`; }).join('')}</div>`
      : `<section class="card vl-vazio"><h2>Vê a evolução das tuas análises</h2><p>Escreve os valores do último relatório (colesterol, glicose, o que tiveres). Com dois ou mais relatórios, aparece a linha ao longo dos anos.</p><button class="btn" data-vl="novo">Juntar as primeiras</button></section>`}`;
  const desenha = () => root.querySelectorAll('[data-g]').forEach((el) => { const W = Math.floor(el.clientWidth); if (W > 60 && el.w !== W) { el.w = W; el.innerHTML = grafico(G[Number(el.dataset.g)], W); } });
  desenha(); const ro = new ResizeObserver(() => { if (root.isConnected) requestAnimationFrame(desenha); else ro.disconnect(); }); ro.observe(root);
  dicas(root, (el) => G[Number(el.dataset.g)]);
  root.addEventListener('click', (e) => { if (e.target.closest('[data-vl="novo"]')) juntar(G, onChange); const ed = e.target.closest('[data-vl-ed]'); if (ed) corrigir(vals.find((v) => v.id === ed.dataset.vlEd), onChange); });
}

function janela(titulo, corpo) {
  const d = document.createElement('dialog'); d.className = 'ig-dialog card lx-dialog vl-dlg'; d.setAttribute('aria-label', titulo); d.innerHTML = `<form class="lx-cf" autocomplete="off"><h2>${esc(titulo)}</h2>${corpo}</form>`;
  document.body.appendChild(d); d.addEventListener('close', () => setTimeout(() => d.remove(), 300)); d.showModal(); d.addEventListener('click', (e) => { if (e.target.closest('[data-a="cancel"]')) d.close(); }); return d;
}
const le = (el) => { const s = el.value.trim(); if (!s) return null; const n = lerNumero(s); if (n === null) { el.setCustomValidity('Escreve só o número, ex.: 5,4'); el.reportValidity(); el.setCustomValidity(''); throw 0; } return n; };
const cx = (v) => (v == null ? '' : String(v).replace('.', ','));
function juntar(G, onChange) {
  const usados = new Set(G.map((g) => semAcentos(g.name))); const linhas = [...G.map((g) => [g.name, g.unit, g.min, g.max]), ...COMUNS.filter((c) => !usados.has(semAcentos(c[0])))]; const vis = Math.max(6, G.length);
  const li = ([n, u, a, b], i) => `<div class="vl-li" ${i >= vis ? 'hidden' : ''}><span class="vl-ln">${n ? esc(n) : '<input data-c="name" maxlength="60" placeholder="Nome" aria-label="Nome da análise">'}<input class="vl-un" data-c="unit" maxlength="16" value="${esc(u || '')}" placeholder="unidade" aria-label="Unidade${n ? ' de ' + esc(n) : ''}"></span><input data-c="value" inputmode="decimal" placeholder="valor" aria-label="Valor${n ? ' de ' + esc(n) : ''}"><input data-c="min" inputmode="decimal" placeholder="mín." value="${cx(a)}" aria-label="Referência mínima"><input data-c="max" inputmode="decimal" placeholder="máx." value="${cx(b)}" aria-label="Referência máxima"></div>`;
  const d = janela('Juntar análises', `<label>Data das análises<input type="date" name="date" required value="${hoje()}" max="${hoje()}"></label><p class="hint">Preenche só o que o relatório tem. O mínimo e o máximo de referência estão ao lado de cada valor e são opcionais.</p>
    <div class="vl-ls">${linhas.map(li).join('')}</div><div class="vl-b">${linhas.length > vis ? '<button type="button" class="btn ghost small" data-a="mais">Mostrar mais análises</button>' : ''}<button type="button" class="btn ghost small" data-a="outra">Outra análise</button></div>
    <div class="ig-dlg-actions"><span class="spacer"></span><button type="button" class="btn ghost" data-a="cancel">Cancelar</button><button type="submit" class="btn">Guardar</button></div>`);
  const f = d.querySelector('form'), ls = d.querySelector('.vl-ls'); let nomes = linhas.map((l) => l[0]);
  d.addEventListener('click', (e) => { const a = e.target.closest('[data-a]')?.dataset.a; if (a === 'mais') { ls.querySelectorAll('[hidden]').forEach((x) => { x.hidden = false; }); e.target.remove(); } if (a === 'outra') { ls.insertAdjacentHTML('beforeend', li(['', ''], 0)); nomes.push(''); ls.lastElementChild.querySelector('input').focus(); } });
  f.addEventListener('submit', async (e) => {
    e.preventDefault(); const out = [];
    try {
      [...ls.children].forEach((el, i) => {
        const c = (k) => el.querySelector(`[data-c="${k}"]`); const value = le(c('value')); if (value === null) return; const name = nomes[i] || c('name').value.trim(); if (!name) { c('name').setCustomValidity('Falta o nome.'); c('name').reportValidity(); c('name').setCustomValidity(''); throw 0; }
        const id = 'valor:' + uid(); out.push({ id, type: 'valor', name, unit: c('unit').value.trim(), value, date: f.elements.date.value, min: le(c('min')), max: le(c('max')), created: new Date().toISOString() });
      });
    } catch (x) { return; }
    if (!out.length) { const v = ls.querySelector('[data-c="value"]'); v.setCustomValidity('Escreve pelo menos um valor.'); v.reportValidity(); v.setCustomValidity(''); return; }
    for (const v of out) await db.set('saude', v.id, v); d.close(); onChange?.();
  });
}
function corrigir(v, onChange) {
  if (!v) return;
  const d = janela(v.name, `<div class="row2"><label>Valor<input name="value" inputmode="decimal" required value="${cx(v.value)}"></label><label>Unidade<input name="unit" maxlength="16" value="${esc(v.unit)}"></label></div><label>Data<input type="date" name="date" required value="${v.date}" max="${hoje()}"></label><div class="row2"><label>Referência mínima<input name="min" inputmode="decimal" value="${cx(v.min)}"></label><label>Referência máxima<input name="max" inputmode="decimal" value="${cx(v.max)}"></label></div>
    <div class="ig-dlg-actions"><button type="button" class="btn danger" data-a="del">Apagar</button><span class="spacer"></span><button type="button" class="btn ghost" data-a="cancel">Cancelar</button><button type="submit" class="btn">Guardar</button></div>`);
  const f = d.querySelector('form').elements;
  d.addEventListener('click', async (e) => { if (e.target.closest('[data-a="del"]') && confirm('Apagar este valor?')) { await comAnular('Valor apagado', () => db.del('saude', v.id)); d.close(); onChange?.(); } });
  d.querySelector('form').addEventListener('submit', async (e) => { e.preventDefault(); try { const nx = { ...v, value: le(f.value), unit: f.unit.value.trim(), date: f.date.value, min: le(f.min), max: le(f.max) }; if (nx.value === null) return; await db.set('saude', v.id, nx); d.close(); onChange?.(); } catch (x) { /* número inválido: o campo já avisou */ } });
}
