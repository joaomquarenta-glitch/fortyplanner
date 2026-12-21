// Armazenamento local (IndexedDB): os dados vivem no aparelho. Com a sincronização ligada,
// cada alteração é avisada a js/sync.js, que a envia (cifrada) para a conta.
const DB_NAME = 'fortyplanner';
const DB_VERSION = 10;
let dbPromise;

function open() {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains('settings')) db.createObjectStore('settings');
        if (!db.objectStoreNames.contains('diario')) db.createObjectStore('diario');
        if (!db.objectStoreNames.contains('instagram')) db.createObjectStore('instagram');
        if (!db.objectStoreNames.contains('trabalho')) db.createObjectStore('trabalho');
        if (!db.objectStoreNames.contains('familia')) db.createObjectStore('familia');
        if (!db.objectStoreNames.contains('saude')) db.createObjectStore('saude');
        if (!db.objectStoreNames.contains('livros')) db.createObjectStore('livros');
        if (!db.objectStoreNames.contains('dinheiro')) db.createObjectStore('dinheiro');
        for (const s of ['fotos', 'cinema', 'musica', 'festivais', 'viagens', 'reunioes', 'audio', 'herois', 'videos']) if (!db.objectStoreNames.contains(s)) db.createObjectStore(s);
      };
      // Outro separador com uma versão mais nova da app: larga a base de dados para ele a poder atualizar.
      req.onsuccess = () => { req.result.onversionchange = () => { req.result.close(); dbPromise = null; }; resolve(req.result); };
      req.onerror = () => reject(req.error);
    });
  }
  return dbPromise;
}

function tx(store, mode, fn) {
  return open().then((db) => new Promise((resolve, reject) => {
    const t = db.transaction(store, mode);
    const s = t.objectStore(store);
    let result;
    Promise.resolve(fn(s)).then((r) => { result = r; });
    t.oncomplete = () => resolve(result);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error);
  }));
}

const wrap = (req) => new Promise((resolve, reject) => { req.onsuccess = () => resolve(req.result); req.onerror = () => reject(req.error); });

export const STORES = ['settings', 'diario', 'instagram', 'trabalho', 'familia', 'saude', 'livros', 'dinheiro', 'fotos', 'cinema', 'musica', 'festivais', 'viagens', 'reunioes', 'herois'];
let changeHook = null;
export const onLocalChange = (fn) => { changeHook = fn; };
const changed = (store, key) => { if (changeHook) try { changeHook(store, key); } catch (e) { /* a sincronização nunca bloqueia a escrita */ } };

export const db = {
  get: (store, key) => tx(store, 'readonly', (s) => wrap(s.get(key))),
  set: (store, key, value) => tx(store, 'readwrite', (s) => wrap(s.put(value, key))).then((r) => { changed(store, key); return r; }),
  del: (store, key) => tx(store, 'readwrite', (s) => wrap(s.delete(key))).then((r) => { changed(store, key); return r; }),
  // Escritas vindas da sincronização: não voltam a ser enviadas.
  setQuiet: (store, key, value) => tx(store, 'readwrite', (s) => wrap(s.put(value, key))),
  delQuiet: (store, key) => tx(store, 'readwrite', (s) => wrap(s.delete(key))),
  all: (store) => tx(store, 'readonly', async (s) => {
    const [keys, values] = await Promise.all([wrap(s.getAllKeys()), wrap(s.getAll())]);
    return keys.map((k, i) => [k, values[i]]);
  })
};

// Pede ao navegador para não apagar os dados quando o disco estiver cheio.
export async function keepData() {
  try {
    if (navigator.storage && navigator.storage.persist && !(await navigator.storage.persisted())) await navigator.storage.persist();
  } catch (e) { /* sem suporte: os dados continuam guardados */ }
}

// Os ficheiros (PDF, fotos) são convertidos em texto para caberem na cópia de segurança.
const blobToData = (b) => new Promise((resolve) => { const r = new FileReader(); r.onload = () => resolve(r.result); r.onerror = () => resolve(null); r.readAsDataURL(b); });
async function plain(v) {
  if (v instanceof Blob) return { blob: await blobToData(v), type: v.type };
  if (Array.isArray(v)) return Promise.all(v.map(plain));
  if (v && typeof v === 'object') { const o = {}; for (const [k, x] of Object.entries(v)) o[k] = await plain(x); return o; }
  return v;
}

export async function backup() {
  const out = { app: 'FortyPlanner', version: 2, created: new Date().toISOString(), stores: {} };
  for (const store of STORES) out.stores[store] = await plain(await db.all(store));
  return out;
}
