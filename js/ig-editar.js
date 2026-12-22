import { comAnular } from './anular.js';
// Instagram · Projeto: editar tudo na app. As mudanças da pessoa ficam em 'cfg:projeto-meu' {campo: {de, meu}},
// ao lado do que vem do projeto, e juntam-se por item: uma versão nova nunca apaga o que ela mudou.
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const obj = (x) => x && typeof x === 'object' && !Array.isArray(x);
const chave = (x) => String(Array.isArray(x) ? x[0] : obj(x) ? x.id ?? x.n ?? x.nome ?? x.t : x);

// Junta três versões: a de partida, a da pessoa e a nova que chegou.
export function junta(de, meu, novo) {
  if (igual(de, meu)) return novo; if (igual(de, novo)) return meu;
  if (Array.isArray(meu) && Array.isArray(novo)) {
    const D = new Map((de || []).map((x) => [chave(x), x])), N = new Map(novo.map((x) => [chave(x), x])), tem = new Set(), out = [];
    for (const x of meu) {
      const k = chave(x); tem.add(k);
      if (D.has(k) && igual(D.get(k), x)) { if (N.has(k)) out.push(N.get(k)); } else out.push(x);
    }
    return out.concat(novo.filter((x) => !tem.has(chave(x)) && !D.has(chave(x))));
  }
  if (obj(meu) && obj(novo)) return Object.fromEntries([...new Set([...Object.keys(novo), ...Object.keys(meu)])].map((k) => [k, junta((de || {})[k], meu[k], novo[k])]).filter(([, v]) => v !== undefined));
  return meu;
}
const lePar = (d, c) => c.split('.').reduce((o, k) => (o ? o[k] : undefined), d);
const poe = (d, c, v) => { const [a, b] = c.split('.'); return b ? { ...d, [a]: { ...(d[a] || {}), [b]: v } } : { ...d, [a]: v }; };
export function comMeu(d, meu) {
  let r = d; if (!d) return d;
  for (const [c, m] of Object.entries(meu || {})) if (m && 'meu' in m) r = poe(r, c, junta(m.de, m.meu, lePar(d, c)));
  return r;
}
export const mudaMeu = (meu, bruto, campo, valor) => ({ ...(meu || {}), [campo]: { de: lePar(bruto, campo) ?? null, meu: valor } });

// Cada secção: nome, tipo e campos [chave, rótulo, controlo]. 'par' são listas [a, b]; 'linhas' é um texto por linha.
const KIND = ['Reel', 'Foto', 'Carrossel', 'Story'];
export const CAMPOS = {
  objetivo: { t: 'O objetivo', tipo: 'objeto', f: [['ate', 'Seguidores a alcançar', 'n'], ['prazo', 'Prazo'], ['nota', 'Nota', 'a'], ['de', 'Começaste com', 'n']] },
  ritmo: { t: 'O ritmo', tipo: 'texto' }, grelha: { t: 'A grelha', tipo: 'texto' },
  essencial: { t: 'O que mais pesa', tipo: 'par', f: [[0, 'Título'], [1, 'Porquê', 'a']] },
  fases: { t: 'Fase do plano', tipo: 'itens', f: [['foco', 'O foco'], ['nome', 'Nome'], ['de', 'Começa', 'd'], ['ate', 'Acaba', 'd'], ['itens', 'O que fazer, uma por linha', 'l']] },
  pendentes: { t: 'À espera de ti', tipo: 'par', f: [[1, 'O que falta', 'a']], id: 1 },
  aprendido: { t: 'O que já aprendemos', tipo: 'linhas' },
  ideias: { t: 'Ideia', tipo: 'itens', f: [['t', 'Ideia'], ['g', 'Grupo', 'g'], ['kind', 'Formato', KIND], ['d', 'Descrição', 'a'], ['hook', 'Gancho'], ['falta', 'O que falta']], id: 'id' },
  ganchos: { t: 'Gancho', tipo: 'itens', f: [['t', 'Frase'], ['g', 'Grupo', 'g'], ['nota', 'Nota']], id: 'n' },
  'rotina.passos': { t: 'Passo da rotina', tipo: 'par', f: [[1, 'O que fazer'], [0, 'Tempo']] },
  'rotina.publicar': { t: 'Quando publicas', tipo: 'linhas' },
  'rotina.comentar': { t: 'Como comentar', tipo: 'par', f: [[0, 'Em vez de'], [1, 'Escreve', 'a']] },
  'rotina.contas': { t: 'Contas para comentar', tipo: 'par', f: [[0, 'Grupo'], [1, 'Contas, uma por linha', 'l']] },
  'rotina.dias': { t: 'O tema de cada dia', tipo: 'dias' },
  visual: { t: 'Guia visual', tipo: 'par', f: [[0, 'Título'], [1, 'Regras, uma por linha', 'l']] },
  'regras.sim': { t: 'Sempre', tipo: 'linhas' }, 'regras.nao': { t: 'Nunca', tipo: 'linhas' },
  ferramentas: { t: 'Vale a pena experimentar', tipo: 'par', f: [[0, 'Nome'], [1, 'Para quê', 'a']] },
  docs: { t: 'Documento', tipo: 'par', f: [[0, 'Título'], [2, 'Texto', 'A'], [1, 'Ligação, se houver', 'u']] },
};
const SEMANA = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
const linhasDe = (t) => String(t).split('\n').map((x) => x.trim()).filter(Boolean);

function controlo(nome, rot, tipo, v, grupos) {
  const n = `name="c${esc(nome)}"`;
  if (Array.isArray(tipo)) return `<label>${esc(rot)}<select ${n}>${tipo.map((o) => `<option${o === v ? ' selected' : ''}>${o}</option>`).join('')}</select></label>`;
  if (tipo === 'a' || tipo === 'A' || tipo === 'l') return `<label>${esc(rot)}<textarea ${n} rows="${tipo === 'A' ? 14 : tipo === 'l' ? 6 : 3}">${esc(tipo === 'l' ? (v || []).join('\n') : v)}</textarea></label>`;
  if (tipo === 'g') return `<label>${esc(rot)}<input ${n} list="ip-gr" value="${esc(v)}" required><datalist id="ip-gr">${grupos.map((g) => `<option value="${esc(g)}">`).join('')}</datalist></label>`;
  return `<label>${esc(rot)}<input ${n} type="${tipo === 'n' ? 'number' : tipo === 'd' ? 'date' : tipo === 'u' ? 'url' : 'text'}" value="${esc(v)}"></label>`;
}

// Abre a janela de edição. pos: índice do item, 'novo', ou nada para o campo inteiro. guarda(valorNovoDoCampo).
export function edita(d, campo, pos, guarda) {
  const C = CAMPOS[campo]; if (!C) return; const v = lePar(d, campo); const lista = C.tipo === 'itens' || C.tipo === 'par';
  const novo = pos === 'novo', i = Number(pos), item = lista ? (novo ? (C.tipo === 'par' ? [] : {}) : v[i]) : v; if (lista && !novo && item === undefined) return;
  const grupos = C.tipo === 'itens' ? [...new Set((v || []).map((x) => x.g).filter(Boolean))] : [];
  const corpo = C.tipo === 'texto' ? controlo('0', C.t, 'a', v) : C.tipo === 'linhas' ? controlo('0', 'Uma por linha', 'l', v)
    : C.tipo === 'dias' ? SEMANA.map((s, k) => controlo(k, s, '', (v || [])[k] || '')).join('')
      : C.f.map(([k, r, t]) => controlo(k, r, t, item[k] ?? '', grupos)).join('');
  const g = document.createElement('dialog'); g.className = 'ig-dialog card ip-dlg'; g.setAttribute('aria-labelledby', 'ip-dlg-t');
  g.innerHTML = `<form method="dialog"><h2 id="ip-dlg-t">${esc(C.t)}</h2>${corpo}<div class="ig-dlg-actions">${lista && !novo ? '<button type="button" class="btn danger" data-x="apaga">Apagar</button>' : ''}<span class="spacer"></span><button type="button" class="btn ghost" data-x="nao">Cancelar</button><button type="submit" class="btn">Guardar</button></div></form>`;
  document.body.append(g); const F = g.querySelector('form'); const val = (k) => F.elements['c' + k].value;
  g.addEventListener('close', () => g.remove());
  g.addEventListener('click', (e) => { const x = e.target.closest('[data-x]'); if (!x) return; if (x.dataset.x === 'nao') g.close(); else if (confirm('Apagar?')) { g.close(); comAnular('Apagado', () => guarda(v.filter((_, k) => k !== i))); } });
  F.addEventListener('submit', (e) => {
    e.preventDefault(); if (!F.reportValidity()) return; let r;
    if (C.tipo === 'texto') r = val(0).trim(); else if (C.tipo === 'linhas') r = linhasDe(val(0)); else if (C.tipo === 'dias') r = SEMANA.map((_, k) => val(k).trim());
    else {
      const o = C.tipo === 'par' ? [...item] : { ...item };
      for (const [k, , t] of C.f) { const s = val(k); if (t === 'l') o[k] = linhasDe(s); else if (t === 'n') o[k] = Number(s) || 0; else if (s.trim() || o[k] !== undefined || C.tipo === 'par') o[k] = s.trim(); }
      if (!String(o[C.f[0][0]] || '').trim()) { F.elements['c' + C.f[0][0]].focus(); return; }
      if (novo && C.id === 'n') o.n = Math.max(1000, ...(v || []).map((x) => Number(x.n) || 0)) + 1; // longe dos números do projeto
      else if (novo && C.id === 'id') o.id = 'm' + Date.now().toString(36); else if (novo && C.id === 1) o[0] = 'm' + Date.now().toString(36);
      r = C.tipo === 'objeto' ? o : novo ? [...(v || []), o] : v.map((x, k) => (k === i ? o : x));
    }
    g.close(); guarda(r);
  });
  g.showModal();
}

// ---------- ler os documentos na app ----------
const url = (u) => (/^https:\/\//.test(String(u || '')) ? u : '');
const linha = (s) => s.replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1<i>$2</i>')
  .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (m, t, u) => (url(u) ? `<a href="${u}" target="_blank" rel="noopener">${t}</a>` : t));
export function markdown(md) {
  const L = esc(md).split('\n'), out = []; let i = 0;
  const item = /^\s*(?:[-*]|\d+[.)])\s+(.*)$/;
  while (i < L.length) {
    const s = L[i].trim(); let m;
    if (!s) i++;
    else if ((m = s.match(/^(#{1,6})\s+(.*)/))) { const n = Math.min(5, m[1].length + 2); out.push(`<h${n}>${linha(m[2])}</h${n}>`); i++; }
    else if (/^(-{3,}|\*{3,})$/.test(s)) i++;
    else if (s.startsWith('|')) {
      const rs = []; while (i < L.length && L[i].trim().startsWith('|')) rs.push(L[i++].trim().replace(/^\||\|$/g, '').split('|').map((c) => linha(c.trim())));
      const [cab, ...resto] = rs.filter((r) => !r.every((c) => /^:?-*:?$/.test(c) && c));
      if (cab) out.push(`<div class="ip-tab" tabindex="0"><table><tr>${cab.map((c) => `<th>${c}</th>`).join('')}</tr>${resto.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</table></div>`);
    } else if (item.test(L[i])) {
      const o = /^\s*\d/.test(L[i]), xs = [];
      while (i < L.length && (item.test(L[i]) || (/^\s{2,}\S/.test(L[i]) && xs.length))) { const t = L[i++].match(item); if (t) xs.push(linha(t[1].replace(/^\[( |x)\]\s*/i, (_, c) => (c === ' ' ? '☐ ' : '☑ ')))); else xs[xs.length - 1] += ' ' + linha(L[i - 1].trim()); }
      out.push(`<${o ? 'ol' : 'ul'}>${xs.map((x) => `<li>${x}</li>`).join('')}</${o ? 'ol' : 'ul'}>`);
    } else { const p = [s]; i++; while (i < L.length && L[i].trim() && !/^\s*(#|\||[-*]\s|\d+[.)]\s)/.test(L[i])) p.push(L[i++].trim()); out.push(`<p>${linha(p.join('<br>').replace(/^&gt;\s*/, ''))}</p>`); }
  }
  return out.join('');
}
