// Cofre: cifra no próprio aparelho o Diário, a Saúde e «O meu espaço» da Religião.
// - Cada cofre é um par de chaves (P-256). A pública fecha e está sempre à mão: guardar e receber da
//   sincronização funciona mesmo com tudo trancado. A privada abre, e só existe em memória depois de
//   escrito o código (ou usado o dedo). Trancar apaga-a da memória.
// - A chave privada fica guardada em settings 'cofre:<id>', embrulhada com o código e, se houver conta,
//   também com a chave da conta: é assim que «Esqueci-me do código» funciona sem perder nada.
// - Pode haver mais do que um cofre (telemóvel e PC criados ao mesmo tempo). Cada registo diz qual é o seu.
// - Fica à vista só o que o Início, o Calendário e os avisos já mostravam com tudo trancado: ver resumo().
const ITER = 210000;
const K_ATIVO = 'fp-cofre-ativo';
const te = new TextEncoder(), td = new TextDecoder();
const b64 = (buf) => { let s = ''; const a = new Uint8Array(buf); for (let i = 0; i < a.length; i += 0x8000) s += String.fromCharCode.apply(null, a.subarray(i, i + 0x8000)); return btoa(s); };
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

export class Trancado extends Error { constructor() { super('Está trancado. Escreve o código para abrir.'); this.name = 'Trancado'; this.trancado = true; } }
export const protegido = (store, key) => { const k = String(key); return store === 'diario' || (store === 'saude' && !k.startsWith('toma:')) || (store === 'settings' && k.startsWith('rel:priv:')); };
export const selado = (v) => !!v && typeof v === 'object' && v.cofre === 1 && typeof v.d === 'string';

// ---------- chaves em memória ----------
const abertos = new Map(); // id -> { priv, raw }
let lidas = new Map();     // chaves AES já calculadas
let textos = new Map();    // textos já abertos, para não repetir contas
const fechos = new Map();  // id -> { e, aes } com que se fecham os registos nesta sessão
export const aberto = (id) => abertos.has(id);
export const temAbertos = () => abertos.size > 0;
export function fecha() { abertos.clear(); lidas = new Map(); textos = new Map(); }

const EC = { name: 'ECDH', namedCurve: 'P-256' };
async function aesDe(priv, pub) {
  const bits = await crypto.subtle.deriveBits({ name: 'ECDH', public: pub }, priv, 256);
  const h = await crypto.subtle.importKey('raw', bits, 'HKDF', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(0), info: te.encode('fp-cofre-1') }, h, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
const lePub = (s) => crypto.subtle.importKey('raw', unb64(s), EC, false, []);
export async function cifra(aes, bytes, aad = '') {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: te.encode(aad) }, aes, bytes));
  const out = new Uint8Array(12 + ct.length); out.set(iv); out.set(ct, 12); return out;
}
export const decifra = async (aes, b, aad = '') => new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.subarray(0, 12), additionalData: te.encode(aad) }, aes, b.subarray(12)));

// ---------- o cofre e o código ----------
async function kdf(pin, salt, iter) {
  const base = await crypto.subtle.importKey('raw', te.encode(pin), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: unb64(salt), iterations: iter, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
async function embrulha(raw, pin) { const salt = b64(crypto.getRandomValues(new Uint8Array(16))); return { salt, iter: ITER, c: b64(await cifra(await kdf(pin, salt, ITER), raw)) }; }
async function guardaAberto(id, raw) { abertos.set(id, { raw, priv: await crypto.subtle.importKey('pkcs8', raw, EC, false, ['deriveBits']) }); }

export async function criaCofre(pin, selaConta) {
  const par = await crypto.subtle.generateKey(EC, true, ['deriveBits']);
  const raw = new Uint8Array(await crypto.subtle.exportKey('pkcs8', par.privateKey));
  const id = Array.from(crypto.getRandomValues(new Uint8Array(6))).map((x) => x.toString(16).padStart(2, '0')).join('');
  const c = { v: 1, id, criado: new Date().toISOString(), len: pin.length, pub: b64(await crypto.subtle.exportKey('raw', par.publicKey)), pin: await embrulha(raw, pin), conta: await selaConta(raw) };
  await guardaAberto(id, raw);
  return c;
}
// Tenta abrir com o código. Devolve os que não abriram.
export async function abreComPin(cofres, pin) {
  const faltam = [];
  for (const c of cofres) { try { await guardaAberto(c.id, await decifra(await kdf(pin, c.pin.salt, c.pin.iter), unb64(c.pin.c))); } catch (e) { faltam.push(c); } }
  return faltam;
}
export async function abreComConta(cofres, abreConta) {
  const faltam = [];
  for (const c of cofres) { const raw = c.conta ? await abreConta(c.conta) : null; if (raw) await guardaAberto(c.id, raw); else faltam.push(c); }
  return faltam;
}
export async function mudaPin(c, pin) { const a = abertos.get(c.id); if (!a) throw new Trancado(); return { ...c, len: pin.length, pin: await embrulha(a.raw, pin) }; }
// O cofre tem de abrir também com a conta atual (pode ter sido criado antes de entrar nela).
export async function comConta(c, selaConta, abreConta) {
  const a = abertos.get(c.id); if (!a || (c.conta && await abreConta(c.conta))) return c;
  const conta = await selaConta(a.raw); return conta ? { ...c, conta } : c;
}

// Com que cofre se fecham os registos novos: o último usado aqui; aberto, se houver algum aberto.
export function escolhe(cofres) {
  let id = null; try { id = localStorage.getItem(K_ATIVO); } catch (e) { /* sem memória local */ }
  const serve = (c) => !temAbertos() || aberto(c.id);
  const c = cofres.find((x) => x.id === id && serve(x)) || cofres.filter(serve).sort((a, b) => a.criado.localeCompare(b.criado))[0] || cofres[0];
  if (c && c.id !== id) try { localStorage.setItem(K_ATIVO, c.id); } catch (e) { /* idem */ }
  return c;
}

// ---------- fechar e abrir registos ----------
export const palavras = (v) => (v && v._resumo ? v.n || 0 : (String((v && v.text) || '').match(/[\p{L}\p{N}]+/gu) || []).length);
function resumo(store, v) {
  if (store === 'diario') return { n: palavras(v) };
  if (store !== 'saude' || !v || typeof v !== 'object') return {};
  const so = (...ks) => Object.fromEntries(ks.filter((k) => v[k] !== undefined).map((k) => [k, v[k]]));
  if (v.type === 'consulta') return so('id', 'type', 'date', 'time', 'done', 'notify');
  if (v.type === 'med') return so('id', 'type', 'times', 'start', 'end', 'active');
  return so('id', 'type');
}
export const oResumo = (v) => (selado(v) ? { ...v.r, _resumo: true } : v);

function tiraFicheiros(v, blobs) {
  if (v instanceof Blob) { blobs.push(v); return { __blob: blobs.length - 1, t: v.type }; }
  if (Array.isArray(v)) return v.map((x) => tiraFicheiros(x, blobs));
  if (v && typeof v === 'object') {
    // Um resumo ou um ficheiro por abrir nunca pode substituir o original.
    if (v._resumo || v.__fechado) throw new Error('Registo incompleto: não foi guardado para não estragar o original.');
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, tiraFicheiros(x, blobs)]));
  }
  return v;
}
function poeFicheiros(v, f) {
  if (Array.isArray(v)) return v.map((x) => poeFicheiros(x, f));
  if (v && typeof v === 'object') return typeof v.__blob === 'number' ? f(v) : Object.fromEntries(Object.entries(v).map(([k, x]) => [k, poeFicheiros(x, f)]));
  return v;
}
export const temFicheiros = (v) => { const b = []; tiraFicheiros(v, b); return b.length > 0; };
const nome = (store, key) => store + '\u0001' + key;

export async function sela(store, key, v, c) {
  const blobs = []; const txt = JSON.stringify(tiraFicheiros(v, blobs)); const n = nome(store, key);
  let f = fechos.get(c.id);
  if (!f) {
    const ef = await crypto.subtle.generateKey(EC, true, ['deriveBits']);
    f = { e: b64(await crypto.subtle.exportKey('raw', ef.publicKey)), aes: await aesDe(ef.privateKey, await lePub(c.pub)) };
    fechos.set(c.id, f);
  }
  const out = { cofre: 1, k: c.id, e: f.e, d: b64(await cifra(f.aes, te.encode(txt), n)), r: resumo(store, v) };
  if (blobs.length) { out.b = []; for (let i = 0; i < blobs.length; i++) out.b.push(new Blob([await cifra(f.aes, new Uint8Array(await blobs[i].arrayBuffer()), n + '\u0001' + i)], { type: 'application/octet-stream' })); }
  return out;
}
export async function abre(store, key, r, ficheiros = true) {
  const a = abertos.get(r.k); if (!a) throw new Trancado();
  const n = nome(store, key), minhas = lidas, meus = textos;
  let aes = minhas.get(r.k + r.e);
  if (!aes) { aes = await aesDe(a.priv, await lePub(r.e)); minhas.set(r.k + r.e, aes); }
  let t = meus.get(n);
  if (!t || t.d !== r.d) { t = { d: r.d, txt: td.decode(await decifra(aes, unb64(r.d), n)) }; meus.set(n, t); }
  const v = JSON.parse(t.txt);
  if (!r.b || !r.b.length) return v;
  if (!ficheiros) return poeFicheiros(v, () => ({ __fechado: true }));
  const fs = [];
  for (let i = 0; i < r.b.length; i++) fs.push(await decifra(aes, new Uint8Array(await r.b[i].arrayBuffer()), n + '\u0001' + i));
  return poeFicheiros(v, (x) => new Blob([fs[x.__blob]], { type: x.t }));
}

// Dois valores são iguais, até ao último byte dos ficheiros?
export async function iguais(a, b) {
  const fa = [], fb = [];
  if (JSON.stringify(tiraFicheiros(a, fa)) !== JSON.stringify(tiraFicheiros(b, fb)) || fa.length !== fb.length) return false;
  for (let i = 0; i < fa.length; i++) {
    const [x, y] = [new Uint8Array(await fa[i].arrayBuffer()), new Uint8Array(await fb[i].arrayBuffer())];
    if (x.length !== y.length || x.some((z, j) => z !== y[j])) return false;
  }
  return true;
}
