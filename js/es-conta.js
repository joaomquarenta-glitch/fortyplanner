// As contas do estúdio de som, sem ecrã: limpar ruído, medir e nivelar o volume, limitar, achar silêncios, espectro e afinação. Correm no trabalhador (js/es-w.js).
const lim = (v, a, b) => Math.min(b, Math.max(a, v));

/** Transformada rápida de Fourier no lugar, para tamanhos potência de dois. */
export function fft(n) {
  const c = new Float64Array(n / 2), s = new Float64Array(n / 2), rv = new Uint32Array(n), b = Math.log2(n);
  for (let i = 0; i < n / 2; i++) { c[i] = Math.cos(2 * Math.PI * i / n); s[i] = -Math.sin(2 * Math.PI * i / n); }
  for (let i = 0; i < n; i++) { let r = 0; for (let j = 0; j < b; j++) if (i >> j & 1) r |= 1 << (b - 1 - j); rv[i] = r; }
  return (re, im, inv) => {
    for (let i = 0; i < n; i++) { const j = rv[i]; if (j > i) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
    for (let m = 1, p = n / 2; m < n; m *= 2, p /= 2) for (let i = 0; i < n; i += 2 * m) for (let j = 0; j < m; j++) { const wr = c[j * p], wi = inv ? -s[j * p] : s[j * p], a = i + j, d = a + m, xr = re[d] * wr - im[d] * wi, xi = re[d] * wi + im[d] * wr; re[d] = re[a] - xr; im[d] = im[a] - xi; re[a] += xr; im[a] += xi; }
    if (inv) for (let i = 0; i < n; i++) { re[i] /= n; im[i] /= n; }
  };
}

/** Tira o ruído constante (vento, ventoinha, sopro). `chs` = um ou dois canais; `k` = força de 0 a 100. Aprende o ruído nos momentos mais calmos. */
export function limpa(chs, tx, k, passo = () => {}) {
  if (!(k > 0)) return chs.map((c) => c.slice()); const N = tx > 30000 ? 2048 : 1024, H = N / 4, M = N / 2 + 1, L = chs[0].length, F = fft(N), jan = new Float64Array(N), re = new Float64Array(N), im = new Float64Array(N), A = chs[0], B = chs[1] || chs[0], dois = !!chs[1];
  for (let i = 0; i < N; i++) jan[i] = Math.sqrt(.5 - .5 * Math.cos(2 * Math.PI * i / N)); const nq = Math.ceil((L + N) / H);
  const le = (q) => { const o = q * H - N + H; for (let i = 0; i < N; i++) { const j = o + i, v = j >= 0 && j < L; re[i] = v ? A[j] * jan[i] : 0; im[i] = v && dois ? B[j] * jan[i] : 0; } F(re, im); }, pot = (i) => { const j = (N - i) % N; return (re[i] * re[i] + im[i] * im[i] + re[j] * re[j] + im[j] * im[j]) / 2; };
  // o ruído de cada frequência: o que lá fica nos 10% de momentos mais calmos
  const am = Math.min(500, nq), T = Array.from({ length: M }, () => new Float32Array(am)), R = new Float64Array(M); let u = 0; for (let a = 0; a < am; a++) { le(Math.floor((a + .5) * nq / am)); let s = 0; for (let i = 0; i < M; i++) s += T[i][u] = pot(i); if (s > 1e-9) u++; }
  if (!u) return chs.map((c) => c.slice()); for (let i = 0; i < M; i++) { const t = T[i].subarray(0, u).sort(); let m = 0; for (const v of t) m += v; R[i] = Math.min(t[Math.floor(u * .1)] / .105, m / u * .3) + 1e-12; } for (let v = 0; v < 2; v++) for (let i = 1; i < M - 1; i++) R[i] = (R[i - 1] + 2 * R[i] + R[i + 1]) / 4;
  const chao = 10 ** (-k * .3 / 20), mais = 1 + k / 70, oA = new Float32Array(L), oB = dois ? new Float32Array(L) : null, ant = new Float64Array(M).fill(1), G = new Float64Array(M), g2 = new Float64Array(M), pA = new Float64Array(M);
  for (let q = 0; q < nq; q++) {
    le(q); for (let i = 0; i < M; i++) { const r = R[i] * mais, p = pot(i), post = p / r, xi = .95 * pA[i] / r + .05 * Math.max(0, post - 1); let g = xi / (1 + xi); G[i] = Math.max(chao, g); pA[i] = G[i] * G[i] * p; }
    for (let i = 0; i < M; i++) g2[i] = (G[Math.max(0, i - 1)] + 2 * G[i] + G[Math.min(M - 1, i + 1)]) / 4; for (let i = 0; i < M; i++) { const g = ant[i] = g2[i] > ant[i] ? g2[i] : ant[i] * .55 + g2[i] * .45; re[i] *= g; im[i] *= g; if (i && i < N / 2) { re[N - i] *= g; im[N - i] *= g; } }
    F(re, im, true); const o = q * H - N + H; for (let i = Math.max(0, -o), e = Math.min(N, L - o); i < e; i++) { oA[o + i] += re[i] * jan[i] / 2; if (dois) oB[o + i] += im[i] * jan[i] / 2; } if (!(q & 255)) passo(q / nq);
  }
  return dois ? [oA, oB] : [oA];
}

const biq = (d, b0, b1, b2, a1, a2) => { const o = new Float32Array(d.length); let x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (let i = 0; i < d.length; i++) { const x = d[i], y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; o[i] = y; } return o; };
/** O volume que se ouve, em LUFS (norma ITU-R BS.1770, com as portas de silêncio), e o pico em dB. */
export function volume(chs, tx) {
  let pico = 0; const q = Math.round(tx * .1), n = Math.floor(chs[0].length / q), z = new Float64Array(Math.max(1, n));
  for (const c of chs) {
    for (let i = 0; i < c.length; i++) { const a = Math.abs(c[i]); if (a > pico) pico = a; }
    const w1 = Math.tan(Math.PI * 1681.974450955533 / tx), Q1 = .7071752369554196, Vh = 10 ** (3.999843853973347 / 20), Vb = Vh ** .4996667741545416, a0 = 1 + w1 / Q1 + w1 * w1; let d = biq(c, (Vh + Vb * w1 / Q1 + w1 * w1) / a0, 2 * (w1 * w1 - Vh) / a0, (Vh - Vb * w1 / Q1 + w1 * w1) / a0, 2 * (w1 * w1 - 1) / a0, (1 - w1 / Q1 + w1 * w1) / a0);
    const w2 = Math.tan(Math.PI * 38.13547087602444 / tx), Q2 = .5003270373238773, b0 = 1 + w2 / Q2 + w2 * w2; d = biq(d, 1, -2, 1, 2 * (w2 * w2 - 1) / b0, (1 - w2 / Q2 + w2 * w2) / b0); for (let i = 0; i < n; i++) { let s = 0; for (let j = i * q; j < (i + 1) * q; j++) s += d[j] * d[j]; z[i] += s / q; }
  }
  if (chs.length === 1) for (let i = 0; i < n; i++) z[i] *= 2; // um só canal ouve-se nas duas colunas
  const bl = []; for (let i = 0; i + 4 <= n; i++) bl.push((z[i] + z[i + 1] + z[i + 2] + z[i + 3]) / 4); if (!bl.length) bl.push(z[0]); const L = (m) => -.691 + 10 * Math.log10(m + 1e-12), med = (l) => l.reduce((s, v) => s + v, 0) / Math.max(1, l.length), a = bl.filter((m) => L(m) > -70); const r = L(med(a)) - 10, f = a.filter((m) => L(m) > r); return { lufs: a.length ? L(med(f)) : -70, pico: 20 * Math.log10(pico + 1e-9) };
}
/** Segura os picos abaixo do teto (dB), a olhar 5 ms para a frente para não se ouvir. Muda os canais no lugar. */
export function limita(chs, tx, teto = -1) {
  const t = 10 ** (teto / 20), n = chs[0].length, J = Math.max(2, Math.round(tx * .005)), sai = Math.exp(-1 / (tx * .08)), g = new Float32Array(n + J).fill(1); let ha = false; for (const c of chs) for (let i = 0; i < n; i++) { const a = Math.abs(c[i]); if (a > t) { ha = true; const v = t / a; if (v < g[i]) g[i] = v; } } if (!ha) return chs;
  // o mínimo dos próximos J, alisado com uma média do mesmo tamanho: nunca passa do teto
  const m = new Float32Array(n + J), f = new Int32Array(n + J); let a = 0, b = 0; for (let i = n + J - 1; i >= 0; i--) { while (b > a && g[f[b - 1]] >= g[i]) b--; f[b++] = i; if (f[a] > i + J) a++; m[i] = g[f[a]]; } let e = 1; for (let i = 0; i < m.length; i++) { e = m[i] < e ? m[i] : 1 - (1 - e) * sai; if (e > m[i]) e = m[i]; m[i] = e; }
  let s = J * m[0]; for (let i = 0; i < n; i++) { s += m[i] - (i >= J ? m[i - J] : m[0]); const v = Math.min(s / J, g[i]); for (const c of chs) c[i] *= v; } return chs;
}
/** Os silêncios com mais de `min` segundos: [[início, fim], …]. O limite adapta-se à gravação. */
export function silencios(d, tx, min = .7) {
  const q = Math.round(tx * .02), n = Math.floor(d.length / q), e = new Float32Array(n); for (let i = 0; i < n; i++) { let s = 0; for (let j = i * q; j < (i + 1) * q; j += 2) s += d[j] * d[j]; e[i] = 10 * Math.log10(s / q * 2 + 1e-10); } const o = e.slice().sort(), baixo = o[Math.floor(n * .08)], alto = o[Math.floor(n * .92)]; if (!(alto - baixo > 10)) return []; const L = Math.max(-60, baixo + (alto - baixo) * .32), r = []; let i0 = -1;
  for (let i = 0; i <= n; i++) { if (i < n && e[i] < L) { if (i0 < 0) i0 = i; } else if (i0 >= 0) { if ((i - i0) * .02 >= min) r.push([i0 * .02, i * .02]); i0 = -1; } } return r;
}
/** O espectro entre dois instantes: w × h valores de 0 a 255, com as frequências em escala do ouvido (40 Hz em baixo, 18 kHz em cima). */
export function espectro(d, tx, de, ate, w, h) {
  const N = 2048, F = fft(N), re = new Float64Array(N), im = new Float64Array(N), o = new Uint8ClampedArray(w * h), fx = Math.min(18000, tx / 2); for (let x = 0; x < w; x++) { const c = Math.round((de + (ate - de) * (x + .5) / w) * tx) - N / 2; for (let i = 0; i < N; i++) { re[i] = (d[c + i] || 0) * (.5 - .5 * Math.cos(2 * Math.PI * i / N)); im[i] = 0; } F(re, im); for (let y = 0; y < h; y++) { const f0 = 40 * (fx / 40) ** (y / h) * N / tx, f1 = Math.max(f0 + .01, 40 * (fx / 40) ** ((y + 1) / h) * N / tx); let m = 0; for (let i = Math.max(1, Math.floor(f0)); i <= Math.min(N / 2, Math.ceil(f1)); i++) m = Math.max(m, re[i] * re[i] + im[i] * im[i]); o[(h - 1 - y) * w + x] = lim((10 * Math.log10(m / (N * N / 16) + 1e-12) + 92) / 84, 0, 1) * 255; } } return o;
}
/** A nota que se ouve (Hz), ou 0. */
export function afina(d, tx) {
  let s = 0; const n = d.length; for (const v of d) s += v * v; if (Math.sqrt(s / n) < .006) return 0; const mi = Math.floor(tx / 1300), mx = Math.min(n >> 1, Math.floor(tx / 55)), W = n - mx, D = new Float32Array(mx + 2); let ac = 0; D[0] = 1;
  for (let l = 1; l <= mx + 1; l++) { let q = 0; for (let i = 0; i < W; i += 2) { const v = d[i] - (d[i + l] || 0); q += v * v; } ac += q; D[l] = q * l / (ac || 1); } let p = 0; for (let l = mi; l <= mx; l++) if (D[l] < .14) { while (l < mx && D[l + 1] < D[l]) l++; p = l; break; } if (!p) return 0; const a = D[p - 1], b = D[p], c = D[p + 1], k = (a - c) / (2 * (a - 2 * b + c) || 1); return tx / (p + lim(k, -1, 1));
}
