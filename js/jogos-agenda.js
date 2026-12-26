// Os jogos do clube da pessoa no Calendário, com aviso uma hora antes. O clube é o que ela disse à Angel ('angel:clube'); os jogos vêm do SportScore (js/vg-jogos.js).
// Cada jogo é um evento normal ('evento:jogo-…') com a marca `jogo`: a hora corrige-se sozinha, e o que a pessoa mudar ou apagar fica como ela deixou.
import { db } from './db.js';
import { delEvento, keyOf, loadEventos, saveEvento } from './eventos.js';
import { jogosMarcados, slugDe } from './vg-jogos.js';

const VISTO = 'fp-jogos-em', POSTOS = 'jogos:postos', CADA = 12 * 36e5; // 'jogos:postos': {id: hora}, para não voltar a pôr um jogo que se apagou
const hm = (d) => String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
// Meia-noite em ponto é a forma de a fonte dizer que ainda não há hora.
function quando(time) {
  const d = new Date(time); if (/T00:00/.test(time)) return { date: keyOf(d), start: '', end: '', allDay: true };
  const f = new Date(+d + 2 * 36e5); return { date: keyOf(d), start: hm(d), end: keyOf(f) === keyOf(d) ? hm(f) : '', allDay: false };
}
let aCorrer = null;
/** Põe, corrige e tira jogos. Devolve quantos mudou. `ja`: sem esperar pelas 12 horas. */
export function atualizaJogos({ ja = false, agora = new Date() } = {}) {
  if (aCorrer) return ja ? aCorrer.then(() => atualizaJogos({ ja, agora })) : aCorrer;
  aCorrer = faz(ja, agora).finally(() => { aCorrer = null; }); return aCorrer;
}
async function faz(ja, agora) {
  const clubes = await db.get('settings', 'angel:clube'); if (!Array.isArray(clubes)) return 0;
  const chave = clubes.join('|'), visto = JSON.parse(localStorage.getItem(VISTO) || '{}');
  if (!ja && visto.c === chave && Math.abs(Date.now() - visto.t) < CADA) return 0;
  const ligado = (await db.get('settings', 'cal-jogos')) !== false, meus = (await loadEventos()).filter((e) => e.jogo), futuro = (e) => new Date(e.jogo.time) > agora; let n = 0;
  if (!ligado) { for (const e of meus.filter(futuro)) { await delEvento(e.id); n++; } if (await db.get('settings', POSTOS)) await db.del('settings', POSTOS); return n; }
  const rs = await Promise.all(clubes.map((c) => jogosMarcados(c, agora))), slugs = new Set(clubes.map(slugDe));
  // Trocou de clube: os jogos por jogar do anterior saem.
  for (const e of meus) if (futuro(e) && !slugs.has(e.jogo.clube)) { await delEvento(e.id); n++; }
  const antes = (await db.get('settings', POSTOS)) || {}, postos = Object.fromEntries(Object.entries(antes).filter(([, t]) => new Date(t) > new Date(+agora - 30 * 864e5)));
  for (const r of rs.filter(Boolean)) {
    const marcados = r.jogos.filter((m) => m.marcado), ultimo = marcados.reduce((a, m) => (m.time > a ? m.time : a), '');
    for (const m of marcados) {
      const id = `jogo-${m.id}`, e = meus.find((x) => x.id === id), q = quando(m.time), aviso = q.allDay ? -1 : 60;
      if (e) { if (e.jogo.time !== m.time) { await saveEvento({ ...e, ...q, title: e.title === e.jogo.titulo ? m.titulo : e.title, remind: e.allDay && !q.allDay && e.remind === -1 ? 60 : e.remind, jogo: { ...e.jogo, time: m.time, titulo: m.titulo } }); n++; } postos[id] = m.time; continue; }
      if (postos[id]) continue; // já cá esteve e a pessoa apagou-o
      if (await db.get('settings', 'evento:' + id)) { postos[id] = m.time; continue; } // dois clubes no mesmo jogo
      await saveEvento({ id, title: m.titulo, ...q, remind: aviso, sound: true, repeat: 'none', color: '#34c38f', notes: `${m.nota}${q.allDay ? ' Ainda sem hora.' : ''} Posto pela Angel.`, jogo: { clube: r.slug, time: m.time, titulo: m.titulo } }); postos[id] = m.time; n++;
    }
    // Desmarcado, ou já não vem na lista e devia vir.
    for (const e of meus) if (e.jogo.clube === r.slug && futuro(e)) {
      const m = r.jogos.find((x) => 'jogo-' + x.id === e.id); if (m ? m.desmarcado : e.jogo.time < ultimo) { await delEvento(e.id); delete postos[e.id]; n++; }
    }
  }
  if (JSON.stringify(postos) !== JSON.stringify(antes)) await db.set('settings', POSTOS, postos);
  localStorage.setItem(VISTO, JSON.stringify({ c: chave, t: Date.now() })); if (n) window.dispatchEvent(new CustomEvent('fp-sync', { detail: { stores: ['settings'] } }));
  return n;
}
