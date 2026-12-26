// Armazenamento local (IndexedDB): os dados vivem no aparelho. Com a sincronização ligada,
// cada alteração é avisada a js/sync.js, que a envia (cifrada) para a conta.
// O Diário, a Saúde e «O meu espaço» ficam cifrados também aqui (js/cofre.js).
import { protegido, selado, sela, abre, oResumo, escolhe, temAbertos, Trancado } from './cofre.js';
import { abrePessoal, cifrado, fechaPessoal, pessoal } from './segredo.js';

const DB_NAME = 'fortyplanner';
// 11: não muda nada na estrutura. Serve para um separador esquecido com uma versão antiga da app
// deixar de escrever aqui, porque ela não conhece o cofre e podia gravar por cima.
const DB_VERSION = 11;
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
const changed = (store, key, value) => { if (changeHook) try { changeHook(store, key, value); } catch (e) { /* a sincronização nunca bloqueia a escrita */ } };

// ---------- registos protegidos ----------
// Fechar leva um instante, por isso as escritas entram numa fila: ficam pela ordem em que foram pedidas
// e quem lê a seguir já apanha o valor novo.
let fila = Promise.resolve();
const naFila = (fn) => { const p = fila.then(fn); fila = p.catch(() => {}); return p; };
const put = (store, key, value) => tx(store, 'readwrite', (s) => wrap(s.put(value, key)));
const cru = (store, key) => tx(store, 'readonly', (s) => wrap(s.get(key)));
const crus = (store) => tx(store, 'readonly', async (s) => {
  const [keys, values] = await Promise.all([wrap(s.getAllKeys()), wrap(s.getAll())]);
  return keys.map((k, i) => [k, values[i]]);
});
const cofres = () => tx('settings', 'readonly', (s) => wrap(s.getAll(IDBKeyRange.bound('cofre:', 'cofre;'))));
async function fechado(store, key, value) {
  if (selado(value) || value === undefined) return value;
  const cs = await cofres();
  return cs.length ? sela(store, key, value, escolhe(cs)) : value; // sem código criado ainda não há cofre
}
const fechaMemoria = async (key, value) => (value === undefined || cifrado(value) || selado(value) ? value : fechaPessoal(key, value));
const guarda = (store, key, value) => (pessoal(store, key) ? naFila(async () => put(store, key, await fechaMemoria(key, value))) : protegido(store, key) ? naFila(async () => put(store, key, await fechado(store, key, value))) : put(store, key, value));
const tira = (store, key) => { const f = () => tx(store, 'readwrite', (s) => wrap(s.delete(key))); return protegido(store, key) || pessoal(store, key) ? naFila(f) : f(); };
// Para o «Anular» (js/anular.js): enquanto há um bloco aberto, cada registo que se grava ou apaga deixa antes o valor que tinha.
let bloco = null;
const nota = async (store, key) => {
  const b = bloco; if (protegido(store, key) || pessoal(store, key)) await fila;
  const antes = await cru(store, key); if (!b.some((n) => n.store === store && n.key === key)) b.push({ store, key, antes });
};
const comNota = (store, key, fn) => (bloco && STORES.includes(store) ? nota(store, key).then(fn) : fn());
const forma = (v) => JSON.stringify(v, (k, x) => (x instanceof Blob ? { tam: x.size, tipo: x.type } : x));

export const db = {
  // Um registo fechado que não se consegue abrir dá erro. Nunca devolve vazio, para ninguém escrever por cima.
  get: async (store, key) => {
    const meu = pessoal(store, key); if (!meu && !protegido(store, key)) return cru(store, key);
    await fila;
    const v = await cru(store, key); if (meu && cifrado(v)) return abrePessoal(key, v);
    return selado(v) ? abre(store, key, v) : v;
  },
  // `claro`: o valor original, quando `value` já vem fechado por prepara().
  set: (store, key, value, claro = value) => comNota(store, key, () => guarda(store, key, value)).then((r) => { changed(store, key, claro); return r; }),
  // Fecha um registo sem o gravar. Assim, se a app fechar de repente, gravar é imediato.
  prepara: (store, key, value) => fechado(store, key, value),
  del: (store, key) => comNota(store, key, () => tira(store, key)).then((r) => { changed(store, key); return r; }),
  // Corre `fn` e devolve o que ela mudou. Um bloco de cada vez.
  comNotas: async (fn) => {
    const b = bloco = []; let r;
    try { r = await fn(); } finally { if (bloco === b) bloco = null; }
    await fila; for (const n of b) n.ficou = forma(await cru(n.store, n.key));
    return { notas: b.filter((n) => forma(n.antes) !== n.ficou), r };
  },
  // Põe um registo como estava. Se ele mudou entretanto (aqui ou noutro aparelho), não lhe mexe e devolve false.
  repoe: async ({ store, key, antes, ficou }) => {
    await fila; if (forma(await cru(store, key)) !== ficou) return false;
    await (antes === undefined ? db.del(store, key) : db.set(store, key, antes)); return true;
  },
  // Escritas vindas da sincronização: não voltam a ser enviadas.
  setQuiet: guarda,
  delQuiet: tira,
  // Os ficheiros da Saúde não vêm aqui (seria abrir tudo de uma vez): para os ter, get().
  all: async (store) => {
    if (store !== 'diario' && store !== 'saude') return (await crus(store)).filter(([, v]) => !selado(v) && !cifrado(v));
    await fila;
    const rows = await crus(store);
    if (!temAbertos() && rows.some(([, v]) => selado(v))) throw new Trancado();
    const out = [];
    for (const [k, v] of rows) { try { out.push([k, selado(v) ? await abre(store, k, v, false) : v]); } catch (e) { console.warn('Registo por abrir:', store, k); } }
    return out;
  },
  // Só o que se pode mostrar com tudo trancado (datas, horas e número de palavras).
  resumos: async (store) => { await fila; return (await crus(store)).map(([k, v]) => [k, oResumo(v)]); },
  chaves: (store) => tx(store, 'readonly', (s) => wrap(s.getAllKeys())),
  cofres, cru,
  crus: async (store) => { await fila; return crus(store); },
  // Como `crus`, mas pronto a sair do aparelho: o que está cifrado com a chave daqui passa para o cofre, que abre com o código em qualquer lado.
  paraCopia: async (store) => {
    await fila; const out = [];
    for (const [k, v] of await crus(store)) { if (!cifrado(v)) { out.push([k, v]); continue; } try { const cs = await cofres(), x = await abrePessoal(k, v); out.push([k, cs.length ? await sela(store, k, x, escolhe(cs)) : x]); } catch (e) { /* não abre aqui: também não serviria na cópia */ } }
    return out;
  },
  // Várias definições de uma vez: ou ficam todas ou nenhuma (o código e os cofres mudam juntos).
  setVarios: (store, rows) => tx(store, 'readwrite', (s) => Promise.all(rows.map(([k, v]) => wrap(s.put(v, k))))).then(() => rows.forEach(([k, v]) => changed(store, k, v))),
  // Troca um registo só se ele não mudou entretanto. Usado para cifrar o que já existia.
  troca: (store, key, de, para) => { const era = forma(de); return tx(store, 'readwrite', async (s) => { if (forma(await wrap(s.get(key))) !== era) return false; await wrap(s.put(para, key)); return true; }); }
};

// Pede ao navegador para não apagar os dados quando o disco estiver cheio.
export async function keepData() {
  try {
    if (navigator.storage && navigator.storage.persist && !(await navigator.storage.persisted())) await navigator.storage.persist();
  } catch (e) { /* sem suporte: os dados continuam guardados */ }
}

// Os ficheiros (PDF, fotos) são convertidos em texto para caberem na cópia de segurança.
const blobToData = (b) => new Promise((resolve) => { const r = new FileReader(); r.onload = () => resolve(r.result); r.onerror = () => resolve(null); r.readAsDataURL(b); });
export async function plain(v) {
  if (v instanceof Blob) return { blob: await blobToData(v), type: v.type };
  if (Array.isArray(v)) return Promise.all(v.map(plain));
  if (v && typeof v === 'object') { const o = {}; for (const [k, x] of Object.entries(v)) o[k] = await plain(x); return o; }
  return v;
}

// O que está no cofre vai para a cópia tal como está, cifrado, e os cofres vão nas definições: abre com o código.
export async function backup() {
  const out = { app: 'FortyPlanner', version: 3, created: new Date().toISOString(), stores: {} };
  for (const store of STORES) out.stores[store] = await plain((await db.paraCopia(store)).filter(([k]) => !String(k).startsWith('ligacao:'))); // chaves de sessão não vão em ficheiros
  return out;
}
