// Instagram · Projeto: o plano, as ideias, os ganchos, a rotina, o guia visual e as regras do dono da conta.
// O conteúdo é privado e NUNCA está neste repositório (que é público): vem da função planner-instagram,
// só para a conta com sessão, e fica em store 'instagram' (cifrado na sincronização):
// 'cfg:projeto' {at, d, postos:[ids já postos na agenda]}, 'cfg:projeto-meu' (o que a pessoa mudou, ver ig-editar.js),
// 'cfg:projeto-estado' {ganchos, pendentes, rotina:{data, feitos}, aprovar:{id:{r, em}}, stories, efeitos}.
import { db } from './db.js';
import { callFunction } from './sync.js';
import { MARCA_BASE } from './ig-estudio.js';
import { icon } from './icones.js';
import { publicarHtml, efeitosHtml } from './ig-publicar.js';
import { markdown } from './ig-editar.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const inicio = (t) => String(t || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '').slice(0, 30);
const url = (u) => (/^https:\/\//.test(String(u || '')) ? esc(u) : '');
const fromKey = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const MES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const DIAS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
const diaC = (k) => { const d = fromKey(k); return `${d.getDate()} ${MES[d.getMonth()].slice(0, 3)}`; };
const diaS = (k) => { const d = fromKey(k); return `${DIAS[d.getDay()].slice(0, 3)}, ${d.getDate()} ${MES[d.getMonth()].slice(0, 3)}`; };

// Traz o projeto quando há uma versão nova. Cada publicação entra na agenda uma só vez: as apagadas não voltam,
// e as que a pessoa mudou ficam como ela as deixou. As outras seguem o projeto (dia, hora, legenda e ficheiros).
export const VERSAO = 3;
const CONTA = ['date', 'time', 'kind', 'caption'];
export async function importaProjeto(at) {
  const cur = await db.get('instagram', 'cfg:projeto');
  if (!at || (cur && cur.at === at && cur.v === VERSAO)) return false;
  const r = await callFunction('planner-instagram', { action: 'projeto' });
  const d = r && r.projeto; if (!d) return false;
  const postos = new Set((cur && cur.postos) || []);
  const antes = new Map(((cur && cur.d && cur.d.posts) || []).map((p) => [p.id, p]));
  const posts = (await db.all('instagram')).filter(([k]) => !String(k).includes(':')).map(([, v]) => v);
  const agora = new Date().toISOString();
  for (const { t, status, ...p } of d.posts || []) {
    const ja = posts.find((x) => x.id === p.id);
    if (postos.has(p.id)) {
      if (!ja) continue;
      const a = antes.get(p.id), intacta = ja.status !== 'Publicado' && a && CONTA.every((k) => (ja[k] || '') === (a[k] || ''));
      const n = { ...ja };
      if (intacta) { CONTA.forEach((k) => { n[k] = p[k]; }); if (ja.status === 'Ideia' && !status) n.status = 'Agendado'; if (p.image) n.image = p.image; }
      if (!n.image && p.image) n.image = p.image;
      if (!n.pilar && p.pilar) n.pilar = p.pilar;
      ['pag', 'ficheiros', 'teste'].forEach((k) => { if (p[k] !== undefined) n[k] = p[k]; });
      if (JSON.stringify(n) !== JSON.stringify(ja)) await db.set('instagram', p.id, { ...n, updated: agora });
      continue;
    }
    postos.add(p.id);
    if (ja || posts.some((x) => (p.pag && x.pag === p.pag) || (x.date === p.date && p.caption && inicio(x.caption) === inicio(p.caption)))) continue;
    await db.set('instagram', p.id, { ...p, status: status || 'Agendado', image: p.image || null, updated: agora });
  }
  // Os pilares só entram se ainda estiverem os de origem.
  const marca = await db.get('instagram', 'cfg:marca');
  const deOrigem = (xs) => !xs || xs.map((x) => x.nome).join() === MARCA_BASE.pilares.map((x) => x.nome).join();
  if ((d.pilares || []).length && deOrigem(marca && marca.pilares)) {
    await db.set('instagram', 'cfg:marca', { ...(marca || {}), pilares: d.pilares, ctas: marca && marca.ctas && marca.ctas.join() !== MARCA_BASE.ctas.join() ? marca.ctas : d.ctas || MARCA_BASE.ctas });
  }
  d.posts = (d.posts || []).map(({ image, ...p }) => p); // as fotos ficam só nas publicações
  await db.set('instagram', 'cfg:projeto', { at: r.at || at, v: VERSAO, d, postos: [...postos] });
  return true;
}

export const faseDe = (d, today) => (d.fases || []).find((f) => today >= f.de && today <= f.ate) || null;
export const rotinaHoje = (d, today) => {
  const nome = ((d.rotina || {}).dias || [])[fromKey(today).getDay()] || '';
  const g = ((d.rotina || {}).contas || []).find(([n]) => n === nome);
  return { nome, contas: g ? g[1] : [] };
};
export const feitosHoje = (E, today) => (E.rotina && E.rotina.data === today ? E.rotina.feitos : []);

const VISTAS = [['publicar', 'Publicar'], ['plano', 'Plano'], ['ideias', 'Ideias'], ['ganchos', 'Ganchos'], ['rotina', 'Rotina'], ['guia', 'Regras'], ['efeitos', 'Efeitos'], ['docs', 'Documentos']];
const lista = (xs) => `<ul class="ip-l">${xs.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`;
// Lápis: abre a janela de edição daquele campo ou item.
const ed = (campo, pos, nome) => `<button class="ip-ed" data-ped="${esc(campo)}|${pos ?? ''}" aria-label="Mudar: ${esc(nome)}">${icon('lapis')}</button>`;
const mais = (campo, nome) => `<button class="btn small ghost ip-mz" data-ped="${esc(campo)}|novo">${esc(nome)}</button>`;
const cab = (t, b = '', n = 3) => `<div class="ip-h"><h${n}>${esc(t)}</h${n}>${b}</div>`;
const pares = (campo, xs, mau) => `<dl class="ip-dl">${(xs || []).map(([a, b], i) => `<div><dt${mau ? ' class="ip-mau"' : ''}>${esc(a)}</dt><dd>${esc(b)}</dd>${ed(campo, i, a)}</div>`).join('')}</dl>`;

export function rotinaHtml(d, E, today, edita) {
  const R = d.rotina || {}, h = rotinaHoje(d, today), f = new Set(feitosHoje(E, today));
  return `<section class="card ip-rot"><header><div><h3>Rotina de hoje</h3><p>${h.nome ? `Hoje é dia de: <b>${esc(h.nome.toLowerCase())}</b>.` : ''}</p></div><span class="ip-n">${f.size}/${(R.passos || []).length}</span></header>
    <ol>${(R.passos || []).map(([m, t], i) => `<li><button data-prot="${i}" aria-pressed="${f.has(i)}"><i aria-hidden="true">${f.has(i) ? '✓' : ''}</i><span>${esc(t)}</span><small>${esc(m)}</small></button>${edita ? ed('rotina.passos', i, t) : ''}</li>`).join('')}</ol>
    ${edita ? `<div class="ip-ac">${mais('rotina.passos', 'Juntar um passo')}<button class="btn small ghost" data-ped="rotina.dias|">Mudar os temas dos dias</button></div>` : ''}
    ${h.contas.length ? `<div class="ip-ct">${h.contas.map((c) => `<a href="https://www.instagram.com/${encodeURIComponent(c)}/" target="_blank" rel="noopener">@${esc(c)}</a>`).join('')}</div>` : ''}</section>`;
}

function planoV(d, E, posts, today) {
  const prox = posts.filter((p) => p.date >= today && p.status !== 'Publicado' && p.kind !== 'Story').slice(0, 6);
  const tit = Object.fromEntries((d.posts || []).map((p) => [p.id, p.t])); const pend = E.pendentes || {};
  return `<div class="ip-fases">${(d.fases || []).map((f, i) => { const on = today >= f.de && today <= f.ate, ok = today > f.ate; return `<article class="card ip-f${on ? ' on' : ''}${ok ? ' ok' : ''}"><div class="ip-h"><span class="ip-et">${on ? 'Estás aqui' : ok ? 'Já passou' : 'A seguir'}</span>${ed('fases', i, f.foco)}</div><h3>${esc(f.foco)}</h3><p class="ip-sub">${esc(f.nome)}${f.de && f.ate ? ` · ${diaC(f.de)} a ${diaC(f.ate)}` : ''}</p>${lista(f.itens || [])}</article>`; }).join('')}</div>
    <div class="ip-ac">${mais('fases', 'Juntar uma fase')}</div>
    <div class="ip-duo"><section class="card ip-b">${cab('O ritmo', ed('ritmo', '', 'o ritmo'))}<p>${esc(d.ritmo)}</p>${cab('A grelha', ed('grelha', '', 'a grelha'), 4)}<p>${esc(d.grelha)}</p></section>
      <section class="card ip-b">${cab('O que mais pesa', mais('essencial', 'Juntar'))}${pares('essencial', d.essencial)}</section></div>
    <section class="ip-s"><h3>Próximas publicações</h3>${prox.length ? `<div class="ip-px">${prox.map((p) => `<button class="card" data-id="${esc(p.id)}"><span class="im-k k-${esc(p.kind)}">${esc(p.kind)}</span><b>${esc(tit[p.id] || (p.caption || 'Sem legenda').split('\n')[0].slice(0, 60))}</b><small>${diaS(p.date)}, ${esc(p.time)}</small></button>`).join('')}</div>` : '<p class="hint">Não tens nada marcado. Escolhe uma ideia e agenda-a.</p>'}</section>
    <section class="ip-s">${cab('À espera de ti', mais('pendentes', 'Juntar'))}${(d.pendentes || []).length ? `<div class="card ip-pd">${d.pendentes.map(([id, t], i) => `<div class="ip-pl"><button data-ppend="${esc(id)}" aria-pressed="${!!pend[id]}"><i aria-hidden="true">${pend[id] ? '✓' : ''}</i><span>${esc(t)}</span></button>${ed('pendentes', i, t)}</div>`).join('')}</div>` : '<p class="hint">Nada por fazer.</p>'}</section>
    <section class="ip-s">${cab('O que já aprendemos', ed('aprendido', '', 'o que já aprendemos'))}<div class="card ip-b">${lista(d.aprendido || [])}</div></section>`;
}
function ideiasV(d, ideas, filtro) {
  const juntas = new Set(ideas.map((x) => x.proj).filter(Boolean)), todas = d.ideias || []; const grupos = [...new Set(todas.map((x) => x.g))];
  const F = grupos.includes(filtro) ? filtro : '';
  return `<div class="ip-ac">${mais('ideias', 'Nova ideia')}</div><div class="ip-fl" role="group" aria-label="Filtrar ideias"><button class="chip${F ? '' : ' on'}" data-pfiltro="">Todas ${todas.length}</button>${grupos.map((g) => `<button class="chip${F === g ? ' on' : ''}" data-pfiltro="${esc(g)}">${esc(g)}</button>`).join('')}</div>
    ${grupos.filter((g) => !F || g === F).map((g) => `<section class="ip-s"><h3>${esc(g)}</h3><div class="ip-id">${todas.map((x, i) => [x, i]).filter(([x]) => x.g === g).map(([x, i]) => `<article class="card"><div class="ip-h"><div class="ip-id-t"><span class="im-k k-${esc(x.kind)}">${esc(x.kind)}</span>${x.falta ? `<span class="ip-falta">${esc(x.falta)}</span>` : ''}</div>${ed('ideias', i, x.t)}</div><h4>${esc(x.t)}</h4><p>${esc(x.d)}</p>${x.hook ? `<blockquote>${esc(x.hook)}</blockquote>` : ''}<button class="btn small${juntas.has(x.id) ? ' ghost' : ''}" data-pideia="${esc(x.id)}">${juntas.has(x.id) ? 'Abrir' : 'Usar'}</button></article>`).join('')}</div></section>`).join('')}`;
}
function ganchosV(d, E) {
  const u = E.ganchos || {}, xs = (d.ganchos || []).map((x, i) => ({ ...x, i })); const grupos = [...new Set(xs.map((x) => x.g))];
  return `<p class="ip-lead">Curtos, verdadeiros e nunca por cima de uma cara. Já usaste ${xs.filter((x) => u[x.n]).length} de ${xs.length}.</p><div class="ip-ac">${mais('ganchos', 'Novo gancho')}</div>
    <div class="ip-gs">${grupos.map((g) => `<section class="card ip-g"><h3>${esc(g)}</h3><ul>${xs.filter((x) => x.g === g).map((x) => `<li class="${u[x.n] ? 'us' : ''}"><button class="ip-gt" data-pgancho="${esc(x.n)}"><b>${esc(x.t)}</b>${x.nota ? `<small>${esc(x.nota)}</small>` : ''}</button>${ed('ganchos', x.i, x.t)}<button class="ip-gu" data-pusado="${esc(x.n)}" aria-pressed="${!!u[x.n]}" aria-label="Marcar como usado: ${esc(x.t)}">${u[x.n] ? '✓' : ''}</button></li>`).join('')}</ul></section>`).join('')}</div>
    <p class="hint">Toca na frase para criar uma ideia com ela. O círculo marca as que já usaste.</p>`;
}
function rotinaV(d, E, today) {
  const R = d.rotina || {};
  return rotinaHtml(d, E, today, true) + `<div class="ip-duo"><section class="card ip-b">${cab('Quando publicas', ed('rotina.publicar', '', 'quando publicas'))}${lista(R.publicar || [])}</section>
    <section class="card ip-b">${cab('Como comentar', mais('rotina.comentar', 'Juntar'))}${pares('rotina.comentar', R.comentar, true)}</section></div>
    <section class="ip-s">${cab('Contas para comentar', mais('rotina.contas', 'Novo grupo'))}<div class="ip-duo tres">${(R.contas || []).map(([g, cs], i) => `<div class="card ip-b">${cab(g, ed('rotina.contas', i, g), 4)}<div class="ip-ct">${(cs || []).map((c) => `<a href="https://www.instagram.com/${encodeURIComponent(String(c).replace(/^@/, ''))}/" target="_blank" rel="noopener">@${esc(String(c).replace(/^@/, ''))}</a>`).join('')}</div></div>`).join('')}</div></section>`;
}
function guiaV(d) {
  const r = d.regras || {};
  return `<div class="ip-duo"><section class="card ip-b ip-sim">${cab('Sempre', ed('regras.sim', '', 'o que fazer sempre'))}${lista(r.sim || [])}</section><section class="card ip-b ip-nao">${cab('Nunca', ed('regras.nao', '', 'o que não fazer nunca'))}${lista(r.nao || [])}</section></div>
    <section class="ip-s">${cab('Guia visual', mais('visual', 'Juntar'))}<div class="ip-duo">${(d.visual || []).map(([t, xs], i) => `<div class="card ip-b">${cab(t, ed('visual', i, t), 4)}${lista(xs || [])}</div>`).join('')}</div></section>
    <section class="card ip-b">${cab('Vale a pena experimentar', mais('ferramentas', 'Juntar'))}${pares('ferramentas', d.ferramentas)}</section>`;
}
function docsV(d, aberto) {
  const xs = d.docs || [], a = aberto === '' ? null : xs[Number(aberto)];
  if (a) return `<div class="ip-ac"><button class="btn small ghost" data-pdoc="">‹ Todos os documentos</button><button class="btn small ghost" data-ped="docs|${Number(aberto)}">Mudar</button></div><article class="card ip-doc"><h2>${esc(a[0])}</h2>${markdown(a[2] || '')}${url(a[1]) ? `<p><a href="${url(a[1])}" target="_blank" rel="noopener">Abrir o original no Claude</a></p>` : ''}</article>`;
  return `<div class="ip-ac">${mais('docs', 'Novo documento')}</div><div class="ip-px">${xs.map((x, i) => ({ x, i })).filter(({ x }) => x[2] || url(x[1])).map(({ x, i }) => (x[2] ? `<button class="card" data-pdoc="${i}"><b>${esc(x[0])}</b><small>${Math.max(1, Math.round(x[2].split(/\s+/).length / 200))} min de leitura</small></button>` : `<a class="card" href="${url(x[1])}" target="_blank" rel="noopener"><b>${esc(x[0])}</b><small>Abre no Claude</small></a>`)).join('')}</div>`;
}

export function projetoHtml({ proj, estado, posts, ideas, seguidores, vista, filtro, doc = '', today, comSessao }) {
  if (!proj) return `<section class="card ip-vazio"><h2>O teu projeto Instagram</h2><p>${comSessao ? 'A trazer as ideias, os ganchos e o plano…' : 'As tuas ideias são privadas. Entra na Sincronização, em Definições, e elas aparecem aqui.'}</p></section>`;
  const d = proj.d, E = estado || {}, o = d.objetivo || {}; const seg = seguidores || o.de || 0; const pct = o.ate ? Math.max(2, Math.min(100, (seg / o.ate) * 100)) : 0;
  const V = { publicar: () => publicarHtml(d, E, posts, today), plano: () => planoV(d, E, posts, today), ideias: () => ideiasV(d, ideas, filtro), ganchos: () => ganchosV(d, E), rotina: () => rotinaV(d, E, today), guia: () => guiaV(d), efeitos: () => efeitosHtml(d, E), docs: () => docsV(d, doc) };
  const v = V[vista] ? vista : 'publicar';
  return `<div class="im ip"><section class="im-hero ip-hero"><div class="im-luz" aria-hidden="true"><i></i><i></i><i></i></div>
      <div class="im-hero-t"><h2>Até aos ${esc(o.ate)} seguidores</h2><p>${esc(o.nota)} Prazo: ${esc(o.prazo)}.</p><button class="im-btn ip-st" data-ped="objetivo|">Mudar o objetivo</button></div>
      <div class="im-meta"><span>Agora</span><strong>${esc(seg)}</strong><div class="im-mbar"><i style="--p:${pct.toFixed(1)}%"></i></div><p>Começaste em ${esc(o.de)}. Faltam ${Math.max(0, (o.ate || 0) - seg)}.</p></div></section>
    <div class="seg ip-tabs" role="tablist" aria-label="Partes do projeto">${VISTAS.map(([id, n]) => `<button role="tab" data-pvista="${id}" aria-selected="${v === id}">${n}</button>`).join('')}</div>
    <div class="ip-corpo">${V[v]()}</div></div>`;
}
