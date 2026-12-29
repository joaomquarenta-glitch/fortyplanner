import './erros.js';
import { keepData } from './db.js';
import { initUpdates, applyUpdate, version } from './update.js';
import { initSync, onSyncState } from './sync.js';
import { openSyncDialog, syncLabel } from './sync-ui.js';
import { initPush, schedulePush } from './push.js';
import { initAspeto, applyAspeto, getAspeto, fromTheme, renderPersonalizar } from './aspeto.js';
import { renderInicio } from './inicio.js';
import { initFoco } from './foco.js';
import { initLembretes } from './eventos.js';
import { initToque } from './toque.js';
import { initNuvens } from './nuvens.js';
import { entrada, mudaSecao, initFluidez } from './fluidez.js';
import { initAbas } from './abas.js';
import { initCeu } from './ceu.js';
import { initIlustras } from './ilustra.js';
import { initReais, reSeccao } from './reais.js';
import { initMenu, abreMenu, ordem as ordemMenu, visiveis, NA_BARRA, TITULO } from './menu.js';
import { initTopo } from './topo.js';

// Cada secção só é carregada quando é aberta (arranque mais rápido); depois fica em memória.
const LOADERS = {
  diario: () => import('./diario.js').then((m) => m.renderDiario),
  instagram: () => import('./instagram.js').then((m) => m.renderInstagram),
  trabalho: () => import('./trabalho.js').then((m) => m.renderTrabalho),
  familia: () => import('./familia.js').then((m) => m.renderFamilia),
  saude: () => import('./saude.js').then((m) => m.renderSaude),
  gold: () => import('./gold.js').then((m) => m.renderGold),
  pilates: () => import('./pilates.js').then((m) => m.renderPilates),
  religiao: () => import('./religiao.js').then((m) => m.renderReligiao),
  livros: () => import('./livros.js').then((m) => m.renderLivros),
  dinheiro: () => import('./dinheiro.js').then((m) => m.renderDinheiro),
  revisao: () => import('./revisao.js').then((m) => m.renderRevisao),
  calendario: () => import('./calendario.js').then((m) => m.renderCalendario),
  herois: () => import('./herois.js').then((m) => m.renderHerois),
  podcast: () => import('./podcast.js').then((m) => m.renderPodcast),
  fotografia: () => import('./fotografia.js').then((m) => m.renderFotografia),
  filmes: () => import('./filmes.js').then((m) => m.renderFilmes),
  musica: () => import('./musica.js').then((m) => m.renderMusica),
  reunioes: () => import('./reunioes.js').then((m) => m.renderReunioes),
  relaxar: () => import('./relaxar.js').then((m) => m.renderRelaxar),
  festivais: () => import('./festivais.js').then((m) => m.renderFestivais),
  viagens: () => import('./viagens.js').then((m) => m.renderViagens),
  sonhos: () => import('./sonhos.js').then((m) => m.renderSonhos),
  mente: () => import('./mente.js').then((m) => m.renderMente),
  casa: () => import('./casa.js').then((m) => m.renderCasa),
  oppo: () => import('./oppo.js').then((m) => m.renderOppo),
  criar: () => import('./criar.js').then((m) => m.renderCriar)
};
const loaded = {};
const loadSection = (id) => loaded[id] || (loaded[id] = LOADERS[id]().catch((e) => { delete loaded[id]; throw e; }));

export const THEMES = [
  ['vidro-claro', 'Vidro claro', '#eef0f6'],
  ['vidro-escuro', 'Vidro escuro', '#050507'],
  ['nuvens-claro', 'Nuvens claro', '#c3b1ec'],
  ['nuvens-escuro', 'Nuvens escuro', '#17143f'],
  ['atelier-claro', 'Atelier claro', '#f3eee5'],
  ['atelier-escuro', 'Atelier escuro', '#121317'],
  ['nexus', 'Nexus noturno', '#03050b'],
  ['brasa', 'Brasa noturna', '#070708'],
  ['prata-claro', 'Prata claro', '#e7e7ea'],
  ['prata-escuro', 'Prata escuro', '#0c0c0e']
];

const ICONS = {
  inicio: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z',
  diario: 'M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z M8 4v16',
  instagram: 'M4 8a4 4 0 0 1 4-4h8a4 4 0 0 1 4 4v8a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4z M12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z M17 7h.01',
  trabalho: 'M4 8h16v11H4z M9 8V5h6v3',
  familia: 'M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6z M3 20a6 6 0 0 1 12 0 M16 5.5a2.5 2.5 0 0 1 0 5 M21 20a5 5 0 0 0-3.5-4.8',
  criar: 'M4 20l10-10 M12.500 8.500l3 3 M17 3v4 M15 5h4 M20 11v3 M18.500 12.500h3 M8.500 4v3 M7 5.500h3',
  oppo: 'M7 2.5h10a2 2 0 0 1 2 2v15a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-15a2 2 0 0 1 2-2z M12 11.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5z M9.500 17h5',
  pilates: 'M18.5 6.5a2 2 0 1 0 0-4 2 2 0 0 0 0 4z M3 6.5c1.5 6 4 10 8.500 11 2.500.5 4.500-1 5-3.500l.8-4.500 M12.500 11l4.500-1 M2.500 21h19',
  gold: 'M12 15a6 6 0 1 0 0-12 6 6 0 0 0 0 12z M8.5 14l-1.5 7 5-2.5 5 2.5-1.5-7 M10 9l1.5 1.5L14.5 7.5',
  saude: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z M12 8v8 M8 12h8',
  herois: 'M12 20s-7-4.4-7-9.6A4 4 0 0 1 12 8a4 4 0 0 1 7 2.4c0 5.2-7 9.6-7 9.6z M12 4v1.5',
  podcast: 'M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3z M5 11a7 7 0 0 0 14 0 M12 18v3 M9 21h6',
  calendario: 'M4 6h16v14H4z M4 10h16 M8 3v4 M16 3v4',
  revisao: 'M4 5h10 M4 10h7 M4 15h5 M12 17l3 3 6-8',
  religiao: 'M12 3v18 M7 8.5h10',
  livros: 'M4 5h5v15H4z M9 5h5v15H9z M14.5 6.2l4.3-1.2 3.4 13.6-4.3 1.1z',
  dinheiro: 'M3 7h18v11H3z M3 10.5h18 M7 14.5h3 M16 14.5h1.5',
  fotografia: 'M4 8h3l2-3h6l2 3h3v11H4z M12 16.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z',
  filmes: 'M3 5h18v12H3z M8 21h8 M12 17v4 M10 8.5v5.5l4.8-2.75z',
  festivais: 'M3 20h18 M5 20l7-15 7 15 M9 12h6 M12 5V2 M12 2l4 1.5-4 1.5',
  casa: 'M3 11l9-7 9 7 M5 9.5V20h5v-6h4v6h5V9.5',
  mente: 'M12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z M12 9.5C9.5 7 10 3.5 12 3c2 .5 2.5 4 0 6.5 M14.5 12c2.5-2.5 6-2 6.5 0-.5 2-4 2.5-6.5 0 M12 14.5c2.5 2.5 2 6 0 6.5-2-.5-2.5-4 0-6.5 M9.5 12C7 14.5 3.5 14 3 12c.5-2 4-2.5 6.5 0',
  sonhos: 'M12 3l1.8 4.6L18.5 9l-4.7 1.4L12 15l-1.8-4.6L5.5 9l4.7-1.4z M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z M5 16l.6 1.4L7 18l-1.4.6L5 20l-.6-1.4L3 18l1.4-.6z',
  viagens: 'M10.5 13.5L3 11l1.5-1.5 8 .5 4-4.5c1-1 2.6-1.3 3.2-.7.6.6.3 2.2-.7 3.2l-4.5 4 .5 8L13.5 21 11 13.5 7.5 17v2.5L6 21l-1-3-3-1 1.5-1.5H6z',
  relaxar: 'M12 20c-4.5-2.5-7-6-7-10.5 3 .3 5.2 2 7 4.6 1.8-2.6 4-4.3 7-4.6 0 4.5-2.5 8-7 10.5z M12 14V5.5 M8.5 7.5C9.7 6 10.8 5 12 4.5c1.2.5 2.3 1.5 3.5 3',
  reunioes: 'M3 12h1.5 M7 8v8 M10.5 5v14 M14 9v6 M17.5 6.5v11 M21 12h-.5',
  musica: 'M9 18V5l11-2v13 M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0z M20 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z'
};

const SECTIONS = [
  ['inicio', 'Início'],
  ['diario', 'Diário'],
  ['instagram', 'Instagram'],
  ['trabalho', 'Trabalho'],
  ['reunioes', 'Reuniões'],
  ['familia', 'Família'],
  ['casa', 'Casa'],
  ['saude', 'Saúde'],
  ['gold', 'Goal 80'],
  ['pilates', 'Pilates'],
  ['relaxar', 'Relaxar'],
  ['religiao', 'Religião'],
  ['livros', 'Livros'],
  ['dinheiro', 'Dinheiro'],
  ['mente', 'A minha mente'],
  ['sonhos', 'Sonhos'],
  ['herois', 'Heróis'],
  ['podcast', 'Podcast'],
  ['calendario', 'Calendário'],
  ['revisao', 'Revisão'],
  ['fotografia', 'Fotografia', 'lazer'],
  ['criar', 'Criar', 'lazer'],
  ['filmes', 'Filmes e séries', 'lazer'],
  ['musica', 'Música', 'lazer'],
  ['festivais', 'Festivais', 'lazer'],
  ['viagens', 'Viagens', 'lazer'],
  ['oppo', 'O meu OPPO', 'lazer']
];

const SOON = {
  instagram: ['Agenda as publicações por dia ou por mês, com a legenda pronta.', 'Calendário do mês, linha do tempo do dia e lista das próximas publicações com a respetiva legenda.'],
  trabalho: ['Folhas diária, semanal, mensal e anual.', 'Quadro Tarefa / Em curso / Finalizada com datas de atribuição e de finalização, painel de resumo, prioridades, planeamento pela energia e exportação para Excel.'],
  podcast: ['Tudo o que precisas para lançar o teu podcast.', 'Guia em 6 fases com listas de verificação, e o percurso de cada episódio da ideia à publicação.'],
  calendario: ['Todos os feriados portugueses.', 'Feriados nacionais, Carnaval opcional e Santo António (13 de junho), feriado de Lisboa.']
};

const svg = (d) => `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"></path></svg>`;

function setTheme(id) {
  applyAspeto({ ...getAspeto(), ...fromTheme(id) });
}

// Desenha o menu do computador, a barra do telemóvel e o separador «Mais» pela ordem escolhida.
function desenhaMenu() {
  const pontos = new Set([...document.querySelectorAll('a.has-dot[data-id]')].map((a) => a.dataset.id));
  const link = (id) => `<a href="#/${id}" data-id="${id}"${pontos.has(id) ? ' class="has-dot"' : ''}>${svg(ICONS[id])}<span>${SECTIONS.find((s) => s[0] === id)[1]}</span></a>`;
  const ids = visiveis();
  document.getElementById('nav').innerHTML = ids.map((id, i) => {
    if (id !== TITULO) return `<li>${link(id)}</li>`;
    return i < ids.length - 1 ? '<li class="side-label nav-group">Lazer e memórias</li>' : ''; // sem título solto no fim
  }).join('');
  const secs = ids.filter((id) => id !== TITULO);
  const more = `<a href="#" id="tab-more" role="button">${svg('M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7z M19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-1.8-.3 1.6 1.6 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.6 1.6 0 0 0-1-1.5 1.6 1.6 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.6 1.6 0 0 0 .3-1.8 1.6 1.6 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.6 1.6 0 0 0 1.5-1 1.6 1.6 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.6 1.6 0 0 0 1.8.3H9a1.6 1.6 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.6 1.6 0 0 0 1 1.5 1.6 1.6 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0-.3 1.8V9a1.6 1.6 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.6 1.6 0 0 0-1.5 1z')}<span>Mais</span></a>`;
  document.getElementById('tabbar').innerHTML = secs.slice(0, NA_BARRA).map(link).join('') + more;
  document.getElementById('more-sections').innerHTML = secs.slice(NA_BARRA).map(link).join('').replace(/<a href="#\/([a-z]+)"[^>]*>/g, (a, id) => a + reSeccao(id));
  marcaAtual();
}

function buildNav() {
  initMenu(SECTIONS, desenhaMenu);
  desenhaMenu();
  buildSettings(document.getElementById('settings-side'), 'side');
  buildSettings(document.getElementById('settings-mobile'), 'mob');
  const sheet = document.getElementById('settings-sheet');
  document.getElementById('tabbar').addEventListener('click', (e) => { if (e.target.closest('#tab-more')) { e.preventDefault(); sheet.showModal(); } });
  document.getElementById('menu-org-side').addEventListener('click', abreMenu);
  document.getElementById('menu-org-mob').addEventListener('click', () => { sheet.close(); abreMenu(); });
  document.getElementById('more-sections').addEventListener('click', (e) => { if (e.target.closest('a')) sheet.close(); });
  document.getElementById('sheet-close').addEventListener('click', () => sheet.close());
}

function buildSettings(box, id) {
  box.innerHTML = `
    <label for="theme-${id}" class="side-small">Tema</label>
    <select id="theme-${id}" class="theme-pick">${THEMES.map(([v, name]) => `<option value="${v}">${name}</option>`).join('')}</select>
    <a class="btn ghost small ps-link" href="#/personalizar">Personalizar cores e letras</a>
    <button class="btn ghost small sync-btn" type="button"><span class="sync-dot"></span><span class="sync-txt">Sincronizar aparelhos</span></button>
    <button class="btn ghost small update-btn" type="button">Atualizar a app</button>
    <span class="update-status side-small" role="status" aria-live="polite"></span>
    <button class="btn ghost small estado-btn" type="button">Estado da app</button>
    <button class="link-btn backup-btn" type="button">Cópias de segurança</button>`;
  box.querySelector('select').addEventListener('change', (e) => setTheme(e.target.value));
  const status = box.querySelector('.update-status');
  box.querySelector('.update-btn').addEventListener('click', () => applyUpdate((t) => { status.textContent = t; }));
  box.querySelector('.backup-btn').addEventListener('click', () => { document.getElementById('settings-sheet').close(); import('./copias.js').then((m) => m.openCopias(downloadBackup)); });
  box.querySelector('.estado-btn').addEventListener('click', () => { document.getElementById('settings-sheet').close(); import('./estado.js').then((m) => m.abreEstado(downloadBackup)); });
  box.querySelector('.ps-link').addEventListener('click', () => document.getElementById('settings-sheet').close());
  const sb = box.querySelector('.sync-btn');
  sb.addEventListener('click', () => { document.getElementById('settings-sheet').close(); openSyncDialog(); });
  onSyncState((st) => {
    sb.querySelector('.sync-txt').textContent = syncLabel(st);
    sb.querySelector('.sync-dot').className = 'sync-dot ' + (!st.signedIn ? 'off' : st.error ? 'warn' : st.busy ? 'busy' : 'ok');
  });
  version().then((v) => { if (v && !status.textContent) status.textContent = 'Versão ' + v; });
}

let cleanup = null;

function secaoAtual() {
  const id = (location.hash.replace(/^#\/?/, '') || 'inicio').split('/')[0];
  return id === 'personalizar' || SECTIONS.find((s) => s[0] === id) ? id : 'inicio';
}
// Assinala a secção aberta no menu. «Mais» acende quando ela não está na barra do telemóvel.
function marcaAtual() {
  const section = secaoAtual();
  document.querySelectorAll('[data-id]').forEach((a) => {
    if (a.dataset.id === section) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
  const naBarra = !!document.querySelector(`#tabbar [data-id="${section}"]`);
  document.getElementById('tab-more').classList.toggle('in-more', !naBarra && section !== 'personalizar');
}

let routeToken = 0;
let lastSection = null;
function route() {
  window.dispatchEvent(new Event('fp-rota')); // o Diário, a Saúde e «O meu espaço» trancam-se ao sair (js/lock.js)
  // O Cinema juntou-se aos Filmes e séries: ligações antigas abrem logo o separador «Em cartaz».
  if (/^#\/?cinema(\/|$)/.test(location.hash)) { sessionStorage.setItem('fp-sv-tab', 'cartaz'); history.replaceState(null, '', '#/filmes'); }
  const section = secaoAtual();
  marcaAtual();
  const label = section === 'personalizar' ? 'Personalizar' : SECTIONS.find((s) => s[0] === section)[1];
  document.title = label + ' · FortyPlanner';
  const main = document.getElementById('main');
  const token = ++routeToken;
  const primeira = lastSection === null;
  const mudou = !primeira && lastSection !== section;
  lastSection = section;
  const mudar = () => mostrar(section, label, main, token);
  if (mudou) mudaSecao(main, mudar); else { mudar(); if (primeira) entrada(main); }
}

function mostrar(section, label, main, token) {
  if (cleanup) { cleanup(); cleanup = null; }
  if (section === 'personalizar') {
    cleanup = renderPersonalizar(main);
  } else if (section === 'inicio') {
    cleanup = renderInicio(main);
  } else if (LOADERS[section]) {
    const ready = loaded[section] && loaded[section].done;
    if (!ready) main.innerHTML = `<div class="page-head"><div><h1 class="title">${label}</h1></div></div><div class="sec-loading" aria-busy="true"><span></span><span></span><span></span></div>`;
    const p = loadSection(section).then((render) => {
      loaded[section].done = true;
      if (token !== routeToken) return;
      if (cleanup) { cleanup(); cleanup = null; }
      cleanup = render(main);
      main.dispatchEvent(new CustomEvent('fp-rendered', { bubbles: true, detail: section }));
      if (!ready) entrada(main, { titulo: false }); // o título já lá estava enquanto carregava
    }).catch(() => {
      if (token !== routeToken) return;
      main.innerHTML = `<section class="card placeholder"><h2>Não foi possível abrir ${label}</h2><p>Verifica a ligação à internet e tenta outra vez.</p><button class="btn" type="button" onclick="location.reload()">Tentar outra vez</button></section>`;
    });
    if (ready) return p; // já em memória: a transição espera pelo ecrã novo
  } else {
    const [sub, what] = SOON[section];
    main.innerHTML = `
      <div class="page-head"><div><h1 class="title">${label}</h1><div class="subtitle">${sub}</div></div></div>
      <section class="card placeholder"><h2>Em construção</h2><p>${what}</p><p>Esta secção chega nos próximos passos, com o mesmo aspeto das maquetas.</p></section>`;
  }
}

async function downloadBackup() {
  const { blob, ext } = await (await import('./copias.js')).ficheiroCopia();
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'fortyplanner-copia-' + new Date().toISOString().slice(0, 10) + '.' + ext;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}

buildNav();
// Pesquisa em tudo: botão, tecla «/» ou Ctrl+F (fora de campos de texto).
const abrirPesquisa = (q) => import('./pesquisa.js').then((m) => m.openPesquisa(q || ''));
document.getElementById('pq-open-side').addEventListener('click', () => abrirPesquisa());
document.getElementById('pq-open-mob').addEventListener('click', () => { document.getElementById('settings-sheet').close(); abrirPesquisa(); });
window.addEventListener('fp-pesquisa', (e) => abrirPesquisa(e.detail));
document.addEventListener('keydown', (e) => {
  const t = e.target;
  const typing = t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
  if (typing) return;
  if ((e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey) || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f' && !document.querySelector('dialog[open]'))) { e.preventDefault(); abrirPesquisa(); }
});
initAspeto();
initFoco();
// A Angel (voz.js, ~60 KB) só carrega depois do primeiro ecrã: a app abre mais depressa.
const quandoLivre = (fn) => (window.requestIdleCallback ? requestIdleCallback(fn, { timeout: 2500 }) : setTimeout(fn, 1200));
quandoLivre(() => import('./passos.js').then((m) => m.initPassos()));
quandoLivre(() => import('./voz.js').then((m) => m.initVoz()));
initLembretes();
initToque();
initNuvens(); initFluidez(); initAbas(); initTopo();
initIlustras(document.getElementById('main'));
initCeu(document.getElementById('main'));
initReais(document.getElementById('main'), [document.getElementById('tp-painel'), document.getElementById('settings-sheet')]);
initPush();
import('./copias.js').then((m) => m.initCopias());
quandoLivre(() => import('./estado.js').then((m) => m.initEstado(downloadBackup)));
if (/[?&](atalho|partilha|text|url|title)=?/.test(location.search)) import('./atalhos.js').then((m) => m.handleLaunch());
quandoLivre(() => import('./partilha.js').then((m) => m.limpaPartilha()).catch(() => {}));
window.addEventListener('hashchange', route);
route();
keepData();
initUpdates();
// Volta de uma ligação OAuth: o «state» começado por «sp.» é do Spotify; o resto é do Instagram.
const voltaOAuth = () => {
  if (!/[?&](code|error)=/.test(location.search)) return null;
  const spot = (new URLSearchParams(location.search).get('state') || '').startsWith('sp.');
  return spot ? import('./musica.js').then((m) => m.handleSpotifyRedirect()).then((r) => r && { ...r, sec: 'musica' })
    : import('./ig-meta.js').then((m) => m.handleInstagramRedirect()).then((r) => r && { ...r, sec: 'instagram', msg: r.ok ? 'Instagram ligado: @' + r.username : '' });
};
initSync().then(voltaOAuth).then((r) => {
  if (!r) return;
  if (location.hash !== '#/' + r.sec) location.hash = '#/' + r.sec; else route();
  const t = document.createElement('div');
  t.className = 'toast on'; t.setAttribute('role', 'status');
  t.textContent = r.ok ? r.msg : r.error;
  document.body.appendChild(t); setTimeout(() => t.remove(), 4500);
});
// Chegaram dados de outro aparelho: volta a desenhar a secção aberta, sem interromper quem está a escrever.
// Se agora não der, fica à espera e desenha assim que der. (No telemóvel, fechar o teclado não tira o cursor da caixa.)
let porDesenhar = 0, gesto = 0, premido = false;
const mexidos = new WeakSet(); // caixas onde se escreveu
['pointerdown', 'keydown', 'input'].forEach((n) => document.addEventListener(n, (e) => { gesto = Date.now(); if (n === 'input') mexidos.add(e.target); }, { capture: true, passive: true }));
// Com o dedo ou o rato premido (a arrastar, a deslizar) e logo a seguir, a página não muda debaixo da mão.
const mao = (n, f) => document.addEventListener(n, (e) => { premido = f(e); gesto = Date.now(); }, { capture: true, passive: true });
mao('touchstart', () => true); ['touchend', 'touchcancel'].forEach((n) => mao(n, (e) => e.touches.length > 0));
mao('mousedown', () => true); ['mouseup', 'dragend'].forEach((n) => mao(n, () => false));
function ocupado() {
  const main = document.getElementById('main'), a = document.activeElement, calma = Date.now() - gesto;
  if (calma < 1000 || (premido && calma < 30000)) return true;
  if (main.querySelector('.lock-card[data-abrir]')) return true; // está a escrever o código: não se apaga a meio
  if (main.dataset.ocupado) return true; // vídeo a tocar ou transcrição em curso
  if (document.querySelector('dialog[open]')) return true;
  if (a && a.isContentEditable) return true;
  if (a && /INPUT|TEXTAREA|SELECT/.test(a.tagName) && calma < 8000) return true;
  return [...main.querySelectorAll('textarea, input:not([type=checkbox]):not([type=radio]):not([type=range])')].some((x) => mexidos.has(x) && x.value && x.value !== x.defaultValue); // texto por guardar
}
function mostraNovidades() {
  clearTimeout(porDesenhar); porDesenhar = 0;
  if (secaoAtual() === 'inicio') return; // o Painel atualiza-se sozinho
  if (ocupado()) { porDesenhar = setTimeout(mostraNovidades, 1000); return; }
  route();
}
window.addEventListener('fp-sync', mostraNovidades);
window.addEventListener('hashchange', () => { clearTimeout(porDesenhar); porDesenhar = 0; }); // a secção nova já nasce com tudo
const avisos = () => { import('./familia.js').then((m) => m.notifyBirthdays()).catch(() => {}); import('./saude.js').then((m) => m.notifySaude()).catch(() => {}); };
quandoLivre(avisos);
// As fotografias do telemóvel, em cópias pequenas, para os outros aparelhos.
setTimeout(() => import('./gal-nuvem.js').catch(() => {}), 3000);
// O que se viu no Stremio, sem ser preciso abrir a secção.
const stremio = () => import('./stremio.js').then((m) => m.stremioSozinho()).catch(() => {});
setTimeout(stremio, 10000); setInterval(stremio, 60000); document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(stremio, 2000); });
setTimeout(() => import('./her-som.js').catch(() => {}), 10000); // o som das entrevistas dos Heróis
// Ligação do calendário (se estiver ligada): volta a enviar os eventos quando mudam.
const calFeed = (ms) => import('./cal-ligacao.js').then((m) => m.manterFeed(ms)).catch(() => {});
setTimeout(() => calFeed(0), 15000);
// Datas dos episódios novos (uma vez por dia) e tarefas repetidas do Trabalho.
setTimeout(() => { import('./episodios.js').then((m) => m.atualizaEpisodios()).then((n) => { if (n) schedulePush(false, 1000); }).catch(() => {}); }, 20000);
// Os jogos do clube da pessoa no Calendário (duas vezes por dia, no máximo).
const jogos = () => import('./jogos-agenda.js').then((m) => m.atualizaJogos()).catch(() => {});
setTimeout(jogos, 16000); document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(jogos, 4000); });
const repetidas = () => import('./tarefas-modelo.js').then((m) => m.gerarTarefas()).catch(() => {});
setTimeout(repetidas, 12000); document.addEventListener('visibilitychange', () => { if (!document.hidden) repetidas(); });
window.addEventListener('fp-eventos', () => calFeed(4000));
window.addEventListener('fp-sync', (e) => { const s = e.detail && e.detail.stores; if (!s || s.includes('settings') || s.includes('familia')) calFeed(8000); });
// Com a app parada, vai buscando as outras secções em segundo plano: abrir depois é instantâneo.
const idle = window.requestIdleCallback || ((fn) => setTimeout(fn, 1200));
setTimeout(() => idle(async () => { for (const id of Object.keys(LOADERS)) { try { await loadSection(id); loaded[id].done = true; } catch (e) { /* sem rede */ } } }), 5000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) avisos(); });
