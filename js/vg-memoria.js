// Angel: o que a pessoa lhe pede para guardar. «Lembra-te que a chave suplente está na gaveta» e, mais tarde, «onde está a chave suplente?».
// Cada coisa é um registo em 'settings' ('angel:mem:<id>'), cifrado no aparelho e na conta (js/segredo.js). Percebe-se e procura-se aqui: nada disto vai à IA nem à rede.
import { db } from './db.js';
import { semAc } from './vg-filmes.js';
import { lerJogo } from './vg-jogos.js';
import { comVolta } from './vg-varios.js';

const P = 'angel:mem:', MAX = 300;
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2));
const chave = (s) => semAc(s).replace(/[^a-z0-9]+/g, ' ').trim();
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const dia = (t) => { const d = new Date(t), z = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()), n = Math.round((z(new Date()) - z(d)) / 864e5); return n === 0 ? 'hoje' : n === 1 ? 'ontem' : `a ${d.getDate()} de ${MESES[d.getMonth()]}${d.getFullYear() === new Date().getFullYear() ? '' : ` de ${d.getFullYear()}`}`; };
const sinal = () => window.dispatchEvent(new CustomEvent('fp-sync', { detail: { stores: ['settings'] } }));

/** Tudo o que está guardado, do mais recente para o mais antigo. `presos`: vieram de uma cópia e só abrem com o código. */
export async function memorias() {
  const r = []; let presos = 0;
  for (const k of (await db.chaves('settings')).filter((x) => String(x).startsWith(P))) try { const v = await db.get('settings', k); if (v?.t) r.push({ k, t: v.t, em: v.em || 0 }); } catch (e) { if (!e.trancado) throw e; presos++; }
  return Object.assign(r.sort((a, b) => b.em - a.em), { presos });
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
  if (L.tiraData(t).date && L.tiraIntervalo(t).start) return { frase: 'lembra-me de ' + t };
  return { t: t.slice(0, MAX) };
}

let pediuTudo = 0; // quando perguntou se apagava tudo
const dito = (m) => `«${m.t}»`, linha = (m) => ({ passo: m.t, b: [{ i: 'x', q: `apaga da memória «${m.t}»`, l: `Esquecer: ${m.t}` }] });
const diz = (ms) => ms.slice(0, 3).map((m, i) => `${i ? 'E ' : 'Disseste-me '}${dia(m.em)}: ${dito(m)}.`).join(' ');
const PRESOS = (n) => (n ? ` Há ${n === 1 ? 'mais uma' : `mais ${n}`} que ${n === 1 ? 'veio' : 'vieram'} de uma cópia de segurança: abre a Saúde ou o Diário com o teu código e pergunta-me outra vez.` : '');

/** Resposta da Angel, { frase } para seguir outro caminho, ou null se não for com a memória. */
export async function falaMemoria(o, L) {
  const g = lerGuardar(o, L), n = chave(o);
  if (g?.frase) return g;
  if (g) {
    if (SEGREDO.test(chave(g.t)) && /\d|\be\b/.test(semAc(g.t))) return { text: 'Isso não guardo: eu respondo sem pedir o código, e quem tivesse o teu telemóvel aberto podia perguntar-me. Guarda-o no gestor de palavras-passe do telemóvel.', go: null };
    const ja = (await memorias()).find((m) => chave(m.t) === chave(g.t)); if (ja) return { text: `Já tinha isso guardado: ${dito(ja)}.`, go: null };
    await comVolta('Guardado na memória da Angel', () => db.set('settings', P + uid(), { t: g.t, em: Date.now() })); sinal();
    return { text: `Fica guardado: «${g.t}». Quando precisares, pergunta-me.`, curto: 'Fica guardado. Quando precisares, pergunta-me.', go: null };
  }
  const pediu = Date.now() - pediuTudo < 6e4; pediuTudo = 0;
  if (pediu && /^nao\b/.test(n)) return { text: 'Está bem, não apaguei nada.', go: null };
  if (/^apaga mesmo tudo da memoria$/.test(n) || pediu && /^(?:sim|apaga|podes)(?: (?:sim|apaga|tudo|podes|apagar|angel))*$/.test(n)) {
    const ks = (await db.chaves('settings')).filter((k) => String(k).startsWith(P)); await comVolta('Memória apagada', async () => { for (const k of ks) await db.del('settings', k); }); sinal();
    return { text: 'Está tudo esquecido. Se te enganaste, diz «anula».', go: null };
  }
  const tudo = TUDO.test(n), ver = LISTA.test(n), t = !tudo && String(o).replace(/[?!.]+$/, '').match(TIRA), perg = PERGUNTA.test(n) || SOBRE.test(n);
  if (!tudo && !ver && !t && !perg) return null;
  const ms = await memorias();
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
