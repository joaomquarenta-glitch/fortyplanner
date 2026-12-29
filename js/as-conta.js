// O céu em números: Lua, planetas, estrelas e Via Láctea para qualquer sítio e hora, e as contas de fotografia. Sem internet.
// Lua: termos principais de Meeus (erro abaixo de 0,1 grau). Planetas: elementos de Schlyer (abaixo de 0,2 graus).
import { sol } from './op-sol.js';
export { sol };
export const R = Math.PI / 180, DIA = 864e5;
const s = (x) => Math.sin(x * R), c = (x) => Math.cos(x * R), v360 = (x) => ((x % 360) + 360) % 360, lim = (v, a, b) => Math.min(b, Math.max(a, v));
const nJ = (d) => (+d + 69e3) / DIA - 10957.5; // dias desde J2000, já com o acerto do tempo das efemérides
export const sideral = (d, lon) => v360(280.46061837 + 360.98564736629 * (+d / DIA - 10957.5) + lon);
const obl = (n) => 23.43929 - 3.563e-7 * n;
const paraEq = (l, b, e) => [v360(Math.atan2(s(l) * c(e) - Math.tan(b * R) * s(e), c(l)) / R), Math.asin(lim(s(b) * c(e) + c(b) * s(e) * s(l), -1, 1)) / R];
/** Ascensão e declinação em altura e direção (0 = norte, 90 = este). */
export function horiz(ra, dec, d, lat, lon) { const h = sideral(d, lon) - ra, alt = Math.asin(lim(s(lat) * s(dec) + c(lat) * c(dec) * c(h), -1, 1)) / R; return { alt, az: v360(Math.atan2(s(h), c(h) * s(lat) - Math.tan(dec * R) * c(lat)) / R + 180) }; }
const refrata = (a) => (a > -1 ? a + .0167 / Math.tan((a + 10.3 / (a + 5.11)) * R) : a);

/** Longitude do Sol e distância em UA. */
function solEc(n) { const M = 357.52911 + .98560028 * n, C = 1.914602 * s(M) + .019993 * s(2 * M) + .000289 * s(3 * M); return { l: v360(280.46646 + .98564736 * n + C - .0057), r: 1.000001018 * (1 - .016709 ** 2) / (1 + .016709 * c(M + C)) }; }
const LR = [[0, 0, 1, 0, 6288774, -20905355], [2, 0, -1, 0, 1274027, -3699111], [2, 0, 0, 0, 658314, -2955968], [0, 0, 2, 0, 213618, -569925], [0, 1, 0, 0, -185116, 48888], [0, 0, 0, 2, -114332, -3149], [2, 0, -2, 0, 58793, 246158], [2, -1, -1, 0, 57066, -152138], [2, 0, 1, 0, 53322, -170733], [2, -1, 0, 0, 45758, -204586], [0, 1, -1, 0, -40923, -129620], [1, 0, 0, 0, -34720, 108743], [0, 1, 1, 0, -30383, 104755], [2, 0, 0, -2, 15327, 10321], [0, 0, 1, 2, -12528, 0], [0, 0, 1, -2, 10980, 79661], [4, 0, -1, 0, 10675, -34782], [0, 0, 3, 0, 10034, -23210], [4, 0, -2, 0, 8548, -21636], [2, 1, -1, 0, -7888, 24208], [2, 1, 0, 0, -6766, 30824], [1, 0, -1, 0, -5163, -8379], [1, 1, 0, 0, 4987, -16675], [2, -1, 1, 0, 4036, -12831], [2, 0, 2, 0, 3994, -10445], [4, 0, 0, 0, 3861, -11650], [2, 0, -3, 0, 3665, 14403]];
const LB = [[0, 0, 0, 1, 5128122], [0, 0, 1, 1, 280602], [0, 0, 1, -1, 277693], [2, 0, 0, -1, 173237], [2, 0, -1, 1, 55413], [2, 0, -1, -1, 46271], [2, 0, 0, 1, 32573], [0, 0, 2, 1, 17198], [2, 0, 1, -1, 9266], [0, 0, 2, -1, 8822], [2, -1, 0, -1, 8216], [2, 0, -2, -1, 4324], [2, 0, 1, 1, 4200]];
function luaEc(n) {
  const T = n / 36525, L = 218.3164477 + 481267.88123421 * T, D = 297.8501921 + 445267.1114034 * T, M = 357.5291092 + 35999.0502909 * T, m = 134.9633964 + 477198.8675055 * T, F = 93.272095 + 483202.0175233 * T, E = 1 - .002516 * T;
  let l = 0, r = 0, b = 0; for (const [a, z, y, f, k, q] of LR) { const g = a * D + z * M + y * m + f * F, e = z ? E : 1; l += k * e * s(g); r += q * e * c(g); } for (const [a, z, y, f, k] of LB) b += k * (z ? E : 1) * s(a * D + z * M + y * m + f * F);
  l += 3958 * s(119.75 + 131.849 * T) + 1962 * s(L - F); b += -2235 * s(L) + 382 * s(313.45 + 481266.484 * T); return { l: v360(L + l / 1e6), b: b / 1e6, r: 385000.56 + r / 1000 };
}
/** A Lua vista de um sítio. `ilum` 0 a 1, `fase` 0 nova, 0,5 cheia. `limbo` e `polo` = para onde apontam o lado iluminado e o norte, em graus a partir do zénite (no sentido dos ponteiros). */
export function lua(d, lat, lon) {
  const n = nJ(d), m = luaEc(n), q = solEc(n), [ra, dec] = paraEq(m.l, m.b, obl(n)), h = horiz(ra, dec, d, lat, lon), par = Math.asin(6378.14 / m.r) / R, alt = refrata(h.alt - par * c(h.alt)), el = Math.acos(lim(c(m.b) * c(m.l - q.l), -1, 1)), i = Math.atan2(q.r * 149597871 * Math.sin(el), m.r - q.r * 149597871 * Math.cos(el));
  const z = sol(new Date(+d), lat, lon), rumoDe = (a, az) => v360(Math.atan2(s(az - h.az) * c(a), s(a) * c(h.alt) - c(a) * s(h.alt) * c(az - h.az)) / R), pos = rumoDe(z.alt, z.az);
  return { alt, az: h.az, ra, dec, dist: m.r, ilum: (1 + Math.cos(i)) / 2, fase: v360(m.l - q.l) / 360, limbo: pos, polo: rumoDe(lat, 0), tam: 2 * Math.asin(1737.4 / m.r) / R };
}
/** Só o que muda com a fase, para o calendário. */
export function fase(d) { const n = nJ(d), m = luaEc(n), q = solEc(n); const f = v360(m.l - q.l); return { fase: f / 360, ilum: (1 - Math.cos(f * R) * c(m.b)) / 2 }; }
export const nomeFase = (f) => (f < .02 || f > .98 ? 'Lua nova' : f < .23 ? 'Crescente' : f < .27 ? 'Quarto crescente' : f < .48 ? 'Crescente, quase cheia' : f <= .52 ? 'Lua cheia' : f < .73 ? 'Minguante' : f < .77 ? 'Quarto minguante' : 'Minguante, quase nova');

// ---------- planetas ----------
const PL = { Mercúrio: [48.3313, 3.24587e-5, 7.0047, 5e-8, 29.1241, 1.01444e-5, .387098, .205635, 5.59e-10, 168.6562, 4.0923344368, -.36], Vénus: [76.6799, 2.4659e-5, 3.3946, 2.75e-8, 54.891, 1.38374e-5, .72333, .006773, -1.302e-9, 48.0052, 1.6021302244, -4.34], Marte: [49.5574, 2.11081e-5, 1.8497, -1.78e-8, 286.5016, 2.92961e-5, 1.523688, .093405, 2.516e-9, 18.6021, .5240207766, -1.51], Júpiter: [100.4542, 2.76854e-5, 1.303, -1.557e-7, 273.8777, 1.64505e-5, 5.20256, .048498, 4.469e-9, 19.895, .0830853001, -9.25], Saturno: [113.6634, 2.3898e-5, 2.4886, -1.081e-7, 339.3939, 2.97661e-5, 9.55475, .055546, -9.499e-9, 316.967, .0334442282, -9] };
export function planetas(d, lat, lon) {
  const n = nJ(d) + 1.5, q = solEc(nJ(d)), xs = q.r * c(q.l), ys = q.r * s(q.l), Mj = 19.895 + .0830853001 * n, Ms = 316.967 + .0334442282 * n;
  return Object.entries(PL).map(([nome, p]) => {
    const N = p[0] + p[1] * n, i = p[2] + p[3] * n, w = p[4] + p[5] * n, a = p[6], e = p[7] + p[8] * n, M = p[9] + p[10] * n; let E = M + e / R * s(M) * (1 + e * c(M)); for (let k = 0; k < 6; k++) E -= (E - e / R * s(E) - M) / (1 - e * c(E));
    const xv = a * (c(E) - e), yv = a * Math.sqrt(1 - e * e) * s(E), v = Math.atan2(yv, xv) / R, r = Math.hypot(xv, yv); let l = v360(Math.atan2(s(N) * c(v + w) + c(N) * s(v + w) * c(i), c(N) * c(v + w) - s(N) * s(v + w) * c(i)) / R), b = Math.asin(s(v + w) * s(i)) / R;
    if (nome === 'Júpiter') l += -.332 * s(2 * Mj - 5 * Ms - 67.6) - .056 * s(2 * Mj - 2 * Ms + 21) + .042 * s(3 * Mj - 5 * Ms + 21) - .036 * s(Mj - 2 * Ms); if (nome === 'Saturno') { l += .812 * s(2 * Mj - 5 * Ms - 67.6) - .229 * c(2 * Mj - 4 * Ms - 2) + .119 * s(Mj - 2 * Ms - 3); b += -.02 * c(2 * Mj - 4 * Ms - 2); }
    const x = r * c(l) * c(b) + xs, y = r * s(l) * c(b) + ys, z = r * s(b), D = Math.hypot(x, y, z), [ra, dec] = paraEq(v360(Math.atan2(y, x) / R), Math.asin(z / D) / R, obl(n)), h = horiz(ra, dec, d, lat, lon), fv = Math.acos(lim((r * r + D * D - q.r * q.r) / (2 * r * D), -1, 1)) / R;
    return { nome, alt: refrata(h.alt), az: h.az, mag: p[11] + 5 * Math.log10(r * D) + ({ Mercúrio: .027 * fv, Vénus: .013 * fv, Marte: .016 * fv }[nome] || 0) };
  });
}

// ---------- matrizes para desenhar (por linhas) ----------
const vezes = (a, b) => [0, 1, 2].flatMap((i) => [0, 1, 2].map((j) => a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j]));
/** Do catálogo (J2000) para o sítio: x este, y norte, z cima. Inclui a precessão. */
export function matriz(d, lat, lon) {
  const T = nJ(d) / 36525, a = .6406161 * T, z = .6406161 * T, t = .5567530 * T, P = [c(z) * c(t) * c(a) - s(z) * s(a), -c(z) * c(t) * s(a) - s(z) * c(a), -c(z) * s(t), s(z) * c(t) * c(a) + c(z) * s(a), -s(z) * c(t) * s(a) + c(z) * c(a), -s(z) * s(t), s(t) * c(a), -s(t) * s(a), c(t)], h = sideral(d, lon);
  return vezes([-s(h), c(h), 0, -s(lat) * c(h), -s(lat) * s(h), c(lat), c(lat) * c(h), c(lat) * s(h), s(lat)], P);
}
/** De J2000 para coordenadas da galáxia (x aponta para o centro). */
export const GAL = [-.0548755604, -.8734370902, -.4838350155, .4941094279, -.44482963, .7469822445, -.867666149, -.1980763734, .4559837762];
const CENTRO = [266.4051, -28.9362];
export const centro = (d, lat, lon) => { const T = nJ(d) / 36525, ra = CENTRO[0] + (3.075 + 1.336 * s(CENTRO[0]) * Math.tan(CENTRO[1] * R)) * T * 100 * 15 / 3600, dec = CENTRO[1] + 20.04 * c(CENTRO[0]) * T * 100 / 3600; return horiz(ra, dec, d, lat, lon); };

// ---------- a noite ----------
/** Do meio-dia de `dia` ao meio-dia seguinte. As horas são Date ou null; `via` = melhor janela para a Via Láctea (escuro total, sem Lua e com o centro acima de 8 graus). */
export function noite(dia, lat, lon, passo = 4) {
  const ini = new Date(dia.getFullYear(), dia.getMonth(), dia.getDate(), 12), t0 = +ini, n = Math.round(1440 / passo), p = []; for (let i = 0; i <= n; i++) { const t = t0 + i * passo * 6e4, L = lua(t, lat, lon); p.push({ t, s: sol(new Date(t), lat, lon).alt, l: L.alt, g: centro(t, lat, lon).alt }); }
  const cruza = (k, g, sobe) => { for (let i = 1; i < p.length; i++) { const a = p[i - 1][k], b = p[i][k]; if (sobe ? a < g && b >= g : a >= g && b < g) return new Date(p[i - 1].t + (g - a) / (b - a) * passo * 6e4); } return null; };
  const janela = (f) => { let m = null, a = null; for (const q of [...p, null]) { if (q && f(q)) a ??= [q.t, q.t]; if (q && a && f(q)) a[1] = q.t; if (a && (!q || !f(q))) { if (!m || a[1] - a[0] > m[1] - m[0]) m = a; a = null; } } return m && m[1] - m[0] >= 10 * 6e4 ? m.map((x) => new Date(x)) : null; };
  const L = lua(t0 + DIA / 2, lat, lon); const escuro = janela((q) => q.s < -18), via = janela((q) => q.s < -18 && q.g > 8 && (q.l < 0 || L.ilum < .06)), luzVia = janela((q) => q.s < -18 && q.g > 8);
  return { ini, pontos: p, poe: cruza('s', -.27, false), nasce: cruza('s', -.27, true), azulPoe: cruza('s', -6, false), azulNasce: cruza('s', -6, true), escuro, luaNasce: cruza('l', -.25, true), luaPoe: cruza('l', -.25, false), via, luzVia, ilum: L.ilum, fase: L.fase, alto: Math.max(...(via ? p.filter((q) => q.t >= +via[0] && q.t <= +via[1]).map((q) => q.g) : [0])) };
}
/** Próximas vezes em que o Sol ou a Lua passam por uma direção (graus). `cheia` = só com a Lua quase cheia. */
export function passagens({ quem, az, alt, lat, lon, desde, tol = 1.2, cheia = false, max = 8, dias = 730 }) {
  const f = quem === 'lua' ? lua : (d) => sol(new Date(d), lat, lon), r = [], fim = +desde + dias * DIA, sep = (q) => Math.acos(lim(s(q.alt) * s(alt) + c(q.alt) * c(alt) * c(q.az - az), -1, 1)) / R; let t = +desde;
  while (t < fim && r.length < (quem === 'lua' ? max : 80)) { const q = f(t, lat, lon), e = sep(q); if (e > 12) { t += Math.max(4, (e - 6) / 15.1 * 60 * .9) * 6e4; continue; } let m = [e, t, q]; for (let k = 1; k <= 60; k++) { const u = t + k * 2 * 6e4, z = f(u, lat, lon), w = sep(z); if (w < m[0]) m = [w, u, z]; } if (m[0] <= tol && (!cheia || m[2].ilum > .93)) r.push({ t: new Date(m[1]), erro: m[0], ilum: m[2].ilum, fase: m[2].fase }); t += 3 * 36e5; }
  return quem === 'lua' ? r : r.reduce((l, q) => { const u = l[l.length - 1]; if (u && q.t - u.ate < 1.5 * DIA) { u.ate = q.t; if (q.erro < u.erro) { u.t = q.t; u.erro = q.erro; } } else l.push({ ...q, de: q.t, ate: q.t }); return l; }, []).slice(0, 6);
}

// ---------- contas de fotografia ----------
/** Campo nítido. `f` em mm (verdadeiros), `dist` em metros, `cc` = círculo de confusão em mm. */
export function nitido(f, N, dist, cc) { const H = f * f / (N * cc) + f, d = dist * 1000, a = d * (H - f) / (H + d - 2 * f), z = d >= H ? Infinity : d * (H - f) / (H - d); return { hiper: H / 1000, perto: a / 1000, longe: z / 1000, total: (z - a) / 1000 }; }
/** Segundos até as estrelas deixarem rasto (regra NPF). `f35` = distância equivalente, `f` a verdadeira, `px` = tamanho do ponto do sensor em micrómetros, `dec` = declinação. */
export const estrelas = (f, N, px, dec = 0) => (35 * N + 30 * px) / (f * Math.max(.17, c(dec)));
export const filtro = (t, passos) => t * 2 ** passos;
/** Quantas fotografias e quanto tempo de vídeo dá um time-lapse. */
export const lapso = (minutos, intervalo, fps) => { const n = Math.floor(minutos * 60 / intervalo) + 1; return { n, seg: n / fps, acelera: intervalo * fps }; };
/** O que cabe na imagem, em metros, a uma distância. `f35` = equivalente em 35 mm. */
export const campo = (f35, dist, w = 36, h = 24) => ({ l: dist * w / f35, a: dist * h / f35, ang: 2 * Math.atan(w / 2 / f35) / R });
/** Distância a que uma coisa de `alto` metros fica do tamanho da Lua. */
export const comoLua = (alto, tam) => alto / Math.tan(tam * R);
