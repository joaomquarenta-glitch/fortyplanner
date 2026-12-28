// Máscaras, traços e contas sobre a fotografia do editor (js/editor.js). Tudo em coordenadas da original, de 0 a 1: rodar ou cortar depois não estraga nada.
const lin = new Float32Array(256).map((_, i) => { const c = i / 255; return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; });
export function oklab(r, g, b) { r = lin[r]; g = lin[g]; b = lin[b]; const l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b), m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b), s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b); return [.2104542553 * l + .793617785 * m - .0040720468 * s, 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, .0259040371 * l + .7827717662 * m - .808675766 * s]; }
const lim = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), sm = (a, b, x) => { const t = lim((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const tela = (w, h) => new OffscreenCanvas(w, h).getContext('2d', { willReadFrequently: true });

/** Um traço: {r: raio, d: dureza 0 a 1, m: 1 junta, 0 tira, p: [x, y, x, y…]}. O raio é uma parte do lado maior. */
export function risca(t, z, W, H) {
  const m = Math.max(W, H), r = z.r * m, p = z.p; t.save(); t.globalCompositeOperation = z.m ? 'source-over' : 'destination-out'; const b = r * (1 - z.d) * .55; if (b > .6) t.filter = `blur(${b.toFixed(1)}px)`; t.strokeStyle = t.fillStyle = '#fff'; t.lineCap = t.lineJoin = 'round'; t.lineWidth = Math.max(1, 2 * r * (.45 + .55 * z.d));
  t.beginPath(); if (p.length < 4) { t.arc(p[0] * W, p[1] * H, t.lineWidth / 2, 0, 7); t.fill(); } else { t.moveTo(p[0] * W, p[1] * H); for (let i = 2; i < p.length - 2; i += 2) t.quadraticCurveTo(p[i] * W, p[i + 1] * H, (p[i] + p[i + 2]) / 2 * W, (p[i + 1] + p[i + 3]) / 2 * H); t.lineTo(p.at(-2) * W, p.at(-1) * H); t.stroke(); } t.restore();
}
const guardado = new Map(); // os traços já feitos de cada máscara, para só desenhar o último enquanto o dedo anda
export const esqueceTracos = () => guardado.clear();
/** Junta os traços `l` à máscara `base` (ou a uma vazia). */
export function comTracos(id, base, chave, l, W, H) {
  if (!l?.length) return base || new Uint8Array(W * H); const k = chave + '|' + W + 'x' + H + '|' + JSON.stringify(l.slice(0, -1)); let g = guardado.get(id);
  if (g?.k !== k) { const t = tela(W, H); if (base) { const im = t.createImageData(W, H); for (let i = 0; i < base.length; i++) { im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = 255; im.data[i * 4 + 3] = base[i]; } t.putImageData(im, 0, 0); } for (const z of l.slice(0, -1)) risca(t, z, W, H); g = { k, t }; guardado.set(id, g); }
  const t = tela(W, H); t.drawImage(g.t.canvas, 0, 0); risca(t, l.at(-1), W, H); const d = t.getImageData(0, 0, W, H).data, o = new Uint8Array(W * H); for (let i = 0; i < o.length; i++) o[i] = d[i * 4 + 3]; return o;
}
/** A máscara `m` em bytes. `im` = a fotografia pequena; `ia` = {suj, rosto}. Devolve null enquanto a inteligência não respondeu. */
export function mascara(m, im, ia) {
  const W = im.width, H = im.height, n = W * H, d = im.data; let o = null; const p = m.p || {};
  if (m.tipo === 'linear') { o = new Uint8Array(n); const x0 = p.x0 * W, y0 = p.y0 * H, dx = p.x1 * W - x0, dy = p.y1 * H - y0, q = Math.max(1, dx * dx + dy * dy); for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) o[i] = (1 - sm(0, 1, ((x - x0) * dx + (y - y0) * dy) / q)) * 255; }
  else if (m.tipo === 'radial') { o = new Uint8Array(n); const M = Math.max(W, H), c = Math.cos(p.ang || 0), s = Math.sin(p.ang || 0), rx = p.rx * M, ry = p.ry * M, f = 1 - p.f; for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) { const a = x - p.x * W, b = y - p.y * H, u = (a * c + b * s) / rx, v = (b * c - a * s) / ry; o[i] = (1 - sm(f, 1, Math.sqrt(u * u + v * v))) * 255; } }
  else if (m.tipo === 'cor') { o = new Uint8Array(n); const [L, A, B] = p.lab, t = .02 + p.t * .2; for (let i = 0; i < n; i++) { const c = oklab(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]); o[i] = (1 - sm(t * .55, t, Math.hypot((c[0] - L) * .45, c[1] - A, c[2] - B))) * 255; } }
  else if (m.tipo === 'luz') { o = new Uint8Array(n); for (let i = 0; i < n; i++) { const l = (d[i * 4] * .2126 + d[i * 4 + 1] * .7152 + d[i * 4 + 2] * .0722) / 255; o[i] = sm(p.a - .12, p.a + .02, l) * (1 - sm(p.b - .02, p.b + .12, l)) * 255; } }
  else if (m.tipo === 'assunto' || m.tipo === 'fundo') { if (!ia.suj) return null; o = m.tipo === 'fundo' ? ia.suj.map((v) => 255 - v) : ia.suj; }
  else if (m.tipo !== 'pincel') { if (!ia.rosto) return null; o = ia.rosto[m.tipo]; }
  o = comTracos(m.id, o, m.tipo + JSON.stringify(p) + (ia.v || 0), m.t, W, H); return m.inv ? o.map((v) => 255 - v) : o;
}

/** Os valores que equilibram a fotografia sozinhos. */
export function automatico(im) {
  const d = im.data, h = new Uint32Array(256); let n = 0, r = 0, g = 0, b = 0, q = 0, sa = 0; for (let i = 0; i < d.length; i += 16) { const l = d[i] * .2126 + d[i + 1] * .7152 + d[i + 2] * .0722 | 0; h[l]++; n++; const mx = Math.max(d[i], d[i + 1], d[i + 2]), mn = Math.min(d[i], d[i + 1], d[i + 2]); sa += mx ? (mx - mn) / mx : 0; if (l > 60 && l < 235 && mx - mn < 40) { r += d[i]; g += d[i + 1]; b += d[i + 2]; q++; } }
  const pc = (f) => { let s = 0; for (let i = 0; i < 256; i++) if ((s += h[i]) >= n * f) return i / 255; return 1; }, p1 = pc(.005), p25 = pc(.2), p50 = pc(.5), p75 = pc(.82), p99 = pc(.995), v = {};
  const e = lim(Math.log2(.45 / Math.max(.06, p50)) * .42, -.9, 1.1); v.exp = Math.round(e / 2.6 * 100 * (p99 > .97 && e > 0 ? .55 : 1)); v.som = Math.round(lim((.2 - p25) * 210, 0, 48)); v.alt = -Math.round(lim((p75 - .74) * 170 + (p99 > .985 ? 12 : 0), 0, 55)); v.bra = Math.round(lim((.95 - p99) * 110, -8, 40)); v.pre = -Math.round(lim((p1 - .02) * 130, 0, 38)); v.con = Math.round(lim((.6 - (p75 - p25)) * 26, 0, 16)); v.vib = Math.round(lim((.42 - sa / n) * 80, 4, 26)); v.cla = 6;
  if (q > n * .06) { r /= q; g /= q; b /= q; const m = (r + g + b) / 3; v.temp = Math.round(lim((b - r) / m * 62, -16, 16)); v.tint = Math.round(lim((g - (r + b) / 2) / m * 55, -10, 10)); }
  for (const k of Object.keys(v)) if (!v[k]) delete v[k]; return v;
}
/** A cor mais viva da fotografia, clareada: pinta os comandos do editor. */
export function corDaFoto(im) {
  const d = im.data, H = new Float32Array(36), A = new Float32Array(36), B = new Float32Array(36); for (let i = 0; i < d.length; i += 64) { const [l, a, b] = oklab(d[i], d[i + 1], d[i + 2]), c = Math.hypot(a, b); if (c < .035 || l < .2) continue; const k = (Math.atan2(b, a) / 6.2832 * 36 + 36 | 0) % 36, w = c * (.4 + l); H[k] += w; A[k] += a * w; B[k] += b * w; }
  let k = -1, m = 0; for (let i = 0; i < 36; i++) { const s = H[i] + .5 * (H[(i + 1) % 36] + H[(i + 35) % 36]); if (s > m) { m = s; k = i; } } if (k < 0) return 'oklch(.86 .015 250)'; const h = Math.round((Math.atan2(B[k], A[k]) * 57.2958 + 360) % 360); return `oklch(.84 .115 ${h})`;
}
export const escolhe = (im, x, y) => { let s = [0, 0, 0], n = 0; for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const X = Math.round(x * im.width) + i, Y = Math.round(y * im.height) + j; if (X < 0 || Y < 0 || X >= im.width || Y >= im.height) continue; const k = (Y * im.width + X) * 4; for (let c = 0; c < 3; c++) s[c] += im.data[k + c]; n++; } return s.map((v) => Math.round(v / Math.max(1, n))); };
