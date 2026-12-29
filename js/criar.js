// Criar: todas as ferramentas de fotografia, vídeo, som e guião numa só página. Cada uma só se carrega quando se abre.
import { re } from './reais.js';
import { db } from './db.js';
import { vibra } from './toque.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const CAIXAS = [
  ['fotografia', 'Fotografia', 'Luz, cor, filtros e colagens', 'fotografia', () => import('./editor.js').then((m) => m.abreEditor())],
  ['video', 'Vídeo', 'Cortar, legendar e juntar música', 'op-lento', () => import('./video.js').then((m) => m.abreVideo())],
  ['som', 'Som', 'Gravar, limpar e afinar', 'guitarra', () => import('./estudio.js').then((m) => m.abreEstudio())],
  ['guiao', 'Guião', 'Escrever, planear e filmar', 'calendario', () => import('./guiao.js').then((m) => m.abreGuiao())],
  ['ceu', 'Céu', 'Sol, Lua e Via Láctea', 'op-ceu', () => import('./astro.js').then((m) => m.abreAstro())],
  ['camara', 'Câmara', 'Filmar com tudo à mão', 'op-camaras', () => { location.hash = '#/oppo/camara'; }]
];

export function renderCriar(main) {
  let vivo = true;
  main.innerHTML = `<div class="gd cr"><div class="page-head"><div><h1 class="title">Criar</h1><div class="subtitle">As ferramentas de um estúdio, todas no teu telemóvel.</div></div></div>
    <div class="cr-g">${CAIXAS.map(([k, n, q, v]) => `<button class="cr-c" data-abre="${k}">${re(v, 'mini')}<span><b>${n}</b><small>${q}</small></span></button>`).join('')}</div><section class="cr-u" hidden></section></div><div class="toast" id="cr-toast" role="status" aria-live="polite"></div>`;
  const toast = (m) => { const t = main.querySelector('#cr-toast'); if (!t) return; t.textContent = m; t.classList.add('on'); setTimeout(() => t.classList.remove('on'), 3200); };
  async function ultimos() {
    const l = (await db.all('settings').catch(() => [])).filter(([k]) => String(k).startsWith('filme:')).map(([, v]) => v).sort((a, b) => b.mexido - a.mexido).slice(0, 4), s = main.querySelector('.cr-u'); if (!vivo || !s) return;
    s.hidden = !l.length; s.innerHTML = `<h2 class="card-title">Os teus guiões</h2><div class="cr-l">${l.map((p) => `<button class="card" data-filme="${esc(p.id)}"><b>${esc(p.nome || 'Sem título')}</b><small>${new Date(p.mexido).toLocaleDateString('pt-PT', { day: 'numeric', month: 'long' })}</small></button>`).join('')}</div>`;
  }
  const fechou = new MutationObserver((l) => { if (l.some((m) => [...m.removedNodes].some((n) => n.nodeName === 'DIALOG'))) ultimos(); }); fechou.observe(document.body, { childList: true });
  main.querySelector('.cr').addEventListener('click', async (e) => {
    const b = e.target.closest('[data-abre], [data-filme]'); if (!b || b.getAttribute('aria-busy')) return; vibra('leve'); b.setAttribute('aria-busy', 'true');
    try { if (b.dataset.filme) await (await import('./guiao.js')).abreGuiao({ id: b.dataset.filme }); else await CAIXAS.find(([k]) => k === b.dataset.abre)[4](); } catch (er) { console.warn(er); toast('Não consegui abrir. Vê se tens internet e tenta outra vez.'); } finally { b.removeAttribute('aria-busy'); }
  });
  ultimos(); return () => { vivo = false; fechou.disconnect(); };
}
