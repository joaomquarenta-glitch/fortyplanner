// Angel: «quando joga o Sporting», «como ficou o Porto», «em que lugar está o Braga», «classificação do campeonato».
// Resultados, jogos e classificações do SportScore (grátis, sem chave). As condições pedem a ligação visível: vai em `links`.
import { chaveTit, semAc } from './vg-filmes.js';
import { achaPais, nomeDe } from './vg-paises.js';

const API = 'https://sportscore.com/api/';
const FONTE = [{ t: 'Powered by SportScore', u: 'https://sportscore.com/', fonte: true }];
// O que se diz: [nome no serviço, como a Angel lhe chama]. Nome próprio com artigo, para ler em voz alta.
const EQ = { benfica: ['benfica', 'o Benfica'], sporting: ['sporting-cp', 'o Sporting'], porto: ['fc-porto', 'o Porto'], braga: ['sporting-braga', 'o Braga'], guimaraes: ['vitoria-guimaraes', 'o Vitória de Guimarães'], 'santa clara': ['santa-clara', 'o Santa Clara'], 'gil vicente': ['gil-vicente', 'o Gil Vicente'], arouca: ['fc-arouca', 'o Arouca'], 'academico de viseu': ['viseu', 'o Académico de Viseu'], alverca: ['alverca', 'o Alverca'], famalicao: ['fc-famalicao', 'o Famalicão'], 'nacional da madeira': ['nacional-da-madeira', 'o Nacional'], moreirense: ['moreirense', 'o Moreirense'], 'estrela da amadora': ['cf-estrela-amadora-sad', 'o Estrela da Amadora'], 'rio ave': ['rio-ave', 'o Rio Ave'], 'casa pia': ['casa-pia-ac', 'o Casa Pia'], maritimo: ['maritimo', 'o Marítimo'], estoril: ['estoril', 'o Estoril'], oriental: ['oriental-lisboa', 'o Oriental'],
  bayern: ['fc-bayern-munich', 'o Bayern de Munique'], 'real madrid': ['real-madrid', 'o Real Madrid'], barcelona: ['fc-barcelona', 'o Barcelona'], 'atletico de madrid': ['atletico-madrid', 'o Atlético de Madrid'], 'manchester city': ['manchester-city', 'o Manchester City'], 'manchester united': ['manchester-united', 'o Manchester United'], liverpool: ['liverpool', 'o Liverpool'], arsenal: ['arsenal', 'o Arsenal'], chelsea: ['chelsea', 'o Chelsea'], tottenham: ['tottenham-hotspur', 'o Tottenham'], psg: ['paris-saint-germain', 'o Paris Saint-Germain'], juventus: ['juventus', 'a Juventus'], inter: ['inter-milan', 'o Inter de Milão'], milan: ['ac-milan', 'o Milan'], napoles: ['napoli', 'o Nápoles'], roma: ['as-roma', 'a Roma'], dortmund: ['borussia-dortmund', 'o Borussia de Dortmund'], 'al nassr': ['al-nassr', 'o Al Nassr'], 'inter miami': ['inter-miami-cf', 'o Inter Miami'] };
const ALIAS = { 'clube oriental de lisboa': 'oriental', 'oriental de lisboa': 'oriental', 'sporting clube de portugal': 'sporting', 'vitoria de guimaraes': 'guimaraes', 'vitoria guimaraes': 'guimaraes', 'paris saint germain': 'psg', 'city': 'manchester city', barca: 'barcelona', 'atletico madrid': 'atletico de madrid', napoli: 'napoles', 'bayern de munique': 'bayern', 'inter de milao': 'inter', viseu: 'academico de viseu' };
// Equipas que o serviço deixa de seguir em certas épocas: a página onde se vê.
const VER = { 'oriental-lisboa': { t: 'Ver o Oriental no zerozero', u: 'https://www.zerozero.pt/equipa/oriental/2176' } };
const DITO = new Map(Object.values(EQ));
/** Os clubes ditos numa frase, pela ordem em que aparecem: «sportinguista e do clube oriental» dá o Sporting e o Oriental. */
export function clubesEm(n) {
  let t = ' ' + n.replace(/\bsportinguistas?\b|\bleoes\b/g, 'sporting').replace(/\bbenfiquistas?\b/g, 'benfica').replace(/\bportistas?\b/g, 'porto') + ' '; const r = [];
  for (const k of [...Object.keys(EQ), ...Object.keys(ALIAS)].sort((a, b) => b.length - a.length)) { const i = t.indexOf(' ' + k + ' '); if (i < 0) continue; r.push([i, EQ[ALIAS[k] || k][1]]); t = t.slice(0, i + 1) + '#'.repeat(k.length) + t.slice(i + 1 + k.length); }
  return [...new Set(r.sort((a, b) => a[0] - b[0]).map((x) => x[1]))];
}
/** O clube com este nome exato («sporting», «vitoria de guimaraes»), ou null. */
export const clubeDito = (n) => { const k = ALIAS[n] || n; return Object.hasOwn(EQ, k) ? EQ[k] : null; };
const COMP = { 'Portuguese Primeria Liga': 'para o campeonato', 'Portuguese Primeira Liga': 'para o campeonato', 'Portuguese Cup': 'para a Taça de Portugal', 'Portuguese League Cup': 'para a Taça da Liga', 'Portuguese Super Cup': 'para a Supertaça', 'UEFA Champions League': 'para a Liga dos Campeões', 'UEFA Europa League': 'para a Liga Europa', 'UEFA Europa Conference League': 'para a Liga Conferência', 'UEFA Conference League': 'para a Liga Conferência', 'UEFA Nations League': 'para a Liga das Nações', 'FIFA World Cup': 'no Campeonato do Mundo', 'English Premier League': 'para a liga inglesa', 'Spanish La Liga': 'para a liga espanhola', Bundesliga: 'para a liga alemã', 'Italian Serie A': 'para a liga italiana', 'French Ligue 1': 'para a liga francesa', 'International Friendly': 'num jogo amigável', 'Club Friendly': 'num jogo amigável' };
const LIGAS = [[/champions|liga dos campeoes/, 'uefa-champions-league', 'Liga dos Campeões'], [/liga europa/, 'uefa-europa-league', 'Liga Europa'], [/premier league|liga inglesa|inglaterra/, 'english-premier-league', 'liga inglesa'], [/la liga|liga espanhola|espanha/, 'spanish-la-liga', 'liga espanhola'], [/bundesliga|liga alema|alemanha/, 'german-bundesliga', 'liga alemã'], [/serie a|liga italiana|italia/, 'italian-serie-a', 'liga italiana'], [/liga francesa|ligue 1|franca/, 'french-ligue-1', 'liga francesa'], [/liga|campeonato|futebol|primeir[ao]/, 'portuguese-primeria-liga', 'campeonato português']];
const NAC = { england: 'Inglaterra', scotland: 'Escócia', wales: 'País de Gales', 'northern-ireland': 'Irlanda do Norte', usa: 'Estados Unidos' };
let nomesEN = null;
function slugPais(c) { if (!nomesEN) nomesEN = new Intl.DisplayNames('en', { type: 'region' }); return c === 'US' ? 'usa' : c === 'CZ' ? 'czech-republic' : c === 'TR' ? 'turkey' : semAc(nomesEN.of(c)).replace(/[^a-z]+/g, '-'); }
let porSlug = null;
function pais(slug) {
  if (NAC[slug]) return NAC[slug];
  if (!porSlug) { porSlug = new Map(); for (let a = 65; a < 91; a++) for (let b = 65; b < 91; b++) { const c = String.fromCharCode(a, b); try { const s = slugPais(c); if (s !== c.toLowerCase() && !porSlug.has(s)) porSlug.set(s, c); } catch (e) { /* não é país */ } } }
  return porSlug.has(slug) ? nomeDe(porSlug.get(slug)) : '';
}

export const CMD = /^(marca|agenda|lembra|nova|novo|cria|adiciona|acrescenta|nota|anota|poe|mete|regista|gastei|paguei|comprei|recebi|abre|tarefa|tenho de|terminei|procura|pesquisa)\b/;
/** { q: 'seguinte'|'ultimo'|'agora'|'tabela'|'lugar', eq: [slug, nome] | null, busca } ou null se não for futebol. */
export function lerJogo(o) {
  const n = semAc(o).replace(/[^a-z0-9]+/g, ' ').trim(); if (!n || CMD.test(n)) return null;
  const tem = (w) => (' ' + n + ' ').includes(' ' + w + ' ');
  const k = [...Object.keys(EQ), ...Object.keys(ALIAS)].filter(tem).sort((a, b) => b.length - a.length)[0];
  let eq = k ? EQ[ALIAS[k] || k] : null; const futebol = /\b(joga|jogam|jogou|jogo|jogos|selecao|futebol|marcou|golos)\b/.test(n);
  // «Porto», «Braga» e «Roma» também são cidades: só é futebol com uma palavra de futebol.
  if (/\bselecao\b/.test(n)) { const p = achaPais(o); eq = p && p.c !== 'PT' ? [slugPais(p.c), 'a seleção ' + (p.art ? 'd' + p.art : 'de') + ' ' + nomeDe(p.c)] : ['portugal', 'a seleção']; }
  else if (!eq && futebol) { const p = achaPais(o); if (p) eq = [slugPais(p.c), (p.art ? p.art + ' ' : '') + nomeDe(p.c)]; else if (tem('inglaterra')) eq = ['england', 'a Inglaterra']; }
  if (/\b(classificacao|tabela)\b/.test(n) && !/\bperiodica\b/.test(n) || /\b(quem|que equipa) (e que )?(vai|esta) (em primeiro|a frente|na frente)\b|\bquem lidera\b/.test(n)) return LIGAS.some(([re]) => re.test(n)) || !eq ? (eq && !/liga|campeonato/.test(n) ? { q: 'lugar', eq } : LIGAS.some(([re]) => re.test(n)) || /^(qual (e )?)?a? ?classificacao$/.test(n) ? { q: 'tabela' } : null) : { q: 'lugar', eq };
  if (eq && /\b(em que lugar|que lugar|quantos pontos|em que posicao)\b/.test(n)) return { q: 'lugar', eq };
  const seg = /\b(quando|que horas|que dia|contra quem|com quem|onde|hoje|amanha|esta semana)\b.*\b(joga|jogam|jogo)\b|\b(joga|jogam|jogo)\b.*\b(quando|hoje|amanha|esta semana|que horas|contra quem|com quem)\b|\bproximos? jogos?\b/.test(n);
  const ult = /\b(como|quanto) (e que )?(ficou|foi|correu|acabou|ficaram)\b|\bresultado\b|\bultimo jogo\b|\b(ganhou|perdeu|empatou|venceu)\b/.test(n);
  const ago = /\b(como|quanto) (e que )?(esta|vai)\b/.test(n);
  const q = ult ? 'ultimo' : seg ? 'seguinte' : ago ? 'agora' : ''; if (!q) return null;
  if (eq) return !futebol && /^(como|quanto)\b/.test(n) && ago && /\b(tempo|transito)\b/.test(n) ? null : { q, eq };
  const b = n.match(/\b(?:joga|jogou|jogo d[oae]|ganhou|perdeu) (?:o |a |os |as )?([a-z0-9 ]{3,40}?)(?: (?:hoje|amanha|ontem))?$/);
  return b && futebol && !/\b(contigo|comigo|bem|mal|hoje|amanha)\b/.test(b[1]) ? { q, eq: null, busca: b[1] } : null;
}

async function pede(p, q) {
  const r = await fetch(API + p + '?' + new URLSearchParams({ sport: 'football', ...q }), { signal: AbortSignal.timeout(9000) });
  if (r.status === 404) return null; if (!r.ok) throw new Error('rede'); return r.json();
}
/** Só serve a equipa pedida: «sl-benfica» devolveria a equipa B. */
async function equipa(p) {
  const ficha = async (eq) => { const d = await pede('widget/team/', { slug: eq[0], limit: 10 }); return d && d.team?.slug === eq[0] ? { slug: eq[0], nome: eq[1], jogos: d.matches || [] } : null; };
  if (p.eq) return ficha(p.eq);
  // Há clubes repetidos e inativos com o mesmo nome («Celtic CF» e «Celtic FC»): vale o que tem o jogo mais recente ou marcado.
  const sem = (x) => chaveTit(x).replace(/\b(fc|cf|sc|ac|cd)\b/g, '').trim();
  const l = ((await pede('v1/search/', { q: p.busca, limit: 20 }))?.teams || []).filter((t) => sem(t.name) === sem(p.busca)).slice(0, 4);
  const f = (await Promise.all(l.map((t) => ficha([t.slug, 'o ' + t.name])))).filter(Boolean), dt = (e) => e.jogos.reduce((a, m) => (m.time > a ? m.time : a), '');
  return f.sort((a, b) => dt(b).localeCompare(dt(a)))[0] || null;
}
const comArt = (n) => (/^(Países Baixos|Estados Unidos|Emirados|Camarões)/.test(n) ? 'os ' : /^(Brasil|Japão|México|Canadá|Chile|Uruguai|Paraguai|Equador|Peru|País|Luxemburgo|Egito|Irão|Iraque|Senegal|Gana|Kosovo|Catar|Azerbaijão|Cazaquistão|Líbano|Mali|Quénia|Panamá)/.test(n) ? 'o ' : /(a|ã)$/.test(n) && !/^(Angola|Cuba|Andorra|Malta|Costa Rica|Omã)/.test(n) ? 'a ' : '') + n;
const nomeAdv = (m, casa) => { const dito = casa ? m.away_dito : m.home_dito; if (dito) return dito; const s = casa ? m.away_slug : m.home_slug; return DITO.get(s) || comArt(pais(s)) || 'o ' + (casa ? m.away : m.home); };
/** Como a fonte chama a um clube guardado («o Sporting»), ou '' se não o segue. */
export const slugDe = (nome) => { const eq = Object.values(EQ).find((x) => x[1] === nome); return eq && !VER[eq[0]] ? eq[0] : ''; };
/** Os jogos marcados de um clube guardado («o Sporting»), para o calendário. null se a fonte não o segue. Sem rede, dá erro. */
export async function jogosMarcados(nome, agora = new Date()) {
  const s = slugDe(nome), eq = [s, nome]; if (!s) return null;
  const e = await equipa({ eq }); if (!e) return null; const sem = (x) => x.replace(/^(?:os?|as?) /, '').replace(/^./, (c) => c.toUpperCase());
  return { slug: eq[0], jogos: e.jogos.filter((m) => m.time && !Number.isNaN(+new Date(m.time))).map((m) => {
    const casa = m.home_slug === eq[0], adv = sem(nomeAdv(m, casa)), meu = sem(nome), pr = prova(m);
    return { id: String(m.url || '').replace(/\/+$/, '').split('/').pop().replace(/[^a-z0-9-]/gi, ''), time: m.time, marcado: m.status === 'upcoming' && new Date(m.time) > agora, desmarcado: /cancel|postpon|abandon/i.test(m.status || ''), titulo: casa ? `${meu} x ${adv}` : `${adv} x ${meu}`, nota: `${casa ? 'Em casa' : 'Fora'}${pr ? ', ' + pr : ''}.` };
  }).filter((m) => m.id) };
}
const p2 = (x) => String(x).padStart(2, '0');
export function diaDito(t, agora = new Date()) {
  const d = new Date(t), zero = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()), dif = Math.round((zero(d) - zero(agora)) / 864e5);
  return dif === 0 ? 'hoje' : dif === 1 ? 'amanhã' : dif === -1 ? 'ontem' : `${/^(s[áa]b|dom)/.test(d.toLocaleDateString('pt-PT', { weekday: 'long' })) ? 'no' : 'na'} ${d.toLocaleDateString('pt-PT', { weekday: 'long' }).replace('-feira', '')}, dia ${d.getDate()} de ${d.toLocaleDateString('pt-PT', { month: 'long' })}`;
}
const prova = (m) => m.provaDita || COMP[m.competition] || (m.competition ? 'na prova ' + m.competition : '');
export const Cap = (s) => s[0].toUpperCase() + s.slice(1);
export const ORD = ['', 'primeiro', 'segundo', 'terceiro', 'quarto', 'quinto', 'sexto', 'sétimo', 'oitavo', 'nono', 'décimo'];

export function fraseJogo(q, e, agora = new Date()) {
  const vivo = e.jogos.find((m) => m.status === 'live' || m.status === 'inprogress'), em = (m) => (m.home_slug === e.slug);
  const seg = e.jogos.filter((m) => m.status === 'upcoming' && new Date(m.time) > new Date(+agora - 36e5)).sort((a, b) => a.time.localeCompare(b.time))[0];
  const ult = e.jogos.filter((m) => m.status === 'finished' && m.home_score != null && m.away_score != null).sort((a, b) => b.time.localeCompare(a.time))[0];
  if (vivo) { const c = em(vivo), a = c ? vivo.home_score : vivo.away_score, b = c ? vivo.away_score : vivo.home_score; return `${Cap(e.nome)} está a jogar agora contra ${nomeAdv(vivo, c)}${a != null && b != null ? `: ${a === b ? `há empate a ${a}` : `está a ${a > b ? 'ganhar' : 'perder'} por ${Math.max(a, b)} a ${Math.min(a, b)}`}` : ''}.`; }
  if (q === 'seguinte') {
    if (!seg) return `Não encontrei nenhum jogo marcado para ${e.nome}.`;
    const d = new Date(seg.time), c = em(seg); return `${Cap(e.nome)} joga ${diaDito(seg.time, agora)}${seg.semHora ? ' (ainda sem hora)' : `, às ${d.getHours()}:${p2(d.getMinutes())}`}, ${c ? 'em casa, ' : 'fora, '}contra ${nomeAdv(seg, c)}${prova(seg) ? ', ' + prova(seg) : ''}.`;
  }
  if (!ult) return `Não encontrei o último resultado para ${e.nome}.`;
  const c = em(ult), a = c ? ult.home_score : ult.away_score, b = c ? ult.away_score : ult.home_score, pa = c ? ult.home_shootout_score : ult.away_shootout_score, pb = c ? ult.away_shootout_score : ult.home_shootout_score;
  return `${Cap(e.nome)} ${a === b ? `empatou ${a} a ${b}` : `${a > b ? 'ganhou' : 'perdeu'} por ${Math.max(a, b)} a ${Math.min(a, b)}`} contra ${nomeAdv(ult, c)}${a === b && pa != null && pb != null && pa !== pb ? ` e ${pa > pb ? 'ganhou' : 'perdeu'} nos penáltis por ${Math.max(pa, pb)} a ${Math.min(pa, pb)}` : ''}, ${diaDito(ult.time, agora)}${prova(ult) ? ', ' + prova(ult) : ''}.`;
}

/** Resposta da Angel, ou null se a frase não for sobre futebol. */
export async function falaJogo(o) {
  const p = lerJogo(o); if (!p) return null;
  try {
    if (p.q === 'tabela' || p.q === 'lugar') {
      const n = semAc(o), L = p.q === 'lugar' ? LIGAS[LIGAS.length - 1] : LIGAS.find(([re]) => re.test(n)) || LIGAS[LIGAS.length - 1];
      const tb = (await pede('widget/standings/', { slug: L[1] }))?.tables || [], l = tb.length === 1 ? tb[0].rows || [] : []; if (!l.length) return null;
      const nome = (r) => DITO.get(r.team_slug) || 'o ' + r.team;
      if (p.q === 'lugar') { const r = l.find((x) => x.team_slug === p.eq[0]); return r ? { text: `${Cap(p.eq[1])} está em ${ORD[r.pos] || r.pos + '.º'} no campeonato, com ${r.pts} pontos em ${r.p} jogos.${r.pos > 1 ? ` Em primeiro está ${nome(l[0])}, com ${l[0].pts}.` : ` Em segundo está ${nome(l[1])}, com ${l[1].pts}.`}`, go: null, links: FONTE } : { text: `Só sei a classificação das equipas da primeira liga portuguesa, e ${p.eq[1]} não está lá.`, go: null, vazio: true, links: VER[p.eq[0]] ? [VER[p.eq[0]]] : undefined }; }
      return { text: `Na ${L[2]}, `.replace('Na campeonato', 'No campeonato') + `em primeiro está ${nome(l[0])}, com ${l[0].pts} pontos. Seguem-se ${nome(l[1])}, com ${l[1].pts}, e ${nome(l[2])}, com ${l[2].pts}.`, go: null, links: FONTE };
    }
    const e = await equipa(p); if (!e) return { text: 'Não encontrei essa equipa. Diz o nome completo, por exemplo «Real Madrid».', go: null };
    // Sem jogos marcados e com o último há mais de dois meses, o serviço deixou de seguir a equipa: um resultado velho enganava.
    const ult = e.jogos.reduce((a, x) => (x.time > a ? x.time : a), ''), mais = VER[e.slug] ? [VER[e.slug]] : [];
    if (!ult || Date.now() - new Date(ult) > 60 * 864e5) return { text: `Não tenho jogos recentes para ${e.nome}: a fonte que uso ${ult ? `parou em ${new Date(ult).toLocaleDateString('pt-PT', { month: 'long', year: 'numeric' })}` : 'não os traz'}.${mais.length ? ' Abre aqui a página do clube.' : ''}`, go: null, vazio: true, links: [...mais, ...FONTE] };
    return { text: fraseJogo(p.q, e), go: null, links: FONTE };
  } catch (e) { return { text: 'Não consegui chegar aos resultados agora. Tenta daqui a pouco.', go: null }; }
}
