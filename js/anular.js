// «Anular» depois de apagar: uma barra em baixo, durante 10 segundos.
//   comAnular('Tarefa apagada', async () => { await db.del(…) })   toma nota do que muda e sabe repor tudo
//   mostraAnular('Fala apagada', async () => { … })                a própria secção diz como se repõe
// opções: depois (corre a seguir a repor), fim (o que só se apaga mesmo quando já não dá para anular: vídeos, som, fotografias)
import { db, STORES } from './db.js';

const TEMPO = 10000;
let atual = null; // {el, t, fim}

function fecha(b) {
  if (!b || b.fechada) return; b.fechada = true; clearTimeout(b.t); if (atual === b) atual = null; b.el.remove();
}
async function termina(b) { if (!b || b.fechada) return; const { fim } = b; fecha(b); if (fim) await fim(); }

export function mostraAnular(msg, repoe, { fim } = {}) {
  termina(atual);
  const el = document.createElement('div'); el.className = 'an-barra'; el.setAttribute('role', 'status');
  const s = document.createElement('span'); s.textContent = msg; const bt = document.createElement('button'); bt.type = 'button'; bt.textContent = 'Anular'; el.append(s, bt);
  const b = atual = { el, fim, t: 0 };
  // Com uma janela aberta, só o que está dentro dela se pode tocar. Quando ela fecha, a barra passa para a página.
  const poe = () => {
    if (b.fechada) return; const d = [...document.querySelectorAll('dialog[open]')].filter((x) => x.matches(':modal')).pop();
    (d || document.body).append(el); d?.addEventListener('close', poe, { once: true });
  };
  poe();
  const conta = () => { clearTimeout(b.t); b.t = setTimeout(() => termina(b), TEMPO); };
  conta(); el.addEventListener('pointerenter', () => clearTimeout(b.t)); el.addEventListener('pointerleave', conta); el.addEventListener('focusin', () => clearTimeout(b.t)); el.addEventListener('focusout', conta);
  bt.addEventListener('click', async (e) => {
    e.stopPropagation(); if (bt.disabled) return; bt.disabled = true; clearTimeout(b.t); b.fim = null;
    let r; try { r = await repoe(); } catch (er) { r = 'Não consegui repor. Tenta outra vez.'; bt.disabled = false; }
    if (b.fechada) return;
    s.textContent = typeof r === 'string' ? r : 'Reposto.'; if (bt.disabled) bt.remove(); b.t = setTimeout(() => fecha(b), bt.disabled ? 1800 : TEMPO);
  });
}
// A app pode ser fechada a qualquer momento: o que ficou por apagar apaga-se já.
const larga = () => { if (atual?.fim) termina(atual); };
addEventListener('pagehide', larga); document.addEventListener('visibilitychange', () => { if (document.hidden) larga(); });

/** Corre `faz`, que apaga ou muda registos, e deixa anular. Devolve o que `faz` devolver. */
export async function comAnular(msg, faz, { depois, fim } = {}) {
  const { notas, r } = await db.comNotas(faz);
  if (notas.length || fim) mostraAnular(msg, async () => {
    let falta = 0;
    for (const n of [...notas].reverse()) if (!await db.repoe(n)) falta++;
    const stores = [...new Set(notas.map((n) => n.store))].filter((s) => STORES.includes(s));
    if (depois) await depois();
    window.dispatchEvent(new CustomEvent('fp-sync', { detail: { stores } }));
    if (falta) return falta === notas.length ? 'Já tinha mudado entretanto. Ficou como está.' : 'Reposto, menos o que mudou entretanto.';
  }, { fim });
  return r;
}
