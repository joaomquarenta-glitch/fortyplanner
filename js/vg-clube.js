// Angel: o clube (ou os clubes) da pessoa. «Eu sou do Sporting e do Oriental» guarda-os em 'settings' ('angel:clube'); depois basta «quando jogamos», «ganhámos?»
// ou «a minha equipa». Aqui a frase só é trocada pelo nome do clube: quem responde é o vg-jogos.js ou o vg-modal.js.
import { comAnular } from './anular.js';
import { db } from './db.js';
import { semAc } from './vg-filmes.js';
import { CMD, clubesEm } from './vg-jogos.js';

const CHAVE = 'angel:clube';
const chave = (s) => semAc(s).replace(/[^a-z0-9]+/g, ' ').trim();
const MOD = String.raw`(?: (?:em|no|na|ao|de) (?:futebol|basquetebol|basquete|basket|hoquei(?: em patins)?|andebol|voleibol|volei))?`;
const QD = String.raw`(?: (?:hoje|amanha|ontem|esta semana))?`;
const MINHA = /\b(?:a (?:minha|nossa) equipa|o (?:meu|nosso) clube|as minhas equipas|os meus clubes)\b/, DA = /\b(?:da (?:minha|nossa) equipa|do (?:meu|nosso) clube|das minhas equipas|dos meus clubes)\b/;
// Só frases inteiras: «quando jogamos às cartas» não é sobre o clube.
const NOS = [
  [new RegExp(`^(quando|a que horas|que horas|contra quem|com quem|que dia)(?: e que)? (?:nos )?jogamos(${MOD}${QD})$`), (m, c) => `${m[1]} joga ${c}${m[2]}`],
  [new RegExp(`^jogamos(${MOD}) (hoje|amanha|esta semana)$`), (m, c) => `quando joga ${c}${m[1]}`],
  [new RegExp(`^(?:como|quanto)(?: e que)? (?:nos )?ficamos(${MOD}${QD})$`), (m, c) => `como ficou ${c}${m[1]}`],
  [new RegExp(`^(ganhamos|perdemos|empatamos)(${MOD}${QD})$`), (m, c) => `como ficou ${c}${m[2]}`],
  [new RegExp(`^em que (lugar|posicao)(?: e que)? (?:nos )?(?:estamos|vamos)(${MOD})$`), (m, c) => `em que ${m[1]} esta ${c}${m[2]}`]
];
const NOSSO = new RegExp(`^(?:quando|qual|a que horas) e o (?:nosso|meu) proximo jogo(${MOD})$`);

/** A frase com o nome do clube no lugar de «nós» ou «a minha equipa», ou null se não falar dele. */
export function trocaClube(o, nome) {
  const n = chave(o); let m;
  for (const [re, f] of NOS) if ((m = n.match(re))) return f(m, nome);
  if ((m = n.match(NOSSO))) return `quando joga ${nome}${m[1]}`;
  if (!/\b(joga|jogou|jogos?|ficou|resultado|ganhou|perdeu|empatou|lugar|posicao|pontos|classificacao|esta a (ganhar|perder)|como (esta|vai))\b/.test(n)) return null;
  return MINHA.test(n) ? n.replace(MINHA, nome) : DA.test(n) ? n.replace(DA, 'd' + nome) : null;
}

const lista = (xs) => (xs.length < 2 ? xs[0] || '' : xs.slice(0, -1).join(', ') + ' e ' + xs[xs.length - 1]);
const DIZ = /^(?:(?:ola|olha|e|mas|ja te disse que|ja disse que) )*(?:eu )?(?:tambem )?(?:sou|torco|apoio)(?: tambem)? (?:(?:um |uma )?(?:grande )?(?:adept[oa]|soci[oa]|fa|ferrenh[oa]) )?(?:do|da|dos|pelo|pela|o|a|sportinguista|benfiquista|portista)\b|^(?:o meu clube|a minha equipa|os meus clubes|as minhas equipas)(?: de futebol)? (?:e|sao)\b/;
const QUAIS = /^(?:(?:tu |ja |ainda )*(?:sabes|conheces|lembras te|lembras|diz me|diz) )?(?:(?:qual|quais) (?:e que )?(?:e|sao) |de )?(?:o meu clube|os meus clubes|a minha equipa|as minhas equipas|que clubes? (?:e que )?(?:eu )?(?:sou|tenho|apoio)|que equipas? (?:e que )?(?:eu )?(?:sou|tenho|apoio)|quem (?:e que )?(?:eu )?sou adept[oa])(?: de futebol| do coracao| favorit[oa]s?| preferid[oa]s?)*(?: (?:e|sao) (?:qual|quais))?$/;
let perguntou = 0; // quando a Angel perguntou o clube
const EM_MOD = /\b(basquetebol|basquete|basket|hoquei|andebol|voleibol|volei)\b/;

/** { text } se for para responder já, { frases } (uma por clube) se for uma pergunta sobre os clubes da pessoa, ou null. */
export async function falaClube(o) {
  const n = chave(o); if (CMD.test(n)) return null;
  const meus = (await db.get('settings', CHAVE)) || [], pediu = Date.now() - perguntou < 6e4; perguntou = 0;
  const ditos = clubesEm(n), diz = DIZ.test(n) && !/\bsou do contra\b/.test(n), quer = /\b(?:qual|quais|que clubes?|que equipas?|sabes|conheces|lembras|quem)\b/.test(n);
  // «Sou do Sporting e do Oriental», «os meus clubes são…», «sou sportinguista», ou só os nomes, depois de a Angel perguntar.
  if (ditos.length && (diz && !quer || pediu && n.split(' ').length <= 12)) {
    const l = [...new Set([...(/\btambem\b/.test(n) ? meus : []), ...ditos])].slice(0, 4);
    await comAnular(l.length > 1 ? 'Clubes guardados' : 'Clube guardado', () => db.set('settings', CHAVE, l)); window.dispatchEvent(new CustomEvent('fp-sync', { detail: { stores: ['settings'] } }));
    import('./jogos-agenda.js').then((m) => m.atualizaJogos({ ja: true })).catch(() => {});
    return { text: `Fica guardado: ${l.length > 1 ? 'as tuas equipas são' : 'a tua equipa é'} ${lista(l)}. Agora basta perguntares «quando jogamos?» ou «ganhámos?».${l.some((c) => c !== 'o Oriental') ? ' Os próximos jogos entram sozinhos no calendário.' : ''}`, go: null };
  }
  if (QUAIS.test(n)) { if (!meus.length) perguntou = Date.now(); return { text: meus.length ? `${meus.length > 1 ? 'As tuas equipas são' : 'A tua equipa é'} ${lista(meus)}.` : 'Ainda não me disseste. De que clubes és?', go: null, pergunta: !meus.length }; }
  if (!trocaClube(o, 'x')) return null;
  if (!meus.length) perguntou = Date.now();
  // Nas outras modalidades só conta o primeiro clube.
  return meus.length ? { frases: (EM_MOD.test(n) ? meus.slice(0, 1) : meus).map((c) => trocaClube(o, c)) } : { text: 'De que clube és? Só preciso de saber uma vez.', go: null, pergunta: true };
}

/** Junta as respostas de vários clubes: diz só as que trazem notícias, e deixa as ligações de todas. */
export function juntaClubes(rs) {
  const l = rs.filter(Boolean); if (l.length < 2) return l[0] || null; const com = l.filter((r) => !r.vazio), vis = new Set();
  return { text: (com.length ? com : l).map((r) => r.text).join(' '), go: null, links: l.flatMap((r) => r.links || []).filter((x) => !vis.has(x.u) && vis.add(x.u)) };
}

/** «Fala-me do meu clube»: para a inteligência, com o nome no lugar. */
export async function nomeiaClube(o) {
  const n = chave(o); if (!MINHA.test(n) && !DA.test(n)) return o; const c = (await db.get('settings', CHAVE)) || []; if (!c.length) return o;
  return o.replace(/\bd(?:a minha equipa|o meu clube|as minhas equipas|os meus clubes)(?![a-zà-ÿ])/gi, 'd' + c[0]).replace(/(^|\s)(?:a minha equipa|o meu clube|as minhas equipas|os meus clubes)(?![a-zà-ÿ])/gi, '$1' + c[0]);
}
