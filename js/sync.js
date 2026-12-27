// Sincronização entre aparelhos (telemóvel, PC, TV) através de uma conta no Supabase (plano grátis).
// - Tudo vai cifrado no aparelho (AES-GCM) com uma chave tirada da palavra-passe da conta:
//   o servidor guarda só texto ilegível. Sem a palavra-passe, ninguém lê os dados, nem nós.
// - Funciona sem rede: as alterações ficam numa fila e seguem quando houver ligação.
// - Em conflito ganha a alteração mais recente (por item).
import { db, STORES, onLocalChange } from './db.js';
import { protegido, selado, temFicheiros } from './cofre.js';

export const URL_BASE = 'https://wciykayydkunczegjenz.supabase.co';
const API_KEY = 'sb_publishable__giiy-Dgr_E60GbfSjf8Iw_Z-33EfTG'; // chave pública (as regras RLS protegem os dados)
const TABLE = 'planner_items';
const GALERIA = 'planner_galeria'; // js/gal-nuvem.js
const BUCKET = 'planner';
const SEP = '\u0001';

// ---------- base de dados interna da sincronização ----------
let metaPromise;
function meta() {
  if (!metaPromise) {
    metaPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open('fortyplanner-sync', 1);
      req.onupgradeneeded = () => { const d = req.result; ['kv', 'outbox', 'stamps'].forEach((n) => d.objectStoreNames.contains(n) || d.createObjectStore(n)); };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  return metaPromise;
}
const req2p = (r) => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
async function m(store, mode, fn) {
  const d = await meta();
  return new Promise((resolve, reject) => {
    const t = d.transaction(store, mode); let out;
    Promise.resolve(fn(t.objectStore(store))).then((r) => { out = r; });
    t.oncomplete = () => resolve(out); t.onerror = () => reject(t.error); t.onabort = () => reject(t.error);
  });
}
const mget = (s, k) => m(s, 'readonly', (o) => req2p(o.get(k)));
const mset = (s, k, v) => m(s, 'readwrite', (o) => req2p(o.put(v, k)));
const mdel = (s, k) => m(s, 'readwrite', (o) => req2p(o.delete(k)));
const mall = (s) => m(s, 'readonly', async (o) => { const [k, v] = await Promise.all([req2p(o.getAllKeys()), req2p(o.getAll())]); return k.map((x, i) => [x, v[i]]); });
const mclear = (s) => m(s, 'readwrite', (o) => req2p(o.clear()));

// ---------- estado ----------
const state = { session: null, key: null, busy: false, last: null, error: '', pending: 0 };
const listeners = new Set();
export const onSyncState = (fn) => { listeners.add(fn); fn(syncState()); return () => listeners.delete(fn); };
export const syncState = () => ({ signedIn: !!state.session, email: state.session?.user?.email || '', busy: state.busy, last: state.last, error: state.error, pending: state.pending });
const emit = () => listeners.forEach((fn) => fn(syncState()));

// ---------- cifra ----------
const enc = new TextEncoder();
const b64 = (buf) => { let s = ''; const a = new Uint8Array(buf); for (let i = 0; i < a.length; i += 0x8000) s += String.fromCharCode.apply(null, a.subarray(i, i + 0x8000)); return btoa(s); };
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

async function deriveKey(password, userId, extractable = false) {
  const base = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: enc.encode('fortyplanner:' + userId), iterations: 600000, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, extractable, ['encrypt', 'decrypt']);
}
async function seal(bytes, key = state.key) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, bytes);
  const out = new Uint8Array(12 + ct.byteLength); out.set(iv); out.set(new Uint8Array(ct), 12);
  return out;
}
async function open(bytes, key = state.key) {
  return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes.subarray(0, 12) }, key, bytes.subarray(12)));
}

// ---------- a conta também abre o cofre (js/lock.js) ----------
const chaveConta = async () => state.key || (await mget('kv', 'cryptoKey')) || null;
export async function contaSela(raw) { const k = await chaveConta(); return k ? b64(await seal(raw, k)) : null; }
export async function contaAbre(c) { const k = await chaveConta(); try { return k ? await open(unb64(c), k) : null; } catch (e) { return null; } }
// A palavra-passe escrita é a da conta ligada neste aparelho? Funciona sem internet. null: não há conta.
export async function contaConfirma(password) {
  const s = state.session || (await mget('kv', 'session')), k = await chaveConta();
  if (!s || !k) return null;
  try { await open(await seal(enc.encode('ok'), await deriveKey(password, s.user.id)), k); return true; } catch (e) { return false; }
}
export const temConta = async () => !!((state.session || (await mget('kv', 'session'))) && (await chaveConta()));

// ---------- chave de recuperação ----------
// A chave dos dados vem da palavra-passe. A chave de recuperação é essa mesma chave escrita em letras e números
// (53 caracteres). Se um dia mudares a palavra-passe da conta, com ela os dados voltam a abrir
// e são cifrados outra vez com a palavra-passe nova.
const B32 = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
function paraB32(bytes) { let bits = 0, val = 0, out = ''; for (const b of bytes) { val = (val << 8) | b; bits += 8; while (bits >= 5) { out += B32[(val >>> (bits - 5)) & 31]; bits -= 5; } } if (bits) out += B32[(val << (5 - bits)) & 31]; return out; }
function deB32(txt) { const t = txt.toUpperCase().replace(/[^0-9A-Z]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1').replace(/U/g, 'V'); let bits = 0, val = 0; const out = []; for (const c of t) { const i = B32.indexOf(c); if (i < 0) throw new Error('A chave tem caracteres que não existem.'); val = (val << 5) | i; bits += 5; if (bits >= 8) { out.push((val >>> (bits - 8)) & 255); bits -= 8; } } return new Uint8Array(out); }
async function controlo(raw) { return new Uint8Array(await crypto.subtle.digest('SHA-256', raw))[0]; }
export async function criarRecuperacao(password) {
  if (!state.session || !state.key) throw new Error('Primeiro entra na sincronização.');
  const k = await deriveKey(password, state.session.user.id, true);
  // confirma que é a mesma chave em uso (cifra com uma e abre com a outra)
  try { await open(await seal(enc.encode('ok'), k), state.key); } catch (e) { throw new Error('Palavra-passe errada.'); }
  const raw = new Uint8Array(await crypto.subtle.exportKey('raw', k));
  const all = new Uint8Array(33); all.set(raw); all[32] = await controlo(raw);
  await mset('kv', 'recuperacaoEm', new Date().toISOString());
  return paraB32(all).match(/.{1,4}/g).join('-');
}
export const recuperacaoFeita = () => mget('kv', 'recuperacaoEm');
async function chaveDeCodigo(codigo) {
  const b = deB32(codigo);
  if (b.length < 33) throw new Error('A chave está incompleta (são 53 caracteres).');
  const raw = b.subarray(0, 32);
  if ((await controlo(raw)) !== b[32]) throw new Error('A chave não está certa. Confirma letra a letra.');
  return crypto.subtle.importKey('raw', raw, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
}
// O som das entrevistas (js/her-som.js) não vem em `files`: a ficha só diz onde está. Se já lá não estiver, segue-se em frente.
async function somParaNova(v, velha) {
  const som = v?.conta || v?.som?.conta; if (!som) return;
  if (await galeriaConta.abre(som.c).then(() => true, () => false)) return;
  let b = null; try { b = await galeriaConta.baixa(som.p, velha); } catch (e) { if (e.name !== 'OperationError' && e.status !== 400 && e.status !== 404) throw e; }
  if (b) { await galeriaConta.poe(som.p, b); som.c = await galeriaConta.sela(1); }
}
// Depois de mudar a palavra-passe: abre tudo o que está na conta com a chave antiga e volta a cifrar com a nova.
export async function recuperar(codigo, progresso = () => {}) {
  if (!state.session || !state.key) throw new Error('Primeiro entra com a palavra-passe nova.');
  const velha = await chaveDeCodigo(codigo);
  let feitos = 0, provou = false;
  for (const tabela of [TABLE, GALERIA]) for (let desde = 0; ;) {
    const itens = tabela === TABLE;
    const rows = await api(`/rest/v1/${tabela}?select=${itens ? 'store,key,value,deleted,client_at' : 'key,value'}&deleted=eq.false&order=${itens ? 'store.asc,key.asc' : 'key.asc'}&limit=200&offset=${desde}`);
    if (!rows.length) break;
    const novas = [];
    for (const r of rows) {
      let dados;
      try { dados = JSON.parse(new TextDecoder().decode(await open(unb64(r.value.c), velha))); provou = true; } catch (e) {
        try { // já está com a chave nova (este aparelho enviou-a ao entrar), mas o som pode ter ficado com a antiga
          const v = JSON.parse(new TextDecoder().decode(await open(unb64(r.value.c)))).v; if (itens && r.store === 'herois') await somParaNova(v, velha); continue;
        } catch (e2) { if (e2.name !== 'OperationError') throw e2; if (!provou) throw new Error('Esta chave de recuperação não abre os dados desta conta.'); continue; }
      }
      for (const f of dados.files || []) {
        const res = await api('/storage/v1/object/authenticated/' + BUCKET + '/' + f.p, { raw: true });
        const claro = await open(new Uint8Array(await res.arrayBuffer()), velha);
        await api('/storage/v1/object/' + BUCKET + '/' + f.p, { method: 'POST', body: await seal(claro), headers: { 'Content-Type': 'application/octet-stream', 'x-upsert': 'true' }, raw: true });
      }
      if (itens && r.store === 'herois') await somParaNova(dados.v, velha);
      const value = { c: b64(await seal(enc.encode(JSON.stringify(dados)))) };
      novas.push(itens ? { store: r.store, key: r.key, value, enc: true, deleted: false, client_at: r.client_at } : { key: r.key, value, deleted: false });
      feitos++;
    }
    if (novas.length) await api('/rest/v1/' + tabela + '?on_conflict=user_id,' + (itens ? 'store,key' : 'key'), { method: 'POST', body: novas, headers: { Prefer: 'resolution=merge-duplicates,return=minimal' } });
    progresso(feitos);
    desde += rows.length;
    if (rows.length < 200) break;
  }
  await mdel('kv', 'lastPull'); await mdel('kv', 'galAte');
  state.error = ''; emit();
  await syncNow();
  return feitos;
}

// ---------- pedidos ----------
// Um pedido que fica pendurado (rede que cai, telemóvel que adormece a meio) não pode parar a sincronização para sempre.
const emCurso = new Set();
async function pede(url, op, path) {
  const c = new AbortController(), t = setTimeout(() => c.abort(), path.startsWith('/storage/') ? 600000 : 90000);
  const larga = () => { clearTimeout(t); emCurso.delete(c); };
  if (!path.startsWith('/auth/')) emCurso.add(c); // renovar a sessão nunca se corta de propósito: o servidor pode já ter trocado a chave
  try {
    const res = await fetch(url, { ...op, signal: c.signal });
    const corpo = await res.arrayBuffer(); // o limite conta até chegar tudo
    return new Response([204, 205, 304].includes(res.status) ? null : corpo, { status: res.status, headers: res.headers });
  } finally { larga(); }
}
async function api(path, { method = 'GET', body, headers = {}, raw = false, auth = true } = {}) {
  const h = { apikey: API_KEY, ...headers };
  if (auth) { await ensureFresh(); h.Authorization = 'Bearer ' + state.session.access_token; }
  if (body !== undefined && !(body instanceof Uint8Array) && !h['Content-Type']) h['Content-Type'] = 'application/json';
  const res = await pede(URL_BASE + path, { method, headers: h, body: body === undefined ? undefined : (body instanceof Uint8Array ? body : JSON.stringify(body)) }, path);
  if (!res.ok) {
    let msg = res.status + '';
    try { const j = await res.json(); msg = j.msg || j.error_description || j.message || j.error || msg; } catch (e) { /* sem corpo */ }
    const err = new Error(msg); err.status = res.status; throw err;
  }
  if (raw) return res;
  const txt = await res.text();
  return txt ? JSON.parse(txt) : null;
}

async function saveSession(s) {
  state.session = s ? { access_token: s.access_token, refresh_token: s.refresh_token, expires_at: s.expires_at || Math.floor(Date.now() / 1000) + (s.expires_in || 3600), user: { id: s.user.id, email: s.user.email } } : null;
  if (state.session) await mset('kv', 'session', state.session); else await mdel('kv', 'session');
}
async function ensureFresh() {
  if (!state.session) throw Object.assign(new Error('Sem sessão'), { status: 401 });
  if (state.session.expires_at - 60 > Date.now() / 1000) return;
  try {
    const s = await api('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: state.session.refresh_token }, auth: false });
    await saveSession(s);
  } catch (e) {
    if (e.status === 400 || e.status === 401) { await signOut(true); throw Object.assign(new Error('A sessão terminou. Entra outra vez.'), { status: 401 }); }
    throw e;
  }
}

const AUTH_MSG = {
  'Invalid login credentials': 'Email ou palavra-passe errados.',
  'Email not confirmed': 'Ainda não confirmaste o email. Abre a mensagem que recebeste e depois entra.',
  'User already registered': 'Já existe uma conta com este email. Usa "Entrar".',
};
const authError = (e) => new Error(AUTH_MSG[e.message] || (/password/i.test(e.message) ? 'A palavra-passe tem de ter pelo menos 8 caracteres.' : /rate|seconds/i.test(e.message) ? 'Muitas tentativas seguidas. Espera um minuto.' : e.status ? 'Não foi possível: ' + e.message : 'Sem ligação à internet.'));

export async function signUp(email, password) {
  if (password.length < 8) throw new Error('A palavra-passe tem de ter pelo menos 8 caracteres.');
  let r;
  try { r = await api('/auth/v1/signup', { method: 'POST', body: { email, password }, auth: false }); } catch (e) { throw authError(e); }
  if (r && r.access_token) { await startWith(r, password, true); return 'ok'; }
  return 'confirm';
}
export async function signIn(email, password) {
  let r;
  try { r = await api('/auth/v1/token?grant_type=password', { method: 'POST', body: { email, password }, auth: false }); } catch (e) { throw authError(e); }
  await startWith(r, password, true);
}
async function startWith(session, password, first) {
  await saveSession(session);
  state.key = await deriveKey(password, session.user.id);
  await mset('kv', 'cryptoKey', state.key); // chave não exportável: fica só neste aparelho
  if (first) { await mdel('kv', 'lastPull'); await mset('kv', 'firstMerge', true); }
  state.error = ''; emit();
  await syncNow();
}
export async function signOut(silent) {
  const s = state.session;
  if (s && !silent) { try { await fetch(URL_BASE + '/auth/v1/logout', { method: 'POST', headers: { apikey: API_KEY, Authorization: 'Bearer ' + s.access_token } }); } catch (e) { /* sem rede */ } }
  state.session = null; state.key = null;
  await Promise.all([mclear('kv'), mclear('outbox'), mclear('stamps')]);
  state.pending = 0; emit();
}

// ---------- fila de alterações locais ----------
let timer = null;
let avisos = Promise.resolve(); // uma alteração de cada vez, pela ordem em que aconteceram
onLocalChange((store, key, value) => {
  const at = Date.now();
  avisos = avisos.then(() => anota(store, key, value, at)).catch(() => {});
  if (state.session) { clearTimeout(timer); timer = setTimeout(syncNow, document.hidden ? 0 : 1500); } // escondida, a app pode adormecer a qualquer momento: segue já
});
async function anota(store, key, value, at) {
  // O que está no cofre deixa logo pronta a versão para a conta: assim segue mesmo que a app tranque antes de enviar.
  // (Os ficheiros da Saúde são grandes; esses esperam por estar aberto.)
  if (state.key && value !== undefined && protegido(store, key) && !selado(value) && !temFicheiros(value)) await mset('kv', 'pend:' + store + SEP + key, { at, c: b64(await seal(enc.encode(JSON.stringify({ v: value, files: [] })))) }).catch(() => {});
  await mset('outbox', store + SEP + key, { store, key, at });
  await mset('stamps', store + SEP + key, at);
  await countPending();
}
async function countPending() { state.pending = (await mall('outbox')).length; emit(); }

// ---------- ficheiros (fotos, PDF) ----------
function extractBlobs(v, blobs) {
  if (v instanceof Blob) { blobs.push(v); return { __blob: blobs.length - 1 }; }
  if (Array.isArray(v)) return v.map((x) => extractBlobs(x, blobs));
  if (v && typeof v === 'object') { const o = {}; for (const [k, x] of Object.entries(v)) o[k] = extractBlobs(x, blobs); return o; }
  return v;
}
function restoreBlobs(v, files) {
  if (v && typeof v === 'object' && !Array.isArray(v) && typeof v.__blob === 'number' && Object.keys(v).length === 1) return files[v.__blob];
  if (Array.isArray(v)) return v.map((x) => restoreBlobs(x, files));
  if (v && typeof v === 'object') { const o = {}; for (const [k, x] of Object.entries(v)) o[k] = restoreBlobs(x, files); return o; }
  return v;
}
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));
async function removeFiles(paths) {
  if (!paths || !paths.length) return;
  try { await api('/storage/v1/object/' + BUCKET, { method: 'DELETE', body: { prefixes: paths } }); } catch (e) { /* fica lixo no servidor, sem perigo */ }
}

// ---------- enviar ----------
async function packRow(store, key, value, at) {
  if (value === undefined) return { row: { store, key, value: null, enc: true, deleted: true, client_at: at }, paths: [] };
  const blobs = [];
  const plain = extractBlobs(value, blobs);
  const paths = [];
  const types = [];
  for (const b of blobs) {
    const path = `${state.session.user.id}/${store}/${uid()}`;
    const sealed = await seal(new Uint8Array(await b.arrayBuffer()));
    await api('/storage/v1/object/' + BUCKET + '/' + path, { method: 'POST', body: sealed, headers: { 'Content-Type': 'application/octet-stream', 'x-upsert': 'true' }, raw: true });
    paths.push(path); types.push(b.type || 'application/octet-stream');
  }
  const payload = await seal(enc.encode(JSON.stringify({ v: plain, files: paths.map((p, i) => ({ p, t: types[i] })) })));
  return { row: { store, key, value: { c: b64(payload) }, enc: true, deleted: false, client_at: at }, paths };
}

async function push(first) {
  const items = await mall('outbox');
  let batch = [], size = 0;
  const done = [];
  let falha = null; // um item que não se consegue enviar não prende os outros
  const flush = async () => {
    if (!batch.length) return;
    await api('/rest/v1/' + TABLE + '?on_conflict=user_id,store,key', { method: 'POST', body: batch.map((b) => b.row), headers: { Prefer: 'resolution=merge-duplicates,return=minimal' } });
    for (const b of batch) {
      const old = (await mget('kv', 'files:' + b.id)) || [];
      await removeFiles(old.filter((p) => !b.paths.includes(p)));
      if (b.paths.length) await mset('kv', 'files:' + b.id, b.paths); else await mdel('kv', 'files:' + b.id);
      done.push(b);
    }
    batch = []; size = 0;
  };
  for (const [id, it] of items) {
    if (!STORES.includes(it.store)) { await mdel('outbox', id); continue; }
    let packed;
    try { packed = await packRow(it.store, it.key, await db.get(it.store, it.key), it.at); } catch (e) {
      if (!e.trancado) { if (e.status === 401 || e instanceof TypeError || e.name === 'AbortError') throw e; falha = e; continue; }
      const p = await mget('kv', 'pend:' + id);
      // Na primeira ligação, o Diário espera por estar aberto: primeiro juntam-se os textos do mesmo dia, só depois se envia.
      if (!p || p.at !== it.at || (first && it.store === 'diario')) continue; // está trancado: fica na fila e segue quando abrir
      packed = { row: { store: it.store, key: it.key, value: { c: p.c }, enc: true, deleted: false, client_at: it.at }, paths: [] };
    }
    batch.push({ id, at: it.at, ...packed });
    size += packed.row.value ? packed.row.value.c.length : 50;
    if (size > 1500000 || batch.length >= 200) await flush();
  }
  await flush();
  // Só sai da fila o que não voltou a mudar entretanto.
  for (const b of done) { const cur = await mget('outbox', b.id); if (cur && cur.at === b.at) { await mdel('outbox', b.id); await mdel('kv', 'pend:' + b.id); } }
  if (falha) throw falha;
}

// ---------- receber ----------
async function unpack(row) {
  const data = JSON.parse(new TextDecoder().decode(await open(unb64(row.value.c))));
  const files = [];
  for (const f of data.files || []) {
    try {
      const res = await api('/storage/v1/object/authenticated/' + BUCKET + '/' + f.p, { raw: true });
      files.push(new Blob([await open(new Uint8Array(await res.arrayBuffer()))], { type: f.t }));
    } catch (e) {
      if (e.status === 401 || (!e.status && e.name !== 'OperationError')) throw e; // sem rede ou sem sessão: pára tudo e repete depois
      throw Object.assign(new Error('Um ficheiro da conta não abriu. O resto está sincronizado e volto a tentar.'), { ficheiro: true });
    }
  }
  return { value: restoreBlobs(data.v, files), paths: (data.files || []).map((f) => f.p) };
}

async function pull() {
  const first = !!(await mget('kv', 'firstMerge'));
  const since = (await mget('kv', 'lastPull')) || '1970-01-01T00:00:00Z';
  let changedStores = new Set();
  let maxSeen = since;
  let adiado = false;
  let falha = null, parou = ''; // um ficheiro que não abre não prende o resto: o ponto de partida fica nele, para se repetir
  // Margem de 5 s para não perder linhas gravadas ao mesmo tempo; repetir uma linha não faz mal.
  // Só na primeira página. As seguintes começam na última linha recebida, mesmo que já a tivéssemos: quando se parava por não
  // haver nada de novo na página, 300 linhas gravadas em 5 s (uma importação) prendiam a sincronização nesse ponto para sempre.
  let from = new Date(new Date(since).getTime() - 5000).toISOString();
  for (;;) {
    const rows = await api(`/rest/v1/${TABLE}?select=store,key,value,deleted,client_at,server_at&server_at=gte.${encodeURIComponent(from)}&order=server_at.asc&limit=300`);
    for (const r of rows) {
      if (r.server_at > maxSeen) maxSeen = r.server_at;
      if (!STORES.includes(r.store)) continue;
      const id = r.store + SEP + r.key;
      const stamp = (await mget('stamps', id)) || 0;
      const pending = await mget('outbox', id);
      const at = Number(r.client_at);
      if (at <= stamp && !pending) continue; // já temos esta versão
      const mergeDiary = first && pending && r.store === 'diario' && !r.deleted;
      if (pending && pending.at >= at && !mergeDiary) continue; // a nossa alteração é mais recente e vai ser enviada
      try {
        if (r.deleted && r.store === 'settings' && String(r.key).startsWith('cofre:')) continue; // sem o cofre, o que ele fechou não abre: nunca se apaga
        if (r.deleted) {
          await db.delQuiet(r.store, r.key);
          await mdel('kv', 'files:' + id);
        } else {
          const { value, paths } = await unpack(r);
          let final = value;
          let local = null;
          if (mergeDiary) try { local = await db.get(r.store, r.key); } catch (e) { if (!e.trancado) throw e; adiado = true; continue; } // junta-se quando o Diário for aberto
          // Primeira ligação deste aparelho: se o mesmo dia do Diário foi escrito nos dois sítios, juntam-se os textos.
          if (local && value && local.text && value.text && !value.text.includes(local.text) && !local.text.includes(value.text)) {
            final = { ...value, text: value.text + '\n\n' + local.text };
            await db.setQuiet(r.store, r.key, final);
            await mset('outbox', id, { store: r.store, key: r.key, at: Date.now() });
          } else if (mergeDiary && pending.at >= at) {
            continue; // o texto local já contém o remoto: fica o local, que vai ser enviado
          } else {
            await db.setQuiet(r.store, r.key, final);
            if (pending) await mdel('outbox', id);
          }
          if (paths.length) await mset('kv', 'files:' + id, paths); else await mdel('kv', 'files:' + id);
        }
        await mset('stamps', id, Number(r.client_at));
        changedStores.add(r.store);
      } catch (e) {
        if (e.ficheiro) { falha = e; parou = parou || r.server_at; continue; }
        if (e.name === 'OperationError') throw new Error('Os dados da conta foram cifrados com outra palavra-passe.');
        throw e;
      }
    }
    const ultima = rows.length ? rows[rows.length - 1].server_at : from;
    if (rows.length < 300 || ultima === from) break;
    from = ultima;
  }
  if (!adiado) await mset('kv', 'lastPull', parou || maxSeen);
  return { changed: changedStores, adiado, falha };
}

async function queueAllLocal() {
  for (const store of STORES) {
    for (const key of await db.chaves(store)) {
      const id = store + SEP + key;
      if (!(await mget('outbox', id))) await mset('outbox', id, { store, key, at: (await mget('stamps', id)) || 1 });
    }
  }
}

// ---------- ciclo ----------
let running = null, desde = 0;
export function syncNow() {
  if (!state.session || !state.key) return Promise.resolve();
  if (running) return running;
  desde = Date.now();
  running = (async () => {
    state.busy = true; emit();
    try {
      await avisos;
      const first = !!(await mget('kv', 'firstMerge'));
      if (first) await queueAllLocal();
      const { changed, adiado, falha } = await pull();
      // Mostra já o que chegou: se o envio falhar a seguir, o que veio do outro aparelho não fica escondido.
      if (changed.size) window.dispatchEvent(new CustomEvent('fp-sync', { detail: { stores: [...changed] } }));
      await push(first);
      if (first && !adiado) await mdel('kv', 'firstMerge');
      if (falha) throw falha;
      state.last = new Date(); state.error = '';
      await mset('kv', 'last', state.last.toISOString());
    } catch (e) {
      state.error = e.status === 401 ? e.message : (navigator.onLine === false || e instanceof TypeError || e.name === 'AbortError' ? 'Sem ligação. Tento outra vez mais tarde.' : e.message);
    } finally {
      state.busy = false; running = null;
      await countPending();
    }
  })();
  return running;
}

// Pergunta pequenina («há alguma coisa nova?»), de 8 em 8 segundos com a app à vista: o que se muda num aparelho
// aparece no outro quase logo, sem voltar a descarregar nada.
let vista = '', aEspreitar = false;
async function espreita() {
  if (!state.session || !state.key || running || aEspreitar || navigator.onLine === false) return;
  const ate = await mget('kv', 'lastPull');
  if (!ate) return;
  aEspreitar = true;
  try {
    const [r] = await api(`/rest/v1/${TABLE}?select=server_at&server_at=gt.${encodeURIComponent(ate)}&order=server_at.desc&limit=1`);
    // `vista`: o que espera por o Diário ser aberto não é pedido outra vez a cada 8 segundos.
    if (r && r.server_at !== vista) { vista = r.server_at; await syncNow(); }
    else if (!state.error && !state.pending && (!state.last || Date.now() - state.last > 45000)) { state.last = new Date(); emit(); }
  } catch (e) { /* sem rede: o ciclo normal trata disso e avisa */ } finally { aEspreitar = false; }
}
// A app voltou a estar à vista. Um pedido que ficou a meio quando ela adormeceu já não responde: larga-se e recomeça.
let escondida = 0;
async function acorda() {
  if (running && Date.now() - desde > 15000 && Date.now() - escondida > 10000) { emCurso.forEach((c) => c.abort()); await running; }
  syncNow();
}

export async function initSync() {
  state.session = (await mget('kv', 'session')) || null;
  state.key = (await mget('kv', 'cryptoKey')) || null;
  const last = await mget('kv', 'last');
  state.last = last ? new Date(last) : null;
  if (state.session && !state.key) await signOut(true);
  // Uma versão antiga da app ignora secções que não conhece. Quando aparece uma nova, volta a ler a conta toda.
  if (state.session && (await mget('kv', 'stores')) !== STORES.length) { await mdel('kv', 'lastPull'); await mset('kv', 'stores', STORES.length); }
  await countPending();
  syncNow();
  setInterval(() => { if (!document.hidden) espreita(); }, 8000);
  // O ciclo completo repete-se de minuto a minuto só se algo ficou por fazer; senão, basta de 5 em 5 minutos.
  setInterval(() => { if (!document.hidden && (state.error || state.pending || Date.now() - desde > 300000)) syncNow(); }, 60000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { acorda(); return; } escondida = Date.now(); if (state.pending) syncNow(); });
  window.addEventListener('focus', espreita);
  window.addEventListener('online', () => syncNow());
  window.addEventListener('fp-aberto', () => setTimeout(async () => { await running; syncNow(); }, 800)); // o Diário e a Saúde abriram: segue o que esperava por isso
}

// ---------- fotografias do telemóvel (js/gal-nuvem.js) ----------
export const galeriaConta = {
  pronta: () => !!(state.session && state.key),
  dono: () => state.session.user.id,
  ate: () => mget('kv', 'galAte'),
  poeAte: (v) => mset('kv', 'galAte', v),
  sela: async (o) => b64(await seal(enc.encode(JSON.stringify(o)))),
  abre: async (c) => JSON.parse(new TextDecoder().decode(await open(unb64(c)))),
  linhas: (de) => api(`/rest/v1/${GALERIA}?select=key,value,deleted,server_at&server_at=gte.${encodeURIComponent(de)}&order=server_at.asc&limit=300`),
  envia: (ls) => api(`/rest/v1/${GALERIA}?on_conflict=user_id,key`, { method: 'POST', body: ls, headers: { Prefer: 'resolution=merge-duplicates,return=minimal' } }),
  poe: async (p, b) => api(`/storage/v1/object/${BUCKET}/${p}`, { method: 'POST', body: await seal(b), headers: { 'Content-Type': 'application/octet-stream', 'x-upsert': 'true' }, raw: true }),
  baixa: async (p, chave) => open(new Uint8Array(await (await api(`/storage/v1/object/authenticated/${BUCKET}/${p}`, { raw: true })).arrayBuffer()), chave),
  tira: (ps) => api('/storage/v1/object/' + BUCKET, { method: 'DELETE', body: { prefixes: ps } })
};

// Para os avisos com a app fechada (js/push.js): cifra um texto com a chave da conta.
export const pushReady = () => !!(state.session && state.key);
export async function sealText(str) { return b64(await seal(enc.encode(str))); }
export const syncApi = (path, opts) => api(path, opts);

// Chama uma função do servidor (Supabase Edge Function) com a sessão da conta.
export async function callFunction(name, body, op = {}) {
  if (!state.session) throw Object.assign(new Error('Primeiro entra na sincronização.'), { status: 401 });
  try { return await api('/functions/v1/' + name, { method: 'POST', body, ...op }); } catch (e) {
    if (e instanceof TypeError) throw new Error('Sem ligação à internet.');
    throw e;
  }
}
