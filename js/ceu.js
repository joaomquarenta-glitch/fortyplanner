// Tema «Nuvens»: a luz do mar de nuvens em cada secção (acompanha a fotografia do topo) e o menu do computador,
// que começa por cima da fotografia e ganha fundo quando se desce. O resto é CSS e imagens (img/ceu-*.webp, tools/ceu/).
const POENTE = new Set(['viagens', 'familia', 'instagram', 'fotografia', 'religiao', 'herois', 'calendario']);
const NOITE = new Set(['musica', 'filmes', 'festivais', 'sonhos', 'podcast', 'reunioes', 'trabalho', 'revisao']);
const TOPO = '.re-topo, .com-cena, .sv-hero, .rx-hero, .bt-faixa';

export function initCeu(main) {
  const corpo = document.body;
  const desce = () => corpo.classList.toggle('no-topo', scrollY < 40);
  let pedido = 0;
  const olha = () => {
    pedido = 0;
    const s = location.hash.slice(2).split('/')[0], topos = main.querySelectorAll(TOPO), luz = POENTE.has(s) ? 'poente' : NOITE.has(s) ? 'noite' : 'dia';
    const ha = topos.length > 0 && (document.documentElement.dataset.theme || '').startsWith('nuvens');
    if (ha !== 'ceu' in corpo.dataset) { if (ha) corpo.dataset.ceu = ''; else delete corpo.dataset.ceu; }
    topos.forEach((t) => { if (!t.classList.contains('com-cena') && t.dataset.luz !== luz) t.dataset.luz = luz; });
    desce();
  };
  const pede = () => { pedido ||= requestAnimationFrame(olha); };
  new MutationObserver(pede).observe(main, { childList: true, subtree: true });
  ['fp-tema', 'hashchange'].forEach((e) => addEventListener(e, pede));
  addEventListener('scroll', desce, { passive: true });
  olha();
}
