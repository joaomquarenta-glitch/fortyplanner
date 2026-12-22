// Ligação de subscrição do calendário do FortyPlanner: GET /planner-ics/<token>.ics → text/calendar.
// Pública por natureza (o Google Calendar não envia credenciais): quem protege é o token, longo e aleatório.
// O texto é preparado pela app (js/cal-ligacao.js) e só existe quando a pessoa liga a opção.
Deno.serve(async (req: Request) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') return new Response('Method not allowed', { status: 405 });
  const token = (new URL(req.url).pathname.split('/').pop() || '').replace(/\.ics$/, '');
  const nada = () => new Response('Calendário não encontrado.', { status: 404, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' } });
  if (!/^[A-Za-z0-9_-]{40,80}$/.test(token)) return nada();
  const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const r = await fetch(`${Deno.env.get('SUPABASE_URL')}/rest/v1/planner_ics_feed?select=ics&token=eq.${token}`, { headers: { apikey: key, Authorization: `Bearer ${key}` } });
  if (!r.ok) return new Response('Erro temporário.', { status: 503 });
  const [row] = await r.json();
  if (!row) return nada();
  return new Response(req.method === 'HEAD' ? null : row.ics, { headers: { 'Content-Type': 'text/calendar; charset=utf-8', 'Content-Disposition': 'inline; filename="fortyplanner.ics"', 'Cache-Control': 'private, max-age=300', 'X-Robots-Tag': 'noindex' } });
});
