// planner-jogos: jogos, resultados e classificações de basquetebol (fpb.pt) e hóquei em patins (hoqueipatins.pt).
// São páginas públicas que o navegador não pode ler diretamente. Só se pede o que falta, no máximo de 20 em 20 minutos.
// Não recebe nem guarda dados da pessoa: só a modalidade e, no hóquei, o nome da equipa.
import { lerBasquete, lerHoquei, ligaBasquete, tabelaBasquete, tabelaHoquei } from './ler.js';
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
const FPB = 'https://www.fpb.pt', HP = 'https://www.hoqueipatins.pt';
const VALE = 20 * 60e3;
const guardado = new Map<string, { em: number; d: unknown }>();
// A assinatura já foi verificada pelo Supabase (verify_jwt); aqui só se exige uma conta com sessão.
function comSessao(req: Request) {
  try { return JSON.parse(atob((req.headers.get('authorization') || '').split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).role === 'authenticated'; } catch (_e) { return false; }
}
async function pagina(u: string) {
  const r = await fetch(u, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; planner-pessoal/1.0)' }, signal: AbortSignal.timeout(12000) });
  if (!r.ok) throw new Error(`${new URL(u).host} ${r.status}`);
  return r.text();
}
async function busca(m: string, equipa: string) {
  if (m === 'basquetebol') {
    const [cal, res] = await Promise.all([pagina(FPB + '/calendario/'), pagina(FPB + '/resultados/')]);
    const liga = ligaBasquete(cal), tab = liga ? await pagina(FPB + liga).then(tabelaBasquete).catch(() => []) : [];
    return { jogos: [...lerBasquete(res), ...lerBasquete(cal)], tabela: tab };
  }
  if (equipa) return { jogos: lerHoquei(await pagina(`${HP}/equipa/${equipa}/`)), tabela: [] };
  const h = await pagina(HP + '/liga/1-divisao-regular/');
  return { jogos: lerHoquei(h), tabela: tabelaHoquei(h) };
}
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ erro: 'método' }, 405);
  if (!comSessao(req)) return json({ erro: 'sessao' }, 401);
  let b: { m?: string; equipa?: string } = {};
  try { b = await req.json(); } catch (_e) { return json({ erro: 'pedido' }, 400); }
  const m = String(b?.m || ''), equipa = m === 'hoquei' ? String(b?.equipa || '') : '';
  if (!/^(basquetebol|hoquei)$/.test(m) || (equipa && !/^[a-z0-9-]{3,60}$/.test(equipa))) return json({ erro: 'pedido' }, 400);
  const k = m + '|' + equipa, g = guardado.get(k);
  if (g && Date.now() - g.em < VALE) return json(g.d);
  try {
    const d = await busca(m, equipa);
    if (!d.jogos.length && !d.tabela.length) throw new Error('a página mudou');
    if (guardado.size > 40) guardado.clear();
    guardado.set(k, { em: Date.now(), d });
    return json(d);
  } catch (e) {
    console.log('planner-jogos', m, String((e as Error)?.message || e));
    return g ? json(g.d) : json({ erro: 'fonte' }, 502);
  }
});
