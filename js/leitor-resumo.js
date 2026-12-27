// Leitor dos Livros · «A história até aqui». O texto lido vai aos bocados a uma IA grátis (função planner-resumo) e cada resumo fica guardado
// com o livro. Os clássicos são de todos. Nos ficheiros da pessoa só se usam servidores que não guardam nada, salvo se ela aceitar outros.
import { callFunction } from './sync.js';
const es = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
const PALAVRAS = 4000, MIN = 150, SEGUIDOS = 4;
const feito = ({ S }) => (S.rs || []).at(-1)?.z ?? -1;

export function resumoHtml(o, { a, msg, aberto } = {}) {
  const { S, u, cap } = o, rs = (S.rs || []).filter((r) => r.a <= u), falta = u - feito(o); let ant = '';
  const lista = rs.map((r) => { const t = cap(r.a).t, h = t === ant ? '' : `<h3>${es(t)}</h3>`; ant = t; return h + `<p>${es(r.t)}</p>`; }).join('');
  const bot = a ? `<p class="le-m" role="status">${a}</p>` : falta >= MIN ? `<div class="le-lin"><button class="le-go" data-rsmais="1">${rs.length ? 'Juntar o que li depois' : 'Fazer o resumo'}</button>${aberto ? '<button class="le-bt" data-rsmais="aberto">Usar outros servidores</button>' : ''}</div>` : '';
  return `<p class="le-m">${rs.length ? 'Vai só até à página onde estás. Escrito por uma IA grátis, pode ter falhas.' : falta < MIN ? 'Ainda agora começaste.' : 'Resume só o que já leste, até à página onde estás.'}</p>${lista}${msg ? `<p>${es(msg)}</p>` : ''}${bot}`;
}

const ERRO = { 401: 'Para isto preciso que entres na sincronização, em Definições.', 429: 'A IA grátis está cheia neste momento. Tenta daqui a um bocado.', 409: 'Agora não há nenhum servidor grátis que garanta que não guarda o texto. Podes tentar mais tarde, ou usar outros, que podem guardar este excerto.' };
export async function continuaResumo(o, mostra, vivo, grava) {
  const { S, W, u } = o; S.rs = S.rs || [];
  for (let k = 0; k < SEGUIDOS; k++) {
    const a = feito(o) + 1; if (u - a + 1 < MIN) break; let z = Math.min(u, a + PALAVRAS - 1); while (z < u && z > a + PALAVRAS * .8 && !/[.!?…]["»”]?$/.test(W[z])) z--;
    mostra({ a: `A ler o que já leste: ${Math.min(99, Math.round(a / Math.max(1, u) * 100))}%. Pode demorar um minuto.` });
    try { const r = await callFunction('planner-resumo', { texto: W.slice(a, z + 1).join(' '), titulo: o.titulo, antes: S.rs.at(-1)?.t || '', aberto: !!o.livre }); if (!r?.texto) throw new Error('vazio'); S.rs.push({ a, z, t: r.texto }); grava(); } catch (e) { mostra({ msg: ERRO[e.status] || (navigator.onLine ? 'Não consegui fazer o resumo agora. O que já estava feito fica guardado.' : 'Sem ligação à internet.'), aberto: e.status === 409 }); return; }
    if (!vivo()) return;
  }
  mostra({});
}
