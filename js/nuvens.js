// Tema «Nuvens»: entrada fluida dos cartões e pausa do céu quando ninguém mexe na app.
// O céu e as nuvens são só CSS e imagens (img/nuvem-*.webp, feitas por tools/nuvens.py).
import { animOn, assentou } from './toque.js';

const raiz = document.documentElement;
const reduz = matchMedia('(prefers-reduced-motion: reduce)');
const ativo = () => (raiz.dataset.theme || '').startsWith('nuvens') && animOn() && !reduz.matches && !document.hidden;

const MAX = 24;          // cartões animados de cada vez
const PASSO = 32;        // ms entre um cartão e o seguinte
const BLOCO = '.card, .seg, .page-head, .in-head, button, a, form, svg, img, canvas, video, iframe, input, textarea, p, h1, h2, h3, [class*="hero"]';
const NUMEROS = '.wk-kpi-v, .din-kpi b, .sv-kpi b, .in-nums b';

// Desce pelas caixas invisíveis até encontrar os blocos que se veem (cartões, títulos, botões).
function blocos(el, lista = [], fundo = 0) {
  for (const f of el.children) {
    const r = f.getBoundingClientRect();
    const contentor = getComputedStyle(f).display === 'contents';
    if (!contentor && (!r.width || !r.height || r.top > innerHeight || r.bottom < 0)) continue;
    if (!contentor && (fundo > 5 || f.matches(BLOCO) || !f.children.length)) lista.push([f, r]);
    else blocos(f, lista, fundo + 1);
  }
  return lista;
}

// Números inteiros que sobem até ao valor. Se a secção mudar o texto entretanto, o valor dela ganha.
function contar(el, espera) {
  const txt = el.textContent.trim();
  if (el.children.length || !/^[1-9]\d{0,5}$/.test(txt)) return;
  const fim = Number(txt), t0 = performance.now() + espera, dur = 600;
  let posto = el.textContent;
  const passo = (t) => {
    if (!el.isConnected || el.textContent !== posto) return;
    const p = Math.min(1, Math.max(0, (t - t0) / dur));
    posto = p < 1 ? String(Math.round(fim * (1 - (1 - p) ** 3))) : txt;
    el.textContent = posto;
    if (p < 1) requestAnimationFrame(passo);
  };
  requestAnimationFrame(passo);
}

let vez = 0;
// Os cartões chegam um a um, da esquerda para a direita e de cima para baixo, de desfocados a nítidos.
export async function entrada(main, { assente = false, titulo = true } = {}) {
  if (!ativo()) return;
  const esta = ++vez;
  if (!assente) {
    main.style.opacity = '0';
    await assentou(main);
    main.style.opacity = '';
    if (esta !== vez) return;
  }
  const lista = blocos(main).filter(([f]) => titulo || !f.matches('.page-head'))
    .sort(([, a], [, b]) => (Math.abs(a.top - b.top) > 24 ? a.top - b.top : a.left - b.left)).slice(0, MAX);
  const desfoque = innerWidth <= 860 ? 6 : 10;
  lista.forEach(([f], i) => {
    const espera = Math.min(i * PASSO, 360);
    f.animate([
      { opacity: 0, filter: `blur(${desfoque}px)`, translate: '-10px 8px' },
      { opacity: 1, filter: 'blur(0)', translate: '0 0' }
    ], { duration: 460, delay: espera, easing: 'cubic-bezier(.2, .8, .2, 1)', fill: 'backwards', id: 'nv-entra' });
    [f, ...f.querySelectorAll(NUMEROS)].forEach((n) => { if (n.matches(NUMEROS)) contar(n, espera); });
  });
}

export const marcaAnim = () => raiz.classList.toggle('sem-anim', !animOn());

// O céu para ao fim de 30 s sem tocar na app: poupa a bateria do telemóvel. Volta ao primeiro toque.
export function initNuvens() {
  marcaAnim();
  let t;
  const acorda = () => {
    raiz.classList.remove('nv-pausa');
    clearTimeout(t);
    t = setTimeout(() => raiz.classList.add('nv-pausa'), 30000);
  };
  ['pointerdown', 'pointermove', 'keydown', 'wheel', 'scroll'].forEach((e) => addEventListener(e, acorda, { passive: true, capture: true }));
  acorda();
}
