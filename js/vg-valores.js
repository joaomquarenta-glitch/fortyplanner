// Angel: «quanto tinha de colesterol na última análise?». Responde com os valores guardados no Gold 80, no aparelho: o valor, a data,
// se subiu ou desceu e como fica face à referência do próprio laboratório. Nada disto vai à IA, à rede nem à lista do que não percebeu.
import { db } from './db.js';
import { semAc } from './vg-filmes.js';
import { grupos } from './saude-valores.js';

const VALE = 5 * 60e3, ESPERA = 10 * 60e3;
const chave = (s) => semAc(s).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(), num = (v) => Number(v).toLocaleString('pt-PT', { maximumFractionDigits: 2 });
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'], SEM = MESES.map(chave);
const dia = (k) => `${Number(k.slice(8))} de ${MESES[Number(k.slice(5, 7)) - 1]} de ${k.slice(0, 4)}`, lista = (xs) => (xs.length > 1 ? xs.slice(0, -1).join(', ') + ' e ' + xs.at(-1) : xs[0] || '');
// [como se diz, nome no gráfico, como a Angel lhe chama]. O mais específico vem primeiro.
const NOMES = [
  [/\b(?:colesterol )?ldl\b|\bcolesterol (?:mau|ruim)\b|\bmau colesterol\b/, ['Colesterol LDL'], 'o colesterol LDL'], [/\b(?:colesterol )?hdl\b|\bcolesterol bom\b|\bbom colesterol\b/, ['Colesterol HDL'], 'o colesterol HDL'], [/\bcolesterol\b/, ['Colesterol total', 'Colesterol LDL', 'Colesterol HDL'], 'o colesterol'],
  [/\btrigliceri(?:dos|deos|do)\b/, ['Triglicéridos'], 'os triglicéridos'], [/\bhemoglobina (?:glicada|glicosilada|a1c)\b|\bhb ?a1c\b|\ba1c\b|\bglicada\b/, ['Hemoglobina glicada (HbA1c)'], 'a hemoglobina glicada'],
  [/\bglicose\b|\bglucose\b|\bglicemia\b|\bacucar (?:no|do) sangue\b|\b(?:meu|o) acucar\b|\bdiabetes\b/, ['Glicose', 'Hemoglobina glicada (HbA1c)'], 'a glicose'], [/\bhemoglobina\b/, ['Hemoglobina'], 'a hemoglobina'], [/\bferritina\b/, ['Ferritina'], 'a ferritina'],
  [/\bvitamina d\b/, ['Vitamina D'], 'a vitamina D'], [/\b(?:vitamina )?b ?(?:12|doze)\b/, ['Vitamina B12'], 'a vitamina B12'], [/\btsh\b|\btiroide\b/, ['TSH'], 'a TSH'], [/\bcreatinina\b/, ['Creatinina'], 'a creatinina'], [/\bacido urico\b|\buricemia\b/, ['Ácido úrico'], 'o ácido úrico'],
  [/\balt\b|\btgp\b/, ['ALT (TGP)'], 'a ALT'], [/\bast\b|\btgo\b/, ['AST (TGO)'], 'a AST'], [/\bgama ?g ?t\b|\bggt\b/, ['Gama GT'], 'a gama GT'], [/\b(?:analises|valores|enzimas) d[eo] figado\b/, ['ALT (TGP)', 'AST (TGO)', 'Gama GT'], 'os valores do fígado']
];
const DITO = Object.fromEntries(NOMES.filter((x) => x[1].length === 1).map((x) => [x[1][0], x[2]]).concat([['Glicose', 'a glicose'], ['Colesterol total', 'o colesterol total']]));
const FALA = { 'mg/dl': 'miligramas por decilitro', 'g/dl': 'gramas por decilitro', 'ng/ml': 'nanogramas por mililitro', 'pg/ml': 'picogramas por mililitro', 'mui/l': 'miliunidades por litro', 'u/l': 'unidades por litro', '%': 'por cento' };
// Ordens, conversa sobre outras pessoas e perguntas de cultura geral seguem o caminho de sempre.
const ORDEM = /^(?:lembra|marca|agenda|nova|cria|poe|mete|adiciona|acrescenta|junta|compra|falta|anota|apaga|muda|regista|gastei|paguei|comprei|tomei|tenho (?:de|que)|preciso|procura|pesquisa|nao te esquecas)\b|\b(?:amanha|quando (?:e|sao|tenho)|tomar|comprar)\b/;
const OUTRO = /\b(?:mae|pai|pais|filh[oa]s?|irma|irmao|avo|tia|tio|mulher|marido|namorad[oa]|sogr[oa]|net[oa]|prim[oa]|amig[oa]|gat[oa]|cao|cadela|dele|dela)\b/;
const GERAL = /\b(?:o que e|para que serve|significa|normais|normal|baixar|baixo o|subir|aumentar|reduzir|controlar|alimentos?|comida|comer|causa|provoca|faz (?:subir|descer|mal|bem)|quem inventou)\b/;
const MEU = /\b(?:meus?|minhas?|tenho|tinha|tive|estou|estava|ando|andava|ultim[oa]s?|analises?|deu|dava|desceu|subiu|baixou|aumentou|melhorou|piorou|evolu\w+)\b/, PERG = /^(?:e )?(?:(?:em )?(?:quanto|quantos|qual|quais|como|que|quando) |a quanto |diz me |mostra me |mostra |le me |sabes )/;
const ANALISES = /^(?:e )?(?:(?:como|quais|qual|que|diz me|mostra me|mostra|le me|ver|quero ver)\b.*\b(?:minhas|ultim[oa]s?|resultados?|valores)\b.*\banalises?\b|(?:as )?(?:minhas )?ultimas analises$|(?:o )?resultados? das (?:minhas |ultimas )*analises$|(?:como )?(?:estao|estavam|correram|foram) as (?:minhas |ultimas )*analises$|como (?:estao|estavam|correram|foram) as analises$)/;
const ANTES = /^(?:e )?(?:(?:qual|quanto) (?:era|foi|tinha|estava) )?(?:o |a |na |no )?(?:antes|anterior|penultim[oa]|vez anterior|analise anterior|antes disso)$/, MUDOU = /^(?:e )?(?:ja )?(?:subiu|desceu|baixou|aumentou|melhorou|piorou|mudou)(?: ou (?:subiu|desceu|baixou|aumentou|melhorou|piorou))?(?: muito)?$/, CURTA = /^(?:e )?(?:o|a|os|as|do|da|no|na|de)? ?/;

let est = null; // {em, xs: nomes de que se falou}
let espera = null; // pergunta feita com o Gold 80 trancado

/** O período de que se fala: «em 2024», «em março», «no ano passado». */
function periodo(n, agora) {
  const ano = n.match(/\b(?:em|de|do ano|no ano de) (20\d\d)\b/)?.[1] || (/\bano passado\b/.test(n) ? String(agora.getFullYear() - 1) : /\beste ano\b/.test(n) ? String(agora.getFullYear()) : ''), m = n.match(new RegExp(`\\b(?:em|de) (${SEM.join('|')})\\b`)), mes = m ? SEM.indexOf(m[1]) + 1 : 0;
  if (!ano && !mes) return null; return { ok: (k) => (!ano || k.slice(0, 4) === ano) && (!mes || Number(k.slice(5, 7)) === mes), diz: [mes && `em ${MESES[mes - 1]}`, ano && (mes ? `de ${ano}` : `em ${ano}`)].filter(Boolean).join(' ') };
}
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const plural = (nome) => /^os /.test(nome);
/** Uma análise: valor, data, mudança e referência. `cheio` fica falso quando há várias na mesma resposta. */
function conta(g, x, cheio) {
  const nome = DITO[g.name] || g.name, i = g.xs.indexOf(x), a = g.xs[i - 1], pl = plural(nome), min = x.min ?? g.min, max = x.max ?? g.max, un = (g.unit ? ' ' + g.unit : '');
  const face = max != null && x.value > max ? 'acima' : min != null && x.value < min ? 'abaixo' : min != null || max != null ? 'dentro' : '';
  const ref = max != null && min != null ? `entre ${num(min)} e ${num(max)}` : max != null ? `até ${num(max)}` : `a partir de ${num(min)}`;
  if (!cheio) return `${nome} ${num(x.value)}${un}${a ? (x.value > a.value ? ', a subir' : x.value < a.value ? ', a descer' : ', igual') : ''}${face === 'acima' || face === 'abaixo' ? `, ${face} da referência` : ''}`;
  const dif = a ? Math.round(Math.abs(x.value - a.value) * 100) / 100 : 0;
  return `A ${dia(x.date)}, ${nome} ${pl ? 'estavam' : 'estava'} em ${num(x.value)}${un}. ${!a ? 'É o primeiro valor que tenho, por isso ainda não dá para comparar.' : !dif ? `Está igual a ${dia(a.date)}.` : `${x.value > a.value ? 'Subiu' : 'Desceu'} ${num(dif)} desde ${dia(a.date)}, quando era ${num(a.value)}.`}${face ? ` Fica ${face} da referência do laboratório, que é ${ref}.` : ''}`;
}
const fecha = (text) => ({ text: Object.entries(FALA).reduce((t, [u, f]) => t.replace(new RegExp(`(\\d) ?${u.replace('/', '\\/')}(?![a-z])`, 'gi'), `$1 ${f}`), text), curto: text, go: null, privado: true });

/** Resposta da Angel, ou null se não for sobre as análises da pessoa. */
export async function falaValores(o, agora = new Date()) {
  const n = chave(o); if (est && Date.now() - est.em > VALE) est = null; if (!n || ORDEM.test(n)) return null;
  const quais = NOMES.filter(([re]) => re.test(n)).filter(([re, nomes], i, l) => !(nomes[0] === 'Colesterol total' && l.length > 1 && !/\be (?:o )?colesterol\b|\bcolesterol(?: total)? e\b|\btotal\b/.test(n)) && !(nomes[0] === 'Hemoglobina' && l.some((y) => /glicada/.test(y[1][0]))));
  const todas = !quais.length && ANALISES.test(n), segue = est && !quais.length && (ANTES.test(n) ? 'antes' : MUDOU.test(n) ? 'mudou' : '');
  if (quais.length) {
    const so = n.replace(CURTA, ''), curta = est && /^(?:e )/.test(n) && n.split(' ').length <= 5 || quais.some(([re]) => so.replace(re, '').trim() === '') && n.split(' ').length <= 4;
    const pessoal = MEU.test(n), geral = GERAL.test(n);
    // «Tenho o colesterol alto, o que devo comer?» fala da pessoa: fica cá, com a equipa.
    if (geral && /\b(?:meus?|minhas?|tenho|estou|devo|posso)\b/.test(n) && !OUTRO.test(n)) return { text: 'Isso é para a equipa do Gold 80, que conhece o teu caso. Abre a Equipa e pergunta lá.', go: null, privado: true, links: [{ t: 'Abrir o Gold 80', h: '#/gold' }] };
    if (geral || !(pessoal || curta || PERG.test(n) && /\b(?:esta|estao|estava|estavam|anda|era|foi)\b/.test(n))) return null;
    if (OUTRO.test(n)) return { text: 'Só guardo as tuas análises, não as de outras pessoas.', go: null, privado: true };
  } else if (!todas && !segue) return null;
  let rows; try { rows = await db.all('saude'); } catch (e) {
    if (!e.trancado) throw e; espera = { em: Date.now(), o };
    return { text: 'As tuas análises estão no Gold 80. Abre-o com o código, e a resposta aparece lá.', go: '#/gold', privado: true };
  }
  const gs = grupos(rows.map((r) => r[1]).filter((v) => v?.type === 'valor' && v.date && Number.isFinite(v.value)));
  if (!gs.length) return { text: 'Ainda não tenho valores das tuas análises. Junta um relatório em Exames, no Gold 80, e confirma os números que a app encontrar.', go: null, privado: true, links: [{ t: 'Abrir o Gold 80', h: '#/gold' }] };
  const per = periodo(n, agora), ate = (g) => (per ? g.xs.filter((x) => per.ok(x.date)).at(-1) : g.u);
  if (todas) {
    const com = gs.filter(ate); if (!com.length) return { text: `Não tenho análises ${per.diz}.`, go: null, privado: true };
    const ult = com.map((g) => ate(g).date).sort().at(-1), dela = com.filter((g) => ate(g).date === ult), fora = dela.filter((g) => { const x = ate(g), max = x.max ?? g.max, min = x.min ?? g.min; return max != null && x.value > max || min != null && x.value < min; }), semRef = dela.filter((g) => (ate(g).max ?? g.max) == null && (ate(g).min ?? g.min) == null).length;
    est = { em: Date.now(), xs: dela.slice(0, 1).map((g) => g.name) };
    return { ...fecha(`As últimas são de ${dia(ult)}, com ${dela.length === 1 ? 'um valor' : `${dela.length} valores`}. ${fora.length ? `Fora da referência do laboratório: ${lista(fora.slice(0, 5).map((g) => conta(g, ate(g))))}${fora.length > 5 ? `, e mais ${fora.length - 5}` : ''}.` : semRef === dela.length ? 'Não têm referência do laboratório guardada.' : 'Nenhum está fora da referência do laboratório.'} Pergunta-me por qualquer uma.`), links: [{ t: 'Ver no Gold 80', h: '#/gold/progresso' }] };
  }
  const nomes = segue ? est.xs : [...new Set(quais.flatMap((q) => q[1]))], meus = nomes.map((x) => gs.find((g) => g.name === x || chave(g.name) === chave(x))).filter(Boolean);
  if (!meus.length) return { text: `Não tenho nenhum valor guardado para ${lista(quais.map((q) => q[2]))}. Se estiver num relatório, junta-o em Exames, no Gold 80.`, go: null, privado: true, links: [{ t: 'Abrir o Gold 80', h: '#/gold' }] };
  const L = [{ t: 'Ver o gráfico', h: '#/gold/progresso' }]; est = { em: Date.now(), xs: meus.map((g) => g.name) };
  if (segue === 'antes') { const g = meus[0], x = g.xs.at(-2); return x ? { ...fecha(conta(g, x, true)), links: L } : { text: 'Só tenho um valor, por isso não há nada antes desse.', go: null, privado: true }; }
  const com = meus.filter(ate); if (!com.length) return { ...fecha(`Não tenho esse valor ${per.diz}. ${conta(meus[0], meus[0].u, true)}`), links: L };
  const [g, ...resto] = com, juntos = resto.slice(0, 4).filter((x) => ate(x)); let t = conta(g, ate(g), true);
  if (juntos.length) { const mesmo = juntos.every((x) => ate(x).date === ate(g).date); t += ` ${mesmo ? 'Na mesma análise' : 'E também'}: ${lista(juntos.map((x) => conta(x, ate(x)) + (mesmo ? '' : `, a ${dia(ate(x).date)}`)))}.`; }
  return { ...fecha(t), links: L };
}
/** O Gold 80 chama isto ao abrir com o código: a resposta à pergunta que ficou à espera (até 10 minutos). */
export async function valorEmEspera() { const x = espera; espera = null; return x && Date.now() - x.em < ESPERA ? falaValores(x.o) : null; }
