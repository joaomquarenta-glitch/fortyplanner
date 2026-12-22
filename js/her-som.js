// Heróis: o som de cada entrevista fica guardado na conta, cifrado, e ouve-se em todos os aparelhos.
// O vídeo é grande demais para a conta grátis e fica no aparelho onde foi junto; o som de uma hora são cerca de 18 MB.
// Store 'herois' (sincroniza):
//   'som:<id>'  {id, conta: {p: caminho no bucket, t: bytes, c: prova}, dur, tam: bytes do vídeo de onde saiu, em}
//               `c` é um texto mínimo cifrado com a mesma chave do som: se já não abre, a palavra-passe mudou e o som tem de seguir outra vez
//   'lixo:<id>' {id, em, ent, som}  entrevista apagada: durante 30 dias dá para repor
// Store 'videos' (só neste aparelho): 'som:<id>' {b, tam, dur} · 'fora:<id>' desde quando a entrevista já não existe
// O caminho do ficheiro está em `conta` para js/sync.js o encontrar quando a palavra-passe muda.
import { db } from './db.js';
import { galeriaConta as C } from './sync.js';

export const LIMITE = 150e6, DIAS = 30; // as fotografias têm 600 MB reservados (js/gal-nuvem.js) e a conta tem 1 GB para tudo
const PRAZO = DIAS * 864e5;
const estados = new Map(); // id → {fase: 'le'|'envia'|'wifi'|'conta'|'rede'|'cheio'|'mal', p, mal}
export const estadoSom = (id) => estados.get(id) || null;
const diz = (id, e) => { if (e) estados.set(id, e); else estados.delete(id); window.dispatchEvent(new CustomEvent('fp-som', { detail: id })); };
export const aparelho = () => { let a = localStorage.getItem('fp-aparelho'); if (!a) { a = Math.random().toString(36).slice(2, 10); localStorage.setItem('fp-aparelho', a); } return a; };
const soDados = () => navigator.connection?.type === 'cellular' || !!navigator.connection?.saveData;
const meu = (som) => !!som?.conta && C.pronta() && som.conta.p.startsWith(C.dono() + '/');
const abre = async (som) => meu(som) && C.abre(som.conta.c).then(() => true, () => false);

function tira(f, p) {
  return new Promise((ok) => {
    const w = new Worker(new URL('./her-som-w.js', import.meta.url), { type: 'module' });
    const fim = (r) => { w.terminate(); ok(r); };
    w.onmessage = ({ data }) => { if (data.p !== undefined) p(data.p); else fim(data); };
    w.onerror = () => fim({ mal: 'erro' }); w.postMessage({ f });
  });
}
// O vídeo deste aparelho. No PC é uma referência ao ficheiro, que só se abre com licença.
async function ficheiro(id) {
  const v = await db.get('videos', id).catch(() => null); if (!v) return null; if (v instanceof Blob) return v;
  try { return (await v.handle.queryPermission({ mode: 'read' })) === 'granted' ? await v.handle.getFile() : null; } catch (e) { return null; }
}
export const somLocal = async (id) => (await db.get('videos', 'som:' + id).catch(() => null))?.b || null;

/** O som de uma entrevista: o deste aparelho ou, se não houver, o da conta (fica guardado para a próxima). */
export async function ouve(id) {
  const ja = await somLocal(id); if (ja) return ja;
  const som = await db.get('herois', 'som:' + id); if (!som) return null;
  if (!C.pronta()) throw new Error('Entra na sincronização para ouvires o som.');
  let b; try { b = new Blob([await C.baixa(som.conta.p)], { type: 'audio/webm' }); }
  catch (e) { throw e.name === 'OperationError' ? new Error('O som foi guardado com outra palavra-passe. Abre a app no aparelho que tem o vídeo.') : e; }
  await db.setQuiet('videos', 'som:' + id, { b, tam: som.tam, dur: som.dur }).catch(() => {}); // sem espaço: ouve-se na mesma
  return b;
}

async function envia(id, s) {
  const [som, todos] = [await db.get('herois', 'som:' + id), await db.all('herois')];
  if (som && som.tam === s.tam && await abre(som)) { diz(id); return; }
  if (!C.pronta()) { diz(id, { fase: 'conta' }); return; }
  if (navigator.onLine === false) { diz(id, { fase: 'rede' }); return; }
  if (soDados()) { diz(id, { fase: 'wifi' }); return; }
  const usado = todos.reduce((n, [k, v]) => n + (/^som:/.test(k) && k !== 'som:' + id ? v?.conta?.t || 0 : /^lixo:/.test(k) ? v?.som?.conta?.t || 0 : 0), 0);
  if (usado + s.b.size > LIMITE) { diz(id, { fase: 'cheio' }); return; }
  diz(id, { fase: 'envia' });
  const p = `${C.dono()}/herois-som/${crypto.randomUUID()}`;
  try { await C.poe(p, new Uint8Array(await s.b.arrayBuffer())); } catch (e) { diz(id, { fase: 'rede' }); return; }
  if (!await db.get('herois', 'ent:' + id)) { await C.tira([p]).catch(() => {}); diz(id); return; } // apagada enquanto seguia
  const velho = await db.get('herois', 'som:' + id);
  await db.set('herois', 'som:' + id, { id, conta: { p, t: s.b.size, c: await C.sela(1) }, dur: s.dur, tam: s.tam, em: new Date().toISOString() });
  if (meu(velho) && velho.conta.p !== p) await C.tira([velho.conta.p]).catch(() => {});
  diz(id);
}

// ---------- apagadas ----------
export async function apagaDeVez(id) {
  const l = await db.get('herois', 'lixo:' + id);
  if (l?.som) { if (!meu(l.som)) throw new Error('Entra na sincronização para apagares também o som.'); await C.tira([l.som.conta.p]); }
  await db.del('herois', 'lixo:' + id);
  for (const k of [id, 'som:' + id, 'fora:' + id]) await db.delQuiet('videos', k);
}
export async function repoeEntrevista(id) {
  const l = await db.get('herois', 'lixo:' + id); if (!l) return;
  if (!await db.get('herois', 'ent:' + id)) { await db.set('herois', 'ent:' + id, l.ent); if (l.som) await db.set('herois', 'som:' + id, l.som); }
  await db.del('herois', 'lixo:' + id); await db.delQuiet('videos', 'fora:' + id);
}
async function arruma(m) {
  const agora = Date.now();
  for (const [k, l] of m) if (/^lixo:/.test(k) && l) {
    if (m.has('ent:' + l.id)) await repoeEntrevista(l.id); // voltou, por exemplo de uma cópia de segurança
    else if (agora - new Date(l.em) > PRAZO && navigator.onLine !== false) await apagaDeVez(l.id).catch(() => {});
  }
  // O que está neste aparelho e já não tem entrevista espera o mesmo tempo: pode ter sido apagada noutro aparelho.
  for (const id of new Set((await db.chaves('videos')).map((k) => String(k).replace(/^(som|fora):/, '')))) {
    const f = await db.get('videos', 'fora:' + id);
    if (m.has('ent:' + id)) { if (f) await db.delQuiet('videos', 'fora:' + id); } else if (!f) await db.setQuiet('videos', 'fora:' + id, agora);
    else if (agora - f > PRAZO) for (const k of [id, 'som:' + id, 'fora:' + id]) await db.delQuiet('videos', k);
  }
}

// ---------- ciclo ----------
async function faz() {
  await arruma(new Map(await db.all('herois')));
  const ks = (await db.chaves('videos')).map(String);
  for (const id of new Set(ks.filter((k) => !k.startsWith('fora:')).map((k) => k.replace(/^som:/, '')))) {
    const e = await db.get('herois', 'ent:' + id); if (!e?.ficheiro) continue;
    const som = await db.get('herois', 'som:' + id), tam = e.ficheiro.tam;
    if (som && som.tam === tam && (C.pronta() ? await abre(som) : true)) { diz(id); continue; }
    let s = await db.get('videos', 'som:' + id);
    if (s?.tam !== tam) {
      if (estados.get(id)?.fase === 'mal' && estados.get(id).tam === tam) continue; // não deu nesta abertura: só volta a tentar a pedido
      const f = await ficheiro(id); if (!f || f.size !== tam) continue;
      diz(id, { fase: 'le', p: 0 }); const r = await tira(f, (p) => diz(id, { fase: 'le', p }));
      if (!r.b) { diz(id, { fase: 'mal', mal: r.mal, tam }); if (r.nota) console.warn('som da entrevista:', r.nota); continue; }
      s = { b: r.b, tam, dur: Math.round(r.dur) }; await db.setQuiet('videos', 'som:' + id, s);
    }
    await envia(id, s);
  }
}
let aCorrer = null, outra = false;
/** Uma volta: tira o som dos vídeos deste aparelho que ainda não o têm guardado e envia-o. */
export function voltaSom() {
  if (aCorrer) { outra = true; return aCorrer; }
  aCorrer = (async () => {
    try { do { outra = false; if (navigator.locks) await navigator.locks.request('fp-herois-som', { ifAvailable: true }, (l) => (l ? faz() : null)); else await faz(); } while (outra); }
    catch (e) { console.warn('som das entrevistas', e.message); } finally { aCorrer = null; }
  })();
  return aCorrer;
}
export const tentaOutraVez = (id) => { diz(id); return voltaSom(); };
addEventListener('online', () => voltaSom());
document.addEventListener('visibilitychange', () => { if (!document.hidden) voltaSom(); });
setInterval(() => { if (!document.hidden && [...estados.values()].some((e) => ['conta', 'rede', 'wifi'].includes(e.fase))) voltaSom(); }, 30000);
voltaSom();
