// Instagram · Quadro: a "equipa de conteúdo" num só ecrã (vídeos "content team" e "Dreamy Studio").
// Céu com as últimas publicações em leque, caixa para apontar uma ideia, os 6 passos do esboço ao post,
// o calendário do desafio a encher-se com as imagens, as colunas de material e a revisão da semana.
import { marcaDe } from './ig-estudio.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = (n) => String(n).padStart(2, '0');
const keyOf = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const fromKey = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (k, n) => { const d = fromKey(k); d.setDate(d.getDate() + n); return keyOf(d); };
const MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const DIA1 = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
const KIND_IC = { Reel: '<path d="M8 5.5v13l10-6.5z"/>', Carrossel: '<path d="M7 5h10v14H7zM3.5 7v10M20.5 7v10"/>', Foto: '<path d="M4 6h16v12H4z"/><circle cx="12" cy="12" r="3.2"/>', Story: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4.5"/>' };
const ic = (k) => `<svg viewBox="0 0 24 24" aria-hidden="true">${KIND_IC[k] || KIND_IC.Foto}</svg>`;
const img = (p) => (p && p.image && /^(data:image\/|https?:|blob:)/.test(p.image) ? p.image.replace(/["'()\\]/g, '') : '');

export function quadroHtml(posts, ideas, marca, today, nome) {
  const M = marcaDe(marca);
  const h = new Date().getHours();
  const ola = h < 6 ? 'Boa noite' : h < 13 ? 'Bom dia' : h < 20 ? 'Boa tarde' : 'Boa noite';
  const ord = posts.slice().sort((a, b) => (b.date + (b.time || '')).localeCompare(a.date + (a.time || '')));

  // Leque: 7 publicações, primeiro as que têm imagem e sem repetir a mesma legenda (ou ideias, se ainda não houver posts).
  const vistas = new Set();
  const unicas = ord.filter((p) => { const c = (p.caption || '').split('\n')[0].trim(); if (!c) return true; if (vistas.has(c)) return false; vistas.add(c); return true; });
  const noLeque = new Set([...unicas.filter(img), ...unicas.filter((p) => !img(p))].slice(0, 7));
  const leque = (ord.length ? ord.filter((p) => noLeque.has(p)).map((p) => ({ id: p.id, t: p.caption ? p.caption.split('\n')[0] : p.kind, s: `${p.status} · ${fromKey(p.date).getDate()} ${MES[fromKey(p.date).getMonth()]}`, k: p.kind, im: img(p), post: true }))
    : ideas.slice(0, 7).map((x) => ({ id: x.id, t: x.title || 'Ideia', s: 'Ideia · ' + (x.kind || 'Reel'), k: x.kind || 'Reel', im: '', post: false })));
  const n = leque.length, mid = (n - 1) / 2;
  const lequeHtml = n ? leque.map((c, i) => { const o = i - mid; return `<button class="iq-card${o === 0 ? ' meio' : ''}" ${c.post ? `data-id="${c.id}"` : `data-qidea="${c.id}"`} style="--o:${o};--r:${(o * 5).toFixed(1)}deg;--y:${(Math.abs(o) * 10).toFixed(0)}px;--z:${10 - Math.abs(Math.round(o))}">
      <span class="iq-card-img"${c.im ? ` style="background-image:url('${c.im}')"` : ''}>${c.im ? '' : ic(c.k)}<i>${esc(c.k)}</i></span><b>${esc(String(c.t).slice(0, 48))}</b><small>${esc(c.s)}</small></button>`; }).join('')
    : '<p class="iq-leque-vazio">As tuas publicações vão aparecer aqui em leque.</p>';

  // Os 6 passos, do esboço ao post.
  const est = (s) => ideas.filter((x) => (x.stage || 'ideia') === s).length;
  const mes = today.slice(0, 7);
  const passos = [['Escolher a ideia', est('ideia'), 'guardadas', 'ideias'], ['Gancho', est('gancho'), 'a afinar', 'ideias'], ['Guião', est('guiao'), 'a escrever', 'ideias'], ['Legenda', est('legenda'), 'por rever', 'ideias'], ['Agendar', posts.filter((p) => p.status === 'Agendado' && p.date >= today).length, 'na fila', 'agenda'], ['Publicar', posts.filter((p) => p.status === 'Publicado' && p.date.startsWith(mes)).length, 'este mês', 'numeros']];

  // Desafio: N dias desde o início (ou 30 dias a partir de hoje).
  const des = M.desafio && M.desafio.inicio ? M.desafio : { inicio: today, dias: 30 };
  const dias = Math.max(7, Math.min(120, Number(des.dias) || 30));
  const diaN = Math.floor((fromKey(today) - fromKey(des.inicio)) / 864e5) + 1;
  const porDia = new Map(); posts.forEach((p) => { if (!porDia.has(p.date)) porDia.set(p.date, []); porDia.get(p.date).push(p); });
  const feitos = Array.from({ length: dias }, (_, i) => porDia.has(addDays(des.inicio, i))).filter(Boolean).length;
  const cel = Array.from({ length: dias }, (_, i) => {
    const k = addDays(des.inicio, i), ps = porDia.get(k) || [], p = ps.find((x) => img(x)) || ps[0];
    const cls = [k === today ? 'hoje' : '', k < today ? 'passado' : '', p ? 'cheio' : '', p && p.status === 'Publicado' ? 'pub' : ''].join(' ');
    return p ? `<button class="iq-dia ${cls}" data-id="${p.id}" title="Dia ${i + 1} · ${esc(p.kind)} · ${esc(p.status)}"${img(p) ? ` style="background-image:url('${img(p)}')"` : ''}>${img(p) ? '' : ic(p.kind)}<em>${i + 1}</em>${ps.length > 1 ? `<i>+${ps.length - 1}</i>` : ''}</button>`
      : `<button class="iq-dia ${cls}" data-qday="${k}" title="Dia ${i + 1} · ${fromKey(k).getDate()} ${MES[fromKey(k).getMonth()]}: criar publicação"><em>${i + 1}</em><small>${DIA1[fromKey(k).getDay()]}</small></button>`;
  }).join('');

  // Colunas de material.
  const reels = ideas.filter((x) => (x.kind || 'Reel') === 'Reel');
  const clips = posts.filter((p) => img(p) && (p.status === 'Ideia' || p.status === 'Rascunho'));
  const guioes = ideas.filter((x) => (x.script || '').trim() || x.stage === 'guiao');
  const legendas = ideas.filter((x) => (x.caption || '').trim()).map((x) => ({ id: x.id, t: x.caption, idea: true })).concat(posts.filter((p) => (p.caption || '').trim() && p.status !== 'Publicado').map((p) => ({ id: p.id, t: p.caption, idea: false })));
  const slides = posts.filter((p) => p.kind === 'Carrossel').concat([]).slice(0, 6);
  const col = (t, nn, cls, body, vazio) => `<section class="iq-col ${cls}"><header><b>${t}</b><span>${nn}</span></header>${body || `<p class="iq-vazio">${vazio}</p>`}</section>`;
  const colReels = col('Reels guardados', reels.length, 'c1', reels.slice(0, 4).map((x) => `<article class="iq-mini" data-idea="${x.id}" tabindex="0"><span class="iq-mini-ic">${ic('Reel')}</span><b>${esc(x.title || 'Sem título')}</b>${x.hook ? `<small>«${esc(x.hook.slice(0, 60))}»</small>` : ''}</article>`).join(''), 'Guarda aqui as ideias de reels.');
  const colClips = col('Clips e fotos', clips.length, 'c2', clips.length ? `<div class="iq-polas">${clips.slice(0, 6).map((p, i) => `<button class="iq-pola" data-id="${p.id}" style="--r:${[-6, 4, -3, 7, -5, 2][i]}deg;background-image:url('${img(p)}')" aria-label="${esc(p.kind)} em rascunho"></button>`).join('')}</div>` : '', 'Fotos de posts em ideia ou rascunho aparecem aqui.');
  const colGuioes = col('Guiões', guioes.length, 'c3', guioes.slice(0, 3).map((x) => `<article class="iq-doc" data-idea="${x.id}" tabindex="0"><b>${esc(x.title || 'Sem título')}</b><small>${esc((x.script || 'Por escrever…').slice(0, 90))}</small></article>`).join(''), 'Escreve o guião numa ideia.');
  const colLeg = col('Legendas', legendas.length, 'c4', legendas.slice(0, 3).map((l) => `<article class="iq-doc leg" ${l.idea ? `data-idea="${l.id}"` : ''} tabindex="0">${l.idea ? '' : `<button class="iq-docbtn" data-id="${l.id}" aria-label="Abrir publicação"></button>`}<small>${esc(l.t.slice(0, 110))}</small></article>`).join(''), 'As legendas prontas ficam aqui.');
  const colSlides = col('Slides', slides.length, 'c5', slides.length ? `<div class="iq-slides">${slides.map((p) => `<button class="iq-slide" data-id="${p.id}"${img(p) ? ` style="background-image:url('${img(p)}')"` : ''}>${img(p) ? '' : ic('Carrossel')}</button>`).join('')}</div>` : '', 'Os carrosséis aparecem aqui.');

  // Revisão da semana: os posts dos últimos 14 dias em fita de cinema.
  const desde = addDays(today, -13);
  const semana = ord.filter((p) => p.date >= desde && p.date <= today);
  const fita = semana.length ? semana.map((p) => `<button class="iq-fot" data-id="${p.id}"${img(p) ? ` style="background-image:url('${img(p)}')"` : ''}>${img(p) ? '' : ic(p.kind)}<small>${fromKey(p.date).getDate()} ${MES[fromKey(p.date).getMonth()]}</small></button>`).join('') : '<p class="iq-vazio">Ainda nada publicado nas últimas duas semanas.</p>';
  const pubs = semana.filter((p) => p.status === 'Publicado');
  const views = pubs.reduce((s, p) => s + (Number(p.m && p.m.views) || 0), 0);

  return `<div class="iq">
    <section class="iq-ceu">
      <div class="iq-nuvens" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
      <div class="iq-estrelas" aria-hidden="true">${Array.from({ length: 26 }, (_, i) => `<i style="--x:${(i * 37) % 100}%;--y:${(i * 53) % 78}%;--d:${(i * 0.31) % 3}s"></i>`).join('')}</div>
      <div class="iq-topo"><span class="iq-pill">${diaN >= 1 && diaN <= dias ? `Dia ${diaN} de ${dias}` : `${dias} dias`} · ${feitos} com publicação</span><span class="iq-data">${fromKey(today).toLocaleDateString('pt-PT', { weekday: 'long', day: 'numeric', month: 'long' })}</span></div>
      <div class="iq-leque">${lequeHtml}</div>
      <h2 class="iq-ola">${ola}${nome ? ', ' + esc(nome) : ''}.<em>Que ideia brilhante tens hoje?</em></h2>
      <div class="iq-caixa">
        <input id="iq-txt" maxlength="140" placeholder="Escreve a ideia, ex.: 3 erros que cometi no meu primeiro reel" aria-label="Nova ideia">
        <div class="iq-caixa-b"><div class="iq-chips" role="radiogroup" aria-label="Formato">${['Reel', 'Carrossel', 'Foto', 'Story'].map((k, i) => `<button role="radio" aria-checked="${i === 0}" class="iq-chip${i === 0 ? ' on' : ''}" data-qkind="${k}">${k}</button>`).join('')}</div>
          <button class="iq-enviar" data-qnova="1" aria-label="Guardar ideia"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6"/></svg></button></div>
      </div>
      <p class="iq-sub">Do primeiro esboço ao post, um passo de cada vez.</p>
      <div class="iq-passos">${passos.map(([t, v, s, tab], i) => `<button class="iq-passo" data-tab="${tab}"><span>${i + 1}</span><b>${t}</b><small>${v} ${s}</small></button>`).join('')}</div>
    </section>

    <div class="iq-quadro">
      <div class="iq-lado">${colReels}${colClips}</div>
      <section class="iq-cal">
        <header><div><b>Calendário de ${dias} dias</b><small>Toca num dia vazio para criar a publicação desse dia.</small></div>
          <div class="iq-prog"><span style="--p:${Math.round(feitos / dias * 100)}%"><i></i></span><b>${feitos}/${dias}</b></div></header>
        <div class="iq-grelha">${cel}</div>
        ${M.desafio && M.desafio.inicio ? '' : '<p class="iq-cal-nota">Sem desafio marcado: mostro os próximos 30 dias. Começa um desafio no separador Feed.</p>'}
      </section>
      <div class="iq-lado">${colGuioes}${colLeg}${colSlides}</div>
    </div>

    <section class="iq-semana">
      <header><div><b>Revisão das últimas 2 semanas</b><small>${semana.length} publicações · ${pubs.length} publicadas${views ? ' · ' + views.toLocaleString('pt-PT') + ' visualizações' : ''}</small></div>
        <div><button class="iq-btn ghost" data-tab="ideias">Abrir as ideias</button><button class="iq-btn" data-tab="numeros">Ver os números</button></div></header>
      <div class="iq-fita">${fita}</div>
    </section>
  </div>`;
}
