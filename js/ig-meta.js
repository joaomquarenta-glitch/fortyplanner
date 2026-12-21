// Ligação à conta de criador do Instagram (Meta). O segredo da app e a chave de acesso
// ficam no servidor (função planner-instagram); aqui só passam o código de autorização e os números.
import { db } from './db.js';
import { callFunction, syncState } from './sync.js';

const FN = 'planner-instagram';
const SCOPES = 'instagram_business_basic,instagram_business_manage_insights';
const redirectUri = () => location.origin + location.pathname;
const pad = (n) => String(n).padStart(2, '0');
const keyOf = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());

export async function metaStatus() {
  if (!syncState().signedIn) return { signedIn: false };
  try { return { signedIn: true, ...(await callFunction(FN, { action: 'config' })) }; } catch (e) { return { signedIn: true, error: e.message }; }
}

export async function connectInstagram() {
  const st = await callFunction(FN, { action: 'config' });
  if (!st.appId) throw new Error('Falta configurar a app Meta no servidor.');
  const state = crypto.getRandomValues(new Uint32Array(4)).join('-');
  localStorage.setItem('fp-ig-state', state);
  const u = new URL('https://www.instagram.com/oauth/authorize');
  u.search = new URLSearchParams({ client_id: st.appId, redirect_uri: redirectUri(), response_type: 'code', scope: SCOPES, state, enable_fb_login: '0' }).toString();
  location.href = u.toString();
}

export async function disconnectInstagram() { await callFunction(FN, { action: 'disconnect' }); }

// Volta da página da Meta com ?code=… : troca o código pela chave (no servidor) e importa os números.
export async function handleInstagramRedirect() {
  const q = new URLSearchParams(location.search);
  if (!q.has('code') && !q.has('error')) return null;
  const clean = () => history.replaceState(null, '', location.pathname + '#/instagram');
  const expected = localStorage.getItem('fp-ig-state');
  localStorage.removeItem('fp-ig-state');
  if (q.has('error')) { clean(); return { error: 'Ligação ao Instagram cancelada.' }; }
  if (!expected || q.get('state') !== expected) { clean(); return { error: 'O pedido de ligação não veio desta app. Tenta outra vez.' }; }
  const code = q.get('code');
  clean();
  sessionStorage.setItem('fp-ig-tab', 'numeros');
  try {
    // A sessão da conta pode ainda estar a carregar.
    for (let i = 0; i < 20 && !syncState().signedIn; i++) await new Promise((r) => setTimeout(r, 150));
    const r = await callFunction(FN, { action: 'exchange', code, redirect_uri: redirectUri() });
    await importFromInstagram();
    return { ok: true, username: r.username };
  } catch (e) { return { error: e.message }; }
}

export async function importFromInstagram() {
  const r = await callFunction(FN, { action: 'sync', limit: 50 });
  const all = await db.all('instagram');
  const byIg = new Map(all.filter(([k, v]) => !String(k).includes(':') && v && v.igId).map(([, v]) => [v.igId, v]));
  // Uma publicação planeada aqui e depois publicada não aparece duas vezes: junta-se pela data e pelo início da legenda.
  const inicio = (t) => String(t || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '').slice(0, 30);
  const planeadas = all.filter(([k, v]) => !String(k).includes(':') && v && !v.igId && v.id).map(([, v]) => v);
  const planeada = (m, dia) => { const a = inicio(m.caption); if (a.length < 12) return null; const i = planeadas.findIndex((p) => p.date === dia && inicio(p.caption) === a); return i < 0 ? null : planeadas.splice(i, 1)[0]; };
  let novos = 0, atualizados = 0;
  for (const m of r.media || []) {
    const d = new Date(m.timestamp);
    const cur = byIg.get(m.id) || planeada(m, keyOf(d));
    if (cur) {
      await db.set('instagram', cur.id, { ...cur, igId: m.id, m: { ...(cur.m || {}), ...m.m }, permalink: m.permalink, image: cur.image || m.image, status: 'Publicado' });
      atualizados++;
    } else {
      const id = 'ig-' + m.id;
      await db.set('instagram', id, { id, igId: m.id, date: keyOf(d), time: pad(d.getHours()) + ':' + pad(d.getMinutes()), kind: m.kind, status: 'Publicado', caption: m.caption, image: m.image, permalink: m.permalink, m: m.m, updated: new Date().toISOString() });
      novos++;
    }
  }
  if (r.followers != null) { const k = keyOf(new Date()); await db.set('instagram', 'conta:' + k, { date: k, followers: r.followers }); }
  // Histórico de seguidores: só preenche os dias que ainda não têm registo.
  const tem = new Set(all.map(([k]) => String(k)));
  for (const [dia, n] of Object.entries(r.historico || {})) if (!tem.has('conta:' + dia)) await db.set('instagram', 'conta:' + dia, { date: dia, followers: n });
  await db.set('settings', 'ig-ultima', { at: new Date().toISOString(), username: r.username, dados: r.dados_de || null });
  return { novos, atualizados, username: r.username, followers: r.followers };
}

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export function metaCardHtml(st, last) {
  const when = last ? new Date(last.at).toLocaleString('pt-PT', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' }) : null;
  let body;
  if (!st) body = '<p class="hint">A verificar a ligação…</p>';
  else if (!st.signedIn) body = '<p>Para os números entrarem sozinhos, primeiro liga a <b>sincronização</b> (Sincronizar aparelhos). Depois aparece aqui o botão "Ligar ao Instagram".</p>';
  else if (st.error) body = `<p class="warn-text">${esc(st.error)}</p><button class="btn ghost small" data-meta="retry">Tentar outra vez</button>`;
  else if (!st.ready) body = '<p>Falta criar a app na Meta (uma vez só). Segue o guia que te mandei no chat; quando estiver pronta, aparece aqui o botão "Ligar ao Instagram".</p>';
  else if (!st.connected) body = '<p>Liga a tua conta de criador e os resultados de cada publicação (visualizações, alcance, gostos, guardados, partilhas, novos seguidores) entram sozinhos.</p><button class="btn" data-meta="ligar">Ligar ao Instagram</button>';
  else if (st.via === 'metricool') body = `<p><b>@${esc(st.username)}</b> · números do Metricool${st.dados_de ? ' de ' + new Date(st.dados_de).toLocaleString('pt-PT', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }) : ''}.</p><div class="ig-meta-actions"><button class="btn small" data-meta="importar">Trazer para a app</button></div>`;
  else body = `<p><b>@${esc(st.username)}</b> ligado${when ? ' · última atualização ' + when : ''}.</p><div class="ig-meta-actions"><button class="btn small" data-meta="importar">Atualizar números agora</button><button class="btn ghost small" data-meta="desligar">Desligar</button></div>`;
  return `<section class="card ig-meta"><div class="ig-meta-ic" aria-hidden="true"></div><div class="ig-meta-body"><span class="eyebrow">Ligação ao Instagram</span>${body}</div></section>`;
}
