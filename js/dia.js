// Cartões do dia no Início (inspirados no painel "2027"): água, sono
// e movimento. Tudo em settings (sincroniza):
// 'corpo:AAAA-MM-DD' {agua, sono, mov, passos}, 'corpo-metas' com os mesmos nomes. Os passos são o total do dia. A água guarda-se em copos de 250 ml (0,5 L = 2) e mostra-se em litros.
// O Top 3, o Check-in, o «ano dia a dia» e o «Despejar a cabeça» saíram em dezembro de 2026; os registos antigos ('top3:', 'checkin:', 'cabeca') ficam guardados.
import { totalPassos, abrePassos } from './passos.js';
import { db } from './db.js';

const pad = (n) => String(n).padStart(2, '0');
const keyOf = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const fromKey = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (k, n) => { const d = fromKey(k); d.setDate(d.getDate() + n); return keyOf(d); };
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const DIAS1 = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
const num = (v) => String(v).replace('.', ',');
import { vibra as vib } from './toque.js';
import * as G from './inicio-pc.js'; // os desenhos das caixas
const vibra = (p = 12) => vib(p);

// Minutos escritos por extenso: 45 → «45 min», 300 → «5 h», 65 → «1 h 05 min».
export const horas = (min) => { const h = Math.floor(min / 60), m = min % 60; return h ? `${h} h${m ? ' ' + pad(m) + ' min' : ''}` : `${m} min`; };
const COPO = 250;
export const litros = (copos) => (Math.round(copos * COPO) / 1000).toLocaleString('pt-PT', { maximumFractionDigits: 3 }) + ' L';
// O campo da Água: a quantidade em mililitros.
export const campoAgua = ({ ml }, desfaz) => `<form class="mov-campo" data-qt="agua" novalidate>
  <label><input name="ml" inputmode="numeric" maxlength="4" autocomplete="off" placeholder="500" value="${esc(ml)}" aria-label="Água em mililitros"><span aria-hidden="true">ml</span></label>
  <button class="btn">Juntar</button>${desfaz ? '<button type="button" class="link-btn" data-a="agua-undo">Desfazer</button>' : ''}</form>`;
// O campo do Movimento: horas e minutos, de uma vez.
export const campoMov = ({ h, m }, desfaz) => `<form class="mov-campo" data-qt="mov" data-mov novalidate>
  <label><input name="h" inputmode="numeric" maxlength="2" autocomplete="off" placeholder="0" value="${esc(h)}" aria-label="Horas de movimento"><span aria-hidden="true">h</span></label>
  <label><input name="m" inputmode="numeric" maxlength="3" autocomplete="off" placeholder="00" value="${esc(m)}" aria-label="Minutos de movimento"><span aria-hidden="true">min</span></label>
  <button class="btn">Juntar</button>${desfaz ? '<button type="button" class="link-btn" data-a="mov-undo">Desfazer</button>' : ''}</form>`;

// O campo dos Passos: o total do dia, tal como o telemóvel o mostra; o mesmo campo muda a meta.
export const milhar = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, ' ');
export const campoPassos = ({ p }, desfaz, meta, ligado) => `<form class="mov-campo" data-qt="passos"${meta ? ' data-meta' : ''} novalidate>
  <label><input name="p" inputmode="numeric" maxlength="7" autocomplete="off" placeholder="${meta ? milhar(meta) : '0'}" value="${esc(p)}" aria-label="${meta ? 'Meta de passos por dia' : 'Passos de hoje, no total'}"><span aria-hidden="true">${meta ? 'por dia' : 'passos'}</span></label>
  <button class="btn">Guardar</button><span class="mov-l">${desfaz && !meta ? '<button type="button" class="link-btn" data-a="passos-undo">Desfazer</button>' : ''}<button type="button" class="link-btn" data-a="passos-meta">${meta ? 'Cancelar' : 'Mudar a meta'}</button>${meta ? '' : `<button type="button" class="link-btn" data-a="passos-tel">${ligado ? 'Do telemóvel' : 'Contar sozinho'}</button>`}</span></form>`;

export function mountDia(host, { toast = () => {} } = {}) {
  const el = document.createElement('div');
  el.className = 'dia-grid';
  let S = new Map();
  let today = keyOf(new Date());
  let mudaMeta = false; // o campo dos Passos está a mudar a meta
  let escrito = { h: '', m: '', ml: '', p: '' }; // o que está nos campos da Água e do Movimento: não se perde se os cartões se redesenharem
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

  const metas = () => ({ agua: 8, sono: 8, mov: 30, passos: 8000, ...get('corpo-metas', {}) });
  const corpo = (k = today) => ({ agua: 0, sono: 0, mov: 0, passos: 0, ...get('corpo:' + k, {}) });

  function aguaCard() {
    const c = corpo(), m = metas();
    const falta = Math.max(0, m.agua - c.agua);
    const campo = campoAgua(escrito, !!get('agua-last:' + today));
    const msg = c.agua >= m.agua ? 'Meta cumprida. Muito bem!' : c.agua === 0 ? 'Começa com um copo agora.' : 'Faltam ' + litros(falta) + '.';
    const nCopos = Number(c.agua.toFixed(1)).toLocaleString('pt-PT') + ' de ' + m.agua + ' copos';
    return G.agua({ agua: c.agua, meta: m.agua, texto: `${litros(c.agua)} de ${litros(m.agua)}. ${c.agua >= m.agua ? 'Meta cumprida.' : c.agua ? msg : 'Começa agora.'}`, nCopos, campo });
  }

  // Sono como no vídeo: céu de noite, a lua num arco (arrasta-a para mudar as horas) e as luas da semana.
  const sonoXY = (h) => { const t = Math.PI * (1 - Math.max(0, Math.min(12, h)) / 12); return [120 + 96 * Math.cos(t), 112 - 96 * Math.sin(t)]; };
  const hm = (h) => { const H = Math.floor(h), M = Math.round((h - H) * 60); return `${H}<tspan class="u">h</tspan>${M ? ` ${M}<tspan class="u">m</tspan>` : ''}`; };
  function lua(frac, cx) {
    const f = Math.max(0, Math.min(1, frac));
    return `<g transform="translate(${cx} 12)"><circle r="9" class="lu-b"/>${f > 0 ? `<clipPath id="lu-${cx}"><circle r="9"/></clipPath><g clip-path="url(#lu-${cx})"><circle r="9" class="lu-c"/><circle r="9" cx="${(-18 * (1 - f)).toFixed(1)}" class="lu-s"/></g>` : ''}</g>`;
  }
  function sonoCard() {
    const m = metas();
    const days = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
    const vals = days.map((k) => corpo(k).sono);
    const logged = vals.filter((v) => v > 0);
    const avg = logged.length ? Math.round(logged.reduce((a, b) => a + b, 0) / logged.length * 10) / 10 : 0;
    const h = vals[6];
    const [mx, my] = sonoXY(h);
    const msg = !h ? 'Arrasta a lua para dizer quanto dormiste' : h >= m.sono ? 'Dormiste bem. Boa!' : `Faltou ${num(Math.round((m.sono - h) * 10) / 10)} h para a meta`;
    const luas = vals.map((v, i) => lua(v / m.sono, 17 + i * 34)).join('') + days.map((k, i) => `<text x="${17 + i * 34}" y="34" class="lu-t${i === 6 ? ' now' : ''}">${DIAS1[fromKey(k).getDay()]}</text>`).join('');
    return G.sono({ h, mx, my, hm: hm(h), msg: msg + '.', media: avg, luas });
  }

  function movCard() {
    const c = corpo(), m = metas(), passos = totalPassos(S, today);
    const sem = Array.from({ length: 7 }, (_, i) => corpo(addDays(today, i - 6)).mov);
    return G.mov({ passos, metaPassos: m.passos, campoPassos: campoPassos(escrito, !!get('passos-last:' + today), mudaMeta ? m.passos : 0, get('ligacao:passos')?.on), min: c.mov, meta: m.mov, dias: sem.filter((v) => v > 0).length, semana: sem.reduce((a, b) => a + b, 0), campo: campoMov(escrito, !!get('mov-last:' + today)) });
  }

  function paint() {
    const act = document.activeElement;
    const bt = act && el.contains(act) && act.dataset.corpo ? `[data-corpo="${act.dataset.corpo}"][data-d="${act.dataset.d}"]` : null;
    el.innerHTML = aguaCard() + sonoCard() + movCard();
    if (bt) el.querySelector(bt)?.focus({ preventScroll: true });
  }

  const onClick = async (e) => {
    const b = e.target.closest('button');
    if (!b || !el.contains(b)) return;
    const d = b.dataset;
    if (d.corpo) {
      const c = corpo(); const delta = Number(d.d);
      const max = { agua: 30, sono: 14 }[d.corpo];
      c[d.corpo] = Math.max(0, Math.min(max, Math.round((c[d.corpo] + delta) * 1000) / 1000));
      await set('corpo:' + today, c);
      vibra(); paint();
      const m = metas();
      if (delta > 0 && d.corpo === 'agua' && c.agua >= m.agua && c.agua - delta < m.agua) toast('Meta da água cumprida 💧');
      return;
    }
    if (d.a === 'passos-meta') { mudaMeta = !mudaMeta; escrito.p = ''; paint(); el.querySelector('[data-qt=passos] input').focus(); return; }
    if (d.a === 'passos-tel') { abrePassos(); return; }
    if (d.a === 'passos-undo') { // volta ao número que estava antes
      const last = get('passos-last:' + today); if (!last) return;
      const c = corpo(); c.passos = last.antes; await set('corpo:' + today, c); await set('passos-last:' + today, null); paint(); return;
    }
    if (d.a === 'mov-undo' || d.a === 'agua-undo') {
      const q = d.a.split('-')[0], last = get(q + '-last:' + today); if (!last) return;
      const c = corpo(); c[q] = Math.max(0, Math.round((c[q] - last) * 1000) / 1000);
      await set('corpo:' + today, c); await set(q + '-last:' + today, 0); paint();
    }
  };
  el.addEventListener('click', onClick);
  el.addEventListener('input', (e) => {
    if (!e.target.closest('[data-qt]')) return;
    e.target.value = e.target.value.replace(/\D/g, ''); escrito[e.target.name] = e.target.value;
  });
  el.addEventListener('submit', async (e) => {
    const f = e.target.closest('[data-qt]'); if (!f) return;
    e.preventDefault();
    if (f.dataset.qt === 'passos') {
      const n = Number(f.p.value.replace(/\D/g, '')), c = corpo(), antes = c.passos, contado = totalPassos(S, today), meta = metas().passos;
      if (!f.p.value || (mudaMeta && !n)) { toast(mudaMeta ? 'Escreve a meta de passos por dia.' : 'Escreve quantos passos deste hoje.'); f.p.focus(); return; }
      if (n > 150000) { toast('O máximo são 150 000 passos.'); f.p.select(); return; }
      escrito.p = '';
      if (mudaMeta) { mudaMeta = false; await set('corpo-metas', { ...get('corpo-metas', {}), passos: n }); toast(`Meta: ${milhar(n)} passos por dia`); }
      else {
        c.passos = n; await set('corpo:' + today, c); await set('passos-last:' + today, { antes });
        toast(n < contado && antes < contado ? `O telemóvel já contou ${milhar(contado)} passos hoje.` : contado < meta && n >= meta ? 'Meta dos passos cumprida' : `${milhar(n)} passos hoje`);
      }
      vibra(); paint(); el.querySelector('[data-a=passos-undo], [data-a=passos-meta]')?.focus({ preventScroll: true }); return;
    }
    const q = f.dataset.qt, agua = q === 'agua', c = corpo(), antes = c[q], meta = metas()[q], campo = f.querySelector('input');
    const mais = agua ? Number(f.ml.value || 0) / COPO : Number(f.h.value || 0) * 60 + Number(f.m.value || 0);
    if (!mais) { toast(agua ? 'Escreve quantos mililitros bebeste.' : 'Escreve quanto tempo te mexeste.'); campo.focus(); return; }
    if (antes + mais > (agua ? 30 : 1440)) { toast(agua ? 'O máximo por dia são 7,5 litros.' : 'Um dia só tem 24 horas.'); campo.select(); return; }
    c[q] = Math.round((antes + mais) * 1000) / 1000;
    escrito = agua ? { ...escrito, ml: '' } : { ...escrito, h: '', m: '' };
    await set('corpo:' + today, c); await set(q + '-last:' + today, mais);
    vibra(); paint();
    el.querySelector(`[data-a=${q}-undo]`)?.focus({ preventScroll: true });
    toast(antes < meta && c[q] >= meta ? (agua ? 'Meta da água cumprida 💧' : 'Meta de movimento cumprida') : agua ? litros(mais) + ' de água' : horas(mais) + ' de movimento');
  });
  // Arrastar a lua do sono.
  let arrasto = null;
  const horasDe = (ev, svg) => { const q = new DOMPoint(ev.clientX, ev.clientY).matrixTransform(svg.getScreenCTM().inverse()), x = q.x - 120, y = 112 - q.y; let t = Math.atan2(Math.max(0, y), x); return Math.round((1 - t / Math.PI) * 12 * 2) / 2; };
  const moveLua = (svg, h) => { const [x, y] = sonoXY(h); svg.querySelector('.so-lua').setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)})`); svg.querySelector('.so-arc-on').setAttribute('stroke-dasharray', `${h} 12`); svg.querySelector('.so-h').innerHTML = hm(h); };
  el.addEventListener('pointerdown', (ev) => { const svg = ev.target.closest('[data-sono-arco]'); if (!svg) return; ev.preventDefault(); svg.setPointerCapture(ev.pointerId); arrasto = { svg, h: horasDe(ev, svg) }; moveLua(svg, arrasto.h); });
  el.addEventListener('pointermove', (ev) => { if (!arrasto) return; const h = horasDe(ev, arrasto.svg); if (h !== arrasto.h) { arrasto.h = h; moveLua(arrasto.svg, h); vibra(); } });
  const largaLua = async () => { if (!arrasto) return; const h = arrasto.h; arrasto = null; const c = corpo(); c.sono = h; await set('corpo:' + today, c); paint(); };
  el.addEventListener('pointerup', largaLua); el.addEventListener('pointercancel', largaLua);
  el.addEventListener('keydown', async (ev) => { const svg = ev.target.closest && ev.target.closest('[data-sono-arco]'); if (!svg || !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(ev.key)) return; ev.preventDefault(); const c = corpo(); c.sono = Math.max(0, Math.min(12, c.sono + (ev.key === 'ArrowRight' || ev.key === 'ArrowUp' ? 0.5 : -0.5))); await set('corpo:' + today, c); paint(); el.querySelector('[data-sono-arco]')?.focus(); });
  const onSync = () => { if (!el.contains(document.activeElement)) load(); };
  window.addEventListener('fp-sync', onSync); window.addEventListener('fp-passos', load);
  load();
  return {
    el,
    attach(slot) { if (slot && el.parentNode !== slot) slot.appendChild(el); },
    refresh: load,
    destroy() { window.removeEventListener('fp-sync', onSync); window.removeEventListener('fp-passos', load); el.remove(); }
  };
}
