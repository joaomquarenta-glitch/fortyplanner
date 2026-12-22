// Ver o que está em cada fotografia, sem sair do telemóvel: o modelo CLIP ViT-B/32 (OpenAI, licença MIT) corre aqui, em ve/.
// Devolve 512 números por fotografia, que ficam na ficha. As categorias saem deles em gal-arruma.js, com os pesos de ve/categorias.json:
// melhorar as categorias não obriga a ver tudo outra vez. Como os pesos foram feitos e medidos: tools/ve/.
const aqui = (f) => new URL('../ve/' + f, import.meta.url).href;
let cab = null;
export const cabecas = () => (cab ||= fetch(aqui('categorias.json')).then((r) => { if (!r.ok) throw new Error('categorias ' + r.status); return r.json(); }).then((j) => j.categorias).catch((e) => { cab = null; throw e; }));

const PARTES = ['modelo-1.bin', 'modelo-2.bin'].map(aqui), GUARDA = 'fortyplanner-ve-1';
const guardado = async () => { try { const c = await caches.open(GUARDA); return (await Promise.all(PARTES.map((p) => c.match(p)))).every(Boolean); } catch (e) { return false; } };
async function modelo(diz) {
  const c = await caches.open(GUARDA).catch(() => null); const bs = []; let lido = 0; const TOTAL = 1e8;
  for (const p of PARTES) {
    let r = c && await c.match(p);
    if (!r) {
      r = await fetch(p, { cache: 'no-store' }); if (!r.ok) throw new Error('modelo ' + r.status);
      const ls = [], rd = r.body.getReader(); let t = 0;
      for (;;) { const { done, value } = await rd.read(); if (done) break; ls.push(value); lido += value.length; if (Date.now() - t > 400) { t = Date.now(); diz(Math.min(.99, lido / TOTAL)); } }
      const b = new Blob(ls); if (c) await c.put(p, new Response(b, { headers: { 'content-type': 'application/octet-stream' } })).catch(() => {}); bs.push(b);
    } else { const b = await r.blob(); lido += b.size; bs.push(b); }
  }
  return new Blob(bs).arrayBuffer();
}

/** Vê as fotografias `l`, dos mais recentes para os mais antigos. `aqui()` diz se a página continua aberta. Devolve 'feito', 'saiu' ou 'dados'. */
export async function olha(l, { aqui: aberta, comDados, mini, modelo: diz, guarda }) {
  // O modelo tem 100 MB: a primeira vez espera pelo Wi-Fi.
  if (!comDados && navigator.connection?.type === 'cellular' && !(await guardado())) return 'dados';
  const m = await modelo(diz); if (!aberta()) return 'saiu';
  // Dois a trabalhar ao mesmo tempo só nos aparelhos que aguentam.
  const quantos = (navigator.hardwareConcurrency || 2) >= 6 && (navigator.deviceMemory || 4) >= 8 ? 2 : 1;
  const ws = Array.from({ length: quantos }, () => new Worker(new URL('./gal-ve-w.js', import.meta.url), { type: 'module' }));
  try {
    const pede = (w, x, t) => new Promise((ok, mal) => { w.onmessage = (e) => (e.data.erro ? mal(new Error(e.data.erro)) : ok(e.data)); w.onerror = (e) => mal(new Error(e.message || 'worker')); w.postMessage(x, t || []); });
    await Promise.all(ws.map((w, i) => { const b = i < ws.length - 1 ? m.slice(0) : m; return pede(w, { modelo: b }, [b]); }));
    let i = 0, saiu = false;
    await Promise.all(ws.map(async (w) => {
      while (i < l.length) {
        if (!aberta()) { saiu = true; return; }
        const g = l.slice(i, i += 8); const bs = await Promise.all(g.map((f) => mini(f.id)));
        const { vs } = await pede(w, { fotos: bs }); await guarda(g.map((f, k) => [f, vs[k]]));
      }
    }));
    return saiu ? 'saiu' : 'feito';
  } finally { ws.forEach((w) => w.terminate()); }
}
