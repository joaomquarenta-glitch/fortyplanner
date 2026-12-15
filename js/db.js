// Armazenamento local (IndexedDB): os dados ficam só neste aparelho, sem contas nem limites de um serviço externo.
const DB_NAME = 'fortyplanner';
const DB_VERSION = 4;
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
      };
      req.onsuccess = () => resolve(req.result);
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

export const db = {
  get: (store, key) => tx(store, 'readonly', (s) => wrap(s.get(key))),
  set: (store, key, value) => tx(store, 'readwrite', (s) => wrap(s.put(value, key))),
  del: (store, key) => tx(store, 'readwrite', (s) => wrap(s.delete(key))),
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

export async function backup() {
  const out = { app: 'FortyPlanner', version: 1, created: new Date().toISOString(), stores: {} };
  for (const store of ['settings', 'diario', 'instagram', 'trabalho', 'familia']) out.stores[store] = await db.all(store);
  return out;
}
