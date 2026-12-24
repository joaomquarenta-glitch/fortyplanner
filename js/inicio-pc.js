// O Início, igual no computador e no telemóvel: caixas grandes de ponta a ponta, cada uma com a sua fotografia ou vídeo
// (js/reais.js), e uma faixa que passa para os lados. No telemóvel fica uma caixa por linha (fim do app.css)
// (inicio.js, dia.js e metas.js tratam dos toques pelas classes e pelos data-*).
import { db } from './db.js';
import { icon } from './icones.js';
import { visiveis } from './menu.js';
import { re, reDestino } from './reais.js';
import { horas, milhar } from './dia.js';
import { abreEm } from './topo.js';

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

// ---------- peças ----------
const lg = (id, cs, x2 = 0, y2 = 1) => `<linearGradient id="pc-${id}" x1="0" y1="0" x2="${x2}" y2="${y2}">${cs.map((c, i) => `<stop offset="${i / (cs.length - 1)}" stop-color="${c}"/>`).join('')}</linearGradient>`;
const rg = (id, cs) => `<radialGradient id="pc-${id}" cx=".35" cy=".3" r=".8">${cs.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join('')}</radialGradient>`;
// cima: o texto fica no alto e o motivo da fotografia em baixo; baixo: ao contrário.
const cx = (cls, foto, corpo, { onde = 'baixo', d = '' } = {}) => `<section class="card cx cx-escuro cx-${onde} ${cls}"${d ? ` style="--d:${d}"` : ''}>${re(foto)}${corpo}</section>`;
const cab = (t, p, bts = '') => `<h2 class="cx-t">${t}</h2><p class="cx-p">${p}</p>${bts ? `<div class="cx-b">${bts}</div>` : ''}`;
const bt = (t, atr, sec) => `<button type="button" class="btn${sec ? ' ghost' : ''}" ${atr}>${t}</button>`;
const lk = (t, h, sec) => `<a class="btn${sec ? ' ghost' : ''}" href="#/${h}">${t}</a>`;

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
  return cx('in-hero in-a cx-dia', 'trabalho', `${cab('O meu dia', p, lk('Abrir o Trabalho', 'trabalho') + bt('Nova tarefa', 'data-pc="tarefa"', 1))}
    <div class="cx-obj"><div class="cx-folha cx-claro"><b>Hoje</b><div>${lista.length ? lista.map((t) => `<button type="button" data-tarefa="${esc(t.id)}" aria-pressed="${t.status === 'done'}" style="--c:${CORP[t.priority] || CORP['Média']}"><i></i><span>${esc(t.title)}</span><em>${esc(t.priority || 'Média')}</em></button>`).join('') : '<p>Nada marcado. Aproveita o dia ou junta uma tarefa.</p>'}</div>${resto > 0 ? `<a href="#/trabalho">e mais ${resto}</a>` : ''}</div></div>`, { onde: 'cima', d: 2 });
}

// ---------- Água ----------
export const agua = (x) => cx(`dia-card dia-agua cx-agua${x.agua >= x.meta ? ' meta' : ''}`, 'agua', `${cab('Água', x.texto, bt('Mais um copo', 'data-corpo="agua" data-d="1"') + bt('Tirar um', `data-corpo="agua" data-d="-1"${x.agua ? '' : ' disabled'}`, 1))}${x.campo}
  <div class="cx-copos" aria-hidden="true">${Array.from({ length: Math.ceil(Math.max(x.meta, x.agua)) }, (_, i) => `<i${i < x.agua ? ` class="on" style="--n:${Math.min(1, x.agua - i).toFixed(2)}"` : ''}></i>`).join('')}</div><p class="cx-n">${x.nCopos}</p>`);

// ---------- Sono: a lua arrasta-se no arco ----------
export const sono = (x) => cx('dia-card dia-sono noite cx-sono', 'sono-dia', `${cab('Sono', x.msg + (x.media ? ` Média de ${num(x.media)} h nos últimos 7 dias.` : ''), bt('Mais meia hora', 'data-corpo="sono" data-d="0.5"') + bt('Menos meia hora', `data-corpo="sono" data-d="-0.5"${x.h ? '' : ' disabled'}`, 1))}
  <div class="cx-vidro"><svg class="sono-arco" viewBox="0 0 240 124" role="slider" tabindex="0" aria-label="Horas de sono" aria-valuemin="0" aria-valuemax="12" aria-valuenow="${x.h}" data-sono-arco>
    <defs>${lg('s1', ['#7d66ff', '#b9a2ff', '#f1c9ff'], 1, 0)}${rg('s2', [[0, '#fffef6'], [0.6, '#fdeec4'], [1, '#d9bd78']])}</defs>
    <path d="M24 112 A96 96 0 0 1 216 112" fill="none" stroke="#fff" stroke-opacity=".24" stroke-width="8" stroke-linecap="round"/>
    <path d="M24 112 A96 96 0 0 1 216 112" class="so-arc-on" pathLength="12" stroke-dasharray="${Math.min(12, x.h)} 12"/>
    <g class="so-lua" transform="translate(${x.mx.toFixed(1)} ${x.my.toFixed(1)})"><circle r="20" fill="#fff1c4" opacity=".22"/><circle r="12" fill="url(#pc-s2)"/></g>
    <text x="120" y="100" class="so-h">${x.hm}</text></svg>
  <div class="sono-luas"><svg viewBox="0 0 238 36" role="img" aria-label="Sono dos últimos 7 dias">${x.luas}</svg></div></div>`);

// ---------- Movimento: minutos e passos de hoje, dias ativos e minutos da semana ----------
export function mov(x) {
  const c = (r) => 2 * Math.PI * r, an = (r, p, g) => `<circle cx="100" cy="100" r="${r}" fill="none" stroke="url(#pc-${g})" stroke-width="17" opacity=".28"/>${p > 0 ? `<circle cx="100" cy="100" r="${r}" fill="none" stroke="url(#pc-${g})" stroke-width="17" stroke-linecap="round" stroke-dasharray="${(c(r) * Math.min(1, p)).toFixed(1)} ${c(r).toFixed(1)}" transform="rotate(-90 100 100)"/>` : ''}`;
  const leg = (cor, a, b) => `<div style="--c:${cor}"><dt>${a}</dt><dd>${b}</dd></div>`;
  return cx('dia-card dia-mov cx-mov', 'corrida', `${cab('Movimento', `${x.min < 60 && x.meta < 60 ? `${x.min} dos ${x.meta} minutos de hoje.` : `${horas(x.min)} hoje, para uma meta de ${horas(x.meta)}.`}${x.min >= x.meta ? ' Meta cumprida.' : ''}${x.passos ? ` ${milhar(x.passos)} passos${x.passos >= x.metaPassos ? ', meta cumprida' : ''}.` : ''}`)}${x.campo}${x.campoPassos}
    <div class="cx-vidro"><svg viewBox="0 0 200 200" aria-hidden="true"><defs>${lg('mv1', ['#ff2d6f', '#ff7a3d'], 1, 1)}${lg('mv2', ['#a6ff2e', '#29d66a'], 1, 1)}${lg('mv3', ['#28e0ff', '#2a7bff'], 1, 1)}${lg('mv4', ['#ffd23d', '#ff9f1a'], 1, 1)}</defs>${an(89, x.min / x.meta, 'mv1')}${an(69, x.passos / x.metaPassos, 'mv4')}${an(49, x.dias / 7, 'mv2')}${an(29, x.semana / (x.meta * 7), 'mv3')}</svg>
      <dl>${leg('#ff4b5e', 'Hoje', `${horas(x.min)} de ${horas(x.meta)}`)}${leg('#ffb938', 'Passos', `${milhar(x.passos)} de ${milhar(x.metaPassos)}`)}${leg('#6bea4b', 'Dias ativos', `${x.dias} de 7 esta semana`)}${leg('#29a9ff', 'Semana', `${horas(x.semana)} de ${horas(x.meta * 7)}`)}</dl></div>`);
}

// ---------- Família: o próximo aniversário, com a fotografia da pessoa se já lá estiver ----------
export function anos(d) {
  const [a, ...r] = d.bdays, sao = (b) => { const n = dias(keyOf(b.d)); return n === 0 ? 'hoje' : `${quando(n)}, a ${dataTxt(keyOf(b.d))}`; };
  const p = a ? `${esc(a.c.name)} faz anos ${sao(a)}.` : 'Junta os aniversários de quem mais importa.';
  const outros = r.slice(0, 2).map((b) => `${esc(b.c.name)} ${quando(dias(keyOf(b.d)))}`).join(' e ');
  const foto = a && !a.c.mini && /^(data:image\/|blob:|https:)/.test(a.c.photo || '') ? `<img class="cx-cara" src="${esc(a.c.photo)}" alt="">` : '';
  return cx('in-kpi-fam in-a cx-fam', 'bolo', `${foto}${cab('Família', p + (outros ? ` Depois, ${outros}.` : ''), lk('Abrir a Família', 'familia') + bt('Novo contacto', 'data-pc="contacto"', 1))}`, { onde: 'cima', d: 7.5 });
}

// ---------- Diário: as contas dos últimos 30 dias ----------
export function diario(d, g) {
  const hoje = d.words[d.today] || 0;
  const p = hoje ? `Hoje escreveste ${conta(hoje, 'palavra', 'palavras')}.` : 'A tua página de hoje está em branco.';
  return cx('in-pulse in-a cx-diario', 'escrever', `${cab('Diário', p, lk('Escrever', 'diario'))}
    <div class="cx-vidro"><p><b>${g.total.toLocaleString('pt-PT')}</b> ${g.total === 1 ? 'palavra' : 'palavras'} em 30 dias${g.streak > 1 ? `, ${g.streak} dias seguidos` : ''}</p><svg viewBox="0 0 300 90" preserveAspectRatio="none" class="cx-barras" aria-hidden="true">${g.svg.replace(/^<svg[^>]*>|<\/svg>$/g, '')}</svg></div>`, { d: 6 });
}

// ---------- Hábitos: sete pontos por hábito, um por cada dia da semana cumprido ----------
// xs: [{ id, nome, icone, cor, v, meta, semana, seguidos }]
export function habitos(xs, { feitos, resto }) {
  const p = xs.length ? `${feitos} de ${xs.length} feitos hoje. Um pouco todos os dias.` : 'Cria hábitos simples, como beber água ou ler. Um pouco todos os dias.';
  return cx('in-habits in-a cx-hab', 'planta', `${cab('Hábitos', p, bt('Novo hábito', 'data-new="habito"') + lk('Ver a Revisão', 'revisao', 1))}
    ${xs.length ? `<div class="cx-vidro cx-habs">${xs.map((h) => `<div class="in-hab${h.v >= h.meta ? ' done' : ''}" style="--ac:${h.cor || '#8b6cff'}">
      <div class="cx-hab-b">${h.meta > 1 ? `<span class="in-count" role="group" aria-label="${esc(h.nome)}">${Array.from({ length: h.meta }, (_, k) => `<button class="in-drop${k < h.v ? ' on' : ''}" data-hcount="${h.id}" data-n="${k + 1}" aria-label="${k + 1} de ${h.meta}"></button>`).join('')}</span>` : `<button class="in-check${h.v >= 1 ? ' on' : ''}" data-htoggle="${h.id}" aria-pressed="${h.v >= 1}" aria-label="Marcar ${esc(h.nome)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"></path></svg></button>`}</div>
      <button class="in-hab-name" data-hedit="${h.id}"><b>${h.icone ? esc(h.icone) + ' ' : ''}${esc(h.nome)}</b><span class="cx-sete" aria-hidden="true">${Array.from({ length: 7 }, (_, i) => `<i${i < h.semana ? ' class="on"' : ''}></i>`).join('')}</span><span>${h.semana} de 7 dias${h.seguidos > 1 ? `, ${h.seguidos} seguidos` : ''}</span></button></div>`).join('')}</div>` : ''}${resto ? `<p class="cx-nota">${conta(resto, 'hábito não é', 'hábitos não são')} para hoje.</p>` : ''}`, { d: 4 });
}

// ---------- O ano em semanas ----------
export function numeros(d, y) {
  const N = [[d.habitosAno, 'hábitos feitos'], [d.diasEscritosAno, 'dias escritos'], [d.tarefasAno, 'tarefas finalizadas'], [d.publicadosAno, 'publicações']];
  return cx('in-year in-a cx-ano', 'fogo', `${cab(d.year, y.weeksLeft ? `${y.weeksLeft === 1 ? 'Falta 1 semana' : `Faltam ${y.weeksLeft} semanas`} para o fim do ano. Já passou ${y.yearPct}%.` : 'É o último dia do ano.', lk('Abrir a Revisão', 'revisao') + lk('Ver o calendário', 'calendario', 1))}
    <div class="cx-semanas" role="img" aria-label="Semana ${y.weekNow} de 52">${Array.from({ length: 52 }, (_, i) => `<i class="${i + 1 === y.weekNow ? 'on cx-agora' : i + 1 < y.weekNow ? 'on' : ''}"></i>`).join('')}</div>
    <div class="in-nums">${N.map(([n, t]) => `<div><b data-count="${n}">${n}</b><span>${t}</span></div>`).join('')}</div>`, { d: 3 });
}

// ---------- Instagram e Saúde ----------
export function ig(d) {
  const p = d.up[0], img = p && /^(data:image\/|https:|blob:)/.test(p.image || '') ? `<img class="cx-post" src="${esc(p.image)}" alt="">` : '';
  return cx('in-kpi-ig in-a cx-ig', 'instagram', `${img}${cab('Instagram', p ? `${esc(p.kind || 'Publicação')} ${quando(dias(p.date))}, às ${esc(p.time)}.${p.caption ? ' «' + esc(p.caption.split('\n')[0].slice(0, 70)) + '»' : ''}` : 'Nada agendado. Escolhe a próxima publicação.', lk('Abrir o Instagram', 'instagram') + bt('Nova publicação', 'data-pc="publicacao"', 1))}`, { d: 7 });
}
export function saude(d) {
  const s = d.saude, c = s.consultas[0], n = s.late.length;
  return cx('in-kpi-sd in-a cx-saude', 'saude', cab('Saúde', `${n ? conta(n, 'toma', 'tomas') + ' por marcar.' : 'Medicação em dia.'} ${c ? `Consulta ${quando(dias(c.date))}, às ${esc(c.time)}.` : 'Sem consultas nos próximos dias.'}`, lk('Abrir a Saúde', 'saude') + lk('Relaxar um pouco', 'relaxar', 1)), { d: 8 });
}

// ---------- a faixa que passa para os lados ----------
// O que se está a ver, primeiro, e depois as séries que voltam em breve: a imagem grande de cada uma.
// Sem nada a meio nem a chegar, o que está por ver.
const fundoDe = (x) => (/^https:\/\/[^|\s]+$/.test(x.bg || '') ? x.bg : /^tt\d+$/.test(x.id || '') ? `https://images.metahub.space/background/big/${x.id}/img` : '');
function imagensFilmes(m, fs, quero) {
  const agora = Date.now(), vem = (x) => Math.min(...(x.prox || []).map((e) => Date.parse(e.d)).filter((t) => t >= agora - 864e5));
  const em = fs.filter((x) => Number.isFinite(vem(x)) && !m.includes(x)).sort((a, b) => vem(a) - vem(b));
  const xs = [...m.slice(0, 4), ...em.slice(0, 3)];
  return [...new Set((xs.length ? xs : quero.slice(0, 5)).map(fundoDe).filter(Boolean))].join('|');
}

async function dadosFaixa() {
  const hoje = keyOf(new Date()), v = new Set(visiveis()), ler = async (s, p = '') => (await db.all(s).catch(() => [])).filter(([k, x]) => x && String(k).startsWith(p)).map(([, x]) => x);
  const out = [];
  if (v.has('viagens')) {
    const vs = await ler('viagens'), a = vs.filter((x) => x.estado !== 'feita' && (x.fim || x.inicio || '') >= hoje && x.inicio).sort((x, y) => x.inicio.localeCompare(y.inicio))[0], s = !a && vs.find((x) => x.estado === 'sonho'), t = a || s;
    out.push({ id: 'viagens', sup: a ? 'A próxima viagem' : s ? 'Uma viagem de sonho' : 'Viagens', t: t ? t.destino : 'Para onde vamos?', b: t ? 'Ver a viagem' : 'Planear uma viagem', x: a ? [a.inicio > hoje ? quando(dias(a.inicio))[0].toUpperCase() + quando(dias(a.inicio)).slice(1) : 'A decorrer', `De ${dataTxt(a.inicio)}${a.fim ? ` a ${dataTxt(a.fim)}` : ''}.`] : s ? ['Por marcar', 'Escolhe as datas quando quiseres.'] : ['Sem viagens marcadas', 'Guarda aqui os destinos com que sonhas.'], arte: t ? reDestino(t) : re('madeira-1|madeira-2|madeira-3|madeira-4') });
  }
  if (v.has('filmes')) {
    const { estadoDe } = await import('./episodios.js'), fs = (await ler('cinema', 'sv:')).filter((x) => !x.removed && !x.oculto);
    const m = fs.filter((x) => estadoDe(x) === 'aver').sort((a, b) => String(b.lastWatched || '').localeCompare(String(a.lastWatched || ''))), quero = fs.filter((x) => estadoDe(x) === 'quero'), q = quero.length;
    out.push({ id: 'filmes', sup: 'Hoje à noite', t: 'Filmes e séries', b: m[0] ? 'Continuar a ver' : 'Escolher um filme', x: m[0] ? [m[0].name, m.length > 1 ? `e mais ${m.length - 1} a meio.` : 'está a meio.'] : [q ? `${q} por ver` : 'Vê o que está em cartaz', q ? 'A sala é toda tua.' : 'nos cinemas perto de ti.'], arte: re(imagensFilmes(m, fs, quero) || 'cinema', '', 'cinema') });
  }
  if (v.has('musica')) {
    const ds = (await db.all('musica').catch(() => [])).filter(([k, x]) => x && String(k).startsWith('dia:')).sort((a, b) => b[0].localeCompare(a[0]))[0];
    const eHoje = ds && ds[0] === 'dia:' + hoje;
    out.push({ id: 'musica', sup: 'A canção do dia', t: 'Música', b: 'Abrir a Música', x: ds ? [`«${ds[1].title}»${ds[1].artist ? ', ' + ds[1].artist : ''}`, eHoje ? 'é a canção de hoje.' : `foi a de ${dataTxt(ds[0].slice(4))}.`] : ['Escolhe a de hoje', 'e diz porquê.'], arte: re('vinil') });
  }
  if (v.has('livros')) {
    const { lastPage } = await import('./livros-extra.js'), ls = await ler('livros'), l = ls.find((b) => b.status === 'a-ler' && b.title), pr = ls.filter((b) => b.status === 'por-ler' && b.title).length, pg = l ? lastPage(l) : 0;
    out.push({ id: 'livros', sup: 'Na mesa de cabeceira', t: 'Livros', b: l ? 'Continuar a ler' : 'Escolher um livro', x: l ? [`«${l.title}»`, pg ? `Página ${pg}${l.pages ? ' de ' + l.pages : ''}.` : l.author ? `de ${l.author}.` : ''] : [pr ? `${pr} por ler na estante` : 'A estante espera por ti', pr ? 'Qual vem a seguir?' : 'Junta o primeiro livro.'], arte: re('livros') });
  }
  if (v.has('festivais')) {
    const f = (await ler('festivais')).filter((x) => x.inicio && x.inicio >= hoje).sort((a, b) => a.inicio.localeCompare(b.inicio))[0];
    out.push({ id: 'festivais', sup: f ? 'O próximo festival' : 'Quando o verão chegar', t: f ? f.nome : 'Festivais', b: f ? 'Ver o festival' : 'Escolher um festival', x: f ? [f.estado === 'bilhete' ? 'Já tens bilhete' : 'Ainda sem bilhete', `${dataTxt(f.inicio)}${f.local ? ', ' + f.local : ''}.`] : ['Vê datas e cartazes', 'já anunciados.'], arte: re('concerto') });
  }
  return out;
}

// O nome de cada imagem da faixa, nos botões por baixo.
const NOMES = { viagens: 'Viagens', filmes: 'Filmes<span> e séries</span>', musica: 'Música', livros: 'Livros', festivais: 'Festivais' };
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
  const poeA = (i) => { if (Math.abs(R.scrollLeft - pos(i)) > 1) R.scrollTo({ left: pos(i), behavior: 'instant' }); }; // se já lá está não se mexe: parava o deslizar da página
  let t = 0;
  R.addEventListener('scroll', () => { clearTimeout(t); t = setTimeout(() => { if (!R.isConnected || !R.clientWidth) return; const m = R.scrollLeft + R.clientWidth / 2; at = [...R.children].reduce((a, e, i, xs) => (Math.abs(e.offsetLeft + e.clientWidth / 2 - m) < Math.abs(xs[a].offsetLeft + xs[a].clientWidth / 2 - m) ? i : a), 0); marca(); }, 120); }, { passive: true });
  ant.addEventListener('click', () => vai(at - 1)); seg.addEventListener('click', () => vai(at + 1));
  pts.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) vai([...pts.children].indexOf(b)); });
  R.addEventListener('keydown', (e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); vai(at + d); } });
  // carregar numa imagem vizinha trá-la para o meio
  R.addEventListener('click', (e) => { const s = e.target.closest('.fx-sl'); if (!s) return; const i = [...R.children].indexOf(s); if (i !== at) { e.preventDefault(); vai(i); } });
  async function atualiza() {
    const S = await dadosFaixa().catch(() => []); if (fora) return;
    const h = S.map((s) => `<article class="fx-sl">${s.arte}<h2><small>${esc(s.sup)}</small>${esc(s.t)}</h2><div class="fx-t"><a class="btn" href="#/${s.id}">${esc(s.b)}</a><span><b>${esc(s.x[0])}</b> ${esc(s.x[1] || '')}</span></div></article>`).join('');
    if (h === vista) return;
    vista = h; R.innerHTML = h; pts.innerHTML = S.map((s) => `<button type="button">${NOMES[s.id]}</button>`).join('');
    el.classList.toggle('vazia', !S.length); at = Math.min(at, Math.max(0, S.length - 1)); marca(); if (el.isConnected) poeA(at);
  }
  const tam = new ResizeObserver(() => { if (R.clientWidth) poeA(at); });
  tam.observe(R); atualiza();
  return { el, atualiza, poe(sitio) { if (!sitio) return; const a = at; sitio.append(el); at = a; poeA(a); }, fim() { fora = true; tam.disconnect(); el.remove(); } };
}

// Botões das caixas que levam a outro sítio da app (data-pc).
const IR = { tarefa: ['trabalho', '#wk-add'], contacto: ['familia', '#fam-new'], publicacao: ['instagram', '#ig-new'] };
export function acao(q, main) {
  if (IR[q]) { abreEm(IR[q][0], { sel: IR[q][1] }); return; }
  if (q === 'evento') { import('./atalhos.js').then((m) => m.runAtalho('evento')); return; }
  const c = [...main.querySelectorAll('.in-hero, .in-dash')].find((e) => e.offsetParent);
  if (c) c.scrollIntoView({ block: 'start', behavior: calmo() ? 'auto' : 'smooth' });
}
