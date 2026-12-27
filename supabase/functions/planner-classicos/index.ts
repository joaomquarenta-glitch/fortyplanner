// planner-classicos: traz livros em domínio público do Projeto Gutenberg para o leitor dos Livros.
// O navegador não os pode ir buscar diretamente. A pesquisa faz-se no aparelho (data/classicos.json). Aqui só se aceita o número de um livro,
// por isso isto nunca serve para chegar a outros sites. Não guarda nem regista nada.
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
const UA = { 'User-Agent': 'Mozilla/5.0 (compatible; planner-pessoal/1.0)' };
const MAX = 25e6; // bytes de um livro

// A lista completa do Gutenberg, para tools/classicos.py fazer data/classicos.json.
async function catalogo() {
  const r = await fetch('https://www.gutenberg.org/cache/epub/feeds/pg_catalog.csv.gz', { headers: UA, signal: AbortSignal.timeout(60000) });
  if (!r.ok) throw new Error('catalogo ' + r.status);
  return new Response(r.body, { headers: { ...CORS, 'Content-Type': 'application/octet-stream' } });
}

async function traz(id: number) {
  // Sem imagens primeiro: são romances, e assim um livro pesa menos de 1 MB.
  for (const f of [`cache/epub/${id}/pg${id}.epub`, `cache/epub/${id}/pg${id}-images.epub`, `cache/epub/${id}/pg${id}-images-3.epub`]) {
    const r = await fetch('https://www.gutenberg.org/' + f, { headers: UA, signal: AbortSignal.timeout(40000) });
    if (!r.ok || !/epub|zip|octet/.test(r.headers.get('content-type') || '')) { await r.body?.cancel(); continue; }
    if (Number(r.headers.get('content-length') || 0) > MAX) { await r.body?.cancel(); continue; }
    return new Response(r.body, { headers: { ...CORS, 'Content-Type': 'application/epub+zip' } });
  }
  return json({ erro: 'sem-ficheiro' }, 404);
}

async function capa(id: number) {
  const r = await fetch(`https://www.gutenberg.org/cache/epub/${id}/pg${id}.cover.medium.jpg`, { headers: UA, signal: AbortSignal.timeout(15000) });
  if (!r.ok) { await r.body?.cancel(); return json({ erro: 'sem-capa' }, 404); }
  return new Response(r.body, { headers: { ...CORS, 'Content-Type': 'image/jpeg' } });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ erro: 'método' }, 405);
  let b: { catalogo?: boolean; id?: number; capa?: number } = {};
  try { b = await req.json(); } catch (_e) { return json({ erro: 'pedido' }, 400); }
  const num = (x: unknown) => (Number.isInteger(x) && Number(x) > 0 && Number(x) < 1e6 ? Number(x) : 0);
  try {
    if (num(b.id)) return await traz(num(b.id));
    if (num(b.capa)) return await capa(num(b.capa));
    if (b.catalogo === true) return await catalogo();
    return json({ erro: 'vazio' }, 400);
  } catch (e) { console.log('planner-classicos', String(e).slice(0, 120)); return json({ erro: 'indisponivel' }, 502); }
});
