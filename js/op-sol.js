// Onde está o sol, e a que horas a luz é boa para filmar. Contas de astronomia de baixa precisão (erro inferior a um grau), sem internet.
const R = Math.PI / 180;
export function sol(d, lat, lon) { // altura e direção em graus (0 = norte, 90 = este)
  const n = d.getTime() / 864e5 - 10957.5, M = (357.5291 + .98560028 * n) * R, C = (1.9148 * Math.sin(M) + .02 * Math.sin(2 * M) + .0003 * Math.sin(3 * M)) * R, L = M + C + 102.9372 * R + Math.PI, e = 23.4397 * R;
  const dec = Math.asin(Math.sin(e) * Math.sin(L)), ra = Math.atan2(Math.sin(L) * Math.cos(e), Math.cos(L)), H = (280.16 + 360.9856235 * n + lon) * R - ra, f = lat * R;
  const alt = Math.asin(Math.sin(f) * Math.sin(dec) + Math.cos(f) * Math.cos(dec) * Math.cos(H)), az = Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(f) - Math.tan(dec) * Math.cos(f));
  return { alt: alt / R + (alt / R > -1 ? .0167 / Math.tan((alt / R + 10.3 / (alt / R + 5.11)) * R) : 0), az: ((az / R + 180) % 360 + 360) % 360 };
}
// As horas do dia em que o sol passa por uma altura, a subir e a descer.
export function horas(dia, lat, lon) {
  const ini = new Date(dia.getFullYear(), dia.getMonth(), dia.getDate()).getTime(), passa = (g) => { const r = [null, null]; let a = sol(new Date(ini), lat, lon).alt; for (let m = 1; m <= 1440; m++) { const t = ini + m * 6e4, b = sol(new Date(t), lat, lon).alt; if (a < g && b >= g) r[0] ??= new Date(t); if (a >= g && b < g) r[1] = new Date(t); a = b; } return r; };
  const [nasce, poe] = passa(-.27), [azulA, azulZ] = passa(-6), [ouroA0, ouroZ0] = passa(-4), [ouroA, ouroZ] = passa(6); let meio = null, mx = -90; for (let m = 0; m < 1440; m += 1) { const t = new Date(ini + m * 6e4), a = sol(t, lat, lon).alt; if (a > mx) { mx = a; meio = t; } }
  return { nasce, poe, meio, alto: mx, azul: [[azulA, ouroA0], [ouroZ0, azulZ]], ouro: [[ouroA0, ouroA], [ouroZ, ouroZ0]] };
}
