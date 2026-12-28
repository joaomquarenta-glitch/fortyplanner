// Avisos com a app fechada (Web Push).
// A app prepara os avisos dos próximos 14 dias, cifra cada um com a chave da conta
// e guarda-os no servidor (tabela planner_push_queue). Um relógio no servidor
// (pg_cron + Edge Function planner-push) envia-os à hora certa. O servidor só vê
// a hora e um bloco cifrado: quem decifra é o próprio telemóvel (sw.js).
import { db } from './db.js';
import { pushReady, sealText, syncApi, onSyncState } from './sync.js';
import { loadEventos, avisaNoDia, keyOf } from './eventos.js';

export const VAPID_PUBLIC = 'BGRb3D2yaHndnDYje1Pg-2onZ_CjW-ehXVBXt84Lkub9hXsBYm6BiTubr2YuMfoj95DRgN5dFjO3wOLJgoVVahs';
const LS = 'fp-push';
const LS_HASH = 'fp-push-h';
const LS_REG = 'fp-push-r'; // {e: endereço registado, at: última confirmação, erro}
const DAYS = 14;
const MAX = 300;
const DIAS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

export const pushSupported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
export const pushOn = () => localStorage.getItem(LS) === '1';

const urlB64 = (s) => { const p = '='.repeat((4 - (s.length % 4)) % 4); const b = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(b, (c) => c.charCodeAt(0)); };
const fromKey = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const at = (k, hm) => { const [h, m] = (hm || '09:00').split(':').map(Number); const d = fromKey(k); d.setHours(h || 0, m || 0, 0, 0); return d; };
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };

// "Hoje", "Amanhã" ou "Sexta, 20 de dezembro", contado a partir do dia em que o aviso aparece.
function diaTxt(k, fire) {
  const f = keyOf(fire);
  if (k === f) return 'Hoje';
  if (k === keyOf(addDays(fromKey(f), 1))) return 'Amanhã';
  const d = fromKey(k);
  return DIAS[d.getDay()] + ', ' + d.getDate() + ' de ' + MESES[d.getMonth()];
}

// Lista de avisos (sem cifrar) para os próximos dias.
export async function buildAvisos(now = new Date()) {
  const out = [];
  const days = Array.from({ length: DAYS }, (_, i) => keyOf(addDays(now, i)));
  const add = (fire, tag, t, b, u) => { if (fire > now && fire < addDays(now, DAYS)) out.push({ fire, tag, t, b, u }); };

  // Calendário: eventos com lembrete (a mesma etiqueta do aviso dentro da app, para não aparecer duas vezes).
  const rel = await import('./rel-lembretes.js').then((m) => m.eventosRel(now)).catch(() => []); // Angelus, oração da noite, terço e missa
  for (const e of (await loadEventos()).concat(rel, await import('./vg-memoria.js').then((m) => m.eventosMem()).catch(() => []))) {
    const r = Number(e.remind);
    if (!(r >= 0)) continue;
    for (const k of days.concat(keyOf(addDays(now, DAYS)), keyOf(addDays(now, DAYS + 7)))) {
      if (!avisaNoDia(e, k)) continue;
      const timed = !(e.allDay || !e.start);
      const fire = new Date(at(k, timed ? e.start : '09:00').getTime() - r * 60000);
      add(fire, 'fp-ev-' + e.id + '-' + k, e.title || 'Evento', e.corpo || diaTxt(k, fire) + (timed ? ' às ' + e.start : ''), e.url || './#/calendario');
    }
  }

  // Dinheiro: contas fixas por pagar no próprio dia, às 9h.
  try {
    const rows = await db.all('dinheiro');
    const pagos = new Set(rows.filter(([k]) => k.startsWith('pago:')).map(([k]) => k.slice(5)));
    rows.filter(([k]) => k.startsWith('fixa:')).map(([, v]) => v).filter((f) => f && f.active !== false).forEach((f) => {
      for (const k of days) {
        const d = fromKey(k); const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
        if (d.getDate() !== Math.min(Number(f.day) || 1, last)) continue;
        if (f.every === 'anual' && Number(f.month) !== d.getMonth() + 1) continue;
        if (pagos.has(k.slice(0, 7) + ':' + f.id)) continue;
        add(at(k, '09:00'), 'fp-fx-' + f.id + '-' + k, 'Conta para pagar hoje', (f.name || 'Conta fixa') + '. Abre o Dinheiro para a marcar como paga.', './#/dinheiro');
      }
    });
  } catch (e) { /* sem dados */ }

  // Família: aniversários (no dia e, se pedido, na véspera ou uma semana antes).
  try {
    (await db.all('familia')).map(([, v]) => v).filter((c) => c && c.bMonth && c.bDay && c.notify !== 'off').forEach((c) => {
      for (const k of days.concat(Array.from({ length: 7 }, (_, i) => keyOf(addDays(now, DAYS + i))))) {
        const d = fromKey(k); const last = new Date(d.getFullYear(), c.bMonth, 0).getDate();
        if (d.getMonth() + 1 !== c.bMonth || d.getDate() !== Math.min(c.bDay, last)) continue;
        const nome = c.name || 'Alguém';
        const anos = c.bYear ? ' (' + (d.getFullYear() - c.bYear) + ' anos)' : '';
        add(at(k, '09:00'), 'fp-bd-' + c.id + '-' + k, 'Hoje faz anos: ' + nome + anos, 'Liga ou manda uma mensagem.', './#/familia');
        if (c.notify === '1') add(at(keyOf(addDays(d, -1)), '09:00'), 'fp-bd1-' + c.id + '-' + k, 'Amanhã faz anos: ' + nome, 'Não te esqueças.', './#/familia');
        if (c.notify === '7') add(at(keyOf(addDays(d, -7)), '09:00'), 'fp-bd7-' + c.id + '-' + k, 'Daqui a uma semana faz anos: ' + nome, 'Ainda vais a tempo de um presente.', './#/familia');
      }
    });
  } catch (e) { /* sem dados */ }

  // Família: «não falas com X há N dias», às 18h do dia em que passa o prazo e depois uma vez por semana.
  try {
    const { semFalar } = await import('./familia.js');
    (await db.all('familia')).map(([, v]) => v).filter(Boolean).forEach((c) => {
      const s = semFalar(c, now); if (!s) return;
      for (let i = 0, d = s.limite; i < 60 && d < addDays(now, DAYS); i++, d = addDays(d, 7)) { const k = keyOf(d); add(at(k, '18:00'), 'fp-fl-' + c.id + '-' + k, s.sabe ? 'Não falas com ' + c.name + ' há ' + (s.cada + 7 * i) + ' dias' : 'Já é altura de falar com ' + c.name, 'Liga ou manda uma mensagem.', './#/familia'); }
    });
  } catch (e) { /* sem dados */ }

  // Séries: episódio novo, a partir das 10h do dia em que sai.
  try {
    const { novosEpisodios } = await import('./episodios.js');
    novosEpisodios((await db.all('cinema')).filter(([k]) => String(k).startsWith('sv:')).map(([, v]) => v), now).filter((g) => g.x.avisaEp !== false).forEach((g) => {
      const dez = at(g.k, '10:00'); add(g.d > dez ? g.d : dez, 'fp-ep-' + g.x.id + '-' + g.k, (g.eps.length > 1 ? 'Episódios novos: ' : 'Episódio novo: ') + g.x.name, g.txt + (g.nome ? ' · ' + g.nome : ''), './#/filmes');
    });
  } catch (e) { /* sem dados */ }

  // Saúde: consultas e tomas. O texto não mostra pormenores de saúde no ecrã bloqueado.
  try {
    const rows = await db.resumos('saude');
    const tomas = new Set(rows.filter(([k]) => k.startsWith('toma:')).map(([k]) => k));
    const levar = rows.some(([k]) => k === 'gold:perfil'); // no Goal 80 há uma página com as perguntas e os exames para levar
    const vals = rows.filter(([k]) => !k.startsWith('toma:')).map(([, v]) => v).filter(Boolean);
    vals.filter((c) => c.type === 'consulta' && !c.done && c.notify !== 'off' && c.date && c.time).forEach((c) => {
      const st = at(c.date, c.time);
      add(new Date(st.getTime() - 2 * 3600000), 'fp-sc-' + c.id, 'Consulta hoje', 'Às ' + c.time + '. Abre a Saúde para veres os pormenores.', './#/saude');
      if (c.notify !== '0') add(at(keyOf(addDays(fromKey(c.date), -1)), '20:00'), 'fp-sc1-' + c.id, 'Consulta amanhã', 'Às ' + c.time + (levar ? '. As tuas perguntas e os papéis para levar estão prontos na app.' : '. Abre a Saúde para veres os pormenores.'), levar ? './#/gold/levar' : './#/saude');
      if (c.notify === '7') add(at(keyOf(addDays(fromKey(c.date), -7)), '10:00'), 'fp-sc7-' + c.id, 'Consulta daqui a uma semana', 'Abre a Saúde para veres os pormenores.', './#/saude');
    });
    // Depois da consulta: um convite para contar como foi, enquanto está fresco. Sai quando já contou.
    if (levar) vals.filter((c) => c.type === 'consulta' && !c.done && c.notify !== 'off' && c.date && c.time && !rows.some(([k]) => String(k).startsWith('gold:disse:consulta:' + String(c.id).replace(/^consulta:/, '') + ':'))).forEach((c) => {
      add(c.time <= '18:00' ? at(c.date, '20:00') : at(keyOf(addDays(fromKey(c.date), 1)), '10:00'), 'fp-sd-' + c.id, c.time <= '18:00' ? 'Como correu hoje?' : 'Como correu ontem?', 'Conta à Angel o que te disseram, enquanto te lembras.', './#/gold/disse');
    });
    const medOn = (m, k) => m.active !== false && (!m.start || m.start <= k) && (!m.end || m.end >= k);
    vals.filter((m) => m.type === 'med').forEach((m) => {
      for (const k of days.slice(0, 3)) {
        if (!medOn(m, k)) continue;
        (m.times || []).forEach((t) => { if (!tomas.has('toma:' + k + ':' + m.id + ':' + t)) add(at(k, t), 'fp-md-' + m.id + '-' + k + '-' + t, 'Hora da medicação', 'Toma das ' + t + '. Abre a Saúde para a marcar.', './#/saude'); });
      }
    });
    // Goal 80: a pesagem da semana e os controlos pedidos nos exames. Só se usam as datas, e o aviso não diz do que se trata.
    const ks = rows.map(([k]) => String(k)), ult = ks.filter((k) => k.startsWith('gold:peso:')).map((k) => k.slice(10)).sort().at(-1);
    if (ult && ks.includes('gold:perfil') && !ks.includes('gold:semaviso')) for (let n = 1; n <= 8; n++) { const k = keyOf(addDays(fromKey(ult), 7 * n)); add(at(k, '09:00'), 'fp-gs-' + k, 'O teu momento da semana', 'Quando puderes, abre a app. Demora um minuto.', './#/gold'); }
    // Pilates: a hora e os dias vêm no nome da chave, por isso o aviso funciona com a Saúde trancada. O texto não diz porque treina.
    ks.filter((k) => /^pilates:aviso:\d{4}-[0-6]+$/.test(k)).forEach((k) => { const h = k.slice(14, 16) + ':' + k.slice(16, 18), ds = k.slice(19); for (let n = 0; n <= 14; n++) { const q = keyOf(addDays(new Date(), n)); if (ds.includes(String((fromKey(q).getDay() + 6) % 7))) add(at(q, h), 'fp-pil-' + q, 'Está na hora da tua aula', 'O teu treinador está à espera, com calma.', './#/pilates'); } });
    ks.filter((k) => k.startsWith('gold:controlo:')).forEach((k) => {
      const q = k.slice(14, 24), id = k.slice(25);
      add(at(keyOf(addDays(fromKey(q), -30)), '10:00'), 'fp-gc30-' + id, 'Falta um mês para uma coisa tua', 'Abre a app para veres e marcares com calma.', './#/gold');
      add(at(q, '10:00'), 'fp-gc-' + id, 'Tens uma coisa para tratar hoje', 'Abre a app para veres.', './#/gold');
    });
    // O que o médico pediu com prazo, e a pessoa quis que se avisasse. Também só pela data que está na chave.
    const { horasDe } = await import('./vg-pedido.js');
    ks.filter((k) => k.startsWith('gold:pedido:')).forEach((k) => {
      const q = k.slice(12, 22), id = k.slice(23);
      horasDe(id[0]).forEach(([h, antes]) => add(at(keyOf(addDays(fromKey(q), -antes)), h), 'fp-gp' + antes + '-' + id, antes > 1 ? 'Falta um mês para uma coisa tua' : antes ? 'Amanhã tens uma coisa para tratar' : 'Tens uma coisa para tratar hoje', antes > 1 ? 'Abre a app para veres e marcares com calma.' : 'Abre a app para veres.', './#/gold/pedidos'));
    });
  } catch (e) { /* sem dados */ }

  // Instagram: publicações marcadas, 30 minutos antes.
  try {
    (await db.all('instagram')).filter(([k]) => !String(k).includes(':')).map(([, v]) => v).filter((p) => p && p.date && p.time && (p.status === 'Agendado' || p.status === 'Rascunho')).forEach((p) => {
      const fire = new Date(at(p.date, p.time).getTime() - 30 * 60000);
      const cap = String(p.caption || '').replace(/\s+/g, ' ').trim();
      add(fire, 'fp-ig-' + p.id + '-' + p.date, 'Publicar às ' + p.time + ' (' + (p.kind || 'post') + ')', cap ? (cap.length > 70 ? cap.slice(0, 70) + '…' : cap) : 'Tens uma publicação marcada no Instagram.', './#/instagram');
    });
  } catch (e) { /* sem dados */ }

  return out.sort((a, b) => a.fire - b.fire).slice(0, MAX);
}

let timer = null;
let running = null;
export function schedulePush(force = false, wait = 2500) {
  clearTimeout(timer);
  return new Promise((resolve) => { timer = setTimeout(() => resolve(sendQueue(force).catch(() => false)), wait); });
}

async function sendQueue(force) {
  if (!pushOn() || !pushReady()) return false;
  if (running) return running;
  running = (async () => {
    try {
      await confirmaRegisto().catch(() => {});
      const list = await buildAvisos();
      const hash = list.map((a) => a.fire.getTime() + a.tag + a.t + a.b).join('|');
      const prev = JSON.parse(localStorage.getItem(LS_HASH) || '{}');
      // Sem mudanças e enviado há menos de 6 horas: não é preciso voltar a enviar.
      if (!force && prev.h === hashOf(hash) && Date.now() - (prev.at || 0) < 6 * 3600000) return false;
      const nowIso = new Date().toISOString();
      const rows = [];
      for (const a of list) rows.push({ fire_at: a.fire.toISOString(), tag: a.tag, payload: await sealText(JSON.stringify({ t: a.t, b: a.b, u: a.u })) });
      await syncApi('/rest/v1/planner_push_queue?sent_at=is.null&fire_at=gt.' + encodeURIComponent(nowIso), { method: 'DELETE', headers: { Prefer: 'return=minimal' } });
      if (rows.length) await syncApi('/rest/v1/planner_push_queue', { method: 'POST', body: rows, headers: { Prefer: 'return=minimal' } });
      localStorage.setItem(LS_HASH, JSON.stringify({ h: hashOf(hash), at: Date.now(), n: rows.length }));
      return rows.length;
    } finally { running = null; }
  })();
  return running;
}
function hashOf(s) { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return h; }

export const pushInfo = () => { try { return JSON.parse(localStorage.getItem(LS_HASH) || '{}'); } catch (e) { return {}; } };

// Regista este aparelho no servidor de avisos. Com «novo», pede um endereço novo ao navegador.
async function regista(novo = false) {
  const reg = await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  if (sub && novo) { await sub.unsubscribe().catch(() => {}); sub = null; }
  const opts = { userVisibleOnly: true, applicationServerKey: urlB64(VAPID_PUBLIC) };
  if (!sub) {
    try { sub = await reg.pushManager.subscribe(opts); }
    catch (e) {
      const velho = await reg.pushManager.getSubscription();
      if (velho) await velho.unsubscribe().catch(() => {});
      sub = await reg.pushManager.subscribe(opts);
    }
  }
  const j = sub.toJSON();
  await syncApi('/rest/v1/planner_push_subs?on_conflict=endpoint', { method: 'POST', body: { endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth, ua: navigator.userAgent.slice(0, 200) }, headers: { Prefer: 'resolution=merge-duplicates,return=minimal' } });
  localStorage.setItem(LS_REG, JSON.stringify({ e: j.endpoint, at: Date.now() }));
}

// O navegador pode trocar ou perder o endereço deste aparelho, e o servidor apaga os que deixaram de responder.
// Sem esta confirmação os avisos continuavam «ligados» no ecrã e não chegavam a lado nenhum.
async function confirmaRegisto() {
  if (Notification.permission !== 'granted') return;
  const sub = await (await navigator.serviceWorker.ready).pushManager.getSubscription();
  const r = pushRegisto();
  if (sub && !r.erro && r.e === sub.endpoint && Date.now() - (r.at || 0) < 6 * 3600000) return;
  try {
    const la = sub ? await syncApi('/rest/v1/planner_push_subs?select=endpoint&endpoint=eq.' + encodeURIComponent(sub.endpoint)) : [];
    if (!pushOn()) return; // desligado entretanto
    if (sub && la && la.length) localStorage.setItem(LS_REG, JSON.stringify({ e: sub.endpoint, at: Date.now() }));
    else await regista(!!sub);
  } catch (e) {
    if (navigator.onLine) localStorage.setItem(LS_REG, JSON.stringify({ ...r, erro: 1, nome: e.name || '' }));
    throw e;
  }
}
export const pushRegisto = () => { try { return JSON.parse(localStorage.getItem(LS_REG) || '{}'); } catch (e) { return {}; } };

// Porque é que os avisos, estando ligados, não chegam a este aparelho ('' quando está tudo bem).
const ONDE = 'Mantém o dedo no ícone do FortyPlanner, abre as informações da app, entra em Notificações e liga-as. Depois volta aqui.';
export function pushFalha() {
  if (!pushSupported() || !pushOn()) return '';
  if (Notification.permission === 'denied') return 'As notificações do FortyPlanner estão bloqueadas neste aparelho. ' + (/Android/.test(navigator.userAgent) ? ONDE : 'Permite-as nas definições do navegador para este site.');
  if (Notification.permission !== 'granted') return 'Falta autorizares os avisos neste aparelho.';
  const r = pushRegisto();
  return r.erro ? 'Este aparelho não se conseguiu registar para os receber' + (r.nome ? ' (' + r.nome + ')' : '') + '.' : '';
}
// Voltar a ligar com um toque: pede a licença, um endereço novo e envia os avisos. Tem de ser chamada logo no toque.
export async function religaPush() {
  if (!pushReady()) throw new Error('Primeiro entra na sincronização: os avisos usam a tua conta.');
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') throw new Error(pushFalha());
  try { await regista(true); }
  catch (e) {
    if (!navigator.onLine) throw new Error('Sem internet. Tenta outra vez quando houver rede.');
    localStorage.setItem(LS_REG, JSON.stringify({ erro: 1, nome: e.name || '' }));
    throw new Error(pushFalha());
  }
  await sendQueue(true);
}

// Ligar: pede licença, regista este aparelho e envia os avisos.
export async function enablePush() {
  if (!pushSupported()) throw new Error('Este navegador não deixa receber avisos com a app fechada. No iPhone, primeiro instala a app no ecrã principal.');
  if (!pushReady()) throw new Error('Primeiro entra na sincronização: os avisos usam a tua conta.');
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') throw new Error('As notificações estão bloqueadas. Permite-as nas definições do navegador para este site.');
  await regista();
  localStorage.setItem(LS, '1');
  return sendQueue(true);
}

// Desligar neste aparelho.
export async function disablePush() {
  localStorage.removeItem(LS);
  localStorage.removeItem(LS_HASH);
  localStorage.removeItem(LS_REG);
  try {
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription();
    if (sub) {
      if (pushReady()) await syncApi('/rest/v1/planner_push_subs?endpoint=eq.' + encodeURIComponent(sub.endpoint), { method: 'DELETE', headers: { Prefer: 'return=minimal' } }).catch(() => {});
      await sub.unsubscribe();
    }
  } catch (e) { /* já estava desligado */ }
}

export function initPush() {
  if (!pushSupported()) return;
  let signed = null;
  onSyncState((st) => {
    if (signed === true && !st.signedIn && pushOn()) disablePush();
    if (st.signedIn && signed !== true) schedulePush(false, 6000);
    signed = st.signedIn;
  });
  document.addEventListener('visibilitychange', () => { schedulePush(false, document.hidden ? 0 : 3000); }); // ao voltar das definições do telemóvel, regista logo
  navigator.permissions?.query({ name: 'notifications' }).then((s) => { s.onchange = () => schedulePush(false, 500); }).catch(() => {});
  window.addEventListener('hashchange', () => schedulePush(false, 4000));
  window.addEventListener('fp-eventos', () => schedulePush(false, 3000));
  window.addEventListener('fp-sync', () => schedulePush(false, 8000));
  setInterval(() => { if (!document.hidden) schedulePush(false, 0); }, 30 * 60000);
}
