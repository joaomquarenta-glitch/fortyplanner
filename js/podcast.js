// Podcast: guia em 6 fases para quem começa do zero, a ficha do podcast e o percurso de cada episódio.
// Tudo fica em settings (sincroniza): 'pod-info', 'pod-feito' {fase: [índices]}, 'pod-ep:<id>'.
import { comAnular } from './anular.js';
import { db } from './db.js';
import { vibra } from './toque.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2));
const MES3 = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const hoje = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const dlabel = (k) => { if (!k) return ''; const [, m, d] = k.split('-'); return Number(d) + ' ' + MES3[Number(m) - 1]; };

export const FASES = [
  { id: 'ideia', t: 'Ideia e conceito', d: 'Antes de gravar: do que falas, para quem, e porque te vão ouvir.', items: [
    'Escrever numa só frase do que trata o podcast',
    'Definir o público: quem é e o que procura',
    'Ouvir 5 podcasts parecidos e anotar o que lhes falta',
    'Escolher o formato: sozinho, conversa, entrevistas ou narrativo',
    'Decidir a duração (ex.: 20 a 40 min) e a frequência (semanal, quinzenal)',
    'Escolher o nome e confirmar que ainda não existe outro igual',
    'Fazer uma lista de 10 ideias de episódios'],
  dica: 'Ser constante vale mais do que publicar muito: quinzenal sempre é melhor do que semanal só durante um mês.' },
  { id: 'equip', t: 'Equipamento', d: 'Não precisas de estúdio. Precisas de som limpo.', items: [
    'Microfone dinâmico (USB ou XLR): apanha menos ruído da sala',
    'Auscultadores fechados para te ouvires enquanto gravas',
    'Espuma ou filtro anti-pop no microfone',
    'Uma divisão com tecidos (cortinas, sofá, tapete) para haver menos eco',
    'Gravação de teste ouvida com auscultadores',
    'Se fores fazer vídeo: telemóvel ou câmara na horizontal e luz de frente'],
  dica: 'A sala conta mais do que o microfone. Um telemóvel com microfone de lapela chega para os primeiros episódios.' },
  { id: 'grav', t: 'Gravação e edição', d: 'Gravar bem poupa horas de edição.', items: [
    'Escolher o programa: Audacity (grátis), Descript ou o editor do Spotify for Creators',
    'Para entrevistas à distância: uma app que grave cada pessoa no seu aparelho (ex.: Riverside)',
    'Gravar 30 s de silêncio da sala, para limpar o ruído depois',
    'Cortar pausas longas, repetições e partes que não interessam',
    'Acertar o volume para cerca de −16 LUFS (o nível habitual dos podcasts)',
    'Exportar em MP3 (128 kbps chega para voz)',
    'Guardar o projeto e o ficheiro final em dois sítios'],
  dica: 'Tem um guião com os pontos principais, não um texto para ler: soa mais natural.' },
  { id: 'ident', t: 'Identidade', d: 'O que as pessoas veem e ouvem antes de carregar em ouvir.', items: [
    'Capa quadrada de 3000 × 3000 px, que se leia bem em pequeno',
    'Descrição do podcast em 2 ou 3 frases, com as palavras que as pessoas procuram',
    'Música de abertura com licença (ou nenhuma música)',
    'Genérico de entrada curto, com menos de 30 s',
    'Uma despedida igual em todos os episódios',
    'Decidir se usas o teu Instagram ou crias um @ para o podcast'],
  dica: 'Testa a capa do tamanho de um selo: se não perceberes o nome, simplifica.' },
  { id: 'pub', t: 'Publicação', d: 'Um alojamento cria o feed que leva o podcast a todas as apps.', items: [
    'Criar conta num alojamento (o Spotify for Creators é grátis e aceita vídeo)',
    'Ter 3 episódios prontos antes de lançar',
    'Escrever título, descrição e categoria de cada episódio',
    'Enviar o feed RSS para o Apple Podcasts Connect',
    'Ligar também ao YouTube e à Amazon Music',
    'Escolher um dia e uma hora fixos para publicar'],
  dica: 'Lançar com 3 episódios dá a quem chega mais razões para seguir.' },
  { id: 'div', t: 'Divulgação', d: 'Um episódio só é ouvido se as pessoas souberem dele.', items: [
    'Cortar 2 ou 3 clipes verticais de cada episódio para Reels',
    'Agendar o anúncio do lançamento na secção Instagram',
    'Pedir aos convidados que partilhem o episódio',
    'Pedir avaliações e comentários no fim de cada episódio',
    'Ver as estatísticas ao fim de 4 semanas e ajustar'],
  dica: 'O melhor minuto do episódio é o teu melhor anúncio.' }
];
export const ESTADOS = [['ideia', 'Ideia'], ['guiao', 'Guião'], ['gravado', 'Gravado'], ['editado', 'Editado'], ['publicado', 'Publicado']];
const ESTRUTURA = 'Gancho (30 s): porque vale a pena ouvir\nApresentação e convidado\nPonto 1:\nPonto 2:\nPonto 3:\nResumo\nDespedida e pedido (seguir, avaliar, partilhar)';
const FORMATOS = ['Sozinho', 'Conversa', 'Entrevistas', 'Narrativo'];
const FREQS = ['Semanal', 'Quinzenal', 'Mensal'];

export function renderPodcast(main) {
  let disposed = false;
  let info = {}, feito = {}, eps = [];
  const st = { tab: sessionStorage.getItem('fp-pod-tab') || 'guia', aberta: null };
  main.innerHTML = `<div class="pc">
    <div class="page-head">
      <div><h1 class="title">Podcast</h1><div class="subtitle">Tudo o que precisas para lançar o teu podcast, passo a passo.</div></div>
      <div class="wk-head-actions">
        <div class="seg" role="tablist" aria-label="Vista">${[['guia', 'Guia'], ['episodios', 'Episódios']].map(([v, l]) => `<button role="tab" data-tab="${v}">${l}</button>`).join('')}</div>
        <button class="btn" id="pc-new">Novo episódio</button>
      </div>
    </div>
    <div id="pc-body"></div>
  </div>
  <div class="toast" id="pc-toast" role="status" aria-live="polite"></div>`;
  const $ = (s) => main.querySelector(s);
  const toast = (m) => { const t = $('#pc-toast'); if (!t) return; t.textContent = m; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 2400); };

  async function load() {
    const all = await db.all('settings').catch(() => []);
    if (disposed) return;
    const m = new Map(all);
    info = m.get('pod-info') || {};
    feito = m.get('pod-feito') || {};
    eps = all.filter(([k]) => String(k).startsWith('pod-ep:')).map(([, v]) => v).sort((a, b) => (a.n || 999) - (b.n || 999) || String(a.created).localeCompare(String(b.created)));
    paint();
  }

  const feitos = (f) => (feito[f.id] || []).filter((i) => i < f.items.length);
  const total = () => FASES.reduce((s, f) => s + f.items.length, 0);
  const totalFeito = () => FASES.reduce((s, f) => s + feitos(f).length, 0);
  const faseAtual = () => FASES.find((f) => feitos(f).length < f.items.length);

  function ring(pct) {
    const R = 44, C = 2 * Math.PI * R;
    return `<svg viewBox="0 0 104 104" class="pc-ring" aria-hidden="true"><circle cx="52" cy="52" r="${R}" class="ring-bg"/><circle cx="52" cy="52" r="${R}" class="pc-ring-fg" stroke-dasharray="${(pct / 100 * C).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 52 52)"/><text x="52" y="58" text-anchor="middle">${pct}%</text></svg>`;
  }

  function guia() {
    const pct = Math.round(totalFeito() / total() * 100);
    const atual = faseAtual();
    if (!st.aberta) st.aberta = atual ? atual.id : FASES[0].id;
    const pub = eps.filter((e) => e.status === 'publicado').length;
    const chips = [info.formato, info.freq, info.duracao ? info.duracao + ' min' : ''].filter(Boolean);
    return `<section class="card pc-hero">
        <div class="pc-hero-mic" aria-hidden="true"><span></span><span></span><span></span></div>
        <div class="pc-hero-t">
          <span class="eyebrow">A ficha do podcast</span>
          <h2>${info.nome ? esc(info.nome) : 'O meu podcast'}</h2>
          <p>${info.frase ? esc(info.frase) : 'Ainda sem descrição. Em que frase cabe o teu podcast?'}</p>
          ${chips.length || info.publico ? `<div class="pc-chips">${chips.map((c) => `<span>${esc(c)}</span>`).join('')}${info.publico ? `<span>Para: ${esc(info.publico)}</span>` : ''}</div>` : ''}
          <button class="btn small" id="pc-info">${info.nome ? 'Editar a ficha' : 'Preencher a ficha'}</button>
        </div>
        <div class="pc-hero-r">${ring(pct)}<span>${atual ? 'Agora: <b>' + esc(atual.t) + '</b>' : '<b>Pronto para lançar!</b>'}</span><small>${pub ? pub + (pub === 1 ? ' episódio publicado' : ' episódios publicados') : eps.length ? eps.length + (eps.length === 1 ? ' episódio em curso' : ' episódios em curso') : 'Ainda sem episódios'}</small></div>
      </section>
      <ol class="pc-fases">${FASES.map((f, i) => {
        const fe = feitos(f); const ok = fe.length === f.items.length; const open = st.aberta === f.id;
        return `<li class="card pc-fase${ok ? ' ok' : ''}${atual && atual.id === f.id ? ' atual' : ''}${open ? ' open' : ''}">
          <button class="pc-fase-h" data-fase="${f.id}" aria-expanded="${open}"><span class="pc-n">${ok ? '✓' : i + 1}</span><span class="pc-fase-t"><b>${f.t}</b><small>${f.d}</small></span><span class="pc-fase-c">${fe.length}/${f.items.length}</span></button>
          <div class="pc-pbar"><i style="--p:${fe.length / f.items.length * 100}%"></i></div>
          ${open ? `<ul class="pc-items">${f.items.map((it, j) => `<li><label class="pc-item"><input type="checkbox" data-item="${f.id}:${j}" ${fe.includes(j) ? 'checked' : ''}><span>${esc(it)}</span></label></li>`).join('')}</ul>
          <p class="pc-dica"><b>Dica</b> ${esc(f.dica)}</p>
          ${f.id === 'ideia' ? '<button class="btn ghost small" data-goto="episodios">Escrever ideias de episódios</button>' : ''}${f.id === 'div' ? '<a class="btn ghost small" href="#/instagram">Abrir o Instagram</a>' : ''}` : ''}
        </li>`;
      }).join('')}</ol>`;
  }

  function episodios() {
    const prox = eps.filter((e) => e.status !== 'publicado' && e.date).sort((a, b) => a.date.localeCompare(b.date))[0];
    return `<div class="pc-ep-top"><span>${eps.length ? `${eps.length} ${eps.length === 1 ? 'episódio' : 'episódios'}${prox ? ` · próximo a sair: <b>${esc(prox.title)}</b>, ${dlabel(prox.date)}` : ''}` : 'Cada episódio passa por 5 fases, da ideia à publicação. Começa por juntar ideias.'}</span></div>
      <div class="pc-board">${ESTADOS.map(([s, l], i) => {
        const list = eps.filter((e) => (e.status || 'ideia') === s);
        return `<section class="card pc-col" data-col="${s}"><h2 class="pc-col-h"><span>${l}</span><em>${list.length}</em></h2>
          ${list.map((e) => `<article class="pc-ep${e.date && e.date < hoje() && s !== 'publicado' ? ' late' : ''}"><button class="pc-ep-b" data-ep="${e.id}"><small>${e.n ? 'Ep. ' + e.n : 'Sem número'}${e.date ? ' · ' + dlabel(e.date) : ''}</small><b>${esc(e.title || 'Sem título')}</b>${e.guest ? `<span>com ${esc(e.guest)}</span>` : ''}</button>
            <span class="pc-ep-mv">${i ? `<button data-mv="${e.id}" data-d="-1" aria-label="Voltar a ${ESTADOS[i - 1][1]}">‹</button>` : ''}${i < ESTADOS.length - 1 ? `<button data-mv="${e.id}" data-d="1" aria-label="Passar a ${ESTADOS[i + 1][1]}">›</button>` : ''}</span></article>`).join('') || (s === 'ideia' ? '<button class="pc-add" data-novo="1">+ Nova ideia</button>' : '<p class="pc-empty">Nada aqui.</p>')}
        </section>`;
      }).join('')}</div>`;
  }

  function paint() {
    if (disposed) return;
    main.querySelectorAll('[data-tab]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === st.tab)));
    $('#pc-body').innerHTML = st.tab === 'guia' ? guia() : episodios();
  }

  function shell(title, body) {
    const d = document.createElement('dialog'); d.className = 'ig-dialog card lx-dialog pc-dlg'; d.setAttribute('aria-label', title);
    d.innerHTML = `<form method="dialog" class="lx-cf" autocomplete="off"><h2>${esc(title)}</h2>${body}</form>`;
    document.body.appendChild(d); d.addEventListener('close', () => setTimeout(() => d.remove(), 300)); d.showModal(); return d;
  }

  function openInfo() {
    const d = shell('A ficha do podcast', `
      <label>Nome<input name="nome" maxlength="60" value="${esc(info.nome)}" placeholder="Ex.: Conversas de Quarenta"></label>
      <label>Numa frase, do que trata<textarea name="frase" rows="2" maxlength="200" placeholder="Ex.: Conversas com quem mudou de vida depois dos 40.">${esc(info.frase)}</textarea></label>
      <label>Para quem é<input name="publico" maxlength="80" value="${esc(info.publico)}" placeholder="Ex.: quem quer recomeçar"></label>
      <div class="row2"><label>Formato<select name="formato"><option value="">Escolher</option>${FORMATOS.map((x) => `<option${info.formato === x ? ' selected' : ''}>${x}</option>`).join('')}</select></label>
      <label>Frequência<select name="freq"><option value="">Escolher</option>${FREQS.map((x) => `<option${info.freq === x ? ' selected' : ''}>${x}</option>`).join('')}</select></label></div>
      <label>Duração habitual (minutos)<input name="duracao" type="number" min="1" max="300" value="${esc(info.duracao)}"></label>
      <div class="ig-dlg-actions"><span class="spacer"></span><button type="button" class="btn ghost" data-a="cancel">Cancelar</button><button type="submit" class="btn">Guardar</button></div>`);
    const f = d.querySelector('form');
    d.addEventListener('click', (e) => { if (e.target.closest('[data-a="cancel"]')) d.close(); });
    f.addEventListener('submit', async (e) => {
      e.preventDefault();
      info = { nome: f.nome.value.trim(), frase: f.frase.value.trim(), publico: f.publico.value.trim(), formato: f.formato.value, freq: f.freq.value, duracao: f.duracao.value ? Number(f.duracao.value) : '' };
      await db.set('settings', 'pod-info', info); d.close(); toast('Ficha guardada.'); paint();
    });
  }

  function openEp(ep) {
    const proxN = Math.max(0, ...eps.map((e) => Number(e.n) || 0)) + 1;
    const x = ep || { n: proxN, status: 'ideia', title: '', guest: '', date: '', dur: '', notes: '' };
    const d = shell(ep ? 'Episódio' : 'Novo episódio', `
      <div class="row2"><label>Número<input name="n" type="number" min="0" max="9999" value="${esc(x.n)}"></label><label>Fase<select name="status">${ESTADOS.map(([v, l]) => `<option value="${v}"${(x.status || 'ideia') === v ? ' selected' : ''}>${l}</option>`).join('')}</select></label></div>
      <label>Título<input name="title" maxlength="120" required value="${esc(x.title)}" placeholder="Ex.: Recomeçar aos 40"></label>
      <div class="row2"><label>Convidado<input name="guest" maxlength="80" value="${esc(x.guest)}" placeholder="Opcional"></label><label>Publicar a<input name="date" type="date" value="${esc(x.date)}"></label></div>
      <label class="pc-notes-l"><span>Guião e notas <button type="button" class="link-btn" data-a="estrutura">Usar a estrutura base</button></span><textarea name="notes" rows="8" maxlength="8000" placeholder="Os pontos principais, perguntas para o convidado, ligações…">${esc(x.notes)}</textarea></label>
      <div class="ig-dlg-actions">${ep ? '<button type="button" class="btn danger" data-a="del">Apagar</button>' : ''}<span class="spacer"></span><button type="button" class="btn ghost" data-a="cancel">Cancelar</button><button type="submit" class="btn">Guardar</button></div>`);
    const f = d.querySelector('form');
    d.addEventListener('click', async (e) => {
      const a = e.target.closest('[data-a]')?.dataset.a;
      if (a === 'cancel') d.close();
      if (a === 'estrutura') { f.notes.value = f.notes.value.trim() ? f.notes.value.trim() + '\n\n' + ESTRUTURA : ESTRUTURA; f.notes.focus(); }
      if (a === 'del' && confirm('Apagar este episódio?')) { await comAnular('Episódio apagado', () => db.del('settings', 'pod-ep:' + ep.id)); d.close(); load(); }
    });
    f.addEventListener('submit', async (e) => {
      e.preventDefault();
      const nx = { ...(ep || { id: uid(), created: new Date().toISOString() }), n: f.n.value ? Number(f.n.value) : '', status: f.status.value, title: f.title.value.trim(), guest: f.guest.value.trim(), date: f.date.value, notes: f.notes.value };
      if (nx.status === 'publicado' && ep?.status !== 'publicado') { nx.published = hoje(); vibra('feito'); }
      await db.set('settings', 'pod-ep:' + nx.id, nx); d.close(); toast(ep ? 'Guardado.' : 'Episódio criado.'); load();
    });
    if (!ep) f.title.focus();
  }

  const onClick = async (e) => {
    const b = e.target.closest('button'); if (!b || !main.contains(b)) return;
    if (b.dataset.tab || b.dataset.goto) { st.tab = b.dataset.tab || b.dataset.goto; sessionStorage.setItem('fp-pod-tab', st.tab); paint(); return; }
    if (b.id === 'pc-new' || b.dataset.novo) { openEp(); return; }
    if (b.id === 'pc-info') { openInfo(); return; }
    if (b.dataset.fase) { st.aberta = st.aberta === b.dataset.fase ? '' : b.dataset.fase; paint(); return; }
    if (b.dataset.ep) { openEp(eps.find((x) => x.id === b.dataset.ep)); return; }
    if (b.dataset.mv) {
      const ep = eps.find((x) => x.id === b.dataset.mv); const i = ESTADOS.findIndex(([s]) => s === (ep.status || 'ideia'));
      const j = Math.max(0, Math.min(ESTADOS.length - 1, i + Number(b.dataset.d)));
      ep.status = ESTADOS[j][0];
      if (ep.status === 'publicado') { ep.published = hoje(); vibra('feito'); toast('Publicado! Agora corta um clipe para os Reels.'); }
      await db.set('settings', 'pod-ep:' + ep.id, ep); paint();
    }
  };
  const onChange = async (e) => {
    const c = e.target; if (!c.dataset.item) return;
    const [fid, j] = c.dataset.item.split(':'); const n = Number(j);
    const set = new Set(feito[fid] || []); c.checked ? set.add(n) : set.delete(n);
    feito = { ...feito, [fid]: [...set].sort((a, b) => a - b) };
    await db.set('settings', 'pod-feito', feito);
    const f = FASES.find((x) => x.id === fid);
    if (c.checked && feitos(f).length === f.items.length) { vibra('feito'); toast(`Fase «${f.t}» concluída!`); const nx = faseAtual(); if (nx) st.aberta = nx.id; } else if (c.checked) vibra('leve');
    paint();
  };
  main.addEventListener('click', onClick);
  main.addEventListener('change', onChange);
  load();
  return () => { disposed = true; main.removeEventListener('click', onClick); main.removeEventListener('change', onChange); };
}
