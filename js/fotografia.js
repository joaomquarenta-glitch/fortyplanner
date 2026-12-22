// Fotografia: as fotos por categorias, um calendário de fotos e «neste dia» de anos anteriores.
// Cada foto fica no aparelho (store 'fotos') numa cópia de 2048 px e numa miniatura de 480 px.
// Campos: {id, date AAAA-MM-DD, cat, title, place, fav, img Blob, thumb Blob, w, h, created}.
import { db } from './db.js';
import { vibra } from './toque.js';
import { eNuvens } from './nv-palco.js';
import { fluido } from './fluidez.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2));
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const DIAS_C = ['S', 'T', 'Q', 'Q', 'S', 'S', 'D'];
const pad = (n) => String(n).padStart(2, '0');
const keyOf = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const dlabel = (k) => { const [y, m, d] = k.split('-'); return Number(d) + ' de ' + MESES[Number(m) - 1] + ' de ' + y; };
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
  const st = { tab: sessionStorage.getItem('fp-foto-tab') || 'calendario', ym: [now.getFullYear(), now.getMonth()], cat: '', fav: false };
  main.innerHTML = `<div class="ft">
    <div class="page-head">
      <div><h1 class="title">Fotografia</h1><div class="subtitle">As tuas fotos por categorias, dia a dia, e o que fotografaste neste dia noutros anos.</div></div>
      <div class="wk-head-actions">
        <div class="seg" role="tablist" aria-label="Vista">${[['calendario', 'Calendário'], ['albuns', 'Categorias'], ['todas', 'Todas']].map(([v, l]) => `<button role="tab" data-tab="${v}">${l}</button>`).join('')}</div>
        <label class="btn" id="ft-add-l">Juntar fotos<input type="file" id="ft-add" accept="image/*" multiple hidden></label>
      </div>
    </div>
    <div id="ft-body"></div>
  </div>
  <div class="toast" id="ft-toast" role="status" aria-live="polite"></div>`;
  const $ = (s) => main.querySelector(s);
  const toast = (m) => { const t = $('#ft-toast'); if (!t) return; t.textContent = m; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 2600); };
  const catOf = (id) => cats.find((c) => c.id === id) || cats[cats.length - 1] || CATS0[6];

  async function load() {
    const [all, c] = await Promise.all([db.all('fotos').catch(() => []), db.get('settings', 'foto-cats').catch(() => null)]);
    if (disposed) return;
    fotos = all.map(([, v]) => v).filter((v) => v && v.id).sort((a, b) => b.date.localeCompare(a.date) || String(b.created).localeCompare(String(a.created)));
    if (Array.isArray(c) && c.length) cats = c;
    const vivos = new Set(fotos.map((f) => f.id));
    for (const [id, u] of urls) if (!vivos.has(id)) { URL.revokeObjectURL(u); urls.delete(id); }
    paint();
  }

  const tile = (f, i, list) => `<button class="ft-tile" data-ver="${f.id}" data-list="${list}" aria-label="${esc(f.title || 'Foto de ' + dlabel(f.date))}"><img src="${url(f)}" alt="" loading="lazy" decoding="async">${f.fav ? '<span class="ft-fav" aria-hidden="true">★</span>' : ''}</button>`;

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
      const capa = l && (l.find((f) => f.fav) || l[0]);
      cells += l ? `<button class="ft-day has${k === keyOf(now) ? ' hoje' : ''}" data-dia="${k}" aria-label="${dlabel(k)}: ${l.length} ${l.length === 1 ? 'foto' : 'fotos'}"><img src="${url(capa)}" alt="" loading="lazy"><b>${d}</b>${l.length > 1 ? `<em>${l.length}</em>` : ''}</button>`
        : `<span class="ft-day${k === keyOf(now) ? ' hoje' : ''}"><b>${d}</b></span>`;
    }
    const sel = st.dia && st.dia.startsWith(`${y}-${pad(m + 1)}`) ? porDia[st.dia] : null;
    return `${nesteDia()}<section class="card ft-cal">
      <div class="ft-cal-h"><button class="btn ghost small" data-mes="-1" aria-label="Mês anterior">‹</button><h2>${MESES[m][0].toUpperCase() + MESES[m].slice(1)} ${y}</h2><button class="btn ghost small" data-mes="1" aria-label="Mês seguinte">›</button><span class="ft-cal-n">${nMes ? nMes + (nMes === 1 ? ' foto' : ' fotos') : 'Sem fotos neste mês'}</span>${y !== now.getFullYear() || m !== now.getMonth() ? '<button class="btn ghost small" data-mes="0">Hoje</button>' : ''}</div>
      <div class="ft-wk">${DIAS_C.map((d) => `<span>${d}</span>`).join('')}</div>
      <div class="ft-grid-cal">${cells}</div>
    </section>
    ${sel ? `<section class="card ft-diasel"><h2 class="card-title">${dlabel(st.dia)}</h2><div class="ft-grid">${sel.map((f, i) => tile(f, i, 'dia')).join('')}</div></section>` : ''}
    ${!fotos.length ? vazio() : ''}`;
  }

  function vazio() {
    return `<section class="card lv-empty ft-empty"><h2>Começa a tua fototeca</h2><p>Carrega em «Juntar fotos» e escolhe uma ou várias. A data vem da própria foto e escolhes a categoria. Ficam guardadas neste aparelho, e nos outros se ligares a sincronização.</p></section>`;
  }

  // Tema «Nuvens»: as categorias são pastas e as fotografias voam do monte para dentro delas.
  function pastas() {
    const nova = '<button class="card nv-pasta nv-pasta-nova" data-novacat="1"><span class="nv-pasta-h"><b>+ Nova categoria</b></span></button>';
    return `<div class="nv-pastas">${cats.map((c, i) => { const l = fotos.filter((f) => f.cat === c.id); return `<button class="card nv-pasta t${i % 3}" data-cat="${c.id}" style="--c:${c.color}"><span class="nv-pasta-h"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7.5A1.5 1.5 0 0 1 4.5 6H9l2 2.5h8.5A1.5 1.5 0 0 1 21 10v7.5a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5z"/></svg><b>${esc(c.name)}</b><small>${l.length}</small></span><span class="nv-pasta-f">${l.slice(0, 12).map((f) => `<img src="${url(f)}" alt="" decoding="async">`).join('')}</span></button>`; }).join('')}${nova}</div>
      ${fotos.length ? `<div class="nv-monte" aria-hidden="true">${fotos.slice(0, 3).map((f) => `<img src="${url(f)}" alt="">`).join('')}</div>` : vazio()}`;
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
      const l = fotos.filter((f) => f.cat === c.id); const capa = l.find((f) => f.fav) || l[0];
      return `<button class="card ft-alb" data-cat="${c.id}" style="--c:${c.color}">${capa ? `<img src="${url(capa)}" alt="" loading="lazy">` : '<span class="ft-alb-vazio" aria-hidden="true"></span>'}<span class="ft-alb-t"><b>${esc(c.name)}</b><small>${l.length} ${l.length === 1 ? 'foto' : 'fotos'}</small></span></button>`;
    }).join('')}<button class="card ft-alb ft-alb-new" data-novacat="1"><span>+</span><b>Nova categoria</b></button></div>`;
  }

  function todas() {
    const list = fotos.filter((f) => (!st.cat || f.cat === st.cat) && (!st.fav || f.fav));
    const grupos = {}; list.forEach((f) => (grupos[f.date.slice(0, 7)] ||= []).push(f));
    return `<div class="ft-filtros" role="group" aria-label="Filtrar"><button class="ft-chip" data-fcat="" aria-pressed="${!st.cat && !st.fav}">Todas · ${fotos.length}</button><button class="ft-chip" data-ffav="1" aria-pressed="${st.fav}">★ Favoritas</button>${cats.map((c) => `<button class="ft-chip" data-fcat="${c.id}" aria-pressed="${st.cat === c.id}" style="--c:${c.color}"><i></i>${esc(c.name)}</button>`).join('')}${st.cat ? `<button class="link-btn" data-editcat="${st.cat}">Editar categoria</button>` : ''}</div>
      ${Object.entries(grupos).map(([ym, l]) => `<section class="ft-mes"><h2>${MESES[Number(ym.slice(5)) - 1]} ${ym.slice(0, 4)} <small>${l.length}</small></h2><div class="ft-grid">${l.map((f, i) => tile(f, i, 'todas')).join('')}</div></section>`).join('') || (fotos.length ? '<p class="hint">Nenhuma foto com este filtro.</p>' : vazio())}
      <p class="hint ft-espaco" id="ft-espaco"></p>`;
  }

  function paint() {
    if (disposed) return;
    main.querySelectorAll('[data-tab]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === st.tab)));
    $('#ft-body').innerHTML = st.tab === 'calendario' ? calendario() : st.tab === 'albuns' ? albuns() : todas();
    if (st.tab === 'albuns' && eNuvens()) voa();
    if (st.tab === 'todas' && navigator.storage?.estimate) navigator.storage.estimate().then((e) => { const el = $('#ft-espaco'); if (el && e.quota) el.textContent = `Espaço usado pela app neste aparelho: ${(e.usage / 1e9).toFixed(2).replace('.', ',')} GB de ${(e.quota / 1e9).toFixed(0)} GB disponíveis.`; });
  }

  function listaDe(kind) {
    if (kind === 'neste') { const md = keyOf(now).slice(5); return fotos.filter((f) => f.date.slice(5) === md && f.date.slice(0, 4) < String(now.getFullYear())); }
    if (kind === 'dia') return fotos.filter((f) => f.date === st.dia);
    return fotos.filter((f) => (!st.cat || f.cat === st.cat) && (!st.fav || f.fav));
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

  // ---- Ver uma foto ----
  function ver(id, kind) {
    let list = listaDe(kind); let i = list.findIndex((f) => f.id === id); if (i < 0) { list = fotos; i = list.findIndex((f) => f.id === id); }
    const d = document.createElement('dialog'); d.className = 'ft-viewer'; d.setAttribute('aria-label', 'Foto');
    let big = null;
    const show = () => {
      const f = list[i]; if (!f) { d.close(); return; }
      if (big) URL.revokeObjectURL(big); big = URL.createObjectURL(f.img || f.thumb);
      d.innerHTML = `<div class="ft-v-img"><img src="${big}" alt="${esc(f.title || '')}"></div>
        ${i > 0 ? '<button class="ft-v-nav prev" data-v="prev" aria-label="Anterior">‹</button>' : ''}${i < list.length - 1 ? '<button class="ft-v-nav next" data-v="next" aria-label="Seguinte">›</button>' : ''}
        <button class="ft-v-x" data-v="close" aria-label="Fechar">✕</button>
        <form class="ft-v-info" autocomplete="off">
          <input name="title" maxlength="120" value="${esc(f.title)}" placeholder="Sem título" aria-label="Título">
          <div class="ft-v-row"><input type="date" name="date" value="${f.date}" aria-label="Data"><select name="cat" aria-label="Categoria">${cats.map((c) => `<option value="${c.id}"${c.id === f.cat ? ' selected' : ''}>${esc(c.name)}</option>`).join('')}</select><input name="place" maxlength="80" value="${esc(f.place)}" placeholder="Onde" aria-label="Onde"></div>
          <div class="ft-v-row"><button type="button" class="btn ghost small" data-v="fav" aria-pressed="${!!f.fav}">${f.fav ? '★ Favorita' : '☆ Favorita'}</button><a class="btn ghost small" href="${big}" download="foto-${f.date}.jpg">Descarregar</a><button type="button" class="btn ghost small danger" data-v="del">Apagar</button><span class="ft-v-n">${i + 1} de ${list.length}</span></div>
        </form>`;
      if (!d.contains(document.activeElement) || document.activeElement === document.body) d.querySelector('.ft-v-x')?.focus({ preventScroll: true });
    };
    const save = async () => { const f = list[i]; const fm = d.querySelector('form'); if (!fm) return; const nx = { ...f, title: fm.title.value.trim(), date: fm.date.value || f.date, cat: fm.cat.value, place: fm.place.value.trim() }; if (nx.title !== f.title || nx.date !== f.date || nx.cat !== f.cat || nx.place !== f.place) { Object.assign(f, nx); await db.set('fotos', f.id, f); } };
    const go = async (k) => { await save(); i = Math.max(0, Math.min(list.length - 1, i + k)); show(); };
    d.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-v]');
      if (swiped) { swiped = false; return; }
      if (!b) { if (e.target === d || e.target.classList.contains('ft-v-img')) { await save(); d.close(); } return; }
      const v = b.dataset.v;
      if (v === 'close') { await save(); d.close(); }
      if (v === 'prev') go(-1); if (v === 'next') go(1);
      if (v === 'fav') { const f = list[i]; f.fav = !f.fav; await db.set('fotos', f.id, f); vibra('leve'); await save(); show(); }
      if (v === 'del' && confirm('Apagar esta foto da app? A original na tua galeria não é apagada.')) { await db.del('fotos', list[i].id); list.splice(i, 1); if (!list.length) d.close(); else { i = Math.min(i, list.length - 1); show(); } }
    });
    d.addEventListener('change', save);
    d.addEventListener('keydown', (e) => { if (e.target.matches('input, select')) return; if (e.key === 'ArrowLeft') go(-1); if (e.key === 'ArrowRight') go(1); });
    let x0 = null, swiped = false; d.addEventListener('pointerdown', (e) => { if (e.target.closest('.ft-v-img')) x0 = e.clientX; });
    d.addEventListener('pointerup', (e) => { if (x0 != null && Math.abs(e.clientX - x0) > 50) { swiped = true; go(e.clientX < x0 ? 1 : -1); } x0 = null; });
    d.addEventListener('close', () => { if (big) URL.revokeObjectURL(big); setTimeout(() => d.remove(), 200); load(); });
    document.body.appendChild(d); show(); d.showModal();
  }

  function editarCat(c) {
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
        const n = fotos.filter((f) => f.cat === c.id).length; const resto = cats.filter((x) => x.id !== c.id);
        if (!confirm(n ? `As ${n} fotos desta categoria passam para «${resto[resto.length - 1].name}». Apagar a categoria?` : 'Apagar esta categoria?')) return;
        for (const f of fotos.filter((x) => x.cat === c.id)) { f.cat = resto[resto.length - 1].id; await db.set('fotos', f.id, f); }
        cats = resto; await db.set('settings', 'foto-cats', cats); st.cat = ''; d.close(); load();
      }
    });
    d.querySelector('form').addEventListener('submit', async (e) => {
      e.preventDefault(); const f = e.target;
      if (c) Object.assign(c, { name: f.name.value.trim(), color: f.color.value }); else cats = [...cats, { id: uid().slice(0, 8), name: f.name.value.trim(), color: f.color.value }];
      await db.set('settings', 'foto-cats', cats); d.close(); paint();
    });
  }

  const onClick = (e) => {
    const b = e.target.closest('button'); if (!b || !main.contains(b)) return;
    if (b.dataset.tab) { st.tab = b.dataset.tab; sessionStorage.setItem('fp-foto-tab', st.tab); paint(); return; }
    if (b.dataset.mes) { const k = Number(b.dataset.mes); st.ym = k ? (() => { const d = new Date(st.ym[0], st.ym[1] + k, 1); return [d.getFullYear(), d.getMonth()]; })() : [now.getFullYear(), now.getMonth()]; st.dia = null; paint(); return; }
    if (b.dataset.dia) { st.dia = st.dia === b.dataset.dia ? null : b.dataset.dia; paint(); if (st.dia) $('.ft-diasel')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); return; }
    if (b.dataset.ver) { ver(b.dataset.ver, b.dataset.list); return; }
    if (b.dataset.cat) { st.tab = 'todas'; st.cat = b.dataset.cat; st.fav = false; paint(); return; }
    if (b.dataset.fcat !== undefined) { st.cat = b.dataset.fcat; st.fav = false; paint(); return; }
    if (b.dataset.ffav) { st.fav = !st.fav; st.cat = ''; paint(); return; }
    if (b.dataset.novacat) { editarCat(null); return; }
    if (b.dataset.editcat) { editarCat(cats.find((c) => c.id === b.dataset.editcat)); }
  };
  const onChange = (e) => { if (e.target.id === 'ft-add') { juntar(e.target.files); e.target.value = ''; } };
  // Arrastar fotos do computador para a página.
  const onDrop = (e) => { if (!e.dataTransfer?.files?.length) return; e.preventDefault(); main.classList.remove('ft-drop'); juntar(e.dataTransfer.files); };
  const onOver = (e) => { if ([...(e.dataTransfer?.types || [])].includes('Files')) { e.preventDefault(); main.classList.add('ft-drop'); } };
  const onLeave = (e) => { if (e.target === main) main.classList.remove('ft-drop'); };
  main.addEventListener('click', onClick); main.addEventListener('change', onChange);
  main.addEventListener('drop', onDrop); main.addEventListener('dragover', onOver); main.addEventListener('dragleave', onLeave);
  load();
  return () => {
    disposed = true;
    main.removeEventListener('click', onClick); main.removeEventListener('change', onChange);
    main.removeEventListener('drop', onDrop); main.removeEventListener('dragover', onOver); main.removeEventListener('dragleave', onLeave);
    main.classList.remove('ft-drop');
    for (const u of urls.values()) URL.revokeObjectURL(u);
  };
}
