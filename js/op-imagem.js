// O melhorador de imagem: cada imagem do vídeo passa pela placa gráfica do telemóvel antes de chegar ao ecrã.
// Aumenta sem desfocar, dá nitidez onde há contorno, limpa o grão, abre as sombras e a cor. Com WebGPU e um ecrã HDR, as luzes brilham mais do que o branco normal.
// Sem WebGPU usa-se WebGL2: as mesmas contas, sem HDR.
export const IMAGENS = {
  cinema: { nome: 'Cinema', nitidez: .35, cor: .15, sombras: .12, contraste: .18, quente: .08, limpar: .15, hdr: .55 },
  vivo: { nome: 'Vivo', nitidez: .5, cor: .5, sombras: .15, contraste: .3, quente: 0, limpar: .1, hdr: .8 },
  nitido: { nome: 'Nítido', nitidez: .85, cor: .12, sombras: .08, contraste: .15, quente: 0, limpar: .3, hdr: .4 },
  antigo: { nome: 'Vídeo antigo', nitidez: .6, cor: .3, sombras: .2, contraste: .25, quente: .05, limpar: .85, hdr: .25 },
  noite: { nome: 'Noite', nitidez: .3, cor: .05, sombras: .35, contraste: 0, quente: .4, limpar: .25, hdr: 0 },
  original: { nome: 'Original', nitidez: 0, cor: 0, sombras: 0, contraste: 0, quente: 0, limpar: 0, hdr: 0 },
};
export const CONTROLOS = [['nitidez', 'Nitidez'], ['cor', 'Cor'], ['contraste', 'Contraste'], ['sombras', 'Luz nas sombras'], ['quente', 'Tom quente'], ['limpar', 'Limpar o grão'], ['hdr', 'Brilho HDR']];
export const ecraHdr = () => matchMedia('(dynamic-range: high)').matches;

// As contas, escritas uma vez para as duas linguagens: V2, V3, V4 e LET trocam-se conforme a placa.
const CONTAS = `
FN(luma, F, V3 c) { return dot(c, V3(.2126, .7152, .0722)); }
FN(cubica, V3, V2 uv) {
  LET p = uv * TAM - .5; LET f = fract(p); LET b = floor(p) + .5;
  LET w0 = f * (-.5 + f * (1. - .5 * f)); LET w1 = 1. + f * f * (-2.5 + 1.5 * f); LET w2 = f * (.5 + f * (2. - 1.5 * f)); LET w3 = f * f * (-.5 + .5 * f);
  LET w12 = w1 + w2; LET t0 = (b - 1.) / TAM; LET t3 = (b + 2.) / TAM; LET t12 = (b + w2 / w12) / TAM;
  VAR s = LE(V2(t12.x, t0.y)) * (w12.x * w0.y) + LE(V2(t0.x, t12.y)) * (w0.x * w12.y) + LE(V2(t12.x, t12.y)) * (w12.x * w12.y) + LE(V2(t3.x, t12.y)) * (w3.x * w12.y) + LE(V2(t12.x, t3.y)) * (w12.x * w3.y);
  LET t = w12.x * w0.y + w0.x * w12.y + w12.x * w12.y + w3.x * w12.y + w12.x * w3.y;
  return s / t;
}
FN(melhora, V3, V2 uv) {
  LET px = 1. / TAM; VAR c = cubica(uv);
  LET n = LE(uv + V2(0., -px.y)); LET s = LE(uv + V2(0., px.y)); LET e = LE(uv + V2(px.x, 0.)); LET o = LE(uv + V2(-px.x, 0.));
  LET mn = min(min(min(n, s), min(e, o)), c); LET mx = max(max(max(n, s), max(e, o)), c);
  c = clamp(c, mn, mx);
  LET k = 60. * (1.02 - LIMPAR); LET ln = exp(-abs(luma(n) - luma(c)) * k); LET ls = exp(-abs(luma(s) - luma(c)) * k); LET le = exp(-abs(luma(e) - luma(c)) * k); LET lo = exp(-abs(luma(o) - luma(c)) * k);
  LET liso = (c * 2. + n * ln + s * ls + e * le + o * lo) / (2. + ln + ls + le + lo);
  c = mix(c, liso, min(1., LIMPAR * 1.3));
  LET folga = sqrt(clamp(min(mn, 1. - mx) / max(mx, V3(.004)), V3(0.), V3(1.)));
  LET passa = smoothstep(.02, .07, luma(mx) - luma(mn)); LET w = -folga * NITIDEZ * mix(.35, 1., passa) * .19;
  c = clamp((c + (n + s + e + o) * w) / (1. + 4. * w), V3(0.), V3(1.));
  VAR l = luma(c); LET abre = 1. + SOMBRAS * 1.1 * pow(1. - l, 4.) * smoothstep(.0, .06, l); c = c * abre;
  LET curva = c * c * (3. - 2. * c); c = mix(c, curva, V3(CONTRASTE * .6));
  l = luma(c); LET sat = max(c.r, max(c.g, c.b)) - min(c.r, min(c.g, c.b)); LET pele = smoothstep(.0, .12, c.r - c.g) * smoothstep(.0, .08, c.g - c.b);
  c = mix(V3(l), c, V3(1. + COR * (1. - sat) * (1. - .45 * pele)));
  c = c * mix(V3(1.), V3(1.06, 1., .82), V3(QUENTE));
  return clamp(c, V3(0.), V3(1.));
}
FN(luz, V3, V3 c) {
  LET lin = pow(c, V3(2.2)); LET l = luma(lin); LET ganho = 1. + (PICO - 1.) * HDR * pow(smoothstep(.38, 1., l), 1.6);
  return pow(lin * ganho, V3(1. / 2.2));
}
FN(grao, F, V2 p) { return fract(52.9829189 * fract(dot(p, V2(.06711056, .00583715)))) - .5; }
FN(cor, V4, V2 uv, V2 px) {
  VAR c = LE(uv);
  if (uv.x >= CORTE) { c = luz(melhora(uv)) + grao(px) / 640.; }
  LET linha = 1. - smoothstep(.0, 1.5, abs(uv.x - CORTE) * ECRA); if (CORTE > .001 && CORTE < .999) { c = mix(c, V3(1.), V3(linha)); }
  return V4(c, 1.);
}`;
const LETRAS = ['NITIDEZ', 'COR', 'SOMBRAS', 'CONTRASTE', 'QUENTE', 'LIMPAR', 'HDR', 'PICO', 'CORTE', 'ECRA'];
function glsl() {
  const T = { F: 'float', V2: 'vec2', V3: 'vec3', V4: 'vec4' };
  const tipo = (e) => (/^(w[0-3]|w12|t0|t3|t12|p|f|b|px)\b/.test(e) ? 'vec2' : /^(n|s|e|o|mn|mx|liso|folga|w|curva|lin|c)\b/.test(e) ? 'vec3' : 'float');
  let s = CONTAS.replace(/FN\((\w+), (\w+), ([^)]*)\)/g, (_, n, r, a) => `${T[r]} ${n}(${a})`);
  s = s.replace(/(LET|VAR) (\w+)/g, (_, k, n) => `${tipo(n)} ${n}`).replace(/\bV([234])\b/g, 'vec$1').replace(/\bLE\(/g, 'le(');
  return `#version 300 es
precision highp float; uniform sampler2D fonte; uniform vec2 TAM; ${LETRAS.map((x) => `uniform float ${x};`).join(' ')} in vec2 uv; out vec4 sai;
vec3 le(vec2 u) { return texture(fonte, u).rgb; }
${s}
void main() { sai = cor(uv, gl_FragCoord.xy); }`;
}
function wgsl() {
  const T = { F: 'f32', V2: 'vec2f', V3: 'vec3f', V4: 'vec4f' }, nomes = { TAM: 'u.tam', NITIDEZ: 'u.nitidez', COR: 'u.cor', SOMBRAS: 'u.sombras', CONTRASTE: 'u.contraste', QUENTE: 'u.quente', LIMPAR: 'u.limpar', HDR: 'u.hdr', PICO: 'u.pico', CORTE: 'u.corte', ECRA: 'u.ecra' };
  let s = CONTAS.replace(/FN\((\w+), (\w+), ([^)]*)\) \{/g, (_, n, r, a) => { const ps = a.split(', ').map((x) => x.split(' ')); return `fn ${n}(${ps.map(([t, k]) => `${k}${k === 'c' ? '0' : ''}: ${T[t]}`).join(', ')}) -> ${T[r]} {${ps.some(([, k]) => k === 'c') ? ' let c = c0;' : ''}`; });
  s = s.replace(/\bLET\b/g, 'let').replace(/\bVAR\b/g, 'var').replace(/\bV([234])\(/g, 'vec$1f(').replace(/\bLE\(/g, 'le(').replace(/\b(TAM|NITIDEZ|COR|SOMBRAS|CONTRASTE|QUENTE|LIMPAR|HDR|PICO|CORTE|ECRA)\b/g, (x) => nomes[x]);
  return (EXT) => `struct U { tam: vec2f, nitidez: f32, cor: f32, sombras: f32, contraste: f32, quente: f32, limpar: f32, hdr: f32, pico: f32, corte: f32, ecra: f32 };
@group(0) @binding(0) var<uniform> u: U; @group(0) @binding(1) var sm: sampler; @group(0) @binding(2) var fonte: ${EXT ? 'texture_external' : 'texture_2d<f32>'};
fn le(p: vec2f) -> vec3f { return ${EXT ? 'textureSampleBaseClampToEdge(fonte, sm, p)' : 'textureSampleLevel(fonte, sm, p, 0.)'}.rgb; }
${s}
struct S { @builtin(position) p: vec4f, @location(0) uv: vec2f };
@vertex fn vs(@builtin(vertex_index) i: u32) -> S { var s: S; let q = vec2f(f32((i << 1u) & 2u), f32(i & 2u)); s.p = vec4f(q * 2. - 1., 0., 1.); s.uv = vec2f(q.x, 1. - q.y); return s; }
@fragment fn fs(s: S) -> @location(0) vec4f { return cor(s.uv, s.p.xy); }`;
}
const valores = (a, w, h, L, corte, pico) => [w, h, a.nitidez, a.cor, a.sombras, a.contraste, a.quente, a.limpar, a.hdr, pico, corte, L];

async function comWebGPU(cv, hdr) {
  const ad = await navigator.gpu?.requestAdapter({ powerPreference: 'high-performance' }); if (!ad) return null;
  const dev = await ad.requestDevice(), ctx = cv.getContext('webgpu'); if (!ctx) { dev.destroy(); return null; }
  const formato = hdr ? 'rgba16float' : navigator.gpu.getPreferredCanvasFormat();
  ctx.configure({ device: dev, format: formato, alphaMode: 'opaque', ...(hdr ? { toneMapping: { mode: 'extended' } } : {}) });
  const temHdr = hdr && (ctx.getConfiguration?.()?.toneMapping?.mode === 'extended');
  const buf = dev.createBuffer({ size: 48, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST }), sm = dev.createSampler({ magFilter: 'linear', minFilter: 'linear' }), codigo = wgsl(), pipes = {};
  const pipe = async (ext) => { const m = dev.createShaderModule({ code: codigo(ext) }); return dev.createRenderPipelineAsync({ layout: 'auto', vertex: { module: m, entryPoint: 'vs' }, fragment: { module: m, entryPoint: 'fs', targets: [{ format: formato }] }, primitive: { topology: 'triangle-list' } }); };
  pipes.ext = await pipe(true); pipes.tex = await pipe(false);
  let tex = null, semCurto = 0, falhas = 0, vivo = true, perdido = () => {}; dev.lost.then(() => { if (vivo) perdido(); });
  return {
    tipo: temHdr ? 'hdr' : 'gpu', aoPerder(f) { perdido = f; },
    desenha(fonte, w, h, a, corte) {
      if (!vivo || !w || !h) return; dev.queue.writeBuffer(buf, 0, new Float32Array(valores(a, w, h, cv.width, corte, temHdr ? 4 : 1)));
      let vista, p = pipes.ext;
      // O caminho curto lê o vídeo diretamente da memória do descodificador. Alguns vídeos não o permitem, e aí copia-se a imagem.
      // Logo a seguir a um salto pode não haver imagem nenhuma: essa passa-se à frente, e só ao fim de muitas seguidas se desiste.
      try {
        if (fonte instanceof HTMLVideoElement && semCurto < 5) try { vista = dev.importExternalTexture({ source: fonte }); semCurto = 0; } catch { semCurto++; }
        if (!vista) { if (!tex || tex.width !== w || tex.height !== h) { tex?.destroy(); tex = dev.createTexture({ size: [w, h], format: 'rgba8unorm', usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST | GPUTextureUsage.RENDER_ATTACHMENT }); } dev.queue.copyExternalImageToTexture({ source: fonte }, { texture: tex }, [w, h]); p = pipes.tex; vista = tex.createView(); }
        falhas = 0;
      } catch (e) { if (++falhas > 40) throw e; return; }
      const g = dev.createBindGroup({ layout: p.getBindGroupLayout(0), entries: [{ binding: 0, resource: { buffer: buf } }, { binding: 1, resource: sm }, { binding: 2, resource: vista }] });
      const c = dev.createCommandEncoder(), r = c.beginRenderPass({ colorAttachments: [{ view: ctx.getCurrentTexture().createView(), loadOp: 'clear', storeOp: 'store', clearValue: [0, 0, 0, 1] }] }); r.setPipeline(p); r.setBindGroup(0, g); r.draw(3); r.end(); dev.queue.submit([c.finish()]);
    },
    destroi() { vivo = false; tex?.destroy(); dev.destroy(); },
  };
}
function comWebGL(cv) {
  const gl = cv.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: true }); if (!gl) return null;
  const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(x)); return x; };
  const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, '#version 300 es\nout vec2 uv; void main() { vec2 q = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); uv = vec2(q.x, 1. - q.y); gl_Position = vec4(q * 2. - 1., 0., 1.); }')); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, glsl())); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  gl.useProgram(p); const onde = {}; ['TAM', ...LETRAS].forEach((n) => { onde[n] = gl.getUniformLocation(p, n); });
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
  let perdido = () => {}, vivo = true; cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); if (vivo) perdido(); });
  return {
    tipo: 'gl', aoPerder(f) { perdido = f; },
    desenha(fonte, w, h, a, corte) { if (!vivo || !w || !h) return; gl.viewport(0, 0, cv.width, cv.height); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, fonte); const v = valores(a, w, h, cv.width, corte, 1); gl.uniform2f(onde.TAM, w, h); LETRAS.forEach((n, i) => gl.uniform1f(onde[n], v[i + 2])); gl.drawArrays(gl.TRIANGLES, 0, 3); },
    destroi() { vivo = false; gl.getExtension('WEBGL_lose_context')?.loseContext(); },
  };
}
// Devolve o motor, ou null se o aparelho não tiver nenhum. Uma tela só aceita um tipo de contexto: se a WebGPU falhar a meio, a tela troca-se por uma nova.
export async function criaMotor(cv, { hdr = ecraHdr(), so = '' } = {}) {
  if (so !== 'gl') { try { const m = await comWebGPU(cv, hdr); if (m) return { ...m, tela: cv }; } catch (e) { const n = cv.cloneNode(); cv.replaceWith(n); cv = n; } }
  try { const m = comWebGL(cv); return m && { ...m, tela: cv }; } catch (e) { return null; }
}
const LS = 'fp-op-imagem';
export const lerImagem = () => { try { const v = JSON.parse(localStorage.getItem(LS) || 'null'); if (v && CONTROLOS.every(([k]) => typeof v.a?.[k] === 'number')) return v; } catch { /* volta ao princípio */ } return { id: 'cinema', a: { ...IMAGENS.cinema } }; };
export const guardaImagem = (v) => { try { localStorage.setItem(LS, JSON.stringify(v)); } catch { /* sem espaço */ } };
