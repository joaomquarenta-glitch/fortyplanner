// Fotografias do telemóvel dentro da secção Fotografia.
// A app Android (android/fotografias) lê-as e entrega-as em 127.0.0.1; aqui guardam-se a ficha, a miniatura e uma cópia de 2048 px.
// Vivem numa base de dados à parte e não vão nas cópias de segurança. Para os outros aparelhos seguem cópias pequenas: js/gal-nuvem.js.
import { AUTO, categorias, acharCasa, lugares } from './gal-arruma.js';
import { olha, cabecas } from './gal-ve.js';

const NOME = 'fortyplanner-galeria';
const RESERVA = 8e9; // espaço que fica sempre livre no telemóvel
let bd;
const abre = () => (bd ||= new Promise((ok, mal) => {
  const r = indexedDB.open(NOME, 1);
  r.onupgradeneeded = () => { for (const s of ['ficha', 'mini', 'grande']) r.result.createObjectStore(s); };
  r.onsuccess = () => { r.result.onversionchange = () => { r.result.close(); bd = null; }; ok(r.result); };
  r.onerror = () => { bd = null; mal(r.error); };
}));
const quer = (r) => new Promise((ok, mal) => { r.onsuccess = () => ok(r.result); r.onerror = () => mal(r.error); });
const ler = async (s, k) => quer((await abre()).transaction(s).objectStore(s).get(k));
export async function escreve(lojas, fn) {
  const t = (await abre()).transaction(lojas, 'readwrite');
  return new Promise((ok, mal) => { t.oncomplete = () => ok(); t.onerror = t.onabort = () => mal(t.error); fn((s) => t.objectStore(s)); });
}

// ---------- o que está guardado ----------
let fichas = null, aLer = null; // Map id → ficha
// Uma só leitura, mesmo que duas partes da app a peçam ao mesmo tempo: com dois mapas, as que chegavam entravam num e viam-se no outro.
export const todasFichas = () => (aLer ||= (async () => { const l = await quer((await abre()).transaction('ficha').objectStore('ficha').getAll()); return (fichas = new Map(l.map((f) => [f.id, f]))); })().catch((e) => { aLer = null; throw e; }));
// Acabadas de apagar, enquanto ainda dá para anular: não se mostram, e só depois se apagam mesmo.
export const ocultas = new Set();
/** As fotografias, já com categorias (cats; cat é a principal) e lugar. O que a pessoa mudou à mão ganha sempre. */
export async function galeria(fora = []) {
  const l = [...(await todasFichas()).values()].filter((f) => !f.off && !ocultas.has(f.id)); const casa = acharCasa(l), cb = await cabecas().catch(() => null);
  return l.map((f) => {
    let cats = f.catm ? [f.catm] : categorias(f, casa, cb).filter((c) => !fora.includes(c)); if (!cats.length) cats = ['outras'];
    return { ...f, gal: true, cats, cat: cats[0], place: f.placem ?? f.terra ?? '', title: f.title || '' };
  });
}
let nuvem = null; export const ligaNuvem = (f) => { nuvem = f; }; // as que vieram de outro aparelho: a imagem só se vai buscar quando é precisa
export const mini = async (id) => (await ler('mini', id)) || (nuvem ? nuvem(id) : null);
export const grande = async (id) => (await ler('grande', id)) || mini(id);
const mexeu = () => window.dispatchEvent(new CustomEvent('fp-gal-mexeu'));
export async function muda(id, m) { const f = (await todasFichas()).get(id); if (!f) return; Object.assign(f, m, { ed: Date.now() }); await escreve(['ficha'], (s) => s('ficha').put(f, id)); mexeu(); }
/** Põe várias fotografias numa categoria (null: volta a escolher a app). Fica assim para sempre: a app não lhes torna a mexer. */
export async function mudaCats(pares) { const t = await todasFichas(); const l = pares.map(([id, c]) => { const f = t.get(id); if (f) { if (c) f.catm = c; else delete f.catm; f.ed = Date.now(); } return f; }).filter(Boolean); await escreve(['ficha'], (s) => l.forEach((f) => s('ficha').put(f, f.id))); mexeu(); }
// Fica a marca de apagada, para não voltar na passagem seguinte. Ou se apagam todas, ou nenhuma.
export async function apaga(ids) {
  const t = await todasFichas(), l = [].concat(ids).filter((id) => t.has(id)).map((id) => { const { k, p, t: b, s } = t.get(id); return { id, off: true, ed: Date.now(), ...(s ? { k, p, t: b, s } : {}) }; }), antes = l.map((f) => t.get(f.id)); if (!l.length) return;
  l.forEach((f) => t.set(f.id, f)); // já aqui: o reconhecimento e a passagem, se estiverem a correr, deixam de lhes mexer
  try { await escreve(['ficha', 'mini', 'grande'], (s) => l.forEach((f) => { s('ficha').put(f, f.id); s('mini').delete(f.id); s('grande').delete(f.id); })); } catch (e) { antes.forEach((f) => t.set(f.id, f)); throw e; }
  mexeu();
}
export { AUTO };

// ---------- ver o que está em cada fotografia ----------
let aVer = false, abertaAgora = null; let olhar = null; // {fase: modelo|ver|espera|erro, n, total}
export const visao = () => olhar;
/** Vê as fotografias que ainda não foram vistas, uma a uma, enquanto a Fotografia está aberta. Continua de onde ficou. */
export async function ve(aqui, comDados, outraVez) {
  abertaAgora = aqui; // quem saiu da Fotografia e voltou continua o mesmo trabalho
  if (aVer || (olhar?.fase === 'erro' && !outraVez)) return;
  aVer = true;
  const avisa = (o, novas) => { olhar = o; window.dispatchEvent(new CustomEvent('fp-galeria', { detail: { novas: !!novas } })); };
  const falta = async () => [...(await todasFichas()).values()].filter((f) => !f.off && !f.nu && !f.v && !f.vf).sort((a, b) => b.date.localeCompare(a.date));
  let luz = null; const acende = async () => { try { if (!document.hidden) luz = await navigator.wakeLock.request('screen'); } catch (e) { /* sem suporte */ } };
  let n = 0, pinta = Date.now() + 5000;
  try {
    for (;;) { // no fim, vê se chegaram mais entretanto
      const l = await falta(); if (!l.length) { avisa(null, n > 0); break; }
      const n0 = n + l.length; olhar = { fase: 'modelo', n: 0, total: n0 };
      const r = await olha(l, {
        aqui: () => abertaAgora(), comDados, mini,
        modelo: (p) => avisa({ fase: 'modelo', n: p, total: 1 }),
        guarda: async (vs) => {
          const boas = vs.filter(([f]) => !f.off && fichas.get(f.id) === f); boas.forEach(([f, v]) => { if (v) f.v = v; else f.vf = 1; });
          await escreve(['ficha'], (s) => boas.forEach(([f]) => s('ficha').put(f, f.id)));
          if (!n) acende(); n += vs.length; const ja = Date.now() > pinta; if (ja) pinta = Date.now() + 20000; avisa({ fase: 'ver', n, total: n0 }, ja);
        }
      });
      if (r !== 'feito') { avisa(r === 'dados' ? { fase: 'espera' } : null, n > 0); break; }
    }
  } catch (e) { console.warn('ver', e); avisa({ fase: 'erro' }, n > 0); } finally { aVer = false; luz?.release?.().catch?.(() => {}); }
}

// ---------- a passagem ----------
export const naAndroid = () => /Android/i.test(navigator.userAgent);
export const temApp = () => localStorage.getItem('fp-gal-app') === '1';
const APK = 'app/forty-fotografias.apk';
export const ligacaoApp = () => (temApp() ? `intent://galeria#Intent;scheme=fortyfotos;package=pt.fortyplanner.fotografias;S.browser_fallback_url=${encodeURIComponent(new URL(APK, location.href.split(/[?#]/)[0]).href)};end` : APK);

// ---------- as novas entram sozinhas ----------
// Uma página não consegue ler a galeria do telemóvel: quem lê é a app Android, e o Chrome só a deixa abrir com um toque da pessoa.
// Por isso, o toque que abre a Fotografia serve também para ir buscar as novas, quando se esteve fora do FortyPlanner desde a última vez.
let voltou = Date.now(), saiuEm = 0;
document.addEventListener('visibilitychange', () => { if (document.hidden) saiuEm = Date.now(); else if (saiuEm && Date.now() - saiuEm > 5000) voltou = Date.now(); });
const vez = (k) => Number(localStorage.getItem(k)) || 0;
export const podeSozinha = () => naAndroid() && temApp() && !olhar && !(passo && passo.fase !== 'feito') && !!navigator.userActivation?.isActive && navigator.onLine !== false
  && Date.now() - vez('fp-gal-ult') > 120000 && voltou > vez('fp-gal-ult') && Date.now() - vez('fp-gal-falta') > 864e5;
/** Abre a app Android, que volta aqui com ?galeria=porta-código. «onde» é o sítio da Fotografia em que se estava. */
export function vaiBuscar(onde) {
  localStorage.setItem('fp-gal-ult', Date.now()); localStorage.setItem('fp-gal-volta', JSON.stringify({ t: Date.now(), onde }));
  // Se a app já não estiver instalada, o Chrome vem para esta ligação em vez de descarregar o ficheiro sem ninguém pedir.
  location.href = `intent://galeria#Intent;scheme=fortyfotos;package=pt.fortyplanner.fotografias;S.browser_fallback_url=${encodeURIComponent(new URL('./?galeria=falta#/fotografia', location.href.split(/[?#]/)[0]).href)};end`;
}
/** O sítio onde se estava, se foi a Fotografia a ir buscar as novas sozinha. */
export function deVolta() { let v = null; try { v = JSON.parse(localStorage.getItem('fp-gal-volta')); } catch (e) { /* nada */ } localStorage.removeItem('fp-gal-volta'); return v && Date.now() - v.t < 60000 ? v.onde || {} : null; }
export const semApp = () => localStorage.setItem('fp-gal-falta', Date.now());

let passo = null; // {fase: lista|mini|grande|feito|erro, n, total, novas, mal, cheio, auto}
export const passagem = () => passo;
export const esquece = () => { passo = null; };
const diz = (p, novas) => { passo = { ...passo, ...p }; window.dispatchEvent(new CustomEvent('fp-galeria', { detail: { novas: !!novas } })); };

const DATA = /^(19|20)\d\d-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])/;
/** Data e hora: a da máquina; senão, a que vem no nome do ficheiro (WhatsApp e outras); senão, a do telemóvel. */
export function quando(x, exif) {
  if (DATA.test(exif || '')) return [exif.slice(0, 10), exif.slice(11, 16)];
  if (DATA.test(x.t || '')) return [x.t.slice(0, 10), x.t.slice(11, 16)];
  const m = String(x.n || '').match(/(?:^|\D)((?:19|20)\d\d)[-_.]?(\d\d)[-_.]?(\d\d)(?!\d)(?:[-_. T]+(\d\d)[-_.h]?(\d\d))?/); const d = m && `${m[1]}-${m[2]}-${m[3]}`;
  if (m && DATA.test(d) && d <= (x.m || '9')) return [d, m[4] < 24 && m[5] < 60 && /^\d\d$/.test(m[4]) ? `${m[4]}:${m[5]}` : ''];
  return DATA.test(x.m || '') ? [x.m.slice(0, 10), x.m.slice(11, 16)] : ['', ''];
}
// Quatro bytes com o tamanho do cabeçalho, o cabeçalho em JSON e as imagens a seguir.
function parte(buf) {
  const n = new DataView(buf).getUint32(0); const cab = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))); let o = 4 + n;
  return cab.map((c) => { const b = c.n ? new Blob([new Uint8Array(buf, o, c.n)], { type: 'image/jpeg' }) : null; o += c.n; return { ...c, b }; });
}
const lotes = (l, n) => Array.from({ length: Math.ceil(l.length / n) }, (_, i) => l.slice(i * n, i * n + n));

/** A app abriu esta página com ?galeria=porta-código. Primeiro chegam todas em pequeno, já arrumadas; depois, as cópias para ecrã inteiro. */
export async function recebe(ligacao, auto = false) {
  if (passo && ['lista', 'mini', 'grande'].includes(passo.fase)) return;
  const [porta, codigo] = ligacao.split('-'); let luz = null; passo = null;
  const pede = async (q, vezes = 3) => {
    for (let i = 1; ; i++) {
      try { const r = await fetch(`http://127.0.0.1:${porta}/${codigo}/galeria/${q}`, { cache: 'no-store', credentials: 'omit', targetAddressSpace: 'loopback' }); if (!r.ok) throw new Error(r.status); return r; } catch (e) { if (i >= vezes) throw e; await new Promise((k) => setTimeout(k, 400 * i)); }
    }
  };
  // O ecrã fica aceso: apagado, o Chrome para a passagem.
  const acende = async () => { try { if (!document.hidden) luz = await navigator.wakeLock.request('screen'); } catch (e) { /* sem suporte */ } };
  document.addEventListener('visibilitychange', acende);
  try {
    diz({ fase: 'lista', n: 0, total: 0, novas: 0, mal: 0, cheio: false, auto }); acende();
    const l = await (await pede('lista')).json(); localStorage.setItem('fp-gal-app', '1'); localStorage.setItem('fp-gal-ult', Date.now());
    const tem = await todasFichas(); const xs = [], vistos = new Set(), porId = new Map();
    for (const x of l.fotos) { if (!Number.isInteger(x.i)) continue; const id = `${x.n}|${x.s}`; if (vistos.has(id)) continue; vistos.add(id); porId.set(id, x.i); if (!tem.has(id)) xs.push({ ...x, id }); }
    const terra = xs.length ? await lugares().catch(() => null) : null;
    diz({ fase: 'mini', total: xs.length });
    let proxima = Date.now() + 3000;
    // Enquanto um lote é guardado, o seguinte já vem a caminho.
    const corre = async (ls, q, guarda) => { let prox = ls.length ? pede(q(ls[0])).then((r) => r.arrayBuffer()) : null; prox?.catch(() => {}); for (let i = 0; i < ls.length; i++) { const buf = await prox; if (passo.cheio) break; prox = ls[i + 1] ? pede(q(ls[i + 1])).then((r) => r.arrayBuffer()) : null; prox?.catch(() => {}); await guarda(parte(buf), ls[i]); } };
    await corre(lotes(xs, 24), (g) => 'minis/' + g.map((x) => x.i).join('-'), async (ps, g) => {
      const boas = [];
      for (const p of ps) {
        const x = g.find((y) => y.i === p.i); if (!x || tem.has(x.id)) continue; if (!p.b) { passo.mal++; continue; }
        const [date, time] = quando(x, p.d); if (!date) { passo.mal++; continue; }
        const f = { id: x.id, date, time, nome: x.n, pasta: x.p, e: p.e || [] }; if (p.la != null && p.lo != null) { f.la = p.la; f.lo = p.lo; const t = terra && terra(p.la, p.lo); if (t) [f.terra, f.pais] = t; }
        boas.push([f, p.b]);
      }
      await escreve(['ficha', 'mini'], (s) => boas.forEach(([f, b]) => { s('ficha').put(f, f.id); s('mini').put(b, f.id); })); boas.forEach(([f]) => tem.set(f.id, f));
      const pinta = Date.now() > proxima; if (pinta) proxima = Date.now() + 20000; diz({ n: passo.n + g.length, novas: passo.novas + boas.length }, pinta);
    });
    // Cópias grandes, das mais recentes para as mais antigas, sem encher o telemóvel.
    const falta = [...tem.values()].filter((f) => !f.off && !f.g && porId.has(f.id)).sort((a, b) => b.date.localeCompare(a.date)); const est = (await navigator.storage?.estimate?.().catch(() => null)) || {};
    let resta = Math.min((l.livre || 0) - RESERVA, (est.quota || Infinity) - (est.usage || 0) - 5e8);
    diz({ fase: 'grande', n: 0, total: falta.length, cheio: falta.length > 0 && resta <= 0 }, true);
    if (!passo.cheio) await corre(lotes(falta, 6), (g) => 'grandes/' + g.map((f) => porId.get(f.id)).join('-'), async (ps, g) => {
      const boas = ps.map((p) => [g.find((f) => porId.get(f.id) === p.i), p]).filter(([f, p]) => f && p.b && !tem.get(f.id).off);
      boas.forEach(([f, p]) => { delete f.nu; f.g = 1; f.w = p.w; f.h = p.h; resta -= p.b.size; });
      await escreve(['ficha', 'grande'], (s) => boas.forEach(([f, p]) => { s('ficha').put(f, f.id); s('grande').put(p.b, f.id); }));
      diz({ n: passo.n + g.length, cheio: resta <= 0 && passo.n + g.length < falta.length });
    });
    await pede('fim', 1).catch(() => {});
    localStorage.setItem('fp-gal-ult', Date.now()); const novas = passo.novas; if (auto && !novas) { passo = null; window.dispatchEvent(new CustomEvent('fp-galeria', { detail: { novas: false } })); } else diz({ fase: 'feito' }, true);
  } catch (e) { console.warn('galeria', e); diz({ fase: 'erro' }, true); } finally { document.removeEventListener('visibilitychange', acende); luz?.release?.().catch?.(() => {}); }
}
