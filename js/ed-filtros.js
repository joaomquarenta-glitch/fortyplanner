// Os filtros do editor. Cada um é uma descrição curta (curvas, cor das sombras e das luzes, saturação) que se transforma numa tabela de cor 3D.
// Também lê ficheiros .cube, o formato dos filtros que se compram ou descarregam para o Lightroom, o Premiere e o VN.
import { curva } from './ed-motor.js';

const S = (k) => [[0, 0], [.25, .25 - k], [.75, .75 + k * .85], [1, 1]]; // contraste em S
const V = (p, k = .05, t = .97) => [[0, p], [.25, .25 + p * .45 - k * .6], [.75, .75 + k * .5], [1, t]]; // pretos levantados, como nas películas
// [id, nome, {c: curva geral, r/g/b: curvas por cor, s: saturação, t: calor, so/al: [cor, força] das sombras e das luzes, h: [[cor, largura, desvio, saturação, luz]], pb}]
export const FAMILIAS = [
  ['Natural', [
    ['limpo', 'Limpo', { c: S(.03), s: 1.06 }], ['vivo', 'Vivo', { c: S(.05), s: 1.24, h: [[220, 50, 0, 1.12, -.02]] }], ['suave', 'Suave', { c: V(.05, .0, .98), s: .92 }], ['manha', 'Manhã', { c: V(.03, .02, 1), t: .06, s: 1.04, al: [48, .05] }], ['fresco', 'Fresco', { c: S(.03), t: -.06, s: 1.05 }], ['luminoso', 'Luminoso', { c: [[0, .02], [.3, .38], [.7, .82], [1, 1]], s: .97 }]]],
  ['Película', [
    ['lisboa', 'Lisboa 400', { c: V(.05, .05), s: .96, so: [165, .05], al: [42, .08], h: [[130, 45, 18, .8, -.03], [220, 40, -12, .9, 0]] }], ['tejo', 'Tejo 160', { c: V(.045, .015), s: .9, so: [205, .05], al: [35, .06], h: [[25, 25, 4, .95, .04]] }], ['alfama', 'Alfama 200', { c: V(.03, .07), s: 1.1, t: .07, so: [20, .03], al: [48, .09], h: [[220, 45, -18, .85, -.03]] }], ['guincho', 'Guincho 100', { c: S(.075), s: 1.2, so: [230, .04], h: [[215, 45, -5, 1.15, -.07], [130, 40, 8, 1.05, -.05]] }], ['chiado', 'Chiado 800', { c: V(.07, .05, .95), s: .88, so: [190, .09], al: [30, .07] }], ['graca', 'Graça 50', { c: V(.02, .045), s: 1.05, al: [55, .05], h: [[25, 25, 0, 1.05, .03], [130, 45, 22, .75, 0]] }]]],
  ['Cinema', [
    ['azullaranja', 'Azul e laranja', { c: S(.055), s: 1.02, so: [198, .17], al: [32, .13], h: [[215, 60, -20, 1, -.02]] }], ['suspense', 'Suspense', { c: V(.02, .1, .93), s: .68, so: [185, .11], al: [60, .03] }], ['deserto', 'Deserto', { c: V(.04, .05, .98), s: .95, t: .16, so: [28, .06], al: [44, .14], h: [[215, 55, -30, .6, 0]] }], ['noitedecinema', 'Noite de cinema', { c: [[0, .01], [.35, .24], [.75, .74], [1, .96]], s: .85, t: -.1, so: [225, .15], al: [48, .07] }], ['futuro', 'Futuro', { c: S(.06), s: .95, so: [265, .13], al: [185, .1] }], ['romance', 'Romance', { c: V(.06, .02, .98), s: .95, so: [330, .06], al: [38, .1] }], ['verde', 'Código verde', { c: V(.02, .08, .95), s: .7, so: [140, .13], al: [110, .07] }]]],
  ['Retrato', [
    ['pele', 'Pele', { c: V(.025, .015, 1), s: .97, h: [[25, 28, 3, .92, .06]], al: [35, .04] }], ['estudio', 'Estúdio', { c: S(.04), s: .95, h: [[25, 28, 0, .95, .05]] }], ['pessego', 'Pêssego', { c: V(.05, .01, 1), s: .95, al: [24, .1], so: [340, .05] }], ['revista', 'Revista', { c: V(.03, .07, .99), s: .84, so: [210, .05], h: [[25, 30, 0, .9, .04]] }], ['doce', 'Doce', { c: V(.08, -.01, 1), s: .88, so: [310, .06], al: [50, .06] }]]],
  ['Paisagem', [
    ['atlantico', 'Atlântico', { c: S(.06), s: 1.12, h: [[205, 55, -8, 1.25, -.05]], al: [45, .04] }], ['serra', 'Serra', { c: S(.05), s: 1.08, h: [[120, 50, 8, 1.2, -.04]], so: [180, .04] }], ['poente', 'Pôr do sol', { c: S(.05), t: .13, s: 1.16, so: [285, .1], al: [35, .13] }], ['outono', 'Outono', { c: V(.03, .05), s: 1.02, t: .06, h: [[115, 55, -48, 1.05, 0]], al: [38, .06] }], ['neve', 'Neve', { c: [[0, 0], [.3, .33], [.7, .8], [1, 1]], t: -.09, s: .85, so: [215, .09] }], ['madeira', 'Madeira', { c: S(.065), s: 1.1, h: [[125, 50, 14, 1.12, -.07], [215, 50, 4, 1.15, -.06]] }]]],
  ['Antigos', [
    ['setenta', 'Anos 70', { c: V(.09, .03, .93), t: .14, s: .85, so: [20, .08], al: [50, .13] }], ['oitenta', 'Anos 80', { c: V(.06, .06, .98), s: 1.1, so: [290, .12], al: [40, .06] }], ['noventa', 'Anos 90', { c: V(.05, .07, .98), s: 1.03, so: [150, .07], al: [340, .05] }], ['instantanea', 'Instantânea', { c: V(.1, .02, .95), s: .88, so: [200, .11], al: [52, .11] }], ['desbotado', 'Desbotado', { c: V(.14, -.02, .9), s: .7, so: [215, .05] }], ['postal', 'Postal', { c: V(.06, .05, .95), s: 1.05, t: .08, h: [[205, 60, -25, .95, .02]], al: [50, .1] }]]],
  ['Preto e branco', [
    ['pbclassico', 'Clássico', { pb: [.32, .54, .14], c: S(.05) }], ['pbforte', 'Forte', { pb: [.45, .45, .1], c: S(.125) }], ['pbsuave', 'Suave', { pb: [.35, .5, .15], c: V(.08, 0, .96) }], ['pbceu', 'Céu escuro', { pb: [.78, .32, -.1], c: S(.07) }], ['pbretrato', 'Retrato', { pb: [.55, .4, .05], c: V(.03, .03, 1) }], ['pbazulado', 'Azulado', { pb: [.32, .54, .14], c: S(.05), so: [220, .11], al: [210, .04] }], ['pbprata', 'Prata', { pb: [.25, .55, .2], c: V(.05, .09, .98), so: [200, .03], al: [45, .04] }]]],
  ['Noite', [
    ['neon', 'Néon', { c: S(.08), s: 1.3, so: [262, .16], al: [325, .09] }], ['tokyo', 'Tóquio', { c: V(.03, .08, .98), s: 1.1, so: [195, .16], al: [335, .11] }], ['ambar', 'Âmbar', { c: S(.05), s: 1.02, t: .1, so: [245, .08], al: [38, .14] }], ['luar', 'Luar', { c: [[0, .01], [.4, .33], [.8, .84], [1, 1]], s: .72, t: -.15, so: [228, .14] }]]]
];
export const FILTROS = new Map(FAMILIAS.flatMap(([f, l]) => l.map(([id, nome, d]) => [id, { id, nome, d, f }])));

const hsv = (r, g, b) => { const m = Math.max(r, g, b), n = Math.min(r, g, b), d = m - n; let h = 0; if (d) h = m === r ? ((g - b) / d + 6) % 6 : m === g ? (b - r) / d + 2 : (r - g) / d + 4; return [h * 60, m ? d / m : 0, m]; };
const deHsv = (h, s, v) => { h = ((h % 360) + 360) % 360 / 60; const c = v * s, x = c * (1 - Math.abs(h % 2 - 1)), m = v - c; const t = h < 1 ? [c, x, 0] : h < 2 ? [x, c, 0] : h < 3 ? [0, c, x] : h < 4 ? [0, x, c] : h < 5 ? [x, 0, c] : [c, 0, x]; return t.map((q) => q + m); };
const tom = (h) => { const c = deHsv(h, 1, 1), y = .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; return c.map((v) => v - y); };
const feitas = new Map();
/** A tabela 3D de um filtro: n³ cores, RGBA de 8 bits, o vermelho a andar mais depressa. */
export function tabela(id, n = 33) {
  const k = id + n; if (feitas.has(k)) return feitas.get(k); const d = FILTROS.get(id)?.d; if (!d) return null;
  const c = curva(d.c || [[0, 0], [1, 1]], 512), so = d.so && tom(d.so[0]), al = d.al && tom(d.al[0]), o = new Uint8Array(n * n * n * 4), le = (v) => c[Math.round(Math.min(1, Math.max(0, v)) * 511)]; let i = 0;
  for (let B = 0; B < n; B++) for (let G = 0; G < n; G++) for (let R = 0; R < n; R++) {
    let r = R / (n - 1), g = G / (n - 1), b = B / (n - 1);
    if (d.t) { const y = .2126 * r + .7152 * g + .0722 * b; r *= 1 + d.t * .55; b *= 1 - d.t * .75; const z = .2126 * r + .7152 * g + .0722 * b; if (z > 0) { r *= y / z; g *= y / z; b *= y / z; } }
    if (d.h) { let [h, s, v] = hsv(Math.min(1, r), Math.min(1, g), Math.min(1, b)); let dh = 0, ds = 1, dv = 0; for (const [ce, la, ro, sa, lu] of d.h) { let z = Math.abs(h - ce); z = Math.min(z, 360 - z); const w = Math.exp(-(z * z) / (la * la)) * Math.min(1, s * 3); dh += ro * w; ds *= 1 + (sa - 1) * w; dv += lu * w * s; } [r, g, b] = deHsv(h + dh, Math.min(1, s * ds), Math.min(1, Math.max(0, v + dv))); }
    if (d.pb) r = g = b = Math.max(0, r * d.pb[0] + g * d.pb[1] + b * d.pb[2]);
    r = le(r); g = le(g); b = le(b); const y = .2126 * r + .7152 * g + .0722 * b; if (d.s !== undefined) { r = y + (r - y) * d.s; g = y + (g - y) * d.s; b = y + (b - y) * d.s; }
    if (so) { const w = (1 - y) ** 1.7 * d.so[1] * 1.5 * Math.min(1, y * 5 + .25); r += so[0] * w; g += so[1] * w; b += so[2] * w; } if (al) { const w = y ** 1.5 * d.al[1] * 1.5 * (1 - .75 * y ** 6); r += al[0] * w; g += al[1] * w; b += al[2] * w; }
    o[i++] = Math.min(255, Math.max(0, r * 255 + .5)); o[i++] = Math.min(255, Math.max(0, g * 255 + .5)); o[i++] = Math.min(255, Math.max(0, b * 255 + .5)); o[i++] = 255;
  }
  feitas.set(k, o); return o;
}
/** Um ficheiro .cube, passado para 33³. Dá erro se não for uma tabela 3D. */
export function leCube(txt) {
  let n = 0, lo = [0, 0, 0], hi = [1, 1, 1]; const v = [];
  for (const l of txt.split(/\r?\n/)) { const t = l.trim(); if (!t || t[0] === '#') continue; const p = t.split(/\s+/); if (p[0] === 'LUT_3D_SIZE') n = +p[1]; else if (p[0] === 'DOMAIN_MIN') lo = p.slice(1).map(Number); else if (p[0] === 'DOMAIN_MAX') hi = p.slice(1).map(Number); else if (/^[-+.\d]/.test(p[0]) && p.length >= 3) v.push(+p[0], +p[1], +p[2]); }
  if (!(n >= 2 && n <= 129) || v.length !== n * n * n * 3 || v.some((x) => !Number.isFinite(x))) throw new Error('cube');
  const N = 33, o = new Uint8Array(N * N * N * 4), at = (r, g, b, c) => v[(b * n * n + g * n + r) * 3 + c]; let i = 0;
  for (let B = 0; B < N; B++) for (let G = 0; G < N; G++) for (let R = 0; R < N; R++) {
    const p = [R, G, B].map((x, k) => Math.min(n - 1, Math.max(0, (x / (N - 1) - lo[k]) / (hi[k] - lo[k]) * (n - 1)))), a = p.map((x) => Math.min(n - 2, Math.floor(x))), f = p.map((x, k) => x - a[k]);
    for (let c = 0; c < 3; c++) { let s = 0; for (let q = 0; q < 8; q++) { const x = q & 1, y = q >> 1 & 1, z = q >> 2; s += at(a[0] + x, a[1] + y, a[2] + z, c) * (x ? f[0] : 1 - f[0]) * (y ? f[1] : 1 - f[1]) * (z ? f[2] : 1 - f[2]); } o[i++] = Math.min(255, Math.max(0, s * 255 + .5)); } o[i++] = 255;
  }
  return o;
}
