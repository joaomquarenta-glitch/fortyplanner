// Saúde > Corpo · ler os relatórios no aparelho, sem IA: em que zona do corpo, em que vértebras, em que data, o que foi feito
// e o que o médico escreveu que se pode ou não fazer. Cada coisa traz a frase do relatório, para a pessoa a poder conferir.
import { semAcentos } from './tabela.js';
import { REGRAS, frases, negada } from './pilates-regras.js';
import { dataDoRelatorio } from './saude-ler.js';
import { zonaDe } from './corpo-dados.js';

export const VERSAO = 1, FORA = ['Receita', 'Vacina', 'Análises'];
// Depois do nome, o que se diz à pessoa e a zona quando a frase não a traz.
export const NOMES = {
  medula: ['Medula apertada'], estenose: ['Canal da coluna apertado'], hernia: ['Hérnia ou disco saliente'], listese: ['Vértebra deslizada'], ossos: ['Ossos frágeis ou fratura de uma vértebra', 'dorsal'], desgaste: ['Desgaste da coluna'], escoliose: ['Curva lateral da coluna', 'dorsal'],
  anca: ['Problema na anca', 'anca'], joelho: ['Problema no joelho', 'joelho'], ombro: ['Problema no ombro', 'ombro'], punho: ['Problema na mão ou no punho', 'mao'], pe: ['Problema no pé', 'pe'], coracao: ['Coração ou tensão', 'peito'], barriga: ['Hérnia na barriga', 'barriga'], raiz: ['Nervo apertado ou irritado'],
  figado: ['Gordura no fígado', 'barriga'], vesicula: ['Pedra na vesícula', 'barriga'], rim: ['Pedra no rim', 'barriga'], estomago: ['Problema no estômago ou no esófago', 'barriga'], pulmao: ['Pulmões', 'peito'], sinusite: ['Nariz ou seios da face', 'cabeca'], apneia: ['Apneia do sono', 'cabeca'], tiroide: ['Tiroide', 'cervical']
};
const COLUNA = ['medula', 'estenose', 'hernia', 'listese', 'desgaste', 'raiz'];
const ACHA = [...REGRAS.filter(([id]) => NOMES[id]), ['raiz', /radiculopat|(compress|conflito|contacto|molda|impress|compromisso)\w*.{0,30}(raiz|radicular|raizes)|conflito (disco-?)?radicular/], ['figado', /esteatose/], ['vesicula', /litiase vesicular|colelitiase|calculos? (na|da) vesicula/], ['rim', /litiase renal|nefrolitiase|calculos? (no|do) (rim|ureter)/], ['estomago', /gastrite|hernia do hiato|hernia hiatal|esofagite|refluxo gastro|ulcera (gastrica|duodenal|peptica)/], ['pulmao', /enfisema|bronquiectas|\bdpoc\b|nodulo pulmonar|asma\b/], ['sinusite', /sinusopat|sinusite|desvio do septo|polipose nasal/], ['apneia', /apneia (obstrutiva )?(do|de|durante o) sono|sindrome de apneia/], ['tiroide', /nodulos? (da |na |do lobo .{0,20})?tiroid|bocio|tiroidite/]];
// [id, o que se procura, nome simples, zona, montagem]
const OBRAS = [
  ['fusao', /artrodese|\bacdf\b|\b[atpxo]lif\b|(fusao|fixacao) (inter|verteb|lomb|cervic|poster|anter|cirurg|circunf|transpedic)|parafusos? (trans)?pedicular|(placa|barras?|hastes?)( metalic\w+| de titanio)? e parafusos|material de (osteossintese|fixacao|artrodese)|\bcages?\b|caixas? (inter|de peek|em peek)|espacador(es)? (inter|de peek)|cilindro (inter|de titanio)/, 'Fixação de vértebras', 'coluna'],
  ['disco', /(micro)?-?discectomi|hemilaminectomi|laminectomi|foraminotomi|laminoplast|corpectomi|descompressao (medular|radicular|do canal)|(protese|artroplastia) (de |do )?disc/, 'Operação à coluna', 'coluna'],
  ['protese', /(artroplastia|protese) (total |parcial |unicompartimental )?(da |do |de )?(anca|coxofem|joelho|ombro)/, 'Prótese', ''],
  ['artroscopia', /meniscectomi|sutura (do menisco|meniscal|da coifa|do supra)|ligamentoplastia|reconstrucao do ligamento|acromioplast|artroscopia (cirurgica|terapeutica|do|da|de)/, 'Operação por artroscopia', ''],
  ['osso', /osteossintese|encavilhamento|reducao (aberta|cruenta)|osteotomi/, 'Fratura ou osso fixado', ''],
  ['tunel', /(descompressao|libertacao|cirurgia|operad\w+).{0,25}(tunel|canal) (do )?carp/, 'Operação ao túnel cárpico', 'mao'],
  ['hernia', /hernioplast|herniorraf|hernioraf|cura (cirurgica )?de hernia|(operad\w+|cirurgia|correcao).{0,14}hernia (inguin|umbil|incision|epigast|da parede)/, 'Operação a uma hérnia da barriga', 'barriga'],
  ['abdomen', /colecistectomi|apendicectomi|colectomi|gastrectomi|bypass gastric|sleeve|cirurgia bariatrica|banda gastrica|nefrectomi|prostatectomi|fundoplicat|esplenectomi/, 'Operação à barriga', 'barriga'],
  ['coracao', /angioplast|\bstents?\b|bypass (aorto|coron)|pacemaker|cardiodesfibrilhador|ablacao|(protese|substituicao|plastia) (da )?valv/, 'Intervenção ao coração', 'peito'],
  ['cabeca', /septoplast|turbinoplast|turbinectomi|amigdalectomi|adenoidectomi|uvulopalato|facoemuls|cirurgia (da|a|de) catarata|craniotomi|timpanoplast|rinoplast/, 'Operação à cabeça ou à garganta', 'cabeca'],
  ['tiroide', /tiroidectomi/, 'Operação à tiroide', 'cervical'],
  ['geral', /(operad[oa]|submetid[oa] a (uma )?(cirurgia|intervencao|operacao)|(cirurgia|intervencao cirurgica|operacao) (a|ao|da|do|de) )/, 'Operação', '']
];
const FAMILIA = /\b(pai|mae|irmaos?|irmas?|avos?|avo|tios?|tias?|filh[oa]s?|familiar(es)?)\b/;
const PLANO = /\b(propo\w+|proposta|indicacao (para|cirurgic)|candidat\w+|aguarda|lista de espera|a realizar|programad\w+|agendad\w+|marcad\w+|pondera\w*|eventual|podera|se necessario|recusou|caso (nao|nec)|considerar|inscrit\w+)\b/;
const MESES = { jan: '01', fev: '02', mar: '03', abr: '04', mai: '05', jun: '06', jul: '07', ago: '08', set: '09', out: '10', nov: '11', dez: '12' };

// ---------- vértebras ----------
const ORD = ['C1', 'C2', 'C3', 'C4', 'C5', 'C6', 'C7', 'T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'T8', 'T9', 'T10', 'T11', 'T12', 'L1', 'L2', 'L3', 'L4', 'L5', 'S1'];
/** «C4-C5 e C5-C6», «C5-6», «C4 a C7», «D11/D12», «L5-S1» → ['C4-C5', 'C5-C6'…] */
export function niveisDe(frase) {
  const s = semAcentos(frase).toUpperCase(), out = new Set();
  for (const m of s.matchAll(/\b([CDTL]) ?(\d{1,2}) ?(?:-|–|\/| A | ATE | E )? ?([CDTLS])? ?(\d{1,2})\b(?! ?(?:MM|CM|KG|%|[,.]\d))/g)) {
    if (!m[3] && !/[-–/]/.test(m[0])) continue; const l = (x) => (x === 'D' ? 'T' : x), a = ORD.indexOf(l(m[1]) + +m[2]), b = ORD.indexOf(l(m[3] || m[1]) + +m[4]); if (a < 0 || b <= a || b - a > 6 || (/ E /.test(m[0]) && b - a > 1)) continue;
    for (let i = a; i < b; i++) out.add(ORD[i] + '-' + ORD[i + 1]);
  }
  return [...out].sort((a, b) => ORD.indexOf(a.split('-')[0]) - ORD.indexOf(b.split('-')[0]));
}
const daNivel = (n) => (/^C/.test(n) ? 'cervical' : /^L/.test(n) ? 'lombar' : 'dorsal');
const SOLTA = [[/\bc ?[1-7]\b|cervic/, 'cervical'], [/\bl ?[1-5]\b|\bs1\b|lomb|sagrad/, 'lombar'], [/\b[dt] ?(1[0-2]|[1-9])\b(?! ?(ponder|w\b))|dorsal|toracic/, 'dorsal']];
const colunaDe = (s) => { const n = niveisDe(s); if (n.length) return [...new Set(n.map(daNivel))]; const z = SOLTA.filter(([r]) => r.test(s)).map(([, k]) => k); return z; };
const ladoDe = (s) => { const e = /esquerd|\besq\b/.test(s), d = /direit|\bdto\b|\bdta\b/.test(s), b = /bilatera|ambos os|ambas as/.test(s); return b || (e && d) ? 'b' : e ? 'e' : d ? 'd' : ''; };
const PAR = ['ombro', 'cotovelo', 'mao', 'anca', 'joelho', 'pe'];
/** As zonas de uma frase. Num par sem lado escrito fica «joelho», e a app pergunta qual. */
function lados(z, s, antes) { if (!PAR.includes(z)) return [z]; const l = ladoDe(s) || antes[z] || ''; return l === 'b' ? [z + '-d', z + '-e'] : l ? [z + '-' + l] : [z]; }
const DIAS = { d: /\b(\d{1,2})[-/.](\d{1,2})[-/.]((?:19|20)\d{2})\b/, i: /\b((?:19|20)\d{2})-(\d{2})-(\d{2})\b/, x: /\b(\d{1,2}) de ([a-z]{3})[a-z]* de ((?:19|20)\d{2})\b/, m: /\b(jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)[a-z]*\.?(?: de |[ /])((?:19|20)\d{2})\b/, n: /\b(\d{1,2})\/((?:19|20)\d{2})\b/, a: /\b(?:em|de|ano|no ano de|\() ?((?:19|20)\d{2})\b/ }, p2 = (n) => String(n).padStart(2, '0');
/** Quando aconteceu, se a frase o disser: '2019-03-14', '2019-03' ou '2019'. */
export function quandoFoi(s, hoje = '9999') {
  let m, r = ''; if ((m = s.match(DIAS.i))) r = m[0]; else if ((m = s.match(DIAS.d))) r = `${m[3]}-${p2(m[2])}-${p2(m[1])}`; else if ((m = s.match(DIAS.x)) && MESES[m[2]]) r = `${m[3]}-${MESES[m[2]]}-${p2(m[1])}`; else if ((m = s.match(DIAS.m))) r = `${m[2]}-${MESES[m[1]]}`; else if ((m = s.match(DIAS.n)) && +m[1] < 13) r = `${m[2]}-${p2(m[1])}`; else if ((m = s.match(DIAS.a))) r = m[1];
  return r && r <= hoje && !/-(00|1[3-9]|[2-9]\d)/.test(r.slice(4, 7)) ? r : '';
}
const CAIXA = /\bcages?\b|caixa|espacador|cilindro|\bacdf\b|\b[atpxo]lif\b|intersomatic/;
function montagem(s, zona) {
  const cx = CAIXA.test(s), pl = /placa/.test(s), pa = /pedicular|barras?\b|hastes?\b|poster/.test(s) && /parafus|barras?\b|hastes?\b/.test(s);
  if (pl && zona === 'cervical') return 'placa'; if (pa) return 'parafusos'; if (pl) return 'placa'; if (cx) return 'caixa'; return '';
}

// ---------- o que o médico escreveu que se pode ou não fazer ----------
const TEMA = /esforc|exercici|atividade fisica|actividade fisica|desport|carga|\bpesos?\b|\bkg\b|quilos|levantar|ginasi|caminha|marcha|natacao|hidrogin|piscina|bicicleta|pilates|fisioterapia|corrida|correr|saltar|impacto|flexao|torcao|rotacao|rodar|dobrar|conduzir|trabalho|repouso|colar cervical|postura|fumar|tabaco/;
const NAO = /\bnao (deve\w*|pode\w*|se (recomenda|aconselha)|e aconselh|realizar|fazer|pegar|carregar|transportar|exceder|ultrapassar|levantar|efetuar|efectuar|praticar|conduzir)|\b(contra-?indicad\w*|proibid\w*|interdit\w*|deve\w* evitar|evitar|evite|abster|abstencao|sem (esforcos|cargas|exercicio|atividade fisica)|restricao|incapaz|impedid\w*)\b/;
const CUIDA = /\b(com (moderacao|cuidado|precaucao|limit\w*|acompanhamento|supervisao)|moderad\w*|progressiv\w*|gradual\w*|sob orientacao|limitar|limite|maximo|ate \d+ ?(kg|quilos)|cuidados? (postura|com))\b/;
const SIM = /\b(pode\w* (fazer|praticar|retomar|iniciar|realizar|caminhar|conduzir|voltar)|retoma\w*|recomenda-?se|aconselha-?se|recomendad\w*|aconselhad\w*|deve\w* (fazer|praticar|caminhar|manter|iniciar|realizar)|autorizad\w*|sem restricoes|incentiva\w*|beneficia\w* de|manter)\b/;
/** 'nao' | 'cuidado' | 'sim' | '' */
export function conselhoDe(s) {
  if (!TEMA.test(s) || /\b(refere|queixa|dor (com|ao|a)|agrava|nega|desencadead|limitacao funcional|perda de peso|peso:|peso \d|prova de esforco|ecg|(em|sobre|das?|nas) (carga|zonas? de carga)|colheita)\b/.test(s)) return '';
  if (NAO.test(s)) return 'nao'; if (SIM.test(s) && CUIDA.test(s)) return 'cuidado'; if (CUIDA.test(s) && /\b(kg|quilos|esforc|exercici|atividade|carga|caminha|marcha|natacao)/.test(s)) return 'cuidado'; return SIM.test(s) ? 'sim' : '';
}

const corta = (f, i = 0) => (f.length > 260 ? (i > 120 ? '…' : '') + f.slice(Math.max(0, i - 120), i + 140).trim() + '…' : f);
/** Lê um relatório: { data, dataCerta, obras: [{id, nome, zonas, niveis, montagem, quando, frase}], achados: [{id, zonas, niveis, frase}], disse: [{tipo, frase}] } */
export function leRelatorio(texto, doc = {}, hoje = '9999') {
  const titulo = semAcentos([doc.title, doc.titulo].filter(Boolean).join(' ')), operat = doc.kind === 'Operação', { data, certa } = dataDoRelatorio(texto), dia = (certa && data) || doc.date || data || '';
  const obras = new Map(), achados = new Map(), disse = new Map(); let ctx = colunaDe(titulo)[0] || '', ctxP = zonaDe(titulo); const lado = {}, poeLado = (z, s) => { const l = ladoDe(s), b = z.replace(/-[de]$/, ''); if (l && PAR.includes(b)) lado[b] = l; }; poeLado(ctxP, titulo);
  const poe = (mapa, k, v) => { const a = mapa.get(k); if (!a) return mapa.set(k, v); a.niveis = [...new Set([...a.niveis, ...v.niveis])]; a.zonas = a.zonas.some((z) => /-[de]$/.test(z)) ? a.zonas : v.zonas; a.montagem = [a.montagem, v.montagem].includes('placa') && a.zonas[0] === 'cervical' ? 'placa' : a.montagem || v.montagem; a.quando ||= v.quando; a.caixa ||= v.caixa; };
  // «máx.» não acaba a frase; e o que é do pai ou da mãe não é da pessoa.
  for (const f of frases(String(texto).replace(/\b(m[aá]x|m[ií]n)\. ?(?=\d)/gi, (x) => (/^m[aá]/i.test(x) ? 'máximo ' : 'mínimo ')))) {
    const s = semAcentos(f), col = colunaDe(s), nv = niveisDe(s); if (col.length === 1) ctx = col[0]; const zp = zonaDe(s.replace(/dorsal|toracic\w*|cardi\w*/g, '')); if (zp) { ctxP = zp; poeLado(zp, s); } if (FAMILIA.test(s)) continue;
    const onde = (base) => { if (base === 'coluna') return col.length ? col : ctx ? [ctx] : []; return [base || zp || ctxP].filter(Boolean).flatMap((z) => lados(z.replace(/-[de]$/, ''), s, lado)); };
    let feita = false;
    for (const [id, re, nome, base] of OBRAS) {
      const m = s.match(re); if (!m || negada(s, m) || PLANO.test(s) || /^.{0,24}\bnao (foi |e |ha )?(refer|realiz|efe?c?tuad|menciona)/.test(s.slice(m.index + m[0].length))) continue; if (id === 'geral' && (feita || /\b(ferida|risco|bloco|data|equipa|servico|consulta|tipo) (da |de |do )?(operat|cirurg|intervenc|operac)/.test(s))) continue;
      let zs = onde(base); if (id === 'geral') { zs = col.length ? col : zp ? lados(zp.replace(/-[de]$/, ''), s, lado) : []; if (!zs.length) continue; } if (!zs.length) continue; feita = true;
      const colu = base === 'coluna' || (id === 'geral' && ['cervical', 'dorsal', 'lombar'].includes(zs[0]));
      for (const z of colu ? zs : [zs]) { const zonas = colu ? [z] : z, q = quandoFoi(s, hoje) || (operat ? dia : ''); poe(obras, (colu ? 'coluna' : id) + zonas.join() + (q || ''), { id, nome, zonas, niveis: colu ? nv.filter((n) => daNivel(n) === zonas[0]) : [], montagem: colu ? montagem(s, zonas[0]) : '', caixa: colu && CAIXA.test(s), quando: q, frase: corta(f, m.index) }); }
    }
    for (const [id, re] of ACHA) {
      const m = s.match(re); if (!m || negada(s, m)) continue; if (feita && id !== 'medula') { if (id === 'hernia' && obras.size) [...obras.values()].at(-1).problema ||= 'Hérnia discal'; continue; }
      const zs = COLUNA.includes(id) ? onde('coluna') : onde(NOMES[id][1]); if (!zs.length) continue;
      for (const z of COLUNA.includes(id) ? zs : [zs]) { const zonas = Array.isArray(z) ? z : [z]; poe(achados, id + zonas.join(), { id, zonas, niveis: COLUNA.includes(id) ? nv.filter((n) => daNivel(n) === zonas[0]) : [], frase: corta(f, m.index) }); }
    }
    const c = conselhoDe(s); if (c && !disse.has(s) && disse.size < 12) disse.set(s, { tipo: c, frase: corta(f) });
  }
  // Uma frase com data e outra sem data sobre a mesma zona são a mesma operação.
  const os = [...obras.values()].reduce((l, o) => { const a = l.find((x) => x.zonas.join() === o.zonas.join() && (x.id === o.id || (daColuna(x) && daColuna(o))) && (!x.quando || !o.quando || x.quando.startsWith(o.quando) || o.quando.startsWith(x.quando))); if (a) junta(a, o); else l.push(o); return l; }, []);
  return { data: dia, dataFicha: doc.date && dia !== doc.date ? doc.date : '', obras: os, achados: [...achados.values()], disse: [...disse.values()] };
}
const daColuna = (o) => ['cervical', 'dorsal', 'lombar'].includes(o.zonas[0]) && ['fusao', 'disco', 'geral'].includes(o.id);
function junta(a, o) { a.niveis = [...new Set([...a.niveis, ...o.niveis])]; if ((o.quando || '').length > (a.quando || '').length) a.quando = o.quando; if (o.montagem === 'placa' || !a.montagem) a.montagem = o.montagem || a.montagem; if (o.id === 'fusao' && a.id !== 'fusao') { a.id = o.id; a.nome = o.nome; } a.problema ||= o.problema; a.caixa ||= o.caixa; }

// ---------- juntar tudo ----------
/** leituras: [{doc:{id,title,kind}, r}]. acertos: { lado: {joelho: 'joelho-d'}, fora: [chave] }. Do mais recente para o mais antigo. */
export function juntaTudo(leituras, acertos = {}) {
  const lado = (z) => acertos.lado?.[z] || z, fora = new Set(acertos.fora || []), ls = [...leituras].sort((a, b) => (b.r.data || '').localeCompare(a.r.data || '')), obras = [], achados = [], disse = [];
  // O relatório da operação é o que mais sabe dela: entra primeiro.
  for (const { doc, r } of [...ls].sort((a, b) => (b.doc.kind === 'Operação') - (a.doc.kind === 'Operação'))) for (const o0 of r.obras) {
    const o = { ...o0, zonas: o0.zonas.map(lado), niveis: [...o0.niveis] }, de = { doc: doc.id, titulo: doc.title || doc.kind, data: r.data, frase: o.frase };
    const a = obras.find((x) => x.zonas.join() === o.zonas.join() && (x.id === o.id || x.id === 'geral' || o.id === 'geral' || (daColuna(x) && daColuna(o))) && (!x.quando || !o.quando || x.quando.startsWith(o.quando) || o.quando.startsWith(x.quando)) && (!x.niveis.length || !o.niveis.length || !daColuna(o) || x.niveis.some((n) => o.niveis.includes(n))));
    if (a) { const n = a.niveis; junta(a, o); if (n.length) a.niveis = n; a.de.push(de); } else obras.push({ ...o, k: `o:${o.id}:${o.zonas.join()}:${o.quando || ''}`, de: [de] });
  }
  for (const { doc, r } of ls) {
    for (const x of r.achados) { const zonas = x.zonas.map(lado), k = `a:${x.id}:${zonas.join()}`, de = { doc: doc.id, titulo: doc.title || doc.kind, data: r.data, frase: x.frase, niveis: x.niveis }, a = achados.find((y) => y.k === k); if (a) { a.de.push(de); a.niveis = [...new Set([...a.niveis, ...x.niveis])]; } else achados.push({ ...x, zonas, k, nome: NOMES[x.id][0], de: [de] }); }
    for (const x of r.disse) { const k = 'd:' + semAcentos(x.frase).slice(0, 120); if (!disse.some((y) => y.k === k)) disse.push({ ...x, k, doc: doc.id, titulo: doc.title || doc.kind, data: r.data }); }
  }
  const vivo = (x) => !fora.has(x.k), os = obras.filter(vivo);
  // Um achado cujo exame mais novo é anterior à operação dessa zona conta como história, e não como o que existe hoje.
  // Na coluna, só se a operação foi nos mesmos níveis: o que estava ao lado e não foi operado continua a contar.
  const tipoDoc = new Map(leituras.map((l) => [l.doc.id, l.doc.kind]));
  const passou = (a, d) => os.some((o) => o.zonas.some((z) => a.zonas.includes(z)) && (!d.niveis.length || !o.niveis.length || d.niveis.every((n) => o.niveis.includes(n))) && (tipoDoc.get(d.doc) === 'Operação' ? o.de.some((x) => x.doc === d.doc) : !!o.quando && !!d.data && d.data.slice(0, o.quando.length) < o.quando));
  const as = achados.filter(vivo).map((a) => ({ ...a, antes: a.id !== 'ossos' && a.de.every((d) => passou(a, d)) }));
  return { obras: os.sort((a, b) => (b.quando || b.de[0].data || '').localeCompare(a.quando || a.de[0].data || '')), achados: as, disse: disse.filter(vivo), semLado: [...new Set([...os, ...as].flatMap((x) => x.zonas).filter((z) => PAR.includes(z)))], fora: fora.size };
}
