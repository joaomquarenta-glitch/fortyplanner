// Episódios novos das séries que a pessoa segue (estado «A ver», ou vistas até ao fim e que continuam).
// As datas vêm do Cinemeta (grátis, sem chave) e ficam na própria série: x.prox = [{s, e, t, d}], x.epAt.
// Aqui não entra filmes.js: este ficheiro também é usado pelos avisos, no arranque da app.
import { db } from './db.js';

const META = 'https://v3-cinemeta.strem.io';
const DIA = 864e5;
const keyOf = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export function estadoDe(x) {
  if (x.estado) return x.estado;
  if (x.flagged || x.times > 0) return 'visto';
  if (x.type === 'movie' && x.duration && x.offset / x.duration >= 0.92) return 'visto';
  if (x.overall > 0 || x.offset > 0) return 'aver';
  return 'quero';
}
export const segue = (x) => !!x && x.type === 'series' && !x.oculto && /^tt\d+$/.test(x.id || '') && ['aver', 'visto'].includes(estadoDe(x));

// Da ficha completa guarda só o que saiu há pouco e o que aí vem.
export function proximosDe(m, agora = Date.now()) {
  return (m.videos || []).map((v) => ({ s: Number(v.season) || 0, e: Number(v.episode ?? v.number) || 0, t: String(v.name || v.title || '').slice(0, 120), d: Date.parse(v.released || v.firstAired || '') }))
    .filter((v) => v.s > 0 && v.e > 0 && v.d > agora - 14 * DIA && v.d < agora + 180 * DIA).sort((a, b) => a.d - b.d || a.e - b.e).slice(0, 40).map((v) => ({ ...v, d: new Date(v.d).toISOString() }));
}

// Junta os episódios que saem no mesmo dia (temporadas inteiras) e deixa de fora os já vistos.
export function novosEpisodios(series, agora = new Date()) {
  const out = [];
  for (const x of series.filter(segue)) {
    const dias = new Map();
    for (const v of x.prox || []) {
      const saiu = new Date(v.d) <= agora;
      if (saiu && (estadoDe(x) === 'visto' && !x.season ? new Date(v.d) <= new Date(x.lastWatched || 0) : v.s < x.season || (v.s === x.season && v.e <= x.episode))) continue;
      const k = keyOf(new Date(v.d)); if (!dias.has(k)) dias.set(k, []); dias.get(k).push(v);
    }
    for (const [k, eps] of dias) { const a = eps[0], z = eps.at(-1); out.push({ x, k, d: new Date(a.d), saiu: new Date(a.d) <= agora, eps, txt: eps.length === 1 ? `T${a.s} E${a.e}` : a.s === z.s ? `T${a.s} E${a.e} a E${z.e}` : `${eps.length} episódios`, nome: eps.length === 1 && !/^episod[eio]+ \d+$/i.test(a.t) ? a.t : '' }); }
  }
  return out.sort((a, b) => a.d - b.d);
}

// Uma vez por dia (séries a ver) ou por semana (as já acabadas): pergunta se há datas novas.
let busy = false;
export async function atualizaEpisodios() {
  if (busy || !navigator.onLine) return 0; busy = true; let n = 0;
  try {
    const velha = (x) => Date.now() - (x.epAt || 0) > (estadoDe(x) === 'aver' ? 1 : 7) * DIA - 36e5;
    const xs = (await db.all('cinema').catch(() => [])).filter(([k, x]) => String(k).startsWith('sv:') && segue(x) && velha(x)).map(([, x]) => x).sort((a, b) => (a.epAt || 0) - (b.epAt || 0)).slice(0, 40);
    for (const x of xs) {
      try {
        const r = await fetch(`${META}/meta/series/${encodeURIComponent(x.id)}.json`); if (!r.ok) continue;
        const m = (await r.json()).meta; if (!m) continue;
        const fresh = await db.get('cinema', 'sv:' + x.id); if (!fresh) continue;
        const prox = proximosDe(m); const mudou = JSON.stringify(prox) !== JSON.stringify(fresh.prox || []);
        await db.set('cinema', 'sv:' + x.id, { ...fresh, prox, epAt: Date.now() }); if (mudou) n++;
      } catch (e) { /* sem rede: fica para a próxima */ }
    }
  } finally { busy = false; }
  return n;
}
