// O leitor do editor de vídeo: mostra o filme no instante pedido e toca-o ao vivo, com o relógio do som a mandar. E a exportação, que faz o mesmo fotograma a fotograma.
import { mapa, tempos, noInstante, duracao, enquadra, comPontos, camada, ganhoSom, ganhoClip, mapaSom, lim, uid } from './vd-projeto.js';
import * as F from './vd-media.js';
import { pintaCamadas, letra } from './ed-camadas.js';

/** O que a placa gráfica precisa para desenhar um pedaço no instante u dele. */
function peca(c, x, s, w, h, v, u, op, lut) { const m = mapa(c), f = m.fonte(u); return { id: c.id, s, w, h, v, q: c.kb ? enquadra(c, u / m.dur) : c.q, a: c.a, fil: c.fil, fx: c.fx, ck: c.ck, op, raio: c.raio, lut, e: c.est ? F.correcao(x.m.est, f) : null }; }
const pipEm = (c, u) => { const o = comPontos({ x: c.q.x, y: c.q.y, z: c.q.z, r: c.q.r, op: c.op, k: c.k }, u); return { ...c, q: { ...c.q, x: o.x, y: o.y, z: o.z, r: o.r }, op: o.op }; };
/** Pinta os textos e as formas do instante t. */
export function pintaCima(x, p, t, w, h, imgs, sem) { x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, w, h); const l = []; for (const c of p.cam) { if (c.id === sem) continue; const q = camada(c, t); if (q) l.push(q); } if (l.length) pintaCamadas(x, l, w, h, imgs); return l.length > 0; }

export class Leitor {
  constructor(cena, cima, { projeto, imgs, lut, fim, quadro }) { Object.assign(this, { cena, cima, cx: cima.getContext('2d'), projeto, imgs, lut, fim, quadro }); this.t = 0; this.toca = false; this.els = new Map(); this.sons = []; this.vivo = true; this.sujo = true; this.voltas = 0; const anda = () => { if (!this.vivo) return; requestAnimationFrame(anda); this.passo(); }; requestAnimationFrame(anda); }
  ctx() { if (!this.ac) { this.ac = new AudioContext({ latencyHint: 'interactive' }); this.sai = this.ac.createDynamicsCompressor(); this.sai.threshold.value = -3; this.sai.ratio.value = 12; this.sai.knee.value = 3; this.sai.connect(this.ac.destination); } return this.ac; }
  el(c, x) { let e = this.els.get(c.id); if (!e || e.m !== c.m) { if (e) this.larga(c.id); const v = document.createElement('video'); v.playsInline = true; v.preload = 'auto'; v.src = F.url(x); v.preservesPitch = true; e = { v, m: c.m, pedido: -1, n: 0 }; v.addEventListener('seeked', () => { e.n++; e.espera = false; this.sujo = true; }); v.addEventListener('loadeddata', () => { e.n++; this.sujo = true; }); this.els.set(c.id, e); } e.uso = performance.now(); return e; }
  larga(id) { const e = this.els.get(id); if (!e) return; e.v.pause(); e.v.removeAttribute('src'); e.v.load(); e.no?.disconnect(); this.els.delete(id); }
  liga(e) { if (e.no || !this.ac) return; try { e.no = this.ac.createMediaElementSource(e.v); e.g = this.ac.createGain(); e.g.gain.value = 0; e.no.connect(e.g).connect(this.sai); } catch (z) { /* sem som */ } }
  /** Põe o vídeo de um pedaço no instante u e diz se tem imagem. */
  acerta(c, x, u, ativo, ganho) {
    const e = this.el(c, x), m = mapa(c), s = Math.min(m.fonte(u), x.m.dur - .04), v = e.v; if (this.toca && ativo) { this.liga(e); const vel = lim(m.vel(u), .0625, 16); if (Math.abs(v.playbackRate - vel) > .01) v.playbackRate = vel; const d = v.currentTime - s; if (v.paused) { if (Math.abs(d) > .06 && !e.espera) { e.espera = true; v.currentTime = s; } v.play().catch(() => {}); } else if (Math.abs(d) > .18 * Math.max(1, vel) && !e.espera) { e.espera = true; v.currentTime = s + .04 * vel; } if (e.g) e.g.gain.setTargetAtTime(ganho, this.ac.currentTime, .015); }
    else { if (!v.paused) v.pause(); if (e.g) e.g.gain.value = 0; if (Math.abs(e.pedido - s) > .008 && !e.espera && v.readyState >= 1) { e.pedido = s; e.espera = true; v.currentTime = s; } else if (v.readyState < 1) this.sujo = true; if (e.espera && Math.abs(e.pedido - s) > .008) this.sujo = true; }
    return v.readyState >= 2 ? e : null;
  }
  fonte(c, u, ativo, ganho) { const x = F.ja(c.m); if (!x) { F.media(c.m).then((r) => { if (r) this.sujo = true; }); return null; } if (x.m.tipo === 'f') { if (x.img && !x.img.then) return [x, x.img, x.m.w, x.m.h, 1]; F.imagemDe(x).then((i) => { x.img = i; this.sujo = true; }); return null; } const e = this.acerta(c, x, u, ativo, ganho); return e && ativo ? [x, e.v, e.v.videoWidth, e.v.videoHeight, this.toca ? null : e.n + '.' + Math.round(e.v.currentTime * 1000)] : null; }
  passo() {
    const p = this.projeto(), d = duracao(p); if (this.toca) { const agora = this.t0 + (this.ac.currentTime - this.c0); if (agora >= d) { this.para(); this.t = Math.max(0, d - .001); this.sujo = true; this.fim?.(); } else this.t = Math.max(this.t, agora); this.sujo = true; } if (!this.sujo) return; this.sujo = false;
    const t = this.t, l = tempos(p), i = noInstante(l, t), W = this.cena.tela.width, H = this.cena.tela.height; let falta = false;
    const poe = (z) => { if (!z) return null; const f = this.fonte(z.c, lim(t - z.ini, 0, z.fim - z.ini), true, ganhoClip(z, t, l)); if (!f) { falta = true; return null; } return peca(z.c, f[0], f[1], f[2], f[3], f[4], t - z.ini, 100, this.lut(z.c)); };
    const a = poe(i.a), b = poe(i.b), pips = []; for (const c of p.pip) { const u = t - c.ini, m = mapa(c); if (u < 0 || u >= m.dur) continue; const f = this.fonte(c, u, true, c.vol / 100); if (f) { const o = pipEm(c, u); pips.push(peca(o, f[0], f[1], f[2], f[3], f[4], u, o.op, this.lut(c))); } else falta = true; }
    // prepara o que vem a seguir e larga o que já passou
    const usa = new Set([i.a?.c.id, i.b?.c.id, ...pips.map((c) => c.id)]); for (const z of l) if (!usa.has(z.c.id) && z.ini > t && z.ini - t < 2.5) { usa.add(z.c.id); this.fonte(z.c, 0, false); } for (const c of p.pip) if (!usa.has(c.id) && c.ini > t && c.ini - t < 2) { usa.add(c.id); this.fonte(c, 0, false); } for (const [id, e] of this.els) if (!usa.has(id)) { if (!e.v.paused) e.v.pause(); if (e.g) e.g.gain.value = 0; if (performance.now() - e.uso > (this.els.size > 5 ? 600 : 6000)) this.larga(id); }
    if (!falta || a || !i.a) this.cena.desenha({ a, b, tr: b && i.tr, k: i.k, pips, fundo: p.fundo }, t); if (++this.voltas % 120 === 0) this.cena.esquece(usa);
    pintaCima(this.cx, p, t, W, H, this.imgs); for (const s of this.sons) s.g.gain.setTargetAtTime(ganhoSom(p, s.s, t, l), this.ac.currentTime, .02); this.pronto = !falta && ![i.a, i.b].some((z) => z && this.els.get(z.c.id)?.espera); this.quadro?.(t, this.toca);
  }
  vai(t) { const d = duracao(this.projeto()); if (this.toca) this.para(); this.t = lim(t, 0, Math.max(0, d - .001)); this.sujo = true; }
  async comeca() {
    const p = this.projeto(), d = duracao(p); if (!d || this.toca) return; const ac = this.ctx(); await ac.resume(); if (this.t >= d - .05) this.t = 0; const bufs = []; for (const s of p.som) { const x = await F.media(s.m); const b = x && await F.somInteiro(x); if (b) bufs.push([s, b]); } if (!this.vivo || this.toca) return;
    this.t0 = this.t; this.c0 = ac.currentTime + .04; for (const [s, b] of bufs) { const f = s.ini + mapaSom(s); if (f <= this.t) continue; const n = ac.createBufferSource(), g = ac.createGain(); n.buffer = b; g.gain.value = 0; n.connect(g).connect(this.sai); const a = Math.max(0, s.ini - this.t), o = Math.max(0, this.t - s.ini); n.start(this.c0 + a, s.de + o, f - Math.max(this.t, s.ini)); this.sons.push({ s, n, g }); } this.toca = true; this.sujo = true;
  }
  para() { this.toca = false; for (const s of this.sons) { try { s.n.stop(); } catch (e) { /* já parou */ } s.g.disconnect(); } this.sons = []; for (const e of this.els.values()) { e.v.pause(); e.pedido = -1; if (e.g) e.g.gain.value = 0; } this.sujo = true; }
  fecha() { this.vivo = false; this.para(); for (const id of [...this.els.keys()]) this.larga(id); this.ac?.close(); }
}

// ---------- o ficheiro final ----------
/** O som todo do filme, já misturado. */
export async function mistura(p, passo = () => {}, parou = () => false) {
  const l = tempos(p), d = duracao(p), tx = 48000; if (!d) return null; const itens = []; for (const z of l) if (z.c.vol > 0 && z.c.tipo === 'v') itens.push({ c: z.c, ini: z.ini, dur: z.fim - z.ini, g: (t) => ganhoClip(z, t, l) }); for (const c of p.pip) if (c.vol > 0 && c.tipo === 'v') itens.push({ c, ini: c.ini, dur: mapa(c).dur, g: () => c.vol / 100 }); for (const s of p.som) itens.push({ s, ini: s.ini, dur: mapaSom(s), g: (t) => ganhoSom(p, s, t, l) });
  const oc = new OfflineAudioContext(2, Math.ceil(d * tx), tx), lim2 = oc.createDynamicsCompressor(); lim2.threshold.value = -3; lim2.ratio.value = 12; lim2.knee.value = 3; lim2.connect(oc.destination); let ha = false, n = 0;
  for (const i of itens) { if (parou()) throw new Error('parado'); passo(n++ / itens.length); if (i.ini >= d) continue; const x = await F.media((i.c || i.s).m); if (!x || !x.m.som) continue; const o = i.c || i.s; let b = await F.som(x, o.de, o.ate); if (!b) continue; if (i.c && (i.c.vel !== 1 || i.c.cur)) { const m = mapa(i.c); b = F.estica(b, m.dur, (t) => m.fonte(t) - i.c.de); } ha = true; const s = oc.createBufferSource(), g = oc.createGain(); s.buffer = b; const dur = Math.min(i.dur, d - i.ini), q = Math.max(2, Math.ceil(dur * 60)), v = new Float32Array(q); for (let k = 0; k < q; k++) v[k] = i.g(i.ini + dur * k / (q - 1)); g.gain.value = v[0]; g.gain.setValueCurveAtTime(v, i.ini, Math.max(.001, dur)); s.connect(g).connect(lim2); s.start(i.ini, 0, dur); }
  return ha ? oc.startRendering() : null;
}
/** Faz o ficheiro do filme. o = { lado, fps, cod: 'avc'|'hevc', q: 1 a 3 }. Devolve { blob, w, h, cod }. */
export async function exporta(p, o, { Cena, imgs, lut, passo, parou }) {
  const [a, b] = o.prop, W = Math.round((a >= b ? o.lado * a / b : o.lado) / 2) * 2, H = Math.round((a >= b ? o.lado : o.lado * b / a) / 2) * 2, d = duracao(p), l = tempos(p), n = Math.max(1, Math.round(d * o.fps)), cod = await F.codigo(W, H, o.cod); if (!cod) throw new Error('codec');
  for (const c of p.cam) if (c.tipo === 'texto') await letra(c.fonte); const som = await mistura(p, (k) => passo(k * .08), parou), tela = document.createElement('canvas'), cena = new Cena(tela), cima = new OffscreenCanvas(W, H), cx = cima.getContext('2d'); cena.tam(W, H); const al = await F.alvo('filme-' + uid() + '.mp4'), out = new F.MB.Output({ format: new F.MB.Mp4OutputFormat({ fastStart: false }), target: al.t }), taxa = Math.round(W * H * Math.min(o.fps, 45) * [.07, .12, .2][o.q - 1] * (cod === 'avc' ? 1 : .7)), v = new F.MB.CanvasSource(tela, { codec: cod, bitrate: Math.min(1.2e8, taxa), keyFrameInterval: 2 }); out.addVideoTrack(v, { frameRate: o.fps });
  let A = null; if (som) { const ca = await F.MB.getFirstEncodableAudioCodec(['aac', 'opus'], { numberOfChannels: 2, sampleRate: 48000 }); if (ca) { A = new F.MB.AudioBufferSource({ codec: ca, bitrate: 256e3 }); out.addAudioTrack(A); } } await out.start();
  // cada pedaço lê o seu vídeo para a frente, uma só vez
  const leit = new Map(), leitor = async (c, us) => { const x = await F.media(c.m); if (!x) throw new Error('media'); if (x.m.tipo === 'f') { const i = await F.imagemDe(x); return { x, prox: async () => [i, x.m.w, x.m.h, 1] }; } const m = mapa(c), k = Math.min(1, Math.max(W, H) * 1.5 / Math.max(x.m.w, x.m.h)), w = Math.round(x.m.w * k), h = Math.round(x.m.h * k), s = new F.MB.CanvasSink(await F.video(x), { width: w, height: h, fit: 'fill', poolSize: 3 }), it = s.canvasesAtTimestamps(us.map((u) => Math.min(m.fonte(u), x.m.dur - .001))); let ult = null; return { x, prox: async () => { const r = await it.next(); if (r.value) ult = r.value.canvas; return ult && [ult, w, h, r.value ? r.value.timestamp : ult]; }, fecha: () => it.return?.() }; };
  const T = (i) => (i + .5) / o.fps, us = (ini, fim) => { const r = []; for (let i = Math.max(0, Math.ceil(ini * o.fps - .5)); i < n && T(i) < fim; i++) r.push(T(i) - ini); return r; };
  const tira = async (c, ini, fim) => { let q = leit.get(c.id); if (!q) { q = await leitor(c, us(ini, fim)); leit.set(c.id, q); } return [q.x, ...(await q.prox() || [])]; };
  try {
    if (A) { const pe = 48000 * 5; for (let i = 0; i < som.length; i += pe) { const q = new AudioBuffer({ length: Math.min(pe, som.length - i), numberOfChannels: 2, sampleRate: 48000 }); for (let c = 0; c < 2; c++) q.copyToChannel(som.getChannelData(c).subarray(i, i + pe), c); await A.add(q); } A.close(); }
    for (let i = 0; i < n; i++) {
      if (parou()) throw new Error('parado'); const t = T(i), z = noInstante(l, t), poe = async (y) => { if (!y) return null; const [x, s, w, h, ver] = await tira(y.c, y.ini, y.fim); return s ? peca(y.c, x, s, w, h, ver, t - y.ini, 100, lut(y.c)) : null; }; const pa = z.a && t < z.a.fim ? await poe(z.a) : null, pb = await poe(z.b), pips = []; for (const c of p.pip) { const u = t - c.ini, m = mapa(c); if (u < 0 || u >= m.dur) continue; const [x, s, w, h, ver] = await tira(c, c.ini, c.ini + m.dur); const q = pipEm(c, u); if (s) pips.push(peca(q, x, s, w, h, ver, u, q.op, lut(c))); }
      for (const [id, q] of leit) { const y = l.find((e) => e.c.id === id), pp = !y && p.pip.find((c) => c.id === id); if (y ? y.fim < t : pp && pp.ini + mapa(pp).dur < t) { await q.fecha?.(); leit.delete(id); cena.esquece(new Set([...leit.keys(), 'cima'])); } }
      const tem = pintaCima(cx, p, t, W, H, imgs); cena.desenha({ a: pa, b: pb, tr: pb && z.tr, k: z.k, pips, fundo: p.fundo, cima: tem ? cima : null }, t); if (cena.g.isContextLost()) throw new Error('memoria'); await v.add(i / o.fps, 1 / o.fps); if (i % 6 === 0) { passo(.08 + .92 * i / n); await new Promise((r) => setTimeout(r)); }
    }
    await out.finalize();
  } catch (e) { await out.cancel?.().catch(() => {}); await al.larga(); throw e; } finally { for (const q of leit.values()) await q.fecha?.(); cena.fecha(); }
  const f = await al.fim('video/mp4'); return { blob: f, w: W, h: H, cod, larga: al.larga };
}
