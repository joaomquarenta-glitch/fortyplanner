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

async function copiaFotos() {
  const { data: linhas, error } = await admin.from('planner_ig_snapshot').select('user_id, media, origens, pasta');
  if (error) throw error;
  let copiadas = 0; const falhas: string[] = [];
  for (const l of linhas || []) {
    const faltam = l.media.filter((m: any) => !m.image && l.origens[m.id]);
    const uma = async (m: any) => {
      try {
        const u = new URL(l.origens[m.id]);
        if (u.protocol !== 'https:' || !u.hostname.endsWith('.cdninstagram.com')) throw new Error('origem');
        const r = await fetch(u, { redirect: 'error', signal: AbortSignal.timeout(15000) });
        const tipo = r.headers.get('content-type') || '';
        if (!r.ok || !/^image\/(jpeg|png|webp)/.test(tipo)) throw new Error(r.status + ' ' + tipo);
        const nome = `${l.pasta}/${m.id}.${tipo.includes('png') ? 'png' : tipo.includes('webp') ? 'webp' : 'jpg'}`;
        const up = await admin.storage.from('planner-ig').upload(nome, await r.arrayBuffer(), { contentType: tipo, upsert: true, cacheControl: '31536000' });
        if (up.error) throw up.error;
        m.image = admin.storage.from('planner-ig').getPublicUrl(nome).data.publicUrl;
        copiadas++;
      } catch (e) { falhas.push(m.id + ': ' + (e as Error).message); }
    };
    for (let i = 0; i < faltam.length; i += 6) await Promise.all(faltam.slice(i, i + 6).map(uma));
    if (faltam.length) {
      const g = await admin.from('planner_ig_snapshot').update({ media: l.media, at: new Date().toISOString() }).eq('user_id', l.user_id);
      if (g.error) throw g.error;
    }
  }
  return { copiadas, falhas };
}

Deno.serve(async (req) => {
  const h = cors(req);
  if (req.method === 'OPTIONS') return new Response('ok', { headers: h });
  const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...h, 'Content-Type': 'application/json' } });
  try {
    // Pedido interno (base de dados): copia para o nosso armazenamento as fotos cujos links do Instagram expiram.
    const interno = req.headers.get('x-cron');
    if (interno) {
      const { data: cfg } = await admin.from('planner_push_config').select('v').eq('k', 'cron_secret').maybeSingle();
      if (!cfg?.v || interno !== cfg.v) return json({ error: 'Não autorizado.' }, 401);
      return json(await copiaFotos());
    }
    const jwt = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
    const { data: ud, error: ue } = await admin.auth.getUser(jwt);
    if (ue || !ud.user) return json({ error: 'Sessão inválida. Entra outra vez na sincronização.' }, 401);
    const uid = ud.user.id;
    const body = await req.json().catch(() => ({}));

    if (body.action === 'config') {
      const { data, error } = await admin.from('planner_ig_snapshot').select('username, at, projeto_de').eq('user_id', uid).maybeSingle();
      if (error) throw error;
      return json({ ready: !!data, connected: !!data, via: data ? 'metricool' : null, username: data?.username || null, dados_de: data?.at || null, projeto_de: data?.projeto_de || null });
    }
    if (body.action === 'sync') {
      const { data, error } = await admin.from('planner_ig_snapshot').select('username, media, followers, at').eq('user_id', uid).maybeSingle();
      if (error) throw error;
      if (!data) return json({ error: 'Ainda não há números do Instagram para esta conta.' }, 400);
      console.log('planner-instagram sync', data.media.length);
      return json({ username: data.username, followers: null, historico: data.followers, media: data.media, dados_de: data.at });
    }
    // Plano, ideias e regras do dono da conta: privados, só para a própria sessão (nunca no repositório público).
    if (body.action === 'projeto') {
      const { data, error } = await admin.from('planner_ig_snapshot').select('projeto, projeto_de').eq('user_id', uid).maybeSingle();
      if (error) throw error;
      return json({ projeto: data?.projeto || null, at: data?.projeto_de || null });
    }
    return json({ error: 'Pedido desconhecido.' }, 400);
  } catch (e) {
    return json({ error: (e as Error).message }, 500);
  }
});
