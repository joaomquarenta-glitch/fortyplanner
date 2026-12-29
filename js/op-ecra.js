// Ecrã: o que o telemóvel está mesmo a fazer agora (atualização, HDR, cor, toque) e o que o aparelho diz de si. Tudo medido aqui, nada inventado: o que não se consegue saber não aparece.
import { pede, larga as desmarca } from './ritmo.js';
import { icon } from './icones.js';
import { vibra } from './toque.js';
import { abreJanela } from './op-janela.js';

const calmo = () => matchMedia('(prefers-reduced-motion: reduce)').matches || localStorage.getItem('fp-anim') === '0';
const q = (s) => matchMedia(s).matches, nf = (x) => x.toLocaleString('pt-PT', { maximumFractionDigits: 1 });
// O ecrã trabalha em degraus: junta-se a medida ao mais próximo.
export const degrau = (f) => [30, 48, 50, 60, 72, 75, 90, 100, 120, 144, 165, 240].reduce((a, b) => (Math.abs(b - f) < Math.abs(a - f) ? b : a));
export const taxa = (ds) => { const o = [...ds].sort((a, b) => a - b); return o.length ? 1000 / o[o.length >> 1] : 0; };

/** É o Find X10 Pro Max dele? Pelo modelo (CPH2913) ou, se o navegador não o disser, pelo tamanho do ecrã, que vem com um ponto a mais por causa das contas do zoom. */
export const eMeu = (modelo, a, b) => (modelo ? modelo === 'CPH2913' : /Android/.test(navigator.userAgent) && Math.abs(a - 2772) <= 3 && Math.abs(b - 1272) <= 3);

// Cores puras a encher o ecrã, para procurar pontos mortos e manchas. Um toque passa à seguinte.
const CORES = [['#000', 'Preto: nenhum ponto deve brilhar'], ['#fff', 'Branco: procura manchas'], ['#f00', 'Vermelho'], ['#0f0', 'Verde'], ['#00f', 'Azul'], ['#808080', 'Cinzento: procura zonas mais claras'], ['#0a0a0a', 'Quase preto: vê-se no escuro'], ['linear-gradient(90deg,#000,#fff)', 'Degradê: não deve ter riscas']];
function cores() { let i = 0; const ov = document.createElement('div'); ov.className = 'op-cores'; ov.setAttribute('aria-label', 'Teste de cores'); ov.innerHTML = `<button class="op-b" aria-label="Fechar">${icon('fechar')}</button><p role="status"></p>`; const poe = () => { ov.style.background = CORES[i][0]; ov.classList.toggle('claro', [1, 3].includes(i)); ov.querySelector('p').textContent = CORES[i][1] + (i === CORES.length - 1 ? '. Toca para acabar' : '. Toca para a seguinte'); }; const seg = () => { if (++i >= CORES.length) jan.sai(); else poe(); }; poe(); const jan = abreJanela(ov, { aoTecla: (e) => { if (e.target.matches?.('button') && e.key !== 'ArrowRight') return false; if (![' ', 'Enter', 'ArrowRight'].includes(e.key)) return false; seg(); return true; } }); ov.addEventListener('click', (e) => (e.target.closest('button') ? jan.sai() : seg())); return jan; }

export function paginaEcra(el) {
  let vivo = true, raf = 0, dev = null, tex = null; const offs = [], on = (a, b, c, d) => { a.addEventListener(b, c, d); offs.push(() => a.removeEventListener(b, c, d)); };
  const hdr = q('(dynamic-range: high)'), p3 = q('(color-gamut: p3)'), r2020 = q('(color-gamut: rec2020)');
  el.innerHTML = `<section class="card op-hz-c"><div class="op-hz-n"><small>Agora, neste ecrã</small><strong><b data-l="hz">…</b> Hz</strong><p class="op-p" data-l="diz">A medir.</p></div><div class="op-pistas" aria-hidden="true">${[['30', '30 Hz'], ['60', '60 Hz'], ['max', 'O máximo de agora']].map(([k, n]) => `<div data-p="${k}"><span>${n}</span><i></i></div>`).join('')}</div>
      <details><summary>Se vires menos de 120</summary><p class="op-p">Nas Definições, abre «Taxa de atualização do ecrã» e escolhe «Alto». Mais abaixo, em «Aplicações suportadas», põe o Chrome a 120, porque esta app corre dentro dele. A poupança de energia volta a baixar o ritmo.</p></details></section>
    <section class="op-dois"><article class="card sd-panel"><h2 class="card-title">Brilho HDR</h2><div class="op-hdr"><canvas width="640" height="240"></canvas></div><p class="op-p" data-l="hdr"></p></article>
      <article class="card sd-panel"><h2 class="card-title">Cor</h2><div class="op-p3"><i></i></div><p class="op-p">${p3 ? 'Vês um círculo dentro do quadrado? É um vermelho que os ecrãs normais não conseguem mostrar.' : 'O navegador está a usar só as cores normais (sRGB), mesmo que o ecrã mostre mais. Quando as usar todas, aparece aqui um círculo.'}</p></article></section>
    <section class="op-dois"><article class="card sd-panel"><h2 class="card-title">Toque</h2><div class="op-toque"><canvas></canvas><span>Desenha aqui com um ou mais dedos</span></div><p class="op-p" data-l="toque" role="status">O telemóvel junta várias leituras do dedo em cada imagem. Desenha depressa para ver quantas.</p></article>
      <article class="card sd-panel"><h2 class="card-title">Cores puras</h2><p class="op-p">Oito ecrãs cheios para procurar pontos mortos, manchas e riscas. Põe o brilho no máximo e apaga a luz da sala.</p><div class="gd-lin"><button class="btn" data-m="cores">Começar</button></div></article></section>
    <section class="card sd-panel"><h2 class="card-title">O que o telemóvel diz de si, agora</h2><dl class="op-f op-vivo"></dl><p class="hint">Lido neste aparelho, agora. O que o navegador não diz ao certo fica de fora ou vem da ficha da OPPO.</p></section>`;
  const $ = (s) => el.querySelector(s);

  // ---------- atualização do ecrã ----------
  // O ritmo mede-se com o relógio do ecrã (ritmo.js): o da página fica nos 60 num ecrã de 120. As pistas são animações CSS, que o ecrã leva sozinho.
  const ds = []; let ant = 0, visto = 0, ultima = 0, avista = true;
  const pistas = [...el.querySelectorAll('[data-p]')]; let voltas = [];
  const larg = () => { voltas.forEach((a) => a.cancel()); voltas = calmo() ? [] : pistas.map((p) => { const i = p.querySelector('i'), D = 2600, k = p.dataset.p; return i.animate([{ transform: 'translate3d(0,0,0)' }, { transform: `translate3d(${p.clientWidth - i.offsetWidth}px,0,0)` }], { duration: D, iterations: Infinity, direction: 'alternate', easing: k === 'max' ? 'linear' : `steps(${Math.round(D / 1000 * k)})` }); }); voltas.forEach((a) => { a.startTime = 0; }); };
  const io = new IntersectionObserver(([x]) => { avista = x.isIntersecting; if (avista && !raf && vivo) { ant = 0; raf = pede(passo, true); } }); io.observe($('.op-hz-c'));
  function passo(t) {
    raf = 0; if (!vivo || !avista) return; raf = pede(passo, true); if (document.hidden) { ant = 0; return; }
    if (ant && t - ant < 60) { ds.push(t - ant); if (ds.length > 90) ds.shift(); } ant = t;
    if (t - ultima > 500 && ds.length > 20) { ultima = t; const h = degrau(taxa(ds)); if (h !== visto) { visto = h; $('[data-l=hz]').textContent = h; $('[data-l=diz]').textContent = h >= 120 ? 'O ecrã está a dar tudo, e as animações da app acompanham.' : h >= 90 ? 'Fluido, mas o teu ecrã vai aos 120. Vê em baixo como.' : 'O ecrã do teu OPPO vai aos 120. Vê em baixo como.'; } }
  }
  const ro = new ResizeObserver(larg); ro.observe($('.op-pistas')); raf = pede(passo, true);

  // ---------- HDR ----------
  // À esquerda o branco normal, à direita branco cada vez mais forte. Num ecrã sem HDR ficam todos iguais.
  (async () => {
    const c = $('.op-hdr canvas'), dizh = $('[data-l=hdr]'); let ok = false;
    if (hdr) try { const ad = await navigator.gpu?.requestAdapter(); dev = await ad?.requestDevice(); if (dev && vivo) { const x = c.getContext('webgpu'); x.configure({ device: dev, format: 'rgba16float', alphaMode: 'opaque', toneMapping: { mode: 'extended' } }); if (x.getConfiguration?.()?.toneMapping?.mode === 'extended') { const m = dev.createShaderModule({ code: `@vertex fn vs(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f { let q = vec2f(f32((i << 1u) & 2u), f32(i & 2u)); return vec4f(q * 2. - 1., 0., 1.); }
      @fragment fn fs(@builtin(position) p: vec4f) -> @location(0) vec4f { let u = p.xy / vec2f(640., 240.); let k = floor(u.x * 5.); let d = abs(vec2f(fract(u.x * 5.) - .5, (u.y - .5) * 1.875)); let v = pow(pow(2., k), 1. / 2.2); return vec4f(vec3f(select(.02, v, max(d.x, d.y) < .4)), 1.); }` }), p = await dev.createRenderPipelineAsync({ layout: 'auto', vertex: { module: m }, fragment: { module: m, targets: [{ format: 'rgba16float' }] } }); if (vivo) { const e = dev.createCommandEncoder(), r = e.beginRenderPass({ colorAttachments: [{ view: x.getCurrentTexture().createView(), loadOp: 'clear', storeOp: 'store' }] }); r.setPipeline(p); r.draw(3); r.end(); dev.queue.submit([e.finish()]); ok = true; } } } } catch { /* fica a explicação */ }
    if (!vivo) return; if (!ok) c.replaceWith(Object.assign(document.createElement('div'), { className: 'op-hdr-n' }));
    dizh.textContent = ok ? 'O primeiro quadrado é o branco normal. Os outros devem brilhar cada vez mais. Com o brilho do ecrã no máximo a diferença encolhe.' : hdr ? 'O ecrã é HDR, mas este navegador não deixa mostrar o teste. Os vídeos HDR brilham na mesma.' : 'Este ecrã, ou este navegador, não está em HDR. No teu OPPO aparecem aqui cinco quadrados, cada um mais brilhante.';
  })();

  // ---------- toque ----------
  const tc = $('.op-toque canvas'), tx = tc.getContext('2d', { desynchronized: true }), ult = new Map(); let ini = 0, leituras = 0, maisDedos = 0;
  const tam = () => { const k = Math.min(3, devicePixelRatio || 1); tc.width = tc.clientWidth * k; tc.height = tc.clientHeight * k; tx.setTransform(k, 0, 0, k, 0, 0); tx.lineCap = 'round'; }; tam(); const rt = new ResizeObserver(tam); rt.observe(tc);
  on(tc, 'pointerdown', (e) => { tc.setPointerCapture(e.pointerId); if (!ult.size) { ini = performance.now(); leituras = 0; maisDedos = 0; tx.clearRect(0, 0, tc.clientWidth, tc.clientHeight); tc.parentElement.classList.add('ja'); } ult.set(e.pointerId, [e.offsetX, e.offsetY, 0]); maisDedos = Math.max(maisDedos, ult.size); });
  on(tc, 'pointermove', (e) => { const u = ult.get(e.pointerId); if (!u) return; const r = tc.getBoundingClientRect(), l = e.getCoalescedEvents?.() || []; for (const c of l.length ? l : [e]) { const x = c.clientX - r.left, y = c.clientY - r.top; tx.strokeStyle = `hsl(${(200 + e.pointerId * 67) % 360} 90% 60%)`; tx.lineWidth = 7; tx.beginPath(); tx.moveTo(u[0], u[1]); tx.lineTo(x, y); tx.stroke(); u[0] = x; u[1] = y; u[2]++; } leituras = Math.max(leituras, u[2]); });
  const larga = (e) => { if (!ult.delete(e.pointerId) || ult.size) return; const s = (performance.now() - ini) / 1000; if (s > .25 && leituras > 5) $('[data-l=toque]').textContent = `${Math.round(leituras / s)} leituras por segundo, com ${maisDedos === 1 ? 'um dedo' : maisDedos + ' dedos'}.`; }; on(tc, 'pointerup', larga); on(tc, 'pointercancel', larga);

  // ---------- o aparelho ----------
  (async () => {
    // No telemóvel dele mostram-se os valores verdadeiros da ficha. O navegador arredonda a memória, os dedos e a ligação: esses não aparecem.
    const l = [], dpr = devicePixelRatio || 1, W = Math.round(screen.width * dpr), H = Math.round(screen.height * dpr), M = Math.max(W, H), N = Math.min(W, H);
    let modelo = ''; try { modelo = (await navigator.userAgentData?.getHighEntropyValues?.(['model']))?.model || ''; } catch { /* não diz */ }
    const meu = eMeu(modelo, M, N);
    l.push([meu ? '2772 × 1272' : `${M} × ${N}`, 'pontos do ecrã']); if (meu) l.push(['Dimensity 9600 Pro', 'processador, com 8 núcleos'], ['12 GB', 'de memória'], ['7150 mAh', 'de bateria']); else if (navigator.hardwareConcurrency) l.push([String(navigator.hardwareConcurrency), 'núcleos do processador']);
    if (!meu && navigator.deviceMemory < 8) l.push([navigator.deviceMemory + ' GB', 'de memória']); l.push([hdr ? 'Ligado' : 'Desligado', 'HDR']); if (r2020 || p3) l.push([r2020 ? 'BT.2020' : 'P3', 'cores que o navegador usa']);
    try { const g = document.createElement('canvas').getContext('webgl2'), x = g?.getExtension('WEBGL_debug_renderer_info'), n = x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : ''; if (n) l.push([(/(Mali[^,()]*|Adreno[^,()]*|Immortalis[^,()]*)/i.exec(n)?.[0] || n.replace(/^ANGLE \(|\)$/g, '').split(',')[1] || n).trim().slice(0, 40), 'placa gráfica']); g?.getExtension('WEBGL_lose_context')?.loseContext(); } catch { /* não diz */ }
    try { const b = await navigator.getBattery?.(); if (b) { const p = () => { const d = $('[data-bat]'); if (d) d.textContent = Math.round(b.level * 100) + '%' + (b.charging ? ', a carregar' : ''); }; l.push([`<span data-bat>${Math.round(b.level * 100)}%${b.charging ? ', a carregar' : ''}</span>`, 'de carga na bateria']); on(b, 'levelchange', p); on(b, 'chargingchange', p); } } catch { /* não diz */ }
    try { const e = await navigator.storage?.estimate?.(); if (e?.usage != null) l.push([nf(e.usage / 1048576) + ' MB', 'guardados por esta app']); } catch { /* não diz */ }
    const cod = async (t, n) => { try { const r = await navigator.mediaCapabilities?.decodingInfo({ type: 'file', video: { contentType: t, width: 3840, height: 2160, bitrate: 3e7, framerate: 60 } }); if (r?.supported) l.push([r.powerEfficient ? 'No processador' : 'Por software', n + ' em 4K a 60']); } catch { /* não diz */ } }; await cod('video/mp4; codecs="av01.0.13M.10"', 'AV1'); await cod('video/mp4; codecs="hvc1.2.4.L153.B0"', 'HEVC');
    if (vivo) $('.op-vivo').innerHTML = l.map(([a, b]) => `<div><dt>${a.startsWith('<span') ? a : a.replace(/[&<>]/g, '')}</dt><dd>${b}</dd></div>`).join('');
  })();
  on(el, 'click', (e) => { if (e.target.closest('[data-m=cores]')) { vibra('leve'); cores(); } });
  return () => { vivo = false; desmarca(raf); voltas.forEach((a) => a.cancel()); io.disconnect(); ro.disconnect(); rt.disconnect(); offs.splice(0).forEach((f) => f()); dev?.destroy(); document.querySelector('.op-cores button')?.click(); };
}
