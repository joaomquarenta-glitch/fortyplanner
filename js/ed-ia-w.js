// Os modelos do editor de fotografias, à parte para o ecrã não encravar. As fotografias não saem do aparelho.
//   recortar  ISNet (DIS, Apache 2.0)            quem ou o que é o assunto
//   apagar    LaMa (Apache 2.0)                  preenche o sítio de onde se tirou alguma coisa
//   ampliar   Real-ESRGAN geral v3 (BSD-3)       mais resolução; «ruido» é a versão que também limpa o grão
// Usa a placa gráfica (WebGPU) quando o navegador deixa. Senão, o processador, mais devagar.
import * as ort from '../lib/editor/ort.webgpu.min.mjs';
const PASTA = new URL('../lib/editor/', import.meta.url).href, GUARDA = 'fortyplanner-editor-1';
ort.env.wasm.numThreads = 1; ort.env.wasm.wasmPaths = PASTA; ort.env.logLevel = 'error';
let nome = '', s = null, comGpu = false, semGpu = false; // semGpu: a placa gráfica já falhou uma vez, não se volta a tentar

async function traz(f, diz) {
  const u = PASTA + f, c = await caches.open(GUARDA).catch(() => null), g = c && await c.match(u); if (g) return g.arrayBuffer();
  const r = await fetch(u, { cache: 'no-store' }); if (!r.ok) throw new Error('rede'); const total = +r.headers.get('content-length') || 0, l = [], rd = r.body.getReader(); let n = 0, t = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; l.push(value); n += value.length; if (Date.now() - t > 200) { t = Date.now(); diz(n, total); } }
  const b = new Blob(l); if (c) await c.put(u, new Response(b)).catch(() => {}); return b.arrayBuffer();
}
async function modelo(n) {
  if (nome === n) return s; if (s) { await s.release(); s = null; nome = ''; }
  const b = await traz(n + '.bin', (lido, total) => postMessage({ traz: lido, total })); postMessage({ abre: true });
  const gpu = !semGpu && !!(self.navigator.gpu && await navigator.gpu.requestAdapter().catch(() => null));
  try { s = await ort.InferenceSession.create(b.slice(0), { executionProviders: gpu ? ['webgpu', 'wasm'] : ['wasm'] }); comGpu = gpu; }
  catch (e) { if (!gpu) throw e; s = await ort.InferenceSession.create(b, { executionProviders: ['wasm'] }); comGpu = false; }
  nome = n; return s;
}
const faz = async (x, d) => { const r = await s.run({ [s.inputNames[0]]: new ort.Tensor('float32', x, d) }); return r[s.outputNames[0]].getData(); };
// Algumas placas gráficas param a meio ou devolvem contas estragadas (valores sem número ou fora da escala): nesse caso repete no processador.
const estragado = (v) => { let a = Infinity, b = -Infinity; for (let i = 0; i < v.length; i += 97) { if (!Number.isFinite(v[i])) return true; if (v[i] < a) a = v[i]; if (v[i] > b) b = v[i]; } return Math.abs(a) > 50 || Math.abs(b) > 50; };
const corre = async (x, d) => {
  if (!comGpu) return faz(x, d);
  try { const v = await faz(x, d); if (!estragado(v)) return v; } catch (e) { /* segue no processador */ }
  const n = nome; semGpu = true; nome = ''; try { await s.release(); } catch (e) { /* já não existe */ } s = null; await modelo(n); return faz(x, d);
};

const FAZ = {
  // im: ImageData de 1024 × 1024. Devolve 1024 × 1024 bytes.
  async recortar({ im }) {
    await modelo('recortar'); const n = 1024 * 1024, d = im.data, x = new Float32Array(n * 3); for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) x[c * n + i] = d[i * 4 + c] / 255 - .5;
    const v = await corre(x, [1, 3, 1024, 1024]); let a = Infinity, b = -Infinity; for (let i = 0; i < n; i++) { if (v[i] < a) a = v[i]; if (v[i] > b) b = v[i]; }
    const o = new Uint8Array(n); if (b < .3) return { o, nada: true }; for (let i = 0; i < n; i++) o[i] = (v[i] - a) / (b - a) * 255; return { o };
  },
  // im: ImageData de 512 × 512; m: 512 × 512 bytes (255 = apagar). Devolve a imagem preenchida.
  async apagar({ im, m }) {
    await modelo('apagar'); const n = 512 * 512, d = im.data, x = new Float32Array(n * 4); for (let i = 0; i < n; i++) { const f = m[i] > 20 ? 1 : 0; for (let c = 0; c < 3; c++) x[c * n + i] = d[i * 4 + c] / 255 * (1 - f); x[3 * n + i] = f; }
    const v = await corre(x, [1, 4, 512, 512]), o = new Uint8ClampedArray(n * 4); for (let i = 0; i < n; i++) { for (let c = 0; c < 3; c++) o[i * 4 + c] = v[c * n + i] * 255; o[i * 4 + 3] = 255; } return { o };
  },
  // bmp: a fotografia; f: 2 ou 4; k: força (mistura com a ampliação normal). Vai aos quadrados, com margem para não se verem as juntas.
  async ampliar({ bmp, f, k, limpa, cs }) {
    await modelo(limpa ? 'ruido' : 'ampliar'); const W = bmp.width, H = bmp.height, L = 192, M = 12, N = L - 2 * M, de = new OffscreenCanvas(L, L).getContext('2d', { willReadFrequently: true, colorSpace: cs }), px = new OffscreenCanvas(L * 4, L * 4).getContext('2d', { colorSpace: cs });
    const T = new OffscreenCanvas(W * f, H * f), t = T.getContext('2d', { colorSpace: cs }); t.imageSmoothingQuality = 'high'; t.drawImage(bmp, 0, 0, W * f, H * f); t.globalAlpha = k; const nx = Math.ceil(W / N), ny = Math.ceil(H / N); let feito = 0; const n = L * L, n4 = n * 16;
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const X = i * N - M, Y = j * N - M; de.imageSmoothingEnabled = false; de.drawImage(bmp, -X, -Y);
      // as beiras repetem o último ponto
      if (X < 0) de.drawImage(de.canvas, -X, 0, 1, L, 0, 0, -X, L); if (Y < 0) de.drawImage(de.canvas, 0, -Y, L, 1, 0, 0, L, -Y); if (X + L > W) de.drawImage(de.canvas, W - X - 1, 0, 1, L, W - X, 0, L - (W - X), L); if (Y + L > H) de.drawImage(de.canvas, 0, H - Y - 1, L, 1, 0, H - Y, L, L - (H - Y));
      const d = de.getImageData(0, 0, L, L, { colorSpace: cs }).data, x = new Float32Array(n * 3); for (let q = 0; q < n; q++) for (let c = 0; c < 3; c++) x[c * n + q] = d[q * 4 + c] / 255;
      const v = await corre(x, [1, 3, L, L]), o = new Uint8ClampedArray(n4 * 4); for (let q = 0; q < n4; q++) { for (let c = 0; c < 3; c++) o[q * 4 + c] = v[c * n4 + q] * 255; o[q * 4 + 3] = 255; }
      px.putImageData(new ImageData(o, L * 4, L * 4, { colorSpace: cs }), 0, 0); const w = Math.min(N, W - i * N), h = Math.min(N, H - j * N); t.drawImage(px.canvas, M * 4, M * 4, w * 4, h * 4, i * N * f, j * N * f, w * f, h * f); postMessage({ passo: ++feito / (nx * ny) });
    }
    bmp.close(); const r = T.transferToImageBitmap(); return { o: r, leva: [r] };
  }
};
onmessage = async ({ data }) => { try { const r = await FAZ[data.faz](data); postMessage({ fim: r.o, nada: r.nada, gpu: comGpu }, r.leva || [r.o.buffer]); } catch (e) { postMessage({ erro: String(e && e.message || e) }); } };
