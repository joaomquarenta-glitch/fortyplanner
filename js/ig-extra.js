// Instagram: números (estatísticas e auditoria), ideias (do gancho à legenda) e grupos de hashtags.
import { icon } from './icones.js';
export const MAX_HASHTAGS = 5; // limite do Instagram desde dezembro de 2025
export const METRICAS = [['views', 'Visualizações'], ['reach', 'Contas alcançadas'], ['likes', 'Gostos'], ['comments', 'Comentários'], ['shares', 'Partilhas'], ['saves', 'Guardados'], ['follows', 'Novos seguidores']];
export const ETAPAS = [['ideia', 'Ideia'], ['gancho', 'Gancho'], ['guiao', 'Guião'], ['legenda', 'Legenda'], ['pronto', 'Pronto']];
const MES_C = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const dshort = (k) => { const d = new Date(k + 'T00:00'); return d.getDate() + ' ' + MES_C[d.getMonth()]; };
const DIAS_C = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const DIAS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const FAIXAS = [[6, 9], [9, 12], [12, 15], [15, 18], [18, 21], [21, 24]];
const COR = { Reel: '#ff6b8b', Carrossel: '#8b6cff', Foto: '#3d8bff', Story: '#f2b632' };

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const n0 = (v) => Number(v) || 0;
const fmt = (v) => v >= 10000 ? (v / 1000).toLocaleString('pt-PT', { maximumFractionDigits: 1 }) + ' mil' : Math.round(v).toLocaleString('pt-PT');
const pct = (v) => v.toLocaleString('pt-PT', { maximumFractionDigits: 1 }) + '%';
export const hashtagsOf = (t) => (String(t || '').match(/(^|\s)#[\p{L}\p{N}_]+/gu) || []).map((x) => x.trim());

export const hasMetrics = (p) => p.m && METRICAS.some(([k]) => n0(p.m[k]) > 0);
export function engagement(p) {
  const m = p.m || {};
  const inter = n0(m.likes) + n0(m.comments) + n0(m.shares) + n0(m.saves);
  const base = n0(m.reach) || n0(m.views);
  return base ? inter / base * 100 : 0;
}

// ---------- verificação da legenda ----------
const CTA = /\b(guarda|guardem|partilha|partilhem|envia|manda|comenta|comentem|diz-me|diz nos|conta-me|segue|sigam|link na bio|clica|marca|marquem|responde|vota|escreve|experimenta|descobre|subscreve)/i;
export function captionCheck(text) {
  const t = String(text || '');
  const first = t.split('\n').find((l) => l.trim()) || '';
  const tags = hashtagsOf(t);
  const out = [];
  if (!t.trim()) return [{ ok: false, t: 'Escreve a legenda para eu a verificar.' }];
  out.push(first.length && first.length <= 125
    ? { ok: true, t: 'Gancho curto: a primeira linha aparece toda antes do "mais".' }
    : { ok: false, t: `A primeira linha tem ${first.length} caracteres. Até 125 aparece toda antes do "mais": começa pelo mais forte.` });
  out.push(CTA.test(t) ? { ok: true, t: 'Tem um pedido de ação (guarda, partilha, comenta…).' } : { ok: false, t: 'Falta um pedido de ação no fim: "Guarda para depois", "Partilha com quem precisa", "Diz-me nos comentários".' });
  if (tags.length > MAX_HASHTAGS) out.push({ ok: false, t: `Tens ${tags.length} hashtags. O Instagram só aceita ${MAX_HASHTAGS}: fica com as mais específicas.` });
  else if (!tags.length) out.push({ ok: false, t: 'Sem hashtags. Junta 3 a 5 bem específicas do tema.' });
  else out.push({ ok: true, t: `${tags.length} de ${MAX_HASHTAGS} hashtags.` });
  if (t.length > 300 && !/\n\s*\n|\n/.test(t.slice(0, 400))) out.push({ ok: false, t: 'Texto longo sem parágrafos: parte-o em linhas curtas para ler no telemóvel.' });
  if (new Set(tags.map((x) => x.toLowerCase())).size < tags.length) out.push({ ok: false, t: 'Há hashtags repetidas.' });
  return out;
}
export const checkHtml = (text) => `<ul class="ig-check">${captionCheck(text).map((c) => `<li class="${c.ok ? 'ok' : 'warn'}"><span aria-hidden="true">${c.ok ? '✓' : '!'}</span>${esc(c.t)}</li>`).join('')}</ul>`;

// ---------- auditoria de uma publicação contra a média ----------
export function auditHtml(post, posts) {
  if (!hasMetrics(post)) return '';
  const others = posts.filter((p) => p.id !== post.id && p.status === 'Publicado' && hasMetrics(p));
  if (!others.length) return '<p class="hint">Quando tiveres mais publicações com resultados, comparo esta com a tua média.</p>';
  const avg = (f) => others.reduce((s, p) => s + f(p), 0) / others.length;
  const rows = [['Visualizações', (p) => n0(p.m.views)], ['Envolvimento', engagement, true], ['Guardados', (p) => n0(p.m.saves)], ['Partilhas', (p) => n0(p.m.shares)], ['Novos seguidores', (p) => n0(p.m.follows)]]
    .map(([lbl, f, isPct]) => {
      const v = f(post), a = avg(f);
      if (!a && !v) return '';
      const d = a ? (v - a) / a * 100 : 100;
      return `<li><span>${lbl}</span><b>${isPct ? pct(v) : fmt(v)}</b><em class="${d >= 0 ? 'up' : 'down'}">${d >= 0 ? '▲' : '▼'} ${Math.abs(Math.round(d))}%</em></li>`;
    }).join('');
  return `<div class="ig-audit"><span class="eyebrow">Comparado com a tua média (${others.length} publicações)</span><ul>${rows}</ul></div>`;
}

// ---------- separador Números ----------
export function statsHtml(posts, contas) {
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const daysAgo = (k) => Math.round((today - new Date(k + 'T00:00')) / 864e5);
  const pub = posts.filter((p) => p.status === 'Publicado' && p.date <= today.toISOString().slice(0, 10)).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  const withM = pub.filter(hasMetrics);
  const last30 = pub.filter((p) => daysAgo(p.date) < 30);
  const m30 = last30.filter(hasMetrics);
  const avg = (arr, f) => arr.length ? arr.reduce((s, p) => s + f(p), 0) / arr.length : 0;

  // consistência: semanas com pelo menos uma publicação nas últimas 8
  const weekIdx = (k) => Math.floor(daysAgo(k) / 7);
  const weeks = new Set(pub.filter((p) => daysAgo(p.date) < 56).map((p) => weekIdx(p.date)));
  let streak = 0; while (weeks.has(streak)) streak++;

  const snaps = contas.slice().sort((a, b) => a.date.localeCompare(b.date));
  const lastSnap = snaps[snaps.length - 1];
  const older = snaps.filter((s) => lastSnap && daysAgo(s.date) >= daysAgo(lastSnap.date) + 28);
  const prevSnap = older[older.length - 1] || null;
  const ganhos = lastSnap && snaps.length > 1 ? lastSnap.followers - (prevSnap || snaps[0]).followers : m30.reduce((s, p) => s + n0(p.m.follows), 0);

  const kpis = `
    <div class="ig-kpis">
      <div class="card ig-kpi"><span class="eyebrow">Seguidores</span><b>${lastSnap ? fmt(lastSnap.followers) : '—'}</b><span>${lastSnap ? (ganhos >= 0 ? '+' : '') + fmt(ganhos) + (snaps.length > 1 ? ' desde ' + dshort((prevSnap || snaps[0]).date) : ' nos últimos 30 dias') : '<button class="link-btn" data-ig="seguidores">Registar o número de hoje</button>'}</span></div>
      <div class="card ig-kpi"><span class="eyebrow">Publicações · 30 dias</span><b>${last30.length}</b><span>${m30.length} com resultados</span></div>
      <div class="card ig-kpi"><span class="eyebrow">Visualizações médias</span><b>${m30.length ? fmt(avg(m30, (p) => n0(p.m.views))) : '—'}</b><span>por publicação</span></div>
      <div class="card ig-kpi inv"><span class="eyebrow">Envolvimento médio</span><b>${m30.length ? pct(avg(m30, engagement)) : '—'}</b><span>gostos, comentários, partilhas e guardados</span></div>
      <div class="card ig-kpi"><span class="eyebrow">Consistência</span><b>${weeks.size}/8</b><span>semanas com publicações${streak > 1 ? ' · ' + icon('fogo', 'ic-inline') + streak + ' seguidas' : ''}</span></div>
    </div>`;

  if (!withM.length) {
    return kpis + `
      <section class="card ig-empty-stats">
        <h2 class="card-title">Ainda não há números</h2>
        <p>Abre uma publicação já publicada, muda o estado para <b>Publicado</b> e preenche os resultados que vês no Instagram (Visualizações, Gostos, Guardados…). A partir daí mostro a média, o melhor dia e hora, os formatos que resultam melhor e as tuas melhores publicações.</p>
        <p class="hint">Em breve: ligar a tua conta de criador para os números entrarem sozinhos.</p>
      </section>`;
  }

  // visualizações das últimas 12
  const last = withM.slice(-12);
  const maxV = Math.max(...last.map((p) => n0(p.m.views)), 1);
  const avgV = avg(last, (p) => n0(p.m.views));
  const bw = 100 / last.length;
  const bars = last.map((p, i) => { const h = n0(p.m.views) / maxV * 100; return `<rect x="${(i * bw + bw * 0.18).toFixed(2)}" y="${(100 - h).toFixed(2)}" width="${(bw * 0.64).toFixed(2)}" height="${h.toFixed(2)}" rx="1.2" fill="${COR[p.kind] || 'var(--accent)'}" style="--i:${i}"><title>${dshort(p.date)} · ${p.kind}: ${fmt(n0(p.m.views))} visualizações</title></rect>`; }).join('');
  const avgY = (100 - avgV / maxV * 100).toFixed(2);
  const chart = `<section class="card ig-chart"><div class="ig-card-head"><span class="eyebrow">Visualizações · últimas ${last.length}</span><span class="ig-legend">${Object.entries(COR).map(([k, c]) => `<i style="--c:${c}"></i>${k}`).join('')}</span></div>
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" class="ig-bars" role="img" aria-label="Visualizações das últimas publicações">${bars}<line x1="0" x2="100" y1="${avgY}" y2="${avgY}" class="avg"></line></svg>
    <div class="ig-chart-foot"><span>Média ${fmt(avgV)}</span></div></section>`;

  // melhor dia e hora
  const cell = {};
  withM.forEach((p) => { const d = new Date(p.date + 'T00:00').getDay(); const h = Number(p.time.slice(0, 2)); const f = FAIXAS.findIndex(([a, b]) => h >= a && h < b); if (f < 0) return; const k = d + ':' + f; (cell[k] = cell[k] || []).push(engagement(p)); });
  let best = null, maxE = 0;
  Object.entries(cell).forEach(([k, arr]) => { const a = arr.reduce((s, x) => s + x, 0) / arr.length; cell[k] = a; if (a > maxE) { maxE = a; best = k; } });
  const order = [1, 2, 3, 4, 5, 6, 0];
  const heat = `<section class="card ig-heat"><div class="ig-card-head"><span class="eyebrow">Melhor dia e hora</span></div>
    ${best ? `<p class="ig-best">${DIAS[best.split(':')[0]][0].toUpperCase() + DIAS[best.split(':')[0]].slice(1)}, ${FAIXAS[best.split(':')[1]][0]}h–${FAIXAS[best.split(':')[1]][1]}h <span>${pct(maxE)} de envolvimento</span></p>` : ''}
    <div class="ig-heat-grid"><span></span>${FAIXAS.map(([a]) => `<span class="h">${a}h</span>`).join('')}
    ${order.map((d) => `<span class="d">${DIAS_C[d]}</span>${FAIXAS.map((_, f) => { const v = cell[d + ':' + f]; return `<span class="c${best === d + ':' + f ? ' best' : ''}" style="--a:${v ? (0.18 + 0.82 * v / maxE).toFixed(2) : 0}" title="${DIAS[d]}, ${FAIXAS[f][0]}h: ${v ? pct(v) : 'sem dados'}"></span>`; }).join('')}`).join('')}</div></section>`;

  // formatos
  const kinds = Object.keys(COR).map((k) => { const arr = withM.filter((p) => p.kind === k); return [k, arr.length, avg(arr, (p) => n0(p.m.views)), avg(arr, engagement)]; }).filter((x) => x[1]);
  const maxK = Math.max(...kinds.map((x) => x[2]), 1);
  const formats = `<section class="card ig-formats"><div class="ig-card-head"><span class="eyebrow">Formatos</span><span class="hint">visualizações médias</span></div>
    ${kinds.map(([k, n, v, e]) => `<div class="ig-fmt"><span class="ig-fmt-n">${k}<small>${n}</small></span><span class="ig-fmt-bar"><i style="width:${(v / maxK * 100).toFixed(1)}%;--c:${COR[k]}"></i></span><b>${fmt(v)}</b><em>${pct(e)}</em></div>`).join('')}</section>`;

  // melhores publicações
  const top = withM.slice().sort((a, b) => engagement(b) - engagement(a)).slice(0, 5);
  const tops = `<section class="card ig-top"><div class="ig-card-head"><span class="eyebrow">Melhores publicações</span><span class="hint">por envolvimento</span></div>
    ${top.map((p, i) => `<button class="ig-top-row" data-id="${p.id}"><span class="ig-rank">${i + 1}</span>${p.image ? `<span class="ig-thumb" style="background-image:url('${p.image}')"></span>` : `<span class="ig-thumb ig-thumb-empty"></span>`}<span class="ig-top-t"><b>${esc((p.caption || 'Sem legenda').split('\n')[0].slice(0, 70))}</b><span>${p.kind} · ${dshort(p.date)} · ${fmt(n0(p.m.views))} visualizações</span></span><em>${pct(engagement(p))}</em></button>`).join('')}</section>`;

  // seguidores
  let foll = '';
  if (snaps.length > 1) {
    const vals = snaps.map((s) => s.followers); const mn = Math.min(...vals), mx = Math.max(...vals);
    const pts = snaps.map((s, i) => `${(i / (snaps.length - 1) * 100).toFixed(2)},${(90 - (mx === mn ? 0.5 : (s.followers - mn) / (mx - mn)) * 80).toFixed(2)}`).join(' ');
    foll = `<section class="card ig-foll"><div class="ig-card-head"><span class="eyebrow">Seguidores</span><button class="btn ghost small" data-ig="seguidores">Registar hoje</button></div><svg viewBox="0 0 100 100" preserveAspectRatio="none" class="ig-line"><polyline points="0,100 ${pts} 100,100" class="area"></polyline><polyline points="${pts}" class="ln"></polyline></svg><div class="ig-chart-foot"><span>${fmt(mn)}</span><span>${fmt(mx)}</span></div></section>`;
  } else {
    foll = `<section class="card ig-foll"><div class="ig-card-head"><span class="eyebrow">Seguidores</span></div><p class="hint">Regista o número de seguidores de vez em quando (por exemplo, todas as segundas) e aqui aparece a curva.</p><button class="btn ghost small" data-ig="seguidores">Registar hoje</button></section>`;
  }

  return kpis + `<div class="ig-stats-grid">${chart}${heat}${formats}${tops}${foll}</div>`;
}

// ---------- separador Ideias ----------
export function ideasHtml(ideas) {
  return `<div class="ig-board">${ETAPAS.map(([id, nome], i) => {
    const list = ideas.filter((x) => (x.stage || 'ideia') === id);
    return `<section class="ig-col" data-stage="${id}"><header><span class="ig-step">${i + 1}</span><b>${nome}</b><span class="ig-col-n">${list.length}</span>${i === 0 ? '<button class="icon-btn sm" data-ig="nova-ideia" aria-label="Nova ideia">+</button>' : ''}</header>
      ${list.map((x) => `<article class="ig-idea" tabindex="0" data-idea="${x.id}"><span class="ig-idea-k" style="--c:${COR[x.kind] || 'var(--accent)'}">${esc(x.kind || 'Reel')}</span><b>${esc(x.title || 'Sem título')}</b>${x.hook ? `<span class="ig-idea-hook">“${esc(x.hook.slice(0, 90))}”</span>` : ''}
        <span class="ig-idea-nav">${i > 0 ? `<button class="icon-btn sm" data-move="-1" aria-label="Etapa anterior">‹</button>` : '<span></span>'}${id === 'pronto' ? '<button class="btn small" data-ig="agendar">Agendar</button>' : ''}${i < ETAPAS.length - 1 ? `<button class="icon-btn sm" data-move="1" aria-label="Etapa seguinte">›</button>` : ''}</span></article>`).join('') || (i === 0 ? '<p class="empty">Aponta aqui todas as ideias, mesmo as soltas.</p>' : '')}
    </section>`;
  }).join('')}</div>`;
}
export const IDEA_HELP = {
  hook: 'Os primeiros 3 segundos. Uma pergunta, um número ou uma promessa: "3 erros que…", "Ninguém te diz que…".',
  script: 'Cena a cena, ou os slides do carrossel. Curto e direto.',
};

// ---------- separador Hashtags ----------
export function tagsHtml(sets) {
  return `<div class="ig-tagsets">
    ${sets.map((s) => `<article class="card ig-tagset"><header><b>${esc(s.name)}</b><span class="hint">${s.tags.length}/${MAX_HASHTAGS}</span></header><p class="ig-tags">${s.tags.map((t) => `<span>${esc(t)}</span>`).join('')}</p><footer><button class="btn ghost small" data-copy="${s.id}">Copiar</button><button class="btn ghost small" data-editset="${s.id}">Editar</button></footer></article>`).join('')}
    <button class="card ig-tagset ig-tagset-new" data-ig="novo-grupo"><span>+</span>Novo grupo de hashtags</button>
  </div>
  <p class="hint ig-tag-tip">Desde dezembro de 2025 o Instagram aceita no máximo ${MAX_HASHTAGS} hashtags por publicação. Prefere hashtags específicas do teu tema a hashtags gigantes.</p>`;
}
