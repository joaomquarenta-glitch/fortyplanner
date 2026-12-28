// O que se põe por cima da fotografia no editor: texto, formas, imagens, desenho à mão e molduras.
// A mesma função pinta o ecrã e o ficheiro final. Posições de 0 a 1 na fotografia pronta; tamanhos em partes do lado menor.
export const LETRAS = [['Forty Display', 'Forty', 700], ['Inter', 'Moderna', 800], ['Bebas Neue', 'Cartaz', 400, 'bebas'], ['Anton', 'Impacto', 400, 'anton'], ['Archivo Black', 'Bloco', 400, 'archivo'], ['Playfair Display', 'Revista', 700, 'playfair'], ['Abril Fatface', 'Título', 400, 'abril'], ['Literata', 'Livro', 500], ['Special Elite', 'Máquina', 400, 'elite'], ['Righteous', 'Retro', 400, 'righteous'], ['Monoton', 'Néon', 400, 'monoton'], ['Pacifico', 'Praia', 400, 'pacifico'], ['Dancing Script', 'Convite', 700, 'dancing'], ['Caveat', 'Mão', 700, 'caveat'], ['Permanent Marker', 'Marcador', 400, 'marker']];
const pedidas = new Map();
export function letra(n) { const l = LETRAS.find((x) => x[0] === n) || LETRAS[0]; if (!pedidas.has(n)) pedidas.set(n, (l[3] ? new FontFace(l[0], `url(${new URL(`../fonts/ed/${l[3]}.woff2`, import.meta.url)})`, { weight: String(l[2]) }).load().then((f) => document.fonts.add(f)) : document.fonts.load(`${l[2]} 40px "${l[0]}"`)).catch(() => {})); return pedidas.get(n); }

// Formas num quadrado de 100 × 100.
export const FORMAS = { coracao: ['Coração', 'M50 90C20 66 6 50 6 32 6 18 17 8 29 8c9 0 17 5 21 13C54 13 62 8 71 8c12 0 23 10 23 24 0 18-14 34-44 58z'], estrela: ['Estrela', 'M50 5l13.500 28.800 31.500 4.300-23 21.900 5.700 31.300L50 76 22.300 91.300 28 60 5 38.100l31.500-4.300z'], brilho: ['Brilho', 'M50 2C54 34 66 46 98 50 66 54 54 66 50 98 46 66 34 54 2 50 34 46 46 34 50 2z'], circulo: ['Círculo', 'M50 4a46 46 0 1 0 .01 0z'], quadrado: ['Quadrado', 'M6 6H94V94H6z'], triangulo: ['Triângulo', 'M50 8L96 90H4z'], seta: ['Seta', 'M4 42H62V20L96 50 62 80V58H4z'], balao: ['Balão', 'M50 8c27 0 46 15 46 35S77 78 50 78c-5 0-10-.500-14-1.500L14 92l5-22C9 63 4 54 4 43 4 23 23 8 50 8z'], relampago: ['Relâmpago', 'M58 2L16 56h28L36 98 84 38H54z'], lua: ['Lua', 'M66 6a45 45 0 1 0 26 60A38 38 0 0 1 66 6z'], flor: ['Flor', 'M50 38C40 6 60 6 50 38 74 14 88 28 62 50 94 40 94 60 62 50 86 74 72 88 50 62 60 94 40 94 50 62 26 86 12 72 38 50 6 60 6 40 38 50 14 26 28 12 50 38z'], visto: ['Visto', 'M8 54l12-12 20 20L82 16l12 12L40 86z'] };
const caminhos = new Map(); const caminho = (n) => { if (!caminhos.has(n)) caminhos.set(n, new Path2D(FORMAS[n][1])); return caminhos.get(n); };

const novaId = () => Math.random().toString(36).slice(2, 9);
export const texto = (t = 'Escreve aqui') => ({ id: novaId(), tipo: 'texto', t, x: .5, y: .5, z: .12, r: 0, op: 100, fonte: 'Forty Display', cor: '#ffffff', cor2: '', al: 'center', esp: 0, lin: 0, curva: 0, som: 30, con: 0, corcon: '#000000', caixa: '', corcx: '#000000', atras: false });
export const forma = (f, cor = '#ffffff') => ({ id: novaId(), tipo: 'forma', f, x: .5, y: .5, z: .28, r: 0, op: 100, cor, vaz: false, som: 0, atras: false });
export const imagem = (src, p) => ({ id: novaId(), tipo: 'imagem', src, p, x: .5, y: .5, z: .45, r: 0, op: 100, som: 0, mist: 'source-over', atras: false });

const med = new OffscreenCanvas(8, 8).getContext('2d');
function linhas(x, c, m) { const l = LETRAS.find((f) => f[0] === c.fonte) || LETRAS[0], s = c.z * m; x.font = `${l[2]} ${s}px "${l[0]}", Inter, sans-serif`; x.letterSpacing = `${c.esp / 100 * s * .5}px`; const ls = c.t.split('\n'), ws = ls.map((t) => x.measureText(t || ' ').width), a = s * (1.18 + c.lin / 100); return { s, ls, ws, w: Math.max(...ws, s * .4), a, h: a * ls.length }; }
/** O tamanho de uma camada, em pontos, numa fotografia de lado menor `m`. */
export function tamanho(c, m, imgs) { if (c.tipo === 'texto') { const { w, h, s } = linhas(med, c, m); return [w + s * .5, h + s * .3 + Math.abs(c.curva) / 100 * w * .25]; } if (c.tipo === 'imagem') { const i = imgs.get(c.id); const p = i ? i.width / i.height : c.p || 1, k = c.z * m; return p > 1 ? [k, k / p] : [k * p, k]; } return [c.z * m, c.z * m]; }

function pinta(x, c, w, h, imgs) {
  const m = Math.min(w, h); x.save(); x.globalAlpha = c.op / 100;
  if (c.tipo === 'desenho') { for (const z of c.l) traco(x, z, w, h); x.restore(); return; }
  x.translate(c.x * w, c.y * h); x.rotate(c.r); if (c.som) { x.shadowColor = `rgba(0,0,0,${.25 + c.som / 180})`; x.shadowBlur = c.som / 100 * c.z * m * .45; x.shadowOffsetY = c.som / 100 * c.z * m * .07; }
  if (c.tipo === 'forma') { const k = c.z * m / 100; x.scale(k, k); x.translate(-50, -50); if (c.vaz) { x.lineWidth = 5; x.lineJoin = 'round'; x.strokeStyle = c.cor; x.stroke(caminho(c.f)); } else { x.fillStyle = c.cor; x.fill(caminho(c.f)); } x.restore(); return; }
  if (c.tipo === 'imagem') { const i = imgs.get(c.id); if (i) { const [a, b] = tamanho(c, m, imgs); x.globalCompositeOperation = c.mist; x.imageSmoothingQuality = 'high'; x.drawImage(i, -a / 2, -b / 2, a, b); } x.restore(); return; }
  const { s, ls, ws, w: L, a, h: A } = linhas(x, c, m); x.textBaseline = 'middle'; x.textAlign = 'left'; const ini = (i) => (c.al === 'left' ? -L / 2 : c.al === 'right' ? L / 2 - ws[i] : -ws[i] / 2), yy = (i) => -A / 2 + a * (i + .5) + s * .04;
  if (c.caixa) { x.save(); x.fillStyle = c.corcx; const p = s * .28; if (c.caixa === 'caixa') { x.beginPath(); x.roundRect(-L / 2 - p, -A / 2 - p * .5, L + 2 * p, A + p, s * .16); x.fill(); } else ls.forEach((t, i) => { if (!t.trim()) return; x.beginPath(); x.roundRect(ini(i) - p, yy(i) - a / 2, ws[i] + 2 * p, a + .5, s * .14); x.fill(); }); x.restore(); x.shadowColor = 'transparent'; }
  let f = c.cor; if (c.cor2) { f = x.createLinearGradient(0, -A / 2, 0, A / 2); f.addColorStop(.15, c.cor); f.addColorStop(.85, c.cor2); }
  const poe = (t, X, Y) => { if (c.con) { x.save(); x.lineJoin = 'round'; x.strokeStyle = c.corcon; x.lineWidth = Math.abs(c.con) / 100 * s * .22; x.strokeText(t, X, Y); x.restore(); if (c.con > 0) { const sh = x.shadowColor; x.shadowColor = 'transparent'; x.fillStyle = f; x.fillText(t, X, Y); x.shadowColor = sh; } } else { x.fillStyle = f; x.fillText(t, X, Y); } };
  ls.forEach((t, i) => {
    if (!c.curva) { poe(t, ini(i), yy(i)); return; }
    // Em arco: cada letra no seu sítio da circunferência.
    const R = L / (Math.abs(c.curva) / 100 * 5.2), sg = Math.sign(c.curva); let u = -ws[i] / 2; x.textAlign = 'center'; for (const q of t) { const k = x.measureText(q).width, g = (u + k / 2) / R; x.save(); x.translate(Math.sin(g) * R, sg * (R - Math.cos(g) * R) + yy(i) - sg * L * Math.abs(c.curva) / 100 * .2); x.rotate(sg * g); poe(q, 0, 0); x.restore(); u += k; } x.textAlign = 'left';
  });
  x.restore();
}
/** Um traço do desenho: {k: caneta|marcador|neon|tracejado|borracha, c: cor, r: espessura, p: pontos}. */
export function traco(x, z, w, h) {
  const m = Math.min(w, h), p = z.p, r = z.r * m; x.save(); x.lineCap = x.lineJoin = 'round'; x.lineWidth = r; x.strokeStyle = z.c; if (z.k === 'borracha') x.globalCompositeOperation = 'destination-out'; if (z.k === 'marcador') { x.globalAlpha *= .45; x.lineCap = 'butt'; x.lineWidth = r * 2.4; } if (z.k === 'tracejado') x.setLineDash([r * .1, r * 2.2]);
  const c = new Path2D(); c.moveTo(p[0] * w, p[1] * h); if (p.length < 4) c.lineTo(p[0] * w + .1, p[1] * h); for (let i = 2; i < p.length - 2; i += 2) c.quadraticCurveTo(p[i] * w, p[i + 1] * h, (p[i] + p[i + 2]) / 2 * w, (p[i + 1] + p[i + 3]) / 2 * h); if (p.length >= 4) c.lineTo(p.at(-2) * w, p.at(-1) * h);
  if (z.k === 'neon') { x.shadowColor = z.c; for (const b of [3, 1.4]) { x.shadowBlur = r * b * 2; x.stroke(c); } x.shadowBlur = 0; x.strokeStyle = '#fff'; x.lineWidth = r * .42; x.stroke(c); } else x.stroke(c); x.restore();
}
let ta = null, tb = null; const folha = (t, w, h) => { if (!t || t.canvas.width !== w || t.canvas.height !== h) t = new OffscreenCanvas(w, h).getContext('2d'); else { t.setTransform(1, 0, 0, 1, 0, 0); t.clearRect(0, 0, w, h); } return t; };
/** Pinta as camadas em `x`, já com a origem no canto da fotografia pronta, que mede w × h. `tapa(x, w, h)` recorta quem está à frente. */
export function pintaCamadas(x, l, w, h, imgs, tapa) {
  const W = x.canvas.width, H = x.canvas.height, m = x.getTransform(), por = (lista, corta) => { if (!lista.length) return; if (corta) { ta = folha(ta, W, H); ta.setTransform(m); lista.forEach((c) => pinta(ta, c, w, h, imgs)); ta.save(); ta.globalCompositeOperation = 'destination-out'; corta(ta, w, h); ta.restore(); x.save(); x.resetTransform(); x.drawImage(ta.canvas, 0, 0); x.restore(); } else for (const c of lista) { if (c.tipo === 'desenho') { tb = folha(tb, W, H); tb.setTransform(m); pinta(tb, c, w, h, imgs); x.save(); x.resetTransform(); x.drawImage(tb.canvas, 0, 0); x.restore(); } else pinta(x, c, w, h, imgs); } };
  por(l.filter((c) => c.atras && tapa), tapa); por(l.filter((c) => !c.atras || !tapa));
}

// ---- Molduras ----
export const MOLDURAS = [['', 'Sem'], ['lisa', 'Lisa'], ['passe', 'Galeria'], ['instante', 'Instantânea'], ['pelicula', 'Película'], ['fio', 'Fio'], ['cinema', 'Cinema']];
export const FORMATOS = [['', 'Livre'], ['1:1', '1:1'], ['4:5', '4:5'], ['3:4', '3:4'], ['9:16', '9:16'], ['16:9', '16:9']];
/** Onde fica a fotografia (w × h) dentro da moldura. */
export function quadro(m, w, h) {
  const n = Math.min(w, h), k = m.k / 100; let t = 0, d = 0, b = 0, e = 0;
  if (m.id === 'lisa') t = d = b = e = n * .2 * k; else if (m.id === 'passe') t = d = b = e = n * (.06 + .3 * k); else if (m.id === 'instante') { t = d = e = n * (.03 + .08 * k); b = n * (.12 + .22 * k); } else if (m.id === 'pelicula') { t = b = n * (.07 + .07 * k); d = e = n * .03 * k; } else if (m.id === 'cinema') { const q = Math.max(0, (w / (h * 1) - 0)); t = b = q > 0 ? n * .14 * k + n * .02 : 0; }
  let W = w + d + e, H = h + t + b, x = e, y = t; if (m.f) { const [p, q] = m.f.split(':').map(Number), r = p / q; if (W / H < r) { const N = H * r; x += (N - W) / 2; W = N; } else { const N = W / r; y += (N - H) / 2; H = N; } }
  return { W: Math.round(W), H: Math.round(H), x, y, w, h, raio: (m.raio || 0) / 100 * n * .5, t, b };
}
export const comMoldura = (m) => !!(m.id || m.f || m.raio);
/** Pinta tudo o que está fora da fotografia. `x` tem a origem no canto do conjunto; `mole` é a fotografia desfocada, para o fundo. */
export function pintaMoldura(x, m, q, mole) {
  if (!comMoldura(m)) return; const { W, H, w, h, raio } = q, n = Math.min(w, h); x.save(); const p = new Path2D(); p.rect(-1, -1, W + 2, H + 2); p.roundRect(q.x, q.y, w, h, raio); x.save(); x.clip(p, 'evenodd');
  const cor = m.id === 'pelicula' || m.id === 'cinema' ? '#08090b' : m.cor; if (m.fundo === 'mole' && mole && m.id !== 'pelicula' && m.id !== 'cinema') { const k = Math.max(W / mole.width, H / mole.height) * 1.12; x.imageSmoothingQuality = 'high'; x.drawImage(mole, (W - mole.width * k) / 2, (H - mole.height * k) / 2, mole.width * k, mole.height * k); } else if (m.id || m.f) { x.fillStyle = cor; x.fillRect(-1, -1, W + 2, H + 2); } x.restore();
  if (m.id === 'passe') { const d = n * .012; x.strokeStyle = 'rgba(0,0,0,.28)'; x.lineWidth = Math.max(1, n * .002); x.strokeRect(q.x - d, q.y - d, w + 2 * d, h + 2 * d); }
  if (m.id === 'fio') { const d = n * (.02 + .06 * m.k / 100); x.strokeStyle = m.cor; x.lineWidth = Math.max(1, n * .004); x.strokeRect(q.x + d, q.y + d, w - 2 * d, h - 2 * d); }
  if (m.id === 'pelicula') { const a = q.t, u = a * .42, v = a * .56, pas = a * .78, N = Math.floor(W / pas), s = (W - N * pas) / 2; x.fillStyle = '#f4f5f7'; for (let i = 0; i < N; i++) for (const y of [q.y - a * .5, q.y + h + a * .5]) { x.beginPath(); x.roundRect(s + i * pas + (pas - u) / 2, y - v / 2, u, v, u * .24); x.fill(); } }
  x.restore();
}
