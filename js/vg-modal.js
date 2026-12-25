// Angel: basquetebol e hóquei em patins («quando joga o Sporting em basquetebol», «classificação do hóquei»).
// Os dados vêm das páginas da Federação de Basquetebol e do hoqueipatins.pt, lidas pela função planner-jogos. A fonte vai sempre em `links`.
// Para o andebol e o voleibol não há fonte grátis e certa: diz-se isso e abre-se a página onde se vê.
import { callFunction } from './sync.js';
import { semAc } from './vg-filmes.js';
import { Cap, CMD, diaDito, fraseJogo, ORD } from './vg-jogos.js';

const ZZ = 'https://www.zerozero.pt/competicao/';
const MOD = {
  basquetebol: { re: /\b(basquetebol|basquete|basket)\b/, nome: 'basquetebol', liga: 'na Liga de basquetebol', fonte: { t: 'Fonte: Federação Portuguesa de Basquetebol', u: 'https://www.fpb.pt/calendario/', fonte: true } },
  hoquei: { re: /\bhoquei\b/, nome: 'hóquei em patins', liga: 'no campeonato de hóquei em patins', fonte: { t: 'Fonte: hoqueipatins.pt', u: 'https://www.hoqueipatins.pt/', fonte: true } },
  andebol: { re: /\bandebol\b/, nome: 'andebol', ver: ZZ + 'i-divisao-andebol' },
  voleibol: { re: /\b(voleibol|volei)\b/, nome: 'voleibol', ver: ZZ + 'campeonato-nacional-voleibol' }
};
// Como se diz: [nome dito, palavra que o identifica nos dados, página no hoqueipatins.pt]
const EQ = [[/\bbenfica\b/, 'o Benfica', 'benfica', 'sport-lisboa-e-benfica'], [/\bsporting\b(?! de tomar)/, 'o Sporting', 'sporting cp', 'sporting-clube-de-portugal'], [/\bporto\b/, 'o Porto', 'fc porto', 'futebol-clube-do-porto'], [/\bbraga\b/, 'o Braga', 'braga', 'hoquei-clube-de-braga'], [/\boliveirense\b/, 'a Oliveirense', 'oliveirense', 'uniao-desportiva-oliveirense'], [/\bbarcelos\b/, 'o Óquei de Barcelos', 'barcelos', 'oquei-clube-de-barcelos'], [/\bpacense\b/, 'a Juventude Pacense', 'pacense', 'clube-desportivo-cultural-juventude-pacense'], [/\bsanjoanense\b/, 'a Sanjoanense', 'sanjoanense', 'associacao-desportiva-sanjoanense'], [/\bvalongo\b/, 'o Valongo', 'valongo', 'associacao-desportiva-de-valongo'], [/\briba d ?ave\b/, 'o Riba de Ave', 'riba d', 'riba-dave-hoquei-clube'], [/\bcandelaria\b/, 'o Candelária', 'candelaria', 'candelaria-sport-clube'], [/\bviana\b/, 'a Juventude de Viana', 'viana', 'associacao-juventude-de-viana'], [/\btomar\b/, 'o Sporting de Tomar', 'tomar', 'sporting-clube-de-tomar'], [/\boeiras\b/, 'o Oeiras', 'oeiras', 'associacao-desportiva-de-oeiras'],
  [/\bovarense\b/, 'a Ovarense', 'ovarense'], [/\bqueluz\b/, 'o Queluz', 'queluz'], [/\bpovoa\b/, 'o Póvoa', 'povoa'], [/\besgueira\b/, 'o Esgueira', 'esgueira'], [/\b(vitoria|guimaraes)\b/, 'o Vitória de Guimarães', 'vitoria sc'], [/\bmadeira\b/, 'o CAB Madeira', 'cab madeira'], [/\boriental\b/, 'o Oriental', 'oriental'], [/\bportimonense\b/, 'o Portimonense', 'portimonense']];
const chave = (s) => semAc(s).replace(/[^a-z0-9]+/g, ' ').trim();
const nomeDito = (n) => { const k = chave(n); return (EQ.find((e) => k.includes(e[2])) || [])[1] || 'o ' + n; };
const PROVA = [[/champions/i, 'para a Liga dos Campeões'], [/ta[çc]a de portugal/i, 'para a Taça de Portugal'], [/superta[çc]a/i, 'para a Supertaça'], [/elite cup/i, 'para a Elite Cup'], [/ta[çc]a hugo/i, 'para a Taça Hugo dos Santos'], [/campeonato|liga/i, 'para o campeonato']];
const prova = (p) => (PROVA.find(([re]) => re.test(p)) || [])[1] || (p ? 'na prova ' + p : '');

let ultima = null; // {em, q, eq}: para «e no hóquei?»
/** { m, q, eq } ou null se não for um pedido destes. */
export function lerModal(o) {
  const n = chave(o), m = Object.keys(MOD).find((k) => MOD[k].re.test(n)); if (!m || CMD.test(n)) return null;
  if (/^e (?:n[oa] |de |em |o )?\w+(?: em patins)?$/.test(n) && ultima && Date.now() - ultima.em < 3e5) return { m, q: ultima.q, eq: ultima.eq };
  if (/\b(regras?|historia|duracao|inventou|campeao de|em (19|20)\d\d|quantos jogadores|quanto (tempo )?dura)\b/.test(n)) return null;
  if (/\b(as|das) \d|\b\d+h\b/.test(n) && !/\b(quando|que horas|quem|joga|jogam)\b/.test(n)) return null; // «jogo de andebol amanhã às 19h» é para a agenda
  const eq = EQ.find(([re]) => re.test(n)) || null;
  const q = /\b(classificacao|tabela|quem (vai|esta|lidera)|a frente|em primeiro)\b/.test(n) && !eq ? 'tabela' : /\b(classificacao|tabela|lugar|posicao|pontos)\b/.test(n) ? (eq ? 'lugar' : 'tabela')
    : /\b(ficou|ficaram|resultados?|ultimos?|ganhou|perdeu|empatou|venceu|correu|acabou|foi)\b/.test(n) ? 'ultimo' : /\b(joga|jogam|jogos?|quando|proximos?)\b/.test(n) ? 'seguinte' : /\b(como|quanto) (esta|vai)\b/.test(n) ? 'agora' : '';
  return q ? { m, q, eq } : null;
}

const guardado = new Map();
async function pede(m, equipa) {
  const k = m + '|' + (equipa || ''), g = guardado.get(k); if (g && Date.now() - g.em < 6e5) return g.d;
  const d = await callFunction('planner-jogos', equipa ? { m, equipa } : { m }); if (!d || !Array.isArray(d.jogos)) throw new Error('fonte'); guardado.set(k, { em: Date.now(), d }); return d;
}
// Para a mesma frase que o futebol usa. Um resultado só conta como final duas horas e um quarto depois do começo.
function jogo(j, agora) {
  const t = new Date(j.t), semHora = /T00:00$/.test(j.t), tem = j.a != null && j.b != null, passou = +agora - t;
  return { home: j.casa, away: j.fora, home_slug: chave(j.casa), away_slug: chave(j.fora), home_dito: nomeDito(j.casa), away_dito: nomeDito(j.fora), time: j.t, semHora, home_score: j.a, away_score: j.b, competition: j.prova, provaDita: prova(j.prova),
    status: tem && (semHora || passou > 81e5) ? 'finished' : passou > 0 && passou < 81e5 && !semHora ? 'live' : passou <= 0 || semHora && passou < 864e5 ? 'upcoming' : 'sem' };
}
const linha = (g, com) => `${g.home_dito.replace(/^[oa] /, '')} ${com ? `${g.home_score}, ${g.away_dito.replace(/^[oa] /, '')} ${g.away_score}` : `contra ${g.away_dito.replace(/^[oa] /, '')}${g.semHora ? '' : ` às ${g.time.slice(11).replace(/^0/, '')}`}`}`;

/** Resposta da Angel, ou null se a frase não for sobre estas modalidades. */
export async function falaModal(o, agora = new Date()) {
  const p = lerModal(o); if (!p) return null; const M = MOD[p.m], links = [M.fonte]; ultima = { em: Date.now(), q: p.q, eq: p.eq };
  if (M.ver) return { text: `Ainda não tenho os jogos de ${M.nome}: não há uma fonte grátis e certa que eu possa ler. Abre aqui a página do campeonato.`, go: null, links: [{ t: `Ver o ${M.nome} no zerozero`, u: M.ver }] };
  try {
    if (p.q === 'tabela' || p.q === 'lugar') {
      const l = (await pede(p.m)).tabela || []; if (l.length < 3) throw new Error('fonte'); const d = (r) => `${nomeDito(r.nome)}, com ${r.pts} pontos`;
      if (p.q === 'tabela') return { text: `${Cap(M.liga)}, em primeiro está ${d(l[0])}. Seguem-se ${d(l[1]).replace(' pontos', '')}, e ${d(l[2]).replace(' pontos', '')}.`, go: null, links };
      const r = l.find((x) => chave(x.nome).includes(p.eq[2])); if (!r) return { text: `${Cap(p.eq[1])} não está na primeira divisão de ${M.nome}.`, go: null, links };
      const x = r === l[0] ? l[1] : l[0]; return { text: `${Cap(p.eq[1])} está em ${ORD[r.pos] || r.pos + '.º'} ${M.liga}, com ${r.pts} pontos em ${r.j} jogos. Em ${ORD[x.pos]} está ${nomeDito(x.nome)}, com ${x.pts}.`, go: null, links };
    }
    if (p.eq && p.m === 'hoquei' && !p.eq[3]) return { text: `${Cap(p.eq[1])} não está na primeira divisão de ${M.nome}.`, go: null, links };
    const js = (await pede(p.m, p.m === 'hoquei' && p.eq ? p.eq[3] : '')).jogos.map((j) => jogo(j, agora));
    if (p.eq) {
      const meus = js.filter((j) => `${j.home_slug}|${j.away_slug}`.includes(p.eq[2])); if (!meus.length) return { text: `Não encontrei jogos de ${M.nome} para ${p.eq[1]}.`, go: null, links };
      // «fc porto b» ou «benfica b» não são a equipa principal
      const conta = {}; for (const j of meus) for (const s of [j.home_slug, j.away_slug]) if (s.includes(p.eq[2])) conta[s] = (conta[s] || 0) + 1; const slug = Object.entries(conta).sort((a, b) => b[1] - a[1])[0][0];
      return { text: fraseJogo(p.q, { slug, nome: p.eq[1], jogos: meus.filter((j) => j.home_slug === slug || j.away_slug === slug) }, agora), go: null, links };
    }
    const ord = (a, b) => a.time.localeCompare(b.time), n = chave(o), fim = p.q === 'ultimo', l = js.filter((j) => j.status === (fim ? 'finished' : 'upcoming') || !fim && j.status === 'live').sort(ord); if (fim) l.reverse();
    const so = /\b(hoje|amanha|ontem)\b/.exec(n)?.[1], qual = so && { hoje: 'hoje', amanha: 'amanhã', ontem: 'ontem' }[so], dia = qual ? l.filter((j) => diaDito(j.time, agora) === qual) : l.filter((j) => j.time.slice(0, 10) === l[0].time.slice(0, 10));
    if (qual && !dia.length) return { text: `${Cap(qual)} não encontrei jogos de ${M.nome}${l[0] && !fim ? `. Os próximos são ${diaDito(l[0].time, agora)}` : ''}.`, go: null, links };
    if (!dia.length) return { text: `Não encontrei jogos de ${M.nome}.`, go: null, links };
    return { text: `${fim ? 'Últimos resultados' : 'Jogos'} de ${M.nome}, ${diaDito(dia[0].time, agora)}: ${dia.slice(0, 7).map((j) => linha(j, fim)).join('; ')}.`, go: null, links };
  } catch (e) {
    const t = e.status === 401 ? 'Para ver esses jogos, entra primeiro na Sincronização.' : 'Não consegui chegar aos resultados agora.'; return { text: `${t} Também os podes ver na página.`, go: null, links };
  }
}
