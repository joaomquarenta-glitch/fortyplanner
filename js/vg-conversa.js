// Angel: a continuação de uma conversa. «Que tempo faz hoje?» e a seguir «e amanhã?»; «como ficou o Sporting?» e «e o Porto?»;
// «marca dentista na sexta às 15h» e «afinal é às 16h». A frase curta é completada com a anterior, aqui no aparelho, e segue o caminho de sempre.
import { semAc } from './vg-filmes.js';
import { clubeDito, lerJogo } from './vg-jogos.js';
import { trocaClube } from './vg-clube.js';

const VALE = 5 * 60e3;
let ult = null; // {em, tipo: 'tempo'|'dia'|'jogo'|'evento', ...}
const chave = (s) => semAc(s).replace(/[^a-z0-9]+/g, ' ').trim();
const MOD = /\b(?:em|no|na|de|do) (?:basquetebol|basquete|basket|hoquei(?: em patins)?|andebol|voleibol|volei)\b/;
const DIA = /^(?:(?:para |n?[oa] |em )?(?:hoje|amanha|depois de amanha|(?:proxim[oa] )?(?:segunda|terca|quarta|quinta|sexta|sabado|domingo)(?: feira)?|dia \d{1,2}(?: de [a-z]+)?))$/;
const jogo = (q, c, m) => (q === 'lugar' ? `em que lugar está ${c}` : q === 'ultimo' ? `como ficou ${c}` : q === 'agora' ? `como está ${c}` : `quando joga ${c}`) + (m ? ' ' + m : '');
const nos = (q, m) => (q === 'lugar' ? 'em que lugar estamos' : q === 'ultimo' ? 'como ficámos' : 'quando jogamos') + (m ? ' ' + m : '');

/** A frase completa, ou null se não for a continuação da anterior. */
export function continua(o, agora = Date.now()) {
  if (!ult || agora - ult.em > VALE) return null;
  const t = String(o).replace(/[.!?]+$/, '').trim(), n = chave(t); let m;
  if (ult.tipo === 'evento') {
    if (/^(?:apaga|cancela|desmarca|tira|elimina)(?: (?:isso|isto|esse|essa|este|esta)(?: (?:evento|compromisso|tarefa|marcacao))?| [oa])$/.test(n)) return `apaga ${ult.titulo}`;
    m = t.match(/^(?:(?:n[ãa]o|espera|desculpa|ah|ai)[\s,]+)*(?:(?:mas\s+)?afinal[\s,]+(?:(?:é|era|fica|muda(?:-[oa]|\s+isso)?|passa(?:-[oa]|\s+isso)?)\s+)?|(?:muda|passa|altera|p[õo]e)(?:-[oa]|\s+(?:isso|isto|esse|essa))?\s+(?=para\s|às?\s))(?:para\s+)?(.+)$/i);
    if (m && /\d|\b(?:hoje|amanh[ãa]|segunda|ter[çc]a|quarta|quinta|sexta|s[áa]bado|domingo|meio-dia|semana|uma|duas|tr[êe]s|quatro|cinco|seis|sete|oito|nove|dez|onze)\b/i.test(m[1])) return `muda ${ult.titulo} para ${m[1].replace(/^às\s/i, 'as ').replace(/^à\s/i, 'a ').replace(/^(?:n[oa]|em)\s+/i, '')}`;
    return null;
  }
  const e = n.match(/^e (?:entao |ja agora )?(.+)$/), x = e ? e[1] : '';
  if (x && DIA.test(x)) { const d = t.replace(/^e\s+(?:ent[ãa]o\s+|j[áa] agora\s+)?/i, ''); return ult.tipo === 'tempo' ? `que tempo vai fazer ${d}` : ult.tipo === 'dia' ? `o que tenho ${d.replace(/^para\s+/i, '')}` : null; }
  if (ult.tipo !== 'jogo') return null;
  const c = x && clubeDito(x.replace(/^(?:o|a|do|da|no|na) /, '')); if (c) return jogo(ult.q, c[1], ult.m);
  const r = e ? x : n, q = /^(?:quando|contra quem|a que horas|que dia)(?: e que)? (?:e que )?joga(?: outra vez| a seguir)?$|^(?:qual e )?o proximo(?: jogo)?$/.test(r) ? 'seguinte' : /^como (?:e que )?(?:ficou|foi|correu)(?: o (?:ultimo|jogo))?(?: jogo)?$|^(?:qual foi )?o (?:ultimo(?: jogo)?|resultado)$|^(?:ganhou|perdeu)$/.test(r) ? 'ultimo' : /^(?:em )?que lugar(?: e que)? (?:esta|vai|estamos)$|^(?:na|a) (?:classificacao|tabela)$/.test(r) ? 'lugar' : '';
  return q ? (ult.nos ? nos(q, ult.m) : ult.c ? jogo(q, ult.c, ult.m) : null) : null;
}

/** Guarda do que se acabou de falar. `f` é a frase já completa e `r` a resposta. */
export function lembra(f, r, agora = Date.now()) {
  const n = chave(f), t = String(r?.text || ''); let m; const em = agora;
  if ((m = t.match(/^Marquei na agenda: (.+?), (?:hoje|amanhã|do dia|de |domingo|segunda|terça|quarta|quinta|sexta|sábado)/)) || (m = t.match(/^Ficou na agenda para [^:]*: “(.+?)”/)) || (m = t.match(/^Feito\. Tarefa “(.+?)”/))) { ult = { em, tipo: 'evento', titulo: m[1] }; return; }
  if (r?.espera) return;
  if (/ em Lisboa: /.test(t)) { ult = { em, tipo: 'tempo' }; return; }
  if (/^(?:.{0,60}é feriado: .*)?(?:Hoje|Amanhã|\S+, \d+ de \S+|\S+-feira, \d+ de \S+) (?:tens|não tens|é feriado)/.test(t)) { ult = { em, tipo: 'dia' }; return; }
  const mod = (n.match(MOD) || [''])[0], meu = trocaClube(f, 'o Sporting'), p = lerJogo((meu || f).replace(/[?!.]+$/, '')), sem = p || !mod ? p : lerJogo(chave(meu || f).replace(MOD, '').trim());
  if (sem?.eq && ['seguinte', 'ultimo', 'lugar', 'agora'].includes(sem.q)) { ult = { em, tipo: 'jogo', q: sem.q, c: sem.eq[1], nos: !!meu, m: mod }; return; }
  ult = null;
}
