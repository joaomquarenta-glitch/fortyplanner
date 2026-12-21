// Instagram · Semana: a semana inteira de conteúdo num quadro (segunda a domingo), com um ritmo fixo
// (por exemplo Reel 08:15, Story 09:00, Foto 12:30, Carrossel 18:00), contador «N de M colocados»
// e «Planear a semana», que preenche os lugares vazios com as ideias guardadas, uma a uma.
// instagram 'cfg:ritmo' = [{kind, time, dias todos|uteis|fds}], 'cfg:campanha:<segunda>' = {texto}.
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = (n) => String(n).padStart(2, '0');
const keyOf = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const fromKey = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const MES3 = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const DIAS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];
export const KINDS = ['Reel', 'Story', 'Foto', 'Carrossel'];
export const RITMO_BASE = [{ kind: 'Reel', time: '08:15', dias: 'todos' }, { kind: 'Story', time: '09:00', dias: 'todos' }, { kind: 'Foto', time: '12:30', dias: 'uteis' }, { kind: 'Carrossel', time: '18:00', dias: 'todos' }];
export const segundaDe = (k) => { const d = fromKey(k); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return keyOf(d); };
export const somaDias = (k, n) => { const d = fromKey(k); d.setDate(d.getDate() + n); return keyOf(d); };
const vale = (r, i) => r.dias === 'todos' || (r.dias === 'uteis' && i < 5) || (r.dias === 'fds' && i >= 5);
const hm = (t) => { const [h, m] = String(t || '0:0').split(':').map(Number); return h * 60 + (m || 0); };

// Lugares da semana: cada um com o post que lá está (mesmo dia e formato) ou vazio.
export function lugares(posts, ritmo, wk) {
  const out = []; const usados = new Set();
  for (let i = 0; i < 7; i++) {
    const date = somaDias(wk, i);
    const doDia = posts.filter((p) => p.date === date);
    const linhas = ritmo.filter((r) => vale(r, i)).sort((a, b) => hm(a.time) - hm(b.time));
    for (const r of linhas) {
      const p = doDia.filter((x) => x.kind === r.kind && !usados.has(x.id)).sort((a, b) => Math.abs(hm(a.time) - hm(r.time)) - Math.abs(hm(b.time) - hm(r.time)))[0];
      if (p) usados.add(p.id);
      out.push({ date, i, kind: r.kind, time: r.time, post: p || null });
    }
    // publicações extra desse dia (fora do ritmo) também aparecem
    doDia.filter((x) => !usados.has(x.id)).forEach((p) => { usados.add(p.id); out.push({ date, i, kind: p.kind, time: p.time, post: p, extra: true }); });
  }
  return out;
}

export function semanaHtml(posts, ritmo, wk, today, campanha, novos = new Set()) {
  const L = lugares(posts, ritmo, wk);
  const noRitmo = L.filter((l) => !l.extra);
  const cheios = noRitmo.filter((l) => l.post).length;
  const d0 = fromKey(wk), d6 = fromKey(somaDias(wk, 6));
  const titulo = d0.getMonth() === d6.getMonth() ? `${d0.getDate()} a ${d6.getDate()} ${MES3[d6.getMonth()]}` : `${d0.getDate()} ${MES3[d0.getMonth()]} a ${d6.getDate()} ${MES3[d6.getMonth()]}`;
  let n = 0;
  const cartao = (l) => {
    if (!l.post) return `<button class="isw-vazio" data-sslot="${l.date}|${esc(l.kind)}|${esc(l.time)}" data-sdrop="${l.date}|${esc(l.time)}" aria-label="${esc(l.kind)} às ${esc(l.time)}: criar"><span class="isw-h">${esc(l.time)}</span><span class="isw-mais" aria-hidden="true">+</span><span class="isw-k k-${esc(l.kind)}">${esc(l.kind)}</span></button>`;
    const p = l.post; const novo = novos.has(p.id);
    return `<button class="isw-post${p.image ? ' img' : ''}${novo ? ' novo' : ''}${p.status === 'Publicado' ? ' feito' : ''}" data-id="${esc(p.id)}" data-sdrag="${esc(p.id)}" data-sdrop="${l.date}|${esc(l.time)}" draggable="true" ${novo ? `style="--d:${(n++) * 90}ms"` : ''} aria-label="${esc(p.kind)} às ${esc(p.time)}: ${esc((p.caption || '').slice(0, 40))}">
      ${p.image ? `<img src="${esc(p.image)}" alt="" loading="lazy">` : `<span class="isw-txt">${esc((p.caption || 'Sem legenda').slice(0, 70))}</span>`}
      <span class="isw-h">${esc(p.time || l.time)}</span>${p.status === 'Publicado' ? '<span class="isw-ok" aria-hidden="true">✓</span>' : ''}<span class="isw-k k-${esc(p.kind)}">${esc(p.kind)}</span></button>`;
  };
  return `<section class="isw">
    <div class="isw-topo">
      <div class="isw-tit"><p class="isw-trilho">agenda / <b>semana-${d0.getDate()}-${MES3[d0.getMonth()]}</b></p>
        <h2>Semana de <em>${titulo}</em></h2>
        <input class="isw-camp" data-scamp="${wk}" value="${esc(campanha || '')}" maxlength="60" placeholder="Tema ou campanha da semana (ex.: Natal em Lisboa)" aria-label="Tema da semana"></div>
      <div class="isw-acoes">
        <div class="isw-nav"><button class="icon-btn" data-snav="-7" aria-label="Semana anterior">‹</button><button class="btn ghost small" data-snav="0">Esta semana</button><button class="icon-btn" data-snav="7" aria-label="Semana seguinte">›</button></div>
        <span class="isw-cont" aria-live="polite"><b>${cheios}</b> de ${noRitmo.length} colocados<i style="--p:${noRitmo.length ? Math.round((cheios / noRitmo.length) * 100) : 0}%"></i></span>
        <button class="btn ghost small" data-sritmo="1">Ritmo</button>
        <button class="btn small isw-plan" data-splan="1"${cheios === noRitmo.length ? ' disabled' : ''}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l1.8 4.6L18.5 9l-4.7 1.4L12 15l-1.8-4.6L5.5 9l4.7-1.4z M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/></svg>Planear a semana</button>
      </div>
    </div>
    <div class="isw-grelha">${[0, 1, 2, 3, 4, 5, 6].map((i) => {
      const date = somaDias(wk, i); const d = fromKey(date);
      return `<div class="isw-dia${date === today ? ' hoje' : ''}${date < today ? ' passou' : ''}"><header><b>${DIAS[i]}</b> ${d.getDate()}</header><div class="isw-col">${L.filter((l) => l.i === i).map(cartao).join('')}</div></div>`;
    }).join('')}</div>
    <p class="hint isw-dica">Arrasta uma publicação para outro lugar para a mudar de dia e hora. «Planear a semana» usa as ideias que ainda não estão agendadas, do mesmo formato primeiro.</p>
  </section>`;
}

export function ritmoDialog(ritmo, guardar) {
  const d = document.createElement('dialog'); d.className = 'ig-dialog card lx-dialog isw-dlg'; d.setAttribute('aria-label', 'Ritmo da semana');
  const linha = (r) => `<div class="isw-rl"><label class="isw-rk"><input type="checkbox" ${r.on ? 'checked' : ''} data-k="${r.kind}"><span class="isw-k k-${r.kind}">${r.kind}</span></label><input type="time" value="${esc(r.time)}" aria-label="Hora ${r.kind}"><select aria-label="Dias ${r.kind}"><option value="todos"${r.dias === 'todos' ? ' selected' : ''}>Todos os dias</option><option value="uteis"${r.dias === 'uteis' ? ' selected' : ''}>Dias úteis</option><option value="fds"${r.dias === 'fds' ? ' selected' : ''}>Fim de semana</option></select></div>`;
  const linhas = KINDS.map((k) => { const r = ritmo.find((x) => x.kind === k); return r ? { ...r, on: true } : { ...RITMO_BASE.find((x) => x.kind === k), on: false }; });
  d.innerHTML = `<form method="dialog" class="lx-cf"><h2>Ritmo da semana</h2><p class="hint">Que formatos publicas, a que horas e em que dias. A semana mostra um lugar para cada um.</p>${linhas.map(linha).join('')}
    <div class="ig-dlg-actions"><button type="button" class="btn ghost" data-a="base">Repor</button><span class="spacer"></span><button type="button" class="btn ghost" data-a="x">Cancelar</button><button type="submit" class="btn">Guardar</button></div></form>`;
  document.body.appendChild(d); d.addEventListener('close', () => setTimeout(() => d.remove(), 300)); d.showModal();
  d.addEventListener('click', (e) => { const a = e.target.closest('[data-a]')?.dataset.a; if (a === 'x') d.close(); if (a === 'base') { d.close(); guardar(RITMO_BASE); } });
  d.querySelector('form').addEventListener('submit', (e) => {
    e.preventDefault();
    const r = [...d.querySelectorAll('.isw-rl')].map((el) => ({ on: el.querySelector('[type=checkbox]').checked, kind: el.querySelector('[type=checkbox]').dataset.k, time: el.querySelector('[type=time]').value || '12:00', dias: el.querySelector('select').value })).filter((x) => x.on).map(({ on, ...x }) => x);
    d.close(); guardar(r);
  });
}

// Escolhe ideias para os lugares vazios: primeiro do mesmo formato, depois qualquer uma; das mais adiantadas para as menos.
export function planeia(posts, ritmo, wk, ideas, today) {
  const ordem = { pronto: 0, legenda: 1, guiao: 2, gancho: 3, ideia: 4 };
  const livres = ideas.filter((x) => !x.usada).sort((a, b) => (ordem[a.stage] ?? 5) - (ordem[b.stage] ?? 5));
  const vazios = lugares(posts, ritmo, wk).filter((l) => !l.post && !l.extra && l.date >= today);
  const out = [];
  for (const l of vazios) {
    let ix = livres.findIndex((x) => (x.kind || 'Reel') === l.kind);
    if (ix < 0) ix = livres.findIndex((x) => !x.kind || (l.kind === 'Story') === (x.kind === 'Story'));
    if (ix < 0) continue;
    const idea = livres.splice(ix, 1)[0];
    out.push({ lugar: l, idea });
  }
  return { out, faltam: vazios.length - out.length };
}
