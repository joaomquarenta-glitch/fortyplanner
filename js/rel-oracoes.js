// Orações escritas, modo «aprender de cor», rotinas da manhã e da noite e Via-Sacra.
import { icon } from './icones.js';
import { vibra } from './toque.js';
import { esc, norm, ler, guarda, janela, fala, cala, semVoz, toast, hojeK } from './rel-comum.js';
import { CATS, ORACOES, oracao, linhas, ROTINAS, VIA } from './rel-oracoes-txt.js';

const textoHtml = (o) => linhas(o).map(([t, l]) => (t === '*' ? `<p class="rl-rub">${esc(l)}</p>` : `<p class="rl-l${t === 'R' ? ' resp' : ''}">${t ? `<b class="rl-vr" aria-label="${t === 'V' ? 'Quem conduz' : 'Todos'}">${t}.</b>` : ''}<span>${esc(l)}</span></p>`)).join('');
const paraVoz = (o) => linhas(o).filter(([t]) => t !== '*').map(([, l]) => l);

// ---------- aprender de cor ----------
// Cinco passos: ler, tapar algumas palavras, tapar metade, só iniciais, tudo tapado. Tocar numa palavra mostra-a.
const NIVEIS = [['Ler', 'Lê duas ou três vezes em voz alta.'], ['Faltam algumas', 'Diz a oração e completa o que falta. Toca numa palavra para a ver.'], ['Falta metade', 'Metade das palavras está tapada.'], ['Só iniciais', 'Tens apenas a primeira letra de cada palavra.'], ['De cor', 'Diz tudo sem ajuda e depois confirma.']];
function tapaHtml(o, n) {
  let i = 0;
  return linhas(o).filter(([t]) => t !== '*').map(([t, l]) => `<p class="rl-l${t === 'R' ? ' resp' : ''}">${t ? `<b class="rl-vr">${t}.</b>` : ''}<span>${l.split(' ').map((w) => {
    const m = w.match(/^([^\p{L}]*)([\p{L}-]+)(.*)$/u); if (!m) return esc(w);
    i++; const tapa = n >= 3 || (n === 1 && i % 4 === 0) || (n === 2 && i % 2 === 0); if (!tapa) return esc(w);
    return `${esc(m[1])}<button type="button" class="rl-tapa" data-w="${esc(m[2])}" aria-label="Palavra tapada, toca para ver">${n === 3 ? m[2][0] : ''}<i style="width:${Math.max(1, m[2].length - (n === 3 ? 1 : 0)) * 0.52}em"></i></button>${esc(m[3])}`;
  }).join(' ')}</span></p>`).join('');
}
export function aprende(id, aoMudar) {
  const o = oracao(id); let n = 0; let vistas = 0;
  const d = janela('<div class="rl-apr"></div>', 'larga'); const cx = d.querySelector('.rl-apr');
  const pinta = () => {
    vistas = 0;
    cx.innerHTML = `<p class="rl-olho">Aprender de cor</p><h2>${esc(o.nome)}</h2>
      <div class="rl-passos" role="group" aria-label="Passos">${NIVEIS.map((x, i) => `<button type="button" data-n="${i}" aria-current="${i === n}" class="${i < n ? 'feito' : ''}">${i + 1}</button>`).join('')}</div>
      <p class="rl-dica"><b>${NIVEIS[n][0]}.</b> ${NIVEIS[n][1]}</p><div class="rl-oracao">${n ? tapaHtml(o, n) : textoHtml(o)}</div>
      <div class="rl-acoes">${n ? '<button class="btn ghost small" type="button" data-a="ver">Mostrar tudo</button>' : `<button class="btn ghost small" type="button" data-a="ouve">${icon('som')}Ouvir</button>`}<button class="btn small" type="button" data-a="mais">${n < 4 ? 'Passo seguinte' : 'Já sei de cor'}</button></div>`;
    d.querySelector('.rl-dlg').scrollTop = 0;
  };
  cx.addEventListener('click', async (e) => {
    const w = e.target.closest('.rl-tapa'); if (w) { w.replaceWith(Object.assign(document.createElement('mark'), { textContent: w.dataset.w })); vistas++; return; }
    const p = e.target.closest('[data-n]'); if (p) { n = +p.dataset.n; cala(); pinta(); return; }
    const a = e.target.closest('[data-a]')?.dataset.a; if (!a) return;
    if (a === 'ver') cx.querySelectorAll('.rl-tapa').forEach((x) => x.click());
    if (a === 'ouve' && !fala(paraVoz(o), { rate: 0.82 })) semVoz();
    if (a === 'mais') {
      cala(); vibra('leve');
      if (n < 4) { n++; pinta(); return; }
      const s = await ler('sei', {}); s[id] = hojeK(); await guarda('sei', s); vibra('feito'); d.close(); toast(`Já sabes: ${o.nome}.`); if (aoMudar) aoMudar();
    }
  });
  pinta();
}

export function abreOracao(id, aoMudar) {
  const o = oracao(id); if (!o) return;
  const d = janela(`<p class="rl-olho">${esc(CATS.find((c) => c[0] === o.cat)[1])}</p><h2>${esc(o.nome)}</h2><div class="rl-oracao">${textoHtml(o)}</div>
    <div class="rl-nota"><p><b>Quando se reza.</b> ${esc(o.quando)}</p><p><b>O que quer dizer.</b> ${esc(o.porque)}</p></div>
    <div class="rl-acoes"><button class="btn ghost small" type="button" data-a="ouve">${icon('som')}Ouvir</button><button class="btn small" type="button" data-a="apr">Aprender de cor</button></div>`);
  let a = false;
  d.addEventListener('click', (e) => {
    const b = e.target.closest('[data-a]'); if (!b) return;
    if (b.dataset.a === 'apr') { d.close(); aprende(id, aoMudar); return; }
    if (a) { cala(); a = false; b.innerHTML = icon('som') + 'Ouvir'; return; }
    a = fala(paraVoz(o), { rate: 0.86, fim: () => { a = false; b.innerHTML = icon('som') + 'Ouvir'; } });
    if (a) b.innerHTML = icon('pausa') + 'Parar'; else semVoz();
  });
}

function abreRotina(id) {
  const r = ROTINAS.find((x) => x[0] === id);
  janela(`<p class="rl-olho">${esc(r[2])}</p><h2>${esc(r[1])}</h2>${r[3].map((x, i) => `${i === 1 ? `<div class="rl-nota"><p><b>Com as tuas palavras.</b> ${esc(r[4])}</p></div>` : ''}<h3>${esc(oracao(x).nome)}</h3><div class="rl-oracao">${textoHtml(oracao(x))}</div>`).join('')}`);
}

export function abreVia() {
  let i = 0; const d = janela('<div class="rl-via"></div>'); const cx = d.querySelector('.rl-via');
  const pinta = () => {
    const e = VIA[i];
    cx.innerHTML = `<p class="rl-olho">Via-Sacra, estação ${i + 1} de ${VIA.length}</p><h2>${esc(e[0])}</h2>
      <div class="rl-barra" role="progressbar" aria-valuemin="1" aria-valuemax="${VIA.length}" aria-valuenow="${i + 1}"><i style="scale:${(i + 1) / VIA.length} 1"></i></div>
      <div class="rl-oracao"><p class="rl-l"><b class="rl-vr">V.</b><span>Nós Vos adoramos e bendizemos, Senhor Jesus!</span></p><p class="rl-l resp"><b class="rl-vr">R.</b><span>Que pela Vossa Santa Cruz remistes o mundo.</span></p></div>
      <p class="rl-corpo">${esc(e[1])}</p><p class="rl-perg">${esc(e[2])}</p><p class="hint">Reza um Pai Nosso, uma Ave Maria e um Glória.</p>
      <div class="rl-acoes"><button class="btn ghost small" data-v="-1" type="button" ${i ? '' : 'disabled'}>Anterior</button><button class="btn small" data-v="1" type="button">${i < VIA.length - 1 ? 'Estação seguinte' : 'Terminar'}</button></div>`;
  };
  cx.addEventListener('click', (e) => { const b = e.target.closest('[data-v]'); if (!b) return; i += +b.dataset.v; vibra('leve'); if (i >= VIA.length) { d.close(); toast('Via-Sacra terminada.'); return; } pinta(); });
  pinta();
}

export async function tabOracoes(el, { on, arg }) {
  let sei = await ler('sei', {}); let q = '';
  const lista = () => CATS.map(([c, nome]) => {
    const l = ORACOES.filter((o) => o.cat === c && (!q || norm(o.nome + ' ' + o.t).includes(norm(q)))); if (!l.length) return '';
    return `<section class="rl-sec"><h2 class="rl-h">${nome}</h2><div class="rl-grelha">${l.map((o) => `<button type="button" class="card rl-item" data-o="${o.id}"><b>${esc(o.nome)}</b><span>${esc(o.quando)}</span>${sei[o.id] ? `<em class="rl-sei">${icon('visto')}Já sei de cor</em>` : ''}</button>`).join('')}</div></section>`;
  }).join('') || '<p class="empty">Nenhuma oração com essas palavras.</p>';
  el.innerHTML = `<div class="rl-duo">${ROTINAS.map((r) => `<button type="button" class="card rl-item forte" data-r="${r[0]}"><b>${r[1]}</b><span>${r[2]}</span></button>`).join('')}<button type="button" class="card rl-item forte" data-via><b>Via-Sacra</b><span>Quinze estações, passo a passo.</span></button></div>
    <div class="rl-linha"><input class="rl-campo" type="search" placeholder="Procurar uma oração" aria-label="Procurar uma oração"><span class="hint" data-cont></span></div><div data-lista></div>`;
  const pinta = () => { el.querySelector('[data-lista]').innerHTML = lista(); const n = Object.keys(sei).filter(oracao).length; el.querySelector('[data-cont]').textContent = `${n} de ${ORACOES.length} de cor`; };
  const muda = async () => { sei = await ler('sei', {}); if (el.isConnected) pinta(); };
  pinta();
  on(el, 'input', (e) => { if (e.target.matches('.rl-campo')) { q = e.target.value; pinta(); } });
  on(el, 'click', (e) => { const o = e.target.closest('[data-o]'); if (o) abreOracao(o.dataset.o, muda); const r = e.target.closest('[data-r]'); if (r) abreRotina(r.dataset.r); if (e.target.closest('[data-via]')) abreVia(); });
  if (arg[0] === 'via') abreVia(); else if (ROTINAS.some((r) => r[0] === arg[0])) abreRotina(arg[0]); else if (arg[0]) abreOracao(arg[0], muda);
}
