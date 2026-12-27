// Festivais: os festivais a que quero ir ou já fui, com contagem decrescente, cartaz com os meus concertos
// (horário por dia e aviso de sobreposições), mala, orçamento e memórias.
// Store 'festivais': 'f:<id>' {id,nome,local,inicio,fim,estado quero|bilhete|fui,cor,site,cartaz:[{id,artista,dia,hora,palco,quero}],
//   mala:[{t,ok}], custos:{bilhete,transporte,dormida,comida,outros}, rating, melhor, notas, created,
//   mbid (edição no MusicBrainz), poster (imagem), sync (último ts de atualização automática do cartaz)}
// O cartaz vem da internet (MusicBrainz + Event Art Archive + Wikipédia + fotos Deezer): ver fs-net.js.
import { re } from './reais.js';
import { topoVazio } from './vazio.js';
import { comAnular } from './anular.js';
import { db } from './db.js';
import { morph, vibra } from './toque.js';
import { icon } from './icones.js';
import { saveEvento } from './eventos.js';
import { edicoes, edicaoAtual, edicao, procura, carregaFotos } from './fs-net.js';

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
const CORES = ['#ff375f', '#7c5cff', '#00b3a4', '#0a84ff', '#ff2d92', '#e040fb'];
const ESTADOS = [['quero', 'Quero ir'], ['bilhete', 'Tenho bilhete'], ['fui', 'Já fui']];
const MALA = ['Bilhete / pulseira', 'Cartão de cidadão', 'Carregador portátil', 'Protetor solar', 'Óculos de sol', 'Chapéu ou boné', 'Garrafa de água reutilizável', 'Tampões para os ouvidos', 'Casaco leve para a noite', 'Capa de chuva', 'Toalhitas', 'Dinheiro e cartão', 'Sapatilhas confortáveis', 'Medicação', 'Tenda e saco-cama (se for campismo)'];
const CUSTOS = [['bilhete', 'Bilhete'], ['transporte', 'Transporte'], ['dormida', 'Dormida'], ['comida', 'Comida e bebida'], ['outros', 'Outros']];
const pesquisa = (q) => 'https://www.google.com/search?q=' + encodeURIComponent(q);

export function renderFestivais(main) {
  let disposed = false, lista = [], aberto = null;
  const st = { vista: 'proximos', dia: null, modo: sessionStorage.getItem('fp-fs-modo') || 'lista' };
  let curados = null; let resultados = null;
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
    return `${lista.length ? '<div class="page-head"><div><h1 class="title">Festivais</h1><div class="subtitle">Os concertos que não posso perder e as memórias dos que já vivi.</div></div><div class="wk-head-actions"><button class="btn" data-novo="1">Juntar festival</button></div></div>' : topoVazio('Festivais', 'Qual é o próximo?', 'Vês quantos dias faltam, escolhes os concertos, preparas a mala e contas o dinheiro.', '<button class="btn" data-novo="1">Juntar festival</button>')}
      ${lista.length ? `<div class="rn-kpis"><div class="card"><small>Próximos</small><b>${prox.length}</b></div><div class="card"><small>Com bilhete</small><b>${lista.filter((f) => f.estado === 'bilhete').length}</b></div><div class="card"><small>Já fui</small><b>${lista.filter((f) => f.estado === 'fui').length}</b></div><div class="card"><small>Previsto nos próximos</small><b>${eur(prox.reduce((a, f) => a + total(f), 0))}</b></div></div>` : ''}
      ${linha}
      ${prox.length ? `<h2 class="mu-h2">Próximos</h2><div class="fs-grid">${prox.map(cartao).join('')}</div>` : ''}
      ${passados.length ? `<h2 class="mu-h2">Memórias</h2><div class="fs-grid">${passados.map(cartao).join('')}</div>` : ''}
      <section class="fs-desc"><div class="fs-desc-h"><div><h2 class="mu-h2">Festivais em Portugal ${curados?.festivais?.[0] ? curados.festivais[0].ano : ''}</h2><p class="hint">Datas e nomes já anunciados${curados?.atualizado ? ', atualizados a ' + esc(dataCurta(curados.atualizado)) : ''}. Toca num cartaz para ver os artistas.</p></div>
        <form id="fs-procura" class="fs-inline" role="search"><input name="q" placeholder="Procurar outro festival" maxlength="60" aria-label="Procurar festival"><button class="btn ghost small">Procurar</button></form></div>
        ${resultados ? `<div class="fs-res-h"><b>Resultados para «${esc(resultados.q)}»</b><button class="linkish" data-limpar="1">Limpar</button></div><div class="cn-grid fs-posters">${resultados.erro ? `<p class="hint">${esc(resultados.erro)}</p>` : resultados.l === null ? '<p class="hint">A procurar…</p>' : resultados.l.length ? resultados.l.map((e, i) => posterCard({ nome: semAno(e.nome), ano: e.ano, local: '', inicio: e.inicio, fim: e.fim, artistas: [] }, 'res:' + i)).join('') : '<p class="hint">Não encontrei festivais com esse nome.</p>'}</div>` : ''}
        <div class="cn-grid fs-posters" id="fs-posters">${curados === null ? '<p class="hint">A carregar os festivais…</p>' : curados.festivais.filter((c) => c.fim >= hoje()).map((c, i) => posterCard(c, 'cur:' + curados.festivais.indexOf(c))).join('')}</div>
        ${curados?.porAnunciar?.length ? `<h3 class="fs-ver-h">Ainda sem datas</h3><div class="fs-anunciar">${curados.porAnunciar.map((x) => `<div><b>${esc(x.nome)}</b><small>${esc(x.local)} · ${esc(x.nota)}</small><a class="linkish" href="${pesquisa(x.nome + ' 2027')}" target="_blank" rel="noopener">Ver notícias</a></div>`).join('')}</div>` : ''}</section>`;
  }
  // ---------- descobrir: dados recolhidos (data/festivais.json) + pesquisa livre no MusicBrainz ----------
  const corDe = (t) => CORES[[...String(t)].reduce((a, c) => a + c.charCodeAt(0), 0) % CORES.length];
  const dataCurta = (k) => { const D = fromKey(k); return `${D.getDate()} ${MES3[D.getMonth()]}`; };
  const chaveCur = (c) => (c.nome + ' ' + c.ano).toLowerCase();
  // Cartaz gerado (sem imagens de edições antigas): ano, nome, cabeças de cartaz, datas e local.
  function posterGen(c) {
    const tops = (c.artistas || []).filter((a) => a.top).slice(0, 3);
    const outros = (c.artistas || []).filter((a) => !a.top).slice(0, 6);
    return `<span class="fs-pgen" aria-hidden="true"><i></i><small>${esc(c.ano || '')}</small><b>${esc(c.nome)}</b>${tops.length ? `<span class="fs-pgen-a">${tops.map((a) => `<strong>${esc(a.nome)}</strong>`).join('')}</span>` : ''}${outros.length ? `<span class="fs-pgen-o">${outros.map((a) => esc(a.nome)).join(' · ')}</span>` : ''}<em>${c.inicio ? esc(intervalo(c.inicio, c.fim)) : ''}${c.local ? `<br>${esc(c.local.split(',').pop().trim())}` : ''}</em></span>`;
  }
  function posterCard(c, ref) {
    const meu = lista.find((f) => (f.cur && f.cur === chaveCur(c)) || f.nome.toLowerCase() === (c.nome + ' ' + c.ano).toLowerCase());
    const n = (c.artistas || []).length;
    return `<article class="cn-card"><button class="cn-poster fs-poster" data-ver="${ref}" style="--c:${esc(c.cor || corDe(c.nome))}" aria-label="${esc(c.nome)}">${posterGen(c)}${meu ? '<span class="cn-tag">Nos meus</span>' : ''}</button>
      <b>${esc(c.nome)}</b><small>${c.inicio ? esc(intervalo(c.inicio, c.fim)) : ''}${n ? ` · ${n} ${n === 1 ? 'nome' : 'nomes'}` : ref.startsWith('cur') ? ' · nomes por anunciar' : ''}</small></article>`;
  }
  async function carregaCurados() {
    if (curados) return curados;
    try { const r = await fetch('data/festivais.json', { cache: 'no-cache' }); if (!r.ok) throw 0; curados = await r.json(); } catch { curados = { festivais: [], porAnunciar: [] }; }
    curados.festivais.sort((a, b) => a.inicio.localeCompare(b.inicio));
    return curados;
  }
  const semAno = (t) => String(t).replace(/\s*'?\b(19|20)?\d\d\b\s*$/, '').trim();
  const curDe = (f) => curados?.festivais.find((c) => (f.cur && f.cur === chaveCur(c)) || (semAno(f.nome).toLowerCase() === c.nome.toLowerCase() && (!f.inicio || Math.abs(fromKey(c.inicio) - fromKey(f.inicio)) < 30 * 864e5)) || (c.antes && semAno(f.nome).toLowerCase() === c.antes.toLowerCase() && (!f.inicio || f.inicio.startsWith(String(c.ano)))));
  const infoCur = (c) => ({ cur: chaveCur(c), mbid: '', nome: c.nome + ' ' + c.ano, inicio: c.inicio, fim: c.fim, local: c.local, site: c.site || '', nota: c.nota || '', fonte: c.fonte || '', artistas: (c.artistas || []).map((a, i) => ({ nome: a.nome, dia: a.dia || '', hora: '', peso: a.top ? 0 : 1, i })) });

  async function verEdicao(base) {
    // base: {nome, local, mbid?, img?}
    const d = document.createElement('dialog'); d.className = 'ig-dialog card fs-ver';
    d.innerHTML = '<div class="fs-ver-c"><p class="hint">A carregar o cartaz…</p></div><button class="icon-btn fs-ver-x" data-a="fechar" aria-label="Fechar">' + icon('fechar') + '</button>';
    document.body.appendChild(d); d.addEventListener('close', () => setTimeout(() => d.remove(), 300)); d.showModal();
    const nomeBase = semAno(base.nome);
    let eds = []; let mbid = base.mbid; let info = base.cur ? infoCur(base.cur) : null; const w = null;
    async function carrega() {
      const c = d.querySelector('.fs-ver-c');
      if (!base.cur) try {
        if (!eds.length) eds = await edicoes(nomeBase).catch(() => []);
        if (!mbid) { const h = hoje(); mbid = (eds.find((e) => String(e['life-span'].end || e['life-span'].begin) >= h) || eds[eds.length - 1])?.id; }
        if (!mbid) { c.innerHTML = `<h2>${esc(base.nome)}</h2><p>Este festival ainda não está na base de dados aberta de música (MusicBrainz), por isso não consigo trazer o cartaz automaticamente.</p><div class="fs-ver-a"><a class="btn" href="${pesquisa(base.nome + ' cartaz')}" target="_blank" rel="noopener">Procurar cartaz</a><button class="btn ghost" data-a="juntar">Juntar mesmo assim</button></div>`; return; }
        c.innerHTML = '<p class="hint">A carregar o cartaz…</p>';
        info = await edicao(mbid);
      } catch (e) { c.innerHTML = `<h2>${esc(base.nome)}</h2><p class="hint">${e.message === 'ocupado' ? 'O serviço está ocupado. Tenta daqui a um minuto.' : 'Sem ligação à internet.'}</p>`; return; }
      if (disposed || !d.open) return;
      const meu = lista.find((f) => (info.cur && f.cur === info.cur) || (info.mbid && f.mbid === info.mbid));
      const anoSel = String(info.inicio).slice(0, 4);
      const top = info.artistas.filter((a) => a.peso === 0); const resto = info.artistas.filter((a) => a.peso !== 0);
      const grandes = (top.length ? top : info.artistas).slice(0, 6); const outros = info.artistas.filter((a) => !grandes.includes(a));
      c.innerHTML = `<div class="fs-ver-top"><div class="cn-poster fs-poster fs-ver-p" style="--c:${esc(base.cur?.cor || corDe(nomeBase))}">${posterGen({ nome: nomeBase, ano: anoSel, inicio: info.inicio, fim: info.fim, local: info.local, artistas: info.artistas.map((a) => ({ nome: a.nome, top: a.peso === 0 })) })}</div>
        <div><h2>${esc(info.nome)}</h2><p class="fs-ver-d">${esc(intervalo(info.inicio, info.fim))}${info.local || base.local ? ' · ' + esc(info.local || base.local) : ''}${info.cancelado ? ' · <b>cancelado</b>' : ''}</p>
        ${eds.length > 1 ? `<div class="seg seg-mini fs-eds" role="tablist" aria-label="Edição">${eds.slice(-6).map((e) => `<button role="tab" data-ed="${esc(e.id)}" aria-selected="${e.id === info.mbid}">${String(e['life-span'].begin).slice(0, 4)}</button>`).join('')}</div>` : ''}
        ${info.nota ? `<p class="fs-ver-t">${esc(info.nota)}</p>` : ''}
        <div class="fs-ver-a">${meu ? '<button class="btn" data-a="abrir">Abrir nos meus</button>' : '<button class="btn" data-a="juntar">Juntar aos meus festivais</button>'}${info.site ? `<a class="btn ghost" href="${esc(info.site)}" target="_blank" rel="noopener">Site oficial</a>` : ''}<a class="btn ghost" href="${pesquisa(nomeBase + ' ' + anoSel + ' bilhetes')}" target="_blank" rel="noopener">Bilhetes</a></div></div></div>
        <h3 class="fs-ver-h">Cartaz${info.artistas.length ? ` · ${info.artistas.length} ${info.artistas.length === 1 ? 'artista' : 'artistas'}` : ''}</h3>
        ${info.artistas.length ? `<div class="fs-art-g">${grandes.map((a) => `<div class="fs-art grande"><i class="fs-av" data-artista="${esc(a.nome)}"><span>${esc(a.nome.slice(0, 1))}</span></i><b>${esc(a.nome)}</b>${a.dia ? `<small>${esc(SEM[fromKey(a.dia).getDay()] + ' ' + fromKey(a.dia).getDate())}</small>` : ''}</div>`).join('')}</div>
          ${outros.length ? `<div class="fs-art-g peq">${outros.slice(0, 60).map((a) => `<div class="fs-art"><i class="fs-av" data-artista="${esc(a.nome)}"><span>${esc(a.nome.slice(0, 1))}</span></i><b>${esc(a.nome)}</b></div>`).join('')}</div>${outros.length > 60 ? `<p class="hint">e mais ${outros.length - 60}.</p>` : ''}` : ''}`
        : `<p class="hint">${info.inicio >= hoje() ? 'O cartaz desta edição ainda não foi anunciado ou ainda não está na base de dados aberta.' : 'O cartaz desta edição não está na base de dados aberta.'}${eds.length > 1 ? ' Vê outra edição acima.' : ''}</p>`}
        <p class="fs-fonte">${info.fonte ? `Fonte: <a href="${esc(info.fonte)}" target="_blank" rel="noopener">${esc(new URL(info.fonte).hostname.replace(/^www\./, ''))}</a> · fotos: Deezer` : 'Fontes: MusicBrainz e Deezer.'}</p>`;
      void resto; carregaFotos(c);
    }
    d.addEventListener('click', async (e) => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.a === 'fechar') d.close();
      if (b.dataset.ed) { mbid = b.dataset.ed; carrega(); }
      if (b.dataset.a === 'abrir') { d.close(); abrir(lista.find((f) => (info.cur && f.cur === info.cur) || (info.mbid && f.mbid === info.mbid))); }
      if (b.dataset.a === 'juntar') {
        const nx = { id: uid(), nome: info ? info.nome : base.nome, local: info?.local || base.local || '', inicio: info?.inicio || '', fim: info?.fim || info?.inicio || '', estado: 'quero', site: info?.site || '', mbid: info?.mbid || '', cur: info?.cur || '', cor: base.cur?.cor || corDe(nomeBase), sync: Date.now(),
          cartaz: [], mala: MALA.map((t) => ({ t, ok: false })), custos: {}, created: new Date().toISOString() };
        if (info) junta(nx, info.artistas);
        await guarda(nx); vibra('feito'); d.close(); toast(info?.artistas.length ? `Juntei o festival com ${info.artistas.length} artistas.` : 'Juntei o festival.'); await load(); abrir(lista.find((f) => f.id === nx.id));
      }
    });
    d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
    carrega();
  }
  // Junta artistas novos ao cartaz (sem repetir nomes). Devolve quantos entraram.
  function junta(f, artistas) {
    const dias = diasDe(f); const tem = new Set((f.cartaz || []).map((c) => c.artista.toLowerCase())); let n = 0;
    for (const a of artistas) {
      if (tem.has(a.nome.toLowerCase())) { const c = f.cartaz.find((x) => x.artista.toLowerCase() === a.nome.toLowerCase()); if (c && a.peso === 0) c.top = true; continue; }
      f.cartaz.push({ id: uid(), artista: a.nome, dia: dias.includes(a.dia) ? a.dia : '', hora: a.hora || '', palco: '', quero: false, top: a.peso === 0 }); tem.add(a.nome.toLowerCase()); n++;
    }
    return n;
  }
  async function atualiza(f, silencioso) {
    try {
      await carregaCurados(); const c = curDe(f);
      if (c) {
        const info = infoCur(c); f.cur = info.cur;
        if (!f.inicio || f.inicio !== c.inicio) { f.inicio = c.inicio; f.fim = c.fim; }
        if (!f.local) f.local = c.local; if (!f.site && c.site) f.site = c.site;
        const n = junta(f, info.artistas); f.sync = Date.now(); await guarda(f); if (!disposed && aberto?.id === f.id) paint();
        if (n || !silencioso) toast(n ? `Cartaz atualizado: ${n} ${n === 1 ? 'artista novo' : 'artistas novos'}.` : 'O cartaz já está em dia.');
        return;
      }
      if (!f.mbid) {
        const ed = await edicaoAtual(semAno(f.nome)); if (!ed) { if (!silencioso) toast('Não encontrei este festival na base de dados aberta.'); return; }
        if (f.inicio && ed.inicio && Math.abs(fromKey(ed.inicio) - fromKey(f.inicio)) > 20 * 864e5) { if (!silencioso) toast(`Só encontrei a edição de ${ed.ano}. Vê em «Festivais em Portugal».`); return; }
        f.mbid = ed.mbid;
      }
      const info = await edicao(f.mbid);
      if (!f.inicio && info.inicio) { f.inicio = info.inicio; f.fim = info.fim; }
      if (!f.local && info.local) f.local = info.local;
      if (!f.site && info.site) f.site = info.site;
      const n = junta(f, info.artistas); f.sync = Date.now();
      await guarda(f); if (!disposed && aberto?.id === f.id) paint();
      if (n || !silencioso) toast(n ? `Cartaz atualizado: ${n} ${n === 1 ? 'artista novo' : 'artistas novos'}.` : 'O cartaz já está em dia.');
    } catch (e) { if (!silencioso) toast(e.message === 'ocupado' ? 'O serviço está ocupado. Tenta daqui a um minuto.' : 'Sem ligação à internet.'); }
  }
  function abrir(f) {
    aberto = f || null; st.dia = null; paint(); window.scrollTo(0, 0);
    if (f && f.estado !== 'fui' && (!f.inicio || diasAte(f.fim || f.inicio) >= 0) && Date.now() - (f.sync || 0) > 6 * 3600e3) { f.sync = Date.now(); atualiza(f, true); }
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
    return `<div class="fs-hero fs-foto" style="--c:${esc(f.cor || CORES[0])}">${re('concerto')}
        <button class="linkish fs-voltar" data-voltar="1">‹ Festivais</button>
        <div class="fs-hero-g"><div><span class="fs-est fs-${esc(f.estado)}">${ESTADOS.find(([v]) => v === f.estado)?.[1] || ''}</span><h1 class="title">${esc(f.nome)}</h1><p>${esc(intervalo(f.inicio, f.fim))}${f.local ? ' · ' + esc(f.local) : ''}</p>
          <div class="fs-hero-a"><button class="btn small" data-editar="1">Editar</button>${f.local ? `<a class="btn ghost small" href="https://www.google.com/maps/search/${encodeURIComponent(f.local)}" target="_blank" rel="noopener">Mapa</a>` : ''}${f.site ? `<a class="btn ghost small" href="${esc(f.site)}" target="_blank" rel="noopener">Site</a>` : `<a class="btn ghost small" href="${pesquisa(f.nome + ' cartaz')}" target="_blank" rel="noopener">Procurar cartaz</a>`}${f.estado !== 'fui' ? `<button class="btn ghost small" data-atualizar="1">${f.mbid ? 'Atualizar cartaz' : 'Cartaz da internet'}</button>` : ''}${f.inicio ? '<button class="btn ghost small" data-agenda="1">Pôr na agenda</button>' : ''}</div></div>
          ${n !== null && n > 0 ? `<div class="fs-big"><b>${n}</b><small>${n === 1 ? 'dia para o festival' : 'dias para o festival'}</small></div>` : f.estado === 'fui' || (n !== null && diasAte(f.fim || f.inicio) < 0) ? `<div class="fs-big"><div class="cn-stars" role="radiogroup" aria-label="Nota">${[1, 2, 3, 4, 5].map((k) => `<button type="button" role="radio" data-rate="${k}" aria-checked="${f.rating === k}">${k <= (f.rating || 0) ? '★' : '☆'}</button>`).join('')}</div><small>a minha nota</small></div>` : '<div class="fs-big"><b>Hoje</b><small>aproveita!</small></div>'}</div></div>
      <div class="fs-cols">
        <section class="card fs-cartaz"><div class="fs-sec-h"><h2 class="card-title">Cartaz</h2><span class="hint">${meus.length} na minha lista</span><div class="seg seg-mini" role="tablist" aria-label="Vista do cartaz"><button role="tab" data-modo="lista" aria-selected="${st.modo !== 'poster'}">Lista</button><button role="tab" data-modo="poster" aria-selected="${st.modo === 'poster'}">Cartaz</button></div></div>
          ${dias.length > 1 ? `<div class="seg seg-mini fs-dias" role="tablist">${dias.map((d) => { const D = fromKey(d); return `<button role="tab" data-dia="${d}" aria-selected="${d === diaSel}">${SEM[D.getDay()]} ${D.getDate()}</button>`; }).join('')}${porDia('').length ? `<button role="tab" data-dia="" aria-selected="${diaSel === ''}">Sem dia</button>` : ''}</div>` : ''}
          ${st.modo === 'poster' ? posterTipo(f, cartazDia, diaSel) : `<ul class="fs-artistas">${cartazDia.map((c) => `<li class="${c.quero ? 'quero' : ''}${c.quero && sobre(c) ? ' choca' : ''}"><button class="fs-star" data-quero="${esc(c.id)}" aria-pressed="${!!c.quero}" aria-label="${c.quero ? 'Tirar da minha lista' : 'Quero ver'}">${c.quero ? '★' : '☆'}</button><i class="fs-av" data-artista="${esc(c.artista)}"><span>${esc(c.artista.slice(0, 1))}</span></i><span><b>${esc(c.artista)}${c.top ? ' <em class="fs-top">cabeça de cartaz</em>' : ''}</b><small>${[c.hora, c.palco].filter(Boolean).map(esc).join(' · ')}${c.quero && sobre(c) ? ' · sobrepõe-se a outro concerto' : ''}</small></span><button class="icon-btn" data-delart="${esc(c.id)}" aria-label="Apagar">${icon('fechar')}</button></li>`).join('') || '<li class="hint">Ainda sem artistas neste dia.</li>'}</ul>`}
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
  function posterTipo(f, l, dia) {
    if (!l.length) return '<p class="hint">Ainda sem artistas neste dia.</p>';
    const ord = l.slice().sort((a, b) => (b.top ? 1 : 0) - (a.top ? 1 : 0) || (b.quero ? 1 : 0) - (a.quero ? 1 : 0));
    const nTop = Math.max(1, Math.min(3, ord.filter((c) => c.top).length || 2));
    const g = ord.slice(0, nTop), m = ord.slice(nTop, nTop + 8), p = ord.slice(nTop + 8);
    const nm = (c) => `<span class="${c.quero ? 'q' : ''}">${esc(c.artista)}</span>`;
    const D = dia ? fromKey(dia) : null;
    return `<div class="fs-tipo" style="--c:${esc(f.cor || CORES[0])}"><span class="fs-card-bg" aria-hidden="true"><i></i><i></i></span><small class="fs-tipo-n">${esc(f.nome)}</small>${D ? `<small class="fs-tipo-d">${SEM[D.getDay()]} · ${D.getDate()} ${MES3[D.getMonth()]}</small>` : ''}
      <div class="fs-tipo-g">${g.map(nm).join('')}</div>${m.length ? `<div class="fs-tipo-m">${m.map(nm).join('<i>·</i>')}</div>` : ''}${p.length ? `<div class="fs-tipo-p">${p.map(nm).join('<i>·</i>')}</div>` : ''}${f.local ? `<small class="fs-tipo-l">${esc(f.local)}</small>` : ''}</div><p class="hint">Os teus favoritos aparecem sublinhados.</p>`;
  }
  const min = (h) => { const [a, b] = String(h).split(':').map(Number); return (a < 8 ? a + 24 : a) * 60 + (b || 0); };

  function paint() {
    if (disposed) return;
    $('#fs-body').innerHTML = aberto ? vistaFestival(aberto) : vistaLista();
    carregaFotos(main);
    if (!aberto && curados === null) carregaCurados().then(() => { if (!disposed && !aberto) paint(); });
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
    d.addEventListener('click', async (e) => { const a = e.target.closest('[data-a]')?.dataset.a; if (a === 'cancel') d.close(); if (a === 'del' && confirm('Apagar este festival?')) { await comAnular('Festival apagado', () => db.del('festivais', 'f:' + f.id)); d.close(); aberto = null; load(); } });
    fm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const site = fm.site.value.trim();
      const nx = { cartaz: [], mala: MALA.map((t) => ({ t, ok: false })), custos: {}, created: new Date().toISOString(), ...f, id: f.id || uid(), nome: fm.nome.value.trim(), local: fm.local.value.trim(), inicio: fm.inicio.value, fim: fm.fim.value || fm.inicio.value, estado: fm.estado.value, cor: fm.cor.value || CORES[0], site: /^https?:\/\//i.test(site) ? site : '' };
      if (nx.estado === 'bilhete' && f.estado !== 'bilhete') vibra('feito');
      await guarda(nx); d.close(); toast('Guardado.'); await load(); abrir(lista.find((x) => x.id === nx.id) || nx);
    });
    fm.nome.focus();
  }

  const onClick = async (e) => {
    const b = e.target.closest('button'); if (!b || !main.contains(b)) return;
    if (b.dataset.novo) { editar(null); return; }
    if (b.dataset.ver) {
      const [t, i] = b.dataset.ver.split(':');
      if (t === 'cur') { const c = curados?.festivais[Number(i)]; if (c) verEdicao({ nome: c.nome, local: c.local, cur: c }); }
      else { const e = resultados?.l?.[Number(i)]; if (e) verEdicao({ nome: e.nome, local: '', mbid: e.mbid }); }
      return;
    }
    if (b.dataset.limpar) { resultados = null; paint(); return; }
    if (b.dataset.abrir) { morph(b, () => { abrir(lista.find((x) => x.id === b.dataset.abrir)); return main.querySelector('.fs-hero'); }, 'fp-foto'); return; }
    if (b.dataset.voltar) { aberto = null; paint(); return; }
    const f = aberto; if (!f) return;
    if (b.dataset.editar) { editar(f); return; }
    if (b.dataset.atualizar) { b.disabled = true; b.textContent = 'A procurar…'; await atualiza(f, false); if (b.isConnected) paint(); return; }
    if (b.dataset.modo) { st.modo = b.dataset.modo; sessionStorage.setItem('fp-fs-modo', st.modo); paint(); return; }
    if (b.dataset.dia !== undefined) { st.dia = b.dataset.dia; paint(); return; }
    if (b.dataset.quero) { const c = f.cartaz.find((x) => x.id === b.dataset.quero); c.quero = !c.quero; if (c.quero) vibra('leve'); await guarda(f); paint(); return; }
    if (b.dataset.delart) { f.cartaz = f.cartaz.filter((x) => x.id !== b.dataset.delart); await comAnular('Concerto apagado', () => guarda(f)); paint(); return; }
    if (b.dataset.delmala !== undefined) { f.mala.splice(Number(b.dataset.delmala), 1); await comAnular('Tirado da mala', () => guarda(f)); paint(); return; }
    if (b.dataset.rate) { const k = Number(b.dataset.rate); f.rating = f.rating === k ? 0 : k; await guarda(f); paint(); return; }
    if (b.dataset.agenda) {
      await saveEvento({ title: f.nome, date: f.inicio, allDay: true, start: '', end: '', remind: 1440, sound: true, repeat: f.fim && f.fim !== f.inicio ? 'daily' : 'none', until: f.fim && f.fim !== f.inicio ? f.fim : '', seguido: !!f.fim && f.fim !== f.inicio, skip: [], color: '#ff6b8b', notes: [f.local, 'Festival'].filter(Boolean).join(' · ') });
      vibra('feito'); toast('Está na agenda, com lembrete na véspera.');
    }
  };
  const onSubmit = async (e) => {
    if (e.target.id === 'fs-procura') {
      e.preventDefault(); const q = e.target.q.value.trim(); if (q.length < 2) return;
      resultados = { q, l: null }; paint();
      try { const l = await procura(q); if (resultados?.q === q) resultados.l = l; } catch (er) { if (resultados?.q === q) resultados.erro = er.message === 'ocupado' ? 'O serviço está ocupado. Tenta daqui a um minuto.' : 'Sem ligação à internet.'; }
      if (!disposed && !aberto) paint(); return;
    }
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
