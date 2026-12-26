// O que se pede à Angel para guardar fica cifrado no aparelho, mas não pede o código: ela responde logo.
// A chave (AES) nasce em cada aparelho, não se consegue exportar e não sincroniza. Entre aparelhos segue cifrado com a chave da conta (js/sync.js),
// e nas cópias de segurança vai fechado no cofre, como o Diário. Quem usa isto é o db.js; o resto da app vê os valores já abertos.
import { caixa } from './cofre-caixa.js';
import { cifra, decifra, Trancado } from './cofre.js';

export const pessoal = (store, key) => store === 'settings' && String(key).startsWith('angel:mem:');
export const cifrado = (v) => !!v && typeof v === 'object' && v.seg === 1 && typeof v.d === 'string';
const b64 = (a) => { let s = ''; for (const x of a) s += String.fromCharCode(x); return btoa(s); }, unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

let chave = null;
async function nasce() {
  const faz = async () => {
    let k = await caixa.le('kv', 'pessoal');
    if (!k) { k = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']); await caixa.poe('kv', 'pessoal', k); }
    return k;
  };
  return navigator.locks ? navigator.locks.request('fp-pessoal', faz) : faz(); // dois separadores nunca criam duas chaves
}
const aChave = () => (chave = chave || nasce().catch((e) => { chave = null; throw e; }));

export const fechaPessoal = async (key, v) => ({ seg: 1, d: b64(await cifra(await aChave(), new TextEncoder().encode(JSON.stringify(v)), key)) });
/** Se não abrir (chave perdida), dá o mesmo erro de «trancado»: ninguém o toma por vazio nem o apaga da conta. */
export async function abrePessoal(key, v) {
  try { return JSON.parse(new TextDecoder().decode(await decifra(await aChave(), unb64(v.d), key))); } catch (e) { throw new Trancado(); }
}
