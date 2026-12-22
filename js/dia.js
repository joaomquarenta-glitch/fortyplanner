// Cartões do dia no Início (inspirados no painel "2027"): despejar a cabeça, top 3, água, sono,
// movimento, check-in e o ano em quadradinhos. Tudo em settings (sincroniza):
// 'cabeca' (rascunho), 'top3:AAAA-MM-DD' [{t, done}], 'corpo:AAAA-MM-DD' {agua, sono, mov},
// 'corpo-metas' {agua, sono, mov}, 'checkin:AAAA-MM-DD' {humor, energia} (0 a 4).
import { comAnular } from './anular.js';
import { db } from './db.js';

const pad = (n) => String(n).padStart(2, '0');
const keyOf = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const fromKey = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (k, n) => { const d = fromKey(k); d.setDate(d.getDate() + n); return keyOf(d); };
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const DIAS1 = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
const MESES3 = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const num = (v) => String(v).replace('.', ',');
import { vibra as vib } from './toque.js';
const vibra = (p = 12) => vib(p);

const IC = {
  cabeca: 'M9 4a5 5 0 0 0-5 5c0 2 1 3 2 4v3h8v-3c1-1 2-2 2-4a5 5 0 0 0-5-5z M8 20h4',
  top: 'M12 3l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.4 6.8 19.1l1-5.8L3.5 9.2l5.9-.9z',
  agua: 'M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z',
  sono: 'M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z',
  mov: 'M13 4a2 2 0 1 0 0 .01 M10 21l2-6 3 3v3 M7 12l3-3 4 1 3 3 M12 9l-1 6',
  check: 'M3 12h4l3-7 4 14 3-7h4',
  ano: 'M4 5h16v15H4z M4 10h16 M9 3v4 M15 3v4'
};
const ic = (k) => `<span class="dia-ic" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="${IC[k]}"/></svg></span>`;
const HUMOR = ['Mau', 'Fraco', 'Normal', 'Bom', 'Ótimo'];
const ENERGIA = ['Vazia', 'Baixa', 'Média', 'Alta', 'Cheia'];

// «grande» devolve os desenhos de computador (inicio-pc.js), ou null no telemóvel.
export function mountDia(host, { toast = () => {}, grande = () => null } = {}) {
  const el = document.createElement('div');
  el.className = 'dia-grid';
  let S = new Map();
  let today = keyOf(new Date());
  let preview = null; // linhas interpretadas à espera de confirmação
  let voz = null;
  let aguaPrev = null; // nível anterior do copo, para animar a subida da água
  const get = (k, d) => (S.has(k) ? S.get(k) : d);
  const set = async (k, v) => { S.set(k, v); await db.set('settings', k, v); };

  async function load() {
    today = keyOf(new Date());
    S = new Map(await db.all('settings').catch(() => []));
    paint();
  }

  const metas = () => ({ agua: 8, sono: 8, mov: 30, ...get('corpo-metas', {}) });
  const corpo = (k = today) => ({ agua: 0, sono: 0, mov: 0, ...get('corpo:' + k, {}) });

  function cabecaCard() {
    const draft = get('cabeca', '');
    return `<section class="card dia-card dia-cabeca">
      <div class="dia-head">${ic('cabeca')}<b>Despejar a cabeça</b><span class="dia-meta">uma ideia por linha</span></div>
      ${preview ? `<ul class="dia-prev">${preview.map((p, i) => `<li class="${p.x ? p.x.kind : 'nada'}"><label><input type="checkbox" data-prev="${i}" ${p.x && p.on ? 'checked' : ''} ${p.x ? '' : 'disabled'}><span><b>${esc(p.x ? p.x.title : p.line)}</b><small>${p.x ? esc(voz.descreve(p.x)) : 'Não percebi esta linha'}</small></span></label>${p.x && p.x.kind === 'tarefa' ? `<button class="dia-mini" data-prevtop="${i}" title="Pôr no top 3 de hoje">★ Top 3</button>` : ''}</li>`).join('')}</ul>
        <div class="dia-row"><button class="btn ghost small" data-a="prev-cancel">Voltar</button><span class="spacer"></span><button class="btn small dia-glow" data-a="prev-save">Guardar ${preview.filter((p) => p.x && p.on).length}</button></div>`
      : `<textarea class="dia-ta" id="dia-cabeca" rows="4" placeholder="Por exemplo:&#10;dentista terça às 16h&#10;ginásio seg, qua e sex às 7h&#10;comprar flores&#10;enviar orçamento até sexta">${esc(draft)}</textarea>
        <div class="dia-row"><span class="dia-hint">Com hora vai para a agenda; sem hora fica tarefa.</span><span class="spacer"></span><button class="btn small dia-glow" data-a="organizar">Organizar →</button></div>`}
    </section>`;
  }

  function topCard() {
    const list = get('top3:' + today, []);
    const done = list.filter((x) => x.done).length;
    const rows = [0, 1, 2].map((i) => {
      const it = list[i];
      return it ? `<li class="${it.done ? 'done' : ''}"><button class="dia-tick${it.done ? ' on' : ''}" data-top="${i}" aria-pressed="${!!it.done}" aria-label="Feito: ${esc(it.t)}"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></button><span>${esc(it.t)}</span><button class="dia-x" data-topdel="${i}" aria-label="Tirar">✕</button></li>`
        : `<li class="empty"><span class="dia-tick ghost"></span><input class="dia-in" data-topnew="${i}" maxlength="80" placeholder="${['O mais importante de hoje', 'A seguir…', 'E mais isto'][i]}"></li>`;
    }).join('');
    return `<section class="card dia-card dia-top">
      <div class="dia-head">${ic('top')}<b>Top 3 de hoje</b><span class="dia-meta">${done}/${Math.max(3, list.length)}</span></div>
      <ul class="dia-toplist">${rows}</ul>
    </section>`;
  }

  function aguaCard() {
    const c = corpo(), m = metas();
    const pct = Math.min(1, c.agua / m.agua);
    queueMicrotask(() => { aguaPrev = pct; });
    // Copo grande: interior de y=56 (cheio) a y=168 (vazio). O jarro deita água pelo bico (100,6).
    const Y = (f) => (168 - 112 * f).toFixed(1);
    const ml = c.agua * 250, falta = Math.max(0, m.agua - c.agua);
    const litros = (v) => (v / 1000).toLocaleString('pt-PT', { maximumFractionDigits: 2 }) + ' L';
    const onda = 'M-80 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 V200 H-80z';
    const marcas = [0.25, 0.5, 0.75, 1].map((f) => `<path d="M${(104 - 6 * (1 - f)).toFixed(1)} ${Y(f)}h-7" class="g-marca"/>`).join('') + [0.125, 0.375, 0.625, 0.875].map((f) => `<path d="M${(104.6 - 6 * (1 - f)).toFixed(1)} ${Y(f)}h-4" class="g-marca"/>`).join('');
    const bolhas = [[46, 0, 2.2], [58, .7, 1.6], [70, 1.4, 2], [52, 2.1, 1.3], [80, 2.8, 1.7], [64, 3.5, 1.2]].map(([x, dl, r]) => `<circle class="g-bol" cx="${x}" cy="4" r="${r}" style="--dl:${dl}s"/>`).join('');
    const copos = Array.from({ length: m.agua }, (_, i) => { const on = i < c.agua; const dd = (i + 1) - c.agua || -1; return `<button class="dia-cup${on ? ' on' : ''}" data-corpo="agua" data-d="${dd}" aria-label="${i + 1} copos"><svg viewBox="0 0 16 20" aria-hidden="true"><path d="M2 2h12l-1.6 16H3.6z"/><path class="f" d="M3.1 8h9.8l-1 9.8H4.1z"/></svg></button>`; }).join('');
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
    const msg = c.agua >= m.agua ? 'Meta cumprida. Muito bem!' : c.agua === 0 ? 'Começa com um copo agora.' : 'Faltam ' + falta + (falta === 1 ? ' copo' : ' copos') + ' · ' + litros(falta * 250);
    const G = grande(); if (G) return G.agua({ copo, agua: c.agua, meta: m.agua, msg: c.agua >= m.agua ? 'Meta de hoje cumprida.' : c.agua ? (falta === 1 ? 'Falta 1.' : `Faltam ${falta}.`) : 'Começa com um agora.' });
    return `<section class="card dia-card dia-agua${c.agua >= m.agua ? ' meta' : ''}">
      <div class="dia-head">${ic('agua')}<b>Água</b><span class="dia-meta">${litros(ml)} de ${litros(m.agua * 250)}</span></div>
      <div class="dia-agua-body">
        ${copo}
        <div class="dia-agua-info"><div class="dia-big"><span>${c.agua}</span><small> de ${m.agua} copos</small></div>
          <p class="dia-agua-msg">${msg}</p>
          <div class="dia-cups">${copos}</div>
          <div class="dia-pm"><button class="dia-round" data-corpo="agua" data-d="-1" aria-label="Menos um copo">−</button><button class="dia-round on dia-mais" data-corpo="agua" data-d="1" aria-label="Deitar mais um copo"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg><span class="m-l">Deitar um copo</span><span class="m-c">Copo</span></button></div></div>
      </div>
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
    if (G) { const sem = Array.from({ length: 7 }, (_, i) => corpo(addDays(today, i - 6)).mov); return G.mov({ min: c.mov, meta: m.mov, dias: sem.filter((v) => v > 0).length, semana: sem.reduce((a, b) => a + b, 0), desfaz: !!get('mov-last:' + today) }); }
    return `<section class="card dia-card dia-mov">
      <div class="dia-head">${ic('mov')}<b>Movimento</b><span class="dia-meta">meta ${m.mov} min</span></div>
      <div class="dia-mov-body">
        <div class="dia-ring${pct >= 1 ? ' full' : ''}"><svg viewBox="0 0 80 80" aria-hidden="true"><circle cx="40" cy="40" r="33" class="bg"/><circle cx="40" cy="40" r="33" class="fg" stroke-dasharray="${(pct * 207.3).toFixed(1)} 207.3"/></svg><b>${c.mov}</b><small>min</small></div>
        <div class="dia-mov-act"><button class="dia-pill" data-corpo="mov" data-d="5">+ 5 min</button><button class="dia-pill ghost" data-corpo="mov" data-d="15">+ 15 min</button><button class="link-btn" data-a="mov-undo" ${get('mov-last:' + today) ? '' : 'disabled'}>Desfazer</button></div>
      </div>
    </section>`;
  }

  function checkCard() {
    const ci = get('checkin:' + today, {});
    const row = (key, labels) => `<div class="dia-ci-row" role="radiogroup" aria-label="${key === 'humor' ? 'Humor' : 'Energia'}"><span>${key === 'humor' ? 'Humor' : 'Energia'}</span><div>${labels.map((l, i) => `<button role="radio" aria-checked="${ci[key] === i}" class="dia-ci${ci[key] === i ? ' on' : ''}" data-ci="${key}" data-v="${i}"><span class="dia-ci-bars">${[0, 1, 2, 3, 4].map((b) => `<i class="${b <= i ? 'f' : ''}"></i>`).join('')}</span><small>${l}</small></button>`).join('')}</div></div>`;
    return `<section class="card dia-card dia-check">
      <div class="dia-head">${ic('check')}<b>Check-in</b><span class="dia-meta">como estás hoje?</span></div>
      ${row('humor', HUMOR)}${row('energia', ENERGIA)}
      <label class="dia-grato"><span>Hoje estou grato por…</span><input class="dia-in" data-grato="1" maxlength="140" value="${esc(ci.grato || '')}" placeholder="uma coisa boa de hoje"></label>
    </section>`;
  }

  // Dias com alguma coisa registada no ano (check-in, corpo, top 3, hábitos ou Diário).
  function anoCard() {
    const y = Number(today.slice(0, 4));
    const marks = {};
    const bump = (k, n = 1) => { if (k && k.startsWith(String(y))) marks[k] = (marks[k] || 0) + n; };
    for (const [k, v] of S) {
      const sk = String(k);
      if (sk.startsWith('checkin:') || sk.startsWith('corpo:')) bump(sk.split(':')[1]);
      else if (sk.startsWith('top3:') && Array.isArray(v) && v.some((x) => x.done)) bump(sk.slice(5));
      else if (sk.startsWith('hfeito:') && v) bump(sk.slice(7, 17));
      else if (sk.startsWith('trkv:') && v) bump(sk.slice(5, 15));
    }
    const jan1 = new Date(y, 0, 1);
    const start = addDays(keyOf(jan1), -((jan1.getDay() + 6) % 7));
    const cells = []; let k = start; let count = 0;
    while (k <= y + '-12-31') {
      const n = marks[k] || 0; if (n) count++;
      const lvl = n ? Math.min(4, n) : 0;
      cells.push(k.startsWith(String(y)) ? `<i class="l${lvl}${k === today ? ' now' : ''}${k > today ? ' fut' : ''}" title="${Number(k.slice(8))} ${MESES3[Number(k.slice(5, 7)) - 1]}${n ? ' · registado' : ''}"></i>` : '<i class="pad"></i>');
      k = addDays(k, 1);
    }
    return `<section class="card dia-card dia-ano">
      <div class="dia-head">${ic('ano')}<b>${y} dia a dia</b><span class="dia-meta">${count} ${count === 1 ? 'dia registado' : 'dias registados'}</span></div>
      <div class="dia-heat" role="img" aria-label="${count} dias registados em ${y}">${cells.join('')}</div>
    </section>`;
  }

  function paint() {
    const act = document.activeElement;
    const keep = act && el.contains(act) && act.id === 'dia-cabeca' ? [act.selectionStart, act.selectionEnd] : null;
    const bt = act && el.contains(act) && act.dataset.corpo ? `[data-corpo="${act.dataset.corpo}"][data-d="${act.dataset.d}"]` : null;
    el.innerHTML = cabecaCard() + topCard() + aguaCard() + sonoCard() + movCard() + checkCard() + anoCard();
    if (keep) { const t = el.querySelector('#dia-cabeca'); t.focus(); t.setSelectionRange(keep[0], keep[1]); }
    if (bt) el.querySelector(bt)?.focus({ preventScroll: true });
  }

  let draftT = null;
  const onInput = (e) => {
    if (e.target.id === 'dia-cabeca') { clearTimeout(draftT); const v = e.target.value; draftT = setTimeout(() => set('cabeca', v), 600); }
  };
  const onKey = async (e) => {
    const t = e.target;
    if (t.dataset && t.dataset.topnew != null && e.key === 'Enter' && t.value.trim()) {
      e.preventDefault();
      const list = get('top3:' + today, []).slice(); list.push({ t: t.value.trim(), done: false }); t.value = '';
      await set('top3:' + today, list.slice(0, 3)); paint();
      const nx = el.querySelector('[data-topnew]'); if (nx) nx.focus();
    }
  };
  const onBlur = async (e) => {
    const t = e.target;
    if (t.dataset && t.dataset.grato) { const ci = { ...get('checkin:' + today, {}) }; if ((ci.grato || '') !== t.value.trim()) { ci.grato = t.value.trim(); await set('checkin:' + today, ci); } return; }
    if (t.dataset && t.dataset.topnew != null && t.value.trim() && t.isConnected) {
      const list = get('top3:' + today, []).slice(); list.push({ t: t.value.trim(), done: false });
      await set('top3:' + today, list.slice(0, 3)); paint();
    }
  };
  const onClick = async (e) => {
    const b = e.target.closest('button, input[type=checkbox]');
    if (!b || !el.contains(b)) return;
    const d = b.dataset;
    if (d.a === 'organizar') {
      clearTimeout(draftT);
      const txt = el.querySelector('#dia-cabeca').value;
      const lines = txt.split(/\n+/).map((l) => l.trim()).filter(Boolean);
      if (!lines.length) { toast('Escreve primeiro o que tens na cabeça, uma ideia por linha.'); return; }
      voz = voz || await import('./voz.js');
      preview = lines.map((line) => { const x = voz.interpreta(line); return { line, x, on: !!x }; });
      paint(); return;
    }
    if (d.a === 'prev-cancel') { preview = null; paint(); return; }
    if (d.prev != null) { preview[Number(d.prev)].on = b.checked; el.querySelector('[data-a=prev-save]').textContent = 'Guardar ' + preview.filter((p) => p.x && p.on).length; return; }
    if (d.prevtop != null) {
      const p = preview[Number(d.prevtop)];
      const list = get('top3:' + today, []).slice();
      if (list.length >= 3) { toast('O top 3 de hoje já está cheio.'); return; }
      list.push({ t: p.x.title, done: false }); await set('top3:' + today, list);
      p.on = false; p.top = true; paint(); toast('Foi para o top 3 de hoje.'); return;
    }
    if (d.a === 'prev-save') {
      const sel = preview.filter((p) => p.x && p.on);
      for (const p of sel) await voz.guardaInterpretado(p.x);
      const ev = sel.filter((p) => p.x.kind === 'evento').length, tf = sel.length - ev;
      const resto = preview.filter((p) => !(p.x && (p.on || p.top))).map((p) => p.line).join('\n');
      preview = null; await set('cabeca', resto);
      paint(); vibra([10, 40, 10]);
      toast([ev ? ev + (ev === 1 ? ' na agenda' : ' na agenda') : '', tf ? tf + (tf === 1 ? ' tarefa nova' : ' tarefas novas') : ''].filter(Boolean).join(' e ') + '. Cabeça mais leve ✓');
      if (ev) window.dispatchEvent(new CustomEvent('fp-eventos'));
      return;
    }
    if (d.top != null) { const list = get('top3:' + today, []).slice(); const i = Number(d.top); list[i] = { ...list[i], done: !list[i].done }; await set('top3:' + today, list); vibra(); paint(); return; }
    if (d.topdel != null) { const list = get('top3:' + today, []).slice(); list.splice(Number(d.topdel), 1); await comAnular('Tirado do top 3', () => set('top3:' + today, list)); paint(); return; }
    if (d.corpo) {
      const c = corpo(); const delta = Number(d.d);
      const max = { agua: 30, sono: 14, mov: 600 }[d.corpo];
      c[d.corpo] = Math.max(0, Math.min(max, Math.round((c[d.corpo] + delta) * 10) / 10));
      await set('corpo:' + today, c);
      if (d.corpo === 'mov' && delta > 0) await set('mov-last:' + today, delta);
      vibra(); paint();
      if (d.corpo === 'agua') { const lv = el.querySelector('.g-lvl'); const g = el.querySelector('.dia-glass'); if (lv) requestAnimationFrame(() => requestAnimationFrame(() => { if (delta > 0 && g) { g.classList.add('deita'); setTimeout(() => g.classList.remove('deita'), 1500); setTimeout(() => { lv.style.transform = `translateY(${lv.dataset.y}px)`; }, 320); } else lv.style.transform = `translateY(${lv.dataset.y}px)`; })); }
      const m = metas();
      if (delta > 0 && d.corpo === 'agua' && c.agua === m.agua) toast('Meta da água cumprida 💧');
      if (delta > 0 && d.corpo === 'mov' && c.mov >= m.mov && c.mov - delta < m.mov) toast('Meta de movimento cumprida');
      return;
    }
    if (d.a === 'mov-undo') { const last = get('mov-last:' + today); if (!last) return; const c = corpo(); c.mov = Math.max(0, c.mov - last); await set('corpo:' + today, c); await set('mov-last:' + today, 0); paint(); return; }
    if (d.ci) { const ci = { ...get('checkin:' + today, {}) }; ci[d.ci] = Number(d.v); ci.at = new Date().toISOString(); await set('checkin:' + today, ci); vibra(); paint(); }
  };
  el.addEventListener('input', onInput);
  el.addEventListener('keydown', onKey);
  el.addEventListener('focusout', onBlur);
  el.addEventListener('click', onClick);
  // Arrastar a lua do sono.
  let arrasto = null;
  const horasDe = (ev, svg) => { const q = new DOMPoint(ev.clientX, ev.clientY).matrixTransform(svg.getScreenCTM().inverse()), x = q.x - 120, y = 112 - q.y; let t = Math.atan2(Math.max(0, y), x); return Math.round((1 - t / Math.PI) * 12 * 2) / 2; };
  const moveLua = (svg, h) => { const [x, y] = sonoXY(h); svg.querySelector('.so-lua').setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)})`); svg.querySelector('.so-arc-on').setAttribute('stroke-dasharray', `${h} 12`); svg.querySelector('.so-h').innerHTML = hm(h); };
  el.addEventListener('pointerdown', (ev) => { const svg = ev.target.closest('[data-sono-arco]'); if (!svg) return; ev.preventDefault(); svg.setPointerCapture(ev.pointerId); arrasto = { svg, h: horasDe(ev, svg) }; moveLua(svg, arrasto.h); });
  el.addEventListener('pointermove', (ev) => { if (!arrasto) return; const h = horasDe(ev, arrasto.svg); if (h !== arrasto.h) { arrasto.h = h; moveLua(arrasto.svg, h); vibra(); } });
  const largaLua = async () => { if (!arrasto) return; const h = arrasto.h; arrasto = null; const c = corpo(); c.sono = h; await set('corpo:' + today, c); paint(); };
  el.addEventListener('pointerup', largaLua); el.addEventListener('pointercancel', largaLua);
  el.addEventListener('keydown', async (ev) => { const svg = ev.target.closest && ev.target.closest('[data-sono-arco]'); if (!svg || !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(ev.key)) return; ev.preventDefault(); const c = corpo(); c.sono = Math.max(0, Math.min(12, c.sono + (ev.key === 'ArrowRight' || ev.key === 'ArrowUp' ? 0.5 : -0.5))); await set('corpo:' + today, c); paint(); el.querySelector('[data-sono-arco]')?.focus(); });
  const onSync = () => { if (!el.contains(document.activeElement) && !preview) load(); };
  window.addEventListener('fp-sync', onSync);
  load();
  return {
    el,
    attach(slot) { if (slot && el.parentNode !== slot) slot.appendChild(el); },
    refresh: load,
    destroy() { window.removeEventListener('fp-sync', onSync); clearTimeout(draftT); el.remove(); }
  };
}
