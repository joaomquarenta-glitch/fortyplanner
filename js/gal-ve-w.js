// O trabalho pesado de gal-ve.js, à parte para a página não encravar.
import * as ort from '../ve/ort.wasm.min.mjs';
ort.env.wasm.numThreads = 1; ort.env.wasm.wasmPaths = new URL('../ve/', import.meta.url).href;
const L = 224, MEDIA = [.48145466, .4578275, .40821073], DESVIO = [.26862954, .26130258, .27577711];
let s = null;
// Reduz como o modelo aprendeu (bicúbico com filtro). O reduzir do navegador desfoca mais e baixa o acerto.
const cubo = (x) => { x = Math.abs(x); return x < 1 ? (1.5 * x - 2.5) * x * x + 1 : x < 2 ? ((-.5 * x + 2.5) * x - 4) * x + 2 : 0; };
function pesos(de, para, corte) {
  const k = de / para, f = Math.max(1, k), r = [];
  for (let i = 0; i < L; i++) {
    const c = (i + corte + .5) * k, a = Math.max(0, Math.floor(c - 2 * f + .5)), z = Math.min(de, Math.floor(c + 2 * f + .5)); const w = []; let t = 0;
    for (let j = a; j < z; j++) { const v = cubo((j + .5 - c) / f); w.push(v); t += v; }
    r.push([a, w.map((v) => v / t)]);
  }
  return r;
}
const byte = (v) => (v < 0 ? 0 : v > 255 ? 255 : Math.round(v));
async function ve(b) {
  const im = await createImageBitmap(b), W = im.width, H = im.height, tela = new OffscreenCanvas(W, H), cx = tela.getContext('2d', { willReadFrequently: true });
  cx.fillStyle = '#fff'; cx.fillRect(0, 0, W, H); cx.drawImage(im, 0, 0); im.close(); const d = cx.getImageData(0, 0, W, H).data;
  const k = L / Math.min(W, H), w = Math.max(L, Math.round(W * k)), h = Math.max(L, Math.round(H * k)), px = pesos(W, w, Math.floor((w - L) / 2)), py = pesos(H, h, Math.floor((h - L) / 2));
  const y0 = py[0][0], y1 = py[L - 1][0] + py[L - 1][1].length, meio = new Uint8ClampedArray((y1 - y0) * L * 3), n = L * L, x = new Float32Array(3 * n);
  for (let y = y0; y < y1; y++) for (let i = 0; i < L; i++) { const [a, ws] = px[i]; let r = 0, g = 0, z = 0, o = (y * W + a) * 4; for (const v of ws) { r += v * d[o]; g += v * d[o + 1]; z += v * d[o + 2]; o += 4; } const q = ((y - y0) * L + i) * 3; meio[q] = r; meio[q + 1] = g; meio[q + 2] = z; }
  for (let j = 0; j < L; j++) { const [a, ws] = py[j]; for (let i = 0; i < L; i++) for (let c = 0; c < 3; c++) { let t = 0, o = ((a - y0) * L + i) * 3 + c; for (const v of ws) { t += v * meio[o]; o += L * 3; } x[c * n + j * L + i] = (byte(t) / 255 - MEDIA[c]) / DESVIO[c]; } }
  const r = await s.run({ [s.inputNames[0]]: new ort.Tensor('float32', x, [1, 3, L, L]) }), v = r[s.outputNames[0]].data;
  // Cada número fica num byte, com escala fixa (400 por unidade). Os pesos em ve/categorias.json contam com esta conta.
  let t = 0; for (const a of v) t += a * a; t = Math.sqrt(t); return Int8Array.from(v, (a) => Math.max(-127, Math.min(127, Math.round(a / t * 400))));
}
onmessage = async ({ data }) => {
  try {
    if (data.modelo) { s = await ort.InferenceSession.create(data.modelo, { executionProviders: ['wasm'] }); postMessage({ pronto: true }); return; }
    const vs = []; for (const b of data.fotos) vs.push(b ? await ve(b).catch((e) => { if (e.name === 'InvalidStateError' || e.name === 'EncodingError') return null; throw e; }) : null);
    postMessage({ vs });
  } catch (e) { postMessage({ erro: String(e && e.message || e) }); }
};
