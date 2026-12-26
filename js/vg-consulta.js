// Angel: depois da consulta, a pessoa conta o que o médico disse. Fica no Gold 80 ('gold:disse:<consulta>:<id>'), cifrado como o resto da Saúde,
// e a seguir ela lê as perguntas que ficaram por responder, uma a uma. Percebe-se tudo aqui: nada disto vai à IA nem à rede.
import { db } from './db.js';
import { semAc } from './vg-filmes.js';
import { comVolta } from './vg-varios.js';
import { pedidoDe, antesDe, dizDia, dizAviso, guardaPedido } from './vg-pedido.js';

const VALE = 5 * 60e3, RECENTE = 21, P = 'gold:disse:';
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const chave = (s) => semAc(s).replace(/[^a-z0-9]+/g, ' ').trim(), cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const p2 = (n) => String(n).padStart(2, '0'), keyOf = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
const sinal = () => window.dispatchEvent(new CustomEvent('fp-sync', { detail: { stores: ['saude'] } }));

const QUEM = '(?:medic[oa]s?|doutora?|dra?|enfermeir[oa]|nutricionista|dietista|psicolog[oa]|psiquiatra|fisioterapeuta|fisiatra|dentista|cirurgi(?:ao|a)|neurocirurgi(?:ao|a)|ortopedista|internista|acupun(?:tor|tora|turista)|terapeuta|especialista|otorrino|[a-z]+ologista)';
const VERBO = '(?:disse|disseram|diz|explicou|mandou|receitou|pediu|passou|recomendou|aconselhou|acha|achou|proibiu|autorizou|deixou|confirmou|viu|quer|sugeriu|avisou|respondeu|falou|marcou|tirou|mudou|aumentou|baixou|deu|fez|encontrou|garantiu|proibe|prefere|vai pedir|vai marcar|receitar|contou)';
const DISSE = new RegExp(`^(?:(?:hoje|ontem|agora|entao|olha) )*(?:[oa]s? )?(?:meus? |minhas? )?${QUEM}(?: (?!(?:que|quando|se)\\b)[a-z0-9]+){0,5}? (?:ja )?(?:me |nao )*${VERBO}\\b`);
const NACONS = new RegExp(`^(?:(?:hoje|ontem) )?(?:na|da|a|fui a|vim da|estive na|ja fui a) (?:minha |ultima )?consulta\\b.{0,60}\\b(?:disseram|disse|mandaram|mandou|receitaram|receitou|pediram|pediu|explicaram|explicou|correu)\\b|^(?:hoje |ontem )?(?:ja )?(?:fui|estive|vim) (?:a[o]?|com [oa]|n[oa]|d[oa]) (?:meu |minha )?${QUEM}\\b.{0,60}\\b${VERBO}\\b`);
const COMECA = new RegExp(`^(?:(?:hoje|agora) )?(?:ja )?(?:fui|vim|sai|voltei|cheguei|estive|acabei|acabou) (?:a |ao |da |do |na |no |de |com [oa] )?(?:minha |meu )?(?:consulta|${QUEM})(?: (?:de|da|do|com) .{1,40})?$|^(?:quero |queria |vou |deixa me |posso |preciso de )?(?:contar|conta|dizer|registar|regista|guardar|guarda|anotar|anota)(?: te| lhe| ja)? (?:o que|como)(?: e que)? .{0,20}\\b(?:consulta|${QUEM})\\b.*$|^(?:a )?(?:minha )?consulta (?:ja )?(?:foi|acabou|correu bem|correu mal|correu)$`);
const VER = new RegExp(`^(?:o )?(?:que|qual)(?: e que| foi)? .{0,30}\\b${VERBO}(?: me)? .{0,12}\\b${QUEM}\\b|^(?:o )?que (?:e que )?(?:[oa] )?(?:meu |minha )?${QUEM}(?: [a-z]+){0,3} (?:me )?${VERBO}$|^(?:mostra|abre|ver|le)(?: me)? (?:o )?que (?:[oa]s? )?${QUEM}s? (?:me )?${VERBO}`);
const OUTRO = new RegExp(`\\b${QUEM} (?:d[oa]s? )(?:meus?|minhas?|nossa?|nosso) (?:mae|pai|pais|filh[oa]s?|irma|irmao|avo|tia|tio|mulher|marido|esposa|namorad[oa]|sogr[oa]|neto|neta|primo|prima|amig[oa]|gato|gata|cao|cadela)\\b`);
const FIM = /^(?:nao|nada|e tudo|e so|so isso|e so isso|tudo|ja esta|esta tudo|acabei|chega|pronto|mais nada|nao mais nada|por agora e tudo|ok|esta bem|para|terminei|obrigad[oa]|nao obrigad[oa]|nao (?:e tudo|ha mais nada|quero))$/, SIM = /^(?:sim|claro|ok|pode ser|vamos|bora|quero|podes|diz|avanca)(?: (?:sim|vamos|claro|angel))*$/;
const SALTA = /^(?:salta|passa|passa a frente|a seguir|proxima|seguinte|nao (?:perguntei|sei|falei nisso|falamos nisso|me lembro|lhe perguntei|cheguei a perguntar)|esqueci me)(?: (?:essa|isso|dessa|disso|de perguntar))?$/;
const SAI = /^(?:cancela|esquece|deixa|deixa estar|nao guardes|nao quero contar)$/;
const OUTRAORDEM = /^(?:que horas|que dia e hoje|que tempo|abre |marca |agenda |nova tarefa|lembra |procura |poe |acende |apaga |anula|desfaz|gastei |bebi |pesei |ajuda$)/;

const QUERO = /^(?:sim|claro|ok|pode ser|podes|quero|queria|avisa(?: me)?|lembra(?: me)?|marca|por favor|isso|boa|certo|combinado|esta bem|bora|faz isso)(?: (?:sim|claro|quero|avisa|avisa me|lembra me|por favor|podes|angel|obrigad[oa]|que sim|isso|nessa altura|nesse dia))*$/, NAOQUERO = /^(?:nao|agora nao|deixa|deixa estar|esquece|cancela|dispenso|nao (?:quero|e preciso|precisas|preciso|vale a pena|obrigad[oa]|avises))(?: (?:aviso|avises|obrigad[oa]|angel|disso|isso|nao|estar|quero|e preciso|preciso))*$/;

let lembrei = false; // já disse que os avisos estão desligados
let L = null; // o que voz.js sabe ler (datas)
let est = null; // {em, fase: 'ouve'|'aviso'|'quer'|'pergunta', c: id da consulta, falta: índices das perguntas}
const fica = (x) => { est = { ...est, ...x, em: Date.now() }; };
const LIGA = { t: 'Abrir o Gold 80', h: '#/gold/disse' };

/** A consulta de que se fala: a mais recente que já começou, nas últimas três semanas. Com o nome da especialidade, só essa. */
export async function consultaDe(frase, agora = new Date()) {
  const hoje = keyOf(agora), hm = p2(agora.getHours()) + ':' + p2(agora.getMinutes()), de = new Date(agora); de.setDate(de.getDate() - RECENTE);
  let rows; try { rows = await db.all('saude'); } catch (e) { if (!e.trancado) throw e; rows = await db.resumos('saude'); }
  const l = rows.filter(([k, v]) => String(k).startsWith('consulta:') && v?.date >= keyOf(de) && (v.date < hoje || v.date === hoje && (v.time || '00:00') <= hm)).sort((a, b) => (b[1].date + (b[1].time || '')).localeCompare(a[1].date + (a[1].time || '')));
  const e = chave(frase).match(new RegExp(`\\b${QUEM}\\b|\\bconsulta d[eao] ([a-z]+)`)), raiz = (e?.[1] || e?.[0] || '').slice(0, 6);
  if (raiz && !/^(?:medic|doutor|dr|dra|especi)/.test(raiz) && l.some(([, v]) => v.specialty)) { const x = l.find(([, v]) => chave(v.specialty).split(' ').some((w) => w.startsWith(raiz))); return x ? { id: x[0], ...x[1] } : null; }
  return l[0] ? { id: l[0][0], ...l[0][1] } : null;
}
const guardaDisse = async (c, t) => { const id = uid(); await comVolta('Guardado no Gold 80', () => db.set('saude', P + (c?.id || '-') + ':' + id, { type: 'gold', t, em: Date.now() })); sinal(); return id; };
async function porResponder() { try { const v = await db.get('saude', 'gold:perguntas'); return (v?.lista || []).map((x, i) => ({ ...x, i })).filter((x) => !x.r); } catch (e) { if (e.trancado) return null; throw e; } }

// O médico pediu uma coisa com prazo: pergunta-se logo se quer aviso. Sem o «sim», não se marca nada.
function propoe(antes, q, t, d, volta = '') {
  fica({ fase: 'aviso', q2: q, t, d, volta }); return { text: `${antes}Queres que te avise ${dizDia(q)}?`, go: null, espera: true, links: [{ t: 'Não', q: 'não' }, { t: 'Sim, avisa-me', q: 'sim', forte: true }] };
}
const segueDe = (antes) => (est.volta === 'pergunta' ? seguinte(antes) : (fica({ fase: 'ouve' }), { text: `${antes}Mais alguma coisa?`, go: null, espera: true, links: [{ t: 'É tudo', q: 'é tudo' }] }));
async function respondeAviso(n, t) {
  const outra = n.split(' ').length <= 9 && !QUERO.test(n) && !NAOQUERO.test(n) && /^(?:sim|nao|avisa|lembra|so|antes|melhor|em|a|no|na|dia|para|daqui|um|uma|dois|duas|tres|\d)/.test(n) ? antesDe(t, est.q2) || pedidoDe(t, L, new Date(), true) : null;
  if (outra || QUERO.test(n)) {
    const q = outra || est.q2; await guardaPedido(q, est.t, est.d); sinal();
    const fechada = localStorage.getItem('fp-push') === '1' || lembrei ? '' : ' Para o aviso chegar, liga os avisos na Sincronização.'; lembrei = true;
    return segueDe(`Fica marcado: aviso-te ${dizAviso(q)}, sem dizer do que se trata.${fechada} `);
  }
  return NAOQUERO.test(n) ? segueDe('Está bem, sem aviso. ') : null;
}

async function seguinte(antes = '') {
  const qs = await porResponder(); if (!qs) { est = null; return { text: `${antes}Para continuar com as perguntas, abre o Gold 80 com o código.`, go: null, links: [LIGA] }; }
  const x = qs.find((q) => est.falta.includes(q.q)); if (!x) { est = null; return { text: `${antes}Não há mais perguntas. Está tudo no Gold 80, em Consultas.`, go: null, links: [LIGA] }; }
  fica({ fase: 'pergunta', q: x.q }); return { text: `${antes}${x.q} O que te disse?`, go: null, espera: true, links: [{ t: 'Não perguntei', q: 'não perguntei' }, { t: 'Parar', q: 'é tudo' }] };
}
// Acabou de contar: as perguntas que levava só se leem com o Gold 80 aberto.
async function acaba() {
  const qs = await porResponder();
  if (!qs) { est = null; return { text: 'Está guardado. Quando abrires o Gold 80 com o código, vês lá tudo, ao lado das tuas perguntas.', go: null, links: [LIGA] }; }
  if (!qs.length) { est = null; return { text: 'Está guardado no Gold 80, em Consultas.', go: null, links: [LIGA] }; }
  fica({ fase: 'quer', falta: qs.map((x) => x.q) }); return { text: `Está guardado. ${qs.length === 1 ? 'Levavas uma pergunta por responder. Queres dizer-me a resposta?' : `Levavas ${qs.length} perguntas por responder. Queres vê-las comigo, uma a uma?`}`, go: null, espera: true, links: [{ t: 'Agora não', q: 'não' }, { t: 'Sim', q: 'sim', forte: true }] };
}

/** Resposta da Angel, ou null se não for sobre o que o médico disse. */
export async function falaConsulta(o, ler) {
  if (ler) L = ler;
  const n = chave(o), t = String(o).trim(), e = est && Date.now() - est.em < VALE ? est : (est = null);
  if (e) {
    if (e.fase === 'aviso') { const r = await respondeAviso(n, t); if (r) return r; }
    if (OUTRAORDEM.test(n)) { est = null; return null; }
    if (SAI.test(n)) { est = null; return { text: 'Está bem, fico por aqui. O que já contaste está guardado.', go: null }; }
    if (e.fase === 'quer') { if (SIM.test(n)) return seguinte(); est = null; if (FIM.test(n) || /^(?:agora nao|depois|mais tarde)$/.test(n)) return { text: 'Está bem. Ficam no Gold 80 para quando quiseres.', go: null, links: [LIGA] }; }
    else if (e.fase === 'pergunta') {
      if (SALTA.test(n)) { fica({ falta: e.falta.filter((q) => q !== e.q) }); return seguinte('Fica por responder. '); }
      if (FIM.test(n) && !/^(?:nao|ok|esta bem|nada)$/.test(n)) { est = null; return { text: 'Está bem. O resto fica no Gold 80, para quando quiseres.', go: null, links: [LIGA] }; }
      let v; try { v = await db.get('saude', 'gold:perguntas'); } catch (er) { if (!er.trancado) throw er; await guardaDisse({ id: e.c }, `${e.q} ${cap(t)}`); est = null; return { text: 'Guardei. O Gold 80 trancou-se: para continuar, abre-o com o código.', go: null, links: [LIGA] }; }
      const lista = (v?.lista || []).map((x) => (x.q === e.q && !x.r ? { ...x, r: cap(t).slice(0, 1000) } : x));
      await comVolta('Resposta guardada', () => db.set('saude', 'gold:perguntas', { ...v, lista })); sinal(); fica({ falta: e.falta.filter((q) => q !== e.q) });
      const q = pedidoDe(t, L); return q ? propoe('Guardei. ', q, cap(t).slice(0, 1000), '', 'pergunta') : seguinte('Guardei. ');
    } else { if (FIM.test(n)) { if (e.tem) return acaba(); est = null; return { text: 'Está bem. Quando quiseres contar, estou aqui.', go: null }; } return guarda(t, e.c); }
  }
  if (OUTRO.test(n) && (DISSE.test(n) || new RegExp(VERBO).test(n))) return { text: 'Isso é de outra pessoa, e não o junto à tua Saúde. Para eu o guardar na memória, diz «lembra-te que» e a frase.', go: null };
  if (VER.test(n)) return { text: 'Está no Gold 80, em Consultas. Vou abrir.', go: '#/gold/disse' };
  const disse = DISSE.test(n) || NACONS.test(n) && !/\bcorreu (?:bem|mal|assim assim)$/.test(n), comeca = COMECA.test(n) || NACONS.test(n); if (!disse && !comeca) return null;
  if (!(await db.resumos('saude')).some(([k]) => k === 'gold:perfil')) return { text: 'Para eu guardar isso com segurança, primeiro diz-me quem és no Gold 80. Leva um minuto. Depois conta-me outra vez.', go: '#/gold' };
  const c = await consultaDe(o); est = { em: Date.now(), fase: 'ouve', c: c?.id || '' };
  if (disse) return guarda(t, est.c, c);
  return { text: `${c?.specialty ? `Conta-me como foi a consulta de ${c.specialty}. ` : ''}O que te disseram? Fala à vontade, com as tuas palavras.`, go: null, espera: true, links: [{ t: 'Agora não', q: 'agora não' }] };
}
async function guarda(t, id, c) {
  if (/^agora nao$/.test(chave(t))) { est = null; return { text: 'Está bem. Quando quiseres contar, estou aqui.', go: null }; }
  const f = cap(t).slice(0, 2000), d = await guardaDisse({ id }, f), onde = `Guardei no Gold 80${c?.specialty ? `, na consulta de ${c.specialty}` : ''}. `; fica({ tem: true, fase: 'ouve' });
  const q = pedidoDe(t, L); if (q) return propoe(onde, q, f, d);
  return { text: `${onde}Mais alguma coisa?`, go: null, espera: true, links: [{ t: 'É tudo', q: 'é tudo' }] };
}
