// Tema «Nuvens»: a luz do mar de nuvens em cada secção (acompanha a fotografia do topo) e o menu do computador,
// que começa por cima da fotografia e ganha fundo quando se desce. O resto é CSS e imagens (img/ceu-*.webp, tools/ceu/).
import { fase } from './paisagem.js';
import { podeAnimar } from './toque.js';
import { BG_OF } from './aspeto.js';

const POENTE = new Set(['viagens', 'familia', 'instagram', 'fotografia', 'religiao', 'herois', 'calendario']);
const NOITE = new Set(['musica', 'filmes', 'festivais', 'sonhos', 'podcast', 'reunioes', 'trabalho', 'revisao']);
const TOPO = '.re-topo, .com-cena, .sv-hero, .rx-hero, .bt-faixa';

// A barra do Android continua a fotografia: fica com a cor média da faixa de cima (o CSS derrete a mesma cor nos primeiros pontos da imagem).
const cores = new Map();
function corDeCima(img) {
  if (cores.has(img.currentSrc)) return cores.get(img.currentSrc);
  let cor = '';
  try {
    const c = document.createElement('canvas'); c.width = 16; c.height = 1; const x = c.getContext('2d', { willReadFrequently: true });
    // só a parte que se vê: a imagem enche a caixa, por isso pode haver cortes em cima e aos lados
    const w = img.clientWidth, h = img.clientHeight, k = Math.max(w / img.naturalWidth, h / img.naturalHeight), [fx, fy] = getComputedStyle(img).objectPosition.split(' ').map((v) => parseFloat(v) / 100);
    x.drawImage(img, (img.naturalWidth - w / k) * fx, (img.naturalHeight - h / k) * fy, w / k, h / k * .08, 0, 0, 16, 1);
    const d = x.getImageData(0, 0, 16, 1).data, m = [0, 1, 2].map((i) => { let s = 0; for (let j = i; j < 64; j += 4) s += d[j]; return Math.round(s / 16); });
    // um pouco de violeta, como o resto do céu
    cor = '#' + m.map((v, i) => Math.round(v * .72 + [38, 24, 92][i] * .28).toString(16).padStart(2, '0')).join('');
  } catch (e) { return ''; } // imagem de outro sítio: fica a cor do tema
  cores.set(img.currentSrc, cor); return cor;
}

export function initCeu(main) {
  const barra = document.querySelector('meta[name="theme-color"]');
  const pinta = () => {
    const tema = document.documentElement.dataset.theme || '', topo = 'ceu' in document.body.dataset && main.querySelector(TOPO);
    let cor = '';
    if (topo) {
      const img = topo.querySelector(':scope > .re img.on, :scope > .in-cena img.on');
      if (img && img.complete && img.naturalWidth && img.clientWidth) { cor = corDeCima(img); if (cor) topo.style.setProperty('--barra', cor); }
      if (topo.getBoundingClientRect().bottom < 90) cor = '';
    }
    cor ||= BG_OF[tema]; if (barra && cor && barra.content !== cor) barra.content = cor;
  };
  const corpo = document.body;
  let quadro = 0;
  const pedePinta = () => { quadro ||= requestAnimationFrame(() => { quadro = 0; pinta(); }); };
  const desce = () => { corpo.classList.toggle('no-topo', scrollY < 40); pedePinta(); };
  // o céu por trás de tudo segue o dia lá fora: manhã, dia, pôr do sol, noite
  const hora = () => { document.documentElement.dataset.hora = fase().nome; };
  hora(); setInterval(hora, 5 * 60 * 1000); document.addEventListener('visibilitychange', () => { if (!document.hidden) hora(); });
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
  main.addEventListener('load', pedePinta, true); // cada fotografia do topo que chega
  main.addEventListener('transitionend', (e) => { if (e.target.closest?.('.re-cx')) pedePinta(); }); // e cada troca
  olha();
  main.addEventListener('click', entraPelaFoto);
}

// Entrar pela fotografia: o cartão cresce até ser o topo da secção. Se a secção demorar, muda-se na mesma, sem esperar por ela.
function entraPelaFoto(e) {
  const a = e.target.closest('a[href^="#/"]'), cartao = a && a.closest('.nv-foto, .cx, .fx-sl');
  if (!cartao || !cartao.querySelector('.re, .nv-foto-i img') || e.button || e.ctrlKey || e.metaKey || e.shiftKey || !podeAnimar() || !(document.documentElement.dataset.theme || '').startsWith('nuvens') || a.getAttribute('href') === location.hash) return;
  e.preventDefault();
  const raiz = document.documentElement, main = e.currentTarget, alvo = () => main.querySelector(':is(.re-topo, .rx-hero, .bt-faixa) > .re, .sv-hero > :is(.re, .sv-hbg)');
  raiz.dataset.vt = 'foto'; cartao.style.viewTransitionName = 'fp-foto';
  let para = null, nomes = [];
  const vt = document.startViewTransition(async () => {
    cartao.style.viewTransitionName = '';
    const mudou = new Promise((ok) => addEventListener('hashchange', ok, { once: true }));
    location.hash = a.getAttribute('href'); await mudou;
    const t0 = performance.now();
    while (!(para = alvo()) && performance.now() - t0 < 450) await new Promise((ok) => setTimeout(ok, 16));
    if (!para) return;
    const img = para.querySelector('img'); if (img && !img.complete) await Promise.race([img.decode().catch(() => {}), new Promise((ok) => setTimeout(ok, 250))]);
    para.style.viewTransitionName = 'fp-foto';
    // o título e os botões do topo ficam por cima da fotografia enquanto ela cresce
    nomes = [...para.parentElement.children].filter((x) => x !== para && x.offsetHeight).slice(0, 5); nomes.forEach((x, i) => { x.style.viewTransitionName = 'fp-topo-' + i; });
  });
  vt.ready.catch(() => {});
  vt.finished.catch(() => {}).finally(() => { if (raiz.dataset.vt === 'foto') delete raiz.dataset.vt; [para, ...nomes].forEach((x) => { if (x) x.style.viewTransitionName = ''; }); });
}
