// A inteligência do editor de fotografias, toda dentro do aparelho: recortar, apagar, ampliar (js/ed-ia-w.js) e o rosto (MediaPipe, Apache 2.0).
const PASTA = new URL('../lib/editor/', import.meta.url).href, GUARDA = 'fortyplanner-editor-1';
export const MB = { recortar: 47, apagar: 64, ampliar: 5, ruido: 5, rosto: 18 }, MOTOR = { recortar: 29, apagar: 29, ampliar: 29, ruido: 29, rosto: 14 };
const MOTORES = { rosto: ['rosto.bin', 'pessoa.bin'] };
/** Quantos MB faltam descarregar (0 se já cá está tudo). */
export async function falta(n) { let k = await tem(n) ? 0 : MB[n]; try { const w = PASTA + (n === 'rosto' ? 'vision_wasm_module_internal.wasm' : 'ort-wasm-simd-threaded.asyncify.wasm'); if (!await caches.match(w)) k += MOTOR[n]; } catch (e) { /* sem cópia */ } return k; }
/** Já está no aparelho? A primeira vez de cada um descarrega o modelo (e, uma vez, 29 MB do motor). */
export async function tem(n) { try { const c = await caches.open(GUARDA); return (await Promise.all((MOTORES[n] || [n + '.bin']).map((f) => c.match(PASTA + f)))).every(Boolean); } catch (e) { return false; } }
export const movel = () => navigator.connection?.type === 'cellular';

let w = null, fila = Promise.resolve();
function pede(x, leva, diz) {
  const p = fila.then(() => new Promise((ok, mal) => {
    w ||= new Worker(new URL('./ed-ia-w.js', import.meta.url), { type: 'module' });
    w.onmessage = ({ data }) => { if (data.erro) mal(new Error(data.erro)); else if (data.fim) ok(data); else if (data.traz) diz?.({ traz: data.total ? data.traz / data.total : 0 }); else if (data.passo) diz?.({ passo: data.passo }); else diz?.({ abre: true }); };
    w.onerror = (e) => { w = null; mal(new Error(e.message || 'worker')); }; w.postMessage(x, leva || []);
  }));
  fila = p.catch(() => {}); return p;
}
/** Pára o que estiver a fazer (o trabalho em curso dá o erro «parado»). */
export function para() { if (!w) return; const a = w; w = null; a.terminate(); a.onmessage?.({ data: { erro: 'parado' } }); }
export const larga = () => { if (w) { w.terminate(); w = null; } fila = Promise.resolve(); caras?.close(); classes?.close(); caras = classes = null; };

const tela = (w, h, cs) => new OffscreenCanvas(w, h).getContext('2d', { willReadFrequently: true, colorSpace: cs || 'srgb' });
const estica = (o, w, h, W, H) => { const a = tela(w, h), im = a.createImageData(w, h); for (let i = 0; i < o.length; i++) { im.data[i * 4] = o[i]; im.data[i * 4 + 3] = 255; } a.putImageData(im, 0, 0); const b = tela(W, H); b.imageSmoothingQuality = 'high'; b.drawImage(a.canvas, 0, 0, W, H); const d = b.getImageData(0, 0, W, H).data, r = new Uint8Array(W * H); for (let i = 0; i < r.length; i++) r[i] = d[i * 4]; return r; };

/** O assunto da fotografia: W × H bytes. */
export async function assunto(base, W, H, diz) { const t = tela(1024, 1024); t.imageSmoothingQuality = 'high'; t.drawImage(base, 0, 0, 1024, 1024); const im = t.getImageData(0, 0, 1024, 1024); const r = await pede({ faz: 'recortar', im }, [im.data.buffer], diz); return r.nada ? null : estica(r.fim, 1024, 1024, W, H); }

/** Apaga da tela `base` o que está pintado em `m` (mw × mh bytes). Devolve o remendo {x, y, tela}, sem mexer em `base`. */
export async function apaga(base, m, mw, mh, cs, diz) {
  let x0 = mw, y0 = mh, x1 = 0, y1 = 0; for (let y = 0; y < mh; y++) for (let x = 0; x < mw; x++) if (m[y * mw + x] > 40) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } if (x1 < x0) return null;
  const W = base.width, H = base.height, e = W / mw; x0 *= e; x1 = (x1 + 1) * e; y0 *= e; y1 = (y1 + 1) * e;
  // Um quadrado com bastante vizinhança, para o modelo perceber o que lá devia estar.
  const L = Math.min(Math.max(W, H), Math.max(512, Math.max(x1 - x0, y1 - y0) * 2.2)), lw = Math.min(W, L), lh = Math.min(H, L), px = Math.round(Math.min(W - lw, Math.max(0, (x0 + x1 - lw) / 2))), py = Math.round(Math.min(H - lh, Math.max(0, (y0 + y1 - lh) / 2)));
  const k = 512 / Math.max(lw, lh), cw = Math.round(lw * k), ch = Math.round(lh * k), t = tela(512, 512, cs); t.imageSmoothingQuality = 'high'; t.drawImage(base, px, py, lw, lh, 0, 0, cw, ch);
  if (cw < 512) { t.save(); t.translate(cw * 2, 0); t.scale(-1, 1); t.drawImage(t.canvas, 0, 0, cw, ch, 0, 0, cw, ch); t.restore(); } if (ch < 512) { t.save(); t.translate(0, ch * 2); t.scale(1, -1); t.drawImage(t.canvas, 0, 0, cw, ch, 0, 0, cw, ch); t.restore(); }
  const mc = tela(mw, mh), mi = mc.createImageData(mw, mh); for (let i = 0; i < m.length; i++) mi.data[i * 4 + 3] = m[i] > 40 ? 255 : 0; mc.putImageData(mi, 0, 0);
  // alarga um pouco o que se pintou: os contornos e a sombra também saem
  const a = tela(512, 512), D = Math.max(3, k * e * 2.5); for (let q = 0; q < 16; q++) a.drawImage(mc.canvas, px / e, py / e, lw / e, lh / e, Math.cos(q * .3927) * D, Math.sin(q * .3927) * D, cw, ch); a.drawImage(mc.canvas, px / e, py / e, lw / e, lh / e, 0, 0, cw, ch);
  const ad = a.getImageData(0, 0, 512, 512).data, mm = new Uint8Array(512 * 512); for (let i = 0; i < mm.length; i++) mm[i] = ad[i * 4 + 3] > 20 ? 255 : 0;
  const im = t.getImageData(0, 0, 512, 512, { colorSpace: cs }), r = await pede({ faz: 'apagar', im, m: mm }, [im.data.buffer], diz);
  const o = tela(512, 512, cs); o.putImageData(new ImageData(r.fim, 512, 512, { colorSpace: cs }), 0, 0);
  const p = tela(Math.round(lw), Math.round(lh), cs); p.filter = `blur(${Math.max(1, 1.6 / k)}px)`; p.imageSmoothingQuality = 'high'; const mk = tela(512, 512), md = mk.createImageData(512, 512); for (let i = 0; i < mm.length; i++) md.data[i * 4 + 3] = mm[i]; mk.putImageData(md, 0, 0); p.drawImage(mk.canvas, 0, 0, cw, ch, 0, 0, p.canvas.width, p.canvas.height); p.filter = 'none'; p.globalCompositeOperation = 'source-in'; p.drawImage(o.canvas, 0, 0, cw, ch, 0, 0, p.canvas.width, p.canvas.height);
  return { x: px, y: py, tela: p.canvas };
}
export async function amplia(base, f, k, limpa, cs, diz) { const bmp = await createImageBitmap(base); return (await pede({ faz: 'ampliar', bmp, f, k, limpa, cs }, [bmp], diz)).fim; }

// ---- Rosto ----
let caras = null, classes = null;
async function buf(f, diz) { const u = PASTA + f, c = await caches.open(GUARDA).catch(() => null), g = c && await c.match(u); if (g) return new Uint8Array(await g.arrayBuffer()); const r = await fetch(u, { cache: 'no-store' }); if (!r.ok) throw new Error('rede'); const b = await r.blob(); if (c) await c.put(u, new Response(b)).catch(() => {}); diz?.({ traz: f === 'rosto.bin' ? .3 : .9 }); return new Uint8Array(await b.arrayBuffer()); }
const LABIO = [61, 146, 91, 181, 84, 17, 314, 405, 321, 375, 291, 409, 270, 269, 267, 0, 37, 39, 40, 185], BOCA = [78, 95, 88, 178, 87, 14, 317, 402, 318, 324, 308, 415, 310, 311, 312, 13, 82, 81, 80, 191];
const OLHOE = [33, 7, 163, 144, 145, 153, 154, 155, 133, 173, 157, 158, 159, 160, 161, 246], OLHOD = [362, 382, 381, 380, 374, 373, 390, 249, 263, 466, 388, 387, 386, 385, 384, 398], SOBRE = [70, 63, 105, 66, 107, 55, 65, 52, 53, 46], SOBRD = [300, 293, 334, 296, 336, 285, 295, 282, 283, 276];
// Um filtro guiado: faz a máscara seguir os contornos da fotografia (o modelo só vê 256 × 256).
function segue(m, im, W, H, r, eps) {
  const n = W * H, I = new Float32Array(n), P = new Float32Array(n), d = im.data; for (let i = 0; i < n; i++) { I[i] = (d[i * 4] * .3 + d[i * 4 + 1] * .59 + d[i * 4 + 2] * .11) / 255; P[i] = m[i] / 255; }
  const caixa = (a) => { const t = new Float32Array(n), o = new Float32Array(n); for (let y = 0; y < H; y++) { let s = 0, q = 0; const l = y * W; for (let x = -r; x < W; x++) { if (x + r < W) { s += a[l + x + r]; q++; } if (x - r - 1 >= 0) { s -= a[l + x - r - 1]; q--; } if (x >= 0) t[l + x] = s / q; } } for (let x = 0; x < W; x++) { let s = 0, q = 0; for (let y = -r; y < H; y++) { if (y + r < H) { s += t[(y + r) * W + x]; q++; } if (y - r - 1 >= 0) { s -= t[(y - r - 1) * W + x]; q--; } if (y >= 0) o[y * W + x] = s / q; } } return o; };
  const ve = (f) => { const o = new Float32Array(n); for (let i = 0; i < n; i++) o[i] = f(i); return o; }, mI = caixa(I), mP = caixa(P), IP = caixa(ve((i) => I[i] * P[i])), II = caixa(ve((i) => I[i] * I[i])), a = ve((i) => (IP[i] - mI[i] * mP[i]) / (II[i] - mI[i] * mI[i] + eps)), b = ve((i) => mP[i] - a[i] * mI[i]), A = caixa(a), B = caixa(b), o = new Uint8Array(n);
  for (let i = 0; i < n; i++) o[i] = Math.max(0, Math.min(1, (A[i] * I[i] + B[i] - .06) / .88)) * 255; return o;
}
/** Vê os rostos: devolve as máscaras (pele, cabelo, olhos, dentes, lábios) e os pontos de cada rosto. null se não houver ninguém. */
export async function rosto(im, cs, diz) {
  const W = im.width, H = im.height, V = await import('../lib/editor/vision_bundle.mjs'); const F = (await import('../lib/editor/vision_wasm_module_internal.mjs')).default, fs = { wasmBinaryPath: PASTA + 'vision_wasm_module_internal.wasm' };
  const c = tela(W, H, cs); c.putImageData(im, 0, 0); const cria = async (T, f, o) => { const b = await buf(f, diz); self.ModuleFactory = F; try { return await T.createFromOptions(fs, { baseOptions: { modelAssetBuffer: b, delegate: 'GPU' }, runningMode: 'IMAGE', ...o }); } catch (e) { self.ModuleFactory = F; return T.createFromOptions(fs, { baseOptions: { modelAssetBuffer: b, delegate: 'CPU' }, runningMode: 'IMAGE', ...o }); } };
  caras ||= await cria(V.FaceLandmarker, 'rosto.bin', { numFaces: 6, minFaceDetectionConfidence: .4 }); classes ||= await cria(V.ImageSegmenter, 'pessoa.bin', { outputConfidenceMasks: true, outputCategoryMask: false }); diz?.({ abre: true });
  // Fotografias com rostos pequenos: procura também por partes.
  let r = caras.detect(c.canvas).faceLandmarks.map((l) => l.map((p) => [p.x, p.y]));
  if (r.every((l) => Math.hypot((l[454][0] - l[234][0]) * W, (l[454][1] - l[234][1]) * H) < W * .16)) for (const [x, y] of [[0, 0], [.4, 0], [.2, 0], [0, .4], [.4, .4], [.2, .2]]) { const t = tela(900, 900, cs), L = Math.min(W, H) * .6 > 200 ? .6 : 1; t.drawImage(c.canvas, x * W, y * H, W * L, H * L, 0, 0, 900, 900); for (const l of caras.detect(t.canvas).faceLandmarks) { const q = l.map((p) => [x + p.x * L, y + p.y * L]); if (!r.some((o) => Math.hypot(o[1][0] - q[1][0], o[1][1] - q[1][1]) < .03)) r.push(q); } }
  const s = classes.segment(c.canvas), M = s.confidenceMasks, g = M.map((m) => m.getAsFloat32Array()), sw = M[0].width, sh = M[0].height, un = (l) => { const o = new Uint8Array(sw * sh); for (let i = 0; i < o.length; i++) { let v = 0; for (const k of l) v += g[k][i]; o[i] = Math.min(1, v) * 255; } return estica(o, sw, sh, W, H); };
  const pele0 = un([2, 3]), cab0 = un([1]); M.forEach((m) => m.close()); const ha = (m) => { let n = 0; for (let i = 0; i < m.length; i += 7) n += m[i] > 128; return n / (m.length / 7) > .0008; };
  if (!r.length && !ha(pele0) && !ha(cab0)) return null;
  const R = Math.max(4, Math.round(Math.max(W, H) / 110)), pele = segue(pele0, im, W, H, R, .0012), cabelo = segue(cab0, im, W, H, R, .0008);
  const forma = (pol, desf) => { const t = tela(W, H), z = Math.max(W, H); t.filter = `blur(${desf * z / 1000}px)`; t.fillStyle = '#fff'; for (const p of pol) { t.beginPath(); p.fora.forEach(([x, y], i) => t[i ? 'lineTo' : 'moveTo'](x * W, y * H)); t.closePath(); if (p.dentro) { p.dentro.forEach(([x, y], i) => t[i ? 'lineTo' : 'moveTo'](x * W, y * H)); t.closePath(); } t.fill('evenodd'); } const d = t.getImageData(0, 0, W, H).data, o = new Uint8Array(W * H); for (let i = 0; i < o.length; i++) o[i] = d[i * 4 + 3]; return o; };
  const p = (l, ix) => ix.map((i) => l[i]), olhos = forma(r.flatMap((l) => [{ fora: p(l, OLHOE) }, { fora: p(l, OLHOD) }]), 1), labios = forma(r.map((l) => ({ fora: p(l, LABIO), dentro: p(l, BOCA) })), 1.2), boca = forma(r.map((l) => ({ fora: p(l, BOCA) })), .7), sobr = forma(r.flatMap((l) => [{ fora: p(l, SOBRE) }, { fora: p(l, SOBRD) }]), 2);
  const dentes = new Uint8Array(W * H), d = im.data; for (let i = 0; i < dentes.length; i++) { if (boca[i]) { const a = d[i * 4], b = d[i * 4 + 1], e = d[i * 4 + 2], mx = Math.max(a, b, e), mn = Math.min(a, b, e), sa = mx ? (mx - mn) / mx : 0; dentes[i] = boca[i] * Math.max(0, Math.min(1, (mx - 75) / 50)) * Math.max(0, Math.min(1, (.52 - sa) / .16)); } pele[i] = Math.max(0, pele[i] - olhos[i] - labios[i] - boca[i] - sobr[i]); }
  return { pele, cabelo, olhos, labios, dentes, faces: r };
}
