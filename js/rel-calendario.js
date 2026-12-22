// Calendário litúrgico calculado no aparelho, com as regras usadas em Portugal:
// Epifania no domingo de 2 a 8 de janeiro, Ascensão ao domingo, Corpo de Deus à quinta-feira,
// e a Imaculada Conceição sempre a 8 de dezembro, por ser a Padroeira.
import { SANTOS } from './rel-santos.js';

const DIA = 86400000;
const utc = (y, m, d) => new Date(Date.UTC(y, m - 1, d));
const mais = (d, n) => new Date(+d + n * DIA);
const dif = (a, b) => Math.round((a - b) / DIA);
export const iso = (d) => d.toISOString().slice(0, 10);
const md = (d) => iso(d).slice(5);
export const deIso = (s) => utc(+s.slice(0, 4), +s.slice(5, 7), +s.slice(8, 10));

export function pascoa(y) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = b >> 2, e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30, i = c >> 2, k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  return utc(y, Math.floor((h + l - 7 * m + 114) / 31), ((h + l - 7 * m + 114) % 31) + 1);
}
const cacheAno = {};
// Datas que mudam de ano para ano (ano civil).
export function moveis(y) {
  if (cacheAno[y]) return cacheAno[y];
  const P = pascoa(y), natal = utc(y, 12, 25);
  const adv1 = mais(natal, -((natal.getUTCDay() || 7) + 21));
  let epif = utc(y, 1, 2); while (epif.getUTCDay()) epif = mais(epif, 1);
  const batismo = epif.getUTCDate() >= 7 ? mais(epif, 1) : mais(epif, 7);
  const familia = natal.getUTCDay() === 0 ? utc(y, 12, 30) : mais(natal, 7 - natal.getUTCDay());
  const q = (n) => mais(P, n);
  // São José e a Anunciação mudam de dia quando calham num domingo da Quaresma, na Semana Santa ou na oitava da Páscoa.
  let jose = utc(y, 3, 19), anun = utc(y, 3, 25);
  if (jose >= q(-7) && jose <= P) jose = q(-8); else if (jose.getUTCDay() === 0 && jose < P) jose = mais(jose, 1);
  if (anun >= q(-7) && anun <= q(7)) anun = q(8); else if (anun.getUTCDay() === 0 && anun < P) anun = mais(anun, 1);
  let joao = utc(y, 6, 24); if (iso(joao) === iso(q(68))) joao = utc(y, 6, 23);
  return (cacheAno[y] = { pascoa: P, cinzas: q(-46), ramos: q(-7), quinta: q(-3), sexta: q(-2), sabado: q(-1), ascensao: q(42), pentecostes: q(49), trindade: q(56), corpo: q(60), coracao: q(68), imaculado: q(69), maeIgreja: q(50), adv1, natal, epif, batismo, familia, jose, anun, joao, reis: mais(adv1, -7) });
}
const ROM = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI', 'XVII', 'XVIII', 'XIX', 'XX', 'XXI', 'XXII', 'XXIII', 'XXIV', 'XXV', 'XXVI', 'XXVII', 'XXVIII', 'XXIX', 'XXX', 'XXXI', 'XXXII', 'XXXIII', 'XXXIV'];
const SEM = ['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado'];
const EN = ['0Sun', '1Mon', '2Tue', '3Wed', '4Thu', '5Fri', '6Sat'];
const p2 = (n) => String(n).padStart(2, '0');
const TEMPOS = { advento: 'Advento', natal: 'Natal', comum: 'Tempo Comum', quaresma: 'Quaresma', santa: 'Semana Santa', triduo: 'Tríduo Pascal', pascoa: 'Páscoa' };
export const COR_NOME = { B: 'Branco', V: 'Vermelho', G: 'Verde', R: 'Roxo', P: 'Rosa' };

// Dia do tempo litúrgico, sem santos. prec = precedência (1 é o mais importante).
function base(d) {
  const y = d.getUTCFullYear(), M = moveis(y), w = d.getUTCDay(), m = md(d), eq = (x) => iso(x) === iso(d);
  const r = (o) => ({ cor: 'G', prec: 13, grau: '', ...o });
  if (d >= M.adv1 && m < '12-25') {
    const s = Math.floor(dif(d, M.adv1) / 7) + 1;
    if (w === 0) return r({ tempo: 'advento', sem: s, nome: `Domingo ${ROM[s]} do Advento`, cor: s === 3 ? 'P' : 'R', prec: 2, k: `AW0${s}-0Sun` });
    const fim = m >= '12-17';
    return r({ tempo: 'advento', sem: s, nome: fim ? `${d.getUTCDate()} de dezembro, féria do Advento` : `${SEM[w]} da semana ${ROM[s]} do Advento`, cor: 'R', prec: fim ? 9 : 13, k: fim ? `AW05-Dec${d.getUTCDate()}` : `AW0${s}-${EN[w]}` });
  }
  if (m >= '12-25' || d <= M.batismo) {
    const t = { tempo: 'natal', cor: 'B' };
    if (m === '12-25') return r({ ...t, nome: 'Natal do Senhor', grau: 'S', prec: 2, k: 'Nativity of the Lord 4' });
    if (m > '12-25') {
      if (eq(M.familia)) return r({ ...t, nome: 'Sagrada Família de Jesus, Maria e José', grau: 'FS', prec: 5, k: 'CW01-HolyFamily' });
      return r({ ...t, nome: `Dia ${dif(d, M.natal) + 1} da Oitava do Natal`, prec: 9, k: `CW01-Dec${d.getUTCDate()}` });
    }
    if (m === '01-01') return r({ ...t, nome: 'Santa Maria, Mãe de Deus', grau: 'S', prec: 3, k: 'Blessed Virgin Mary, the Mother of God' });
    if (eq(M.epif)) return r({ ...t, nome: 'Epifania do Senhor', grau: 'S', prec: 2, k: 'CW03-Epiphany' });
    if (eq(M.batismo)) return r({ ...t, nome: 'Batismo do Senhor', grau: 'FS', prec: 5, k: 'CW04-Baptism' });
    if (d < M.epif) return r({ ...t, nome: `Féria do Tempo do Natal`, k: `CW02-Jan${d.getUTCDate()}` });
    return r({ ...t, nome: `${SEM[w]} depois da Epifania`, k: `CW03-Day${dif(d, M.epif)}` });
  }
  if (d >= M.cinzas && d < M.pascoa) {
    if (eq(M.cinzas)) return r({ tempo: 'quaresma', nome: 'Quarta-feira de Cinzas', cor: 'R', prec: 2, k: 'LW00-3Wed' });
    if (eq(M.ramos)) return r({ tempo: 'santa', nome: 'Domingo de Ramos na Paixão do Senhor', cor: 'V', prec: 2, k: 'LW06-0Sun' });
    if (eq(M.quinta)) return r({ tempo: 'triduo', nome: 'Quinta-feira Santa, Ceia do Senhor', cor: 'B', prec: 1, k: 'LW06-4Thu' });
    if (eq(M.sexta)) return r({ tempo: 'triduo', nome: 'Sexta-feira Santa, Paixão do Senhor', cor: 'V', prec: 1, k: 'LW06-5Fri' });
    if (eq(M.sabado)) return r({ tempo: 'triduo', nome: 'Sábado Santo, Vigília Pascal', cor: 'B', prec: 1, k: 'LW06-6Sat' });
    if (d > M.ramos) return r({ tempo: 'santa', nome: `${SEM[w]} da Semana Santa`, cor: 'R', prec: 2, k: `LW06-${EN[w]}` });
    const s = Math.floor(dif(d, mais(M.cinzas, 4)) / 7) + 1;
    if (w === 0) return r({ tempo: 'quaresma', sem: s, nome: `Domingo ${ROM[s]} da Quaresma`, cor: s === 4 ? 'P' : 'R', prec: 2, k: `LW0${s}-0Sun` });
    return r({ tempo: 'quaresma', sem: Math.max(s, 0), nome: s < 1 ? `${SEM[w]} depois das Cinzas` : `${SEM[w]} da semana ${ROM[s]} da Quaresma`, cor: 'R', prec: 9, k: `LW0${Math.max(s, 0)}-${EN[w]}` });
  }
  if (d >= M.pascoa && d <= M.pentecostes) {
    const n = dif(d, M.pascoa), s = Math.floor(n / 7) + 1, t = { tempo: 'pascoa', cor: 'B', sem: s };
    if (n === 0) return r({ ...t, nome: 'Domingo de Páscoa da Ressurreição do Senhor', grau: 'S', prec: 1, k: 'EW01-0Sun' });
    if (n < 7) return r({ ...t, nome: `${SEM[w]} na Oitava da Páscoa`, grau: 'S', prec: 2, k: `EW01-${EN[w]}` });
    if (n === 7) return r({ ...t, nome: 'Domingo II da Páscoa, da Divina Misericórdia', prec: 2, k: 'EW02-0Sun' });
    if (eq(M.ascensao)) return r({ ...t, nome: 'Ascensão do Senhor', grau: 'S', prec: 2, k: 'EW07-Ascension' });
    if (eq(M.pentecostes)) return r({ ...t, nome: 'Domingo de Pentecostes', grau: 'S', cor: 'V', prec: 2, k: 'EW08-Pentecost' });
    if (w === 0) return r({ ...t, nome: `Domingo ${ROM[s]} da Páscoa`, prec: 2, k: `EW0${s}-0Sun` });
    return r({ ...t, nome: `${SEM[w]} da semana ${ROM[s]} da Páscoa`, k: `EW0${s}-${EN[w]}` });
  }
  // Tempo Comum: antes da Quaresma conta-se desde o Batismo; depois do Pentecostes conta-se para trás desde Cristo Rei.
  const domingo = mais(d, -w);
  const s = d < M.cinzas ? Math.floor(dif(domingo, mais(M.batismo, -M.batismo.getUTCDay())) / 7) + 1 : 34 - Math.round(dif(M.reis, domingo) / 7);
  const t = { tempo: 'comum', sem: s };
  if (eq(M.trindade)) return r({ ...t, nome: 'Santíssima Trindade', grau: 'S', cor: 'B', prec: 3, k: 'OW00-Trinity' });
  if (eq(M.corpo)) return r({ ...t, nome: 'Santíssimo Corpo e Sangue de Cristo', grau: 'S', cor: 'B', prec: 3, k: 'OW00-CorpusChristi' });
  if (eq(M.coracao)) return r({ ...t, nome: 'Sagrado Coração de Jesus', grau: 'S', cor: 'B', prec: 3, k: 'OW00-SacredHeart' });
  if (eq(M.reis)) return r({ ...t, nome: 'Nosso Senhor Jesus Cristo, Rei do Universo', grau: 'S', cor: 'B', prec: 3, k: 'OW34-0Sun' });
  if (w === 0) return r({ ...t, nome: `Domingo ${ROM[s]} do Tempo Comum`, prec: 6, k: `OW${p2(s)}-0Sun` });
  return r({ ...t, nome: `${SEM[w]} da semana ${ROM[s]} do Tempo Comum`, k: `OW${p2(s)}-${EN[w]}` });
}

const PREC = { S: 3, FS: 5, F: 7, M: 10, m: 12 };
const GRAUS = { S: 'Solenidade', FS: 'Festa', F: 'Festa', M: 'Memória', m: 'Memória facultativa', c: 'Comemoração' };
const porDia = {};
for (const s of SANTOS) (porDia[s[0]] = porDia[s[0]] || []).push({ nome: s[1], titulo: s[2], grau: s[3], cor: s[4], bio: s[5], k: s[6] || '' });

const cache = new Map();
// Dia litúrgico completo: o que se celebra, os santos do dia, a cor, o ciclo e as chaves das leituras.
export function diaLiturgico(data) {
  const chave = typeof data === 'string' ? data : `${data.getFullYear()}-${p2(data.getMonth() + 1)}-${p2(data.getDate())}`;
  if (cache.has(chave)) return cache.get(chave);
  const d = deIso(chave), y = d.getUTCFullYear(), M = moveis(y), b = base(d), m = md(d);
  const eq = (x) => iso(x) === chave;
  let lista = (porDia[m] || []).slice();
  const muda = [['São José', '03-19', M.jose], ['Anunciação do Senhor', '03-25', M.anun], ['Nascimento de São João Batista', '06-24', M.joao]];
  for (const [nome, fixo, vai] of muda) {
    if (m === fixo && !eq(vai)) lista = lista.filter((s) => s.nome !== nome);
    if (m !== fixo && eq(vai)) lista = lista.concat(porDia[fixo].filter((s) => s.nome === nome));
  }
  if (eq(M.maeIgreja)) lista.unshift({ nome: 'Virgem Santa Maria, Mãe da Igreja', titulo: '', grau: 'M', cor: 'B', bio: 'No dia a seguir ao Pentecostes, a Igreja lembra que Maria estava com os apóstolos quando o Espírito Santo desceu.', k: 'OW00-MaryMotherofChurch', movel: true });
  if (eq(M.imaculado)) lista.unshift({ nome: 'Imaculado Coração da Virgem Santa Maria', titulo: '', grau: 'M', cor: 'B', bio: 'No dia a seguir ao Sagrado Coração de Jesus. Em Fátima, Nossa Senhora pediu devoção ao seu Imaculado Coração.', k: 'OW00-ImmaculateHeart', movel: true });
  // Na Quaresma, de 17 a 24 de dezembro e na oitava do Natal, as memórias são só comemorações.
  lista = lista.map((s) => ({ ...s, prec: s.nome.startsWith('Imaculada Conceição') ? 1.5 : s.nome.startsWith('Comemoração de Todos') ? 3 : PREC[s.grau] }))
    .map((s) => (s.prec >= 10 && b.prec <= 9 ? { ...s, grau: 'c', prec: 14 } : s)).sort((a, z) => a.prec - z.prec);
  const top = lista[0];
  const ganha = top && top.prec < b.prec && top.prec <= 10;
  const visiveis = lista.filter((s) => s.prec < 10 ? ganha && s === top : b.prec > 6 && !(ganha && top.prec < 10 && s !== top));
  const lit = d >= M.adv1 ? y + 1 : y;
  const o = {
    data: chave, tempo: b.tempo, tempoNome: TEMPOS[b.tempo], semana: b.sem || 0, ferial: b.nome,
    nome: ganha ? top.nome : b.nome, titulo: ganha ? top.titulo : '', grau: GRAUS[ganha ? top.grau : b.grau] || (d.getUTCDay() === 0 ? 'Domingo' : 'Féria'),
    cor: ganha && !(top.prec === 10 && !'BV'.includes(top.cor)) ? top.cor : b.cor, santos: visiveis,
    domingo: d.getUTCDay() === 0, ciclo: 'CAB'[lit % 3], ano: lit % 2 ? 'I' : 'II', chaveBase: b.k, chaveSanto: ganha ? top.k : '', soSanto: ganha && top.prec < 10
  };
  if (cache.size > 800) cache.clear();
  cache.set(chave, o);
  return o;
}

// Referências das leituras do dia, a partir de data/leituras.json.
export function leiturasDe(o, L) {
  const junta = (k) => (k ? Object.assign({}, L[k], L[`${k} ${o.ano === 'I' ? 1 : 2}`], L[`${k} ${o.ciclo}`]) : {});
  const r = o.soSanto && o.chaveSanto ? junta(o.chaveSanto) : { ...junta(o.chaveBase), ...junta(o.chaveSanto) };
  // O 3 é a segunda leitura: não se herda da féria quando a festa não a tem.
  return { l1: r[1] || '', salmo: r[2] || '', l2: r[3] || '', ev: r[6] || '', ramos: r[0] || '', vigilia: r.v || null };
}

const cap = (n, um, mu) => `${n} ${n === 1 ? um : mu}`;
// Próximas datas grandes, por ordem, a partir de um dia.
export function proximas(chave, n = 6) {
  const d = deIso(chave), out = [];
  for (const y of [d.getUTCFullYear(), d.getUTCFullYear() + 1]) {
    const M = moveis(y);
    out.push([utc(y, 1, 1), 'Santa Maria, Mãe de Deus'], [M.epif, 'Epifania do Senhor'], [M.cinzas, 'Quarta-feira de Cinzas'], [M.jose, 'São José'], [M.ramos, 'Domingo de Ramos'], [M.sexta, 'Sexta-feira Santa'], [M.pascoa, 'Páscoa'], [utc(y, 5, 13), 'Nossa Senhora de Fátima'], [M.ascensao, 'Ascensão do Senhor'], [M.pentecostes, 'Pentecostes'], [M.corpo, 'Corpo de Deus'], [utc(y, 6, 13), 'Santo António de Lisboa'], [utc(y, 8, 15), 'Assunção de Nossa Senhora'], [utc(y, 11, 1), 'Todos os Santos'], [utc(y, 11, 2), 'Fiéis Defuntos'], [M.adv1, 'Primeiro domingo do Advento'], [utc(y, 12, 8), 'Imaculada Conceição'], [M.natal, 'Natal do Senhor']);
  }
  return out.filter(([x]) => x > d).sort((a, z) => a[0] - z[0]).slice(0, n).map(([x, nome]) => ({ data: iso(x), nome, falta: cap(dif(x, d), 'dia', 'dias') }));
}
