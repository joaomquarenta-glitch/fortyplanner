// Viagens: viagens marcadas, sonhos e memórias. Contagem decrescente, roteiro por dia, reservas e documentos,
// tempo no destino (Open-Meteo, grátis), mala, orçamento com despesas e países visitados.
// Store 'viagens': 'v:<id>' {id,destino,pais,inicio,fim,estado sonho|marcada|feita,cor,quem,
//   roteiro:[{id,dia,hora,t,tipo,local}], reservas:[{id,tipo,nome,codigo,data,hora,notas}], mala:[{t,ok}],
//   orcamento, despesas:[{id,cat,desc,valor,data}], rating, melhor, notas, created}
import { re, reDestino } from './reais.js';
import { topoVazio } from './vazio.js';
import { comAnular } from './anular.js';
import { db } from './db.js';
import { morph, vibra } from './toque.js';
import { icon, weatherSvg } from './icones.js';
import { saveEvento } from './eventos.js';
import { PRIORIDADES, TRANSPORTES, procurarLocal, locaisPerto, comerPerto, tempoEm, planear as planearDias, linkPercurso, linkLocal, nomeCat, nomeCozinha } from './vg-assist.js';
import { DESTINOS, destinoDe, calcula, sugestoes, guiaDe, traduz, montaPlano, linkVoos, linkAlojamento, linkMapa, ESC } from './vg-plano.js';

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
const CORES = ['#0a84ff', '#00b3a4', '#7c5cff', '#ff375f', '#ff2d92', '#e040fb'];
const ESTADOS = [['sonho', 'Quero ir um dia'], ['marcada', 'Marcada'], ['feita', 'Já fui']];
const TIPOS = [['visita', 'Visitar', '#0a84ff'], ['comida', 'Comer', '#ff9f0a'], ['transporte', 'Transporte', '#7c5cff'], ['dormida', 'Dormida', '#00b3a4'], ['outro', 'Outro', '#e040fb']];
const RESERVAS = ['Voo', 'Alojamento', 'Comboio', 'Autocarro', 'Carro', 'Bilhete', 'Seguro', 'Outro'];
const CATS = [['viagem', 'Voos e viagem'], ['alojamento', 'Alojamento'], ['transporte', 'Transporte local'], ['comida', 'Comida'], ['atividades', 'Atividades'], ['compras', 'Compras'], ['outros', 'Outros']];
const MALA = ['Cartão de cidadão ou passaporte', 'Cartão de embarque', 'Cartão Europeu de Seguro de Doença', 'Carregadores e adaptador de tomada', 'Carregador portátil', 'Medicação', 'Roupa interior e meias', 'Pijama', 'Necessaire', 'Óculos de sol', 'Protetor solar', 'Auscultadores', 'Dinheiro e cartões', 'Chaves de casa', 'Cópia digital dos documentos'];
const PAISES = ['Portugal', 'Espanha', 'França', 'Itália', 'Alemanha', 'Reino Unido', 'Irlanda', 'Países Baixos', 'Bélgica', 'Suíça', 'Áustria', 'Grécia', 'Croácia', 'Chéquia', 'Hungria', 'Polónia', 'Dinamarca', 'Suécia', 'Noruega', 'Finlândia', 'Islândia', 'Malta', 'Chipre', 'Turquia', 'Marrocos', 'Cabo Verde', 'São Tomé e Príncipe', 'Angola', 'Moçambique', 'Egito', 'África do Sul', 'Brasil', 'Argentina', 'Chile', 'Peru', 'México', 'Cuba', 'República Dominicana', 'Estados Unidos', 'Canadá', 'Japão', 'China', 'Tailândia', 'Vietname', 'Indonésia', 'Índia', 'Maldivas', 'Emirados Árabes Unidos', 'Austrália', 'Nova Zelândia'];
const pesquisa = (q) => 'https://www.google.com/search?q=' + encodeURIComponent(q);
const mapa = (q) => 'https://www.google.com/maps/search/' + encodeURIComponent(q);

// Destinos com fotografia em img/real, para quem ainda não tem nenhuma viagem.
const IDEIAS = [['Madeira', 'Portugal', 'madeira-3'], ['Açores', 'Portugal', 'acores'], ['Porto', 'Portugal', 'porto'], ['Roma', 'Itália', 'roma'], ['Paris', 'França', 'paris'], ['Tóquio', 'Japão', 'japao']];

export function renderViagens(main) {
  let disposed = false, lista = [], aberto = null;
  const st = { dia: null, tempo: null, vista: sessionStorage.getItem('fp-vg-vista') || 'lista', plan: { f: JSON.parse(sessionStorage.getItem('fp-vg-planf') || 'null') || { destino: '', orcamento: 1000, dias: 3, pessoas: 2, partida: '', comViagem: true }, ok: false, guia: null, aCarregar: false, erro: '', trad: null } };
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
    return `<button class="fs-card fs-foto" data-abrir="${esc(v.id)}" style="--c:${esc(v.cor || CORES[0])}">${reDestino(v, 'mini')}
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
    if (!lista.length) return topoVazio('Viagens', 'Para onde vamos?', 'Escolhe um destino e a app trata dos dias que faltam, do roteiro, da mala e do dinheiro.', '<button class="btn" data-novo="marcada">Nova viagem</button><button class="btn ghost" data-planear="1">Planear por orçamento</button><button class="btn ghost" data-novo="sonho">Juntar sonho</button>') +
      `<section class="vg-ideias"><h2 class="mu-h2">Ideias para começar</h2><p class="hint">Toca num destino para começares a viagem.</p><div class="vg-dest">${IDEIAS.map(([d, , f], i) => `<button data-destino="${i}">${re(f, 'mini')}<b>${d}</b></button>`).join('')}</div></section>`;
    return `<div class="page-head">${p0 || sonhos[0] ? reDestino(p0 || sonhos[0]) : ''}<div><h1 class="title">Viagens</h1><div class="subtitle">Para onde vou, o que quero ver e as memórias de onde já estive.</div></div><div class="wk-head-actions"><button class="btn ghost" data-planear="1">Planear por orçamento</button><button class="btn ghost" data-novo="sonho">Juntar sonho</button><button class="btn" data-novo="marcada">Nova viagem</button></div></div>
      ${lista.length ? `<div class="rn-kpis"><div class="card"><small>Próxima viagem</small><b>${p0 && p0.inicio ? (diasAte(p0.inicio) > 0 ? diasAte(p0.inicio) + ' dias' : 'Agora') : '—'}</b></div><div class="card"><small>Viagens em ${ano}</small><b>${desteAno.length}</b></div><div class="card"><small>Dias fora em ${ano}</small><b>${diasFora}</b></div><div class="card"><small>Países visitados</small><b>${paises.length}</b></div></div>` : ''}
      ${linha}
      ${prox.length ? `<h2 class="mu-h2">Próximas</h2><div class="fs-grid">${prox.map(cartao).join('')}</div>` : ''}
      ${sonhos.length ? `<h2 class="mu-h2">Quero ir um dia</h2><div class="fs-grid vg-sonhos">${sonhos.map(cartao).join('')}</div>` : ''}
      ${memorias.length ? `<h2 class="mu-h2">Memórias</h2><div class="fs-grid">${memorias.map(cartao).join('')}</div>` : ''}
      ${paises.length ? `<section class="card vg-paises"><h2 class="card-title">Países onde já estive</h2><div>${paises.map((p) => `<span class="chip">${esc(p)}</span>`).join('')}</div></section>` : ''}`;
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
    return `<div class="fs-hero fs-foto" style="--c:${esc(v.cor || CORES[0])}">${reDestino(v)}
        <button class="linkish fs-voltar" data-voltar="1">‹ Viagens</button>
        <div class="fs-hero-g"><div><span class="fs-est${v.estado === 'marcada' ? ' fs-bilhete' : ''}">${ESTADOS.find(([e]) => e === v.estado)?.[1] || ''}</span><h1 class="title">${esc(v.destino)}</h1><p>${esc(intervalo(v.inicio, v.fim))}${v.pais && v.pais !== v.destino ? ' · ' + esc(v.pais) : ''}${v.quem ? ' · com ' + esc(v.quem) : ''}</p>
          <div class="fs-hero-a"><button class="btn small" data-editar="1">Editar</button>${!feita ? '<button class="btn small" data-assist="1">Assistente</button>' : ''}<a class="btn ghost small" href="${mapa(nome(v))}" target="_blank" rel="noopener">Mapa</a><a class="btn ghost small" href="${pesquisa('o que visitar em ' + v.destino)}" target="_blank" rel="noopener">Ideias</a>${v.inicio && !feita ? '<button class="btn ghost small" data-agenda="1">Pôr na agenda</button>' : ''}</div></div>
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

  // ---------- planear por orçamento ----------
  const GENERICO = (nome) => [nome, '', nome, [70, 120, 220], [28, 45, 85], 6, 15, 200];
  const CORES_P = { viagem: '#7c5cff', dormida: '#0a84ff', comida: '#ff2d92', transporte: '#00b3a4', visitas: '#e040fb' };
  const NOMES_P = { viagem: 'Viagem desde Lisboa', dormida: 'Dormida', comida: 'Comida', transporte: 'Transporte local', visitas: 'Visitas e entradas' };
  const precoPT = (t) => String(t).replace(/\bfree\b/gi, 'grátis').replace(/^grátis/, 'Grátis').replace(/\badults?\b/gi, 'adultos').replace(/\bchildren\b/gi, 'crianças');
  function vistaPlanear() {
    const P = st.plan, f = P.f;
    const form = `<form id="vg-plan" class="card vg-plan-f" autocomplete="off">
      <label class="vg-pf-dest">Destino<input name="destino" list="vg-dest" maxlength="60" value="${esc(f.destino)}" placeholder="Deixa vazio para ver sugestões"></label>
      <datalist id="vg-dest">${DESTINOS.map((d) => `<option value="${esc(d[0])}">${esc(d[1])}</option>`).join('')}</datalist>
      <label>Orçamento total<span class="vg-pf-eur"><input name="orcamento" type="number" min="50" step="10" inputmode="numeric" required value="${esc(f.orcamento)}"><em>€</em></span></label>
      <label>Dias<input name="dias" type="number" min="1" max="21" required value="${esc(f.dias)}"></label>
      <label>Pessoas<input name="pessoas" type="number" min="1" max="8" required value="${esc(f.pessoas)}"></label>
      <label>Partida<input name="partida" type="date" value="${esc(f.partida)}"></label>
      <label class="vg-pf-ck"><input type="checkbox" name="comViagem"${f.comViagem ? ' checked' : ''}><span>Inclui a viagem desde Lisboa</span></label>
      <button class="btn">Planear</button></form>`;
    return `<div class="page-head"><div><button class="linkish" data-sairplan="1">‹ Viagens</button><h1 class="title">Planear por orçamento</h1><div class="subtitle">Diz quanto tens e quantos dias. A app mostra o que cabe, onde ficar, o que ver e onde comer.</div></div></div>${form}${P.ok ? resultadoPlano() : ''}`;
  }
  function barra(p) {
    const ks = Object.keys(NOMES_P).filter((k) => p[k] > 0);
    return `<div class="fs-barra vg-pb">${ks.map((k) => `<i style="flex:${p[k]};background:${CORES_P[k]}" title="${NOMES_P[k]}: ${eur(p[k])}"></i>`).join('')}</div><div class="vg-leg">${ks.map((k) => `<span><i style="background:${CORES_P[k]}"></i>${NOMES_P[k]} <b>${eur(p[k])}</b></span>`).join('')}</div>`;
  }
  function cartaoSugestao(x, f) {
    const c = x.r.cabe;
    return `<button class="vg-sug" data-usardest="${esc(x.d[0])}"><span><b>${esc(x.d[0])}</b><small>${esc(x.d[1])}</small></span><span class="vg-sug-n"><b>${eur(c.total)}</b><small>dormida ${['económica', 'média', 'confortável'][c.eh]} · sobram ${eur(f.orcamento - c.total)}</small></span></button>`;
  }
  function resultadoPlano() {
    const P = st.plan, f = P.f;
    if (!f.destino) {
      const l = sugestoes(f);
      return `<section class="vg-plan-r"><h2 class="mu-h2">Para onde podes ir com ${eur(f.orcamento)} e ${f.dias} ${f.dias === 1 ? 'dia' : 'dias'}${f.pessoas > 1 ? ` (${f.pessoas} pessoas)` : ''}</h2>${l.length ? `<div class="vg-sugs">${l.slice(0, 18).map((x) => cartaoSugestao(x, f)).join('')}</div>` : '<p class="hint">Com este orçamento não encontrei destinos. Experimenta menos dias ou sem a viagem incluída.</p>'}<p class="hint">Estimativas médias de 2026 (viagem, dormida, comida, transporte e visitas), já com 10% de folga para imprevistos. Toca num destino para veres o plano.</p></section>`;
    }
    const d = destinoDe(f.destino) || GENERICO(f.destino); const conhecido = !!destinoDe(f.destino);
    const r = calcula(d, f);
    if (!r.cabe) {
      let maxDias = 0; for (let k = f.dias - 1; k >= 1; k--) if (calcula(d, { ...f, dias: k }).cabe) { maxDias = k; break; }
      const alt = sugestoes(f).slice(0, 6);
      return `<section class="vg-plan-r"><div class="card vg-pr-res nao"><h2>${esc(d[0])} não cabe em ${eur(f.orcamento)}</h2><p>O plano mais económico custa cerca de <b>${eur(r.minimo.total)}</b>. Faltam uns <b>${eur(r.falta)}</b>.${maxDias ? ` Com ${maxDias} ${maxDias === 1 ? 'dia' : 'dias'} já cabe.` : ''}</p>${barra(r.minimo)}${maxDias ? `<button class="btn small" data-diasplan="${maxDias}">Planear ${maxDias} ${maxDias === 1 ? 'dia' : 'dias'}</button>` : ''}</div>
        ${alt.length ? `<h2 class="mu-h2">Cabem no teu orçamento</h2><div class="vg-sugs">${alt.map((x) => cartaoSugestao(x, f)).join('')}</div>` : ''}</section>`;
    }
    const c = r.cabe; const noiteMax = Math.floor(c.dormida / r.noites / r.quartos);
    const ida = f.partida; let volta = ''; if (ida) { const D = fromKey(ida); D.setDate(D.getDate() + Math.max(1, f.dias - 1)); volta = dkey(D); }
    const g = P.guia; const pl = g && g !== 'erro' ? montaPlano(g, c, f.dias) : null; const tr = P.trad || {};
    const ficha = (x, tipo) => `<li><a href="${linkMapa(x, d[0])}" target="_blank" rel="noopener"><b>${esc(x.nome)}</b></a>${x.preco ? `<em class="vg-preco">${esc(precoPT(x.preco))}</em>` : ''}${x.bairro ? `<small>${esc(x.bairro)}</small>` : ''}${tr[x.nome] ? `<p>${esc(tr[x.nome])}</p>` : ''}${tipo === 'sleep' && x.url ? `<a class="linkish" href="${esc(x.url)}" target="_blank" rel="noopener">Site</a>` : ''}</li>`;
    return `<section class="vg-plan-r">
      <div class="card vg-pr-res"><div class="vg-pr-top"><div><span class="eyebrow">Cabe no orçamento</span><h2>${esc(d[0])}, ${f.dias} ${f.dias === 1 ? 'dia' : 'dias'} · ${r.noites} ${r.noites === 1 ? 'noite' : 'noites'}</h2><p>Dormida <b>${['económica', 'média', 'confortável'][c.eh]}</b> e comida <b>${['económica', 'média', 'confortável'][c.ec]}</b>${f.pessoas > 1 ? ` para ${f.pessoas} pessoas` : ''}. Procura alojamento até <b>${eur(noiteMax)} por noite</b>${r.quartos > 1 ? ' por quarto' : ''}.</p></div><div class="vg-pr-tot"><b>${eur(c.total)}</b><small>de ${eur(f.orcamento)} · sobram ${eur(r.folga)}</small></div></div>
        ${barra(c)}${conhecido ? '' : '<p class="hint">Não tenho custos médios para este destino: usei uma estimativa genérica europeia.</p>'}
        <div class="vg-pr-a"><button class="btn" data-usarplano="1"${pl ? '' : ' disabled'}>Usar este plano</button><a class="btn ghost" href="${linkVoos(d[0], ida, volta)}" target="_blank" rel="noopener">Ver voos</a><a class="btn ghost" href="${linkAlojamento(d[0], ida, volta, f.pessoas)}" target="_blank" rel="noopener">Ver alojamento</a>${g && g !== 'erro' ? `<a class="btn ghost" href="${esc(g.url)}" target="_blank" rel="noopener">Guia completo</a>` : ''}</div></div>
      ${P.aCarregar ? '<p class="hint">A procurar sítios para ficar, visitar e comer…</p>' : g === 'erro' ? '<p class="hint">Não consegui ir buscar sugestões agora (sem ligação). O orçamento acima continua válido.</p>' : !pl || (!pl.visitas.length && !pl.comer.length) ? `<p class="hint">Não encontrei sugestões para «${esc(f.destino)}» no Wikivoyage.</p>` : `
      <div class="vg-pr-cols">
        <section class="card vg-pr-c"><h3>Onde ficar</h3><p class="hint">Escalão ${ESC[c.eh].toLowerCase()}, até ${eur(noiteMax)}/noite.</p><ul>${pl.dormir.map((x) => ficha(x, 'sleep')).join('') || '<li class="hint">Sem sugestões; usa «Ver alojamento».</li>'}</ul></section>
        <section class="card vg-pr-c"><h3>O que visitar</h3>${pl.gratis ? `<p class="hint">${pl.gratis} ${pl.gratis === 1 ? 'é grátis' : 'são grátis'}.</p>` : ''}<ul>${pl.visitas.map((x) => ficha(x, 'see')).join('')}</ul></section>
        <section class="card vg-pr-c"><h3>Onde comer</h3><p class="hint">Escalão ${ESC[c.ec].toLowerCase()}, cerca de ${eur(d[4][c.ec])} por pessoa e dia.</p><ul>${pl.comer.map((x) => ficha(x, 'eat')).join('')}</ul></section>
      </div>
      <section class="card vg-pr-dias"><h3>Plano dia a dia</h3>${pl.plano.map((p) => `<div class="vg-pr-dia"><h4>Dia ${p.dia}${ida ? ' · ' + (() => { const D = fromKey(ida); D.setDate(D.getDate() + p.dia - 1); return SEM[D.getDay()] + ' ' + D.getDate() + ' ' + MES3[D.getMonth()]; })() : ''}</h4><ol class="vg-plano">${p.itens.map((it) => { const [, tl, tc] = TIPOS.find(([k]) => k === it.tipo) || TIPOS[4]; return `<li style="--t:${tc}"><time>${esc(it.hora)}</time><span><b>${esc(it.f.nome)}</b><small>${tl}${it.f.preco ? ' · ' + esc(precoPT(it.f.preco)) : ''}</small></span><i></i></li>`; }).join('')}</ol></div>`).join('')}</section>
      <p class="fs-fonte">Sugestões: Wikivoyage (licença CC BY-SA). Preços: estimativas médias de 2026; confirma antes de reservar.</p>`}
    </section>`;
  }
  async function planear() {
    const P = st.plan; P.ok = true; P.guia = null; P.trad = null; P.erro = '';
    sessionStorage.setItem('fp-vg-planf', JSON.stringify(P.f));
    if (P.f.destino) { const d = destinoDe(P.f.destino) || GENERICO(P.f.destino); P.aCarregar = !!calcula(d, P.f).cabe; } else P.aCarregar = false;
    paint();
    if (!P.aCarregar) return;
    const alvo = P.f.destino;
    try { P.guia = await guiaDe(alvo) || null; } catch { P.guia = 'erro'; }
    if (disposed || P.f.destino !== alvo) return;
    P.aCarregar = false; paint();
    if (P.guia && P.guia !== 'erro') {
      const c = calcula(destinoDe(alvo) || GENERICO(alvo), P.f).cabe; const pl = montaPlano(P.guia, c, P.f.dias);
      const todos = [...pl.dormir, ...pl.visitas, ...pl.comer].filter((x) => x.texto);
      const t = await traduz(todos.map((x) => x.texto));
      if (t && !disposed && P.f.destino === alvo) { P.trad = Object.fromEntries(todos.map((x, i) => [x.nome, t[i]])); paint(); }
    }
  }
  async function usarPlano() {
    const P = st.plan, f = P.f; const d = destinoDe(f.destino) || GENERICO(f.destino); const r = calcula(d, f); if (!r.cabe || !P.guia || P.guia === 'erro') return;
    const pl = montaPlano(P.guia, r.cabe, f.dias);
    let inicio = f.partida, fim = ''; if (inicio) { const D = fromKey(inicio); D.setDate(D.getDate() + f.dias - 1); fim = dkey(D); }
    const v = { id: uid(), destino: d[0], pais: d[1], inicio, fim: fim || inicio, estado: inicio ? 'marcada' : 'sonho', cor: CORES[lista.length % CORES.length], quem: '', roteiro: [], reservas: [], mala: MALA.map((t) => ({ t, ok: false })), despesas: [], orcamento: f.orcamento, created: new Date().toISOString(),
      notas: `Plano por orçamento (${f.pessoas} ${f.pessoas === 1 ? 'pessoa' : 'pessoas'}): ` + Object.keys(NOMES_P).filter((k) => r.cabe[k]).map((k) => `${NOMES_P[k]} ${eur(r.cabe[k])}`).join(', ') + `. Alojamento até ${eur(Math.floor(r.cabe.dormida / r.noites / r.quartos))}/noite.` + (pl.dormir.length ? '\nOnde ficar: ' + pl.dormir.slice(0, 4).map((x) => x.nome).join(', ') + '.' : '') };
    for (const p of pl.plano) {
      let dia = ''; if (inicio) { const D = fromKey(inicio); D.setDate(D.getDate() + p.dia - 1); dia = dkey(D); }
      for (const it of p.itens) v.roteiro.push({ id: uid(), dia, hora: it.hora, t: (inicio ? '' : `Dia ${p.dia} · `) + it.f.nome, tipo: it.tipo, local: it.tipo === 'dormida' ? '' : [it.f.nome, it.f.morada].filter(Boolean).join(', ').slice(0, 100) });
    }
    await guarda(v); vibra('feito'); st.vista = 'lista'; sessionStorage.setItem('fp-vg-vista', 'lista'); toast('Viagem criada com o plano.'); await load(); abrir(lista.find((x) => x.id === v.id));
  }

  // ---------- assistente de viagem ----------
  function abreAssist(v) {
    const a = v.assist || {};
    const n = diasDe(v).length;
    st.as = { id: v.id, f: { base: a.base || null, baseQ: a.base?.nome || v.destino, dias: n || a.dias || 3, pessoas: a.pessoas || 2, orcamento: a.orcamento ?? (Number(v.orcamento) || 0), transporte: a.transporte || 'carro', prios: a.prios || ['cultura', 'natureza'], quero: a.quero || [], fora: a.fora || [] }, res: null, locais: null, comida: [], tempo: null, aCarregar: '', erro: '', bases: null, procura: null };
    paint(); window.scrollTo(0, 0);
  }
  function vistaAssist(v) {
    const A = st.as, f = A.f; const dias = diasDe(v);
    const datasTxt = dias.length ? `${diaCurto(dias[0])} a ${diaCurto(dias[dias.length - 1])} · ${dias.length} ${dias.length === 1 ? 'dia' : 'dias'}` : '';
    return `<div class="page-head"><div><button class="linkish" data-fecharassist="1">‹ ${esc(v.destino)}</button><h1 class="title">Assistente de viagem</h1><div class="subtitle">Diz onde ficas, o que queres ver e o que é mais importante para ti. Eu organizo os dias.</div></div></div>
      <div class="vg-as">
      <form class="card vg-as-f" id="vg-as-f" autocomplete="off">
        <div class="vg-as-g">
          <label class="vg-as-base">Onde vou ficar<span class="fs-inline"><input name="baseQ" value="${esc(f.baseQ)}" placeholder="Ex.: Caniço, Madeira" maxlength="80"><button type="button" class="btn ghost small" data-procbase="1">Procurar</button></span>
            ${f.base ? `<small class="vg-as-ok">✓ ${esc(f.base.nome)}${f.base.sub ? ' · ' + esc(f.base.sub) : ''}</small>` : '<small>Escolhe a vila, o hotel ou a morada onde vais dormir.</small>'}</label>
          ${A.bases ? `<div class="vg-as-res">${A.bases.length ? A.bases.map((b, i) => `<button type="button" data-base="${i}"><b>${esc(b.nome)}</b><small>${esc(b.sub)}</small></button>`).join('') : '<p class="hint">Não encontrei. Escreve de outra forma (ex.: «Caniço, Santa Cruz»).</p>'}</div>` : ''}
          ${dias.length ? `<div class="vg-as-datas"><span class="lbl">Datas</span><b>${datasTxt}</b></div>` : `<label>Dias<input name="dias" type="number" min="1" max="21" value="${esc(f.dias)}"></label>`}
          <label>Pessoas<input name="pessoas" type="number" min="1" max="10" value="${esc(f.pessoas)}"></label>
          <label>Para gastar lá<span class="vg-pf-eur"><input name="orcamento" type="number" min="0" step="10" value="${esc(f.orcamento || '')}" placeholder="0"><em>€</em></span><small>Comida, entradas e transporte (sem voo nem alojamento).</small></label>
          <div class="vg-as-tr"><span class="lbl">Como te vais deslocar</span><div class="seg seg-mini" role="radiogroup">${TRANSPORTES.map(([k, l]) => `<button type="button" role="radio" data-transp="${k}" aria-checked="${f.transporte === k}">${l}</button>`).join('')}</div></div>
        </div>
        <div class="vg-as-pr"><span class="lbl">O que é mais importante para ti</span><div class="vg-as-chips">${PRIORIDADES.map(([k, l, d]) => `<button type="button" class="vg-as-chip" data-prio="${k}" aria-pressed="${f.prios.includes(k)}"><b>${l}</b><small>${d}</small></button>`).join('')}</div></div>
        <div class="vg-as-q"><span class="lbl">Locais que quero mesmo visitar</span>
          <span class="fs-inline"><input name="localQ" placeholder="Ex.: Pico do Arieiro, Mercado dos Lavradores" maxlength="80"><button type="button" class="btn ghost small" data-proclocal="1">Procurar</button></span>
          ${A.procura ? `<div class="vg-as-res">${A.procura.length ? A.procura.map((b, i) => `<button type="button" data-juntalocal="${i}"><b>${esc(b.nome)}</b><small>${esc(b.sub)}</small></button>`).join('') : '<p class="hint">Não encontrei esse local.</p>'}</div>` : ''}
          ${f.quero.length ? `<div class="vg-as-quero">${f.quero.map((q, i) => `<span class="chip">${esc(q.nome)}<button type="button" class="icon-btn" data-tiraquero="${i}" aria-label="Tirar">${icon('fechar')}</button></span>`).join('')}</div>` : '<small class="hint">Opcional. O resto eu sugiro, conforme as tuas prioridades.</small>'}
        </div>
        <div class="vg-as-go"><button class="btn" ${A.aCarregar ? 'disabled' : ''}>${A.aCarregar ? esc(A.aCarregar) : A.res ? 'Planear de novo' : 'Planear os dias'}</button></div>
      </form>
      ${A.erro ? `<p class="hint vg-as-erro">${esc(A.erro)}</p>` : ''}
      ${A.res ? resultadoAssist(v) : ''}</div>`;
  }
  function resultadoAssist(v) {
    const A = st.as, R = A.res, f = A.f; const orc = Number(f.orcamento) || 0;
    const T = R.totais; const nVis = R.plano.reduce((a, p) => a + p.linhas.filter((l) => l.tipo === 'visita').length, 0); const kmT = R.plano.reduce((a, p) => a + p.km, 0);
    const meio = { carro: 'de carro', publico: 'de transporte', pe: 'a pé' }[f.transporte];
    const linha = (l) => {
      if (l.tipo === 'transporte') return `<li class="vg-as-tr-l"><span>${l.min} min ${meio}${l.km >= 1 ? ' · ' + Math.round(l.km) + ' km' : ''}${l.fim ? ' · ' + esc(l.txt) : ''}</span></li>`;
      if (l.tipo === 'livre') return `<li class="vg-as-livre"><time>${l.hora}</time><span><b>Tempo livre</b><small>${Math.round(l.dur)} min para descansar ou passear</small></span></li>`;
      if (l.tipo === 'comida') return `<li class="vg-as-c" style="--t:#ff2d92"><time>${l.hora}</time><span><b>${esc(l.ref)} · ${esc(l.nome)}</b><small>${l.c?.cozinha ? esc(nomeCozinha(l.c.cozinha)) + ' · ' : ''}cerca de ${eur(l.custo)} por pessoa${l.c ? ` · <a href="${linkLocal(l.c)}" target="_blank" rel="noopener">mapa</a>` : ''}</small></span></li>`;
      const x = l.l; return `<li class="vg-as-v${x.quero ? ' quero' : ''}" style="--t:${x.cat === 'praia' ? '#00b3a4' : x.cat === 'miradouro' || x.cat === 'natureza' || x.cat === 'trilho' ? '#34c759' : '#0a84ff'}"><time>${l.hora}</time><span><b>${esc(x.nome)}</b><small>${nomeCat(x.cat)} · ${l.dur >= 60 ? Math.floor(l.dur / 60) + ' h' + (l.dur % 60 ? ' ' + (l.dur % 60) + ' min' : '') : l.dur + ' min'} · ${l.custo ? 'cerca de ' + eur(l.custo) : 'grátis'}${l.sol ? ' · pôr do sol às ' + l.sol : ''}${x.horario ? ' · horário: ' + esc(x.horario.slice(0, 40)) : ''} · <a href="${linkLocal(x)}" target="_blank" rel="noopener">mapa</a></small></span><button type="button" class="icon-btn" data-tiravis="${esc(x.id)}" aria-label="Tirar do plano" title="Tirar do plano">${icon('fechar')}</button></li>`;
    };
    const dia = (p) => { const D = p.d ? fromKey(p.d) : null; const custo = p.custo.comida + p.custo.entradas + p.custo.transporte; const perc = linkPercurso(f.base, p.linhas);
      return `<section class="card vg-as-dia"><div class="vg-as-dh"><div><h3>Dia ${p.n}${D ? ` · ${SEM[D.getDay()]} ${D.getDate()} ${MES3[D.getMonth()]}` : ''}</h3><small>${p.linhas.filter((l) => l.tipo === 'visita').length} visitas · ${p.km} km · cerca de ${eur(custo)}</small></div>${p.tempo ? `<span class="vg-as-wx">${weatherSvg(p.tempo.code)}<b>${Math.round(p.tempo.max)}°</b><small>${p.tempo.chuva}% chuva</small></span>` : ''}</div>
        <ol class="vg-plano vg-as-l"><li class="vg-as-base-l"><time>${p.linhas[0]?.hora || ''}</time><span><b>Saída de ${esc(f.base.nome)}</b></span></li>${p.linhas.map(linha).join('')}</ol>
        ${perc ? `<a class="btn ghost small" href="${perc}" target="_blank" rel="noopener">Abrir o percurso no Google Maps</a>` : ''}</section>`; };
    const NOM = { comida: 'Refeições', entradas: 'Entradas', transporte: f.transporte === 'carro' ? 'Carro (aluguer e combustível)' : 'Transportes' }; const COR = { comida: '#ff2d92', entradas: '#7c5cff', transporte: '#00b3a4' };
    return `<section class="card vg-as-sum"><div class="vg-pr-top"><div><span class="eyebrow">O teu plano</span><h2>${R.plano.length} ${R.plano.length === 1 ? 'dia' : 'dias'} · ${nVis} visitas · ${kmT} km</h2><p>Ritmo ${R.ritmo === 'calmo' ? 'calmo' : R.ritmo === 'maximo' ? 'intenso' : 'equilibrado'}, refeições em restaurantes ${['económicos', 'médios', 'mais cuidados'][R.tier]}.</p></div><div class="vg-pr-tot"><b>${eur(T.total)}</b><small>${orc ? (T.total > orc ? `passa ${eur(T.total - orc)} do orçamento` : `de ${eur(orc)} · sobram ${eur(orc - T.total)}`) : 'estimativa para o grupo'}</small></div></div>
        <div class="fs-barra vg-pb">${['comida', 'entradas', 'transporte'].filter((k) => T[k]).map((k) => `<i style="flex:${T[k]};background:${COR[k]}"></i>`).join('')}</div><div class="vg-leg">${['comida', 'entradas', 'transporte'].filter((k) => T[k]).map((k) => `<span><i style="background:${COR[k]}"></i>${NOM[k]} <b>${eur(T[k])}</b></span>`).join('')}</div>
        <div class="vg-pr-a"><button class="btn" data-guardaassist="1">Guardar no roteiro</button></div></section>
      ${R.dicas.length ? `<section class="card vg-as-dicas"><h3>Dicas para aproveitar e poupar</h3><ul>${R.dicas.map((d) => `<li>${esc(d)}</li>`).join('')}</ul></section>` : ''}
      <div class="vg-as-dias">${R.plano.map(dia).join('')}</div>
      ${R.naoCoube.length ? `<section class="card vg-as-mais"><h3>Não couberam</h3><p class="hint">Junta mais um dia ou tira outras visitas para caberem.</p><div>${R.naoCoube.map((x) => `<span class="chip">${esc(x.nome)}</span>`).join('')}</div></section>` : ''}
      ${R.extra.length ? `<section class="card vg-as-mais"><h3>Mais ideias perto de ti</h3><div class="vg-as-extra">${R.extra.map((x) => `<button type="button" data-juntaextra="${esc(x.id)}"><b>${esc(x.nome)}</b><small>${nomeCat(x.cat)} · ${x.gratis ? 'grátis' : 'pago'}</small><em>Juntar</em></button>`).join('')}</div></section>` : ''}
      <p class="fs-fonte">Mapas e locais: OpenStreetMap. Tempo: Open-Meteo. Durações, deslocações e preços são estimativas; confirma horários antes de ir.</p>`;
  }
  async function correAssist(buscar) {
    const A = st.as, f = A.f, v = aberto; if (!f.base) { A.erro = 'Primeiro escolhe onde vais ficar (carrega em «Procurar» e escolhe da lista).'; paint(); return; }
    A.erro = ''; const dias = diasDe(v); const nDias = dias.length || f.dias; const datas = dias.length ? dias : Array.from({ length: nDias }, () => '');
    try {
      if (buscar || !A.locais) { A.aCarregar = 'A procurar locais…'; paint(); const raio = { carro: 45, publico: 20, pe: 3.5 }[f.transporte]; A.locais = await locaisPerto(f.base, raio); A.comida = []; }
      const fora = new Set(f.fora);
      const args = () => ({ base: f.base, dias: nDias, datas, pessoas: f.pessoas, orcamento: Number(f.orcamento) || 0, transporte: f.transporte, prios: f.prios, quero: f.quero.map((q) => ({ ...q, cat: q.cat || 'atracao', gratis: q.gratis ?? false, nota: 5 })), locais: A.locais.filter((l) => !fora.has(l.id)), comida: A.comida, tempo: A.tempo });
      let R = planearDias(args());
      if (buscar || !A.comida.length) {
        A.aCarregar = 'A escolher onde comer…'; paint();
        const pts = [f.base, ...R.plano.flatMap((p) => p.linhas.filter((l) => l.tipo === 'visita').map((l) => l.l))];
        const sel = []; for (const p of pts) if (!sel.some((q) => Math.hypot(q.lat - p.lat, q.lon - p.lon) < 0.012)) sel.push(p);
        try { A.comida = await comerPerto(sel.slice(0, 14)); } catch { A.comida = []; }
        if (dias.length && !A.tempo) A.tempo = await tempoEm(f.base, dias[0], dias[dias.length - 1]);
        R = planearDias(args());
      }
      A.res = R;
    } catch (e) { A.erro = e.message === 'ocupado' ? 'O serviço de mapas está ocupado. Tenta daqui a um minuto.' : 'Sem ligação à internet para ir buscar os locais.'; }
    A.aCarregar = ''; if (!disposed) paint();
  }
  async function guardaAssist() {
    const A = st.as, v = aberto, f = A.f; if (!A.res) return;
    v.roteiro = (v.roteiro || []).filter((r) => !r.ass);
    const dias = diasDe(v);
    for (const p of A.res.plano) for (const l of p.linhas) {
      if (l.tipo !== 'visita' && l.tipo !== 'comida') continue;
      const nome = l.tipo === 'visita' ? l.l.nome : `${l.ref}: ${l.nome}`; const pt = l.l || l.c;
      v.roteiro.push({ id: uid(), ass: true, dia: dias.length ? p.d : '', hora: l.hora, t: (dias.length ? '' : `Dia ${p.n} · `) + nome, tipo: l.tipo, local: pt ? `${pt.nome}` : '' });
    }
    v.assist = { base: f.base, dias: f.dias, pessoas: f.pessoas, orcamento: f.orcamento, transporte: f.transporte, prios: f.prios, quero: f.quero, fora: f.fora };
    if (!v.orcamento && f.orcamento) v.orcamento = f.orcamento;
    await guarda(v); vibra('feito'); toast('Plano guardado no roteiro.'); st.as = null; paint(); window.scrollTo(0, 0);
  }

  function paint() {
    if (disposed) return;
    $('#vg-body').innerHTML = aberto ? (st.as && st.as.id === aberto.id ? vistaAssist(aberto) : vistaViagem(aberto)) : st.vista === 'planear' ? vistaPlanear() : vistaLista();
  }
  async function abrir(v) {
    aberto = v; st.dia = null; paint(); window.scrollTo(0, 0);
    if (v && (!st.tempo || st.tempo.id !== v.id)) { const antes = st.tempo; await carregaTempo(v); if (!disposed && aberto === v && st.tempo !== antes) paint(); }
  }

  function editar(v, estado, dado) {
    const novo = !v; v = v || { destino: '', pais: '', inicio: '', fim: '', estado: estado || 'marcada', cor: CORES[lista.length % CORES.length], quem: '', ...dado };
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
    d.addEventListener('click', async (e) => { const a = e.target.closest('[data-a]')?.dataset.a; if (a === 'cancel') d.close(); if (a === 'del' && confirm('Apagar esta viagem?')) { await comAnular('Viagem apagada', () => db.del('viagens', 'v:' + v.id)); d.close(); aberto = null; load(); } });
    fm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const nx = { roteiro: [], reservas: [], mala: MALA.map((t) => ({ t, ok: false })), despesas: [], orcamento: '', created: new Date().toISOString(), ...v, id: v.id || uid(), destino: fm.destino.value.trim(), pais: fm.pais.value.trim(), inicio: fm.inicio.value, fim: fm.fim.value || fm.inicio.value, estado: fm.estado.value, quem: fm.quem.value.trim(), cor: fm.cor.value || CORES[0] };
      if (nx.estado === 'marcada' && v.estado !== 'marcada') vibra('feito');
      if (nx.destino !== v.destino || nx.inicio !== v.inicio || nx.fim !== v.fim) st.tempo = null;
      await guarda(nx); d.close(); toast('Guardado.'); await load(); abrir(lista.find((x) => x.id === nx.id) || nx);
    });
    (fm.destino.value ? fm.inicio : fm.destino).focus();
  }

  const onClick = async (e) => {
    const b = e.target.closest('button'); if (!b || !main.contains(b)) return;
    if (b.dataset.novo) { editar(null, b.dataset.novo); return; }
    if (b.dataset.destino) { const [destino, pais] = IDEIAS[Number(b.dataset.destino)]; editar(null, 'marcada', { destino, pais }); return; }
    if (b.dataset.planear) { st.vista = 'planear'; sessionStorage.setItem('fp-vg-vista', 'planear'); paint(); window.scrollTo(0, 0); return; }
    if (b.dataset.sairplan) { st.vista = 'lista'; sessionStorage.setItem('fp-vg-vista', 'lista'); paint(); return; }
    if (b.dataset.usardest) { st.plan.f.destino = b.dataset.usardest; planear(); window.scrollTo(0, 0); return; }
    if (b.dataset.diasplan) { st.plan.f.dias = Number(b.dataset.diasplan); planear(); return; }
    if (b.dataset.usarplano) { b.disabled = true; usarPlano(); return; }
    if (b.dataset.abrir) { morph(b, () => { abrir(lista.find((x) => x.id === b.dataset.abrir)); return main.querySelector('.fs-hero'); }, 'fp-foto'); return; }
    if (b.dataset.voltar) { aberto = null; st.as = null; paint(); return; }
    const v = aberto; if (!v) return;
    if (b.dataset.editar) { editar(v); return; }
    if (b.dataset.assist) { abreAssist(v); return; }
    if (st.as) {
      const A = st.as, f = A.f; const fm = $('#vg-as-f');
      const leForm = () => { if (!fm) return; f.baseQ = fm.baseQ.value; if (fm.dias) f.dias = Math.min(21, Math.max(1, Number(fm.dias.value) || 1)); f.pessoas = Math.min(10, Math.max(1, Number(fm.pessoas.value) || 1)); f.orcamento = Math.max(0, Number(fm.orcamento.value) || 0); };
      if (b.dataset.fecharassist) { st.as = null; paint(); return; }
      if (b.dataset.procbase) { leForm(); const q = f.baseQ.trim(); if (!q) return; b.disabled = true; try { A.bases = await procurarLocal(q); } catch { A.bases = []; A.erro = 'Sem ligação para procurar.'; } paint(); return; }
      if (b.dataset.base !== undefined) { leForm(); const x = A.bases[Number(b.dataset.base)]; f.base = { nome: x.nome, sub: x.sub, lat: x.lat, lon: x.lon }; f.baseQ = x.nome; A.bases = null; A.locais = null; paint(); return; }
      if (b.dataset.proclocal) { leForm(); const q = fm.localQ.value.trim(); if (!q) return; b.disabled = true; try { A.procura = await procurarLocal(q, f.base); } catch { A.procura = []; } paint(); return; }
      if (b.dataset.juntalocal !== undefined) { leForm(); const x = A.procura[Number(b.dataset.juntalocal)]; const cat = ({ beach: 'praia', viewpoint: 'miradouro', museum: 'museu', peak: 'natureza', marketplace: 'mercado', church: 'igreja', place_of_worship: 'igreja' })[Object.values(x.t)[0]] || 'atracao'; f.quero.push({ id: 'q' + uid(), nome: x.nome, lat: x.lat, lon: x.lon, cat, gratis: ['praia', 'miradouro', 'natureza', 'igreja', 'mercado'].includes(cat) }); A.procura = null; paint(); return; }
      if (b.dataset.tiraquero !== undefined) { leForm(); f.quero.splice(Number(b.dataset.tiraquero), 1); paint(); return; }
      if (b.dataset.transp) { leForm(); if (f.transporte !== b.dataset.transp) { f.transporte = b.dataset.transp; A.locais = null; } paint(); return; }
      if (b.dataset.prio) { leForm(); const k = b.dataset.prio; f.prios = f.prios.includes(k) ? f.prios.filter((x) => x !== k) : [...f.prios, k]; paint(); return; }
      if (b.dataset.tiravis) { const id = b.dataset.tiravis; const qi = f.quero.findIndex((q) => q.id === id); if (qi >= 0) f.quero.splice(qi, 1); else f.fora.push(id); correAssist(false); return; }
      if (b.dataset.juntaextra) { const x = A.locais.find((l) => l.id === b.dataset.juntaextra); if (x) f.quero.push({ ...x }); correAssist(false); return; }
      if (b.dataset.guardaassist) { guardaAssist(); return; }
    }
    if (b.dataset.dia !== undefined) { st.dia = b.dataset.dia; paint(); return; }
    if (b.dataset.delrot) { v.roteiro = v.roteiro.filter((x) => x.id !== b.dataset.delrot); await comAnular('Apagado do roteiro', () => guarda(v)); paint(); return; }
    if (b.dataset.delres) { v.reservas = v.reservas.filter((x) => x.id !== b.dataset.delres); await comAnular('Reserva apagada', () => guarda(v)); paint(); return; }
    if (b.dataset.deldes) { v.despesas = v.despesas.filter((x) => x.id !== b.dataset.deldes); await comAnular('Despesa apagada', () => guarda(v)); paint(); return; }
    if (b.dataset.delmala !== undefined) { v.mala.splice(Number(b.dataset.delmala), 1); await comAnular('Tirado da mala', () => guarda(v)); paint(); return; }
    if (b.dataset.rate) { const k = Number(b.dataset.rate); v.rating = v.rating === k ? 0 : k; await guarda(v); paint(); return; }
    if (b.dataset.copiar) { try { await navigator.clipboard.writeText(b.dataset.copiar); toast('Código copiado.'); } catch { toast(b.dataset.copiar); } return; }
    if (b.dataset.agenda) {
      const multi = v.fim && v.fim !== v.inicio;
      await saveEvento({ title: 'Viagem: ' + v.destino, date: v.inicio, allDay: true, start: '', end: '', remind: 1440, sound: true, repeat: multi ? 'daily' : 'none', until: multi ? v.fim : '', seguido: multi, skip: [], color: v.cor || '#0a84ff', notes: [v.pais, v.quem ? 'com ' + v.quem : ''].filter(Boolean).join(' · ') });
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
    if (e.target.id === 'vg-as-f') {
      e.preventDefault(); const fm = e.target, f = st.as.f;
      const foco = document.activeElement?.name; if (foco === 'baseQ' || foco === 'localQ') { fm.querySelector(foco === 'baseQ' ? '[data-procbase]' : '[data-proclocal]')?.click(); return; } f.baseQ = fm.baseQ.value; if (fm.dias) f.dias = Math.min(21, Math.max(1, Number(fm.dias.value) || 1)); f.pessoas = Math.min(10, Math.max(1, Number(fm.pessoas.value) || 1)); f.orcamento = Math.max(0, Number(fm.orcamento.value) || 0);
      correAssist(!st.as.locais); return;
    }
    if (e.target.id === 'vg-plan') {
      e.preventDefault(); const fm = e.target;
      st.plan.f = { destino: fm.destino.value.trim(), orcamento: Math.max(50, Number(fm.orcamento.value) || 0), dias: Math.min(21, Math.max(1, Number(fm.dias.value) || 1)), pessoas: Math.min(8, Math.max(1, Number(fm.pessoas.value) || 1)), partida: fm.partida.value, comViagem: fm.comViagem.checked };
      planear(); return;
    }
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
