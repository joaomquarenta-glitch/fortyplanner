// Gold 80 · o que se tira do texto de um exame sem IA nenhuma: os valores das análises, com a referência do laboratório,
// e o prazo de um controlo pedido. Corre no aparelho. Na dúvida fica de fora: um número errado é pior do que um que falta.
import { lerNumero, semAcentos } from './tabela.js';

// [nome no gráfico, como aparece no relatório (sem acentos), {unidade escrita: unidade no gráfico}, mínimo e máximo possíveis]
const MG = { 'mg/dl': 'mg/dL' }, UL = { 'u/l': 'U/L', 'ui/l': 'U/L', 'iu/l': 'U/L' }, NG = { 'ng/ml': 'ng/mL', 'ug/l': 'ng/mL', 'mcg/l': 'ng/mL' };
const ANALISES = [
  ['Colesterol LDL', /^(?:(?:colesterol|c)[ -]*(?:da[s]? )?ldl|ldl[ -]*(?:colesterol|c)?)\b/, MG, 10, 500], ['Colesterol HDL', /^(?:(?:colesterol|c)[ -]*(?:da[s]? )?hdl|hdl[ -]*(?:colesterol|c)?)\b/, MG, 8, 160], ['Colesterol total', /^colesterol(?: total)?\b(?! *(?:nao|n\/|vldl|ldl|hdl|-))/, MG, 50, 700],
  ['Triglicéridos', /^triglicer(?:idos|ideos)\b/, MG, 15, 4000], ['Hemoglobina glicada (HbA1c)', /^(?:hemoglobina (?:glicada|glicosilada|glicosada|a1c)|hb ?a1c|a1c)\b/, { '%': '%' }, 3, 18], ['Glicose', /^(?:glicose|glucose|glicemia)\b/, MG, 25, 900],
  ['Hemoglobina', /^hemoglobina\b(?! *(?:glic|a1c|corp))/, { 'g/dl': 'g/dL' }, 3, 24], ['Ferritina', /^ferritina\b/, NG, 1, 9000], ['Vitamina D', /^(?:vitamina d\b(?:[ -]*(?:3|total))?|25[ -]*(?:oh|hidroxi)[^\d]{0,22}(?:d3?)?)/, NG, 2, 250], ['Vitamina B12', /^(?:vitamina )?b ?12\b/, { 'pg/ml': 'pg/mL', 'ng/l': 'pg/mL' }, 40, 6000],
  ['TSH', /^(?:tsh\b|hormona (?:estimulante da tiroide|tireoestimulante))/, { 'mui/l': 'mUI/L', 'miu/l': 'mUI/L', 'mu/l': 'mUI/L', 'uui/ml': 'mUI/L', 'uiu/ml': 'mUI/L' }, 0.001, 200], ['Creatinina', /^creatinina\b/, MG, 0.2, 20], ['Ácido úrico', /^(?:acido urico|uricemia)\b/, MG, 0.8, 25],
  ['ALT (TGP)', /^(?:alt|tgp|gpt|alanina aminotransferase)\b/, UL, 2, 9000], ['AST (TGO)', /^(?:ast|tgo|got|aspartato aminotransferase)\b/, UL, 2, 9000], ['Gama GT', /^(?:gama[ -]*(?:gt|glutamil ?trans(?:ferase|peptidase))|ggt|y-?gt)\b/, UL, 2, 9000]
];
const N = '\\d{1,4}(?:[.,]\\d{1,3})?', AVISO = '(?:\\*+|\\bh\\b|\\bl\\b|↑|↓|▲|▼|\\+|[()\\[\\]])?', VALOR = new RegExp(`^[ :=.…]*${AVISO}\\s*(${N})\\s*${AVISO}\\s*(%|[a-z]{1,3}\\/[a-z]{1,2})(?![a-z/])`);
// Entre o nome e o número só podem estar estas palavras. «Creatinina urinária» ou «relação…» são outras análises.
const PELO_MEIO = /^(?:[ ,:.\-–]*(?:\((?:em )?(?:jejum|soro|sangue|plasma|serica?|srm|alt|ast|tgp|tgo|gpt|got|ggt|hba1c|a1c|hb|tsh|dcct|ngsp|ldl|hdl|calculado|direto|3\.? ?geracao|ultra ?sensivel)\)|(?:em jejum|jejum|no soro|soro|no sangue|serica?|plasmatica|basal|total|calculado|direto|hba1c|dcct|ngsp|\/ ?(?:tgp|tgo|gpt|got|alt|ast)|3a? geracao|ultra ?sensivel)\b))*/;
const certo = (s) => (/^\d{1,3}\.\d{3}$/.test(s) ? null : lerNumero(s)); // «1.234» tanto pode ser mil como um vírgula dois
function referencia(resto) {
  const r = resto.slice(0, 70), i = r.match(new RegExp(`^[^\\d<>≤≥]{0,26}?(${N}) *(?:-|–|a|ate) *(${N})(?![\\d.,]|[/-]\\d)`)); if (i) { const min = certo(i[1]), max = certo(i[2]); return min != null && max != null && min < max ? { min, max } : {}; }
  const m = r.match(new RegExp(`^[^\\d<>≤≥]{0,26}?(<|≤|inferior a|menor que|menos de|ate) *=? *(${N})(?![\\d.,])`)); if (m) return { max: certo(m[2]) };
  const M = r.match(new RegExp(`^[^\\d<>≤≥]{0,26}?(>|≥|superior a|maior que|mais de) *=? *(${N})(?![\\d.,])`)); return M ? { min: certo(M[2]) } : {};
}
/** Valores de análises escritos numa linha com nome, número e unidade: [{name, unit, value, min, max}]. */
export function valoresDe(texto) {
  const out = new Map(); let urina = false;
  for (const crua of String(texto).normalize('NFC').split('\n')) {
    const l = semAcentos(crua.replace(/[µμ]/g, 'u').replace(/γ/g, 'gama')).replace(/^[\s*•·\-–>]+/, '');
    if (!/\d/.test(l)) { if (/\burina|\burinari|sumaria|uroanalise/.test(l)) urina = true; else if (/\b(?:sangue|soro|bioquimica|hematologia|hemograma|endocrinologia|imunologia|quimica clinica|perfil lipidico|serologia)\b/.test(l)) urina = false; }
    if (urina || /\burina|\burinari/.test(l)) continue;
    const a = ANALISES.find((x) => x[1].test(l)); if (!a) continue;
    const resto = l.replace(a[1], '').replace(PELO_MEIO, ''), v = resto.match(VALOR); if (!v) continue;
    const unit = a[2][v[2]], value = certo(v[1]); if (!unit || value == null || value < a[3] || value > a[4]) continue;
    const { min = null, max = null } = referencia(resto.slice(v[0].length));
    if (out.has(a[0])) { if (out.get(a[0]).value !== value) out.get(a[0]).duvida = true; continue; }
    out.set(a[0], { name: a[0], unit, value, min, max });
  }
  return [...out.values()].filter((x) => !x.duvida); // dois números diferentes para a mesma análise: não se adivinha qual é
}

const existe = (a, m, d) => { const x = new Date(a, m - 1, d); return x.getMonth() === m - 1 && x.getDate() === d && a > 1950 && x <= new Date(); };
/** Data da colheita ou do exame, só quando vem com esse nome escrito. */
export function dataDe(texto) {
  const m = semAcentos(texto).match(/\b(?:data (?:da |de |do )?(?:colheita|exame|estudo|realizacao)|colhido em|colheita(?: em| de)?|realizado em|efetuado em)\s*:?\s*(?:(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})|(\d{1,2})[-/.](\d{1,2})[-/.](\d{4}))/); if (!m) return '';
  const [a, me, d] = (m[1] ? [m[1], m[2], m[3]] : [m[6], m[5], m[4]]).map(Number); return existe(a, me, d) ? `${a}-${String(me).padStart(2, '0')}-${String(d).padStart(2, '0')}` : '';
}

const POR_EXTENSO = { um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10, doze: 12, dezoito: 18, 'vinte e quatro': 24 };
const QT = `(\\d{1,3}|${Object.keys(POR_EXTENSO).join('|')})(?: *(?:a|-|–|ou) *(?:\\d{1,3}|${Object.keys(POR_EXTENSO).join('|')}))? *(dias?|semanas?|mes(?:es)?|anos?)\\b`;
const CONTROLO = '(?:control[eo]|controlar|repetir|repeticao|repetido|repetida|repita|reavali[a-z]+|vigilancia|vigiar|seguimento|follow-?up|revisao|nov[ao]s? (?:exame|analises|ecografia|ressonancia|tac|radiografia|avaliacao|consulta|colonoscopia|endoscopia|estudo))';
const FRENTE = new RegExp(`\\b${CONTROLO}\\b[^.;]{0,90}?\\b(em|dentro de|daqui a|no prazo de|a cada|apos|passados|aos|de)\\s+(?:cerca de )?${QT}`), TRAS = new RegExp(`\\b(em|dentro de|daqui a|no prazo de|apos|passados)\\s+(?:cerca de )?${QT}[^.;]{0,50}?\\b${CONTROLO}\\b`), SEMPRE = new RegExp(`\\b${CONTROLO}\\b[^.;]{0,50}?\\b(anual|anualmente|semestral|semestralmente|trimestral)\\b`);
const PEDE = /\b(?:suger|recomend|aconselh|deve|devera|propo|convem|indicad|necessit|a repetir|repetir|repita)/;
/** Prazo de um controlo pedido no relatório: {n, u: 'd'|'m', frase} ou null. */
export function controloDe(texto) {
  const t = String(texto).normalize('NFC').replace(/[^\S\n]+/g, ' ').replace(/ ?\n[ \n]*/g, '\n').trim();
  for (const f of t.split(/(?<=[.;])\s+/)) {
    const s = semAcentos(f).replace(/\n/g, ' '), a = s.match(FRENTE) || s.match(TRAS), z = a ? null : s.match(SEMPRE), m = a || z; if (!m) continue;
    // «controlo após 6 meses da cirurgia» conta o que já passou: só vale se a frase estiver mesmo a pedir.
    if (a && /^(?:apos|passados|aos|de)$/.test(a[1]) && !PEDE.test(s)) continue;
    if (/\b(?:nao|sem|dispensa)\b[^,]{0,45}$/.test(s.slice(0, m.index)) || /\b(?:cirurgia|operacao|operad[oa])\b/.test(s.slice(m.index + m[0].length, m.index + m[0].length + 25))) continue;
    let n, u; if (z) { n = z[1].startsWith('anual') ? 12 : z[1].startsWith('semes') ? 6 : 3; u = 'm'; } else { n = POR_EXTENSO[a[2]] || Number(a[2]); u = a[3][0] === 'd' || a[3][0] === 's' ? 'd' : 'm'; if (a[3][0] === 's') n *= 7; if (a[3][0] === 'a') n *= 12; }
    if (!(n > 0) || (u === 'm' ? n > 120 : n > 400)) continue;
    // Mostra só a frase: começa na última linha que abre com maiúscula antes do pedido, e nunca muito antes dele.
    let ini = 0; if (f.length === s.length) { for (const l of f.slice(0, m.index + 1).matchAll(/\n(?=\p{Lu})/gu)) ini = l.index + 1; if (m.index - ini > 90) ini = f.slice(0, m.index - 50).search(/\s\S*$/) + 1; }
    const corte = ini > 0 && f[ini - 1] !== '\n'; return { n, u, frase: (corte ? '…' : '') + f.slice(ini, ini + 220).replace(/\n/g, ' ').trim() };
  }
  return null;
}
/** Dia em que o controlo faz falta, a contar da data do exame. 31 de agosto mais 6 meses é o último dia de fevereiro. */
export function prazo(data, { n, u }) {
  const [a, m, d] = data.split('-').map(Number), x = u === 'd' ? new Date(a, m - 1, d + n) : new Date(a, m - 1 + n, Math.min(d, new Date(a, m + n, 0).getDate()));
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
}
