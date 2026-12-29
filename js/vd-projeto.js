// O projeto de um vídeo: os pedaços, a música, o texto e as contas do tempo. Sem ecrã: o leitor (vd-toca) e a exportação (vd-exporta) usam as mesmas contas.
export const uid = () => Math.random().toString(36).slice(2, 10);
export const lim = (v, a, b) => Math.min(b, Math.max(a, v));
export const FORMATOS = { '9:16': [9, 16], '16:9': [16, 9], '1:1': [1, 1], '4:5': [4, 5], '4:3': [4, 3], '2.39:1': [2.39, 1] };
export const novo = () => ({ v: 1, id: uid(), nome: '', mexido: Date.now(), f: '9:16', fundo: 'mole', clips: [], som: [], cam: [], pip: [] });
export const Q0 = { x: 0, y: 0, z: 1, r: 0, esp: 0, modo: 'cobre' };
export const novoClip = (m, dur) => ({ id: uid(), m: m.id, tipo: m.tipo, de: 0, ate: m.tipo === 'f' ? 3 : dur ?? m.dur, vel: 1, cur: '', vol: 100, q: { ...Q0 }, a: {}, fil: { id: '', k: 100 }, fx: { id: '', k: 60 }, kb: m.tipo === 'f' ? 'entra' : '', tr: { id: '', d: .6 }, ck: null, est: false });
export const novoSom = (m, ini) => ({ id: uid(), m: m.id, ini, de: 0, ate: m.dur, vol: 80, fi: 0, fo: 1, baixa: true, voz: false });
export const novoPip = (m, ini) => ({ ...novoClip(m), ini, q: { x: .22, y: -.28, z: .42, r: 0, esp: 0, modo: 'solto' }, kb: '', raio: 8, op: 100, k: [] });

// ---------- velocidade ----------
// Cada curva diz a velocidade ao longo do pedaço (0 = princípio, 1 = fim).
export const CURVAS = { montagem: ['Montagem', [[0, 1], [.15, 3.5], [.4, .5], [.6, .5], [.85, 3.5], [1, 1]]], heroi: ['Herói', [[0, 2.5], [.3, 2.5], [.45, .35], [.7, .35], [.85, 2.5], [1, 2.5]]], bala: ['Bala', [[0, 4], [.35, 4], [.45, .3], [.55, .3], [.65, 4], [1, 4]]], salto: ['Salto', [[0, .6], [.4, .6], [.5, 6], [.6, .6], [1, .6]]], chega: ['Chegada', [[0, 5], [.4, 3], [.7, .7], [1, .5]]], parte: ['Partida', [[0, .5], [.3, .7], [.6, 3], [1, 5]]] };
const naCurva = (p, u) => { for (let i = 1; i < p.length; i++) if (u <= p[i][0]) { const k = (u - p[i - 1][0]) / (p[i][0] - p[i - 1][0]), s = k * k * (3 - 2 * k); return p[i - 1][1] * (p[i][1] / p[i - 1][1]) ** s; } return p.at(-1)[1]; };
const mapas = new Map(), N = 200;
/** As contas do tempo de um pedaço: quanto dura no filme e que instante do original aparece em cada momento. */
export function mapa(c) {
  const S = Math.max(.02, c.ate - c.de), k = [c.de, c.ate, c.vel, c.cur].join(); let m = mapas.get(c.id); if (m?.k === k) return m;
  if (!c.cur || !CURVAS[c.cur]) m = { k, dur: S / c.vel, fonte: (t) => c.de + lim(t * c.vel, 0, S), vel: () => c.vel };
  else {
    const p = CURVAS[c.cur][1], ac = new Float64Array(N + 1), v = new Float64Array(N + 1); for (let i = 0; i <= N; i++) v[i] = naCurva(p, i / N) * c.vel; for (let i = 1; i <= N; i++) ac[i] = ac[i - 1] + S / N * 2 / (v[i] + v[i - 1]);
    const onde = (t) => { let a = 0, b = N; while (b - a > 1) { const h = a + b >> 1; if (ac[h] <= t) a = h; else b = h; } return a + lim((t - ac[a]) / (ac[b] - ac[a] || 1), 0, 1); };
    m = { k, dur: ac[N], fonte: (t) => c.de + onde(lim(t, 0, ac[N])) / N * S, vel: (t) => v[Math.round(onde(lim(t, 0, ac[N])))] };
  }
  mapas.set(c.id, m); return m;
}
/** Quando começa e acaba cada pedaço no filme. Uma transição sobrepõe o fim de um ao princípio do seguinte. */
export function tempos(p) {
  const l = []; let t = 0; p.clips.forEach((c, i) => { const dur = mapa(c).dur, s = p.clips[i + 1], d = c.tr.id && s ? Math.min(c.tr.d, dur / 2, mapa(s).dur / 2) : 0; l.push({ c, i, ini: t, fim: t + dur, d }); t += dur - d; }); return l;
}
export const duracao = (p) => { const l = tempos(p); return l.length ? l.at(-1).fim : Math.max(0, ...p.pip.map((c) => c.ini + mapa(c).dur)); };
/** O que se vê no instante t: um pedaço, ou dois a meio de uma transição. */
export function noInstante(l, t) {
  let a = null; for (const x of l) if (t >= x.ini && (t < x.fim || x === l.at(-1))) { if (!a) a = x; else return { a, b: x, k: lim((t - x.ini) / (a.d || 1), 0, 1), tr: a.c.tr.id }; } return { a, b: null, k: 0, tr: '' };
}

// ---------- movimento ----------
const suave = (k) => k * k * (3 - 2 * k), fora = (k) => 1 - (1 - k) ** 3;
export const MOVES = { '': 'Parada', entra: 'Aproxima', sai: 'Afasta', esq: 'Para a esquerda', dir: 'Para a direita', cima: 'Para cima', baixo: 'Para baixo' };
/** O enquadramento de um pedaço, com o movimento lento das fotografias. `u` = 0 a 1 ao longo do pedaço. */
export function enquadra(c, u) { const q = c.q, k = suave(lim(u, 0, 1)) - .5; switch (c.kb) { case 'entra': return { ...q, z: q.z * (1.09 + k * .16) }; case 'sai': return { ...q, z: q.z * (1.09 - k * .16) }; case 'esq': return { ...q, z: q.z * 1.14, x: q.x - k * .11 }; case 'dir': return { ...q, z: q.z * 1.14, x: q.x + k * .11 }; case 'cima': return { ...q, z: q.z * 1.14, y: q.y - k * .11 }; case 'baixo': return { ...q, z: q.z * 1.14, y: q.y + k * .11 }; default: return q; } }
const PT = ['x', 'y', 'z', 'r', 'op'];
/** Um texto, forma ou vídeo por cima com pontos de movimento: a posição no instante t (a contar do princípio dele). */
export function comPontos(c, t) { const k = c.k; if (!k?.length) return c; let i = k.findIndex((q) => q.t > t); if (i === 0) return { ...c, ...so(k[0]) }; if (i < 0) return { ...c, ...so(k.at(-1)) }; const a = k[i - 1], b = k[i], u = suave((t - a.t) / (b.t - a.t)), o = { ...c }; for (const n of PT) if (a[n] != null) o[n] = a[n] + (b[n] - a[n]) * u; return o; }
const so = (q) => { const o = {}; for (const n of PT) if (q[n] != null) o[n] = q[n]; return o; };
export function poePonto(c, t, onde) { c.k ||= []; const q = { t }; for (const n of PT) if (onde[n] != null) q[n] = onde[n]; const i = c.k.findIndex((x) => Math.abs(x.t - t) < .06); if (i >= 0) c.k[i] = q; else c.k.push(q); c.k.sort((a, b) => a.t - b.t); }
export const ANIMA = { '': 'Nenhuma', aparece: 'Aparece', sobe: 'Sobe', cai: 'Desce', cresce: 'Cresce', salta: 'Salta', roda: 'Roda', maquina: 'Máquina' };
/** Um texto ou forma no instante t, já com a entrada e a saída. null = não se vê. */
export function camada(c, t) {
  const u = t - c.ini, dur = c.fim - c.ini; if (u < 0 || u >= dur) return null; const o = { ...comPontos(c, u) }, d = Math.min(.5, dur / 2);
  const faz = (a, k) => { if (!a || k >= 1) return; const e = fora(k); if (a === 'maquina') { if (c.tipo === 'texto') o.t = [...o.t].slice(0, Math.ceil(k * [...o.t].length)).join(''); return; } o.op *= a === 'salta' ? Math.min(1, k * 4) : e; if (a === 'sobe') o.y += (1 - e) * .07; if (a === 'cai') o.y -= (1 - e) * .07; if (a === 'cresce') o.z *= .6 + .4 * e; if (a === 'salta') o.z *= Math.max(.01, 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2); if (a === 'roda') { o.r += (1 - e) * -1.2; o.z *= .5 + .5 * e; } };
  faz(c.ent, u / (c.ent === 'maquina' ? Math.min(dur * .7, Math.max(.4, [...(c.t || '')].length * .055)) : d)); faz(c.sai, (dur - u) / d); return o;
}

// ---------- som ----------
/** O volume de um som no instante t do filme: entrada e saída suaves, e mais baixo quando alguém fala. */
export function ganhoSom(p, s, t, l = tempos(p)) {
  const d = mapaSom(s), u = t - s.ini; if (u < 0 || u > d) return 0; let g = s.vol / 100; if (s.fi) g *= lim(u / s.fi, 0, 1); if (s.fo) g *= lim((d - u) / s.fo, 0, 1); g *= lim(u / .01, 0, 1) * lim((d - u) / .01, 0, 1);
  if (s.baixa && !s.voz) { let v = 0; const perto = (a, b) => lim(Math.min((t - a) / .3 + 1, (b - t) / .3 + 1), 0, 1); for (const o of p.som) if (o.voz) v = Math.max(v, perto(o.ini, o.ini + mapaSom(o))); for (const x of l) if (x.c.fala) v = Math.max(v, perto(x.ini, x.fim)); g *= 1 - .78 * v; } return g;
}
export const mapaSom = (s) => Math.max(0, s.ate - s.de);
export function ganhoClip(x, t, l) { const u = t - x.ini, d = x.fim - x.ini; if (u < 0 || u > d) return 0; const ant = l[x.i - 1], e = Math.max(.012, ant?.d || 0), s = Math.max(.012, x.d || 0); return x.c.vol / 100 * lim(u / e, 0, 1) * lim((d - u) / s, 0, 1); }

// ---------- cortar ----------
/** Corta um pedaço no instante t do filme. Devolve o novo pedaço, ou null se for perto demais de uma ponta. */
export function divide(p, id, t) {
  const l = tempos(p), x = l.find((q) => q.c.id === id); if (x) { const c = x.c, u = t - x.ini; if (u < .1 || x.fim - t < .1) return null; const f = mapa(c).fonte(u), n = JSON.parse(JSON.stringify(c)); n.id = uid(); n.de = f; c.ate = f; if (c.cur) c.cur = n.cur = ''; c.tr = { id: '', d: .6 }; p.clips.splice(x.i + 1, 0, n); return n; }
  const s = p.som.find((q) => q.id === id); if (s) { const u = t - s.ini; if (u < .1 || mapaSom(s) - u < .1) return null; const n = { ...s, id: uid(), ini: t, de: s.de + u, fi: 0 }; s.ate = s.de + u; s.fo = 0; p.som.push(n); return n; }
  const c = p.cam.find((q) => q.id === id); if (c) { if (t - c.ini < .1 || c.fim - t < .1) return null; const n = JSON.parse(JSON.stringify(c)); n.id = uid(); n.ini = t; n.ent = ''; n.k = []; c.fim = t; c.sai = ''; p.cam.push(n); return n; }
  const q = p.pip.find((z) => z.id === id); if (q) { const u = t - q.ini, m = mapa(q); if (u < .1 || m.dur - u < .1) return null; const f = m.fonte(u), n = JSON.parse(JSON.stringify(q)); n.id = uid(); n.ini = t; n.de = f; n.k = []; q.ate = f; p.pip.push(n); return n; } return null;
}

// ---------- guardar no aparelho ----------
let bd = null; const abre = () => (bd ||= new Promise((ok, mal) => { const r = indexedDB.open('fortyplanner-video', 1); r.onupgradeneeded = () => { r.result.createObjectStore('projetos', { keyPath: 'id' }); r.result.createObjectStore('media', { keyPath: 'id' }); }; r.onsuccess = () => ok(r.result); r.onerror = () => { bd = null; mal(r.error); }; }));
const op = async (s, modo, f) => { const b = await abre(); return new Promise((ok, mal) => { const t = b.transaction(s, modo), r = f(t.objectStore(s)); t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => mal(t.error || new Error('bd')); }); };
export const guardaProjeto = (p) => op('projetos', 'readwrite', (s) => s.put(p)), projetos = () => op('projetos', 'readonly', (s) => s.getAll()), guardaMedia = (m) => op('media', 'readwrite', (s) => s.put(m)), levaMedia = (id) => op('media', 'readonly', (s) => s.get(id));
/** Apaga um projeto e os ficheiros que mais nenhum usa. */
export async function apagaProjeto(id) { await op('projetos', 'readwrite', (s) => s.delete(id)); const usados = new Set((await projetos()).flatMap((x) => [...x.p.clips, ...x.p.som, ...x.p.pip].map((c) => c.m))); const todas = await op('media', 'readonly', (s) => s.getAllKeys()); await op('media', 'readwrite', (s) => { for (const k of todas) if (!usados.has(k)) s.delete(k); }); }
