import { keepData, backup } from './db.js';
import { renderDiario } from './diario.js';
import { renderInstagram } from './instagram.js';
import { renderTrabalho } from './trabalho.js';

export const THEMES = [
  ['vidro-claro', 'Vidro claro', '#eef0f6'],
  ['vidro-escuro', 'Vidro escuro', '#050507'],
  ['atelier-claro', 'Atelier claro', '#f3eee5'],
  ['atelier-escuro', 'Atelier escuro', '#121317'],
  ['nexus', 'Nexus noturno', '#03050b']
];

const ICONS = {
  diario: 'M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z M8 4v16',
  instagram: 'M4 8a4 4 0 0 1 4-4h8a4 4 0 0 1 4 4v8a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4z M12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z M17 7h.01',
  trabalho: 'M4 8h16v11H4z M9 8V5h6v3',
  familia: 'M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6z M3 20a6 6 0 0 1 12 0 M16 5.5a2.5 2.5 0 0 1 0 5 M21 20a5 5 0 0 0-3.5-4.8',
  herois: 'M12 20s-7-4.4-7-9.6A4 4 0 0 1 12 8a4 4 0 0 1 7 2.4c0 5.2-7 9.6-7 9.6z M12 4v1.5',
  podcast: 'M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3z M5 11a7 7 0 0 0 14 0 M12 18v3 M9 21h6',
  calendario: 'M4 6h16v14H4z M4 10h16 M8 3v4 M16 3v4'
};

const SECTIONS = [
  ['diario', 'Diário'],
  ['instagram', 'Instagram'],
  ['trabalho', 'Trabalho'],
  ['familia', 'Família'],
  ['herois', 'Heróis'],
  ['podcast', 'Podcast'],
  ['calendario', 'Calendário']
];

const SOON = {
  instagram: ['Agenda as publicações por dia ou por mês, com a legenda pronta.', 'Calendário do mês, linha do tempo do dia e lista das próximas publicações com a respetiva legenda.'],
  trabalho: ['Folhas diária, semanal, mensal e anual.', 'Quadro Tarefa / Em curso / Finalizada com datas de atribuição e de finalização, painel de resumo, prioridades, planeamento pela energia e exportação para Excel.'],
  familia: ['Os contactos de quem mais importa.', 'Foto em ecrã inteiro, número de telemóvel, botões Ligar e WhatsApp, e aniversários que se repetem todos os anos com alarme.'],
  herois: ['O livro de memórias dos meus Pais.', 'Capítulos, entrevistas em vídeo, citações com o minuto do vídeo e ajuda da IA para transcrever, escrever e rever.'],
  podcast: ['Tudo o que precisas para lançar o teu podcast.', 'Guia em 6 fases com listas de verificação, e o percurso de cada episódio da ideia à publicação.'],
  calendario: ['Todos os feriados portugueses.', 'Feriados nacionais, Carnaval opcional e Santo António (13 de junho), feriado de Lisboa.']
};

const svg = (d) => `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"></path></svg>`;

function setTheme(id) {
  const th = THEMES.find((t) => t[0] === id) || THEMES[0];
  document.documentElement.dataset.theme = th[0];
  document.querySelector('meta[name="theme-color"]').content = th[2];
  localStorage.setItem('fp-theme', th[0]);
  document.getElementById('theme-pick').value = th[0];
}

function buildNav() {
  const links = SECTIONS.map(([id, label]) => `<a href="#/${id}" data-id="${id}">${svg(ICONS[id])}<span>${label}</span></a>`);
  document.getElementById('nav').innerHTML = links.map((l) => `<li>${l}</li>`).join('');
  document.getElementById('tabbar').innerHTML = links.join('');
  const pick = document.getElementById('theme-pick');
  pick.innerHTML = THEMES.map(([id, name]) => `<option value="${id}">${name}</option>`).join('');
  pick.addEventListener('change', () => setTheme(pick.value));
}

let cleanup = null;

function route() {
  const id = (location.hash.replace(/^#\/?/, '') || 'diario').split('/')[0];
  const section = SECTIONS.find((s) => s[0] === id) ? id : 'diario';
  document.querySelectorAll('[data-id]').forEach((a) => {
    if (a.dataset.id === section) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
  const label = SECTIONS.find((s) => s[0] === section)[1];
  document.title = label + ' · FortyPlanner';
  const main = document.getElementById('main');
  if (cleanup) { cleanup(); cleanup = null; }
  if (section === 'diario') {
    cleanup = renderDiario(main);
  } else if (section === 'instagram') {
    cleanup = renderInstagram(main);
  } else if (section === 'trabalho') {
    cleanup = renderTrabalho(main);
  } else {
    const [sub, what] = SOON[section];
    main.innerHTML = `
      <div class="page-head"><div><h1 class="title">${label}</h1><div class="subtitle">${sub}</div></div></div>
      <section class="card placeholder"><h2>Em construção</h2><p>${what}</p><p>Esta secção chega nos próximos passos, com o mesmo aspeto das maquetas.</p></section>`;
  }
}

async function downloadBackup() {
  const data = await backup();
  const blob = new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'fortyplanner-copia-' + new Date().toISOString().slice(0, 10) + '.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

buildNav();
setTheme(localStorage.getItem('fp-theme') || 'vidro-claro');
const foot = document.querySelector('.side-foot');
const bk = document.createElement('button');
bk.className = 'link-btn';
bk.textContent = 'Guardar cópia de segurança';
bk.addEventListener('click', downloadBackup);
foot.appendChild(bk);
window.addEventListener('hashchange', route);
route();
keepData();
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js');
