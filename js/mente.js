// A minha mente: quem és, em onze fichas que vais enchendo. A flor abre à medida que respondes.
// Guarda-se em settings: 'mente:<id>' {linhas: [texto], at} e 'perfil-foto' (imagem de 512 px).
import { comAnular } from './anular.js';
import { db } from './db.js';
import { fluido, SUAVE } from './fluidez.js';
import { vibra } from './toque.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const FICHAS = [
  ['eu', 'Tudo sobre mim', 'Quem és, onde vives, o que fazes', 'Como te apresentavas a alguém que ainda não te conhece?'],
  ['rumo', 'Para onde vou', 'O que queres daqui a um ano', 'Se tudo correr bem, como é a tua vida daqui a um ano?'],
  ['construo', 'O que estou a construir', 'Projetos em curso', 'Em que é que estás a trabalhar por gosto?'],
  ['pessoas', 'As minhas pessoas', 'Quem conta mesmo', 'Com quem queres passar mais tempo, e porquê?'],
  ['historias', 'As minhas histórias', 'As que contas sempre', 'Que história tua é que toda a gente devia ouvir?'],
  ['voz', 'Como falo', 'As tuas expressões', 'Que palavras ou frases usas sempre?'],
  ['gosto', 'Do que gosto', 'Livros, música, sítios', 'O que é que nunca te cansa?'],
  ['instagram', 'O meu Instagram', 'Sobre o que publicas', 'O que queres que as pessoas sintam quando te seguem?'],
  ['melhor', 'O meu melhor', 'O que te corre bem', 'De que é que mais te orgulhas?'],
  ['forca', 'O que me dá energia', 'O que te põe de pé', 'O que é que te devolve a energia num dia mau?'],
  ['olhar', 'O meu olhar', 'Cores, luz e lugares', 'Como é uma fotografia mesmo tua?']
];
const CORACAO = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.4 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z"/></svg>';

const cheia = (v) => !!(v && Array.isArray(v.linhas) && v.linhas.length);
export async function menteResumo() {
  const s = new Map(await db.all('settings').catch(() => []));
  return { pct: Math.round(FICHAS.filter(([id]) => cheia(s.get('mente:' + id))).length / FICHAS.length * 100), foto: s.get('perfil-foto') || '', nome: s.get('nome') || '' };
}
const avisa = () => window.dispatchEvent(new Event('fp-perfil'));

// Três voltas de pétalas; quantas mais fichas cheias, mais cor.
function flor(pct) {
  const volta = (n, r, l, w, cls, giro) => Array.from({ length: n }, (_, i) => {
    const viva = (i + 1) / n * 100 <= pct + 0.5;
    return `<g transform="rotate(${(i * 360 / n + giro).toFixed(1)})"><path class="mn-p ${cls}${viva ? ' viva' : ''}" style="--i:${i}" d="M0 ${-r} C${w} ${-r - l * .28} ${w * .82} ${-r - l * .8} 0 ${-r - l} C${-w * .82} ${-r - l * .8} ${-w} ${-r - l * .28} 0 ${-r}Z"/></g>`;
  }).join('');
  return `<svg class="mn-flor" viewBox="-160 -160 320 320" aria-hidden="true"><defs>
    <linearGradient id="mn-g1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b9a4f2"/><stop offset="1" stop-color="#e2d3fb"/></linearGradient>
    <linearGradient id="mn-g2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f0bfe0"/><stop offset="1" stop-color="#fbe4f2"/></linearGradient>
    <linearGradient id="mn-g3" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd9cf"/><stop offset="1" stop-color="#fff6f2"/></linearGradient></defs>
    ${volta(12, 44, 104, 34, 'p1', 0)}${volta(12, 40, 80, 28, 'p2', 15)}${volta(12, 36, 56, 22, 'p3', 0)}</svg>`;
}

async function encolhe(file) {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const l = Math.min(bmp.width, bmp.height), c = document.createElement('canvas'); c.width = c.height = Math.min(512, l);
  c.getContext('2d').drawImage(bmp, (bmp.width - l) / 2, (bmp.height - l) / 2, l, l, 0, 0, c.width, c.height); bmp.close?.();
  return c.toDataURL('image/jpeg', .88);
}

export function renderMente(main) {
  let S = new Map(), sel = 'eu', fora = false, primeira = true, lista = false;
  main.innerHTML = `<div class="mn">
    <div class="page-head"><div><h1 class="title">A minha mente</h1><div class="subtitle">Tudo o que a app sabe de ti, escrito por ti. Quanto mais contas, mais a flor abre.</div></div>
      <div class="wk-head-actions"><button class="btn ghost" id="mn-tudo" aria-pressed="false">Ver tudo numa lista</button></div></div>
    <div class="mn-palco" id="mn-palco"><svg class="mn-fios" aria-hidden="true"></svg>
      <div class="mn-eu" id="mn-eu"></div><div class="mn-fichas" id="mn-fichas"></div><section class="card mn-ficha" id="mn-ficha" aria-live="polite"></section></div>
    <div id="mn-lista" hidden></div>
  </div><div class="toast" id="mn-toast" role="status" aria-live="polite"></div><input type="file" id="mn-foto" accept="image/*" hidden>`;
  const $ = (s) => main.querySelector(s);
  const ficha = $('#mn-ficha'); // no telemóvel anda dentro da lista, que se redesenha
  const toast = (m) => { const t = $('#mn-toast'); if (!t) return; t.textContent = m; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 2400); };
  const linhas = (id) => { const v = S.get('mente:' + id); return cheia(v) ? v.linhas : []; };
  const pct = () => Math.round(FICHAS.filter(([id]) => linhas(id).length).length / FICHAS.length * 100);

  function pintaEu() {
    const p = pct(), foto = S.get('perfil-foto'), nome = S.get('nome');
    $('#mn-eu').innerHTML = `<div class="mn-flor-c">${flor(p)}<button class="mn-retrato" data-foto aria-label="${foto ? 'Mudar a fotografia' : 'Escolher a tua fotografia'}">${foto ? `<img src="${foto}" alt="">` : '<span>A tua fotografia</span>'}</button></div>
      <button class="mn-nome" data-nome>${nome ? esc(nome) : 'O teu nome'}</button><b class="mn-pct"><span>${p}</span>%</b><small>de ti, guardado</small>`;
    if (primeira && fluido()) {
      const el = $('.mn-pct span'), t0 = performance.now();
      const sobe = (t) => { if (!el.isConnected) return; const k = Math.min(1, Math.max(0, (t - t0 - 250) / 1300)); el.textContent = Math.round(p * (1 - (1 - k) ** 3)); if (k < 1) requestAnimationFrame(sobe); };
      if (p) requestAnimationFrame(sobe);
      main.querySelectorAll('.mn-p').forEach((x, i) => x.animate([{ scale: .1, opacity: 0 }, { scale: 1 }], { duration: 900, delay: 120 + i * 32, easing: SUAVE, fill: 'backwards', id: 'fp-petala' }));
    }
  }
  function pintaFichas() {
    $('#mn-fichas').innerHTML = FICHAS.map(([id, n, d], i) => { const l = linhas(id); return `<button class="card mn-f t${i % 3}${l.length ? ' cheia' : ''}" data-ficha="${id}" aria-pressed="${id === sel}">${CORACAO}<span><b>${n}</b><small>${esc(l.length ? l[l.length - 1] : d)}</small></span><em>${l.length ? 'guardado' : 'por contar'}</em></button>`; }).join('');
  }
  function pintaFicha() {
    const [id, n, , p] = FICHAS.find((f) => f[0] === sel), l = linhas(id), el = ficha;
    el.innerHTML = `<span class="eyebrow">${l.length ? 'Guardado até agora' : 'Ainda por contar'}</span><h2>${n}</h2>
      ${l.length ? `<ul>${l.map((t, i) => `<li><span>${esc(t)}</span><button class="mn-x" data-tira="${i}" aria-label="Apagar">✕</button></li>`).join('')}</ul>` : ''}
      <label><span>${p}</span><textarea rows="3" maxlength="600" placeholder="Escreve aqui…"></textarea></label><button class="btn" data-guarda>Guardar</button>`;
    // no telemóvel a ficha abre logo por baixo da que tocaste
    const b = $(`[data-ficha="${sel}"]`);
    if (innerWidth <= 860) b.after(el); else $('#mn-palco').append(el);
  }
  // Os fios saem da flor e vão ter a cada ficha.
  function fios(anima) {
    const palco = $('#mn-palco'), s = $('.mn-fios'); if (!palco || !palco.offsetWidth) return;
    // medidas do desenho, não do ecrã: durante a entrada os cartões ainda estão a crescer
    const caixa = (el) => { let x = 0, y = 0; const w = el.offsetWidth, h = el.offsetHeight; for (let e = el; e && e !== palco; e = e.offsetParent) { x += e.offsetLeft; y += e.offsetTop; } return { x, y, w, h }; };
    const f = caixa($('.mn-flor-c')), tel = innerWidth <= 860;
    s.setAttribute('viewBox', `0 0 ${palco.offsetWidth} ${palco.offsetHeight}`);
    s.innerHTML = [...main.querySelectorAll('.mn-f')].map((b) => {
      const r = caixa(b), y = r.y + r.h / 2, x0 = f.x + f.w - 16, y0 = f.y + f.h / 2, m = (x0 + r.x) / 2;
      const d = tel ? `M${f.x + 18} ${y0} C${r.x - 24} ${y0 + 40} ${r.x - 18} ${f.y + f.h} ${r.x - 16} ${f.y + f.h + 60} L${r.x - 16} ${y - 16} Q${r.x - 16} ${y} ${r.x} ${y}`
        : `M${x0} ${y0} C${m + 12} ${y0} ${m - 12} ${y} ${r.x} ${y}`;
      return `<path pathLength="1" d="${d}" class="${b.classList.contains('cheia') ? 'on' : ''}"/>`;
    }).join('');
    if (anima && fluido()) s.querySelectorAll('path').forEach((p, i) => p.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: 800, delay: 250 + i * 60, easing: 'ease-out', fill: 'backwards', id: 'fp-fio' }));
  }
  function pintaLista() {
    $('#mn-palco').hidden = lista; const l = $('#mn-lista'); l.hidden = !lista; $('#mn-tudo').setAttribute('aria-pressed', String(lista)); $('#mn-tudo').textContent = lista ? 'Voltar à flor' : 'Ver tudo numa lista';
    if (lista) l.innerHTML = FICHAS.map(([id, n]) => `<section class="card mn-l"><h2>${n}</h2>${linhas(id).length ? `<ul>${linhas(id).map((t) => `<li>${esc(t)}</li>`).join('')}</ul>` : '<p class="hint">Ainda por contar.</p>'}</section>`).join('');
  }
  function pinta() { if (fora) return; pintaEu(); pintaFichas(); pintaFicha(); pintaLista(); fios(primeira); primeira = false; }
  async function le() { S = new Map(await db.all('settings').catch(() => [])); pinta(); }
  // Chegaram fichas de outro aparelho com esta aberta: o que se guardar a seguir junta-se ao que chegou, não o apaga.
  const chegou = async () => { const n = new Map(await db.all('settings').catch(() => S)); if (!fora) S = n; };
  window.addEventListener('fp-sync', chegou);
  const grava = async (l) => { const k = 'mente:' + sel, v = { linhas: l, at: Date.now() }; S.set(k, v); await db.set('settings', k, v); avisa(); };

  const clique = async (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.id === 'mn-tudo') { lista = !lista; pintaLista(); if (!lista) fios(false); return; }
    if (b.dataset.ficha) { if (sel === b.dataset.ficha) return; sel = b.dataset.ficha; main.querySelectorAll('.mn-f').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); pintaFicha(); fios(false);
      if (fluido()) $('#mn-ficha').animate([{ opacity: 0, filter: 'blur(8px)', translate: '0 10px' }, { opacity: 1, filter: 'blur(0px)', translate: '0 0' }], { duration: 420, easing: SUAVE }); return; }
    if ('guarda' in b.dataset) { const ta = $('#mn-ficha textarea'), t = ta.value.trim(); if (!t) { ta.focus(); return; } const antes = pct(); await grava([...linhas(sel), t]); vibra('feito'); pinta(); toast(pct() > antes ? 'Guardado: ' + pct() + '% de ti' : 'Guardado'); return; }
    if (b.dataset.tira != null) { const t = b.previousElementSibling.textContent; if (!confirm('Apagar esta linha?')) return; const l = linhas(sel).slice(), i = l[b.dataset.tira] === t ? Number(b.dataset.tira) : l.indexOf(t); if (i >= 0) l.splice(i, 1); await comAnular('Linha apagada', () => grava(l)); pinta(); return; }
    if ('foto' in b.dataset) { $('#mn-foto').click(); return; }
    if ('nome' in b.dataset) { const n = prompt('Como te devo chamar?', S.get('nome') || ''); if (n !== null) { S.set('nome', n.trim()); await db.set('settings', 'nome', n.trim()); avisa(); pinta(); } }
  };
  const escolhe = async (e) => { if (e.target.id !== 'mn-foto' || !e.target.files[0]) return; try { const u = await encolhe(e.target.files[0]); S.set('perfil-foto', u); await db.set('settings', 'perfil-foto', u); avisa(); pinta(); } catch (err) { toast('Não consegui abrir esta imagem'); } e.target.value = ''; };
  main.addEventListener('click', clique); main.addEventListener('change', escolhe);
  const ro = new ResizeObserver(() => { if (!fora) { const f = ficha; if (!f.contains(document.activeElement)) { const b = $(`[data-ficha="${sel}"]`); if (b) { if (innerWidth <= 860) { if (b.nextElementSibling !== f) b.after(f); } else if (f.parentElement.id !== 'mn-palco') $('#mn-palco').append(f); } } fios(false); } });
  le().then(() => { if (!fora) ro.observe($('#mn-palco')); });
  return () => { fora = true; ro.disconnect(); window.removeEventListener('fp-sync', chegou); main.removeEventListener('click', clique); main.removeEventListener('change', escolhe); };
}
