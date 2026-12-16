// Festivais: os festivais a que quero ir ou já fui, com contagem decrescente, cartaz com os meus concertos
// (horário por dia e aviso de sobreposições), mala, orçamento e memórias.
// Store 'festivais': 'f:<id>' {id,nome,local,inicio,fim,estado quero|bilhete|fui,cor,site,cartaz:[{id,artista,dia,hora,palco,quero}],
//   mala:[{t,ok}], custos:{bilhete,transporte,dormida,comida,outros}, rating, melhor, notas, created}
import { db } from './db.js';
import { vibra } from './toque.js';
import { icon } from './icones.js';
import { saveEvento } from './eventos.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2));
const MES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const MES3 = MES.map((m) => m.slice(0, 3));
const SEM = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const dkey = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const fromKey = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const hoje = () => dkey(new Date());
const diasAte = (k) => Math.round((fromKey(k) - fromKey(hoje())) / 864e5);
const intervalo = (a, b) => { if (!a) return 'Datas por definir'; const A = fromKey(a), B = fromKey(b || a); if (a === (b || a)) return `${A.getDate()} ${MES3[A.getMonth()]} ${A.getFullYear()}`; return A.getMonth() === B.getMonth() ? `${A.getDate()} a ${B.getDate()} ${MES3[A.getMonth()]} ${A.getFullYear()}` : `${A.getDate()} ${MES3[A.getMonth()]} a ${B.getDate()} ${MES3[B.getMonth()]} ${B.getFullYear()}`; };
const diasDe = (f) => { const out = []; if (!f.inicio) return out; const d = fromKey(f.inicio); const fim = fromKey(f.fim || f.inicio); while (d <= fim && out.length < 15) { out.push(dkey(d)); d.setDate(d.getDate() + 1); } return out; };
const eur = (n) => (Number(n) || 0).toLocaleString('pt-PT', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
const CORES = ['#ff375f', '#7c5cff', '#00b3a4', '#0a84ff', '#ff9f0a', '#e040fb'];
const ESTADOS = [['quero', 'Quero ir'], ['bilhete', 'Tenho bilhete'], ['fui', 'Já fui']];
const MALA = ['Bilhete / pulseira', 'Cartão de cidadão', 'Carregador portátil', 'Protetor solar', 'Óculos de sol', 'Chapéu ou boné', 'Garrafa de água reutilizável', 'Tampões para os ouvidos', 'Casaco leve para a noite', 'Capa de chuva', 'Toalhitas', 'Dinheiro e cartão', 'Sapatilhas confortáveis', 'Medicação', 'Tenda e saco-cama (se for campismo)'];
const CUSTOS = [['bilhete', 'Bilhete'], ['transporte', 'Transporte'], ['dormida', 'Dormida'], ['comida', 'Comida e bebida'], ['outros', 'Outros']];
// Festivais habituais em Portugal (sem datas: confirma sempre no site oficial antes de comprar).
const HABITUAIS = [
  ['Primavera Sound Porto', 'Porto', 'junho'], ['NOS Alive', 'Oeiras', 'julho'], ['Super Bock Super Rock', 'Sesimbra', 'julho'], ['EDP Cool Jazz', 'Oeiras', 'julho'],
  ['MEO Marés Vivas', 'Vila Nova de Gaia', 'julho'], ['Festival Músicas do Mundo', 'Sines', 'julho'], ['MEO Sudoeste', 'Zambujeira do Mar', 'agosto'],
  ['Vodafone Paredes de Coura', 'Paredes de Coura', 'agosto'], ['O Sol da Caparica', 'Costa da Caparica', 'agosto'], ['MEO Kalorama', 'Lisboa', 'final do verão'], ['Festival F', 'Faro', 'setembro']
];
const pesquisa = (q) => 'https://www.google.com/search?q=' + encodeURIComponent(q);

export function renderFestivais(main) {
  let disposed = false, lista = [], aberto = null;
  const st = { vista: 'proximos', dia: null };
  main.innerHTML = `<div class="fs"><div id="fs-body"></div></div><div class="toast" id="fs-toast" role="status" aria-live="polite"></div>`;
  const $ = (s) => main.querySelector(s);
  const toast = (m) => { const t = $('#fs-toast'); if (!t) return; t.textContent = m; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 2600); };

  async function load() {
    lista = (await db.all('festivais').catch(() => [])).map(([, v]) => v).filter((v) => v && v.id).sort((a, b) => String(a.inicio || '9999').localeCompare(String(b.inicio || '9999')));
    if (aberto) aberto = lista.find((x) => x.id === aberto.id) || null;
    if (!disposed) paint();
  }
  const guarda = async (f) => { await db.set('festivais', 'f:' + f.id, f); };
  const total = (f) => CUSTOS.reduce((a, [k]) => a + (Number(f.custos?.[k]) || 0), 0);

  // ---------- lista ----------
  function contagem(f) {
    if (!f.inicio) return '<span class="fs-cd"><b>?</b><small>datas por definir</small></span>';
    const n = diasAte(f.inicio); const fim = diasAte(f.fim || f.inicio);
    if (n > 0) return `<span class="fs-cd"><b>${n}</b><small>${n === 1 ? 'dia' : 'dias'}</small></span>`;
    if (fim >= 0) return '<span class="fs-cd agora"><b>É hoje</b><small>a decorrer</small></span>';
    return `<span class="fs-cd passado"><b>${f.rating ? '★'.repeat(f.rating) : '✓'}</b><small>${f.estado === 'fui' ? 'fui' : 'passou'}</small></span>`;
  }
  function cartao(f) {
    const meus = (f.cartaz || []).filter((c) => c.quero).length; const mala = f.mala || []; const ok = mala.filter((m) => m.ok).length;
    return `<button class="fs-card" data-abrir="${esc(f.id)}" style="--c:${esc(f.cor || CORES[0])}"><span class="fs-card-bg" aria-hidden="true"><i></i><i></i></span>
      <span class="fs-card-top"><span class="fs-est fs-${esc(f.estado)}">${ESTADOS.find(([v]) => v === f.estado)?.[1] || ''}</span>${contagem(f)}</span>
      <span class="fs-card-t"><b>${esc(f.nome)}</b><small>${esc(intervalo(f.inicio, f.fim))}${f.local ? ' · ' + esc(f.local) : ''}</small></span>
      <span class="fs-card-k">${meus ? `<em>${meus} ${meus === 1 ? 'concerto' : 'concertos'}</em>` : ''}${mala.length && f.estado !== 'fui' ? `<em>mala ${ok}/${mala.length}</em>` : ''}${total(f) ? `<em>${eur(total(f))}</em>` : ''}</span></button>`;
  }
  function vistaLista() {
    const prox = lista.filter((f) => f.estado !== 'fui' && (!f.inicio || diasAte(f.fim || f.inicio) >= 0));
    const passados = lista.filter((f) => !prox.includes(f)).reverse();
    const ano = new Date().getFullYear();
    const ini0 = new Date(); ini0.setDate(1); ini0.setHours(0, 0, 0, 0); const DUR = 365 * 864e5;
    const pos = (k) => (fromKey(k) - ini0) / DUR;
    const doAno = lista.filter((f) => f.inicio && pos(f.fim || f.inicio) >= 0 && pos(f.inicio) < 1);
    const meses = Array.from({ length: 12 }, (_, i) => MES3[(ini0.getMonth() + i) % 12]);
    const linha = doAno.length ? `<section class="card fs-ano"><h2 class="card-title">Os próximos 12 meses</h2><div class="fs-meses">${meses.map((m) => `<span>${m}</span>`).join('')}</div><div class="fs-linha">${doAno.map((f) => { const a = Math.max(0, pos(f.inicio)); const b = Math.min(1, pos(f.fim || f.inicio) + 1 / 365); return `<button class="fs-pin" data-abrir="${esc(f.id)}" style="left:${(a * 100).toFixed(2)}%;width:max(10px, ${((b - a) * 100).toFixed(2)}%);--c:${esc(f.cor)}" title="${esc(f.nome)}"><span>${esc(f.nome)}</span></button>`; }).join('')}<i class="fs-hoje" style="left:${(pos(hoje()) * 100).toFixed(2)}%"></i></div></section>` : '';
    return `<div class="page-head"><div><h1 class="title">Festivais</h1><div class="subtitle">Os concertos que não posso perder e as memórias dos que já vivi.</div></div><div class="wk-head-actions"><button class="btn" data-novo="1">Juntar festival</button></div></div>
      ${lista.length ? `<div class="rn-kpis"><div class="card"><small>Próximos</small><b>${prox.length}</b></div><div class="card"><small>Com bilhete</small><b>${lista.filter((f) => f.estado === 'bilhete').length}</b></div><div class="card"><small>Já fui</small><b>${lista.filter((f) => f.estado === 'fui').length}</b></div><div class="card"><small>Previsto nos próximos</small><b>${eur(prox.reduce((a, f) => a + total(f), 0))}</b></div></div>` : ''}
      ${linha}
      ${prox.length ? `<h2 class="mu-h2">Próximos</h2><div class="fs-grid">${prox.map(cartao).join('')}</div>` : ''}
      ${passados.length ? `<h2 class="mu-h2">Memórias</h2><div class="fs-grid">${passados.map(cartao).join('')}</div>` : ''}
      ${!lista.length ? '<section class="card lv-empty"><h2>Ainda sem festivais</h2><p>Junta o próximo festival: vês quantos dias faltam, escolhes os concertos, preparas a mala e contas o dinheiro.</p></section>' : ''}
      <section class="card fs-hab"><h2 class="card-title">Festivais habituais em Portugal</h2><p class="hint">Mês habitual de cada um. Confirma datas e cartaz no site oficial antes de comprar bilhete.</p><div class="fs-hab-l">${HABITUAIS.map(([n, l, m], i) => `<div><span><b>${esc(n)}</b><small>${esc(l)} · ${esc(m)}</small></span><span><a class="btn ghost small" href="${pesquisa(n + ' ' + (ano + (new Date().getMonth() > 8 ? 1 : 0)) + ' cartaz datas')}" target="_blank" rel="noopener">Ver datas</a><button class="btn small" data-hab="${i}">Juntar</button></span></div>`).join('')}</div></section>`;
  }

  // ---------- um festival ----------
  function vistaFestival(f) {
    const dias = diasDe(f); const meus = (f.cartaz || []).filter((c) => c.quero);
    const sobre = (c) => meus.some((o) => o !== c && o.dia === c.dia && o.hora && c.hora && Math.abs(min(o.hora) - min(c.hora)) < 60);
    const n = f.inicio ? diasAte(f.inicio) : null;
    const porDia = (d) => (f.cartaz || []).filter((c) => (c.dia || '') === d).sort((a, b) => String(a.hora || '99').localeCompare(String(b.hora || '99')));
    const diaSel = st.dia && (dias.includes(st.dia) || st.dia === '') ? st.dia : (dias[0] || '');
    const cartazDia = porDia(diaSel);
    const mala = f.mala || []; const ok = mala.filter((m) => m.ok).length;
    return `<div class="fs-hero" style="--c:${esc(f.cor || CORES[0])}"><span class="fs-card-bg" aria-hidden="true"><i></i><i></i></span>
        <button class="linkish fs-voltar" data-voltar="1">‹ Festivais</button>
        <div class="fs-hero-g"><div><span class="fs-est fs-${esc(f.estado)}">${ESTADOS.find(([v]) => v === f.estado)?.[1] || ''}</span><h1 class="title">${esc(f.nome)}</h1><p>${esc(intervalo(f.inicio, f.fim))}${f.local ? ' · ' + esc(f.local) : ''}</p>
          <div class="fs-hero-a"><button class="btn small" data-editar="1">Editar</button>${f.local ? `<a class="btn ghost small" href="https://www.google.com/maps/search/${encodeURIComponent(f.local)}" target="_blank" rel="noopener">Mapa</a>` : ''}${f.site ? `<a class="btn ghost small" href="${esc(f.site)}" target="_blank" rel="noopener">Site</a>` : `<a class="btn ghost small" href="${pesquisa(f.nome + ' cartaz')}" target="_blank" rel="noopener">Procurar cartaz</a>`}${f.inicio ? '<button class="btn ghost small" data-agenda="1">Pôr na agenda</button>' : ''}</div></div>
          ${n !== null && n > 0 ? `<div class="fs-big"><b>${n}</b><small>${n === 1 ? 'dia para o festival' : 'dias para o festival'}</small></div>` : f.estado === 'fui' || (n !== null && diasAte(f.fim || f.inicio) < 0) ? `<div class="fs-big"><div class="cn-stars" role="radiogroup" aria-label="Nota">${[1, 2, 3, 4, 5].map((k) => `<button type="button" role="radio" data-rate="${k}" aria-checked="${f.rating === k}">${k <= (f.rating || 0) ? '★' : '☆'}</button>`).join('')}</div><small>a minha nota</small></div>` : '<div class="fs-big"><b>Hoje</b><small>aproveita!</small></div>'}</div></div>
      <div class="fs-cols">
        <section class="card fs-cartaz"><div class="fs-sec-h"><h2 class="card-title">Cartaz</h2><span class="hint">${meus.length} na minha lista</span></div>
          ${dias.length > 1 ? `<div class="seg seg-mini fs-dias" role="tablist">${dias.map((d) => { const D = fromKey(d); return `<button role="tab" data-dia="${d}" aria-selected="${d === diaSel}">${SEM[D.getDay()]} ${D.getDate()}</button>`; }).join('')}${porDia('').length ? `<button role="tab" data-dia="" aria-selected="${diaSel === ''}">Sem dia</button>` : ''}</div>` : ''}
          <ul class="fs-artistas">${cartazDia.map((c) => `<li class="${c.quero ? 'quero' : ''}${c.quero && sobre(c) ? ' choca' : ''}"><button class="fs-star" data-quero="${esc(c.id)}" aria-pressed="${!!c.quero}" aria-label="${c.quero ? 'Tirar da minha lista' : 'Quero ver'}">${c.quero ? '★' : '☆'}</button><span><b>${esc(c.artista)}</b><small>${[c.hora, c.palco].filter(Boolean).map(esc).join(' · ')}${c.quero && sobre(c) ? ' · sobrepõe-se a outro concerto' : ''}</small></span><button class="icon-btn" data-delart="${esc(c.id)}" aria-label="Apagar">${icon('fechar')}</button></li>`).join('') || '<li class="hint">Ainda sem artistas neste dia.</li>'}</ul>
          <form class="fs-addart" id="fs-addart"><input name="artista" placeholder="Artista ou banda" maxlength="80" required><input name="hora" type="time" aria-label="Hora"><input name="palco" placeholder="Palco" maxlength="40"><button class="btn small">Juntar</button></form>
          <p class="hint">Dica: cola vários nomes separados por vírgulas para juntar de uma vez.</p></section>
        <div class="fs-side">
          ${meus.length ? `<section class="card fs-meu"><h2 class="card-title">O meu horário</h2>${dias.concat(meus.some((c) => !c.dia) ? [''] : []).map((d) => { const l = meus.filter((c) => (c.dia || '') === d).sort((a, b) => String(a.hora || '99').localeCompare(String(b.hora || '99'))); if (!l.length) return ''; const D = d ? fromKey(d) : null; return `<div class="fs-meu-d"><h3>${D ? SEM[D.getDay()] + ', ' + D.getDate() + ' ' + MES3[D.getMonth()] : 'Sem dia'}</h3>${l.map((c) => `<div class="${sobre(c) ? 'choca' : ''}"><time>${esc(c.hora || '--:--')}</time><b>${esc(c.artista)}</b><small>${esc(c.palco || '')}</small></div>`).join('')}</div>`; }).join('')}</section>` : ''}
          ${f.estado !== 'fui' ? `<section class="card fs-mala"><div class="fs-sec-h"><h2 class="card-title">Mala</h2><span class="hint">${ok}/${mala.length}</span></div><div class="mu-bar"><i style="width:${mala.length ? Math.round(100 * ok / mala.length) : 0}%"></i></div>
            <ul>${mala.map((m, i) => `<li><label><input type="checkbox" data-mala="${i}"${m.ok ? ' checked' : ''}><span>${esc(m.t)}</span></label><button class="icon-btn" data-delmala="${i}" aria-label="Tirar">${icon('fechar')}</button></li>`).join('')}</ul>
            <form id="fs-addmala" class="fs-inline"><input name="t" placeholder="Juntar à mala" maxlength="60"><button class="btn ghost small">Juntar</button></form></section>` : ''}
          <section class="card fs-custos"><div class="fs-sec-h"><h2 class="card-title">Orçamento</h2><b>${eur(total(f))}</b></div>
            ${CUSTOS.map(([k, l]) => `<label class="fs-custo"><span>${l}</span><input type="number" min="0" step="1" inputmode="decimal" data-custo="${k}" value="${esc(f.custos?.[k] ?? '')}" placeholder="0"><em>€</em></label>`).join('')}
            ${total(f) ? `<div class="fs-barra">${CUSTOS.map(([k], i) => { const v = Number(f.custos?.[k]) || 0; return v ? `<i style="flex:${v};background:${CORES[i]}" title="${esc(CUSTOS[i][1])}: ${eur(v)}"></i>` : ''; }).join('')}</div>` : ''}</section>
          <section class="card fs-notas"><h2 class="card-title">${f.estado === 'fui' ? 'Memórias' : 'Notas'}</h2>${f.estado === 'fui' ? `<label>O melhor concerto<input id="fs-melhor" maxlength="80" value="${esc(f.melhor || '')}"></label>` : ''}<textarea id="fs-notas" rows="5" maxlength="4000" placeholder="${f.estado === 'fui' ? 'O que ficou na memória, com quem foste…' : 'Com quem vou, onde fico, horários do transporte…'}">${esc(f.notas || '')}</textarea></section>
        </div></div>`;
  }
  const min = (h) => { const [a, b] = String(h).split(':').map(Number); return (a < 8 ? a + 24 : a) * 60 + (b || 0); };

  function paint() {
    if (disposed) return;
    $('#fs-body').innerHTML = aberto ? vistaFestival(aberto) : vistaLista();
  }

  function editar(f) {
    const novo = !f; f = f || { nome: '', local: '', inicio: '', fim: '', estado: 'quero', cor: CORES[lista.length % CORES.length], site: '' };
    const d = document.createElement('dialog'); d.className = 'ig-dialog card lx-dialog cn-dlg';
    d.innerHTML = `<form method="dialog" class="lx-cf" autocomplete="off"><h2>${novo ? 'Juntar festival' : 'Editar festival'}</h2>
      <label>Nome<input name="nome" required maxlength="80" value="${esc(f.nome)}" placeholder="Ex.: NOS Alive"></label>
      <label>Local<input name="local" maxlength="80" value="${esc(f.local)}" placeholder="Cidade ou recinto"></label>
      <div class="row2"><label>Começa<input type="date" name="inicio" value="${esc(f.inicio)}"></label><label>Acaba<input type="date" name="fim" value="${esc(f.fim)}"></label></div>
      <div class="row2"><label>Estado<select name="estado">${ESTADOS.map(([v, l]) => `<option value="${v}"${f.estado === v ? ' selected' : ''}>${l}</option>`).join('')}</select></label><label>Site oficial<input name="site" type="url" maxlength="200" value="${esc(f.site)}" placeholder="https://"></label></div>
      <div><span class="lbl">Cor</span><div class="fs-cores">${CORES.map((c) => `<label><input type="radio" name="cor" value="${c}"${f.cor === c ? ' checked' : ''}><i style="background:${c}"></i></label>`).join('')}</div></div>
      <div class="ig-dlg-actions">${novo ? '' : '<button type="button" class="btn danger" data-a="del">Apagar</button>'}<span class="spacer"></span><button type="button" class="btn ghost" data-a="cancel">Cancelar</button><button class="btn">Guardar</button></div></form>`;
    document.body.appendChild(d); d.addEventListener('close', () => setTimeout(() => d.remove(), 300)); d.showModal();
    const fm = d.querySelector('form');
    fm.inicio.addEventListener('change', () => { if (!fm.fim.value || fm.fim.value < fm.inicio.value) fm.fim.value = fm.inicio.value; });
    d.addEventListener('click', async (e) => { const a = e.target.closest('[data-a]')?.dataset.a; if (a === 'cancel') d.close(); if (a === 'del' && confirm('Apagar este festival?')) { await db.del('festivais', 'f:' + f.id); d.close(); aberto = null; load(); } });
    fm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const site = fm.site.value.trim();
      const nx = { cartaz: [], mala: MALA.map((t) => ({ t, ok: false })), custos: {}, created: new Date().toISOString(), ...f, id: f.id || uid(), nome: fm.nome.value.trim(), local: fm.local.value.trim(), inicio: fm.inicio.value, fim: fm.fim.value || fm.inicio.value, estado: fm.estado.value, cor: fm.cor.value || CORES[0], site: /^https?:\/\//i.test(site) ? site : '' };
      if (nx.estado === 'bilhete' && f.estado !== 'bilhete') vibra('feito');
      await guarda(nx); d.close(); aberto = nx; st.dia = null; toast('Guardado.'); load();
    });
    fm.nome.focus();
  }

  const onClick = async (e) => {
    const b = e.target.closest('button'); if (!b || !main.contains(b)) return;
    if (b.dataset.novo) { editar(null); return; }
    if (b.dataset.hab !== undefined) { const [n, l] = HABITUAIS[Number(b.dataset.hab)]; editar(null); const fm = document.querySelector('dialog[open] form'); if (fm) { fm.nome.value = n; fm.local.value = l; fm.inicio.focus(); } return; }
    if (b.dataset.abrir) { aberto = lista.find((x) => x.id === b.dataset.abrir); st.dia = null; paint(); window.scrollTo(0, 0); return; }
    if (b.dataset.voltar) { aberto = null; paint(); return; }
    const f = aberto; if (!f) return;
    if (b.dataset.editar) { editar(f); return; }
    if (b.dataset.dia !== undefined) { st.dia = b.dataset.dia; paint(); return; }
    if (b.dataset.quero) { const c = f.cartaz.find((x) => x.id === b.dataset.quero); c.quero = !c.quero; if (c.quero) vibra('leve'); await guarda(f); paint(); return; }
    if (b.dataset.delart) { f.cartaz = f.cartaz.filter((x) => x.id !== b.dataset.delart); await guarda(f); paint(); return; }
    if (b.dataset.delmala !== undefined) { f.mala.splice(Number(b.dataset.delmala), 1); await guarda(f); paint(); return; }
    if (b.dataset.rate) { const k = Number(b.dataset.rate); f.rating = f.rating === k ? 0 : k; await guarda(f); paint(); return; }
    if (b.dataset.agenda) {
      await saveEvento({ title: f.nome, date: f.inicio, allDay: true, start: '', end: '', remind: 1440, sound: true, repeat: f.fim && f.fim !== f.inicio ? 'daily' : 'none', until: f.fim && f.fim !== f.inicio ? f.fim : '', skip: [], color: '#ff6b8b', notes: [f.local, 'Festival'].filter(Boolean).join(' · ') });
      vibra('feito'); toast('Está na agenda, com lembrete na véspera.');
    }
  };
  const onSubmit = async (e) => {
    const f = aberto; if (!f) return;
    if (e.target.id === 'fs-addart') {
      e.preventDefault(); const fm = e.target; const nomes = fm.artista.value.split(',').map((s) => s.trim()).filter(Boolean);
      const dias = diasDe(f); const dia = st.dia !== null && st.dia !== undefined && (st.dia === '' || dias.includes(st.dia)) ? st.dia : (dias[0] || '');
      for (const n of nomes) f.cartaz.push({ id: uid(), artista: n.slice(0, 80), dia, hora: nomes.length === 1 ? fm.hora.value : '', palco: fm.palco.value.trim(), quero: false });
      await guarda(f); st.dia = dia; paint(); $('#fs-addart [name=artista]')?.focus(); return;
    }
    if (e.target.id === 'fs-addmala') { e.preventDefault(); const t = e.target.t.value.trim(); if (!t) return; f.mala.push({ t, ok: false }); await guarda(f); paint(); $('#fs-addmala [name=t]')?.focus(); }
  };
  let tEd;
  const onChange = async (e) => {
    const f = aberto; if (!f) return;
    if (e.target.dataset.mala !== undefined) { f.mala[Number(e.target.dataset.mala)].ok = e.target.checked; if (e.target.checked) vibra('leve'); if (f.mala.every((m) => m.ok)) { vibra('feito'); toast('Mala pronta!'); } await guarda(f); paint(); }
  };
  const onInput = (e) => {
    const f = aberto; if (!f) return;
    if (e.target.dataset.custo) { f.custos = { ...(f.custos || {}), [e.target.dataset.custo]: e.target.value === '' ? '' : Math.max(0, Number(e.target.value)) }; const h = main.querySelector('.fs-custos .fs-sec-h b'); if (h) h.textContent = eur(total(f)); }
    if (e.target.id === 'fs-notas') f.notas = e.target.value;
    if (e.target.id === 'fs-melhor') f.melhor = e.target.value;
    clearTimeout(tEd); tEd = setTimeout(() => guarda(f), 500);
  };
  const onBlur = (e) => { if (e.target.dataset?.custo && aberto) setTimeout(() => { if (!disposed && aberto && !main.querySelector('.fs-custos input:focus')) paint(); }, 600); };
  main.addEventListener('click', onClick); main.addEventListener('submit', onSubmit); main.addEventListener('change', onChange); main.addEventListener('input', onInput); main.addEventListener('focusout', onBlur);
  load();
  return () => { disposed = true; main.removeEventListener('click', onClick); main.removeEventListener('submit', onSubmit); main.removeEventListener('change', onChange); main.removeEventListener('input', onInput); main.removeEventListener('focusout', onBlur); };
}
