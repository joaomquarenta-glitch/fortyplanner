// Angel: o clube (ou os clubes) da pessoa. «Eu sou do Sporting e do Oriental» guarda-os em 'settings' ('angel:clube'); depois basta «quando jogamos», «ganhámos?»
// ou «a minha equipa». Aqui a frase só é trocada pelo nome do clube: quem responde é o vg-jogos.js ou o vg-modal.js.
import { comAnular } from './anular.js';
import { db } from './db.js';
import { semAc } from './vg-filmes.js';
import { CMD, clubeDito } from './vg-jogos.js';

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
const EM_MOD = /\b(basquetebol|basquete|basket|hoquei|andebol|voleibol|volei)\b/;

/** { text } se for para responder já, { frases } (uma por clube) se for uma pergunta sobre os clubes da pessoa, ou null. */
export async function falaClube(o) {
  const n = chave(o); if (CMD.test(n)) return null;
  const m = n.match(/^(?:eu )?(tambem )?(?:(?:sou|torco)( tambem)?(?: (?:adept[oa]|soci[oa]))? (?:do|da|pelo|pela)|(?:a minha equipa|o meu clube) e [oa]) (.+)$/), meus = (await db.get('settings', CHAVE)) || [];
  const ditos = m ? m[3].split(/ e (?:tambem )?(?:(?:do|da|pelo|pela|o|a) )?/).map((x) => clubeDito(x)?.[1]) : [];
  if (ditos.length && ditos.every(Boolean)) {
    const l = [...new Set([...(m[1] || m[2] ? meus : []), ...ditos])].slice(0, 4);
    await comAnular(l.length > 1 ? 'Clubes guardados' : 'Clube guardado', () => db.set('settings', CHAVE, l)); window.dispatchEvent(new CustomEvent('fp-sync', { detail: { stores: ['settings'] } }));
    return { text: `Fica guardado: ${l.length > 1 ? 'as tuas equipas são' : 'a tua equipa é'} ${lista(l)}. Agora basta perguntares «quando jogamos?» ou «ganhámos?».`, go: null };
  }
  if (/^(?:qual e |quais sao )?(?:a minha equipa|o meu clube|as minhas equipas|os meus clubes)$|^de que (?:clubes?|equipas?) (?:e que )?(?:eu )?sou$/.test(n)) return { text: meus.length ? `${meus.length > 1 ? 'As tuas equipas são' : 'A tua equipa é'} ${lista(meus)}.` : 'Ainda não sei. Diz «eu sou do», e o nome do clube.', go: null };
  if (!trocaClube(o, 'x')) return null;
  // Nas outras modalidades só conta o primeiro clube.
  return meus.length ? { frases: (EM_MOD.test(n) ? meus.slice(0, 1) : meus).map((c) => trocaClube(o, c)) } : { text: 'De que clube és? Diz «eu sou do», e o nome. Só preciso de saber uma vez.', go: null };
}

/** Junta as respostas de vários clubes: diz só as que trazem notícias, e deixa as ligações de todas. */
export function juntaClubes(rs) {
  const l = rs.filter(Boolean); if (l.length < 2) return l[0] || null; const com = l.filter((r) => !r.vazio), vis = new Set();
  return { text: (com.length ? com : l).map((r) => r.text).join(' '), go: null, links: l.flatMap((r) => r.links || []).filter((x) => !vis.has(x.u) && vis.add(x.u)) };
}
