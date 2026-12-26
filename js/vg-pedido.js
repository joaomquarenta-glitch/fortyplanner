// O que o médico pediu com um prazo («repetir a análise daqui a seis meses», «volto em março»): a data tira-se da frase, aqui no aparelho,
// e só há aviso depois de um «sim». Fica em 'gold:pedido:<data>:<tipo><id>', cifrado. Na chave só se vê a data; o aviso não diz do que se trata.
import { db } from './db.js';
import { semAc } from './vg-filmes.js';
import { comVolta } from './vg-varios.js';
import { controloDe, prazo } from './gold-valores.js';
import { lerQuando, dizQuando } from './vg-quando.js';

const P = 'gold:pedido:', DIA = 864e5;
const p2 = (n) => String(n).padStart(2, '0'), keyOf = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
const dias = (k, agora) => Math.round((Date.parse(k) - Date.parse(keyOf(agora))) / DIA);
const NUM = { um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6 };
// Há alguma coisa para fazer? «Estou melhor do que em março» tem uma data, mas não pede nada.
const FAZER = /\b(?:repet\w+|volt(?:ar|o|e|asse|amos)|regress\w+|marca\w*|fazer|faco|faca|fizesse|tom(?:ar|o|e)|parar|paro|pare|deix(?:ar|o|e)|comec(?:ar|o|e)|retom\w+|control\w+|consultas?|analises?|exames?|ecografias?|ressonancia|tac|raio ?x|radiografias?|colonoscopia|endoscopia|vacinas?|reaval\w+|revisao|seguimento|mostr(?:ar|o|e)|lev(?:ar|o|e)|ir|vou|va|tenho de|tenho que|preciso|devo|ligar|ligo|mud(?:ar|o|e)|tir(?:ar|o|e)|operac\w+|cirurgia|operar|fisioterapia|tratamento|sess(?:ao|oes)|receita|la|outra vez|de novo)\b/;
// «O médico disse para…», «mandou-me…»: contam o que já se passou, mas o que pedem está por fazer.
const PEDIU = /\b(?:disse(?:ram)?|diz|mandou|mandaram|pediu|pediram|recomendou|recomendaram|aconselhou|aconselharam|sugeriu|sugeriram|quer(?:em)?|marcou|marcaram|avisou|avisaram|explicou|acha|achou|receitou|receitaram|passou|passaram|falou|deixou|ficou|ficamos)\b(?:[- ]me\b)?/g;
const NAO = /\b(?:nao|sem|escusad[oa]|escuso|dispensa|nunca|ja nao)\b/, N = '(\\d{1,2}|[a-z]+) (dias?|semanas?|mes(?:es)?|anos?)\\b';

function data(s, L, agora) {
  const q = lerQuando(s, L, agora); if (!q?.k) return null; const n = dias(q.k, agora); if (n < 1 || n > 3 * 366) return null;
  const certo = !q.mes && !/\b(?:daqui a|dentro de)\b/.test(s); return { k: q.k, tipo: certo ? (q.v ? 'v' : 'p') : n >= 45 ? 'm' : 'p' };
}
/** {k: dia, tipo: 'v' véspera e dia, 'm' um mês antes e no dia, 'p' no dia} ou null. `solta`: a frase já responde à pergunta «quando?». */
export function pedidoDe(texto, L, agora = new Date(), solta = false) {
  let s = semAc(texto).toLowerCase().replace(/\s+/g, ' ').trim(); if (!solta && !FAZER.test(s)) return null;
  if (/\btens(?:ao|oes)\b/.test(s)) s = s.replace(/\d+\s*\/\s*\d+/g, ' '); // «a tensão a 12/8» não é 12 de agosto
  s = s.replace(PEDIU, ' ').replace(new RegExp(`\\b(?:em|ao fim de|no prazo de|passad[oa]s|daqui por|de hoje a|de aqui a) (?=${N})`, 'g'), 'daqui a ').replace(/\s+/g, ' ').trim();
  if (solta) s = s.replace(/^(?:nao|sim)\b[ ,]*/, '');
  if (!NAO.test(s)) { const r = data(s, L, agora); if (r) return r; }
  for (const f of s.split(/[,;.]| e | mas /)) if (!NAO.test(f)) { const r = data(f.trim(), L, agora); if (r) return r; }
  const anual = !NAO.test(s) && /\b(?:todos os anos|uma vez por ano|anualmente|de ano a ano)\b/.test(s) ? { n: 12, u: 'm' } : null, c = anual || controloDe(s); if (!c) return null;
  const k = prazo(keyOf(agora), c), n = dias(k, agora); return n < 1 || n > 3 * 366 ? null : { k, tipo: n >= 45 ? 'm' : 'p' };
}
/** «uma semana antes» de um dia já proposto. */
export function antesDe(frase, q, agora = new Date()) {
  const m = semAc(frase).toLowerCase().match(new RegExp(`\\b${N} antes\\b`)), n = m && (Number(m[1]) || NUM[m[1]]); if (!n) return null;
  const [a, me, d] = q.k.split('-').map(Number), x = m[2][0] === 'm' ? new Date(a, me - 1 - n, Math.min(d, new Date(a, me - n, 0).getDate())) : m[2][0] === 'a' ? new Date(a - n, me - 1, d) : new Date(a, me - 1, d - n * (m[2][0] === 's' ? 7 : 1));
  const k = keyOf(x); return dias(k, agora) < 1 ? null : { k, tipo: 'p' };
}
export const dizDia = (q, agora = new Date()) => dizQuando({ k: q.k }, agora);
export const dizAviso = (q, agora = new Date()) => (q.tipo === 'v' ? 'na véspera e ' : q.tipo === 'm' ? 'um mês antes e ' : '') + dizDia(q, agora);
/** Guarda o aviso. `d` é o id do que o médico disse, para o Gold 80 não voltar a propor o mesmo. */
export const guardaPedido = (q, t, d = '') => comVolta('Aviso marcado', () => db.set('saude', P + q.k + ':' + q.tipo + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), { type: 'gold', t, d, em: Date.now() }));
/** As horas dos avisos, só a partir da chave: [[dia, hora, quantos dias antes]]. */
export const horasDe = (tipo) => (tipo === 'v' ? [['20:00', 1], ['09:00', 0]] : tipo === 'm' ? [['10:00', 30], ['10:00', 0]] : [['10:00', 0]]);
