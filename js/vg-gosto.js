// Angel: os restaurantes e bares de que a pessoa gostou, e os que não quer. «Gostei do restaurante tal», «não me sugiras mais o bar tal»,
// «os meus restaurantes», «esquece o bar tal». Guarda em 'settings' ('sair:<nome>'), por isso passa do telemóvel para o computador.
import { comAnular } from './anular.js';
import { db } from './db.js';
import { ZONA, agora, botoes, chave, ditos, ficha, gostos, maps, mesmo, perguntaMapa } from './vg-sair.js';

const TIPO = [[/^(?:restaurante|tasca|marisqueira|pizzaria|hamburgueria|churrasqueira|cervejaria)\b/i, 'comer'], [/^(?:bar|pub)\b/i, 'copo']];
const OUTRA = /\b(filmes?|s[ée]ries?|livros?|m[úu]sicas?|can[çc][ãõa]\S*|epis[óo]dios?|jogos?|podcasts?|receitas?|fotos?|fotografias?|compras|tarefas?|agenda|notas?|not[íi]cias?)\b/i;
const lista = (xs) => (xs.length < 2 ? xs[0] || '' : xs.slice(0, -1).join(', ') + ' e ' + xs[xs.length - 1]);
const sinal = () => window.dispatchEvent(new CustomEvent('fp-sync', { detail: { stores: ['settings'] } }));

/** { gosto: 1 | -1 | 0, alvo } | { ver: 'comer' | 'copo' | '', gosto } | null */
export function lerGosto(o) {
  const t = String(o).replace(/[?!.]+$/, '').trim(), n = chave(t); let m;
  if (/^(quais sao |diz me |mostra me |mostra |lista |ver )?(os |as )?(meus|minhas) (restaurantes|bares|sitios|tascas)( favoritos| preferidos| guardados)?$/.test(n) || /^(quais sao |diz me |mostra me |mostra |que )?(os )?(restaurantes|bares|sitios) (que )?(eu )?(ja )?(guardei|gostei|gosto|favoritos|preferidos|guardados|tenho guardados)$/.test(n) || /^de que (restaurantes|bares|sitios) (e que )?(eu )?(gostei|gosto)$/.test(n)) return { ver: /\bbares\b/.test(n) ? 'copo' : /\b(restaurantes|tascas)\b/.test(n) ? 'comer' : '', gosto: 1 };
  if (/^(quais sao |diz me |mostra me |mostra |que )?(os )?(restaurantes|bares|sitios) (que )?(eu )?nao (quero|gosto|gostei)$/.test(n)) return { ver: /\bbares\b/.test(n) ? 'copo' : /\brestaurantes\b/.test(n) ? 'comer' : '', gosto: -1 };
  if (OUTRA.test(t)) return null;
  if ((m = t.match(/^(?:eu\s+)?(?:n[ãa]o\s+gost(?:ei|o)(?:\s+(?:nada|muito))?|detestei|odiei|n[ãa]o\s+quero(?:\s+(?:mais|ir|voltar))*|nunca\s+mais(?:\s+(?:quero|me)\b)?(?:\s+(?:ir|voltar|sugiras|digas))?|n[ãa]o\s+(?:me\s+)?(?:voltes\s+a\s+)?(?:sugiras|sugerir|recomendes|recomendar|digas|dizer)(?:-me)?(?:\s+mais)?)\s+(.+)$/i))) return { gosto: -1, alvo: m[1] };
  if ((m = t.match(/^(?:eu\s+)?(?:gost(?:ei|o)|adorei|adoro)(?:\s+(?:muito|imenso|bastante|tanto|mesmo))*\s+(?=d[eoa]s?\s|dess[ea]|dest[ea]|«|o\s|a\s)(.+)$/i)) || (m = t.match(/^(?:guarda|p[õo]e|junta|mete|adiciona)\s+(.+?)\s+n[oa]s\s+(?:meus\s+)?(?:favorit|preferid)[oa]s$/i))) return { gosto: 1, alvo: m[1] };
  if ((m = t.match(/^(?:esquece|apaga|tira|remove)\s+(.+?)(?:\s+d[oa]s\s+(?:meus\s+)?(?:favorit[oa]s|preferid[oa]s|sítios|restaurantes|bares))?$/i))) return { gosto: 0, alvo: m[1] };
  return null;
}
const ORD = [/^primeir[oa]$/, /^segund[oa]$/, /^terceir[oa]$/];

/** Acha o sítio de que se fala: na última lista, nos guardados, ou pelo nome dito. */
async function acha(alvo, gosto) {
  let a = alvo.replace(/^(?:ao?|à|de|d[oa]s?|n[oa]s?|o|a)\s+/i, '').trim(), zona = '';
  const g = await gostos(), l = ditos(), tres = agora(), n = chave(a);
  const i = ORD.findIndex((r) => r.test(n)); if (i >= 0) return tres[i] || null; if (/^ultim[oa]$/.test(n)) return tres.at(-1) || null;
  if (/^(dess[ea]|dest[ea]|ess[ea]|est[ea])( sitio| restaurante| bar)?$/.test(chave(alvo))) return tres.length === 1 ? tres[0] : { qual: true };
  const quem = (nome) => [...tres].reverse().find((x) => mesmo(x.nome, nome)) || [...l].reverse().find((x) => mesmo(x.nome, nome)) || g.find((x) => mesmo(x.nome, nome));
  a = a.replace(/[«»"“”]/g, '').trim(); let x = quem(a); if (x) return x;
  const z = Object.keys(ZONA).sort((p, q) => q.length - p.length).find((k) => new RegExp(` (?:em|no|na|nos|nas|do|da|de) ${k}$`).test(chave(a)));
  if (z) { zona = z; a = a.split(/\s+/).slice(0, -(z.split(' ').length + 1)).join(' '); x = quem(a); if (x) return x; }
  // Um bocado do nome chega, se só um dos ditos ou guardados o tiver.
  const c = chave(a), parecidos = [...new Map([...g, ...tres].filter((y) => c.length > 3 && (' ' + chave(y.nome) + ' ').includes(' ' + c + ' ')).map((y) => [chave(y.nome), y])).values()]; if (parecidos.length === 1) return parecidos[0];
  if (!gosto) return null;
  const tipo = TIPO.find(([r]) => r.test(a))?.[1] || '';
  if (/^(?:um|uma|uns|umas|nada|ir|comer|jantar|almo[çc]ar|beber|sair|esse|essa|isso|isto|ti|mim|que)\b/i.test(a)) return null;
  let nome = a.replace(/^restaurante\s+/i, '').replace(/^bar\s+(?=\S)/, ''); if (!nome) return null;
  if (!tipo && !/^[A-ZÁÉÍÓÚÂÊÔÃÕÇ0-9]/.test(nome)) return null; // «gostei do dia de hoje» não é um sítio
  nome = nome.split(' ').map((w, j) => (j && /^(d[aeo]s?|e|o|a|os|as|em|com|no|na)$/i.test(w) ? w : w.charAt(0).toUpperCase() + w.slice(1))).join(' ').slice(0, 80);
  return { nome, tipo, zona, novo: true };
}

// Com o nome dito de cabeça, vai buscar rua, cozinha e horário ao mapa. Só sai o nome do sítio. Sem rede, fica como está.
async function completa(k, nome) {
  try {
    const re = chave(nome).split(' ').map((w) => [...w].map((c) => (/[aeiouc]/.test(c) ? '.' : c)).join('')).join('.{1,3}');
    const xs = (await perguntaMapa(`[out:json][timeout:15];nwr["amenity"~"^(restaurant|bar|pub|cafe|fast_food|biergarten)$"]["name"~"${re}",i](around:15000,38.7139,-9.1440);out center 20;`, 15000)).filter((t) => t.name && mesmo(t.name, nome));
    const v = await db.get('settings', k); if (xs.length !== 1 || !v) return; const f = ficha(xs[0]);
    await db.set('settings', k, { ...v, rua: v.rua || f.rua, coz: f.coz, cozq: f.cozq, h: f.h, la: f.la, lo: f.lo }); sinal();
  } catch (e) { /* o nome já ficou guardado */ }
}

/** Resposta da Angel, ou null se a frase não for sobre os sítios da pessoa. */
export async function falaGosto(o) {
  const p = lerGosto(o); if (!p) return null;
  if (p.ver !== undefined) {
    const xs = (await gostos()).filter((x) => x.gosto === p.gosto && (!p.ver || x.tipo === p.ver)).sort((a, b) => (b.em || 0) - (a.em || 0)), oque = p.ver === 'copo' ? 'bares' : p.ver === 'comer' ? 'restaurantes' : 'sítios';
    if (!xs.length) return { text: p.gosto > 0 ? `Ainda não tens ${oque} guardados. Diz, por exemplo: «gostei do restaurante», e o nome.` : `Não há ${oque} que não queiras.`, go: null };
    return { text: `${p.gosto > 0 ? `Dos ${oque} de que gostaste tens` : `Não te sugiro`} ${lista(xs.slice(0, 6).map((x) => x.nome))}${xs.length > 6 ? `, e mais ${xs.length - 6} na lista` : ''}.`, go: null,
      links: xs.slice(0, 30).map((x) => ({ t: x.nome, u: maps([x.nome, x.rua, x.la || x.zona ? '' : 'Lisboa', x.zona].filter(Boolean).join(', ')), b: [{ i: 'x', q: `esquece «${x.nome}»`, l: `Tirar da lista: ${x.nome}` }] })) };
  }
  const x = await acha(p.alvo, p.gosto); if (!x) return null;
  if (x.qual) return { text: 'De qual falas? Diz o nome, ou «o primeiro», «o segundo» ou «o terceiro».', go: null, links: await botoes() };
  const k = 'sair:' + chave(x.nome), ja = (await gostos()).find((y) => mesmo(y.nome, x.nome)), daLista = agora().some((y) => mesmo(y.nome, x.nome));
  const links = daLista ? await botoes() : undefined;
  if (!p.gosto) {
    if (!ja) return null; await comAnular('Tirado dos teus sítios', () => db.del('settings', ja.k)); sinal();
    return { text: `Está esquecido. O ${x.nome} volta a ser um sítio como os outros.`, go: null, links: daLista ? await botoes() : undefined };
  }
  if (x.novo && !x.tipo) { const v = p.gosto > 0 ? 'gostei do' : 'não gostei do'; return { text: `O ${x.nome} é um restaurante ou um bar?`, go: null, links: [{ t: 'Restaurante', q: `${v} restaurante ${x.nome}` }, { t: 'Bar', q: `${v} bar ${x.nome}` }] }; }
  const { novo, o: _o, s: _s, k: _k, ...dados } = { ...ja, ...x }, kk = ja?.k || k;
  await comAnular(p.gosto > 0 ? 'Guardado nos teus sítios' : 'Não volta a ser sugerido', () => db.set('settings', kk, { ...dados, gosto: p.gosto, em: Date.now() })); sinal();
  if (novo) completa(kk, x.nome);
  return { text: p.gosto > 0 ? `Guardei. O ${x.nome} passa a aparecer primeiro quando me pedires ${dados.tipo === 'copo' ? 'um sítio para beber um copo' : 'um restaurante'} por essa zona.` : `Está bem, não te volto a sugerir o ${x.nome}.`, go: null, links: links && await botoes() };
}
