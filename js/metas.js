// Contadores, consistência do mês e revisão do mês no Início (do vídeo "Planner 2027").
// Tudo em settings (sincroniza):
//  'trk:<id>'                 {id, tipo contar|semana|sem|tempo|cargas, nome, meta, unid, passos[], inicio, escorregoes[], cargas[{nome,kg,meta,rec,recData}], created}
//  'trkv:AAAA-MM-DD:<id>'     valor do dia (contar/tempo: número; semana/sem: 1)
//  'revisao:AAAA-MM'          {certo, travou, repetir, mudar, nota 1-10} (o mesmo registo da secção Revisão)
// As dicas são regras locais sobre o teu histórico (sem IA paga).
import { comAnular } from './anular.js';
import { db } from './db.js';
import { vibra as vib } from './toque.js';

const pad = (n) => String(n).padStart(2, '0');
const keyOf = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const fromKey = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (k, n) => { const d = fromKey(k); d.setDate(d.getDate() + n); return keyOf(d); };
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = (v) => (Math.round(v * 10) / 10).toLocaleString('pt-PT');
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const aoDia = (w) => (w === 0 || w === 6 ? 'ao ' : 'à ') + DIA_NOME[w];
const DIA_NOME = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const SEM1 = ['S', 'T', 'Q', 'Q', 'S', 'S', 'D'];
const MARCAS = [3, 7, 14, 30, 60, 100, 180, 365];
const hm = (min) => { min = Math.round(min); const h = Math.floor(min / 60), m = min % 60; return h ? `${h}h${m ? pad(m) : ''}` : `${m} min`; };
const seg = (k) => { const d = fromKey(k); return addDays(k, -((d.getDay() + 6) % 7)); }; // segunda-feira da semana
const vibra = (p) => vib(p);

const IC = {
  contar: 'M12 5v14 M5 12h14',
  semana: 'M4 6h16v14H4z M4 10h16 M8 14l2 2 4-4',
  sem: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z M5.6 5.6l12.8 12.8',
  tempo: 'M12 7v5l3 2 M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z',
  cargas: 'M3 10v4 M6 8v8 M18 8v8 M21 10v4 M6 12h12',
  cons: 'M4 5h16v15H4z M4 10h16 M8 14h2 M12 14h2 M16 14h0 M8 17h2',
  rev: 'M5 4h11l3 3v13H5z M8 10h8 M8 14h8 M8 18h5',
  mais: 'M12 5v14 M5 12h14'
};
const ic = (k) => `<span class="dia-ic" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="${IC[k]}"/></svg></span>`;

export const MODELOS = [
  { tipo: 'contar', nome: 'Proteína', meta: 120, unid: 'g', passos: [20, 40], txt: '120 g por dia' },
  { tipo: 'contar', nome: 'Leitura', meta: 20, unid: 'páginas', passos: [5, 10], txt: '20 páginas por dia' },
  { tipo: 'contar', nome: 'Passos', meta: 8000, unid: 'passos', passos: [1000, 2500], txt: '8000 por dia' },
  { tipo: 'semana', nome: 'Treino', meta: 4, txt: '4 vezes por semana' },
  { tipo: 'sem', nome: 'Sem álcool', txt: 'dias seguidos' },
  { tipo: 'sem', nome: 'Sem açúcar', txt: 'dias seguidos' },
  { tipo: 'tempo', nome: 'Deep work', meta: 120, passos: [50, 25], txt: '2 h por dia em blocos' },
  { tipo: 'cargas', nome: 'Cargas do ginásio', cargas: [{ nome: 'Supino', kg: 40, meta: 60 }, { nome: 'Agachamento', kg: 50, meta: 80 }, { nome: 'Peso morto', kg: 60, meta: 100 }], txt: 'recordes e metas' }
];
const TIPOS = [['contar', 'Contar (quantidade por dia)'], ['semana', 'Vezes por semana'], ['sem', 'Dias seguidos sem…'], ['tempo', 'Tempo por dia'], ['cargas', 'Cargas e recordes']];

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

export function mountMetas(host, { toast = () => {} } = {}) {
  const el = document.createElement('div');
  el.className = 'dia-grid mt-grid';
  let S = new Map();
  let today = keyOf(new Date());
  let mesCons = today.slice(0, 7);
  let mesRev = null;
  const ultimo = {}; // último incremento por contador, para «Desfazer»
  const get = (k, d) => (S.has(k) ? S.get(k) : d);
  const set = async (k, v) => { S.set(k, v); await db.set('settings', k, v); };
  const del = async (k) => { S.delete(k); await db.del('settings', k); };

  async function load() {
    today = keyOf(new Date());
    S = new Map(await db.all('settings').catch(() => []));
    paint();
  }
  const { trks, val, desde, sl, cumpriu, conta, itensDia } = regras(() => S, () => today);
  const serie = (t) => { // dias seguidos sem escorregar (os dias já passados, mais hoje se marcaste)
    const ini = t.inicio || desde(t); const ult = [...sl(t)].filter((d) => d <= today).sort().pop();
    const de = ult && ult >= ini ? addDays(ult, 1) : ini; if (de > today) return 0;
    return Math.round((fromKey(today) - fromKey(de)) / 864e5) + (val(t) ? 1 : 0);
  };

  // ---------- dicas (regras locais) ----------
  function dica(t) {
    const dias = []; for (let i = 1; i <= 56; i++) { const k = addDays(today, -i); if (k < desde(t)) break; dias.push(k); }
    const porDia = (f) => { const a = Array.from({ length: 7 }, () => [0, 0]); dias.forEach((k) => { const w = fromKey(k).getDay(); a[w][1]++; if (f(k)) a[w][0]++; }); return a; };
    if (t.tipo === 'sem') {
      const e = [...sl(t)]; const s = serie(t); const prox = MARCAS.find((m) => m > s);
      if (e.length >= 2) { const c = Array(7).fill(0); e.forEach((k) => c[fromKey(k).getDay()]++); const w = c.indexOf(Math.max(...c)); if (c[w] >= 2) return `Os escorregões foram sobretudo ${aoDia(w)}. Prepara uma alternativa para esse dia antes de ele chegar.`; }
      if (prox) return `Faltam ${prox - s} ${prox - s === 1 ? 'dia' : 'dias'} para a marca dos ${prox} dias. Um dia de cada vez.`;
      return 'Mais de um ano! Já faz parte de ti.';
    }
    if (t.tipo === 'cargas') {
      const r = (t.cargas || []).filter((c) => c.recData).sort((a, b) => b.recData.localeCompare(a.recData))[0];
      const perto = (t.cargas || []).filter((c) => c.meta && c.kg < c.meta).sort((a, b) => (a.meta - a.kg) - (b.meta - b.kg))[0];
      if (r && r.recData >= addDays(today, -7)) return `Novo recorde no ${r.nome.toLowerCase()} (${num(r.rec)} kg). Mantém a técnica antes de voltar a subir.`;
      if (perto) return `O ${perto.nome.toLowerCase()} é o que está mais perto da meta: faltam ${num(perto.meta - perto.kg)} kg.`;
      return 'Sobe a carga só quando fizeres todas as repetições com boa técnica.';
    }
    if (dias.length >= 14) {
      const a = porDia((k) => cumpriu(t, k));
      const cand = a.map(([f, n], w) => ({ w, r: n ? f / n : 1, n })).filter((x) => x.n >= 2);
      const pior = cand.sort((x, y) => x.r - y.r)[0];
      if (t.tipo === 'semana' && pior && pior.r < 0.5) return `${DIA_NOME[pior.w][0].toUpperCase() + DIA_NOME[pior.w].slice(1)} é o dia em que mais falhas. Marca para outro dia e usa esse dia para descansar.`;
      if ((t.tipo === 'contar' || t.tipo === 'tempo') && pior && pior.r < 0.5) return `${aoDia(pior.w)[0].toUpperCase() + aoDia(pior.w).slice(1)} é quando mais ficas abaixo da meta. Começa mais cedo nesse dia.`;
    }
    if (t.tipo === 'contar' || t.tipo === 'tempo') {
      const d7 = dias.slice(0, 7); if (d7.length >= 3) { const m = d7.reduce((s, k) => s + val(t, k), 0) / d7.length; const p = Math.round(m / (t.meta || 1) * 100); return `Média dos últimos ${d7.length} dias: ${t.tipo === 'tempo' ? hm(m) : num(m) + ' ' + (t.unid || '')} (${p}% da meta).`; }
      return t.tipo === 'tempo' ? 'Blocos de 50 minutos sem telemóvel rendem mais do que horas aos bocados.' : 'Regista logo a seguir, para não te esqueceres ao fim do dia.';
    }
    if (t.tipo === 'semana') { const w = seg(today); const feitos = [0, 1, 2, 3, 4, 5, 6].filter((i) => val(t, addDays(w, i))).length; const faltam = Math.max(0, (t.meta || 1) - feitos); const rest = 7 - ((fromKey(today).getDay() + 6) % 7); return faltam ? `Faltam ${faltam} esta semana e há ${rest} ${rest === 1 ? 'dia' : 'dias'} pela frente.` : 'Meta da semana cumprida. Descansar também conta.'; }
    return '';
  }

  // ---------- cartões ----------
  const dicaHtml = (t) => { const d = dica(t); return d ? `<div class="mt-dica"><b>Dica</b><span>${esc(d)}</span></div>` : ''; };
  const head = (t, meta) => `<div class="mt-th">${ic(t.tipo)}<div><b>${esc(t.nome)}</b><small>${meta}</small></div><button class="mt-ed" data-ed="${t.id}" aria-label="Editar ${esc(t.nome)}">⋯</button></div>`;
  const barras7 = (t) => { const ks = Array.from({ length: 7 }, (_, i) => addDays(seg(today), i)); const mx = Math.max(t.meta || 1, ...ks.map((k) => val(t, k))); return `<div class="mt-bars">${ks.map((k, i) => { const v = val(t, k); return `<span class="${k === today ? 'hoje' : ''}${k > today ? ' fut' : ''}"><i style="--h:${Math.max(4, v / mx * 100)}%" class="${v >= (t.meta || 1) ? 'ok' : v ? 'meio' : ''}"></i><small>${SEM1[i]}</small></span>`; }).join('')}<em style="--m:${(t.meta || 1) / mx * 100}%"></em></div>`; };

  function cardContar(t) {
    const v = val(t), m = t.meta || 1, p = Math.min(100, v / m * 100), tempo = t.tipo === 'tempo';
    const f = (x) => tempo ? hm(x) : num(x);
    const passos = (t.passos && t.passos.length ? t.passos : tempo ? [50, 25] : [1, 5]).slice(0, 3);
    return `<article class="mt-c">${head(t, tempo ? `Meta: ${hm(m)} por dia` : `Meta: ${num(m)} ${esc(t.unid || '')} por dia`)}
      <div class="mt-big"><b>${f(v)}</b><span>/ ${f(m)}${tempo ? '' : ' ' + esc(t.unid || '')}</span>${v >= m ? '<em class="ok">✓ cumprido</em>' : `<em>faltam ${f(m - v)}${tempo ? '' : ' ' + esc(t.unid || '')}</em>`}</div>
      <div class="mt-pbar"><i style="--p:${p}%"></i></div>
      <div class="mt-act">${passos.map((s) => `<button class="mt-b" data-mais="${t.id}" data-n="${s}">+${tempo ? (s >= 45 ? 'bloco ' : '') + s + ' min' : num(s)}</button>`).join('')}${ultimo[t.id] ? `<button class="mt-b ghost" data-desf="${t.id}">Desfazer</button>` : ''}</div>
      ${barras7(t)}${dicaHtml(t)}</article>`;
  }
  function cardSemana(t) {
    const w = seg(today); const ks = Array.from({ length: 7 }, (_, i) => addDays(w, i)); const n = ks.filter((k) => val(t, k)).length; const m = t.meta || 1; const hoje = val(t) > 0;
    return `<article class="mt-c">${head(t, `Meta: ${m}× por semana`)}
      <div class="mt-big"><b>${n}</b><span>de ${m} esta semana</span>${n >= m ? '<em class="ok">✓ meta da semana</em>' : ''}</div>
      <div class="mt-wk">${ks.map((k, i) => `<button class="${val(t, k) ? 'on' : ''}${k === today ? ' hoje' : ''}" data-semdia="${t.id}" data-k="${k}" ${k > today ? 'disabled' : ''} aria-pressed="${!!val(t, k)}" aria-label="${DIA_NOME[fromKey(k).getDay()]}"><small>${SEM1[i]}</small><i>${val(t, k) ? '✓' : ''}</i></button>`).join('')}</div>
      <button class="mt-b full${hoje ? ' feito' : ''}" data-semdia="${t.id}" data-k="${today}">${hoje ? '✓ Feito hoje' : 'Marcar ' + esc(t.nome.toLowerCase()) + ' de hoje'}</button>
      ${dicaHtml(t)}</article>`;
  }
  function cardSem(t) {
    const s = serie(t); const prox = MARCAS.find((x) => x > s) || s; const ant = [...MARCAS].reverse().find((x) => x <= s) || 0;
    const p = prox === ant ? 100 : (s - ant) / (prox - ant) * 100; const R = 30, C = 2 * Math.PI * R; const hoje = val(t) > 0 || sl(t).has(today);
    return `<article class="mt-c">${head(t, prox > s ? `Próxima marca: ${prox} dias` : 'Todas as marcas!')}
      <div class="mt-sem"><div class="mt-big"><b>${s}</b><span>${s === 1 ? 'dia seguido' : 'dias seguidos'}</span>${prox > s ? `<em>faltam ${prox - s} para ${prox}</em>` : ''}</div>
      <svg viewBox="0 0 72 72" class="mt-ring" aria-hidden="true"><circle cx="36" cy="36" r="${R}" class="bg"/><circle cx="36" cy="36" r="${R}" class="fg" stroke-dasharray="${(p / 100 * C).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 36 36)"/><text x="36" y="41" text-anchor="middle">${Math.round(p)}%</text></svg></div>
      <div class="mt-marcas">${MARCAS.slice(0, 6).map((x) => `<span class="${s >= x ? 'on' : ''}">${x} dias</span>`).join('')}</div>
      <div class="mt-act">${sl(t).has(today) ? '<span class="mt-esc">Escorregaste hoje. Amanhã recomeças.</span><button class="mt-b ghost" data-desesc="' + t.id + '">Afinal não</button>' : `<button class="mt-b${hoje ? ' feito' : ''}" data-semok="${t.id}">${hoje ? '✓ Hoje fiquei sem' : 'Hoje fiquei sem'}</button><button class="mt-b ghost" data-esc="${t.id}">Escorreguei</button>`}</div>
      ${dicaHtml(t)}</article>`;
  }
  function cardCargas(t) {
    const cs = t.cargas || [];
    return `<article class="mt-c mt-cargas">${head(t, 'Cargas · recordes')}
      <ul class="mt-cl">${cs.map((c, i) => `<li><div><b>${esc(c.nome)}</b><span>${num(c.kg)} kg${c.rec && c.rec > c.kg ? ` <small>recorde ${num(c.rec)}</small>` : ''}</span></div><button class="mt-b ghost sq" data-kg="${t.id}" data-i="${i}" data-n="-2.5" aria-label="Menos 2,5 kg">−</button><button class="mt-b sq" data-kg="${t.id}" data-i="${i}" data-n="2.5">+2,5</button>${c.meta ? `<div class="mt-pbar fino"><i style="--p:${Math.min(100, c.kg / c.meta * 100)}%"></i></div>` : ''}</li>`).join('')}</ul>
      ${cs.some((c) => c.meta) ? `<p class="mt-metas">Meta: ${cs.filter((c) => c.meta).map((c) => `${esc(c.nome)} ${num(c.meta)}`).join(' · ')} kg</p>` : ''}
      ${dicaHtml(t)}</article>`;
  }
  const card = (t) => (t.tipo === 'semana' ? cardSemana(t) : t.tipo === 'sem' ? cardSem(t) : t.tipo === 'cargas' ? cardCargas(t) : cardContar(t));

  function contadoresCard() {
    const ts = trks();
    return `<section class="card dia-card mt-trk">
      <div class="dia-head">${ic('contar')}<b>Contadores</b><span class="dia-meta">${ts.length ? ts.filter((t) => conta(t) && cumpriu(t, today)).length + ' de ' + ts.filter(conta).length + ' hoje' : 'proteína, treino, leitura…'}</span><button class="dia-mini" data-novo="1">+ Novo</button></div>
      ${ts.length ? `<div class="mt-cards">${ts.map(card).join('')}</div>` : `<div class="mt-vazio"><p>Acompanha o que importa para ti, com metas e dicas tiradas do teu histórico. Escolhe um para começar:</p><div class="mt-mod">${MODELOS.map((m, i) => `<button data-modelo="${i}">${ic(m.tipo)}<b>${esc(m.nome)}</b><small>${esc(m.txt)}</small></button>`).join('')}</div></div>`}
    </section>`;
  }

  // ---------- consistência do mês ----------
  function consCard() {
    const [y, mo] = mesCons.split('-').map(Number); const ini = `${mesCons}-01`; const nd = new Date(y, mo, 0).getDate(); const fim = `${mesCons}-${pad(nd)}`;
    const cells = []; const porItem = {}; let soma = 0, nDias = 0;
    for (let i = 0; i < (fromKey(ini).getDay() + 6) % 7; i++) cells.push('<i class="pad"></i>');
    for (let d = 1; d <= nd; d++) {
      const k = `${mesCons}-${pad(d)}`; if (k > today) { cells.push(`<span class="fut"><small>${d}</small></span>`); continue; }
      const it = itensDia(k); it.forEach((x) => { const p = porItem[x.id] || (porItem[x.id] = { nome: x.nome, ok: 0, n: 0, dias: {} }); p.n++; if (x.ok) p.ok++; p.dias[d] = x.ok ? 1 : -1; });
      const pc = it.length ? Math.round(it.filter((x) => x.ok).length / it.length * 100) : null; if (pc !== null) { soma += pc; nDias++; }
      cells.push(`<span class="${k === today ? 'hoje ' : ''}${pc === null ? 'vazio' : 'l' + Math.ceil(pc / 25)}" title="${d} de ${MESES[mo - 1]}${pc === null ? '' : ': ' + pc + '%'}"><small>${d}</small>${pc === null ? '' : `<em>${pc}%</em>`}</span>`);
    }
    const media = nDias ? Math.round(soma / nDias) : 0;
    const linhas = Object.values(porItem).sort((a, b) => b.ok / b.n - a.ok / a.n);
    const podeSeg = mesCons < today.slice(0, 7);
    return `<section class="card dia-card mt-cons">
      <div class="dia-head">${ic('cons')}<b>Consistência de ${MESES[mo - 1]}</b><span class="dia-meta"><button class="mt-nav" data-cmes="-1" aria-label="Mês anterior">‹</button><button class="mt-nav" data-cmes="1" ${podeSeg ? '' : 'disabled'} aria-label="Mês seguinte">›</button></span></div>
      ${linhas.length ? `<div class="mt-cons-top"><b>${media}%</b><span>consistência média · cada quadrado é um dia, mais forte = mais cumprido</span></div>
      <div class="mt-cal"><div class="mt-cal-h">${['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'].map((d) => `<small>${d}</small>`).join('')}</div><div class="mt-cal-g">${cells.join('')}</div></div>
      <ul class="mt-rows">${linhas.slice(0, 8).map((l) => `<li><span>${esc(l.nome)}</span><b>${Math.round(l.ok / l.n * 100)}%</b><div>${Array.from({ length: nd }, (_, i) => `<i class="${l.dias[i + 1] === 1 ? 'ok' : l.dias[i + 1] === -1 ? 'nao' : ''}"></i>`).join('')}</div></li>`).join('')}</ul>`
      : '<p class="dia-hint">Cria hábitos (mais abaixo) ou contadores e aqui vês, dia a dia, quanto cumpriste neste mês.</p>'}
    </section>`;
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
      <div class="dia-head">${ic('rev')}<b>Revisão do mês</b>${hora ? '<span class="mt-hora">Está na hora</span>' : ''}<span class="dia-meta">4 perguntas · guarda sozinho</span></div>
      <div class="mt-meses">${meses.map((m) => { const n = get('revisao:' + m, {}).nota; return `<button class="${m === sel ? 'on' : ''}" data-rmes="${m}">${MESES[+m.slice(5) - 1].slice(0, 3)}${n ? ' · ' + n : ''}</button>`; }).join('')}</div>
      ${q('certo', 'O que correu bem este mês?', 'Uma vitória, mesmo pequena')}${q('travou', 'O que travou?', 'Sem culpa, só para perceber')}${q('repetir', 'Uma coisa que quero repetir', 'Algo que resultou e vale manter')}
      <div class="mt-q"><span>A minha nota para ${MESES[+sel.slice(5) - 1]}</span><div class="mt-nota" role="radiogroup">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => `<button role="radio" aria-checked="${r.nota === n}" class="${r.nota === n ? 'on' : ''}" data-nota="${n}">${n}</button>`).join('')}</div></div>
      <div class="mt-rev-ir"><span>Ver o resumo completo:</span><a href="#/revisao/semana">semana</a><a href="#/revisao/mes">mês</a></div>
    </section>`;
  }

  function paint() {
    const act = document.activeElement; const keep = act && el.contains(act) && act.dataset.rev ? [act.dataset.rev, act.selectionStart] : null;
    el.innerHTML = contadoresCard() + consCard() + revCard();
    if (keep) { const t = el.querySelector(`[data-rev="${keep[0]}"]`); if (t) { t.focus(); t.setSelectionRange(keep[1], keep[1]); } }
  }

  // ---------- editor ----------
  function editor(t, modelo) {
    const novo = !t; t = t || { id: uid(), created: new Date().toISOString(), inicio: today, escorregoes: [], ...(modelo ? JSON.parse(JSON.stringify(modelo)) : { tipo: 'contar', nome: '', meta: 10, unid: '', passos: [1, 5] }) };
    delete t.txt;
    const d = document.createElement('dialog'); d.className = 'ig-dialog card lx-dialog mt-dlg';
    const draw = () => {
      const T = t.tipo;
      d.innerHTML = `<form method="dialog" class="lx-cf" autocomplete="off"><h2>${novo ? 'Novo contador' : 'Editar contador'}</h2>
        ${novo ? `<div class="mt-mod small">${MODELOS.map((m, i) => `<button type="button" data-mod="${i}" class="${m.nome === t.nome ? 'on' : ''}"><b>${esc(m.nome)}</b><small>${esc(m.txt)}</small></button>`).join('')}</div>` : ''}
        <label>Nome<input name="nome" required maxlength="40" value="${esc(t.nome)}" placeholder="Ex.: Proteína"></label>
        <label>Tipo<select name="tipo">${TIPOS.map(([k, l]) => `<option value="${k}"${T === k ? ' selected' : ''}>${l}</option>`).join('')}</select></label>
        ${T === 'contar' ? `<div class="row2"><label>Meta por dia<input name="meta" type="number" min="1" step="any" value="${t.meta || ''}"></label><label>Unidade<input name="unid" maxlength="14" value="${esc(t.unid || '')}" placeholder="g, páginas, km…"></label></div><label>Botões rápidos<input name="passos" value="${(t.passos || []).join(' ')}" placeholder="Ex.: 20 40"></label>` : ''}
        ${T === 'tempo' ? `<div class="row2"><label>Meta por dia (min)<input name="meta" type="number" min="5" step="5" value="${t.meta || 120}"></label><label>Blocos (min)<input name="passos" value="${(t.passos || [50, 25]).join(' ')}"></label></div>` : ''}
        ${T === 'semana' ? `<label>Vezes por semana<input name="meta" type="number" min="1" max="7" value="${t.meta || 3}"></label>` : ''}
        ${T === 'sem' ? `<label>Desde quando?<input name="inicio" type="date" max="${today}" value="${t.inicio || today}"></label>` : ''}
        ${T === 'cargas' ? `<label>Exercícios (um por linha: nome, kg atual, meta)<textarea name="cargas" rows="4">${esc((t.cargas || []).map((c) => [c.nome, c.kg, c.meta || ''].join(', ')).join('\n'))}</textarea></label>` : ''}
        <div class="ig-dlg-actions">${novo ? '' : '<button type="button" class="btn danger" data-a="del">Apagar</button>'}<span class="spacer"></span><button type="button" class="btn ghost" data-a="cancel">Cancelar</button><button class="btn">Guardar</button></div></form>`;
    };
    draw(); document.body.appendChild(d); d.addEventListener('close', () => setTimeout(() => d.remove(), 300)); d.showModal();
    const le = () => { const f = d.querySelector('form'); t.nome = f.nome.value.trim(); t.tipo = f.tipo.value; if (f.meta) t.meta = Math.max(1, Number(f.meta.value) || 1); if (f.unid) t.unid = f.unid.value.trim(); if (f.passos) t.passos = f.passos.value.split(/[\s,;]+/).map(Number).filter((n) => n > 0).slice(0, 3); if (f.inicio) t.inicio = f.inicio.value || today; if (f.cargas) t.cargas = f.cargas.value.split('\n').map((l) => l.split(',').map((x) => x.trim())).filter((p) => p[0]).map(([nome, kg, meta], i) => { const old = (t.cargas || [])[i] || {}; return { ...old, nome, kg: Number(String(kg || 0).replace(',', '.')) || 0, meta: Number(String(meta || 0).replace(',', '.')) || 0 }; }); };
    d.addEventListener('change', (e) => { if (e.target.name === 'tipo') { le(); draw(); } });
    d.addEventListener('click', async (e) => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.mod !== undefined) { const m = JSON.parse(JSON.stringify(MODELOS[+b.dataset.mod])); delete m.txt; Object.assign(t, m); draw(); return; }
      if (b.dataset.a === 'cancel') d.close();
      if (b.dataset.a === 'del' && confirm(`Apagar «${t.nome}» e o seu histórico?`)) { await comAnular('Apagado, com o histórico', async () => { for (const k of [...S.keys()]) if (String(k).startsWith('trkv:') && String(k).endsWith(':' + t.id)) await del(k); await del('trk:' + t.id); }); d.close(); paint(); }
    });
    d.addEventListener('submit', async (e) => { e.preventDefault(); le(); if (!t.nome) return; await set('trk:' + t.id, t); d.close(); vibra('feito'); paint(); });
  }

  // ---------- eventos ----------
  let revT = null;
  const onInput = (e) => { const k = e.target.dataset.rev; if (!k) return; const m = el.querySelector('.mt-meses .on')?.dataset.rmes; if (!m) return; clearTimeout(revT); revT = setTimeout(() => { const r = { ...get('revisao:' + m, {}) }; el.querySelectorAll('[data-rev]').forEach((ta) => { r[ta.dataset.rev] = ta.value; }); set('revisao:' + m, r); }, 600); };
  const onClick = async (e) => {
    const b = e.target.closest('button'); if (!b || !el.contains(b)) return; const d = b.dataset;
    const t = (id) => get('trk:' + id);
    if (d.novo) { editor(null); return; }
    if (d.modelo !== undefined) { editor(null, MODELOS[+d.modelo]); return; }
    if (d.ed) { editor(JSON.parse(JSON.stringify(t(d.ed)))); return; }
    if (d.mais) { const x = t(d.mais); const n = Number(d.n); const antes = val(x); await set(`trkv:${today}:${x.id}`, antes + n); ultimo[x.id] = n; vibra(); if (antes < x.meta && antes + n >= x.meta) { vibra('feito'); toast(`Meta de ${x.nome.toLowerCase()} cumprida`); } paint(); return; }
    if (d.desf) { const x = t(d.desf); const n = ultimo[x.id] || 0; await set(`trkv:${today}:${x.id}`, Math.max(0, val(x) - n)); delete ultimo[x.id]; paint(); return; }
    if (d.semdia) { const x = t(d.semdia); const k = d.k; if (val(x, k)) await del(`trkv:${k}:${x.id}`); else { await set(`trkv:${k}:${x.id}`, 1); vibra('feito'); } paint(); return; }
    if (d.semok) { const x = t(d.semok); if (val(x)) await del(`trkv:${today}:${x.id}`); else { await set(`trkv:${today}:${x.id}`, 1); vibra('feito'); const s = serie(x); if (MARCAS.includes(s)) toast(`${s} dias seguidos! Parabéns.`); } paint(); return; }
    if (d.esc) { const x = { ...t(d.esc) }; if (!confirm('Marcar que escorregaste hoje? A contagem recomeça amanhã.')) return; x.escorregoes = [...new Set([...(x.escorregoes || []), today])]; await set('trk:' + x.id, x); await del(`trkv:${today}:${x.id}`); toast('Acontece. O que conta é recomeçar.'); paint(); return; }
    if (d.desesc) { const x = { ...t(d.desesc) }; x.escorregoes = (x.escorregoes || []).filter((k) => k !== today); await set('trk:' + x.id, x); paint(); return; }
    if (d.kg) { const x = JSON.parse(JSON.stringify(t(d.kg))); const c = x.cargas[+d.i]; c.kg = Math.max(0, Math.round((c.kg + Number(d.n)) * 10) / 10); if (c.kg > (c.rec || 0)) { const novoRec = (c.rec || 0) > 0; c.rec = c.kg; c.recData = today; if (novoRec) { vibra('feito'); toast(`Novo recorde: ${c.nome} ${num(c.kg)} kg`); } } await set('trk:' + x.id, x); paint(); return; }
    if (d.cmes) { const [y, m] = mesCons.split('-').map(Number); const n = new Date(y, m - 1 + Number(d.cmes), 1); const k = n.getFullYear() + '-' + pad(n.getMonth() + 1); if (k <= today.slice(0, 7)) { mesCons = k; paint(); } return; }
    if (d.rmes) { mesRev = d.rmes; paint(); return; }
    if (d.nota) { const m = el.querySelector('.mt-meses .on').dataset.rmes; const r = { ...get('revisao:' + m, {}) }; el.querySelectorAll('[data-rev]').forEach((ta) => { r[ta.dataset.rev] = ta.value; }); r.nota = r.nota === Number(d.nota) ? null : Number(d.nota); await set('revisao:' + m, r); vibra(); paint(); }
  };
  el.addEventListener('input', onInput);
  el.addEventListener('click', onClick);
  const onSync = () => { if (!el.contains(document.activeElement) && !document.querySelector('.mt-dlg[open]')) load(); };
  window.addEventListener('fp-sync', onSync);
  load();
  return {
    el,
    attach(slot) { if (slot && el.parentNode !== slot) slot.appendChild(el); },
    refresh: load,
    destroy() { window.removeEventListener('fp-sync', onSync); clearTimeout(revT); el.remove(); }
  };
}
