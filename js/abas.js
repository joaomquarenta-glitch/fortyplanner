// Separadores que não cabem na largura: em vez de ficarem cortados sem aviso, mostram uma seta
// do lado onde há mais. Tocar na seta desliza; o separador escolhido fica sempre à vista.
const ALVO = '#main .seg[role="tablist"]';
const SETA = 40; // largura da seta mais a folga
const vistos = new WeakSet();
const calmo = () => matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.classList.contains('sem-anim');

export function marca(el) {
  const sobra = el.scrollWidth - el.clientWidth, rola = sobra > 4 && getComputedStyle(el).overflowX !== 'visible';
  el.classList.toggle('abas-rola', rola);
  const e = rola && el.scrollLeft > 4, d = rola && el.scrollLeft < sobra - 4;
  el.classList.toggle('abas-e', e);
  el.classList.toggle('abas-d', d);
  // Ao lado de uma seta só ficam nomes inteiros: os que ela tapava ou que saíam a meio escondem-se.
  const c = el.getBoundingClientRect(), esq = c.left + (e ? SETA : -1), dir = c.right - (d ? SETA : -1);
  for (const b of el.children) {
    const r = b.getBoundingClientRect();
    b.classList.toggle('aba-meia', rola && ((e && r.left < esq) || (d && r.right > dir)));
  }
}
function centra(el) {
  const s = el.querySelector('[aria-selected="true"]');
  if (!s || el.scrollWidth <= el.clientWidth + 4) return;
  const a = s.getBoundingClientRect(), c = el.getBoundingClientRect();
  if (a.left < c.left + 40 || a.right > c.right - 40) el.scrollLeft += a.left - c.left - (c.width - a.width) / 2;
}
const largura = new ResizeObserver((es) => es.forEach((e) => marca(e.target)));

function procura() {
  document.querySelectorAll(ALVO).forEach((el) => {
    if (vistos.has(el)) return;
    vistos.add(el);
    el.addEventListener('scroll', () => marca(el), { passive: true });
    centra(el); marca(el); largura.observe(el);
  });
}

export function initAbas() {
  let pedido = 0;
  const main = document.getElementById('main'); if (!main) return;
  new MutationObserver(() => { if (!pedido) pedido = requestAnimationFrame(() => { pedido = 0; procura(); }); }).observe(main, { childList: true, subtree: true });
  // As setas são desenhadas pela própria caixa: o toque chega à caixa e não a um separador.
  document.addEventListener('click', (e) => {
    const el = e.target;
    if (!(el instanceof Element) || !el.classList.contains('abas-rola')) return;
    const c = el.getBoundingClientRect();
    const dir = el.classList.contains('abas-d') && e.clientX > c.right - 48 ? 1 : el.classList.contains('abas-e') && e.clientX < c.left + 48 ? -1 : 0;
    if (dir) el.scrollBy({ left: dir * c.width * 0.6, behavior: calmo() ? 'auto' : 'smooth' });
  });
  // Escolher um separador meio tapado trá-lo para dentro da vista.
  document.addEventListener('click', (e) => { const b = e.target.closest?.('.abas-rola [role="tab"]'); if (b) requestAnimationFrame(() => { const el = b.closest('.abas-rola'); if (el) centra(el); }); });
  procura();
}
