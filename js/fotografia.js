// Fotografia: as fotos por categorias, um calendário de fotos e «neste dia» de anos anteriores.
// Cada foto fica no aparelho (store 'fotos') numa cópia de 2048 px e numa miniatura de 480 px.
// Campos: {id, date AAAA-MM-DD, cat, title, place, fav, img Blob, thumb Blob, w, h, created}.
// As fotografias do telemóvel (gal: true) vêm de js/galeria.js: podem ser milhares, por isso as imagens só são lidas quando aparecem no ecrã.
import { comAnular, mostraAnular } from './anular.js';
import { db } from './db.js';
import { vibra } from './toque.js';
import { eNuvens } from './nv-palco.js';
import { fluido } from './fluidez.js';
import { icon } from './icones.js';
import * as gal from './galeria.js';
import { envioNuvem, voltaNuvem } from './gal-nuvem.js';
import { syncState } from './sync.js';
import { pais } from './gal-arruma.js';
import { caixaVazia } from './vazio.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2));
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const DIAS_S = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
const DIAS_C = ['S', 'T', 'Q', 'Q', 'S', 'S', 'D'];
const pad = (n) => String(n).padStart(2, '0');
const keyOf = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const dlabel = (k) => { const [y, m, d] = k.split('-'); return Number(d) + ' de ' + MESES[Number(m) - 1] + ' de ' + y; };
const maius = (t) => t[0].toUpperCase() + t.slice(1);
const conta = (n) => n.toLocaleString('pt-PT', { useGrouping: 'always' }) + (n === 1 ? ' foto' : ' fotos');
export const CATS0 = [
  { id: 'familia', name: 'Família', color: '#ff6b8b' }, { id: 'viagens', name: 'Viagens', color: '#3fb6ff' },
  { id: 'natureza', name: 'Natureza', color: '#34c779' }, { id: 'retratos', name: 'Retratos', color: '#a77bff' },
  { id: 'comida', name: 'Comida', color: '#ff9f1c' }, { id: 'eventos', name: 'Eventos', color: '#ff4d5e' },
  { id: 'outras', name: 'Outras', color: '#8e97a8' }
];

// Data da fotografia a partir do EXIF (DateTimeOriginal) de um JPEG; sem EXIF, usa a data do ficheiro.
export async function exifDate(file) {
  try {
    const buf = new DataView(await file.slice(0, 256 * 1024).arrayBuffer());
    if (buf.getUint16(0) !== 0xFFD8) return null;
    let o = 2;
    while (o < buf.byteLength - 4) {
      const mk = buf.getUint16(o), len = buf.getUint16(o + 2);
      if (mk === 0xFFE1 && buf.getUint32(o + 4) === 0x45786966) {
        const t = o + 10; const le = buf.getUint16(t) === 0x4949;
        const u16 = (p) => buf.getUint16(t + p, le), u32 = (p) => buf.getUint32(t + p, le);
        const scan = (ifd, want) => { const n = u16(ifd); for (let i = 0; i < n; i++) { const e = ifd + 2 + i * 12; if (want.includes(u16(e))) return [u16(e), u32(e + 8)]; } return null; };
        let found = scan(u32(4), [0x8769, 0x0132]);
        if (found && found[0] === 0x8769) { const d = scan(found[1], [0x9003, 0x9004]); if (d) found = d; }
        if (found) { let s = ''; for (let i = 0; i < 19; i++) s += String.fromCharCode(buf.getUint8(t + found[1] + i)); const m = s.match(/^(\d{4}):(\d{2}):(\d{2})/); if (m && m[1] > '1900') return `${m[1]}-${m[2]}-${m[3]}`; }
        return null;
      }
      if ((mk & 0xFF00) !== 0xFF00) break;
      o += 2 + len;
    }
  } catch (e) { /* sem EXIF */ }
  return null;
}

async function reduz(file, max) {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const w = Math.round(bmp.width * k), h = Math.round(bmp.height * k);
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  c.getContext('2d').drawImage(bmp, 0, 0, w, h); bmp.close?.();
  const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', max > 1000 ? 0.86 : 0.8));
  return { blob, w, h };
}

export function renderFotografia(main) {
  let disposed = false;
  let fotos = [], cats = CATS0;
  const urls = new Map();
  const url = (f) => { if (!urls.has(f.id)) urls.set(f.id, URL.createObjectURL(f.thumb || f.img)); return urls.get(f.id); };
  const now = new Date();
  const st = { tab: sessionStorage.getItem('fp-foto-tab') || '', ym: [now.getFullYear(), now.getMonth()], cat: '', fav: false, ano: '', mes: '', lugar: '' };
  const liga = (location.search.match(/[?&]galeria=(\d{4,5}-[0-9a-f]{32})(&|$)/) || [])[1];
  if (/[?&]galeria=falta/.test(location.search)) gal.semApp();
  if (/[?&]galeria=/.test(location.search)) history.replaceState(null, '', location.pathname + location.hash); // vem da app das fotografias
  const volto = liga ? gal.deVolta() : null; if (volto) Object.assign(st, volto);
  let vista = [], grupos = new Map(), velha = false, foraCats = [], comDados = false;
  let sel = null; // Set com as fotografias escolhidas, quando se está a escolher
  // vista: a lista que está no ecrã, para passar de foto em foto
  main.innerHTML = `<div class="ft">
    <div class="page-head">
      <div><h1 class="title">Fotografia</h1><div class="subtitle">As tuas fotos por ano, dia, lugar e categoria, e o que fotografaste neste dia noutros anos.</div></div>
      <div class="wk-head-actions">
        <div class="seg" role="tablist" aria-label="Vista">${[['anos', 'Anos'], ['calendario', 'Calendário'], ['lugares', 'Lugares'], ['albuns', 'Categorias'], ['todas', 'Todas']].map(([v, l]) => `<button role="tab" data-tab="${v}">${l}</button>`).join('')}</div>
        <button type="button" class="btn ghost" data-editor>Editor</button><button type="button" class="btn ghost" data-video>Vídeo</button><button type="button" class="btn ghost" data-som>Som</button><label class="btn" id="ft-add-l" aria-label="Juntar fotos">Juntar<input type="file" id="ft-add" accept="image/*" multiple hidden></label>
      </div>
    </div>
    <div id="ft-gal"></div>
    <div id="ft-body"></div>
  </div>
  <div class="toast" id="ft-toast" role="status" aria-live="polite"></div>`;
  const $ = (s) => main.querySelector(s);
  const toast = (m) => { const t = $('#ft-toast'); if (!t) return; t.textContent = m; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 2600); };
  const catOf = (id) => cats.find((c) => c.id === id) || cats[cats.length - 1] || CATS0[6];

  async function load() {
    const [all, c, fora] = await Promise.all([db.all('fotos').catch(() => []), db.get('settings', 'foto-cats').catch(() => null), db.get('settings', 'foto-cats-fora').catch(() => null)]);
    const tel = await gal.galeria(fora || []).catch(() => []);
    if (disposed) return;
    velha = false; foraCats = fora || [];
    fotos = all.map(([, v]) => v).filter((v) => v && v.id && !gal.ocultas.has(v.id)).map((v) => Object.assign(v, { cats: [v.cat] })).concat(tel).sort((a, b) => b.date.localeCompare(a.date) || String(b.time || '').localeCompare(String(a.time || '')) || String(b.created || '').localeCompare(String(a.created || '')));
    cats = Array.isArray(c) && c.length ? c : CATS0;
    // Categorias que a app reconhece sozinha: entram antes da última («Outras») quando há fotografias para elas.
    const usadas = new Set(fotos.flatMap((f) => f.cats)); const mais = [...gal.AUTO, ...CATS0].filter((k) => usadas.has(k.id) && !cats.some((x) => x.id === k.id));
    if (mais.length) cats = [...cats.filter((k) => k.id !== 'outras'), ...mais.filter((k) => k.id !== 'outras'), cats.find((k) => k.id === 'outras') || CATS0[6]];
    if (sel) { const ha = new Set(fotos.map((f) => f.id)); sel = new Set([...sel].filter((id) => ha.has(id))); }
    if (!st.tab) st.tab = tel.length ? 'anos' : 'calendario';
    const vivos = new Set(fotos.map((f) => f.id));
    for (const [id, u] of urls) if (!vivos.has(id)) { URL.revokeObjectURL(u); urls.delete(id); }
    paint();
    if (tel.length) gal.ve(() => !disposed, comDados);
  }

  // As do telemóvel ficam com data-g e são lidas da base de dados quando se aproximam do ecrã.
  const img = (f) => (f.gal ? (urls.has(f.id) ? `<img src="${urls.get(f.id)}" alt="" decoding="async">` : `<img data-g="${esc(f.id)}" alt="" decoding="async">`) : `<img src="${url(f)}" alt="" loading="lazy" decoding="async">`);
  const olho = new IntersectionObserver((es) => es.forEach(async (e) => {
    if (!e.isIntersecting) return; const el = e.target; olho.unobserve(el);
    if (el.dataset.gr) { enche(el); return; }
    const id = el.dataset.g; if (!urls.has(id)) { const b = await gal.mini(id).catch(() => null); if (!b || disposed) return; if (!urls.has(id)) urls.set(id, URL.createObjectURL(b)); }
    el.src = urls.get(id); el.removeAttribute('data-g');
  }), { rootMargin: '900px 0px' });
  const vigia = (r) => r.querySelectorAll('img[data-g], [data-gr]').forEach((el) => olho.observe(el));
  function enche(el) { const l = grupos.get(el.dataset.gr); el.removeAttribute('data-gr'); el.style.minHeight = ''; if (l) { el.innerHTML = l.map((f) => tile(f, 0, 'vista')).join(''); vigia(el); } }
  // Listas grandes: cada grupo só é desenhado quando está perto, mas o espaço dele já lá está.
  function blocos(lista, chave, titulo) {
    vista = lista; grupos = new Map(); lista.forEach((f) => { const k = chave(f); if (grupos.has(k)) grupos.get(k).push(f); else grupos.set(k, [f]); });
    const W = $('#ft-body').clientWidth, tel = matchMedia('(max-width: 860px)').matches, col = tel ? 3 : Math.max(1, Math.floor((W + 8) / 158)), vao = tel ? 4 : 8, lado = (W - vao * (col - 1)) / col;
    return [...grupos].map(([k, l]) => { const n = Math.ceil(l.length / col); return `<section class="ft-mes"><h2>${titulo(k, l)} <small>${l.length}</small></h2><div class="ft-grid" data-gr="${esc(k)}" style="min-height:${Math.round(n * lado + (n - 1) * vao)}px"></div></section>`; }).join('');
  }
  const mesDe = (k) => `${maius(MESES[Number(k.slice(5, 7)) - 1])} de ${k.slice(0, 4)}`;
  // Para capa, uma favorita; senão, uma fotografia a sério antes de uma captura de ecrã ou de um papel.
  const capaDe = (l) => l.find((f) => f.fav) || l.find((f) => !['capturas', 'documentos'].includes(f.cat)) || l[0];

  const tile = (f, i, list) => `<button class="ft-tile" data-ver="${esc(f.id)}" data-list="${list}"${sel ? ` aria-pressed="${sel.has(f.id)}"` : ''} aria-label="${esc(f.title || 'Foto de ' + dlabel(f.date))}">${img(f)}${f.fav ? '<span class="ft-fav" aria-hidden="true">★</span>' : ''}</button>`;

  function nesteDia() {
    const md = keyOf(now).slice(5);
    const list = fotos.filter((f) => f.date.slice(5) === md && f.date.slice(0, 4) < String(now.getFullYear()));
    if (!list.length) return '';
    const anos = [...new Set(list.map((f) => f.date.slice(0, 4)))];
    return `<section class="card ft-neste"><div class="ft-neste-h"><span class="eyebrow">Neste dia</span><b>${anos.map((a) => now.getFullYear() - a === 1 ? 'Há 1 ano' : 'Há ' + (now.getFullYear() - a) + ' anos').join(' · ')}</b></div><div class="ft-strip">${list.slice(0, 12).map((f, i) => tile(f, i, 'neste')).join('')}</div></section>`;
  }

  function calendario() {
    const [y, m] = st.ym;
    const first = new Date(y, m, 1), dias = new Date(y, m + 1, 0).getDate();
    const off = (first.getDay() + 6) % 7;
    const porDia = {}; fotos.forEach((f) => { if (f.date.startsWith(`${y}-${pad(m + 1)}`)) (porDia[f.date] ||= []).push(f); });
    const nMes = Object.values(porDia).reduce((s, l) => s + l.length, 0);
    let cells = ''; for (let i = 0; i < off; i++) cells += '<span class="ft-day pad"></span>';
    for (let d = 1; d <= dias; d++) {
      const k = `${y}-${pad(m + 1)}-${pad(d)}`; const l = porDia[k];
      const capa = l && capaDe(l);
      cells += l ? `<button class="ft-day has${k === keyOf(now) ? ' hoje' : ''}" data-dia="${k}" aria-label="${dlabel(k)}: ${conta(l.length)}">${img(capa)}<b>${d}</b>${l.length > 1 ? `<em>${l.length}</em>` : ''}</button>`
        : `<span class="ft-day${k === keyOf(now) ? ' hoje' : ''}"><b>${d}</b></span>`;
    }
    const sel = st.dia && st.dia.startsWith(`${y}-${pad(m + 1)}`) ? porDia[st.dia] : null;
    return `${nesteDia()}<section class="card ft-cal">
      <div class="ft-cal-h"><button class="btn ghost small" data-mes="-1" aria-label="Mês anterior">‹</button><h2>${MESES[m][0].toUpperCase() + MESES[m].slice(1)} ${y}</h2><button class="btn ghost small" data-mes="1" aria-label="Mês seguinte">›</button><span class="ft-cal-n">${nMes ? conta(nMes) : 'Sem fotos neste mês'}</span>${y !== now.getFullYear() || m !== now.getMonth() ? '<button class="btn ghost small" data-mes="0">Hoje</button>' : ''}</div>
      <div class="ft-wk">${DIAS_C.map((d) => `<span>${d}</span>`).join('')}</div>
      <div class="ft-grid-cal">${cells}</div>
    </section>
    ${sel ? `<section class="card ft-diasel"><h2 class="card-title">${dlabel(st.dia)}</h2><div class="ft-grid">${sel.map((f, i) => tile(f, i, 'dia')).join('')}</div></section>` : ''}
    ${!fotos.length ? vazio() : ''}`;
  }

  function vazio() {
    return caixaVazia('lisboa-poente', 'Começa a tua fototeca', 'Carrega em «Juntar» e escolhe uma ou várias. A data vem da própria foto e escolhes a categoria. Ficam guardadas neste aparelho, e nos outros se ligares a sincronização.', '<label class="btn" for="ft-add">Escolher fotos</label>');
  }

  // Tema «Nuvens»: as categorias são pastas e as fotografias voam do monte para dentro delas.
  function pastas() {
    const nova = '<button class="card nv-pasta nv-pasta-nova" data-novacat="1"><span class="nv-pasta-h"><b>+ Nova categoria</b></span></button>';
    return `<div class="nv-pastas">${cats.map((c, i) => { const l = fotos.filter((f) => f.cats.includes(c.id)); return `<button class="card nv-pasta t${i % 3}" data-cat="${c.id}" style="--c:${c.color}"><span class="nv-pasta-h"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7.5A1.5 1.5 0 0 1 4.5 6H9l2 2.5h8.5A1.5 1.5 0 0 1 21 10v7.5a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5z"/></svg><b>${esc(c.name)}</b><small>${l.length}</small></span><span class="nv-pasta-f">${l.slice(0, 12).map(img).join('')}</span></button>`; }).join('')}${nova}</div>
      ${fotos.length ? `<div class="nv-monte" aria-hidden="true">${fotos.slice(0, 3).map(img).join('')}</div>` : vazio()}`;
  }
  function voa() {
    const monte = $('.nv-monte'); if (!monte) return;
    if (!fluido()) { monte.remove(); return; }
    const o = monte.getBoundingClientRect(), ox = o.left + o.width / 2, oy = Math.min(o.top + o.height / 2, innerHeight - 90);
    monte.style.translate = `0 ${oy - (o.top + o.height / 2)}px`;
    const pastasF = [...main.querySelectorAll('.nv-pasta-f')].map((p) => [...p.children]), ordem = [];
    for (let i = 0; i < 12; i++) pastasF.forEach((p) => { if (p[i]) ordem.push(p[i]); }); // uma para cada pasta, à vez
    const passo = Math.min(85, 2600 / Math.max(1, ordem.length)); let ultima = null;
    ordem.forEach((im, i) => {
      const r = im.getBoundingClientRect(), dx = ox - (r.left + r.width / 2), dy = oy - (r.top + r.height / 2), lado = i % 2 ? 1 : -1;
      ultima = im.animate([
        { transform: `translate(${dx}px, ${dy}px) scale(1.5)`, borderRadius: '45%', opacity: 0, offset: 0 },
        { opacity: 1, offset: .12 },
        { transform: `translate(${dx * .42 + lado * 34}px, ${dy * .5 - 40}px) scale(1.35)`, borderRadius: '40%', offset: .5 },
        { transform: 'none', borderRadius: '8px', opacity: 1, offset: 1 }
      ], { duration: 950, delay: 420 + i * passo, easing: 'cubic-bezier(.45, .05, .2, 1)', fill: 'backwards', id: 'fp-voo' });
    });
    if (ultima) ultima.finished.catch(() => {}).then(() => { if (monte.isConnected) monte.animate([{ opacity: 1, scale: 1 }, { opacity: 0, scale: .6 }], { duration: 420, easing: 'ease-in' }).finished.finally(() => monte.remove()); }); else monte.remove();
  }

  function albuns() {
    if (eNuvens()) return pastas();
    return `<div class="ft-albs">${cats.map((c) => {
      const l = fotos.filter((f) => f.cats.includes(c.id)); const capa = l.length && capaDe(l);
      return `<button class="card ft-alb" data-cat="${c.id}" style="--c:${c.color}">${capa ? img(capa) : '<span class="ft-alb-vazio" aria-hidden="true"></span>'}<span class="ft-alb-t"><b>${esc(c.name)}</b><small>${conta(l.length)}</small></span></button>`;
    }).join('')}<button class="card ft-alb ft-alb-new" data-novacat="1"><span>+</span><b>Nova categoria</b></button></div>`;
  }

  function todas() {
    const list = fotos.filter((f) => (!st.cat || f.cats.includes(st.cat)) && (!st.fav || f.fav));
    return `<div class="ft-filtros" role="group" aria-label="Filtrar"><button class="ft-chip" data-fcat="" aria-pressed="${!st.cat && !st.fav}">Todas · ${fotos.length}</button><button class="ft-chip" data-ffav="1" aria-pressed="${st.fav}">★ Favoritas</button>${cats.map((c) => `<button class="ft-chip" data-fcat="${c.id}" aria-pressed="${st.cat === c.id}" style="--c:${c.color}"><i></i>${esc(c.name)}</button>`).join('')}${st.cat ? `<button class="link-btn" data-editcat="${st.cat}">Editar categoria</button>` : ''}</div>
      ${escolher(list)}${blocos(list, (f) => f.date.slice(0, 7), mesDe) || (fotos.length ? '<p class="hint">Nenhuma foto com este filtro.</p>' : vazio())}
      <p class="hint ft-espaco" id="ft-espaco"></p>`;
  }

  // ---- Anos, meses e dias ----
  const cartao = (attr, l, t, sub) => `<button class="card ft-alb" ${attr}>${img(capaDe(l))}<span class="ft-alb-t"><b>${esc(t)}</b><small>${sub || conta(l.length)}</small></span></button>`;
  const cartoes = (l, chave, faz) => { const g = new Map(); l.forEach((f) => { const k = chave(f); if (g.has(k)) g.get(k).push(f); else g.set(k, [f]); }); return [...g].map(([k, x]) => faz(k, x)).join(''); };
  const volta = (attr, para, t, n) => `<div class="ft-volta"><button class="btn ghost small" ${attr}>‹ ${esc(para)}</button><h2>${esc(t)}</h2><span class="ft-cal-n">${conta(n)}</span></div>`;
  const escolher = (l) => (l.length ? `<div class="ft-escolher"><button class="btn ghost small" data-escolher="1">${sel ? 'Cancelar' : 'Escolher fotos'}</button>${sel ? '' : '<span>para mudar a categoria ou apagar</span>'}</div>` : '');
  const ondes = (l) => { const c = new Map(); l.forEach((f) => { if (f.place) c.set(f.place, (c.get(f.place) || 0) + 1); }); return [...c].sort((a, b) => b[1] - a[1]).slice(0, 2).map(([p]) => esc(p)).join(' e '); };
  function anos() {
    if (!fotos.length) return vazio();
    if (st.mes) {
      const l = fotos.filter((f) => f.date.startsWith(st.mes)); if (l.length) return volta('data-mesv=""', st.mes.slice(0, 4), mesDe(st.mes), l.length) + escolher(l) + blocos(l, (f) => f.date, (k, x) => { const d = new Date(k + 'T12:00'); const o = ondes(x); return `${maius(DIAS_S[d.getDay()])}, ${d.getDate()}${o ? ` <span class="ft-onde">${o}</span>` : ''}`; });
      st.mes = '';
    }
    if (st.ano) {
      const l = fotos.filter((f) => f.date.startsWith(st.ano + '-')); if (l.length) return volta('data-ano=""', 'Anos', st.ano, l.length) + `<div class="ft-albs">${cartoes(l, (f) => f.date.slice(0, 7), (k, x) => cartao(`data-mesv="${k}"`, x, maius(MESES[Number(k.slice(5)) - 1])))}</div>`;
      st.ano = '';
    }
    return `${nesteDia()}<div class="ft-albs">${cartoes(fotos, (f) => f.date.slice(0, 4), (k, x) => cartao(`data-ano="${k}"`, x, k))}</div>`;
  }
  // ---- Lugares ----
  function sitios() {
    const com = fotos.filter((f) => f.place), sem = fotos.length - com.length;
    if (st.lugar) { const l = com.filter((f) => f.place === st.lugar); if (l.length) return volta('data-lugar=""', 'Lugares', st.lugar, l.length) + escolher(l) + blocos(l, (f) => f.date.slice(0, 7), mesDe); st.lugar = ''; }
    if (!com.length) return fotos.length ? '<section class="card lv-empty ft-empty"><h2>Ainda sem lugares</h2><p>Aparecem aqui as fotos tiradas com a localização ligada e aquelas em que escreveres onde foi.</p></section>' : vazio();
    const g = new Map(); com.forEach((f) => { const p = f.pais || ''; if (!g.has(p)) g.set(p, new Map()); const m = g.get(p); if (m.has(f.place)) m.get(f.place).push(f); else m.set(f.place, [f]); });
    const n = (m) => [...m.values()].reduce((s, l) => s + l.length, 0);
    return [...g].sort((a, b) => (b[0] === 'PT') - (a[0] === 'PT') || !a[0] - !b[0] || n(b[1]) - n(a[1])).map(([p, m]) => `<section class="ft-pais"><h2>${p ? esc(pais(p)) : 'Escritos por ti'} <small>${n(m)}</small></h2><div class="ft-albs">${[...m].sort((a, b) => b[1].length - a[1].length).map(([t, l]) => cartao(`data-lugar="${esc(t)}"`, l, t)).join('')}</div></section>`).join('') + (sem ? `<p class="hint ft-espaco">${conta(sem)} sem localização, como as que se recebem pelo WhatsApp.</p>` : '');
  }

  // ---- As fotografias do telemóvel ----
  function telemovel() {
    const el = $('#ft-gal'); if (!el) return; const p = gal.passagem(), o = gal.visao(); const l = fotos.filter((f) => f.gal); const N = (n) => n.toLocaleString('pt-PT', { useGrouping: 'always' });
    const card = (t, s, resto = '') => `<div class="card fam-alert fi-card ft-tel"><span class="fam-alert-icon" aria-hidden="true">${icon('foto')}</span><div class="fam-alert-text"><b>${t}</b><span>${s}</span>${p && ['mini', 'grande'].includes(p.fase) ? `<progress max="${p.total || 1}" value="${p.n}"></progress>` : (!p || p.fase === 'feito') && ['modelo', 'ver'].includes(o?.fase) ? `<progress max="${o.total || 1}" value="${o.n}"></progress>` : ''}</div>${resto}</div>`;
    const botao = (t) => `<a class="btn small" href="${esc(gal.ligacaoApp())}">${t}</a>`; const anosL = l.length ? [l[l.length - 1].date.slice(0, 4), l[0].date.slice(0, 4)] : []; const de = anosL[0] === anosL[1] ? `de ${anosL[0]}` : `de ${anosL[0]} a ${anosL[1]}`;
    let h = '';
    if (p?.auto && (p.fase === 'lista' || (['mini', 'grande'].includes(p.fase) && !p.total))) h = `<div class="ft-linha" role="status"><span>À procura de fotografias novas…</span></div>`;
    else if (p?.fase === 'lista') h = card('A procurar as fotografias…', 'Se o Chrome perguntar, toca em «Permitir».');
    else if (p?.fase === 'mini') h = card(`A arrumar ${N(p.n)} de ${N(p.total)}`, 'Deixa o FortyPlanner aberto. Podes ir vendo as que já chegaram.');
    else if (p?.fase === 'grande') h = card('Já estão todas arrumadas', `A guardar as cópias para ecrã inteiro: ${N(p.n)} de ${N(p.total)}. Se saíres, continua na próxima vez.`);
    else if (p?.fase === 'erro') h = card('A passagem parou', 'Toca no botão: continua de onde ficou. Se o Chrome perguntar, escolhe «Permitir».', botao('Continuar'));
    else if (p?.fase === 'feito') h = card(p.novas ? `${N(p.novas)} ${p.novas === 1 ? 'fotografia nova arrumada' : 'fotografias novas arrumadas'}` : 'Não há fotografias novas', l.length ? `Tens aqui ${N(l.length)}, ${de}.${p.mal ? ` ${N(p.mal)} não se ${p.mal === 1 ? 'conseguiu' : 'conseguiram'} ler.` : ''}${p.cheio ? ' As mais antigas ficam em tamanho pequeno, para não encher o telemóvel.' : ''}` : 'Não encontrei fotografias neste telemóvel.', '<button class="btn ghost small" data-galok="1">Fechar</button>');
    else if (o?.fase === 'modelo') h = card('A preparar as categorias', `${o.n ? `A descarregar o reconhecimento de imagem: ${Math.round(o.n * 100)}%.` : 'Um momento.'} Só é preciso uma vez.`);
    else if (o?.fase === 'ver') h = card(`A ver as fotografias: ${N(o.n)} de ${N(o.total)}`, 'Vão entrando nas categorias certas. Deixa a Fotografia aberta; se saíres, continua na próxima vez.', '');
    else if (o?.fase === 'espera') h = card('As categorias esperam pelo Wi-Fi', 'É preciso descarregar 100 MB, só uma vez.', '<button class="btn small" data-dados="1">Usar dados móveis</button>');
    else if (o?.fase === 'erro') h = card('Não consegui ver as fotografias', 'As que faltam ficam em «Outras» até dar.', '<button class="btn small" data-dados="1">Tentar outra vez</button>');
    else if (gal.naAndroid() && !l.length) h = card('Trazer as fotografias do telemóvel', gal.temApp() ? 'Ficam arrumadas sozinhas por ano, dia, lugar e categoria.' : 'Só da primeira vez: instala a nova Forty Fotografias, toca em «Abrir» e escolhe «Permitir tudo». O resto é automático.', botao('Trazer'));
    else if (l.length) h = `<div class="ft-linha"><span>${N(l.length)} do telemóvel, ${de}</span>${gal.naAndroid() ? botao('Trazer as novas') : ''}</div>`;
    const v = envioNuvem(); if (v) h += `<div class="ft-linha ft-nuvem" role="status"><span>${v.espera ? `Para o computador já seguiram ${N(v.n)} de ${N(v.total)}. As outras esperam pelo Wi-Fi.` : v.cheio ? `No computador vês as ${N(v.n)} mais recentes: é o que cabe na conta grátis.` : `A copiar para o computador: ${N(v.n)} de ${N(v.total)}. Continua com a app aberta.`}</span></div>`;
    el.innerHTML = h;
  }

  function paint() {
    if (disposed) return;
    olho.disconnect(); telemovel();
    main.querySelectorAll('[data-tab]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === st.tab)));
    $('#ft-body').innerHTML = { anos, calendario, lugares: sitios, albuns, todas }[st.tab]();
    [...$('#ft-body').querySelectorAll('[data-gr]')].slice(0, 2).forEach(enche);
    vigia($('#ft-body'));
    barra();
    if (st.tab === 'albuns' && eNuvens()) voa();
    if (st.tab === 'todas' && navigator.storage?.estimate) navigator.storage.estimate().then((e) => { const el = $('#ft-espaco'); if (el && e.quota) el.textContent = `Espaço usado pela app neste aparelho: ${(e.usage / 1e9).toFixed(2).replace('.', ',')} GB de ${(e.quota / 1e9).toFixed(0)} GB disponíveis.`; });
  }

  function listaDe(kind) {
    if (kind === 'neste') { const md = keyOf(now).slice(5); return fotos.filter((f) => f.date.slice(5) === md && f.date.slice(0, 4) < String(now.getFullYear())); }
    if (kind === 'dia') return fotos.filter((f) => f.date === st.dia);
    return vista;
  }

  // ---- Juntar fotos ----
  async function juntar(files) {
    files = [...files].filter((f) => f.type.startsWith('image/'));
    if (!files.length) return;
    const d = document.createElement('dialog'); d.className = 'ig-dialog card lx-dialog ft-dlg';
    d.innerHTML = `<form method="dialog" class="lx-cf"><h2>${files.length === 1 ? 'Juntar 1 foto' : 'Juntar ' + files.length + ' fotos'}</h2>
      <div class="ft-prev">${files.slice(0, 8).map(() => '<span></span>').join('')}${files.length > 8 ? `<em>+${files.length - 8}</em>` : ''}</div>
      <div><span class="lbl">Categoria</span><div class="ft-catpick">${cats.map((c, i) => `<label style="--c:${c.color}"><input type="radio" name="cat" value="${c.id}" ${i === 0 ? 'checked' : ''}><span>${esc(c.name)}</span></label>`).join('')}</div></div>
      <label>Onde (opcional)<input name="place" maxlength="80" placeholder="Ex.: Sintra"></label>
      <p class="hint">A data de cada foto vem da própria foto. Guardo uma cópia de 2048 px: a original fica na tua galeria.</p>
      <progress max="${files.length}" value="0" hidden></progress>
      <div class="ig-dlg-actions"><span class="spacer"></span><button type="button" class="btn ghost" data-a="cancel">Cancelar</button><button type="submit" class="btn">Guardar</button></div></form>`;
    document.body.appendChild(d); d.addEventListener('close', () => setTimeout(() => d.remove(), 300)); d.showModal();
    const prevs = d.querySelectorAll('.ft-prev span');
    files.slice(0, 8).forEach((f, i) => { const u = URL.createObjectURL(f); prevs[i].style.backgroundImage = `url("${u}")`; d.addEventListener('close', () => URL.revokeObjectURL(u)); });
    d.querySelector('[data-a="cancel"]').addEventListener('click', () => d.close());
    d.querySelector('form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const f = e.target; const cat = f.cat.value; const place = f.place.value.trim();
      const bar = d.querySelector('progress'); bar.hidden = false;
      f.querySelectorAll('button').forEach((b) => { b.disabled = true; });
      let ok = 0, falhou = 0;
      for (const file of files) {
        try {
          const date = (await exifDate(file)) || keyOf(new Date(file.lastModified || Date.now()));
          const big = await reduz(file, 2048); const th = await reduz(file, 480);
          const id = uid();
          await db.set('fotos', id, { id, date, cat, title: '', place, fav: false, img: big.blob, thumb: th.blob, w: big.w, h: big.h, created: new Date().toISOString() });
          ok++;
        } catch (err) { falhou++; }
        bar.value = ok + falhou;
      }
      d.close(); vibra('feito');
      toast(falhou ? `Guardei ${ok}. ${falhou} não deu para ler (formato não suportado).` : ok === 1 ? 'Foto guardada.' : `${ok} fotos guardadas.`);
      load();
    });
  }

  // ---- Editor (js/editor.js) ----
  const edita = async (o) => { const m = await import('./editor.js'); return m.abreEditor(o); };

  // ---- Ver uma foto ----
  function ver(id, kind) {
    let list = [...listaDe(kind)]; let i = list.findIndex((f) => f.id === id); if (i < 0) { list = [...fotos]; i = list.findIndex((f) => f.id === id); }
    const d = document.createElement('dialog'); d.className = 'ft-viewer'; d.setAttribute('aria-label', 'Foto');
    let big = null;
    const show = () => {
      const f = list[i]; if (!f) { d.close(); return; }
      if (big) URL.revokeObjectURL(big); big = f.gal ? null : URL.createObjectURL(f.img || f.thumb);
      const det = f.gal ? [dlabel(f.date) + (f.time ? ', ' + f.time : ''), f.place && f.pais && f.pais !== 'PT' ? pais(f.pais) : ''].filter(Boolean).join(' · ') : '';
      d.innerHTML = `<div class="ft-v-img"><img ${big ? `src="${big}"` : urls.has(f.id) ? `src="${urls.get(f.id)}" class="ft-v-mini"` : ''} alt="${esc(f.title || '')}"></div>
        ${i > 0 ? '<button class="ft-v-nav prev" data-v="prev" aria-label="Anterior">‹</button>' : ''}${i < list.length - 1 ? '<button class="ft-v-nav next" data-v="next" aria-label="Seguinte">›</button>' : ''}
        <button class="ft-v-x" data-v="close" aria-label="Fechar">✕</button>
        <form class="ft-v-info" autocomplete="off">
          <input name="title" maxlength="120" value="${esc(f.title)}" placeholder="Sem título" aria-label="Título">${det ? `<span class="ft-v-det">${esc(det)}</span>` : ''}
          <button type="button" class="ft-v-cat" data-v="cat" style="--c:${catOf(f.cat).color}"><i></i><span>${esc(f.cats.map((c) => catOf(c).name).join(' e '))}</span><b>Mudar categoria</b></button>
          <div class="ft-v-row"><input type="date" name="date" value="${f.date}" aria-label="Data"><input name="place" maxlength="80" value="${esc(f.place)}" placeholder="Onde" aria-label="Onde"></div>
          <div class="ft-v-row"><button type="button" class="btn ghost small" data-v="fav" aria-pressed="${!!f.fav}">${f.fav ? '★ Favorita' : '☆ Favorita'}</button><button type="button" class="btn ghost small" data-v="edita">Editar</button><a class="btn ghost small" data-baixa href="${big || '#'}" download="foto-${f.date}.jpg">Descarregar</a><button type="button" class="btn ghost small danger" data-v="del">Apagar</button><span class="ft-v-n">${i + 1} de ${list.length}</span></div>
        </form>`;
      if (f.gal) gal.grande(f.id).then((b) => { if (!b || list[i] !== f || !d.isConnected) return; const im = d.querySelector('.ft-v-img img'); if (big) URL.revokeObjectURL(big); big = URL.createObjectURL(b); im.src = big; im.className = ''; d.querySelector('[data-baixa]').href = big; }).catch(() => {});
      if (!d.contains(document.activeElement) || document.activeElement === document.body) d.querySelector('.ft-v-x')?.focus({ preventScroll: true });
    };
    const save = async () => { const f = list[i]; const fm = d.querySelector('form'); if (!fm) return; const nx = { ...f, title: fm.title.value.trim(), date: fm.date.value || f.date, place: fm.place.value.trim() }; if (nx.title !== f.title || nx.date !== f.date || nx.place !== f.place) await guarda(f, { title: nx.title, date: nx.date, place: nx.place }); };
    const guarda = async (f, m) => {
      if (f.gal) await gal.muda(f.id, { ...(m.title !== undefined ? { title: m.title } : {}), ...(m.date ? { date: m.date } : {}), ...(m.fav !== undefined ? { fav: m.fav } : {}), ...(m.place !== undefined && m.place !== f.place ? { placem: m.place, pais: '' } : {}) });
      Object.assign(f, m); if (!f.gal) { const { cats: _, ...x } = f; await db.set('fotos', f.id, x); }
    };
    const go = async (k) => { await save(); i = Math.max(0, Math.min(list.length - 1, i + k)); show(); };
    d.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-v]');
      if (swiped) { swiped = false; return; }
      if (!b) { if (e.target === d || e.target.classList.contains('ft-v-img')) { await save(); d.close(); } return; }
      const v = b.dataset.v;
      if (v === 'close') { await save(); d.close(); }
      if (v === 'cat') { await save(); const f = list[i]; escolheCat([f], (c) => { if (list[i] === f && d.isConnected) show(); toast(`Passou para «${c.name}».`); }); }
      if (v === 'prev') go(-1); if (v === 'next') go(1);
      if (v === 'fav') { const f = list[i]; await save(); await guarda(f, { fav: !f.fav }); vibra('leve'); show(); }
      if (v === 'edita') { const f = list[i]; await save(); b.disabled = true; try { const blob = f.gal ? await gal.grande(f.id) : f.img; if (!blob) throw 0; await edita({ blob, foto: f, feito: () => load() }); } catch (x) { toast('Não consegui abrir esta fotografia no editor.'); } b.disabled = false; }
      if (v === 'del') { const f = list[i]; apagaFotos([f], () => { list = list.filter((x) => x !== f); if (!list.length) d.close(); else { i = Math.min(i, list.length - 1); show(); } }); }
    });
    d.addEventListener('change', save);
    d.addEventListener('keydown', (e) => { if (e.target.matches('input, select')) return; if (e.key === 'ArrowLeft') go(-1); if (e.key === 'ArrowRight') go(1); });
    let x0 = null, swiped = false; d.addEventListener('pointerdown', (e) => { if (e.target.closest('.ft-v-img')) x0 = e.clientX; });
    d.addEventListener('pointerup', (e) => { if (x0 != null && Math.abs(e.clientX - x0) > 50) { swiped = true; go(e.clientX < x0 ? 1 : -1); } x0 = null; });
    d.addEventListener('close', () => { if (big) URL.revokeObjectURL(big); setTimeout(() => d.remove(), 200); load(); });
    document.body.appendChild(d); show(); d.showModal();
  }

  // ---- Mudar a categoria ----
  // Todas as categorias para onde se pode mudar, mesmo as que ainda não têm fotografias.
  const paraOnde = () => { const l = [...cats, ...[...CATS0, ...gal.AUTO].filter((k) => !foraCats.includes(k.id) && !cats.some((x) => x.id === k.id))]; return [...l.filter((k) => k.id !== 'outras'), ...l.filter((k) => k.id === 'outras')]; };
  async function mudaCat(fs, c) {
    await gal.mudaCats(fs.filter((f) => f.gal).map((f) => [f.id, c.id]));
    for (const f of fs) { f.cat = c.id; f.cats = [c.id]; if (f.gal) f.catm = c.id; else { const { cats: _, ...x } = f; await db.set('fotos', f.id, x); } }
  }
  function escolheCat(fs, feito) {
    const d = document.createElement('dialog'); d.className = 'ig-dialog card lx-dialog ft-dlg ft-mudar'; const igual = fs.every((f) => f.cat === fs[0].cat && f.cats.length === 1) ? fs[0].cat : '';
    const pinta = () => { d.innerHTML = `<div class="lx-cf"><h2>${fs.length === 1 ? 'Mudar a categoria' : `Mudar ${conta(fs.length)}`}</h2><p class="hint">A app não torna a mexer nas que mudares.</p><div class="ft-paraonde">${paraOnde().map((c) => `<button type="button" data-para="${esc(c.id)}" style="--c:${c.color}"${c.id === igual ? ' aria-current="true"' : ''}><i></i>${esc(c.name)}</button>`).join('')}<button type="button" data-nova="1"><i></i>+ Nova categoria</button></div><div class="ig-dlg-actions"><span class="spacer"></span><button type="button" class="btn ghost" data-a="cancel">Cancelar</button></div></div>`; };
    pinta(); document.body.appendChild(d); d.addEventListener('close', () => setTimeout(() => d.remove(), 300)); d.showModal();
    const vai = async (c) => { await mudaCat(fs, c); d.close(); vibra('feito'); feito(c); };
    d.addEventListener('click', (e) => {
      if (e.target.closest('[data-a]')) { d.close(); return; }
      if (e.target.closest('[data-nova]')) { editarCat(null, vai); return; }
      const b = e.target.closest('[data-para]'); if (b) vai(paraOnde().find((c) => c.id === b.dataset.para));
    });
  }
  // ---- Apagar ----
  function apagaFotos(fs, feito) {
    const n = fs.length, uma = n === 1, mao = fs.filter((f) => !f.gal).length;
    const d = document.createElement('dialog'); d.className = 'ig-dialog card lx-dialog ft-dlg ft-apaga'; d.setAttribute('aria-label', 'Apagar');
    d.innerHTML = `<div class="lx-cf"><h2>Apagar ${conta(n)}?</h2><p>${uma ? 'Sai' : 'Saem'} do FortyPlanner e não ${uma ? 'volta' : 'voltam'} quando trouxeres mais do telemóvel.${mao || syncState().signedIn ? ` ${uma ? 'Sai também' : mao && mao < n && !syncState().signedIn ? `As que juntaste à mão (${mao.toLocaleString('pt-PT')}) saem também` : 'Saem também'} dos outros aparelhos.` : ''}</p><p>Na galeria do telemóvel não se apaga nada.</p><div class="ig-dlg-actions"><span class="spacer"></span><button type="button" class="btn ghost" data-a="cancel" autofocus>Cancelar</button><button type="button" class="btn danger" data-a="apaga">Apagar</button></div></div>`;
    document.body.appendChild(d); d.addEventListener('close', () => setTimeout(() => d.remove(), 300)); d.showModal();
    d.addEventListener('click', (e) => {
      const a = e.target.closest('[data-a]'); if (!a) return; if (a.dataset.a === 'cancel') { d.close(); return; }
      const foi = new Set(fs.map((f) => f.id)); fotos = fotos.filter((f) => !foi.has(f.id)); foi.forEach((id) => gal.ocultas.add(id)); d.close(); vibra('feito'); feito();
      const mostra = () => { foi.forEach((id) => gal.ocultas.delete(id)); if (!disposed) load(); };
      mostraAnular(uma ? 'Foto apagada' : `${conta(n)} apagadas`, mostra, { fim: async () => {
        try { await gal.apaga(fs.filter((f) => f.gal).map((f) => f.id)); for (const f of fs) if (!f.gal) await db.del('fotos', f.id); foi.forEach((id) => gal.ocultas.delete(id)); } catch (er) { mostra(); if (!disposed) toast('Não consegui apagar. Tenta outra vez.'); }
      } });
    });
  }
  // A barra de baixo enquanto se escolhem fotografias.
  function barra() {
    let b = $('.ft-barra'); if (!sel || !vista.length || !['anos', 'lugares', 'todas'].includes(st.tab)) { sel = null; b?.remove(); main.querySelector('.ft').classList.remove('ft-aescolher'); return; }
    main.querySelector('.ft').classList.add('ft-aescolher'); if (!b) { b = document.createElement('div'); b.className = 'ft-barra'; b.setAttribute('role', 'toolbar'); b.setAttribute('aria-label', 'Fotografias escolhidas'); main.querySelector('.ft').appendChild(b); }
    const todas = vista.every((f) => sel.has(f.id));
    b.innerHTML = `<span aria-live="polite">${sel.size ? `${sel.size.toLocaleString('pt-PT')} ${sel.size === 1 ? 'escolhida' : 'escolhidas'}` : 'Toca nas fotos'}</span><button class="btn ghost small" data-seltodas="1">${todas ? 'Nenhuma' : 'Todas'}</button><button class="btn small" data-selmuda="1"${sel.size ? '' : ' disabled'}>Mudar categoria</button><button class="btn small ft-barra-del" data-selapaga="1"${sel.size ? '' : ' disabled'}>Apagar</button><button class="ft-barra-x" data-escolher="1" aria-label="Cancelar a escolha">✕</button>`;
  }
  const marca = () => { main.querySelectorAll('.ft-tile').forEach((t) => { if (sel) t.setAttribute('aria-pressed', String(sel.has(t.dataset.ver))); else t.removeAttribute('aria-pressed'); }); barra(); };

  function editarCat(c, depois) {
    const d = document.createElement('dialog'); d.className = 'ig-dialog card lx-dialog ft-dlg';
    const CORES = ['#ff6b8b', '#3fb6ff', '#34c779', '#a77bff', '#ff9f1c', '#ff4d5e', '#00c2b8', '#f25cc1', '#8e97a8'];
    d.innerHTML = `<form method="dialog" class="lx-cf"><h2>${c ? 'Editar categoria' : 'Nova categoria'}</h2>
      <label>Nome<input name="name" maxlength="30" required value="${esc(c?.name)}" placeholder="Ex.: Concertos"></label>
      <div><span class="lbl">Cor</span><div class="ft-cores">${CORES.map((k, i) => `<label style="--c:${k}"><input type="radio" name="color" value="${k}" ${(c ? c.color === k : i === 0) ? 'checked' : ''}><span></span></label>`).join('')}</div></div>
      <div class="ig-dlg-actions">${c && cats.length > 1 ? '<button type="button" class="btn danger" data-a="del">Apagar</button>' : ''}<span class="spacer"></span><button type="button" class="btn ghost" data-a="cancel">Cancelar</button><button type="submit" class="btn">Guardar</button></div></form>`;
    document.body.appendChild(d); d.addEventListener('close', () => setTimeout(() => d.remove(), 300)); d.showModal();
    d.addEventListener('click', async (e) => {
      const a = e.target.closest('[data-a]')?.dataset.a;
      if (a === 'cancel') d.close();
      if (a === 'del') {
        const n = fotos.filter((f) => f.cat === c.id && (!f.gal || f.catm)).length; const resto = cats.filter((x) => x.id !== c.id);
        if (!confirm(n ? `As ${n} fotos desta categoria passam para «${resto[resto.length - 1].name}». Apagar a categoria?` : 'Apagar esta categoria?')) return;
        const para = resto[resto.length - 1].id;
        const doTel = fotos.filter((x) => x.gal && x.cat === c.id && x.catm).map((x) => x.id);
        await comAnular('Categoria apagada', async () => {
        for (const f of fotos.filter((x) => x.cat === c.id && (!x.gal || x.catm))) { if (f.gal) await gal.muda(f.id, { catm: para }); else { const { cats: _, ...x } = f; await db.set('fotos', f.id, { ...x, cat: para }); } }
        await db.set('settings', 'foto-cats-fora', [...new Set([...((await db.get('settings', 'foto-cats-fora').catch(() => null)) || []), c.id])]);
        cats = resto; await db.set('settings', 'foto-cats', cats);
        }, { depois: async () => { await gal.mudaCats(doTel.map((id) => [id, c.id])); if (!disposed) load(); } }); st.cat = ''; d.close(); load();
      }
    });
    d.querySelector('form').addEventListener('submit', async (e) => {
      e.preventDefault(); const f = e.target;
      if (c) Object.assign(c, { name: f.name.value.trim(), color: f.color.value }); else cats = [...cats, { id: uid().slice(0, 8), name: f.name.value.trim(), color: f.color.value }];
      await db.set('settings', 'foto-cats', cats); d.close(); if (depois) depois(cats[cats.length - 1]); else paint();
    });
  }

  const onClick = (e) => {
    const b = e.target.closest('button'); if (!b || !main.contains(b)) return;
    if (sel && (b.dataset.tab || b.dataset.fcat !== undefined || b.dataset.ffav || b.dataset.ano !== undefined || b.dataset.mesv !== undefined || b.dataset.lugar !== undefined)) sel = null;
    if (b.dataset.tab) { st.tab = b.dataset.tab; st.ano = st.mes = st.lugar = ''; if (velha) { sessionStorage.setItem('fp-foto-tab', st.tab); load(); return; } sessionStorage.setItem('fp-foto-tab', st.tab); paint(); return; }
    if (b.dataset.mes) { const k = Number(b.dataset.mes); st.ym = k ? (() => { const d = new Date(st.ym[0], st.ym[1] + k, 1); return [d.getFullYear(), d.getMonth()]; })() : [now.getFullYear(), now.getMonth()]; st.dia = null; paint(); return; }
    if (b.dataset.dia) { st.dia = st.dia === b.dataset.dia ? null : b.dataset.dia; paint(); if (st.dia) $('.ft-diasel')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); return; }
    if (b.dataset.video !== undefined) { import('./video.js').then((m) => m.abreVideo()).catch(() => toast('Não consegui abrir o editor de vídeo. Confirma a internet.')); return; }
    if (b.dataset.som !== undefined) { import('./estudio.js').then((m) => m.abreEstudio()).catch(() => toast('Não consegui abrir o estúdio de som. Confirma a internet.')); return; }
    if (b.dataset.editor !== undefined) { edita({ feito: () => load() }).catch(() => toast('Não consegui abrir o editor. Confirma a internet.')); return; }
    if (b.dataset.dados) { comDados = true; gal.ve(() => !disposed, true, true); return; }
    if (b.dataset.escolher) { sel = sel ? null : new Set(); paint(); return; }
    if (b.dataset.seltodas) { sel = vista.every((f) => sel.has(f.id)) ? new Set() : new Set(vista.map((f) => f.id)); marca(); return; }
    if (b.dataset.selmuda) { const fs = fotos.filter((f) => sel.has(f.id)); escolheCat(fs, (c) => { sel = null; toast(`${conta(fs.length)} em «${c.name}».`); load(); }); return; }
    if (b.dataset.selapaga) { apagaFotos(fotos.filter((f) => sel.has(f.id)), () => { sel = null; load(); }); return; }
    if (sel && b.dataset.ver) { if (sel.has(b.dataset.ver)) sel.delete(b.dataset.ver); else sel.add(b.dataset.ver); b.setAttribute('aria-pressed', String(sel.has(b.dataset.ver))); barra(); return; }
    if (b.dataset.galok) { gal.esquece(); telemovel(); return; }
    const sobe = () => { paint(); const t = main.querySelector('.page-head').getBoundingClientRect().bottom; if (t < 0) scrollBy(0, t - 80); };
    if (b.dataset.ano !== undefined) { st.ano = b.dataset.ano; st.mes = ''; sobe(); return; }
    if (b.dataset.mesv !== undefined) { st.mes = b.dataset.mesv; sobe(); return; }
    if (b.dataset.lugar !== undefined) { st.lugar = b.dataset.lugar; sobe(); return; }
    if (b.dataset.ver) { ver(b.dataset.ver, b.dataset.list); return; }
    if (b.dataset.cat) { st.tab = 'todas'; st.cat = b.dataset.cat; st.fav = false; paint(); return; }
    if (b.dataset.fcat !== undefined) { st.cat = b.dataset.fcat; st.fav = false; paint(); return; }
    if (b.dataset.ffav) { st.fav = !st.fav; st.cat = ''; paint(); return; }
    if (b.dataset.novacat) { editarCat(null); return; }
    if (b.dataset.editcat) { editarCat(cats.find((c) => c.id === b.dataset.editcat)); }
  };
  // Ao entrar na Fotografia, ou ao mudar de sítio dentro dela depois de ter estado fora, vai buscar as novas.
  const novas = () => { if (!disposed && !sel && !document.querySelector('dialog[open]') && gal.podeSozinha()) gal.vaiBuscar({ tab: st.tab, ano: st.ano, mes: st.mes, lugar: st.lugar, cat: st.cat, fav: st.fav }); };
  const onAnda = (e) => { if (e.target.closest('[data-tab], [data-ano], [data-mesv], [data-lugar], [data-cat], [data-fcat]')) novas(); };
  // Toque demorado numa fotografia: começa a escolher por ela, como na galeria do telemóvel.
  const onDemorado = (e) => { const t = e.target.closest('.ft-mes .ft-tile'); if (!t) return; e.preventDefault(); if (sel) return; sel = new Set([t.dataset.ver]); vibra('leve'); const c = $('.ft-escolher [data-escolher]'); if (c) { c.textContent = 'Cancelar'; c.nextElementSibling?.remove(); } marca(); };
  const onChange = (e) => { if (e.target.id === 'ft-add') { juntar(e.target.files); e.target.value = ''; } };
  // Arrastar fotos do computador para a página.
  const onDrop = (e) => { if (!e.dataTransfer?.files?.length) return; e.preventDefault(); main.classList.remove('ft-drop'); juntar(e.dataTransfer.files); };
  const onOver = (e) => { if ([...(e.dataTransfer?.types || [])].includes('Files')) { e.preventDefault(); main.classList.add('ft-drop'); } };
  const onLeave = (e) => { if (e.target === main) main.classList.remove('ft-drop'); };
  main.addEventListener('click', onClick); main.addEventListener('change', onChange); main.addEventListener('contextmenu', onDemorado);
  main.addEventListener('drop', onDrop); main.addEventListener('dragover', onOver); main.addEventListener('dragleave', onLeave);
  // As que vão chegando entram na página, mas nunca a meio de se estar a ver outra coisa.
  const onGal = (e) => { telemovel(); if (!e.detail.novas) return; if (scrollY < 300 && !document.querySelector('dialog[open]')) load(); else velha = true; };
  addEventListener('fp-galeria', onGal);
  load(); voltaNuvem();
  main.addEventListener('click', onAnda);
  if (liga) gal.recebe(liga, !!volto); else novas();
  return () => {
    disposed = true; olho.disconnect(); removeEventListener('fp-galeria', onGal);
    main.removeEventListener('click', onAnda); main.removeEventListener('click', onClick); main.removeEventListener('change', onChange); main.removeEventListener('contextmenu', onDemorado);
    main.removeEventListener('drop', onDrop); main.removeEventListener('dragover', onOver); main.removeEventListener('dragleave', onLeave);
    main.classList.remove('ft-drop');
    for (const u of urls.values()) URL.revokeObjectURL(u);
  };
}
