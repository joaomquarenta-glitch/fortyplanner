import { db } from './db.js';
import { montaValores } from './saude-valores.js';
import { MESES, TIPOS_DOC, PLURAL, pad, keyOf, fromKey, todayKey, esc, nice, short, daysUntil, whenLabel, ICON, svg, docRow, consultaRow, fichas } from './saude-fichas.js';
import { abreJuntar } from './saude-juntar.js';
import { montaCorpo } from './corpo.js';
import { recebePartilha } from './partilha.js';
import { showLock as lockScreen, isUnlocked, lockNow, LOCK_SVG } from './lock.js';

// O separador do corpo fica aberto quando a app volta a desenhar a secção (ex.: chegou algo do outro aparelho). Trancar esquece-o.
let noCorpo = false;

// Saúde: relatórios (exames, análises, operações…), consultas, medicação e registo das tomas.
// Tudo fica neste aparelho (IndexedDB). Os PDF e as fotos são guardados como ficheiros, sem perder qualidade.
async function loadAll(rows) {
  rows = rows || await db.all('saude');
  const out = { docs: [], consultas: [], meds: [], valores: [], tomas: {} };
  rows.forEach(([k, v]) => {
    if (k.startsWith('toma:')) out.tomas[k] = v;
    else if (v.type === 'doc') out.docs.push(v);
    else if (v.type === 'consulta') out.consultas.push(v);
    else if (v.type === 'med') out.meds.push(v);
    else if (v.type === 'valor') out.valores.push(v);
  });
  out.docs.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  out.consultas.sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  out.meds.sort((a, b) => (a.name || '').localeCompare(b.name || '', 'pt'));
  return out;
}

const medActive = (m, k = todayKey()) => m.active !== false && (!m.start || m.start <= k) && (!m.end || m.end >= k);
const tomaKey = (k, m, t) => 'toma:' + k + ':' + m.id + ':' + t;

// Avisos quando a app é aberta: consultas próximas e tomas em atraso. O texto não mostra pormenores de saúde no ecrã bloqueado.
export async function saudeAlerts() {
  const data = await loadAll(await db.resumos('saude')); // funciona com a Saúde trancada: só datas e horas
  const today = todayKey();
  const now = new Date(); const hm = pad(now.getHours()) + ':' + pad(now.getMinutes());
  const consultas = data.consultas.filter((c) => !c.done && c.notify !== 'off' && c.date >= today && daysUntil(c.date) <= (c.notify === '7' ? 7 : 1));
  const late = [];
  data.meds.filter((m) => medActive(m)).forEach((m) => (m.times || []).forEach((t) => { if (t <= hm && !data.tomas[tomaKey(today, m, t)]) late.push({ m, t }); }));
  return { consultas, late };
}

export async function notifySaude() {
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  let a;
  try { a = await saudeAlerts(); } catch (e) { return; }
  const today = todayKey();
  const reg = await navigator.serviceWorker?.getRegistration();
  const levar = (await db.chaves('saude').catch(() => [])).includes('gold:perfil');
  const show = async (key, title, body, url = './#/saude') => {
    if (await db.get('settings', key)) return;
    try {
      const opts = { body, icon: 'icons/forty-192.png', badge: 'icons/badge-96.png', tag: key, data: { url } };
      if (reg) await reg.showNotification(title, opts); else new Notification(title, opts);
      await db.set('settings', key, true);
    } catch (e) { /* sem notificações */ }
  };
  for (const c of a.consultas) await show('saude-aviso:c:' + c.id + ':' + today, 'Consulta ' + whenLabel(c.date), 'Às ' + c.time + (levar ? '. As tuas perguntas e os papéis para levar estão prontos na app.' : '. Abre a Saúde para veres os pormenores.'), levar ? './#/gold/levar' : './#/saude');
  if (a.late.length) await show('saude-aviso:m:' + today + ':' + a.late.map((x) => x.t).join(','), 'Medicação por tomar', a.late.length === 1 ? 'Tens 1 toma por marcar.' : 'Tens ' + a.late.length + ' tomas por marcar.');
}

export function renderSaude(main) {
  let disposed = false;
  const offs = [];
  const on = (el, ev, fn, opt) => { el.addEventListener(ev, fn, opt); offs.push(() => el.removeEventListener(ev, fn, opt)); };
  const teardown = () => { corpo?.fim(); corpo = null; offs.splice(0).forEach((f) => f()); };
  let freeUrls = () => {}, corpo = null;
  // «#/saude/corpo» abre logo no corpo. O que vier a seguir ao «?» preenche a ficha e sai logo do endereço.
  const pedido = location.hash.match(/^#\/?saude\/corpo(?:\?(.*))?$/); if (pedido) { noCorpo = true; history.replaceState(null, '', '#/saude'); }

  const showLock = () => lockScreen(main, on, () => disposed, 'Saúde', () => { teardown(); showApp(); });

  function showApp() {
    let data = { docs: [], consultas: [], meds: [], valores: [], tomas: {} };
    const st = { tab: noCorpo ? 'corpo' : 'resumo', filter: 'Todos', q: '', day: todayKey() };

    main.innerHTML = `
      <div class="sd">
        <div class="page-head">
          <div><div class="eyebrow">O meu historial</div><h1 class="title">Saúde</h1><div class="subtitle">Relatórios, consultas e medicação, num só sítio e só neste aparelho.</div></div>
          <div class="sd-head-actions">
            <div class="seg" role="tablist" aria-label="Secções da Saúde">
              <button role="tab" data-tab="resumo">Resumo</button><button role="tab" data-tab="corpo">Corpo</button><button role="tab" data-tab="docs">Relatórios</button><button role="tab" data-tab="valores">Análises</button><button role="tab" data-tab="consultas">Consultas</button><button role="tab" data-tab="meds">Medicação</button>
            </div>
            <button class="icon-btn" id="sd-lock" aria-label="Trancar a Saúde">${LOCK_SVG}</button>
          </div>
        </div>
        <div id="sd-body"></div>
      </div>
      <div class="toast" id="sd-toast" role="status" aria-live="polite"></div>`;

    const $ = (s) => main.querySelector(s);
    const toast = (msg) => { const t = $('#sd-toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 2800); };

    async function load() { try { data = await loadAll(); } catch (e) { if (e.trancado) return; throw e; } if (!disposed) paint(); }

    const fx = fichas({ main, on, toast, load }), { dlg, openEditor } = fx; freeUrls = fx.freeUrls;

    const juntar = (ficheiros) => abreJuntar({ main, docs: data.docs, toast, load, aMao: () => openEditor('doc'), ficheiros });
    // Largar PDF em cima da lista também serve.
    const traz = (e) => st.tab === 'docs' && !main.querySelector('dialog[open]') && [...(e.dataTransfer?.types || [])].includes('Files');
    on(main, 'dragover', (e) => { if (traz(e)) { e.preventDefault(); $('#sd-body').classList.add('sj-sobre'); } });
    on(main, 'dragleave', (e) => { if (!main.contains(e.relatedTarget)) $('#sd-body')?.classList.remove('sj-sobre'); });
    on(main, 'drop', (e) => { if (!traz(e)) return; e.preventDefault(); $('#sd-body').classList.remove('sj-sobre'); if (e.dataTransfer.files.length) juntar([...e.dataTransfer.files]); });

    // ---------- Pedaços ----------
    function todayDoses(k = todayKey()) {
      const out = [];
      data.meds.filter((m) => medActive(m, k)).forEach((m) => (m.times || []).forEach((t) => out.push({ m, t, done: !!data.tomas[tomaKey(k, m, t)] })));
      return out.sort((a, b) => a.t.localeCompare(b.t));
    }
    const doseList = (k) => {
      const list = todayDoses(k);
      const now = new Date(); const hm = pad(now.getHours()) + ':' + pad(now.getMinutes());
      return list.length ? list.map(({ m, t, done }) => `<label class="sd-dose${done ? ' done' : ''}${!done && k === todayKey() && t <= hm ? ' late' : ''}">
          <input type="checkbox" data-toma="${m.id}|${t}" ${done ? 'checked' : ''}>
          <span class="sd-dose-t">${t}</span><span class="sd-dose-n"><b>${esc(m.name)}</b>${m.dose ? `<span>${esc(m.dose)}</span>` : ''}</span>
          <span class="sd-dose-s">${done ? 'tomado' : (k === todayKey() && t <= hm ? 'por tomar' : '')}</span>
        </label>`).join('') : '<p class="empty small">Sem medicação para este dia.</p>';
    };

    function paintResumo() {
      const today = todayKey();
      const next = data.consultas.find((c) => !c.done && c.date >= today);
      const doses = todayDoses();
      const done = doses.filter((d) => d.done).length;
      const pct = doses.length ? Math.round(done / doses.length * 100) : 0;
      const ring = `<svg viewBox="0 0 44 44" class="sd-ring" aria-hidden="true"><circle cx="22" cy="22" r="18" class="bg"></circle><circle cx="22" cy="22" r="18" class="fg" stroke-dasharray="${(pct / 100 * 113.1).toFixed(1)} 113.1"></circle></svg>`;
      const byKind = TIPOS_DOC.map((k) => [k, data.docs.filter((d) => d.kind === k).length]).filter(([, n]) => n);
      return `
        <div class="sd-kpis">
          <section class="card sd-kpi sd-invert">
            <div class="sd-kpi-k">${svg(ICON.cal)}Próxima consulta</div>
            ${next ? `<div class="sd-kpi-v">${esc(next.specialty || 'Consulta')}</div><div class="sd-kpi-s">${short(next.date)} às ${next.time} · ${whenLabel(next.date)}</div>
            <button class="btn small sd-on-invert" data-cons="${next.id}">Ver consulta</button>` : `<div class="sd-kpi-v">Nenhuma marcada</div><button class="btn small sd-on-invert" data-new="consulta">Marcar consulta</button>`}
          </section>
          <section class="card sd-kpi">
            <div class="sd-kpi-k">${svg(ICON.pill)}Medicação de hoje</div>
            <div class="sd-kpi-row">${ring}<div><div class="sd-kpi-v">${done} de ${doses.length}</div><div class="sd-kpi-s">${doses.length ? (done === doses.length ? 'Tudo tomado' : (doses.length - done) + ' por tomar') : 'Sem tomas hoje'}</div></div></div>
          </section>
          <section class="card sd-kpi">
            <div class="sd-kpi-k">${svg(ICON.doc)}Relatórios guardados</div>
            <div class="sd-kpi-v">${data.docs.length}</div>
            <div class="sd-kpi-s">${byKind.length ? byKind.map(([k, n]) => n + ' ' + PLURAL[k][n === 1 ? 0 : 1]).join(' · ') : 'Ainda sem relatórios'}</div>
          </section>
        </div>
        <button class="card cp-porta" data-tab="corpo"><span><b>O meu corpo</b><span>Vê em 3D onde foste operado, o que lá ficou e o que dizem os especialistas.</span></span>${svg('M9 5l7 7-7 7')}</button>
        <div class="sd-grid">
          <section class="card sd-panel">
            <div class="sd-panel-head"><h2 class="card-title">Tomas de hoje</h2><button class="btn ghost small" data-new="med">Juntar medicamento</button></div>
            <div class="sd-doses">${doseList(today)}</div>
          </section>
          <section class="card sd-panel">
            <div class="sd-panel-head"><h2 class="card-title">Próximas consultas</h2><button class="btn ghost small" data-new="consulta">Nova consulta</button></div>
            <div class="sd-list">${data.consultas.filter((c) => !c.done && c.date >= today).slice(0, 4).map(consultaRow).join('') || '<p class="empty small">Sem consultas marcadas.</p>'}</div>
          </section>
          <section class="card sd-panel sd-wide">
            <div class="sd-panel-head"><h2 class="card-title">Últimos relatórios</h2><button class="btn ghost small" data-new="doc">Juntar relatórios</button></div>
            <div class="sd-list">${data.docs.slice(0, 5).map(docRow).join('') || '<p class="empty small">Junta aqui os relatórios de exames, análises e operações, em PDF ou fotografia.</p>'}</div>
          </section>
        </div>`;
    }

    function paintDocs() {
      const q = st.q.trim().toLowerCase();
      const list = data.docs.filter((d) => (st.filter === 'Todos' || d.kind === st.filter) && (!q || [d.title, d.kind, d.place, d.doctor, d.notes].join(' ').toLowerCase().includes(q)));
      const years = new Map(); // Map mantém a ordem (do mais recente para o mais antigo)
      list.forEach((d) => { const y = d.date ? d.date.slice(0, 4) : 'Sem data'; if (!years.has(y)) years.set(y, []); years.get(y).push(d); });
      return `
        <section class="card sd-panel">
          <div class="sd-panel-head sd-docs-head">
            <div class="sd-chips">${['Todos', ...TIPOS_DOC].map((k) => `<button class="chip${st.filter === k ? ' on' : ''}" data-filter="${k}">${k}</button>`).join('')}</div>
            <span class="spacer"></span>
            <input type="search" id="sd-q" placeholder="Procurar…" value="${esc(st.q)}" aria-label="Procurar nos relatórios">
            <button class="btn small" data-new="doc">${svg(ICON.plus)}Juntar relatórios</button>
          </div>
          ${years.size ? [...years].map(([y, ds]) => `<div class="sd-year"><h3>${y}</h3><div class="sd-list">${ds.map(docRow).join('')}</div></div>`).join('') : '<p class="empty">Nada encontrado. Junta exames, análises, relatórios de operações ou receitas, em PDF ou fotografia.</p>'}
        </section>`;
    }

    function paintConsultas() {
      const today = todayKey();
      const up = data.consultas.filter((c) => !c.done && c.date >= today);
      const past = data.consultas.filter((c) => c.done || c.date < today).reverse();
      return `
        <div class="sd-grid">
          <section class="card sd-panel">
            <div class="sd-panel-head"><h2 class="card-title">Próximas consultas</h2><button class="btn small" data-new="consulta">${svg(ICON.plus)}Nova consulta</button></div>
            <div class="sd-list">${up.map(consultaRow).join('') || '<p class="empty small">Sem consultas marcadas.</p>'}</div>
          </section>
          <section class="card sd-panel">
            <div class="sd-panel-head"><h2 class="card-title">Consultas passadas</h2></div>
            <div class="sd-list">${past.map(consultaRow).join('') || '<p class="empty small">As consultas já feitas ficam aqui, para o teu historial.</p>'}</div>
          </section>
        </div>`;
    }

    function paintMeds() {
      const k = st.day;
      const act = data.meds.filter((m) => medActive(m));
      const old = data.meds.filter((m) => !medActive(m));
      const medRow = (m) => `<button class="sd-med" data-med="${m.id}">
          <span class="sd-doc-ic">${svg(ICON.pill)}</span>
          <span class="sd-doc-text"><b>${esc(m.name)}${m.dose ? ' · ' + esc(m.dose) : ''}</b><span>${(m.times || []).join(', ') || 'sem horário'}${m.reason ? ' · ' + esc(m.reason) : ''}${m.end ? ' · até ' + nice(m.end) : ''}</span></span>
        </button>`;
      return `
        <div class="sd-grid">
          <section class="card sd-panel">
            <div class="sd-panel-head">
              <button class="icon-btn sm" data-dnav="-1" aria-label="Dia anterior">‹</button>
              <h2 class="card-title">Tomas · ${k === todayKey() ? 'hoje' : short(k)}</h2>
              <button class="icon-btn sm" data-dnav="1" aria-label="Dia seguinte">›</button>
              <span class="spacer"></span>
              ${k !== todayKey() ? '<button class="btn ghost small" data-dnav="0">Hoje</button>' : ''}
            </div>
            <div class="sd-doses">${doseList(k)}</div>
          </section>
          <section class="card sd-panel">
            <div class="sd-panel-head"><h2 class="card-title">Medicação que faço</h2><button class="btn small" data-new="med">${svg(ICON.plus)}Juntar</button></div>
            <div class="sd-list">${act.map(medRow).join('') || '<p class="empty small">Junta os medicamentos que tomas, com a dose e as horas.</p>'}</div>
            ${old.length ? `<h3 class="sd-sub">Já não tomo</h3><div class="sd-list">${old.map(medRow).join('')}</div>` : ''}
          </section>
        </div>`;
    }

    function paint() {
      main.querySelectorAll('[data-tab]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === st.tab)));
      freeUrls(); noCorpo = st.tab === 'corpo';
      const body = $('#sd-body');
      if (st.tab === 'corpo') { if (corpo) corpo.atualiza(); else { corpo = montaCorpo(body, { main, toast, abreDoc: (id) => fx.abreDoc(data.docs.find((x) => x.id === id) || { id }), pedido: pedido?.[1] || '' }); if (pedido) pedido[1] = ''; } return; }
      corpo?.fim(); corpo = null;
      if (st.tab === 'valores') { montaValores(body, data.valores, { onChange: () => { if (!disposed) load(); } }); return; }
      body.innerHTML = st.tab === 'docs' ? paintDocs() : st.tab === 'consultas' ? paintConsultas() : st.tab === 'meds' ? paintMeds() : paintResumo();
      const q = $('#sd-q');
      if (q) q.addEventListener('input', () => { st.q = q.value; const pos = q.selectionStart; paint(); const n = $('#sd-q'); n.focus(); n.setSelectionRange(pos, pos); });
    }

    on(main, 'click', async (e) => {
      const t = e.target.closest('button');
      if (!t || t.closest('dialog')) return;
      if (t.dataset.tab) { st.tab = t.dataset.tab; paint(); return; }
      if (t.id === 'sd-lock') { lockNow(); noCorpo = false; teardown(); showLock(); return; }
      if (t.dataset.new === 'doc') { juntar(); return; }
      if (t.dataset.new) { openEditor(t.dataset.new); return; }
      if (t.dataset.doc) { fx.abreDoc(data.docs.find((x) => x.id === t.dataset.doc)); return; }
      if (t.dataset.cons) { openEditor('consulta', data.consultas.find((d) => d.id === t.dataset.cons)); return; }
      if (t.dataset.med) { openEditor('med', data.meds.find((d) => d.id === t.dataset.med)); return; }
      if (t.dataset.filter) { st.filter = t.dataset.filter; paint(); return; }
      if (t.dataset.dnav !== undefined) { const n = Number(t.dataset.dnav); if (!n) st.day = todayKey(); else { const d = fromKey(st.day); d.setDate(d.getDate() + n); st.day = keyOf(d); } paint(); }
    });
    on(main, 'change', async (e) => {
      const c = e.target;
      if (!c.dataset || !c.dataset.toma) return;
      const [id, t] = c.dataset.toma.split('|');
      const m = data.meds.find((x) => x.id === id);
      const k = tomaKey(st.tab === 'meds' ? st.day : todayKey(), m, t);
      if (c.checked) { data.tomas[k] = new Date().toISOString(); await db.set('saude', k, data.tomas[k]); } else { delete data.tomas[k]; await db.del('saude', k); }
      paint();
    });

    // PDF partilhados de outra app (WhatsApp, email): abrem já lidos.
    load().then(async () => { if (disposed || main.querySelector('dialog[open]')) return; const fs = await recebePartilha(); if (fs.length && !disposed) { st.tab = 'docs'; paint(); juntar(fs); } }).catch(() => {});
  }

  if (isUnlocked()) showApp(); else showLock();
  return () => { disposed = true; teardown(); freeUrls(); const d = main.querySelector('#sd-dialog'); if (d && d.open) d.close(); main.querySelector('.sj')?.close(); };
}
