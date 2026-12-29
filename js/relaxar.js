// Relaxar: respiração guiada, sons para acalmar (gravações da natureza e sons gerados), meditação com sinos, relaxamentos guiados
// com voz em português de Portugal, paisagens animadas, vídeos guardados por link e registo do progresso.
// Registo em settings 'relax:YYYY-MM-DD' {min, s:[{tipo,nome,min,antes,depois,h}]}; vídeos em settings 'relax-videos'.
import { pede, larga, solta } from './ritmo.js';
import { re } from './reais.js';
import { comAnular } from './anular.js';
import { db } from './db.js';
import { vibra } from './toque.js';
import { icon } from './icones.js';
import { ecraSom, fechaEcraSom } from './som-ecra.js';
import { SONS, tocar, parar, pararTudo, volume, aTocar, sino, tom, guardaSons } from './sons.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const dkey = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const mmss = (s) => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
const reduzido = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const CARAS = ['😣', '😕', '😐', '🙂', '😌'];
const DIAS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

export const PADROES = [
  { id: 'coerencia', nome: 'Coerência cardíaca', txt: 'Cinco segundos a inspirar, cinco a expirar. Acalma o coração e a cabeça em poucos minutos.', fases: [['in', 5], ['out', 5]] },
  { id: 'caixa', nome: 'Respiração em caixa', txt: 'Quatro tempos iguais. Usada para recuperar o controlo em momentos de pressão.', fases: [['in', 4], ['holdIn', 4], ['out', 4], ['holdOut', 4]] },
  { id: 'calma', nome: 'Expiração longa', txt: 'Expirar mais tempo do que se inspira trava o stress. Boa para qualquer altura.', fases: [['in', 4], ['out', 6]] },
  { id: 'suspiro', nome: 'Suspiro fisiológico', txt: 'Duas inspirações seguidas pelo nariz e uma expiração lenta pela boca. Alívio rápido.', fases: [['in', 2], ['in2', 1.2], ['out', 6]] },
  { id: '478', nome: 'Respiração 4-7-8', txt: 'Inspira 4, segura 7, expira 8. Ajuda a adormecer.', fases: [['in', 4], ['holdIn', 7], ['out', 8]] }
];
const NOME_FASE = { in: 'Inspira', in2: 'Mais um pouco', holdIn: 'Segura', out: 'Expira', holdOut: 'Pausa' };

const GUIADOS = [
  { id: 'pausa', nome: 'Pausa no trabalho', min: 3, txt: 'Três minutos para largar a tensão dos ombros e voltar com a cabeça leve.', passos: [
    ['Afasta-te do ecrã por um momento. Senta-te direito, com os pés no chão.', 10], ['Fecha os olhos, ou baixa o olhar.', 8], ['Inspira fundo pelo nariz… e solta o ar devagar pela boca.', 10], ['Outra vez. Inspira… e expira, ainda mais devagar.', 12],
    ['Sobe os ombros até às orelhas. Segura um instante.', 8], ['E deixa-os cair de uma vez. Sente o peso a sair.', 10], ['Roda a cabeça devagar para um lado…', 10], ['…e para o outro.', 10],
    ['Repara nos sons à tua volta, sem fazer nada com eles.', 15], ['Sente as mãos. Estão quentes? Frias? Só repara.', 15], ['Respira normalmente. Não há nada para resolver agora.', 20],
    ['Escolhe uma única coisa para fazer a seguir. Só uma.', 15], ['Quando estiveres pronto, abre os olhos. Bom regresso.', 10]] },
  { id: 'ansiedade', nome: '5-4-3-2-1 para a ansiedade', min: 4, txt: 'Traz-te de volta ao presente usando os sentidos, passo a passo.', passos: [
    ['Vamos trazer-te para aqui e agora. Respira fundo uma vez.', 10], ['Olha à tua volta e encontra cinco coisas que consegues ver. Diz o nome de cada uma, em silêncio.', 30],
    ['Agora quatro coisas que consegues tocar. A roupa, a cadeira, o chão debaixo dos pés.', 30], ['Três coisas que consegues ouvir. Perto e longe.', 30], ['Duas coisas que consegues cheirar. Se não houver nenhuma, lembra-te de um cheiro de que gostas.', 25],
    ['E uma coisa que consegues saborear.', 20], ['Inspira devagar… e expira mais devagar ainda.', 12], ['Estás aqui. Estás seguro neste momento.', 15], ['Quando quiseres, volta ao teu dia com calma.', 10]] },
  { id: 'corpo', nome: 'Viagem pelo corpo', min: 8, txt: 'Atenção a cada parte do corpo, dos pés à cabeça, para soltar a tensão guardada.', passos: [
    ['Deita-te ou senta-te confortável. Fecha os olhos.', 12], ['Respira fundo três vezes, devagar.', 20], ['Leva a atenção aos pés. Repara no que sentes, sem mudar nada.', 25], ['Sobe para os tornozelos e as pernas. Deixa-as pesadas.', 25],
    ['Os joelhos… as coxas… solta qualquer aperto.', 25], ['A anca e a barriga. Deixa a barriga subir e descer com a respiração.', 30], ['O peito. Sente o ar a entrar e a sair.', 30], ['As costas. Imagina cada vértebra a assentar.', 30],
    ['Os ombros. Deixa-os descer, longe das orelhas.', 25], ['Os braços, as mãos, os dedos. Pesados e quentes.', 30], ['O pescoço e o maxilar. Separa um pouco os dentes.', 25], ['A cara: a testa lisa, os olhos pesados.', 25],
    ['Agora sente o corpo inteiro, de uma vez, a respirar.', 40], ['Fica assim mais um pouco.', 45], ['Mexe devagar os dedos das mãos e dos pés.', 12], ['Quando estiveres pronto, abre os olhos.', 10]] },
  { id: 'musculos', nome: 'Relaxamento muscular', min: 7, txt: 'Contrai e solta cada grupo de músculos. O corpo aprende a diferença entre tenso e relaxado.', passos: [
    ['Senta-te confortável e fecha os olhos. Respira fundo.', 12], ['Fecha as mãos com força. Aperta… aperta…', 8], ['E solta. Sente a diferença.', 15], ['Dobra os braços e contrai os bíceps.', 8], ['Solta. Deixa os braços cair.', 15],
    ['Sobe os ombros e aperta.', 8], ['Solta de uma vez.', 15], ['Franze a testa e fecha os olhos com força.', 8], ['Solta. A cara fica lisa.', 15], ['Aperta os dentes e o maxilar.', 6], ['Solta. Deixa a boca entreaberta.', 15],
    ['Encolhe a barriga com força.', 8], ['Solta e respira para a barriga.', 15], ['Estica as pernas e aponta os pés para ti.', 8], ['Solta tudo.', 15], ['Agora o corpo inteiro: aperta tudo ao mesmo tempo…', 6],
    ['…e solta. Fica pesado, quente, tranquilo.', 30], ['Respira com calma.', 40], ['Quando quiseres, abre os olhos.', 10]] },
  { id: 'dormir', nome: 'Antes de dormir', min: 6, txt: 'Para desligar o dia e entrar no sono com a cabeça calma.', passos: [
    ['Deita-te de costas, com os braços ao lado do corpo. Apaga as luzes.', 12], ['Inspira em quatro tempos… segura… e expira em oito.', 20], ['Mais uma vez, devagar.', 20],
    ['Pensa no dia que passou como um filme a acabar. Não precisas de o rever agora.', 25], ['Se aparecer uma preocupação, imagina que a pões numa caixa para amanhã.', 25], ['Deixa a caixa fechada ao lado da cama.', 15],
    ['Sente o colchão a segurar o teu peso. Não tens de fazer força nenhuma.', 30], ['Imagina um lugar calmo onde gostas de estar. A luz, os sons, a temperatura.', 40],
    ['Fica nesse lugar. Respira devagar.', 60], ['Boa noite.', 15]] }
];

const CENAS = [
  { id: 'aurora', nome: 'Aurora', som: ['tacas', 0.5], txt: 'Luzes do norte num céu escuro.' },
  { id: 'oceano', nome: 'Mar à noite', som: ['mar', 0.7], txt: 'Ondas lentas sob a lua.' },
  { id: 'estrelas', nome: 'Céu estrelado', som: ['vento', 0.45], txt: 'Estrelas e uma ou outra estrela cadente.' },
  { id: 'chuva', nome: 'Chuva na janela', som: ['chuva', 0.65], txt: 'Luzes da cidade desfocadas pela chuva.' }
];
const MISTURAS = [
  ['Dia de chuva', [['chuva', 0.6], ['lareira', 0.45]]], ['Praia', [['mar', 0.7], ['vento', 0.15]]], ['Manhã no campo', [['passaros', 0.5], ['vento', 0.12]]], ['Noite de verão', [['grilos', 0.45]]], ['Trovoada à lareira', [['trovoada', 0.6], ['lareira', 0.5]]], ['Concentração', [['rosa', 0.35]]], ['Dormir', [['grave', 0.5], ['chuva', 0.3]]], ['Meditar', [['tacas', 0.6], ['vento', 0.2]]]
];

// ---------- voz (só pt-PT, nunca pt-BR) ----------
function vozPT() {
  const vs = speechSynthesis?.getVoices?.() || []; const pt = vs.filter((v) => /^pt[-_]PT/i.test(v.lang));
  const guardada = localStorage.getItem('fp-voz-voz');
  return pt.find((v) => v.name === guardada) || pt.find((v) => /raquel|fernanda|helia|joana|female|feminina/i.test(v.name)) || pt[0] || null;
}
function fala(txt) { const v = vozPT(); if (!v || !window.speechSynthesis) return false; speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(txt); u.voice = v; u.lang = v.lang; u.rate = 0.88; u.pitch = 1; speechSynthesis.speak(u); return true; }

// ---------- registo ----------
async function regista(s) {
  const k = 'relax:' + dkey(new Date()); const d = (await db.get('settings', k).catch(() => null)) || { min: 0, s: [] };
  d.min = Math.round((d.min + s.min) * 10) / 10; d.s.push({ ...s, h: new Date().toTimeString().slice(0, 5) }); await db.set('settings', k, d);
}
async function historico(dias = 60) {
  const out = []; const hoje = new Date();
  for (let i = 0; i < dias; i++) { const d = new Date(hoje); d.setDate(d.getDate() - i); out.push([dkey(d), d]); }
  const vals = await Promise.all(out.map(([k]) => db.get('settings', 'relax:' + k).catch(() => null)));
  return out.map(([k, d], i) => ({ k, d, v: vals[i] || { min: 0, s: [] } }));
}

// ---------- pill global quando há sons a tocar fora da secção ----------
function pillSons() {
  let p = document.getElementById('rx-pill');
  if (!p) { p = document.createElement('a'); p.id = 'rx-pill'; p.className = 'foco-pill rx-pill'; p.href = '#/relaxar'; p.innerHTML = `${icon('nota')} Sons a tocar`; document.body.appendChild(p); }
  p.hidden = !aTocar().length || location.hash.startsWith('#/relaxar');
}
window.addEventListener('hashchange', pillSons);
window.addEventListener('fp-som-falhou', pillSons);

// ---------- cenas desenhadas em canvas ----------
function cena(id) {
  const st = { t0: performance.now(), stars: [], drops: [], bokeh: [], cad: null };
  const R = (a, b) => a + Math.random() * (b - a);
  return function draw(g, w, h, t, extra) {
    const s = (t - st.t0) / 1000; const m = reduzido() ? 0.15 : 1; const T = s * m; const q = Math.min(3, (t - (st.ta ?? t)) / (1000 / 60)); st.ta = t; // q: quantas imagens de 60 Hz passaram
    if (!st.stars.length) { for (let i = 0; i < 260; i++) st.stars.push([Math.random(), Math.random() * 0.75, R(0.3, 1.6), R(0, 6.28), R(0.2, 1)]); for (let i = 0; i < 26; i++) st.bokeh.push([Math.random(), Math.random(), R(20, 90), ['#6d5dfc', '#2dd4bf', '#f472b6', '#38bdf8', '#a78bfa', '#e879f9'][i % 6], R(0.1, 0.32)]); }
    const ceu = (c1, c2) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, c1); gr.addColorStop(1, c2); g.fillStyle = gr; g.fillRect(0, 0, w, h); };
    const estrelas = (a = 1) => { for (const [x, y, r, ph, b] of st.stars) { g.globalAlpha = a * b * (0.55 + 0.45 * Math.sin(T * 1.3 + ph)); g.fillStyle = '#fff'; g.beginPath(); g.arc(((x + T * 0.002) % 1) * w, y * h, r * devicePixelRatio * 0.7, 0, 6.28); g.fill(); } g.globalAlpha = 1; };
    if (id === 'orb') {
      ceu('#070b1a', '#120a2a');
      const e = extra?.e ?? (0.5 + 0.5 * Math.sin(T * 0.6)); const fase = extra?.fase || 'in';
      const cx = w / 2, cy = h / 2, base = Math.min(w, h);
      const r = base * (0.14 + 0.16 * e);
      const cor = fase.startsWith('hold') ? ['#a78bfa', '#6d5dfc'] : fase === 'out' ? ['#38bdf8', '#6366f1'] : ['#2dd4bf', '#38bdf8'];
      for (let i = 4; i >= 1; i--) { const gr = g.createRadialGradient(cx, cy, r * 0.2, cx, cy, r * (1 + i * 0.55)); gr.addColorStop(0, cor[0] + '55'); gr.addColorStop(1, cor[1] + '00'); g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, r * (1 + i * 0.55), 0, 6.28); g.fill(); }
      const gr = g.createRadialGradient(cx - r * 0.3, cy - r * 0.35, r * 0.1, cx, cy, r); gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.25, cor[0]); gr.addColorStop(1, cor[1]);
      g.fillStyle = gr; g.globalAlpha = 0.92; g.beginPath(); g.arc(cx, cy, r, 0, 6.28); g.fill(); g.globalAlpha = 1;
      g.strokeStyle = 'rgba(255,255,255,.18)'; g.lineWidth = 1.2 * devicePixelRatio; g.beginPath(); g.arc(cx, cy, base * 0.32, 0, 6.28); g.stroke();
      for (let i = 0; i < 48; i++) { const a = i / 48 * 6.28 + T * 0.08; const rr = r * 1.35 + Math.sin(T + i) * 6; g.globalAlpha = 0.25 + 0.5 * e * ((i % 3) / 2); g.fillStyle = '#fff'; g.beginPath(); g.arc(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, 1.6 * devicePixelRatio, 0, 6.28); g.fill(); }
      g.globalAlpha = 1; return;
    }
    if (id === 'aurora') {
      ceu('#030712', '#0b1026'); estrelas(0.8);
      g.globalCompositeOperation = 'lighter';
      if (!st.grads) st.grads = [['#22d3ee', 0.0], ['#34d399', 1.1], ['#a78bfa', 2.2], ['#f472b6', 3.3]].map(([c, ph]) => { const gr = g.createLinearGradient(0, -1, 0, 0.12); gr.addColorStop(0, c + '00'); gr.addColorStop(0.7, c + '26'); gr.addColorStop(0.9, c + '70'); gr.addColorStop(1, c + '00'); return [gr, ph]; });
      const sx = Math.ceil(w / 180);
      st.grads.forEach(([gr, ph], k) => {
        g.fillStyle = gr;
        for (let x = 0; x < w; x += sx) {
          const u = x / w; const y = h * (0.36 + 0.05 * k) + Math.sin(u * 4.2 + T * 0.22 + ph) * h * 0.1 + Math.sin(u * 9.5 - T * 0.35 + ph * 1.7) * h * 0.035;
          const hh = h * (0.16 + 0.1 * Math.sin(u * 6 + T * 0.45 + ph) + 0.05 * Math.sin(u * 23 + T * 1.1 + k)) * (0.6 + 0.4 * Math.sin(u * 2.3 + T * 0.15 + ph));
          g.setTransform(1, 0, 0, Math.max(1, hh), x, y); g.fillRect(0, -1, sx, 1.12);
        }
      });
      g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
      g.fillStyle = '#02040c'; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += w / 40) g.lineTo(x, h * 0.86 - Math.abs(Math.sin(x / w * 9)) * h * 0.05 - Math.sin(x / w * 3) * h * 0.03); g.lineTo(w, h); g.fill();
      return;
    }
    if (id === 'oceano') {
      ceu('#050a1f', '#1b1847'); estrelas(0.6);
      const mx = w * 0.68, my = h * 0.26, mr = Math.min(w, h) * 0.07;
      const gl = g.createRadialGradient(mx, my, mr, mx, my, mr * 5); gl.addColorStop(0, 'rgba(220,230,255,.35)'); gl.addColorStop(1, 'rgba(220,230,255,0)'); g.fillStyle = gl; g.beginPath(); g.arc(mx, my, mr * 5, 0, 6.28); g.fill();
      g.fillStyle = '#eef2ff'; g.beginPath(); g.arc(mx, my, mr, 0, 6.28); g.fill();
      const hz = h * 0.55;
      for (let k = 0; k < 7; k++) {
        const y0 = hz + (h - hz) * (k / 7) ** 1.4; const amp = 3 + k * 4; const cor = `hsla(${232 - k * 6}, 60%, ${16 + k * 3}%, 1)`;
        g.fillStyle = cor; g.beginPath(); g.moveTo(0, h);
        for (let x = 0; x <= w; x += w / 80) g.lineTo(x, y0 + Math.sin(x / w * (6 + k) + T * (0.5 + k * 0.12)) * amp * devicePixelRatio + Math.sin(x / w * 17 - T * 0.9) * amp * 0.3);
        g.lineTo(w, h); g.fill();
      }
      for (let i = 0; i < 40; i++) { const y = hz + (h - hz) * (i / 40); const ww = (8 + i * 2.2) * (0.6 + 0.4 * Math.sin(T * 2 + i)); g.fillStyle = `rgba(230,235,255,${0.35 - i / 140})`; g.fillRect(mx - ww / 2 + Math.sin(T + i * 0.7) * 6, y, ww, 1.5 * devicePixelRatio); }
      return;
    }
    if (id === 'estrelas') {
      ceu('#02030a', '#0d0b26');
      g.save(); g.translate(w / 2, h / 2); g.rotate(-0.5); const gm = g.createLinearGradient(0, -h * 0.25, 0, h * 0.25); gm.addColorStop(0, 'rgba(167,139,250,0)'); gm.addColorStop(0.5, 'rgba(167,139,250,.16)'); gm.addColorStop(1, 'rgba(56,189,248,0)'); g.fillStyle = gm; g.fillRect(-w, -h * 0.25, w * 2, h * 0.5); g.restore();
      for (const st2 of st.stars) st2[1] = st2[1] > 0.99 ? st2[1] : st2[1];
      estrelas(1);
      if (!st.cad && Math.random() < 0.004 * m * q) st.cad = { x: R(0.2, 0.9) * w, y: R(0.05, 0.4) * h, t: 0 };
      if (st.cad) { const c = st.cad; c.t += 0.016 * q; const len = w * 0.12; const x = c.x - c.t * w * 0.5, y = c.y + c.t * h * 0.3; const gr = g.createLinearGradient(x, y, x + len, y - len * 0.6); gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.strokeStyle = gr; g.lineWidth = 2 * devicePixelRatio; g.beginPath(); g.moveTo(x, y); g.lineTo(x + len, y - len * 0.6); g.stroke(); if (c.t > 0.8) st.cad = null; }
      g.fillStyle = '#01020a'; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += w / 50) g.lineTo(x, h * 0.9 - Math.sin(x / w * 4 + 1) * h * 0.04 - Math.abs(Math.sin(x / w * 13)) * h * 0.02); g.lineTo(w, h); g.fill();
      return;
    }
    if (id === 'chuva') {
      ceu('#0a0f24', '#1a1036');
      for (const [x, y, r, c, a] of st.bokeh) { const xx = x * w + Math.sin(T * 0.1 + r) * 10, yy = y * h; const gr = g.createRadialGradient(xx, yy, 0, xx, yy, r * devicePixelRatio); gr.addColorStop(0, c); gr.addColorStop(1, c + '00'); g.globalAlpha = a * (0.8 + 0.2 * Math.sin(T + r)); g.fillStyle = gr; g.beginPath(); g.arc(xx, yy, r * devicePixelRatio, 0, 6.28); g.fill(); }
      g.globalAlpha = 1;
      if (st.drops.length < 140) st.drops.push([Math.random() * w, -20, R(4, 11) * devicePixelRatio, R(0.4, 1)]);
      g.strokeStyle = 'rgba(200,215,255,.35)'; g.lineWidth = 1 * devicePixelRatio;
      for (const d of st.drops) { d[1] += d[2] * m * q; if (d[1] > h) { d[1] = -20; d[0] = Math.random() * w; } g.globalAlpha = d[3] * 0.6; g.beginPath(); g.moveTo(d[0], d[1]); g.lineTo(d[0] - 1, d[1] + d[2] * 2.2); g.stroke(); }
      g.globalAlpha = 1;
      return;
    }
  };
}

// ---------- ecrã imersivo ----------
function imersivo(cfg) {
  // cfg: {tipo 'respirar'|'meditar'|'guiado'|'paisagem', nome, cena, seg (duração ou 0), padrao, passos, som:[id,vol], intervalo, voz, tons, vib}
  const ov = document.createElement('div'); ov.className = 'rx-ov'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-label', cfg.nome);
  ov.innerHTML = `<canvas class="rx-cv"></canvas>
    <button class="rx-x" data-x="1" aria-label="Fechar">${icon('fechar')}</button>
    <div class="rx-centro"><div class="rx-fase" aria-live="polite"></div><div class="rx-sub"></div></div>
    <div class="rx-intro"><span class="eyebrow">${esc(cfg.tipoNome || '')}</span><h2>${esc(cfg.nome)}</h2><p>${esc(cfg.txt || '')}</p><p class="rx-q">Como te sentes agora?</p><div class="rx-caras" data-g="antes">${CARAS.map((c, i) => `<button data-v="${i + 1}" aria-label="${i + 1} de 5">${c}</button>`).join('')}</div><button class="btn rx-go" data-go="1">Começar</button></div>
    <div class="rx-bar"><button class="rx-b" data-p="1" aria-label="Pausa">${icon('pausa')}</button><span class="rx-tempo"></span><button class="rx-b" data-mute="1" aria-label="Som">${icon('nota')}</button><button class="rx-b" data-fim="1" aria-label="Terminar">${icon('fechar')}</button></div>
    <div class="rx-fim" hidden><h2>Muito bem.</h2><p class="rx-q">Como te sentes agora?</p><div class="rx-caras" data-g="depois">${CARAS.map((c, i) => `<button data-v="${i + 1}" aria-label="${i + 1} de 5">${c}</button>`).join('')}</div><button class="btn ghost" data-x="1">Fechar</button></div>`;
  if (cfg.tipo === 'guiado') ov.dataset.tipo = 'guiado';
  document.body.appendChild(ov); document.body.classList.add('rx-on');
  const cv = solta(ov.querySelector('.rx-cv')); const g = cv.getContext('2d'); const desenha = cena(cfg.cena || 'orb');
  const $ = (s) => ov.querySelector(s);
  let raf = 0, inicio = 0, pausaEm = 0, pausado = 0, corre = false, acabou = false, antes = null, wake = null, mute = false, faseIdx = -1, passoIdx = -1, ultimoSino = 0;
  const tempo = () => (corre ? ((pausaEm || performance.now()) - inicio - pausado) / 1000 : 0);
  const ciclo = cfg.padrao ? cfg.padrao.fases.reduce((a, [, s]) => a + s, 0) : 0;
  const passosT = cfg.passos ? cfg.passos.reduce((a, [, s]) => { a.push((a[a.length - 1] || 0) + s); return a; }, []) : [];
  const total = cfg.passos ? passosT[passosT.length - 1] : cfg.seg || 0;
  const somOn = () => { if (cfg.som && !mute) tocar(cfg.som[0], cfg.som[1]); };

  function frame(t) {
    const dpr = Math.min(devicePixelRatio || 1, 1.75); const w = Math.round(innerWidth * dpr), h = Math.round(innerHeight * dpr);
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    const s = tempo(); let extra = null;
    if (cfg.padrao && corre) {
      let x = s % ciclo, i = 0; while (x >= cfg.padrao.fases[i][1]) { x -= cfg.padrao.fases[i][1]; i++; }
      const [fase, dur] = cfg.padrao.fases[i]; const p = x / dur; const ease = (1 - Math.cos(Math.PI * p)) / 2;
      const prev = cfg.padrao.fases[(i - 1 + cfg.padrao.fases.length) % cfg.padrao.fases.length][0];
      const e = fase === 'in' ? (cfg.padrao.fases.some(([f]) => f === 'in2') ? ease * 0.8 : ease) : fase === 'in2' ? 0.8 + 0.2 * ease : fase === 'holdIn' ? 1 : fase === 'out' ? (1 - ease) : 0;
      extra = { e, fase };
      if (i !== faseIdx && !pausaEm) {
        faseIdx = i; $('.rx-fase').textContent = NOME_FASE[fase];
        if (cfg.tons && !mute) tom(fase.startsWith('hold') ? 'hold' : fase === 'out' ? 'out' : 'in', dur);
        if (cfg.vib) vibra(fase === 'out' ? 'leve' : 'toque');
        if (cfg.voz && !mute && dur >= 3) fala(NOME_FASE[fase]);
        void prev;
      }
      $('.rx-sub').textContent = Math.ceil(dur - x);
    } else if (cfg.passos && corre && !pausaEm) {
      const i = passosT.findIndex((x) => s < x);
      if (i !== passoIdx && i >= 0) { passoIdx = i; const txt = cfg.passos[i][0]; const el = $('.rx-fase'); el.classList.remove('rx-in'); void el.offsetWidth; el.classList.add('rx-in'); el.textContent = txt; if (!mute && cfg.voz !== false) fala(txt); }
    } else if (cfg.tipo === 'meditar' && corre && !pausaEm) {
      $('.rx-fase').textContent = cfg.seg ? mmss(Math.max(0, cfg.seg - s)) : mmss(s);
      if (cfg.intervalo && s - ultimoSino >= cfg.intervalo * 60 && s < cfg.seg - 5) { ultimoSino = s; if (!mute) sino(0.2); }
    }
    if (corre) $('.rx-tempo').textContent = total ? mmss(Math.max(0, total - s)) : mmss(s);
    desenha(g, w, h, t, extra);
    if (corre && total && s >= total && !acabou) termina(true);
    raf = pede(frame);
  }
  async function comecar() {
    ov.classList.add('a-correr'); $('.rx-intro').hidden = true; corre = true; inicio = performance.now();
    try { wake = await navigator.wakeLock?.request('screen'); } catch (e) { wake = null; }
    if (cfg.tipo === 'meditar' || cfg.tipo === 'guiado') sino(0.3);
    somOn();
    if (cfg.tipo === 'paisagem') { $('.rx-fase').textContent = ''; $('.rx-centro').classList.add('so-cena'); }
  }
  async function termina(natural) {
    if (acabou) return; acabou = true; const min = Math.round(tempo() / 6) / 10;
    if (natural && (cfg.tipo === 'meditar' || cfg.tipo === 'guiado')) sino(0.35);
    speechSynthesis?.cancel?.();
    if (cfg.som) parar(cfg.som[0], 3);
    ov.classList.remove('a-correr'); ov.classList.add('acabou'); $('.rx-fim').hidden = false; $('.rx-bar').hidden = true; $('.rx-fase').textContent = ''; $('.rx-sub').textContent = '';
    vibra('feito');
    ov.dataset.min = min;
  }
  async function fecha(depois = null) {
    larga(raf); speechSynthesis?.cancel?.(); if (cfg.som) parar(cfg.som[0], 1.5); wake?.release?.().catch(() => {});
    const min = Number(ov.dataset.min || (Math.round(tempo() / 6) / 10));
    if (corre && min >= 0.1) await regista({ tipo: cfg.tipo, nome: cfg.nome, min, antes, depois });
    document.removeEventListener('keydown', onKey); ov.classList.add('sai'); document.body.classList.remove('rx-on');
    setTimeout(() => ov.remove(), 400);
    window.dispatchEvent(new CustomEvent('fp-relax'));
  }
  const onKey = (e) => { if (e.key === 'Escape') { e.preventDefault(); if (acabou || !corre) fecha(); else termina(false); } if (e.key === ' ' && corre && !acabou) { e.preventDefault(); $('[data-p]').click(); } };
  document.addEventListener('keydown', onKey);
  ov.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    const cx = b.closest('.rx-caras');
    if (cx) { const v = Number(b.dataset.v); cx.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); if (cx.dataset.g === 'antes') antes = v; else { fecha(v); } return; }
    if (b.dataset.go) { comecar(); return; }
    if (b.dataset.x) { if (corre && !acabou) termina(false); else fecha(); return; }
    if (b.dataset.fim) { termina(false); return; }
    if (b.dataset.p) {
      if (pausaEm) { pausado += performance.now() - pausaEm; pausaEm = 0; faseIdx = -1; passoIdx = -1; b.innerHTML = icon('pausa'); somOn(); }
      else { pausaEm = performance.now(); b.innerHTML = icon('play'); speechSynthesis?.cancel?.(); if (cfg.som) parar(cfg.som[0], 1); $('.rx-fase').textContent = 'Em pausa'; }
      return;
    }
    if (b.dataset.mute) { mute = !mute; b.classList.toggle('off', mute); if (mute) { speechSynthesis?.cancel?.(); if (cfg.som) parar(cfg.som[0], 0.6); } else somOn(); }
  });
  raf = pede(frame);
  $('.rx-go').focus();
  return ov;
}

// ---------- secção ----------
export function renderRelaxar(main) {
  let disposed = false, videos = [], hist = [], videoAberto = null;
  const st = { tab: sessionStorage.getItem('fp-rx-tab') || 'respirar', min: Number(localStorage.getItem('fp-rx-min') || 3), voz: localStorage.getItem('fp-rx-voz') !== '0', tons: localStorage.getItem('fp-rx-tons') !== '0', vib: localStorage.getItem('fp-rx-vib') !== '0', medMin: 10, medInt: 0, medSom: 'tacas', medCena: 'aurora', desliga: 0 };
  const TABS = [['respirar', 'Respirar'], ['sons', 'Sons'], ['meditar', 'Meditar'], ['guiados', 'Guiados'], ['paisagens', 'Paisagens'], ['progresso', 'Progresso']];
  main.innerHTML = `<div class="rx">
    <section class="rx-hero">${re('cascata')}
      <div class="rx-hero-t"><span class="eyebrow">Relaxar</span><h1 class="title">Respira. Estás aqui.</h1><p>Uns minutos para abrandar, quando precisares.</p>
        <div class="rx-rapido"><button class="btn" data-rapido="suspiro">1 min de alívio rápido</button><button class="btn ghost" data-rapido="pausa">Pausa de 3 min</button><button class="btn ghost" data-rapido="dormir">Para adormecer</button></div></div>
      <div class="rx-hero-k" id="rx-k"></div></section>
    <div class="seg rx-tabs" role="tablist" aria-label="Vista">${TABS.map(([v, l]) => `<button role="tab" data-tab="${v}">${l}</button>`).join('')}</div>
    <div id="rx-body"></div></div>
    <div class="toast" id="rx-toast" role="status" aria-live="polite"></div>`;
  const $ = (s) => main.querySelector(s);
  const toast = (m) => { const t = $('#rx-toast'); if (!t) return; t.textContent = m; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 2600); };

  async function load() {
    const v = await db.get('settings', 'relax-videos').catch(() => null); videos = Array.isArray(v) ? v : [];
    hist = await historico(60);
    if (disposed) return; kpis(); paint();
  }
  function seguidos() { let n = 0; for (let i = hist[0]?.v.min ? 0 : 1; i < hist.length; i++) { if (hist[i].v.min > 0) n++; else break; } return n; }
  function kpis() {
    const semana = hist.slice(0, 7).reduce((a, x) => a + x.v.min, 0);
    $('#rx-k').innerHTML = `<div><b>${String(Math.round((hist[0]?.v.min || 0) * 10) / 10).replace('.', ',')}</b><small>min hoje</small></div><div><b>${String(Math.round(semana)).replace('.', ',')}</b><small>min esta semana</small></div><div><b>${seguidos()}</b><small>${seguidos() === 1 ? 'dia seguido' : 'dias seguidos'}</small></div>`;
  }

  const preview = (p) => { const tot = p.fases.reduce((a, [, s]) => a + s, 0); return `<span class="rx-prev" style="--d:${tot}s" aria-hidden="true"><i></i></span>`; };
  const opcoes = () => `<div class="rx-ops"><div class="seg seg-mini" role="radiogroup" aria-label="Duração">${[1, 3, 5, 10].map((m) => `<button role="radio" data-min="${m}" aria-checked="${st.min === m}">${m} min</button>`).join('')}</div>
    <button class="chip rx-tg" data-op="voz" aria-pressed="${st.voz}">Voz</button><button class="chip rx-tg" data-op="tons" aria-pressed="${st.tons}">Tom</button><button class="chip rx-tg" data-op="vib" aria-pressed="${st.vib}">Vibração</button></div>`;

  function vistaRespirar() {
    return opcoes() + `<div class="rx-grid">${PADROES.map((p) => `<button class="card rx-card" data-resp="${p.id}">${preview(p)}<span class="rx-card-t"><b>${esc(p.nome)}</b><small>${esc(p.txt)}</small><em>${p.fases.map(([f, s]) => `${NOME_FASE[f].split(' ')[0]} ${String(s).replace('.', ',')}`).join(' · ')}</em></span></button>`).join('')}</div>`;
  }
  function vistaSons() {
    const on = new Map(aTocar());
    return `<div class="rx-mix-h"><div class="rx-chips">${MISTURAS.map(([n], i) => `<button class="chip" data-mistura="${i}">${esc(n)}</button>`).join('')}</div>
      <div class="rx-mix-a"><label>Desligar em <select id="rx-desliga">${[[0, 'Nunca'], [15, '15 min'], [30, '30 min'], [60, '1 hora'], [90, '1 h 30']].map(([v, l]) => `<option value="${v}"${st.desliga === v ? ' selected' : ''}>${l}</option>`).join('')}</select></label>${on.size ? '<button class="btn ghost small" data-silencio="1">Parar tudo</button>' : ''}</div></div>
      <div class="rx-sons">${SONS.map(([id, nome]) => `<div class="rx-som${on.has(id) ? ' on' : ''}" data-som="${id}"><button class="rx-som-b" data-tsom="${id}" aria-pressed="${on.has(id)}"><img class="rx-som-f" src="img/real/som-${id}.webp" alt="" decoding="async"><span class="rx-som-eq" aria-hidden="true"><i></i><i></i><i></i></span><b>${esc(nome)}</b></button><button class="rx-som-x" data-ecra="${id}" aria-label="${esc(nome)} em ecrã inteiro">${icon('inteiro')}Ecrã inteiro</button><input type="range" min="0" max="1" step="0.01" value="${on.get(id) ?? 0.6}" style="--v:${on.get(id) ?? 0.6}" data-vol="${id}" aria-label="Volume de ${esc(nome)}"></div>`).join('')}</div>
      <p class="hint">A natureza são gravações reais, guardadas no aparelho para tocarem sem internet. Os sons continuam a tocar se mudares de secção.</p>`;
  }
  function vistaMeditar() {
    return `<section class="card rx-med"><div class="rx-med-t"><h2>Meditação com sinos</h2><p class="hint">Um sino a abrir, outro a fechar, e silêncio ou som de fundo pelo meio.</p></div>
      <div class="rx-med-g"><span class="lbl">Duração</span><div class="seg seg-mini" role="radiogroup">${[3, 5, 10, 15, 20, 30].map((m) => `<button role="radio" data-medmin="${m}" aria-checked="${st.medMin === m}">${m}</button>`).join('')}</div>
      <span class="lbl">Sino a meio</span><div class="seg seg-mini" role="radiogroup">${[[0, 'Não'], [1, 'Cada min'], [5, 'Cada 5 min']].map(([v, l]) => `<button role="radio" data-medint="${v}" aria-checked="${st.medInt === v}">${l}</button>`).join('')}</div>
      <span class="lbl">Fundo</span><div class="seg seg-mini" role="radiogroup">${[['', 'Silêncio'], ['tacas', 'Taças'], ['chuva', 'Chuva'], ['mar', 'Mar'], ['vento', 'Vento'], ['passaros', 'Pássaros'], ['grilos', 'Grilos']].map(([v, l]) => `<button role="radio" data-medsom="${v}" aria-checked="${st.medSom === v}">${l}</button>`).join('')}</div>
      <span class="lbl">Imagem</span><div class="seg seg-mini" role="radiogroup">${[['orb', 'Luz'], ...CENAS.map((c) => [c.id, c.nome])].map(([v, l]) => `<button role="radio" data-medcena="${v}" aria-checked="${st.medCena === v}">${l}</button>`).join('')}</div></div>
      <button class="btn rx-big" data-meditar="1">Começar ${st.medMin} min</button></section>`;
  }
  function vistaGuiados() {
    return `<div class="rx-grid">${GUIADOS.map((x, i) => `<button class="card rx-card rx-guia" data-guiado="${x.id}"><span class="rx-num" aria-hidden="true">${String(i + 1).padStart(2, '0')}</span><span class="rx-card-t"><b>${esc(x.nome)}</b><small>${esc(x.txt)}</small><em>${x.min} min · voz em português</em></span></button>`).join('')}</div>
      ${vozPT() ? '' : '<p class="hint">Este aparelho não tem voz em português de Portugal instalada: o texto aparece no ecrã. No Windows: Definições, Hora e idioma, Voz, Adicionar vozes, Português (Portugal).</p>'}`;
  }
  function vistaPaisagens() {
    const ab = videoAberto && videos.find((v) => v.id === videoAberto);
    return `<div class="rx-cenas">${CENAS.map((c) => `<button class="rx-cena rx-cena-${c.id}" data-cena="${c.id}"><span class="rx-cena-img" aria-hidden="true"><i></i><i></i></span><b>${esc(c.nome)}</b><small>${esc(c.txt)}</small></button>`).join('')}</div>
      <h2 class="mu-h2">Os meus vídeos</h2>
      ${ab ? `<section class="card mu-player"><div class="mu-player-h"><b>${esc(ab.nome)}</b><button class="btn ghost small" data-fecharv="1">Fechar</button></div><div class="rx-yt"><iframe src="https://www.youtube-nocookie.com/embed/${esc(ab.yt)}?rel=0" title="${esc(ab.nome)}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen loading="lazy"></iframe></div></section>` : ''}
      <section class="card mu-addlink"><form id="rx-vid" class="cn-key"><input name="u" placeholder="Cola o link de um vídeo do YouTube (lareira, chuva, natureza…)" autocomplete="off" aria-label="Link do YouTube"><button class="btn">Guardar</button></form><p class="hint">Guarda aqui os vídeos que te acalmam e vê-os sem anúncios de recomendação no fim.</p></section>
      ${videos.length ? `<div class="mu-pls">${videos.map((v) => `<div class="mu-pl${v.id === videoAberto ? ' on' : ''}"><button class="mu-pl-b" data-video="${esc(v.id)}"><span class="mu-pl-img rx-vthumb"><img src="https://i.ytimg.com/vi/${esc(v.yt)}/hqdefault.jpg" alt="" loading="lazy" referrerpolicy="no-referrer"></span><b>${esc(v.nome)}</b></button><button class="mu-pl-x" data-delv="${esc(v.id)}" aria-label="Tirar">${icon('fechar')}</button></div>`).join('')}</div>` : ''}`;
  }
  function vistaProgresso() {
    const ult = hist.slice(0, 14).reverse(); const mx = Math.max(5, ...ult.map((x) => x.v.min));
    const sess = hist.flatMap((x) => x.v.s.map((s) => ({ ...s, k: x.k }))).slice(0, 400);
    const comAmbos = sess.filter((s) => s.antes && s.depois); const ganho = comAmbos.length ? comAmbos.reduce((a, s) => a + (s.depois - s.antes), 0) / comAmbos.length : null;
    const porTipo = {}; sess.forEach((s) => { porTipo[s.nome] = (porTipo[s.nome] || 0) + s.min; });
    const top = Object.entries(porTipo).sort((a, b) => b[1] - a[1]).slice(0, 5);
    const recentes = hist.slice(0, 14).flatMap((x) => x.v.s.slice().reverse().map((s) => ({ ...s, k: x.k }))).slice(0, 8);
    return `<div class="rn-kpis"><div class="card"><small>Este mês</small><b>${Math.round(hist.slice(0, 30).reduce((a, x) => a + x.v.min, 0))} min</b></div><div class="card"><small>Sessões (60 dias)</small><b>${sess.length}</b></div><div class="card"><small>Dias seguidos</small><b>${seguidos()}</b></div><div class="card"><small>Como ficas depois</small><b>${ganho === null ? '—' : (ganho >= 0 ? '+' : '') + String(Math.round(ganho * 10) / 10).replace('.', ',')}</b></div></div>
      <section class="card rx-chart"><h2 class="card-title">Últimos 14 dias</h2><div class="rx-bars">${ult.map((x) => `<span title="${x.v.min} min"><i style="height:${Math.max(2, 100 * x.v.min / mx)}%"></i><small>${DIAS[x.d.getDay()]}</small></span>`).join('')}</div></section>
      <div class="rx-2">${top.length ? `<section class="card rx-lista"><h2 class="card-title">O que mais fazes</h2>${top.map(([n, m]) => `<div><span>${esc(n)}</span><b>${Math.round(m)} min</b></div>`).join('')}</section>` : ''}
      ${recentes.length ? `<section class="card rx-lista"><h2 class="card-title">Últimas sessões</h2>${recentes.map((s) => `<div><span>${esc(s.nome)} <small>${s.k.slice(8)}/${s.k.slice(5, 7)} ${s.h || ''}</small></span><b>${s.antes ? CARAS[s.antes - 1] : ''}${s.antes && s.depois ? ' → ' : ''}${s.depois ? CARAS[s.depois - 1] : ''} ${String(s.min).replace('.', ',')} min</b></div>`).join('')}</section>` : '<section class="card lv-empty"><h2>Ainda sem sessões</h2><p>Começa por um minuto de respiração. No fim diz como te sentes e aqui vês a diferença.</p></section>'}</div>`;
  }

  function paint() {
    if (disposed) return;
    main.querySelectorAll('[data-tab]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === st.tab)));
    const V = { respirar: vistaRespirar, sons: vistaSons, meditar: vistaMeditar, guiados: vistaGuiados, paisagens: vistaPaisagens, progresso: vistaProgresso };
    $('#rx-body').innerHTML = (V[st.tab] || vistaRespirar)();
    if (st.tab === 'sons') mexeSons();
  }

  // Os quadros dos sons mexem enquanto estão à vista. O mesmo vídeo passa de um desenho para o outro, para não recomeçar.
  const SO_FOTO = new Set(['tacas', 'trovoada']), filmes = new Map();
  function mexe(cx) {
    const id = cx.dataset.som; if (SO_FOTO.has(id) || reduzido() || navigator.connection?.saveData) return;
    let v = filmes.get(id);
    if (!v) { v = document.createElement('video'); v.muted = v.loop = v.playsInline = v.disablePictureInPicture = true; v.tabIndex = -1; v.className = 'rx-som-f'; v.addEventListener('playing', () => v.classList.add('ve')); v.src = `img/real/som-${id}.mp4`; filmes.set(id, v); }
    if (v.parentNode !== cx.firstElementChild) cx.querySelector('img').after(v);
    v.play().catch(() => {});
  }
  // Só o que está no ecrã mexe; ao sair, para.
  const soVista = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting && e.target.isConnected) mexe(e.target); else filmes.get(e.target.dataset.som)?.pause(); }), { threshold: .15 });
  const mexeSons = () => { soVista.disconnect(); main.querySelectorAll('.rx-som').forEach((cx) => soVista.observe(cx)); };

  // Em ecrã inteiro, os quadros por trás param; ao sair, o som continua e tudo volta a mexer.
  const abreEcra = (id) => { soVista.disconnect(); filmes.forEach((v) => v.pause()); ecraSom(id, SONS.find(([x]) => x === id)[1], () => { if (disposed) return; paint(); $(`[data-ecra="${id}"]`)?.focus({ preventScroll: true }); }); };

  let desligaT = null;
  const programaDesliga = () => { clearTimeout(desligaT); if (st.desliga && aTocar().length) desligaT = setTimeout(() => { pararTudo(8); fechaEcraSom(); pillSons(); if (!disposed && st.tab === 'sons') paint(); }, st.desliga * 60000); };
  const respirar = (id, min = st.min) => { const p = PADROES.find((x) => x.id === id); imersivo({ tipo: 'respirar', tipoNome: 'Respiração · ' + min + ' min', nome: p.nome, txt: p.txt, cena: 'orb', padrao: p, seg: Math.round(min * 60 / p.fases.reduce((a, [, s]) => a + s, 0)) * p.fases.reduce((a, [, s]) => a + s, 0), voz: st.voz, tons: st.tons, vib: st.vib }); };
  const guiado = (id) => { const x = GUIADOS.find((y) => y.id === id); imersivo({ tipo: 'guiado', tipoNome: 'Guiado · ' + x.min + ' min', nome: x.nome, txt: x.txt, cena: id === 'dormir' ? 'estrelas' : id === 'ansiedade' ? 'oceano' : 'aurora', passos: x.passos, som: id === 'dormir' ? ['chuva', 0.3] : ['vento', 0.2], voz: true }); };

  const onClick = async (e) => {
    const b = e.target.closest('button'); if (!b || !main.contains(b)) return;
    if (b.dataset.tab) { st.tab = b.dataset.tab; sessionStorage.setItem('fp-rx-tab', st.tab); paint(); return; }
    if (b.dataset.rapido) { if (b.dataset.rapido === 'suspiro') respirar('suspiro', 1); else guiado(b.dataset.rapido); return; }
    if (b.dataset.min) { st.min = Number(b.dataset.min); localStorage.setItem('fp-rx-min', st.min); paint(); return; }
    if (b.dataset.op) { st[b.dataset.op] = !st[b.dataset.op]; localStorage.setItem('fp-rx-' + b.dataset.op, st[b.dataset.op] ? '1' : '0'); b.setAttribute('aria-pressed', String(st[b.dataset.op])); if (b.dataset.op === 'voz' && st.voz && !vozPT()) toast('Não há voz em português de Portugal neste aparelho.'); return; }
    if (b.dataset.resp) { respirar(b.dataset.resp); return; }
    if (b.dataset.ecra) { abreEcra(b.dataset.ecra); return; }
    if (b.dataset.tsom) { const id = b.dataset.tsom; if (aTocar().some(([x]) => x === id)) parar(id); else tocar(id, Number($(`[data-vol="${id}"]`)?.value || 0.6)); vibra('leve'); programaDesliga(); paint(); pillSons(); return; }
    if (b.dataset.mistura !== undefined) { pararTudo(1); setTimeout(() => { MISTURAS[Number(b.dataset.mistura)][1].forEach(([id, v]) => tocar(id, v)); programaDesliga(); paint(); }, 300); return; }
    if (b.dataset.silencio) { pararTudo(1.5); clearTimeout(desligaT); setTimeout(paint, 100); return; }
    if (b.dataset.medmin) { st.medMin = Number(b.dataset.medmin); paint(); return; }
    if (b.dataset.medint !== undefined) { st.medInt = Number(b.dataset.medint); paint(); return; }
    if (b.dataset.medsom !== undefined) { st.medSom = b.dataset.medsom; paint(); return; }
    if (b.dataset.medcena) { st.medCena = b.dataset.medcena; paint(); return; }
    if (b.dataset.meditar) { imersivo({ tipo: 'meditar', tipoNome: 'Meditação', nome: st.medMin + ' minutos de silêncio', txt: 'Senta-te confortável. Quando a cabeça fugir, volta com calma à respiração.', cena: st.medCena, seg: st.medMin * 60, intervalo: st.medInt, som: st.medSom ? [st.medSom, 0.45] : null }); return; }
    if (b.dataset.guiado) { guiado(b.dataset.guiado); return; }
    if (b.dataset.cena) { const c = CENAS.find((x) => x.id === b.dataset.cena); imersivo({ tipo: 'paisagem', tipoNome: 'Paisagem', nome: c.nome, txt: c.txt + ' Fica o tempo que quiseres.', cena: c.id, som: c.som }); return; }
    if (b.dataset.video) { videoAberto = videoAberto === b.dataset.video ? null : b.dataset.video; paint(); $('.mu-player')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); return; }
    if (b.dataset.fecharv) { videoAberto = null; paint(); return; }
    if (b.dataset.delv) { videos = videos.filter((v) => v.id !== b.dataset.delv); await comAnular('Vídeo tirado', () => db.set('settings', 'relax-videos', videos)); if (videoAberto === b.dataset.delv) videoAberto = null; paint(); }
  };
  const onInput = (e) => { if (e.target.dataset.vol) { e.target.style.setProperty('--v', e.target.value); volume(e.target.dataset.vol, Number(e.target.value)); } };
  const onChange = (e) => { if (e.target.id === 'rx-desliga') { st.desliga = Number(e.target.value); programaDesliga(); toast(st.desliga ? `Os sons desligam-se daqui a ${e.target.selectedOptions[0].textContent}.` : 'Os sons ficam a tocar.'); } };
  const onSubmit = async (e) => {
    if (e.target.id !== 'rx-vid') return; e.preventDefault();
    const u = e.target.u.value.trim(); const m = u.match(/(?:youtu\.be\/|v=|\/shorts\/|\/embed\/|\/live\/)([A-Za-z0-9_-]{11})/);
    if (!m) { toast('Esse link não é de um vídeo do YouTube.'); return; }
    let nome = 'Vídeo';
    try { const r = await fetch('https://www.youtube.com/oembed?format=json&url=' + encodeURIComponent('https://www.youtube.com/watch?v=' + m[1])); if (r.ok) nome = (await r.json()).title || nome; } catch (er) { /* fica «Vídeo» */ }
    const v = { id: Date.now().toString(36), yt: m[1], nome }; videos.unshift(v); await db.set('settings', 'relax-videos', videos); videoAberto = v.id; e.target.reset(); toast('Guardado.'); paint();
  };
  const onRelax = () => load();
  main.addEventListener('click', onClick); main.addEventListener('input', onInput); main.addEventListener('change', onChange); main.addEventListener('submit', onSubmit);
  const onFalhou = () => { toast('Este som ainda não está no aparelho. Liga a internet e tenta outra vez.'); if (st.tab === 'sons') paint(); };
  window.addEventListener('fp-relax', onRelax); window.addEventListener('fp-som-falhou', onFalhou);
  pillSons(); load(); guardaSons();
  return () => { disposed = true; soVista.disconnect(); main.removeEventListener('click', onClick); main.removeEventListener('input', onInput); main.removeEventListener('change', onChange); main.removeEventListener('submit', onSubmit); window.removeEventListener('fp-relax', onRelax); window.removeEventListener('fp-som-falhou', onFalhou); pillSons(); };
}
