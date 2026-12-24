// Revisão do mês no Início e as regras do que conta como cumprido em cada dia (usadas pela secção Revisão).
// Tudo em settings (sincroniza):
//  'revisao:AAAA-MM'          {certo, travou, repetir, mudar, nota 1-10} (o mesmo registo da secção Revisão)
// Os Contadores saíram em dezembro de 2026. Os registos antigos ficam e a Revisão continua a contá-los:
//  'trk:<id>'                 {id, tipo contar|semana|sem|tempo|cargas, nome, meta, inicio, escorregoes[], created}
//  'trkv:AAAA-MM-DD:<id>'     valor do dia
import { db } from './db.js';
import { vibra as vib } from './toque.js';

const pad = (n) => String(n).padStart(2, '0');
const keyOf = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const fromKey = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (k, n) => { const d = fromKey(k); d.setDate(d.getDate() + n); return keyOf(d); };
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const seg = (k) => { const d = fromKey(k); return addDays(k, -((d.getDay() + 6) % 7)); }; // segunda-feira da semana
const vibra = (p) => vib(p);

const IC_REV = '<span class="dia-ic" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 4h11l3 3v13H5z M8 10h8 M8 14h8 M8 18h5"/></svg></span>';

// O que conta como cumprido em cada dia (hábitos e contadores). Também usado pela Revisão.
// S: () => Map das settings; hoje: () => 'AAAA-MM-DD'.
export function regras(S, hoje) {
  const get = (k, d) => (S().has(k) ? S().get(k) : d);
  const trks = () => [...S()].filter(([k]) => String(k).startsWith('trk:')).map(([, v]) => v).filter((t) => t && t.tipo).sort((a, b) => (a.created || '').localeCompare(b.created || ''));
  const val = (t, k = hoje()) => Number(get(`trkv:${k}:${t.id}`, 0)) || 0;
  const desde = (t) => (t.created || '').slice(0, 10) || hoje();

  // ---------- se o dia contou ----------
  const sl = (t) => new Set(t.escorregoes || []);
  const cumpriu = (t, k) => {
    if (t.tipo === 'contar' || t.tipo === 'tempo') return val(t, k) >= (t.meta || 1);
    if (t.tipo === 'semana') return val(t, k) > 0;
    if (t.tipo === 'sem') return k >= (t.inicio || desde(t)) && !sl(t).has(k);
    return false;
  };
  const conta = (t) => t.tipo !== 'cargas';
  const habitos = () => [...S()].filter(([k]) => String(k).startsWith('habito:')).map(([, v]) => v).filter(Boolean);
  const habitOn = (h, k) => !h.days || !h.days.length || h.days.includes(fromKey(k).getDay());
  function itensDia(k) {
    const out = [];
    for (const h of habitos()) if (habitOn(h, k) && (h.created || '').slice(0, 10) <= k) out.push({ id: 'h' + h.id, nome: h.name, ok: (Number(get(`hfeito:${k}:${h.id}`, 0)) || 0) >= (h.goal || 1) });
    for (const t of trks()) if (conta(t) && desde(t) <= k && (t.tipo !== 'semana')) out.push({ id: 't' + t.id, nome: t.nome, ok: cumpriu(t, k) });
    for (const t of trks()) if (t.tipo === 'semana' && desde(t) <= k) { const w = seg(k); const feitos = [0, 1, 2, 3, 4, 5, 6].map((i) => addDays(w, i)).filter((d) => d <= k && val(t, d)).length; if (val(t, k)) out.push({ id: 't' + t.id, nome: t.nome, ok: true }); else if (feitos < (t.meta || 1) && k > addDays(w, 6 - Math.max(0, (t.meta || 1) - feitos))) out.push({ id: 't' + t.id, nome: t.nome, ok: false }); }
    return out;
  }
  return { trks, val, desde, sl, cumpriu, conta, itensDia };
}

export function mountMetas() {
  const el = document.createElement('div');
  el.className = 'dia-grid mt-grid';
  let S = new Map();
  let today = keyOf(new Date());
  let mesRev = null;
  const get = (k, d) => (S.has(k) ? S.get(k) : d);
  // Tocar enquanto os dados ainda se estão a ler não pode perder o que se fez: nesse caso lê-se outra vez.
  let mexidas = 0, porGuardar = Promise.resolve();
  const set = async (k, v) => { S.set(k, v); mexidas++; const g = db.set('settings', k, v); porGuardar = Promise.allSettled([porGuardar, g]); await g; };
  const le = async () => { for (;;) { const n = mexidas; await porGuardar; const m = new Map(await db.all('settings').catch(() => [])); if (n === mexidas) return m; } };

  async function load() {
    today = keyOf(new Date());
    S = await le();
    paint();
  }
  // ---------- revisão do mês ----------
  function revCard() {
    const atual = today.slice(0, 7); const dDia = Number(today.slice(8));
    const ant = (m, n) => { const [y, mo] = m.split('-').map(Number); const d = new Date(y, mo - 1 + n, 1); return d.getFullYear() + '-' + pad(d.getMonth() + 1); };
    const sel = mesRev || (dDia <= 7 ? ant(atual, -1) : atual);
    const meses = [ant(atual, -3), ant(atual, -2), ant(atual, -1), atual];
    const r = get('revisao:' + sel, {}); const fimMes = new Date(+atual.slice(0, 4), +atual.slice(5), 0).getDate();
    const hora = (dDia >= fimMes - 2 && !get('revisao:' + atual, {}).nota) || (dDia <= 7 && !get('revisao:' + ant(atual, -1), {}).nota);
    const q = (k, t, ph) => `<label class="mt-q"><span>${t}</span><textarea rows="2" data-rev="${k}" maxlength="600" placeholder="${ph}">${esc(r[k] || '')}</textarea></label>`;
    return `<section class="card dia-card mt-rev">
      <div class="dia-head">${IC_REV}<b>Revisão do mês</b>${hora ? '<span class="mt-hora">Está na hora</span>' : ''}<span class="dia-meta">4 perguntas · guarda sozinho</span></div>
      <div class="mt-meses">${meses.map((m) => { const n = get('revisao:' + m, {}).nota; return `<button class="${m === sel ? 'on' : ''}" data-rmes="${m}">${MESES[+m.slice(5) - 1].slice(0, 3)}${n ? ' · ' + n : ''}</button>`; }).join('')}</div>
      <div class="mt-qs">${q('certo', 'O que correu bem este mês?', 'Uma vitória, mesmo pequena')}${q('travou', 'O que travou?', 'Sem culpa, só para perceber')}${q('repetir', 'Uma coisa que quero repetir', 'Algo que resultou e vale manter')}</div>
      <div class="mt-q"><span>A minha nota para ${MESES[+sel.slice(5) - 1]}</span><div class="mt-nota" role="radiogroup">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => `<button role="radio" aria-checked="${r.nota === n}" class="${r.nota === n ? 'on' : ''}" data-nota="${n}">${n}</button>`).join('')}</div></div>
      <div class="mt-rev-ir"><span>Ver o resumo completo:</span><a href="#/revisao/semana">semana</a><a href="#/revisao/mes">mês</a></div>
    </section>`;
  }

  function paint() {
    const act = document.activeElement; const keep = act && el.contains(act) && act.dataset.rev ? [act.dataset.rev, act.selectionStart] : null;
    el.innerHTML = revCard();
    if (keep) { const t = el.querySelector(`[data-rev="${keep[0]}"]`); if (t) { t.focus(); t.setSelectionRange(keep[1], keep[1]); } }
  }

  // ---------- eventos ----------
  let revT = null;
  const onInput = (e) => { const k = e.target.dataset.rev; if (!k) return; const m = el.querySelector('.mt-meses .on')?.dataset.rmes; if (!m) return; clearTimeout(revT); revT = setTimeout(() => { const r = { ...get('revisao:' + m, {}) }; el.querySelectorAll('[data-rev]').forEach((ta) => { r[ta.dataset.rev] = ta.value; }); set('revisao:' + m, r); }, 600); };
  const onClick = async (e) => {
    const b = e.target.closest('button'); if (!b || !el.contains(b)) return; const d = b.dataset;
    if (d.rmes) { mesRev = d.rmes; paint(); return; }
    if (d.nota) { const m = el.querySelector('.mt-meses .on').dataset.rmes; const r = { ...get('revisao:' + m, {}) }; el.querySelectorAll('[data-rev]').forEach((ta) => { r[ta.dataset.rev] = ta.value; }); r.nota = r.nota === Number(d.nota) ? null : Number(d.nota); await set('revisao:' + m, r); vibra(); paint(); }
  };
  el.addEventListener('input', onInput);
  el.addEventListener('click', onClick);
  const onSync = () => { if (!el.contains(document.activeElement)) load(); };
  window.addEventListener('fp-sync', onSync);
  load();
  return {
    el,
    attach(slot) { if (slot && el.parentNode !== slot) slot.appendChild(el); },
    refresh: load,
    destroy() { window.removeEventListener('fp-sync', onSync); clearTimeout(revT); el.remove(); }
  };
}
