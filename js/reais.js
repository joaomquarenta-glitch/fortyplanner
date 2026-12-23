// Fotografias e vídeos reais: no topo de cada secção, nas caixas do Início, na faixa e no menu de cima.
// Quem quer uma imagem escreve <i class="re" data-re="nome"></i> (re() faz isso) e este módulo enche-a.
//   data-re   um nome de img/real, ou vários separados por «|» (passam sozinhos). Também aceita endereços https.
//   data-de   um destino («Madeira» ou «Funchal, Portugal»): procura fotografias desse sítio.
// As imagens ficam montadas entre redesenhos, para um toque num botão não as fazer piscar.
// O Diário (secção) não leva nenhuma: é só escrita.
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const PC = matchMedia('(min-width: 861px)'), CALMO = matchMedia('(prefers-reduced-motion: reduce)');
const calmo = () => CALMO.matches || localStorage.getItem('fp-anim') === '0';

// Os que têm vídeo com o mesmo nome (.mp4, sem som, em círculo).
const VIDEOS = new Set(['agua', 'sono-dia', 'corrida', 'bolo', 'escrever', 'fogo', 'vinil', 'concerto', 'cascata', 'lisboa']);
// O ponto da fotografia que nunca pode ficar cortado.
const FOCO = { 'lisboa-nublado': '50% 0%', 'lisboa-sol': '30% 30%', 'lisboa-limpo': '40% 20%', 'lisboa-nevoeiro': '40% 60%', equilibrio: '79% 60%', balanco: '88% 80%', ideias: '56% 40%', bolo: '80% 82%', fogo: '76% 38%', 'sono-dia': '64% 25%', corrida: '68% 60%', escrever: '62% 30%', vinil: '78% 60%', instagram: '58% 55%', saude: '52% 28%', planta: '62% 66%', livros: '55% 62%', trabalho: '62% 70%', reunioes: '60% 45%', herois: '50% 18%', podcast: '66% 40%', familia: '55% 55%', mente: '30% 45%', fotografia: '78% 45%', revisao: '72% 62%', religiao: '50% 45%', dinheiro: '50% 78%', sonhos: '50% 35%', casa: '40% 60%', cinema: '40% 60%', calendario: '55% 55%', 'lisboa-dia': '60% 62%', 'lisboa-noite': '30% 45%', 'lisboa-manha': '60% 60%', paris: '50% 60%', japao: '70% 55%', lisboa: '55% 70%', algarve: '80% 60%', roma: '50% 40%', londres: '60% 55%', novaiorque: '45% 60%', porto: '50% 55%', barcelona: '58% 50%', acores: '50% 60%' };

export const SECCAO = {
  instagram: 'instagram', trabalho: 'trabalho', reunioes: 'reunioes', familia: 'familia', casa: 'casa', saude: 'saude', relaxar: 'cascata', religiao: 'religiao', livros: 'livros', dinheiro: 'dinheiro', mente: 'mente', sonhos: 'sonhos', herois: 'herois', podcast: 'podcast', calendario: 'calendario', revisao: 'revisao', fotografia: 'fotografia', filmes: 'cinema', musica: 'vinil', festivais: 'concerto', viagens: 'madeira-1|madeira-2|madeira-3|madeira-4', personalizar: 'lisboa-poente'
};

// cls: «mini» para caixas (não pede a imagem maior sem precisar) e «m» para botões (uma cópia de 480 px, sem vídeo).
export const re = (nome, cls = '', recurso = '') => `<i class="re${cls ? ' ' + cls : ''}" data-re="${esc(nome)}"${recurso ? ` data-rr="${esc(recurso)}"` : ''} aria-hidden="true"></i>`;
export const reDestino = (v, cls = '') => `<i class="re${cls ? ' ' + cls : ''}" data-de="${esc([v.destino, v.pais && v.pais !== v.destino ? v.pais : ''].filter(Boolean).join(', '))}" aria-hidden="true"></i>`;

// ---------- destinos ----------
// Fotografias já escolhidas para os destinos mais prováveis. Os outros procuram-se na Wikimedia Commons.
const SITIOS = [
  [/madeira|funchal|porto moniz|machico|camara de lobos|santana/, 'madeira-1|madeira-2|madeira-3|madeira-4'],
  [/acores|sao miguel|ponta delgada|sete cidades|furnas/, 'acores'],
  [/japao|toquio|quioto|kyoto|osaca|osaka|tokyo|hiroxima|hiroshima/, 'japao'],
  [/paris/, 'paris'], [/\broma\b|\brome\b/, 'roma'], [/londres|london/, 'londres'],
  [/nova iorque|nova york|new york|manhattan/, 'novaiorque'],
  [/algarve|\blagos\b|albufeira|portimao|\bfaro\b|tavira|sagres|vilamoura/, 'algarve'],
  [/^porto\b|vila nova de gaia/, 'porto'], [/barcelona/, 'barcelona'], [/lisboa|lisbon/, 'lisboa-dia|lisboa-manha|lisboa-poente|lisboa-noite']
];
const simples = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
export const curado = (lugar) => { const [cidade, ...resto] = simples(lugar).split(','); const acha = (t) => (SITIOS.find(([r]) => r.test(t)) || [])[1] || ''; return acha(cidade) || (/japao/.test(resto.join()) ? 'japao' : ''); };

const DIA = 864e5, CHAVE = 'fp-dest:';
const NAO = /\b(map|mapa|flag|bandeira|logo|coat|brasao|stamp|poster|portrait|diagram|plan|chart|bird|insect|butterfly|coin|interior|statue|museum)\b/i;
const semHtml = (h) => { const d = new DOMParser().parseFromString(String(h || ''), 'text/html'); return (d.body.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 60); };
// Só fotografias que a comunidade da Commons avaliou como de qualidade, ao largo e com resolução alta. Devolve [{u, c, p}].
async function procura(lugar) {
  const cidade = lugar.split(',')[0].trim();
  const q = `"${cidade.replace(/"/g, '')}" haswbstatement:P6731=Q63348049|P6731=Q63348069 filemime:image/jpeg`;
  const r = await fetch('https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrnamespace=6&gsrlimit=30&prop=imageinfo&iiprop=url%7Csize%7Cextmetadata&iiextmetadatafilter=Artist%7CLicenseShortName&iiurlwidth=1920&gsrsearch=' + encodeURIComponent(q));
  if (!r.ok) throw new Error('commons');
  const c = simples(cidade);
  return Object.values((await r.json()).query?.pages || {}).sort((a, b) => (a.index || 0) - (b.index || 0)).map((p) => ({ t: p.title || '', i: p.imageinfo?.[0] }))
    .filter(({ t, i }) => i && i.width >= 1800 && i.width / i.height > 1.25 && i.width / i.height < 2.6 && !NAO.test(t) && simples(t).includes(c) && /^https:\/\/upload\.wikimedia\.org\//.test(i.thumburl || ''))
    .slice(0, 4).map(({ i }) => ({ u: i.thumburl, p: i.descriptionurl, c: [semHtml(i.extmetadata?.Artist?.value), semHtml(i.extmetadata?.LicenseShortName?.value), 'Wikimedia Commons'].filter(Boolean).join(', ') }));
}
const aCaminho = new Map();
export function fotosDe(lugar) {
  const c = curado(lugar); if (c) return Promise.resolve({ nomes: c, fotos: [] });
  const k = CHAVE + simples(lugar);
  try { const g = JSON.parse(localStorage.getItem(k) || 'null'); if (g && Date.now() - g.t < (g.f.length ? 30 : 1) * DIA) return Promise.resolve({ nomes: '', fotos: g.f }); } catch { /* sem cópia */ }
  if (!aCaminho.has(k)) aCaminho.set(k, procura(lugar).then(async (f) => {
    if (!f.length) { const w = await (await import('./fs-net.js')).wiki(lugar.split(',')[0].trim()); if (w?.img && /\.jpe?g/i.test(w.img)) f = [{ u: w.img, p: w.url, c: 'Wikipédia' }]; }
    try { localStorage.setItem(k, JSON.stringify({ t: Date.now(), f })); } catch { /* sem espaço */ }
    return { nomes: '', fotos: f };
  }).catch(() => ({ nomes: '', fotos: [] })).finally(() => aCaminho.delete(k)));
  return aCaminho.get(k);
}

// A fotografia de uma secção num botão (menu «Mais» do telemóvel).
export const reSeccao = (id) => re(id === 'inicio' ? 'lisboa-dia' : id === 'diario' ? 'escrever' : SECCAO[id] ? SECCAO[id].split('|')[0] : 'lisboa-dia', 'mini m');

// ---------- montar ----------
const guardados = new Map(); // o que está no ecrã, pelo nome: volta ao sítio depois de um redesenho
const aVista = new IntersectionObserver((es) => es.forEach((e) => { e.target._vis = e.isIntersecting; anda(e.target); }), { threshold: 0.05 });
const podeVideo = () => { const c = navigator.connection; return !calmo() && !c?.saveData && (PC.matches || c?.type === 'wifi'); };

function anda(cx) {
  const v = cx.querySelector('video');
  if (v) {
    if (cx._vis && cx.isConnected && !document.hidden && podeVideo()) { if (!v.src) v.src = v.dataset.src; v.play().catch(() => {}); } else if (!v.paused) v.pause();
  }
  clearInterval(cx._t); cx._t = 0;
  const fs = cx.querySelectorAll('img');
  if (fs.length > 1 && cx._vis && !calmo()) cx._t = setInterval(() => { if (!cx.isConnected) { clearInterval(cx._t); return; } if (!document.hidden) passa(cx); }, 7000);
}
function passa(cx) {
  const fs = [...cx.querySelectorAll('img')]; if (fs.length < 2) return;
  const i = Math.max(0, fs.findIndex((f) => f.classList.contains('on'))), n = fs[(i + 1) % fs.length];
  if (n.dataset.src) { n.src = n.dataset.src; if (n.dataset.set) n.srcset = n.dataset.set; delete n.dataset.src; delete n.dataset.set; }
  const troca = () => { fs[i].classList.remove('on'); n.classList.add('on'); credito(cx, n); };
  if (n.complete && n.naturalWidth) troca(); else n.addEventListener('load', troca, { once: true });
}
function credito(cx, img) {
  const s = cx.querySelector('.re-cred'); if (!s) return;
  s.textContent = img._c ? 'Foto: ' + img._c : ''; if (s.tagName === 'A') s.href = img._p || '#';
}
function monta(lista, recurso, mini, ligacao, m) {
  const cx = document.createElement('span'); cx.className = 're-cx';
  const tam = mini ? '(max-width: 860px) 60vw, 460px' : '(max-width: 860px) 70vw, 100vw';
  lista.forEach((x, i) => {
    const f = new Image(); f.alt = ''; f.decoding = 'async'; f.sizes = tam; if (!i) f.className = 'on';
    const de = (n) => m ? [`img/real/${n}-m.webp`, ''] : [`img/real/${n}.webp`, `img/real/${n}-p.webp 1000w, img/real/${n}.webp 2000w`];
    const [src, set] = x.u ? [x.u, ''] : de(x.n);
    if (x.n && FOCO[x.n]) f.style.objectPosition = FOCO[x.n];
    if (x.u) { f.referrerPolicy = 'no-referrer'; f._c = x.c || ''; f._p = x.p || ''; }
    // Sem rede ou sem imagem: sai da roda; se era a única, entra a de recurso.
    f.addEventListener('error', () => {
      const on = f.classList.contains('on'); f.remove();
      const r = cx.querySelector('img');
      if (!r && recurso) { const n = recurso; recurso = ''; const g = new Image(); g.alt = ''; g.className = 'on'; g.sizes = tam; if (FOCO[n]) g.style.objectPosition = FOCO[n]; if (!m) g.srcset = de(n)[1]; g.src = de(n)[0]; cx.prepend(g); credito(cx, g); } else if (on && r) { r.classList.add('on'); if (r.dataset.src) { r.src = r.dataset.src; if (r.dataset.set) r.srcset = r.dataset.set; delete r.dataset.src; } credito(cx, r); }
    });
    if (i) { f.dataset.src = src; if (set) f.dataset.set = set; } else { if (set) f.srcset = set; f.src = src; }
    cx.append(f);
  });
  if (!m && lista.length === 1 && VIDEOS.has(lista[0].n)) {
    const v = document.createElement('video'); v.muted = true; v.loop = true; v.playsInline = true; v.preload = 'none'; v.disablePictureInPicture = true; v.tabIndex = -1; v.dataset.src = `img/real/${lista[0].n}.mp4`; v.style.objectPosition = FOCO[lista[0].n] || '';
    v.addEventListener('playing', () => v.classList.add('on')); cx.append(v);
  }
  if (lista.some((x) => x.c)) { const s = document.createElement(ligacao ? 'a' : 'small'); s.className = 're-cred'; if (ligacao) { s.target = '_blank'; s.rel = 'noopener'; } cx.append(s); credito(cx, cx.querySelector('img')); }
  aVista.observe(cx);
  return cx;
}
function poe(el, lista, recurso) {
  const mini = el.classList.contains('mini'), m = el.classList.contains('m'), lig = !el.closest('button, a'), k = JSON.stringify([lista, mini, lig, m]);
  let cx = (guardados.get(k) || []).find((c) => !c.isConnected);
  if (!cx) { cx = monta(lista, recurso, mini, lig, m); guardados.set(k, [...(guardados.get(k) || []).filter((c) => c.isConnected), cx]); }
  if (lig && lista.some((x) => x.c)) el.removeAttribute('aria-hidden');
  el.replaceChildren(cx); if (cx._vis) anda(cx);
}
const daLista = (s) => s.split('|').filter(Boolean).map((x) => (/^https:\/\//.test(x) ? { u: x } : /^[a-z0-9-]+$/.test(x) ? { n: x } : null)).filter(Boolean);

function enche(el) {
  const de = el.dataset.de;
  if (!de) { const l = daLista(el.dataset.re || ''); if (l.length) poe(el, l, el.dataset.rr); return; }
  const c = curado(de); if (c) { poe(el, daLista(c)); return; }
  poe(el, [{ n: 'aviao' }]);
  fotosDe(de).then(({ fotos }) => { if (el.isConnected && fotos.length) poe(el, fotos, 'aviao'); });
}

// ---------- o topo das secções ----------
const ligadas = () => localStorage.getItem('fp-ilu') !== '0';
const secAtual = () => (location.hash.replace(/^#\/?/, '') || 'inicio').split('/')[0];
// No telemóvel as caixas do Início são as de sempre, com a fotografia por trás.
const CARTOES = [['.in-hero', 'trabalho'], ['.dia-agua', 'agua'], ['.dia-sono', 'sono-dia'], ['.dia-mov', 'corrida'], ['.in-habits', 'planta'], ['.in-pulse', 'escrever'], ['.in-kpi-ig', 'instagram'], ['.in-kpi-fam', 'bolo'], ['.in-kpi-sd', 'saude'], ['.in-year', 'fogo'], ['.in-balance', 'equilibrio'], ['.mt-rev', 'balanco']];
// No computador, as caixas que são as mesmas do telemóvel. As outras já trazem a sua (inicio-pc.js).
// Nas Nuvens, «Despejar a cabeça» fica como está: a caixa clara entre as nuvens faz parte do desenho.
const CARTOES_PC = [...CARTOES.slice(-2), [':root:not([data-theme^="nuvens"]) .dia-cabeca', 'ideias']];

export function initReais(main, extras = []) {
  const olha = () => {
    const s = secAtual();
    if (ligadas() && SECCAO[s]) for (const h of main.querySelectorAll('.page-head:not(.re-topo)')) {
      if (!h.querySelector('h1')) continue;
      h.classList.add('re-topo'); if (!h.querySelector(':scope > .re')) h.insertAdjacentHTML('afterbegin', re(SECCAO[s]));
    }
    if (s === 'inicio' && ligadas()) for (const d of main.querySelectorAll('.in .in-dash')) for (const [q, n] of d.closest('.grande') ? CARTOES_PC : CARTOES) for (const c of d.querySelectorAll(q + ':not(.re-card)')) { c.classList.add('re-card'); c.insertAdjacentHTML('afterbegin', re(n, d.closest('.grande') ? '' : 'mini')); }
    for (const r of [main, ...extras]) for (const el of r.querySelectorAll('.re:empty')) enche(el);
  };
  // Largura e margens da página, para a fotografia ir de um lado ao outro mesmo com o painel do lado aberto.
  const mede = () => { const c = getComputedStyle(main); main.style.setProperty('--re-l', main.clientWidth + 'px'); main.style.setProperty('--re-e', c.paddingLeft); main.style.setProperty('--re-t', c.paddingTop); };
  new ResizeObserver(mede).observe(main); mede();
  const o = new MutationObserver(olha); [main, ...extras].forEach((r) => o.observe(r, { childList: true, subtree: true }));
  addEventListener('hashchange', olha);
  document.addEventListener('visibilitychange', () => document.querySelectorAll('.re-cx').forEach(anda));
  PC.addEventListener('change', () => document.querySelectorAll('.re-cx').forEach(anda));
  olha();
}
