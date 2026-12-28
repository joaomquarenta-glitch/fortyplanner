// Sons do corpo em 3D, feitos no momento (sem ficheiros). Desligam-se no botão do som, e o aparelho lembra-se.
let ctx = null, sai = null;
export const somOn = () => localStorage.getItem('fp-corpo-som') !== '0';
export const mudaSom = () => { localStorage.setItem('fp-corpo-som', somOn() ? '0' : '1'); return somOn(); };
function prepara() {
  if (!somOn()) return null;
  try {
    if (!ctx) { ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' }); const c = ctx.createDynamicsCompressor(); sai = ctx.createGain(); sai.gain.value = .5; sai.connect(c).connect(ctx.destination); }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  } catch (e) { return null; }
}
function nota(f0, f1, t, dur, vol, { tipo = 'sine', pan = 0 } = {}) {
  const o = ctx.createOscillator(), g = ctx.createGain(), p = ctx.createStereoPanner(), a = ctx.currentTime + t;
  o.type = tipo; o.frequency.setValueAtTime(f0, a); o.frequency.exponentialRampToValueAtTime(f1, a + dur); p.pan.value = pan;
  g.gain.setValueAtTime(.0001, a); g.gain.exponentialRampToValueAtTime(vol, a + Math.min(.03, dur / 4)); g.gain.exponentialRampToValueAtTime(.0001, a + dur);
  o.connect(g).connect(p).connect(sai); o.start(a); o.stop(a + dur + .05);
}
function sopro(t, dur, de, ate, vol, pan = [0, 0]) {
  const n = Math.ceil(ctx.sampleRate * dur), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), p = ctx.createStereoPanner(), a = ctx.currentTime + t; s.buffer = b; f.type = 'bandpass'; f.Q.value = 2.5;
  f.frequency.setValueAtTime(de, a); f.frequency.exponentialRampToValueAtTime(ate, a + dur); g.gain.setValueAtTime(.0001, a); g.gain.exponentialRampToValueAtTime(vol, a + dur * .4); g.gain.exponentialRampToValueAtTime(.0001, a + dur);
  p.pan.setValueAtTime(pan[0], a); p.pan.linearRampToValueAtTime(pan[1], a + dur); s.connect(f).connect(g).connect(p).connect(sai); s.start(a);
}
export function som(qual) {
  if (!prepara()) return;
  try {
    if (qual === 'abre') { sopro(0, .9, 300, 2600, .16, [-.4, .3]); nota(196, 392, 0, .7, .1); nota(784, 784, .55, .9, .06, { pan: .2 }); nota(1175, 1175, .66, 1.1, .035, { pan: -.2 }); }
    else if (qual === 'fecha') { sopro(0, .6, 2200, 260, .12, [.3, -.3]); nota(392, 196, 0, .5, .07); }
    else if (qual === 'scanner') { sopro(0, 1.7, 420, 1500, .13, [0, 0]); for (let i = 0; i < 6; i++) nota(660 + i * 55, 660 + i * 55, i * .26, .12, .03, { pan: i % 2 ? .3 : -.3 }); }
    else nota(880, 660, 0, .09, .07);
  } catch (e) { /* sem som */ }
}
