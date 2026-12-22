// Passagem para o cofre do que já estava guardado sem cifra. Corre sozinha depois de abrir com o código.
// Para nunca perder um texto:
// 1. cada registo é copiado para uma base à parte («antes») e só depois é mexido;
// 2. é cifrado, aberto outra vez e comparado com o original, antes e depois de gravar;
// 3. vai um a um: se a app fechar a meio, o que falta continua legível e retoma na vez seguinte;
// 4. as cópias «antes» só saem uma semana depois, e só se tudo abrir; o que não abrir volta da cópia.
import { db } from './db.js';
import { protegido, selado, sela, abre, aberto, escolhe, iguais, temAbertos } from './cofre.js';
import { caixa } from './cofre-caixa.js';

const LS = 'fp-cofre-passagem';
const SEMANA = 7 * 864e5;
const ONDE = ['diario', 'saude', 'settings'];
const id = (store, key) => store + '\u0001' + key;

async function umRegisto(store, key) {
  const v = await db.cru(store, key);
  if (v === undefined || v === null || selado(v)) return false;
  const c = escolhe(await db.cofres());
  if (!c || !aberto(c.id)) return false;
  await caixa.poe('antes', id(store, key), { store, key, v, em: Date.now() }); // se não couber, dá erro e o original fica como está
  const s = await sela(store, key, v, c);
  if (!(await iguais(v, await abre(store, key, s)))) throw new Error('A cópia cifrada não ficou igual: ' + store);
  if (!(await db.troca(store, key, v, s))) return false; // mudou entretanto: fica para a próxima volta
  const lido = await db.cru(store, key);
  if (selado(lido) && lido.d === s.d) {
    let bem = false; try { bem = await iguais(v, await abre(store, key, lido)); } catch (e) { if (e.trancado) bem = true; }
    if (!bem) { await db.troca(store, key, lido, v); throw new Error('O registo gravado não abriu: ' + store); }
  }
  localStorage.setItem(LS, JSON.stringify({ em: Date.now() })); // a semana conta a partir do último registo cifrado
  return true;
}

async function confirma() {
  const st = (() => { try { return JSON.parse(localStorage.getItem(LS) || 'null'); } catch (e) { return null; } })();
  if (!st || Date.now() - st.em < SEMANA) return;
  let certo = true;
  for (const [k, a] of await caixa.tudo('antes')) {
    if (!temAbertos()) return;
    const v = await db.cru(a.store, a.key);
    if (!selado(v)) continue; // apagado de propósito, ou ainda por cifrar
    if (!aberto(v.k)) { certo = false; continue; }
    try { await abre(a.store, a.key, v); } catch (e) {
      if (e.trancado) return;
      certo = false; await db.troca(a.store, a.key, v, a.v); console.warn('Reposto da cópia:', k);
    }
  }
  if (!certo) return;
  await import('./copias.js').then((m) => m.selaCopias()); // as cópias diárias antigas também deixam de estar à vista
  await caixa.limpa('antes'); localStorage.removeItem(LS);
}

let aCorrer = null;
export function passa() {
  if (!aCorrer) aCorrer = (async () => {
    let n = 0;
    for (const store of ONDE) for (const key of await db.chaves(store)) {
      if (!protegido(store, key)) continue;
      if (!temAbertos()) return n;
      // Um registo que falhe (falta de espaço, por exemplo) fica como estava e não impede os outros.
      try { if (await umRegisto(store, key)) n++; } catch (e) { if (e.trancado) return n; console.warn('Ficou por cifrar:', store, e.message); }
    }
    if (!n) await confirma();
    return n;
  })().finally(() => { aCorrer = null; });
  return aCorrer;
}
