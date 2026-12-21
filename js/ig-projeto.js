// Instagram · Projeto: o plano, as ideias, os ganchos, a rotina, o guia visual e as regras do dono da conta.
// O conteúdo é privado e NUNCA está neste repositório (que é público): vem da função planner-instagram,
// só para a conta com sessão, e fica em store 'instagram' (cifrado na sincronização):
// 'cfg:projeto' {at, d, postos:[ids já postos na agenda]}, 'cfg:projeto-estado' {ganchos, pendentes, rotina:{data, feitos}}.
import { db } from './db.js';
import { callFunction } from './sync.js';
import { MARCA_BASE } from './ig-estudio.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const inicio = (t) => String(t || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '').slice(0, 30);
const url = (u) => (/^https:\/\//.test(String(u || '')) ? esc(u) : '');
const fromKey = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const MES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const DIAS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
const diaC = (k) => { const d = fromKey(k); return `${d.getDate()} ${MES[d.getMonth()].slice(0, 3)}`; };
const diaS = (k) => { const d = fromKey(k); return `${DIAS[d.getDay()].slice(0, 3)}, ${d.getDate()} ${MES[d.getMonth()].slice(0, 3)}`; };

// Traz o projeto quando há uma versão nova. As publicações entram na agenda uma só vez:
// se forem mudadas ou apagadas na app, não voltam.
export async function importaProjeto(at) {
  const cur = await db.get('instagram', 'cfg:projeto');
  if (!at || (cur && cur.at === at && cur.v === 2)) return false; // v 2: traz também as fotos
  const r = await callFunction('planner-instagram', { action: 'projeto' });
  const d = r && r.projeto; if (!d) return false;
  const postos = new Set((cur && cur.postos) || []);
  const posts = (await db.all('instagram')).filter(([k]) => !String(k).includes(':')).map(([, v]) => v);
  for (const { t, ...p } of d.posts || []) {
    if (postos.has(p.id)) {
      // Já entrou: só recebe a foto, se ainda estiver sem nenhuma.
      const ja = posts.find((x) => x.id === p.id);
      if (ja && !ja.image && p.image) await db.set('instagram', p.id, { ...ja, image: p.image, updated: new Date().toISOString() });
      continue;
    }
    postos.add(p.id);
    if (posts.some((x) => x.id === p.id || (x.date === p.date && inicio(x.caption) === inicio(p.caption)))) continue;
    await db.set('instagram', p.id, { ...p, status: 'Agendado', image: p.image || null, updated: new Date().toISOString() });
  }
  // Os pilares só entram se ainda estiverem os de origem.
  const marca = await db.get('instagram', 'cfg:marca');
  const deOrigem = (xs) => !xs || xs.map((x) => x.nome).join() === MARCA_BASE.pilares.map((x) => x.nome).join();
  if ((d.pilares || []).length && deOrigem(marca && marca.pilares)) {
    await db.set('instagram', 'cfg:marca', { ...(marca || {}), pilares: d.pilares, ctas: marca && marca.ctas && marca.ctas.join() !== MARCA_BASE.ctas.join() ? marca.ctas : d.ctas || MARCA_BASE.ctas });
  }
  d.posts = (d.posts || []).map(({ image, ...p }) => p); // as fotos ficam só nas publicações
  await db.set('instagram', 'cfg:projeto', { at: r.at || at, v: 2, d, postos: [...postos] });
  return true;
}

export const faseDe = (d, today) => (d.fases || []).find((f) => today >= f.de && today <= f.ate) || null;
export const rotinaHoje = (d, today) => {
  const nome = ((d.rotina || {}).dias || [])[fromKey(today).getDay()] || '';
  const g = ((d.rotina || {}).contas || []).find(([n]) => n === nome);
  return { nome, contas: g ? g[1] : [] };
};
export const feitosHoje = (E, today) => (E.rotina && E.rotina.data === today ? E.rotina.feitos : []);

const VISTAS = [['plano', 'Plano'], ['ideias', 'Ideias'], ['ganchos', 'Ganchos'], ['rotina', 'Rotina'], ['guia', 'Guia e regras']];
const lista = (xs) => `<ul class="ip-l">${xs.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`;

export function rotinaHtml(d, E, today) {
  const R = d.rotina || {}, h = rotinaHoje(d, today), f = new Set(feitosHoje(E, today));
  return `<section class="card ip-rot"><header><div><h3>Rotina de hoje</h3><p>15 minutos. Hoje é dia de: <b>${esc(h.nome.toLowerCase())}</b>.</p></div><span class="ip-n">${f.size}/${(R.passos || []).length}</span></header>
    <ol>${(R.passos || []).map(([m, t], i) => `<li><button data-prot="${i}" aria-pressed="${f.has(i)}"><i aria-hidden="true">${f.has(i) ? '✓' : ''}</i><span>${esc(t)}</span><small>${esc(m)}</small></button></li>`).join('')}</ol>
    ${h.contas.length ? `<div class="ip-ct">${h.contas.map((c) => `<a href="https://www.instagram.com/${encodeURIComponent(c)}/" target="_blank" rel="noopener">@${esc(c)}</a>`).join('')}</div>` : ''}</section>`;
}

function planoV(d, E, posts, today) {
  const o = d.objetivo || {}, prox = posts.filter((p) => p.date >= today && p.status !== 'Publicado' && p.kind !== 'Story').slice(0, 6);
  const tit = Object.fromEntries((d.posts || []).map((p) => [p.id, p.t])); const pend = E.pendentes || {};
  return `<div class="ip-fases">${(d.fases || []).map((f) => { const on = today >= f.de && today <= f.ate, ok = today > f.ate; return `<article class="card ip-f${on ? ' on' : ''}${ok ? ' ok' : ''}"><span class="ip-et">${on ? 'Estás aqui' : ok ? 'Já passou' : 'A seguir'}</span><h3>${esc(f.foco)}</h3><p class="ip-sub">${esc(f.nome)} · ${diaC(f.de)} a ${diaC(f.ate)}</p>${lista(f.itens)}</article>`; }).join('')}</div>
    <div class="ip-duo"><section class="card ip-b"><h3>O ritmo</h3><p>${esc(d.ritmo)}</p><p>${esc(d.grelha)}</p></section>
      <section class="card ip-b"><h3>O que mais pesa</h3><dl>${(d.essencial || []).map(([t, p]) => `<dt>${esc(t)}</dt><dd>${esc(p)}</dd>`).join('')}</dl></section></div>
    <section class="ip-s"><h3>Próximas publicações</h3>${prox.length ? `<div class="ip-px">${prox.map((p) => `<button class="card" data-id="${esc(p.id)}"><span class="im-k k-${esc(p.kind)}">${esc(p.kind)}</span><b>${esc(tit[p.id] || (p.caption || 'Sem legenda').split('\n')[0].slice(0, 60))}</b><small>${diaS(p.date)}, ${esc(p.time)}</small></button>`).join('')}</div>` : '<p class="hint">Não tens nada marcado. Escolhe uma ideia e agenda-a.</p>'}</section>
    ${(d.pendentes || []).length ? `<section class="ip-s"><h3>À espera de ti</h3><div class="card ip-pd">${d.pendentes.map(([id, t]) => `<button data-ppend="${esc(id)}" aria-pressed="${!!pend[id]}"><i aria-hidden="true">${pend[id] ? '✓' : ''}</i><span>${esc(t)}</span></button>`).join('')}</div></section>` : ''}
    <section class="ip-s"><h3>O que já aprendemos</h3><div class="card ip-b">${lista(d.aprendido || [])}</div></section>`;
}
function ideiasV(d, ideas, filtro) {
  const juntas = new Set(ideas.map((x) => x.proj).filter(Boolean)); const grupos = [...new Set((d.ideias || []).map((x) => x.g))];
  const xs = (d.ideias || []).filter((x) => !filtro || x.g === filtro);
  return `<div class="ip-fl" role="group" aria-label="Filtrar ideias"><button class="chip${filtro ? '' : ' on'}" data-pfiltro="">Todas ${d.ideias.length}</button>${grupos.map((g) => `<button class="chip${filtro === g ? ' on' : ''}" data-pfiltro="${esc(g)}">${esc(g)}</button>`).join('')}</div>
    ${grupos.filter((g) => !filtro || g === filtro).map((g) => `<section class="ip-s"><h3>${esc(g)}</h3><div class="ip-id">${xs.filter((x) => x.g === g).map((x) => `<article class="card"><div class="ip-id-t"><span class="im-k k-${esc(x.kind)}">${esc(x.kind)}</span>${x.falta ? `<span class="ip-falta">${esc(x.falta)}</span>` : ''}</div><h4>${esc(x.t)}</h4><p>${esc(x.d)}</p>${x.hook ? `<blockquote>${esc(x.hook)}</blockquote>` : ''}<button class="btn small${juntas.has(x.id) ? ' ghost' : ''}" data-pideia="${esc(x.id)}">${juntas.has(x.id) ? 'Abrir' : 'Usar'}</button></article>`).join('')}</div></section>`).join('')}`;
}
function ganchosV(d, E) {
  const u = E.ganchos || {}, xs = d.ganchos || []; const grupos = [...new Set(xs.map((x) => x.g))];
  return `<p class="ip-lead">Curtos, verdadeiros e nunca por cima de uma cara. Já usaste ${xs.filter((x) => u[x.n]).length} de ${xs.length}.</p>
    <div class="ip-gs">${grupos.map((g) => `<section class="card ip-g"><h3>${esc(g)}</h3><ul>${xs.filter((x) => x.g === g).map((x) => `<li class="${u[x.n] ? 'us' : ''}"><button class="ip-gt" data-pgancho="${x.n}"><b>${esc(x.t)}</b>${x.nota ? `<small>${esc(x.nota)}</small>` : ''}</button><button class="ip-gu" data-pusado="${x.n}" aria-pressed="${!!u[x.n]}" aria-label="Marcar como usado: ${esc(x.t)}">${u[x.n] ? '✓' : ''}</button></li>`).join('')}</ul></section>`).join('')}</div>
    <p class="hint">Toca na frase para criar uma ideia com ela. O círculo marca as que já usaste.</p>`;
}
function rotinaV(d, E, today) {
  const R = d.rotina || {};
  return rotinaHtml(d, E, today) + `<div class="ip-duo"><section class="card ip-b"><h3>Quando publicas</h3>${lista(R.publicar || [])}</section>
    <section class="card ip-b"><h3>Como comentar</h3><dl>${(R.comentar || []).map(([a, b]) => `<dt class="ip-mau">${esc(a)}</dt><dd>${esc(b)}</dd>`).join('')}</dl></section></div>
    <section class="ip-s"><h3>Contas para comentar</h3><div class="ip-duo tres">${(R.contas || []).map(([g, cs]) => `<div class="card ip-b"><h4>${esc(g)}</h4><div class="ip-ct">${cs.map((c) => `<a href="https://www.instagram.com/${encodeURIComponent(c)}/" target="_blank" rel="noopener">@${esc(c)}</a>`).join('')}</div></div>`).join('')}</div></section>`;
}
function guiaV(d) {
  const r = d.regras || {};
  return `<div class="ip-duo"><section class="card ip-b ip-sim"><h3>Sempre</h3>${lista(r.sim || [])}</section><section class="card ip-b ip-nao"><h3>Nunca</h3>${lista(r.nao || [])}</section></div>
    <section class="ip-s"><h3>Guia visual</h3><div class="ip-duo">${(d.visual || []).map(([t, xs]) => `<div class="card ip-b"><h4>${esc(t)}</h4>${lista(xs)}</div>`).join('')}</div></section>
    <div class="ip-duo"><section class="card ip-b"><h3>Vale a pena experimentar</h3><dl>${(d.ferramentas || []).map(([t, p]) => `<dt>${esc(t)}</dt><dd>${esc(p)}</dd>`).join('')}</dl></section>
    <section class="card ip-b"><h3>Os documentos originais</h3><p>Abrem no Claude, com a tua conta.</p><div class="ip-ct">${(d.docs || []).filter(([, u]) => url(u)).map(([t, u]) => `<a href="${url(u)}" target="_blank" rel="noopener">${esc(t)}</a>`).join('')}</div></section></div>`;
}

export function projetoHtml({ proj, estado, posts, ideas, seguidores, vista, filtro, today, comSessao }) {
  if (!proj) return `<section class="card ip-vazio"><h2>O teu projeto Instagram</h2><p>${comSessao ? 'A trazer as ideias, os ganchos e o plano…' : 'As tuas ideias são privadas. Entra na Sincronização, em Definições, e elas aparecem aqui.'}</p></section>`;
  const d = proj.d, E = estado || {}, o = d.objetivo || {}; const seg = seguidores || o.de || 0; const pct = o.ate ? Math.max(2, Math.min(100, (seg / o.ate) * 100)) : 0;
  const corpo = vista === 'ideias' ? ideiasV(d, ideas, filtro) : vista === 'ganchos' ? ganchosV(d, E) : vista === 'rotina' ? rotinaV(d, E, today) : vista === 'guia' ? guiaV(d) : planoV(d, E, posts, today);
  return `<div class="im ip"><section class="im-hero ip-hero"><div class="im-luz" aria-hidden="true"><i></i><i></i><i></i></div>
      <div class="im-hero-t"><h2>Até aos ${esc(o.ate)} seguidores</h2><p>${esc(o.nota)} Prazo: ${esc(o.prazo)}.</p>
        ${url(d.storiesUrl) ? `<a class="im-btn ip-st" href="${url(d.storiesUrl)}" target="_blank" rel="noopener">Abrir as stories do dia</a>` : ''}</div>
      <div class="im-meta"><span>Agora</span><strong>${esc(seg)}</strong><div class="im-mbar"><i style="--p:${pct.toFixed(1)}%"></i></div><p>Começaste em ${esc(o.de)}. Faltam ${Math.max(0, (o.ate || 0) - seg)}.</p></div></section>
    <div class="seg ip-tabs" role="tablist" aria-label="Partes do projeto">${VISTAS.map(([id, n]) => `<button role="tab" data-pvista="${id}" aria-selected="${vista === id}">${n}</button>`).join('')}</div>
    <div class="ip-corpo">${corpo}</div></div>`;
}
