// Os ficheiros de um vídeo: abrir, miniaturas, desenho do som, ritmo da música, voltar atrás e tirar os tremidos. Tudo no aparelho.
import * as MB from '../lib/video/mediabunny.mjs';
import { uid, lim, guardaMedia, levaMedia } from './vd-projeto.js';
export { MB };
const abertos = new Map(); // id → { m, url, input, faixa, tiras, buf }

export const entrada = (blob) => new MB.Input({ source: new MB.BlobSource(blob), formats: MB.ALL_FORMATS });
/** Lê um ficheiro escolhido e guarda-o no aparelho. Devolve a ficha ou dá erro 'formato'. */
export async function junta(f) {
  let m = { id: uid(), nome: f.name || '', blob: f, dur: 0, w: 0, h: 0, som: false };
  if (/^image\//.test(f.type) || /\.(jpe?g|png|webp|heic|avif)$/i.test(f.name || '')) {
    let i; try { i = await createImageBitmap(f, { imageOrientation: 'from-image' }); } catch (e) { throw new Error('formato'); }
    const k = Math.min(1, 3840 / Math.max(i.width, i.height)), c = new OffscreenCanvas(Math.round(i.width * k), Math.round(i.height * k)), x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(i, 0, 0, c.width, c.height); i.close(); m = { ...m, tipo: 'f', w: c.width, h: c.height, blob: await c.convertToBlob({ type: f.type === 'image/png' ? 'image/webp' : 'image/jpeg', quality: .94 }) };
  } else {
    const inp = entrada(f); try {
      const v = await inp.getPrimaryVideoTrack().catch(() => null), a = await inp.getPrimaryAudioTrack().catch(() => null); if (!v && !a) throw new Error('formato'); m.som = !!a && await a.canDecode();
      if (v) { if (!await v.canDecode()) throw new Error('codec'); m.tipo = 'v'; m.w = await v.getDisplayWidth(); m.h = await v.getDisplayHeight(); m.dur = await v.computeDuration(); const s = await v.computePacketStats(60); m.fps = Math.round((s.averagePacketRate || 30) * 100) / 100; } else { if (!m.som) throw new Error('codec'); m.tipo = 's'; m.dur = await a.computeDuration(); }
    } catch (e) { throw new Error(e.message === 'codec' ? 'codec' : 'formato'); } finally { inp.dispose?.(); }
    if (!(m.dur > .05)) throw new Error('formato');
  }
  try { await guardaMedia(m); } catch (e) { m.fora = true; } // sem espaço: funciona agora, mas não fica guardado
  abertos.set(m.id, { m }); return m;
}
export async function media(id) { let x = abertos.get(id); if (!x) { const m = await levaMedia(id).catch(() => null); if (!m) return null; x = { m }; abertos.set(id, x); } return x; }
export const ja = (id) => abertos.get(id);
export const url = (x) => (x.url ||= URL.createObjectURL(x.m.blob));
export async function imagemDe(x) { return (x.img ||= await createImageBitmap(x.m.blob)); }
export async function video(x) { x.input ||= entrada(x.m.blob); return (x.faixa ||= await x.input.getPrimaryVideoTrack()); }
export async function audio(x) { x.input ||= entrada(x.m.blob); return (x.voz ||= await x.input.getPrimaryAudioTrack()); }
export function fecha() { for (const x of abertos.values()) { if (x.url) URL.revokeObjectURL(x.url); x.img?.close?.(); try { x.input?.dispose?.(); } catch (e) { /* já fechado */ } } abertos.clear(); }

/** Miniaturas ao longo do ficheiro, para a linha do tempo. Vão chegando; `diz` corre a cada uma. */
export async function tiras(x, diz) {
  if (x.tiras) return x.tiras; const m = x.m, H = 112, W = Math.max(40, Math.round(H * lim(m.w / m.h, .5, 1.8))); if (m.tipo === 'f') { const c = new OffscreenCanvas(W, H), i = await imagemDe(x), k = Math.max(W / i.width, H / i.height); c.getContext('2d').drawImage(i, (W - i.width * k) / 2, (H - i.height * k) / 2, i.width * k, i.height * k); x.tiras = { p: 1e9, W, H, l: [c] }; return x.tiras; }
  const n = lim(Math.ceil(m.dur / 1.2), 2, 60), p = m.dur / n, T = x.tiras = { p, W, H, l: [] }; const s = new MB.CanvasSink(await video(x), { width: W, height: H, fit: 'cover' });
  (async () => { let i = 0; for await (const c of s.canvasesAtTimestamps(Array.from({ length: n }, (_, q) => (q + .5) * p))) { T.l[i++] = c?.canvas || T.l[i - 2]; if (i % 4 === 0 || i === n) diz?.(); } })().catch(() => {}); return T;
}

// ---------- som ----------
/** O som de um ficheiro entre dois instantes, num só AudioBuffer a 48 kHz (ou null se não tiver). */
export async function som(x, de = 0, ate = x.m.dur) {
  const f = await audio(x).catch(() => null); if (!f) return null; let r = null, n = 0, tx = 0, ch = 2; const s = new MB.AudioBufferSink(f); for await (const { buffer: b, timestamp: t } of s.buffers(de, ate)) { if (!r) { tx = b.sampleRate; ch = Math.min(2, b.numberOfChannels); n = Math.max(1, Math.ceil((ate - de) * tx)); r = new AudioBuffer({ length: n, numberOfChannels: ch, sampleRate: tx }); } let o = Math.round((t - de) * tx), i = 0; if (o < 0) { i = -o; o = 0; } if (i >= b.length || o >= n) continue; for (let c = 0; c < ch; c++) r.getChannelData(c).set(b.getChannelData(Math.min(c, b.numberOfChannels - 1)).subarray(i, i + Math.min(b.length - i, n - o)), o); }
  return r;
}
export async function somInteiro(x) { return (x.buf ||= som(x)); }
/** A altura do som ao longo do ficheiro: 50 valores por segundo, de 0 a 1. */
export async function onda(x) { if (x.onda) return x.onda; const b = await somInteiro(x); if (!b) return (x.onda = new Float32Array(1)); const d = b.getChannelData(0), q = Math.round(b.sampleRate / 50), n = Math.ceil(d.length / q), o = new Float32Array(n); let mx = .05; for (let i = 0; i < n; i++) { let s = 0; for (let j = i * q, e = Math.min(d.length, j + q); j < e; j += 3) { const a = Math.abs(d[j]); if (a > s) s = a; } o[i] = s; if (s > mx) mx = s; } for (let i = 0; i < n; i++) o[i] /= mx; return (x.onda = o); }
/** Os tempos fortes de uma música, em segundos. */
export async function ritmo(x) {
  if (x.ritmo) return x.ritmo; const b = await somInteiro(x); if (!b) return []; const tx = 11025, oc = new OfflineAudioContext(1, Math.ceil(b.duration * tx), tx), s = oc.createBufferSource(); s.buffer = b; s.connect(oc.destination); s.start(); const d = (await oc.startRendering()).getChannelData(0);
  const h = 110, n = Math.floor(d.length / h), fl = new Float32Array(n), Hz = tx / h; let g = 0, a1 = 0, a2 = 0; const e = [new Float32Array(n), new Float32Array(n), new Float32Array(n)];
  for (let i = 0; i < n; i++) { let s1 = 0, s2 = 0, s3 = 0; for (let j = i * h; j < (i + 1) * h; j++) { const v = d[j]; a1 += (v - a1) * .08; a2 += (v - a2) * .5; s1 += a1 * a1; s2 += (a2 - a1) ** 2; s3 += (v - a2) ** 2; } e[0][i] = Math.log(1e-4 + s1 / h) ; e[1][i] = Math.log(1e-4 + s2 / h); e[2][i] = Math.log(1e-4 + s3 / h); }
  for (let i = 2; i < n; i++) fl[i] = 1.6 * Math.max(0, e[0][i] - e[0][i - 2]) + Math.max(0, e[1][i] - e[1][i - 2]) + .7 * Math.max(0, e[2][i] - e[2][i - 2]);
  const med = new Float32Array(n); g = 0; const J = Math.round(Hz * .5); for (let i = 0; i < n + J; i++) { if (i < n) g += fl[i]; if (i - 2 * J >= 0) g -= fl[i - 2 * J]; if (i - J >= 0 && i - J < n) med[i - J] = g / (2 * J); } for (let i = 0; i < n; i++) fl[i] = Math.max(0, fl[i] - med[i]);
  // o andamento: a distância que mais se repete, com preferência por volta de 118 batidas por minuto
  let P = 0, mel = -1; for (let l = Math.round(Hz * 60 / 190); l <= Hz * 60 / 60; l++) { let c = 0; for (let i = l; i < n; i++) c += fl[i] * fl[i - l]; c *= Math.exp(-.5 * (Math.log2(60 * Hz / l / 118) / .8) ** 2) / (n - l); if (c > mel) { mel = c; P = l; } } if (!(mel > 0)) return (x.ritmo = []);
  const D = new Float32Array(n), de = new Int32Array(n).fill(-1); let mm = 1e-6; for (const v of fl) if (v > mm) mm = v; for (let i = 0; i < n; i++) { let bm = 0, bi = -1; for (let j = Math.max(0, i - 2 * P); j <= i - P / 2; j++) { const v = D[j] - 3.5 * Math.log((i - j) / P) ** 2; if (v > bm) { bm = v; bi = j; } } D[i] = fl[i] / mm + bm; de[i] = bi; }
  let i = n - 1; for (let j = Math.max(0, n - 2 * P); j < n; j++) if (D[j] > D[i]) i = j; const r = []; while (i >= 0) { r.push(i / Hz); i = de[i]; } return (x.ritmo = r.reverse());
}
/** Muda a velocidade do som sem mudar o tom. `fonte(t)` diz que instante do original se ouve no instante t; `dur` é a duração final. */
export function estica(b, dur, fonte) {
  const tx = b.sampleRate, n = Math.max(1, Math.ceil(dur * tx)), J = Math.round(tx * .046) & ~1, h = J / 2, proc = Math.round(tx * .011), ch = b.numberOfChannels, o = new AudioBuffer({ length: n, numberOfChannels: ch, sampleRate: tx }), E = Array.from({ length: ch }, (_, c) => b.getChannelData(c)), S = Array.from({ length: ch }, (_, c) => o.getChannelData(c)), L = b.length, jan = new Float32Array(J); for (let i = 0; i < J; i++) jan[i] = .5 - .5 * Math.cos(2 * Math.PI * i / J);
  let ant = -1; for (let k = -h; k < n; k += h) { const alvo = Math.round(fonte(Math.max(0, k) / tx) * tx) + (k < 0 ? k : 0); let p = alvo; if (ant >= 0) { const q = ant + h; let mel = -Infinity; if (Math.abs(q - alvo) <= 2) p = q; else for (let s = -proc; s <= proc; s += 4) { let c = 0; const a = alvo + s; if (a < 0 || a + h >= L) continue; for (let i = 0; i < h; i += 8) c += E[0][a + i] * (E[0][q + i] || 0); if (c > mel) { mel = c; p = a; } } } for (let c = 0; c < ch; c++) { const e = E[c], s = S[c]; for (let i = 0; i < J; i++) { const z = k + i, f = p + i; if (z >= 0 && z < n && f >= 0 && f < L) s[z] += e[f] * jan[i]; } } ant = p; } return o;
}

// ---------- escrever ficheiros ----------
export async function alvo(nome) { try { const r = await (await navigator.storage.getDirectory()).getDirectoryHandle('video', { create: true }), h = await r.getFileHandle(nome, { create: true }), w = await h.createWritable(); return { t: new MB.StreamTarget(w, { chunked: true }), fim: async () => h.getFile(), larga: async () => { await w.abort?.().catch(() => {}); await r.removeEntry(nome).catch(() => {}); } }; } catch (e) { const t = new MB.BufferTarget(); return { t, fim: async (tipo) => new Blob([t.buffer], { type: tipo }), larga: async () => {} }; } }
/** O codificador que este aparelho tem para este tamanho. */
export async function codigo(w, h, quer) { const l = quer === 'hevc' ? ['hevc', 'avc', 'vp9', 'av1'] : ['avc', 'hevc', 'vp9', 'av1', 'vp8']; return MB.getFirstEncodableVideoCodec(l, { width: w, height: h }); }

/** Faz um ficheiro com o pedaço [de, ate] de trás para a frente. */
export async function inverte(x, de, ate, passo, parou) {
  const f = await video(x), m = x.m, k = Math.min(1, 1920 / Math.max(m.w, m.h)), W = Math.round(m.w * k / 2) * 2, H = Math.round(m.h * k / 2) * 2, fps = Math.min(60, m.fps || 30), cod = await codigo(W, H); if (!cod) throw new Error('codec'); const c = new OffscreenCanvas(W, H), cx = c.getContext('2d'), a = await alvo('inv-' + uid() + '.mp4'), out = new MB.Output({ format: new MB.Mp4OutputFormat({ fastStart: false }), target: a.t }), v = new MB.CanvasSource(c, { codec: cod, bitrate: Math.round(W * H * fps * .14), keyFrameInterval: 1 }); out.addVideoTrack(v, { frameRate: fps });
  let A = null; const b = m.som ? await som(x, de, ate) : null, ca = b && await MB.getFirstEncodableAudioCodec(['aac', 'opus'], { numberOfChannels: b.numberOfChannels, sampleRate: b.sampleRate }); if (ca) { for (let q = 0; q < b.numberOfChannels; q++) b.getChannelData(q).reverse(); A = new MB.AudioBufferSource({ codec: ca, bitrate: 192e3 }); out.addAudioTrack(A); }
  await out.start(); try {
    if (A) { await A.add(b); A.close(); } const dur = ate - de, n = Math.max(1, Math.round(dur * fps)), bloco = Math.max(4, Math.min(24, Math.floor(1.6e8 / (W * H * 4)))), s = new MB.CanvasSink(f, { width: W, height: H, fit: 'fill' }); let feito = 0; for (let e = n; e > 0; e -= bloco) { const i0 = Math.max(0, e - bloco), ts = []; for (let i = i0; i < e; i++) ts.push(de + (i + .5) / fps); const q = []; for await (const z of s.canvasesAtTimestamps(ts)) q.push(z && await createImageBitmap(z.canvas)); while (q.length) { const z = q.pop(); if (z) { cx.drawImage(z, 0, 0); z.close(); } if (parou()) throw new Error('parado'); await v.add(feito / fps, 1 / fps); feito++; } passo(feito / n); }
    await out.finalize();
  } catch (e) { await out.cancel?.().catch(() => {}); await a.larga(); throw e; }
  const r = await a.fim('video/mp4'), g = await junta(new File([await r.arrayBuffer()], 'inverso.mp4', { type: 'video/mp4' })); await a.larga(); return g;
}

/** Mede os tremidos: para cada fotograma, quanto é preciso mexer a imagem para ela ficar suave. Devolve { f, d } com 3 números por fotograma. */
export async function estabiliza(x, passo, parou) {
  if (x.m.est) return x.m.est; const f = await video(x), W = 128, H = Math.max(32, Math.round(W * x.m.h / x.m.w)), fps = Math.min(30, x.m.fps || 30), n = Math.max(2, Math.floor(x.m.dur * fps)), s = new MB.CanvasSink(f, { width: W, height: H, fit: 'fill', poolSize: 2 }), t = new OffscreenCanvas(W, H).getContext('2d', { willReadFrequently: true }), P = new Float32Array(n * 3); let ant = null, i = 0, X = 0, Y = 0, A = 0;
  const cinza = (c) => { t.drawImage(c, 0, 0); const d = t.getImageData(0, 0, W, H).data, o = new Float32Array(W * H); for (let q = 0; q < o.length; q++) o[q] = d[q * 4] * .3 + d[q * 4 + 1] * .59 + d[q * 4 + 2] * .11; return o; };
  // move a imagem inteira (dx, dy, rotação) por mínimos quadrados, em três voltas
  const mede = (a, b) => { let dx = 0, dy = 0, r = 0; for (let v = 0; v < 6; v++) { const N = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], B = [0, 0, 0], c = Math.cos(r), z = Math.sin(r); for (let y = 6; y < H - 6; y += 2) for (let q = 6; q < W - 6; q += 2) { const u = q - W / 2, w = y - H / 2, fx = c * u - z * w + W / 2 + dx, fy = z * u + c * w + H / 2 + dy, x0 = fx | 0, y0 = fy | 0; if (x0 < 1 || y0 < 1 || x0 > W - 3 || y0 > H - 3) continue; const p = y0 * W + x0, k = fx - x0, l = fy - y0, val = (b[p] * (1 - k) + b[p + 1] * k) * (1 - l) + (b[p + W] * (1 - k) + b[p + W + 1] * k) * l, gx = (b[p + 1] - b[p - 1]) / 2, gy = (b[p + W] - b[p - W]) / 2, e = a[y * W + q] - val, pe = 1 / (1 + (e / 12) ** 2), J = [gx, gy, -gx * w + gy * u]; for (let m = 0; m < 3; m++) { B[m] += pe * J[m] * e; for (let o = 0; o < 3; o++) N[m][o] += pe * J[m] * J[o]; } } const d = resolve(N, B); if (!d) break; dx += d[0]; dy += d[1]; r += d[2]; if (Math.abs(d[0]) + Math.abs(d[1]) < .01) break; } return Math.abs(dx) > W * .2 || Math.abs(dy) > H * .2 || Math.abs(r) > .2 ? [0, 0, 0] : [dx / W, dy / H, r]; };
  for await (const c of s.canvasesAtTimestamps(Array.from({ length: n }, (_, q) => (q + .5) / fps))) { if (parou()) throw new Error('parado'); const g = c && cinza(c.canvas); if (g && ant) { const [a, b, r] = mede(ant, g); X += a; Y += b; A += r; } P.set([X, Y, A], i * 3); if (g) ant = g; if (++i % 10 === 0) passo(i / n); }
  const o = new Float32Array(n * 3), R = Math.round(fps * .8), g = Array.from({ length: R + 1 }, (_, q) => Math.exp(-(q * q) / (2 * (R / 2.4) ** 2))); let z = 1; for (let q = 0; q < n; q++) for (let m = 0; m < 3; m++) { let a = 0, w = 0; for (let k = -R; k <= R; k++) { const e = lim(q + k, 0, n - 1), p = g[Math.abs(k)]; a += P[e * 3 + m] * p; w += p; } o[q * 3 + m] = lim(a / w - P[q * 3 + m], -(m < 2 ? .06 : .06), .06); }
  for (let q = 0; q < n; q++) z = Math.max(z, 1 + 2 * Math.max(Math.abs(o[q * 3]), Math.abs(o[q * 3 + 1])) + Math.abs(o[q * 3 + 2]) * Math.max(x.m.w / x.m.h, x.m.h / x.m.w)); x.m.est = { fps, d: o, z: Math.min(1.16, z) }; await guardaMedia(x.m).catch(() => {}); return x.m.est;
}
function resolve(N, B) { const m = N.map((l, i) => [...l, B[i]]); for (let i = 0; i < 3; i++) { m[i][i] += 1e-3; let p = i; for (let k = i + 1; k < 3; k++) if (Math.abs(m[k][i]) > Math.abs(m[p][i])) p = k; [m[i], m[p]] = [m[p], m[i]]; if (Math.abs(m[i][i]) < 1e-9) return null; for (let k = 0; k < 3; k++) if (k !== i) { const f = m[k][i] / m[i][i]; for (let q = i; q < 4; q++) m[k][q] -= f * m[i][q]; } } return m.map((l, i) => l[3] / l[i]); }
/** A correção no instante s do original: [x, y, rotação, zoom]. */
export function correcao(est, s) { if (!est) return null; const p = lim(s * est.fps - .5, 0, est.d.length / 3 - 1), i = p | 0, j = Math.min(i + 1, est.d.length / 3 - 1), k = p - i, v = (m) => est.d[i * 3 + m] * (1 - k) + est.d[j * 3 + m] * k; return [v(0), v(1), v(2), est.z]; }
