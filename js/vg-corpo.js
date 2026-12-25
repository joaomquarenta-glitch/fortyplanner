// Angel: «hoje pesei 104», «bebi dois copos de água», «dormi 7 horas e meia», «caminhei 20 minutos». Percebe-se tudo no aparelho.
// O peso vai para o Gold 80 (loja da Saúde, cifrada). Com ela trancada fica só na memória até a pessoa abrir com o código.
// Água, sono e movimento vão para 'corpo:AAAA-MM-DD', o mesmo registo dos cartões do Início (água em copos de 250 ml).
import { db } from './db.js';

const p2 = (n) => String(n).padStart(2, '0'), keyOf = (d) => d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate());
const diaK = (menos = 0) => { const d = new Date(); d.setDate(d.getDate() - menos); return keyOf(d); };
const pt = (n, c = 2) => String(Math.round(n * 10 ** c) / 10 ** c).replace('.', ',');
const VAL = { um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10, onze: 11, doze: 12, treze: 13, catorze: 14, quinze: 15, dezasseis: 16, dezassete: 17, dezoito: 18, dezanove: 19, vinte: 20, trinta: 30, quarenta: 40, cinquenta: 50, sessenta: 60, setenta: 70, oitenta: 80, noventa: 90, cem: 100, cento: 100, duzentos: 200, duzentas: 200, trezentos: 300, trezentas: 300, quinhentos: 500, quinhentas: 500, mil: 1000 };

/** Texto sem acentos e com os números em algarismos: «cento e quatro vírgula cinco» dá «104.5». */
export function emNumeros(frase) {
  let t = ' ' + String(frase).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\bd?a meia[- ]noite\b/g, 'das 0').replace(/\bao meio[- ]dia\b/g, 'as 12').replace(/(\d)\s?h\s?(\d\d)\b/g, '$1 horas e $2').replace(/(\d):(\d\d)\b/g, '$1 horas e $2').replace(/(\d),(\d)/g, '$1.$2').replace(/[!?;,«»"]|\.(?!\d)/g, ' ').replace(/(\d)([a-z])/g, '$1 $2').replace(/\s+/g, ' ') + ' ';
  const pal = t.trim().split(' '), sai = [];
  for (let i = 0; i < pal.length; i++) {
    if (!(pal[i] in VAL)) { sai.push(pal[i]); continue; }
    let v = VAL[pal[i]], ult = v;
    // «vinte e cinco» é 25, mas «sete e trinta» são dois números: cada parte tem de caber dentro da anterior.
    for (;;) { const e = pal[i + 1] === 'e' ? 2 : 1, x = VAL[pal[i + e]]; if (x && (ult >= 100 ? x < 100 : ult >= 20 ? x < 10 : false)) { v += x; ult = x; i += e; } else break; }
    sai.push(String(v));
  }
  return ' ' + sai.join(' ').replace(/(\d+) (?:virgula|ponto) (\d+)/g, '$1.$2').replace(/(\d+) e mei[oa]\b(?! (?:hora|litro|copo))/g, '$1.5') + ' ';
}
const N = '(\\d+(?:\\.\\d+)?)';
const horasDe = (t) => { // «7 horas e 20 minutos», «7.5 horas», «7 horas e meia», «mei hora», «40 minutos»
  let m = t.match(new RegExp(`${N} (?:horas?|h)\\b(?: e (?:(meia)|(\\d{1,2}))\\b| (\\d{1,2}) min)?`)); if (m) return Number(m[1]) + (m[2] ? 0.5 : Number(m[3] || m[4] || 0) / 60);
  if (/\bmeia hora\b/.test(t)) return 0.5; if (/\b(?:3|tres) quartos de hora\b/.test(t)) return 0.75; if (/\bquarto de hora\b/.test(t)) return 0.25;
  m = t.match(new RegExp(`${N} (?:minutos?|min)\\b`)); return m ? Number(m[1]) / 60 : null;
};

/** {q: 'peso'|'agua'|'sono'|'mov', v, menos} | {q, falta: texto} | {q: 'peso', ver: true} | null quando não é nada disto. */
export function lerCorpo(frase) {
  const t = emNumeros(frase), menos = /\bontem\b/.test(t) && !/\banteontem\b/.test(t) ? 1 : 0;
  if (/\b(?:lembra|lembrete|tarefa|marca|agenda|amanha|procura|anteontem|vou|quero|devo|posso|preciso|nao)\b/.test(t)) return null;
  const mp = t.match(/\b(?:pesei|o meu peso|meu peso|regista(?:r)? (?:o )?peso|a balanca)\b/) || (/\b(?:estou|eu peso|peso) (?:com |hoje )?\d/.test(t) && /\b(?:kg|quilos?|kilos?)\b/.test(t));
  if (mp) {
    if (/\b(?:quanto|qual|quando)\b/.test(t)) return { q: 'peso', ver: true };
    const m = t.replace(/\b\d+ (?:dias?|semanas?|mes(?:es)?)\b/g, ' ').match(new RegExp(`${N}(?: (?:kg|quilos?|kilos?))?(?: e (?:(meio)\\b|(\\d{1,3})(?: (?:gramas?|g))?\\b))?`));
    if (!m) return { q: 'peso', falta: 'Quantos quilos? Diz, por exemplo: hoje pesei 92 vírgula 5.' };
    const g = m[3] ? (Number(m[3]) < 10 && !/gramas?|\bg\b/.test(t) ? Number(m[3]) / 10 : Number(m[3]) / 1000) : 0, v = Math.round((Number(m[1]) + (m[2] ? 0.5 : g)) * 10) / 10;
    return v >= 35 && v <= 300 ? { q: 'peso', v, menos } : { q: 'peso', falta: `Ouvi ${pt(v)} quilos, e isso não pode ser. Repete só o número, por exemplo: hoje pesei 92 vírgula 5.` };
  }
  if (/\b(?:bebi|tomei)\b|\b(?:regista|junta|acrescenta|mais)\b.*\bagua\b/.test(t) && /\bagua\b/.test(t) && !/\b(?:gastei|paguei|comprei|comprimidos?)\b/.test(t)) {
    const a = t.replace(/ (?:de )?agua\b/g, '').replace(/(^|\D) litro e meio\b/, '$1 1 litro e meio'), tam = a.match(new RegExp(`(?:${N} )?(?:garrafas?|copos?|canecas?|garrafoes)? ?(?:de )?(?:${N}|(meio)|(quarto de)) (litros?|l|dl|cl|ml|mililitros?|centilitros?)\\b(?: e (?:(meio)|(\\d{2,3})))?`));
    let ml = null;
    if (tam) { const un = tam[5], k = /^(?:litros?|l)$/.test(un) ? 1000 : un === 'dl' ? 100 : /^c/.test(un) ? 10 : 1, n = tam[3] ? 0.5 : tam[4] ? 0.25 : Number(tam[2]); ml = (tam[1] && /garraf|copo|caneca/.test(tam[0]) ? Number(tam[1]) : 1) * (n + (tam[6] ? 0.5 : 0)) * k + (tam[7] && k === 1000 ? Number(tam[7]) : 0); }
    else { const c = a.match(new RegExp(`(?:${N}|(meio)) copos?\\b`)); if (c) ml = (c[2] ? 0.5 : Number(c[1])) * 250; }
    if (!ml) return { q: 'agua', falta: 'Quanta água? Diz, por exemplo: bebi dois copos de água, ou bebi meio litro de água.' };
    return ml <= 5000 ? { q: 'agua', v: Math.round(ml) / 250, menos } : { q: 'agua', falta: `Ouvi ${pt(ml / 1000)} litros. Se foi engano, repete.` };
  }
  if (/\bdormi\b/.test(t)) {
    const H = '(\\d{1,2}(?:\\.5)?)(?: ?h(?:oras?)?\\b)?(?: e (\\d{1,2})\\b)?', de = t.match(new RegExp(`\\bd(?:as?|esde as?) ${H} (?:ate )?(?:as?|ao) ${H}`));
    let h; if (de) { const hr = (a, b) => Number(a) + Number(b || 0) / 60; h = (hr(de[3], de[4]) - hr(de[1], de[2]) + 24) % 24; if (h > 14) h -= 12; } else h = horasDe(t) ?? (t.match(/\bdormi (?:so |quase |umas )?(\d{1,2}(?:\.5)?) $/) || [])[1];
    if (h == null) return null; h = Math.round(Number(h) * 100) / 100;
    return h > 0 && h <= 14 ? { q: 'sono', v: h, menos } : { q: 'sono', falta: 'Não percebi quantas horas foram. Diz, por exemplo: dormi 7 horas e meia.' };
  }
  if (/\b(?:caminhei|andei|passeei)\b/.test(t) && !/\b(?:carro|autocarro|metro|comboio|taxi|uber)\b/.test(t)) { const h = horasDe(t); return h > 0 && h <= 12 ? { q: 'mov', v: Math.round(h * 60), menos } : null; }
  return null;
}

let espera = null, ultimo = null, duvida = null; // espera = peso por guardar; ultimo = para «anula»; duvida = número que pareceu estranho
/** Quando foi o último registo que se pode anular (0 se nenhum). */
export const ultimoCorpo = () => ultimo?.em || 0;
const avisa = (s) => window.dispatchEvent(new CustomEvent('fp-sync', { detail: { stores: [s] } }));
const horasTxt = (h) => { const m = Math.round(h * 60), a = Math.floor(m / 60), b = m % 60; return [a && `${a} ${a === 1 ? 'hora' : 'horas'}`, b && `${b} ${b === 1 ? 'minuto' : 'minutos'}`].filter(Boolean).join(' e '); };

async function guardaPeso({ v, date }) {
  const rows = (await db.all('saude')).filter(([k]) => String(k).startsWith('gold:')), k = 'gold:peso:' + date;
  if (!rows.some(([x]) => x === 'gold:perfil')) return { text: 'Primeiro diz-me quem és no Gold 80. Leva um minuto, e o peso de hoje fica logo lá.', go: '#/gold' };
  const antes = rows.filter(([x]) => x.startsWith('gold:peso:') && x < k).sort((a, b) => a[0].localeCompare(b[0])).at(-1)?.[1]?.kg, ja = rows.find(([x]) => x === k)?.[1] ?? null, ref = antes ?? ja?.kg;
  // «104» e «140» soam parecidos: uma diferença grande só entra se for repetida.
  if (ref && Math.abs(v - ref) > Math.max(5, ref * 0.06) && !(duvida?.v === v && Date.now() - duvida.em < 180000)) { duvida = { v, em: Date.now() }; return { text: `Ouvi ${pt(v)} quilos, e da última vez eram ${pt(ref)}. Se está certo, repete a frase.` }; }
  duvida = null; await db.set('saude', k, { ...ja, kg: v, type: 'gold' }); ultimo = { s: 'saude', k, antes: ja, em: Date.now() };
  const d = antes ? Math.round((antes - v) * 10) / 10 : 0;
  return { text: `Guardei ${pt(v)} quilos${date === diaK() ? '' : ', de ontem'}. ${d > 0 ? `São menos ${pt(d)} do que da última vez. ` : d < 0 ? 'Uns quilos a mais ou a menos entre dias são só água. ' : ''}Obrigado por apareceres.` };
}
/** O Gold 80 chama isto ao abrir com o código: guarda o peso que ficou à espera (até 10 minutos). */
export async function pesoEmEspera() { const x = espera; espera = null; return x && Date.now() - x.em < 600000 ? guardaPeso(x) : null; }

export async function falaCorpo(frase) {
  const n = emNumeros(frase).trim();
  if (/^(?:anula|desfaz|enganei-me|engano)(?: (?:isso|isto|o ultimo|o peso|a agua|o sono))?$/.test(n)) {
    if (espera) { espera = null; return { text: 'Está bem, não guardo.' }; }
    if (!ultimo || Date.now() - ultimo.em > 600000) return { text: 'Não tenho nada para anular.' };
    const u = ultimo; try { if (u.antes) await db.set(u.s, u.k, u.antes); else await db.del(u.s, u.k); } catch (e) { return { text: 'O Gold 80 já está trancado. Abre-o e apaga a pesagem em Progresso.', go: '#/gold' }; }
    ultimo = null; avisa(u.s); return { text: 'Anulado. Ficou como estava.' };
  }
  const x = lerCorpo(frase); if (!x) return null; if (x.falta) return { text: x.falta };
  if (x.q === 'peso') {
    const { isUnlocked } = await import('./lock.js');
    if (x.ver) return { text: 'O teu peso está no Gold 80, em Progresso.', go: '#/gold' };
    const p = { v: x.v, date: diaK(x.menos), em: Date.now() };
    if (isUnlocked()) { try { const r = await guardaPeso(p); avisa('saude'); return r; } catch (e) { if (!e.trancado) throw e; } }
    espera = p; return { text: `Ouvi ${pt(x.v)} quilos. Abre o Gold 80 com o código e eu guardo.`, go: '#/gold' };
  }
  const k = 'corpo:' + diaK(x.menos), ja = (await db.get('settings', k)) || null, c = { agua: 0, sono: 0, mov: 0, passos: 0, ...ja }, quando = x.menos ? ' ontem' : ' hoje';
  if (x.q === 'sono') c.sono = x.v; else c[x.q] = Math.round((c[x.q] + x.v) * 1000) / 1000;
  if (c.agua > 30 || c.mov > 1440) return { text: x.q === 'agua' ? 'Isso passava os 7 litros e meio num dia. Não guardei.' : 'Um dia só tem 24 horas. Não guardei.' };
  await db.set('settings', k, c); ultimo = { s: 'settings', k, antes: ja, em: Date.now() }; avisa('settings');
  const M = { agua: 8, ...(await db.get('settings', 'corpo-metas')) }, L = (q) => { const l = q * 0.25; return l < 1 ? `${Math.round(l * 1000)} mililitros` : `${pt(l)} ${l < 2 ? 'litro' : 'litros'}`; };
  if (x.q === 'agua') return { text: `Juntei ${L(x.v)} de água. ${x.menos ? 'Ontem ficaste' : 'Hoje já vais'} em ${L(c.agua)}${!x.menos && c.agua >= M.agua ? ', a meta está cumprida' : ''}.` };
  return { text: x.q === 'sono' ? `Registei ${horasTxt(x.v)} de sono${x.menos ? ' de ontem' : ''}.` : `Juntei ${horasTxt(x.v / 60)} de movimento${quando}.` };
}
