// Sala de cinema: abre um filme ou vídeo do telemóvel e melhora-o enquanto toca, na imagem (op-imagem.js) e no som (op-audio.js).
// O ficheiro nunca sai do aparelho. Um vídeo que já é HDR mostra-se tal como está: passá-lo pela tela tirava-lhe brilho.
import { icon } from './icones.js';
import { vibra } from './toque.js';
import { abreJanela } from './op-janela.js';
import { criaMotor, IMAGENS, CONTROLOS, lerImagem, guardaImagem, ecraHdr } from './op-imagem.js';
import { AFINACOES, lerSom, guardaSom, mesaDe, largaMesa, contexto } from './op-audio.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const p2 = (n) => String(n).padStart(2, '0'), horas = (s) => { s = Math.max(0, Math.floor(s || 0)); const h = Math.floor(s / 3600); return (h ? h + ':' : '') + (h ? p2(Math.floor(s / 60) % 60) : Math.floor(s / 60)) + ':' + p2(s % 60); };
const calmo = () => matchMedia('(prefers-reduced-motion: reduce)').matches || localStorage.getItem('fp-anim') === '0';

// ---------- legendas ----------
export function lerLegendas(txt) {
  const seg = (t) => { const m = /(?:(\d+):)?(\d{1,2}):(\d{2})[.,](\d{1,3})/.exec(t); return m ? (+m[1] || 0) * 3600 + +m[2] * 60 + +m[3] + +m[4].padEnd(3, '0') / 1000 : NaN; };
  return txt.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').split(/\n{2,}/).map((b) => {
    const l = b.split('\n'), i = l.findIndex((x) => x.includes('-->')); if (i < 0) return null; const [a, z] = l[i].split('-->');
    return { de: seg(a), ate: seg(z), t: l.slice(i + 1).join('\n').replace(/<[^>]+>|\{\\[^}]+\}/g, '').trim() };
  }).filter((x) => x && x.t && x.ate > x.de).sort((a, b) => a.de - b.de);
}
// Muitas legendas portuguesas ainda vêm no alfabeto antigo do Windows: sem isto, os acentos saíam trocados.
export function textoDe(buf) { try { return new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch { return new TextDecoder('windows-1252').decode(buf); } }

const LUGAR = 'fp-op-lugar';
const lugares = () => { try { return JSON.parse(localStorage.getItem(LUGAR) || '{}'); } catch { return {}; } };
function guardaLugar(k, t, d) { const l = lugares(); delete l[k]; if (t > 20 && t < d - 30) l[k] = Math.floor(t); try { localStorage.setItem(LUGAR, JSON.stringify(Object.fromEntries(Object.entries(l).slice(-40)))); } catch { /* sem espaço */ } }

// ---------- o leitor ----------
// lista: [{ nome, url, chave }]. aoSair é chamado ao fechar.
export function abreSala(lista, { legendas = null, aoSair, corte = 0 } = {}) {
  let im = lerImagem(), so = lerSom(), i = 0, motor = null, fora = false, dorme = 0, leg = legendas, div = corte, hdrFonte = false, tarefa = 0, grava = null, encher = false, painel = '', rato = 0;
  const ov = document.createElement('div'); ov.className = 'op-sala'; ov.setAttribute('aria-label', 'Sala de cinema');
  ov.innerHTML = `<div class="op-tela"><video playsinline></video><canvas></canvas><div class="op-leg" aria-live="off"></div><div class="op-corte" role="slider" tabindex="0" aria-label="Comparar com o original" aria-valuemin="0" aria-valuemax="100" hidden><i></i></div><span class="op-et a" hidden>Original</span><span class="op-et b" hidden>Melhorado</span></div>
    <header class="op-cima"><button class="op-b" data-s="sai" aria-label="Fechar">${icon('fechar')}</button><div><b></b><small></small></div></header>
    <p class="op-diz" role="status" hidden></p>
    <footer class="op-baixo"><div class="op-tempo"><span data-t="agora">0:00</span><input type="range" min="0" max="1000" value="0" step="1" aria-label="Lugar no vídeo"><span data-t="fim">0:00</span></div>
      <div class="op-bots"><button class="op-b" data-s="menos" aria-label="Recuar 10 segundos">−10</button><button class="op-b op-toca" data-s="toca" aria-label="Tocar">${icon('play')}</button><button class="op-b" data-s="mais" aria-label="Avançar 10 segundos">+10</button>
        <span class="op-sep"></span><button class="op-b op-t" data-s="imagem" aria-expanded="false">Imagem</button><button class="op-b op-t" data-s="som" aria-expanded="false">Som</button><button class="op-b op-t" data-s="compara" aria-pressed="false">Comparar</button><button class="op-b op-t" data-s="resto" aria-expanded="false">Mais</button></div></footer>
    <section class="op-painel" hidden></section><input type="file" accept=".srt,.vtt" hidden data-f="leg">`;
  const $ = (s) => ov.querySelector(s), v = $('video'), pn = $('.op-painel'), faixa = $('.op-tempo input');
  let cv = $('canvas');
  const diz = (t) => { const e = $('.op-diz'); e.textContent = t; e.hidden = !t; clearTimeout(diz.t); if (t) diz.t = setTimeout(() => { e.hidden = true; }, 4200); };
  const mostra = () => { ov.classList.remove('so'); clearTimeout(dorme); dorme = setTimeout(() => { if (!v.paused && !painel && !document.activeElement?.matches?.(':focus-visible')) ov.classList.add('so'); }, 3400); };

  // Tamanho da tela: os pontos verdadeiros do ecrã, nunca mais do que isso.
  function mede() {
    const w = v.videoWidth, h = v.videoHeight; if (!w || !h) return; const T = $('.op-tela'), W = T.clientWidth, H = T.clientHeight, e = encher ? Math.max(W / w, H / h) : Math.min(W / w, H / h), l = Math.round(w * e), a = Math.round(h * e), k = Math.min(devicePixelRatio || 1, 2772 / Math.max(l, a));
    for (const x of [v, cv]) { x.style.width = l + 'px'; x.style.height = a + 'px'; }
    if (!hdrFonte && motor) { const cw = Math.round(l * k), ch = Math.round(a * k); if (cv.width !== cw || cv.height !== ch) { cv.width = cw; cv.height = ch; } desenha(); }
    poeCorte();
  }
  const usa = () => motor && !hdrFonte;
  const ajustes = () => (grava ? { ...im.a, hdr: 0 } : im.a);
  function desenha() { if (usa() && v.readyState >= 2) try { motor.desenha(v, v.videoWidth, v.videoHeight, ajustes(), div); } catch { trocaMotor(); } }
  // Uma vez por cada imagem do vídeo, nem mais nem menos: poupa bateria e nada salta.
  const vivo = () => { if (fora) return; desenha(); tarefa = v.requestVideoFrameCallback ? v.requestVideoFrameCallback(vivo) : requestAnimationFrame(vivo); };
  // A WebGPU desistiu deste vídeo: tenta-se com a WebGL antes de o mostrar sem melhorias.
  async function trocaMotor() { const t = motor?.tipo; motor?.destroi(); motor = null; if (t && t !== 'gl') { const n = cv.cloneNode(); cv.replaceWith(n); cv = n; await ligaMotor('gl'); titulo(); } else semMotor(); }
  function semMotor() { motor?.destroi(); motor = null; ov.classList.add('cru'); diz('Este vídeo toca sem melhorias de imagem. O som continua melhorado.'); }
  async function ligaMotor(so = '') {
    motor = await criaMotor(cv, { hdr: ecraHdr(), so }); if (fora) { motor?.destroi(); return; }
    if (!motor) { semMotor(); return; } cv = motor.tela; motor.aoPerder(async () => { motor = null; const n = cv.cloneNode(); cv.replaceWith(n); cv = n; if (!fora && !document.hidden) { await ligaMotor(); mede(); } else ov.classList.add('cru'); });
    ov.classList.toggle('cru', hdrFonte); ov.dataset.motor = motor.tipo; mede();
  }
  // O vídeo já é HDR? Então toca direto, com o brilho todo que traz.
  function vePista() { try { const f = new VideoFrame(v), t = f.colorSpace?.transfer; f.close(); hdrFonte = t === 'pq' || t === 'hlg' || t === 'smpte2084' || t === 'arib-std-b67'; } catch { hdrFonte = false; } ov.classList.toggle('cru', hdrFonte || !motor); ov.classList.toggle('hdr', hdrFonte); if (hdrFonte) { div = 0; poeCorte(); diz('Este vídeo já é HDR. Mostro-o tal como foi feito, com o brilho todo do ecrã.'); } mede(); titulo(); }

  const titulo = () => { const x = lista[i]; $('.op-cima b').textContent = x.nome; $('.op-cima small').textContent = v.videoWidth ? `${v.videoWidth} × ${v.videoHeight}${hdrFonte ? ', HDR' : usa() ? (motor.tipo === 'hdr' ? ', melhorado para HDR' : ', melhorado') : ''}${lista.length > 1 ? ` · ${i + 1} de ${lista.length}` : ''}` : ''; };
  async function abre(n) {
    guarda(); i = n; hdrFonte = false; v.src = lista[i].url; titulo(); v.load();
    await new Promise((ok) => { v.addEventListener('loadeddata', ok, { once: true }); v.addEventListener('error', ok, { once: true }); }); if (fora) return;
    if (v.error || !v.videoWidth) { diz(v.error ? 'O telemóvel não consegue ler este ficheiro. Os formatos MP4, MOV e WebM são os mais seguros.' : 'Este ficheiro só tem som. Abre-o no separador Som.'); if (v.error) return; }
    const t = lugares()[lista[i].chave]; if (t && t < v.duration - 30) { v.currentTime = t; diz('Continuas onde tinhas ficado.'); }
    vePista(); if ('mediaSession' in navigator) try { navigator.mediaSession.metadata = new MediaMetadata({ title: lista[i].nome }); } catch { /* sem isto toca na mesma */ }
    toca(true);
  }
  function toca(sim = v.paused) { if (sim) { contexto(); v.play().catch(() => {}); jan.acende(); } else v.pause(); mostra(); }
  const guarda = () => { if (v.src && v.duration) guardaLugar(lista[i].chave, v.currentTime, v.duration); };

  // ---------- comparar ----------
  function poeCorte() { const c = $('.op-corte'), T = $('.op-tela').getBoundingClientRect(), r = cv.getBoundingClientRect(), on = div > 0 && usa(); c.hidden = !on; ov.querySelectorAll('.op-et').forEach((e) => { e.hidden = !on; }); $('[data-s=compara]').setAttribute('aria-pressed', on); if (!on) return; c.style.left = r.left - T.left + r.width * div + 'px'; c.setAttribute('aria-valuenow', Math.round(div * 100)); }
  const move = (x) => { const r = cv.getBoundingClientRect(), T = $('.op-tela').getBoundingClientRect(), a = Math.max(r.left, T.left), z = Math.min(r.right, T.right); div = Math.min(.985, Math.max(.015, (Math.min(z, Math.max(a, x)) - r.left) / r.width)); poeCorte(); if (v.paused) desenha(); };
  const cc = $('.op-corte'); cc.addEventListener('pointerdown', (e) => { cc.setPointerCapture(e.pointerId); e.stopPropagation(); }); cc.addEventListener('pointermove', (e) => { if (cc.hasPointerCapture(e.pointerId)) { move(e.clientX); mostra(); } });
  cc.addEventListener('keydown', (e) => { const d = { ArrowLeft: -.03, ArrowRight: .03 }[e.key]; if (d) { e.preventDefault(); e.stopPropagation(); const r = cv.getBoundingClientRect(); move(r.left + r.width * (div + d)); } });

  // ---------- painéis ----------
  const fichas = (o, id) => `<div class="op-fichas" role="group">${Object.entries(o).map(([k, x]) => `<button class="chip${k === id ? ' on' : ''}" aria-pressed="${k === id}" data-af="${k}">${x.nome}</button>`).join('')}</div>`;
  const reg = (k, n, x, mn = 0, mx = 1) => `<label class="op-reg"><span>${n}</span><input type="range" min="${mn}" max="${mx}" step="0.01" value="${x}" data-r="${k}" style="--v:${(x - mn) / (mx - mn)}"></label>`;
  function pinta() {
    ov.querySelectorAll('[aria-expanded]').forEach((b) => b.setAttribute('aria-expanded', String(b.dataset.s === painel))); pn.hidden = !painel; ov.classList.toggle('com', !!painel); if (!painel) return;
    if (painel === 'imagem') pn.innerHTML = `<h2>Imagem</h2>${hdrFonte ? '<p>Este vídeo já é HDR e fica como foi feito.</p>' : fichas(IMAGENS, im.id) + CONTROLOS.filter(([k]) => k !== 'hdr' || motor?.tipo === 'hdr').map(([k, n]) => reg(k, n, im.a[k])).join('')}`;
    if (painel === 'som') pn.innerHTML = `<h2>Som</h2>${fichas(AFINACOES, so.id)}<p>${esc(AFINACOES[so.id]?.d || 'A tua afinação.')}</p>${reg('graves', 'Graves', so.a.graves)}${reg('vozes', 'Vozes', so.a.vozes)}${reg('largura', 'Largura', so.a.largura, 0, 2)}${reg('sala', 'Sala', so.a.sala)}${reg('noite', 'Modo noite', so.a.noite)}`;
    if (painel === 'resto') pn.innerHTML = `<h2>Mais</h2><div class="op-lista"><button data-s="legendas">${leg ? 'Tirar as legendas' : 'Juntar legendas'}<small>${leg ? `${leg.length} ${leg.length === 1 ? 'fala' : 'falas'}` : 'Ficheiro .srt ou .vtt'}</small></button><button data-s="encher" aria-pressed="${encher}">${encher ? 'Mostrar a imagem toda' : 'Encher o ecrã'}<small>${encher ? 'Com faixas pretas' : 'Corta um pouco dos lados ou de cima'}</small></button>${lista.length > 1 ? '<button data-s="proximo">Vídeo seguinte</button>' : ''}${usa() && cv.captureStream && window.MediaRecorder ? `<button data-s="grava">${grava ? 'Parar e guardar' : 'Guardar uma cópia melhorada'}<small>${grava ? 'Fica com o que já gravou' : 'Demora o mesmo que o vídeo. Deixa o ecrã ligado.'}</small></button>` : ''}</div><h3>Velocidade</h3><div class="op-fichas">${[.5, .75, 1, 1.25, 1.5, 2].map((x) => `<button class="chip${v.playbackRate === x ? ' on' : ''}" aria-pressed="${v.playbackRate === x}" data-vel="${x}">${String(x).replace('.', ',')}×</button>`).join('')}</div>`;
  }
  const abrePainel = (p) => { painel = painel === p ? '' : p; pinta(); mostra(); requestAnimationFrame(mede); };
  const aplicaSom = (ja) => { try { mesaDe(v).poe(so.a, ja); } catch { /* sem mesa, ouve-se o original */ } };

  // ---------- guardar uma cópia melhorada ----------
  async function gravaCopia() {
    if (grava) { grava.stop(); return; }
    const mt = ['video/mp4;codecs=avc1.640033,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm'].find((x) => MediaRecorder.isTypeSupported(x)); if (!mt) { diz('Este telemóvel não deixa gravar vídeo aqui.'); return; }
    const c = contexto(), dest = c.createMediaStreamDestination(), mesa = mesaDe(v), nome = lista[i].nome.replace(/\.[^.]+$/, ''), antes = [cv.width, cv.height]; mesa.saida.connect(dest);
    // Nunca menos do que o original, e no máximo 4K.
    const k = Math.min(1, 3840 / Math.max(v.videoWidth, v.videoHeight)) * (Math.max(v.videoWidth, v.videoHeight) < 1920 ? 1920 / Math.max(v.videoWidth, v.videoHeight) : 1); div = 0; poeCorte(); cv.width = Math.round(v.videoWidth * k / 2) * 2; cv.height = Math.round(v.videoHeight * k / 2) * 2;
    const st = cv.captureStream(); dest.stream.getAudioTracks().forEach((t) => st.addTrack(t)); const pedacos = []; let r; try { r = new MediaRecorder(st, { mimeType: mt, videoBitsPerSecond: Math.min(60e6, cv.width * cv.height * 7.5), audioBitsPerSecond: 256000 }); } catch { cv.width = antes[0]; cv.height = antes[1]; desenha(); diz('Não consegui começar a gravar.'); return; }
    grava = r; ov.classList.add('grava'); r.ondataavailable = (e) => { if (e.data.size) pedacos.push(e.data); };
    r.onstop = () => { grava = null; ov.classList.remove('grava'); try { mesa.saida.disconnect(dest); } catch { /* já estava */ } st.getTracks().forEach((t) => t.stop()); if (pedacos.length) { const b = new Blob(pedacos, { type: mt.split(';')[0] }), a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `${nome} melhorado.${mt.includes('mp4') ? 'mp4' : 'webm'}`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); } if (fora) return; cv.width = antes[0]; cv.height = antes[1]; mede(); painel = ''; pinta(); diz(pedacos.length ? 'Cópia guardada nas Transferências.' : 'Não gravou nada.'); vibra('feito'); };
    v.pause(); v.currentTime = 0; await new Promise((ok) => v.addEventListener('seeked', ok, { once: true })); if (fora) return; v.playbackRate = 1; r.start(1000); painel = ''; pinta(); toca(true); diz('A gravar a cópia. Podes ir vendo.');
  }

  // ---------- toques ----------
  const acoes = {
    sai: () => jan.sai(), toca: () => toca(), menos: () => { v.currentTime = Math.max(0, v.currentTime - 10); mostra(); }, mais: () => { v.currentTime = Math.min(v.duration || 0, v.currentTime + 10); mostra(); }, imagem: () => abrePainel('imagem'), som: () => abrePainel('som'), resto: () => abrePainel('resto'),
    compara: () => { if (hdrFonte || !motor) { diz('Não há nada para comparar neste vídeo.'); return; } if (div) div = 0; else { const r = cv.getBoundingClientRect(), T = $('.op-tela').getBoundingClientRect(); div = (T.left + T.width / 2 - r.left) / r.width; } poeCorte(); desenha(); mostra(); },
    legendas: () => { if (leg) { leg = null; $('.op-leg').textContent = ''; pinta(); } else $('[data-f=leg]').click(); }, encher: () => { encher = !encher; mede(); pinta(); }, proximo: () => { painel = ''; pinta(); abre((i + 1) % lista.length); }, grava: gravaCopia,
  };
  ov.addEventListener('click', (e) => {
    const b = e.target.closest('[data-s]'); if (b) { if (grava && ['menos', 'mais', 'proximo', 'compara', 'toca'].includes(b.dataset.s)) { diz('Está a gravar a cópia. Para antes em «Mais».'); return; } vibra('leve'); acoes[b.dataset.s](); return; }
    const af = e.target.closest('[data-af]'); if (af) { vibra('leve'); const k = af.dataset.af; if (painel === 'imagem') { im = { id: k, a: { ...IMAGENS[k] } }; guardaImagem(im); desenha(); } else { so = { id: k, a: structuredClone(AFINACOES[k]) }; guardaSom(so); aplicaSom(); } pinta(); return; }
    const ve = e.target.closest('[data-vel]'); if (ve) { if (!grava) v.playbackRate = Number(ve.dataset.vel); pinta(); return; }
    if (e.target.closest('.op-painel, .op-baixo, .op-cima, .op-corte')) return;
    if (painel) { painel = ''; pinta(); requestAnimationFrame(mede); return; }
    // Dois toques num lado saltam dez segundos.
    const agora = performance.now(), T = innerWidth; if (agora - rato < 300 && !grava) { rato = 0; acoes[e.clientX < T * .4 ? 'menos' : e.clientX > T * .6 ? 'mais' : 'toca'](); return; } rato = agora;
    if (ov.classList.contains('so')) mostra(); else if (!v.paused) { clearTimeout(dorme); ov.classList.add('so'); }
  });
  pn.addEventListener('input', (e) => { const k = e.target.dataset.r; if (!k) return; const x = Number(e.target.value), mn = Number(e.target.min), mx = Number(e.target.max); e.target.style.setProperty('--v', (x - mn) / (mx - mn)); if (painel === 'imagem') { im = { id: '', a: { ...im.a, [k]: x } }; guardaImagem(im); desenha(); } else { so = { id: '', a: { ...so.a, [k]: x } }; guardaSom(so); aplicaSom(); } pn.querySelectorAll('[data-af].on').forEach((b) => { b.classList.remove('on'); b.setAttribute('aria-pressed', 'false'); }); });
  let puxa = false; faixa.addEventListener('input', () => { if (grava) return; puxa = true; v.currentTime = faixa.value / 1000 * (v.duration || 0); mostra(); }); faixa.addEventListener('change', () => { puxa = false; });
  const tempo = () => { const d = v.duration || 0, t = v.currentTime; $('[data-t=agora]').textContent = horas(t); $('[data-t=fim]').textContent = horas(d); if (!puxa) faixa.value = d ? t / d * 1000 : 0; faixa.style.setProperty('--v', d ? t / d : 0); if (leg) { const x = leg.filter((l) => t >= l.de && t < l.ate).map((l) => l.t).join('\n'); if ($('.op-leg').textContent !== x) $('.op-leg').textContent = x; } };
  const relogio = setInterval(() => { if (!v.paused) tempo(); }, 120), guardas = setInterval(() => { if (!v.paused && !grava) guarda(); }, 8000);
  const estado = () => { const b = $('.op-toca'); b.innerHTML = icon(v.paused ? 'play' : 'pausa'); b.setAttribute('aria-label', v.paused ? 'Tocar' : 'Pausa'); if (v.paused) { clearTimeout(dorme); ov.classList.remove('so'); jan.acende(false); } };
  v.addEventListener('play', estado); v.addEventListener('pause', estado); v.addEventListener('seeked', () => { tempo(); desenha(); }); v.addEventListener('resize', mede); v.addEventListener('ended', () => { guardaLugar(lista[i].chave, 0, 1); if (grava) grava.stop(); else if (i < lista.length - 1) abre(i + 1); });
  $('[data-f=leg]').addEventListener('change', async (e) => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; const l = lerLegendas(textoDe(await f.arrayBuffer())); if (!l.length) { diz('Não encontrei falas nesse ficheiro.'); return; } leg = l; painel = ''; pinta(); tempo(); diz(l.length === 1 ? 'Uma fala pronta.' : `${l.length} falas prontas.`); });

  // ---------- entrar e sair ----------
  const aoTecla = (e) => {
    if (e.key === 'Tab') { mostra(); return true; } if (e.key === 'Escape') { if (!painel) return false; painel = ''; pinta(); return true; }
    if (e.target.matches?.('input, [role=slider]') && e.key.startsWith('Arrow')) return false; if (e.target.matches?.('button') && e.key === ' ') return false;
    const a = { ' ': 'toca', ArrowLeft: 'menos', ArrowRight: 'mais', c: 'compara', f: 'encher' }[e.key]; if (!a || grava) return false; acoes[a](); return true;
  };
  const onVe = async () => { if (document.hidden) guarda(); else if (!motor && !ov.classList.contains('sem')) { ov.classList.add('sem'); await ligaMotor(); ov.classList.remove('sem'); if (!fora) vePista(); } };
  const onTam = () => requestAnimationFrame(mede), deita = () => { if (v.videoWidth > v.videoHeight) screen.orientation?.lock?.('landscape').catch(() => {}); };
  const jan = abreJanela(ov, {
    aceso: false, aoTecla, aoEntrar: () => { if (v.videoWidth) deita(); else v.addEventListener('loadedmetadata', deita, { once: true }); },
    aoSair: () => {
      if (grava) grava.stop(); fora = true; guarda(); clearInterval(relogio); clearInterval(guardas); clearTimeout(dorme); clearTimeout(diz.t); if (v.cancelVideoFrameCallback) v.cancelVideoFrameCallback(tarefa); else cancelAnimationFrame(tarefa);
      v.pause(); largaMesa(v); motor?.destroi(); motor = null; document.removeEventListener('visibilitychange', onVe); removeEventListener('resize', onTam); aoSair?.();
    },
    aoSumir: () => { v.removeAttribute('src'); v.load(); },
  });
  const sai = jan.sai; document.addEventListener('visibilitychange', onVe); addEventListener('resize', onTam);
  aplicaSom(true); mostra();
  const pronto = ligaMotor().then(() => { if (!fora) { vivo(); return abre(0); } });
  ov.op = { sai, pronto, estado: () => ({ motor: motor?.tipo || '', hdrFonte, div, im, so, encher, legendas: leg?.length || 0, tempo: v.currentTime, grava: !!grava, tela: [cv.width, cv.height] }), video: v, tela: () => cv, gravaCopia };
  return ov.op;
}

// ---------- a página ----------
export function paginaCinema(el, { toast }) {
  const abreFicheiros = (fs) => { const l = [...fs].filter((f) => /^video\//.test(f.type) || /\.(mp4|m4v|mov|mkv|webm|avi|3gp|ts)$/i.test(f.name)), s = [...fs].find((f) => /\.(srt|vtt)$/i.test(f.name)); if (!l.length) { toast('Escolhe um filme ou um vídeo.'); return; } const lista = l.map((f) => ({ nome: f.name.replace(/\.[^.]+$/, ''), url: URL.createObjectURL(f), chave: f.name + f.size })); const vai = (leg) => abreSala(lista, { legendas: leg, aoSair: () => setTimeout(() => lista.forEach((x) => URL.revokeObjectURL(x.url)), 1500) }); if (s) { s.arrayBuffer().then((b) => vai(lerLegendas(textoDe(b)))); } else vai(null); };
  el.innerHTML = `<section class="card op-abre"><div class="op-demo" id="op-demo"><canvas></canvas><span class="op-et a">Original</span><span class="op-et b">Melhorado</span></div><div class="op-abre-t"><h2>Os teus filmes e vídeos, melhorados enquanto os vês.</h2><p>${ecraHdr() ? 'O teu ecrã é HDR: as luzes passam a brilhar a sério.' : 'Mais nitidez, cor e luz nas sombras, imagem a imagem.'} O som ganha graves, vozes claras e um modo para a noite.</p>
      <div class="gd-lin"><button class="btn" data-c="abrir">Escolher um vídeo</button><button class="btn ghost" data-c="exemplo">Ver um exemplo</button></div><p class="hint">O vídeo não sai do telemóvel. Podes escolher também o ficheiro de legendas.</p></div><input type="file" accept="video/*,.mkv,.srt,.vtt" multiple hidden></section>
    <section class="op-tres"><article class="card"><h3>Imagem</h3><p>Aumenta vídeos pequenos sem os desfocar, limpa o grão e tira partido do brilho HDR. Podes comparar com o original com o dedo.</p></article><article class="card"><h3>Som</h3><p>Seis afinações. A «Noite» põe sussurros e explosões ao mesmo volume, para não acordares ninguém.</p></article><article class="card"><h3>Cópia melhorada</h3><p>Em «Mais», guarda uma cópia do vídeo já com as melhorias, para partilhar.</p></article></section>
    <section class="card sd-panel"><h2 class="card-title">O que isto não faz</h2><p class="op-p">O Android não deixa uma app mexer na imagem de outra. Netflix, YouTube e Stremio ficam como estão. Isto funciona com os vídeos guardados no telemóvel.</p></section>`;
  const f = el.querySelector('input[type=file]'); f.addEventListener('change', () => { const fs = [...f.files]; f.value = ''; if (fs.length) abreFicheiros(fs); });
  const exemplo = () => abreSala([{ nome: 'Exemplo', url: 'img/real/algarve-m.mp4', chave: '' }], { corte: .5 });
  el.addEventListener('click', (e) => { const b = e.target.closest('[data-c]'); if (b) (b.dataset.c === 'abrir' ? () => f.click() : exemplo)(); });
  // A amostra: um vídeo pequeno, aumentado das duas maneiras, com a divisão a passear.
  let vivo = true, motor = null, t0 = 0, raf = 0; const v = document.createElement('video'); v.muted = v.loop = v.playsInline = true; v.preload = 'auto'; const caixa = el.querySelector('#op-demo'); let visivel = true;
  const io = new IntersectionObserver(([x]) => { visivel = x.isIntersecting; if (visivel && !calmo()) v.play().catch(() => {}); else v.pause(); }); io.observe(caixa);
  (async () => {
    motor = await criaMotor(caixa.querySelector('canvas')); if (!vivo) { motor?.destroi(); return; } if (!motor) { caixa.innerHTML = '<img src="img/real/algarve.webp" alt="">'; return; }
    v.addEventListener('loadeddata', () => { if (vivo) { caixa.classList.add('ve'); anda(); } }); v.addEventListener('error', () => { caixa.innerHTML = '<img src="img/real/algarve.webp" alt="">'; }); v.src = 'img/real/algarve-m.mp4'; if (!calmo()) v.play().catch(() => {});
    const anda = (t = 0) => { if (!vivo) return; raf = calmo() ? 0 : requestAnimationFrame(anda); if (!visivel || document.hidden || document.querySelector('.op-sala') || v.readyState < 2) return; const c = motor.tela, w = Math.round(caixa.clientWidth * Math.min(devicePixelRatio, 3)), h = Math.round(caixa.clientHeight * Math.min(devicePixelRatio, 3)); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } t0 ||= t; const d = calmo() ? .5 : .5 + .32 * Math.sin((t - t0) / 1900); caixa.style.setProperty('--d', d); try { motor.desenha(v, v.videoWidth, v.videoHeight, { ...IMAGENS.nitido, cor: .35 }, d); } catch { vivo = false; } };
    motor.aoPerder(() => { vivo = false; if (caixa.isConnected) caixa.innerHTML = '<img src="img/real/algarve.webp" alt="">'; });
  })();
  return () => { vivo = false; cancelAnimationFrame(raf); io.disconnect(); v.pause(); v.removeAttribute('src'); motor?.destroi(); document.querySelector('.op-sala')?.op?.sai(); };
}
