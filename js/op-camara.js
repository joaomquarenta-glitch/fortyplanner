// Câmara com as ajudas que os profissionais usam (grelha, nível, zebras, contornos do que está focado, cores de exposição, histograma e margens) e a luz do sol.
// O que se vê passa pela placa gráfica; o que se grava é a imagem da câmara tal como chega, sem as ajudas por cima.
import { icon } from './icones.js';
import { vibra } from './toque.js';
import { abreJanela } from './op-janela.js';
import { sol, horas } from './op-sol.js';

const p2 = (n) => String(n).padStart(2, '0'), hm = (d) => (d ? p2(d.getHours()) + ':' + p2(d.getMinutes()) : '');
const LS = 'fp-op-cam'; const lerC = () => { try { return { grelha: true, nivel: true, zebra: false, foco: false, falsa: false, hist: true, margem: '', ...JSON.parse(localStorage.getItem(LS) || '{}') }; } catch { return { grelha: true, nivel: true, hist: true, margem: '' }; } };
const AJUDAS = [['grelha', 'Grelha', 'Divide em terços'], ['nivel', 'Nível', 'Fica verde quando está direito'], ['foco', 'Foco', 'Pinta os contornos nítidos'], ['zebra', 'Zebras', 'Riscas onde a luz queima'], ['falsa', 'Exposição', 'Cada cor é uma quantidade de luz'], ['hist', 'Histograma', 'Do escuro ao claro']];
const MARGENS = [['', 'Livre'], ['2.39', 'Cinema 2,39'], ['1.778', '16:9'], ['0.8', '4:5'], ['0.5625', '9:16']];

// ---------- a imagem com as ajudas ----------
const FS = `#version 300 es
precision highp float; uniform sampler2D f; uniform vec2 px, mx; uniform vec4 op; uniform float t; in vec2 uv; out vec4 sai;
float L(vec2 u) { return dot(texture(f, u).rgb, vec3(.2126, .7152, .0722)); }
void main() {
  vec3 c = texture(f, uv).rgb; float l = dot(c, vec3(.2126, .7152, .0722));
  if (op.z > .5) { vec3 g = vec3(l);
    c = l < .02 ? vec3(.45, .1, .75) : l < .09 ? vec3(.1, .3, .95) : l < .16 ? vec3(.1, .65, .8) : l < .38 ? g : l < .46 ? vec3(.2, .8, .3) : l < .52 ? g : l < .6 ? vec3(1., .55, .7) : l < .78 ? g : l < .92 ? vec3(1., .9, .2) : l < .98 ? vec3(1., .5, .1) : vec3(1., .12, .1); }
  if (op.x > .5) { vec2 d = px; float gx = L(uv + vec2(d.x, 0.)) - L(uv - vec2(d.x, 0.)), gy = L(uv + vec2(0., d.y)) - L(uv - vec2(0., d.y)), g2 = abs(L(uv + 2.5 * vec2(d.x, 0.)) - L(uv - 2.5 * vec2(d.x, 0.))) + abs(L(uv + 2.5 * vec2(0., d.y)) - L(uv - 2.5 * vec2(0., d.y)));
    float fino = abs(gx) + abs(gy); c = mix(c, vec3(1., .16, .3), smoothstep(.09, .16, fino) * smoothstep(.45, .7, fino / (g2 + .03))); }
  if (op.y > .5 && l > .95) c = mix(c, vec3(.0), step(.5, fract((gl_FragCoord.x + gl_FragCoord.y) / (12. * mx.x) + t)) * .85);
  sai = vec4(c, 1.);
}`;
export function lupa(cv) {
  const gl = cv.getContext('webgl2', { alpha: false, antialias: false }); if (!gl) return null; const sh = (k, s) => { const x = gl.createShader(k); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); return x; };
  const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, '#version 300 es\nout vec2 uv; void main() { vec2 q = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); uv = vec2(q.x, 1. - q.y); gl_Position = vec4(q * 2. - 1., 0., 1.); }')); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(p); gl.useProgram(p);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR); const u = (n) => gl.getUniformLocation(p, n), U = { px: u('px'), mx: u('mx'), op: u('op'), t: u('t') };
  return { desenha(v, w, h, o, t) { gl.viewport(0, 0, cv.width, cv.height); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, v); gl.uniform2f(U.px, 1 / w, 1 / h); gl.uniform2f(U.mx, Math.max(1, cv.width / 1200), 0); gl.uniform4f(U.op, o.foco ? 1 : 0, o.zebra ? 1 : 0, o.falsa ? 1 : 0, 0); gl.uniform1f(U.t, t); gl.drawArrays(gl.TRIANGLES, 0, 3); }, destroi() { gl.getExtension('WEBGL_lose_context')?.loseContext(); } };
}

// ---------- a câmara aberta ----------
export async function abreCamara({ toast, aoSair, modo = 'video' }) {
  if (!navigator.mediaDevices?.getUserMedia) { toast('Este aparelho não deixa abrir a câmara aqui.'); return null; }
  let o = lerC(), st = null, tr = null, lados = 'environment', id = '', fora = false, gl = null, grava = null, ini = 0, painel = '', raf = 0, rolo = 0, temRolo = false, lentes = [], mudo = false, ultHist = 0;
  const ov = document.createElement('div'); ov.className = 'op-cam'; ov.setAttribute('aria-label', 'Câmara');
  ov.innerHTML = `<div class="op-visor"><video playsinline muted autoplay></video><canvas class="op-gl"></canvas><div class="op-marg" hidden></div><div class="op-gr" hidden></div><div class="op-niv" hidden><i></i></div></div>
    <canvas class="op-hist" hidden aria-hidden="true"></canvas><header class="op-cima"><button class="op-b" data-k="sai" aria-label="Fechar">${icon('fechar')}</button><div><b class="op-rel" role="status"></b><small></small></div></header><p class="op-diz" role="status" hidden></p>
    <section class="op-painel" hidden></section><footer class="op-cbots"><div class="op-lin"><button class="op-b op-t" data-k="ajudas" aria-expanded="false">Ajudas</button><button class="op-b op-t" data-k="acertos" aria-expanded="false">Acertos</button><button class="op-b op-t" data-k="vira">Virar</button></div>
    <div class="op-disp"><button class="op-b op-t" data-k="modo"></button><button class="op-disparo" data-k="dispara" aria-label=""><i></i></button><button class="op-b op-t" data-k="som" aria-pressed="false">Com som</button></div></footer>`;
  const $ = (s) => ov.querySelector(s), v = $('video'), cv = $('.op-gl'), pn = $('.op-painel');
  const diz = (t) => { const e = $('.op-diz'); e.textContent = t; e.hidden = !t; clearTimeout(diz.t); if (t) diz.t = setTimeout(() => { e.hidden = true; }, 4200); };
  const precisa = () => o.foco || o.zebra || o.falsa;
  function mede() {
    const w = v.videoWidth, h = v.videoHeight; if (!w) return; const V = $('.op-visor'), W = V.clientWidth, H = V.clientHeight, e = Math.min(W / w, H / h), l = Math.round(w * e), a = Math.round(h * e), k = Math.min(devicePixelRatio || 1, w / l, 1920 / Math.max(l, a));
    for (const x of [v, cv, $('.op-gr'), $('.op-marg')]) { x.style.width = l + 'px'; x.style.height = a + 'px'; } cv.width = Math.round(l * k); cv.height = Math.round(a * k);
    const m = $('.op-marg'), r = Number(o.margem); m.hidden = !r; if (r) { const q = Math.min(1, r / (l / a)), z = Math.min(1, (l / a) / r); m.style.setProperty('--mx', (1 - q) / 2 * 100 + '%'); m.style.setProperty('--my', (1 - z) / 2 * 100 + '%'); }
  }
  function aplica() { try { localStorage.setItem(LS, JSON.stringify(o)); } catch { /* sem espaço */ } $('.op-gr').hidden = !o.grelha; $('.op-niv').hidden = !o.nivel || !temRolo; $('.op-hist').hidden = !o.hist; if (precisa() && !gl) try { gl = lupa(cv); } catch { gl = null; } cv.hidden = !precisa() || !gl; mede(); }
  function passo(t) {
    if (fora) return; raf = requestAnimationFrame(passo); if (document.hidden || v.readyState < 2) return;
    if (precisa() && gl) gl.desenha(v, v.videoWidth, v.videoHeight, o, calmoT(t));
    if (o.hist && t - ultHist > 140) { ultHist = t; histograma(); }
    if (grava) { const s = Math.floor((performance.now() - ini) / 1000), x = p2(Math.floor(s / 60)) + ':' + p2(s % 60); if ($('.op-rel').textContent !== x) $('.op-rel').textContent = x; }
  }
  const calmoT = (t) => (matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : t / 1600);
  const mini = document.createElement('canvas'); mini.width = 128; mini.height = 72; const mx = mini.getContext('2d', { willReadFrequently: true });
  function histograma() { mx.drawImage(v, 0, 0, 128, 72); const d = mx.getImageData(0, 0, 128, 72).data, h = [new Float32Array(64), new Float32Array(64), new Float32Array(64)]; for (let i = 0; i < d.length; i += 4) for (let c = 0; c < 3; c++) h[c][d[i + c] >> 2]++; const c = $('.op-hist'); if (c.width !== 256) { c.width = 256; c.height = 112; } const x = c.getContext('2d'), mxm = Math.max(60, ...h[0].slice(1, 63), ...h[1].slice(1, 63), ...h[2].slice(1, 63)); x.clearRect(0, 0, 256, 112); x.globalCompositeOperation = 'lighter'; ['#ff3b46', '#2fd35a', '#3f7dff'].forEach((cor, k) => { x.fillStyle = cor; x.beginPath(); x.moveTo(0, 112); h[k].forEach((n, i) => x.lineTo(i * 4 + 2, 112 - Math.min(1, n / mxm) * 108)); x.lineTo(256, 112); x.fill(); }); x.globalCompositeOperation = 'source-over'; }

  async function liga() {
    const pede = { video: { ...(id ? { deviceId: { exact: id } } : { facingMode: { ideal: lados } }), width: { ideal: 3840 }, height: { ideal: 2160 }, frameRate: { ideal: 60 } }, audio: modo === 'video' && !mudo ? { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: { ideal: 2 }, sampleRate: { ideal: 48000 } } : false };
    st?.getTracks().forEach((t) => t.stop()); st = null; let s; try { s = await navigator.mediaDevices.getUserMedia(pede); } catch (e) { if (pede.audio && e.name === 'NotAllowedError') { mudo = true; return liga(); } throw e; }
    if (fora) { s.getTracks().forEach((t) => t.stop()); return; } st = s; tr = s.getVideoTracks()[0]; v.srcObject = s; ov.classList.toggle('frente', tr.getSettings().facingMode === 'user'); await v.play().catch(() => {});
    lentes = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'videoinput'); mede(); escreve(); if (painel) pinta(); tr.addEventListener('ended', () => { if (!fora && st === s) diz('A câmara foi desligada por outra app.'); });
  }
  function escreve() { const c = tr?.getSettings() || {}; if (!grava) $('.op-rel').textContent = modo === 'video' ? 'Vídeo' : 'Fotografia'; $('.op-cima small').textContent = c.width ? `${Math.max(c.width, c.height)} × ${Math.min(c.width, c.height)}${c.frameRate ? `, ${Math.round(c.frameRate)} por segundo` : ''}` : ''; $('[data-k=modo]').textContent = modo === 'video' ? 'Foto' : 'Vídeo'; $('[data-k=dispara]').setAttribute('aria-label', grava ? 'Parar' : modo === 'video' ? 'Gravar' : 'Tirar fotografia'); ov.classList.toggle('foto', modo === 'foto'); ov.classList.toggle('grava', !!grava); const b = $('[data-k=som]'); b.hidden = modo === 'foto'; b.textContent = mudo ? 'Sem som' : 'Com som'; b.setAttribute('aria-pressed', !mudo); for (const k of ['modo', 'vira', 'som']) $(`[data-k=${k}]`).disabled = !!grava; }

  // ---------- acertos que a câmara deixa fazer ----------
  const COMP = [['zoom', 'Zoom', ''], ['exposureCompensation', 'Luz', ''], ['exposureTime', 'Tempo do obturador', 'exposureMode'], ['iso', 'ISO', 'exposureMode'], ['focusDistance', 'Foco à mão', 'focusMode'], ['colorTemperature', 'Cor da luz (K)', 'whiteBalanceMode']];
  function pinta() {
    ov.querySelectorAll('[aria-expanded]').forEach((b) => b.setAttribute('aria-expanded', String(b.dataset.k === painel))); pn.hidden = !painel; if (!painel) return;
    if (painel === 'ajudas') { pn.innerHTML = `<h2>Ajudas</h2><div class="op-aj">${AJUDAS.map(([k, n, d]) => `<button data-aj="${k}" aria-pressed="${!!o[k]}"><b>${n}</b><small>${d}</small></button>`).join('')}</div>${o.falsa ? '<p>Verde é o cinzento médio e rosa é pele clara. Amarelo e vermelho estão a queimar, azul e roxo estão a perder-se no escuro.</p>' : ''}<h3>Margens</h3><div class="op-fichas">${MARGENS.map(([k, n]) => `<button class="chip${o.margem === k ? ' on' : ''}" aria-pressed="${o.margem === k}" data-mg="${k}">${n}</button>`).join('')}</div>`; return; }
    const c = tr?.getCapabilities?.() || {}, s = tr?.getSettings() || {}, l = COMP.filter(([k, , m]) => typeof c[k]?.min === 'number' && c[k].max > c[k].min && (!m || c[m]?.includes('manual'))), autos = l.some(([, , m]) => m);
    pn.innerHTML = `<h2>Acertos</h2>${l.map(([k, n]) => { const x = s[k] ?? c[k].min; return `<label class="op-reg"><span>${n}</span><input type="range" min="${c[k].min}" max="${c[k].max}" step="${c[k].step || 'any'}" value="${x}" data-c="${k}" style="--v:${(x - c[k].min) / (c[k].max - c[k].min)}"></label>`; }).join('')}${c.torch ? `<div class="op-aj"><button data-luz aria-pressed="${!!s.torch}"><b>Lanterna</b><small>Luz contínua</small></button></div>` : ''}${autos ? '<button class="chip" data-auto>Voltar ao automático</button>' : ''}${!l.length && !c.torch ? '<p>Esta câmara não deixa mexer em nada a partir de uma página.</p>' : ''}${lentes.length > 1 ? `<h3>Câmaras</h3><div class="op-fichas">${lentes.map((d, i) => `<button class="chip${s.deviceId === d.deviceId ? ' on' : ''}" aria-pressed="${s.deviceId === d.deviceId}" data-lt="${d.deviceId}">${/front|user|frontal/i.test(d.label) ? 'Frente' : 'Trás'} ${i + 1}</button>`).join('')}</div>` : ''}`;
  }
  const acerta = (x) => tr?.applyConstraints({ advanced: [x] }).catch(() => diz('A câmara não aceitou esse valor.'));
  function guarda(b, n) { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = n; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); }
  const nome = (ext) => { const d = new Date(); return `OPPO ${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())} ${p2(d.getHours())}.${p2(d.getMinutes())}.${p2(d.getSeconds())}.${ext}`; };
  async function foto() { let b = null; try { if (window.ImageCapture) b = await new ImageCapture(tr).takePhoto(); } catch { /* tira-se do vídeo */ } if (!b) { const c = document.createElement('canvas'); c.width = v.videoWidth; c.height = v.videoHeight; c.getContext('2d').drawImage(v, 0, 0); b = await new Promise((ok) => c.toBlob(ok, 'image/jpeg', .97)); } if (!b || fora) return; vibra('feito'); ov.classList.add('pisca'); setTimeout(() => ov.classList.remove('pisca'), 160); guarda(b, nome('jpg')); diz('Fotografia guardada nas Transferências.'); }
  function filma() {
    if (grava) { grava.stop(); return; } if (!window.MediaRecorder) { diz('Este aparelho não deixa gravar aqui.'); return; }
    const mt = ['video/mp4;codecs=hvc1.1.6.L153.B0,mp4a.40.2', 'video/mp4;codecs=avc1.640033,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm'].find((x) => MediaRecorder.isTypeSupported(x)), c = tr.getSettings(), l = []; let r;
    try { r = new MediaRecorder(st, { mimeType: mt, videoBitsPerSecond: Math.min(100e6, Math.max(12e6, (c.width || 1920) * (c.height || 1080) * (c.frameRate || 30) * .16)), audioBitsPerSecond: 256000 }); } catch { diz('Não consegui começar a gravar.'); return; }
    r.ondataavailable = (e) => { if (e.data.size) l.push(e.data); }; r.onstop = () => { grava = null; if (l.length) guarda(new Blob(l, { type: (mt || 'video/webm').split(';')[0] }), nome(/mp4/.test(mt) ? 'mp4' : 'webm')); if (!fora) { escreve(); diz(l.length ? 'Vídeo guardado nas Transferências.' : 'Não gravou nada.'); } vibra('feito'); };
    r.onerror = () => diz('A gravação parou com um erro.'); r.start(1000); grava = r; ini = performance.now(); escreve(); vibra('toque');
  }
  // O nível lê a gravidade: funciona com o telemóvel ao alto e deitado.
  const onMov = (e) => { const g = e.accelerationIncludingGravity; if (g?.x == null) return; if (!temRolo) { temRolo = true; $('.op-niv').hidden = !o.nivel; } let a = Math.atan2(g.x, g.y) * 180 / Math.PI + (screen.orientation?.angle || 0); a = ((a + 180) % 360 + 360) % 360 - 180; rolo += (a - rolo) * .25; const n = $('.op-niv'); n.style.setProperty('--r', rolo.toFixed(2) + 'deg'); n.classList.toggle('ok', Math.abs(rolo) < .8); };
  const K = { sai: () => jan.sai(), ajudas: () => { painel = painel === 'ajudas' ? '' : 'ajudas'; pinta(); }, acertos: () => { painel = painel === 'acertos' ? '' : 'acertos'; pinta(); }, vira: async () => { lados = tr?.getSettings().facingMode === 'user' ? 'environment' : 'user'; id = ''; await religa(); }, modo: async () => { modo = modo === 'video' ? 'foto' : 'video'; escreve(); await religa(); }, som: async () => { mudo = !mudo; await religa(); }, dispara: () => (modo === 'foto' ? foto() : filma()) };
  const religa = async () => { try { await liga(); } catch { diz('Não consegui abrir essa câmara.'); id = ''; lados = 'environment'; try { await liga(); } catch { jan.sai(); } } };
  ov.addEventListener('click', (e) => {
    const t = (s) => e.target.closest(s), k = t('[data-k]'); if (k) { vibra('leve'); K[k.dataset.k](); return; }
    const a = t('[data-aj]'); if (a) { o[a.dataset.aj] = !o[a.dataset.aj]; if (a.dataset.aj === 'nivel' && o.nivel && !temRolo) diz('Este aparelho não diz a inclinação.'); vibra('leve'); aplica(); pinta(); return; }
    const m = t('[data-mg]'); if (m) { o.margem = m.dataset.mg; aplica(); pinta(); return; } if (t('[data-luz]')) { acerta({ torch: !tr.getSettings().torch }).then(pinta); return; }
    if (t('[data-auto]')) { const c = tr.getCapabilities(), x = {}; for (const q of ['exposureMode', 'focusMode', 'whiteBalanceMode']) if (c[q]?.includes('continuous')) x[q] = 'continuous'; acerta(x)?.then(pinta); return; }
    const l = t('[data-lt]'); if (l) { if (grava) { diz('Para primeiro a gravação.'); return; } id = l.dataset.lt; religa(); return; } if (painel && !t('.op-painel')) { painel = ''; pinta(); }
  });
  pn.addEventListener('input', (e) => { const k = e.target.dataset.c; if (!k) return; e.target.style.setProperty('--v', (e.target.value - e.target.min) / (e.target.max - e.target.min)); const m = COMP.find((x) => x[0] === k)[2]; acerta({ ...(m ? { [m]: 'manual' } : {}), [k]: Number(e.target.value) }); });
  const onTam = () => requestAnimationFrame(mede), onVe = () => { if (document.hidden) { if (grava) grava.stop(); } else if (!fora && tr?.readyState === 'ended') religa(); }; v.addEventListener('resize', mede);
  const jan = abreJanela(ov, { aoTecla: (e) => { if (e.key === 'Escape' && painel) { painel = ''; pinta(); return true; } return false; }, aoSair: () => { fora = true; cancelAnimationFrame(raf); clearTimeout(diz.t); if (grava) grava.stop(); st?.getTracks().forEach((t) => t.stop()); gl?.destroi(); removeEventListener('resize', onTam); removeEventListener('devicemotion', onMov); document.removeEventListener('visibilitychange', onVe); aoSair?.(); }, aoSumir: () => { v.srcObject = null; } });
  addEventListener('resize', onTam); addEventListener('devicemotion', onMov); document.addEventListener('visibilitychange', onVe); escreve(); aplica(); raf = requestAnimationFrame(passo);
  try { await liga(); } catch (e) { jan.sai(); toast(e.name === 'NotAllowedError' ? 'A câmara está bloqueada para esta app. Autoriza-a nas permissões do site, no Chrome.' : e.name === 'NotFoundError' ? 'Não encontrei nenhuma câmara neste aparelho.' : 'Não consegui abrir a câmara. Pode estar a ser usada por outra app.'); return null; }
  ov.op = { estado: () => ({ o, modo, grava: !!grava, mudo, gl: !!gl, lentes: lentes.length }) }; return ov.op;
}

// ---------- a página ----------
const RUMO = ['norte', 'nordeste', 'este', 'sudeste', 'sul', 'sudoeste', 'oeste', 'noroeste'], rumo = (a) => RUMO[Math.round(a / 45) % 8];
export function paginaCamara(el, { toast, ocupa }) {
  let vivo = true, onde = [38.72, -9.14], sitio = 'Lisboa', dia = 0, bussola = null, relogio = 0;
  el.innerHTML = `<section class="card op-abre op-abre-c"><div class="op-abre-t"><h2>Filma com as ajudas de um operador de câmara.</h2><p>Grelha, nível, zebras, contornos do foco, cores de exposição, histograma e margens para cinema ou Instagram. O que gravas sai limpo, sem as ajudas.</p><div class="gd-lin"><button class="btn" data-m="video">Abrir para filmar</button><button class="btn ghost" data-m="foto">Abrir para fotografar</button><button class="btn ghost" data-m="edita">Editar uma fotografia</button></div></div></section>
    <section class="card op-sol"><div class="op-sol-c"><header><div><h2 class="card-title">A luz de hoje</h2><p class="op-p" data-l="sitio"></p></div><div class="op-fichas"><button class="chip on" data-dia="0" aria-pressed="true">Hoje</button><button class="chip" data-dia="1" aria-pressed="false">Amanhã</button><button class="chip" data-m="onde">Onde estou</button></div></header><div class="op-arco"></div><p class="op-agora-s" role="status"></p></div><dl class="op-hs"></dl></section>
    <section class="card sd-panel"><h2 class="card-title">Quando usar a câmara da OPPO</h2><p class="op-p">Uma página só recebe da câmara uma imagem simples. Os 200 megapíxeis, o 8K, o 4K a 120, o Dolby Vision e o Log só existem na app Câmara do telemóvel: usa-a quando a qualidade é o mais importante. Esta serve para acertar a luz, o foco e o enquadramento antes.</p>
      <dl class="op-f op-f3"><div><dt>Cinema</dt><dd>4K a 25 imagens, Dolby Vision ligado, obturador a 1/50</dd></div><div><dt>Instagram</dt><dd>Open Gate a 30, e corta depois para 4:5 e 9:16</dd></div><div><dt>Movimento rápido</dt><dd>4K a 120, na rua e com sol</dd></div><div><dt>Noite</dt><dd>só a lente de 24 mm, a 25 ou 30, encostado a alguma coisa</dd></div></dl></section>`;
  const $ = (s) => el.querySelector(s);
  function pinta() {
    const ag = new Date(), d = new Date(ag.getFullYear(), ag.getMonth(), ag.getDate() + dia, 12), h = horas(d, ...onde), W = 720, H = 210, X = (m) => m / 1440 * W, ini = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(), topo = Math.max(35, h.alto + 6), Y = (a) => 150 - a / topo * 130, min = (x) => (x - ini) / 6e4;
    $('[data-l=sitio]').textContent = `${sitio}, ${d.toLocaleDateString('pt-PT', { day: 'numeric', month: 'long' })}`;
    let c = ''; for (let m = 0; m <= 1440; m += 10) c += `${m ? 'L' : 'M'}${X(m).toFixed(1)} ${Y(sol(new Date(ini + m * 6e4), ...onde).alt).toFixed(1)}`;
    const faixa = ([a, z], k) => (a && z ? `<rect class="${k}" x="${X(min(a)).toFixed(1)}" y="0" width="${Math.max(3, X(min(z)) - X(min(a))).toFixed(1)}" height="150"/>` : ''), s = sol(ag, ...onde), px = X(min(ag));
    $('.op-arco').innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Caminho do sol ao longo do dia"><defs><clipPath id="op-ceu"><rect width="${W}" height="150"/></clipPath></defs>${h.azul.map((x) => faixa(x, 'az')).join('')}${h.ouro.map((x) => faixa(x, 'ou')).join('')}<path class="t" d="M0 150H${W}"/><path class="n" d="${c}"/><path class="d" d="${c}" clip-path="url(#op-ceu)"/>${dia ? '' : `<circle class="${s.alt > 0 ? 's' : 's n'}" cx="${px.toFixed(1)}" cy="${Math.min(H - 42, Y(s.alt)).toFixed(1)}" r="11"/>`}${[0, 6, 12, 18, 24].map((q) => `<text x="${Math.min(W - 14, Math.max(14, X(q * 60)))}" y="${H - 6}" text-anchor="${q === 0 ? 'start' : q === 24 ? 'end' : 'middle'}">${q}h</text>`).join('')}</svg>`;
    const L = (n, a, z) => (a && z ? `<div><dt>${n}</dt><dd>${hm(a)} às ${hm(z)}</dd></div>` : ''), U = (n, x) => (x ? `<div><dt>${n}</dt><dd>${hm(x)}</dd></div>` : '');
    $('.op-hs').innerHTML = U('Nasce', h.nasce) + L('Dourada da manhã', ...h.ouro[0]) + U('Mais alto', h.meio) + L('Dourada da tarde', ...h.ouro[1]) + U('Põe-se', h.poe) + L('Azul da tarde', ...h.azul[1]);
    let t = ''; if (!dia) { const dentro = (l) => l.find(([a, z]) => a && z && ag >= a && ag <= z), prox = [...h.ouro.map((x) => ['dourada', ...x]), ...h.azul.map((x) => ['azul', ...x])].filter((x) => x[1] > ag).sort((a, b) => a[1] - b[1])[0]; t = dentro(h.ouro) ? `Estás na hora dourada, até às ${hm(dentro(h.ouro)[1])}.` : dentro(h.azul) ? `Estás na hora azul, até às ${hm(dentro(h.azul)[1])}.` : prox ? `A próxima hora ${prox[0]} começa às ${hm(prox[1])}.` : 'Por hoje a luz boa já passou.'; if (s.alt > 0) { t += ` O sol está a ${rumo(s.az)}, a ${Math.round(s.alt)} graus de altura.`; if (bussola != null) { const x = Math.round(((s.az - bussola) % 360 + 540) % 360 - 180); t += Math.abs(x) < 8 ? ' Está mesmo à tua frente.' : ` Roda ${Math.abs(x)} graus para a ${x > 0 ? 'direita' : 'esquerda'} para o teres à frente.`; } } }
    $('.op-agora-s').textContent = t;
  }
  // A bússola só se usa depois de ele pedir o sítio: até lá não vale a pena gastar bateria.
  let ultB = 0; const onBus = (e) => { if (e.alpha == null) return; const a = (360 - e.alpha + (screen.orientation?.angle || 0)) % 360; const t = performance.now(); if (t - ultB < 400) return; ultB = t; bussola = a; if (!dia) pinta(); };
  const abre = async (m) => { ocupa(true); const c = await abreCamara({ toast, modo: m, aoSair: () => ocupa(false) }); if (!c) ocupa(false); if (!vivo) document.querySelector('.op-cam [data-k=sai]')?.click(); };
  el.addEventListener('click', (e) => {
    const m = e.target.closest('[data-m]')?.dataset.m, d = e.target.closest('[data-dia]'); if (m === 'video' || m === 'foto') abre(m);
    if (m === 'edita') import('./editor.js').then((x) => x.abreEditor()).catch(() => toast('Não consegui abrir o editor. Tenta outra vez.'));
    if (m === 'onde') { if (!navigator.geolocation) { toast('Este aparelho não diz onde está.'); return; } navigator.geolocation.getCurrentPosition((p) => { if (!vivo) return; onde = [p.coords.latitude, p.coords.longitude]; sitio = 'Onde estás'; addEventListener('deviceorientationabsolute', onBus); pinta(); }, () => { if (vivo) toast('Não consegui saber onde estás. Fico com a luz de Lisboa.'); }, { maximumAge: 6e5, timeout: 12000 }); }
    if (d) { dia = Number(d.dataset.dia); el.querySelectorAll('[data-dia]').forEach((b) => { b.classList.toggle('on', b === d); b.setAttribute('aria-pressed', b === d); }); pinta(); }
  });
  pinta(); relogio = setInterval(() => { if (!document.hidden) pinta(); }, 60000);
  return () => { vivo = false; clearInterval(relogio); removeEventListener('deviceorientationabsolute', onBus); document.querySelector('.op-cam [data-k=sai]')?.click(); };
}
