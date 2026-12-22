import { comAnular } from './anular.js';
import { db } from './db.js';
import { MAX_HASHTAGS, METRICAS, ETAPAS, hasMetrics, checkHtml, auditHtml, statsHtml, ideasHtml, tagsHtml, hashtagsOf, IDEA_HELP } from './ig-extra.js';
import { onSyncState } from './sync.js';
import { feedHtml, marcaHtml, leMarca, marcaDe, bancoDialog } from './ig-estudio.js';
import { quadroHtml } from './ig-quadro.js';
import { semanaHtml, ritmoDialog, planeia, segundaDe, RITMO_BASE } from './ig-semana.js';
import { analisa, missoesDaSemana, mentorHtml, conversaHtml, perguntaMentor, resumo, brief, usaProjeto } from './ig-mentor.js';
import { importaProjeto, projetoHtml, feitosHoje, VERSAO } from './ig-projeto.js';
import { comMeu, mudaMeu, edita } from './ig-editar.js';
import { poeFotos, tocaVideo, guardaFicheiros, partilha, botoesFicheiros, diaLivre, diaCurto, postDe } from './ig-publicar.js';
import { metaStatus, metaCardHtml, connectInstagram, disconnectInstagram, importFromInstagram } from './ig-meta.js';

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const DIAS = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
const TIPOS = ['Foto', 'Carrossel', 'Reel', 'Story'];
const ESTADOS = ['Ideia', 'Rascunho', 'Agendado', 'Publicado'];
const EST_CLASS = { Ideia: 'st-ideia', Rascunho: 'st-rascunho', Agendado: 'st-agendado', Publicado: 'st-publicado' };
const MAX_LEGENDA = 2200;

const pad = (n) => String(n).padStart(2, '0');
const keyOf = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const fromKey = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const shortDate = (k) => { const d = fromKey(k); return DIAS[d.getDay()].replace('-feira', '') + ', ' + d.getDate() + ' ' + MESES[d.getMonth()].slice(0, 3); };
const longDay = (k) => { const d = fromKey(k); const w = DIAS[d.getDay()]; return w[0].toUpperCase() + w.slice(1) + ', ' + d.getDate() + ' de ' + MESES[d.getMonth()]; };
const countTags = (t) => (t.match(/(^|\s)#[\p{L}\p{N}_]+/gu) || []).length;
const sortPosts = (a, b) => (a.date + a.time).localeCompare(b.date + b.time);

function resizeImage(file, max = 640) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const s = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(img.src);
      resolve(c.toDataURL('image/jpeg', 0.82));
    };
    img.onerror = reject;
    img.src = URL.createObjectURL(file);
  });
}

const thumb = (p, cls = '') => p.image
  ? `<span class="ig-thumb ${cls}" style="background-image:url('${p.image}')"></span>`
  : `<span class="ig-thumb ig-thumb-empty ${cls}" aria-hidden="true">${p.kind === 'Reel' ? '▶' : p.kind === 'Carrossel' ? '❐' : p.kind === 'Story' ? '◯' : '▢'}</span>`;

export function renderInstagram(main) {
  let disposed = false;
  let posts = [];
  let ideas = [];
  let sets = [];
  let contas = [];
  const today = keyOf(new Date());
  const st = { tab: sessionStorage.getItem('fp-ig-tab') || 'mentor', view: 'mes', month: today.slice(0, 7), day: today };
  const newId = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2));
  const TABS = [['mentor', 'Mentor'], ['projeto', 'Projeto'], ['quadro', 'Quadro'], ['semana', 'Semana'], ['agenda', 'Agenda'], ['feed', 'Feed'], ['numeros', 'Números'], ['ideias', 'Ideias'], ['hashtags', 'Hashtags'], ['marca', 'Marca']];
  let marca = null; let pilFiltro = ''; let nome = '';
  let ritmo = RITMO_BASE; let campanhas = {}; let novos = new Set(); st.wk = segundaDe(today);

  let proj = null, projE = {}, projV = sessionStorage.getItem('fp-ig-proj') || 'publicar', projF = '', projDoc = '', projBruto = null, projMeu = {};
  let plano = null, licoes = null, conversa = [], aPensar = false;

  main.innerHTML = `
    <div class="ig">
      <div class="page-head">
        <div><h1 class="title">Instagram</h1><div class="subtitle" id="ig-sub"></div></div>
        <div class="ig-head-actions">
          <div class="seg ig-tabs" role="tablist" aria-label="Secção">${TABS.map(([id, n]) => `<button role="tab" data-tab="${id}">${n}</button>`).join('')}</div>
          <div class="seg ig-agenda-only" role="tablist" aria-label="Vista">
            <button role="tab" data-view="dia">Dia</button><button role="tab" data-view="mes">Mês</button>
          </div>
          <button class="btn" id="ig-new">Nova publicação</button>
        </div>
      </div>
      <div id="ig-other" class="ig-other" hidden></div>
      <div class="ig-grid ig-agenda-only">
        <section class="card ig-main" id="ig-main"></section>
        <section class="card ig-side" aria-labelledby="ig-up-title">
          <h2 id="ig-up-title" class="card-title">Próximas publicações</h2>
          <div id="ig-upcoming" class="ig-upcoming"></div>
        </section>
      </div>
    </div>
    <dialog class="ig-dialog card" id="ig-dialog" aria-labelledby="ig-dlg-title">
      <form method="dialog" id="ig-form">
        <h2 id="ig-dlg-title">Nova publicação</h2>
        <div class="ig-form-grid">
          <label class="ig-photo" id="ig-photo">
            <input type="file" accept="image/*" id="ig-file" class="visually-hidden">
            <span class="ig-photo-empty">Escolher imagem<br><small>opcional</small></span>
          </label>
          <div class="ig-fields">
            <div class="row2">
              <label>Dia<input type="date" name="date" required></label>
              <label>Hora<input type="time" name="time" required></label>
            </div>
            <div class="row2">
              <label>Formato<select name="kind">${TIPOS.map((t) => `<option>${t}</option>`).join('')}</select></label>
              <label>Estado<select name="status">${ESTADOS.map((t) => `<option>${t}</option>`).join('')}</select></label>
            </div>
            <label>Pilar<select name="pilar"></select></label>
          </div>
        </div>
        <label class="ig-cap">Legenda
          <textarea name="caption" rows="7" maxlength="${MAX_LEGENDA}" placeholder="Escreve a legenda e as hashtags…"></textarea>
        </label>
        <div class="ig-count" id="ig-count" aria-live="polite"></div>
        <div class="ip-ac" id="ig-fich"></div>
        <div class="ig-cap-tools"><label class="ig-inline">Juntar grupo de hashtags<select id="ig-setpick"></select></label><label class="ig-inline">Juntar CTA<select id="ig-ctapick"></select></label></div>
        <details class="ig-checkbox" open><summary>Verificação da legenda</summary><div id="ig-check"></div></details>
        <fieldset class="ig-results" id="ig-results"><legend>Resultados <small>(copia do Instagram: Ver estatísticas)</small></legend>
          <div class="ig-results-grid">${METRICAS.map(([k, n]) => `<label>${n}<input type="number" min="0" inputmode="numeric" name="m_${k}"></label>`).join('')}</div>
          <div id="ig-audit"></div>
        </fieldset>
        <div class="ig-dlg-actions">
          <button type="button" class="btn danger" id="ig-del">Apagar</button>
          <span class="spacer"></span>
          <button type="button" class="btn ghost" id="ig-cancel">Cancelar</button>
          <button type="submit" class="btn" value="save">Guardar</button>
        </div>
      </form>
    </dialog>
    <dialog class="ig-dialog card" id="ig-idea-dlg" aria-labelledby="ig-idea-title">
      <form method="dialog" id="ig-idea-form">
        <h2 id="ig-idea-title">Ideia</h2>
        <div class="row2"><label>Tema<input name="title" required placeholder="Ex.: Pôr do sol em Alfama"></label><label>Formato<select name="kind">${TIPOS.map((t) => `<option>${t}</option>`).join('')}</select></label></div>
        <label>Etapa<select name="stage">${ETAPAS.map(([id, n]) => `<option value="${id}">${n}</option>`).join('')}</select></label>
        <label>Gancho<input name="hook" maxlength="150" placeholder="A frase dos primeiros 3 segundos"><small class="hint">${IDEA_HELP.hook}</small></label>
        <label>Guião<textarea name="script" rows="4" placeholder="Cena 1… Cena 2… / Slide 1…"></textarea><small class="hint">${IDEA_HELP.script}</small></label>
        <label>Legenda<textarea name="caption" rows="4" maxlength="${MAX_LEGENDA}" placeholder="Gancho na primeira linha, valor, pedido de ação, hashtags"></textarea></label>
        <div id="ig-idea-check"></div>
        <div class="ig-dlg-actions"><button type="button" class="btn danger" id="ig-idea-del">Apagar</button><span class="spacer"></span><button type="button" class="btn ghost" id="ig-idea-cancel">Cancelar</button><button type="submit" class="btn">Guardar</button></div>
      </form>
    </dialog>
    <dialog class="ig-dialog card" id="ig-set-dlg" aria-labelledby="ig-set-title">
      <form method="dialog" id="ig-set-form">
        <h2 id="ig-set-title">Grupo de hashtags</h2>
        <label>Nome<input name="name" required placeholder="Ex.: Lisboa, Fotografia de rua"></label>
        <label>Hashtags (até ${MAX_HASHTAGS})<textarea name="tags" rows="3" placeholder="#lisboa #alfama #fotografiaderua"></textarea></label>
        <p class="ig-count" id="ig-set-count"></p>
        <div class="ig-dlg-actions"><button type="button" class="btn danger" id="ig-set-del">Apagar</button><span class="spacer"></span><button type="button" class="btn ghost" id="ig-set-cancel">Cancelar</button><button type="submit" class="btn">Guardar</button></div>
      </form>
    </dialog>
    <div class="toast" id="ig-toast" role="status" aria-live="polite"></div>`;

  const $ = (s) => main.querySelector(s);
  const dlg = $('#ig-dialog');
  const form = $('#ig-form');
  let editing = null;
  let imageData = null;

  async function load() {
    const all = await db.all('instagram');
    posts = all.filter(([k]) => !String(k).includes(':')).map(([, v]) => v).sort(sortPosts);
    ideas = all.filter(([k]) => String(k).startsWith('ideia:')).map(([, v]) => v).sort((a, b) => (b.created || '').localeCompare(a.created || ''));
    sets = all.filter(([k]) => String(k).startsWith('tags:')).map(([, v]) => v).sort((a, b) => a.name.localeCompare(b.name, 'pt'));
    contas = all.filter(([k]) => String(k).startsWith('conta:')).map(([, v]) => v);
    marca = (all.find(([k]) => k === 'cfg:marca') || [])[1] || null;
    nome = (await db.get('settings', 'nome')) || '';
    ritmo = (all.find(([k]) => k === 'cfg:ritmo') || [])[1] || RITMO_BASE;
    campanhas = Object.fromEntries(all.filter(([k]) => String(k).startsWith('cfg:campanha:')).map(([k, v]) => [k.slice(13), v.texto || '']));
    proj = (all.find(([k]) => k === 'cfg:projeto') || [])[1] || null; projMeu = (all.find(([k]) => k === 'cfg:projeto-meu') || [])[1] || {};
    projBruto = proj && proj.d; if (proj) proj = { ...proj, d: comMeu(projBruto, projMeu) }; usaProjeto(proj && proj.d);
    projE = (all.find(([k]) => k === 'cfg:projeto-estado') || [])[1] || {};
    licoes = (all.find(([k]) => k === 'cfg:mentor-licoes') || [])[1] || { feitas: [] };
    if (!aPensar) conversa = ((all.find(([k]) => k === 'cfg:mentor-conversa') || [])[1] || { msgs: [] }).msgs;
    plano = (all.find(([k]) => k === 'cfg:mentor:' + segundaDe(today)) || [])[1] || null;
    if (!meta.last) meta.last = (await db.get('settings', 'ig-ultima')) || null;
    if (!disposed) paint();
  }
  // As tarefas da semana ficam fixas assim que há números: só mudam na segunda-feira seguinte.
  function planoDaSemana(A) {
    // Refaz-se só se o projeto chegou depois e ainda não há nenhuma feita.
    if (plano && plano.missoes.every((m) => brief(m.id)) && (!proj || plano.proj || plano.feitas.length)) return plano;
    const ocupados = new Set(posts.filter((p) => p.date > today && p.kind !== 'Story' && p.status !== 'Ideia').map((p) => p.date));
    const novo = { missoes: missoesDaSemana(A, segundaDe(today), today, ocupados), feitas: [], proj: !!proj };
    if (A.comNumeros) { plano = novo; db.set('instagram', 'cfg:mentor:' + segundaDe(today), plano); }
    return novo;
  }
  function paintMentor(other) {
    const txt = $('#im-txt'), escrito = txt ? txt.value : '', foco = txt && document.activeElement === txt;
    const A = analisa(posts, contas, today);
    other.innerHTML = mentorHtml(A, planoDaSemana(A), licoes, conversa, meta.last && (meta.last.dados || meta.last.at), aPensar, { proj, estado: projE, posts, today });
    const n = $('#im-txt'); n.value = escrito; if (foco) n.focus();
    const c = $('#im-msgs'); c.scrollTop = c.scrollHeight;
    loadMeta();
  }
  function paintConversa() {
    const c = $('#im-msgs'); if (!c) return;
    c.innerHTML = conversaHtml(conversa, aPensar); c.scrollTop = c.scrollHeight;
  }
  async function perguntar(q) {
    q = String(q || '').trim(); if (!q || aPensar) return;
    const antes = conversa.slice(); const A = analisa(posts, contas, today);
    conversa = conversa.concat({ r: 'u', t: q }).slice(-20); aPensar = true; paintConversa();
    const resp = await perguntaMentor(q, antes, resumo(A, posts, marca, planoDaSemana(A), proj, projE, today));
    aPensar = false; conversa = conversa.concat(resp).slice(-20);
    await db.set('instagram', 'cfg:mentor-conversa', { msgs: conversa.filter((m) => !m.erro) });
    if (!disposed) paintConversa();
  }
  function prepararMissao(id) {
    const b = brief(id); if (!b) return;
    const ja = ideas.find((x) => x.missao === id + '@' + segundaDe(today));
    if (ja) { openIdea(ja); return; }
    openIdea(null);
    iform.title.value = b.t; iform.kind.value = b.kind; iform.stage.value = 'guiao'; iform.hook.value = b.g; iform.script.value = b.s; iform.caption.value = b.l;
    novaMissao = id + '@' + segundaDe(today);
    $('#ig-idea-check').innerHTML = b.l ? checkHtml(b.l) : '';
  }
  function paintProjeto(other) {
    const seg = contas.slice().sort((a, b) => a.date.localeCompare(b.date)).pop();
    const abertos = new Set([...other.querySelectorAll('.ip-mais[open]')].map((x) => x.dataset.k));
    other.innerHTML = projetoHtml({ proj, estado: projE, posts, ideas, seguidores: seg && seg.followers, vista: projV, filtro: projF, doc: projDoc, today, comSessao: !meta.st || meta.st.signedIn });
    other.querySelectorAll('.ip-mais').forEach((x) => { x.open = abertos.has(x.dataset.k); });
    const tabs = other.querySelector('.ip-tabs'), sel = tabs && tabs.querySelector('[aria-selected=true]'); if (sel) tabs.scrollLeft = sel.offsetLeft - (tabs.clientWidth - sel.offsetWidth) / 2;
    poeFotos(other); loadMeta();
  }
  const guardaProjE = (x) => { projE = { ...projE, ...x }; return db.set('instagram', 'cfg:projeto-estado', projE).then(() => { const b = document.activeElement && Object.entries(document.activeElement.dataset || {})[0]; paint(); if (b) main.querySelector(`[data-${b[0]}="${CSS.escape(b[1])}"]`)?.focus({ preventScroll: true }); }); };
  // Muda um campo do projeto: fica ao lado do que veio, e resiste às versões novas.
  function editaProjeto(campo, pos) {
    edita(proj.d, campo, pos, async (v) => {
      projMeu = mudaMeu(projMeu, projBruto, campo, v); await db.set('instagram', 'cfg:projeto-meu', projMeu);
      if (campo === 'docs' && pos !== 'novo' && v.length < (proj.d.docs || []).length) projDoc = '';
      toast('Guardado'); if (!disposed) load();
    });
  }
  const itemPub = (id) => { const P = (proj && proj.d.publicar) || {}; return [...(P.hoje || []), ...(P.plano || []), ...(P.aprovar || []), ...(P.destaques || [])].find((x) => x.id === id); };
  async function aprova(id) {
    const x = itemPub(id); if (!x) return;
    const ult = posts.filter((p) => p.pag && p.status !== 'Publicado').map((p) => p.date).sort().pop(); const date = diaLivre(posts, today, ult);
    const c = (proj.d.posts || []).find((p) => p.pag === id) || {};
    if (!postDe(posts, x)) await db.set('instagram', 'pag-' + id, { id: 'pag-' + id, pag: id, date, time: '19:00', kind: x.kind || (/reel/i.test(x.t + ' ' + x.tipo) ? 'Reel' : 'Foto'), status: 'Agendado', caption: x.legenda || '', image: c.image || null, ficheiros: x.ficheiros || [], pilar: c.pilar || '', updated: new Date().toISOString() });
    projE = { ...projE, aprovar: { ...(projE.aprovar || {}), [id]: { r: 'sim', em: today } } }; await db.set('instagram', 'cfg:projeto-estado', projE);
    toast('Na agenda: ' + diaCurto(date).toLowerCase() + ', 19:00'); await load();
  }
  async function desaprova(id) {
    const p = posts.find((y) => y.id === 'pag-' + id); if (p && p.status === 'Publicado') { toast('Já está marcada como publicada'); return; }
    if (p) await db.del('instagram', p.id);
    const a = { ...(projE.aprovar || {}) }; delete a[id]; projE = { ...projE, aprovar: a }; await db.set('instagram', 'cfg:projeto-estado', projE); await load();
  }
  async function comFicheiros(b, fn) {
    const antes = b.textContent; b.disabled = true; b.textContent = 'A preparar…';
    try { const r = await fn(); b.textContent = r === 'outra-vez' ? 'Pronto, toca outra vez' : antes; } catch (e) { b.textContent = antes; toast(e.message || 'Não consegui abrir o ficheiro.'); }
    b.disabled = false;
  }
  // Toques nos ficheiros: servem na vista Publicar e na janela da publicação.
  function toqueFicheiros(t) {
    if (t.dataset.pguarda) { comFicheiros(t, () => guardaFicheiros(t.dataset.pguarda.split(','))); return true; }
    if (t.dataset.ppartilha) { comFicheiros(t, () => partilha(t.dataset.ppartilha.split(','))); return true; }
    if (t.dataset.pvideo) { tocaVideo(t).catch((e) => toast(e.message)); return true; }
    return false;
  }
  function usarIdeiaProjeto(id) {
    const ja = ideas.find((x) => x.proj === id); if (ja) { openIdea(ja); return; }
    const x = proj.d.ideias.find((i) => i.id === id); if (!x) return;
    openIdea(null); novaProj = id;
    iform.title.value = x.t; iform.kind.value = x.kind; iform.stage.value = x.hook ? 'gancho' : 'ideia'; iform.hook.value = x.hook || ''; iform.script.value = [x.d, x.falta].filter(Boolean).join('\n');
  }
  let toastT;
  const toast = (t) => { const el = $('#ig-toast'); el.textContent = t; el.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('on'), 2200); };

  function paintPhoto() {
    const box = $('#ig-photo');
    box.style.backgroundImage = imageData ? `url('${imageData}')` : '';
    box.classList.toggle('has', !!imageData);
  }
  function paintCount() {
    const t = form.caption.value;
    const tags = countTags(t);
    $('#ig-count').innerHTML = `<span class="${t.length > MAX_LEGENDA - 100 ? 'warn' : ''}">${t.length} / ${MAX_LEGENDA} caracteres</span><span class="${tags > MAX_HASHTAGS ? 'warn' : ''}">${tags} / ${MAX_HASHTAGS} hashtags</span>`;
    $('#ig-check').innerHTML = checkHtml(t);
  }
  const readMetrics = () => { const m = {}; METRICAS.forEach(([k]) => { const v = form['m_' + k].value; if (v !== '') m[k] = Number(v); }); return m; };
  function paintResults() {
    const on = form.status.value === 'Publicado';
    $('#ig-results').hidden = !on;
    if (on) $('#ig-audit').innerHTML = auditHtml({ id: editing ? editing.id : '_novo', m: readMetrics(), status: 'Publicado' }, posts);
  }

  function openEditor(post, date) {
    editing = post || null;
    imageData = post ? post.image || null : null;
    $('#ig-dlg-title').textContent = post ? 'Editar publicação' : 'Nova publicação';
    form.date.value = post ? post.date : (date || st.day);
    form.time.value = post ? post.time : '19:30';
    form.kind.value = post ? post.kind : 'Foto';
    form.status.value = post ? post.status : 'Rascunho';
    form.caption.value = post ? post.caption : '';
    $('#ig-del').hidden = !post;
    METRICAS.forEach(([k]) => { form['m_' + k].value = post && post.m && post.m[k] != null ? post.m[k] : ''; });
    $('#ig-setpick').innerHTML = `<option value="">${sets.length ? 'Escolher…' : 'Ainda não tens grupos'}</option>` + sets.map((x) => `<option value="${x.id}">${esc(x.name)} (${x.tags.length})</option>`).join('');
    $('#ig-setpick').disabled = !sets.length;
    { const M = marcaDe(marca); form.pilar.innerHTML = '<option value="">Sem pilar</option>' + M.pilares.map((p) => `<option${post && post.pilar === p.nome ? ' selected' : ''}>${esc(p.nome)}</option>`).join(''); $('#ig-ctapick').innerHTML = '<option value="">Escolher…</option>' + M.ctas.map((c, i) => `<option value="${i}">${esc(c.slice(0, 40))}</option>`).join(''); }
    $('#ig-fich').innerHTML = post && (post.ficheiros || []).length ? botoesFicheiros({ ...((proj && proj.d.publicar && itemPub(post.pag)) || {}), ficheiros: post.ficheiros }).replace('class="btn small"', 'class="btn small ghost"').replaceAll('<button ', '<button type="button" ') : '';
    paintPhoto(); paintCount(); paintResults();
    dlg.showModal();
    form.caption.focus();
  }

  function paintMonth() {
    const [y, m] = st.month.split('-').map(Number);
    const first = new Date(y, m - 1, 1);
    const lead = (first.getDay() + 6) % 7;
    const days = new Date(y, m, 0).getDate();
    const byDay = {};
    posts.forEach((p) => { if (p.date.startsWith(st.month)) (byDay[p.date] = byDay[p.date] || []).push(p); });
    let cells = '';
    for (let i = 0; i < lead; i++) cells += '<div class="ig-cell blank"></div>';
    for (let d = 1; d <= days; d++) {
      const k = st.month + '-' + pad(d);
      const list = byDay[k] || [];
      const more = list.length > 2 ? `<span class="ig-more">+${list.length - 2}</span>` : '';
      const fp = list.find((p) => p.image && /^(data:image\/|https?:|blob:)/.test(p.image));
      cells += `<div class="ig-cell${k === today ? ' today' : ''}${k < today ? ' past' : ''}${fp ? ' foto' : ''}"${fp ? ` style="--img:url('${fp.image.replace(/["'()\\]/g, '')}')"` : ''}>
        <button class="ig-daynum" data-day="${k}" aria-label="${longDay(k)}, ${list.length} publicações">${d}</button>
        ${list.slice(0, 2).map((p) => `<button class="ig-chip" data-id="${p.id}" title="${esc(p.kind + ' às ' + p.time)}">${thumb(p)}<span><b>${p.time}</b><br>${p.kind}</span></button>`).join('')}${more}
      </div>`;
    }
    const total = lead + days;
    for (let i = total; i < Math.ceil(total / 7) * 7; i++) cells += '<div class="ig-cell blank"></div>';
    $('#ig-main').innerHTML = `
      <div class="ig-bar">
        <button class="icon-btn" data-nav="-1" aria-label="Mês anterior">‹</button>
        <h2 class="card-title">${MESES[m - 1][0].toUpperCase() + MESES[m - 1].slice(1)} ${y}</h2>
        <button class="icon-btn" data-nav="1" aria-label="Mês seguinte">›</button>
        <span class="spacer"></span>
        <span class="hint">Toca num dia para ver a linha do tempo</span>
      </div>
      <div class="ig-week"><span>Seg</span><span>Ter</span><span>Qua</span><span>Qui</span><span>Sex</span><span>Sáb</span><span>Dom</span></div>
      <div class="ig-month">${cells}</div>`;
  }

  function paintDay() {
    const list = posts.filter((p) => p.date === st.day);
    let rows = '';
    for (let h = 6; h <= 23; h++) {
      const at = list.filter((p) => Number(p.time.slice(0, 2)) === h);
      rows += `<div class="ig-hour"><span class="ig-h">${pad(h)}:00</span><div class="ig-slot">${at.map((p) => `
        <button class="ig-tl-post" data-id="${p.id}">${thumb(p, 'big')}<span class="ig-tl-text"><b>${p.time} · ${p.kind}</b><span class="badge ${EST_CLASS[p.status]}">${p.status}</span><span class="ig-tl-cap">${esc(p.caption) || '<i>Sem legenda</i>'}</span></span></button>`).join('')}</div></div>`;
    }
    const early = list.filter((p) => Number(p.time.slice(0, 2)) < 6);
    $('#ig-main').innerHTML = `
      <div class="ig-bar">
        <button class="icon-btn" data-dnav="-1" aria-label="Dia anterior">‹</button>
        <h2 class="card-title">${longDay(st.day)}</h2>
        <button class="icon-btn" data-dnav="1" aria-label="Dia seguinte">›</button>
        <span class="spacer"></span>
        <button class="btn ghost small" id="ig-add-day">Adicionar neste dia</button>
      </div>
      ${early.length ? `<p class="hint">Também há ${early.length} publicação(ões) antes das 06:00.</p>` : ''}
      <div class="ig-timeline">${rows}</div>`;
    const first = $('#ig-main .ig-tl-post');
    if (first) first.scrollIntoView({ block: 'center' });
  }

  function paintUpcoming() {
    const up = posts.filter((p) => p.date >= today && p.status !== 'Publicado');
    $('#ig-upcoming').innerHTML = up.length ? up.map((p) => `
      <button class="ig-up" data-id="${p.id}">
        ${thumb(p, 'big')}
        <span class="ig-up-text">
          <span class="ig-up-top"><b>${shortDate(p.date)} · ${p.time}</b><span class="badge ${EST_CLASS[p.status]}">${p.status}</span></span>
          <span class="ig-up-kind">${p.kind}</span>
          <span class="ig-up-cap">${esc(p.caption) || '<i>Sem legenda</i>'}</span>
        </span>
      </button>`).join('') : '<p class="empty">Ainda não tens publicações agendadas. Carrega em "Nova publicação" para começar.</p>';
  }

  const SUBS = { projeto: 'Tudo o que precisas para publicar e crescer, num só sítio.', mentor: 'O que fazer agora para crescer, a partir dos teus números.', semana: 'A semana inteira de conteúdo num quadro: um lugar para cada publicação do teu ritmo.', quadro: 'A tua equipa de conteúdo num só ecrã: ideias, desafio, material e revisão.', feed: 'Vê a grelha como vai ficar no teu perfil, o desafio e o equilíbrio dos pilares.', marca: 'A tua identidade: bio, cores, pilares, chamadas para a ação e plataformas.', agenda: 'Agenda as publicações por dia ou por mês, com a legenda pronta.', numeros: 'Como estão a correr as publicações: médias, melhor hora, formatos e as melhores.', ideias: 'Da ideia ao post: gancho, guião, legenda e pronto a agendar.', hashtags: 'Grupos de hashtags prontos a juntar à legenda.' };
  function paint() {
    main.querySelectorAll('[data-tab]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === st.tab)));
    main.querySelectorAll('.ig-agenda-only').forEach((el) => { el.hidden = st.tab !== 'agenda'; });
    $('#ig-sub').textContent = SUBS[st.tab];
    $('#ig-new').textContent = st.tab === 'ideias' ? 'Nova ideia' : st.tab === 'hashtags' ? 'Novo grupo' : 'Nova publicação';
    const other = $('#ig-other');
    other.hidden = st.tab === 'agenda';
    if (st.tab === 'mentor') { paintMentor(other); return; }
    if (st.tab === 'projeto') { paintProjeto(other); return; }
    if (st.tab === 'numeros') { other.innerHTML = metaCardHtml(meta.st, meta.last) + statsHtml(posts, contas); loadMeta(); return; }
    if (st.tab === 'ideias') { other.innerHTML = '<div class="ig-banco-bar"><button class="btn ghost small" data-banco="1">Banco de ideias</button><span class="hint">Mais de 70 ideias prontas a adaptar.</span></div>' + ideasHtml(ideas); return; }
    if (st.tab === 'semana') { other.innerHTML = semanaHtml(posts, ritmo, st.wk, today, campanhas[st.wk], novos); novos = new Set(); return; }
    if (st.tab === 'quadro') { other.innerHTML = quadroHtml(posts, ideas, marca, today, nome); return; }
    if (st.tab === 'feed') { other.innerHTML = feedHtml(posts, marca, today, pilFiltro); return; }
    if (st.tab === 'marca') { other.innerHTML = marcaHtml(marca); return; }
    if (st.tab === 'hashtags') { other.innerHTML = tagsHtml(sets); return; }
    other.innerHTML = '';
    main.querySelectorAll('[data-view]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.view === st.view)));
    if (st.view === 'mes') paintMonth(); else paintDay();
    paintUpcoming();
  }

  // ---- ideias ----
  const idlg = $('#ig-idea-dlg'), iform = $('#ig-idea-form');
  let editingIdea = null, novaMissao = null, novaProj = null;
  function openIdea(x) {
    editingIdea = x || null; novaMissao = null; novaProj = null;
    $('#ig-idea-title').textContent = x ? 'Editar ideia' : 'Nova ideia';
    iform.title.value = x ? x.title : ''; iform.kind.value = x ? x.kind : 'Reel'; iform.stage.value = x ? x.stage || 'ideia' : 'ideia';
    iform.hook.value = x ? x.hook || '' : ''; iform.script.value = x ? x.script || '' : ''; iform.caption.value = x ? x.caption || '' : '';
    $('#ig-idea-del').hidden = !x;
    $('#ig-idea-check').innerHTML = iform.caption.value ? checkHtml(iform.caption.value) : '';
    idlg.showModal(); iform.title.focus();
  }
  iform.caption.addEventListener('input', () => { $('#ig-idea-check').innerHTML = checkHtml(iform.caption.value); });
  $('#ig-idea-cancel').addEventListener('click', () => idlg.close());
  $('#ig-idea-del').addEventListener('click', async () => { if (editingIdea && confirm('Apagar esta ideia?')) { await comAnular('Ideia apagada', () => db.del('instagram', 'ideia:' + editingIdea.id)); idlg.close(); load(); } });
  iform.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!iform.reportValidity()) return;
    const x = { ...(editingIdea || { id: newId(), created: new Date().toISOString() }), title: iform.title.value.trim(), kind: iform.kind.value, stage: iform.stage.value, hook: iform.hook.value.trim(), script: iform.script.value, caption: iform.caption.value };
    if (novaMissao) x.missao = novaMissao;
    if (novaProj) x.proj = novaProj;
    await db.set('instagram', 'ideia:' + x.id, x); idlg.close(); if (novaMissao || novaProj) toast('Guardada em Ideias'); load();
  });
  async function scheduleIdea(x) {
    const cap = x.caption || [x.hook, x.script].filter(Boolean).join('\n\n');
    st.tab = 'agenda'; sessionStorage.setItem('fp-ig-tab', 'agenda'); paint();
    openEditor(null, today);
    form.kind.value = x.kind || 'Reel'; form.status.value = 'Agendado'; form.caption.value = cap; paintCount(); paintResults();
    pendingIdea = x;
  }
  let pendingIdea = null;

  // ---- grupos de hashtags ----
  const sdlg = $('#ig-set-dlg'), sform = $('#ig-set-form');
  let editingSet = null;
  const parseTags = (t) => [...new Set(String(t).split(/[\s,]+/).map((x) => x.trim()).filter(Boolean).map((x) => '#' + x.replace(/^#+/, '')).filter((x) => x.length > 1))];
  const paintSetCount = () => { const n = parseTags(sform.tags.value).length; $('#ig-set-count').innerHTML = `<span class="${n > MAX_HASHTAGS ? 'warn' : ''}">${n} / ${MAX_HASHTAGS} hashtags</span>`; };
  function openSet(x) {
    editingSet = x || null;
    sform.name.value = x ? x.name : ''; sform.tags.value = x ? x.tags.join(' ') : '';
    $('#ig-set-del').hidden = !x; paintSetCount(); sdlg.showModal(); sform.name.focus();
  }
  sform.tags.addEventListener('input', paintSetCount);
  $('#ig-set-cancel').addEventListener('click', () => sdlg.close());
  $('#ig-set-del').addEventListener('click', async () => { if (editingSet && confirm('Apagar este grupo?')) { await comAnular('Grupo apagado', () => db.del('instagram', 'tags:' + editingSet.id)); sdlg.close(); load(); } });
  sform.addEventListener('submit', async (e) => {
    e.preventDefault();
    const tags = parseTags(sform.tags.value);
    if (tags.length > MAX_HASHTAGS) { $('#ig-set-count').innerHTML = `<span class="warn">Tens ${tags.length}. O Instagram só aceita ${MAX_HASHTAGS} por publicação.</span>`; return; }
    if (!sform.reportValidity() || !tags.length) return;
    const x = { id: editingSet ? editingSet.id : newId(), name: sform.name.value.trim(), tags };
    await db.set('instagram', 'tags:' + x.id, x); sdlg.close(); load();
  });
  $('#ig-setpick').addEventListener('change', (e) => {
    const x = sets.find((s2) => s2.id === e.target.value); e.target.value = '';
    if (!x) return;
    const have = new Set(hashtagsOf(form.caption.value).map((t) => t.toLowerCase()));
    const add = x.tags.filter((t) => !have.has(t.toLowerCase()));
    if (add.length) form.caption.value = form.caption.value.replace(/\s*$/, '') + (form.caption.value.trim() ? '\n\n' : '') + add.join(' ');
    paintCount(); form.caption.focus();
  });

  // ---- ligação à Meta ----
  const meta = { st: null, last: null, loading: false, auto: false };
  async function loadMeta(force) {
    if (meta.loading || (meta.st && !force)) return;
    meta.loading = true;
    meta.st = await metaStatus();
    meta.last = await db.get('settings', 'ig-ultima');
    meta.loading = false;
    if (disposed) return;
    if (meta.st.projeto_de && (!proj || proj.at !== meta.st.projeto_de || proj.v !== VERSAO)) { try { if (await importaProjeto(meta.st.projeto_de) && !disposed) await load(); } catch (e) { console.warn('projeto', e.message); } if (disposed) return; }
    if (meta.st.connected && !meta.auto && (!meta.last || (meta.st.via === 'metricool' ? meta.last.dados !== meta.st.dados_de : Date.now() - new Date(meta.last.at).getTime() > 6 * 3600e3))) { meta.auto = true; runImport(true); return; }
    if (st.tab === 'numeros' || (st.tab === 'projeto' && !proj)) paint();
  }
  let wasSigned = null;
  const unSync = onSyncState((ss) => {
    if (wasSigned !== null && ss.signedIn !== wasSigned) { meta.st = null; if (st.tab === 'numeros') { paint(); } }
    const entrou = ss.signedIn && !wasSigned;
    wasSigned = ss.signedIn;
    if (entrou) Promise.resolve().then(() => loadMeta()); // traz os números assim que a secção abre
  });
  async function runImport(quiet) {
    const b = main.querySelector('[data-meta=importar]'); if (b) { b.disabled = true; b.textContent = 'A atualizar…'; }
    try {
      const r = await importFromInstagram();
      if (!quiet || r.novos) toast(r.novos ? `${r.novos} publicações novas, ${r.atualizados} atualizadas` : 'Números atualizados');
    } catch (e) { toast(e.message); }
    meta.last = await db.get('settings', 'ig-ultima');
    if (!disposed) load();
  }
  async function onMeta(act) {
    try {
      if (act === 'ligar') await connectInstagram();
      else if (act === 'importar') await runImport(false);
      else if (act === 'retry') { meta.st = null; paint(); await loadMeta(true); }
      else if (act === 'desligar' && confirm('Desligar o Instagram? Os números já guardados ficam.')) { await disconnectInstagram(); meta.st = null; await loadMeta(true); }
    } catch (e) { toast(e.message); }
  }

  async function addFollowers() {
    const last = contas.slice().sort((a, b) => a.date.localeCompare(b.date)).pop();
    const v = prompt('Quantos seguidores tens hoje?', last ? last.followers : '');
    if (v === null) return;
    const n = Number(String(v).replace(/[^\d]/g, ''));
    if (!n) return;
    await db.set('instagram', 'conta:' + today, { date: today, followers: n }); load();
  }

  async function planearSemana() {
    const { out, faltam } = planeia(posts, ritmo, st.wk, ideas, today);
    if (!out.length) { toast(ideas.some((x) => !x.usada) ? 'Não há lugares livres a partir de hoje.' : 'Não tens ideias livres. Junta algumas em Ideias ou no Banco de ideias.'); return; }
    novos = new Set();
    for (const { lugar, idea } of out) {
      const id = newId();
      const cap = idea.caption || [idea.hook, idea.script].filter(Boolean).join('\n\n') || idea.title || '';
      await db.set('instagram', id, { id, date: lugar.date, time: lugar.time, kind: lugar.kind, status: 'Rascunho', caption: cap, image: null, ideia: idea.id });
      await db.set('instagram', 'ideia:' + idea.id, { ...idea, usada: id });
      novos.add(id);
    }
    const guarda = novos; await load(); novos = guarda; paint();
    toast(`${out.length} ${out.length === 1 ? 'publicação colocada' : 'publicações colocadas'}${faltam ? ` · faltam ideias para ${faltam}` : ''}`);
  }

  async function novaIdeiaQ() {
    const inp = main.querySelector('#iq-txt'); const title = inp ? inp.value.trim() : ''; if (!title) { inp && inp.focus(); return; }
    const kind = main.querySelector('[data-qkind].on')?.dataset.qkind || 'Reel'; const id = newId();
    await db.set('instagram', 'ideia:' + id, { id, created: new Date().toISOString(), title, kind, stage: 'ideia', hook: '', script: '', caption: '' });
    await load(); toast('Ideia guardada em «Escolher a ideia»');
  }
  const onClick = (e) => {
    const vai = e.target.closest('[data-pvai]'); if (vai) { e.preventDefault(); const a = document.getElementById('ip-' + vai.dataset.pvai); const r = a && a.closest('details'); if (r) r.open = true; a?.scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
    const t = e.target.closest('button');
    const card = e.target.closest('[data-idea]');
    if (card && !t) { openIdea(ideas.find((x) => x.id === card.dataset.idea)); return; }
    if (t && dlg.contains(t) && toqueFicheiros(t)) return;
    if (!t || !main.contains(t) || dlg.contains(t) || idlg.contains(t) || sdlg.contains(t)) return;
    if (t.dataset.snav) { const n = Number(t.dataset.snav); st.wk = n ? (() => { const d = fromKey(st.wk); d.setDate(d.getDate() + n); return keyOf(d); })() : segundaDe(today); paint(); return; }
    if (t.dataset.sritmo) { ritmoDialog(ritmo, async (r2) => { ritmo = r2.length ? r2 : RITMO_BASE; await db.set('instagram', 'cfg:ritmo', ritmo); toast('Ritmo guardado'); paint(); }); return; }
    if (t.dataset.splan) { planearSemana(); return; }
    if (t.dataset.sslot) { const [d, k, h] = t.dataset.sslot.split('|'); openEditor(null, d); form.kind.value = k; form.time.value = h; return; }
    if (t.dataset.qday) { openEditor(null, t.dataset.qday); return; }
    if (t.dataset.qidea) { openIdea(ideas.find((x) => x.id === t.dataset.qidea)); return; }
    if (t.dataset.qkind) { main.querySelectorAll('[data-qkind]').forEach((b) => { const on = b === t; b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on)); }); return; }
    if (t.dataset.qnova) { novaIdeiaQ(); return; }
    if (toqueFicheiros(t)) return;
    if (t.dataset.ped) { const [c, i] = t.dataset.ped.split('|'); editaProjeto(c, i); return; }
    if (t.dataset.pdoc !== undefined) { projDoc = t.dataset.pdoc; paint(); main.querySelector('.ip-tabs')?.scrollIntoView({ block: 'start' }); return; }
    if (t.dataset.pcopia) { const x = itemPub(t.dataset.pcopia), p = x && postDe(posts, x), c = (p && p.caption) || (x && x.legenda) || ''; navigator.clipboard?.writeText(c).then(() => toast('Legenda copiada'), () => toast('Não consegui copiar')); return; }
    if (t.dataset.pstory) { const g = { ...(projE.stories || {}) }; g[t.dataset.pstory] ? delete g[t.dataset.pstory] : (g[t.dataset.pstory] = 1); guardaProjE({ stories: Object.fromEntries(Object.entries(g).slice(-60)) }); return; }
    if (t.dataset.pefeito) { const g = { ...(projE.efeitos || {}) }; g[t.dataset.pefeito] ? delete g[t.dataset.pefeito] : (g[t.dataset.pefeito] = 1); guardaProjE({ efeitos: g }); return; }
    if (t.dataset.ppubl) { const p = posts.find((x) => x.id === t.dataset.ppubl); if (p) { const s = p.status === 'Publicado' ? 'Agendado' : 'Publicado'; db.set('instagram', p.id, { ...p, status: s, updated: new Date().toISOString() }).then(() => { toast(s === 'Publicado' ? 'Marcada como publicada' : 'Voltou à ordem'); load(); }); } return; }
    if (t.dataset.psim) { aprova(t.dataset.psim); return; }
    if (t.dataset.pnao) { guardaProjE({ aprovar: { ...(projE.aprovar || {}), [t.dataset.pnao]: { r: 'nao', em: today } } }); return; }
    if (t.dataset.pvolta) { desaprova(t.dataset.pvolta); return; }
    if (t.dataset.pvista) { projV = t.dataset.pvista; projDoc = ''; sessionStorage.setItem('fp-ig-proj', projV); paint(); main.querySelector(`[data-pvista="${projV}"]`)?.focus({ preventScroll: true }); return; }
    if (t.dataset.pfiltro !== undefined) { projF = t.dataset.pfiltro; paint(); return; }
    if (t.dataset.pideia) { usarIdeiaProjeto(t.dataset.pideia); return; }
    if (t.dataset.pgancho) { const g = proj.d.ganchos.find((x) => String(x.n) === t.dataset.pgancho); openIdea(null); iform.stage.value = 'gancho'; iform.hook.value = g.t; if (/^Stories/.test(g.g)) iform.kind.value = 'Story'; else if (/^Carross/.test(g.g)) iform.kind.value = 'Carrossel'; return; }
    if (t.dataset.pusado) { const g = { ...(projE.ganchos || {}) }; g[t.dataset.pusado] ? delete g[t.dataset.pusado] : (g[t.dataset.pusado] = today); guardaProjE({ ganchos: g }); return; }
    if (t.dataset.ppend) { const g = { ...(projE.pendentes || {}) }; g[t.dataset.ppend] ? delete g[t.dataset.ppend] : (g[t.dataset.ppend] = today); guardaProjE({ pendentes: g }); return; }
    if (t.dataset.prot) { const f = new Set(feitosHoje(projE, today)), i = Number(t.dataset.prot); f.has(i) ? f.delete(i) : f.add(i); guardaProjE({ rotina: { data: today, feitos: [...f] } }); return; }
    if (t.dataset.mprep) { prepararMissao(t.dataset.mprep); return; }
    if (t.dataset.mperg) { perguntar(t.dataset.mperg); return; }
    if (t.dataset.menvia) { const i = $('#im-txt'); const q = i.value; if (!aPensar) i.value = ''; perguntar(q); return; }
    if (t.dataset.mlimpa) { if (!aPensar && confirm('Limpar a conversa com o mentor?')) { conversa = []; comAnular('Conversa apagada', () => db.set('instagram', 'cfg:mentor-conversa', { msgs: [] })).then(paint); } return; }
    if (t.dataset.mfeita && plano) { const f = new Set(plano.feitas); f.has(t.dataset.mfeita) ? f.delete(t.dataset.mfeita) : f.add(t.dataset.mfeita); plano = { ...plano, feitas: [...f] }; db.set('instagram', 'cfg:mentor:' + segundaDe(today), plano).then(paint); return; }
    if (t.dataset.mlicao) { const f = new Set(licoes.feitas); f.has(t.dataset.mlicao) ? f.delete(t.dataset.mlicao) : f.add(t.dataset.mlicao); licoes = { feitas: [...f] }; db.set('instagram', 'cfg:mentor-licoes', licoes).then(paint); return; }
    if (t.dataset.tab) { st.tab = t.dataset.tab; sessionStorage.setItem('fp-ig-tab', st.tab); paint(); return; }
    if (t.dataset.banco) { bancoDialog(async (x) => { const id = newId(); await db.set('instagram', 'ideia:' + id, { id, created: new Date().toISOString(), stage: 'ideia', script: '', caption: '', ...x }); await load(); toast('Ideia junta'); }); return; }
    if (t.dataset.pilfiltro !== undefined) { pilFiltro = t.dataset.pilfiltro; paint(); return; }
    if (t.dataset.desafio) { const M = marcaDe(marca); M.desafio = { inicio: today, dias: Number(t.dataset.desafio) }; marca = M; db.set('instagram', 'cfg:marca', M).then(() => { toast('Desafio começado: dia 1'); paint(); }); return; }
    if (t.dataset.padd) { const M = leMarca(main.querySelector('.ig-marca'), marca); M.pilares.push({ nome: 'Novo pilar', cor: ['#0a84ff', '#ff2d92', '#00b3a4', '#7c5cff', '#ff375f'][M.pilares.length % 5], topicos: '' }); marca = M; db.set('instagram', 'cfg:marca', M).then(paint); return; }
    if (t.dataset.pdel !== undefined) { const M = leMarca(main.querySelector('.ig-marca'), marca); M.pilares.splice(+t.dataset.pdel, 1); marca = M; comAnular('Pilar apagado', () => db.set('instagram', 'cfg:marca', M)).then(paint); return; }
    if (t.dataset.move && card) { const x = ideas.find((i) => i.id === card.dataset.idea); const ix = ETAPAS.findIndex(([id]) => id === (x.stage || 'ideia')); x.stage = ETAPAS[Math.max(0, Math.min(ETAPAS.length - 1, ix + Number(t.dataset.move)))][0]; db.set('instagram', 'ideia:' + x.id, x).then(load); return; }
    if (t.dataset.ig === 'agendar' && card) { scheduleIdea(ideas.find((x) => x.id === card.dataset.idea)); return; }
    if (t.dataset.ig === 'nova-ideia' || (t.id === 'ig-new' && st.tab === 'ideias')) { openIdea(null); return; }
    if (t.dataset.ig === 'novo-grupo' || (t.id === 'ig-new' && st.tab === 'hashtags')) { openSet(null); return; }
    if (t.dataset.ig === 'seguidores') { addFollowers(); return; }
    if (t.dataset.meta) { onMeta(t.dataset.meta); return; }
    if (t.dataset.editset) { openSet(sets.find((x) => x.id === t.dataset.editset)); return; }
    if (t.dataset.copy) { const x = sets.find((s2) => s2.id === t.dataset.copy); navigator.clipboard?.writeText(x.tags.join(' ')).then(() => toast('Hashtags copiadas'), () => toast(x.tags.join(' '))); return; }
    if (t.dataset.view) { st.view = t.dataset.view; if (st.view === 'mes') st.month = st.day.slice(0, 7); paint(); return; }
    if (t.dataset.nav) { const [y, m] = st.month.split('-').map(Number); const d = new Date(y, m - 1 + Number(t.dataset.nav), 1); st.month = keyOf(d).slice(0, 7); paint(); return; }
    if (t.dataset.dnav) { const d = fromKey(st.day); d.setDate(d.getDate() + Number(t.dataset.dnav)); st.day = keyOf(d); paint(); return; }
    if (t.dataset.day) { st.day = t.dataset.day; st.view = 'dia'; paint(); return; }
    if (t.dataset.id) { openEditor(posts.find((p) => p.id === t.dataset.id)); return; }
    if (t.id === 'ig-new' && st.tab === 'numeros') { st.tab = 'agenda'; sessionStorage.setItem('fp-ig-tab', 'agenda'); paint(); }
    if (t.id === 'ig-new') { openEditor(null, st.view === 'dia' ? st.day : (today.startsWith(st.month) ? today : st.month + '-01')); return; }
    if (t.id === 'ig-add-day') openEditor(null, st.day);
  };
  main.addEventListener('click', onClick);
  let marcaT = null;
  const onMarca = (e) => { const root = main.querySelector('.ig-marca'); if (!root || !root.contains(e.target)) return; const bc = root.querySelector('[data-bioc]'); if (bc && e.target.dataset.mk === 'bio') bc.textContent = e.target.value.length + '/150'; clearTimeout(marcaT); marcaT = setTimeout(() => { marca = leMarca(root, marca); db.set('instagram', 'cfg:marca', marca); }, 500); };
  main.addEventListener('input', onMarca); main.addEventListener('change', onMarca);
  let campT = null;
  const onCamp = (e) => { const wk = e.target.dataset && e.target.dataset.scamp; if (!wk) return; campanhas[wk] = e.target.value; clearTimeout(campT); campT = setTimeout(() => db.set('instagram', 'cfg:campanha:' + wk, { texto: e.target.value.trim() }), 600); };
  main.addEventListener('input', onCamp);
  // arrastar na grelha do Feed troca os dias das duas publicações
  let arrasto = null;
  let arrastoS = null;
  const onDS = (e) => { const sp = e.target.closest && e.target.closest('[data-sdrag]'); if (sp) { arrastoS = sp.dataset.sdrag; e.dataTransfer.effectAllowed = 'move'; sp.classList.add('dragging'); return; } const g = e.target.closest('.ig-g[data-drag]'); if (g) { arrasto = g.dataset.drag; e.dataTransfer.effectAllowed = 'move'; g.classList.add('dragging'); } };
  const onDO = (e) => { if (arrastoS) { const z = e.target.closest('[data-sdrop]'); if (z) { e.preventDefault(); main.querySelectorAll('.isw-alvo').forEach((x) => x !== z && x.classList.remove('isw-alvo')); z.classList.add('isw-alvo'); } return; } if (arrasto && e.target.closest('.ig-g[data-drag]')) e.preventDefault(); };
  const onDE = () => { arrastoS = null; main.querySelectorAll('.isw-alvo, [data-sdrag].dragging').forEach((x) => x.classList.remove('isw-alvo', 'dragging')); arrasto = null; main.querySelectorAll('.ig-g.dragging').forEach((x) => x.classList.remove('dragging')); };
  const onDrop = async (e) => {
    if (arrastoS) {
      const z = e.target.closest('[data-sdrop]'); const id = arrastoS; arrastoS = null; if (!z) return; e.preventDefault();
      const a = posts.find((p) => p.id === id); if (!a) return;
      const [d, h] = z.dataset.sdrop.split('|'); const b = z.dataset.sdrag ? posts.find((p) => p.id === z.dataset.sdrag) : null;
      if (b && b.id === a.id) return;
      if (b) { b.date = a.date; b.time = a.time; await db.set('instagram', b.id, b); }
      a.date = d; a.time = h; if (z.dataset.sslot) a.kind = z.dataset.sslot.split('|')[1];
      await db.set('instagram', a.id, a); toast(b ? 'Trocaste as duas publicações' : 'Publicação mudada'); load(); return;
    } const g = e.target.closest('.ig-g[data-drag]'); if (!arrasto || !g || g.dataset.drag === arrasto) { arrasto = null; return; } e.preventDefault(); const a = posts.find((p) => p.id === arrasto), b = posts.find((p) => p.id === g.dataset.drag); arrasto = null; if (!a || !b) return; [a.date, b.date] = [b.date, a.date]; [a.time, b.time] = [b.time, a.time]; await db.set('instagram', a.id, a); await db.set('instagram', b.id, b); toast('Trocaste os dias'); load(); };
  main.addEventListener('dragstart', onDS); main.addEventListener('dragover', onDO); main.addEventListener('drop', onDrop); main.addEventListener('dragend', onDE);

  $('#ig-file').addEventListener('change', async (e) => {
    const f = e.target.files[0];
    if (f) { imageData = await resizeImage(f); paintPhoto(); }
    e.target.value = '';
  });
  form.caption.addEventListener('input', paintCount);
  $('#ig-ctapick').addEventListener('change', (e) => { const c = marcaDe(marca).ctas[+e.target.value]; if (c) { form.caption.value = form.caption.value.replace(/\s*$/, '') + (form.caption.value.trim() ? '\n\n' : '') + c; paintCount(); } e.target.value = ''; });
  form.status.addEventListener('change', paintResults);
  $('#ig-results').addEventListener('input', paintResults);
  const onKey = (e) => { if (e.target.id === 'im-txt' && e.key === 'Enter') { e.preventDefault(); const q = e.target.value; if (!aPensar) e.target.value = ''; perguntar(q); return; } if (e.target.id === 'iq-txt' && e.key === 'Enter') { e.preventDefault(); novaIdeiaQ(); return; } const card = e.target.closest && e.target.closest('[data-idea]'); if (card && e.target === card && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); openIdea(ideas.find((x) => x.id === card.dataset.idea)); } };
  main.addEventListener('keydown', onKey);
  $('#ig-cancel').addEventListener('click', () => { pendingIdea = null; dlg.close(); });
  $('#ig-del').addEventListener('click', async () => {
    if (!editing || !confirm('Apagar esta publicação?')) return;
    await comAnular('Publicação apagada', () => db.del('instagram', editing.id));
    dlg.close(); load();
  });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!form.reportValidity()) return;
    const { m: _m, ...resto } = editing || {}; // guarda o que o formulário não mostra (ficheiros, nome na página)
    const p = {
      ...resto,
      id: editing ? editing.id : (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2)),
      date: form.date.value, time: form.time.value, kind: form.kind.value, status: form.status.value,
      caption: form.caption.value, image: imageData, pilar: form.pilar.value, updated: new Date().toISOString()
    };
    const m = readMetrics();
    ['skip', 'watch'].forEach((k) => { if (editing && editing.m && editing.m[k] != null && p.status === 'Publicado') m[k] = editing.m[k]; }); // vêm do Metricool, não estão no formulário
    if (Object.keys(m).length) p.m = m; else if (editing && editing.m && p.status !== 'Publicado') p.m = editing.m;
    await db.set('instagram', p.id, p);
    if (pendingIdea && !editing) { await db.del('instagram', 'ideia:' + pendingIdea.id); toast('Ideia agendada'); }
    pendingIdea = null;
    st.day = p.date; st.month = p.date.slice(0, 7);
    dlg.close(); load();
  });

  load();
  return () => { disposed = true; unSync(); main.removeEventListener('click', onClick); main.removeEventListener('keydown', onKey); main.removeEventListener('input', onMarca); main.removeEventListener('change', onMarca); main.removeEventListener('dragstart', onDS); main.removeEventListener('dragover', onDO); main.removeEventListener('drop', onDrop); main.removeEventListener('dragend', onDE); [dlg, idlg, sdlg].forEach((d) => { if (d.open) d.close(); }); };
}
