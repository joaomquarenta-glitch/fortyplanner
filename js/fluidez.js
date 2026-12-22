// Fluidez em todos os temas: os blocos de uma secção chegam um a um, de desfocados a nítidos,
// e a marca dos separadores e do menu desliza para o sítio novo.
// Só se animam «opacity», «filter», «scale» e «translate»: correm na placa gráfica, à taxa do ecrã (até 144 Hz).
import { animOn } from './toque.js';

const raiz = document.documentElement;
const reduz = matchMedia('(prefers-reduced-motion: reduce)');
export const fluido = () => animOn() && !reduz.matches && !document.hidden;

export const SUAVE = 'cubic-bezier(.2, .8, .2, 1)';
const MAX = 24;          // blocos animados de cada vez
const PASSO = 48;        // ms entre um bloco e o seguinte
const TETO = 620;        // o último nunca espera mais do que isto
const DURA = 680;        // ms até um bloco ficar nítido
const JANELA = 700;      // ms em que o que chega da base de dados ainda entra com a cascata
const BLOCO = '.card, .seg, .page-head, .in-head, button, a, form, svg, img, canvas, video, iframe, input, textarea, p, h1, h2, h3, [class*="hero"]';
const NUMEROS = '.wk-kpi-v, .din-kpi b, .sv-kpi b, .in-nums b';

// Uma fila de coisas miúdas (lombadas, pontos, bandeirinhas) entra inteira, como um só bloco.
const miudos = (f) => f.children.length > 3 && [...f.children].every((x) => x.offsetWidth < 56);

// Uma caixa com fundo ou moldura vê-se: entra ela, com tudo lá dentro.
const pintada = (c) => c.backgroundImage !== 'none' || !/, 0\)$|^transparent$/.test(c.backgroundColor) || parseFloat(c.borderTopWidth) > 0 || c.boxShadow !== 'none';

// Desce pelas caixas invisíveis até encontrar os blocos que se veem (cartões, títulos, botões).
// Com «so», passa por cima do que já lá estava e fica só com o que é novo.
function blocos(el, so = null, lista = [], fundo = 0) {
  for (const f of el.children) {
    const r = f.getBoundingClientRect();
    const c = getComputedStyle(f), contentor = c.display === 'contents';
    if (c.position === 'fixed') continue; // avisos e botões flutuantes não entram na fila
    if (!contentor && (!r.width || !r.height || r.top > innerHeight || r.bottom < 0)) continue;
    if (so && !so(f)) blocos(f, so, lista, 0);
    else if (!contentor && (fundo > 5 || f.matches(BLOCO) || pintada(c) || !f.children.length || miudos(f) || (r.height < 140 && !f.querySelector('.card, .seg, img')))) lista.push([f, r]);
    else blocos(f, so, lista, fundo + 1);
  }
  return lista;
}

// Capas, fotografias e outros grupos iguais dentro de um cartão também chegam em fila.
function grupo(cartao) {
  if (!cartao.matches('.card')) return [];
  const mes = cartao.querySelector('.cal-days, .ft-grid-cal');
  if (mes) return [...mes.children].filter((x) => x.getBoundingClientRect().top < innerHeight); // o mês enche-se dia a dia
  for (const g of cartao.querySelectorAll('div, ul, ol')) {
    const f = [...g.children];
    if (f.length < 4 || !f[0].classList.length || !f[0].querySelector('img, svg, picture') || !f.every((x) => x.classList[0] === f[0].classList[0])) continue;
    return f.filter((x) => { const r = x.getBoundingClientRect(); return r.width >= 56 && r.height >= 56 && r.top < innerHeight; }).slice(0, 12);
  }
  return [];
}

// Números inteiros que sobem até ao valor. Se a secção mudar o texto entretanto, o valor dela ganha.
function contar(el, espera) {
  const txt = el.textContent.trim();
  if (el.dataset.count || el.children.length || !/^[1-9]\d{0,5}$/.test(txt)) return;
  const fim = Number(txt), t0 = performance.now() + espera, dur = 900;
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

let para = () => {};
// Põe em cascata o que está em «alvo» e o que lá aparecer a seguir. As mudanças são apanhadas antes de o
// ecrã se desenhar, por isso nada pisca; um bloco redesenhado a meio continua no ponto em que ia.
export function entrada(alvo, { titulo = true, so = null } = {}) {
  para();
  if (!fluido()) return;
  const t0 = performance.now(), inicio = [], vistos = new Map(), contados = new Set(), tidas = new WeakSet();
  const desfoque = innerWidth <= 860 ? 8 : 12;
  raiz.classList.add('a-entrar');
  // «leve» é a escala de partida de quem entra sem desfoque
  const chega = (f, quando, agora, leve) => f.animate(leve
    ? [{ opacity: 0, scale: leve }, { opacity: 1, scale: 1 }]
    : [{ opacity: 0, filter: `blur(${desfoque}px)`, scale: .95, translate: '0 12px' }, { opacity: 1, filter: 'blur(0px)', scale: 1, translate: '0 0' }],
  { duration: DURA, delay: quando - agora, easing: SUAVE, fill: 'backwards', id: 'fp-entra' });
  const passa = () => {
    const agora = performance.now();
    const lista = blocos(alvo, so).filter(([f]) => (titulo || !f.matches('.page-head')) && !(so && f.closest('.seg, .page-head')))
      .sort(([, a], [, b]) => (Math.abs(a.top - b.top) > 24 ? a.top - b.top : a.left - b.left)).slice(0, MAX);
    const ficam = new Set(lista.map(([f]) => f));
    vistos.forEach((as, f) => { if (!ficam.has(f)) { as.forEach((a) => a.cancel()); vistos.delete(f); } });
    // o cartão pode chegar vazio e encher-se logo a seguir (o mês do calendário): as peças apanham o mesmo compasso
    const pecas = (f, i, as) => { inicio[i] ??= agora; const g = grupo(f).filter((x) => !tidas.has(x)), passo = g.length > 12 ? 22 : 45; g.forEach((x, j) => { tidas.add(x); as.push(chega(x, inicio[i] + 90 + j * passo, agora, .9)); }); };
    lista.forEach(([f, r], i) => {
      if (vistos.has(f)) { pecas(f, i, vistos.get(f)); return; }
      inicio[i] ??= Math.max(t0 + Math.min(i * PASSO, TETO), agora);
      // desfocar uma lista muito comprida custava imagens ao telemóvel: essa só aparece
      const as = [chega(f, inicio[i], agora, r.height > innerHeight * 1.6 ? .985 : 0)];
      pecas(f, i, as);
      vistos.set(f, as);
      if (!contados.has(i)) [f, ...f.querySelectorAll(NUMEROS)].forEach((n) => { if (n.matches(NUMEROS)) { contados.add(i); contar(n, Math.max(0, inicio[i] - agora)); } });
    });
  };
  const mo = new MutationObserver((ms) => { if (ms.some((m) => [...m.addedNodes].some((n) => n.nodeType === 1) || m.type === 'attributes')) passa(); });
  const fim = () => { mo.disconnect(); clearTimeout(t); removeEventListener('pointerdown', fim, true); removeEventListener('keydown', fim, true); };
  const t = setTimeout(fim, JANELA);
  // quem já está a mexer na secção não quer ver mais nada a entrar
  addEventListener('pointerdown', fim, true); addEventListener('keydown', fim, true);
  const limpa = setTimeout(() => raiz.classList.remove('a-entrar'), JANELA + TETO + DURA);
  para = () => { fim(); clearTimeout(limpa); raiz.classList.remove('a-entrar'); vistos.forEach((as) => as.forEach((a) => a.cancel())); para = () => {}; };
  mo.observe(alvo, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden'] });
  passa();
}

// Muda de secção: o que estava sai logo e o que vem entra em cascata. O fundo e o menu ficam quietos.
// #main nunca se anima inteiro: o Chrome às vezes deixava de reconhecer os toques lá dentro.
export function mudaSecao(main, mudar) {
  para();
  scrollTo(0, 0); mudar(); entrada(main);
}

// A marca do separador (ou do menu) escolhido desliza do sítio antigo para o novo.
function desliza(de, b) {
  const p = b.getBoundingClientRect();
  if (!fluido() || !p.width || !de.width || (Math.abs(p.left - de.left) < 2 && Math.abs(p.top - de.top) < 2)) return;
  b.classList.add('a-medir');
  const c = getComputedStyle(b), fundo = c.background, sombra = c.boxShadow, vazio = c.backgroundColor === 'rgba(0, 0, 0, 0)' && c.backgroundImage === 'none';
  b.classList.remove('a-medir');
  if (vazio) return;
  const m = document.createElement('i');
  m.className = 'a-marca'; m.setAttribute('aria-hidden', 'true'); m.style.background = fundo; m.style.boxShadow = sombra;
  b.classList.add('a-deslizar'); b.append(m);
  const a = m.animate([
    { transform: `translate(${de.left - p.left}px, ${de.top - p.top}px) scale(${de.width / p.width}, ${de.height / p.height})` }, { transform: 'none' }
  ], { duration: 380, easing: SUAVE, id: 'fp-marca' });
  a.finished.catch(() => {}).finally(() => { m.remove(); b.classList.remove('a-deslizar'); });
}

const ESCOLHIDO = '[aria-selected="true"], [aria-checked="true"]';
export function initFluidez() {
  raiz.classList.toggle('sem-anim', !animOn());
  // Antes do toque: onde está a marca. Depois: desliza-a e, num separador, o conteúdo novo entra em cascata.
  document.addEventListener('click', (e) => {
    if (!fluido()) return;
    const b = e.target.closest('.seg button'), item = e.target.closest('.nav a[data-id]');
    if (item) {
      const antes = document.querySelector('.nav a[aria-current="page"]');
      if (antes && antes !== item) { const de = antes.getBoundingClientRect(); addEventListener('hashchange', () => { if (item.matches('[aria-current="page"]')) desliza(de, item); }, { once: true }); }
      return;
    }
    if (!b) return;
    const seg = b.parentElement, antes = seg.querySelector(ESCOLHIDO);
    if (!antes || antes === b) return;
    const de = antes.getBoundingClientRect(), i = [...seg.children].indexOf(b), main = document.getElementById('main');
    const segs = () => [...document.querySelectorAll('.seg')], n = segs().indexOf(seg);
    // Só o que a escolha trouxe de novo é que entra; o resto do ecrã não mexe.
    if (b.matches('[role="tab"]') && main.contains(b)) {
      const eram = new Set(main.querySelectorAll('*')), escondidos = new Set(main.querySelectorAll('[hidden]'));
      const novo = (f) => !eram.has(f) || [...escondidos].some((h) => !h.hidden && h.contains(f));
      queueMicrotask(() => entrada(main, { so: novo }));
    }
    requestAnimationFrame(() => { const s = seg.isConnected ? seg : segs()[n], novoB = s && s.children[i]; if (novoB && novoB.matches(ESCOLHIDO)) desliza(de, novoB); });
  }, true);
}
