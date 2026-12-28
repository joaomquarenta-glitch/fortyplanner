// Pilates Clínico · contas e regras, sem ecrã. Não é um diagnóstico: são limites prudentes, tirados das fontes em
// pilates-dados.js, para o treinador nunca propor mais do que deve. Os dados da pessoa vêm sempre de fora.
import { semAcentos } from './tabela.js';
import { EX, CUIDADOS } from './pilates-dados.js';
import { MOV } from './pilates-mov.js';
import { soma } from './gold-regras.js';

const T = (k) => Date.parse(k + 'T12:00:00');
export const entre = (a, b) => Math.round((T(b) - T(a)) / 864e5);
export const diaSem = (k) => (new Date(T(k)).getDay() + 6) % 7; // 0 é segunda
const media = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

// ---------- ler um exame ----------
// Cada regra procura uma palavra numa frase do relatório. Se a frase a negar («sem sinais de»), não conta.
export const CERV = /cervic|\bc ?[1-7]\b|\bc[1-7] ?[-/a]? ?[cd]?\d/, LOMB = /lomb|sagrad|\bl ?[1-5]\b|\bl[1-5] ?[-/a]? ?[ls]\d|\bs1\b/;
export const REGRAS = [
  ['fusao', /artrodese|fus(ao|oes) (inter|verteb|lomb|cervic|poster|anter|cirurg|ossea|circunf)|\b[atp]lif\b|\bacdf\b|parafusos? (trans)?pedicular|(placa|barras?|hastes?)( metalic\w+)? e parafusos|material de (osteossintese|fixacao|artrodese)|instrumentacao|espacador(es)? (inter)|\bcages?\b|cirurgia de fixacao/],
  ['medula', /mielopat|compress(ao|iva) (da )?medul|sofrimento medular|(hipersinal|alteracao de sinal|lesao) (da medula|medular|intramedular)|mielomalacia/],
  ['operada', /laminectomi|hemilaminectomi|discectomi|microdiscectomi|foraminotomi|laminoplast/],
  ['estenose', /estenose (do |de )?(canal|foram|central|recess|degener|lomb|cervic|raquid)|canal (raquidiano |vertebral |lombar |cervical )?(estreito|estenos|apertado)|(reducao|diminuicao) (do calibre )?do canal/],
  ['hernia', /hernia(s|cao)? (disca|do disco|do nucleo|extru|foram|(postero|centro|para|medi)|c\d|l\d)|(protr?us|extrus|procid)(ao|oes)|abaulamento|procidencia/],
  ['listese', /(espondilo|antero|retro|antero-|retro-)listese/],
  ['ossos', /osteopor|osteopeni|fratura (de |por )(fragilidade|compressao)|fratura vertebral|acunhamento/],
  ['desgaste', /espondilose|espondiloartro|artrose (inter|facet|das? faceta|verteb|da coluna|lomb|cervic)|discopati|degenerescencia disc|desidratacao disc|osteofit|uncartros|(alteracoes|fenomenos) (disco)?degenerativ/],
  ['escoliose', /escoliose/],
  ['protese', /protese (total |parcial )?(da |de )?(anca|coxofem)|artroplastia (total )?(da |de )?anca/],
  ['anca', /coxartro|coxofemoral.{0,40}(artro|degener)|(tendinopatia|tendinite|bursite) (gl|troc)|conflito femoro|artrose da anca/],
  ['joelho', /gonartro|menisc.{0,30}(rotura|lesao|degener)|(rotura|lesao) (do |dos )?(menisc|ligamento cruz)|condromal|condropat|artrose (do joelho|femoro)|quisto de baker/],
  ['ombro', /supra-?espinh|coifa (dos |rot)|manguito|subacromi|capsulite|(tendinopatia|tendinite|rotura).{0,30}(ombro|infra-?espinh|subescap|bicip)|bursite subac/],
  ['punho', /tunel carp|canal carp|rizartro|(tendinite|tenossinovite).{0,30}(punho|mao|quervain)/],
  ['pe', /fascei?te plantar|fasci(o|a)patia plantar|fascia plantar.{0,40}(espess|infl)|esporao (do )?calcan|tendin\w+ (de |do )aquiles|metatars(al|o)|hallux/],
  ['coracao', /cardiopat|insuficiencia cardiac|enfarte|angina|arritm|fibrilha|estenose aort|hipertensao arterial|\bhta\b|bypass coron|stent|miocardi\w+ (isquem|hipertrof|dilat)/],
  ['barriga', /hernia (inguin|umbil|incision|epigastr|da parede|ventral|abdominal|crural)|eventracao|diastase/],
];
const NEGA = /(^|[\s,;(])(sem|nao|nem|ausencia|ausente|exclu\w*|descarta\w*|inexist\w*|nega|livre)([\s,]|$)/, VIRA = /\b(mas|contudo|porem|no entanto|apesar|embora|exceto|salvo)\b/;
export const frases = (t) => String(t).normalize('NFC').replace(/([^\n.:;])\n(?=\s*[a-zà-ú(])/g, '$1 ').split(/\n+|(?<=[.;])\s+(?=[A-ZÀ-Ú\d-])/).map((f) => f.replace(/\s+/g, ' ').trim()).filter((f) => f.length > 5);
const negado = (antes, depois) => NEGA.test(antes.slice(-90)) || /^\s*(ausente|nao (se )?(observ|identif|visual|evidenc)|excluid)/.test(depois) || /\b(pesquisa|suspeita|despiste|exclusao|rastreio) (de |da |do )?$/.test(antes);
/** A palavra encontrada em `m` está negada nesta frase? («sem sinais de hérnia») */
export const negada = (s, m) => negado(s.slice(0, m.index).split(VIRA).at(-1), s.slice(m.index + m[0].length, m.index + m[0].length + 34));
/** O que o relatório diz e que muda o treino: [{id, frase}]. Só o que está escrito e não está negado. */
export function acharNoExame(texto, titulo = '') {
  const out = new Map(), tt = semAcentos(titulo); let zona = CERV.test(tt) ? 'c' : LOMB.test(tt) ? 'l' : '';
  for (const f of frases(texto)) {
    const s = semAcentos(f); const c = CERV.test(s), l = LOMB.test(s); if (c !== l) zona = c ? 'c' : 'l';
    for (const [id, re] of REGRAS) {
      const m = s.match(re); if (!m) continue;
      const antes = s.slice(0, m.index).split(VIRA).at(-1), depois = s.slice(m.index + m[0].length, m.index + m[0].length + 34);
      if (negado(antes, depois)) continue;
      const z = c && !l ? 'c' : l && !c ? 'l' : zona; let k = id;
      if (id === 'fusao') k = z === 'c' ? 'fusaoC' : 'fusaoL'; else if (id === 'hernia' && z === 'c') k = 'herniaC';
      if (!out.has(k)) out.set(k, { id: k, frase: f.length > 240 ? f.slice(Math.max(0, m.index - 100), m.index + 130).trim() : f });
    }
  }
  return [...out.values()];
}

// ---------- o que a pessoa pode fazer ----------
// Os limites que quem operou deixou (chave «corpo:limites», escrita em Saúde > O meu corpo). Mandam sempre. «autorizado» quer dizer que autorizou o que lá está escrito:
// abre as fases, mas «nenhum», «só caminhar», o que é para evitar e o peso máximo continuam a valer até ele os mudar.
const parado = (l) => !!l && ['nao', 'so-caminhar'].includes(l.exercicio);
export const comLimite = (l) => !!l && (parado(l) || (!l.autorizado && (l.pesoMax != null || l.exercicio === 'com-limites')));
const ZONA = (o) => { const c = /cerv|pesco/i.test(o.zona || ''), l = /lomb|sacr/i.test(o.zona || ''); if (!c && !l) return ''; return ['caixa', 'placa', 'parafusos', 'outro'].includes(o.montagem) || (o.montagem !== 'nada' && (o.material || '').length) ? (c ? 'fusaoC' : 'fusaoL') : 'operada'; };
const QUANDO = { s6: 0, s12: 1, m12: 2, a1: 3 };
/** Junta exames e respostas num retrato: cuidados ativos, movimentos que saem, fase mais alta e porquê. */
export function retrato(p = {}, exames = [], corpo = {}) {
  const lim = corpo.limites, preso = comLimite(lim), alguns = p.medico === 'alguns' && (p.autorizados || []).length;
  const ids = new Set(p.tem || []); const de = {}; const nao = new Set(p.naoTem || []);
  for (const e of exames) for (const a of e.achados || []) if (!nao.has(a.id)) { ids.add(a.id); (de[a.id] ||= []).push({ frase: a.frase, doc: e.doc, titulo: e.titulo, data: e.data }); }
  for (const o of corpo.ops || []) { const k = ZONA(o); if (k && !nao.has(k)) ids.add(k); }
  if (p.operado && p.operado !== 'nao' && ![...ids].some((i) => /fusao|operada/.test(i)) && (p.onde || []).some((z) => z === 'lombar' || z === 'pescoco')) ids.add('operada');
  const sai = new Set(), cuida = new Set(), porque = {};
  const poe = (m, txt) => { sai.add(m); (porque[m] ||= txt); };
  for (const i of ids) { const c = CUIDADOS[i]; if (!c) continue; (c.sai || []).forEach((m) => poe(m, c.nome)); (c.cuida || []).forEach((m) => cuida.add(m)); }
  for (const a of p.agrava || []) if (['dobrar', 'esticar', 'rodar'].includes(a)) poe(a, 'Disseste que te agrava a dor');
  for (const m of [...(preso ? ['pescoco', 'bracoCima', 'punhos', 'ombros', 'esforco'] : []), ...(lim?.pesoMax != null ? ['esforco'] : []), ...(lim?.evitar || [])]) poe(m, 'Está nos limites de quem te operou');
  if (p.ajoelha === 'nao') poe('joelhos', 'Disseste que não te ajoelhas'); if (p.maos === 'nao') poe('punhos', 'Disseste que apoiar as mãos dói');
  const serio = [...ids].some((i) => CUIDADOS[i]?.serio) || (p.operado && p.operado !== 'nao'); const q = QUANDO[p.operado] ?? 3, ok = p.medico === 'sim' || alguns, coluna = ['fusaoL', 'fusaoC', 'operada'].some((i) => ids.has(i));
  let teto = 4, razao = '';
  if (p.medico === 'nao') { teto = 0; razao = 'O teu médico pediu para não fazeres exercício. Respeitamos isso, sem exceções.'; }
  else if (p.medico === 'dif') { teto = 0; razao = 'Quando dois médicos dizem coisas diferentes, vale a opinião de quem te operou, até ele a mudar.'; }
  else if (parado(lim) && !alguns) { teto = 0; razao = lim.autorizado ? 'Nos teus limites, na Saúde, ainda está «Nenhum exercício» ou «Só caminhar». Se quem te operou mudou isso, muda-o lá também.' : 'Quem te operou deixou um limite ao exercício. Vale até ele o mudar.'; }
  else if ([...ids].some((i) => CUIDADOS[i]?.parado) && !ok) { teto = 0; razao = 'Há uma coisa nos teus exames que tem de ser vista pelo médico antes de treinares.'; }
  else if (q === 0) { teto = 0; razao = 'A operação tem menos de 6 semanas. Faz só o que a equipa que te operou mandou.'; }
  else if (coluna && !ok) { teto = 0; razao = 'Com a coluna operada, só começamos com o sim de quem te operou.'; }
  else if (serio && !ok) { teto = 1; razao = 'Ficamos na primeira fase até teres o sim do teu médico.'; }
  else if (q === 1) { teto = 1; razao = 'A operação é recente. Ficamos na primeira fase até às 12 semanas.'; }
  else if (ids.has('fusaoL') || ids.has('fusaoC') || ids.has('ossos')) { teto = 3; razao = 'Com o teu historial, a terceira fase é o nosso ponto alto. Lá dentro há muito para crescer.'; }
  if (preso && teto > 1) { teto = 1; razao = 'Ficamos na primeira fase, dentro dos limites de quem te operou.'; }
  const so = teto && alguns ? new Set([...p.autorizados, 'respirar', 'sentado']) : null;
  if (so) { teto = Math.max(1, ...p.autorizados.map((i) => EX[i]?.nivel || 1)); razao = 'Só entram os exercícios que o teu médico autorizou.'; }
  return { so, ids: [...ids], de, sai, cuida, porque, teto, razao, serio, semChao: p.chao === 'nao' };
}
/** Porque é que um exercício fica de fora (texto), ou '' se pode ser feito. */
export function fora(id, r, p = {}, hoje = '') {
  const e = EX[id]; if (!e) return 'Não existe'; if (r.so && !r.so.has(id)) return 'O teu médico não autorizou este'; const m = (e.pede || []).find((x) => r.sai.has(x)); if (m) return r.porque[m];
  if (r.semChao && !['cadeira', 'pe'].includes(e.onde)) return 'Precisa de ires ao chão';
  const d = p.doeu?.[id]; if (d && (!hoje || entre(d, hoje) < 21)) return 'Doeu-te há pouco tempo';
  if (r.teto === 0 && e.papel !== 'ar') return r.razao;
  if (e.nivel > r.teto && e.papel !== 'along') return 'Precisa do sim do teu médico'; return '';
}

// ---------- o plano ----------
export const MINUTOS = [0, 15, 25, 35, 45];
export const DIAS = ['segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado', 'domingo'];
/** Escolhe os dias mais espalhados na semana, dentro dos que a pessoa pode. */
export function escolheDias(pode, n) {
  const xs = [...new Set(pode?.length ? pode : [0, 1, 2, 3, 4, 5, 6])].sort((a, b) => a - b); if (xs.length <= n) return xs; let melhor = null, nota = -1;
  const anda = (i, c) => { if (c.length === n) { const g = c.map((d, j) => (c[(j + 1) % n] - d + 7) % 7 || 7), v = Math.min(...g) * 100 - Math.max(...g) * 10 - c[0]; if (v > nota) { nota = v; melhor = [...c]; } return; } for (let k = i; k < xs.length; k++) anda(k + 1, [...c, xs[k]]); };
  anda(0, []); return melhor;
}
export function fazPlano(p, exames = [], corpo = {}) {
  const r = retrato(p, exames, corpo); let nivel = p.nivel || (p.exp === 'regular' && (p.dor ?? 0) <= 3 ? 2 : 1); nivel = r.so ? r.teto : Math.max(r.teto ? 1 : 0, Math.min(nivel, r.teto));
  const vezes = Math.min(p.vezes || 3, (p.pode || []).length || 7), min = Math.min(p.min || MINUTOS[nivel] || 15, (p.dor ?? 0) >= 5 ? 15 : 60);
  const dias = escolheDias(p.pode, vezes); return { ...r, nivel, vezes, min, dias, reps: p.reps || 0 };
}
export const ciclo = (id) => { const m = MOV[id]; return m.passos.reduce((s, k) => s + k.d + (k.h || 0), 0) * (m.lados ? 2 : 1); };
const TROCA = 22; // segundos para mudar de exercício e ouvir a explicação
const LUGAR = { chao: 0, lado: 1, barriga: 2, gatas: 3, cadeira: 4, pe: 5 };
export function repsDe(id, plano, forca = 1) { const e = EX[id]; if (e.papel === 'along' || e.reps <= 2) return e.reps; return Math.max(3, Math.min(12, Math.round((e.reps + (plano.reps || 0)) * forca))); }
export const duracao = (id, reps, series = 1) => ciclo(id) * reps * series + TROCA + (series - 1) * 20;
/** Monta a aula de um dia. `n` é o número da sessão, para variar; `modo`: 'normal' | 'leve' | 'respirar'. */
export function fazAula(p, plano, { n = 0, modo = 'normal', hoje = '', min } = {}) {
  const nivel = modo === 'leve' ? Math.max(1, plano.nivel - 1) : plano.nivel, forca = modo === 'leve' ? .65 : 1; let resta = (min || plano.min) * 60 * (modo === 'leve' ? .7 : 1);
  const pode = Object.keys(EX).filter((id) => EX[id].nivel <= Math.max(1, nivel) && !fora(id, plano, p, hoje)); const de = (papel) => pode.filter((id) => EX[id].papel === papel).sort((a, b) => EX[b].nivel - EX[a].nivel);
  const usados = new Set(), aula = []; const chao = !plano.semChao;
  const tira = (papel, k) => { const xs = de(papel).filter((id) => !usados.has(id)); if (!xs.length) return null; const topo = xs.filter((id) => EX[id].nivel >= nivel - 1), l = topo.length > 1 ? topo : xs; return l[(n + k) % l.length]; };
  const poe = (id, reps, series = 1) => { if (!id || usados.has(id)) return false; const s = duracao(id, reps, series); if (aula.length > 1 && s > resta + 25) return false; usados.add(id); aula.push({ id, reps, series, seg: Math.round(s) }); resta -= s; return true; };
  const abre = chao ? 'respirar' : 'sentado'; if (fora(abre, { ...plano, teto: 4 }, p, hoje)) return []; poe(abre, modo === 'respirar' || plano.teto === 0 ? 6 : 4);
  if (modo === 'respirar' || plano.teto === 0) return aula;
  const fim = de('along')[chao ? 0 : 0]; const reserva = fim ? duracao(fim, 1) : 0; resta -= reserva;
  if (nivel === 1 && chao) poe('centro', repsDe('centro', plano, forca));
  const ordem = p.obj?.includes('equil') ? ['centro', 'pe', 'anca', 'costas', 'pe'] : p.obj?.includes('postura') || p.obj?.includes('solto') ? ['centro', 'costas', 'anca', 'costas', 'pe'] : ['centro', 'anca', 'costas', 'pe', 'anca'];
  for (let v = 0, falhas = 0; v < 14 && falhas < 6 && resta > 45; v++) { const id = tira(ordem[v % ordem.length], Math.floor(v / ordem.length)); if (id && poe(id, repsDe(id, plano, forca))) falhas = 0; else falhas++; }
  if (modo === 'normal') for (const a of [...aula].reverse()) { if (EX[a.id].papel === 'ar' || a.series > 1) continue; const mais = duracao(a.id, a.reps, 2) - a.seg; if (mais <= resta) { a.series = 2; a.seg += Math.round(mais); resta -= mais; } }
  const [primeiro, ...meio] = aula; meio.sort((a, b) => LUGAR[EX[a.id].onde] - LUGAR[EX[b.id].onde] || EX[a.id].nivel - EX[b.id].nivel);
  const out = [primeiro, ...meio]; if (fim) { const f = { id: fim, reps: 1, series: 1, seg: Math.round(duracao(fim, 1)) }; const noChao = LUGAR[EX[fim].onde] < 4; const i = noChao ? out.findIndex((a) => LUGAR[EX[a.id].onde] >= 4) : -1; if (i > 0) out.splice(i, 0, f); else out.push(f); }
  return out;
}
/** O semáforo antes da aula: decide o que se faz hoje. */
export function modoHoje({ dor, energia, alarme }) {
  if (alarme) return { modo: 'parar', cor: 'vermelho', txt: 'Hoje não há aula. Isto tem de ser visto por um médico.' };
  if (dor >= 7) return { modo: 'respirar', cor: 'vermelho', txt: 'Com esta dor, hoje só respiramos. Se não baixar, fala com o teu médico.' };
  if (dor >= 4) return { modo: 'leve', cor: 'amarelo', txt: 'Aula mais curta e mais leve. O objetivo é saíres melhor do que entraste.' };
  if (energia === 1) return { modo: 'leve', cor: 'amarelo', txt: 'Estás cansado. Fazemos uma aula leve.' };
  return { modo: 'normal', cor: 'verde', txt: 'Tudo a postos para a aula completa.' };
}

// ---------- a evolução ----------
const BOA = (s) => s.fim != null && s.fim <= 3 && s.fim - (s.ini ?? s.fim) <= 1 && s.depois !== 'pior', MA = (s) => (s.fim ?? 0) >= 7 || (s.fim ?? 0) - (s.ini ?? 0) >= 3 || s.depois === 'pior';
/** Olha para as últimas aulas e propõe: subir, juntar repetições, manter ou recuar. */
export function proximo(p, plano, sessoes, hoje) {
  const xs = sessoes.filter((s) => s.modo !== 'respirar' && s.completa !== false).sort((a, b) => a.date.localeCompare(b.date)), desde = p.nivelEm || '', nesta = xs.filter((s) => s.date >= desde), u = nesta.slice(-6), ult2 = nesta.slice(-2);
  if (ult2.length === 2 && ult2.every(MA)) return plano.nivel > 1 ? { faz: 'recuar', nivel: plano.nivel - 1, txt: 'As duas últimas aulas deixaram-te pior. Proponho voltar à fase anterior por agora. É assim que se avança sem estragar.' } : { faz: 'menos', reps: Math.max(-3, (p.reps || 0) - 2), txt: 'As duas últimas aulas deixaram-te pior. Proponho menos repetições. Se continuar, fala com o teu médico.' };
  const esf = media(u.filter((s) => s.esforco).map((s) => s.esforco));
  if (nesta.length >= 6 && desde && entre(desde, hoje) >= 14 && u.length === 6 && u.every(BOA) && esf != null && esf <= 6) {
    if (plano.nivel < plano.teto) return { faz: 'subir', nivel: plano.nivel + 1, txt: 'Seis aulas seguidas com pouca dor e esforço certo. Estás pronto para a fase seguinte.' };
    if (plano.teto < 4 && plano.teto > 0 && plano.serio && p.medico !== 'sim') return { faz: 'medico', txt: 'Estás a responder muito bem. Para avançar, falta o sim do teu médico. Leva-lhe este plano.' };
  }
  const des = p.repsEm || desde, r = nesta.filter((s) => s.date > des); if (r.length >= 3 && r.slice(-3).every(BOA) && (p.reps || 0) < 3) return { faz: 'mais', reps: (p.reps || 0) + 1, txt: 'As últimas três aulas correram bem. Queres juntar uma repetição a cada exercício?' };
  return null;
}
/** Aulas feitas e previstas nesta semana, e semanas seguidas com pelo menos duas aulas. */
export function semana(plano, sessoes, hoje) {
  const seg = soma(hoje, -diaSem(hoje)), dias = Array.from({ length: 7 }, (_, i) => soma(seg, i)), feitos = new Set(sessoes.map((s) => s.date)); let seguidas = 0;
  for (let w = 0; w < 200; w++) { const a = soma(seg, -7 * w), b = soma(a, 6), k = new Set(sessoes.filter((s) => s.date >= a && s.date <= b).map((s) => s.date)).size; if (k >= Math.min(2, plano.vezes)) seguidas++; else if (w) break; }
  return { dias: dias.map((d, i) => ({ date: d, i, previsto: plano.dias.includes(i), feito: feitos.has(d) })), feitas: dias.filter((d) => feitos.has(d)).length, seguidas };
}
export const proximoDia = (plano, sessoes, hoje) => { const feitos = new Set(sessoes.map((s) => s.date)); for (let i = 0; i < 8; i++) { const d = soma(hoje, i); if (plano.dias.includes(diaSem(d)) && !feitos.has(d)) return d; } return ''; };
// CDC (STEADI): menos do que isto em 30 segundos está abaixo da média para a idade. Não há valores para menos de 60 anos.
const NORMA = { m: [[60, 14], [65, 12], [70, 12], [75, 11], [80, 10], [85, 8], [90, 7]], f: [[60, 12], [65, 11], [70, 10], [75, 10], [80, 9], [85, 8], [90, 4]] };
export function normaCadeira(sexo, idade) { const l = NORMA[sexo]; if (!l || !idade || idade < 60) return null; return l.filter(([i]) => i <= idade).at(-1)[1]; }
