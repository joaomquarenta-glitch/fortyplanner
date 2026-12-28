// PDF que chegaram pelo «Partilhar» do telemóvel (sw.js guarda-os aqui até a Saúde os receber).
// Cada um sai da espera assim que é entregue. Os que ninguém foi buscar em 15 minutos apagam-se ao abrir a app.
const ONDE = 'fortyplanner-partilha', PRAZO = 15 * 60 * 1000;

/** Os ficheiros à espera, como File. Tira-os da espera. */
export async function recebePartilha() {
  if (!('caches' in window) || !(await caches.has(ONDE))) return [];
  const c = await caches.open(ONDE), out = [];
  for (const k of await c.keys()) {
    const r = await c.match(k); if (!r || Date.now() - Number(r.headers.get('X-Hora')) > PRAZO) continue;
    out.push([+k.url.split('/').pop(), new File([await r.blob()], decodeURIComponent(r.headers.get('X-Nome') || 'Relat%C3%B3rio.pdf'), { type: r.headers.get('Content-Type') || 'application/pdf' })]);
  }
  await caches.delete(ONDE); return out.sort((a, b) => a[0] - b[0]).map((x) => x[1]);
}
export async function limpaPartilha() {
  if (!('caches' in window) || !(await caches.has(ONDE))) return;
  const c = await caches.open(ONDE), [k] = await c.keys(), r = k && await c.match(k);
  if (!r || Date.now() - Number(r.headers.get('X-Hora')) > PRAZO) await caches.delete(ONDE);
}
