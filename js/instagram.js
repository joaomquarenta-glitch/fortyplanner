import { db } from './db.js';

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const DIAS = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
const TIPOS = ['Foto', 'Carrossel', 'Reel', 'Story'];
const ESTADOS = ['Ideia', 'Rascunho', 'Agendado', 'Publicado'];
const EST_CLASS = { Ideia: 'st-ideia', Rascunho: 'st-rascunho', Agendado: 'st-agendado', Publicado: 'st-publicado' };
const MAX_LEGENDA = 2200;
const MAX_HASHTAGS = 30;

const pad = (n) => String(n).padStart(2, '0');
const keyOf = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const fromKey = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const shortDate = (k) => { const d = fromKey(k); return DIAS[d.getDay()].replace('-feira', '') + ', ' + d.getDate() + ' ' + MESES[d.getMonth()].slice(0, 3); };
const longDay = (k) => { const d = fromKey(k); const w = DIAS[d.getDay()]; return w[0].toUpperCase() + w.slice(1) + ', ' + d.getDate() + ' de ' + MESES[d.getMonth()]; };
const countTags = (t) => (t.match(/(^|\s)#[\p{L}\p{N}_]+/gu) || []).length;
const sortPosts = (a, b) => (a.date + a.time).localeCompare(b.date + b.time);

function resizeImage(file, max = 640) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const s = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(img.src);
      resolve(c.toDataURL('image/jpeg', 0.82));
    };
    img.onerror = reject;
    img.src = URL.createObjectURL(file);
  });
}

const thumb = (p, cls = '') => p.image
  ? `<span class="ig-thumb ${cls}" style="background-image:url('${p.image}')"></span>`
  : `<span class="ig-thumb ig-thumb-empty ${cls}" aria-hidden="true">${p.kind === 'Reel' ? '▶' : p.kind === 'Carrossel' ? '❐' : p.kind === 'Story' ? '◯' : '▢'}</span>`;

export function renderInstagram(main) {
  let disposed = false;
  let posts = [];
  const today = keyOf(new Date());
  const st = { view: 'mes', month: today.slice(0, 7), day: today };

  main.innerHTML = `
    <div class="ig">
      <div class="page-head">
        <div><h1 class="title">Instagram</h1><div class="subtitle">Agenda as publicações por dia ou por mês, com a legenda pronta.</div></div>
        <div class="ig-head-actions">
          <div class="seg" role="tablist" aria-label="Vista">
            <button role="tab" data-view="dia">Dia</button><button role="tab" data-view="mes">Mês</button>
          </div>
          <button class="btn" id="ig-new">Nova publicação</button>
        </div>
      </div>
      <div class="ig-grid">
        <section class="card ig-main" id="ig-main"></section>
        <section class="card ig-side" aria-labelledby="ig-up-title">
          <h2 id="ig-up-title" class="card-title">Próximas publicações</h2>
          <div id="ig-upcoming" class="ig-upcoming"></div>
        </section>
      </div>
    </div>
    <dialog class="ig-dialog card" id="ig-dialog" aria-labelledby="ig-dlg-title">
      <form method="dialog" id="ig-form">
        <h2 id="ig-dlg-title">Nova publicação</h2>
        <div class="ig-form-grid">
          <label class="ig-photo" id="ig-photo">
            <input type="file" accept="image/*" id="ig-file" class="visually-hidden">
            <span class="ig-photo-empty">Escolher imagem<br><small>opcional</small></span>
          </label>
          <div class="ig-fields">
            <div class="row2">
              <label>Dia<input type="date" name="date" required></label>
              <label>Hora<input type="time" name="time" required></label>
            </div>
            <div class="row2">
              <label>Formato<select name="kind">${TIPOS.map((t) => `<option>${t}</option>`).join('')}</select></label>
              <label>Estado<select name="status">${ESTADOS.map((t) => `<option>${t}</option>`).join('')}</select></label>
            </div>
          </div>
        </div>
        <label class="ig-cap">Legenda
          <textarea name="caption" rows="7" maxlength="${MAX_LEGENDA}" placeholder="Escreve a legenda e as hashtags…"></textarea>
        </label>
        <div class="ig-count" id="ig-count" aria-live="polite"></div>
        <div class="ig-dlg-actions">
          <button type="button" class="btn danger" id="ig-del">Apagar</button>
          <span class="spacer"></span>
          <button type="button" class="btn ghost" id="ig-cancel">Cancelar</button>
          <button type="submit" class="btn" value="save">Guardar</button>
        </div>
      </form>
    </dialog>`;

  const $ = (s) => main.querySelector(s);
  const dlg = $('#ig-dialog');
  const form = $('#ig-form');
  let editing = null;
  let imageData = null;

  async function load() {
    posts = (await db.all('instagram')).map(([, v]) => v).sort(sortPosts);
    if (!disposed) paint();
  }

  function paintPhoto() {
    const box = $('#ig-photo');
    box.style.backgroundImage = imageData ? `url('${imageData}')` : '';
    box.classList.toggle('has', !!imageData);
  }
  function paintCount() {
    const t = form.caption.value;
    const tags = countTags(t);
    $('#ig-count').innerHTML = `<span class="${t.length > MAX_LEGENDA - 100 ? 'warn' : ''}">${t.length} / ${MAX_LEGENDA} caracteres</span><span class="${tags > MAX_HASHTAGS ? 'warn' : ''}">${tags} / ${MAX_HASHTAGS} hashtags</span>`;
  }

  function openEditor(post, date) {
    editing = post || null;
    imageData = post ? post.image || null : null;
    $('#ig-dlg-title').textContent = post ? 'Editar publicação' : 'Nova publicação';
    form.date.value = post ? post.date : (date || st.day);
    form.time.value = post ? post.time : '19:30';
    form.kind.value = post ? post.kind : 'Foto';
    form.status.value = post ? post.status : 'Rascunho';
    form.caption.value = post ? post.caption : '';
    $('#ig-del').hidden = !post;
    paintPhoto(); paintCount();
    dlg.showModal();
    form.caption.focus();
  }

  function paintMonth() {
    const [y, m] = st.month.split('-').map(Number);
    const first = new Date(y, m - 1, 1);
    const lead = (first.getDay() + 6) % 7;
    const days = new Date(y, m, 0).getDate();
    const byDay = {};
    posts.forEach((p) => { if (p.date.startsWith(st.month)) (byDay[p.date] = byDay[p.date] || []).push(p); });
    let cells = '';
    for (let i = 0; i < lead; i++) cells += '<div class="ig-cell blank"></div>';
    for (let d = 1; d <= days; d++) {
      const k = st.month + '-' + pad(d);
      const list = byDay[k] || [];
      const more = list.length > 2 ? `<span class="ig-more">+${list.length - 2}</span>` : '';
      cells += `<div class="ig-cell${k === today ? ' today' : ''}${k < today ? ' past' : ''}">
        <button class="ig-daynum" data-day="${k}" aria-label="${longDay(k)}, ${list.length} publicações">${d}</button>
        ${list.slice(0, 2).map((p) => `<button class="ig-chip" data-id="${p.id}" title="${esc(p.kind + ' às ' + p.time)}">${thumb(p)}<span><b>${p.time}</b><br>${p.kind}</span></button>`).join('')}${more}
      </div>`;
    }
    const total = lead + days;
    for (let i = total; i < Math.ceil(total / 7) * 7; i++) cells += '<div class="ig-cell blank"></div>';
    $('#ig-main').innerHTML = `
      <div class="ig-bar">
        <button class="icon-btn" data-nav="-1" aria-label="Mês anterior">‹</button>
        <h2 class="card-title">${MESES[m - 1][0].toUpperCase() + MESES[m - 1].slice(1)} ${y}</h2>
        <button class="icon-btn" data-nav="1" aria-label="Mês seguinte">›</button>
        <span class="spacer"></span>
        <span class="hint">Toca num dia para ver a linha do tempo</span>
      </div>
      <div class="ig-week"><span>Seg</span><span>Ter</span><span>Qua</span><span>Qui</span><span>Sex</span><span>Sáb</span><span>Dom</span></div>
      <div class="ig-month">${cells}</div>`;
  }

  function paintDay() {
    const list = posts.filter((p) => p.date === st.day);
    let rows = '';
    for (let h = 6; h <= 23; h++) {
      const at = list.filter((p) => Number(p.time.slice(0, 2)) === h);
      rows += `<div class="ig-hour"><span class="ig-h">${pad(h)}:00</span><div class="ig-slot">${at.map((p) => `
        <button class="ig-tl-post" data-id="${p.id}">${thumb(p, 'big')}<span class="ig-tl-text"><b>${p.time} · ${p.kind}</b><span class="badge ${EST_CLASS[p.status]}">${p.status}</span><span class="ig-tl-cap">${esc(p.caption) || '<i>Sem legenda</i>'}</span></span></button>`).join('')}</div></div>`;
    }
    const early = list.filter((p) => Number(p.time.slice(0, 2)) < 6);
    $('#ig-main').innerHTML = `
      <div class="ig-bar">
        <button class="icon-btn" data-dnav="-1" aria-label="Dia anterior">‹</button>
        <h2 class="card-title">${longDay(st.day)}</h2>
        <button class="icon-btn" data-dnav="1" aria-label="Dia seguinte">›</button>
        <span class="spacer"></span>
        <button class="btn ghost small" id="ig-add-day">Adicionar neste dia</button>
      </div>
      ${early.length ? `<p class="hint">Também há ${early.length} publicação(ões) antes das 06:00.</p>` : ''}
      <div class="ig-timeline">${rows}</div>`;
    const first = $('#ig-main .ig-tl-post');
    if (first) first.scrollIntoView({ block: 'center' });
  }

  function paintUpcoming() {
    const up = posts.filter((p) => p.date >= today && p.status !== 'Publicado');
    $('#ig-upcoming').innerHTML = up.length ? up.map((p) => `
      <button class="ig-up" data-id="${p.id}">
        ${thumb(p, 'big')}
        <span class="ig-up-text">
          <span class="ig-up-top"><b>${shortDate(p.date)} · ${p.time}</b><span class="badge ${EST_CLASS[p.status]}">${p.status}</span></span>
          <span class="ig-up-kind">${p.kind}</span>
          <span class="ig-up-cap">${esc(p.caption) || '<i>Sem legenda</i>'}</span>
        </span>
      </button>`).join('') : '<p class="empty">Ainda não tens publicações agendadas. Carrega em "Nova publicação" para começar.</p>';
  }

  function paint() {
    main.querySelectorAll('[data-view]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.view === st.view)));
    if (st.view === 'mes') paintMonth(); else paintDay();
    paintUpcoming();
  }

  const onClick = (e) => {
    const t = e.target.closest('button');
    if (!t || !main.contains(t) || dlg.contains(t)) return;
    if (t.dataset.view) { st.view = t.dataset.view; if (st.view === 'mes') st.month = st.day.slice(0, 7); paint(); return; }
    if (t.dataset.nav) { const [y, m] = st.month.split('-').map(Number); const d = new Date(y, m - 1 + Number(t.dataset.nav), 1); st.month = keyOf(d).slice(0, 7); paint(); return; }
    if (t.dataset.dnav) { const d = fromKey(st.day); d.setDate(d.getDate() + Number(t.dataset.dnav)); st.day = keyOf(d); paint(); return; }
    if (t.dataset.day) { st.day = t.dataset.day; st.view = 'dia'; paint(); return; }
    if (t.dataset.id) { openEditor(posts.find((p) => p.id === t.dataset.id)); return; }
    if (t.id === 'ig-new') { openEditor(null, st.view === 'dia' ? st.day : (today.startsWith(st.month) ? today : st.month + '-01')); return; }
    if (t.id === 'ig-add-day') openEditor(null, st.day);
  };
  main.addEventListener('click', onClick);

  $('#ig-file').addEventListener('change', async (e) => {
    const f = e.target.files[0];
    if (f) { imageData = await resizeImage(f); paintPhoto(); }
    e.target.value = '';
  });
  form.caption.addEventListener('input', paintCount);
  $('#ig-cancel').addEventListener('click', () => dlg.close());
  $('#ig-del').addEventListener('click', async () => {
    if (!editing || !confirm('Apagar esta publicação?')) return;
    await db.del('instagram', editing.id);
    dlg.close(); load();
  });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!form.reportValidity()) return;
    const p = {
      id: editing ? editing.id : (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2)),
      date: form.date.value, time: form.time.value, kind: form.kind.value, status: form.status.value,
      caption: form.caption.value, image: imageData, updated: new Date().toISOString()
    };
    await db.set('instagram', p.id, p);
    st.day = p.date; st.month = p.date.slice(0, 7);
    dlg.close(); load();
  });

  load();
  return () => { disposed = true; main.removeEventListener('click', onClick); if (dlg.open) dlg.close(); };
}
