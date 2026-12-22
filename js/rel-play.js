// Leitor contínuo do terço e da missa: anda sozinho, com pausa, e separa o que diz quem preside do que respondem todos.
// Cada passo: { t: título, m: parte (barra de cima), olho, topo: html, pe: html, linhas: [[quem, texto]] }.
// Quem: 'G' guia do terço, 'V' sacerdote, 'L' leitor, 'R' todos, '*' indicação, 'N' explicação, 'S' silêncio (texto = segundos).
import { icon } from './icones.js';
import { vibra } from './toque.js';
import { esc, ler, guarda, cala, semVoz, vozPT, abreRef } from './rel-comum.js';

export const QUEM = { G: 'Quem guia', V: 'Sacerdote', L: 'Leitor', R: 'Todos' };
const MODOS = [['tudo', 'Ouvir tudo'], ['eu', 'Eu respondo'], ['mudo', 'Sem som']];
const RITMOS = [1, 1.25, 0.75];

// Parte um texto em bocados curtos, para o ecrã acompanhar a voz (e porque algumas vozes param a meio de frases longas).
const bocados = (t) => String(t).split('\n').flatMap((l) => (l.length <= 190 ? [l] : l.match(/[^.;!?:]+[.;!?:]*\s*/g) || [l])).map((s) => s.trim()).filter(Boolean);
// Junta falas seguidas da mesma pessoa num só bloco. Devolve o html e a lista do que se lê, pela mesma ordem.
export function falas(linhas) {
  const l = []; let html = ''; let antes = '';
  for (const [q, t] of linhas) {
    if (q === 'S') { l.push({ q, s: +t }); continue; }
    const bs = bocados(t).map((b) => { l.push({ q, t: b }); return `<span data-n="${l.length - 1}">${esc(b)}</span>`; }).join(' ');
    if (q === 'N' || q === '*') { if (antes) html += '</div>'; antes = ''; html += `<p class="${q === 'N' ? 'rl-corpo' : 'rl-rub'}">${bs}</p>`; continue; }
    if (antes !== q) { html += `${antes ? '</div>' : ''}<div class="rl-fala${q === 'R' ? ' todos' : ''}"><b class="rl-quem">${QUEM[q]}</b>`; antes = q; }
    html += `<p>${bs}</p>`;
  }
  return { html: html + (antes ? '</div>' : ''), l };
}

// Quem preside fala com outra voz portuguesa, se o aparelho a tiver; senão, com um tom mais grave.
function vozGuia(v) {
  const o = (window.speechSynthesis?.getVoices?.() || []).filter((x) => /^pt[-_]PT/i.test(x.lang) && x.name !== v.name);
  return o.find((x) => /duarte|joaquim|cristiano|\bmale\b|masculin/i.test(x.name)) || null;
}
const tempo = (t, q) => Math.max(1300, t.split(/\s+/).length * (q === 'N' || q === '*' ? 300 : 390) + 350);

export async function tocador({ nome, partes, passos, de = 0, toca = false, aoMudar, aoTerminar, aoFechar }) {
  let i = Math.min(de, passos.length - 1); let n = 0; let l = []; let aTocar = false; let vez = 0; let rel = 0; let lock = null; let fechado = false; let acabou = false;
  let modo = 'tudo'; let ritmo = 1; try { speechSynthesis.getVoices(); } catch (e) { /* sem voz */ }
  const d = document.createElement('dialog'); d.className = 'tc'; d.setAttribute('aria-label', nome);
  d.innerHTML = `<header class="tc-topo"><button type="button" class="tc-b" data-t="sai" aria-label="Sair e continuar mais tarde">${icon('fechar')}</button><div class="tc-mist" role="group" aria-label="Partes">${partes.map((x, m) => `<button type="button" data-m="${m}" aria-label="Ir para: ${esc(x)}"><i></i></button>`).join('')}</div><button type="button" class="tc-b tc-rit" data-t="rit"></button></header>
    <div class="tc-meio"></div>
    <footer class="tc-pe"><div class="seg tc-modo" role="radiogroup" aria-label="Som">${MODOS.map(([k, t]) => `<button type="button" role="radio" data-modo="${k}">${t}</button>`).join('')}</div>
      <div class="tc-cmd"><button type="button" class="btn ghost" data-t="ant">Anterior</button><button type="button" class="tc-play" data-t="play"></button><button type="button" class="btn ghost" data-t="seg">Seguinte</button></div></footer>`;
  document.body.appendChild(d); d.showModal();
  const meio = d.querySelector('.tc-meio'); const $ = (t) => d.querySelector(`[data-t=${t}]`);
  const pede = async () => { try { lock = await navigator.wakeLock?.request('screen'); if (fechado) lock?.release(); } catch (e) { /* sem isto o ecrã pode apagar-se */ } };
  pede(); const vis = () => { if (!document.hidden && !fechado) pede(); }; document.addEventListener('visibilitychange', vis);

  const botoes = () => {
    $('play').innerHTML = icon(aTocar ? 'pausa' : 'play'); $('play').setAttribute('aria-label', aTocar ? 'Pausa' : 'Tocar');
    d.classList.toggle('toca', aTocar); d.classList.toggle('eu', modo === 'eu');
    d.querySelectorAll('[data-modo]').forEach((b) => b.setAttribute('aria-checked', b.dataset.modo === modo));
    d.querySelectorAll('.rl-fala.todos .rl-quem').forEach((b) => { b.textContent = modo === 'eu' ? 'Tu respondes' : QUEM.R; });
    $('rit').textContent = String(ritmo).replace('.', ',') + '×'; $('rit').setAttribute('aria-label', `Velocidade ${String(ritmo).replace('.', ',')}. Mudar`);
  };
  const pinta = () => {
    const p = passos[i]; const f = falas(p.linhas); l = f.l; n = 0;
    d.querySelectorAll('[data-m]').forEach((b) => { const m = +b.dataset.m; b.className = p.m > m ? 'on' : p.m === m ? 'agora' : ''; });
    meio.innerHTML = `<div class="tc-cx">${p.topo || ''}<p class="rl-olho">${esc(p.olho)}</p><h2>${esc(p.t)}</h2><div class="rl-oracao">${f.html}</div>${p.pe || ''}</div>`;
    meio.scrollTop = 0; $('ant').disabled = i === 0; $('seg').textContent = i === passos.length - 1 ? 'Terminar' : 'Seguinte';
    if (aoMudar) aoMudar(i); botoes();
  };
  const marca = () => {
    d.querySelectorAll('.le').forEach((x) => x.classList.remove('le')); const s = meio.querySelector(`[data-n="${n}"]`); if (!s) return;
    s.classList.add('le'); s.closest('.rl-fala')?.classList.add('le');
    const a = s.getBoundingClientRect(), c = meio.getBoundingClientRect(); if (a.bottom > c.bottom - 24 || a.top < c.top + 8) meio.scrollBy({ top: a.top - c.top - c.height * 0.3, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  };
  const para = () => { vez++; clearTimeout(rel); cala(); };
  // Diz (ou espera) o bocado n e segue. «eu» é a vez desta leitura: se mudar, o que estava a meio já não conta.
  const segue = () => {
    para(); if (!aTocar || fechado) return; const eu = vez;
    const prox = () => { if (eu !== vez) return; clearTimeout(rel); n++; segue(); };
    if (n >= l.length) { rel = setTimeout(() => { if (eu === vez) vai(1); }, 350); return; }
    const x = l[n]; marca();
    if (x.q === 'S') { rel = setTimeout(prox, x.s * 1000 / ritmo); return; }
    const v = modo !== 'mudo' && !(modo === 'eu' && x.q === 'R') ? vozPT() : null; const ms = tempo(x.t, x.q) / ritmo;
    if (!v) { rel = setTimeout(prox, ms); return; }
    const u = new SpeechSynthesisUtterance(x.t); const g = 'GVL'.includes(x.q); const o = g && vozGuia(v);
    u.voice = o || v; u.lang = u.voice.lang; u.rate = 0.88 * ritmo; u.pitch = g && !o ? 0.75 : 1;
    u.onend = prox; u.onerror = () => { if (eu === vez) { clearTimeout(rel); rel = setTimeout(prox, ms); } };
    rel = setTimeout(prox, ms * 2.5 + 5000); // se a voz do aparelho encravar, continua na mesma
    speechSynthesis.speak(u);
  };
  const play = (s) => {
    if (s && modo !== 'mudo' && !vozPT()) { modo = 'mudo'; semVoz(); }
    aTocar = s; botoes(); if (s) segue(); else para();
  };
  const vai = async (s) => {
    if (acabou || i + s < 0) return; para();
    if (i + s >= passos.length) { acabou = true; aTocar = false; if (aoTerminar) await aoTerminar(); vibra('feito'); d.close(); return; }
    i += s; vibra(passos[i].m !== passos[i - s].m ? 'feito' : 'leve'); pinta(); segue();
  };
  d.addEventListener('click', (e) => {
    const r = e.target.closest('[data-ref]'); if (r) { play(false); abreRef(r.dataset.ref); return; }
    const m = e.target.closest('[data-m]'); if (m) { i = Math.max(0, passos.findIndex((p) => p.m === +m.dataset.m)); pinta(); segue(); return; }
    const o = e.target.closest('[data-modo]'); if (o) { modo = o.dataset.modo; if (modo !== 'mudo' && !vozPT()) { modo = 'mudo'; semVoz(); } else guarda('play-modo', modo); botoes(); segue(); return; }
    const t = e.target.closest('[data-t]')?.dataset.t;
    if (t === 'sai') d.close(); else if (t === 'ant') vai(-1); else if (t === 'seg') vai(1); else if (t === 'play') play(!aTocar);
    else if (t === 'rit') { ritmo = RITMOS[(RITMOS.indexOf(ritmo) + 1) % RITMOS.length]; guarda('play-ritmo', ritmo); botoes(); segue(); }
    else if (e.target.closest('.tc-meio') && !e.target.closest('a, button') && !getSelection().toString()) play(!aTocar);
  });
  d.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { if (e.target.closest('[data-modo]')) return; e.preventDefault(); vai(e.key === 'ArrowRight' ? 1 : -1); }
    if (e.key === ' ' && !e.target.closest('button')) { e.preventDefault(); play(!aTocar); }
  });
  d.addEventListener('close', () => { fechado = true; para(); lock?.release?.().catch(() => {}); document.removeEventListener('visibilitychange', vis); d.remove(); if (aoFechar) aoFechar(acabou); });
  pinta(); $('play').focus({ preventScroll: true });
  const [mo, ri] = await Promise.all([ler('play-modo', 'tudo'), ler('play-ritmo', 1)]);
  if (fechado) return; if (MODOS.some((x) => x[0] === mo)) modo = mo; if (RITMOS.includes(ri)) ritmo = ri; botoes(); if (toca) play(true);
}
