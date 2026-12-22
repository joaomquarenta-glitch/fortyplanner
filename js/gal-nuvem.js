// As fotografias do telemóvel também nos outros aparelhos.
// O telemóvel envia pelo Wi-Fi uma cópia pequena de cada uma, das mais recentes para as mais antigas, cifrada com a chave da conta.
// Os outros aparelhos recebem primeiro as fichas (data, lugar, categorias) e só vão buscar cada imagem quando ela aparece no ecrã.
// Na conta: uma linha por fotografia em planner_galeria e a imagem no bucket planner, pasta galeria.
//
// Na ficha: k = nome na conta, p = 1 se a cópia lá está, t = bytes dela, ed = quando a pessoa mexeu, s = o que a conta já sabe, nu = 1 se veio da conta.
import { galeriaConta as C } from './sync.js';
import { todasFichas, escreve, mini, grande, ligaNuvem, passagem } from './galeria.js';

const LIMITE = 6e8; // a conta grátis tem 1 GB para tudo; o resto da app precisa do seu espaço
const DA_PESSOA = ['catm', 'fav', 'title', 'placem', 'pais', 'date', 'time'];
const marca = (f) => `${f.ed || 0}|${f.v ? 1 : f.vf ? 2 : 0}|${f.off ? 1 : 0}`;
const avisa = (novas) => window.dispatchEvent(new CustomEvent('fp-galeria', { detail: { novas: !!novas } }));
const b64 = (a) => { let s = ''; const u = new Uint8Array(a.buffer, a.byteOffset, a.byteLength); for (const x of u) s += String.fromCharCode(x); return btoa(s); };
const deB64 = (s) => new Int8Array(Uint8Array.from(atob(s), (c) => c.charCodeAt(0)).buffer);
// O nome na conta não diz nada sobre a fotografia.
async function nome(id) { const h = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(C.dono() + '|' + id))); return [...h.subarray(0, 16)].map((x) => x.toString(16).padStart(2, '0')).join(''); }
const caminho = (k) => `${C.dono()}/galeria/${k}`;
const maisNovas = (a, b) => b.date.localeCompare(a.date) || String(b.time || '').localeCompare(String(a.time || ''));

async function linha(f) {
  if (f.off) return { key: f.k, value: { c: await C.sela({ v: { id: f.id, off: true, ed: f.ed }, files: [] }) }, deleted: false };
  const { g, s, k, p, nu, mi, v, ...x } = f; if (v) x.v64 = b64(v);
  return { key: f.k, value: { c: await C.sela({ v: x, files: [{ p: caminho(f.k), t: 'image/webp' }] }) }, deleted: false };
}

// ---------- receber ----------
async function puxa() {
  const cursor = await C.ate(); let de = new Date(new Date(cursor || 0).getTime() - 5000).toISOString(), visto = cursor || ''; let mudou = 0, primeira = true;
  const t = await todasFichas(); const porK = new Map(); for (const f of t.values()) if (f.k) porK.set(f.k, f);
  for (;;) {
    const ls = await C.linhas(de); const poe = [], tira = [], tiraImg = [];
    for (const r of ls) {
      if (r.server_at > visto) visto = r.server_at;
      if (r.deleted) { const f = porK.get(r.key); if (f?.nu && !f.off) { t.delete(f.id); porK.delete(r.key); tira.push(f.id); mudou++; } continue; } // já não cabia na conta
      const d = await C.abre(r.value.c), { v64, ...v } = d.v; if (v64) v.v = deB64(v64);
      const f = t.get(v.id), sabe = marca(v);
      if (f && f.s === sabe && f.k === r.key && (f.off || f.p)) continue;
      let n;
      if (v.off) { n = { id: v.id, off: true, ed: v.ed }; if (!f?.off) { tiraImg.push(v.id); mudou++; } } else if (!f) { n = { ...v, nu: 1, p: 1 }; mudou++; } else {
        n = f; if (!f.off) {
          if ((v.ed || 0) > (f.ed || 0)) { for (const c of DA_PESSOA) if (v[c] === undefined) delete f[c]; else f[c] = v[c]; f.ed = v.ed; mudou++; }
          if (!f.v && v.v) { f.v = v.v; delete f.vf; mudou++; } else if (!f.v && v.vf) f.vf = v.vf;
        }
        f.p = 1; f.t = v.t;
      }
      n.k = r.key; n.s = sabe; t.set(n.id, n); porK.set(n.k, n); poe.push(n);
    }
    if (poe.length || tira.length) await escreve(['ficha', 'mini', 'grande'], (s) => { poe.forEach((f) => s('ficha').put(f, f.id)); tira.forEach((id) => s('ficha').delete(id)); [...tira, ...tiraImg].forEach((id) => { s('mini').delete(id); s('grande').delete(id); }); });
    if (primeira && mudou) avisa(true); primeira = false;
    const ult = ls.length ? ls[ls.length - 1].server_at : de; if (ls.length < 300 || ult === de) break; de = ult;
  }
  if (visto && visto !== cursor) await C.poeAte(visto);
  if (mudou) avisa(true);
}

// ---------- enviar ----------
let envio = null; // {n, total, espera, cheio}
export const envioNuvem = () => envio;
const estado = (e) => { const a = JSON.stringify(envio); envio = e; if (JSON.stringify(e) !== a) avisa(false); };

// O que mudou em fotografias que já lá estão: categorias, título, apagadas…
async function fichasMudadas() {
  const t = await todasFichas(); const l = [...t.values()].filter((f) => f.s && f.k && f.s !== marca(f));
  for (let i = 0; i < l.length; i += 100) {
    const g = l.slice(i, i + 100).map((f) => [f, marca(f)]); await C.envia(await Promise.all(g.map(([f]) => linha(f))));
    const fora = g.filter(([f]) => f.off && f.p); if (fora.length) await C.tira(fora.map(([f]) => caminho(f.k)));
    fora.forEach(([f]) => { delete f.p; delete f.t; }); await guarda(t, g);
  }
}
// Se a ficha foi trocada entretanto (apagada a meio), a nova fica a saber o que a conta tem, e a diferença segue na volta seguinte.
async function guarda(t, g) {
  const l = g.map(([f, m]) => { const a = t.get(f.id) || f; a.k = f.k; a.s = m; if (f.p && a !== f) { a.p = f.p; a.t = f.t; } return a; });
  await escreve(['ficha'], (s) => l.forEach((f) => s('ficha').put(f, f.id)));
}
async function encolhe(b, lado, q) {
  const im = await createImageBitmap(b); const e = Math.min(1, lado / Math.max(im.width, im.height)); const c = new OffscreenCanvas(Math.max(1, Math.round(im.width * e)), Math.max(1, Math.round(im.height * e)));
  const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, c.width, c.height); im.close(); return c.convertToBlob({ type: 'image/webp', quality: q });
}
const soDados = () => navigator.connection?.type === 'cellular' || !!navigator.connection?.saveData;

/** Envia imagens durante uns 30 segundos. Devolve true se ainda faltam. */
async function imagens() {
  const t = await todasFichas(), vivas = [...t.values()].filter((f) => !f.off); const la = vivas.filter((f) => f.p).sort(maisNovas); const falta = vivas.filter((f) => !f.p && !f.nu && !f.mi).sort(maisNovas);
  if (!falta.length || ['lista', 'mini', 'grande'].includes(passagem()?.fase)) { if (!falta.length) estado(null); return false; } // as que estão a chegar do telemóvel seguem no fim
  if (soDados()) { estado({ n: la.length, total: vivas.length, espera: true }); return false; }
  let usado = la.reduce((n, f) => n + (f.t || 0), 0), cheio = false; const fim = Date.now() + 30000, muitas = vivas.length > 4000; let i = 0, feitas = la.length;
  while (i < falta.length && !cheio && Date.now() < fim && !document.hidden) {
    const g = falta.slice(i, i += 6); const antiga = la[la.length - 1];
    if (usado > LIMITE * 0.998 && !(antiga && maisNovas(antiga, g[0]) > 0)) { cheio = true; break; }
    estado({ n: feitas, total: vivas.length });
    const pron = (await Promise.all(g.map(async (f) => {
      const b = await grande(f.id); let c; try { c = await encolhe(b, muitas ? 800 : 1280, muitas ? 0.66 : 0.72); } catch (e) { f.mi = 1; await escreve(['ficha'], (s) => s('ficha').put(f, f.id)); return null; } // imagem que não abre
      return [f, new Uint8Array(await c.arrayBuffer())];
    }))).filter(Boolean);
    const vao = [], saem = [];
    for (const [f, b] of pron) {
      while (usado + b.length > LIMITE && la.length && maisNovas(la[la.length - 1], f) > 0) { const v = la.pop(); usado -= v.t || 0; saem.push(v); }
      if (usado + b.length > LIMITE) { cheio = true; break; }
      usado += b.length; vao.push([f, b]);
    }
    if (saem.length) { // cede o lugar às mais recentes
      await C.envia(saem.map((f) => ({ key: f.k, value: null, deleted: true }))); await C.tira(saem.map((f) => caminho(f.k)));
      saem.forEach((f) => { delete f.p; delete f.t; delete f.s; }); await escreve(['ficha'], (s) => saem.forEach((f) => s('ficha').put(f, f.id))); feitas -= saem.length;
    }
    await Promise.all(vao.map(async ([f, b]) => { f.k = await nome(f.id); await C.poe(caminho(f.k), b); }));
    if (!vao.length) continue;
    const m = vao.map(([f, b]) => { f.t = b.length; return [f, marca(f)]; }); await C.envia(await Promise.all(m.map(([f]) => linha(f))));
    m.forEach(([f]) => { f.p = 1; }); await guarda(t, m); la.push(...m.map(([f]) => f)); la.sort(maisNovas); feitas += m.length;
  }
  const resta = !cheio && i < falta.length; estado(cheio ? { n: feitas, total: vivas.length, cheio: true } : resta ? { n: feitas, total: vivas.length } : null);
  return resta;
}

// ---------- ir buscar uma imagem ----------
const aVir = new Map();
ligaNuvem((id) => {
  if (!aVir.has(id)) aVir.set(id, (async () => {
    const f = (await todasFichas()).get(id); if (!f?.p || f.off || !C.pronta()) return null;
    const b = new Blob([await C.baixa(caminho(f.k))], { type: 'image/webp' });
    if (!f.off) await escreve(['mini'], (s) => s('mini').put(b, id)).catch(() => {}); // sem espaço: vê-se na mesma
    return b;
  })().finally(() => aVir.delete(id)));
  return aVir.get(id);
});

// ---------- ciclo ----------
// Entrou-se com outra conta: nessa, ainda não está nada.
async function outraConta() {
  const d = C.dono(); if (localStorage.getItem('fp-gal-dono') === d) return;
  const l = [...(await todasFichas()).values()].filter((f) => f.k && !f.nu); l.forEach((f) => { delete f.k; delete f.p; delete f.t; delete f.s; });
  if (l.length) await escreve(['ficha'], (s) => l.forEach((f) => s('ficha').put(f, f.id)));
  localStorage.setItem('fp-gal-dono', d);
}
let aCorrer = null, outra = false, ultima = 0, relogio = 0;
/** Uma volta: recebe, envia o que mudou e, com Wi-Fi, mais algumas imagens. */
export function voltaNuvem() {
  if (!C.pronta() || navigator.onLine === false) return Promise.resolve();
  if (aCorrer) { outra = true; return aCorrer; }
  ultima = Date.now(); let resta = false;
  const faz = async () => { await outraConta(); await puxa(); await fichasMudadas(); resta = await imagens(); };
  aCorrer = (async () => {
    try { if (navigator.locks) await navigator.locks.request('fp-galeria-nuvem', { ifAvailable: true }, (l) => (l ? faz() : null)); else await faz(); } catch (e) { resta = false; console.warn('galeria na conta', e.message); } // tenta outra vez na volta seguinte
    finally { aCorrer = null; if (resta || outra) { outra = false; daqui(resta ? 200 : 1500); } }
  })();
  return aCorrer;
}
const daqui = (ms) => { clearTimeout(relogio); relogio = setTimeout(() => { if (!document.hidden) voltaNuvem(); }, ms); };
addEventListener('fp-gal-mexeu', () => daqui(1500));
addEventListener('online', () => daqui(2000));
document.addEventListener('visibilitychange', () => { if (!document.hidden) daqui(1500); });
// Com a Fotografia aberta, de 15 em 15 segundos; nas outras secções, de minuto a minuto.
setInterval(() => { if (!document.hidden && !aCorrer && Date.now() - ultima > (/^#\/fotografia/.test(location.hash) ? 14000 : 58000)) voltaNuvem(); }, 5000);
daqui(1000);
