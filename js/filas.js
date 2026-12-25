// As caixas do Início juntam-se em filas que passam para os lados, com setas e um botão com o nome de cada uma.
// As caixas são desenhadas por outros (inicio.js, dia.js, metas.js) e podem ser refeitas a qualquer momento:
// aqui só se trata do deslizar. A ordem é CSS (bento.js), por isso conta a posição no ecrã e não a do código.
const calmo = () => matchMedia('(prefers-reduced-motion: reduce)').matches || localStorage.getItem('fp-anim') === '0';

// [fila, [[id da caixa em bento.js, seletor, nome no botão]]]
export const FILAS = [
  ['corpo', 'Corpo', [['sono', '.dia-sono', 'Sono'], ['agua', '.dia-agua', 'Água'], ['mov', '.dia-mov', 'Movimento']]],
  ['vida', 'Família e trabalho', [['anos', '.in-kpi-fam', 'Família'], ['diario', '.in-pulse', 'Diário'], ['habitos', '.in-habits', 'Hábitos'], ['ig', '.in-kpi-ig', 'Instagram'], ['saude', '.in-kpi-sd', 'Saúde']]],
  ['balanco', 'Balanço', [['numeros', '.in-year', () => String(new Date().getFullYear())], ['roda', '.in-balance', 'Equilíbrio'], ['revisao', '.mt-rev', 'Revisão']]]
];
// A fila de uma caixa; as que estão sozinhas são a sua própria fila.
export const filaDe = (id) => (FILAS.find((f) => f[2].some((c) => c[0] === id)) || [id])[0];

const SETA = { e: ['Anterior', 'M15 5l-7 7 7 7'], d: ['Seguinte', 'M9 5l7 7-7 7'] };
const seta = (s) => `<button type="button" class="fx-seta ${s}" aria-label="${SETA[s][0]}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${SETA[s][1]}"/></svg></button>`;
export const fila = (id, caixas) => {
  const [, nome, cs] = FILAS.find((f) => f[0] === id);
  return `<section class="in-fila" data-fila="${id}" aria-label="${nome}"><div class="fx-rolo">${caixas}</div>${seta('e')}${seta('d')}<div class="fx-pts">${cs.map(([c, , n]) => `<button type="button" data-fl="${c}">${typeof n === 'function' ? n() : n}</button>`).join('')}</div></section>`;
};

// A fila do corpo abre na caixa que faz falta àquela hora: o Sono até ao meio-dia, a Água até às 18 h, o Movimento ao fim do dia.
const daHora = () => { const h = new Date().getHours(); return h < 12 ? 'sono' : h < 18 ? 'agua' : 'mov'; };

export function montaFilas(main) {
  const onde = {}; // fila → caixa que está à vista; sobrevive a cada redesenho do Início
  let hora = null;
  const caixas = (el) => FILAS.find((f) => f[0] === el.dataset.fila)[2].map(([id, s]) => ({ id, el: el.querySelector('.fx-rolo ' + s) })).filter((c) => c.el && c.el.getClientRects().length)
    .map((c) => ({ ...c, r: c.el.getBoundingClientRect() })).sort((a, b) => a.r.left - b.r.left);
  const meio = (r) => r.left + r.width / 2;
  const atual = (el, cs) => { const m = meio(el.querySelector('.fx-rolo').getBoundingClientRect()); return cs.reduce((a, c, i) => (Math.abs(meio(c.r) - m) < Math.abs(meio(cs[a].r) - m) ? i : a), 0); };
  function marca(el) {
    const cs = caixas(el); if (!cs.length) return;
    const i = atual(el, cs); onde[el.dataset.fila] = cs[i].id;
    el.classList.toggle('so-uma', cs.length < 2);
    el.querySelector('.fx-seta.e').disabled = i <= 0; el.querySelector('.fx-seta.d').disabled = i >= cs.length - 1;
    el.querySelectorAll('.fx-pts button').forEach((b) => b.setAttribute('aria-current', String(b.dataset.fl === cs[i].id)));
  }
  function vai(el, id, suave = true) {
    const c = caixas(el).find((x) => x.id === id), R = el.querySelector('.fx-rolo'); if (!c) return;
    onde[el.dataset.fila] = id;
    const d = meio(c.r) - meio(R.getBoundingClientRect()); if (Math.abs(d) < 1) return; // já lá está: mandar deslizar parava o deslizar da página
    R.scrollTo({ left: R.scrollLeft + d, behavior: suave && !calmo() ? 'smooth' : 'instant' });
  }
  const passo = (el, d) => { const cs = caixas(el), c = cs[atual(el, cs) + d]; if (c) vai(el, c.id); };
  // Carregar numa caixa que só espreita ao lado trá-la para o meio, em vez de carregar num botão meio tapado.
  const clique = (e) => {
    const el = e.target.closest?.('.in-fila'); if (!el) return;
    const s = e.target.closest('.fx-seta'), b = e.target.closest('[data-fl]');
    if (s) { passo(el, s.classList.contains('d') ? 1 : -1); return; }
    if (b) { vai(el, b.dataset.fl); return; }
    const c = e.detail && caixas(el).find((x) => x.el.contains(e.target)); if (!c) return;
    const m = meio(el.querySelector('.fx-rolo').getBoundingClientRect());
    if (c.r.left > m || c.r.right < m) { e.preventDefault(); e.stopPropagation(); vai(el, c.id); }
  };
  main.addEventListener('click', clique, true);
  // Escrever num campo, ou chegar com o teclado, traz a caixa toda para o meio (o navegador só mostra o bocado que falta).
  const foco = (e) => { const el = e.target.closest?.('.in-fila'), c = el && e.target.matches(':focus-visible') && caixas(el).find((x) => x.el.contains(e.target)); if (c && Math.abs(meio(c.r) - meio(el.querySelector('.fx-rolo').getBoundingClientRect())) > 2) vai(el, c.id); };
  main.addEventListener('focusin', foco);
  // As caixas refeitas (mais um copo, os passos) não fazem a fila voltar atrás.
  const refeitas = new MutationObserver((ms) => new Set(ms.filter((m) => [...m.addedNodes].some((n) => n.classList?.contains('card'))).map((m) => m.target.closest('.in-fila'))).forEach((el) => { if (el?.isConnected) { vai(el, onde[el.dataset.fila], false); marca(el); } }));
  // Mudar de tamanho (rodar o telemóvel, abrir o painel) deixa a mesma caixa no meio.
  const tam = new ResizeObserver((es) => es.forEach((x) => { const el = x.target.closest('.in-fila'); if (el && x.target.clientWidth) { vai(el, onde[el.dataset.fila], false); marca(el); } }));
  return {
    // depois de cada redesenho do Início
    poe() {
      if (hora !== daHora()) onde.corpo = hora = daHora(); // ao abrir, ou quando muda a parte do dia; no resto do tempo manda quem usa
      tam.disconnect(); refeitas.disconnect();
      main.querySelectorAll('.in-fila').forEach((el) => {
        const R = el.querySelector('.fx-rolo'); let t = 0;
        vai(el, onde[el.dataset.fila], false); marca(el); tam.observe(R); refeitas.observe(R, { childList: true, subtree: true });
        R.addEventListener('scroll', () => { clearTimeout(t); t = setTimeout(() => { if (R.isConnected && R.clientWidth) marca(el); }, 100); }, { passive: true });
      });
    },
    // depois de mudar a ordem ou de esconder caixas
    marca() { main.querySelectorAll('.in-fila').forEach(marca); },
    // abre a fila nesta caixa
    abre(id) { const el = main.querySelector(`[data-fila="${filaDe(id)}"]`); if (el) { vai(el, id, false); marca(el); } },
    fim() { tam.disconnect(); refeitas.disconnect(); main.removeEventListener('click', clique, true); main.removeEventListener('focusin', foco); }
  };
}
