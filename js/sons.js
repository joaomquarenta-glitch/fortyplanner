// Sons para relaxar, gerados no próprio aparelho com Web Audio (sem ficheiros, funcionam sem internet).
// mistura: cada som tem o seu volume; tocar(id, vol) / parar(id) / pararTudo(fade) / sino() / tom().
let ctx = null, master = null;
const ativos = new Map(); // id → { g, stop }
const buffers = {};

function audio() {
  if (!ctx) {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = 0.9;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 3;
    master.connect(comp); comp.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function ruido(tipo) {
  if (buffers[tipo]) return buffers[tipo];
  const c = audio(); const n = c.sampleRate * 6; const b = c.createBuffer(2, n, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = b.getChannelData(ch);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, last = 0;
    for (let i = 0; i < n; i++) {
      const w = Math.random() * 2 - 1;
      if (tipo === 'rosa') { b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.969 * b2 + w * 0.153852; b3 = 0.8665 * b3 + w * 0.3104856; b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898; d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11; b6 = w * 0.115926; }
      else if (tipo === 'grave') { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; }
      else d[i] = w * 0.5;
    }
    // junta o fim ao início para o laço não estalar
    for (let i = 0; i < 2000; i++) { const k = i / 2000; d[n - 2000 + i] = d[n - 2000 + i] * (1 - k) + d[i] * k; }
  }
  return (buffers[tipo] = b);
}
function fonteRuido(tipo) { const s = audio().createBufferSource(); s.buffer = ruido(tipo); s.loop = true; s.loopStart = 0.05; s.start(0, Math.random() * 5); return s; }
function lfo(freq, amp, alvo, base = 0) {
  const c = audio(); const o = c.createOscillator(); const g = c.createGain(); o.frequency.value = freq; g.gain.value = amp; o.connect(g); g.connect(alvo); if (base) alvo.value = base; o.start(); return o;
}
const filtro = (tipo, f, q = 0.7) => { const x = audio().createBiquadFilter(); x.type = tipo; x.frequency.value = f; x.Q.value = q; return x; };
const ganho = (v) => { const g = audio().createGain(); g.gain.value = v; return g; };

// Cada receita liga-se a 'out' e devolve uma função para parar.
const RECEITAS = {
  chuva(out) {
    const s = fonteRuido('rosa'); const hp = filtro('highpass', 500); const lp = filtro('lowpass', 7000); const g = ganho(0.5);
    s.connect(hp); hp.connect(lp); lp.connect(g); g.connect(out);
    const s2 = fonteRuido('grave'); const g2 = ganho(0.25); const lp2 = filtro('lowpass', 400); s2.connect(lp2); lp2.connect(g2); g2.connect(out);
    let vivo = true;
    const gota = () => {
      if (!vivo) return; const c = audio(); const t = c.currentTime;
      const n = fonteRuido('branco'); const bp = filtro('bandpass', 2500 + Math.random() * 3500, 8); const gg = ganho(0); const p = c.createStereoPanner ? c.createStereoPanner() : null;
      n.connect(bp); bp.connect(gg); if (p) { p.pan.value = Math.random() * 2 - 1; gg.connect(p); p.connect(out); } else gg.connect(out);
      gg.gain.setValueAtTime(0, t); gg.gain.linearRampToValueAtTime(0.25 + Math.random() * 0.35, t + 0.004); gg.gain.exponentialRampToValueAtTime(0.0001, t + 0.05 + Math.random() * 0.06);
      n.stop(t + 0.15); setTimeout(gota, 30 + Math.random() * 140);
    };
    gota();
    return () => { vivo = false; s.stop(); s2.stop(); };
  },
  mar(out) {
    const s = fonteRuido('grave'); const s2 = fonteRuido('rosa'); const lp = filtro('lowpass', 600); const g = ganho(0.15); const g2 = ganho(0.25);
    s.connect(g2); s2.connect(lp); lp.connect(g); g2.connect(g); g.connect(out);
    const o1 = lfo(1 / 9, 500, lp.frequency, 700); const o2 = lfo(1 / 9, 0.35, g.gain, 0.45);
    return () => { s.stop(); s2.stop(); o1.stop(); o2.stop(); };
  },
  vento(out) {
    const s = fonteRuido('rosa'); const bp = filtro('bandpass', 500, 1.2); const g = ganho(0.6);
    s.connect(bp); bp.connect(g); g.connect(out);
    const o1 = lfo(1 / 13, 280, bp.frequency, 520); const o2 = lfo(1 / 7, 0.3, g.gain, 0.6); const o3 = lfo(1 / 3.3, 70, bp.frequency);
    return () => { s.stop(); o1.stop(); o2.stop(); o3.stop(); };
  },
  lareira(out) {
    const s = fonteRuido('grave'); const lp = filtro('lowpass', 900); const g = ganho(0.5); s.connect(lp); lp.connect(g); g.connect(out);
    const o = lfo(1 / 2.7, 0.12, g.gain, 0.5);
    let vivo = true;
    const estalo = () => {
      if (!vivo) return; const c = audio(); const t = c.currentTime; const n = fonteRuido('branco'); const hp = filtro('highpass', 1200 + Math.random() * 2500); const gg = ganho(0);
      n.connect(hp); hp.connect(gg); gg.connect(out);
      gg.gain.setValueAtTime(0.5 + Math.random() * 0.5, t); gg.gain.exponentialRampToValueAtTime(0.0001, t + 0.008 + Math.random() * 0.03); n.stop(t + 0.06);
      setTimeout(estalo, Math.random() < 0.25 ? 20 + Math.random() * 60 : 120 + Math.random() * 700);
    };
    estalo();
    return () => { vivo = false; s.stop(); o.stop(); };
  },
  tacas(out) {
    let vivo = true; const notas = [196, 220, 261.6, 293.7, 329.6, 392];
    const toca = () => { if (!vivo) return; taca(out, notas[Math.floor(Math.random() * notas.length)], 0.18); setTimeout(toca, 7000 + Math.random() * 9000); };
    const d = audio().createOscillator(); const dg = ganho(0.03); d.frequency.value = 98; d.connect(dg); dg.connect(out); d.start();
    const d2 = audio().createOscillator(); d2.frequency.value = 98.6; d2.connect(dg); d2.start();
    toca();
    return () => { vivo = false; d.stop(); d2.stop(); };
  },
  rosa(out) { const s = fonteRuido('rosa'); const g = ganho(0.55); s.connect(g); g.connect(out); return () => s.stop(); },
  grave(out) { const s = fonteRuido('grave'); const g = ganho(0.6); s.connect(g); g.connect(out); return () => s.stop(); },
  binaural(out) {
    const c = audio(); const m = c.createChannelMerger(2); const l = c.createOscillator(); const r = c.createOscillator(); l.frequency.value = 200; r.frequency.value = 210;
    const gl = ganho(0.12), gr = ganho(0.12); l.connect(gl); r.connect(gr); gl.connect(m, 0, 0); gr.connect(m, 0, 1); m.connect(out); l.start(); r.start();
    return () => { l.stop(); r.stop(); };
  }
};
export const SONS = [
  ['chuva', 'Chuva'], ['mar', 'Mar'], ['vento', 'Vento'], ['lareira', 'Lareira'], ['tacas', 'Taças tibetanas'], ['rosa', 'Ruído rosa'], ['grave', 'Ruído grave'], ['binaural', 'Ondas alfa (auscultadores)']
];

function taca(out, f, vol = 0.2) {
  const c = audio(); const t = c.currentTime;
  [[1, 1], [2.76, 0.45], [5.4, 0.22], [8.93, 0.1]].forEach(([k, a]) => {
    const o = c.createOscillator(); const g = c.createGain(); o.type = 'sine'; o.frequency.value = f * k; o.detune.value = (Math.random() - 0.5) * 8;
    o.connect(g); g.connect(out); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol * a, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 9 / Math.sqrt(k));
    o.start(t); o.stop(t + 10);
  });
}

export function tocar(id, vol = 0.6) {
  const c = audio();
  if (ativos.has(id)) { volume(id, vol); return; }
  const g = c.createGain(); g.gain.value = 0; g.connect(master);
  const stop = RECEITAS[id](g);
  g.gain.setTargetAtTime(vol, c.currentTime, 0.6);
  ativos.set(id, { g, stop, vol });
}
export function volume(id, vol) { const a = ativos.get(id); if (!a) return; a.vol = vol; a.g.gain.setTargetAtTime(vol, audio().currentTime, 0.15); }
export function parar(id, fade = 0.8) {
  const a = ativos.get(id); if (!a) return; ativos.delete(id);
  a.g.gain.setTargetAtTime(0, audio().currentTime, fade / 3);
  setTimeout(() => { try { a.stop(); } catch (e) { /* já parado */ } a.g.disconnect(); }, fade * 1500 + 200);
}
export function pararTudo(fade = 1.5) { [...ativos.keys()].forEach((id) => parar(id, fade)); }
export const aTocar = () => [...ativos.entries()].map(([id, a]) => [id, a.vol]);
export function sino(vol = 0.35) { audio(); taca(master, 523.25, vol); }
// Tom suave para acompanhar a respiração: sobe ao inspirar, desce ao expirar.
export function tom(tipo, seg) {
  const c = audio(); const t = c.currentTime; const o = c.createOscillator(); const g = c.createGain(); const lp = filtro('lowpass', 900);
  o.type = 'sine'; const [f0, f1] = tipo === 'in' ? [196, 293.7] : tipo === 'out' ? [293.7, 196] : [246.9, 246.9];
  o.frequency.setValueAtTime(f0, t); o.frequency.linearRampToValueAtTime(f1, t + seg);
  o.connect(lp); lp.connect(g); g.connect(master);
  const v = tipo === 'hold' ? 0.025 : 0.06;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + Math.min(0.8, seg / 3)); g.gain.setValueAtTime(v, t + seg - Math.min(0.8, seg / 3)); g.gain.linearRampToValueAtTime(0, t + seg);
  o.start(t); o.stop(t + seg + 0.05);
}
