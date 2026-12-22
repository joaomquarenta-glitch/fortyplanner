// Cópias de segurança automáticas.
// 1) Todos os dias, uma cópia guardada no próprio aparelho (pasta privada do navegador, OPFS):
//    ficam as últimas 7 diárias e 4 semanais (segundas-feiras). Protege contra apagar sem querer.
// 2) No PC (Chrome/Edge), pode copiar também para uma pasta à escolha (ex.: OneDrive), uma vez por semana.
// 3) Repor: de uma cópia guardada ou de um ficheiro. Junta ao que existe (não apaga nada).
import { db, STORES, backup, plain } from './db.js';
import { protegido, selado, sela, escolhe } from './cofre.js';

const pad = (n) => String(n).padStart(2, '0');
const keyOf = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const LS = 'fp-copia-ultima';
const LS_PASTA = 'fp-copia-pasta';

// ---------- pasta privada (OPFS) ----------
const opfsOk = () => !!(navigator.storage && navigator.storage.getDirectory);
async function dir() { const root = await navigator.storage.getDirectory(); return root.getDirectoryHandle('copias', { create: true }); }

export async function listarCopias() {
  if (!opfsOk()) return [];
  const d = await dir(); const out = [];
  for await (const [name, h] of d.entries()) {
    if (h.kind !== 'file' || !/^\d{4}-\d\d-\d\d\.json$/.test(name)) continue;
    const f = await h.getFile();
    out.push({ name, date: name.slice(0, 10), size: f.size, at: f.lastModified });
  }
  return out.sort((a, b) => b.name.localeCompare(a.name));
}

async function escrever(handleDir, name, text) {
  const fh = await handleDir.getFileHandle(name, { create: true });
  const w = await fh.createWritable(); await w.write(text); await w.close();
}

function aManter(list) {
  // 7 mais recentes + 4 segundas-feiras mais recentes
  const keep = new Set(list.slice(0, 7).map((c) => c.name));
  list.filter((c) => new Date(c.date + 'T12:00').getDay() === 1).slice(0, 4).forEach((c) => keep.add(c.name));
  return keep;
}

export async function copiaAutomatica(force = false) {
  const hoje = keyOf(new Date());
  if (!force && localStorage.getItem(LS) === hoje) return null;
  let feito = null;
  const texto = JSON.stringify(await backup());
  if (opfsOk()) {
    try {
      const d = await dir();
      await escrever(d, hoje + '.json', texto);
      const list = await listarCopias(); const keep = aManter(list);
      for (const c of list) if (!keep.has(c.name)) await d.removeEntry(c.name).catch(() => {});
      feito = 'local';
    } catch (e) { /* sem espaço ou sem suporte */ }
  }
  await copiaPasta(texto).catch(() => {});
  if (feito) localStorage.setItem(LS, hoje);
  return feito;
}

// Cópias diárias feitas antes de haver cofre: cifra nelas o Diário, a Saúde e «O meu espaço».
export async function selaCopias() {
  if (!opfsOk()) return 0;
  const cs = await db.cofres(); if (!cs.length) return 0;
  const c = escolhe(cs); const d = await dir(); let n = 0;
  for (const f of await listarCopias()) {
    const data = await lerCopia(f.name).catch(() => null); if (!data || !data.stores) continue;
    let mudou = false;
    for (const store of ['diario', 'saude', 'settings']) for (const r of data.stores[store] || []) {
      if (!protegido(store, r[0]) || selado(r[1]) || r[1] == null) continue;
      r[1] = await plain(await sela(store, r[0], await revive(r[1]), c)); mudou = true;
    }
    if (!mudou) continue;
    const def = data.stores.settings = data.stores.settings || [];
    for (const x of cs) if (!def.some(([k]) => k === 'cofre:' + x.id)) def.push(['cofre:' + x.id, x]);
    await escrever(d, f.name, JSON.stringify(data)); n++;
  }
  return n;
}

export async function lerCopia(name) {
  const d = await dir(); const f = await (await d.getFileHandle(name)).getFile();
  return JSON.parse(await f.text());
}

// ---------- pasta do PC (File System Access) ----------
const pastaOk = () => 'showDirectoryPicker' in window;
const kv = () => new Promise((res, rej) => { const r = indexedDB.open('fortyplanner-copias', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
async function kvGet(k) { const d = await kv(); return new Promise((res) => { const g = d.transaction('kv').objectStore('kv').get(k); g.onsuccess = () => res(g.result); g.onerror = () => res(null); }); }
async function kvSet(k, v) { const d = await kv(); return new Promise((res) => { const t = d.transaction('kv', 'readwrite'); if (v == null) t.objectStore('kv').delete(k); else t.objectStore('kv').put(v, k); t.oncomplete = () => res(); t.onerror = () => res(); }); }

async function pastaEstado() {
  if (!pastaOk()) return { ok: false };
  const h = await kvGet('pasta');
  if (!h) return { ok: true, h: null };
  let perm = 'prompt';
  try { perm = await h.queryPermission({ mode: 'readwrite' }); } catch (e) { /* pasta apagada */ }
  return { ok: true, h, perm, nome: h.name, ultima: localStorage.getItem(LS_PASTA) };
}

async function copiaPasta(texto, force = false) {
  const st = await pastaEstado();
  if (!st.h || st.perm !== 'granted') return false;
  const ult = st.ultima ? new Date(st.ultima + 'T12:00') : null;
  if (!force && ult && (Date.now() - ult) < 6.5 * 864e5) return false; // uma vez por semana
  const hoje = keyOf(new Date());
  await escrever(st.h, 'FortyPlanner-' + hoje + '.json', texto || JSON.stringify(await backup()));
  localStorage.setItem(LS_PASTA, hoje);
  return true;
}

// ---------- repor ----------
const dataToBlob = async (u, type) => { const r = await fetch(u); const b = await r.blob(); return type ? new Blob([b], { type }) : b; };
async function revive(v) {
  if (v && typeof v === 'object' && !Array.isArray(v) && typeof v.blob === 'string' && v.blob.startsWith('data:') && Object.keys(v).length <= 2) return dataToBlob(v.blob, v.type);
  if (Array.isArray(v)) return Promise.all(v.map(revive));
  if (v && typeof v === 'object') { const o = {}; for (const [k, x] of Object.entries(v)) o[k] = await revive(x); return o; }
  return v;
}
export async function repor(data) {
  if (!data || data.app !== 'FortyPlanner' || !data.stores) throw new Error('Este ficheiro não é uma cópia do FortyPlanner.');
  let n = 0;
  for (const store of STORES) {
    const rows = data.stores[store];
    if (!Array.isArray(rows)) continue;
    for (const [k, v] of rows) {
      // O código e os cofres deste aparelho mandam: os da cópia só entram se aqui não houver.
      if (store === 'settings' && (k === 'diarioPin' || String(k).startsWith('cofre:')) && (await db.cru(store, k)) !== undefined) continue;
      await db.set(store, k, await revive(v)); n++;
    }
  }
  window.dispatchEvent(new CustomEvent('fp-sync', { detail: { stores: STORES } }));
  return n;
}

const quando = (k) => { const d = new Date(k + 'T12:00'); const h = keyOf(new Date()); const o = new Date(); o.setDate(o.getDate() - 1); return k === h ? 'Hoje' : k === keyOf(o) ? 'Ontem' : d.getDate() + ' de ' + MESES[d.getMonth()]; };
const tam = (b) => (b > 1048576 ? (b / 1048576).toFixed(1).replace('.', ',') + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB');

export async function openCopias(download) {
  const dlg = document.createElement('dialog');
  dlg.className = 'card ig-dialog cp-dialog';
  dlg.setAttribute('aria-labelledby', 'cp-title');
  document.body.appendChild(dlg);
  let msg = '';
  const paint = async () => {
    const list = await listarCopias().catch(() => []);
    const ps = await pastaEstado();
    dlg.innerHTML = `
      <h2 id="cp-title">Cópias de segurança</h2>
      <p class="side-small">${opfsOk() ? 'Todos os dias a app guarda sozinha uma cópia neste aparelho. Ficam as últimas 7 e uma por semana do último mês. O Diário e a Saúde vão cifrados e abrem com o teu código.' : 'Este navegador não deixa guardar cópias automáticas. Descarrega uma de vez em quando.'}</p>
      ${list.length ? `<ul class="cp-list">${list.map((c) => `<li><span><b>${quando(c.date)}</b><small>${tam(c.size)}</small></span><button class="btn ghost small" data-repor="${esc(c.name)}">Repor</button></li>`).join('')}</ul>` : opfsOk() ? '<p class="hint">A primeira cópia automática é feita hoje.</p>' : ''}
      ${ps.ok ? `<section class="cp-pasta"><h3>Também numa pasta do PC</h3>
        ${ps.h ? `<p class="side-small">Pasta: <b>${esc(ps.nome)}</b> · ${ps.perm === 'granted' ? 'cópia semanal ativa' + (ps.ultima ? ', a última foi ' + quando(ps.ultima).toLowerCase() : '') : 'o navegador pede licença outra vez'}.</p>
          <div class="cp-row">${ps.perm !== 'granted' ? '<button class="btn small" data-a="perm">Dar licença</button>' : '<button class="btn ghost small" data-a="pasta-agora">Copiar agora</button>'}<button class="link-btn" data-a="pasta-tirar">Deixar de usar</button></div>`
        : `<p class="side-small">Escolhe uma pasta (por exemplo, a do OneDrive) e a app deixa lá uma cópia todas as semanas.</p><div class="cp-row"><button class="btn ghost small" data-a="pasta">Escolher pasta</button></div>`}</section>` : ''}
      ${msg ? `<p class="sync-msg ${msg.startsWith('✓') ? 'ok' : 'warn'}" role="alert">${esc(msg)}</p>` : ''}
      <div class="ig-dlg-actions"><label class="btn ghost small cp-file">Repor de um ficheiro<input type="file" accept="application/json,.json" hidden></label><span class="spacer"></span><button class="btn ghost" data-a="fechar">Fechar</button><button class="btn" data-a="baixar">Descarregar cópia</button></div>`;
  };
  dlg.addEventListener('click', async (e) => {
    const b = e.target.closest('button'); if (!b) return;
    const a = b.dataset.a;
    try {
      if (a === 'fechar') { dlg.close(); return; }
      if (a === 'baixar') { await download(); msg = '✓ Cópia descarregada.'; }
      if (b.dataset.repor) {
        if (!confirm('Repor a cópia de ' + quando(b.dataset.repor.slice(0, 10)).toLowerCase() + '? O que essa cópia tem volta a aparecer; o que criaste depois fica como está.')) return;
        const n = await repor(await lerCopia(b.dataset.repor)); msg = '✓ Reposto: ' + n + ' registos.';
      }
      if (a === 'pasta') { const h = await window.showDirectoryPicker({ id: 'fortyplanner-copias', mode: 'readwrite', startIn: 'documents' }); await kvSet('pasta', h); await copiaPasta(null, true); msg = '✓ Pasta escolhida. Já lá ficou a primeira cópia.'; }
      if (a === 'perm') { const st = await pastaEstado(); if ((await st.h.requestPermission({ mode: 'readwrite' })) === 'granted') { await copiaPasta(null, true); msg = '✓ Licença dada. Cópia feita.'; } }
      if (a === 'pasta-agora') { await copiaPasta(null, true); msg = '✓ Cópia feita na pasta.'; }
      if (a === 'pasta-tirar') { await kvSet('pasta', null); localStorage.removeItem(LS_PASTA); msg = '✓ A pasta deixou de ser usada.'; }
    } catch (err) { if (err && err.name === 'AbortError') return; msg = err.message || 'Não foi possível.'; }
    await paint();
  });
  dlg.addEventListener('change', async (e) => {
    const f = e.target.files && e.target.files[0]; if (!f) return;
    try {
      const data = JSON.parse(await f.text());
      if (!confirm('Repor a cópia «' + f.name + '»? Junta ao que tens e não apaga nada.')) return;
      msg = '✓ Reposto: ' + (await repor(data)) + ' registos.';
    } catch (err) { msg = err instanceof SyntaxError ? 'Este ficheiro não é uma cópia do FortyPlanner.' : err.message; }
    await paint();
  });
  dlg.addEventListener('close', () => dlg.remove());
  await paint();
  dlg.showModal();
}

export function initCopias() {
  const idle = window.requestIdleCallback || ((fn) => setTimeout(fn, 1500));
  setTimeout(() => idle(() => copiaAutomatica().catch(() => {})), 12000);
  document.addEventListener('visibilitychange', () => { if (document.hidden) copiaAutomatica().catch(() => {}); });
}
