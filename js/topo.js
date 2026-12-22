// O menu de cima, no computador: grupos de secções que abrem um painel de letras grandes, com ações
// rápidas e o que se passa agora em cada grupo. No telemóvel nada disto se vê (fica a barra de baixo).
// O painel «Tudo» guarda a lista completa pela ordem escolhida em «Organizar», e as definições.
import { db } from './db.js';
import { visiveis } from './menu.js';
import { re, SECCAO } from './reais.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = (n) => String(n).padStart(2, '0');
const keyOf = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const dias = (k) => { const [y, m, d] = k.split('-').map(Number), h = new Date(); return Math.round((new Date(y, m - 1, d) - new Date(h.getFullYear(), h.getMonth(), h.getDate())) / 864e5); };
const quando = (n) => (n === 0 ? 'hoje' : n === 1 ? 'amanhã' : `daqui a ${n} dias`);
const conta = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
const linhas = async (s) => (await db.all(s).catch(() => [])).filter(([, v]) => v);
const vals = async (s, p = '') => (await linhas(s)).filter(([k]) => String(k).startsWith(p)).map(([, v]) => v);

// A fotografia do painel: a da secção em que o rato está.
const FOTO = { ...SECCAO, inicio: 'lisboa-dia', diario: 'escrever' };
const fotoDe = (s) => re(FOTO[s] || 'lisboa-dia', 'mini');

// Cada ligação: [nome, secção, separador]. Cada ação: [nome, secção, botão a carregar, separador] ou [nome, atalho].
const GRUPOS = [
  { id: 'dia', nome: 'O meu dia', secs: ['inicio', 'calendario', 'revisao', 'mente', 'sonhos'],
    links: [['Início', 'inicio'], ['Calendário', 'calendario'], ['Revisão', 'revisao'], ['A minha mente', 'mente'], ['Sonhos', 'sonhos']],
    acoes: [['Novo evento', { atalho: 'evento' }], ['Despejar a cabeça', { atalho: 'cabeca' }], ['Novo hábito', 'inicio', '[data-new="habito"]'], ['Novo post-it', 'inicio', '#in-note-new'], ['Novo sonho', 'sonhos', '#sn-new']],
    async agora() {
      const hoje = keyOf(new Date()), am = new Date(); am.setDate(am.getDate() + 1);
      const { loadEventos, eventosDoDia, horaTxt } = await import('./eventos.js');
      const evs = await loadEventos(), eh = eventosDoDia(evs, hoje), ea = eventosDoDia(evs, keyOf(am));
      const t = (await vals('trabalho')).filter((x) => x.status !== 'done' && (x.plan || x.due || x.assigned || '9') <= hoje).length;
      return [t ? conta(t, 'tarefa', 'tarefas') + ' para hoje' : 'Sem tarefas pendentes', eh.length ? `Hoje: ${eh[0].title}, ${horaTxt(eh[0]).toLowerCase()}` : 'Sem eventos hoje', ea.length ? conta(ea.length, 'evento', 'eventos') + ' amanhã' : 'Sem eventos amanhã'];
    } },
  { id: 'diario', nome: 'Diário', secs: ['diario'], links: [['Escrever hoje', 'diario']], acoes: [],
    async agora() {
      const { palavras } = await import('./cofre.js'), hoje = keyOf(new Date()), r = await db.resumos('diario').catch(() => []);
      const n = palavras((r.find(([k]) => k === hoje) || [])[1] || {}) || 0, ano = r.filter(([k, v]) => String(k).startsWith(hoje.slice(0, 4)) && palavras(v) > 0).length;
      return [n ? conta(n, 'palavra', 'palavras') + ' hoje' : 'A página de hoje está em branco', conta(ano, 'dia escrito', 'dias escritos') + ' este ano'];
    } },
  { id: 'trabalho', nome: 'Trabalho', secs: ['trabalho', 'reunioes', 'podcast'],
    links: [['Tarefas', 'trabalho'], ['Reuniões', 'reunioes'], ['Podcast', 'podcast']],
    acoes: [['Nova tarefa', 'trabalho', '#wk-add'], ['Novo episódio', 'podcast', '#pc-new']],
    async agora() {
      const hoje = keyOf(new Date()), t = (await vals('trabalho')).filter((x) => x.status !== 'done');
      const alta = t.filter((x) => x.priority === 'Alta').length, atr = t.filter((x) => x.due && x.due < hoje).length;
      return [t.length ? conta(t.length, 'tarefa aberta', 'tarefas abertas') : 'Sem tarefas abertas', alta ? alta + ' de prioridade alta' : 'Nenhuma de prioridade alta', atr ? conta(atr, 'atrasada', 'atrasadas') : 'Nenhuma atrasada'];
    } },
  { id: 'instagram', nome: 'Instagram', secs: ['instagram'],
    links: [['Agenda', 'instagram', 'agenda'], ['Semana', 'instagram', 'semana'], ['Ideias', 'instagram', 'ideias'], ['Mentor', 'instagram', 'mentor'], ['Projeto', 'instagram', 'projeto']],
    acoes: [['Nova publicação', 'instagram', '#ig-new'], ['Ver os números', 'instagram', '', 'numeros']],
    async agora() {
      const hoje = keyOf(new Date()), p = (await linhas('instagram')).filter(([k]) => !String(k).includes(':')).map(([, v]) => v).filter((x) => x.date >= hoje && x.status !== 'Publicado').sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
      return p.length ? [`${p[0].kind || 'Publicação'} ${quando(dias(p[0].date))}, às ${p[0].time}`, conta(p.length, 'publicação', 'publicações') + ' por sair'] : ['Nada agendado'];
    } },
  { id: 'familia', nome: 'Família', secs: ['familia', 'herois'],
    links: [['Contactos', 'familia'], ['Heróis', 'herois', 'livro'], ['Entrevistas', 'herois', 'entrevistas']],
    acoes: [['Novo contacto', 'familia', '#fam-new']],
    async agora() {
      const h = new Date(), hoje = new Date(h.getFullYear(), h.getMonth(), h.getDate());
      const f = await vals('familia'), a = f.filter((c) => c.bDay && c.bMonth).map((c) => { let d = new Date(hoje.getFullYear(), c.bMonth - 1, c.bDay); if (d < hoje) d = new Date(hoje.getFullYear() + 1, c.bMonth - 1, c.bDay); return [c.name, dias(keyOf(d))]; }).sort((x, y) => x[1] - y[1]).slice(0, 2);
      return a.length ? a.map(([n, d]) => `${n} faz anos ${quando(d)}`) : [f.length ? conta(f.length, 'contacto', 'contactos') : 'Ainda sem contactos'];
    } },
  { id: 'casa', nome: 'Casa', secs: ['casa'],
    links: [['Rotinas', 'casa', 'rotinas'], ['Refeições e treino', 'casa', 'semana'], ['Compras', 'casa', 'compras'], ['Projetos', 'casa', 'projetos']],
    acoes: [['Juntar às compras', 'casa', '#cs-comp-add [name=t]', 'compras'], ['Novo projeto', 'casa', '[data-a="novoproj"]', 'projetos']],
    async agora() {
      const S = new Map(await linhas('settings')), r = (S.get('casa-rot') || {}).diaria || [], ok = S.get('casa-ok:d:' + keyOf(new Date())) || [], c = (S.get('casa-compras') || []).filter((x) => !x.ok).length;
      return [r.length ? `${r.filter((x) => ok.includes(x.id)).length} de ${r.length} rotinas de hoje` : '', c ? conta(c, 'artigo por comprar', 'artigos por comprar') : 'Lista de compras vazia'];
    } },
  { id: 'saude', nome: 'Saúde', secs: ['saude', 'relaxar', 'religiao'],
    links: [['Medicação', 'saude', 'meds'], ['Consultas', 'saude', 'consultas'], ['Relatórios', 'saude', 'docs'], ['Relaxar', 'relaxar'], ['Religião', 'religiao']],
    acoes: [['Marcar consulta', 'saude', '[data-new="consulta"]', 'consultas'], ['Juntar medicamento', 'saude', '[data-new="med"]', 'meds'], ['Juntar relatório', 'saude', '[data-new="doc"]', 'docs']],
    async agora() {
      const a = await (await import('./saude.js')).saudeAlerts(), c = a.consultas[0];
      return [a.late.length ? conta(a.late.length, 'toma', 'tomas') + ' por marcar' : 'Medicação em dia', c ? `Consulta ${quando(dias(c.date))}, às ${c.time}` : 'Sem consultas nos próximos dias'];
    } },
  { id: 'dinheiro', nome: 'Dinheiro', secs: ['dinheiro'],
    links: [['Mês', 'dinheiro', 'mes'], ['Orçamento', 'dinheiro', 'orcamento'], ['Contas fixas', 'dinheiro', 'contas'], ['Poupanças', 'dinheiro', 'poupancas'], ['Ano', 'dinheiro', 'ano']],
    acoes: [['Registar despesa', { atalho: 'despesa' }], ['Importar extrato', 'dinheiro', '#din-extrato', 'mes']],
    async agora() {
      if (localStorage.getItem('fp-din-hide') === '1') return ['Valores escondidos'];
      const { resumoMes, eur } = await import('./dinheiro.js'), r = await resumoMes();
      return [`Este mês gastaste ${eur(r.des, false)}`, r.orcTot ? `Orçamento de ${eur(r.orcTot, false)}` : ''];
    } },
  { id: 'lazer', nome: 'Lazer', secs: ['filmes', 'musica', 'livros', 'festivais'],
    links: [['Filmes e séries', 'filmes'], ['Música', 'musica'], ['Livros', 'livros'], ['Festivais', 'festivais']],
    acoes: [['Ver o que está em cartaz', 'filmes', '', 'cartaz'], ['Canção do dia', 'musica', '', 'dias'], ['Adicionar livro', 'livros', '#lv-add']],
    async agora() {
      const l = (await vals('livros')).find((b) => b.status === 'a-ler' && b.title), { estadoDe } = await import('./episodios.js');
      const v = (await vals('cinema', 'sv:')).filter((x) => !x.removed && !x.oculto && estadoDe(x) === 'aver').length;
      return [l ? `A ler «${l.title}»` : 'Nenhum livro a meio', v ? conta(v, 'série ou filme a meio', 'séries e filmes a meio') : ''];
    } },
  { id: 'memorias', nome: 'Memórias', secs: ['fotografia', 'viagens', 'herois'],
    links: [['Fotografia', 'fotografia'], ['Viagens', 'viagens'], ['Heróis', 'herois', 'livro']],
    acoes: [['Nova viagem', 'viagens', '[data-novo="marcada"]'], ['Juntar sonho de viagem', 'viagens', '[data-novo="sonho"]']],
    async agora() {
      const hoje = keyOf(new Date()), v = (await vals('viagens')).filter((x) => x.inicio && x.inicio >= hoje).sort((a, b) => a.inicio.localeCompare(b.inicio))[0];
      return [v ? `${v.destino} ${quando(dias(v.inicio))}` : 'Nenhuma viagem marcada'];
    } }
];

// Para o rodapé do Início: os mesmos grupos, só com o que está à vista e uma ligação por secção.
export function gruposVisiveis() {
  const v = new Set(visiveis()), ja = new Set();
  return GRUPOS.map((g) => ({ nome: g.nome, links: g.links.filter((l) => v.has(l[1]) && !ja.has(l[1]) && ja.add(l[1])) })).filter((g) => g.links.length);
}

// Vai a uma secção e, lá dentro, ao separador e ao botão pedidos. Se a secção estiver trancada, espera pelo código.
let pedido = 0;
export async function abreEm(sec, { sel = '', tab = '' } = {}) {
  const este = ++pedido, main = document.getElementById('main'), hash = '#/' + sec;
  if (location.hash !== hash) location.hash = hash; else scrollTo({ top: 0 });
  if (!sel && !tab) return;
  const espera = async (s) => {
    for (let t = 0; t < 60;) {
      if (este !== pedido || location.hash !== hash) return null;
      const el = [...main.querySelectorAll(s)].find((e) => e.offsetParent);
      if (el) return el;
      if (!main.querySelector('.lock-card')) t++;
      await new Promise((r) => setTimeout(r, 100));
    }
    return null;
  };
  await new Promise((r) => setTimeout(r, 60)); // a secção antiga já saiu
  if (tab) { const b = await espera(`[role="tab"][data-tab="${tab}"]`); if (!b) return; if (b.getAttribute('aria-selected') !== 'true') b.click(); }
  if (!sel) return;
  const b = await espera(sel); if (!b) return;
  b.scrollIntoView({ block: 'center' });
  if (!b.matches('input, textarea')) { b.click(); return; }
  b.focus();
  setTimeout(() => { if (este === pedido && !b.isConnected && document.activeElement === document.body) espera(sel).then((x) => x && x.focus()); }, 500); // a secção redesenhou-se entretanto
}

export function initTopo() {
  const barra = document.getElementById('topo'), grupos = document.getElementById('tp-grupos'), painel = document.getElementById('tp-painel');
  const cols = document.getElementById('tp-cols'), veu = document.getElementById('tp-veu'), tudo = document.getElementById('tp-tudo'), nav = document.getElementById('nav');
  let aberto = null, tm = 0, quieto = false, vez = 0;
  const PC = matchMedia('(min-width: 861px)');
  const vis = () => new Set(visiveis());
  const secAtual = () => (location.hash.replace(/^#\/?/, '') || 'inicio').split('/')[0];

  // Um grupo sem secções à vista desaparece; o ponto vermelho das secções passa para o grupo.
  let html = '';
  function pinta() {
    const v = vis(), atual = secAtual(), pontos = new Set([...nav.querySelectorAll('a.has-dot')].map((a) => a.dataset.id));
    const gs = GRUPOS.filter((g) => g.secs.some((s) => v.has(s)));
    const h = gs.map((g) => `<button class="tp-b" type="button" data-grupo="${g.id}" aria-controls="tp-painel">${g.nome}</button>`).join('');
    if (h !== html) { html = h; grupos.innerHTML = h; }
    gs.forEach((g) => {
      const b = grupos.querySelector(`[data-grupo="${g.id}"]`);
      b.classList.toggle('atual', g.secs.includes(atual) && gs.find((x) => x.secs.includes(atual)) === g);
      b.classList.toggle('tem-ponto', g.secs.some((s) => pontos.has(s)));
      b.setAttribute('aria-expanded', String(aberto === g.id));
    });
    tudo.setAttribute('aria-expanded', String(aberto === 'tudo'));
  }

  function mostra(id) {
    clearTimeout(tm);
    if (aberto === id || !PC.matches) return;
    aberto = id; const este = ++vez;
    painel.classList.toggle('tudo', id === 'tudo');
    if (id !== 'tudo') {
      const g = GRUPOS.find((x) => x.id === id), v = vis();
      const link = (t, i) => (v.has(t[1]) ? `<li><a href="#/${t[1]}" data-l="${i}">${t[0]}</a></li>` : '');
      const acao = (t, i) => (typeof t[1] !== 'string' || v.has(t[1]) ? `<li><button type="button" data-ac="${i}">${t[0]}</button></li>` : '');
      const ac = g.acoes.map(acao).join('');
      cols.innerHTML = `<div class="tp-g"><h2>Abrir ${esc(g.nome)}</h2><ul>${g.links.map(link).join('')}</ul></div><div>${ac ? `<h2>Ações rápidas</h2><ul>${ac}</ul>` : ''}</div><div class="tp-agora"><h2>Agora</h2><ul></ul></div><div class="tp-foto" aria-hidden="true">${fotoDe(g.links[0][1])}</div>`;
      cols.scrollTop = 0;
      g.agora().then((ls) => { if (este === vez) cols.querySelector('.tp-agora ul').innerHTML = ls.filter(Boolean).map((l) => `<li>${esc(l)}</li>`).join(''); }).catch(() => { if (este === vez) cols.querySelector('.tp-agora').remove(); });
    }
    painel.classList.add('on'); veu.classList.add('on');
    pinta();
  }
  const troca = (e) => { const a = e.target.closest('#tp-cols .tp-g a'), f = cols.querySelector('.tp-foto'); if (!a || !f) return; const s = a.getAttribute('href').slice(2); if (f.dataset.s !== s) { f.dataset.s = s; f.innerHTML = fotoDe(s); } };
  cols.addEventListener('pointerover', troca); cols.addEventListener('focusin', troca);
  function fecha(foco) {
    clearTimeout(tm); if (!aberto) return;
    const b = aberto === 'tudo' ? tudo : grupos.querySelector(`[data-grupo="${aberto}"]`);
    aberto = null; vez++;
    painel.classList.remove('on'); veu.classList.remove('on'); pinta();
    if (foco && b) b.focus();
  }

  grupos.addEventListener('pointerover', (e) => {
    const b = e.target.closest('[data-grupo]'); if (!b || e.pointerType !== 'mouse' || quieto) return;
    clearTimeout(tm); tm = setTimeout(() => mostra(b.dataset.grupo), aberto ? 40 : 140);
  });
  // Rato: carregar vai para a primeira secção do grupo. Dedo ou teclado: abre e fecha o painel.
  grupos.addEventListener('click', (e) => {
    const b = e.target.closest('[data-grupo]'); if (!b) return;
    const id = b.dataset.grupo;
    if (e.detail && e.pointerType === 'mouse') { const v = vis(), s = GRUPOS.find((g) => g.id === id).secs.find((x) => v.has(x)); quieto = true; fecha(); abreEm(s); return; }
    if (aberto === id) fecha(); else mostra(id);
  });
  tudo.addEventListener('click', () => (aberto === 'tudo' ? fecha() : mostra('tudo')));
  barra.addEventListener('pointerleave', (e) => { quieto = false; if (e.pointerType !== 'mouse') return; clearTimeout(tm); if (aberto && !barra.querySelector('select:focus')) tm = setTimeout(fecha, 180); });
  painel.addEventListener('pointerenter', () => clearTimeout(tm));
  veu.addEventListener('click', () => fecha());
  cols.addEventListener('click', (e) => {
    const g = GRUPOS.find((x) => x.id === aberto), a = e.target.closest('a[data-l]'), b = e.target.closest('[data-ac]'); if (!g || (!a && !b)) return;
    if (a && (e.ctrlKey || e.metaKey || e.shiftKey)) return; // noutro separador do navegador
    e.preventDefault(); quieto = true; fecha();
    if (a) { const [, sec, tab] = g.links[a.dataset.l]; abreEm(sec, { tab }); return; }
    const [, sec, sel, tab] = g.acoes[b.dataset.ac];
    if (sec.atalho) import('./atalhos.js').then((m) => m.runAtalho(sec.atalho)); else abreEm(sec, { sel, tab });
  });
  document.getElementById('tp-cols-tudo').addEventListener('click', (e) => { if (e.target.closest('a, .menu-org, .sync-btn, .backup-btn')) { quieto = true; fecha(); } });
  document.getElementById('pq-open-side').addEventListener('click', () => fecha());
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && aberto && !document.querySelector('dialog[open]')) fecha(true); });
  barra.addEventListener('keydown', (e) => {
    const bs = [...grupos.children, document.getElementById('pq-open-side'), tudo], i = bs.indexOf(e.target.closest('button'));
    if (i < 0) return;
    if (e.key === 'ArrowDown') { const id = e.target.closest('button').dataset.grupo || (bs[i] === tudo && 'tudo'); if (!id) return; e.preventDefault(); mostra(id); requestAnimationFrame(() => (id === 'tudo' ? nav : cols).querySelector('a')?.focus()); }
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); bs[(i + (e.key === 'ArrowRight' ? 1 : bs.length - 1)) % bs.length].focus(); }
  });
  barra.addEventListener('focusout', (e) => { if (aberto && e.relatedTarget && !barra.contains(e.relatedTarget)) fecha(); });
  PC.addEventListener('change', () => fecha());
  addEventListener('hashchange', () => { fecha(); pinta(); });
  // O menu muda de ordem, esconde secções ou ganha pontos: os grupos acompanham.
  new MutationObserver(pinta).observe(nav, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
  pinta();
}
