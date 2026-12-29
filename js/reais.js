// Fotografias e vídeos reais: no topo de cada secção, nas caixas do Início, na faixa e no menu de cima.
// Quem quer uma imagem escreve <i class="re" data-re="nome"></i> (re() faz isso) e este módulo enche-a.
//   data-re   um nome de img/real, ou vários separados por «|» (passam sozinhos). Também aceita endereços https.
//   data-de   um destino («Madeira» ou «Funchal, Portugal»): procura fotografias desse sítio.
// As imagens ficam montadas entre redesenhos, para um toque num botão não as fazer piscar.
// O Diário (secção) não leva nenhuma: é só escrita.
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const PC = matchMedia('(min-width: 861px)'), CALMO = matchMedia('(prefers-reduced-motion: reduce)');
const calmo = () => CALMO.matches || localStorage.getItem('fp-anim') === '0';

// Quem tem vídeo (sem som, em círculo): ao largo nome.mp4 e a cópia pequena nome-m.mp4; ao alto nome-t.mp4 e nome-c.mp4.
// A fotografia com o mesmo nome é a primeira imagem do vídeo: aparece logo e nada salta quando ele começa. Fazem-se com tools/reais/videos.py.
const VIDEOS = new Set(['acores', 'agua', 'algarve', 'aurora', 'aviao', 'balanco', 'barcelona', 'bolo', 'cafe', 'calendario', 'cama', 'casa', 'cascata', 'cinema', 'comboio', 'concerto', 'corrida', 'cozinha', 'dinheiro', 'equilibrio', 'escrever', 'familia', 'fogo', 'fotografia', 'gold', 'pilates', 'guitarra', 'herois', 'instagram', 'japao', 'lisboa', 'lisboa-dia', 'lisboa-limpo', 'lisboa-nublado', 'lisboa-poente', 'lisboa-sol', 'livros', 'londres', 'madeira-1', 'madeira-2', 'madeira-3', 'madeira-4', 'mente', 'novaiorque', 'op-ecra', 'op-fluido', 'op-camaras', 'op-zoom', 'op-macro', 'op-video', 'op-lento', 'op-agua', 'op-som', 'op-chip', 'op-frio', 'op-noite', 'op-carga', 'op-rosto', 'op-ceu', 'op-metal', 'op-cor', 'paraquedas', 'paris', 'planta', 'podcast', 'porto', 'religiao', 'reunioes', 'revisao', 'roma', 'roupa', 'santiago', 'saude', 'sonhos', 'sono-dia', 'varanda', 'vinil']);
const SO_ALTO = new Set(['lisboa-manha', 'lisboa-noite']); // destes só há vídeo ao alto: ao largo fica a fotografia
// O ponto da fotografia que nunca pode ficar cortado.
const FOCO = { cama: '50% 55%', roupa: '40% 50%', cozinha: '75% 50%', santiago: '42% 55%', comboio: '50% 50%', guitarra: '35% 45%', paraquedas: '50% 55%', varanda: '50% 65%', aurora: '60% 60%', 'lisboa-nublado': '50% 50%', 'lisboa-sol': '75% 45%', 'lisboa-limpo': '60% 40%', 'lisboa-nevoeiro': '40% 60%', equilibrio: '75% 58%', balanco: '50% 45%', bolo: '80% 82%', fogo: '76% 38%', 'sono-dia': '64% 25%', corrida: '68% 60%', escrever: '62% 30%', vinil: '78% 60%', instagram: '40% 60%', saude: '25% 35%', gold: '40% 60%', planta: '60% 75%', livros: '50% 60%', cafe: '40% 45%', reunioes: '50% 50%', herois: '50% 28%', podcast: '50% 40%', familia: '80% 62%', mente: '50% 62%', fotografia: '95% 78%', revisao: '55% 40%', religiao: '50% 65%', dinheiro: '60% 70%', sonhos: '50% 45%', casa: '40% 60%', cinema: '40% 40%', calendario: '40% 55%', 'lisboa-dia': '55% 40%', 'lisboa-noite': '30% 45%', 'lisboa-manha': '60% 60%', paris: '55% 40%', japao: '75% 50%', lisboa: '55% 70%', algarve: '75% 50%', roma: '25% 50%', londres: '35% 45%', novaiorque: '45% 50%', porto: '45% 50%', barcelona: '60% 50%', acores: '50% 50%', aviao: '55% 45%', 'lisboa-poente': '50% 45%', 'madeira-1': '65% 40%', 'madeira-2': '50% 40%', 'madeira-3': '50% 40%', 'madeira-4': '50% 45%' };

export const SECCAO = {
  instagram: 'instagram', trabalho: 'cafe', reunioes: 'reunioes', familia: 'familia', casa: 'casa', saude: 'saude', gold: 'gold', pilates: 'pilates', relaxar: 'cascata', religiao: 'religiao', livros: 'livros', dinheiro: 'dinheiro', mente: 'mente', sonhos: 'sonhos', herois: 'herois', podcast: 'podcast', calendario: 'calendario', revisao: 'revisao', fotografia: 'fotografia', filmes: 'cinema', musica: 'vinil', festivais: 'concerto', viagens: 'madeira-1|madeira-2|madeira-3|madeira-4', oppo: 'op-metal', criar: 'op-cor', personalizar: 'lisboa-poente'
};

// cls: «mini» para caixas (não pede a imagem maior sem precisar) e «m» para botões (cópias pequenas).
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
// Com Wi-Fi e com dados móveis (cada vídeo fica guardado depois da primeira vez, em sw.js). Só a poupança de dados e o modo sem animações o impedem.
const podeVideo = () => !calmo() && !navigator.connection?.saveData;

// Mexe o que está no ecrã, a começar pelo que está mais ao centro, até ao que um telemóvel mostra sem esforço: 16 vídeos ou 12 milhões de pontos. Com uma janela aberta (o «Mais»), só o que está nela.
let marcado = 0;
const anda = (cx) => {
  clearInterval(cx._t); cx._t = 0;
  if (cx.querySelectorAll('img').length > 1 && cx._vis && !calmo()) cx._t = setInterval(() => { if (!cx.isConnected) { clearInterval(cx._t); return; } if (!document.hidden) passa(cx); }, 9000);
  if (!marcado) marcado = requestAnimationFrame(() => { marcado = 0; reparte(); });
};
const cxs = new Set();
// Fora do ecrã para logo; passados uns segundos larga o vídeo, para o telemóvel não o ter na memória (volta da cópia guardada).
function para(cx) {
  const v = cx._v; if (!v) return;
  v.pause(); clearTimeout(cx._l);
  cx._l = setTimeout(() => { if (cx._v !== v || !v.paused || (cx._vis && cx.isConnected)) return; cx._v = null; v.removeAttribute('src'); v.load(); v.remove(); }, 6000);
}
function reparte() {
  const pode = podeVideo() && !document.hidden, meio = innerHeight / 2, janela = [...document.querySelectorAll('dialog[open], .rx-ov:not(.sai)')].pop(); let n = 16, pontos = 12e6;
  for (const cx of cxs) if (!cx.isConnected) { para(cx); cxs.delete(cx); }
  const l = [...cxs].map((cx) => { const r = cx.getBoundingClientRect(); return [cx, Math.abs(r.top + r.height / 2 - meio)]; }).sort((a, b) => a[1] - b[1]);
  for (const [cx] of l) {
    const f = cx.querySelector('img.on'), src = f?._vid || '', custo = /-[mc]\.mp4$/.test(src) ? 45e4 : 2e6;
    if (!src || !pode || !cx._vis || (janela && !janela.contains(cx)) || n < 1 || pontos < custo) { para(cx); continue; }
    n--; pontos -= custo;
    let v = cx._v;
    if (v?.dataset.src !== src) {
      if (v) { const velho = v; velho.classList.remove('on'); setTimeout(() => { velho.pause(); velho.removeAttribute('src'); velho.remove(); }, 1200); }
      v = cx._v = document.createElement('video'); v.muted = true; v.loop = true; v.playsInline = true; v.preload = 'auto'; v.disablePictureInPicture = true; v.tabIndex = -1; v.dataset.src = src; v.style.objectPosition = f.style.objectPosition;
      v.addEventListener('playing', () => { if (cx._v === v) v.classList.add('on'); });
      v.addEventListener('error', () => { if (!v.getAttribute('src')) return; v.remove(); f._vid = ''; if (cx._v === v) cx._v = null; }, { once: true });
      [...cx.querySelectorAll('img, video')].pop().after(v); v.src = src;
    }
    clearTimeout(cx._l); if (v.paused) v.play().catch(() => {});
  }
}
function passa(cx) {
  const fs = [...cx.querySelectorAll('img')]; if (fs.length < 2) return;
  const i = Math.max(0, fs.findIndex((f) => f.classList.contains('on'))), n = fs[(i + 1) % fs.length];
  if (n.dataset.src) { n.src = n.dataset.src; if (n.dataset.set) n.srcset = n.dataset.set; delete n.dataset.src; delete n.dataset.set; }
  const troca = () => { fs[i].classList.remove('on'); n.classList.add('on'); credito(cx, n); anda(cx); };
  if (n.complete && n.naturalWidth) troca(); else n.addEventListener('load', troca, { once: true });
}
function credito(cx, img) {
  const s = cx.querySelector('.re-cred'); if (!s) return;
  s.textContent = img._c ? 'Foto: ' + img._c : ''; if (s.tagName === 'A') s.href = img._p || '#';
}
// Que ficheiro pedir: depende da caixa. A fotografia enche a caixa toda, por isso numa caixa alta conta a altura, e um corte ao alto (-t, -c) dá o dobro da nitidez com o mesmo peso.
const POUPA = () => !!navigator.connection?.saveData;
// Até 1,15 de largura por 1 de altura o corte ao alto tem mais pontos para dar do que o ao largo.
const medidas = (el) => { const r = el.getBoundingClientRect(), alta = r.width / r.height <= 1.15; el._m = r.width && r.height ? { alta, px: Math.ceil(Math.max(r.width, r.height * (alta ? .84 : 1.5)) / 40) * 40 } : null; };
function ficheiros(n, m, md) {
  const b = 'img/real/' + n;
  if (md?.alta && !POUPA()) return [`${b}-${m ? 'c' : 't'}.webp`, `${b}-c.webp 554w, ${b}-t.webp 1200w`];
  if (m && !(md && md.px * devicePixelRatio > 560)) return [b + '-m.webp', ''];
  return POUPA() ? [b + '-p.webp', ''] : [b + '.webp', `${b}-p.webp 1000w, ${b}.webp 2000w`];
}
// O vídeo que cabe na caixa: o inteiro para os topos e caixas grandes, a cópia pequena para botões e cartões (metade dos pontos do ecrã já não se distinguem).
function video(n, m, md) {
  const px = md ? md.px * devicePixelRatio : 0, b = 'img/real/' + n;
  if (md?.alta) return VIDEOS.has(n) || SO_ALTO.has(n) ? `${b}-${px > 960 ? 't' : 'c'}.mp4` : '';
  return VIDEOS.has(n) ? `${b}${(md ? px > 1000 : !m) ? '' : '-m'}.mp4` : '';
}
function monta(lista, recurso, mini, ligacao, m, md, ja) {
  const cx = document.createElement('span'); cx.className = 're-cx';
  const tam = md ? md.px + 'px' : mini ? '(max-width: 860px) 60vw, 460px' : '100vw';
  lista.forEach((x, i) => {
    const f = new Image(); f.alt = ''; f.decoding = 'async'; if (!ja) f.loading = 'lazy'; f.sizes = tam; if (!i) f.className = 'on';
    const de = (n) => ficheiros(n, m, md);
    const [src, set] = x.u ? [x.u, ''] : de(x.n);
    if (x.n && FOCO[x.n]) f.style.objectPosition = FOCO[x.n];
    if (x.n) f._vid = video(x.n, m, md);
    if (x.u) { f.referrerPolicy = 'no-referrer'; f._c = x.c || ''; f._p = x.p || ''; }
    // Sem rede ou sem imagem: sai da roda; se era a única, entra a de recurso.
    f.addEventListener('error', () => {
      const on = f.classList.contains('on'); f.remove();
      const r = cx.querySelector('img');
      if (!r && recurso) { const n = recurso; recurso = ''; const g = new Image(); g.alt = ''; g.className = 'on'; g.sizes = tam; if (FOCO[n]) g.style.objectPosition = FOCO[n]; if (de(n)[1]) g.srcset = de(n)[1]; g.src = de(n)[0]; g._vid = video(n, m, md); cx.prepend(g); credito(cx, g); anda(cx); } else if (on && r) { r.classList.add('on'); if (r.dataset.src) { r.src = r.dataset.src; if (r.dataset.set) r.srcset = r.dataset.set; delete r.dataset.src; } credito(cx, r); anda(cx); }
    });
    if (i) { f.dataset.src = src; if (set) f.dataset.set = set; } else { if (set) f.srcset = set; f.src = src; }
    cx.append(f);
  });
  if (lista.some((x) => x.c)) { const s = document.createElement(ligacao ? 'a' : 'small'); s.className = 're-cred'; if (ligacao) { s.target = '_blank'; s.rel = 'noopener'; } cx.append(s); credito(cx, cx.querySelector('img')); }
  aVista.observe(cx); cxs.add(cx);
  return cx;
}
function poe(el, lista, recurso) {
  const mini = el.classList.contains('mini'), m = el.classList.contains('m'), lig = !el.closest('button, a'), md = el._m, k = JSON.stringify([lista, mini, lig, m, md]);
  let cx = (guardados.get(k) || []).find((c) => !c.isConnected);
  if (!cx) { cx = monta(lista, recurso, mini, lig, m, md, !!el.closest('.page-head, .in-cena, .rx-hero, .sv-hero, .nv-fila')); guardados.set(k, [...(guardados.get(k) || []).filter((c) => c.isConnected), cx]); }
  if (lig && lista.some((x) => x.c)) el.removeAttribute('aria-hidden');
  el.replaceChildren(cx); cxs.add(cx); if (cx._vis) anda(cx);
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
// As caixas do Início que não trazem já a sua fotografia (as outras, em inicio-pc.js, trazem).
const CARTOES = [['.in-balance', 'equilibrio'], ['.mt-rev', 'balanco']];

export function initReais(main, extras = []) {
  const olha = () => {
    const s = secAtual();
    if (ligadas() && SECCAO[s]) for (const h of main.querySelectorAll('.page-head:not(.re-topo)')) {
      if (!h.querySelector('h1')) continue;
      h.classList.add('re-topo'); if (!h.querySelector(':scope > .re')) h.insertAdjacentHTML('afterbegin', re(SECCAO[s]));
    }
    if (s === 'inicio' && ligadas()) for (const d of main.querySelectorAll('.in .in-dash')) for (const [q, n] of CARTOES) for (const c of d.querySelectorAll(q + ':not(.re-card)')) { c.classList.add('re-card'); c.insertAdjacentHTML('afterbegin', re(n)); }
    const novas = [main, ...extras].flatMap((r) => [...r.querySelectorAll('.re:empty')]); novas.forEach(medidas); novas.forEach(enche); // primeiro mede tudo, depois mexe
  };
  // Largura e margens da página, para a fotografia ir de um lado ao outro mesmo com o painel do lado aberto.
  const mede = () => { const c = getComputedStyle(main); main.style.setProperty('--re-l', main.clientWidth + 'px'); main.style.setProperty('--re-e', c.paddingLeft); main.style.setProperty('--re-t', c.paddingTop); };
  new ResizeObserver(mede).observe(main); mede();
  const o = new MutationObserver(olha); [main, ...extras].forEach((r) => o.observe(r, { childList: true, subtree: true }));
  addEventListener('hashchange', olha);
  document.addEventListener('fp-janela', () => document.querySelectorAll('.re-cx').forEach(anda));
  document.addEventListener('close', () => document.querySelectorAll('.re-cx').forEach(anda), true); // fechou-se uma janela
  document.addEventListener('visibilitychange', () => document.querySelectorAll('.re-cx').forEach(anda));
  navigator.connection?.addEventListener?.('change', () => document.querySelectorAll('.re-cx').forEach(anda));
  olha();
}
