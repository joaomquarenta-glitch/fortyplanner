// Stremio: ligação à conta e leitura da biblioteca. A palavra-passe vai só para api.strem.io e nunca é guardada.
// Fica a chave de sessão, em settings 'ligacao:stremio' {authKey, email}: segue cifrada com a conta para os outros aparelhos,
// por isso liga-se uma vez e ficam todos ligados. Não entra nas cópias de segurança (db.js).
// Em localStorage 'fp-stremio' {authKey, email, at, comum} fica a deste aparelho, com a hora da última leitura.
import { db } from './db.js';
import { syncNow } from './sync.js';

const API = 'https://api.strem.io/api/';
const LS = 'fp-stremio', CHAVE = 'ligacao:stremio';
export const VALE = 10 * 60e3; // de quanto em quanto tempo se volta a ler a biblioteca
const url = (u) => (typeof u === 'string' && /^https:\/\/[^\s"'()<>\\]+$/.test(u) ? u : '');
const p2 = (n) => String(n).padStart(2, '0');
const diaK = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
const mesK = (v) => { const d = v ? new Date(v) : new Date(); return diaK(isNaN(d) ? new Date() : d).slice(0, 7); };

export function conta() { try { return JSON.parse(localStorage.getItem(LS) || 'null'); } catch (e) { return null; } }
const poe = (c) => (c ? localStorage.setItem(LS, JSON.stringify(c)) : localStorage.removeItem(LS));
async function api(metodo, body) {
  let r;
  try { r = await fetch(API + metodo, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); } catch (e) { throw new Error('rede'); }
  let d = null; try { d = await r.json(); } catch (e) { /* resposta vazia */ }
  if (d && d.error) { const m = String(d.error.message || d.error); const err = new Error(/session/i.test(m) ? 'sessao' : /facebook/i.test(m) ? 'facebook' : /password|passw/i.test(m) ? 'pass' : /user|email|not found/i.test(m) ? 'user' : m); throw err; }
  if (!r.ok || !d) throw new Error('rede');
  return d.result;
}
// ---------- a mesma ligação em todos os aparelhos ----------
/** Põe este aparelho de acordo com o que veio dos outros: ligado, com outra sessão, ou desligado. */
export async function acertaLigacao() {
  const c = conta(), s = await db.get('settings', CHAVE);
  if (s?.authKey) { if (c?.authKey !== s.authKey) poe({ ...s, at: 0, comum: 1 }); else if (!c.comum) poe({ ...c, comum: 1 }); return; }
  if (!c) return;
  if (c.comum) { poe(null); return; } // desligou-se noutro aparelho
  await db.set('settings', CHAVE, { authKey: c.authKey, email: c.email }); // ligado antes de haver partilha
  poe({ ...c, comum: 1 });
}
export async function stremioLogin(email, password) {
  const res = await api('login', { type: 'Login', email, password, facebook: false });
  if (!res || !res.authKey) throw new Error('user');
  const s = { authKey: res.authKey, email: res.user?.email || email };
  await db.set('settings', CHAVE, s); poe({ ...s, at: 0, comum: 1 });
}
export async function stremioLogout() {
  const c = conta(); poe(null); await db.del('settings', CHAVE);
  if (c?.authKey) { try { await api('logout', { type: 'Logout', authKey: c.authKey }); } catch (e) { /* já saiu */ } }
}
async function biblioteca(authKey) {
  const r = await api('datastoreGet', { type: 'DatastoreGet', authKey, collection: 'libraryItem', ids: [], all: true });
  return Array.isArray(r) ? r : [];
}

// Junta um item do Stremio ao registo local, sem perder a nota, as notas, o estado escolhido nem a ficha.
function junta(raw, old) {
  const s = raw.state || {};
  const iso = (v) => (v ? new Date(v).toISOString() : null);
  const novo = {
    id: raw._id, type: raw.type === 'series' ? 'series' : 'movie', name: raw.name || old?.name || '',
    poster: url(raw.poster) || old?.poster || '',
    lastWatched: iso(s.lastWatched) || old?.lastWatched || null, ctime: iso(raw._ctime) || old?.ctime || null,
    overall: Number(s.overallTimeWatched) || 0, offset: Number(s.timeOffset) || 0, duration: Number(s.duration) || 0,
    times: Number(s.timesWatched) || 0, flagged: Number(s.flaggedWatched) || 0,
    season: Number(s.season) || 0, episode: Number(s.episode) || 0, videoId: s.video_id || s.videoId || null,
    removed: !!raw.removed, temp: !!raw.temp, fonte: 'stremio', mt: raw._mtime || old?.mt || null
  };
  const hist = { ...(old?.hist || {}) };
  const delta = novo.overall - (old?.overall || 0);
  if (delta > 0) { const k = mesK(novo.lastWatched || novo.ctime); hist[k] = (hist[k] || 0) + delta; }
  // Dias em que se viu alguma coisa (o Stremio só guarda o último): a Revisão precisa deles.
  const dias = [...new Set([...(old?.dias || []), ...[old?.lastWatched, delta > 0 ? novo.lastWatched : null].filter(Boolean).map((d) => diaK(new Date(d)))])].sort().slice(-400);
  return { estado: null, nota: 0, notas: '', ...(old || {}), ...novo, hist, dias };
}
const mesmo = (a, b) => ['name', 'poster', 'lastWatched', 'overall', 'offset', 'duration', 'times', 'flagged', 'season', 'episode', 'removed', 'temp'].every((k) => a?.[k] === b?.[k]);

// Uma conta que não responde não pode prender o Stremio.
const emDia = () => Promise.race([syncNow(), new Promise((r) => setTimeout(r, 15000))]);
let aLer = null;
/** Lê a biblioteca e guarda o que mudou. Devolve quantos títulos mudaram. Erros: 'sessao' (é preciso ligar outra vez) e 'rede'. */
export function atualizaStremio() { if (!aLer) aLer = le().finally(() => { aLer = null; }); return aLer; }
async function le(repete = true) {
  await emDia(); await acertaLigacao(); // primeiro o que os outros aparelhos já sabem: nada se conta duas vezes nem se escreve por cima
  const c = conta(); if (!c) return 0;
  let itens;
  try { itens = await biblioteca(c.authKey); } catch (e) {
    if (e.message !== 'sessao') throw e;
    await emDia(); const s = await db.get('settings', CHAVE);
    if (repete && s?.authKey && s.authKey !== c.authKey) return le(false); // já se ligou outra vez noutro aparelho
    if (conta()?.authKey === c.authKey) { poe(null); await db.del('settings', CHAVE); }
    throw e;
  }
  const porId = new Map((await db.all('cinema')).filter(([k]) => String(k).startsWith('sv:')).map(([, x]) => [x.id, x])); let mud = 0;
  const igual = (raw, x) => x && ((x.fonte === 'stremio' && mesmo(x, junta(raw, x))) || (x.mt && raw._mtime && raw._mtime < x.mt)); // ou outro aparelho já leu uma versão mais nova
  for (const raw of itens) {
    if (!raw || !raw._id || !/^(movie|series)$/.test(raw.type) || igual(raw, porId.get(raw._id))) continue;
    const x = await db.get('cinema', 'sv:' + raw._id); if (igual(raw, x)) continue; // pode ter mudado entretanto
    await db.set('cinema', 'sv:' + raw._id, junta(raw, x)); mud++;
  }
  const d = conta(); if (d?.authKey === c.authKey) poe({ ...d, at: Date.now() });
  return mud;
}

// Com a app à vista, o que se viu no Stremio entra sozinho, em qualquer secção.
let tentou = 0;
export async function stremioSozinho() {
  if (document.hidden || navigator.onLine === false) return;
  await acertaLigacao(); const c = conta();
  if (!c || Date.now() - (c.at || 0) < VALE || Date.now() - tentou < 60000) return;
  tentou = Date.now();
  try { if (await atualizaStremio()) window.dispatchEvent(new CustomEvent('fp-sync', { detail: { stores: ['cinema'] } })); } catch (e) { /* tenta mais tarde; a secção avisa */ }
}
