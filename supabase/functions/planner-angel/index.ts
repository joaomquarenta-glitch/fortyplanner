// planner-angel: a Angel pergunta a um modelo de IA gratuito quando não sabe responder.
// Chaves só no servidor. O nome do segredo pode ser outro (por exemplo, «fortyplanner»): a chave reconhece-se pelo início.
// Só se usam modelos «:free» no OpenRouter: nunca há custos.
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
};
const SISTEMA = `És a Angel, a assistente pessoal do FortyPlanner. Respondes SEMPRE em português de Portugal (nunca do Brasil: usa "tu", "telemóvel", "ecrã", "autocarro", "pequeno-almoço", "estás a fazer").
As tuas respostas vão ser lidas em voz alta: no máximo 3 frases curtas, sem listas, sem markdown, sem emojis.
Se não souberes ou se a informação puder estar desatualizada (notícias, preços, horários), diz isso com honestidade.
Nunca inventes dados pessoais do utilizador.`;
// Medidos em 2026-12-21: os dois primeiros respondem em cerca de 3 s sem raciocínio.
const MODELOS: [string, Record<string, unknown>][] = [
  ['nvidia/nemotron-3.5-lightning:free', { enabled: false }],
  ['nvidia/nemotron-3.5-super-vl:free', { enabled: false }],
  ['google/gemma-4-31b-it:free', { enabled: false }],
  ['openrouter/free', { effort: 'low', exclude: true }]
];
const ESPERA = 4500; // se o primeiro não responder neste tempo, pergunta-se também ao seguinte
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
const limpa = (t: string) => t.replace(/<think>[\s\S]*?<\/think>/g, '').replace(/[*_#`]/g, '').trim();

function chave(nome: string, inicio: string) {
  const certa = (Deno.env.get(nome) || '').trim();
  if (certa) return certa;
  return Object.values(Deno.env.toObject()).map((v) => v.trim()).find((v) => v.startsWith(inicio)) || '';
}
// A assinatura já foi verificada pelo Supabase (verify_jwt); aqui só se exige uma conta com sessão.
function comSessao(req: Request) {
  try {
    const p = (req.headers.get('authorization') || '').split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(atob(p)).role === 'authenticated';
  } catch (_e) { return false; }
}

type R = { texto: string; modelo: string } | { erro: unknown };
async function pergunta(key: string, model: string, reasoning: Record<string, unknown>, msgs: unknown[], fim: AbortSignal): Promise<R> {
  try {
    const r = await fetch('https://openrouter.ai/api/v1/chat/completions', { method: 'POST', signal: AbortSignal.any([fim, AbortSignal.timeout(20000)]),
      headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model, messages: msgs, temperature: 0.5, max_tokens: 'enabled' in reasoning ? 300 : 1200, reasoning }) });
    if (!r.ok) return { erro: r.status };
    const j = await r.json();
    const txt = limpa(j?.choices?.[0]?.message?.content || '');
    return txt ? { texto: txt, modelo: j?.model || model } : { erro: j?.error?.code || 'vazio' };
  } catch (_e) { return { erro: 'tempo' }; }
}

// Começa pelo mais rápido. Passa ao seguinte logo que um falhe, ou ao fim de ESPERA; ganha a primeira resposta.
function corrida(key: string, msgs: unknown[]): Promise<{ r?: R; erros: [string, unknown][] }> {
  return new Promise((ok) => {
    const erros: [string, unknown][] = []; const ctl = new AbortController();
    let i = 0, ativos = 0, acabou = false; let t: ReturnType<typeof setTimeout> | undefined;
    const fecha = (r?: R) => { if (acabou) return; acabou = true; clearTimeout(t); ctl.abort(); ok({ r, erros }); };
    const segue = () => {
      clearTimeout(t);
      if (acabou || i >= MODELOS.length) return;
      const [m, raz] = MODELOS[i++]; ativos++;
      t = setTimeout(segue, ESPERA);
      pergunta(key, m, raz, msgs, ctl.signal).then((r) => {
        ativos--;
        if (acabou) return;
        if ('texto' in r) return fecha(r);
        erros.push([m, r.erro]);
        if (r.erro === 401 || (i >= MODELOS.length && !ativos)) return fecha();
        segue();
      });
    };
    segue();
  });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ erro: 'método' }, 405);
  if (!comSessao(req)) return json({ erro: 'sessao' }, 401);
  let body: { q?: string; hist?: { r: string; t: string }[]; hoje?: string } = {};
  try { body = await req.json(); } catch (_e) { return json({ erro: 'pedido' }, 400); }
  const q = String(body.q || '').slice(0, 600).trim();
  if (!q) return json({ erro: 'vazio' }, 400);
  const hist = (Array.isArray(body.hist) ? body.hist : []).slice(-6).map((h) => ({ role: h.r === 'a' ? 'assistant' : 'user', content: String(h.t || '').slice(0, 600) }));
  const msgs = [{ role: 'system', content: SISTEMA + (body.hoje ? `\nHoje é ${String(body.hoje).slice(0, 60)}, em Lisboa.` : '') }, ...hist, { role: 'user', content: q }];
  const key = chave('OPENROUTER_API_KEY', 'sk-or-');
  if (!key) return json({ erro: 'sem-chave' }, 503);
  const t0 = Date.now();
  const { r, erros } = await corrida(key, msgs);
  console.log('planner-angel', Date.now() - t0, 'ms', r && 'modelo' in r ? r.modelo : 'falhou', JSON.stringify(erros));
  if (r) return json(r);
  if (erros.some((e) => e[1] === 401)) return json({ erro: 'chave-invalida' }, 424);
  const limite = erros.some((e) => e[1] === 429);
  return json({ erro: limite ? 'limite' : 'falhou', detalhe: erros }, limite ? 429 : 502);
});
