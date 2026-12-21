// FortyPlanner: números do Instagram.
// Os dados vêm do Metricool (já ligado à conta) e ficam em planner_ig_snapshot.
// A ligação direta à Meta foi retirada: a Meta deixou de dar «Instagram login» às apps novas.
import { createClient } from 'npm:@supabase/supabase-js@2';

const ORIGINS = ['https://joaomquarenta-glitch.github.io', 'http://localhost:8765'];
const cors = (req: Request) => {
  const o = req.headers.get('origin') || '';
  return {
    'Access-Control-Allow-Origin': ORIGINS.includes(o) ? o : ORIGINS[0],
    'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Vary': 'Origin',
  };
};

const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });

Deno.serve(async (req) => {
  const h = cors(req);
  if (req.method === 'OPTIONS') return new Response('ok', { headers: h });
  const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...h, 'Content-Type': 'application/json' } });
  try {
    const jwt = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
    const { data: ud, error: ue } = await admin.auth.getUser(jwt);
    if (ue || !ud.user) return json({ error: 'Sessão inválida. Entra outra vez na sincronização.' }, 401);
    const uid = ud.user.id;
    const body = await req.json().catch(() => ({}));

    if (body.action === 'config') {
      const { data, error } = await admin.from('planner_ig_snapshot').select('username, at').eq('user_id', uid).maybeSingle();
      if (error) throw error;
      return json({ ready: !!data, connected: !!data, via: data ? 'metricool' : null, username: data?.username || null, dados_de: data?.at || null });
    }
    if (body.action === 'sync') {
      const { data, error } = await admin.from('planner_ig_snapshot').select('*').eq('user_id', uid).maybeSingle();
      if (error) throw error;
      if (!data) return json({ error: 'Ainda não há números do Instagram para esta conta.' }, 400);
      console.log('planner-instagram sync', data.media.length);
      return json({ username: data.username, followers: null, historico: data.followers, media: data.media, dados_de: data.at });
    }
    return json({ error: 'Pedido desconhecido.' }, 400);
  } catch (e) {
    return json({ error: (e as Error).message }, 500);
  }
});
