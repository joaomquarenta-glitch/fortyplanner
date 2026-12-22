// O Início no computador: caixas grandes de ponta a ponta, cada uma com o seu desenho, e uma faixa que
// passa para os lados. Só é carregado em ecrãs largos; os dados e os botões são os mesmos do telemóvel
// (inicio.js, dia.js e metas.js tratam dos toques pelas classes e pelos data-*).
import { db } from './db.js';
import { fase } from './paisagem.js';
import { icon } from './icones.js';
import { visiveis } from './menu.js';
import { gruposVisiveis, abreEm } from './topo.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = (n) => String(n).padStart(2, '0');
const keyOf = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const deKey = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const dias = (k) => Math.round((deKey(k) - deKey(keyOf(new Date()))) / 864e5);
const quando = (n) => (n === 0 ? 'hoje' : n === 1 ? 'amanhã' : `daqui a ${n} dias`);
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const dataTxt = (k) => { const d = deKey(k); return `${d.getDate()} de ${MESES[d.getMonth()]}`; };
const conta = (n, um, varios) => `${n.toLocaleString('pt-PT')} ${n === 1 ? um : varios}`;
const num = (v) => String(v).replace('.', ',');

const calmo = () => matchMedia('(prefers-reduced-motion: reduce)').matches || localStorage.getItem('fp-anim') === '0';

// ---------- peças dos desenhos ----------
const lg = (id, cs, x2 = 0, y2 = 1) => `<linearGradient id="pc-${id}" x1="0" y1="0" x2="${x2}" y2="${y2}">${cs.map((c, i) => `<stop offset="${i / (cs.length - 1)}" stop-color="${c}"/>`).join('')}</linearGradient>`;
const MEIO = 'cx=".5" cy=".5" r=".5"';
const rg = (id, cs, a = 'cx=".35" cy=".3" r=".8"') => `<radialGradient id="pc-${id}" ${a}>${cs.map(([o, c, p = 1]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${p}"/>`).join('')}</radialGradient>`;
const acaso = (sem) => () => (sem = (sem * 16807) % 2147483647) / 2147483647;
const estrelas = (n, w, h, sem = 7) => { const r = acaso(sem); return `<g class="cx-est" fill="#fff">${Array.from({ length: n }, () => `<circle cx="${(r() * w).toFixed(0)}" cy="${(r() * h).toFixed(0)}" r="${(0.6 + r() * 1.7).toFixed(1)}" opacity="${(0.35 + r() * 0.65).toFixed(2)}"/>`).join('')}</g>`; };
const pinheiro = (x, y, s, c1, c2) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M0-150q8 26 30 44-10 1-14-1 12 24 36 40-12 3-18 0 14 26 42 44Q38-12 0-14-38-12-76-23-48-41-34-67q-6 3-18 0 24-16 36-40-4 2-14 1 22-18 30-44z" fill="${c1}"/><path d="M0-150q8 26 30 44-10 1-14-1 12 24 36 40-12 3-18 0 14 26 42 44Q38-12 0-14z" fill="${c2}"/></g>`;
const svg = (corpo, extra = '') => `<svg viewBox="0 0 900 470" preserveAspectRatio="xMidYMax meet" aria-hidden="true" ${extra}>${corpo}</svg>`;
const cab = (t, p, bts = '') => `<h2 class="cx-t">${t}</h2><p class="cx-p">${p}</p>${bts ? `<div class="cx-b">${bts}</div>` : ''}`;
const bt = (t, atr, sec) => `<button type="button" class="btn${sec ? ' ghost' : ''}" ${atr}>${t}</button>`;
const lk = (t, h, sec) => `<a class="btn${sec ? ' ghost' : ''}" href="#/${h}">${t}</a>`;

// ---------- a paisagem da entrada, conforme a hora ----------
const HORA = {
  noite: { ceu: ['#070d33', '#1c2f7d', '#5a5bb5', '#e08fa8'], m: [['#4a4a9d', '#31367f'], ['#2f3a85', '#1b2663'], ['#18235c', '#0c1440'], ['#6d6fc0', '#1a2766']], p: ['#0a1238', '#141f55'], casa: ['#e9ecff', '#c3c9f2'] },
  madrugada: { ceu: ['#232a6b', '#6a5fb5', '#e59ab4', '#ffd2a6'], m: [['#8b7cc4', '#5d5aa0'], ['#5a6db0', '#3a4a86'], ['#33507f', '#1f345c'], ['#d9a3c0', '#5a6db0']], p: ['#1c2f58', '#2c4676'], casa: ['#fff1ee', '#e3c9dc'] },
  dia: { ceu: ['#2f8df0', '#6db9ff', '#bfe3ff', '#f2f8ff'], m: [['#8fc3e8', '#6aa6d6'], ['#74c69a', '#3fa06f'], ['#3f9d5e', '#267a47'], ['#9fdcff', '#4aa8ea']], p: ['#1f7a4c', '#2f9a62'], casa: ['#ffffff', '#dfe6f2'] },
  poente: { ceu: ['#3a2a7c', '#a3458f', '#ff7d63', '#ffc27a'], m: [['#8a4a92', '#5f3680'], ['#5b3a86', '#3d2a68'], ['#33265e', '#1d1740'], ['#ff9f7a', '#6a3a86']], p: ['#1a1440', '#2c2260'], casa: ['#ffe6da', '#e0b6c4'] }
};
export function cenaSvg(d = new Date(), tempo = null) {
  const f = fase(d), n = HORA[f.nome] ? f.nome : 'noite', C = HORA[n], noite = n === 'noite', dia = n === 'dia';
  const code = tempo?.code ?? -1, chuva = (code >= 51 && code <= 67) || (code >= 80 && code <= 82) || code >= 95, nublado = chuva || code === 3 || code === 45 || code === 48;
  const luz = !dia, r = acaso(d.getFullYear() * 400 + d.getMonth() * 31 + d.getDate());
  const astro = noite
    ? `<circle cx="1420" cy="190" r="210" fill="url(#pc-nh)"/><circle cx="1420" cy="190" r="66" fill="url(#pc-nl)"/><g fill="#e2cf9f" opacity=".55"><circle cx="1400" cy="172" r="13"/><circle cx="1442" cy="204" r="18"/><circle cx="1410" cy="222" r="8"/></g>`
    : `<g transform="translate(1420 ${dia ? 190 : 400})"><circle r="230" fill="url(#pc-nh)"/><circle r="70" fill="${dia ? '#fff3b8' : '#ffe0a3'}"/></g>`;
  const nuvem = (x, y, s, o, t) => `<g class="cx-nuv" style="--t:${t}s" opacity="${o}"><g transform="translate(${x} ${y}) scale(${s})"><ellipse rx="120" ry="34"/><ellipse cx="-52" cy="-20" rx="56" ry="40"/><ellipse cx="34" cy="-36" rx="70" ry="54"/></g></g>`;
  const corN = noite ? '#39418f' : n === 'poente' ? '#ffc3b5' : n === 'madrugada' ? '#ffd9df' : '#ffffff';
  const nuvens = noite && !nublado ? '' : `<g fill="${corN}">${nuvem(300, 250, 1, 0.75, 90)}${nuvem(1080, 330, 0.8, 0.6, 110)}${nublado ? nuvem(640, 200, 1.4, 0.85, 80) + nuvem(1450, 230, 1.5, 0.9, 100) : ''}</g>`;
  const gotas = chuva ? `<rect width="1800" height="860" fill="#3a4568" opacity=".3"/><g class="cx-chuva" stroke="#dcebff" stroke-width="2" stroke-linecap="round" opacity=".55">${Array.from({ length: 90 }, () => { const x = r() * 1860, y = r() * 860; return `<path d="M${x.toFixed(0)} ${y.toFixed(0)}l-9 26" style="--dl:-${r().toFixed(2)}s"/>`; }).join('')}</g>` : '';
  const jan = luz ? ['#ffd879', '#ffc957'] : ['#bfe4ff', '#9fd2f7'];
  return `<svg class="pz pz-${n}${chuva ? ' pz-chove' : ''}" viewBox="0 0 1800 860" preserveAspectRatio="xMidYMax slice" aria-hidden="true" focusable="false"><defs>${lg('n0', C.ceu)}${C.m.map((m, i) => lg('n' + (i + 1), m)).join('')}${rg('nl', [[0, '#fffdf2'], [0.7, '#fbeecb'], [1, '#e9d6a6']])}${rg('nh', [[0, '#fff3cf', 0.6], [1, '#fff3cf', 0]], MEIO)}${rg('jan', [[0, '#ffe9a8', 0.8], [1, '#ffb84d', 0]], MEIO)}${lg('som', ['#000', '#000'])}</defs>
<rect width="1800" height="860" fill="url(#pc-n0)"/>${noite ? estrelas(170, 1800, 470) : n === 'madrugada' ? estrelas(50, 1800, 260) : ''}${astro}${nuvens}
<path d="M0 560Q130 480 260 530T520 470Q640 420 760 500T1010 480Q1150 400 1290 480T1560 460Q1690 430 1800 500V860H0z" fill="url(#pc-n1)"/>
<path d="M0 640Q180 540 380 600T760 590Q940 540 1120 600T1480 570Q1650 540 1800 600V860H0z" fill="url(#pc-n2)"/>
<path d="M0 712Q450 676 900 700T1800 690V860H0z" fill="url(#pc-n4)"/>
<path d="M1300 718h240M1340 734h160M1370 750h104M1330 770h180M1390 790h70" stroke="#fdf0c8" stroke-width="4" stroke-linecap="round" opacity=".5"/>
<path d="M0 700Q240 660 470 742T760 860H0z" fill="url(#pc-n3)"/><path d="M1800 730Q1600 716 1480 790T1300 860H1800z" fill="url(#pc-n3)"/>
${[[60, 730, 1], [130, 742, 0.75], [205, 726, 1.12], [300, 760, 0.8], [1700, 772, 1.05], [1770, 760, 1.3], [1628, 790, 0.72]].map(([x, y, s]) => pinheiro(x, y, s, C.p[0], C.p[1])).join('')}
<g transform="translate(395 664)">${luz ? '<circle cx="62" cy="62" r="150" fill="url(#pc-jan)" opacity=".5"/>' : ''}<path d="M0 40h124v66H0z" fill="${C.casa[0]}"/><path d="M62 40h62v66H62z" fill="${C.casa[1]}"/><path d="M94-6h16v34L94 18z" fill="${C.casa[1]}"/><path d="M-14 44L62-10l76 54z" fill="#e0526e"/><path d="M62-10l76 54H62z" fill="#b93a58"/><rect x="18" y="58" width="26" height="24" rx="3" fill="${jan[0]}"/><rect x="82" y="58" width="26" height="24" rx="3" fill="${jan[1]}"/><path d="M52 106V74a10 10 0 0 1 20 0v32z" fill="#46508f"/></g>${gotas}</svg>`;
}

// O topo do Início. x: { ola, data, resumo, hora, cena, manha }
export const capa = (x) => `<header class="in-head in-a${x.cena ? ' com-cena' : ''}" style="--d:0">${x.cena ? '<div class="in-cena" id="in-cena"></div>' : ''}
  <div class="cx-canto cx-canto-e in-clock"><b id="in-time">${x.hora}</b><span id="in-weather" class="in-weather"></span></div>
  <div class="cx-canto cx-canto-d in-btns" role="group" aria-label="Início"><button class="in-btn in-org" id="in-org" title="Mudar a ordem e o tamanho das caixas">${icon('grelha')}<span>Organizar</span></button><button class="in-btn" id="in-screen" title="Painel em ecrã inteiro para a TV">${icon('ecra')}<span>Modo Ecrã</span></button></div>
  <div class="in-head-main"><div class="eyebrow">${x.data}</div><h1 class="title"><button class="in-name" id="in-name" title="Mudar o nome">${x.ola}</button></h1><div class="subtitle">${x.resumo}</div>
    <div class="cx-b">${x.manha ? `<span class="in-manha"><button class="btn" id="in-manha">${icon('som')}<span>Ouvir o resumo da manhã</span></button><button class="icon-btn sm" id="in-manha-x" aria-label="Hoje não">✕</button></span>` : bt('Ver o meu dia', 'data-pc="dia"')}${bt('Novo evento', 'data-pc="evento"', 1)}</div></div>
</header>`;

// ---------- O meu dia: as tarefas, para marcar ali mesmo ----------
const CORP = { Alta: '#ff3b5c', 'Média': '#ff9f0a', Baixa: '#30b566' };
export function hero(d) {
  const abertas = d.hoje, feitas = d.feitasL, total = [...abertas, ...feitas], ordem = { Alta: 0, 'Média': 1, Baixa: 2 };
  const lista = (total.length > 4 ? total.slice(0, 4) : total.slice().sort((a, b) => (ordem[a.priority] ?? 1) - (ordem[b.priority] ?? 1) || String(a.id).localeCompare(String(b.id))));
  const n = abertas.length, resto = total.length - lista.length;
  const p = [n ? (n === 1 ? 'Falta 1 tarefa' : `Faltam ${n} tarefas`) : feitas.length ? 'Tudo feito por hoje' : 'Sem tarefas para hoje', d.atrasadas ? conta(d.atrasadas, 'atrasada', 'atrasadas') : '', d.energia ? 'energia ' + d.energia + '%' : ''].filter(Boolean).join(', ') + '.';
  return `<section class="card in-hero in-a cx cx-claro cx-dia" style="--d:2">${cab('O meu dia', p, lk('Abrir o Trabalho', 'trabalho') + bt('Nova tarefa', 'data-pc="tarefa"', 1))}
    <div class="cx-obj"><div class="cx-folha"><b>Hoje</b><div>${lista.length ? lista.map((t) => `<button type="button" data-tarefa="${esc(t.id)}" aria-pressed="${t.status === 'done'}" style="--c:${CORP[t.priority] || CORP['Média']}"><i></i><span>${esc(t.title)}</span><em>${esc(t.priority || 'Média')}</em></button>`).join('') : '<p>Nada marcado. Aproveita o dia ou junta uma tarefa.</p>'}</div>${resto > 0 ? `<a href="#/trabalho">e mais ${resto}</a>` : ''}</div></div></section>`;
}

// ---------- Água: o copo e o jarro são os do dia.js, em grande ----------
export const agua = (x) => `<section class="card dia-card dia-agua cx cx-claro cx-agua${x.agua >= x.meta ? ' meta' : ''}">${cab('Água', `${x.agua} de ${x.meta} copos. ${x.msg}`, bt('Mais um copo', 'data-corpo="agua" data-d="1"') + bt('Tirar um', `data-corpo="agua" data-d="-1"${x.agua ? '' : ' disabled'}`, 1))}<div class="cx-obj">${x.copo}</div></section>`;

// ---------- Sono: a lua arrasta-se no arco ----------
export const sono = (x) => `<section class="card dia-card dia-sono noite cx cx-escuro cx-sono">${cab('Sono', x.msg + (x.media ? ` Média de ${num(x.media)} h nos últimos 7 dias.` : ''), bt('Mais meia hora', 'data-corpo="sono" data-d="0.5"') + bt('Menos meia hora', `data-corpo="sono" data-d="-0.5"${x.h ? '' : ' disabled'}`, 1))}
  <div class="cx-obj"><svg class="sono-arco" viewBox="-8 0 256 128" role="slider" tabindex="0" aria-label="Horas de sono" aria-valuemin="0" aria-valuemax="12" aria-valuenow="${x.h}" data-sono-arco>
    <defs>${lg('s1', ['#4c2fd6', '#9c7bff', '#f1c9ff'], 1, 0)}${rg('s2', [[0, '#fffef6'], [0.6, '#fdeec4'], [1, '#d9bd78']])}${rg('s3', [[0, '#8d6bff', 0.55], [1, '#8d6bff', 0]], MEIO)}${rg('s4', [[0, '#fff1c4', 0.7], [1, '#fff1c4', 0]], MEIO)}</defs>
    <ellipse cx="120" cy="118" rx="126" ry="74" fill="url(#pc-s3)" opacity=".6"/><g transform="scale(.27)">${estrelas(50, 880, 300)}</g>
    <path d="M24 112 A96 96 0 0 1 216 112" fill="none" stroke="#2a2444" stroke-width="9" stroke-linecap="round"/>
    <path d="M24 112 A96 96 0 0 1 216 112" class="so-arc-on" pathLength="12" stroke-dasharray="${Math.min(12, x.h)} 12"/>
    <g class="so-lua" transform="translate(${x.mx.toFixed(1)} ${x.my.toFixed(1)})"><circle r="34" fill="url(#pc-s4)"/><circle r="13.5" fill="url(#pc-s2)"/><g fill="#d6bb7c" opacity=".6"><circle cx="-3.5" cy="-4" r="2.6"/><circle cx="4.500" cy="3" r="3.500"/><circle cx="-4" cy="6" r="1.7"/></g></g>
    <text x="120" y="98" class="so-h">${x.hm}</text></svg></div>
  <div class="sono-luas"><svg viewBox="0 0 238 36" role="img" aria-label="Sono dos últimos 7 dias">${x.luas}</svg></div></section>`;

// ---------- Movimento: minutos de hoje, dias ativos e minutos da semana ----------
export function mov(x) {
  const c = (r) => 2 * Math.PI * r, an = (r, p, g) => `<circle cx="335" cy="235" r="${r}" fill="none" stroke="url(#pc-${g})" stroke-width="54" opacity=".2"/>${p > 0 ? `<circle cx="335" cy="235" r="${r}" fill="none" stroke="url(#pc-${g})" stroke-width="54" stroke-linecap="round" stroke-dasharray="${(c(r) * Math.min(1, p)).toFixed(1)} ${c(r).toFixed(1)}" transform="rotate(-90 335 235)"/>` : ''}`;
  const leg = (y, cor, a, b) => `<g transform="translate(600 ${y})"><circle r="9" cy="-8" fill="${cor}"/><text x="24">${a}</text><text x="24" y="28" fill="#a1a1a6" font-size="20">${b}</text></g>`;
  return `<section class="card dia-card dia-mov cx cx-escuro cx-mov">${cab('Movimento', `${x.min} dos ${x.meta} minutos de hoje.${x.min >= x.meta ? ' Meta cumprida.' : ''}`, bt('Mais 5 minutos', 'data-corpo="mov" data-d="5"') + bt('Mais 15 minutos', 'data-corpo="mov" data-d="15"', 1) + (x.desfaz ? '<button type="button" class="link-btn" data-a="mov-undo">Desfazer</button>' : ''))}
    <div class="cx-obj">${svg(`<defs>${lg('mv1', ['#ff2d6f', '#ff7a3d'], 1, 1)}${lg('mv2', ['#a6ff2e', '#29d66a'], 1, 1)}${lg('mv3', ['#28e0ff', '#2a7bff'], 1, 1)}${rg('mv4', [[0, '#ff3d6e', 0.35], [1, '#ff3d6e', 0]], MEIO)}</defs><circle cx="335" cy="235" r="330" fill="url(#pc-mv4)"/>${an(192, x.min / x.meta, 'mv1')}${an(132, x.dias / 7, 'mv2')}${an(72, x.semana / (x.meta * 7), 'mv3')}<g font-size="24" fill="#f5f5f7">${leg(150, '#ff4b5e', 'Hoje', `${x.min} de ${x.meta} min`)}${leg(235, '#6bea4b', 'Dias ativos', `${x.dias} de 7 esta semana`)}${leg(320, '#29a9ff', 'Semana', `${x.semana} de ${x.meta * 7} min`)}</g>`)}</div></section>`;
}

// ---------- Família ----------
export function anos(d) {
  const [a, ...r] = d.bdays, sao = (b) => { const n = dias(keyOf(b.d)); return n === 0 ? 'hoje' : `${quando(n)}, a ${dataTxt(keyOf(b.d))}`; };
  const p = a ? `${esc(a.c.name)} faz anos ${sao(a)}.` : 'Junta os aniversários de quem mais importa.';
  const outros = r.slice(0, 2).map((b) => `${esc(b.c.name)} ${quando(dias(keyOf(b.d)))}`).join(' e ');
  const bal = (x, y, s, b, id) => `<g transform="translate(${x} ${y}) scale(${s})"><g class="cx-bal"><path d="M0 84q-14 70 6 130t-4 130" stroke="#b98aa0" stroke-width="2.500" fill="none"/><path d="M0-84C52-84 74-44 70-6 66 40 28 76 0 80-28 76-66 40-70-6-74-44-52-84 0-84z" fill="url(#pc-${id})"/><path d="M-9 90L0 78 9 90z" fill="${b}"/><path d="M-40-46q12-22 32-24" stroke="#fff" stroke-width="9" stroke-linecap="round" fill="none" opacity=".75"/></g></g>`;
  return `<section class="card in-kpi-fam in-a cx cx-claro cx-fam" style="--d:7.5">${cab('Família', p + (outros ? ` Depois, ${outros}.` : ''), lk('Abrir a Família', 'familia') + bt('Novo contacto', 'data-pc="contacto"', 1))}
    <div class="cx-obj">${svg(`<defs>${[['b1', '#ff9db8', '#f0386b'], ['b2', '#ffe08a', '#ffab2e'], ['b3', '#a9c8ff', '#3f74f0'], ['b4', '#c9f0d8', '#2fb37a'], ['b5', '#d9c2ff', '#8a55ea']].map(([i, c1, c2]) => rg(i, [[0, '#fff'], [0.18, c1], [1, c2]])).join('')}${lg('b6', ['#fff', '#ffe3ec'])}</defs>
${bal(190, 150, 0.95, '#d92b5c', 'b1')}${bal(300, 95, 0.8, '#e8951a', 'b2')}${bal(610, 95, 0.86, '#3163d6', 'b3')}${bal(716, 160, 1, '#7441d1', 'b5')}${bal(806, 95, 0.66, '#24966a', 'b4')}
<ellipse cx="450" cy="462" rx="250" ry="14" fill="#c4507a" opacity=".22"/><path d="M225 440h450q-10 20-40 20H265q-30 0-40-20z" fill="#fff"/><path d="M280 330h340v110H280z" fill="url(#pc-b6)"/><path d="M280 330h340v34q-21 34-42 0-21 40-43 0-21 30-42 0-22 44-43 0-21 30-42 0-22 38-43 0-21 32-42 0-21 40-43 0z" fill="#ff6d94"/><path d="M335 232h230v98H335z" fill="url(#pc-b6)"/><path d="M335 232h230v28q-19 32-38 0-20 38-39 0-19 28-38 0-19 38-38 0-20 28-39 0-19 34-38 0z" fill="#ffb84d"/>
${[385, 450, 515].map((x, i) => `<path d="M${x - 7} 170h14v62h-14z" fill="${['#3f74f0', '#f0386b', '#2fb37a'][i]}"/><g class="cx-chama"><path d="M${x} 126q17 22 0 40-17-18 0-40z" fill="#ffb52e"/><path d="M${x} 144q8 12 0 21-8-9 0-21z" fill="#fff4c4"/></g>`).join('')}`)}</div></section>`;
}

// ---------- Diário: o livro aberto, com os últimos 30 dias na página da esquerda ----------
export function diario(d, g) {
  const hoje = d.words[d.today] || 0;
  const p = hoje ? `Hoje escreveste ${conta(hoje, 'palavra', 'palavras')}.` : 'A tua página de hoje está em branco.';
  return `<section class="card in-pulse in-a cx cx-escuro cx-diario" style="--d:6">${cab('Diário', p, lk('Escrever', 'diario'))}
    <div class="cx-obj">${svg(`<defs>${lg('d1', ['#f8fbf8', '#dfe9e4'], 1, 0)}${lg('d2', ['#ffffff', '#e4ece8'], 1, 0)}${lg('d3', ['#1fa588', '#0d5c4d'])}${lg('d4', ['#ffe7a6', '#e8b64a'])}${rg('d5', [[0, '#3ad6b2', 0.35], [1, '#3ad6b2', 0]], MEIO)}</defs><ellipse cx="450" cy="300" rx="460" ry="250" fill="url(#pc-d5)"/>
<path d="M70 120q190-60 380 6 190-66 380-6l30 330H40z" fill="url(#pc-d3)"/><path d="M96 104q180-56 354 14v324Q260 380 70 430z" fill="url(#pc-d1)"/><path d="M804 104q-180-56-354 14v324q190-62 380-12z" fill="url(#pc-d2)"/><path d="M450 118v324q-26-14-46-18l12-318q20 4 34 12z" fill="#b9cbc4" opacity=".6"/><path d="M450 118v324q26-14 46-18l-12-318q-20 4-34 12z" fill="#c9d8d2" opacity=".5"/>
<g stroke="#b7cbc4" stroke-width="2" fill="none">${[0, 1, 2, 3, 4, 5].map((i) => `<path d="M496 ${182 + i * 40}q136-46 ${286 + i * 3}-6"/>`).join('')}</g>
<g fill="#22453d"><text x="122" y="172" font-size="38" font-weight="700" letter-spacing="-1">${g.total.toLocaleString('pt-PT')}</text><text x="122" y="200" font-size="18" fill="#4b6b63">${g.total === 1 ? 'palavra' : 'palavras'} em 30 dias</text>${g.streak > 1 ? `<text x="396" y="200" font-size="18" text-anchor="end" fill="#4b6b63">${g.streak} dias seguidos</text>` : ''}</g>
<svg x="118" y="222" width="280" height="150" viewBox="0 0 300 90" preserveAspectRatio="none" class="cx-barras">${g.svg.replace(/^<svg[^>]*>|<\/svg>$/g, '')}</svg>
<path d="M560 100l26-6-4 236-13-22-17 20z" fill="#ff6d94"/><g transform="translate(640 330) rotate(-38)"><path d="M0-13h200a13 13 0 0 1 0 26H0z" fill="#112233"/><path d="M0-13h200a13 13 0 0 1 9 4H0z" fill="#4a6a78"/><path d="M60-13h12v26H60z" fill="url(#pc-d4)"/><path d="M0-13L-46 0 0 13z" fill="url(#pc-d4)"/><path d="M-46 0h30" stroke="#6b4e00" stroke-width="2"/></g>`)}</div></section>`;
}

// ---------- Hábitos: uma planta por hábito, que cresce com a semana ----------
const VASOS = [['#7cc4ff', '#4a9fe8'], ['#b197ff', '#8a68ea'], ['#ff9db8', '#f06a8e'], ['#7fd6b0', '#3fae82'], ['#ffc978', '#f0a13c'], ['#8fb0ff', '#5d82ea']];
const folha = (x, y, r, s) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})"><path d="M0 0Q-34-46 0-108 34-46 0 0z" fill="#37b26c"/><path d="M0 0Q34-46 0-108z" fill="#1f8a4e"/></g>`;
const flor = (x, y, s, c) => `<g transform="translate(${x} ${y}) scale(${s})">${[0, 60, 120, 180, 240, 300].map((r) => `<ellipse cy="-24" rx="15" ry="24" fill="${c}" transform="rotate(${r})"/>`).join('')}<circle r="13" fill="#ffd34d"/></g>`;
function planta(n, i, cor) {
  const st = n >= 6 ? 4 : n >= 4 ? 3 : n >= 2 ? 2 : n >= 1 ? 1 : 0, [a, b] = VASOS[i % VASOS.length];
  const pl = [
    '<path d="M-52 322q52-22 104 0z" fill="#3d4a63"/>',
    `<path d="M0 330V275" stroke="#2f9d5c" stroke-width="7"/>${folha(0, 296, -50, 0.5)}${folha(0, 296, 50, 0.5)}`,
    `<path d="M0 330V240" stroke="#2f9d5c" stroke-width="7"/>${folha(0, 290, -58, 0.75)}${folha(0, 290, 58, 0.75)}${folha(0, 250, 0, 0.6)}`,
    `<path d="M0 330Q6 250 0 180" stroke="#2f9d5c" stroke-width="7" fill="none"/>${folha(0, 290, -60, 0.85)}${folha(0, 290, 60, 0.85)}${folha(0, 235, -46, 0.8)}${folha(0, 235, 46, 0.8)}${folha(0, 190, 0, 0.7)}`,
    `<path d="M0 330Q-8 200 0 90" stroke="#2f9d5c" stroke-width="8" fill="none"/>${[[290, 1], [235, 1.05], [180, 0.95]].map(([y, s]) => folha(-3, y, -62, s) + folha(-3, y, 62, s)).join('')}${folha(-3, 130, -34, 0.7)}${folha(-3, 130, 34, 0.7)}${flor(0, 72, 1.35, cor)}`
  ][st];
  return `<svg class="cx-vaso" viewBox="-115 20 230 452" preserveAspectRatio="xMidYMax meet" aria-hidden="true"><ellipse cx="4" cy="462" rx="92" ry="9" fill="#000" opacity=".1"/>${pl}<path d="M-72 340H72l-16 118H-56z" fill="${a}"/><path d="M10 340h62l-16 118H18z" fill="${b}"/><path d="M-80 322H80v28H-80z" fill="${a}"/><path d="M10 322h70v28H10z" fill="${b}"/></svg>`;
}
// xs: [{ id, nome, icone, cor, v, meta, semana, seguidos }]
export function habitos(xs, { feitos, resto }) {
  const p = xs.length ? `${feitos} de ${xs.length} feitos hoje. Cada dia cumprido faz a planta crescer.` : 'Cria hábitos simples, como beber água ou ler. Cada dia cumprido faz a planta crescer.';
  const vista = xs.length ? xs : [{ v: 0, semana: 2 }, { v: 0, semana: 7 }, { v: 0, semana: 4 }];
  return `<section class="card in-habits in-a cx cx-claro cx-hab" style="--d:4">${cab('Hábitos', p, bt('Novo hábito', 'data-new="habito"') + lk('Ver a Revisão', 'revisao', 1))}
    <div class="cx-obj cx-vasos n${Math.min(6, vista.length)}">${vista.map((h, i) => `<div class="in-hab${h.id && h.v >= h.meta ? ' done' : ''}" style="--ac:${h.cor || '#8b6cff'}">${planta(h.semana, i, '#ff7fa8')}${h.id ? `
      <div class="cx-hab-b">${h.meta > 1 ? `<span class="in-count" role="group" aria-label="${esc(h.nome)}">${Array.from({ length: h.meta }, (_, k) => `<button class="in-drop${k < h.v ? ' on' : ''}" data-hcount="${h.id}" data-n="${k + 1}" aria-label="${k + 1} de ${h.meta}"></button>`).join('')}</span>` : `<button class="in-check${h.v >= 1 ? ' on' : ''}" data-htoggle="${h.id}" aria-pressed="${h.v >= 1}" aria-label="Marcar ${esc(h.nome)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"></path></svg></button>`}</div>
      <button class="in-hab-name" data-hedit="${h.id}"><b>${h.icone ? esc(h.icone) + ' ' : ''}${esc(h.nome)}</b><span>${h.semana} de 7 dias${h.seguidos > 1 ? `, ${h.seguidos} seguidos` : ''}</span></button>` : ''}</div>`).join('')}</div>${resto ? `<p class="cx-nota">${conta(resto, 'hábito não é', 'hábitos não são')} para hoje.</p>` : ''}</section>`;
}

// ---------- O ano em semanas ----------
export function numeros(d, y) {
  const c = ['#2a7bff', '#4a63ff', '#7a55ff', '#b04cf0', '#ff4b9a', '#ff6a5a', '#ff9a3d'];
  const cx = Array.from({ length: 52 }, (_, i) => { const x = 86 + (i % 13) * 56.5, yy = 30 + (i / 13 | 0) * 76, f = i + 1 <= y.weekNow; return `<rect x="${x}" y="${yy}" width="46" height="62" rx="13"${i + 1 === y.weekNow ? ' class="cx-agora"' : ''} fill="${f ? c[((i % 13 + (i / 13 | 0) * 2) * 6 / 18) | 0] : 'none'}" ${f ? '' : 'stroke="#5a5d6e" stroke-width="2.5"'}/>`; }).join('');
  const N = [[y.goalsDone, 'objetivos cumpridos'], [d.habitosAno, 'hábitos feitos'], [d.diasEscritosAno, 'dias escritos'], [d.tarefasAno, 'tarefas finalizadas'], [d.publicadosAno, 'publicações']];
  return `<section class="card in-year in-a cx cx-escuro cx-ano" style="--d:3">${cab(d.year, y.weeksLeft ? `${y.weeksLeft === 1 ? 'Falta 1 semana' : `Faltam ${y.weeksLeft} semanas`} para o fim do ano. Já passou ${y.yearPct}%.` : 'É o último dia do ano.', lk('Abrir a Revisão', 'revisao') + lk('Ver o calendário', 'calendario', 1))}
    <div class="cx-obj"><svg viewBox="0 0 900 340" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Semana ${y.weekNow} de 52"><defs>${rg('y1', [[0, '#7a55ff', 0.4], [1, '#7a55ff', 0]], MEIO)}</defs><ellipse cx="450" cy="170" rx="450" ry="190" fill="url(#pc-y1)"/>${cx}</svg></div>
    <div class="in-nums">${N.map(([n, t]) => `<div><b data-count="${n}">${n}</b><span>${t}</span></div>`).join('')}</div></section>`;
}

// ---------- Instagram e Saúde ----------
export function ig(d) {
  const p = d.up[0], img = p && p.image && /^(data:image\/|https:|blob:)/.test(p.image) ? `<image href="${esc(p.image)}" x="330" y="96" width="240" height="300" preserveAspectRatio="xMidYMid slice" clip-path="url(#pc-ic)"/>` : `<g clip-path="url(#pc-ic)"><rect x="330" y="96" width="240" height="300" fill="url(#pc-i2)"/><circle cx="500" cy="170" r="34" fill="#fff3b0"/><path d="M330 330q60-80 120-30t120-40v140H330z" fill="#5b3ad0"/><path d="M330 360q80-50 130-10t110-20v70H330z" fill="#35218f"/></g>`;
  return `<section class="card in-kpi-ig in-a cx cx-escuro cx-ig" style="--d:7">${cab('Instagram', p ? `${esc(p.kind || 'Publicação')} ${quando(dias(p.date))}, às ${esc(p.time)}.${p.caption ? ' «' + esc(p.caption.split('\n')[0].slice(0, 70)) + '»' : ''}` : 'Nada agendado. Escolhe a próxima publicação.', lk('Abrir o Instagram', 'instagram') + bt('Nova publicação', 'data-pc="publicacao"', 1))}
    <div class="cx-obj">${svg(`<defs>${lg('i2', ['#ff9a6b', '#ff5f9a', '#8d4bd8'])}<clipPath id="pc-ic"><rect x="330" y="96" width="240" height="300"/></clipPath>${lg('i3', ['#fff', '#ffe1f0'])}</defs><g opacity=".9"><rect x="80" y="190" width="150" height="190" rx="26" fill="#fff" opacity=".16" transform="rotate(-10 155 285)"/><rect x="670" y="170" width="150" height="190" rx="26" fill="#fff" opacity=".16" transform="rotate(9 745 265)"/></g>
<rect x="300" y="10" width="300" height="520" rx="46" fill="#120a1e"/><rect x="314" y="24" width="272" height="506" rx="34" fill="#fff"/><circle cx="350" cy="62" r="16" fill="url(#pc-i2)"/><rect x="376" y="52" width="96" height="9" rx="4.500" fill="#2a2140"/><rect x="376" y="67" width="60" height="7" rx="3.500" fill="#b9b2c9"/>${img}
<path d="M352 440c-14-10-20-18-20-26 0-13 15-16 20-5 5-11 20-8 20 5 0 8-6 16-20 26z" fill="#ff2f6d"/><path d="M412 412a15 14 0 1 1-10 24l-10 4 4-10a15 14 0 0 1 16-18z" fill="none" stroke="#2a2140" stroke-width="4"/><rect x="332" y="452" width="150" height="8" rx="4" fill="#cfc9dc"/>
<g transform="translate(618 120)"><rect width="150" height="66" rx="24" fill="url(#pc-i3)"/><path d="M20 62l-14 26 34-22z" fill="#ffe1f0"/><path d="M44 45c-13-9-18-16-18-23 0-11 13-14 18-4 5-10 18-7 18 4 0 7-5 14-18 23z" fill="#ff2f6d"/><rect x="74" y="28" width="52" height="10" rx="5" fill="#8d4bd8"/></g>`)}</div></section>`;
}
export function saude(d) {
  const s = d.saude, c = s.consultas[0], n = s.late.length;
  return `<section class="card in-kpi-sd in-a cx cx-claro cx-saude" style="--d:8">${cab('Saúde', `${n ? conta(n, 'toma', 'tomas') + ' por marcar.' : 'Medicação em dia.'} ${c ? `Consulta ${quando(dias(c.date))}, às ${esc(c.time)}.` : 'Sem consultas nos próximos dias.'}`, lk('Abrir a Saúde', 'saude') + lk('Relaxar um pouco', 'relaxar', 1))}
    <div class="cx-obj">${svg(`<defs>${rg('h1', [[0, '#ffb3c4'], [0.45, '#ff5b7f'], [1, '#d61f55']])}${rg('h2', [[0, '#fff', 0.9], [1, '#fff', 0]], MEIO)}${lg('h3', ['#ffffff', '#d9f3ec'])}${lg('h4', ['#48c9a5', '#1f9d7d'])}</defs><circle cx="450" cy="240" r="260" fill="url(#pc-h2)"/>
<path d="M0 300h210l28-64 44 130 40-176 40 150 22-40h66" fill="none" stroke="#1f9d7d" stroke-width="9" stroke-linecap="round" stroke-linejoin="round" opacity=".55"/><path d="M690 300h210" stroke="#1f9d7d" stroke-width="9" stroke-linecap="round" opacity=".55"/>
<g class="cx-coracao"><path d="M450 430C330 344 262 276 262 190c0-62 46-108 104-108 36 0 66 18 84 48 18-30 48-48 84-48 58 0 104 46 104 108 0 86-68 154-188 240z" fill="url(#pc-h1)"/><path d="M306 176q8-46 52-54" stroke="#fff" stroke-width="16" stroke-linecap="round" fill="none" opacity=".7"/></g>
<g transform="translate(676 350) rotate(-24)"><rect x="-74" y="-28" width="148" height="56" rx="28" fill="url(#pc-h3)"/><path d="M0-28h46a28 28 0 0 1 0 56H0z" fill="url(#pc-h4)"/><rect x="-52" y="-16" width="90" height="8" rx="4" fill="#fff" opacity=".7"/></g><g transform="translate(196 396)"><circle r="42" fill="url(#pc-h3)"/><path d="M-22 0h44M0-22v44" stroke="#1f9d7d" stroke-width="12" stroke-linecap="round"/></g>`)}</div></section>`;
}

// ---------- a faixa que passa para os lados ----------
const VIAGEM = {
  japao: () => `<defs>${lg('j0', ['#3a1c71', '#d1366f', '#ff7a45', '#ffd36b'])}${lg('j1', ['#6d4bb0', '#a34d93'])}${lg('j2', ['#54246f', '#2c1450'])}${lg('j3', ['#ff9a5a', '#6a2f86'])}${rg('j4', [[0, '#fff6d8'], [1, '#ffe07a']], MEIO)}</defs><rect width="1600" height="800" fill="url(#pc-j0)"/><circle cx="1130" cy="330" r="150" fill="url(#pc-j4)"/><path d="M480 610Q760 520 960 262q34-30 68 0 20-16 40 0 34-24 60 6Q1300 520 1600 600V640H480z" fill="url(#pc-j1)"/><path d="M960 262q34-30 68 0 20-16 40 0 34-24 60 6 46 66 92 122l-44-18-30 34-46-44-40 52-44-54-42 40-22-46-50 32q56-64 98-124z" fill="#fff"/><path d="M1068 262q34-24 60 6 46 66 92 122l-44-18-30 34-46-44z" fill="#e6c4e6"/><path d="M0 600Q300 560 620 596T1240 590 1600 604V800H0z" fill="url(#pc-j3)"/><path d="M980 640h300M1030 664h200M1000 692h260" stroke="#ffe9b0" stroke-width="5" stroke-linecap="round" opacity=".7"/><path d="M0 610Q220 560 420 640T760 800H0z" fill="url(#pc-j2)"/><g transform="translate(300 640)" fill="#2a0f3f"><path d="M-70-12h140l-12-20H-58zM-58-62h116l-12-20H-46zM-46-108H46l-12-20h-68zM-32-150h64L0-184z"/><path d="M-44-12h88V20h-88zM-36-62h72v30h-72zM-28-108h56v26h-56zM-20-150h40v22h-40zM-3-230h6v50h-6z"/><path d="M-14-6h28v26h-28zM-10-54h20v18h-20zM-8-102H8v16H-8z" fill="#ffc45e"/></g><path d="M1600 60Q1450 90 1380 40M1600 130Q1480 150 1400 120" stroke="#2a0f3f" stroke-width="12" fill="none" stroke-linecap="round"/>${(() => { const r = acaso(31); return Array.from({ length: 46 }, () => { const x = 1370 + r() * 230, y = 20 + r() * 150, q = 10 + r() * 13; return `<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${q.toFixed(0)}" fill="${['#ff9fc0', '#ffc4d8', '#ff7fa8'][r() * 3 | 0]}"/>`; }).join(''); })()}`,
  mar: () => `<defs>${lg('k0', ['#0f2d7a', '#3b6fd6', '#ff9a7a', '#ffd38a'])}${lg('k1', ['#ffb98a', '#2f6fc0', '#12337f'])}${rg('k2', [[0, '#fff8dc'], [1, '#ffdf85']], MEIO)}${lg('k3', ['#6b5bb5', '#43408f'])}${lg('k4', ['#ffffff', '#cfdcf5'])}</defs><rect width="1600" height="800" fill="url(#pc-k0)"/><circle cx="1090" cy="410" r="130" fill="url(#pc-k2)"/><g fill="#fff" opacity=".75"><g transform="translate(1300 112) scale(.46)"><ellipse rx="150" ry="30"/><ellipse cx="-40" cy="-24" rx="64" ry="42"/><ellipse cx="50" cy="-34" rx="76" ry="54"/></g><g transform="translate(1390 250) scale(.8)"><ellipse rx="150" ry="30"/><ellipse cx="-40" cy="-24" rx="64" ry="42"/><ellipse cx="50" cy="-34" rx="76" ry="54"/></g></g><path d="M700 520Q820 430 900 460T1040 400Q1120 350 1220 430T1420 440Q1520 420 1600 470V540H700z" fill="url(#pc-k3)"/><path d="M0 520h1600v280H0z" fill="url(#pc-k1)"/><path d="M960 556h260M1000 590h180M930 628h320" stroke="#fff0bd" stroke-width="6" stroke-linecap="round" opacity=".7"/><g transform="translate(1330 620)"><path d="M-130 0h260q-20 46-70 46H-70q-46 0-60-46z" fill="#fff"/><path d="M-6-8V-210L-110-8z" fill="#ff5d6c"/><path d="M8-8V-180L100-8z" fill="#fff"/></g><g transform="translate(980 170) rotate(-12)"><path d="M42-14L-34-104h-26L-14-14z" fill="#9fb3dc"/><rect x="-16" y="-68" width="34" height="13" rx="6.5" fill="#8ea4d2"/><path d="M-96-17L-142-76h-28L-152-12z" fill="#ff5d6c"/><path d="M-164-15Q-130-20-96-20H104Q148-18 166 3 148 19 104 20H-50Q-112 17-164-15z" fill="url(#pc-k4)"/><path d="M124-15q20 4 31 11l-25 1q-6-5-6-12z" fill="#3c5fae"/><path d="M-84-5H106" stroke="#7f9bd6" stroke-width="5" stroke-linecap="round" stroke-dasharray="0 13"/><path d="M-104-5L-160 34h-22L-142-7z" fill="#b9c9ea"/><rect x="-22" y="60" width="42" height="17" rx="8.5" fill="#8ea4d2"/><path d="M44 5L-54 138h-28L-24 7z" fill="#b9c9ea"/></g>`
};
const ARTE = {
  filmes: () => `<defs>${lg('f0', ['#12041f', '#3b0a3f', '#7a1147'])}${lg('f1', ['#ffffff', '#9fd0ff'])}${lg('f2', ['#c4183f', '#6d0c2f'])}${rg('f3', [[0, '#bfe2ff', 0.55], [1, '#bfe2ff', 0]], MEIO)}</defs><rect width="1600" height="800" fill="url(#pc-f0)"/><ellipse cx="1060" cy="300" rx="620" ry="330" fill="url(#pc-f3)"/><g transform="translate(140 6)"><path d="M720 96h720v390H720z" fill="#0d0716"/><path d="M738 114h684v354H738z" fill="url(#pc-f1)"/><path d="M738 380q120-90 230-30t210-40 244 30v128H738z" fill="#4f7fd6"/><path d="M738 420q170-60 330-10t354-20v78H738z" fill="#27408f"/><circle cx="1240" cy="210" r="48" fill="#ffd36b"/></g>${[0, 1, 2].map((l) => { const y = 560 + l * 88, n = 9 - l, w = 1600 / n; return Array.from({ length: n + 1 }, (_, i) => { const x = i * w - (l % 2 ? w / 2 : 0); return `<path d="M${x + 8} ${y + 200}V${y + 34}q0-34 34-34h${w - 84}q34 0 34 34v166z" fill="url(#pc-f2)" opacity="${0.55 + l * 0.22}"/><path d="M${x + 24} ${y + 30}q4-16 20-16h${w - 88}" stroke="#ff7d98" stroke-width="4" fill="none" opacity=".4"/>`; }).join(''); }).join('')}<path d="M0 640h1600v160H0z" fill="#12041f" opacity=".55"/>`,
  musica: () => `<defs>${lg('u0', ['#ff5f3c', '#ff2d78'], 1, 1)}${rg('u1', [[0, '#3a3a44'], [1, '#0b0b10']], MEIO)}${lg('u3', ['#e8ebf2', '#8d94a6'], 1, 1)}</defs><rect width="1600" height="800" fill="url(#pc-u0)"/><circle cx="1130" cy="430" r="620" fill="#fff" opacity=".07"/><circle cx="1130" cy="430" r="470" fill="#fff" opacity=".08"/><ellipse cx="1150" cy="480" rx="350" ry="340" fill="#7d0b3a" opacity=".35"/><circle cx="1130" cy="430" r="340" fill="url(#pc-u1)"/>${Array.from({ length: 14 }, (_, i) => `<circle cx="1130" cy="430" r="${150 + i * 13}" fill="none" stroke="#fff" stroke-opacity="${i % 4 ? 0.07 : 0.16}" stroke-width="2"/>`).join('')}<path d="M1130 430L900 190A332 332 0 0 1 1010 121zM1130 430l230 240a332 332 0 0 1-110 69z" fill="#fff" opacity=".09"/><circle cx="1130" cy="430" r="118" fill="#ffd84d"/><path d="M1130 312a118 118 0 0 1 0 236z" fill="#ffb52e"/><circle cx="1130" cy="430" r="13" fill="#ff3f63"/><circle cx="1480" cy="130" r="58" fill="url(#pc-u3)"/><circle cx="1480" cy="130" r="26" fill="#555c6e"/><path d="M1480 130L1440 470l-90 90" stroke="url(#pc-u3)" stroke-width="18" fill="none" stroke-linejoin="round"/><path d="M1368 532l28 30-52 50-28-30z" fill="#343946"/>`,
  livros: () => `<defs>${lg('l0', ['#04364a', '#0b7285', '#7fd1c7'])}${lg('l1', ['#fff3cf', '#ffcf66'])}${rg('l2', [[0, '#fff0bd', 0.85], [1, '#fff0bd', 0]], MEIO)}</defs><rect width="1600" height="800" fill="url(#pc-l0)"/><circle cx="1330" cy="330" r="430" fill="url(#pc-l2)"/><path d="M0 660h1600v140H0z" fill="#032733"/><path d="M0 660h1600v14H0z" fill="#0d5566"/>${[[640, 600, 560, 60, '#ff5d5d', '#d63a48'], [690, 536, 480, 64, '#ffd166', '#e8a93a'], [660, 478, 500, 58, '#f7f4ea', '#d8d3c2'], [720, 410, 420, 68, '#3d6bff', '#2447c9']].map(([x, y, w, h, a, b]) => `<path d="M${x} ${y}h${w}v${h}H${x}z" fill="${a}"/><path d="M${x} ${y + h * 0.62}h${w}V${y + h}H${x}z" fill="${b}"/><path d="M${x + 34} ${y}h10v${h}h-10zM${x + w - 60} ${y}h10v${h}h-10z" fill="#fff" opacity=".4"/>`).join('')}<path d="M760 408Q850 350 930 392 1010 350 1100 408V396Q1010 330 930 374 850 330 760 396z" fill="#fff"/><path d="M930 374v18q80-42 170 16v-12q-90-66-170-22z" fill="#d9e6e6"/><g transform="translate(1330 0)"><path d="M-10 330h20v300h-20z" fill="#e9f3f2"/><path d="M0 330h10v300H0z" fill="#b8cfd0"/><path d="M-90 660q0-36 90-36t90 36z" fill="#e9f3f2"/><path d="M-150 340L-84 180H84l66 160z" fill="url(#pc-l1)"/><path d="M0 180h84l66 160H0z" fill="#ffb93f" opacity=".4"/></g>`,
  festivais: () => { const r = acaso(97); return `<defs>${lg('v0', ['#0b0a3a', '#4a1fb8', '#ff3f9a', '#ff9a4d'])}${rg('v2', [[0, '#fff', 0.9], [1, '#ff9cf0', 0]], MEIO)}</defs><rect width="1600" height="800" fill="url(#pc-v0)"/>${estrelas(60, 1600, 220)}${[[-420, '#6ff3ff'], [-230, '#ff8cf0'], [0, '#fff2a8'], [230, '#ff8cf0'], [420, '#6ff3ff']].map(([d, c]) => `<path d="M1080 480L${1080 + d - 60} -20h120z" fill="${c}" opacity=".24"/>`).join('')}<ellipse cx="1080" cy="500" rx="420" ry="150" fill="url(#pc-v2)" opacity=".8"/><path d="M740 610V330q340-150 680 0v280h-40V360q-300-120-600 0v250z" fill="#160d45"/><path d="M780 560h600v60H780z" fill="#160d45"/><path d="M800 380h70v180h-70zM1290 380h70v180h-70z" fill="#0d0830"/>${[410, 460, 510].map((y) => `<circle cx="835" cy="${y}" r="20" fill="#3b2a8f"/><circle cx="1325" cy="${y}" r="20" fill="#3b2a8f"/>`).join('')}<g fill="#160d45"><circle cx="1080" cy="462" r="17"/><path d="M1056 560l8-66q16-18 32 0l40-32 8 10-42 44 8 44zM980 560v-60q0-18 16-18t16 18v60z"/><circle cx="996" cy="466" r="14"/></g>${[0, 1].map((l) => Array.from({ length: 30 }, (_, i) => { const x = Math.round(i * 56 + (l ? 26 : 0) + r() * 16), y = Math.round((l ? 700 : 640) + r() * 34), q = l ? 31 : 24; return `<g fill="${l ? '#08041f' : '#1b0f4d'}"><circle cx="${x}" cy="${y}" r="${q}"/><path d="M${(x - q * 1.6).toFixed(0)} 800q0-${(q * 2.6).toFixed(0)} ${(q * 1.6).toFixed(0)}-${(q * 2.6).toFixed(0)}t${(q * 1.6).toFixed(0)} ${(q * 2.6).toFixed(0)}z" transform="translate(0 ${l ? 20 : 0})"/>${r() > 0.55 ? `<path d="M${x + q} ${y + 20}l${(10 + r() * 14).toFixed(0)}-${(70 + r() * 40).toFixed(0)}" stroke="${l ? '#08041f' : '#1b0f4d'}" stroke-width="${l ? 15 : 12}" stroke-linecap="round"/>` : ''}</g>`; }).join('')).join('')}`; }
};

async function dadosFaixa() {
  const hoje = keyOf(new Date()), v = new Set(visiveis()), ler = async (s, p = '') => (await db.all(s).catch(() => [])).filter(([k, x]) => x && String(k).startsWith(p)).map(([, x]) => x);
  const out = [];
  if (v.has('viagens')) {
    const vs = await ler('viagens'), a = vs.filter((x) => x.estado !== 'feita' && (x.fim || x.inicio || '') >= hoje && x.inicio).sort((x, y) => x.inicio.localeCompare(y.inicio))[0], s = !a && vs.find((x) => x.estado === 'sonho'), t = a || s;
    const jp = t && /jap|t[óo]qui|qui?oto|[óo]s?aka/i.test((t.destino || '') + ' ' + (t.pais || ''));
    out.push({ id: 'viagens', sup: a ? 'A próxima viagem' : s ? 'Uma viagem de sonho' : 'Viagens', t: t ? t.destino : 'Para onde vamos?', b: t ? 'Ver a viagem' : 'Planear uma viagem', x: a ? [a.inicio > hoje ? quando(dias(a.inicio))[0].toUpperCase() + quando(dias(a.inicio)).slice(1) : 'A decorrer', `De ${dataTxt(a.inicio)}${a.fim ? ` a ${dataTxt(a.fim)}` : ''}.`] : s ? ['Por marcar', 'Escolhe as datas quando quiseres.'] : ['Sem viagens marcadas', 'Guarda aqui os destinos com que sonhas.'], arte: jp ? VIAGEM.japao : VIAGEM.mar });
  }
  if (v.has('filmes')) {
    const { estadoDe } = await import('./episodios.js'), fs = (await ler('cinema', 'sv:')).filter((x) => !x.removed && !x.oculto);
    const m = fs.filter((x) => estadoDe(x) === 'aver').sort((a, b) => String(b.lastWatched || '').localeCompare(String(a.lastWatched || ''))), q = fs.filter((x) => estadoDe(x) === 'quero').length;
    out.push({ id: 'filmes', sup: 'Hoje à noite', t: 'Filmes e séries', b: m[0] ? 'Continuar a ver' : 'Escolher um filme', x: m[0] ? [m[0].name, m.length > 1 ? `e mais ${m.length - 1} a meio.` : 'está a meio.'] : [q ? `${q} por ver` : 'Vê o que está em cartaz', q ? 'A sala é toda tua.' : 'nos cinemas perto de ti.'], arte: ARTE.filmes });
  }
  if (v.has('musica')) {
    const ds = (await db.all('musica').catch(() => [])).filter(([k, x]) => x && String(k).startsWith('dia:')).sort((a, b) => b[0].localeCompare(a[0]))[0];
    const eHoje = ds && ds[0] === 'dia:' + hoje;
    out.push({ id: 'musica', sup: 'A canção do dia', t: 'Música', b: 'Abrir a Música', x: ds ? [`«${ds[1].title}»${ds[1].artist ? ', ' + ds[1].artist : ''}`, eHoje ? 'é a canção de hoje.' : `foi a de ${dataTxt(ds[0].slice(4))}.`] : ['Escolhe a de hoje', 'e diz porquê.'], arte: ARTE.musica });
  }
  if (v.has('livros')) {
    const { lastPage } = await import('./livros-extra.js'), ls = await ler('livros'), l = ls.find((b) => b.status === 'a-ler' && b.title), pr = ls.filter((b) => b.status === 'por-ler' && b.title).length, pg = l ? lastPage(l) : 0;
    out.push({ id: 'livros', sup: 'Na mesa de cabeceira', t: 'Livros', b: l ? 'Continuar a ler' : 'Escolher um livro', x: l ? [`«${l.title}»`, pg ? `Página ${pg}${l.pages ? ' de ' + l.pages : ''}.` : l.author ? `de ${l.author}.` : ''] : [pr ? `${pr} por ler na estante` : 'A estante espera por ti', pr ? 'Qual vem a seguir?' : 'Junta o primeiro livro.'], arte: ARTE.livros });
  }
  if (v.has('festivais')) {
    const f = (await ler('festivais')).filter((x) => x.inicio && x.inicio >= hoje).sort((a, b) => a.inicio.localeCompare(b.inicio))[0];
    out.push({ id: 'festivais', sup: f ? 'O próximo festival' : 'Quando o verão chegar', t: f ? f.nome : 'Festivais', b: f ? 'Ver o festival' : 'Escolher um festival', x: f ? [f.estado === 'bilhete' ? 'Já tens bilhete' : 'Ainda sem bilhete', `${dataTxt(f.inicio)}${f.local ? ', ' + f.local : ''}.`] : ['Vê datas e cartazes', 'já anunciados.'], arte: ARTE.festivais });
  }
  return out;
}

// Fica montada enquanto o Início está aberto: um redesenho dos cartões não a faz voltar ao princípio.
export function montaFaixa() {
  const el = document.createElement('section');
  el.className = 'card in-faixa'; el.setAttribute('aria-label', 'Para depois'); el.setAttribute('aria-roledescription', 'carrossel');
  el.innerHTML = '<div class="fx-rolo" tabindex="0"></div><button type="button" class="fx-seta e" aria-label="Anterior"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button><button type="button" class="fx-seta d" aria-label="Seguinte"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button><div class="fx-pts"></div>';
  const R = el.querySelector('.fx-rolo'), ant = el.querySelector('.e'), seg = el.querySelector('.d'), pts = el.querySelector('.fx-pts');
  let at = 0, vista = '', fora = false;
  const pos = (i) => { const s = R.children[i]; return s ? s.offsetLeft - (R.clientWidth - s.clientWidth) / 2 : 0; };
  const marca = () => { const n = R.children.length; ant.disabled = at <= 0; seg.disabled = at >= n - 1; [...pts.children].forEach((b, i) => b.setAttribute('aria-current', String(i === at))); [...R.children].forEach((s, i) => { s.querySelector('a').tabIndex = i === at ? 0 : -1; }); };
  const vai = (i) => { at = Math.max(0, Math.min(R.children.length - 1, i)); R.scrollTo({ left: pos(at), behavior: calmo() ? 'auto' : 'smooth' }); marca(); };
  let t = 0;
  R.addEventListener('scroll', () => { clearTimeout(t); t = setTimeout(() => { if (!R.isConnected || !R.clientWidth) return; const m = R.scrollLeft + R.clientWidth / 2; at = [...R.children].reduce((a, e, i, xs) => (Math.abs(e.offsetLeft + e.clientWidth / 2 - m) < Math.abs(xs[a].offsetLeft + xs[a].clientWidth / 2 - m) ? i : a), 0); marca(); }, 120); }, { passive: true });
  ant.addEventListener('click', () => vai(at - 1)); seg.addEventListener('click', () => vai(at + 1));
  pts.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) vai([...pts.children].indexOf(b)); });
  R.addEventListener('keydown', (e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); vai(at + d); } });
  // carregar numa imagem vizinha trá-la para o meio
  R.addEventListener('click', (e) => { const s = e.target.closest('.fx-sl'); if (!s) return; const i = [...R.children].indexOf(s); if (i !== at) { e.preventDefault(); vai(i); } });
  async function atualiza() {
    const S = await dadosFaixa().catch(() => []); if (fora) return;
    const h = S.map((s) => `<article class="fx-sl"><svg class="fx-arte" viewBox="0 0 1600 800" preserveAspectRatio="xMaxYMax slice" aria-hidden="true">${s.arte()}</svg><h2><small>${esc(s.sup)}</small>${esc(s.t)}</h2><div class="fx-t"><a class="btn" href="#/${s.id}">${esc(s.b)}</a><span><b>${esc(s.x[0])}</b> ${esc(s.x[1] || '')}</span></div></article>`).join('');
    if (h === vista) return;
    vista = h; R.innerHTML = h; pts.innerHTML = S.map((s) => `<button type="button" aria-label="${esc(s.t)}"></button>`).join('');
    el.classList.toggle('vazia', !S.length); at = Math.min(at, Math.max(0, S.length - 1)); marca(); if (el.isConnected) R.scrollTo({ left: pos(at), behavior: 'instant' });
  }
  const tam = new ResizeObserver(() => { if (R.clientWidth) R.scrollTo({ left: pos(at), behavior: 'instant' }); });
  tam.observe(R); atualiza();
  return { el, atualiza, poe(sitio) { if (!sitio) return; const a = at; sitio.append(el); at = a; R.scrollTo({ left: pos(a), behavior: 'instant' }); }, fim() { fora = true; tam.disconnect(); el.remove(); } };
}

// Botões das caixas que levam a outro sítio da app (data-pc).
const IR = { tarefa: ['trabalho', '#wk-add'], contacto: ['familia', '#fam-new'], publicacao: ['instagram', '#ig-new'] };
export function acao(q, main) {
  if (IR[q]) { abreEm(IR[q][0], { sel: IR[q][1] }); return; }
  if (q === 'evento') { import('./atalhos.js').then((m) => m.runAtalho('evento')); return; }
  const c = [...main.querySelectorAll('.in-hero, .in-dash')].find((e) => e.offsetParent);
  if (c) c.scrollIntoView({ block: 'start', behavior: calmo() ? 'auto' : 'smooth' });
}

// ---------- rodapé com tudo ----------
export const rodape = () => `<footer class="in-pe"><div>${gruposVisiveis().map((g) => `<section><h3>${esc(g.nome)}</h3>${g.links.map(([t, h]) => `<a href="#/${h}">${esc(t)}</a>`).join('')}</section>`).join('')}</div></footer>`;
