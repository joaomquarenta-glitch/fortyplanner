// Leitor dos Livros · abrir um ficheiro (EPUB, Kindle sem proteção ou PDF) e tirar dele só o texto e as imagens.
// O leitor nunca mostra o HTML do livro: refaz-se tudo a partir das palavras, por isso nada que venha no ficheiro corre na app.
// Quem percebe os formatos é o lib/livros (foliate-js, licença MIT). Livros com proteção (DRM) não se abrem nem se desprotegem.
const LIB = new URL('../lib/', import.meta.url).href;
export const PAL_PAG = 250; // palavras de uma página: igual em todos os ecrãs e tamanhos de letra
const PARTE = 5000; // palavras que se põem no ecrã de cada vez
const erro = (cod) => Object.assign(new Error(cod), { cod });

async function zip(blob) {
  const { configure, ZipReader, BlobReader, TextWriter, BlobWriter } = await import(LIB + 'livros/zip.js');
  configure({ useWebWorkers: false });
  const m = new Map((await new ZipReader(new BlobReader(blob)).getEntries()).map((e) => [e.filename, e]));
  return { m, loadText: (n) => m.has(n) ? m.get(n).getData(new TextWriter()) : null, loadBlob: (n, t) => m.has(n) ? m.get(n).getData(new BlobWriter(t)) : null, getSize: (n) => m.get(n)?.uncompressedSize ?? 0 };
}

/** Que ficheiro é: 'epub', 'kindle', 'pdf' ou ''. Vê-se pelo conteúdo, não pelo nome. */
export async function tipoDe(blob) {
  const b = new Uint8Array(await blob.slice(0, 68).arrayBuffer()), s = String.fromCharCode(...b);
  if (s.startsWith('%PDF')) return 'pdf';
  if (s.slice(60) === 'BOOKMOBI') return 'kindle';
  if (s.startsWith('PK')) return 'epub';
  return '';
}

const TITULO = /^h[1-6]$/, BLOCO = new Set(['p', 'div', 'li', 'blockquote', 'dd', 'dt', 'figcaption', 'pre', 'tr', 'section', 'article', 'table', 'ul', 'ol', 'dl', 'figure', 'center', 'header', 'footer', 'aside', 'body']);
const SALTA = new Set(['script', 'style', 'head', 'title', 'nav', 'iframe', 'object', 'audio', 'video', 'form', 'template', 'link', 'meta']);

// Junta as palavras de um livro, bloco a bloco.
function colector() {
  const L = { W: [], G: [], B: [], toc: [], S: [] }; let b = null, cola = false;
  const fecha = () => { if (b) { b.z = L.W.length - 1; if (b.z >= b.a) { if (b.c === 'p' && L.W.slice(b.a, b.z + 1).every((w) => /^[*•·~_=—–-]+$/.test(w))) b.c = 's'; L.B.push(b); } } b = null; cola = false; };
  const abre = (c) => { fecha(); b = { c, a: L.W.length }; };
  const texto = (t, g) => {
    if (!t) return; if (!b) { if (!t.trim()) return; abre('p'); }
    const ps = t.split(/[\s\u00a0]+/); let i = 0;
    if (ps[0] === '') { cola = false; i = 1; }
    for (; i < ps.length; i++) { const w = ps[i]; if (!w) { cola = false; break; } if (cola && i === 0) L.W[L.W.length - 1] += w; else { L.W.push(w); L.G.push(g); } cola = i === ps.length - 1; }
  };
  const imagem = (url) => { fecha(); L.B.push({ c: 'i', a: L.W.length, z: L.W.length, url }); L.W.push(''); L.G.push(0); };
  // uma quebra é um verso; duas seguidas são um parágrafo (livros antigos só com <br>)
  const linha = () => { const d = !b || b.a === L.W.length; abre('l'); b.d = d; };
  return { L, abre, fecha, texto, imagem, linha, espaco: () => { cola = false; }, onde: () => (b && L.W.length > b.a ? L.W.length : L.W.length) };
}

function percorre(doc, C, { img, marcas }) {
  const vai = (n, g, ctx) => {
    if (n.nodeType === 3 || n.nodeType === 4) {
      if (ctx.pre && n.data.includes('\n')) { n.data.split('\n').forEach((l, k) => { if (k) C.abre('l'); C.texto(l, g); }); return; }
      C.texto(n.data, g); return;
    }
    if (n.nodeType !== 1) return;
    const t = n.localName.toLowerCase(); if (SALTA.has(t) || n.hasAttribute('hidden')) return;
    // O cabeçalho e a licença que o Projeto Gutenberg junta a cada livro não fazem parte da história.
    if (/\bpg-boilerplate\b/.test(n.getAttribute('class') || '') || /^pg-(header|footer)$/.test(n.id)) return;
    const m = marcas.get(n);
    if (t === 'br') { if (ctx.h) C.espaco(); else C.linha(); return; }
    if (t === 'hr') { C.fecha(); return; }
    if (t === 'img' || t === 'image') { const u = img(n.getAttribute('src') || n.getAttribute('href') || n.getAttribute('xlink:href') || n.getAttributeNS('http://www.w3.org/1999/xlink', 'href')); if (m) m.forEach((x) => { x.i = C.L.W.length; }); if (u) C.imagem(u); return; }
    const h = TITULO.test(t), bl = h || BLOCO.has(t), q = ctx.q || t === 'blockquote';
    if (bl) C.abre(h ? (t < 'h3' ? 'h' : 'k') : q ? 'q' : 'p');
    if (m) m.forEach((x) => { x.i = C.L.W.length; });
    const g2 = t === 'i' || t === 'em' || t === 'cite' ? g | 1 : (t === 'b' || t === 'strong') && !h ? g | 2 : g;
    if (t === 'td' || t === 'th') C.espaco();
    n.childNodes.forEach((x) => vai(x, g2, { h: ctx.h || h, q, pre: ctx.pre || t === 'pre' }));
    if (bl) C.fecha();
  };
  C.L.S.push(C.L.W.length); vai(doc.body || doc.documentElement, 0, {}); C.fecha();
}

const limpa = (t) => String(t || '').replace(/\s+/g, ' ').replace(/^[\s+*_=~]+|[\s+*_=~]+$/g, '').trim();
const umTexto = (x) => typeof x === 'string' ? x : x && typeof x === 'object' ? (x.pt || x['pt-PT'] || Object.values(x)[0] || '') : '';
const autores = (x) => [].concat(x || []).map((a) => umTexto(typeof a === 'string' ? a : a?.name)).filter(Boolean).join(', ');

async function doTexto(blob, tipo) {
  let livro, z = null;
  if (tipo === 'epub') {
    try { z = await zip(blob); } catch (e) { throw erro('estragado'); }
    if (!z.m.has('META-INF/container.xml')) throw erro('tipo');
    const enc = z.m.has('META-INF/encryption.xml') ? await z.loadText('META-INF/encryption.xml') : '';
    if (z.m.has('META-INF/license.lcpl') || z.m.has('META-INF/rights.xml') || [...enc.matchAll(/EncryptionMethod[^>]*Algorithm="([^"]+)"/g)].some(([, a]) => !/idpf\.org\/2008\/embedding|ns\.adobe\.com\/pdf\/enc#RC/.test(a))) throw erro('protegido');
    const { EPUB } = await import(LIB + 'livros/epub.js');
    try { livro = await new EPUB(z).init(); } catch (e) { throw erro('estragado'); }
  } else {
    const [{ MOBI }, { unzlibSync }] = await Promise.all([import(LIB + 'livros/mobi.js'), import(LIB + 'livros/fflate.js')]);
    const m = new MOBI({ unzlib: unzlibSync });
    // A proteção vem escrita no primeiro registo do ficheiro.
    const p = new DataView(await blob.slice(78, 82).arrayBuffer()).getUint32(0); if (new DataView(await blob.slice(p + 12, p + 14).arrayBuffer()).getUint16(0)) throw erro('protegido');
    try { livro = await m.open(blob); } catch (e) { throw erro('estragado'); }
  }
  // O índice do livro: cada entrada fica à espera de se saber em que palavra começa.
  const porSec = new Map(), toc = [];
  const junta = async (xs, n) => { for (const x of xs || []) { let r = null; try { r = x.href ? await livro.resolveHref(x.href) : null; } catch (e) { /* entrada sem destino */ } const t = limpa(umTexto(x.label)); if (r && r.index >= 0 && t) { const y = { t, n, i: -1, anc: r.anchor, s: r.index }; toc.push(y); if (!porSec.has(r.index)) porSec.set(r.index, []); porSec.get(r.index).push(y); } if (n < 2) await junta(x.subitems, n + 1); } };
  await junta(livro.toc, 0);
  const C = colector(), imgs = [];
  for (let k = 0; k < livro.sections.length; k++) {
    const s = livro.sections[k]; if (!s || s.linear === 'no') continue;
    let doc; try { doc = await s.createDocument(); if (z && doc.querySelector('parsererror')) doc = new DOMParser().parseFromString(await z.loadText(s.id), 'text/html'); } catch (e) { continue; }
    const marcas = new Map(); for (const y of porSec.get(k) || []) { let el = null; try { el = y.anc(doc); } catch (e) { /* sem âncora */ } if (el?.nodeType === 1) { if (!marcas.has(el)) marcas.set(el, []); marcas.get(el).push(y); } y.i = C.L.W.length; }
    percorre(doc, C, { marcas, img: (src) => { if (!z || !src || /^\w+:/.test(src)) return ''; const n = decodeURIComponent(new URL(src, 'http://x/' + encodeURI(s.id)).pathname.slice(1)); if (!z.m.has(n)) return ''; imgs.push(n); return 'zip:' + n; } });
  }
  const L = C.L; L.toc = toc.filter((y) => y.i >= 0 && y.i < L.W.length).map(({ t, n, i }) => ({ t, n, i }));
  // As imagens só se tiram do ficheiro quando aparecem.
  const TIPOS = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif', webp: 'image/webp', svg: 'image/svg+xml' };
  L.imagem = async (u) => z.loadBlob(u.slice(4), TIPOS[u.split('.').pop().toLowerCase()] || 'image/jpeg');
  const md = livro.metadata || {}; L.titulo = limpa(umTexto(md.title)); L.autor = autores(md.author); L.lingua = [].concat(md.language || '')[0] || '';
  try { L.capa = await livro.getCover(); } catch (e) { L.capa = null; }
  return L;
}

// ---------- PDF ----------
let pdfjs = null;
async function doPdf(blob) {
  try { pdfjs ||= await import(LIB + 'pdf/pdf.js'); } catch (e) { throw erro('rede'); }
  pdfjs.GlobalWorkerOptions.workerSrc = LIB + 'pdf/pdf.worker.js';
  let doc; try { doc = await pdfjs.getDocument({ data: new Uint8Array(await blob.arrayBuffer()), wasmUrl: LIB + 'pdf/wasm/', isEvalSupported: false, useSystemFonts: true }).promise; } catch (e) { throw erro(e?.name === 'PasswordException' ? 'protegido' : 'estragado'); }
  const pags = [];
  for (let n = 1; n <= doc.numPages; n++) {
    const pg = await doc.getPage(n), { items } = await pg.getTextContent(), ls = [];
    for (const i of items) {
      if (!i.str) continue; const x = i.transform[4], y = i.transform[5], h = Math.abs(i.transform[3]) || i.height || 10, l = ls.at(-1);
      if (l && Math.abs(l.y - y) < h * .45) { l.t += (x - l.fim > h * .15 && !/\s$/.test(l.t) ? ' ' : '') + i.str; l.fim = x + i.width; l.h = Math.max(l.h, h); } else if (i.str.trim()) ls.push({ x, y, h, t: i.str, fim: x + i.width });
    }
    pags.push(ls.map((l) => ({ ...l, t: l.t.replace(/\s+/g, ' ').trim() }))); pg.cleanup();
  }
  // Cabeçalhos e números de página repetem-se em todas: não fazem parte do texto.
  const rep = {}; const ch = (t) => t.replace(/\d+/g, '#').toLowerCase(); pags.forEach((p) => [...new Set([p[0], p[1], p.at(-1)].filter(Boolean).map((l) => ch(l.t)))].forEach((k) => { rep[k] = (rep[k] || 0) + 1; }));
  const C = colector(), alt = {}; pags.flat().forEach((l) => { const k = Math.round(l.h); alt[k] = (alt[k] || 0) + l.t.length; }); const corpo = Number(Object.entries(alt).sort((a, b) => b[1] - a[1])[0]?.[0]) || 10;
  let ant = null; const inicio = [];
  pags.forEach((p) => {
    inicio.push(C.L.W.length); const ls = p.filter((l, k) => !(/^[\divxlc.\s–-]{1,8}$/i.test(l.t) || ((k < 2 || k === p.length - 1) && rep[ch(l.t)] >= Math.max(3, pags.length * .2)))); if (!ls.length) return;
    const esq = Math.min(...ls.map((l) => l.x)), dir = Math.max(...ls.map((l) => l.fim));
    for (const l of ls) {
      const tit = l.h > corpo * 1.25 && l.t.length < 90, novo = !ant || tit !== ant.tit || (!tit && (l.x > esq + l.h * .7 && l.x < esq + l.h * 5 || (ant.y !== null && ant.y - l.y > l.h * 2.1) || (ant.fim < dir - l.h * 3 && /[.!?…»”"]$/.test(ant.t))));
      if (novo) { C.abre(tit ? 'h' : 'p'); if (tit) C.L.toc.push({ t: limpa(l.t), n: 0, i: C.L.W.length }); }
      if (!novo && ant.hif && /^\p{Ll}/u.test(l.t)) { C.L.W[C.L.W.length - 1] = C.L.W.at(-1).replace(/[-\u00ad]$/, ''); C.texto(l.t, 0); } else { C.espaco(); C.texto(l.t, 0); }
      ant = { ...l, tit, hif: /[^\s-][-\u00ad]$/.test(l.t) };
    }
    ant = { ...ant, y: null };
  });
  C.fecha(); const L = C.L; if (L.toc.length > 120) L.toc = [];
  // Digitalizado (só imagens): fica apenas a página tal como é.
  L.soPagina = L.W.length < doc.numPages * 40; L.S = [0];
  const md = await doc.getMetadata().catch(() => null); L.titulo = limpa(md?.info?.Title); if (/^(about:|https?:|file:|untitled|sem t[ií]tulo|microsoft word)|\.(docx?|indd|qxd|pdf|rtf|tex|html?)$/i.test(L.titulo)) L.titulo = ''; // muitos PDF trazem lixo aqui: vale mais o nome do ficheiro
  L.autor = limpa(md?.info?.Author); L.lingua = md?.info?.Language || '';
  const pinta = async (n, larg, alt2, cv, dpr = 1) => { const pg = await doc.getPage(n + 1), v = pg.getViewport({ scale: 1 }), e = Math.min(larg / v.width, alt2 / v.height), w = pg.getViewport({ scale: e * dpr }); cv.width = w.width; cv.height = w.height; cv.style.width = w.width / dpr + 'px'; cv.style.height = w.height / dpr + 'px'; await pg.render({ canvas: cv, viewport: w }).promise; };
  L.pdf = { n: doc.numPages, inicio, pinta, fecha: () => doc.loadingTask.destroy() };
  const cv = document.createElement('canvas'); try { await pinta(0, 500, 750, cv); L.capa = await new Promise((ok) => cv.toBlob(ok, 'image/jpeg', .85)); } catch (e) { L.capa = null; }
  return L;
}

/** Abre o ficheiro e devolve {W palavras, G estilo, B blocos, P partes, toc, titulo, autor, lingua, capa, pdf?}. Lança {cod: tipo|protegido|estragado|vazio|rede}. */
export async function abreLivro(blob) {
  const tipo = await tipoDe(blob); if (!tipo) throw erro('tipo');
  const L = tipo === 'pdf' ? await doPdf(blob) : await doTexto(blob, tipo); L.tipo = tipo;
  if (!L.W.length && !L.pdf) throw erro('vazio');
  L.B.forEach((x, k) => { const y = L.B[k + 1]; if (x.d && !(y && y.c === 'l' && !y.d)) x.c = 'p'; delete x.d; });
  // Sem índice próprio, servem os títulos do texto.
  if (!L.toc.length) L.toc = L.B.filter((b) => b.c === 'h').slice(0, 200).map((b) => ({ t: limpa(L.W.slice(b.a, b.z + 1).join(' ')).slice(0, 90), n: 0, i: b.a }));
  L.toc.sort((a, b) => a.i - b.i);
  // Folhas de rosto e títulos repetidos não são capítulos: sai o que tem menos de 40 palavras, menos «Volume I», «Parte 2» e parecidos.
  const t0 = L.toc, cheio = (x, k) => (t0[k + 1]?.i ?? L.W.length) - x.i >= 40; let vol = '';
  if (tipo !== 'pdf' && t0.filter(cheio).length > 2) { L.toc = t0.filter((x, k) => { if (/^((obras )?do mesmo auc?tor|(books |works )?by the same author|du m[êe]me auteur|[íi]ndice|(table of )?contents|table des mati[èe]res)\.?$/i.test(x.t)) return false; if (cheio(x, k)) return true; if (!/^(volume|vol\.|tomo|parte|livro|part|book|tome|partie|livre|libro)\s+\S{1,12}$/i.test(x.t) || x.t === vol) return false; vol = x.t; return true; }); const m = Math.min(...L.toc.map((x) => x.n)); L.toc = L.toc.map((x) => ({ ...x, n: x.n - m })); }
  L.toc = L.toc.map((x) => (/^([IVXLC]+|\d{1,3})\.?$/.test(x.t) ? { ...x, t: (/^en/i.test(L.lingua) ? 'Chapter ' : /^fr/i.test(L.lingua) ? 'Chapitre ' : 'Capítulo ') + x.t.replace('.', '') } : x)); // «I» sozinho não diz nada
  const corte = new Set([...L.S, ...L.toc.map((x) => x.i)]); L.P = []; let p = null;
  L.B.forEach((b, k) => {
    // Uma parte nova por capítulo. Títulos seguidos ficam juntos, e um capítulo enorme divide-se entre parágrafos.
    const so = p && L.B.slice(p.k, k).every((x) => x.c === 'h' || x.c === 'k');
    if (!p || (corte.has(b.a) && !so) || b.a - p.a > PARTE) { p = { a: b.a, z: 0, k, n: 0 }; L.P.push(p); } p.z = b.z; p.n = k - p.k + 1;
  });
  L.paginas = L.pdf ? L.pdf.n : Math.max(1, Math.ceil(L.W.length / PAL_PAG));
  return L;
}
