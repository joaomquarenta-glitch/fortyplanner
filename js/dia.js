// Cartões do dia no Início (inspirados no painel "2027"): água, sono
// e movimento. Tudo em settings (sincroniza):
// 'corpo:AAAA-MM-DD' {agua, sono, mov}, 'corpo-metas' {agua, sono, mov}. A água guarda-se em copos de 250 ml (0,5 L = 2) e mostra-se em litros.
// O Top 3, o Check-in, o «ano dia a dia» e o «Despejar a cabeça» saíram em dezembro de 2026; os registos antigos ('top3:', 'checkin:', 'cabeca') ficam guardados.
import { db } from './db.js';

const pad = (n) => String(n).padStart(2, '0');
const keyOf = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const fromKey = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (k, n) => { const d = fromKey(k); d.setDate(d.getDate() + n); return keyOf(d); };
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const DIAS1 = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
const num = (v) => String(v).replace('.', ',');
import { vibra as vib } from './toque.js';
const vibra = (p = 12) => vib(p);

const IC = {
  agua: 'M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z',
  sono: 'M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z',
  mov: 'M13 4a2 2 0 1 0 0 .01 M10 21l2-6 3 3v3 M7 12l3-3 4 1 3 3 M12 9l-1 6'
};
const ic = (k) => `<span class="dia-ic" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="${IC[k]}"/></svg></span>`;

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

// «grande» devolve os desenhos de computador (inicio-pc.js), ou null no telemóvel.
export function mountDia(host, { toast = () => {}, grande = () => null } = {}) {
  const el = document.createElement('div');
  el.className = 'dia-grid';
  let S = new Map();
  let today = keyOf(new Date());
  let aguaPrev = null; // nível anterior do copo, para animar a subida da água
  let escrito = { h: '', m: '', ml: '' }; // o que está nos campos da Água e do Movimento: não se perde se os cartões se redesenharem
  const get = (k, d) => (S.has(k) ? S.get(k) : d);
  const set = async (k, v) => { S.set(k, v); await db.set('settings', k, v); };

  async function load() {
    today = keyOf(new Date());
    S = new Map(await db.all('settings').catch(() => []));
    paint();
  }

  const metas = () => ({ agua: 8, sono: 8, mov: 30, ...get('corpo-metas', {}) });
  const corpo = (k = today) => ({ agua: 0, sono: 0, mov: 0, ...get('corpo:' + k, {}) });

  function aguaCard() {
    const c = corpo(), m = metas();
    const pct = Math.min(1, c.agua / m.agua);
    queueMicrotask(() => { aguaPrev = pct; });
    // Copo grande: interior de y=56 (cheio) a y=168 (vazio). O jarro deita água pelo bico (100,6).
    const Y = (f) => (168 - 112 * f).toFixed(1);
    const ml = Math.round(c.agua * COPO), falta = Math.max(0, m.agua - c.agua);
    const campo = campoAgua(escrito, !!get('agua-last:' + today));
    const onda = 'M-80 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 V200 H-80z';
    const marcas = [0.25, 0.5, 0.75, 1].map((f) => `<path d="M${(104 - 6 * (1 - f)).toFixed(1)} ${Y(f)}h-7" class="g-marca"/>`).join('') + [0.125, 0.375, 0.625, 0.875].map((f) => `<path d="M${(104.6 - 6 * (1 - f)).toFixed(1)} ${Y(f)}h-4" class="g-marca"/>`).join('');
    const bolhas = [[46, 0, 2.2], [58, .7, 1.6], [70, 1.4, 2], [52, 2.1, 1.3], [80, 2.8, 1.7], [64, 3.5, 1.2]].map(([x, dl, r]) => `<circle class="g-bol" cx="${x}" cy="4" r="${r}" style="--dl:${dl}s"/>`).join('');
    const copos = Array.from({ length: m.agua }, (_, i) => { const on = i < c.agua; const dd = (i + 1) - c.agua || -1; return `<button class="dia-cup${on ? ' on' : ''}" data-corpo="agua" data-d="${dd}" aria-label="${i + 1} copos"><svg viewBox="0 0 16 20" aria-hidden="true"><path d="M2 2h12l-1.6 16H3.6z"/><path class="f"${on && c.agua - i < 1 ? ` style="clip-path:inset(${Math.round((1 - (c.agua - i)) * 100)}% 0 0 0)"` : ''} d="M3.1 8h9.8l-1 9.8H4.1z"/></svg></button>`; }).join('');
    const copo = `<svg class="dia-glass" viewBox="0 0 172 184" aria-hidden="true"><defs>
            <clipPath id="dia-gc"><path d="M17 49h94l-9.5 120h-75z"/></clipPath>
            <clipPath id="dia-jc"><path d="M2 1C6 -1 9 -4 12 -6H46L44 0C46 4 48 10 47 18L44 46C43 52 39 54 34 54H20C15 54 11 52 10 46L7 18C6 10 5 5 2 1Z"/></clipPath>
            <linearGradient id="dia-gw" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9fdcff"/><stop offset=".35" stop-color="#5ab8f0"/><stop offset="1" stop-color="#2f86c9"/></linearGradient>
            <linearGradient id="dia-gv" x1="0" x2="1"><stop offset="0" stop-color="#fff" stop-opacity=".7"/><stop offset=".18" stop-color="#fff" stop-opacity=".12"/><stop offset=".7" stop-color="#fff" stop-opacity=".02"/><stop offset=".92" stop-color="#fff" stop-opacity=".35"/><stop offset="1" stop-color="#fff" stop-opacity=".1"/></linearGradient>
            <linearGradient id="dia-gl" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#d4efff"/><stop offset=".5" stop-color="#7cc8f5"/><stop offset="1" stop-color="#4aa6e0"/></linearGradient>
            <radialGradient id="dia-gs" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#2f86c9" stop-opacity=".35"/><stop offset="1" stop-color="#2f86c9" stop-opacity="0"/></radialGradient>
          </defs>
          <ellipse cx="64" cy="174" rx="54" ry="8" fill="url(#dia-gs)"/>
          <path d="M14 46h100l-10 124q-.5 6-6.5 6h-67q-6 0-6.5-6z" class="g-out"/>
          <g clip-path="url(#dia-gc)"><g class="g-lvl" data-y="${Y(pct)}" style="transform:translateY(${Y(aguaPrev ?? pct)}px)">
            <path class="g-wave b" d="${onda}"/><path class="g-wave" d="${onda}"/>
            <path class="g-raio" d="M30 6 L22 160 M44 6 L40 160" />
            ${c.agua ? '<g class="g-gelo"><rect x="34" y="-9" width="19" height="17" rx="4.5" transform="rotate(-14 43 0)"/><rect x="58" y="-7" width="17" height="15" rx="4" transform="rotate(16 66 0)"/><rect x="76" y="-4" width="13" height="12" rx="3.2" transform="rotate(-6 82 2)"/></g>' : ''}${c.agua ? bolhas : ''}
          </g><path class="g-jorro-in" d="M96 0V170"/></g>
          <path d="M14 46h100l-10 124q-.5 6-6.5 6h-67q-6 0-6.5-6z" fill="url(#dia-gv)"/>
          <path d="M22 168.5q42 6 84 0" class="g-fundo"/>
          ${marcas}
          <ellipse class="g-boca" cx="64" cy="46" rx="50" ry="5"/>
          <path d="M24 58l-6.5 100" class="g-brilho"/><path d="M30 60l-1.2 18" class="g-brilho s"/>
          <path class="g-jorro" d="M100 6C99 22 96.5 34 96 ${Y(pct)}"/><path class="g-jorro fino" d="M100 6C99 22 96.5 34 96 ${Y(pct)}"/>
          <g class="g-salpico" style="transform:translateY(${Y(pct)}px)"><circle cx="90" cy="-4" r="1.6"/><circle cx="102" cy="-6" r="1.3"/><circle cx="95" cy="-9" r="1"/></g>
          <g transform="translate(100 6)"><g class="g-jarro">
            <path d="M44 6C62 3 66 13 64 23C62 34 53 38 45 37" class="j-asa"/>
            <path d="M2 1C6 -1 9 -4 12 -6H46L44 0C46 4 48 10 47 18L44 46C43 52 39 54 34 54H20C15 54 11 52 10 46L7 18C6 10 5 5 2 1Z" class="j-corpo"/>
            <g clip-path="url(#dia-jc)"><path d="M-10 20q8 -3 16 0t16 0 16 0 16 0 16 0V70H-10z" fill="url(#dia-gl)" class="j-agua"/></g>
            <path d="M2 1C6 -1 9 -4 12 -6H46L44 0C46 4 48 10 47 18L44 46C43 52 39 54 34 54H20C15 54 11 52 10 46L7 18C6 10 5 5 2 1Z" class="j-vidro"/>
            <path d="M14 10l3 34" class="j-brilho"/>
          </g></g>
          <text x="64" y="${pct > 0.42 ? 150 : 112}" class="g-txt${pct > 0.42 ? ' in' : ''}">${ml} ml</text>
        </svg>`;
    const msg = c.agua >= m.agua ? 'Meta cumprida. Muito bem!' : c.agua === 0 ? 'Começa com um copo agora.' : 'Faltam ' + litros(falta) + '.';
    const nCopos = Number(c.agua.toFixed(1)).toLocaleString('pt-PT') + ' de ' + m.agua + ' copos';
    const G = grande(); if (G) return G.agua({ agua: c.agua, meta: m.agua, texto: `${litros(c.agua)} de ${litros(m.agua)}. ${c.agua >= m.agua ? 'Meta cumprida.' : c.agua ? msg : 'Começa agora.'}`, nCopos, campo });
    return `<section class="card dia-card dia-agua${c.agua >= m.agua ? ' meta' : ''}">
      <div class="dia-head">${ic('agua')}<b>Água</b><span class="dia-meta">${nCopos}</span></div>
      <div class="dia-agua-body">
        ${copo}
        <div class="dia-agua-info"><div class="dia-big"><span>${litros(c.agua)}</span><small> de ${litros(m.agua)}</small></div>
          <p class="dia-agua-msg">${msg}</p>
          <div class="dia-cups">${copos}</div>
          <div class="dia-pm"><button class="dia-round" data-corpo="agua" data-d="-1" aria-label="Menos um copo">−</button><button class="dia-round on dia-mais" data-corpo="agua" data-d="1" aria-label="Deitar mais um copo"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg><span class="m-l">Deitar um copo</span><span class="m-c">Copo</span></button></div></div>
      </div>
      ${campo}
    </section>`;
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
    const estrelas = Array.from({ length: 16 }, (_, i) => `<circle cx="${(i * 53) % 236 + 2}" cy="${(i * 29) % 70 + 6}" r="${i % 3 ? 0.8 : 1.3}" style="--d:${(i * 0.37) % 3}s"/>`).join('');
    const msg = !h ? 'Arrasta a lua para dizer quanto dormiste' : h >= m.sono ? 'Dormiste bem. Boa!' : `Faltou ${num(Math.round((m.sono - h) * 10) / 10)} h para a meta`;
    const luas = vals.map((v, i) => lua(v / m.sono, 17 + i * 34)).join('') + days.map((k, i) => `<text x="${17 + i * 34}" y="34" class="lu-t${i === 6 ? ' now' : ''}">${DIAS1[fromKey(k).getDay()]}</text>`).join('');
    const G = grande(); if (G) return G.sono({ h, mx, my, hm: hm(h), msg: msg + '.', media: avg, luas });
    return `<section class="card dia-card dia-sono noite">
      <div class="dia-head">${ic('sono')}<b>Sono</b><span class="dia-meta">${logged.length ? 'média ' + num(avg) + ' h' : 'meta ' + num(m.sono) + ' h'}</span></div>
      <div class="sono-ceu">
        <svg class="sono-arco" viewBox="0 0 240 124" role="slider" tabindex="0" aria-label="Horas de sono" aria-valuemin="0" aria-valuemax="12" aria-valuenow="${h}" data-sono-arco>
          <g class="so-est">${estrelas}</g>
          <path d="M24 112 A96 96 0 0 1 216 112" class="so-arc"/>
          <path d="M24 112 A96 96 0 0 1 216 112" class="so-arc-on" pathLength="12" stroke-dasharray="${Math.min(12, h)} 12"/>
          <line x1="8" y1="112" x2="232" y2="112" class="so-hor"/>
          <g class="so-lua" transform="translate(${mx.toFixed(1)} ${my.toFixed(1)})"><circle r="15" class="so-halo"/><circle r="10" class="so-moon"/><circle r="2.2" cx="-3" cy="-2" class="so-cr"/><circle r="1.4" cx="3.5" cy="3" class="so-cr"/></g>
          <text x="120" y="96" class="so-h">${hm(h)}</text>
        </svg>
        <p class="sono-msg">${msg}</p>
      </div>
      <div class="sono-luas"><svg viewBox="0 0 238 36" role="img" aria-label="Sono dos últimos 7 dias">${luas}</svg>
        <div class="dia-pm"><button class="dia-round" data-corpo="sono" data-d="-0.5" aria-label="Menos meia hora">−</button><button class="dia-round" data-corpo="sono" data-d="0.5" aria-label="Mais meia hora">+</button></div></div>
    </section>`;
  }

  function movCard() {
    const c = corpo(), m = metas();
    const pct = Math.min(1, c.mov / m.mov);
    const G = grande();
    if (G) { const sem = Array.from({ length: 7 }, (_, i) => corpo(addDays(today, i - 6)).mov); return G.mov({ min: c.mov, meta: m.mov, dias: sem.filter((v) => v > 0).length, semana: sem.reduce((a, b) => a + b, 0), campo: campoMov(escrito, !!get('mov-last:' + today)) }); }
    return `<section class="card dia-card dia-mov">
      <div class="dia-head">${ic('mov')}<b>Movimento</b><span class="dia-meta">${horas(c.mov)} de ${horas(m.mov)}</span></div>
      <div class="dia-mov-body">
        <div class="dia-ring${pct >= 1 ? ' full' : ''}"><svg viewBox="0 0 80 80" aria-hidden="true"><circle cx="40" cy="40" r="33" class="bg"/><circle cx="40" cy="40" r="33" class="fg" stroke-dasharray="${(pct * 207.3).toFixed(1)} 207.3"/></svg>${c.mov < 60 ? `<b>${c.mov}</b><small>min</small>` : `<b class="hm">${Math.floor(c.mov / 60)}:${pad(c.mov % 60)}</b><small>horas</small>`}</div>
        ${campoMov(escrito, !!get('mov-last:' + today))}
      </div>
    </section>`;
  }

  function paint() {
    const act = document.activeElement;
    const bt = act && el.contains(act) && act.dataset.corpo ? `[data-corpo="${act.dataset.corpo}"][data-d="${act.dataset.d}"]` : null;
    el.innerHTML = aguaCard() + sonoCard() + movCard();
    if (bt) el.querySelector(bt)?.focus({ preventScroll: true });
  }

  // O copo grande do telemóvel: a água sobe (com o jarro a deitar) ou desce até ao novo nível.
  const deita = (delta) => {
    const lv = el.querySelector('.g-lvl'), g = el.querySelector('.dia-glass'); if (!lv) return;
    const sobe = () => { lv.style.transform = `translateY(${lv.dataset.y}px)`; };
    requestAnimationFrame(() => requestAnimationFrame(() => { if (delta > 0) { g.classList.add('deita'); setTimeout(() => g.classList.remove('deita'), 1500); setTimeout(sobe, 320); } else sobe(); }));
  };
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
      if (d.corpo === 'agua') deita(delta);
      const m = metas();
      if (delta > 0 && d.corpo === 'agua' && c.agua >= m.agua && c.agua - delta < m.agua) toast('Meta da água cumprida 💧');
      return;
    }
    if (d.a === 'mov-undo' || d.a === 'agua-undo') {
      const q = d.a.split('-')[0], last = get(q + '-last:' + today); if (!last) return;
      const c = corpo(); c[q] = Math.max(0, Math.round((c[q] - last) * 1000) / 1000);
      await set('corpo:' + today, c); await set(q + '-last:' + today, 0); paint(); if (q === 'agua') deita(-last);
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
    const q = f.dataset.qt, agua = q === 'agua', c = corpo(), antes = c[q], meta = metas()[q], campo = f.querySelector('input');
    const mais = agua ? Number(f.ml.value || 0) / COPO : Number(f.h.value || 0) * 60 + Number(f.m.value || 0);
    if (!mais) { toast(agua ? 'Escreve quantos mililitros bebeste.' : 'Escreve quanto tempo te mexeste.'); campo.focus(); return; }
    if (antes + mais > (agua ? 30 : 1440)) { toast(agua ? 'O máximo por dia são 7,5 litros.' : 'Um dia só tem 24 horas.'); campo.select(); return; }
    c[q] = Math.round((antes + mais) * 1000) / 1000;
    escrito = agua ? { ...escrito, ml: '' } : { ...escrito, h: '', m: '' };
    await set('corpo:' + today, c); await set(q + '-last:' + today, mais);
    vibra(); paint(); if (agua) deita(mais);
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
  window.addEventListener('fp-sync', onSync);
  load();
  return {
    el,
    attach(slot) { if (slot && el.parentNode !== slot) slot.appendChild(el); },
    refresh: load,
    destroy() { window.removeEventListener('fp-sync', onSync); el.remove(); }
  };
}
