// Heróis: o livro de memórias dos pais. Capítulos, entrevistas em vídeo com as falas ao minuto,
// perguntas para as conversas, ajuda na escrita e o livro pronto a imprimir. Dados em her-dados.js.
import { db } from './db.js';
import { comAnular, mostraAnular } from './anular.js';
import { estadoSom, somLocal, ouve, voltaSom, tentaOutraVez, aparelho, apagaDeVez, repoeEntrevista, DIAS } from './her-som.js';
import { vibra } from './toque.js';
import { icon } from './icones.js';
import {
  esc, uid, dataTxt, hoje, relogio, lerTempo, palavras, ESTADOS, PAIS_BASE, nomeDe, TEMAS, nomeTema, perguntasDe, mudaPergunta, tiraPergunta,
  guarda, guardaJa, guardaTudo, porGuardar, aoGuardar, apaga, lerTudo, citacoes, lerLink, linkNoMinuto, reduzFoto
} from './her-dados.js';

// Fica em memória para a secção voltar ao mesmo sítio quando é redesenhada.
const st = { tab: 'livro', cap: null, ent: null, tema: 'raizes' };
const aTirar = new Set(); // vídeos tirados há instantes: ainda dá para anular
const PC_FICHEIRO = 'showOpenFilePicker' in window && !/Android|Mobile/i.test(navigator.userAgent);
const mudaUm = (n, um, varios) => n.toLocaleString('pt-PT') + ' ' + (n === 1 ? um : varios);
const tamanho = (b) => (b > 1e9 ? (b / 1e9).toFixed(1).replace('.', ',') + ' GB' : Math.max(1, Math.round(b / 1e6)) + ' MB');

export function renderHerois(main) {
  let disposed = false, D = null, urls = [], transc = null, ytTempo = 0;
  main.innerHTML = `<div class="he"><div id="he-body"></div></div><div class="toast" id="he-toast" role="status" aria-live="polite"></div>`;
  const $ = (s) => main.querySelector(s);
  const $$ = (s) => [...main.querySelectorAll(s)];
  const toast = (m) => { const t = $('#he-toast'); if (!t) return; t.textContent = m; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 2800); };
  const urlDe = (b) => { const u = URL.createObjectURL(b); urls.push(u); return u; };
  const cap = () => D.caps.find((c) => c.id === st.cap);
  const ent = () => D.ents.find((e) => e.id === st.ent);
  const gCap = (c, ms) => { c.updated = new Date().toISOString(); guarda('cap:' + c.id, c, ms); };
  const gEnt = (e, ms) => guarda('ent:' + e.id, e, ms);
  const pais = () => (D.livro.pais && D.livro.pais.length ? D.livro.pais : PAIS_BASE);

  async function load() {
    const d = await lerTudo().catch(() => null);
    if (disposed) return;
    if (!d) { $('#he-body').innerHTML = '<section class="card placeholder"><h2>Não foi possível abrir o livro</h2><p>Fecha os outros separadores da app e tenta outra vez.</p></section>'; return; }
    D = d; paint();
  }

  // ---------- cabeçalho e separadores ----------
  const cabeca = () => `<div class="page-head"><div><h1 class="title">Heróis</h1><div class="subtitle">O livro de memórias dos meus pais.</div></div>
    <div class="wk-head-actions"><div class="seg" role="tablist" aria-label="Vista">${[['livro', 'Livro'], ['entrevistas', 'Entrevistas'], ['perguntas', 'Perguntas']].map(([v, l]) => `<button role="tab" data-tab="${v}" aria-selected="${st.tab === v}">${l}</button>`).join('')}</div></div></div>`;

  function paint() {
    if (disposed || !D) return;
    paraTranscricao();
    urls.forEach((u) => URL.revokeObjectURL(u)); urls = [];
    if (st.cap && !cap()) st.cap = null;
    if (st.ent && !ent()) st.ent = null;
    const b = $('#he-body');
    if (st.tab === 'livro' && st.cap) { b.innerHTML = vCap(cap()); revisao(false); }
    else if (st.tab === 'entrevistas' && st.ent) { b.innerHTML = vEnt(ent()); pintaCopia(); abreVideo(); }
    else b.innerHTML = cabeca() + `<div class="he-vista">${st.tab === 'livro' ? vLivro() : st.tab === 'entrevistas' ? vEnts() : vPerg()}</div>`;
    const f = $('.he-temas'), a = f?.querySelector('[aria-selected="true"]'); if (a) f.scrollLeft = a.offsetLeft - f.offsetLeft - (f.clientWidth - a.offsetWidth) / 2;
  }
  // Depois de anular: lê tudo outra vez. Com um vídeo a tocar, só se refaz a lista de falas.
  async function volta() {
    if (disposed) return; const toca = video() && !video().paused; if (!toca) { await load(); return; }
    const d = await lerTudo().catch(() => null); if (!d || disposed) return; D = d; if (ent()) { refazFalas(); pintaCopia(); }
  }
  function refazFalas() { const n = document.createElement('div'); n.innerHTML = vEnt(ent()); $('.he-trans')?.replaceWith(n.querySelector('.he-trans')); }
  async function mudaEnt(id, muda) {
    await guardaTudo(); const x = await db.get('herois', 'ent:' + id); if (!x) return 'Esta entrevista já não existe.';
    muda(x); await db.set('herois', 'ent:' + id, x); await volta(); if (disposed) window.dispatchEvent(new CustomEvent('fp-sync', { detail: { stores: ['herois'] } }));
  }
  const vai = (muda) => { Object.assign(st, muda); paint(); window.scrollTo(0, 0); };

  // ---------- livro ----------
  function vLivro() {
    const L = D.livro, tot = D.caps.reduce((s, c) => s + palavras(c.texto), 0), prontos = D.caps.filter((c) => c.estado === 'pronto').length;
    const falas = D.ents.reduce((s, e) => s + (e.segs || []).filter((x) => x.cap).length, 0);
    const nomes = pais().map((p) => p.nome).filter(Boolean).join(' e ');
    return `<section class="card he-topo">
      <button type="button" class="he-capa${L.capa ? ' com-foto' : ''}" data-a="capa" aria-label="Editar a capa">${L.capa ? `<img src="${urlDe(L.capa)}" alt="">` : ''}<span class="he-capa-t"><b>${esc(L.titulo)}</b><small>${esc(L.subtitulo || nomes || 'A história dos meus pais')}</small></span>${L.autor ? `<em>${esc(L.autor)}</em>` : ''}</button>
      <div class="he-resumo"><h2>${esc(nomes || 'A história começa aqui')}</h2>
        <p>${D.caps.length ? 'Cada fala que guardas numa entrevista pode entrar num capítulo.' : 'Começa por uma conversa filmada ou por um primeiro capítulo. O resto cresce daí.'}</p>
        <dl class="he-nums"><div><dt>${prontos}/${D.caps.length}</dt><dd>capítulos prontos</dd></div><div><dt>${tot.toLocaleString('pt-PT')}</dt><dd>${tot === 1 ? 'palavra' : 'palavras'}</dd></div><div><dt>${D.ents.length}</dt><dd>${D.ents.length === 1 ? 'entrevista' : 'entrevistas'}</dd></div><div><dt>${falas}</dt><dd>${falas === 1 ? 'fala no livro' : 'falas no livro'}</dd></div></dl>
        <div class="he-botoes"><button type="button" class="btn" data-a="ler">Ler o livro</button><button type="button" class="btn ghost" data-a="capa">Editar a capa</button></div></div>
    </section>
    <div class="he-sec"><h2>Capítulos</h2><button type="button" class="btn small" data-a="novocap">Novo capítulo</button></div>
    ${D.caps.length ? `<ol class="card he-caps">${D.caps.map((c, i) => {
      const n = palavras(c.texto), q = citacoes(D.ents, c.id).length;
      return `<li><span class="he-n">${i + 1}</span><button type="button" class="he-cap-b" data-cap="${c.id}"><b>${esc(c.titulo || 'Sem título')}</b><small>${[n ? mudaUm(n, 'palavra', 'palavras') : 'Por escrever', q ? mudaUm(q, 'fala', 'falas') : ''].filter(Boolean).join(' · ')}</small></button>
        <span class="he-est e-${c.estado}">${ESTADOS.find((e) => e[0] === c.estado)?.[1] || 'Ideia'}</span>
        <span class="he-mv"><button type="button" data-mv="-1" data-id="${c.id}" aria-label="Subir «${esc(c.titulo)}»" ${i ? '' : 'disabled'}>↑</button><button type="button" data-mv="1" data-id="${c.id}" aria-label="Descer «${esc(c.titulo)}»" ${i < D.caps.length - 1 ? '' : 'disabled'}>↓</button></span></li>`;
    }).join('')}</ol>` : `<section class="card he-vazio"><h3>Ainda não há capítulos</h3><p>A app pode criar ${TEMAS.length} capítulos, das raízes ao que fica. Depois mudas os nomes, a ordem e o que não fizer sentido.</p><button type="button" class="btn" data-a="estrutura">Criar os ${TEMAS.length} capítulos</button></section>`}`;
  }
  async function novoCap(titulo, tema = '') {
    const c = { id: uid(), n: Math.max(0, ...D.caps.map((x) => x.n)) + 1, titulo, tema, estado: 'ideia', texto: '', notas: '', updated: new Date().toISOString() };
    D.caps.push(c); await guardaJa('cap:' + c.id, c); return c;
  }

  // ---------- capítulo ----------
  function vCap(c) {
    const i = D.caps.indexOf(c), q = citacoes(D.ents, c.id), fs = D.fotos.filter((f) => f.cap === c.id);
    return `<div class="he-barra"><button type="button" class="btn ghost small" data-a="volta">‹ Capítulos</button><span class="saved" id="he-saved" role="status"></span><span class="spacer"></span>
        <label class="he-sel"><span class="sr-only">Estado do capítulo</span><select id="he-estado">${ESTADOS.map(([v, l]) => `<option value="${v}"${c.estado === v ? ' selected' : ''}>${l}</option>`).join('')}</select></label></div>
      <div class="he-cap">
        <article class="he-papel"><span class="he-papel-n">Capítulo ${i + 1}</span>
          <input id="he-titulo" class="he-titulo" maxlength="120" value="${esc(c.titulo)}" placeholder="Título do capítulo" aria-label="Título do capítulo">
          <textarea id="he-texto" class="he-texto" lang="pt-PT" spellcheck="true" aria-label="Texto do capítulo" placeholder="Escreve como se estivesses a contar a um amigo…">${esc(c.texto)}</textarea>
          <footer><span id="he-conta">${mudaUm(palavras(c.texto), 'palavra', 'palavras')}</span></footer></article>
        <aside class="he-lado">
          <section class="card he-bloco"><h3>Ajuda na escrita</h3>
            <div class="he-ajudas"><button type="button" class="btn ghost small" data-a="rev">Revisão no aparelho</button><button type="button" class="btn ghost small" data-ia="rascunho">Escrever um rascunho</button><button type="button" class="btn ghost small" data-ia="rever">Rever o texto</button><button type="button" class="btn ghost small" data-ia="perguntas">Sugerir perguntas</button></div>
            <p class="hint">A revisão no aparelho não envia nada. As outras usam uma inteligência na internet e mostram-te primeiro o que vai sair.</p>
            ${c.antes != null ? '<button type="button" class="btn ghost small" data-a="anula">Voltar ao texto anterior</button>' : ''}
            <div id="he-rev"></div></section>
          <section class="card he-bloco"><h3>Falas das entrevistas</h3>${q.length ? `<ul class="he-falas">${q.map((s) => `<li><blockquote>«${esc(s.txt)}»</blockquote><span>${esc(nomeDe(D.livro, s.quem) || 'Entrevista')}${s.t != null ? ` · <button type="button" class="he-min" data-verent="${s.ent.id}" data-t="${s.t}">${relogio(s.t)}</button>` : ''}</span><button type="button" class="btn ghost small" data-poe="${s.id}">Pôr no texto</button></li>`).join('')}</ul>` : '<p class="hint">Abre uma entrevista e escolhe este capítulo ao lado de uma fala. Ela aparece aqui.</p>'}</section>
          <section class="card he-bloco"><h3>Notas</h3><textarea id="he-notas" rows="4" maxlength="8000" aria-label="Notas do capítulo" placeholder="Datas, sítios, pessoas, o que falta perguntar…">${esc(c.notas)}</textarea></section>
          <section class="card he-bloco"><h3>Fotografias</h3>${fs.length ? `<ul class="he-fotos">${fs.map((f) => `<li><img src="${urlDe(f.img)}" alt=""><input data-leg="${f.id}" maxlength="160" value="${esc(f.leg)}" placeholder="Legenda" aria-label="Legenda da fotografia"><button type="button" class="he-x" data-delfoto="${f.id}" aria-label="Apagar a fotografia">${icon('fechar')}</button></li>`).join('')}</ul>` : ''}<label class="btn ghost small he-ficheiro">Juntar fotografias<input type="file" id="he-foto" accept="image/*" multiple hidden></label></section>
          <button type="button" class="btn danger small" data-a="delcap">Apagar o capítulo</button>
        </aside></div>`;
  }
  // Põe texto no cursor (ou no fim), em parágrafo próprio.
  function poeTexto(txt) {
    const c = cap(), ta = $('#he-texto'); if (!c || !ta) return;
    const p = ta.dataset.tocado ? ta.selectionEnd : ta.value.length;
    const antes = ta.value.slice(0, p).replace(/\s+$/, ''), depois = ta.value.slice(p).replace(/^\s+/, '');
    ta.value = (antes ? antes + '\n\n' : '') + txt + (depois ? '\n\n' + depois : '\n\n');
    const fim = (antes ? antes.length + 2 : 0) + txt.length + 2;
    ta.focus(); ta.setSelectionRange(fim, fim); ta.dataset.tocado = '1';
    c.texto = ta.value; gCap(c); conta();
  }
  const conta = () => { const e = $('#he-conta'); if (e) e.textContent = mudaUm(palavras(cap().texto), 'palavra', 'palavras'); };
  async function revisao(mostra) {
    const box = $('#he-rev'); if (!box || !mostra) return;
    const { revisaoLocal } = await import('./her-escrita.js');
    const r = revisaoLocal(cap().texto || '');
    box.innerHTML = r.length ? `<ul class="he-rev">${r.slice(0, 40).map((x) => `<li><button type="button" data-acha="${esc(x.onde)}"><b>${x.tipo}</b><q>${esc(x.onde.length > 90 ? x.onde.slice(0, 90) + '…' : x.onde)}</q><small>${esc(x.nota)}</small></button></li>`).join('')}</ul>` : `<p class="hint">${cap().texto.trim() ? 'Nada a apontar.' : 'Ainda não há texto para rever.'}</p>`;
  }
  async function ajudaIA(pedido) {
    const c = cap(), ta = $('#he-texto'); const { abreAjuda } = await import('./her-escrita.js');
    if (disposed) return;
    const falas = citacoes(D.ents, c.id).map((s) => `${nomeDe(D.livro, s.quem) || 'Entrevista'}: «${s.txt}»`).join('\n');
    const base = [`Capítulo: ${c.titulo}`, c.notas && 'Notas:\n' + c.notas, falas && 'Citações:\n' + falas, c.texto.trim() && 'Texto já escrito:\n' + c.texto].filter(Boolean).join('\n\n');
    const a = ta.selectionStart, b = ta.selectionEnd, parte = pedido === 'rever' && b > a;
    if (pedido === 'rever' && !c.texto.trim()) { toast('Ainda não há texto para rever.'); return; }
    if (pedido === 'rascunho' && !falas && !c.notas.trim() && !c.texto.trim()) { toast('Junta primeiro notas ou falas a este capítulo.'); return; }
    const troca = (t) => { c.antes = c.texto; c.texto = parte ? c.texto.slice(0, a) + t + c.texto.slice(b) : t; if (c.estado === 'ideia') c.estado = 'rascunho'; gCap(c, 0); paint(); toast('Texto trocado. Podes voltar ao anterior.'); };
    const junta = (t) => { c.antes = c.texto; c.texto = (c.texto.trim() ? c.texto.trimEnd() + '\n\n' : '') + t + '\n'; if (c.estado === 'ideia') c.estado = 'rascunho'; gCap(c, 0); paint(); toast('Juntei ao fim do capítulo.'); };
    abreAjuda({
      pedido, livro: { ...D.livro, pais: pais() }, material: pedido === 'rever' ? (parte ? c.texto.slice(a, b) : c.texto) : base,
      usos: pedido === 'rever' ? [[parte ? 'Trocar a parte escolhida' : 'Trocar o texto', troca]] : pedido === 'rascunho' ? [['Juntar ao fim', junta]]
        : [['Guardar nas perguntas', (t) => { const tema = c.tema || 'raizes'; juntaPerguntas(tema, t.split('\n')); toast(`Guardadas em «${nomeT(tema)}».`); }]]
    });
  }
  async function juntaFotos(files) {
    const c = cap(); let mal = 0;
    for (const f of files) {
      try { const x = { id: uid(), cap: c.id, img: await reduzFoto(f), leg: '', created: new Date().toISOString() }; await guardaJa('foto:' + x.id, x); D.fotos.push(x); } catch (e) { mal++; }
    }
    if (disposed) return;
    paint(); toast(mal ? 'Não consegui abrir ' + mudaUm(mal, 'fotografia.', 'fotografias.') : 'Guardado.');
  }

  // ---------- entrevistas ----------
  function vEnts() {
    return `<div class="he-sec"><h2>Entrevistas</h2><button type="button" class="btn small" data-a="novaent">Nova entrevista</button></div>
      ${avisoCopias()}${D.ents.length ? `<ul class="he-ents">${D.ents.map((e) => { const l = lerLink(e.link), f = (e.segs || []).length; return `<li><button type="button" class="card he-ent" data-ent="${e.id}"><span class="he-ent-i">${icon('play')}</span><b>${esc(e.titulo || 'Entrevista')}</b><small>${[nomeDe(D.livro, e.quem), dataTxt(e.data)].filter(Boolean).map(esc).join(' · ')}</small><span>${[e.dur ? relogio(e.dur) : '', f ? mudaUm(f, 'fala', 'falas') : 'Sem falas', e.ficheiro ? 'vídeo' : l ? 'ligação' : D.sons.has(e.id) ? 'só o som' : 'sem vídeo'].filter(Boolean).join(' · ')}</span>${semCopia(e) ? '<em class="he-semc">Vídeo sem cópia</em>' : ''}</button></li>`; }).join('')}</ul>` : '<section class="card he-vazio"><h3>A primeira conversa</h3><p>Filma com o telemóvel, junta o vídeo aqui e escreve as melhores falas com o minuto certo.</p><button type="button" class="btn" data-a="novaent">Nova entrevista</button></section>'}
      <details class="card he-dicas"><summary>Como filmar uma boa entrevista</summary><ul><li>Telemóvel na horizontal, num tripé ou apoiado, à altura dos olhos.</li><li>Luz da janela de frente para a pessoa, nunca por trás.</li><li>Televisão desligada e telemóvel em «Não incomodar».</li><li>O mais perto possível: o som conta mais do que a imagem.</li><li>Conversas de 30 a 40 minutos. É melhor voltar outro dia do que cansar.</li><li>Depois de cada resposta, espera três segundos. É aí que vêm as melhores histórias.</li><li>Um álbum antigo na mesa ajuda a lembrar.</li></ul></details>
      ${D.lixo.length ? `<details class="card he-dicas he-lixo"><summary>Apagadas (${D.lixo.length})</summary><p class="hint">Ficam aqui ${DIAS} dias e depois saem de vez.</p><ul>${D.lixo.map((l) => `<li><span><b>${esc(l.ent.titulo || 'Entrevista')}</b><small>Apagada a ${dataTxt(String(l.em).slice(0, 10))}</small></span><button type="button" class="btn ghost small" data-repoe="${l.id}">Repor</button><button type="button" class="link-btn" data-devez="${l.id}">Apagar já</button></li>`).join('')}</ul></details>` : ''}`;
  }
  // Um vídeo tem cópia se está em dois aparelhos, se há uma ligação para ele ou se a pessoa disse que o guardou noutro sítio.
  const semCopia = (e) => !!e.ficheiro && !lerLink(e.link) && !e.ficheiro.copia && !((e.ficheiro.em || []).length > 1);
  function avisoCopias() {
    const n = D.ents.filter(semCopia).length; if (!n) return '';
    return `<p class="sync-msg warn he-aviso">${n === 1 ? 'Há um vídeo que só existe num aparelho. Se ele se perder, perde-se o vídeo.' : `Há ${n} vídeos que só existem num aparelho. Se ele se perder, perdem-se os vídeos.`} Abre a entrevista para guardares uma cópia.</p>`;
  }
  // O estado das cópias, por baixo do vídeo.
  function pintaCopia() {
    const e = ent(), el = $('#he-copia'); if (!e || !el) return;
    const s = D.sons.get(e.id), x = estadoSom(e.id), feito = s && (!e.ficheiro || s.tam === e.ficheiro.tam); el.hidden = !e.ficheiro && !s; if (el.hidden) return;
    const mal = { 'sem-som': 'Este vídeo não tem som.', formato: 'Não consigo ler o som deste tipo de vídeo.' };
    const som = x ? ({ le: `A tirar o som do vídeo… ${Math.round((x.p || 0) * 100)}%`, envia: 'A guardar o som na tua conta…', wifi: 'O som segue para a tua conta quando houver Wi-Fi.', rede: 'O som segue para a tua conta quando houver internet.', conta: 'Para guardar o som na tua conta, entra em «Sincronizar aparelhos».', cheio: 'Não há mais espaço na conta para o som das entrevistas.', mal: mal[x.mal] || 'Não consegui tirar o som deste vídeo.' }[x.fase])
      : feito ? 'Guardado na tua conta, cifrado. Ouve-se em todos os teus aparelhos.' : e.ficheiro ? 'Ainda não está guardado. É guardado quando abrires o vídeo no aparelho onde ele está.' : '';
    const sc = semCopia(e), c = e.ficheiro?.copia, aqui = (e.ficheiro?.em || []).includes(aparelho());
    const vid = sc ? `Só existe ${aqui ? 'neste aparelho' : 'no aparelho onde o juntaste'}. Guarda-o também no Google Drive, no Google Fotos ou num disco.` : c ? `Tens uma cópia desde ${dataTxt(c)}.` : lerLink(e.link) ? 'Está também na ligação que juntaste.' : 'Está em dois aparelhos.';
    el.innerHTML = `<h3>Cópias</h3><dl><div class="${feito && !x ? 'ok' : ''}"><dt>Som</dt><dd>${som}${x?.fase === 'mal' && !mal[x.mal] ? ' <button type="button" class="link-btn" data-a="somoutra">Tentar outra vez</button>' : ''}</dd></div>${e.ficheiro ? `<div class="${sc ? 'falta' : 'ok'}"><dt>Vídeo</dt><dd>${vid}</dd></div>` : ''}</dl>
      ${e.ficheiro ? `<div class="he-botoes">${sc ? `${PC_FICHEIRO && aqui ? '<button type="button" class="btn small" data-a="copiavid">Guardar uma cópia</button>' : ''}<button type="button" class="btn ghost small" data-a="jacopia">Já tenho uma cópia</button><button type="button" class="btn ghost small" data-a="editent">Juntar a ligação</button>` : c ? '<button type="button" class="link-btn" data-a="naocopia">Afinal não tenho</button>' : ''}</div>` : ''}`;
  }
  function vEnt(e) {
    const segs = [...(e.segs || [])].sort((a, b) => (a.t ?? 1e9) - (b.t ?? 1e9)); const l = lerLink(e.link);
    const quem = (v) => [...pais().map((p) => [p.id, p.nome || p.papel]), ['', 'Outra pessoa']].map(([i, n]) => `<option value="${i}"${v === i ? ' selected' : ''}>${esc(n)}</option>`).join('');
    const perg = pergs(e.tema);
    return `<div class="he-barra"><button type="button" class="btn ghost small" data-a="volta">‹ Entrevistas</button><span class="saved" id="he-saved" role="status"></span><span class="spacer"></span><button type="button" class="btn ghost small" data-a="editent">Editar</button></div>
      <div class="he-ent-t"><h1 class="title">${esc(e.titulo || 'Entrevista')}</h1><div class="subtitle">${[nomeDe(D.livro, e.quem), dataTxt(e.data), e.local].filter(Boolean).map(esc).join(' · ')}</div></div>
      <div class="he-entv">
        <div class="he-esq"><section class="card he-video" id="he-video"><p class="hint">A abrir o vídeo…</p></section>
          <div class="he-vbts" id="he-vbts"></div>
          <section class="card he-bloco he-copia" id="he-copia" hidden></section>
          ${perg.length ? `<details class="card he-dicas"><summary>Perguntas: ${esc(nomeT(e.tema))}</summary>${listaPerg(e.tema)}<button type="button" class="btn ghost small" data-cartoes="${e.tema}">Ver em cartões</button></details>` : ''}
          <section class="card he-bloco"><h3>Notas</h3><textarea id="he-enotas" rows="3" maxlength="8000" aria-label="Notas da entrevista" placeholder="Quem estava, o que ficou por perguntar…">${esc(e.notas)}</textarea></section></div>
        <section class="card he-trans"><h2>Falas ao minuto</h2>
          <form id="he-nova" autocomplete="off"><input name="t" class="he-t" inputmode="numeric" maxlength="8" placeholder="0:00" aria-label="Minuto"><textarea name="txt" rows="2" lang="pt-PT" spellcheck="true" placeholder="Escreve a fala e carrega em Enter" aria-label="Nova fala"></textarea><select name="quem" aria-label="Quem fala">${quem(e.quem === 'ambos' ? pais()[0].id : e.quem)}</select><button class="btn small">Juntar</button></form>
          <p class="hint">O minuto fica marcado quando começas a escrever${l && l.tipo !== 'youtube' && !e.ficheiro ? '. Nesta ligação, escreve-o à mão' : ''}. Dá a cada fala um capítulo e ela aparece lá.</p>
          ${segs.length ? `<ul class="he-segs">${segs.map((s) => `<li data-seg="${s.id}" class="${s.cap ? 'com-cap' : ''}"><button type="button" class="he-min" data-ir="${s.t ?? ''}" ${s.t == null ? 'disabled' : ''} aria-label="${s.t == null ? 'Sem minuto' : 'Ouvir ao minuto ' + relogio(s.t)}">${s.t == null ? '–' : relogio(s.t)}</button><textarea data-s="txt" rows="1" lang="pt-PT" spellcheck="true" aria-label="Fala">${esc(s.txt)}</textarea><div><select data-s="quem" aria-label="Quem fala">${quem(s.quem || '')}</select><select data-s="cap" aria-label="Capítulo"><option value="">Sem capítulo</option>${D.caps.map((c, i) => `<option value="${c.id}"${s.cap === c.id ? ' selected' : ''}>${i + 1}. ${esc(c.titulo || 'Sem título')}</option>`).join('')}</select><button type="button" class="he-x" data-delseg="${s.id}" aria-label="Apagar a fala">${icon('fechar')}</button></div></li>`).join('')}</ul>` : ''}</section>
      </div>`;
  }

  // ---------- vídeo: ficheiro neste aparelho, ou ligação que abre em todos ----------
  const video = () => $('#he-video video, #he-video audio');
  const agora = () => { const v = video(); if (v) return v.currentTime; return $('#he-video iframe[data-yt]') ? ytTempo : null; };
  async function abreVideo(pedir) {
    const e = ent(), box = $('#he-video'), bts = $('#he-vbts'); if (!e || !box) return;
    const l = lerLink(e.link); let v = aTirar.has(e.id) ? null : await db.get('videos', e.id).catch(() => null), falta = '';
    if (v && v.handle) {
      try {
        let p = await v.handle.queryPermission({ mode: 'read' });
        if (p !== 'granted' && pedir) p = await v.handle.requestPermission({ mode: 'read' });
        if (p === 'granted') { v = await v.handle.getFile(); voltaSom(); } else { v = null; falta = 'licenca'; }
      } catch (er) { v = null; falta = 'mudou'; }
    }
    // Sem o vídeo aqui, ouve-se o som guardado.
    const som = v || falta === 'licenca' || l?.embed ? null : await somLocal(e.id), temSom = D.sons.has(e.id) || !!som;
    if (disposed || ent() !== e || !box.isConnected) return;
    const junta = (txt) => (PC_FICHEIRO ? `<button type="button" class="btn small" data-a="escolhe">${txt}</button>` : `<label class="btn small he-ficheiro">${txt}<input type="file" id="he-vid" accept="video/*,audio/*" hidden></label>`);
    if (v instanceof Blob || som) {
      box.innerHTML = v ? `<video controls playsinline preload="metadata" src="${urlDe(v)}"></video>` : `<div class="he-semv he-som"><p>${e.ficheiro ? 'O vídeo está no aparelho onde o juntaste. Aqui ouves o som.' : 'O som desta entrevista.'}</p><audio controls preload="metadata" src="${urlDe(som)}"></audio></div>`;
      const el = video();
      el.addEventListener('loadedmetadata', () => { if (isFinite(el.duration) && Math.round(el.duration) !== e.dur) { e.dur = Math.round(el.duration); gEnt(e); } if (st.salta != null) { el.currentTime = st.salta; st.salta = null; } });
      el.addEventListener('error', () => { if (el.isConnected) box.insertAdjacentHTML('beforeend', '<p class="hint">Este navegador não consegue abrir este vídeo. Experimenta noutro aparelho ou grava em «Mais compatível» (H.264).</p>'); });
      const { faixaOK } = await import('./reunioes.js'); if (disposed || !box.isConnected) return;
      bts.innerHTML = `<button type="button" class="btn ghost small" data-salta="-10">−10 s</button><button type="button" class="btn ghost small" data-salta="10">+10 s</button>${faixaOK ? '<button type="button" class="btn ghost small" data-a="transcreve">Transcrever sozinho</button>' : ''}${v ? '<button type="button" class="link-btn" data-a="tiravid">Tirar o vídeo</button>' : junta(e.ficheiro ? 'Juntar o vídeo aqui' : 'Juntar o vídeo')}${faixaOK ? '' : '<p class="hint">A transcrição automática só funciona no Chrome do computador.</p>'}`;
    } else if (falta === 'licenca') {
      box.innerHTML = `<div class="he-semv"><p>${esc(e.ficheiro?.nome || 'O vídeo')} está neste computador.</p><button type="button" class="btn small" data-a="licenca">Abrir o vídeo</button></div>`;
    } else if (l && l.embed) {
      box.innerHTML = `<iframe src="${esc(l.embed)}" ${l.tipo === 'youtube' ? 'data-yt' : ''} title="Vídeo da entrevista" allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>`;
      const f = box.querySelector('iframe'); ytTempo = 0;
      if (l.tipo === 'youtube') f.addEventListener('load', () => { f.contentWindow.postMessage('{"event":"listening","id":1}', 'https://www.youtube-nocookie.com'); if (st.salta != null) { const s = st.salta; st.salta = null; setTimeout(() => saltaPara(s), 800); } });
      bts.innerHTML = `<a class="btn ghost small" href="${esc(l.url)}" target="_blank" rel="noopener">Abrir numa janela nova</a>${junta(e.ficheiro ? 'Juntar também aqui' : 'Juntar o ficheiro')}`;
    } else {
      box.innerHTML = `<div class="he-semv">${icon('play')}<p>${falta === 'mudou' ? 'O ficheiro mudou de sítio ou foi apagado.' : e.ficheiro ? `O vídeo «${esc(e.ficheiro.nome)}» está no aparelho onde o juntaste.` : 'Ainda sem vídeo.'}</p>${temSom ? '<button type="button" class="btn small" data-a="ouvesom">Ouvir o som</button>' : ''}${junta(e.ficheiro ? 'Juntar também aqui' : 'Juntar o vídeo')}${l ? `<a class="btn ghost small" href="${esc(l.url)}" target="_blank" rel="noopener">Abrir a ligação</a>` : '<button type="button" class="btn ghost small" data-a="editent">Usar uma ligação</button>'}</div>`;
      bts.innerHTML = '<p class="hint">Para o veres em todos os aparelhos, põe-no no Google Drive ou no YouTube como «Não listado» e cola aqui a ligação.</p>';
    }
  }
  function saltaPara(t) {
    const v = video(), f = $('#he-video iframe[data-yt]');
    if (v) { v.currentTime = t; v.play().catch(() => {}); } else if (f) ['seekTo', 'playVideo'].forEach((func) => f.contentWindow.postMessage(JSON.stringify({ event: 'command', func, args: func === 'seekTo' ? [t, true] : [] }), 'https://www.youtube-nocookie.com'));
    else toast('Esta ligação não deixa saltar. Procura o minuto ' + relogio(t) + '.');
  }
  const onMsg = (ev) => { if (ev.origin !== 'https://www.youtube-nocookie.com') return; try { const m = typeof ev.data === 'string' ? JSON.parse(ev.data) : ev.data; if (typeof m?.info?.currentTime === 'number') ytTempo = m.info.currentTime; } catch (e) { /* outra mensagem */ } };
  async function juntaVideo(ficheiro, handle) {
    const e = ent(); if (!e || !ficheiro) return;
    if (!handle) { const q = await navigator.storage?.estimate?.().catch(() => null); if (q && q.quota - q.usage < ficheiro.size * 1.05) { toast('Não há espaço para este vídeo no aparelho. Usa uma ligação.'); return; } toast('A guardar o vídeo…'); }
    try { await db.setQuiet('videos', e.id, handle ? { handle } : ficheiro); } catch (er) { toast('Não consegui guardar o vídeo. Usa uma ligação.'); return; }
    aTirar.delete(e.id); const era = e.ficheiro?.tam === ficheiro.size ? e.ficheiro : null;
    e.ficheiro = { nome: ficheiro.name, tam: ficheiro.size, em: [...new Set([...(era?.em || []), aparelho()])], ...(era?.copia ? { copia: era.copia } : {}) }; await guardaJa('ent:' + e.id, e); voltaSom();
    if (disposed) return;
    paint(); toast(`Vídeo junto (${tamanho(ficheiro.size)}).`);
  }
  // Transcrição automática (Chrome do computador): reutiliza o motor das Reuniões.
  async function transcreve() {
    const e = ent(), b = $('[data-a="transcreve"]');
    if (transc) { paraTranscricao(); return; }
    if (!confirm('O som da entrevista vai para o serviço de voz do Chrome (Google), que o passa a texto. Demora tanto como o vídeo e a app tem de ficar aberta nesta página. Continuar?')) return;
    let v = await db.get('videos', e.id); if (v && v.handle) v = await v.handle.getFile(); v = v || await somLocal(e.id);
    video()?.pause(); main.dataset.ocupado = '1';
    const t = transc = { sinal: {}, novas: 0 }; b.textContent = 'Parar (0%)';
    const { transcreverAudio } = await import('./reunioes.js');
    try {
      await transcreverAudio(v, 'pt-PT', (p) => { e.segs = [...(e.segs || []), { id: uid(), t: Math.round(p.t / 1000), quem: e.quem === 'ambos' ? '' : e.quem, txt: p.text, cap: '' }]; t.novas++; gEnt(e); }, (x) => { if (transc === t && b.isConnected) b.textContent = `Parar (${Math.round(x * 100)}%)`; }, t.sinal);
    } catch (er) { toast('Não consegui ler o som deste vídeo.'); }
    if (transc === t) { transc = null; delete main.dataset.ocupado; }
    if (disposed) return;
    if (st.ent === e.id && st.tab === 'entrevistas') paint();
    toast(t.novas ? mudaUm(t.novas, 'fala transcrita. Confirma o texto.', 'falas transcritas. Confirma o texto.') : 'Não percebi nenhuma fala.');
  }
  function paraTranscricao() { if (!transc) return; const t = transc; transc = null; delete main.dataset.ocupado; t.sinal.parar?.(); }

  // ---------- perguntas ----------
  const pergs = (tema) => perguntasDe(D.perg, tema, D.resps);
  const nomeT = (id) => nomeTema(id, D.perg);
  const contaT = (id) => { const p = pergs(id); return `${p.filter((q) => D.perg.feitas.includes(q)).length}/${p.length}`; };
  const respsDe = (tema, q) => D.resps.filter((r) => r.tema === tema && r.q === q);
  const respDe = (tema, q) => respsDe(tema, q).map((r) => r.txt.trim()).filter(Boolean).join('\n\n');
  // O quadrado marca como feita; tocar na pergunta abre-a para mudar, responder ou apagar.
  function listaPerg(tema) {
    return `<ul class="he-perg">${pergs(tema).map((q) => { const r = respDe(tema, q); return `<li><label><input type="checkbox" data-perg="${esc(q)}" aria-label="Feita: ${esc(q)}" ${D.perg.feitas.includes(q) ? 'checked' : ''}></label><button type="button" data-editperg="${esc(q)}" data-tema="${tema}"><span>${esc(q)}${r ? `<small>${esc(r)}</small>` : ''}</span>${icon('lapis')}</button></li>`; }).join('') || '<li class="hint">Este tema está sem perguntas.</li>'}</ul>`;
  }
  function vPerg() {
    return `<div class="he-temas" role="tablist" aria-label="Tema">${TEMAS.map(([id]) => `<button type="button" role="tab" data-tema-b="${id}" aria-selected="${st.tema === id}">${esc(nomeT(id))}<small>${contaT(id)}</small></button>`).join('')}</div>
      <section class="card he-pbox"><div class="he-sec"><h2>${esc(nomeT(st.tema))}<button type="button" class="he-x" data-a="nometema" aria-label="Mudar o nome do tema">${icon('lapis')}</button></h2>${pergs(st.tema).length ? `<button type="button" class="btn small" data-cartoes="${st.tema}">Ver em cartões</button>` : ''}</div>
      <p class="hint">Toca numa pergunta para a mudares, escreveres a resposta ou a apagares.</p>${listaPerg(st.tema)}
      <form id="he-pnova" autocomplete="off"><input name="q" maxlength="240" lang="pt-PT" placeholder="Escreve uma pergunta tua" aria-label="Nova pergunta"><button class="btn ghost small">Juntar</button></form></section>`;
  }
  const gPerg = () => guarda('perguntas', D.perg, 300);
  function juntaPerguntas(tema, linhas) {
    const ha = pergs(tema), novas = [...new Set(linhas.map((x) => x.replace(/^\s*(?:\d+[.)]|[-•])\s*/, '').trim().slice(0, 240)).filter((x) => x && !ha.includes(x)))];
    if (!novas.length) return;
    const onde = (D.perg.listas || {})[tema] ? 'listas' : 'minhas';
    D.perg[onde] = { ...D.perg[onde], [tema]: [...((D.perg[onde] || {})[tema] || []), ...novas] }; gPerg();
  }
  const marca = (q, on) => { D.perg.feitas = on ? [...new Set([...D.perg.feitas, q])] : D.perg.feitas.filter((x) => x !== q); gPerg(); };
  // Na entrevista só se refaz a lista: o vídeo continua a tocar.
  function pintaPerg(tema, q) {
    if (disposed) return;
    if (st.tab === 'perguntas') paint(); else { const l = $('.he-dicas .he-perg'); if (l) l.outerHTML = listaPerg(tema); }
    $$('[data-editperg]').find((b) => b.dataset.editperg === q)?.focus({ preventScroll: true });
  }
  // Mudar uma pergunta (também as que vêm com a app), responder ou apagar. A resposta guarda-se enquanto se escreve;
  // a pergunta fica guardada ao fechar, seja como for que se feche.
  function janelaPerg(tema, q, depois) {
    const tinha = respDe(tema, q); let r = null, apagada = false;
    const d = document.createElement('dialog'); d.className = 'ig-dialog card lx-dialog he-dlg he-qdlg'; d.setAttribute('aria-label', 'Editar a pergunta');
    d.innerHTML = `<form method="dialog" class="lx-cf" autocomplete="off"><h2 tabindex="-1" autofocus>Pergunta e resposta</h2>
      <label>Pergunta<textarea name="q" rows="2" maxlength="240" lang="pt-PT" spellcheck="true">${esc(q)}</textarea></label>
      <label>Resposta<textarea name="txt" rows="8" maxlength="20000" lang="pt-PT" spellcheck="true" placeholder="Escreve aqui o que te contaram…">${esc(tinha)}</textarea></label>
      <p class="sync-msg warn" role="alert" hidden></p>
      <div class="ig-dlg-actions"><button type="button" class="btn danger" data-a="delperg">Apagar a pergunta</button><span class="spacer"></span><button type="submit" class="btn">Guardar</button></div></form>`;
    const f = d.querySelector('form'), nova = () => f.q.value.replace(/\s+/g, ' ').trim();
    const mal = () => { const n = nova(); return !n ? 'A pergunta está vazia. Escreve-a, ou apaga-a no botão.' : n !== q && pergs(tema).includes(n) ? 'Já tens uma pergunta igual neste tema.' : ''; };
    const gResp = () => {
      if (!r) {
        const [a, ...mais] = respsDe(tema, q);
        r = a || { id: uid(), tema, q }; if (!a) D.resps.push(r);
        D.resps = D.resps.filter((x) => !mais.includes(x)); mais.forEach((x) => apaga('resp:' + x.id));
      }
      r.txt = f.txt.value; r.updated = new Date().toISOString(); guarda('resp:' + r.id, r);
    };
    f.txt.addEventListener('input', gResp);
    f.q.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); f.txt.focus(); } });
    f.addEventListener('submit', (e) => { const m = mal(); if (!m) return; e.preventDefault(); const p = f.querySelector('.sync-msg'); p.hidden = false; p.textContent = m; f.q.focus(); });
    d.querySelector('[data-a=delperg]').addEventListener('click', () => {
      if (!confirm(f.txt.value.trim() ? 'Apagar esta pergunta e a resposta que escreveste?' : 'Apagar esta pergunta?')) return;
      apagada = true; const rs = respsDe(tema, q), era = D.perg; if (r) guardaJa('resp:' + r.id, r);
      D.perg = tiraPergunta(D.perg, tema, q, D.resps); D.resps = D.resps.filter((x) => !rs.includes(x)); const nova = D.perg;
      guardaJa('perguntas', era).then(() => comAnular('Pergunta apagada', async () => { await guardaJa('perguntas', nova); for (const x of rs) await apaga('resp:' + x.id); }, { depois: volta })); d.close();
    });
    d.addEventListener('close', () => {
      let fica = q;
      if (!apagada) {
        const n = nova(), m = mal();
        if (m) toast('A pergunta ficou como estava.');
        else if (n !== q) {
          D.perg = mudaPergunta(D.perg, tema, q, n, D.resps); fica = n;
          respsDe(tema, q).forEach((x) => { x.q = n; guardaJa('resp:' + x.id, x); });
        }
        if (r && !r.txt.trim()) { D.resps = D.resps.filter((x) => x !== r); apaga('resp:' + r.id); } else if (r) guardaJa('resp:' + r.id, r);
        if (r && r.txt.trim() && !tinha) D.perg.feitas = [...new Set([...D.perg.feitas, fica])];
        if (fica !== q || (r && !tinha)) guardaJa('perguntas', D.perg);
        if (!m && (r || fica !== q)) toast('Guardado.');
      }
      setTimeout(() => d.remove(), 300); if (depois) depois(); else pintaPerg(tema, fica);
    });
    document.body.appendChild(d); d.showModal();
  }
  function janelaTema(tema) {
    janela('Nome do tema', `<label>Nome<input name="nome" maxlength="40" value="${esc(nomeT(tema))}"></label>`, async (f) => {
      const n = f.nome.value.trim(), nomes = { ...D.perg.nomes }; if (n && n !== nomeTema(tema)) nomes[tema] = n; else delete nomes[tema];
      D.perg = { ...D.perg, nomes }; await guardaJa('perguntas', D.perg); pintaPerg(tema);
    });
  }
  // Letras grandes para ler durante a conversa, enquanto outro aparelho filma.
  function cartoes(tema) {
    let ps = pergs(tema); if (!ps.length) return; let i = Math.max(0, ps.findIndex((q) => !D.perg.feitas.includes(q)));
    const d = document.createElement('dialog'); d.className = 'he-cartoes'; d.setAttribute('aria-label', 'Perguntas em cartões');
    const p = () => { const f = D.perg.feitas.includes(ps[i]); d.innerHTML = `<header><span>${esc(nomeT(tema))} · ${i + 1} de ${ps.length}</span><button type="button" class="btn ghost small" data-c="edita">Editar</button><button type="button" class="btn ghost small" data-c="fecha">Fechar</button></header><p aria-live="polite">${esc(ps[i])}</p><footer><button type="button" class="btn ghost" data-c="-1" ${i ? '' : 'disabled'}>Anterior</button><button type="button" class="btn ghost" data-c="feita" aria-pressed="${f}">${f ? 'Feita ✓' : 'Marcar feita'}</button><button type="button" class="btn" data-c="1" ${i < ps.length - 1 ? '' : 'disabled'}>Seguinte</button></footer>`; };
    const passo = (n) => { i = Math.max(0, Math.min(ps.length - 1, i + n)); p(); };
    d.addEventListener('click', (e) => { const c = e.target.closest('[data-c]')?.dataset.c; if (!c) return; if (c === 'fecha') d.close(); else if (c === 'edita') janelaPerg(tema, ps[i], () => { ps = pergs(tema); if (ps.length) passo(0); else d.close(); }); else if (c === 'feita') { marca(ps[i], !D.perg.feitas.includes(ps[i])); vibra('leve'); p(); } else passo(Number(c)); });
    d.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight') passo(1); if (e.key === 'ArrowLeft') passo(-1); });
    let lock = null; navigator.wakeLock?.request('screen').then((l) => { lock = l; if (!d.open) l.release(); }).catch(() => {});
    d.addEventListener('close', () => { lock?.release().catch(() => {}); d.remove(); if (!video()) pintaPerg(tema); else if (!disposed) $('.he-dicas .he-perg').outerHTML = listaPerg(tema); });
    document.body.appendChild(d); p(); d.showModal();
  }

  // ---------- janelas ----------
  function janela(titulo, corpo, grava) {
    const d = document.createElement('dialog'); d.className = 'ig-dialog card lx-dialog he-dlg'; d.setAttribute('aria-label', titulo);
    d.innerHTML = `<form method="dialog" class="lx-cf" autocomplete="off"><h2>${esc(titulo)}</h2>${corpo}<div class="ig-dlg-actions"><span class="spacer"></span><button type="button" class="btn ghost" data-a="fecha">Cancelar</button><button type="submit" class="btn">Guardar</button></div></form>`;
    d.addEventListener('click', (e) => { if (e.target.closest('[data-a="fecha"]')) d.close(); });
    d.querySelector('form').addEventListener('submit', async (e) => { e.preventDefault(); if ((await grava(e.target, d)) !== false) d.close(); });
    d.addEventListener('close', () => setTimeout(() => d.remove(), 300));
    document.body.appendChild(d); d.showModal(); return d;
  }
  function janelaCapa() {
    const L = D.livro; let foto = L.capa || null;
    const d = janela('A capa e a família', `<label>Título<input name="titulo" maxlength="80" required value="${esc(L.titulo)}"></label>
      <label>Subtítulo<input name="subtitulo" maxlength="120" value="${esc(L.subtitulo)}" placeholder="A história dos meus pais"></label>
      <div class="row2">${pais().map((p) => `<label>${esc(p.papel)}<input data-pai="${p.id}" maxlength="80" value="${esc(p.nome)}" placeholder="Nome"></label>`).join('')}</div>
      <label>Quem escreve<input name="autor" maxlength="80" value="${esc(L.autor)}" placeholder="O teu nome na capa"></label>
      <label>Outros nomes da família<input name="nomes" maxlength="600" value="${esc(L.nomes)}" placeholder="Separados por vírgulas"><small>A app esconde-os quando pedes ajuda à inteligência.</small></label>
      <label>Dedicatória<textarea name="dedicatoria" rows="3" maxlength="1000">${esc(L.dedicatoria)}</textarea></label>
      <div class="he-capafoto"><label class="btn ghost small he-ficheiro">${foto ? 'Trocar a fotografia' : 'Fotografia da capa'}<input type="file" name="foto" accept="image/*" hidden></label><button type="button" class="link-btn" data-a="semfoto" ${foto ? '' : 'hidden'}>Tirar</button><span class="hint" id="he-cf"></span></div>`,
    async (f) => {
      D.livro = { ...L, titulo: f.titulo.value.trim() || 'Heróis', subtitulo: f.subtitulo.value.trim(), autor: f.autor.value.trim(), nomes: f.nomes.value.trim(), dedicatoria: f.dedicatoria.value.trim(), capa: foto, pais: pais().map((p) => ({ ...p, nome: f.querySelector(`[data-pai="${p.id}"]`).value.trim() })) };
      await guardaJa('livro', D.livro); paint(); toast('Capa guardada.');
    });
    const info = d.querySelector('#he-cf');
    d.querySelector('[name=foto]').addEventListener('change', async (e) => { try { foto = await reduzFoto(e.target.files[0], 1600); info.textContent = 'Fotografia escolhida.'; d.querySelector('[data-a=semfoto]').hidden = false; } catch (er) { info.textContent = 'Não consegui abrir esta fotografia.'; } });
    d.querySelector('[data-a=semfoto]').addEventListener('click', (e) => { foto = null; info.textContent = 'Fica sem fotografia.'; e.target.hidden = true; });
  }
  function janelaEnt(e) {
    const x = e || { titulo: '', quem: 'pai', data: hoje(), local: '', tema: 'raizes', link: '' };
    const d = janela(e ? 'Editar a entrevista' : 'Nova entrevista', `<label>Título<input name="titulo" maxlength="100" required value="${esc(x.titulo)}" placeholder="Ex.: A casa da avó"></label>
      <div class="row2"><label>Com quem<select name="quem">${[...pais().map((p) => [p.id, p.nome || p.papel]), ['ambos', 'Os dois'], ['', 'Outra pessoa']].map(([v, l]) => `<option value="${v}"${x.quem === v ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select></label><label>Data<input name="data" type="date" value="${esc(x.data)}"></label></div>
      <div class="row2"><label>Onde<input name="local" maxlength="100" value="${esc(x.local)}"></label><label>Tema<select name="tema">${TEMAS.map(([v]) => `<option value="${v}"${x.tema === v ? ' selected' : ''}>${esc(nomeT(v))}</option>`).join('')}</select></label></div>
      <label>Ligação do vídeo<input name="link" type="url" inputmode="url" maxlength="500" value="${esc(x.link)}" placeholder="Google Drive ou YouTube"><small>Opcional. Assim vês o vídeo em todos os aparelhos e o livro impresso leva um código QR.</small></label>
      <p class="sync-msg warn" role="alert" hidden></p>${e ? '<button type="button" class="btn danger small" data-a="delent">Apagar a entrevista</button>' : ''}`,
    async (f) => {
      const link = f.link.value.trim();
      if (link && !lerLink(link)) { const m = f.querySelector('.sync-msg'); m.hidden = false; m.textContent = 'A ligação tem de começar por https://'; return false; }
      const n = Object.assign(e || { id: uid(), created: new Date().toISOString(), segs: [], notas: '', ficheiro: null, dur: 0 }, { titulo: f.titulo.value.trim(), quem: f.quem.value, data: f.data.value, local: f.local.value.trim(), tema: f.tema.value, link });
      if (!e) D.ents.unshift(n);
      await guardaJa('ent:' + n.id, n); vai({ tab: 'entrevistas', ent: n.id });
    });
    d.querySelector('[data-a=delent]')?.addEventListener('click', async () => {
      if (!confirm(`Apagar esta entrevista e as falas dela? Fica ${DIAS} dias em «Apagadas», no fundo das Entrevistas, e depois sai de vez, com o som guardado e o vídeo que está na app.`)) return;
      await guardaTudo(); const som = D.sons.get(e.id);
      D.ents = D.ents.filter((y) => y !== e); d.close(); vai({ ent: null });
      await comAnular('Entrevista apagada', async () => {
        await db.set('herois', 'lixo:' + e.id, { id: e.id, em: new Date().toISOString(), ent: e, ...(som ? { som } : {}) });
        await apaga('ent:' + e.id); if (som) await apaga('som:' + e.id);
      }, { depois: volta });
      volta();
    });
  }

  // ---------- eventos ----------
  const ACOES = {
    capa: janelaCapa,
    ler: async () => { const { abreLivro } = await import('./her-livro.js'); if (!disposed) abreLivro({ ...D, livro: { ...D.livro, pais: pais() } }); },
    novocap: async () => { const c = await novoCap(''); vai({ cap: c.id }); $('#he-titulo')?.focus(); },
    estrutura: async () => { for (const [id] of TEMAS) await novoCap(nomeT(id), id); vibra('feito'); paint(); },
    volta: () => vai(st.tab === 'livro' ? { cap: null } : { ent: null }),
    rev: () => revisao(true),
    anula: () => { const c = cap(); [c.texto, c.antes] = [c.antes, c.texto]; gCap(c, 0); paint(); toast('Texto trocado.'); },
    delcap: async () => {
      const c = cap(); if (!confirm(`Apagar o capítulo «${c.titulo || 'Sem título'}», com o texto e as fotografias?`)) return;
      await guardaTudo(); const fs = D.fotos.filter((f) => f.cap === c.id), es = D.ents.filter((e) => (e.segs || []).some((s) => s.cap === c.id));
      D.caps = D.caps.filter((x) => x !== c); D.fotos = D.fotos.filter((f) => f.cap !== c.id);
      es.forEach((e) => { e.segs = e.segs.map((s) => (s.cap === c.id ? { ...s, cap: '' } : s)); });
      vai({ cap: null });
      await comAnular('Capítulo apagado', async () => { for (const e of es) await guardaJa('ent:' + e.id, e); await apaga('cap:' + c.id); for (const f of fs) await apaga('foto:' + f.id); }, { depois: volta });
    },
    nometema: () => janelaTema(st.tema),
    novaent: () => janelaEnt(), editent: () => janelaEnt(ent()),
    escolhe: async () => { try { const [h] = await window.showOpenFilePicker({ types: [{ description: 'Vídeo ou áudio', accept: { 'video/*': ['.mp4', '.mov', '.mkv', '.webm', '.m4v', '.3gp'], 'audio/*': ['.m4a', '.mp3', '.wav', '.ogg'] } }] }); await juntaVideo(await h.getFile(), h); } catch (e) { if (e.name !== 'AbortError') toast('Não consegui abrir o ficheiro.'); } },
    licenca: () => abreVideo(true),
    transcreve,
    tiravid: async () => {
      const e = ent(), era = e.ficheiro; if (!confirm(`Tirar o vídeo desta entrevista neste aparelho? As falas ${D.sons.has(e.id) ? 'e o som guardado ' : ''}ficam.`)) return;
      const outros = (era?.em || []).filter((a) => a !== aparelho());
      aTirar.add(e.id); e.ficheiro = era && outros.length ? { ...era, em: outros } : null; await guardaJa('ent:' + e.id, e); paint();
      mostraAnular('Vídeo tirado', async () => { if (!aTirar.delete(e.id)) return 'Já tinha mudado entretanto. Ficou como está.'; await mudaEnt(e.id, (x) => { x.ficheiro = era; }); }, { fim: async () => { if (aTirar.delete(e.id)) await db.delQuiet('videos', e.id); } });
    },
    ouvesom: async () => {
      const e = ent(), b = $('[data-a=ouvesom]'); b.disabled = true; b.textContent = 'A ir buscar o som…';
      try { if (!await ouve(e.id)) throw new Error('Já não há som guardado.'); if (!disposed && ent() === e) await abreVideo(); } catch (er) { if (b.isConnected) { b.disabled = false; b.textContent = 'Ouvir o som'; } toast(er instanceof TypeError ? 'Sem internet. Tenta mais tarde.' : er.status ? 'Não encontrei o som na conta.' : er.message); }
    },
    somoutra: () => tentaOutraVez(st.ent),
    jacopia: () => { const e = ent(); e.ficheiro.copia = hoje(); gEnt(e, 0); pintaCopia(); },
    naocopia: () => { const e = ent(); delete e.ficheiro.copia; gEnt(e, 0); pintaCopia(); },
    copiavid: async () => {
      const e = ent(), b = $('[data-a=copiavid]');
      try {
        const v = await db.get('videos', e.id), f = v?.handle ? await v.handle.getFile() : v; if (!f) { toast('Abre primeiro o vídeo.'); return; }
        const h = await window.showSaveFilePicker({ suggestedName: e.ficheiro.nome }); if (v.handle && await h.isSameEntry(v.handle)) { toast('Esse é o próprio vídeo. Escolhe outra pasta ou um disco.'); return; }
        b.disabled = true; b.textContent = 'A copiar…'; main.dataset.ocupado = '1';
        await f.stream().pipeTo(await h.createWritable()); if ((await h.getFile()).size !== f.size) throw new Error('tamanho');
        e.ficheiro.copia = hoje(); await guardaJa('ent:' + e.id, e); toast('Cópia guardada.');
      } catch (er) { if (er.name !== 'AbortError') toast('Não consegui guardar a cópia.'); } finally { delete main.dataset.ocupado; if (!disposed) pintaCopia(); }
    }
  };
  const onClick = async (e) => {
    const b = e.target.closest('button'); if (!b || !main.contains(b) || !D) return; const x = b.dataset;
    if (x.a) { ACOES[x.a]?.(); return; }
    if (x.tab) { vai({ tab: x.tab, cap: null, ent: null }); return; }
    if (x.cap) { vai({ cap: x.cap }); return; }
    if (x.ent) { vai({ ent: x.ent }); return; }
    if (x.verent) { st.salta = Number(x.t); vai({ tab: 'entrevistas', ent: x.verent }); return; }
    if (x.mv) {
      const i = D.caps.findIndex((c) => c.id === x.id), j = i + Number(x.mv); if (j < 0 || j >= D.caps.length) return;
      [D.caps[i], D.caps[j]] = [D.caps[j], D.caps[i]];
      D.caps.forEach((c, k) => { if (c.n !== k + 1) { c.n = k + 1; gCap(c, 0); } });
      paint(); ($(`[data-mv="${x.mv}"][data-id="${x.id}"]:not(:disabled)`) || $(`[data-mv][data-id="${x.id}"]:not(:disabled)`))?.focus(); return;
    }
    if (x.ia) { ajudaIA(x.ia); return; }
    if (x.poe) { const s = citacoes(D.ents, st.cap).find((y) => y.id === x.poe); if (s) poeTexto(`«${s.txt.trim()}»${s.quem ? ' — ' + nomeDe(D.livro, s.quem) : ''}`); return; }
    if (x.acha) { const ta = $('#he-texto'), i = ta.value.indexOf(x.acha); if (i >= 0) { ta.focus(); ta.setSelectionRange(i, i + x.acha.length); ta.scrollIntoView({ block: 'nearest' }); } return; }
    if (x.delfoto) { if (!confirm('Apagar esta fotografia do livro?')) return; await guardaTudo(); D.fotos = D.fotos.filter((f) => f.id !== x.delfoto); paint(); comAnular('Fotografia apagada', () => apaga('foto:' + x.delfoto), { depois: volta }); return; }
    if (x.repoe) { await repoeEntrevista(x.repoe); await volta(); toast('Entrevista reposta.'); return; }
    if (x.devez) { if (!confirm('Apagar já esta entrevista, com o som guardado e o vídeo que está na app? Não dá para voltar atrás.')) return; try { await apagaDeVez(x.devez); } catch (er) { toast(er instanceof TypeError ? 'Sem internet. Tenta mais tarde.' : er.message); return; } await volta(); return; }
    if (x.ir) { saltaPara(Number(x.ir)); return; }
    if (x.salta) { const v = video(); if (v) v.currentTime = Math.max(0, v.currentTime + Number(x.salta)); return; }
    if (x.delseg) { const en = ent(), li = b.closest('li'); if (!confirm('Apagar esta fala?')) return; const s = en.segs.find((y) => y.id === x.delseg); en.segs = en.segs.filter((y) => y !== s); gEnt(en, 0); li.remove(); mostraAnular('Fala apagada', () => mudaEnt(en.id, (y) => { if (!y.segs.some((z) => z.id === s.id)) y.segs = [...y.segs, s]; })); return; }
    if (x.temaB) { st.tema = x.temaB; paint(); return; }
    if (x.cartoes) { cartoes(x.cartoes); return; }
    if (x.editperg) janelaPerg(x.tema, x.editperg);
  };
  const onInput = (e) => {
    const t = e.target; if (!D) return; const s = $('#he-saved');
    if (s && t.closest('.he-cap, .he-entv')) s.textContent = '';
    if (t.id === 'he-texto') { const c = cap(); c.texto = t.value; if (c.estado === 'ideia' && t.value.trim()) { c.estado = 'rascunho'; $('#he-estado').value = 'rascunho'; } gCap(c); conta(); }
    else if (t.id === 'he-titulo') { cap().titulo = t.value.trim(); gCap(cap()); }
    else if (t.id === 'he-notas') { cap().notas = t.value; gCap(cap()); }
    else if (t.id === 'he-enotas') { ent().notas = t.value; gEnt(ent()); }
    else if (t.dataset.leg) { const f = D.fotos.find((y) => y.id === t.dataset.leg); f.leg = t.value; guarda('foto:' + f.id, f, 1500); }
    else if (t.dataset.s === 'txt') { const g = ent().segs.find((y) => y.id === t.closest('li').dataset.seg); g.txt = t.value; gEnt(ent()); }
    else if (t.name === 'txt' && t.form?.id === 'he-nova' && t.value && !t.form.t.value) { const n = agora(); if (n != null) t.form.t.value = relogio(n); }
  };
  const onChange = (e) => {
    const t = e.target; if (!D) return;
    if (t.id === 'he-estado') { const c = cap(); c.estado = t.value; gCap(c, 0); if (t.value === 'pronto') { vibra('feito'); toast('Capítulo pronto!'); } }
    else if (t.id === 'he-foto') juntaFotos([...t.files]);
    else if (t.id === 'he-vid') juntaVideo(t.files[0]);
    else if (t.dataset.s && t.tagName === 'SELECT') { const li = t.closest('li'), g = ent().segs.find((y) => y.id === li.dataset.seg); g[t.dataset.s] = t.value; li.classList.toggle('com-cap', !!g.cap); gEnt(ent(), 0); }
    else if (t.dataset.perg !== undefined) { marca(t.dataset.perg, t.checked); const n = $(`[data-tema-b="${st.tema}"] small`); if (n) n.textContent = contaT(st.tema); }
  };
  const onSubmit = (e) => {
    if (e.target.id === 'he-pnova') { e.preventDefault(); const q = e.target.q.value.trim(); if (q) { juntaPerguntas(st.tema, [q]); paint(); $('#he-pnova input').focus(); } }
    if (e.target.id !== 'he-nova') return;
    e.preventDefault(); const f = e.target, txt = f.txt.value.trim(); if (!txt) return;
    const t = f.t.value.trim() ? lerTempo(f.t.value) : null;
    if (f.t.value.trim() && t == null) { toast('Escreve o minuto assim: 12:34'); f.t.focus(); return; }
    const en = ent(), quem = f.quem.value; en.segs = [...(en.segs || []), { id: uid(), t, quem, txt, cap: '' }]; gEnt(en, 0);
    // Só se refaz a lista: o vídeo continua a tocar.
    refazFalas();
    const g = $('#he-nova'); g.quem.value = quem; g.txt.focus();
  };
  const onKey = (e) => {
    if (e.target.name === 'txt' && e.target.form?.id === 'he-nova' && e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); e.target.form.requestSubmit(); }
  };
  const onFocus = (e) => { if (e.target.id === 'he-texto') e.target.dataset.tocado = '1'; };
  // Só a entrevista conta; os vídeos de fundo estão sempre a tocar.
  const daEntrevista = (e) => !!e.target.closest?.('#he-video');
  const onPlay = (e) => { if (daEntrevista(e)) main.dataset.ocupado = '1'; };
  const onPause = (e) => { if (daEntrevista(e) && !transc) delete main.dataset.ocupado; };
  // Chegaram dados de outro aparelho sem a página ser redesenhada: atualiza o que não está a ser mexido.
  const onSync = async (e) => {
    if (e.detail?.stores && !e.detail.stores.includes('herois')) return;
    const novo = await db.all('herois').catch(() => null); if (!novo || disposed || !D) return;
    const m = new Map(novo);
    [['caps', 'cap:', st.cap], ['ents', 'ent:', st.ent]].forEach(([l, p, aberto]) => {
      const meu = (x) => x.id === aberto || porGuardar(p + x.id);
      const velhos = D[l].filter(meu), ids = new Set(velhos.map((x) => x.id));
      D[l] = [...velhos, ...[...m].filter(([k, v]) => String(k).startsWith(p) && v && !ids.has(v.id)).map(([, v]) => v)].sort(l === 'caps' ? (a, b) => a.n - b.n : (a, b) => String(b.data).localeCompare(String(a.data)));
    });
    const minhas = D.resps.filter((x) => porGuardar('resp:' + x.id)), ids = new Set(minhas.map((x) => x.id));
    D.resps = [...[...m].filter(([k, v]) => String(k).startsWith('resp:') && v && !ids.has(v.id)).map(([, v]) => v), ...minhas].sort((a, b) => String(a.updated).localeCompare(String(b.updated)));
    const de = (p) => [...m].filter(([k, v]) => String(k).startsWith(p) && v).map(([, v]) => v);
    D.sons = new Map(de('som:').map((s) => [s.id, s])); D.lixo = de('lixo:').sort((a, b) => String(b.em).localeCompare(String(a.em))); pintaCopia();
    if (!porGuardar('perguntas') && m.get('perguntas')) D.perg = { feitas: [], minhas: {}, ...m.get('perguntas') };
  };
  const onSom = async (e) => { if (!D || disposed) return; if (!estadoSom(e.detail)) { const s = await db.get('herois', 'som:' + e.detail).catch(() => null); if (disposed) return; if (s) D.sons.set(s.id, s); } if (st.ent === e.detail) pintaCopia(); };
  const sai = () => { guardaTudo(); };
  const escondido = () => { if (document.hidden) guardaTudo(); };
  const tira = aoGuardar((ok) => { const s = $('#he-saved'); if (s) s.textContent = ok ? 'Guardado' : 'Não consegui guardar'; });

  const evs = [['click', onClick], ['input', onInput], ['change', onChange], ['submit', onSubmit], ['keydown', onKey], ['focusin', onFocus]];
  evs.forEach(([n, f]) => main.addEventListener(n, f));
  main.addEventListener('play', onPlay, true); main.addEventListener('pause', onPause, true);
  window.addEventListener('message', onMsg); window.addEventListener('fp-sync', onSync); window.addEventListener('fp-som', onSom); window.addEventListener('pagehide', sai); document.addEventListener('visibilitychange', escondido);
  load();
  return () => {
    disposed = true; document.querySelector('.he-qdlg[open]')?.close(); paraTranscricao(); guardaTudo(); tira(); delete main.dataset.ocupado; urls.forEach((u) => URL.revokeObjectURL(u));
    evs.forEach(([n, f]) => main.removeEventListener(n, f));
    main.removeEventListener('play', onPlay, true); main.removeEventListener('pause', onPause, true);
    window.removeEventListener('message', onMsg); window.removeEventListener('fp-sync', onSync); window.removeEventListener('fp-som', onSom); window.removeEventListener('pagehide', sai); document.removeEventListener('visibilitychange', escondido);
  };
}
