// Revisão: a semana ou o mês numa só página, com o que correu bem, o que mudar e as tuas notas.
// As contas estão em rev-dados.js. O Diário e a Saúde ficam de fora: têm código próprio.
import { db } from './db.js';
import { icon } from './icones.js';
import { milhar } from './dia.js';
import { vibra } from './toque.js';
import { DESPESAS, eur } from './dinheiro.js';
import { carrega, calcula, conta, periodo, vizinho, sugerido, titulo, fromKey, addDays, humorTxt, pl, hm, MESES, DIAS } from './rev-dados.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const dec = (v) => (Math.round(v * 10) / 10).toLocaleString('pt-PT');
const DIA3 = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const catNome = (id) => (DESPESAS.find((c) => c[0] === id) || DESPESAS[DESPESAS.length - 1]);
const NOMES = { trabalho: 'Trabalho', dinheiro: 'Dinheiro', inicio: 'Início', livros: 'Livros', instagram: 'Instagram', filmes: 'Filmes e séries' };
const BOCA = ['M8 16.5q4-4 8 0', 'M8 16q4-2 8 0', 'M8 15.5h8', 'M8 14.5q4 3 8 0', 'M7.5 14q4.5 5.5 9 0z'];
const cara = (h) => (h == null ? '<span class="rv-cara vazia" aria-hidden="true"></span>' : `<svg class="rv-cara h${Math.round(h)}" viewBox="0 0 24 24" role="img" aria-label="Humor ${humorTxt(h)}"><circle cx="12" cy="12" r="10"/><path d="M8.7 9.5v.6 M15.3 9.5v.6 ${BOCA[Math.round(h)]}"/></svg>`);
const din = (v, d = false) => `<span class="rv-eur">${eur(v, d)}</span>`;

const VISTA = 'fp-rev-vista';
let guardado = null; // período aberto: sobrevive a um redesenho da sincronização, mas não ao dia seguinte

export function renderRevisao(main) {
  let D = null, R = null, p = null, notas = {}, vivo = true, timer = null, porGravar = null, fila = Promise.resolve();
  main.innerHTML = '<div class="rv" id="rv"><div class="page-head"><div><h1 class="title">Revisão</h1><div class="subtitle">O que fizeste, como te sentiste e o que queres mudar.</div></div><div class="wk-head-actions" id="rv-seg"></div></div><div id="rv-corpo"><div class="sec-loading" aria-busy="true"><span></span><span></span><span></span></div></div></div><div class="toast" id="rv-toast" role="status" aria-live="polite"></div>';
  const el = main.querySelector('#rv'), corpo = main.querySelector('#rv-corpo');
  const toast = (t) => { const x = main.querySelector('#rv-toast'); if (!x) return; x.textContent = t; x.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => x.classList.remove('on'), 2600); };
  const sub = (location.hash.split('/')[2] || '');
  const tipo0 = sub === 'mes' || sub === 'semana' ? sub : localStorage.getItem(VISTA) === 'mes' ? 'mes' : 'semana';

  // ---------- notas (guardam sozinhas) ----------
  // Junta sempre ao que está guardado: o cartão do Início e o outro aparelho escrevem no mesmo registo.
  function grava(chave, muda) {
    fila = fila.then(async () => { const v = { ...((await db.get('settings', chave)) || {}), ...muda }; await db.set('settings', chave, v); if (D) D.S.set(chave, v); if (p && p.chave === chave) notas = v; }).catch(() => toast('Não foi possível guardar.'));
    return fila;
  }
  function despeja() { clearTimeout(timer); if (!porGravar) return fila; const { chave, muda } = porGravar; porGravar = null; return grava(chave, muda); }
  function escreve(campo, valor) {
    porGravar = { chave: p.chave, muda: { ...(porGravar ? porGravar.muda : {}), [campo]: valor } };
    clearTimeout(timer); timer = setTimeout(despeja, 600);
  }

  // ---------- peças ----------
  function colunas() {
    const { A } = R, caras = A.humorN > 0; // só nos períodos em que o Check-in (já retirado) foi usado
    const cel = (o) => `<${o.ir ? `button type="button" data-ir="${o.ir}"` : 'div'} class="rv-col${o.hoje ? ' hoje' : ''}${o.fut ? ' fut' : ''}"><small>${o.a}</small><b>${o.b}</b>${!caras ? '' : o.fut ? '<span class="rv-cara vazia"></span>' : cara(o.humor)}
      <span class="rv-barra" title="${o.pct == null ? 'Sem hábitos' : `Hábitos: ${o.pct}%`}"><i style="--p:${o.pct || 0}%"></i></span>
      <em>${o.n ? `<span class="rv-n">${o.n}</span><span class="rv-pal"> ${o.n === 1 ? 'tarefa' : 'tarefas'}</span>` : ''}</em></${o.ir ? 'button' : 'div'}>`;
    if (p.tipo === 'semana') return Array.from({ length: 7 }, (_, i) => {
      const k = addDays(p.ini, i); const d = fromKey(k); const c = A.check.find((x) => x.k === k); const h = A.habitos.dias[k];
      return cel({ a: DIA3[d.getDay()], b: d.getDate(), hoje: k === D.hoje, fut: k > D.hoje, humor: c && c.humor != null ? Number(c.humor) : null, pct: h == null ? null : Math.round(h * 100), n: A.feitas.filter((t) => t.doneDate === k).length });
    }).join('');
    const out = []; let s = periodo('semana', p.ini);
    while (s.ini <= p.fim) {
      const a = s.ini < p.ini ? p.ini : s.ini, b = s.fim > p.fim ? p.fim : s.fim; const fut = a > D.hoje;
      const c = fut ? null : conta(D, a, b > D.hoje ? D.hoje : b);
      out.push(cel({ a: 'dias', b: a === b ? fromKey(a).getDate() : `${fromKey(a).getDate()}–${fromKey(b).getDate()}`, hoje: D.hoje >= a && D.hoje <= b, fut, humor: c && c.humor, pct: c && c.habitos.pct, n: c ? c.feitas.length : 0, ir: fut ? '' : s.ini }));
      s = vizinho(s, 1);
    }
    return out.join('');
  }
  function anel(v, legenda) {
    const C = 2 * Math.PI * 44;
    return `<div class="rv-anel"><svg viewBox="0 0 104 104" aria-hidden="true"><circle cx="52" cy="52" r="44"/><circle class="v" cx="52" cy="52" r="44" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - v / 100)}"/></svg><div><b>${v}%</b><small>${legenda}</small></div></div>`;
  }
  function hero() {
    const t = titulo(p); const pode = p.ini <= D.hoje && vizinho(p, 1).ini <= D.hoje; const atual = p.ini === periodo(p.tipo, D.hoje).ini;
    const unid = p.tipo === 'mes' ? 'mês' : 'semana';
    return `<section class="card rv-hero">
      <div class="rv-topo"><div class="rv-nav"><button class="icon-btn" type="button" data-n="-1" aria-label="${p.tipo === 'mes' ? 'Mês' : 'Semana'} anterior">‹</button><button class="icon-btn" type="button" data-n="1" ${pode ? '' : 'disabled'} aria-label="${p.tipo === 'mes' ? 'Mês' : 'Semana'} seguinte">›</button>${atual ? `<span class="rv-chip">${p.tipo === 'mes' ? 'Mês' : 'Semana'} a decorrer</span>` : `<button class="btn ghost small" type="button" data-atual>Ir para ${p.tipo === 'mes' ? 'este mês' : 'esta semana'}</button>`}</div></div>
      <div class="rv-hl"><div><span class="rv-kicker">${t.kicker}</span><h2>${t.nome}</h2><p>${R.resumo ? esc(R.resumo) : `Ainda não há registos ${p.tipo === 'mes' ? 'neste mês' : 'nesta semana'}.`}</p></div>${R.A.habitos.pct == null ? '' : anel(R.A.habitos.pct, 'dos hábitos')}</div>
      <div class="rv-cols n${p.tipo}" role="group" aria-label="${p.tipo === 'mes' ? 'As semanas do mês' : 'Os dias da semana'}">${colunas()}</div>
      <p class="rv-leg">${R.A.humorN ? 'Cara: humor do dia. ' : ''}Barra: hábitos cumpridos. Número em baixo: tarefas fechadas.${p.tipo === 'mes' ? ' Toca numa semana para a abrir.' : ''}</p>
    </section>`;
  }
  function lista(tipo, tit, l, vazio) {
    const txt = (x) => (typeof x.t === 'string' ? esc(x.t) : esc(x.t.txt(catNome(x.t.cat)[1])));
    return `<section class="card rv-lst ${tipo}"><h2>${icon(tipo === 'bem' ? 'brilho' : 'repetir')}${tit}</h2>${l.length ? `<ul>${l.map((x) => `<li><a href="#/${x.sec}"><span class="${x.dinheiro ? 'rv-eur' : ''}">${txt(x)}</span><small>${NOMES[x.sec]}</small></a></li>`).join('')}</ul>` : `<p>${vazio}</p>`}</section>`;
  }
  const difs = (a, b, f = (x) => x, bomSobe = true) => { if (!b || a === b) return ''; const d = a - b; return `<span class="rv-dif ${d > 0 === bomSobe ? 'bom' : 'mau'}">${d > 0 ? '+' : '−'}${f(Math.abs(d))}<span class="sr-only"> do que antes</span></span>`; };
  const bloco = (id, sec, tit, num, corpoB) => `<section class="card rv-b rv-b-${id}"><a class="rv-bt" href="#/${sec}"><h3>${tit}</h3><span aria-hidden="true">›</span></a><div class="rv-num">${num}</div>${corpoB}</section>`;
  const capas = (l) => `<ul class="rv-capas">${l.slice(0, 8).map((x) => `<li><span class="rv-capa"><i>${esc(x.n)}</i>${/^(https:|data:image|blob:)/.test(x.u || '') ? `<img src="${esc(x.u)}" alt="" loading="lazy" onerror="this.remove()">` : ''}</span><small>${esc(x.n)}</small></li>`).join('')}</ul>`;

  function blocos() {
    const { A, B } = R; const out = [], sem = [];
    const mete = (tem, sec, nome, html) => (tem ? out.push(html()) : sem.push([sec, nome]));
    mete(A.feitas.length || A.atrasadas.length || A.abertas.length || A.foco, 'trabalho', 'tarefas', () => bloco('tar', 'trabalho', 'Tarefas', `<b>${A.feitas.length}</b> ${A.feitas.length === 1 ? 'fechada' : 'fechadas'} ${difs(A.feitas.length, B.feitas.length)}`,
      `${A.feitas.length ? `<ul class="rv-tar">${A.feitas.slice(0, 5).map((t) => `<li>${esc(t.title)}</li>`).join('')}</ul>${A.feitas.length > 5 ? `<p class="rv-mais">e mais ${A.feitas.length - 5}</p>` : ''}` : ''}<p class="rv-pe">${[A.abertas.length ? `${A.abertas.length} por fechar` : '', A.atrasadas.length ? pl(A.atrasadas.length, 'prazo falhado', 'prazos falhados') : '', A.foco ? `${hm(A.foco)} de foco` : ''].filter(Boolean).join(' · ')}</p>`));
    mete(A.movs.length, 'dinheiro', 'dinheiro', () => { const mx = A.cats.length ? A.cats[0][1] : 1; return bloco('din', 'dinheiro', 'Dinheiro', `<b>${din(A.gasto)}</b> gastos <span class="rv-eur">${difs(Math.round(A.gasto), Math.round(B.gasto), (x) => eur(x, false), false)}</span>`,
      `<ul class="rv-cats">${A.cats.slice(0, 4).map(([c, v]) => { const k = catNome(c); return `<li style="--c:${k[3]};--p:${Math.max(4, v / mx * 100)}%"><span>${k[1]}</span>${din(v)}<i></i></li>`; }).join('')}</ul>${A.recebido ? `<p class="rv-pe">Recebeste ${din(A.recebido)}</p>` : ''}`); });
    mete(A.habitos.pct != null, 'inicio', 'hábitos', () => bloco('hab', 'inicio', 'Hábitos', `<b>${A.habitos.pct}%</b> cumpridos ${difs(A.habitos.pct, B.habitos.pct, (x) => x + ' pontos')}`,
      `<ul class="rv-habs">${A.habitos.itens.slice(0, 6).map((h) => `<li style="--p:${Math.round(h.ok / h.n * 100)}%"><span>${esc(h.nome)}</span><b>${h.ok}/${h.n}</b><i></i></li>`).join('')}</ul>`));
    mete(A.humorN, 'inicio', 'humor', () => bloco('hum', 'inicio', 'Humor', `${cara(A.humor)}<b>${humorTxt(A.humor)[0].toUpperCase() + humorTxt(A.humor).slice(1)}</b> em média`,
      `<div class="rv-hum" role="img" aria-label="Humor em ${pl(A.humorN, 'dia', 'dias')}">${[...A.check, ...Array.from({ length: Math.round((fromKey(p.fim) - fromKey(A.ate)) / 864e5) }, (_, i) => ({ k: addDays(A.ate, i + 1) }))].map((c) => `<i class="${c.humor == null ? 'v' : ''}" style="--h:${c.humor == null ? 6 : 20 + c.humor * 20}%" title="${fromKey(c.k).getDate()} de ${MESES[fromKey(c.k).getMonth()]}${c.humor == null ? '' : ': ' + humorTxt(c.humor)}"></i>`).join('')}</div>
      ${A.gratos.length ? `<div class="rv-grato"><h4>Agradeceste por</h4><ul>${A.gratos.slice(-3).reverse().map((g) => `<li>${esc(g.t)}</li>`).join('')}</ul></div>` : ''}`));
    mete(A.lidos.length || A.paginas, 'livros', 'livros', () => bloco('liv', 'livros', 'Livros', A.lidos.length ? `<b>${A.lidos.length}</b> ${A.lidos.length === 1 ? 'acabado' : 'acabados'}` : `<b>${A.paginas}</b> ${A.paginas === 1 ? 'página' : 'páginas'}`,
      `${capas((A.lidos.length ? A.lidos : A.aLer).map((b) => ({ n: b.title, u: b.cover })))}${A.lidos.length && A.paginas ? `<p class="rv-pe">${A.paginas} páginas registadas</p>` : ''}`));
    mete(A.filmes.length, 'filmes', 'filmes e séries', () => bloco('fil', 'filmes', 'Filmes e séries', `<b>${A.filmes.length}</b> ${A.filmes.length === 1 ? 'título visto' : 'títulos vistos'}`, capas(A.filmes.map((x) => ({ n: x.name, u: x.poster })))));
    const corpoTxt = [A.sonoN ? ['sono', dec(A.sono) + ' h', 'de sono por noite'] : null, A.agua ? ['agua', dec(A.agua / 4) + ' L', 'de água por dia'] : null, A.mov ? ['mov', hm(A.mov), 'de movimento'] : null, A.passos ? ['passos', milhar(A.passos), 'passos por dia'] : null].filter(Boolean);
    mete(corpoTxt.length, 'inicio', 'sono, água e movimento', () => bloco('cor', 'inicio', 'Corpo', '', `<dl class="rv-corpo-l">${corpoTxt.map(([, a, b]) => `<div><dt>${b}</dt><dd>${a}</dd></div>`).join('')}</dl>`));
    mete(A.posts.length || A.seguidoresDif, 'instagram', 'Instagram', () => bloco('ig', 'instagram', 'Instagram', `<b>${A.posts.length}</b> ${A.posts.length === 1 ? 'publicação' : 'publicações'} ${difs(A.posts.length, B.posts.length)}`,
      A.seguidores == null ? '' : `<p class="rv-pe">${A.seguidores.toLocaleString('pt-PT')} seguidores${A.seguidoresDif ? ` (${A.seguidoresDif > 0 ? '+' : '−'}${Math.abs(A.seguidoresDif)})` : ''}</p>`));
    // Filas sempre cheias, para tudo ficar nivelado: 7 cartões são 4 + 3, 5 são 3 + 2.
    const n = out.length, cima = n <= 4 ? n : Math.ceil(n / 2);
    const nivel = out.map((h, i) => h.replace('<section ', `<section style="--sp:${12 / (i < cima ? cima : n - cima)}" `));
    return `${n ? `<div class="rv-blocos">${nivel.join('')}</div>` : ''}${sem.length ? `<p class="rv-sem">Sem registos de ${sem.map(([s, n]) => `<a href="#/${s}">${n}</a>`).join(', ')}.</p>` : ''}`;
  }

  function escrita() {
    const mes = p.tipo === 'mes'; const ant = D.S.get(vizinho(p, -1).chave) || {}; const n = notas;
    const q = (k, t, ph) => `<label class="mt-q"><span>${t}</span><textarea rows="3" data-campo="${k}" maxlength="600" placeholder="${ph}">${esc(n[k] || '')}</textarea></label>`;
    let u = p; const hist = []; for (let i = 0; i < (mes ? 12 : 10); i++) { const v = D.S.get(u.chave) || {}; hist.unshift({ u, nota: v.nota }); u = vizinho(u, -1); }
    const temHist = hist.filter((h) => h.nota).length > 1;
    return `<section class="card rv-esc"><div class="rv-esc-h"><h2>As tuas palavras</h2><span>Guarda sozinho</span></div>
      ${ant.mudar ? `<blockquote><small>${mes ? 'No mês anterior' : 'Na semana anterior'} querias mudar:</small>${esc(ant.mudar)}</blockquote>` : ''}
      <div class="rv-qs">${q('certo', 'O que correu bem?', 'Uma vitória, mesmo pequena')}${q('travou', 'O que travou?', 'Sem culpa, só para perceber')}${q('repetir', 'O que quero repetir?', 'Algo que resultou e vale manter')}
      <div class="rv-mudar">${q('mudar', mes ? 'O que mudo no próximo mês?' : 'O que mudo na próxima semana?', 'Uma coisa só, fácil de cumprir')}<div id="rv-tarefa">${botaoTarefa()}</div></div></div>
      <div class="mt-q"><span id="rv-nl">A minha nota para ${mes ? 'este mês' : 'esta semana'}</span><div class="mt-nota" role="group" aria-labelledby="rv-nl">${Array.from({ length: 10 }, (_, i) => `<button type="button" aria-pressed="${n.nota === i + 1}" class="${n.nota === i + 1 ? 'on' : ''}" data-nota="${i + 1}">${i + 1}</button>`).join('')}</div></div>
      ${temHist ? `<div class="rv-hist"><span>As últimas notas</span><div>${hist.map((h) => { const t = titulo(h.u); return `<button type="button" data-ir="${h.u.ini}" class="${h.u.ini === p.ini ? 'on' : ''}" aria-label="${t.nome}: ${h.nota ? 'nota ' + h.nota : 'sem nota'}"><b>${h.nota || ''}</b><i style="--h:${h.nota ? h.nota * 10 : 3}%"></i><small>${mes ? MESES[fromKey(h.u.ini).getMonth()].slice(0, 3) : fromKey(h.u.ini).getDate() + '/' + (fromKey(h.u.ini).getMonth() + 1)}</small></button>`; }).join('')}</div></div>` : ''}
    </section>`;
  }
  const botaoTarefa = () => (notas.tarefa ? '<a class="rv-tfeita" href="#/trabalho">✓ Está nas tuas tarefas</a>' : '<button class="btn ghost small" type="button" data-tarefa>Criar tarefa com isto</button>');

  // ---------- desenho ----------
  function paint() {
    const mes = p.tipo === 'mes';
    el.classList.toggle('rv-hide', localStorage.getItem('fp-din-hide') === '1');
    main.querySelector('#rv-seg').innerHTML = `<div class="seg" role="group" aria-label="Período">${[['semana', 'Semana'], ['mes', 'Mês']].map(([t, n]) => `<button type="button" aria-pressed="${p.tipo === t}" aria-checked="${p.tipo === t}" role="radio" data-tipo="${t}">${n}</button>`).join('')}</div>`;
    const vazio = !R.resumo && !R.bem.length && !R.mudar.length;
    corpo.innerHTML = hero() + (vazio ? '' : `<div class="rv-duas">${lista('bem', 'O que correu bem', R.bem, 'Ainda não há registos que cheguem. Escreve abaixo o que sentiste.')}${lista('mudar', 'O que podes mudar', R.mudar, 'Nada a apontar pelos teus registos.')}</div>`) + blocos() + escrita();
    // «Comparado com…» só faz sentido quando há comparações à vista.
    if (corpo.querySelector('.rv-dif')) corpo.querySelector('.rv-blocos').insertAdjacentHTML('afterend', `<p class="rv-sem">As diferenças comparam com ${R.aDecorrer ? 'os mesmos dias ' + (mes ? 'do mês anterior' : 'da semana anterior') : (mes ? 'o mês anterior' : 'a semana anterior')}.</p>`);
  }
  async function vai(novo) {
    await despeja(); if (!vivo) return;
    p = novo; guardado = { p, dia: D.hoje }; R = calcula(D, p); notas = D.S.get(p.chave) || {};
    localStorage.setItem(VISTA, p.tipo);
    if (location.hash.startsWith('#/revisao')) history.replaceState(null, '', '#/revisao/' + p.tipo); // F5 abre na mesma vista
    paint();
  }

  // ---------- ações ----------
  async function onClick(e) {
    const b = e.target.closest('button'); if (!b || !D || !p) return; const d = b.dataset;
    if (d.tipo) { if (d.tipo !== p.tipo) { await vai(sugerido(d.tipo, D.hoje)); el.querySelector(`[data-tipo="${d.tipo}"]`)?.focus({ preventScroll: true }); } return; }
    if (d.n) { await vai(vizinho(p, Number(d.n))); const x = corpo.querySelector(`[data-n="${d.n}"]`); (x && !x.disabled ? x : corpo.querySelector('[data-n="-1"]'))?.focus({ preventScroll: true }); return; }
    if ('atual' in d) { await vai(periodo(p.tipo, D.hoje)); return; }
    if (d.ir) { const daHist = b.closest('.rv-hist'); await vai(periodo(daHist ? p.tipo : 'semana', d.ir)); window.scrollTo({ top: 0, behavior: 'instant' }); return; }
    if (d.nota) {
      const v = notas.nota === Number(d.nota) ? null : Number(d.nota); await despeja(); await grava(p.chave, { nota: v }); vibra('leve'); if (!vivo) return;
      corpo.querySelectorAll('[data-nota]').forEach((x) => { const on = Number(x.dataset.nota) === v; x.classList.toggle('on', on); x.setAttribute('aria-pressed', String(on)); });
      return;
    }
    if ('tarefa' in d) {
      const ta = corpo.querySelector('[data-campo="mudar"]'); const t = ta.value.trim().replace(/\s+/g, ' ');
      if (!t) { ta.focus(); toast('Escreve primeiro o que queres mudar.'); return; }
      b.disabled = true; await despeja();
      const prox = vizinho(p, 1).ini; const plan = prox > D.hoje ? prox : D.hoje; const id = crypto.randomUUID ? crypto.randomUUID() : String(Date.now()); const agora = new Date().toISOString();
      await db.set('trabalho', id, { id, created: agora, updated: agora, title: t.slice(0, 120), tag: 'revisão', priority: 'Média', status: 'todo', assigned: D.hoje, plan, due: null, notes: t.length > 120 ? t : '' });
      await grava(p.chave, { tarefa: id }); vibra('feito'); if (!vivo) return;
      corpo.querySelector('#rv-tarefa').innerHTML = botaoTarefa();
      const dt = fromKey(plan); toast(`Tarefa marcada para ${plan === D.hoje ? 'hoje' : DIAS[dt.getDay()] + ', dia ' + dt.getDate()}.`);
    }
  }
  const onInput = (e) => { const k = e.target.dataset.campo; if (k) escreve(k, e.target.value); };
  const onHide = () => { if (document.hidden) despeja(); };
  el.addEventListener('click', onClick); el.addEventListener('input', onInput);
  document.addEventListener('visibilitychange', onHide); window.addEventListener('pagehide', despeja);

  carrega().then((d) => {
    if (!vivo) return; D = d;
    // Tarefa entretanto apagada: volta a oferecer o botão.
    const ids = new Set(D.tarefas.map((t) => t.id)); D.S.forEach((v, k) => { if (/^revisao(-sem)?:/.test(k) && v && v.tarefa && !ids.has(v.tarefa)) D.S.set(k, { ...v, tarefa: null }); });
    return vai(guardado && guardado.dia === D.hoje && guardado.p.tipo === tipo0 ? guardado.p : sugerido(tipo0, D.hoje));
  }).catch(() => { if (vivo) corpo.innerHTML = '<section class="card placeholder"><h2>Não foi possível abrir a revisão</h2><p>Fecha e volta a abrir a app.</p></section>'; });

  return () => { vivo = false; despeja(); document.removeEventListener('visibilitychange', onHide); window.removeEventListener('pagehide', despeja); el.removeEventListener('click', onClick); el.removeEventListener('input', onInput); };
}
