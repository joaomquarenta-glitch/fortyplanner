// Cópias de segurança automáticas.
// 1) Todos os dias, uma cópia guardada no próprio aparelho (pasta privada do navegador, OPFS):
//    ficam as últimas 7 diárias e 4 semanais (segundas-feiras). Protege contra apagar sem querer.
//    Os ficheiros (PDF, fotos, som das reuniões) ficam uma só vez em «copias/anexos», com o nome do seu
//    resumo SHA-256, e as cópias apontam para eles: 11 cópias não ocupam 11 vezes o espaço.
// 2) No PC (Chrome/Edge), pode copiar também para uma pasta à escolha (ex.: OneDrive), uma vez por semana.
// 3) Repor: de uma cópia guardada ou de um ficheiro. Junta ao que existe (não apaga nada).
// Para fora vai um ficheiro só: .json enquanto os anexos são poucos; daí para cima .fpcopia, que não passa por
// uma cadeia de texto gigante (o Chrome não as faz acima de 512 MB e a cópia falhava calada).
// Os vídeos das entrevistas não entram: são grandes demais.
import { db, STORES, plain } from './db.js';
import { protegido, selado, sela, escolhe } from './cofre.js';
import { pessoal } from './segredo.js';

const pad = (n) => String(n).padStart(2, '0');
const keyOf = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const LS = 'fp-copia-ultima';
const LS_PASTA = 'fp-copia-pasta';
const LS_ESTADO = 'fp-copia-estado'; // {em: última cópia boa, erro, tentou}
const JUNTOS = 100e6; // até aqui, os anexos vão dentro do .json
const MARCA = 'FPCOPIA1';
export const estadoCopias = () => { try { return JSON.parse(localStorage.getItem(LS_ESTADO) || '{}'); } catch (e) { return {}; } };
const anota = (o) => { try { localStorage.setItem(LS_ESTADO, JSON.stringify({ ...estadoCopias(), ...o })); } catch (e) { /* sem espaço */ } };
// Duas janelas da app não mexem nas cópias ao mesmo tempo.
const sozinha = (fn) => (navigator.locks ? navigator.locks.request('fp-copias', fn) : fn());

// ---------- juntar tudo, com os ficheiros à parte ----------
const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
const sha = async (b) => hex(await crypto.subtle.digest('SHA-256', b));
// Um ficheiro enorme não se lê inteiro para a memória: chegam o tamanho, o princípio e o fim.
const nomeDe = async (b) => (b.size <= 64e6 ? sha(await b.arrayBuffer()) : sha(await new Blob([String(b.size), b.slice(0, 4e6), b.slice(-4e6)]).arrayBuffer()));
async function separa(v, anexos) {
  if (v instanceof Blob) { const h = await nomeDe(v); anexos.set(h, v); return { anexo: h, type: v.type }; }
  if (Array.isArray(v)) { const o = []; for (const x of v) o.push(await separa(x, anexos)); return o; }
  if (v && typeof v === 'object' && !(v instanceof Date)) { const o = {}; for (const [k, x] of Object.entries(v)) o[k] = await separa(x, anexos); return o; }
  return v;
}
// O que está no cofre vai tal como está, cifrado. As chaves de sessão («ligacao:») não vão em ficheiros.
async function junta() {
  const data = { app: 'FortyPlanner', version: 4, created: new Date().toISOString(), stores: {} }; const anexos = new Map();
  for (const store of [...STORES, 'audio']) data.stores[store] = await separa((await db.paraCopia(store)).filter(([k]) => !String(k).startsWith('ligacao:')), anexos);
  return { data, anexos };
}
const eAnexo = (v) => v && typeof v === 'object' && typeof v.anexo === 'string' && /^[0-9a-f]{64}$/.test(v.anexo) && Object.keys(v).length === 2 && typeof v.type === 'string';
async function comDentro(v, anexos) {
  if (eAnexo(v)) return plain(anexos.get(v.anexo).slice(0, anexos.get(v.anexo).size, v.type));
  if (Array.isArray(v)) { const o = []; for (const x of v) o.push(await comDentro(x, anexos)); return o; }
  if (v && typeof v === 'object') { const o = {}; for (const [k, x] of Object.entries(v)) o[k] = await comDentro(x, anexos); return o; }
  return v;
}

/** A cópia num ficheiro só, para descarregar ou para a pasta do PC. */
export async function ficheiroCopia(limite = JUNTOS) {
  const { data, anexos } = await junta(); const lista = [...anexos];
  if (lista.reduce((n, [, b]) => n + b.size, 0) <= limite) return { ext: 'json', blob: new Blob([JSON.stringify({ ...(await comDentro(data, anexos)), version: 3 })], { type: 'application/json' }) };
  data.anexos = lista.map(([h, b]) => [h, b.size]);
  const json = new Blob([JSON.stringify(data)]);
  return { ext: 'fpcopia', blob: new Blob([MARCA + '\n' + json.size + '\n', json, ...lista.map(([, b]) => b)], { type: 'application/octet-stream' }) };
}
/** Lê um ficheiro de cópia, de qualquer das duas formas: {data, anexo(h) → Blob}. */
export async function abreFicheiro(f) {
  const cab = await f.slice(0, 40).text();
  if (!cab.startsWith(MARCA + '\n')) return { data: JSON.parse(await f.text()) };
  const n = cab.split('\n')[1]; let em = MARCA.length + n.length + 2 + Number(n);
  let data = null; try { data = JSON.parse(await f.slice(em - Number(n), em).text()); } catch (e) { throw new Error('O ficheiro está incompleto. Descarrega a cópia outra vez.'); }
  const onde = new Map(); for (const [h, t] of data.anexos || []) { onde.set(h, [em, em + t]); em += t; }
  if (em !== f.size) throw new Error('O ficheiro está incompleto. Descarrega a cópia outra vez.');
  return { data, anexo: async (h) => (onde.has(h) ? f.slice(...onde.get(h)) : null) };
}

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

const pastaAnexos = async () => (await dir()).getDirectoryHandle('anexos', { create: true });
const doAparelho = async (h) => { try { return await (await (await pastaAnexos()).getFileHandle(h)).getFile(); } catch (e) { return null; } };
// Tira os anexos de que já nenhuma cópia precisa. À menor dúvida não tira nada.
async function limpaAnexos() {
  const d = await dir(), usados = new Set();
  for (const c of await listarCopias()) {
    const f = await (await d.getFileHandle(c.name)).getFile();
    if (!/"version":4/.test(await f.slice(0, 200).text())) continue; // as antigas trazem tudo dentro
    for (const m of (await f.text()).matchAll(/"anexo":"([0-9a-f]{64})"/g)) usados.add(m[1]);
  }
  const p = await pastaAnexos(); const fora = [];
  for await (const n of p.keys()) if (!usados.has(n)) fora.push(n);
  for (const n of fora) await p.removeEntry(n).catch(() => {});
}
async function guardaNoAparelho(nome) {
  const { data, anexos } = await junta(); const p = await pastaAnexos();
  for (const [h, b] of anexos) { const ja = await doAparelho(h); if (!ja || ja.size !== b.size) await escrever(p, h, b); }
  await escrever(await dir(), nome, JSON.stringify(data)); // só no fim: uma cópia nunca aponta para o que não chegou a ficar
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

export const copiaAutomatica = (force = false) => sozinha(() => copia(force));
async function copia(force) {
  const hoje = keyOf(new Date());
  if (!force && (localStorage.getItem(LS) === hoje || Date.now() - (estadoCopias().tentou || 0) < 36e5)) return null;
  let feito = null;
  if (opfsOk()) {
    anota({ tentou: Date.now() });
    const d = await dir();
    try {
      try { await guardaNoAparelho(hoje + '.json'); } catch (e) {
        if (e?.name !== 'QuotaExceededError') throw e;
        // Sem espaço: ficam as 2 cópias mais recentes e tenta-se uma vez mais.
        for (const c of (await listarCopias()).filter((x) => x.name !== hoje + '.json').slice(2)) await d.removeEntry(c.name).catch(() => {});
        await limpaAnexos(); await guardaNoAparelho(hoje + '.json');
      }
      const list = await listarCopias(); const keep = aManter(list);
      for (const c of list) if (!keep.has(c.name)) await d.removeEntry(c.name).catch(() => {});
      await limpaAnexos().catch(() => {});
      feito = 'local'; localStorage.setItem(LS, hoje); anota({ em: Date.now(), erro: '', tentou: 0 });
    } catch (e) { anota({ erro: e?.name === 'QuotaExceededError' ? 'sem espaço' : String(e?.message || e).slice(0, 160) }); }
  }
  await copiaPasta().catch(() => {});
  return feito;
}

// Cópias diárias feitas antes de haver cofre: cifra nelas o Diário, a Saúde e «O meu espaço».
export const selaCopias = () => sozinha(selaTodas);
async function selaTodas() {
  if (!opfsOk()) return 0;
  const cs = await db.cofres(); if (!cs.length) return 0;
  const c = escolhe(cs); const d = await dir(); let n = 0;
  for (const f of await listarCopias()) {
    const data = await lerCopia(f.name).catch(() => null); if (!data || !data.stores) continue;
    let mudou = false;
    for (const store of ['diario', 'saude', 'settings']) for (const r of data.stores[store] || []) {
      if (!protegido(store, r[0]) || selado(r[1]) || r[1] == null) continue;
      r[1] = await plain(await sela(store, r[0], await revive(r[1], doAparelho), c)); mudou = true;
    }
    if (!mudou) continue;
    const def = data.stores.settings = data.stores.settings || [];
    for (const x of cs) if (!def.some(([k]) => k === 'cofre:' + x.id)) def.push(['cofre:' + x.id, x]);
    await escrever(d, f.name, JSON.stringify(data)); n++;
  }
  if (n) await limpaAnexos().catch(() => {}); // os que estavam por cifrar deixam de fazer falta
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

async function copiaPasta(force = false) {
  const st = await pastaEstado();
  if (!st.h || st.perm !== 'granted') return false;
  const ult = st.ultima ? new Date(st.ultima + 'T12:00') : null;
  if (!force && ult && (Date.now() - ult) < 6.5 * 864e5) return false; // uma vez por semana
  const hoje = keyOf(new Date());
  const f = await ficheiroCopia(); await escrever(st.h, 'FortyPlanner-' + hoje + '.' + f.ext, f.blob);
  localStorage.setItem(LS_PASTA, hoje);
  return true;
}

// ---------- repor ----------
const dataToBlob = async (u, type) => { const r = await fetch(u); const b = await r.blob(); return type ? new Blob([b], { type }) : b; };
async function revive(v, anexo) {
  if (eAnexo(v)) { const b = await anexo(v.anexo); if (!b) throw new Error('falta um ficheiro'); return b.slice(0, b.size, v.type); }
  if (v && typeof v === 'object' && !Array.isArray(v) && typeof v.blob === 'string' && v.blob.startsWith('data:') && Object.keys(v).length <= 2) return dataToBlob(v.blob, v.type);
  if (Array.isArray(v)) return Promise.all(v.map((x) => revive(x, anexo)));
  if (v && typeof v === 'object') { const o = {}; for (const [k, x] of Object.entries(v)) o[k] = await revive(x, anexo); return o; }
  return v;
}
/** Junta uma cópia ao que existe. Devolve quantos registos repôs; os que não deram ficam em repor.falhas. */
export async function repor(data, anexo = doAparelho) {
  repor.falhas = 0;
  if (!data || data.app !== 'FortyPlanner' || !data.stores) throw new Error('Este ficheiro não é uma cópia do FortyPlanner.');
  let n = 0;
  for (const store of STORES) {
    const rows = data.stores[store];
    if (!Array.isArray(rows)) continue;
    for (const [k, v] of rows) {
      // O código e os cofres deste aparelho mandam: os da cópia só entram se aqui não houver.
      if (store === 'settings' && (k === 'diarioPin' || String(k).startsWith('cofre:')) && (await db.cru(store, k)) !== undefined) continue;
      if (pessoal(store, k) && (await db.cru(store, k)) !== undefined) continue; // o que se pediu à Angel: o daqui já está aberto, o da cópia pede o código
      let x; try { x = await revive(v, anexo); } catch (e) { repor.falhas++; continue; } // nunca se grava um registo sem o seu ficheiro
      await db.set(store, k, x); n++;
    }
  }
  // O som das reuniões não sincroniza: só entra onde falta.
  for (const [k, v] of Array.isArray(data.stores.audio) ? data.stores.audio : []) {
    if (await db.cru('audio', k) !== undefined) continue;
    try { await db.setQuiet('audio', k, await revive(v, anexo)); } catch (e) { repor.falhas++; }
  }
  window.dispatchEvent(new CustomEvent('fp-sync', { detail: { stores: STORES } }));
  return n;
}

const quando = (k) => { const d = new Date(k + 'T12:00'); const h = keyOf(new Date()); const o = new Date(); o.setDate(o.getDate() - 1); return k === h ? 'Hoje' : k === keyOf(o) ? 'Ontem' : d.getDate() + ' de ' + MESES[d.getMonth()]; };
const tam = (b) => (b > 1048576 ? (b / 1048576).toFixed(1).replace('.', ',') + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB');

const reposto = (n) => '✓ Reposto: ' + n + ' registos.' + (repor.falhas ? ' Ficaram de fora ' + repor.falhas + ', porque o ficheiro deles falta na cópia.' : '');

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
      <p class="side-small">${opfsOk() ? 'Todos os dias a app guarda sozinha uma cópia neste aparelho. Ficam as últimas 7 e uma por semana do último mês. O Diário e a Saúde vão cifrados e abrem com o teu código. O som das reuniões também vai; os vídeos das entrevistas não, por serem grandes demais.' : 'Este navegador não deixa guardar cópias automáticas. Descarrega uma de vez em quando.'}</p>
      ${estadoCopias().erro ? `<p class="sync-msg warn" role="alert">A última cópia automática falhou (${esc(estadoCopias().erro)}). A app volta a tentar sozinha.</p>` : ''}
      ${list.length ? `<ul class="cp-list">${list.map((c) => `<li><span><b>${quando(c.date)}</b><small>${tam(c.size)}</small></span><button class="btn ghost small" data-repor="${esc(c.name)}">Repor</button></li>`).join('')}</ul>` : opfsOk() ? '<p class="hint">A primeira cópia automática é feita hoje.</p>' : ''}
      ${ps.ok ? `<section class="cp-pasta"><h3>Também numa pasta do PC</h3>
        ${ps.h ? `<p class="side-small">Pasta: <b>${esc(ps.nome)}</b> · ${ps.perm === 'granted' ? 'cópia semanal ativa' + (ps.ultima ? ', a última foi ' + quando(ps.ultima).toLowerCase() : '') : 'o navegador pede licença outra vez'}.</p>
          <div class="cp-row">${ps.perm !== 'granted' ? '<button class="btn small" data-a="perm">Dar licença</button>' : '<button class="btn ghost small" data-a="pasta-agora">Copiar agora</button>'}<button class="link-btn" data-a="pasta-tirar">Deixar de usar</button></div>`
        : `<p class="side-small">Escolhe uma pasta (por exemplo, a do OneDrive) e a app deixa lá uma cópia todas as semanas.</p><div class="cp-row"><button class="btn ghost small" data-a="pasta">Escolher pasta</button></div>`}</section>` : ''}
      ${msg ? `<p class="sync-msg ${msg.startsWith('✓') ? 'ok' : 'warn'}" role="alert">${esc(msg)}</p>` : ''}
      <div class="ig-dlg-actions"><label class="btn ghost small cp-file">Repor de um ficheiro<input type="file" hidden></label><span class="spacer"></span><button class="btn ghost" data-a="fechar">Fechar</button><button class="btn" data-a="baixar">Descarregar cópia</button></div>`;
  };
  dlg.addEventListener('click', async (e) => {
    const b = e.target.closest('button'); if (!b) return;
    const a = b.dataset.a;
    try {
      if (a === 'fechar') { dlg.close(); return; }
      if (a === 'baixar') { await download(); msg = '✓ Cópia descarregada.'; }
      if (b.dataset.repor) {
        if (!confirm('Repor a cópia de ' + quando(b.dataset.repor.slice(0, 10)).toLowerCase() + '? O que essa cópia tem volta a aparecer; o que criaste depois fica como está.')) return;
        const n = await repor(await lerCopia(b.dataset.repor)); msg = reposto(n);
      }
      if (a === 'pasta') { const h = await window.showDirectoryPicker({ id: 'fortyplanner-copias', mode: 'readwrite', startIn: 'documents' }); await kvSet('pasta', h); await copiaPasta(true); msg = '✓ Pasta escolhida. Já lá ficou a primeira cópia.'; }
      if (a === 'perm') { const st = await pastaEstado(); if ((await st.h.requestPermission({ mode: 'readwrite' })) === 'granted') { await copiaPasta(true); msg = '✓ Licença dada. Cópia feita.'; } }
      if (a === 'pasta-agora') { await copiaPasta(true); msg = '✓ Cópia feita na pasta.'; }
      if (a === 'pasta-tirar') { await kvSet('pasta', null); localStorage.removeItem(LS_PASTA); msg = '✓ A pasta deixou de ser usada.'; }
    } catch (err) { if (err && err.name === 'AbortError') return; msg = err.message || 'Não foi possível.'; }
    await paint();
  });
  dlg.addEventListener('change', async (e) => {
    const f = e.target.files && e.target.files[0]; if (!f) return;
    try {
      const { data, anexo } = await abreFicheiro(f);
      if (!confirm('Repor a cópia «' + f.name + '»? Junta ao que tens e não apaga nada.')) return;
      msg = reposto(await repor(data, anexo));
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
