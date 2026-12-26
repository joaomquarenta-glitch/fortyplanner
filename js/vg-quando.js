// Angel: quando é que uma coisa guardada na memória deve ser lembrada. «O carro vai à inspeção em março» dá um aviso a 1 de março;
// «a garantia acaba a 12 de maio» avisa na véspera e no dia. O que já passou («comprei em março») e os nomes de ruas não dão aviso.
import { semAc } from './vg-filmes.js';

const p2 = (n) => String(n).padStart(2, '0'), keyOf = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`, dado = (k) => { const [a, m, d] = k.split('-').map(Number); return new Date(a, m - 1, d); };
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'], SEM = MESES.map(semAc), MES = SEM.join('|');
const NUM = { um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10, onze: 11, doze: 12 };
const PASSOU = /\b(?:fui|foi|foram|fomos|era|eram|esteve|estive|estava|estavam|tinha|tinham|tive|teve|fiz|fez|fizemos|pus|veio|vim|trouxe|disse|deu|dei|soube|nasci|desde|passad[oa]|(?!(?:sou|vou|estou|dou|ou|meu|teu|seu|eu|museu|pneu|ceu|chapeu|liceu|europeu|sei|lei|rei)\b)(?![a-z]+[aei]rei\b)[a-z]*(?:ei|ou|eu|iu)|[a-z]{2,}(?:aram|eram|iram))\b/;
const LUGAR = /\b(?:rua|avenida|av|praca|praceta|largo|travessa|ponte|escola|estacao|bairro|beco|estrada|calcada|rotunda|hospital)\b[^,;.]*$/;
const SEMPRE = /\b(?:todos os (?:dias|meses)|todas as semanas|cada (?:dia|semana|mes)|por mes|por semana|mensal(?:mente)?)\b/;
const ANUAL = /\b(?:todos os anos|cada ano|faz(?:em)? anos|anual(?:mente)?|uma vez por ano)\b/;
const FRASE = / e | mas | porque | que |[,;.]/;

/**
 * { k: 'AAAA-MM-DD', mes: true quando só se sabe o mês, v: true se também avisa na véspera, anual: true } ou null.
 * { ja: 'dezembro' } quando o mês dito é este e já não há dia para avisar.
 */
export function lerQuando(texto, L, agora = new Date()) {
  const s = ' ' + semAc(texto).toLowerCase().replace(/\s+/g, ' ').trim() + ' ', hoje = keyOf(agora), ano = agora.getFullYear(), anual = ANUAL.test(s);
  if (SEMPRE.test(s)) return null;
  // Só conta o bocado da frase onde está a data: «fiz o seguro e acaba em março» ainda está por acontecer.
  const serve = (m) => { const a = s.slice(0, m.index), d = s.slice(m.index + m[0].length); return !LUGAR.test(a.split(/[,;.]/).pop()) && !PASSOU.test(a.split(FRASE).pop() + ' | ' + d.split(FRASE)[0]); };
  const sai = (d, x) => { let k = keyOf(d); if (k <= hoje && anual) k = keyOf(new Date(d.getFullYear() + 1, d.getMonth(), d.getDate())); return k > hoje ? { k, ...(x || (Math.round((dado(k) - dado(hoje)) / 864e5) > 1 ? { v: true } : {})), ...(anual ? { anual: true } : {}) } : null; };
  let m = s.match(new RegExp(`\\b(\\d{1,2})(?: de)? (${MES})(?:(?: de| do)? (\\d{4}|proximo ano|ano que vem))?\\b`));
  let dia, mes, a; if (m) [dia, mes, a] = [Number(m[1]), SEM.indexOf(m[2]), m[3]];
  else if ((m = s.match(/\b(?:dia|em|a|ate) (\d{1,2})[/-](\d{1,2})(?:[/-](\d{4}))?\b/))) [dia, mes, a] = [Number(m[1]), Number(m[2]) - 1, m[3]];
  if (m) {
    if (!serve(m) || mes < 0 || mes > 11) return null;
    const y = /^\d/.test(a || '') ? Number(a) : a ? ano + 1 : keyOf(new Date(ano, mes, dia)) < hoje ? ano + 1 : ano, d = new Date(y, mes, dia); if (d.getMonth() !== mes || a && y < ano) return null;
    return sai(d);
  }
  if ((m = s.match(new RegExp(`\\b(?:(meados|meio) de|(fim|fins|final|finais) de|(ate(?: a)?|antes de)|(?:inicio|inicios|principio|principios|comeco) de|em|no mes de|para|a partir de) (${MES})(?:(?: de| do)? (\\d{4}|proximo ano|ano que vem))?\\b`)))) {
    if (!serve(m)) return null; mes = SEM.indexOf(m[4]); a = m[5]; const y = /^\d/.test(a || '') ? Number(a) : a || mes < agora.getMonth() ? ano + 1 : ano; if (y < ano) return null;
    const M = { mes: true }; if (m[3]) { const r = sai(new Date(y, mes - 1, 1), M); if (r) return r; }
    return sai(new Date(y, mes, m[1] ? 10 : m[2] ? 20 : 1), M) || { ja: MESES[mes] };
  }
  if ((m = s.match(/\b(?:proximo mes|mes que vem)\b/))) return serve(m) ? sai(new Date(ano, agora.getMonth() + 1, 1), { mes: true }) : null;
  if ((m = s.match(/\b(?:daqui a|dentro de) (\d{1,2}|[a-z]+) (mes|meses|ano|anos)\b/))) { const n = Number(m[1]) || NUM[m[1]]; if (!n) return null; const x = n * (/^a/.test(m[2]) ? 12 : 1), u = new Date(ano, agora.getMonth() + x + 1, 0).getDate(); return sai(new Date(ano, agora.getMonth() + x, Math.min(agora.getDate(), u))); }
  // «na segunda gaveta» e «está na quinta» não são dias.
  m = s.match(/\b(?:depois de amanha|amanha|(?:daqui a|dentro de) (?:\d+|[a-z]+) (?:dias?|semanas?)|semana que vem|proxima semana|dia \d{1,2})\b/) || s.match(/\b(?:proxim[oa]|est[ae]|nest[ae]) (?:segunda|terca|quarta|quinta|sexta|sabado|domingo)\b|\b(?:segunda|terca|quarta|quinta|sexta)[- ]feira\b|\bno (?:sabado|domingo)\b/)
    || (!/\b(?:esta|estao|fica|ficam|guardad[oa]s?|mora|vive)\b/.test(s) ? s.match(/\b(?:na|ate|para) (?:segunda|terca|quarta|quinta|sexta)(?= (?:as?|ao|de manha|a tarde|a noite|vai|vem|ha|tenho|temos|chega|e|nao|,)\b| ?[,;.]| $)/) : null);
  if (m) { if (!serve(m)) return null; const d = L.tiraData(m[0].trim(), agora).date; return d ? sai(d) : null; }
  if ((m = s.match(/\bem (20\d\d)\b/)) && Number(m[1]) > ano && serve(m)) return sai(new Date(Number(m[1]), 0, 1), { mes: true });
  return null;
}

const dita = (k, agora) => { const d = dado(k), longe = d - agora > 330 * 864e5; return `${d.getDate()} de ${MESES[d.getMonth()]}${longe ? ` de ${d.getFullYear()}` : ''}`; };
/** «a 1 de março», «na véspera e a 12 de maio», «amanhã». */
export function dizQuando(q, agora = new Date()) { const am = new Date(agora); am.setDate(am.getDate() + 1); return (q.v ? 'na véspera e ' : '') + (q.k === keyOf(am) ? 'amanhã' : `a ${dita(q.k, agora)}`) + (q.anual ? ', todos os anos' : ''); }
