// Reuniões: gravador gratuito. Grava o áudio, transcreve ao vivo (português ou inglês, uma língua de cada vez,
// com a transcrição de voz do navegador), faz um resumo organizado automaticamente (sem IA paga) e traduz com
// o tradutor que vem no Chrome do computador.
// Store 'reunioes' (sincroniza): 'r:<id>' {id,title,date,dur,lang,fonte,partes:[{t,lang,text,tr}],participantes,notas,audio,trLang}
// Store 'audio' (só neste aparelho, escrita sem sincronizar): <id> → Blob
import { comAnular } from './anular.js';
import { db } from './db.js';
import { vibra } from './toque.js';
import { icon } from './icones.js';
import { caixaVazia } from './vazio.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2));
const MES3 = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const dkey = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const quando = (iso) => { const d = new Date(iso); return d.getDate() + ' ' + MES3[d.getMonth()] + (d.getFullYear() !== new Date().getFullYear() ? ' ' + d.getFullYear() : '') + ', ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
const relogio = (ms) => { const s = Math.floor((ms || 0) / 1000); const h = Math.floor(s / 3600); return (h ? h + ':' + String(Math.floor(s / 60) % 60).padStart(2, '0') : Math.floor(s / 60)) + ':' + String(s % 60).padStart(2, '0'); };
const duracao = (ms) => { const m = Math.round((ms || 0) / 60000); return m < 1 ? 'menos de 1 min' : m < 60 ? m + ' min' : Math.floor(m / 60) + ' h ' + (m % 60 ? (m % 60) + ' min' : ''); };
const LINGUAS = { 'pt-PT': 'Português', 'en-US': 'Inglês' };
const curto = (l) => String(l || 'pt').slice(0, 2);
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
// Transcrever a partir de uma faixa de áudio (reunião online, ficheiro): Chrome/Edge 135+ no computador.
export const faixaOK = (() => { const m = navigator.userAgent.match(/Chrom(?:e|ium)\/(\d+)/); return !!(SR && m && Number(m[1]) >= 135 && !/Android|Mobile/i.test(navigator.userAgent)); })();

// ---------- Resumo automático (regras, sem IA) ----------
const STOP = new Set(('a o os as um uma uns umas de do da dos das no na nos nas em por para pra com sem que se e ou mas como mais menos muito muita muitos muitas pouco já não sim é são era foi ser ter tem têm tenho temos tens está estão estou estamos isso isto aquilo esse essa este esta aquele aquela eu tu ele ela nós vós eles elas me te lhe nos vos lhes meu minha teu tua seu sua nosso nossa dele dela ao aos à às pelo pela pelos pelas também então porque quando onde quem qual quais lá aqui ali há vai vou vamos fazer feito pode podes podemos acho assim bem tipo coisa coisas ainda depois antes agora hoje sobre entre até cada todo toda todos todas outro outra outros outras mesmo mesma tudo nada algum alguma ok pois portanto próxima próximo próximas próximos ver dizer disse dito estar ficar fica ficou' +
  ' the a an and or but of to in on at for with without from by about as is are was were be been being have has had do does did will would can could should shall may might must i you he she it we they me him her us them my your his its our their this that these those there here what which who whom when where why how all any some no not yes so if then than too very just also only really yeah okay like get got going go think know want need one two lot thing things well right now today').split(' '));
const norm = (w) => w.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const palavras = (t) => (t.toLowerCase().match(/[\p{L}][\p{L}'-]*/gu) || []);
const RX = {
  decisao: /\b(decid\w*|ficou (combinado|acordado|definido|decidido|assente)|est[aá] (combinado|decidido|aprovado)|aprova\w*|vamos (avan[cç]ar|optar|escolher|manter|seguir com)|a decis[aã]o|concord\w*|fica assim|agreed|decided|decision|we('ll| will) go with|approved|let's go with)\b/i,
  tarefa: /\b((tenho|temos|tens|tem|t[eê]m) (de|que)|(vou|vais|vai|vamos) (enviar|mandar|tratar|preparar|fazer|ligar|marcar|rever|falar|ver|criar|escrever|atualizar|confirmar|pedir)|fic(a|as|o) (respons[aá]vel|encarregue|de)|[eé] preciso|precis(o|amos|as|a) de|n[aã]o te esque[cç]as|lembra-te|pr[oó]ximos? passos?|need to|needs to|i('ll| will)|you('ll| will)|we('ll| will) (send|prepare|do|check|call|review|follow)|action item|follow[- ]up|to-?do|by (monday|tuesday|wednesday|thursday|friday|tomorrow|next week))\b/i,
  data: /\b(hoje|amanh[aã]|depois de amanh[aã]|segunda|ter[cç]a|quarta|quinta|sexta|s[aá]bado|domingo|pr[oó]xima semana|semana que vem|fim do m[eê]s|dia \d{1,2}|\d{1,2} de (janeiro|fevereiro|mar[cç]o|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro)|(at[eé]|prazo|deadline)\b|tomorrow|monday|tuesday|wednesday|thursday|friday|next week|end of (the )?month|deadline|by the \d+)/i,
  pergunta: /(\?|^(como|quando|quem|porqu[eê]|por que|o que|qual|quais|quanto|quantos|onde|ser[aá] que|e se|what|how|when|why|who|which|where|can we|could we|should we|do we|is there|are we)\b)/i,
  numero: /(\d[\d.,]*\s?(€|euros?|%|por cento|mil|milh[oõ]es|k\b|dollars?|\$)|€\s?\d)/i
};
export function resumir(partes) {
  const frases = [];
  for (const p of partes || []) {
    const bits = String(p.text || '').split(/(?<=[.!?])\s+/).map((s) => s.trim()).filter((s) => s.split(/\s+/).length >= 3);
    for (const b of bits) frases.push({ t: p.t, text: b.charAt(0).toUpperCase() + b.slice(1) });
  }
  const freq = new Map();
  for (const f of frases) for (const w of palavras(f.text)) { if (w.length < 4 || STOP.has(w) || STOP.has(norm(w))) continue; freq.set(w, (freq.get(w) || 0) + 1); }
  const temas = [...freq.entries()].filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([w, n]) => ({ w, n }));
  const score = (f) => { const ws = palavras(f.text); return ws.reduce((s, w) => s + (freq.get(w) || 0), 0) / Math.sqrt(ws.length + 1); };
  const pega = (rx, max = 8) => { const seen = new Set(); return frases.filter((f) => rx.test(f.text)).filter((f) => { const k = norm(f.text).slice(0, 60); if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, max); };
  const vistos = new Set();
  const chave = frases.map((f, i) => ({ ...f, i, s: score(f) })).sort((a, b) => b.s - a.s).filter((f) => { const k = norm(f.text).slice(0, 60); if (vistos.has(k)) return false; vistos.add(k); return true; }).slice(0, 5).sort((a, b) => a.i - b.i);
  const words = frases.reduce((n, f) => n + f.text.split(/\s+/).length, 0);
  return { temas, chave, decisoes: pega(RX.decisao), tarefas: pega(RX.tarefa), datas: pega(RX.data, 6), perguntas: pega(RX.pergunta, 6), numeros: pega(RX.numero, 6), words };
}

// ---------- Tradução (Translator API do Chrome, gratuita e no aparelho) ----------
async function criaTradutor(src, dst, onProg) {
  const T = self.Translator;
  if (!T) return null;
  const opts = { sourceLanguage: src, targetLanguage: dst };
  const a = await T.availability(opts).catch(() => 'unavailable');
  if (a === 'unavailable') return null;
  return T.create({ ...opts, monitor(m) { m.addEventListener('downloadprogress', (e) => onProg && onProg(e.loaded)); } });
}
const googleTradutor = (txt, src, dst) => `https://translate.google.com/?sl=${src}&tl=${dst}&op=translate&text=${encodeURIComponent(txt.slice(0, 4800))}`;

// ---------- Gravador (vive fora da secção, para continuar a gravar se mudares de página) ----------
let rec = null; // {r, partes, inicio, pausadoMs, pausaEm, mr, chunks, ctx, analyser, streams, sr, lang, interim, semTexto, wake, saveT}
const ouvintes = new Set();
const avisa = () => ouvintes.forEach((f) => f());
export const aGravar = () => !!rec;
const tempo = () => (rec ? (rec.pausaEm || performance.now()) - rec.inicio - rec.pausadoMs : 0);

function pill() {
  let p = document.getElementById('rn-pill');
  if (!p) { p = document.createElement('a'); p.id = 'rn-pill'; p.className = 'foco-pill rn-pill'; p.href = '#/reunioes'; document.body.appendChild(p); }
  const fora = !location.hash.startsWith('#/reunioes');
  p.hidden = !rec || !fora;
  if (rec) p.innerHTML = `<i class="rn-dot"></i> A gravar <b>${relogio(tempo())}</b>`;
}
setInterval(() => { if (rec) pill(); }, 1000);
window.addEventListener('hashchange', pill);

function srArranca() {
  if (!SR || !rec || rec.pausaEm || rec.semTexto) return;
  const s = new SR(); rec.sr = s;
  s.lang = rec.lang; s.continuous = true; s.interimResults = true; s.maxAlternatives = 1;
  s.onresult = (e) => {
    let interim = '';
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const r = e.results[i]; const txt = r[0].transcript.trim(); if (!txt) continue;
      if (r.isFinal) rec.partes.push({ t: Math.max(0, tempo() - 3000), lang: rec.lang, text: txt });
      else interim += ' ' + txt;
    }
    rec.interim = interim.trim(); avisa();
  };
  s.onerror = (e) => {
    if (e.error === 'not-allowed' || e.error === 'service-not-allowed' || e.error === 'audio-capture') { rec.semTexto = e.error === 'audio-capture' ? 'mic' : 'bloqueado'; avisa(); }
    if (e.error === 'network') { rec.semRede = true; avisa(); }
  };
  s.onend = () => { if (rec && rec.sr === s && !rec.pausaEm && !rec.semTexto) setTimeout(srArranca, rec.semRede ? 3000 : 250); };
  try { if (faixaOK && rec.track) s.start(rec.track); else s.start(); } catch (e) { setTimeout(srArranca, 800); }
}

async function guardaRascunho() {
  if (!rec) return;
  rec.r.dur = tempo(); rec.r.partes = rec.partes.slice();
  await db.set('reunioes', 'r:' + rec.r.id, rec.r);
  if (rec.chunks.length) await db.setQuiet('audio', rec.r.id, new Blob(rec.chunks, { type: rec.mr.mimeType || 'audio/webm' }));
}

export async function comecarGravacao({ fonte = 'mic', lang = 'pt-PT', title = '' } = {}) {
  if (rec) return;
  const streams = [];
  const mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
  streams.push(mic);
  if (fonte === 'online') {
    const disp = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true, systemAudio: 'include', selfBrowserSurface: 'exclude' }).catch(() => null);
    if (!disp || !disp.getAudioTracks().length) { disp?.getTracks().forEach((t) => t.stop()); mic.getTracks().forEach((t) => t.stop()); throw new Error('sem-som'); }
    streams.push(disp);
  }
  const ctx = new (window.AudioContext || window.webkitAudioContext)();
  const dest = ctx.createMediaStreamDestination(); const analyser = ctx.createAnalyser(); analyser.fftSize = 1024;
  for (const st of streams) if (st.getAudioTracks().length) { const src = ctx.createMediaStreamSource(st); src.connect(dest); src.connect(analyser); }
  const mime = ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/mp4', 'audio/webm'].find((m) => window.MediaRecorder?.isTypeSupported?.(m)) || '';
  const mr = new MediaRecorder(dest.stream, { ...(mime ? { mimeType: mime } : {}), audioBitsPerSecond: 32000 });
  const now = new Date();
  const r = { id: uid(), title: title || 'Reunião de ' + quando(now.toISOString()), date: now.toISOString(), dur: 0, lang, fonte, partes: [], participantes: '', notas: '', audio: true, aGravar: true };
  rec = { r, partes: [], inicio: performance.now(), pausadoMs: 0, pausaEm: 0, mr, chunks: [], ctx, analyser, streams, lang, interim: '', track: fonte === 'online' ? dest.stream.getAudioTracks()[0] : null };
  mr.ondataavailable = (e) => { if (e.data && e.data.size && rec) rec.chunks.push(e.data); };
  mr.start(5000);
  streams[1]?.getVideoTracks()[0]?.addEventListener('ended', () => { if (rec) terminarGravacao(); });
  try { rec.wake = await navigator.wakeLock?.request('screen'); } catch (e) { /* sem wake lock */ }
  rec.saveT = setInterval(guardaRascunho, 30000);
  srArranca(); vibra('toque'); pill(); avisa();
  return r.id;
}
export function pausarGravacao() {
  if (!rec) return;
  if (rec.pausaEm) { rec.pausadoMs += performance.now() - rec.pausaEm; rec.pausaEm = 0; rec.mr.resume(); srArranca(); }
  else { rec.pausaEm = performance.now(); rec.mr.pause(); const s = rec.sr; rec.sr = null; try { s?.stop(); } catch (e) { /* já parado */ } rec.interim = ''; }
  avisa();
}
export function mudarLingua(lang) {
  if (!rec) return; rec.lang = lang; rec.r.lang = lang;
  const s = rec.sr; rec.sr = null; try { s?.stop(); } catch (e) { /* já parado */ } rec.interim = '';
  setTimeout(srArranca, 300); avisa();
}
export async function terminarGravacao() {
  if (!rec) return null;
  const R = rec;
  const dur = tempo();
  R.pausaEm = performance.now(); const s = R.sr; R.sr = null; try { s?.stop(); } catch (e) { /* já parado */ }
  if (R.interim) R.partes.push({ t: Math.max(0, dur - 2000), lang: R.lang, text: R.interim });
  await new Promise((ok) => { R.mr.onstop = ok; try { R.mr.stop(); } catch (e) { ok(); } });
  clearInterval(R.saveT);
  R.streams.forEach((st) => st.getTracks().forEach((t) => t.stop()));
  R.ctx.close().catch(() => {}); R.wake?.release?.().catch(() => {});
  rec = null;
  R.r.dur = dur; R.r.partes = R.partes; delete R.r.aGravar;
  await db.set('reunioes', 'r:' + R.r.id, R.r);
  await db.setQuiet('audio', R.r.id, new Blob(R.chunks, { type: R.mr.mimeType || 'audio/webm' }));
  vibra('feito'); pill(); avisa();
  return R.r.id;
}

// Transcrever um áudio já gravado (ficheiro importado ou gravação sem texto). Corre à velocidade normal.
export async function transcreverAudio(blob, lang, onParte, onProg, sinal) {
  const el = new Audio(); el.src = URL.createObjectURL(blob); el.preload = 'auto';
  await new Promise((ok, ko) => { el.onloadedmetadata = ok; el.onerror = () => ko(new Error('audio')); });
  const ctx = new AudioContext(); const src = ctx.createMediaElementSource(el); const dest = ctx.createMediaStreamDestination(); src.connect(dest);
  const track = dest.stream.getAudioTracks()[0];
  let s = null, fim = false;
  const arranca = () => {
    if (fim) return; s = new SR(); s.lang = lang; s.continuous = true; s.interimResults = false;
    s.onresult = (e) => { for (let i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) { const t = e.results[i][0].transcript.trim(); if (t) onParte({ t: Math.max(0, el.currentTime * 1000 - 3000), lang, text: t }); } };
    s.onend = () => { if (!fim) setTimeout(arranca, 150); };
    try { s.start(track); } catch (e) { setTimeout(arranca, 500); }
  };
  arranca();
  const tick = setInterval(() => onProg(el.currentTime / (el.duration || 1)), 500);
  await el.play();
  await new Promise((ok) => { el.onended = ok; sinal.parar = ok; });
  await new Promise((ok) => setTimeout(ok, 1500));
  fim = true; clearInterval(tick); try { s?.stop(); } catch (e) { /* já parado */ } el.pause(); ctx.close().catch(() => {}); URL.revokeObjectURL(el.src);
  return el.duration * 1000;
}

// ---------- Esquema visual (mapa mental em SVG) ----------
function mapa(r, z) {
  const W = 1000, H = 540, cx = W / 2, cy = 250;
  const cut = (s, n) => (s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s);
  const ramos = [
    ['Temas', z.temas.slice(0, 4).map((x) => x.w), 'a'],
    ['Decisões', z.decisoes.slice(0, 3).map((x) => x.text), 'b'],
    ['Tarefas', z.tarefas.slice(0, 3).map((x) => x.text), 'c'],
    ['Datas e prazos', z.datas.slice(0, 3).map((x) => x.text), 'd'],
    ['Perguntas', z.perguntas.slice(0, 3).map((x) => x.text), 'e'],
    ['Números', z.numeros.slice(0, 3).map((x) => x.text), 'f']
  ].filter(([, it]) => it.length);
  if (!ramos.length) return '';
  const pos = [[200, 50], [800, 50], [130, 250], [870, 250], [210, 430], [790, 430]];
  let svg = `<svg class="rn-mapa" viewBox="0 0 ${W} ${H}" role="img" aria-label="Esquema da reunião">`;
  ramos.forEach(([nome, itens, c], i) => {
    const [x, y] = pos[i]; const esq = x < cx;
    svg += `<path class="rn-ln rn-${c}" d="M${cx} ${cy} C ${(cx + x) / 2} ${cy}, ${(cx + x) / 2} ${y}, ${x} ${y}"/>`;
    svg += `<g class="rn-node rn-${c}"><rect x="${x - 78}" y="${y - 19}" width="156" height="38" rx="19"/><text x="${x}" y="${y + 6}" text-anchor="middle">${esc(nome)}</text></g>`;
    itens.forEach((t, j) => {
      const ly = y + 34 + j * 24;
      svg += `<text class="rn-leaf" x="${esq ? x - 78 : x + 78}" y="${ly + 5}" text-anchor="${esq ? 'start' : 'end'}">• ${esc(cut(t, 34))}</text>`;
    });
  });
  svg += `<g class="rn-centro"><ellipse cx="${cx}" cy="${cy}" rx="150" ry="54"/><text x="${cx}" y="${cy - 2}" text-anchor="middle">${esc(cut(r.title, 26))}</text><text class="rn-centro-s" x="${cx}" y="${cy + 22}" text-anchor="middle">${esc(duracao(r.dur))} · ${z.words} palavras</text></g></svg>`;
  return svg;
}
function ritmo(r, z) {
  const min = Math.max(1, Math.ceil((r.dur || 1) / 60000)); const n = Math.min(60, min); const passo = (r.dur || 1) / n;
  const b = Array(n).fill(0); for (const p of r.partes || []) b[Math.min(n - 1, Math.floor(p.t / passo))] += String(p.text).split(/\s+/).length;
  const mx = Math.max(1, ...b);
  const marca = (arr, cls) => arr.map((f) => `<i class="rn-mk ${cls}" style="left:${Math.min(99, 100 * f.t / (r.dur || 1))}%" title="${esc(f.text)}"></i>`).join('');
  return `<div class="rn-ritmo" aria-hidden="true">${b.map((v) => `<span style="height:${8 + 92 * v / mx}%"></span>`).join('')}${marca(z.decisoes, 'b')}${marca(z.tarefas, 'c')}</div><div class="rn-ritmo-l"><span>0:00</span><span>${relogio(r.dur)}</span></div>`;
}

function exportaTexto(r, z) {
  const L = [`# ${r.title}`, '', `${quando(r.date)} · ${duracao(r.dur)} · ${LINGUAS[r.lang] || ''}`, ''];
  if (r.participantes) L.push('Participantes: ' + r.participantes, '');
  const sec = (t, a) => { if (a.length) L.push('## ' + t, ...a.map((x) => '- ' + (x.text || x.w)), ''); };
  sec('Em resumo', z.chave); sec('Decisões', z.decisoes); sec('Tarefas e próximos passos', z.tarefas); sec('Datas e prazos', z.datas); sec('Perguntas em aberto', z.perguntas); sec('Números', z.numeros);
  if (z.temas.length) L.push('## Temas', z.temas.map((x) => x.w).join(', '), '');
  if (r.notas) L.push('## Notas', r.notas, '');
  L.push('## Transcrição', ...(r.partes || []).map((p) => `[${relogio(p.t)}] ${p.text}`), '');
  if ((r.partes || []).some((p) => p.tr)) L.push('## Tradução', ...(r.partes || []).map((p) => `[${relogio(p.t)}] ${p.tr || ''}`), '');
  return L.join('\n');
}

// ---------- Secção ----------
export function renderReunioes(main) {
  let disposed = false, lista = [], aberta = null, raf = 0;
  const st = { vista: sessionStorage.getItem('fp-rn-vista') || 'resumo', trad: false };
  main.innerHTML = `<div class="rn"><div id="rn-body"></div></div><div class="toast" id="rn-toast" role="status" aria-live="polite"></div>`;
  const $ = (s) => main.querySelector(s);
  const toast = (m) => { const t = $('#rn-toast'); if (!t) return; t.textContent = m; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 3200); };

  async function load() {
    lista = (await db.all('reunioes').catch(() => [])).map(([, v]) => v).filter((v) => v && v.id && !v.aGravar).sort((a, b) => String(b.date).localeCompare(String(a.date)));
    if (aberta) aberta = lista.find((x) => x.id === aberta.id) || null;
    paint();
  }

  // vista: a gravar
  function vistaGravar() {
    const R = rec; const pausa = !!R.pausaEm;
    const aviso = R.semTexto === 'mic' ? 'Este aparelho não deixa gravar e transcrever ao mesmo tempo. Continuo a gravar o áudio; no fim, no computador, podes transcrever a gravação.'
      : R.semTexto ? 'O navegador não deixou transcrever. Continuo a gravar o áudio.' : R.semRede ? 'A transcrição ao vivo precisa de internet. O áudio continua a ser gravado.' : !SR ? 'Este navegador não transcreve. Usa o Chrome. O áudio está a ser gravado.' : '';
    return `<section class="rn-live card">
      <div class="rn-live-top"><span class="rn-rec${pausa ? ' pausa' : ''}"><i class="rn-dot"></i>${pausa ? 'Em pausa' : 'A gravar'}</span><b class="rn-tempo" id="rn-tempo">${relogio(tempo())}</b>
        <div class="seg seg-mini" role="radiogroup" aria-label="Língua">${Object.entries(LINGUAS).map(([v, l]) => `<button role="radio" data-lang="${v}" aria-checked="${R.lang === v}">${l}</button>`).join('')}</div></div>
      <canvas id="rn-onda" class="rn-onda" height="90"></canvas>
      ${aviso ? `<p class="rn-aviso">${esc(aviso)}</p>` : ''}
      <div class="rn-ao-vivo" id="rn-ao-vivo">${R.partes.slice(-40).map((p) => `<p><small>${relogio(p.t)}</small> ${esc(p.text)}</p>`).join('')}${R.interim ? `<p class="rn-interim">${esc(R.interim)}</p>` : ''}${!R.partes.length && !R.interim ? '<p class="hint">Começa a falar. O texto aparece aqui.</p>' : ''}</div>
      <div class="rn-live-acts"><button class="btn ghost" data-pausa="1">${icon(pausa ? 'play' : 'pausa')} ${pausa ? 'Continuar' : 'Pausa'}</button><button class="btn rn-stop" data-parar="1"><i class="rn-sq"></i> Terminar</button></div>
    </section>`;
  }
  function onda() {
    cancelAnimationFrame(raf);
    const c = $('#rn-onda'); if (!c || !rec) return;
    const g = c.getContext('2d'); const buf = new Uint8Array(rec.analyser.fftSize);
    const draw = () => {
      if (disposed || !rec || !c.isConnected) return;
      const w = c.clientWidth * devicePixelRatio, h = c.clientHeight * devicePixelRatio; if (c.width !== w) { c.width = w; c.height = h; }
      rec.analyser.getByteTimeDomainData(buf);
      g.clearRect(0, 0, w, h); const cor = getComputedStyle(c).color; g.fillStyle = cor;
      const n = 64, bw = w / n;
      for (let i = 0; i < n; i++) { let m = 0; for (let k = 0; k < 8; k++) m = Math.max(m, Math.abs(buf[(i * 8 + k) % buf.length] - 128)); const bh = Math.max(3 * devicePixelRatio, (m / 128) * h * (rec.pausaEm ? 0 : 1.6)); g.globalAlpha = 0.35 + 0.65 * Math.min(1, m / 50); g.fillRect(i * bw + bw * 0.2, (h - bh) / 2, bw * 0.6, Math.min(h, bh)); }
      const t = $('#rn-tempo'); if (t) t.textContent = relogio(tempo());
      raf = requestAnimationFrame(draw);
    };
    draw();
  }

  // vista: lista
  function vistaLista() {
    return `<div class="page-head"><div><h1 class="title">Reuniões</h1><div class="subtitle">Grava, transcreve e organiza o que se disse. Grátis e no teu aparelho.</div></div></div>
      <section class="card rn-nova">
        <div class="rn-nova-t"><h2>Nova gravação</h2><p class="hint">Avisa as pessoas de que estás a gravar. Escolhe a língua principal; podes trocar durante a reunião.</p></div>
        <form id="rn-form" class="rn-nova-f">
          <input name="title" maxlength="100" placeholder="Nome da reunião (opcional)" aria-label="Nome da reunião (opcional)">
          <div class="seg seg-mini" role="radiogroup" aria-label="Língua">${Object.entries(LINGUAS).map(([v, l], i) => `<label class="rn-opt"><input type="radio" name="lang" value="${v}"${i === 0 ? ' checked' : ''}><span>${l}</span></label>`).join('')}</div>
          ${faixaOK ? '<div class="seg seg-mini" role="radiogroup" aria-label="Onde"><label class="rn-opt"><input type="radio" name="fonte" value="mic" checked><span>Na sala</span></label><label class="rn-opt"><input type="radio" name="fonte" value="online"><span>Online (Teams, Zoom, Meet)</span></label></div>' : ''}
          <button class="btn rn-rec-btn"><i class="rn-dot"></i> Gravar</button>
        </form>
        ${faixaOK ? '<label class="btn ghost small rn-imp">Transcrever um ficheiro de áudio<input type="file" accept="audio/*,video/*" id="rn-ficheiro" hidden></label>' : ''}
      </section>
      ${lista.length ? `<div class="rn-lista">${lista.map((r) => { const z = resumir(r.partes); return `<button class="card rn-item" data-abrir="${esc(r.id)}"><span class="rn-item-ic">${icon('reuniao')}</span><span class="rn-item-t"><b>${esc(r.title)}</b><small>${quando(r.date)} · ${duracao(r.dur)} · ${z.words} palavras</small><span class="rn-chips">${z.temas.slice(0, 4).map((t) => `<em>${esc(t.w)}</em>`).join('')}${z.tarefas.length ? `<em class="c">${z.tarefas.length} ${z.tarefas.length === 1 ? 'tarefa' : 'tarefas'}</em>` : ''}${z.decisoes.length ? `<em class="b">${z.decisoes.length} ${z.decisoes.length === 1 ? 'decisão' : 'decisões'}</em>` : ''}</span></span></button>`; }).join('')}</div>`
        : caixaVazia('escrever', 'Ainda sem reuniões', 'Carrega em Gravar no início de uma reunião. No fim tens a transcrição, um esquema com decisões, tarefas e datas, e a tradução.')}`;
  }

  // vista: uma reunião
  function vistaReuniao(r) {
    const z = resumir(r.partes); const temTr = (r.partes || []).some((p) => p.tr);
    const bloco = (titulo, cls, arr, extra) => (arr.length ? `<section class="card rn-bloco rn-${cls}"><h2 class="card-title">${titulo}</h2><ul>${arr.map((f, i) => `<li><button class="rn-t" data-ir="${f.t}" title="Ouvir este momento">${relogio(f.t)}</button><span>${esc(f.text)}</span>${extra ? extra(f, i) : ''}</li>`).join('')}</ul></section>` : '');
    const resumo = (r.partes || []).length ? `
      <div class="rn-kpis"><div class="card"><small>Duração</small><b>${duracao(r.dur)}</b></div><div class="card"><small>Palavras</small><b>${z.words}</b></div><div class="card"><small>Decisões</small><b>${z.decisoes.length}</b></div><div class="card"><small>Tarefas</small><b>${z.tarefas.length}</b></div></div>
      <section class="card rn-esquema"><h2 class="card-title">Esquema</h2>${mapa(r, z)}<div class="rn-esq-m">${z.temas.length ? `<div class="rn-chips grande">${z.temas.map((t) => `<em style="--w:${Math.min(1, t.n / (z.temas[0].n || 1))}">${esc(t.w)}</em>`).join('')}</div>` : ''}</div>
        <h3 class="rn-h3">Ritmo da conversa</h3>${ritmo(r, z)}<p class="hint rn-leg"><i class="rn-mk b"></i> decisões <i class="rn-mk c"></i> tarefas</p></section>
      ${bloco('Em resumo', 'a', z.chave)}
      <div class="rn-grid">${bloco('Decisões', 'b', z.decisoes)}${bloco('Tarefas e próximos passos', 'c', z.tarefas, (f, i) => `<button class="btn ghost small" data-tarefa="${i}">Criar tarefa</button>`)}${bloco('Datas e prazos', 'd', z.datas)}${bloco('Perguntas em aberto', 'e', z.perguntas)}${bloco('Números', 'f', z.numeros)}</div>
      <p class="hint">Resumo automático feito no aparelho, sem IA paga: apanha frases com decisões, tarefas, datas, perguntas e números, e os temas mais falados. Corrige a transcrição e o resumo atualiza-se.</p>`
      : '<section class="card cn-msg"><p>Esta gravação ainda não tem texto.</p></section>';
    const trad = `<div class="rn-trbar"><button class="btn small" data-traduzir="1">${temTr ? 'Traduzir outra vez' : 'Traduzir para ' + (curto(r.lang) === 'pt' ? 'inglês' : 'português')}</button>${temTr ? `<label class="rn-opt"><input type="checkbox" id="rn-lado"${st.trad ? ' checked' : ''}><span>Lado a lado</span></label>` : ''}<span id="rn-trprog" class="hint"></span></div>`;
    const transc = `${trad}<div class="rn-transc${st.trad && temTr ? ' lado' : ''}">${(r.partes || []).map((p, i) => `<div class="rn-p"><button class="rn-t" data-ir="${p.t}">${relogio(p.t)}</button><p contenteditable="plaintext-only" spellcheck="true" data-p="${i}" lang="${curto(p.lang)}">${esc(p.text)}</p>${st.trad && temTr ? `<p class="rn-tr" lang="${curto(r.trLang)}">${esc(p.tr || '')}</p>` : ''}</div>`).join('') || '<p class="hint">Sem texto.</p>'}</div>`;
    return `<div class="page-head rn-head"><div><button class="linkish rn-voltar" data-voltar="1">‹ Reuniões</button><h1 class="title rn-titulo" contenteditable="plaintext-only" spellcheck="false" id="rn-titulo">${esc(r.title)}</h1><div class="subtitle">${quando(r.date)} · ${LINGUAS[r.lang] || ''}${r.fonte === 'online' ? ' · online' : r.fonte === 'ficheiro' ? ' · ficheiro' : ''}</div></div>
      <div class="wk-head-actions"><div class="seg" role="tablist" aria-label="Vista">${[['resumo', 'Resumo'], ['texto', 'Transcrição'], ['notas', 'Notas']].map(([v, l]) => `<button role="tab" data-vista="${v}" aria-selected="${st.vista === v}">${l}</button>`).join('')}</div></div></div>
      <section class="card rn-audio"><audio id="rn-player" controls preload="metadata"></audio><div class="rn-audio-a"><button class="btn ghost small" data-copiar="1">Copiar</button><button class="btn ghost small" data-md="1">Descarregar texto</button><button class="btn ghost small" data-pdf="1">Imprimir / PDF</button><button class="btn ghost small" data-baixaudio="1">Descarregar áudio</button>${faixaOK ? '<button class="btn ghost small" data-retranscrever="1">Transcrever o áudio</button>' : ''}<button class="btn danger small" data-apagar="1">Apagar</button></div><div id="rn-prog" class="rn-prog" hidden><i></i></div></section>
      ${st.vista === 'resumo' ? resumo : st.vista === 'texto' ? transc : `<section class="card rn-notas"><label>Participantes<input id="rn-part" maxlength="300" value="${esc(r.participantes)}" placeholder="Quem esteve na reunião"></label><label>Notas<textarea id="rn-notas" rows="8" maxlength="8000" placeholder="O que queres acrescentar">${esc(r.notas)}</textarea></label></section>`}`;
  }

  async function ligaAudio(r) {
    const a = $('#rn-player'); if (!a) return;
    const b = await db.get('audio', r.id).catch(() => null);
    if (!b) { a.closest('.rn-audio').classList.add('sem'); a.replaceWith(Object.assign(document.createElement('p'), { className: 'hint', textContent: 'O áudio desta reunião ficou noutro aparelho (o áudio não sincroniza, só o texto).' })); return; }
    a.src = URL.createObjectURL(b); a.dataset.url = a.src;
  }

  function paint() {
    if (disposed) return;
    cancelAnimationFrame(raf);
    const body = $('#rn-body');
    if (rec) { body.innerHTML = `<div class="page-head"><div><h1 class="title">Reuniões</h1><div class="subtitle">${esc(rec.r.title)}</div></div></div>` + vistaGravar(); onda(); const v = $('#rn-ao-vivo'); if (v) v.scrollTop = v.scrollHeight; return; }
    const oldUrl = $('#rn-player')?.dataset.url;
    if (aberta) { body.innerHTML = vistaReuniao(aberta); ligaAudio(aberta); } else body.innerHTML = vistaLista();
    if (oldUrl) URL.revokeObjectURL(oldUrl);
  }
  const live = () => {
    if (disposed) return;
    if (!rec) { load(); return; }
    if (!$('.rn-live')) { paint(); return; }
    const v = $('#rn-ao-vivo'); if (!v) return;
    const fundo = v.scrollHeight - v.scrollTop - v.clientHeight < 40;
    const tmp = document.createElement('div'); tmp.innerHTML = vistaGravar();
    v.innerHTML = tmp.querySelector('#rn-ao-vivo').innerHTML;
    const top = $('.rn-live-top'); top.innerHTML = tmp.querySelector('.rn-live-top').innerHTML;
    const acts = $('.rn-live-acts'); acts.innerHTML = tmp.querySelector('.rn-live-acts').innerHTML;
    const av = tmp.querySelector('.rn-aviso'); const cur = $('.rn-aviso');
    if (av && !cur) $('#rn-onda').after(av); else if (av && cur) cur.textContent = av.textContent; else if (!av && cur) cur.remove();
    if (fundo) v.scrollTop = v.scrollHeight;
  };
  ouvintes.add(live);

  const guarda = async (r) => { await db.set('reunioes', 'r:' + r.id, r); };

  async function traduzir(r) {
    const src = curto(r.lang), dst = src === 'pt' ? 'en' : 'pt';
    const prog = $('#rn-trprog');
    let tr = null;
    try { tr = await criaTradutor(src, dst, (x) => { if (prog) prog.textContent = 'A preparar o tradutor… ' + Math.round(x * 100) + '%'; }); } catch (e) { tr = null; }
    if (!tr) {
      const txt = (r.partes || []).map((p) => p.text).join('\n');
      toast('Neste navegador a tradução gratuita não existe. Abri o Google Tradutor.');
      window.open(googleTradutor(txt, src, dst), '_blank', 'noopener');
      return;
    }
    for (let i = 0; i < r.partes.length; i++) {
      if (disposed) return;
      const p = r.partes[i]; const s = curto(p.lang);
      try { p.tr = s === dst ? p.text : await tr.translate(p.text); } catch (e) { p.tr = ''; }
      if (prog) prog.textContent = `A traduzir… ${i + 1} de ${r.partes.length}`;
    }
    tr.destroy?.(); r.trLang = dst; await guarda(r); st.trad = true; toast('Tradução pronta.'); load();
  }

  async function transcreverDe(blob, r) {
    const prog = $('#rn-prog'); if (prog) prog.hidden = false;
    const partes = []; const sinal = {};
    toast('A ouvir o áudio. Demora o mesmo tempo que a gravação.');
    try {
      const dur = await transcreverAudio(blob, r.lang, (p) => partes.push(p), (x) => { const i = $('#rn-prog i'); if (i) i.style.width = Math.round(x * 100) + '%'; }, sinal);
      r.partes = partes; r.dur = r.dur || dur; await guarda(r); toast(partes.length ? 'Transcrição pronta.' : 'Não consegui perceber fala neste áudio.'); load();
    } catch (e) { toast('Não consegui ler este áudio.'); if (prog) prog.hidden = true; }
  }

  function imprimir(r, z) {
    const w = window.open('', '_blank'); if (!w) { toast('O navegador bloqueou a janela de impressão.'); return; }
    const li = (a) => a.map((x) => `<li>${esc(x.text)}</li>`).join('');
    const sec = (t, a) => (a.length ? `<h2>${t}</h2><ul>${li(a)}</ul>` : '');
    w.document.write(`<!doctype html><html lang="pt-PT"><meta charset="utf-8"><title>${esc(r.title)}</title><style>body{font:14px/1.55 system-ui,sans-serif;max-width:760px;margin:32px auto;padding:0 20px;color:#111}h1{margin:0}h2{margin-top:24px;font-size:16px;border-bottom:2px solid #0071e3;padding-bottom:4px}.s{color:#555}svg{width:100%;height:auto}.rn-ln{fill:none;stroke:#999;stroke-width:2}.rn-node rect{fill:#eef4ff;stroke:#0071e3}.rn-node text,.rn-centro text{font:600 15px system-ui}.rn-leaf{font:12px system-ui;fill:#333}.rn-centro ellipse{fill:#0071e3}.rn-centro text{fill:#fff}.rn-centro-s{font:12px system-ui!important}p.t{margin:4px 0}small{color:#777}</style>
      <h1>${esc(r.title)}</h1><p class="s">${quando(r.date)} · ${duracao(r.dur)}${r.participantes ? ' · ' + esc(r.participantes) : ''}</p>${mapa(r, z)}${sec('Em resumo', z.chave)}${sec('Decisões', z.decisoes)}${sec('Tarefas e próximos passos', z.tarefas)}${sec('Datas e prazos', z.datas)}${sec('Perguntas em aberto', z.perguntas)}${sec('Números', z.numeros)}${r.notas ? `<h2>Notas</h2><p>${esc(r.notas).replace(/\n/g, '<br>')}</p>` : ''}<h2>Transcrição</h2>${(r.partes || []).map((p) => `<p class="t"><small>${relogio(p.t)}</small> ${esc(p.text)}${p.tr ? `<br><small>${esc(p.tr)}</small>` : ''}</p>`).join('')}<script>setTimeout(()=>print(),300)<\/script></html>`);
    w.document.close();
  }

  const onClick = async (e) => {
    const b = e.target.closest('button'); if (!b || !main.contains(b)) return;
    if (b.dataset.pausa) { pausarGravacao(); return; }
    if (b.dataset.parar) { const id = await terminarGravacao(); await load(); aberta = lista.find((x) => x.id === id) || null; st.vista = 'resumo'; paint(); return; }
    if (b.dataset.lang && rec) { mudarLingua(b.dataset.lang); return; }
    if (b.dataset.abrir) { aberta = lista.find((x) => x.id === b.dataset.abrir); st.vista = 'resumo'; paint(); window.scrollTo(0, 0); return; }
    if (b.dataset.voltar) { aberta = null; paint(); return; }
    if (b.dataset.vista) { st.vista = b.dataset.vista; sessionStorage.setItem('fp-rn-vista', st.vista); paint(); return; }
    const r = aberta; if (!r) return;
    const z = resumir(r.partes);
    if (b.dataset.ir !== undefined) { const a = $('#rn-player'); if (a) { a.currentTime = Math.max(0, Number(b.dataset.ir) / 1000); a.play().catch(() => {}); } return; }
    if (b.dataset.tarefa !== undefined) {
      const f = z.tarefas[Number(b.dataset.tarefa)]; const h = dkey(new Date()); const now = new Date().toISOString(); const id = uid();
      await db.set('trabalho', id, { id, created: now, updated: now, title: f.text.slice(0, 120), tag: 'reunião', priority: 'Média', status: 'todo', assigned: h, plan: h, due: null, notes: 'Da reunião «' + r.title + '».' });
      b.disabled = true; b.textContent = 'Criada'; vibra('feito'); toast('Tarefa criada em Trabalho.'); return;
    }
    if (b.dataset.copiar) { try { await navigator.clipboard.writeText(exportaTexto(r, z)); toast('Copiado.'); } catch (er) { toast('Não consegui copiar.'); } return; }
    if (b.dataset.md) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([exportaTexto(r, z)], { type: 'text/markdown' })); a.download = (r.title.replace(/[^\p{L}\d -]/gu, '').trim() || 'reuniao') + '.md'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); return; }
    if (b.dataset.pdf) { imprimir(r, z); return; }
    if (b.dataset.baixaudio) { const bl = await db.get('audio', r.id).catch(() => null); if (!bl) { toast('O áudio não está neste aparelho.'); return; } const a = document.createElement('a'); a.href = URL.createObjectURL(bl); a.download = (r.title.replace(/[^\p{L}\d -]/gu, '').trim() || 'reuniao') + (bl.type.includes('mp4') ? '.m4a' : bl.type.includes('ogg') ? '.ogg' : '.webm'); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); return; }
    if (b.dataset.retranscrever) { const bl = await db.get('audio', r.id).catch(() => null); if (!bl) { toast('O áudio não está neste aparelho.'); return; } if ((r.partes || []).length && !confirm('Substituir a transcrição atual?')) return; transcreverDe(bl, r); return; }
    if (b.dataset.traduzir) { traduzir(r); return; }
    if (b.dataset.apagar) { if (!confirm('Apagar esta reunião e o áudio?')) return; await comAnular('Reunião apagada', () => db.del('reunioes', 'r:' + r.id), { fim: () => db.delQuiet('audio', r.id).catch(() => {}) }); aberta = null; load(); }
  };
  const onSubmit = async (e) => {
    if (e.target.id !== 'rn-form') return;
    e.preventDefault(); const f = e.target;
    try { await comecarGravacao({ title: f.title.value.trim(), lang: f.lang.value, fonte: f.fonte?.value || 'mic' }); paint(); }
    catch (er) { toast(er.message === 'sem-som' ? 'Partilha o separador ou o ecrã da reunião e marca «Partilhar áudio».' : 'Não tenho acesso ao microfone. Dá autorização no navegador.'); }
  };
  const onChange = async (e) => {
    if (e.target.id === 'rn-lado') { st.trad = e.target.checked; paint(); return; }
    if (e.target.id === 'rn-ficheiro' && e.target.files[0]) {
      const file = e.target.files[0]; const lang = $('#rn-form')?.lang.value || 'pt-PT';
      const r = { id: uid(), title: file.name.replace(/\.[^.]+$/, '').slice(0, 100), date: new Date(file.lastModified || Date.now()).toISOString(), dur: 0, lang, fonte: 'ficheiro', partes: [], participantes: '', notas: '', audio: true };
      await db.setQuiet('audio', r.id, file); await guarda(r); await load(); aberta = lista.find((x) => x.id === r.id); st.vista = 'resumo'; paint(); transcreverDe(file, aberta);
    }
  };
  let tEd;
  const onInput = (e) => {
    const r = aberta; if (!r) return;
    clearTimeout(tEd);
    tEd = setTimeout(async () => {
      if (e.target.dataset.p !== undefined) { const p = r.partes[Number(e.target.dataset.p)]; if (p) { p.text = e.target.textContent.trim(); delete p.tr; } }
      if (e.target.id === 'rn-titulo') r.title = e.target.textContent.trim().slice(0, 100) || r.title;
      if (e.target.id === 'rn-part') r.participantes = e.target.value;
      if (e.target.id === 'rn-notas') r.notas = e.target.value;
      await guarda(r);
    }, 600);
  };
  const onKey = (e) => { if (e.target.id === 'rn-titulo' && e.key === 'Enter') { e.preventDefault(); e.target.blur(); } };
  main.addEventListener('click', onClick); main.addEventListener('submit', onSubmit); main.addEventListener('change', onChange); main.addEventListener('input', onInput); main.addEventListener('keydown', onKey);
  load();
  return () => { disposed = true; cancelAnimationFrame(raf); ouvintes.delete(live); const u = $('#rn-player')?.dataset.url; if (u) URL.revokeObjectURL(u); main.removeEventListener('click', onClick); main.removeEventListener('submit', onSubmit); main.removeEventListener('change', onChange); main.removeEventListener('input', onInput); main.removeEventListener('keydown', onKey); };
}
