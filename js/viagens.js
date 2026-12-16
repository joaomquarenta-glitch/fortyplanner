// Viagens: viagens marcadas, sonhos e memórias. Contagem decrescente, roteiro por dia, reservas e documentos,
// tempo no destino (Open-Meteo, grátis), mala, orçamento com despesas e países visitados.
// Store 'viagens': 'v:<id>' {id,destino,pais,inicio,fim,estado sonho|marcada|feita,cor,quem,
//   roteiro:[{id,dia,hora,t,tipo,local}], reservas:[{id,tipo,nome,codigo,data,hora,notas}], mala:[{t,ok}],
//   orcamento, despesas:[{id,cat,desc,valor,data}], rating, melhor, notas, created}
import { db } from './db.js';
import { vibra } from './toque.js';
import { icon, weatherSvg } from './icones.js';
import { saveEvento } from './eventos.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2));
const MES3 = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const SEM = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const dkey = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const fromKey = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const hoje = () => dkey(new Date());
const diasAte = (k) => Math.round((fromKey(k) - fromKey(hoje())) / 864e5);
const intervalo = (a, b) => { if (!a) return 'Datas por definir'; const A = fromKey(a), B = fromKey(b || a); if (a === (b || a)) return `${A.getDate()} ${MES3[A.getMonth()]} ${A.getFullYear()}`; return A.getMonth() === B.getMonth() && A.getFullYear() === B.getFullYear() ? `${A.getDate()} a ${B.getDate()} ${MES3[A.getMonth()]} ${A.getFullYear()}` : `${A.getDate()} ${MES3[A.getMonth()]} a ${B.getDate()} ${MES3[B.getMonth()]} ${B.getFullYear()}`; };
const diasDe = (v) => { const out = []; if (!v.inicio) return out; const d = fromKey(v.inicio); const fim = fromKey(v.fim || v.inicio); while (d <= fim && out.length < 60) { out.push(dkey(d)); d.setDate(d.getDate() + 1); } return out; };
const eur = (n) => (Number(n) || 0).toLocaleString('pt-PT', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
const diaCurto = (k) => { const D = fromKey(k); return `${SEM[D.getDay()]} ${D.getDate()} ${MES3[D.getMonth()]}`; };
const CORES = ['#0a84ff', '#00b3a4', '#7c5cff', '#ff375f', '#ff9f0a', '#e040fb'];
const ESTADOS = [['sonho', 'Quero ir um dia'], ['marcada', 'Marcada'], ['feita', 'Já fui']];
const TIPOS = [['visita', 'Visitar', '#0a84ff'], ['comida', 'Comer', '#ff9f0a'], ['transporte', 'Transporte', '#7c5cff'], ['dormida', 'Dormida', '#00b3a4'], ['outro', 'Outro', '#e040fb']];
const RESERVAS = ['Voo', 'Alojamento', 'Comboio', 'Autocarro', 'Carro', 'Bilhete', 'Seguro', 'Outro'];
const CATS = [['viagem', 'Voos e viagem'], ['alojamento', 'Alojamento'], ['transporte', 'Transporte local'], ['comida', 'Comida'], ['atividades', 'Atividades'], ['compras', 'Compras'], ['outros', 'Outros']];
const MALA = ['Cartão de cidadão ou passaporte', 'Cartão de embarque', 'Cartão Europeu de Seguro de Doença', 'Carregadores e adaptador de tomada', 'Carregador portátil', 'Medicação', 'Roupa interior e meias', 'Pijama', 'Necessaire', 'Óculos de sol', 'Protetor solar', 'Auscultadores', 'Dinheiro e cartões', 'Chaves de casa', 'Cópia digital dos documentos'];
const PAISES = ['Portugal', 'Espanha', 'França', 'Itália', 'Alemanha', 'Reino Unido', 'Irlanda', 'Países Baixos', 'Bélgica', 'Suíça', 'Áustria', 'Grécia', 'Croácia', 'Chéquia', 'Hungria', 'Polónia', 'Dinamarca', 'Suécia', 'Noruega', 'Finlândia', 'Islândia', 'Malta', 'Chipre', 'Turquia', 'Marrocos', 'Cabo Verde', 'São Tomé e Príncipe', 'Angola', 'Moçambique', 'Egito', 'África do Sul', 'Brasil', 'Argentina', 'Chile', 'Peru', 'México', 'Cuba', 'República Dominicana', 'Estados Unidos', 'Canadá', 'Japão', 'China', 'Tailândia', 'Vietname', 'Indonésia', 'Índia', 'Maldivas', 'Emirados Árabes Unidos', 'Austrália', 'Nova Zelândia'];
const pesquisa = (q) => 'https://www.google.com/search?q=' + encodeURIComponent(q);
const mapa = (q) => 'https://www.google.com/maps/search/' + encodeURIComponent(q);

export function renderViagens(main) {
  let disposed = false, lista = [], aberto = null;
  const st = { dia: null, tempo: null };
  main.innerHTML = `<div class="fs vg"><div id="vg-body"></div></div><div class="toast" id="vg-toast" role="status" aria-live="polite"></div>`;
  const $ = (s) => main.querySelector(s);
  const toast = (m) => { const t = $('#vg-toast'); if (!t) return; t.textContent = m; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 2600); };

  async function load() {
    lista = (await db.all('viagens').catch(() => [])).map(([, v]) => v).filter((v) => v && v.id).sort((a, b) => String(a.inicio || '9999').localeCompare(String(b.inicio || '9999')));
    if (aberto) aberto = lista.find((x) => x.id === aberto.id) || null;
    if (!disposed) paint();
  }
  const guarda = async (v) => { await db.set('viagens', 'v:' + v.id, v); };
  const gasto = (v) => (v.despesas || []).reduce((a, d) => a + (Number(d.valor) || 0), 0);
  const nome = (v) => v.destino + (v.pais && v.pais !== v.destino ? ', ' + v.pais : '');
  const passou = (v) => v.inicio && diasAte(v.fim || v.inicio) < 0;

  // ---------- lista ----------
  function contagem(v) {
    if (!v.inicio) return `<span class="fs-cd"><b>${v.estado === 'sonho' ? '✦' : '?'}</b><small>${v.estado === 'sonho' ? 'um dia' : 'datas por definir'}</small></span>`;
    const n = diasAte(v.inicio); const fim = diasAte(v.fim || v.inicio);
    if (n > 0) return `<span class="fs-cd"><b>${n}</b><small>${n === 1 ? 'dia' : 'dias'}</small></span>`;
    if (fim >= 0) return '<span class="fs-cd agora"><b>Em viagem</b><small>boa viagem!</small></span>';
    return `<span class="fs-cd passado"><b>${v.rating ? '★'.repeat(v.rating) : '✓'}</b><small>${diasDe(v).length} ${diasDe(v).length === 1 ? 'dia' : 'dias'}</small></span>`;
  }
  function cartao(v) {
    const mala = v.mala || []; const ok = mala.filter((m) => m.ok).length; const r = (v.roteiro || []).length;
    return `<button class="fs-card" data-abrir="${esc(v.id)}" style="--c:${esc(v.cor || CORES[0])}"><span class="fs-card-bg" aria-hidden="true"><i></i><i></i></span>
      <span class="fs-card-top"><span class="fs-est${v.estado === 'marcada' ? ' fs-bilhete' : ''}">${ESTADOS.find(([e]) => e === v.estado)?.[1] || ''}</span>${contagem(v)}</span>
      <span class="fs-card-t"><b>${esc(v.destino)}</b><small>${esc(intervalo(v.inicio, v.fim))}${v.pais && v.pais !== v.destino ? ' · ' + esc(v.pais) : ''}</small></span>
      <span class="fs-card-k">${r ? `<em>${r} no roteiro</em>` : ''}${(v.reservas || []).length ? `<em>${v.reservas.length} ${v.reservas.length === 1 ? 'reserva' : 'reservas'}</em>` : ''}${mala.length && v.estado === 'marcada' && !passou(v) ? `<em>mala ${ok}/${mala.length}</em>` : ''}${gasto(v) || v.orcamento ? `<em>${eur(gasto(v) || v.orcamento)}</em>` : ''}</span></button>`;
  }
  function vistaLista() {
    const prox = lista.filter((v) => v.estado === 'marcada' && !passou(v));
    const sonhos = lista.filter((v) => v.estado === 'sonho' && !passou(v));
    const memorias = lista.filter((v) => !prox.includes(v) && !sonhos.includes(v)).reverse();
    const ano = String(new Date().getFullYear());
    const desteAno = lista.filter((v) => v.estado !== 'sonho' && v.inicio && (v.inicio.startsWith(ano) || (v.fim || '').startsWith(ano)));
    const diasFora = desteAno.reduce((a, v) => a + diasDe(v).filter((d) => d.startsWith(ano)).length, 0);
    const paises = [...new Set(lista.filter((v) => v.estado === 'feita' || (v.estado === 'marcada' && passou(v))).map((v) => (v.pais || '').trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt'));
    const p0 = prox[0];
    const ini0 = new Date(); ini0.setDate(1); ini0.setHours(0, 0, 0, 0); const DUR = 365 * 864e5;
    const pos = (k) => (fromKey(k) - ini0) / DUR;
    const doAno = lista.filter((v) => v.estado !== 'sonho' && v.inicio && pos(v.fim || v.inicio) >= 0 && pos(v.inicio) < 1);
    const meses = Array.from({ length: 12 }, (_, i) => MES3[(ini0.getMonth() + i) % 12]);
    const linha = doAno.length ? `<section class="card fs-ano"><h2 class="card-title">Os próximos 12 meses</h2><div class="fs-meses">${meses.map((m) => `<span>${m}</span>`).join('')}</div><div class="fs-linha">${doAno.map((v) => { const a = Math.max(0, pos(v.inicio)); const b = Math.min(1, pos(v.fim || v.inicio) + 1 / 365); return `<button class="fs-pin" data-abrir="${esc(v.id)}" style="left:${(a * 100).toFixed(2)}%;width:max(10px, ${((b - a) * 100).toFixed(2)}%);--c:${esc(v.cor)}" title="${esc(v.destino)}"><span>${esc(v.destino)}</span></button>`; }).join('')}<i class="fs-hoje" style="left:${(pos(hoje()) * 100).toFixed(2)}%"></i></div></section>` : '';
    return `<div class="page-head"><div><h1 class="title">Viagens</h1><div class="subtitle">Para onde vou, o que quero ver e as memórias de onde já estive.</div></div><div class="wk-head-actions"><button class="btn ghost" data-novo="sonho">Juntar sonho</button><button class="btn" data-novo="marcada">Nova viagem</button></div></div>
      ${lista.length ? `<div class="rn-kpis"><div class="card"><small>Próxima viagem</small><b>${p0 && p0.inicio ? (diasAte(p0.inicio) > 0 ? diasAte(p0.inicio) + ' dias' : 'Agora') : '—'}</b></div><div class="card"><small>Viagens em ${ano}</small><b>${desteAno.length}</b></div><div class="card"><small>Dias fora em ${ano}</small><b>${diasFora}</b></div><div class="card"><small>Países visitados</small><b>${paises.length}</b></div></div>` : ''}
      ${linha}
      ${prox.length ? `<h2 class="mu-h2">Próximas</h2><div class="fs-grid">${prox.map(cartao).join('')}</div>` : ''}
      ${sonhos.length ? `<h2 class="mu-h2">Quero ir um dia</h2><div class="fs-grid vg-sonhos">${sonhos.map(cartao).join('')}</div>` : ''}
      ${memorias.length ? `<h2 class="mu-h2">Memórias</h2><div class="fs-grid">${memorias.map(cartao).join('')}</div>` : ''}
      ${paises.length ? `<section class="card vg-paises"><h2 class="card-title">Países onde já estive</h2><div>${paises.map((p) => `<span class="chip">${esc(p)}</span>`).join('')}</div></section>` : ''}
      ${!lista.length ? '<section class="card lv-empty"><h2>Ainda sem viagens</h2><p>Junta a próxima viagem para veres quantos dias faltam e fazeres o roteiro. Guarda também as reservas, a mala e o dinheiro. Os destinos com que sonhas podem ir para «Quero ir um dia».</p></section>' : ''}`;
  }

  // ---------- tempo no destino (Open-Meteo, sem chave) ----------
  async function carregaTempo(v) {
    const dias = diasDe(v); if (!dias.length || !v.destino) return;
    const n = diasAte(v.inicio); if (n > 15 || diasAte(v.fim || v.inicio) < 0) return;
    const ck = 'fp-vg-tempo:' + v.id + ':' + v.destino + ':' + hoje();
    try { const c = JSON.parse(sessionStorage.getItem(ck) || 'null'); if (c) { st.tempo = { id: v.id, ...c }; return; } } catch { /* sem cache */ }
    try {
      const g = await fetch('https://geocoding-api.open-meteo.com/v1/search?count=1&language=pt&format=json&name=' + encodeURIComponent(v.destino)).then((r) => r.json());
      const p = g.results?.[0]; if (!p) { st.tempo = { id: v.id, erro: 'Não encontrei «' + v.destino + '» no mapa do tempo.' }; return; }
      const a = dias[0] < hoje() ? hoje() : dias[0]; const lim = new Date(); lim.setDate(lim.getDate() + 15); const b = dias[dias.length - 1] > dkey(lim) ? dkey(lim) : dias[dias.length - 1];
      const f = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${p.latitude}&longitude=${p.longitude}&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=auto&start_date=${a}&end_date=${b}`).then((r) => r.json());
      const out = { lugar: [p.name, p.country].filter(Boolean).join(', '), dias: (f.daily?.time || []).map((t, i) => ({ t, c: f.daily.weather_code[i], max: Math.round(f.daily.temperature_2m_max[i]), min: Math.round(f.daily.temperature_2m_min[i]), chuva: f.daily.precipitation_probability_max?.[i] })) };
      sessionStorage.setItem(ck, JSON.stringify(out)); st.tempo = { id: v.id, ...out };
    } catch { st.tempo = { id: v.id, erro: 'Sem ligação para ver o tempo.' }; }
  }
  function cartaoTempo(v) {
    if (!v.inicio || passou(v) || v.estado === 'sonho') return '';
    const n = diasAte(v.inicio);
    const link = `<a class="linkish" href="${pesquisa('tempo ' + v.destino)}" target="_blank" rel="noopener">Ver no Google</a>`;
    if (n > 15) return `<section class="card vg-tempo"><h2 class="card-title">Tempo no destino</h2><p class="hint">A previsão aparece aqui 16 dias antes da partida (faltam ${n}). ${link}</p></section>`;
    const t = st.tempo && st.tempo.id === v.id ? st.tempo : null;
    if (!t) return '<section class="card vg-tempo"><h2 class="card-title">Tempo no destino</h2><p class="hint">A ver a previsão…</p></section>';
    if (t.erro) return `<section class="card vg-tempo"><h2 class="card-title">Tempo no destino</h2><p class="hint">${esc(t.erro)} ${link}</p></section>`;
    return `<section class="card vg-tempo"><div class="fs-sec-h"><h2 class="card-title">Tempo no destino</h2><span class="hint">${esc(t.lugar)}</span></div><div class="vg-tempo-l">${t.dias.map((d) => `<div><small>${diaCurto(d.t)}</small>${weatherSvg(d.c)}<b>${d.max}°</b><span>${d.min}°</span>${d.chuva != null ? `<em>${d.chuva}% chuva</em>` : ''}</div>`).join('')}</div></section>`;
  }

  // ---------- uma viagem ----------
  function vistaViagem(v) {
    const dias = diasDe(v); const n = v.inicio ? diasAte(v.inicio) : null;
    const diaSel = st.dia !== null && (dias.includes(st.dia) || st.dia === '') ? st.dia : (dias[0] || '');
    const doDia = (v.roteiro || []).filter((r) => (r.dia || '') === diaSel).sort((a, b) => String(a.hora || '99').localeCompare(String(b.hora || '99')));
    const mala = v.mala || []; const ok = mala.filter((m) => m.ok).length;
    const g = gasto(v); const orc = Number(v.orcamento) || 0;
    const porCat = CATS.map(([k, l], i) => ({ k, l, cor: [...CORES, '#8e8e93'][i], v: (v.despesas || []).filter((d) => d.cat === k).reduce((a, d) => a + (Number(d.valor) || 0), 0) })).filter((c) => c.v);
    const feita = v.estado === 'feita' || passou(v);
    const tipo = (k) => TIPOS.find(([t]) => t === k) || TIPOS[4];
    const reservas = (v.reservas || []).slice().sort((a, b) => String(a.data || '9999').localeCompare(String(b.data || '9999')) || String(a.hora || '').localeCompare(String(b.hora || '')));
    return `<div class="fs-hero" style="--c:${esc(v.cor || CORES[0])}"><span class="fs-card-bg" aria-hidden="true"><i></i><i></i></span>
        <button class="linkish fs-voltar" data-voltar="1">‹ Viagens</button>
        <div class="fs-hero-g"><div><span class="fs-est${v.estado === 'marcada' ? ' fs-bilhete' : ''}">${ESTADOS.find(([e]) => e === v.estado)?.[1] || ''}</span><h1 class="title">${esc(v.destino)}</h1><p>${esc(intervalo(v.inicio, v.fim))}${v.pais && v.pais !== v.destino ? ' · ' + esc(v.pais) : ''}${v.quem ? ' · com ' + esc(v.quem) : ''}</p>
          <div class="fs-hero-a"><button class="btn small" data-editar="1">Editar</button><a class="btn ghost small" href="${mapa(nome(v))}" target="_blank" rel="noopener">Mapa</a><a class="btn ghost small" href="${pesquisa('o que visitar em ' + v.destino)}" target="_blank" rel="noopener">Ideias</a>${v.inicio && !feita ? '<button class="btn ghost small" data-agenda="1">Pôr na agenda</button>' : ''}</div></div>
          ${n !== null && n > 0 ? `<div class="fs-big"><b>${n}</b><small>${n === 1 ? 'dia para partir' : 'dias para partir'}</small></div>` : feita ? `<div class="fs-big"><div class="cn-stars" role="radiogroup" aria-label="Nota">${[1, 2, 3, 4, 5].map((k) => `<button type="button" role="radio" data-rate="${k}" aria-checked="${v.rating === k}">${k <= (v.rating || 0) ? '★' : '☆'}</button>`).join('')}</div><small>a minha nota</small></div>` : n !== null ? '<div class="fs-big"><b>Já!</b><small>boa viagem</small></div>' : ''}</div></div>
      <div class="fs-cols">
        <div class="fs-side">
          <section class="card vg-rot"><div class="fs-sec-h"><h2 class="card-title">Roteiro</h2><span class="hint">${(v.roteiro || []).length} planos</span></div>
            ${dias.length > 1 ? `<div class="seg seg-mini fs-dias" role="tablist">${dias.map((d) => { const D = fromKey(d); return `<button role="tab" data-dia="${d}" aria-selected="${d === diaSel}">${SEM[D.getDay()]} ${D.getDate()}</button>`; }).join('')}<button role="tab" data-dia="" aria-selected="${diaSel === ''}">Ideias soltas</button></div>` : ''}
            ${diaSel ? `<h3 class="vg-dia-t">Dia ${dias.indexOf(diaSel) + 1} · ${diaCurto(diaSel)}</h3>` : ''}
            <ol class="vg-plano">${doDia.map((r) => { const [, tl, tc] = tipo(r.tipo); return `<li style="--t:${tc}"><time>${esc(r.hora || '')}</time><span><b>${esc(r.t)}</b><small>${tl}${r.local ? ' · <a href="' + mapa(r.local + ', ' + v.destino) + '" target="_blank" rel="noopener">' + esc(r.local) + '</a>' : ''}</small></span><button class="icon-btn" data-delrot="${esc(r.id)}" aria-label="Apagar">${icon('fechar')}</button></li>`; }).join('') || `<li class="hint vg-vazio">${diaSel ? 'Nada planeado para este dia.' : 'Sem ideias soltas.'}</li>`}</ol>
            <form class="vg-addrot" id="vg-addrot"><input name="t" placeholder="O que fazer" maxlength="100" required><input name="hora" type="time" aria-label="Hora"><select name="tipo" aria-label="Tipo">${TIPOS.map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select><input name="local" placeholder="Morada ou sítio" maxlength="100"><button class="btn small">Juntar</button></form></section>
          <section class="card vg-res"><div class="fs-sec-h"><h2 class="card-title">Reservas e documentos</h2><span class="hint">${reservas.length}</span></div>
            <ul class="vg-res-l">${reservas.map((r) => `<li><span class="vg-res-tipo">${esc(r.tipo)}</span><span><b>${esc(r.nome)}</b><small>${[r.data ? diaCurto(r.data) : '', r.hora].filter(Boolean).map(esc).join(' · ')}${r.notas ? ' · ' + esc(r.notas) : ''}</small></span>${r.codigo ? `<button class="vg-cod" data-copiar="${esc(r.codigo)}" title="Copiar código">${esc(r.codigo)}</button>` : '<span></span>'}<button class="icon-btn" data-delres="${esc(r.id)}" aria-label="Apagar">${icon('fechar')}</button></li>`).join('') || '<li class="hint">Voos, alojamento, bilhetes… com o código à mão.</li>'}</ul>
            <form class="vg-addres" id="vg-addres"><select name="tipo" aria-label="Tipo">${RESERVAS.map((t) => `<option>${t}</option>`).join('')}</select><input name="nome" placeholder="Ex.: TAP TP1234 ou Hotel Aurora" maxlength="80" required><input name="codigo" placeholder="Código" maxlength="30"><input name="data" type="date" aria-label="Data" value="${esc(v.inicio || '')}"><input name="hora" type="time" aria-label="Hora"><input name="notas" placeholder="Notas (terminal, check-in…)" maxlength="120"><button class="btn small">Juntar</button></form></section>
        </div>
        <div class="fs-side">
          ${cartaoTempo(v)}
          ${!feita ? `<section class="card fs-mala"><div class="fs-sec-h"><h2 class="card-title">Mala</h2><span class="hint">${ok}/${mala.length}</span></div><div class="mu-bar"><i style="width:${mala.length ? Math.round(100 * ok / mala.length) : 0}%"></i></div>
            <ul>${mala.map((m, i) => `<li><label><input type="checkbox" data-mala="${i}"${m.ok ? ' checked' : ''}><span>${esc(m.t)}</span></label><button class="icon-btn" data-delmala="${i}" aria-label="Tirar">${icon('fechar')}</button></li>`).join('')}</ul>
            <form id="vg-addmala" class="fs-inline"><input name="t" placeholder="Juntar à mala" maxlength="60"><button class="btn ghost small">Juntar</button></form></section>` : ''}
          <section class="card vg-din"><div class="fs-sec-h"><h2 class="card-title">Dinheiro</h2><b>${eur(g)}</b></div>
            <label class="fs-custo"><span>Orçamento</span><input type="number" min="0" step="1" inputmode="decimal" id="vg-orc" value="${esc(v.orcamento ?? '')}" placeholder="0"><em>€</em></label>
            ${orc ? `<div class="mu-bar vg-orc-bar${g > orc ? ' passou' : ''}"><i style="width:${Math.min(100, Math.round(100 * g / orc))}%"></i></div><p class="hint">${g > orc ? 'Passaste o orçamento em ' + eur(g - orc) + '.' : 'Ainda tens ' + eur(orc - g) + ' do orçamento.'}${dias.length && g ? ' Média de ' + eur(g / dias.length) + ' por dia.' : ''}</p>` : ''}
            ${porCat.length ? `<div class="fs-barra">${porCat.map((c) => `<i style="flex:${c.v};background:${c.cor}" title="${esc(c.l)}: ${eur(c.v)}"></i>`).join('')}</div><div class="vg-leg">${porCat.map((c) => `<span><i style="background:${c.cor}"></i>${esc(c.l)} <b>${eur(c.v)}</b></span>`).join('')}</div>` : ''}
            <form class="vg-adddes" id="vg-adddes"><select name="cat" aria-label="Categoria">${CATS.map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select><input name="desc" placeholder="Descrição" maxlength="60"><input name="valor" type="number" min="0" step="0.01" inputmode="decimal" placeholder="€" required aria-label="Valor"><button class="btn small">Juntar</button></form>
            ${(v.despesas || []).length ? `<ul class="vg-des">${v.despesas.slice().reverse().map((d) => `<li><span>${esc(d.desc || CATS.find(([k]) => k === d.cat)?.[1] || '')}${d.desc ? `<small>${esc(CATS.find(([k]) => k === d.cat)?.[1] || '')}</small>` : ''}</span><b>${eur(d.valor)}</b><button class="icon-btn" data-deldes="${esc(d.id)}" aria-label="Apagar">${icon('fechar')}</button></li>`).join('')}</ul>` : ''}</section>
          <section class="card fs-notas"><h2 class="card-title">${feita ? 'Memórias' : 'Notas'}</h2>${feita ? `<label>O melhor momento<input id="vg-melhor" maxlength="100" value="${esc(v.melhor || '')}"></label>` : ''}<textarea id="vg-notas" rows="5" maxlength="4000" placeholder="${feita ? 'O que ficou na memória, sítios a recomendar…' : 'Ideias, contactos, frases úteis na língua local…'}">${esc(v.notas || '')}</textarea></section>
        </div></div>`;
  }

  function paint() {
    if (disposed) return;
    $('#vg-body').innerHTML = aberto ? vistaViagem(aberto) : vistaLista();
  }
  async function abrir(v) {
    aberto = v; st.dia = null; paint(); window.scrollTo(0, 0);
    if (v && (!st.tempo || st.tempo.id !== v.id)) { const antes = st.tempo; await carregaTempo(v); if (!disposed && aberto === v && st.tempo !== antes) paint(); }
  }

  function editar(v, estado) {
    const novo = !v; v = v || { destino: '', pais: '', inicio: '', fim: '', estado: estado || 'marcada', cor: CORES[lista.length % CORES.length], quem: '' };
    const d = document.createElement('dialog'); d.className = 'ig-dialog card lx-dialog cn-dlg';
    d.innerHTML = `<form method="dialog" class="lx-cf" autocomplete="off"><h2>${novo ? (v.estado === 'sonho' ? 'Juntar destino de sonho' : 'Nova viagem') : 'Editar viagem'}</h2>
      <div class="row2"><label>Destino<input name="destino" required maxlength="80" value="${esc(v.destino)}" placeholder="Cidade ou região"></label><label>País<input name="pais" list="vg-paises" maxlength="60" value="${esc(v.pais)}" placeholder="Ex.: Itália"></label></div>
      <datalist id="vg-paises">${PAISES.map((p) => `<option value="${p}">`).join('')}</datalist>
      <div class="row2"><label>Partida<input type="date" name="inicio" value="${esc(v.inicio)}"></label><label>Regresso<input type="date" name="fim" value="${esc(v.fim)}"></label></div>
      <div class="row2"><label>Estado<select name="estado">${ESTADOS.map(([e, l]) => `<option value="${e}"${v.estado === e ? ' selected' : ''}>${l}</option>`).join('')}</select></label><label>Com quem<input name="quem" maxlength="80" value="${esc(v.quem)}" placeholder="Opcional"></label></div>
      <div><span class="lbl">Cor</span><div class="fs-cores">${CORES.map((c) => `<label><input type="radio" name="cor" value="${c}"${v.cor === c ? ' checked' : ''}><i style="background:${c}"></i></label>`).join('')}</div></div>
      <div class="ig-dlg-actions">${novo ? '' : '<button type="button" class="btn danger" data-a="del">Apagar</button>'}<span class="spacer"></span><button type="button" class="btn ghost" data-a="cancel">Cancelar</button><button class="btn">Guardar</button></div></form>`;
    document.body.appendChild(d); d.addEventListener('close', () => setTimeout(() => d.remove(), 300)); d.showModal();
    const fm = d.querySelector('form');
    fm.inicio.addEventListener('change', () => { if (!fm.fim.value || fm.fim.value < fm.inicio.value) fm.fim.value = fm.inicio.value; });
    d.addEventListener('click', async (e) => { const a = e.target.closest('[data-a]')?.dataset.a; if (a === 'cancel') d.close(); if (a === 'del' && confirm('Apagar esta viagem?')) { await db.del('viagens', 'v:' + v.id); d.close(); aberto = null; load(); } });
    fm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const nx = { roteiro: [], reservas: [], mala: MALA.map((t) => ({ t, ok: false })), despesas: [], orcamento: '', created: new Date().toISOString(), ...v, id: v.id || uid(), destino: fm.destino.value.trim(), pais: fm.pais.value.trim(), inicio: fm.inicio.value, fim: fm.fim.value || fm.inicio.value, estado: fm.estado.value, quem: fm.quem.value.trim(), cor: fm.cor.value || CORES[0] };
      if (nx.estado === 'marcada' && v.estado !== 'marcada') vibra('feito');
      if (nx.destino !== v.destino || nx.inicio !== v.inicio || nx.fim !== v.fim) st.tempo = null;
      await guarda(nx); d.close(); toast('Guardado.'); await load(); abrir(lista.find((x) => x.id === nx.id) || nx);
    });
    fm.destino.focus();
  }

  const onClick = async (e) => {
    const b = e.target.closest('button'); if (!b || !main.contains(b)) return;
    if (b.dataset.novo) { editar(null, b.dataset.novo); return; }
    if (b.dataset.abrir) { abrir(lista.find((x) => x.id === b.dataset.abrir)); return; }
    if (b.dataset.voltar) { aberto = null; paint(); return; }
    const v = aberto; if (!v) return;
    if (b.dataset.editar) { editar(v); return; }
    if (b.dataset.dia !== undefined) { st.dia = b.dataset.dia; paint(); return; }
    if (b.dataset.delrot) { v.roteiro = v.roteiro.filter((x) => x.id !== b.dataset.delrot); await guarda(v); paint(); return; }
    if (b.dataset.delres) { v.reservas = v.reservas.filter((x) => x.id !== b.dataset.delres); await guarda(v); paint(); return; }
    if (b.dataset.deldes) { v.despesas = v.despesas.filter((x) => x.id !== b.dataset.deldes); await guarda(v); paint(); return; }
    if (b.dataset.delmala !== undefined) { v.mala.splice(Number(b.dataset.delmala), 1); await guarda(v); paint(); return; }
    if (b.dataset.rate) { const k = Number(b.dataset.rate); v.rating = v.rating === k ? 0 : k; await guarda(v); paint(); return; }
    if (b.dataset.copiar) { try { await navigator.clipboard.writeText(b.dataset.copiar); toast('Código copiado.'); } catch { toast(b.dataset.copiar); } return; }
    if (b.dataset.agenda) {
      const multi = v.fim && v.fim !== v.inicio;
      await saveEvento({ title: 'Viagem: ' + v.destino, date: v.inicio, allDay: true, start: '', end: '', remind: 1440, sound: true, repeat: multi ? 'daily' : 'none', until: multi ? v.fim : '', skip: [], color: v.cor || '#0a84ff', notes: [v.pais, v.quem ? 'com ' + v.quem : ''].filter(Boolean).join(' · ') });
      let n = 0;
      for (const r of v.reservas || []) {
        if (!r.data || !r.hora) continue;
        const [h, m] = r.hora.split(':').map(Number); const fim = String(Math.min(23, h + 1)).padStart(2, '0') + ':' + String(m).padStart(2, '0');
        await saveEvento({ title: r.tipo + ': ' + r.nome, date: r.data, allDay: false, start: r.hora, end: fim, remind: r.tipo === 'Voo' ? 180 : 60, sound: true, repeat: 'none', until: '', skip: [], color: v.cor || '#0a84ff', notes: [r.codigo ? 'Código ' + r.codigo : '', r.notas].filter(Boolean).join(' · ') }); n++;
      }
      vibra('feito'); toast(n ? `Viagem e ${n} ${n === 1 ? 'reserva' : 'reservas'} na agenda, com lembretes.` : 'Está na agenda, com lembrete na véspera.');
    }
  };
  const onSubmit = async (e) => {
    const v = aberto; if (!v) return; const fm = e.target;
    if (fm.id === 'vg-addrot') {
      e.preventDefault(); const dias = diasDe(v); const dia = st.dia !== null && (st.dia === '' || dias.includes(st.dia)) ? st.dia : (dias[0] || '');
      v.roteiro.push({ id: uid(), dia, hora: fm.hora.value, t: fm.t.value.trim().slice(0, 100), tipo: fm.tipo.value, local: fm.local.value.trim() });
      await guarda(v); st.dia = dia; paint(); $('#vg-addrot [name=t]')?.focus(); return;
    }
    if (fm.id === 'vg-addres') { e.preventDefault(); v.reservas.push({ id: uid(), tipo: fm.tipo.value, nome: fm.nome.value.trim(), codigo: fm.codigo.value.trim(), data: fm.data.value, hora: fm.hora.value, notas: fm.notas.value.trim() }); await guarda(v); paint(); toast('Reserva guardada.'); return; }
    if (fm.id === 'vg-adddes') { e.preventDefault(); const val = Number(fm.valor.value); if (!(val > 0)) return; v.despesas.push({ id: uid(), cat: fm.cat.value, desc: fm.desc.value.trim(), valor: Math.round(val * 100) / 100, data: hoje() }); await guarda(v); paint(); $('#vg-adddes [name=valor]')?.focus(); return; }
    if (fm.id === 'vg-addmala') { e.preventDefault(); const t = fm.t.value.trim(); if (!t) return; v.mala.push({ t, ok: false }); await guarda(v); paint(); $('#vg-addmala [name=t]')?.focus(); }
  };
  const onChange = async (e) => {
    const v = aberto; if (!v) return;
    if (e.target.dataset.mala !== undefined) { v.mala[Number(e.target.dataset.mala)].ok = e.target.checked; if (e.target.checked) vibra('leve'); if (v.mala.every((m) => m.ok)) { vibra('feito'); toast('Mala pronta! Boa viagem.'); } await guarda(v); paint(); }
    if (e.target.id === 'vg-orc') { v.orcamento = e.target.value === '' ? '' : Math.max(0, Number(e.target.value)); await guarda(v); paint(); }
  };
  let tEd;
  const onInput = (e) => {
    const v = aberto; if (!v) return;
    if (e.target.id === 'vg-notas') v.notas = e.target.value; else if (e.target.id === 'vg-melhor') v.melhor = e.target.value; else return;
    clearTimeout(tEd); tEd = setTimeout(() => guarda(v), 500);
  };
  main.addEventListener('click', onClick); main.addEventListener('submit', onSubmit); main.addEventListener('change', onChange); main.addEventListener('input', onInput);
  load();
  return () => { disposed = true; clearTimeout(tEd); main.removeEventListener('click', onClick); main.removeEventListener('submit', onSubmit); main.removeEventListener('change', onChange); main.removeEventListener('input', onInput); };
}
