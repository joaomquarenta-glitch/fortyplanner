// Elemento partilhado (View Transitions) e vibração curta no telemóvel.
// Tudo é opcional: sem suporte, ou com «reduzir movimento» no sistema, a app muda de ecrã sem animação.
const reduz = matchMedia('(prefers-reduced-motion: reduce)');
export const animOn = () => localStorage.getItem('fp-anim') !== '0';
export const podeAnimar = () => !!document.startViewTransition && animOn() && !reduz.matches && !document.hidden;

// Vibração: «leve» ao tocar, «feito» ao concluir, «aviso» ao errar. Desliga-se em Personalizar.
const PADROES = { leve: 8, toque: 12, feito: [14, 50, 22], aviso: [40, 60, 40] };
export const vibraOn = () => localStorage.getItem('fp-vibra') !== '0';
export function vibra(tipo = 'leve') {
  if (!vibraOn() || !navigator.vibrate) return;
  try { navigator.vibrate(PADROES[tipo] ?? tipo); } catch (e) { /* sem vibração */ }
}

// Elemento partilhado: «de» transforma-se em «para» (ex.: a lombada do livro na ficha aberta).
export function morph(de, mudar, nome = 'fp-shared') {
  if (!podeAnimar() || !de) { mudar(); return; }
  document.documentElement.dataset.vt = 'morph';
  de.style.viewTransitionName = nome;
  const vt = document.startViewTransition(() => {
    de.style.viewTransitionName = '';
    const para = mudar();
    if (para) para.style.viewTransitionName = nome;
  });
  vt.ready.catch(() => {});
  vt.finished.catch(() => {}).finally(() => {
    delete document.documentElement.dataset.vt;
    document.querySelectorAll('[style*="view-transition-name"]').forEach((e) => { if (e.style.viewTransitionName === nome) e.style.viewTransitionName = ''; });
  });
}

// Toques: vibração leve nos botões principais (delegado, sem tocar em cada secção).
export function initToque() {
  const SEL = '.btn, .seg button, .tabbar a, .tabbar button, .nav a, [data-done], [data-hdone], .dia-tick, .switch input';
  document.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'touch') return;
    const b = e.target.closest(SEL);
    if (b && !b.disabled) vibra('leve');
  }, { passive: true });
}
