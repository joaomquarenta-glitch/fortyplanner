// Base de dados à parte, só deste aparelho (não sincroniza): a chave do dedo e as cópias da passagem para o cofre.
const abreBase = () => new Promise((res, rej) => {
  const r = indexedDB.open('fortyplanner-cofre', 1);
  r.onupgradeneeded = () => { r.result.createObjectStore('kv'); r.result.createObjectStore('antes'); };
  r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
});
async function faz(store, modo, fn) {
  const d = await abreBase();
  try { return await new Promise((res, rej) => { const t = d.transaction(store, modo); const r = fn(t.objectStore(store)); t.oncomplete = () => res(r && r.result); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error); }); } finally { d.close(); }
}
export const caixa = {
  le: (s, k) => faz(s, 'readonly', (o) => o.get(k)),
  poe: (s, k, v) => faz(s, 'readwrite', (o) => { o.put(v, k); }),
  limpa: (s) => faz(s, 'readwrite', (o) => { o.clear(); }),
  tudo: async (s) => { const ks = await faz(s, 'readonly', (o) => o.getAllKeys()); const vs = await faz(s, 'readonly', (o) => o.getAll()); return ks.map((k, i) => [k, vs[i]]); }
};
