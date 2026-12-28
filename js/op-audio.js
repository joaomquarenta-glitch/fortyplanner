// A mesa de som do OPPO: afina o que toca dentro da app (filmes e músicas do telemóvel). Usada pela Sala de cinema e pelo Som.
// Entrada → equalizador → graves → vozes → largura → sala → modo noite → limitador → saída. Funciona com qualquer contexto (os testes usam um sem altifalantes).
export const BANDAS = [32, 64, 125, 250, 500, 1000, 2000, 4000, 8000, 16000];
const Z = () => BANDAS.map(() => 0);
// graves, vozes, sala, noite: 0 a 1. largura: 0 (mono) a 2. ganho em dB.
export const AFINACOES = {
  original: { nome: 'Original', d: 'Sem mexer em nada.', eq: Z(), graves: 0, vozes: 0, largura: 1, sala: 0, noite: 0, ganho: 0 },
  oppo: { nome: 'OPPO', d: 'Para os altifalantes do telemóvel: mais corpo e mais volume.', eq: [-6, -2, 2, 2.5, .5, 0, 1, 1.5, 2, 2], graves: .7, vozes: .2, largura: 1.25, sala: 0, noite: .3, ganho: 3 },
  auscultadores: { nome: 'Auscultadores', d: 'Graves fundos e som mais aberto.', eq: [4, 3.5, 1.5, 0, -1, 0, .5, 1.5, 2, 2.5], graves: 0, vozes: 0, largura: 1.15, sala: 0, noite: 0, ganho: -1 },
  cinema: { nome: 'Cinema', d: 'Uma sala grande à tua volta.', eq: [3, 3, 1.5, 0, -.5, 0, 1, 1, 1.5, 1.5], graves: .35, vozes: .35, largura: 1.4, sala: .32, noite: 0, ganho: 0 },
  vozes: { nome: 'Vozes claras', d: 'Percebe-se tudo o que dizem.', eq: [-6, -5, -3, -1, 0, 1, 2, 1.5, 0, -1], graves: 0, vozes: 1, largura: .85, sala: 0, noite: .5, ganho: 2 },
  noite: { nome: 'Noite', d: 'Sussurros e explosões ao mesmo volume.', eq: [-9, -6, -2, 0, 0, .5, 1.5, .5, 0, 0], graves: 0, vozes: .7, largura: 1, sala: 0, noite: 1, ganho: 0 },
};
const db = (x) => 10 ** (x / 20);

function eco(ctx) { // uma sala inventada: reflexos que se apagam em pouco mais de um segundo
  const n = Math.round(ctx.sampleRate * 1.3), b = ctx.createBuffer(2, n, ctx.sampleRate); let s = 7;
  for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let l = 0; for (let i = 0; i < n; i++) { s = (s * 16807) % 2147483647; const t = i / ctx.sampleRate, w = (s / 1073741823.5 - 1) * Math.exp(-t * 5.2); l += (w - l) * (.75 - .5 * Math.min(1, t)); d[i] = t < .012 ? 0 : l; } }
  return b;
}
export function criaMesa(ctx, saida = ctx.destination) {
  const g = (v = 1) => { const x = ctx.createGain(); x.gain.value = v; return x; };
  const fil = (type, f, q = .7) => { const x = ctx.createBiquadFilter(); x.type = type; x.frequency.value = Math.min(f, ctx.sampleRate / 2 - 100); x.Q.value = q; return x; };
  const comp = (t, r, a, s, k = 6) => { const x = ctx.createDynamicsCompressor(); x.threshold.value = t; x.ratio.value = r; x.attack.value = a; x.release.value = s; x.knee.value = k; return x; };
  const liga = (...n) => n.reduce((a, b) => (a.connect(b), b));
  const entrada = g(); entrada.channelCount = 2; entrada.channelCountMode = 'explicit';
  const eq = BANDAS.map((f, i) => fil(i === 0 ? 'lowshelf' : i === 9 ? 'highshelf' : 'peaking', f, 1.1)); liga(entrada, ...eq); const fimEq = eq[9], soma = g();
  // Graves que um altifalante pequeno não consegue dar: tocam-se os harmónicos deles, e o ouvido completa o resto.
  const ondas = ctx.createWaveShaper(), cv = new Float32Array(1025); for (let i = 0; i < 1025; i++) { const x = i / 512 - 1; cv[i] = Math.tanh(3 * x + .8) - Math.tanh(.8); } ondas.curve = cv; ondas.oversample = '2x';
  const graves = g(0), direto = g(); fimEq.connect(direto).connect(soma); liga(fimEq, fil('lowpass', 120), ondas, fil('highpass', 110), fil('lowpass', 420), graves, soma);
  // Centro e lados: as vozes vivem no centro, o ambiente nos lados.
  const sep = ctx.createChannelSplitter(2), jun = ctx.createChannelMerger(2), M = g(.5), S = g(.5), inv = g(-1), Si = g(-1), voz = fil('peaking', 2600, .8), corpo = fil('peaking', 280, .9), lados = g(1);
  soma.connect(sep); sep.connect(M, 0); sep.connect(M, 1); sep.connect(S, 0); sep.connect(inv, 1); inv.connect(S);
  liga(M, corpo, voz); voz.connect(jun, 0, 0); voz.connect(jun, 0, 1); S.connect(lados); lados.connect(jun, 0, 0); lados.connect(Si); Si.connect(jun, 0, 1);
  const mix = g(), sala = g(0), conv = ctx.createConvolver(); conv.buffer = eco(ctx); jun.connect(mix); liga(jun, fil('highpass', 180), conv, sala, mix);
  const seco = g(1), cmp = comp(-38, 5, .008, .28, 12), apertado = g(0), vol = g(1), lim = comp(-1.5, 20, .002, .12, 0), ver = ctx.createAnalyser(); ver.fftSize = 4096; ver.smoothingTimeConstant = .82;
  mix.connect(seco).connect(vol); liga(mix, cmp, apertado, vol); liga(vol, lim, ver, saida);
  let atual = null;
  function poe(a, ja = false) {
    atual = a; const t = ctx.currentTime, v = (p, x) => (ja ? p.setValueAtTime(x, t) : p.setTargetAtTime(x, t, .03));
    a.eq.forEach((x, i) => v(eq[i].gain, x)); v(graves.gain, a.graves * .9); v(voz.gain, a.vozes * 6); v(corpo.gain, -a.vozes * 3.5); v(lados.gain, a.largura); v(sala.gain, a.sala * .5); v(seco.gain, 1 - a.noite); v(apertado.gain, a.noite * .7);
    v(vol.gain, db(a.ganho));
  }
  // A curva que o equalizador faz, em dB, para desenhar.
  const curva = (fs) => { const t = new Float32Array(fs.length), m = new Float32Array(fs.length), p = new Float32Array(fs.length), f = Float32Array.from(fs); eq.forEach((e) => { e.getFrequencyResponse(f, m, p); m.forEach((x, i) => { t[i] += 20 * Math.log10(Math.max(x, 1e-6)); }); }); return t; };
  return { entrada, saida: ver, analisador: ver, poe, curva, estado: () => atual };
}
let ctx = null; const fontes = new WeakMap();
export function contexto() { if (!ctx) ctx = new AudioContext({ latencyHint: 'playback' }); if (ctx.state !== 'running') ctx.resume().catch(() => {}); return ctx; }
// Liga um <video> ou <audio> a uma mesa. O elemento só se pode ligar uma vez, por isso a mesa fica com ele.
export function mesaDe(el) { if (!fontes.has(el)) { const c = contexto(), m = criaMesa(c); c.createMediaElementSource(el).connect(m.entrada); fontes.set(el, m); } contexto(); return fontes.get(el); }
export const largaMesa = (el) => { const m = fontes.get(el); if (m) { m.analisador.disconnect(); fontes.delete(el); } };
const LS = 'fp-op-som';
export const lerSom = () => { try { const v = JSON.parse(localStorage.getItem(LS) || 'null'); if (v && Array.isArray(v.a?.eq) && v.a.eq.length === 10) return v; } catch { /* volta ao princípio */ } return { id: 'oppo', a: structuredClone(AFINACOES.oppo) }; };
export const guardaSom = (v) => { try { localStorage.setItem(LS, JSON.stringify(v)); } catch { /* sem espaço */ } };
