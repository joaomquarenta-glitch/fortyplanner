// Som: toca as músicas guardadas no telemóvel pela mesa de som (op-audio.js), com equalizador, desenho do som e testes aos altifalantes.
import { icon } from './icones.js';
import { vibra, vibraOn } from './toque.js';
import { AFINACOES, BANDAS, lerSom, guardaSom, mesaDe, largaMesa, contexto } from './op-audio.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const tempo = (s) => { s = Math.max(0, Math.floor(s || 0)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
const hz = (f) => (f >= 1000 ? f / 1000 + ' k' : String(f));

// Um compasso feito aqui, para se ouvir logo a diferença entre afinações: bombo, baixo, pratos, acordes e um eco dos dois lados.
export async function demonstracao(taxa = 48000) {
  const bpm = 96, t4 = 60 / bpm, dur = t4 * 16, c = new OfflineAudioContext(2, Math.round(taxa * dur), taxa), fim = c.createDynamicsCompressor(); fim.threshold.value = -10; fim.connect(c.destination);
  const nota = (tipo, f, t, d, v, pan = 0, corte = 0) => { const o = c.createOscillator(), g = c.createGain(), p = c.createStereoPanner(); o.type = tipo; o.frequency.value = f; p.pan.value = pan; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .012); g.gain.exponentialRampToValueAtTime(.0005, t + d); let s = o; if (corte) { const l = c.createBiquadFilter(); l.type = 'lowpass'; l.frequency.setValueAtTime(corte * 3, t); l.frequency.exponentialRampToValueAtTime(corte, t + d); s = o.connect(l); } s.connect(g).connect(p).connect(fim); o.start(t); o.stop(Math.min(dur, t + d)); return o; };
  const ruido = c.createBuffer(1, taxa / 2, taxa); { const d = ruido.getChannelData(0); let s = 11; for (let i = 0; i < d.length; i++) { s = (s * 16807) % 2147483647; d[i] = s / 1073741823.5 - 1; } }
  const sopro = (t, d, v, tipo, f, pan = 0) => { const b = c.createBufferSource(), g = c.createGain(), l = c.createBiquadFilter(), p = c.createStereoPanner(); b.buffer = ruido; l.type = tipo; l.frequency.value = f; p.pan.value = pan; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0005, t + d); b.connect(l).connect(g).connect(p).connect(fim); b.start(t); b.stop(Math.min(dur, t + d)); };
  const baixo = [55, 43.65, 65.41, 49], acorde = [[220, 261.63, 329.63, 493.88], [174.61, 220, 261.63, 329.63], [261.63, 329.63, 392, 493.88], [196, 246.94, 293.66, 440]];
  for (let k = 0; k < 16; k++) {
    const t = k * t4, b = Math.floor(k / 4);
    { const o = nota('sine', 48, t, .42, .85); o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(48, t + .09); }
    if (k % 2) sopro(t, .2, .28, 'bandpass', 1900);
    for (let q = 0; q < 4; q++) sopro(t + q * t4 / 4, q === 2 ? .12 : .045, q % 2 ? .05 : .1, 'highpass', 8200, q % 2 ? .5 : -.35);
    for (const q of [0, .75, 1.5]) if (k % 2 === 0) nota('sawtooth', baixo[b], t + q * t4, t4 * .7, .32, 0, 260);
    if (k % 4 === 0) acorde[b].forEach((f, i) => { nota('triangle', f, t, t4 * 3.6, .085, i % 2 ? .7 : -.7); nota('sine', f * 2.003, t, t4 * 3, .03, i % 2 ? -.8 : .8); });
    nota('sine', acorde[b][(k * 3) % 4] * 4, t + t4 / 2, .5, .055, k % 2 ? .85 : -.85);
  }
  return c.startRendering();
}
function wav(b) {
  const n = b.length, a = b.getChannelData(0), z = b.getChannelData(1), v = new DataView(new ArrayBuffer(44 + n * 4)), T = (o, s) => [...s].forEach((x, i) => v.setUint8(o + i, x.charCodeAt(0)));
  T(0, 'RIFF'); v.setUint32(4, 36 + n * 4, true); T(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 2, true); v.setUint32(24, b.sampleRate, true); v.setUint32(28, b.sampleRate * 4, true); v.setUint16(32, 4, true); v.setUint16(34, 16, true); T(36, 'data'); v.setUint32(40, n * 4, true);
  const q = (x) => Math.max(-32768, Math.min(32767, Math.round(x * 32767))); for (let i = 0; i < n; i++) { v.setInt16(44 + i * 4, q(a[i]), true); v.setInt16(46 + i * 4, q(z[i]), true); }
  return new Blob([v.buffer], { type: 'audio/wav' });
}
const VIBRA = [['Batida', [30, 270, 30, 270, 60, 240]], ['Coração', [40, 110, 70, 620, 40, 110, 70]], ['Chuva', [6, 40, 9, 70, 5, 30, 12, 90, 6, 50, 8, 35, 10, 60, 5]], ['Motor', [400]], ['Teclas', [8, 120, 8, 120, 8, 120, 8]]];

export function paginaSom(el, { toast, ocupa }) {
  let so = lerSom(), fila = [], n = -1, vivo = true, raf = 0, mesa = null, sons = [], relogio = 0; const urls = new Set(), audio = new Audio(); audio.preload = 'auto';
  el.innerHTML = `<section class="card op-toc"><canvas class="op-vis" aria-hidden="true"></canvas><div class="op-toc-b"><div class="op-agora"><b>Escolhe uma música do telemóvel</b><small>ou ouve o exemplo</small></div>
      <div class="op-tempo"><span data-t="a">0:00</span><input type="range" min="0" max="1000" value="0" aria-label="Lugar na música" disabled><span data-t="z">0:00</span></div>
      <div class="op-bots"><button class="op-b" data-m="antes" aria-label="Anterior" disabled>${icon('anterior')}</button><button class="op-b op-toca" data-m="toca" aria-label="Tocar">${icon('play')}</button><button class="op-b" data-m="depois" aria-label="Seguinte" disabled>${icon('seguinte')}</button><button class="op-b op-t" data-m="ab" aria-pressed="false">Ouvir sem melhorias</button></div>
      <div class="gd-lin"><button class="btn" data-m="abrir">Escolher músicas</button><button class="btn ghost" data-m="exemplo">Ouvir um exemplo</button></div></div><input type="file" accept="audio/*,.flac,.m4a,.opus,.ogg" multiple hidden></section>
    <div class="op-lado"><section class="card sd-panel"><h2 class="card-title">Afinação</h2><div class="op-fichas" data-l="af"></div><p class="op-p" data-l="d"></p><div class="op-regs"></div></section>
    <section class="card sd-panel"><h2 class="card-title">Equalizador</h2><canvas class="op-curva" aria-hidden="true"></canvas><div class="op-eq">${BANDAS.map((f, i) => `<label><input type="range" min="-12" max="12" step="0.5" data-eq="${i}" aria-label="${f} hertz"><span>${hz(f)}</span></label>`).join('')}</div></section></div>
    <section class="card sd-panel" data-l="fila" hidden><h2 class="card-title">A tua lista</h2><ol class="op-fila"></ol></section>
    <section class="op-tres"><article class="card"><h3>Altifalantes</h3><p>Um som de cada lado. Com o telemóvel deitado, ouve-se bem de onde vem.</p><div class="gd-lin"><button class="btn ghost" data-m="esq">Esquerdo</button><button class="btn ghost" data-m="dir">Direito</button><button class="btn ghost" data-m="volta">À volta</button></div></article>
      <article class="card"><h3>Até onde ouves</h3><p>Sobe dos 40 aos 18&nbsp;000 hertz em doze segundos. Começa com o volume baixo.</p><div class="gd-lin"><button class="btn ghost" data-m="sobe">Começar</button><b class="op-hz" role="status"></b></div></article>
      <article class="card"><h3>Vibração</h3><p>O motor do teu OPPO é dos grandes. Sente a diferença.</p><div class="gd-lin">${VIBRA.map(([k], i) => `<button class="chip" data-vib="${i}">${k}</button>`).join('')}</div></article></section>
    <section class="card sd-panel"><h2 class="card-title">Para o Spotify e o YouTube</h2><p class="op-p">Esta afinação só vale para o que toca aqui. O Android não deixa uma página mexer no som das outras apps. Para essas, procura os efeitos de som nas Definições do telemóvel. Com auscultadores Bluetooth que tenham LDAC, liga-o nas opções deles.</p></section>`;
  const $ = (s) => el.querySelector(s), faixa = $('.op-tempo input'), vis = $('.op-vis'), cur = $('.op-curva');
  const liga = () => { mesa = mesaDe(audio); mesa.poe(semAB ? AFINACOES.original : so.a, true); return mesa; };
  let semAB = false;
  const aplica = () => { if (mesa) mesa.poe(semAB ? AFINACOES.original : so.a); curva(); };

  // ---------- afinação ----------
  const REG = [['graves', 'Graves', 0, 1], ['vozes', 'Vozes', 0, 1], ['largura', 'Largura', 0, 2], ['sala', 'Sala', 0, 1], ['noite', 'Modo noite', 0, 1], ['ganho', 'Volume extra', -6, 9]];
  function pintaAf(tudo = true) {
    $('[data-l=af]').innerHTML = Object.entries(AFINACOES).map(([k, x]) => `<button class="chip${k === so.id ? ' on' : ''}" aria-pressed="${k === so.id}" data-af="${k}">${x.nome}</button>`).join('');
    $('[data-l=d]').textContent = AFINACOES[so.id]?.d || 'A tua afinação.';
    if (tudo) $('.op-regs').innerHTML = REG.map(([k, t, a, z]) => `<label class="op-reg"><span>${t}</span><input type="range" min="${a}" max="${z}" step="0.01" value="${so.a[k]}" data-r="${k}" style="--v:${(so.a[k] - a) / (z - a)}"></label>`).join('');
    el.querySelectorAll('[data-eq]').forEach((i) => { i.value = so.a.eq[i.dataset.eq]; i.style.setProperty('--v', (Number(i.value) + 12) / 24); }); curva();
  }
  // A curva desenha-se com as contas da própria mesa. Antes de haver mesa, usa-se uma de ensaio, sem som.
  let ensaio = null;
  function curva() {
    const c = cur, w = c.clientWidth, h = c.clientHeight, k = Math.min(3, devicePixelRatio || 1); if (!w) return; c.width = w * k; c.height = h * k; const x = c.getContext('2d'), cor = getComputedStyle(el); x.scale(k, k);
    if (!ensaio) { const oc = new OfflineAudioContext(2, 1, 48000); ensaio = BANDAS.map((f, i) => { const b = oc.createBiquadFilter(); b.type = i === 0 ? 'lowshelf' : i === 9 ? 'highshelf' : 'peaking'; b.frequency.value = f; b.Q.value = 1.1; return b; }); }
    const N = 160, fs = Float32Array.from({ length: N }, (_, i) => 20 * 1000 ** (i / (N - 1))), t = new Float32Array(N), m = new Float32Array(N), p = new Float32Array(N); ensaio.forEach((b, i) => { b.gain.value = so.a.eq[i]; b.getFrequencyResponse(fs, m, p); m.forEach((v, j) => { t[j] += 20 * Math.log10(Math.max(v, 1e-6)); }); });
    const Y = (d) => h / 2 - d / 15 * (h / 2 - 6); x.strokeStyle = cor.getPropertyValue('--line'); x.lineWidth = 1; for (const d of [-12, 0, 12]) { x.beginPath(); x.moveTo(0, Y(d)); x.lineTo(w, Y(d)); x.stroke(); }
    const ac = cor.getPropertyValue('--accent').trim(); x.beginPath(); t.forEach((d, i) => x[i ? 'lineTo' : 'moveTo'](i / (N - 1) * w, Y(d))); x.lineWidth = 3; x.lineJoin = 'round'; x.strokeStyle = ac; x.stroke(); x.lineTo(w, Y(0)); x.lineTo(0, Y(0)); x.globalAlpha = .16; x.fillStyle = ac; x.fill();
  }

  // ---------- tocar ----------
  function botoes() { const p = $('[data-m=toca]'); p.innerHTML = icon(audio.paused ? 'play' : 'pausa'); p.setAttribute('aria-label', audio.paused ? 'Tocar' : 'Pausa'); $('[data-m=antes]').disabled = n <= 0; $('[data-m=depois]').disabled = n >= fila.length - 1; faixa.disabled = n < 0; ocupa(!audio.paused); if (!audio.paused && !raf) raf = requestAnimationFrame(desenha); }
  function toca(i) { if (!fila[i]) return; n = i; audio.src = fila[i].url; audio.loop = !!fila[i].volta; liga(); audio.play().catch(() => toast('O telemóvel não consegue ler este ficheiro.')); $('.op-agora').innerHTML = `<b>${esc(fila[i].nome)}</b><small>${fila.length > 1 ? `${i + 1} de ${fila.length}` : fila[i].volta ? 'Feito aqui, para comparares as afinações' : 'Do teu telemóvel'}</small>`; pintaFila(); if ('mediaSession' in navigator) try { navigator.mediaSession.metadata = new MediaMetadata({ title: fila[i].nome, artist: 'O meu OPPO' }); navigator.mediaSession.setActionHandler('nexttrack', fila[i + 1] ? () => toca(n + 1) : null); navigator.mediaSession.setActionHandler('previoustrack', i ? () => toca(n - 1) : null); } catch { /* sem comandos no ecrã bloqueado */ } }
  const pintaFila = () => { $('[data-l=fila]').hidden = fila.length < 2; $('.op-fila').innerHTML = fila.length < 2 ? '' : fila.map((f, i) => `<li><button data-i="${i}"${i === n ? ' aria-current="true"' : ''}>${esc(f.nome)}</button></li>`).join(''); };
  const limpaUrls = () => { urls.forEach((u) => URL.revokeObjectURL(u)); urls.clear(); };
  const novo = (l) => { audio.pause(); limpaUrls(); fila = l; l.forEach((x) => urls.add(x.url)); toca(0); };
  async function exemplo() { contexto(); const b = await demonstracao(); if (vivo) novo([{ nome: 'Exemplo', url: URL.createObjectURL(wav(b)), volta: true }]); }
  audio.addEventListener('play', botoes); audio.addEventListener('pause', botoes); audio.addEventListener('ended', () => { if (n < fila.length - 1) toca(n + 1); }); audio.addEventListener('error', () => { if (vivo && audio.src && n >= 0) { toast('O telemóvel não consegue ler este ficheiro.'); if (n < fila.length - 1) toca(n + 1); } });
  let puxa = false; faixa.addEventListener('input', () => { puxa = true; if (audio.duration) audio.currentTime = faixa.value / 1000 * audio.duration; }); faixa.addEventListener('change', () => { puxa = false; });
  audio.addEventListener('timeupdate', () => { const d = audio.duration || 0; $('[data-t=a]').textContent = tempo(audio.currentTime); $('[data-t=z]').textContent = tempo(d); if (!puxa) faixa.value = d ? audio.currentTime / d * 1000 : 0; faixa.style.setProperty('--v', d ? audio.currentTime / d : 0); });

  // ---------- o desenho do som ----------
  // Barras de graves a agudos, espelhadas a partir do centro, com um rasto que cai devagar. Uma vez por cada atualização do ecrã.
  const NB = 56, alt = new Float32Array(NB), rasto = new Float32Array(NB); let bins = null, antes = 0;
  function desenha(t = performance.now()) {
    raf = 0; if (!vivo) return; const dt = Math.min(.05, (t - antes) / 1000 || .016); antes = t; const w = vis.clientWidth, h = vis.clientHeight, k = Math.min(3, devicePixelRatio || 1); if (vis.width !== Math.round(w * k) || vis.height !== Math.round(h * k)) { vis.width = Math.round(w * k); vis.height = Math.round(h * k); }
    const x = vis.getContext('2d'); x.setTransform(k, 0, 0, k, 0, 0); x.clearRect(0, 0, w, h); let soma = 0; const a = mesa?.analisador; if (a) { bins ||= new Float32Array(a.frequencyBinCount); a.getFloatFrequencyData(bins); }
    const passo = w / (NB * 2), larg = Math.max(2, passo * .62), meio = h * .62;
    for (let i = 0; i < NB; i++) {
      let v = 0; if (a && !audio.paused) { const f0 = 35 * 400 ** (i / NB), f1 = 35 * 400 ** ((i + 1) / NB), hzb = a.context.sampleRate / a.fftSize; let m = -120; for (let b = Math.floor(f0 / hzb); b <= Math.ceil(f1 / hzb) && b < bins.length; b++) m = Math.max(m, bins[b]); v = Math.min(1, Math.max(0, (m + 86 + i * .28) / 66)); v = v ** 1.5; }
      alt[i] += (v - alt[i]) * Math.min(1, dt * (v > alt[i] ? 34 : 11)); rasto[i] = Math.max(alt[i], rasto[i] - dt * .42); soma += alt[i] + rasto[i];
      const cor = `hsl(${190 + i / NB * 120} 92% ${58 + alt[i] * 14}%)`; for (const l of [-1, 1]) { const cx = w / 2 + l * (i + .5) * passo, y = Math.max(2, alt[i] * meio * .94); x.fillStyle = cor; x.globalAlpha = 1; x.beginPath(); x.roundRect(cx - larg / 2, meio - y, larg, y, larg / 2); x.fill(); x.globalAlpha = .2; x.beginPath(); x.roundRect(cx - larg / 2, meio + 5, larg, y * .42, larg / 2); x.fill(); x.globalAlpha = .75; x.fillRect(cx - larg / 2, meio - rasto[i] * meio * .94 - 5, larg, 2); }
    }
    x.globalAlpha = 1; if ((!audio.paused || soma > .3) && !document.hidden) raf = requestAnimationFrame(desenha);
  }

  // ---------- testes ----------
  const cala = () => { sons.splice(0).forEach((o) => { try { o.stop(); } catch { /* já parou */ } }); clearInterval(relogio); relogio = 0; const b = $('[data-m=sobe]'); if (b) { b.textContent = 'Começar'; $('.op-hz').textContent = ''; } };
  function lado(p, volta) { cala(); audio.pause(); const c = contexto(), t = c.currentTime + .05; [0, .28, .56, ...(volta ? [.84, 1.12, 1.4, 1.68, 1.96] : [])].forEach((d, i) => { const o = c.createOscillator(), g = c.createGain(), s = c.createStereoPanner(); o.type = 'triangle'; o.frequency.value = [523.25, 659.25, 783.99, 1046.5][i % 4]; s.pan.value = volta ? Math.cos(i / 7 * Math.PI) * -1 : p; g.gain.setValueAtTime(0, t + d); g.gain.linearRampToValueAtTime(.4, t + d + .02); g.gain.exponentialRampToValueAtTime(.001, t + d + .5); o.connect(g).connect(s).connect(c.destination); o.start(t + d); o.stop(t + d + .52); sons.push(o); }); }
  function sobe() { if (relogio) { cala(); return; } cala(); audio.pause(); const c = contexto(), o = c.createOscillator(), g = c.createGain(), t = c.currentTime + .05, D = 12; o.frequency.setValueAtTime(40, t); o.frequency.exponentialRampToValueAtTime(18000, t + D); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.18, t + .3); g.gain.setValueAtTime(.18, t + D - .2); g.gain.linearRampToValueAtTime(0, t + D); o.connect(g).connect(c.destination); o.start(t); o.stop(t + D); o.onended = () => { if (vivo && relogio) cala(); }; sons.push(o); $('[data-m=sobe]').textContent = 'Parar'; relogio = setInterval(() => { const q = Math.max(0, Math.min(1, (c.currentTime - t) / D)); $('.op-hz').textContent = Math.round(40 * 450 ** q).toLocaleString('pt-PT') + ' Hz'; }, 80); }

  const f = $('input[type=file]'); f.addEventListener('change', () => { const l = [...f.files].filter((x) => /^audio\//.test(x.type) || /\.(mp3|m4a|flac|wav|ogg|opus|aac)$/i.test(x.name)).map((x) => ({ nome: x.name.replace(/\.[^.]+$/, ''), url: URL.createObjectURL(x) })); f.value = ''; if (l.length) novo(l); else toast('Escolhe um ficheiro de música.'); });
  const M = { abrir: () => f.click(), exemplo, toca: () => { cala(); if (n < 0) exemplo(); else if (audio.paused) { contexto(); audio.play().catch(() => {}); } else audio.pause(); }, antes: () => toca(n - 1), depois: () => toca(n + 1), ab: () => { semAB = !semAB; const b = $('[data-m=ab]'); b.setAttribute('aria-pressed', semAB); b.textContent = semAB ? 'Voltar às melhorias' : 'Ouvir sem melhorias'; aplica(); }, esq: () => lado(-1), dir: () => lado(1), volta: () => lado(0, true), sobe };
  el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-m]'); if (b) { vibra('leve'); M[b.dataset.m](); return; }
    const a = e.target.closest('[data-af]'); if (a) { vibra('leve'); so = { id: a.dataset.af, a: structuredClone(AFINACOES[a.dataset.af]) }; guardaSom(so); pintaAf(); aplica(); return; }
    const v = e.target.closest('[data-vib]'); if (v) { if (!navigator.vibrate) toast('Este aparelho não vibra.'); else if (!vibraOn()) toast('A vibração está desligada em Personalizar.'); else navigator.vibrate(VIBRA[v.dataset.vib][1]); return; }
    const i = e.target.closest('[data-i]'); if (i) toca(Number(i.dataset.i));
  });
  el.addEventListener('input', (e) => { const r = e.target.dataset.r, q = e.target.dataset.eq; if (r == null && q == null) return; const x = Number(e.target.value); e.target.style.setProperty('--v', (x - e.target.min) / (e.target.max - e.target.min)); so = { id: '', a: structuredClone(so.a) }; if (q != null) so.a.eq[q] = x; else so.a[r] = x; guardaSom(so); pintaAf(false); aplica(); });
  const tam = new ResizeObserver(() => { curva(); if (!raf) raf = requestAnimationFrame(desenha); }); tam.observe(cur); tam.observe(vis);
  const onVe = () => { if (!document.hidden && !raf) raf = requestAnimationFrame(desenha); }; document.addEventListener('visibilitychange', onVe);
  pintaAf();
  el.op = { audio, mesa: () => mesa, estado: () => ({ so, n, semAB, fila: fila.length }), alturas: () => [...alt] };
  return () => { vivo = false; cancelAnimationFrame(raf); cala(); audio.pause(); audio.removeAttribute('src'); audio.load(); largaMesa(audio); limpaUrls(); tam.disconnect(); document.removeEventListener('visibilitychange', onVe); navigator.vibrate?.(0); if ('mediaSession' in navigator) for (const a of ['nexttrack', 'previoustrack']) try { navigator.mediaSession.setActionHandler(a, null); } catch { /* nada */ } };
}
