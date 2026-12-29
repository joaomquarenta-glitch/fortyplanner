// O texto do guião: ler e escrever nos formatos das outras apps, contar páginas como manda a regra e fazer o PDF.
// Um guião é uma lista de blocos { t, x, id }. t = cena, acao, pers, fala, paren, trans, centro, nota ou parte.
const LIB = new URL('../lib/', import.meta.url).href;
export const novoId = () => Math.random().toString(36).slice(2, 9);
const CENA = /^\s*(int\.?\s*\/\s*ext|ext\.?\s*\/\s*int|i\s*\/\s*e|int|ext|est)[. ]/i;
export const eCena = (s) => CENA.test(s);
const maius = (s) => s === s.toLocaleUpperCase('pt-PT') && /\p{L}/u.test(s);
export const nomeLimpo = (s) => s.replace(/\([^)]*\)/g, '').replace(/\^\s*$/, '').trim().toLocaleUpperCase('pt-PT');
/** «INT. CAFÉ - NOITE» em { onde: 'INT', lugar: 'CAFÉ', hora: 'NOITE' }. */
export function partesCena(x) { const m = eCena(x) && /^\s*((?:int|ext|est|i)\.?(?:\s*\/\s*(?:ext|int|e)\.?)?)\s*(.*)$/i.exec(x), o = m ? m[1].replace(/[\s.]/g, '').toUpperCase() : '', r = (m ? m[2] : x).trim(), i = Math.max(r.lastIndexOf(' - '), r.lastIndexOf(' – '), r.lastIndexOf(' — ')); return { onde: o, lugar: (i < 0 ? r : r.slice(0, i)).trim().toLocaleUpperCase('pt-PT'), hora: i < 0 ? '' : r.slice(i + 3).trim().toLocaleUpperCase('pt-PT') }; }
const bloco = (t, x) => (t === 'cena' ? { t, x, id: novoId() } : { t, x });

// ---------- Fountain (o formato de texto que quase todas as apps de guião abrem) ----------
export function deFountain(bruto) {
  let s = bruto.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').replace(/\/\*[\s\S]*?\*\//g, ''); const capa = {}; const l = s.split('\n'); let i = 0;
  if (/^(title|t[ií]tulo|credit|author|authors|autor|source|draft date|contact|contacto)\s*:/i.test(l[0] || '')) {
    let k = ''; for (; i < l.length && l[i].trim(); i++) { const m = /^([\p{L} ]+):\s*(.*)$/u.exec(l[i]); if (m && !/^\s/.test(l[i])) { k = m[1].trim().toLowerCase(); capa[k] = m[2].trim(); } else if (k) capa[k] = (capa[k] ? capa[k] + '\n' : '') + l[i].trim(); }
  }
  const b = [], limpo = (x) => x.replace(/[*_]/g, '').trim();
  for (; i < l.length; i++) {
    const x = l[i].trim(); if (!x || /^={3,}$/.test(x)) continue; const antes = i === 0 || !l[i - 1].trim(), depois = i + 1 < l.length && !!l[i + 1].trim();
    if (/^#{1,6}\s*\S/.test(x)) { b.push(bloco('parte', x.replace(/^#+\s*/, ''))); continue; }
    if (/^=\s*\S/.test(x)) { b.push(bloco('nota', x.replace(/^=\s*/, ''))); continue; }
    if (x.startsWith('[[')) { let t = x; while (!t.includes(']]') && i + 1 < l.length) t += '\n' + l[++i].trim(); b.push(bloco('nota', t.replace(/^\[\[\s*|\s*\]\][\s\S]*$/g, ''))); continue; }
    if ((/^\.[^.]/.test(x)) || (antes && eCena(x))) { b.push(bloco('cena', x.replace(/^\./, '').replace(/\s*#[^#]+#\s*$/, '').trim().toLocaleUpperCase('pt-PT'))); continue; }
    if (/^>.*<$/.test(x)) { b.push(bloco('centro', x.slice(1, -1).trim())); continue; }
    if (x.startsWith('>')) { b.push(bloco('trans', x.slice(1).trim())); continue; }
    if (antes && !depois && maius(x) && /:$/.test(x)) { b.push(bloco('trans', x)); continue; }
    if (x.startsWith('@') || (antes && depois && !x.startsWith('!') && maius(limpo(x).replace(/\([^)]*\)/g, '')) && !/[:.!?]$/.test(x))) {
      b.push(bloco('pers', x.replace(/^@/, '')));
      for (; i + 1 < l.length && (l[i + 1].trim() || l[i + 1] === '  ');) { const y = l[++i].trim(), u = b[b.length - 1]; if (/^\(.*\)$/.test(y)) b.push(bloco('paren', y)); else if (u.t === 'fala') u.x += '\n' + y.replace(/^~/, ''); else b.push(bloco('fala', y.replace(/^~/, ''))); }
      continue;
    }
    let t = x.replace(/^!/, ''); while (i + 1 < l.length && l[i + 1].trim() && !/^(#{1,6}\s*\S|\[\[|>|=\s*\S)/.test(l[i + 1].trim())) t += '\n' + l[++i].trim(); b.push(bloco('acao', t));
  }
  return { nome: limpo((capa.title || capa.título || capa.titulo || '').split('\n')[0]), autor: limpo(capa.author || capa.authors || capa.autor || ''), contacto: capa.contact || capa.contacto || '', b };
}
export function paraFountain(p) {
  const o = [`Title: ${p.nome || 'Sem título'}`]; if (p.autor) o.push('Credit: Escrito por', `Author: ${p.autor}`); if (p.contacto) o.push('Contact:', ...p.contacto.split('\n').map((x) => '    ' + x)); o.push('');
  for (const { t, x } of p.b) {
    if (!x.trim()) continue; const cola = t === 'fala' || t === 'paren'; if (!cola) o.push('');
    o.push(t === 'cena' ? (eCena(x) ? x : '.' + x) : t === 'pers' ? (maius(x.replace(/\([^)]*\)/g, '')) && !/[:.!?]$/.test(x) ? x : '@' + x) : t === 'trans' ? '> ' + x : t === 'centro' ? `> ${x} <` : t === 'nota' ? `[[${x}]]` : t === 'parte' ? '# ' + x : t === 'paren' ? (/^\(.*\)$/.test(x) ? x : `(${x})`) : t === 'fala' ? x.replace(/\n\n/g, '\n  \n') : eCena(x) || /^[.@#>=~!]|^\[\[/.test(x) || (maius(x) && (/:$/.test(x) || x.includes('\n'))) ? '!' + x : x);
  }
  return o.join('\n') + '\n';
}

// ---------- Final Draft ----------
const FDX = { 'Scene Heading': 'cena', Action: 'acao', Character: 'pers', Dialogue: 'fala', Parenthetical: 'paren', Transition: 'trans', Shot: 'acao', General: 'acao' }, XDF = { cena: 'Scene Heading', acao: 'Action', pers: 'Character', fala: 'Dialogue', paren: 'Parenthetical', trans: 'Transition', centro: 'General', nota: 'General', parte: 'General' };
export function deFdx(s) {
  const d = new DOMParser().parseFromString(s, 'text/xml'), b = []; if (d.querySelector('parsererror')) throw new Error('formato');
  for (const p of d.querySelectorAll('FinalDraft > Content > Paragraph, FinalDraft > Content > Paragraph DualDialogue Paragraph')) { if (p.querySelector('DualDialogue')) continue; const x = [...p.children].filter((c) => c.tagName === 'Text').map((c) => c.textContent).join('').trim(); if (!x) continue; const f = FDX[p.getAttribute('Type')] || 'acao', t = f === 'acao' && p.getAttribute('Alignment') === 'Center' ? 'centro' : f; b.push(bloco(t, t === 'cena' ? x.toLocaleUpperCase('pt-PT') : x)); }
  const capa = [...d.querySelectorAll('TitlePage Paragraph')].map((p) => p.textContent.trim()).filter(Boolean); return { nome: capa[0] || '', autor: capa.length > 2 ? capa[2] : '', b };
}
const xml = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const paraFdx = (p) => `<?xml version="1.0" encoding="UTF-8" standalone="no" ?>\n<FinalDraft DocumentType="Script" Template="No" Version="4">\n<Content>\n${p.b.filter((b) => b.x.trim() && b.t !== 'nota').map((b) => `<Paragraph${b.t === 'centro' ? ' Alignment="Center"' : ''} Type="${XDF[b.t]}"><Text>${xml(b.x)}</Text></Paragraph>`).join('\n')}\n</Content>\n<TitlePage><Content>\n${[p.nome || 'Sem título', p.autor ? 'Escrito por' : '', p.autor || '', p.contacto || ''].filter(Boolean).map((x) => `<Paragraph Alignment="Center" Type="General"><Text>${xml(x)}</Text></Paragraph>`).join('\n')}\n</Content></TitlePage>\n</FinalDraft>\n`;

// ---------- PDF, Word e Highland ----------
/** Um guião em PDF: o tipo de cada linha sai da distância à margem. */
export async function dePdf(bytes) {
  const pdf = await import(LIB + 'pdf/pdf.js'); pdf.GlobalWorkerOptions.workerSrc = LIB + 'pdf/pdf.worker.js';
  const d = await pdf.getDocument({ data: bytes }).promise, linhas = [];
  for (let n = 1; n <= d.numPages; n++) {
    const pg = await d.getPage(n), [, , W, H] = pg.view, m = new Map(); for (const it of (await pg.getTextContent()).items) { if (!it.str.trim()) continue; const y = Math.round(it.transform[5] / 3); const k = m.has(y) ? y : m.has(y - 1) ? y - 1 : m.has(y + 1) ? y + 1 : y; if (!m.has(k)) m.set(k, []); m.get(k).push({ x: it.transform[4], f: it.transform[4] + it.width, s: it.str, y: it.transform[5] }); }
    for (const k of [...m.keys()].sort((a, b) => b - a)) { const q = m.get(k).sort((a, b) => a.x - b.x); let s = '', f = null; for (const i of q) { if (f != null && i.x - f > 2.5) s += ' '; s += i.s; f = i.f; } s = s.replace(/\s+/g, ' ').trim(); if (/^\d+\.?$/.test(s) || /^\((more|mais|continua(ção)?)\)$/i.test(s) || (q[0].y > H - 50 && s.length < 40)) continue; linhas.push({ n, y: q[0].y, x: q[0].x / W, f, W, s }); }
  }
  await d.destroy?.(); if (!linhas.length) throw new Error('sem texto');
  const c = new Map(); for (const l of linhas) { const k = Math.round(l.x * 100); c.set(k, (c.get(k) || 0) + 1); } const m0 = Math.min(...[...c].filter(([, v]) => v >= Math.max(2, linhas.length * .02)).map(([k]) => k), 100) / 100, b = []; let a = null, capa = [];
  const prim = linhas.findIndex((l) => eCena(l.s.replace(/^\d+[A-Z]?\s+/, ''))); if (prim > 0 && linhas[prim].n > 1) capa = linhas.splice(0, prim).filter((l) => l.n === 1).map((l) => l.s);
  const meio = []; for (const l of linhas) {
    let s = l.s; const dx = l.x - m0, novo = !a || a.n !== l.n || a.y - l.y > 17, cs = s.replace(/^\d+[A-Z]?\s+/, '').replace(/\s+\d+[A-Z]?$/, ''); let t;
    if (eCena(cs) && dx < .06) { t = 'cena'; s = cs.toLocaleUpperCase('pt-PT'); } else if (dx > .45 && maius(s)) t = 'trans'; else if (dx > .2 && maius(s.replace(/\([^)]*\)/g, '')) && novo) { t = 'pers'; s = s.replace(/\s*\((cont'?d?|cont\.|continua(ção)?)\)/i, ''); } else if (dx > .06) t = s.startsWith('(') || (a?.t === 'paren' && !/\)$/.test(b[b.length - 1].x)) ? 'paren' : 'fala'; else t = 'acao';
    const u = b[b.length - 1]; if (u && u.t === t && t !== 'pers' && t !== 'cena' && (!novo || (a.n !== l.n && t !== 'trans' && /[^.!?:"»)]$/.test(u.x)))) u.x += ' ' + s; else { b.push(bloco(t, s)); meio.push([(l.x * l.W + l.f) / 2, l.x * l.W]); } a = { ...l, t };
  }
  // Uma fala sem nome, ou um nome sem fala, é texto solto ao centro (um «FIM», por exemplo).
  const ma = meio.filter((_, i) => b[i].t === 'acao').map((v) => v[1]).sort((u, v) => u - v), mg = ma[ma.length >> 1] ?? 108;
  b.forEach((q, i) => { if ((q.t === 'pers' && !/^(fala|paren)$/.test(b[i + 1]?.t)) || (q.t === 'fala' && !/^(pers|paren|fala)$/.test(b[i - 1]?.t))) q.t = Math.abs(meio[i][0] - mg - 57 * 3.6) < 12 ? 'centro' : 'acao'; });
  return { nome: capa[0] || '', autor: capa.length > 1 ? capa[capa.length > 2 ? 2 : 1] : '', b };
}
/** Abre qualquer guião: Fountain, texto, Final Draft, PDF, Word ou Highland. */
export async function deFicheiro(f) {
  const by = new Uint8Array(await f.arrayBuffer()), nome = f.name.replace(/\.[^.]+$/, ''); let r;
  if (by[0] === 0x25 && by[1] === 0x50) r = await dePdf(by);
  else if (by[0] === 0x50 && by[1] === 0x4b) { const { abreZip } = await import('./tabela.js'), z = await abreZip(by.buffer), w = await z.texto('word/document.xml'); if (w) { const x = new DOMParser().parseFromString(w, 'text/xml'); r = deFountain([...x.getElementsByTagName('w:p')].map((p) => [...p.getElementsByTagName('w:t')].map((t) => t.textContent).join('')).join('\n')); } else { const q = z.nomes.find((n) => /text\.(md|fountain|txt)$|\.fountain$/i.test(n)), t = q && await z.texto(q); if (!t) throw new Error('formato'); r = deFountain(t); } }
  else { let s = new TextDecoder().decode(by); if (s.includes('\uFFFD')) s = new TextDecoder('windows-1252').decode(by); r = /<FinalDraft/i.test(s.slice(0, 600)) ? deFdx(s) : deFountain(s); }
  if (!r.b.length) throw new Error('vazio'); r.nome ||= nome; return r;
}

// ---------- páginas (Courier 12, folha A4: uma página é cerca de um minuto de filme) ----------
const LP = 57, M = { cena: [0, 57, 1, 1], acao: [0, 57, 1, 0], pers: [20, 34, 1, 0], fala: [10, 35, 0, 0], paren: [15, 26, 0, 0], trans: [0, 57, 1, 0], centro: [0, 57, 1, 0], parte: [0, 57, 1, 1] };
/** Tira os sinais de negrito, itálico e sublinhado e diz o estilo de cada letra (1, 2 e 4). */
function rico(x) { let e = 0, s = ''; const st = []; for (let i = 0; i < x.length; i++) { const r = x.slice(i), m = /^(\*\*\*|\*\*|\*|_)/.exec(r); if (m) { const k = m[1], b = k === '***' ? 3 : k === '**' ? 1 : k === '*' ? 2 : 4; if ((e & b) === b || (r.indexOf(k, k.length) > k.length && /\S/.test(r[k.length] || ''))) { e ^= b; i += k.length - 1; continue; } } s += x[i]; st.push(e); } return [s, st]; }
function parte(x, larg) { const [s, st] = rico(x), o = []; let i = 0; for (const l of s.split('\n')) { let a = 0; if (!l) o.push(['', []]); while (a < l.length) { let f = Math.min(l.length, a + larg); if (f < l.length) { const q = l.lastIndexOf(' ', f); if (q > a) f = q; } o.push([l.slice(a, f), st.slice(i + a, i + f)]); a = f; while (l[a] === ' ') a++; } i += l.length + 1; } return o; }
export function paginas(b) {
  const pg = [[]], alto = {}; let p = pg[0], n = 0, cena = 0, dona = null; const nova = () => { p = []; pg.push(p); }, poe = (l) => { p.push(l); if (dona) alto[dona] = (alto[dona] || 0) + 1; };
  const bl = b.filter((q) => q.x.trim() && q.t !== 'nota' && q.t !== 'parte');
  for (let i = 0; i < bl.length; i++) {
    const g = [bl[i]]; if (g[0].t === 'pers') while (i + 1 < bl.length && (bl[i + 1].t === 'fala' || bl[i + 1].t === 'paren')) g.push(bl[++i]);
    const l = []; for (const q of g) { const [x, w, , forte] = M[q.t], up = q.t === 'cena' || q.t === 'pers' || q.t === 'trans', tx = q.t === 'paren' && !q.x.startsWith('(') ? `(${q.x})` : up ? q.x.toLocaleUpperCase('pt-PT').replace(/\^\s*$/, '') : q.x; for (const [s, e] of parte(tx, w)) l.push({ t: q.t, x: q.t === 'trans' ? LP - s.length : q.t === 'centro' ? (LP - s.length) / 2 : x, s, e: forte ? e.map((k) => k | 1) : e }); }
    if (g[0].t === 'cena') { cena++; l[0].cena = cena; dona = g[0].id; } const vao = p.length ? 1 + (g[0].t === 'cena' ? 1 : 0) : 0, resta = LP - p.length - vao;
    if (l.length <= resta - (g[0].t === 'cena' ? 5 : 0)) { for (let k = 0; k < vao; k++) poe(null); l.forEach(poe); continue; }
    if (g[0].t === 'pers' && resta >= 5 && l.length - (resta - 1) >= 2) { for (let k = 0; k < vao; k++) poe(null); l.splice(0, resta - 1).forEach(poe); poe({ t: 'paren', x: 20, s: '(MAIS)', e: [] }); nova(); poe({ t: 'pers', x: 20, s: nomeLimpo(g[0].x) + ' (CONT.)', e: [] }); l.forEach(poe); continue; }
    if (g[0].t === 'acao' && resta >= 3 && l.length - resta >= 2) { for (let k = 0; k < vao; k++) poe(null); l.splice(0, resta).forEach(poe); }
    nova(); while (l.length > LP) { l.splice(0, LP).forEach(poe); nova(); } l.forEach(poe);
  }
  return { pg, alto, n: bl.length ? pg.length : 0, dec: bl.length ? pg.length - 1 + p.length / LP : 0 };
}
export const oitavos = (linhas) => { const o = Math.max(1, Math.round((linhas || 0) / LP * 8)), i = Math.floor(o / 8); return (i ? i + (o % 8 ? ' ' : '') : '') + (o % 8 ? `${o % 8}/8` : ''); };
/** Cenas com o que cada uma tem: personagens, páginas e primeira linha. */
export function cenas(b, alto = null) {
  alto ||= paginas(b).alto; const o = []; let c = null; for (const q of b) { if (q.t === 'cena') { if (!q.x.trim()) continue; c = { id: q.id, x: q.x, n: o.length + 1, pers: [], l: alto[q.id] || 1, diz: '', falas: 0 }; o.push(c); } else if (c) { if (q.t === 'pers' && q.x.trim()) { const k = nomeLimpo(q.x); if (k && !c.pers.includes(k)) c.pers.push(k); c.falas++; } else if (q.t === 'acao' && !c.diz) c.diz = q.x; } } return o;
}
export function vozes(b) { const m = new Map(); let k = ''; for (const q of b) { if (q.t === 'pers') { k = nomeLimpo(q.x); if (k) { const v = m.get(k) || { n: k, falas: 0, pal: 0 }; v.falas++; m.set(k, v); } } else if (q.t === 'fala' && m.has(k)) m.get(k).pal += (q.x.match(/\S+/g) || []).length; else if (q.t !== 'paren') k = ''; } return [...m.values()].sort((a, z) => z.falas - a.falas); }

// ---------- escrever PDF ----------
const WIN = { '€': 128, '‚': 130, '„': 132, '…': 133, '‘': 145, '’': 146, '“': 147, '”': 148, '•': 149, '–': 150, '—': 151, '™': 153, '−': 45, '\u00a0': 32, '\u202f': 32 };
const FONTES = ['Courier', 'Courier-Bold', 'Courier-Oblique', 'Courier-BoldOblique', 'Helvetica', 'Helvetica-Bold'];
export class Pdf {
  constructor(titulo = '') { this.o = []; this.pgs = []; this.img = []; this.titulo = titulo; }
  pagina(W = 595.28, H = 841.89) { this.W = W; this.H = H; this.c = []; this.pgs.push({ W, H, c: this.c }); }
  cru(s) { let r = ''; for (const c of s) { const k = WIN[c] ?? c.charCodeAt(0); r += k > 255 || k < 32 ? '?' : c === '(' || c === ')' || c === '\\' ? '\\' + c : String.fromCharCode(k); } return r; }
  // y conta de cima para baixo, como no ecrã.
  texto(x, y, s, { f = 0, t = 12, cor = 0 } = {}) { if (s) this.c.push(`BT ${cor} g /F${f} ${t} Tf ${x.toFixed(2)} ${(this.H - y).toFixed(2)} Td (${this.cru(s)}) Tj ET`); }
  linha(x, y, x2, y2, g = .7, cor = .75) { this.c.push(`${cor} G ${g} w ${x.toFixed(2)} ${(this.H - y).toFixed(2)} m ${x2.toFixed(2)} ${(this.H - y2).toFixed(2)} l S`); }
  imagem(jpg, w, h, x, y, l, a) { let n = this.img.findIndex((i) => i.jpg === jpg); if (n < 0) n = this.img.push({ jpg, w, h }) - 1; this.c.push(`q ${l.toFixed(2)} 0 0 ${a.toFixed(2)} ${x.toFixed(2)} ${(this.H - y - a).toFixed(2)} cm /I${n} Do Q`); }
  largura(s, t) { Pdf.m ||= new OffscreenCanvas(4, 4).getContext('2d'); Pdf.m.font = `${t}px Arimo, Arial, Helvetica, sans-serif`; return Pdf.m.measureText(s).width; }
  corta(s, l, t) { const o = []; for (const p of String(s).split('\n')) { let a = ''; for (const w of p.split(/\s+/)) { if (a && this.largura(a + ' ' + w, t) > l) { o.push(a); a = w; } else a = a ? a + ' ' + w : w; } o.push(a); } return o; }
  fim() {
    const enc = (s) => { const b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return b; }, ob = [], np = this.pgs.length, f0 = 3, i0 = f0 + FONTES.length, p0 = i0 + this.img.length;
    ob[1] = ['<< /Type /Catalog /Pages 2 0 R /Lang (pt-PT) >>']; ob[2] = [`<< /Type /Pages /Count ${np} /Kids [${this.pgs.map((_, i) => `${p0 + i * 2} 0 R`).join(' ')}] >>`];
    FONTES.forEach((n, i) => { ob[f0 + i] = [`<< /Type /Font /Subtype /Type1 /BaseFont /${n} /Encoding /WinAnsiEncoding >>`]; });
    this.img.forEach((m, i) => { ob[i0 + i] = [`<< /Type /XObject /Subtype /Image /Width ${m.w} /Height ${m.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${m.jpg.length} >>\nstream\n`, m.jpg, '\nendstream']; });
    this.pgs.forEach((p, i) => { const s = p.c.join('\n'); ob[p0 + i * 2] = [`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${p.W} ${p.H}] /Resources << /Font << ${FONTES.map((_, k) => `/F${k} ${f0 + k} 0 R`).join(' ')} >> /XObject << ${this.img.map((_, k) => `/I${k} ${i0 + k} 0 R`).join(' ')} >> >> /Contents ${p0 + i * 2 + 1} 0 R >>`]; ob[p0 + i * 2 + 1] = [`<< /Length ${s.length} >>\nstream\n${s}\nendstream`]; });
    const info = ob.push([`<< /Title (${this.cru(this.titulo)}) /Producer (FortyPlanner) >>`]) - 1, out = [enc('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n')], pos = []; let n = out[0].length; const mete = (b) => { const u = typeof b === 'string' ? enc(b) : b; out.push(u); n += u.length; };
    for (let i = 1; i < ob.length; i++) { pos[i] = n; mete(`${i} 0 obj\n`); ob[i].forEach(mete); mete('\nendobj\n'); }
    const x = n; mete(`xref\n0 ${ob.length}\n0000000000 65535 f \n${pos.slice(1).map((p) => String(p).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size ${ob.length} /Root 1 0 R /Info ${info} 0 R >>\nstartxref\n${x}\n%%EOF`); return new Blob(out, { type: 'application/pdf' });
  }
}
export function pdfGuiao(p, { numeros = false } = {}) {
  const d = new Pdf(p.nome || 'Guião'), meio = (y, s, f = 0) => d.texto((595.28 - s.length * 7.2) / 2, y, s, { f }); d.pagina(); meio(280, (p.nome || 'Sem título').toLocaleUpperCase('pt-PT').slice(0, 60), 1); if (p.autor) { meio(316, 'Escrito por'); meio(340, p.autor.slice(0, 60)); } (p.contacto || '').split('\n').forEach((l, i, t) => d.texto(108, 770 - (t.length - 1 - i) * 12, l));
  paginas(p.b).pg.forEach((g, n) => { d.pagina(); if (n) d.texto(595.28 - 72 - (String(n + 1).length + 1) * 7.2, 48, `${n + 1}.`); g.forEach((l, i) => { if (!l) return; const y = 84 + i * 12; let a = 0; while (a < l.s.length) { let z = a + 1; while (z < l.s.length && (l.e[z] || 0) === (l.e[a] || 0)) z++; const e = l.e[a] || 0, x = 108 + (l.x + a) * 7.2; d.texto(x, y, l.s.slice(a, z), { f: e & 3 }); if (e & 4) d.linha(x, y + 2, x + (z - a) * 7.2, y + 2, .6, 0); a = z; } if (numeros && l.cena) { d.texto(76, y, String(l.cena), { f: 1 }); d.texto(538, y, String(l.cena), { f: 1 }); } }); });
  return d.fim();
}
