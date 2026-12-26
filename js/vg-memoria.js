// Angel: o que a pessoa lhe pede para guardar. «Lembra-te que a chave suplente está na gaveta» e, mais tarde, «onde está a chave suplente?».
// Cada coisa é um registo em 'settings' ('angel:mem:<id>'), cifrado no aparelho e na conta (js/segredo.js). Percebe-se e procura-se aqui: nada disto vai à IA nem à rede.
import { db } from './db.js';
import { semAc } from './vg-filmes.js';
import { lerJogo } from './vg-jogos.js';
import { comVolta } from './vg-varios.js';
import { lerQuando, dizQuando } from './vg-quando.js';

const P = 'angel:mem:', MAX = 300;
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2));
const chave = (s) => semAc(s).replace(/[^a-z0-9]+/g, ' ').trim();
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const dia = (t) => { const d = new Date(t), z = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()), n = Math.round((z(new Date()) - z(d)) / 864e5); return n === 0 ? 'hoje' : n === 1 ? 'ontem' : `a ${d.getDate()} de ${MESES[d.getMonth()]}${d.getFullYear() === new Date().getFullYear() ? '' : ` de ${d.getFullYear()}`}`; };
const sinal = () => window.dispatchEvent(new CustomEvent('fp-sync', { detail: { stores: ['settings'] } }));

/** Tudo o que está guardado, do mais recente para o mais antigo. `presos`: vieram de uma cópia e só abrem com o código. */
export async function memorias() {
  const r = []; let presos = 0;
  for (const k of (await db.chaves('settings')).filter((x) => String(x).startsWith(P))) try { const v = await db.get('settings', k); if (v?.t) r.push({ k, t: v.t, em: v.em || 0, a: v.a }); } catch (e) { if (!e.trancado) throw e; presos++; }
  return Object.assign(r.sort((a, b) => b.em - a.em), { presos });
}

// ---------- avisos ----------
const hojeK = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
/** O aviso de uma memória. As que são de antes de haver avisos (sem `a`) leem-se agora, a contar do dia em que foram ditas. */
const avisoDe = async (m) => (m.a !== undefined ? m.a : (await import('./voz.js').then((v) => { const q = lerQuando(m.t, v.LER, new Date(m.em)); return q?.k ? q : null; })));
const porVir = (a) => !!a && (a.anual || a.k > hojeK());
/** Os avisos das memórias, no formato dos eventos: quem avisa é js/eventos.js (app aberta) e js/push.js (app fechada). */
export async function eventosMem() {
  const r = [];
  for (const m of await memorias()) {
    const a = await avisoDe(m).catch(() => null); if (!a?.k) continue;
    const e = { id: 'mem-' + m.k.slice(P.length), title: m.t.charAt(0).toUpperCase() + m.t.slice(1), date: a.k, start: '', allDay: true, remind: 0, repeat: a.anual ? 'yearly' : 'none', url: './#/inicio', corpo: a.mes ? 'Pediste-me para te lembrar disto.' : 'É hoje. Pediste-me para te lembrar.', folga: a.mes ? 6 * 1440 : 840 };
    r.push(e); if (a.v) r.push({ ...e, id: e.id + '-v', remind: 780, corpo: 'É amanhã. Pediste-me para te lembrar.', janela: 239 });
  }
  return r;
}
let nova = null; // {k, em}: a última coisa guardada, para «sem aviso» e «avisa-me em fevereiro»
const SEMAVISO = /^(?:sem aviso|nao (?:me )?avises|nao (?:quero|preciso|e preciso)(?: de)?(?: que me)? (?:avis\w+|nenhum aviso))(?: disso| disto)?$/, AVISAEM = /^(?:avisa|lembra|avisas|recorda)(?: me)?(?: (?:disso|disto|antes|so|mas|entao))* ((?:em|no|na|a|ao|dia|daqui|dentro|amanha|depois|para|antes)\b.*)$/;
const SODATA = /^(?:em|no|na|a|ao|o|de|do|da|dia|daqui|dentro|amanha|depois|para|antes|as|manha|inicio|principio|comeco|meados|fim|final|mes|proximo|proxima|que|vem|semanas?|dias?|meses|anos?|ano|feira|segunda|terca|quarta|quinta|sexta|sabado|domingo|janeiro|fevereiro|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro|uma?|dois|duas|tres|quatro|cinco|seis|\d+)$/;
async function mudaAviso(n, o, L) {
  if (!nova || Date.now() - nova.em > 3 * 60e3) return null; const m = SEMAVISO.test(n) ? null : n.match(AVISAEM); if (!m && !SEMAVISO.test(n)) return null;
  if (m && (!m[1].split(' ').every((w) => SODATA.test(w)) || L.tiraIntervalo(L.tiraData(o).rest).start)) return null; // «avisa-me da reunião amanhã às 10h» é um lembrete
  let v; try { v = await db.get('settings', nova.k); } catch (e) { return null; } if (!v) return null;
  const q = m ? lerQuando('é ' + o.replace(/^.*?(?:avisa|lembra|recorda)s?(?:[-\s]me)?\s+/i, ''), L) : null; if (m && !q?.k) return { text: 'Não percebi o dia. Diz, por exemplo: «avisa-me a 15 de fevereiro».', go: null };
  await comVolta(q ? 'Aviso mudado' : 'Sem aviso', () => db.set('settings', nova.k, { ...v, a: q ? { ...q, v: false } : null })); nova.em = Date.now(); sinal();
  return { text: q ? `Combinado. Aviso-te ${dizQuando({ ...q, v: false })}, às 9 da manhã.` : 'Está bem. Fica guardado, sem aviso.', go: null };
}

// ---------- palavras que contam ----------
const VAZIAS = new Set(('o a os as um uma uns umas de do da dos das no na nos nas em ao aos com por para pelo pela que e ou se me te lhe eu tu ele ela meu minha meus minhas teu tua teus tuas nosso nossa seu sua isto isso aquilo este esta esse essa aquele aquela la ca ai ali aqui ja ainda mesmo so tambem muito mais ' +
  'onde quando qual quais quem quanto quantos quantas como hoje amanha ontem agora sobre acerca chama chamam ' +
  'e sao era foi ser esta estao estava ficou fica ficam vai vao vou ir tem tenho tinha ter ha guardei guardo guardado guardada pus puseste meti deixei arrumei escondi coloquei disse digo dizer sabes lembras lembra lembro pedi').split(' '));
const raiz = (w) => { let x = w.replace(/oes$/, 'ao').replace(/ais$/, 'al'); if (x.length > 3) x = x.replace(/s$/, ''); return x.length > 4 ? x.replace(/[aeo]$/, '') : x; };
const palavras = (s) => [...new Set(chave(s).split(' ').filter((w) => w && !VAZIAS.has(w)).map(raiz))];
const nota = (ps, m) => { const t = new Set(palavras(m.t)); return ps.length ? ps.filter((p) => t.has(p)).length / ps.length : 0; };

// ---------- frases ----------
const GUARDA = /^(?:(?:quero\s+que\s+)?(?:lembra|lembre|lembres|lembrar|te\s+lembres|recorda)[-\s]?(?:te|se)?\s+(?:de\s+|sempre\s+)?que|(?:lembra|recorda)[-\s]te\s*(?::|,|disto\s*:?|d[eoa]s?\s)|memoriza(?:\s+que|\s*:)?|decora\s+que|fixa\s+que|fica\s+a\s+saber\s+que|(?:guarda|regista|toma\s+nota)(?:\s+(?:a[íi]|isto|na\s+(?:tua\s+)?mem[óo]ria))?\s*(?:de\s+)?(?:que|:)|guarda\s+na\s+(?:tua\s+)?mem[óo]ria|n[ãa]o\s+te\s+esque[çc]as\s+(?:de\s+)?que)\s*[:,]?\s*(.+)$/i;
const SEGREDO = /\b(pin|passwords?|palavras? (?:passe|chave)|senhas?|codigos? (?:do|da|de) (?:multibanco|cartao|cartoes|cofre|alarme|telemovel|telefone|porta|banco|homebanking|app|seguranca)|cvv|cvc)\b/;
const LISTA = /^(?:(?:mostra|diz|lista|abre|ver|le)(?: me)? )?(?:(?:tudo )?(?:o|aquilo|as coisas) que (?:e que )?(?:eu )?(?:te )?(?:pedi|disse|mandei)(?: para)?(?: (?:te )?(?:lembrares|lembrar|guardares|guardar|saberes|memorizares))?|(?:o|de|do) que (?:e que )?(?:te lembras|tens (?:guardado|na memoria)|sabes (?:sobre|de) mim|guardaste)|(?:a )?(?:tua|minha) memoria|as (?:minhas|tuas) memorias)$/;
const TUDO = /^(?:esquece|apaga|limpa)(?: te)? (?:de )?(?:tudo(?: o que (?:eu )?te (?:disse|pedi).*| o que (?:sabes|guardaste).*)|(?:toda )?a (?:tua |minha )?memoria(?: toda)?)$/;
const TIRA = /^(?:(?:esquece|apaga|tira|remove)(?:[-\s]te)?\s+(?:da\s+(?:tua\s+)?mem[óo]ria\s+(.+)|(.+?)\s+da\s+(?:tua\s+)?mem[óo]ria)|esquece(?:[-\s]te)?\s+(?:(?:de|d[oa]s?)\s+)?(.+))$/i;
const SOBRE = /^(?:o que (?:e que )?(?:sabes|te lembras|te disse|te pedi|tens guardado|guardaste|guardei)|que sabes|(?:ainda )?te lembras|lembras te|lembras) (?:sobre|acerca|d[eoa]s?|onde|quando|qual|o que)\b/;
const PERGUNTA = /^(?:e )?(?:onde|quando|qual|quais|quem|quantos?|quantas?|como se chama|como e|que|em que|a que|o que|de que|com quem|para quando)\b/, MEU = /^onde (?:e que )?(?:eu )?(?:guardei|pus|meti|deixei|arrumei|escondi|coloquei)\b|^onde (?:e que )?(?:esta|estao|para|param|ficou|ficaram) (?:[oa]s? )?(?:meus?|minhas?)\b/;

/** { t } o que se quer guardar; { frase } quando afinal é um lembrete com hora ou uma coisa por fazer; ou null. */
export function lerGuardar(o, L) {
  const m = String(o).trim().match(GUARDA); if (!m) return null;
  const t = m[1].replace(/[\s.!]+$/, '').trim(); if (!t || chave(t).length < 3) return null;
  // «Lembra-te de ligar à mãe» é uma coisa por fazer; «lembra-te que amanhã às 10h tenho reunião» quer um aviso.
  if (/^(?:lembra|recorda)[-\s]te\s+de\s/i.test(o) && !/^(?:lembra|recorda)[-\s]te\s+de\s+que\s/i.test(o) && /^(?:me\s+)?\S+(?:ar|er|ir|ôr)(?:-\S+)?(?:\s|$)/i.test(t) && !/^(?:lugar|bar|mar|par|mulher|colher|talher)\b/i.test(t)) return { frase: 'lembra-me de ' + t };
  const dt = L.tiraData(t); if (dt.date && L.tiraIntervalo(dt.rest).start) return { frase: 'lembra-me de ' + t };
  return { t: t.slice(0, MAX) };
}

let pediuTudo = 0; // quando perguntou se apagava tudo
const dito = (m) => `«${m.t}»`, linha = (m) => ({ passo: m.t + (porVir(m.a) ? ` (aviso ${dizQuando({ ...m.a, v: false })})` : ''), b: [{ i: 'x', q: `apaga da memória «${m.t}»`, l: `Esquecer: ${m.t}` }] });
const diz = (ms) => ms.slice(0, 3).map((m, i) => `${i ? 'E ' : 'Disseste-me '}${dia(m.em)}: ${dito(m)}.`).join(' ');
const PRESOS = (n) => (n ? ` Há ${n === 1 ? 'mais uma' : `mais ${n}`} que ${n === 1 ? 'veio' : 'vieram'} de uma cópia de segurança: abre a Saúde ou o Diário com o teu código e pergunta-me outra vez.` : '');

// Uma vez só: com a app fechada, os avisos só chegam se estiverem ligados.
async function fechada() { if (localStorage.getItem('fp-push') === '1' || localStorage.getItem('fp-mem-av')) return ''; localStorage.setItem('fp-mem-av', '1'); return ' Para o aviso chegar com a app fechada, liga os avisos na Sincronização.'; }

/** Resposta da Angel, { frase } para seguir outro caminho, ou null se não for com a memória. */
export async function falaMemoria(o, L) {
  const n = chave(o), av = await mudaAviso(n, o, L); if (av) return av;
  const g = lerGuardar(o, L);
  if (g?.frase) return g;
  if (g) {
    if (SEGREDO.test(chave(g.t)) && /\d|\be\b/.test(semAc(g.t))) return { text: 'Isso não guardo: eu respondo sem pedir o código, e quem tivesse o teu telemóvel aberto podia perguntar-me. Guarda-o no gestor de palavras-passe do telemóvel.', go: null };
    const igual = (await memorias()).find((m) => chave(m.t) === chave(g.t)); if (igual) return { text: `Já tinha isso guardado: ${dito(igual)}.`, go: null };
    const q = lerQuando(g.t, L), k = P + uid(), a = q?.k ? q : null;
    await comVolta('Guardado na memória da Angel', () => db.set('settings', k, { t: g.t, em: Date.now(), a })); nova = { k, em: Date.now() }; sinal();
    if (a) { const f = await fechada(), av = `Aviso-te ${dizQuando(a)}, às 9 da manhã.`; return { text: `Fica guardado: «${g.t}». ${av.replace('na véspera e', 'na véspera à noite e')}${f}`, curto: `Fica guardado. ${av.replace('na véspera e', 'na véspera à noite e')}${f}`, go: null, links: [{ t: 'Sem aviso', q: 'sem aviso' }] }; }
    const ja = q?.ja ? ` Já estamos em ${q.ja}, por isso não marquei aviso. Se quiseres um, diz «avisa-me» e o dia.` : ' Quando precisares, pergunta-me.';
    return { text: `Fica guardado: «${g.t}».${ja}`, curto: `Fica guardado.${ja}`, go: null };
  }
  const pediu = Date.now() - pediuTudo < 6e4; pediuTudo = 0;
  if (pediu && /^nao\b/.test(n)) return { text: 'Está bem, não apaguei nada.', go: null };
  if (/^apaga mesmo tudo da memoria$/.test(n) || pediu && /^(?:sim|apaga|podes)(?: (?:sim|apaga|tudo|podes|apagar|angel))*$/.test(n)) {
    const ks = (await db.chaves('settings')).filter((k) => String(k).startsWith(P)); await comVolta('Memória apagada', async () => { for (const k of ks) await db.del('settings', k); }); sinal();
    return { text: 'Está tudo esquecido. Se te enganaste, diz «anula».', go: null };
  }
  const tudo = TUDO.test(n), ver = LISTA.test(n), t = !tudo && String(o).replace(/[?!.]+$/, '').match(TIRA), perg = PERGUNTA.test(n) || SOBRE.test(n);
  if (!tudo && !ver && !t && !perg) return null;
  const ms = await memorias(); for (const m of ms) if (m.a === undefined) m.a = await avisoDe(m).catch(() => null);
  if (tudo && ms.length + ms.presos) pediuTudo = Date.now();
  if (tudo) return ms.length + ms.presos ? { text: `Apago as ${ms.length + ms.presos} coisas que me pediste para guardar?`.replace('as 1 coisas', 'a única coisa'), go: null, espera: true, links: [{ t: 'Não', q: 'não' }, { t: 'Sim, apaga tudo', q: 'apaga mesmo tudo da memória', forte: true }] } : { text: 'Não tenho nada guardado.', go: null };
  if (ver) return ms.length ? { text: `Tenho ${ms.length === 1 ? 'uma coisa guardada' : `${ms.length} coisas guardadas`}. ${ms.slice(0, 3).map(dito).join('. ')}${ms.length > 3 ? '. As outras estão na lista' : ''}.${PRESOS(ms.presos)}`, curto: `Tenho ${ms.length === 1 ? 'uma coisa guardada' : `${ms.length} coisas guardadas`}. Estão aqui na lista, e podes apagar cada uma na cruz.`, go: null, links: ms.map(linha) }
    : { text: ms.presos ? PRESOS(ms.presos).trim().replace('mais ', '') : 'Ainda não me pediste para guardar nada. Diz, por exemplo: «lembra-te que a chave suplente está na gaveta».', go: null };
  if (t) {
    const claro = !!(t[1] || t[2]), alvo = (t[1] || t[2] || t[3]).replace(/^(?:que|de que)\s+/i, '').replace(/[«»"“”]/g, '').trim(), certo = ms.find((m) => chave(m.t) === chave(alvo)), ps = palavras(alvo), l = certo ? [certo] : ms.filter((m) => nota(ps, m) === 1);
    if (!l.length) return claro ? { text: 'Não tenho isso guardado.', go: null } : null; // pode ser um restaurante ou um compromisso
    if (l.length > 1) return { text: `Tenho ${l.length} coisas sobre isso. Toca na cruz da que queres apagar.`, go: null, links: l.map(linha) };
    await comVolta('Esquecido', () => db.del('settings', l[0].k)); sinal(); return { text: `Esqueci: ${dito(l[0])}. Se te enganaste, diz «anula».`, go: null };
  }
  const sobre = SOBRE.test(n), ps = palavras(n), meu = MEU.test(n); if (!ps.length || lerJogo(o)) return null;
  const l = ms.filter((m) => nota(ps, m) === 1); if (l.length) return { text: diz(l) + (l.length > 3 ? ' As outras estão na lista.' : ''), go: null, links: l.map(linha) };
  const perto = sobre || /^onde\b/.test(n) ? ms.filter((m) => nota(ps, m) >= 0.5) : [];
  if (perto.length) return { text: `Não tenho exatamente isso. O mais parecido que me disseste: ${perto.slice(0, 2).map(dito).join(' e ')}.`, go: null, links: perto.map(linha) };
  // «Onde pus as chaves?» só a pessoa sabe: não se pergunta a ninguém de fora.
  return meu || /\b(?:te lembras|lembras|te disse|te pedi|guardaste|guardado)\b/.test(n) && sobre ? { text: `Ainda não me disseste isso.${PRESOS(ms.presos)} Quando souberes, diz «lembra-te que», e eu guardo.`, go: null } : null;
}
