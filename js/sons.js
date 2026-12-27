// Sons para relaxar. A natureza são gravações reais (pasta sons/, feitas com tools/sons.py; origem em sons/CREDITOS.md);
// as taças, os ruídos e as ondas alfa são gerados no aparelho. guardaSons() deixa as gravações prontas para usar sem internet.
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

// ---------- gravações ----------
const MARGEM = 0.25; // sobra em cada ponta do ficheiro, igual à do tools/sons.py: repete-se só o miolo e não se ouve o corte
const NATUREZA = ['chuva', 'trovoada', 'mar', 'vento', 'lareira', 'passaros', 'grilos'];
const gravados = {}; // id → promessa do som já descodificado
const endereco = (id) => new URL(`../sons/${id}.mp3`, import.meta.url).href;
function gravado(id) {
  if (!gravados[id]) {
    gravados[id] = fetch(endereco(id)).then((r) => { if (!r.ok) throw new Error('som ' + r.status); return r.arrayBuffer(); }).then((b) => audio().decodeAudioData(b));
    gravados[id].catch(() => { delete gravados[id]; }); // sem rede: volta a tentar da próxima vez
  }
  return gravados[id];
}
function gravacao(id) {
  return (out, falhou) => {
    let s = null, vivo = true;
    gravado(id).then((b) => {
      if (!vivo) return;
      s = audio().createBufferSource(); s.buffer = b; s.loop = true; s.loopStart = MARGEM; s.loopEnd = MARGEM + Math.round(b.duration - 2 * MARGEM); // o miolo dura segundos certos; o MP3 pode trazer uns milésimos a mais
      s.connect(out); s.start(0, MARGEM);
    }).catch(() => { if (vivo) falhou(); });
    // liberta a memória: um som descodificado ocupa dezenas de MB, e o ficheiro fica guardado no aparelho
    return () => { vivo = false; delete gravados[id]; if (s) s.stop(); };
  };
}
// Traz as gravações para o aparelho (o sw.js guarda-as), uma de cada vez para não atrapalhar o resto.
let aGuardar = false;
export async function guardaSons() {
  if (aGuardar || !navigator.serviceWorker?.controller || navigator.connection?.saveData) return;
  aGuardar = true;
  try { for (const id of NATUREZA) if (!await caches.match(endereco(id))) await (await fetch(endereco(id))).arrayBuffer(); } catch (e) { aGuardar = false; /* sem rede: fica para a próxima visita */ }
}

// Cada receita liga-se a 'out' e devolve uma função para parar.
const RECEITAS = {
  chuva: gravacao('chuva'), trovoada: gravacao('trovoada'), mar: gravacao('mar'), vento: gravacao('vento'), lareira: gravacao('lareira'), passaros: gravacao('passaros'), grilos: gravacao('grilos'),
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
  ['chuva', 'Chuva'], ['trovoada', 'Trovoada ao longe'], ['mar', 'Mar'], ['vento', 'Vento'], ['lareira', 'Lareira'], ['passaros', 'Pássaros'], ['grilos', 'Grilos'], ['tacas', 'Taças tibetanas'], ['rosa', 'Ruído rosa'], ['grave', 'Ruído grave'], ['binaural', 'Ondas alfa (auscultadores)']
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
  const stop = RECEITAS[id](g, () => {
    if (ativos.get(id)?.g !== g) return;
    ativos.delete(id); g.disconnect(); window.dispatchEvent(new CustomEvent('fp-som-falhou', { detail: id }));
  });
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
