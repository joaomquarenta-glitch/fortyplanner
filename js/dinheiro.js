// Dinheiro: movimentos (despesas e receitas), orçamento por categoria, contas fixas do mês,
// poupanças (são os objetivos da área Dinheiro do Início) e o resumo do ano.
// Store 'dinheiro': mov:<id>, fixa:<id>, pago:YYYY-MM:<fixaId> = movId, 'orcamento' {cat: valor}.
import { comAnular } from './anular.js';
import { db } from './db.js';
import { makeXlsx } from './xlsx.js';
import { icon } from './icones.js';

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const MES3 = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const pad = (n) => String(n).padStart(2, '0');
const keyOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const todayKey = () => keyOf(new Date());
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2));
const daysIn = (ym) => { const [y, m] = ym.split('-').map(Number); return new Date(y, m, 0).getDate(); };
const shiftYm = (ym, n) => { const [y, m] = ym.split('-').map(Number); const d = new Date(y, m - 1 + n, 1); return d.getFullYear() + '-' + pad(d.getMonth() + 1); };
export const eur = (v, dec = true) => Number(v || 0).toLocaleString('pt-PT', { style: 'currency', currency: 'EUR', minimumFractionDigits: dec ? 2 : 0, maximumFractionDigits: dec ? 2 : 0 });

// Categorias (cores sem castanho). [id, nome, emoji, cor, palavras para adivinhar a categoria]
export const DESPESAS = [
  ['casa', 'Casa', 'casa', '#3d8bff', /renda|casa|luz|eletricidade|água|agua|g[áa]s\b|condom|internet|net\b|meo|nos\b|vodafone|seguro da casa|empregada|limpeza/],
  ['super', 'Supermercado', 'carrinho', '#34c38f', /supermercado|continente|pingo|lidl|aldi|mercadona|minipreço|intermarch|auchan|compras da semana|mercearia|talho|frutaria/],
  ['restaurantes', 'Restaurantes e cafés', 'talheres', '#ff6b8b', /almoço|almoco|jantar|restaurante|café|cafe|pastelaria|lanche|pequeno-almoço|uber eats|glovo|bolt food|bar\b|copos|sushi|pizza/],
  ['transportes', 'Transportes', 'carro', '#22c3d6', /gasolina|gasóleo|gasoleo|combustível|combustivel|uber|bolt|táxi|taxi|metro|comboio|cp\b|autocarro|carris|portagem|via verde|estacionamento|passe|carro|oficina|pneus/],
  ['saude', 'Saúde', 'cruz', '#7bd88f', /farmácia|farmacia|médico|medico|consulta|dentista|exame|análises|analises|acupuntura|fisioterapia|óculos|oculos|seguro de saúde|ginásio|ginasio/],
  ['lazer', 'Lazer', 'bilhete', '#8b6cff', /cinema|concerto|festival|teatro|museu|bilhete|jogo|livro|livros|spotify|netflix|hbo|disney|playstation|xbox/],
  ['compras', 'Compras', 'saco', '#ff8fd1', /roupa|sapatos|zara|primark|fnac|worten|amazon|ikea|loja|compras\b|presente|prenda/],
  ['subscricoes', 'Subscrições', 'repetir', '#5aa9ff', /subscrição|subscricao|assinatura|mensalidade|icloud|google one|chatgpt|claude|adobe|canva/],
  ['viagens', 'Viagens', 'aviao', '#2fc4b2', /viagem|hotel|voo|avião|aviao|airbnb|booking|férias|ferias/],
  ['educacao', 'Educação', 'formatura', '#f2b632', /curso|formação|formacao|escola|propinas|explicações/],
  ['impostos', 'Impostos e taxas', 'recibo', '#9aa4b2', /iva|irs|imi|iuc|imposto|taxa|multa|segurança social|seguranca social|finanças|financas/],
  ['poupanca', 'Poupança', 'mealheiro', '#f2b632', /poupança|poupanca|mealheiro/],
  ['outros', 'Outros', 'etiqueta', '#b8b8c4', /./]
];
export const RECEITAS = [
  ['salario', 'Salário', 'pasta', '#34c38f', /salário|salario|ordenado/],
  ['extra', 'Trabalhos extra', 'brilho', '#3d8bff', /extra|freelance|recibo|fatura|biscate|instagram|parceria|publicidade/],
  ['reembolso', 'Reembolsos', 'voltar', '#22c3d6', /reembolso|devolução|devolucao|irs/],
  ['outros-r', 'Outras receitas', 'etiqueta', '#8b6cff', /./]
];
// Atalhos dentro de cada categoria (põem a descrição com um toque). [nome, cor do quadradinho]
export const ATALHOS = {
  super: [['Continente', '#e30613'], ['Pingo Doce', '#5aa02c'], ['Lidl', '#0050aa'], ['Mercadona', '#00a650'], ['Aldi', '#00387b'], ['Auchan', '#d6001c'], ['Intermarché', '#e2001a'], ['Minipreço', '#e30613']],
  subscricoes: [['Netflix', '#e50914'], ['Spotify', '#1db954'], ['Disney+', '#113ccf'], ['HBO Max', '#5822b4'], ['Prime Video', '#00a8e1'], ['YouTube Premium', '#ff0033'], ['Apple', '#555b66'], ['iCloud', '#3693f3'], ['Google One', '#4285f4'], ['Ginásio', '#ff2d92']],
  transportes: [['Gasolina', '#22c3d6'], ['Uber', '#222'], ['Bolt', '#34d186'], ['Metro', '#0a84ff'], ['Comboio', '#2fc4b2'], ['Portagens', '#7c5cff'], ['Estacionamento', '#3d8bff'], ['Passe', '#00b3a4']],
  restaurantes: [['Café', '#ff6b8b'], ['Almoço', '#ff375f'], ['Jantar', '#c2185b'], ['Pastelaria', '#ff8fd1'], ['Takeaway', '#8b6cff'], ['Copos', '#e040fb']],
  casa: [['Renda', '#3d8bff'], ['Luz', '#f2b632'], ['Água', '#22c3d6'], ['Gás', '#ff6b8b'], ['Internet', '#7c5cff'], ['Telemóvel', '#5aa9ff'], ['Condomínio', '#9aa4b2']],
  saude: [['Farmácia', '#34c38f'], ['Consulta', '#3d8bff'], ['Dentista', '#22c3d6'], ['Exames', '#8b6cff'], ['Ótica', '#ff8fd1']],
  lazer: [['Cinema', '#8b6cff'], ['Concerto', '#ff2d92'], ['Livros', '#3d8bff'], ['Jogos', '#34c38f'], ['Museu', '#f2b632']],
  compras: [['Roupa', '#ff8fd1'], ['Sapatos', '#ff375f'], ['Casa e decoração', '#3d8bff'], ['Tecnologia', '#5aa9ff'], ['Presente', '#e040fb']]
};
const catOf = (id) => [...DESPESAS, ...RECEITAS].find((c) => c[0] === id) || DESPESAS[DESPESAS.length - 1];
export function adivinhaCategoria(txt, kind = 'despesa') {
  const t = String(txt || '').toLowerCase();
  return ((kind === 'receita' ? RECEITAS : DESPESAS).find((c) => c[4].test(t)) || [])[0] || (kind === 'receita' ? 'outros-r' : 'outros');
}

function reduzFoto(file, max = 900) {
  return new Promise((resolve, reject) => { const img = new Image(); img.onload = () => { const k = Math.min(1, max / Math.max(img.width, img.height)); const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(img.src); resolve(c.toDataURL('image/jpeg', 0.82)); }; img.onerror = reject; img.src = URL.createObjectURL(file); });
}
async function loadAll() {
  const all = await db.all('dinheiro').catch(() => []);
  const movs = [], fixas = []; const pagos = {}; let orc = {}; let rendimento = 0;
  for (const [k, v] of all) {
    if (k.startsWith('mov:')) movs.push(v);
    else if (k.startsWith('fixa:')) fixas.push(v);
    else if (k.startsWith('pago:')) pagos[k.slice(5)] = v;
    else if (k === 'orcamento') orc = v || {};
    else if (k === 'rendimento') rendimento = Number(v?.valor) || 0;
  }
  movs.sort((a, b) => (b.date + (b.created || '')).localeCompare(a.date + (a.created || '')));
  return { movs, fixas: fixas.sort((a, b) => (a.day || 1) - (b.day || 1)), pagos, orc, rendimento };
}
// A sincronização apanha as escritas sozinha (db.set); a app redesenha a secção quando chegam dados de outro aparelho.
const ping = () => {};
export async function addMov(m) { const x = { id: uid(), created: new Date().toISOString(), date: todayKey(), kind: 'despesa', ...m }; x.amount = Math.round(Math.abs(Number(x.amount) || 0) * 100) / 100; await db.set('dinheiro', 'mov:' + x.id, x); ping(); return x; }

// Para a roda «Equilíbrio de vida» do Início: quanto do orçamento do mês ainda está dentro do limite.
export async function dinheiroScore() {
  const { movs, orc } = await loadAll();
  const ym = todayKey().slice(0, 7);
  const cats = Object.entries(orc).filter(([, v]) => Number(v) > 0);
  const gasto = (c) => movs.filter((m) => m.kind === 'despesa' && m.cat === c && m.date.startsWith(ym)).reduce((s, m) => s + m.amount, 0);
  if (cats.length) return Math.round(cats.reduce((s, [c, v]) => s + Math.max(0, Math.min(100, 100 - Math.max(0, gasto(c) - v) / v * 100)), 0) / cats.length);
  const rec = movs.filter((m) => m.kind === 'receita' && m.date.startsWith(ym)).reduce((s, m) => s + m.amount, 0);
  const des = movs.filter((m) => m.kind === 'despesa' && m.date.startsWith(ym)).reduce((s, m) => s + m.amount, 0);
  return rec ? Math.max(0, Math.min(100, Math.round((rec - des) / rec * 100 * 2))) : null; // poupar 50% ou mais = 100
}
export async function resumoMes(ym = todayKey().slice(0, 7)) {
  const { movs, orc } = await loadAll();
  const m = movs.filter((x) => x.date.startsWith(ym));
  const des = m.filter((x) => x.kind === 'despesa').reduce((s, x) => s + x.amount, 0);
  const rec = m.filter((x) => x.kind === 'receita').reduce((s, x) => s + x.amount, 0);
  const orcTot = Object.values(orc).reduce((s, v) => s + (Number(v) || 0), 0);
  return { des, rec, orcTot };
}

export function renderDinheiro(main) {
  let disposed = false;
  let D = { movs: [], fixas: [], pagos: {}, orc: {}, rendimento: 0 };
  const Q = { cat: null, kind: 'despesa', val: '', desc: '', dia: 'hoje', rep: false, anel: null };
  let goals = [];
  const st = { tab: sessionStorage.getItem('fp-din-tab') || 'mes', ym: todayKey().slice(0, 7), filtro: 'todos', hide: localStorage.getItem('fp-din-hide') === '1' };
  main.innerHTML = `<div class="din${st.hide ? ' din-hide' : ''}">
    <div class="page-head">
      <div><h1 class="title">Dinheiro</h1><div class="subtitle">O que entra, o que sai, as contas do mês e o que estás a juntar.</div></div>
      <div class="wk-head-actions">
        <div class="seg" role="tablist" aria-label="Vista">${[['mes', 'Mês'], ['orcamento', 'Orçamento'], ['contas', 'Contas fixas'], ['poupancas', 'Poupanças'], ['ano', 'Ano']].map(([v, l]) => `<button role="tab" data-tab="${v}">${l}</button>`).join('')}</div>
        <button class="btn ghost din-eye" id="din-eye" aria-pressed="${st.hide}" title="Esconder os valores">${icon(st.hide ? 'olhoFechado' : 'olho')}<span class="sr-only">Esconder os valores</span></button>
        <button class="btn" id="din-add">Novo movimento</button>
      </div>
    </div>
    <div id="din-body"></div>
  </div>
  <div class="toast" id="din-toast" role="status" aria-live="polite"></div>`;
  const $ = (s) => main.querySelector(s);
  const toast = (m) => { const t = $('#din-toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 2600); };
  const money = (v, dec) => `<span class="din-v">${eur(v, dec)}</span>`;

  async function load() {
    D = await loadAll();
    goals = (await db.all('settings').catch(() => [])).filter(([k]) => String(k).startsWith('objetivo:')).map(([, v]) => v).filter((g) => g && g.area === 'dinheiro');
    if (!disposed) paint();
  }
  const doMes = (ym) => D.movs.filter((m) => m.date.startsWith(ym));
  const soma = (xs, kind) => xs.filter((m) => m.kind === kind).reduce((s, m) => s + m.amount, 0);
  const porCat = (xs) => { const o = {}; xs.filter((m) => m.kind === 'despesa').forEach((m) => { o[m.cat] = (o[m.cat] || 0) + m.amount; }); return Object.entries(o).sort((a, b) => b[1] - a[1]); };
  const ymLabel = (ym) => { const [y, m] = ym.split('-').map(Number); return MESES[m - 1] + ' ' + y; };

  function donut(entries) {
    const tot = entries.reduce((s, [, v]) => s + v, 0);
    if (!tot) return '<p class="hint">Sem despesas neste mês.</p>';
    let a = 0; const R = 42, C = 2 * Math.PI * R;
    const arcs = entries.map(([c, v]) => { const len = v / tot * C; const s = `<circle r="${R}" cx="60" cy="60" fill="none" stroke="${catOf(c)[3]}" stroke-width="16" stroke-dasharray="${Math.max(0, len - 1.5).toFixed(2)} ${C.toFixed(2)}" stroke-dashoffset="${(-a).toFixed(2)}" transform="rotate(-90 60 60)"/>`; a += len; return s; }).join('');
    return `<div class="lx-donut din-donut"><svg viewBox="0 0 120 120" aria-hidden="true"><circle r="${R}" cx="60" cy="60" fill="none" stroke="var(--line)" stroke-width="16"/>${arcs}<text x="60" y="58" text-anchor="middle" class="lx-dn-v din-v">${esc(eur(tot, false))}</text><text x="60" y="74" text-anchor="middle" class="lx-dn-s">gastos</text></svg><ul>${entries.slice(0, 7).map(([c, v]) => `<li><i style="background:${catOf(c)[3]}"></i>${esc(catOf(c)[1])}<b class="din-v">${eur(v, false)}</b></li>`).join('')}</ul></div>`;
  }

  // Gráfico do mês: gasto acumulado dia a dia, com a linha do orçamento e o ritmo do mês anterior.
  function curva(ym) {
    const n = daysIn(ym); const W = 600, H = 170, P = 6;
    const acc = (y) => { const xs = D.movs.filter((m) => m.kind === 'despesa' && m.date.startsWith(y)); const out = []; let s = 0; for (let d = 1; d <= daysIn(y); d++) { s += xs.filter((m) => Number(m.date.slice(8)) === d).reduce((t, m) => t + m.amount, 0); out.push(s); } return out; };
    const cur = acc(ym); const prev = acc(shiftYm(ym, -1));
    const orcTot = Object.values(D.orc).reduce((s, v) => s + (Number(v) || 0), 0);
    const isNow = ym === todayKey().slice(0, 7); const upto = isNow ? new Date().getDate() : n;
    const max = Math.max(1, orcTot, ...cur, ...prev) * 1.08;
    const X = (i) => P + i / (n - 1) * (W - 2 * P); const Y = (v) => H - P - v / max * (H - 2 * P);
    const line = (arr, k) => arr.slice(0, k).map((v, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)},${Y(v).toFixed(1)}`).join('');
    const area = line(cur, upto) + `L${X(upto - 1).toFixed(1)},${H - P}L${X(0)},${H - P}Z`;
    return `<svg viewBox="0 0 ${W} ${H}" class="din-curve" preserveAspectRatio="none" role="img" aria-label="Gasto acumulado do mês">
      <defs><linearGradient id="din-g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--accent)" stop-opacity=".35"/><stop offset="1" stop-color="var(--accent)" stop-opacity="0"/></linearGradient></defs>
      ${orcTot ? `<line x1="${P}" x2="${W - P}" y1="${Y(orcTot)}" y2="${Y(orcTot)}" class="din-orc-l"/>` : ''}
      <path d="${line(prev, prev.length)}" class="din-prev"/>
      <path d="${area}" fill="url(#din-g)"/><path d="${line(cur, upto)}" class="din-cur"/>
      ${upto ? `<circle cx="${X(upto - 1)}" cy="${Y(cur[upto - 1])}" r="4.5" class="din-dot"/>` : ''}
    </svg><div class="din-curve-lg"><span><i class="c"></i>este mês</span><span><i class="p"></i>mês anterior</span>${orcTot ? `<span><i class="o"></i>orçamento <b class="din-v">${eur(orcTot, false)}</b></span>` : ''}</div>`;
  }

  const movRow = (m) => { const c = catOf(m.cat); const [, mm, dd] = m.date.split('-'); return `<li><button class="din-mov" data-mov="${m.id}"><span class="din-ic" style="--c:${c[3]}">${icon(c[2])}</span><span class="din-mt"><b>${esc(m.desc || c[1])}</b><small>${Number(dd)} ${MES3[Number(mm) - 1]} · ${esc(c[1])}${m.fixa ? ' · conta fixa' : ''}</small></span><span class="din-amt ${m.kind}">${m.kind === 'receita' ? '+' : '−'}${money(m.amount)}</span></button></li>`; };

  function paintMes() {
    const xs = doMes(st.ym); const rec = soma(xs, 'receita'), des = soma(xs, 'despesa'); const saldo = rec - des;
    const prevDes = soma(doMes(shiftYm(st.ym, -1)), 'despesa');
    const orcTot = Object.values(D.orc).reduce((s, v) => s + (Number(v) || 0), 0);
    const isNow = st.ym === todayKey().slice(0, 7);
    const dia = isNow ? new Date().getDate() : daysIn(st.ym);
    const porDia = des / Math.max(1, dia);
    const fixasPorPagar = D.fixas.filter((f) => f.active !== false && !D.pagos[st.ym + ':' + f.id]);
    const list = xs.filter((m) => st.filtro === 'todos' || m.kind === st.filtro);
    $('#din-body').innerHTML = `
      <div class="din-month"><button class="btn ghost small" data-ym="-1" aria-label="Mês anterior">‹</button><h2>${ymLabel(st.ym)}</h2><button class="btn ghost small" data-ym="1" aria-label="Mês seguinte">›</button>${isNow ? '' : '<button class="btn ghost small" data-ym="0">Este mês</button>'}<span class="spacer"></span><button class="btn small" id="din-extrato">Importar extrato</button><button class="btn ghost small" id="din-xlsx">Exportar Excel</button></div>
      ${isNow ? '<section class="card din-q" id="din-q"></section>' : ''}
      <div class="din-kpis">
        <div class="card din-kpi"><span>Entrou</span><b class="pos">${money(rec)}</b></div>
        <div class="card din-kpi"><span>Saiu</span><b>${money(des)}</b><em>${prevDes ? (des <= prevDes ? '▼ ' : '▲ ') + `<span class="din-v">${eur(Math.abs(des - prevDes), false)}</span> que no mês anterior` : ''}</em></div>
        <div class="card din-kpi din-saldo ${saldo < 0 ? 'neg' : ''}"><span>Sobra</span><b>${money(saldo)}</b><em>${rec ? Math.round(saldo / rec * 100) + '% do que entrou' : ''}</em></div>
        <div class="card din-kpi"><span>${orcTot ? 'Orçamento' : 'Por dia'}</span>${orcTot ? `<b>${Math.round(des / orcTot * 100)}%</b><div class="din-pbar${des > orcTot ? ' over' : ''}"><i style="--p:${Math.min(100, des / orcTot * 100)}%"></i></div><em>${des <= orcTot ? `faltam <span class="din-v">${eur(orcTot - des, false)}</span>` : `passaste <span class="din-v">${eur(des - orcTot, false)}</span>`}</em>` : `<b>${money(porDia)}</b><em>em média, este mês</em>`}</div>
      </div>
      <div class="din-grid">
        <section class="card din-c-curve"><h2 class="card-title">Gasto ao longo do mês</h2>${curva(st.ym)}</section>
        <section class="card"><h2 class="card-title">Para onde foi</h2>${donut(porCat(xs))}</section>
      </div>
      ${fixasPorPagar.length ? `<section class="card din-due"><h2 class="card-title">Contas fixas por pagar este mês <span class="lv-count">${fixasPorPagar.length}</span></h2><div class="din-due-row">${fixasPorPagar.map((f) => `<button class="din-chipbill" data-pay="${f.id}" title="Marcar como paga"><span class="din-ic sm" style="--c:${catOf(f.cat)[3]}">${icon(catOf(f.cat)[2])}</span><b>${esc(f.name)}</b><em>dia ${f.day || 1} · <span class="din-v">${eur(f.amount)}</span></em><i>Paga</i></button>`).join('')}</div></section>` : ''}
      <section class="card din-list-c">
        <div class="lx-sec-h"><h2 class="card-title">Movimentos <span class="lv-count">${xs.length}</span></h2><div class="seg small" role="tablist">${[['todos', 'Todos'], ['despesa', 'Despesas'], ['receita', 'Receitas']].map(([v, l]) => `<button role="tab" data-filtro="${v}" aria-selected="${st.filtro === v}">${l}</button>`).join('')}</div></div>
        <form class="din-quick" id="din-quick" autocomplete="off"><select name="kind" aria-label="Tipo"><option value="despesa">− Despesa</option><option value="receita">+ Receita</option></select><input name="desc" placeholder="Ex.: almoço com o Rui" aria-label="Descrição" maxlength="120"><input name="amount" inputmode="decimal" placeholder="0,00 €" aria-label="Valor" required><button class="btn small">Juntar</button></form>
        ${list.length ? `<ul class="din-movs">${list.map(movRow).join('')}</ul>` : '<p class="hint">Ainda sem movimentos neste mês. Escreve em cima, por exemplo «supermercado 45,30», ou diz à Angel: «gastei 12 euros no almoço».</p>'}
      </section>`;
  }

  function paintOrcamento() {
    const xs = doMes(st.ym); const cats = porCat(xs); const gasto = Object.fromEntries(cats);
    const orcTot = Object.values(D.orc).reduce((s, v) => s + (Number(v) || 0), 0);
    const des = soma(xs, 'despesa');
    const media3 = (c) => [1, 2, 3].reduce((s, i) => s + doMes(shiftYm(st.ym, -i)).filter((m) => m.kind === 'despesa' && m.cat === c).reduce((t, m) => t + m.amount, 0), 0) / 3;
    $('#din-body').innerHTML = `
      <div class="din-month"><button class="btn ghost small" data-ym="-1" aria-label="Mês anterior">‹</button><h2>${ymLabel(st.ym)}</h2><button class="btn ghost small" data-ym="1" aria-label="Mês seguinte">›</button></div>
      <section class="card din-orc-top"><div><span class="lv-rp-k">Orçamento mensal</span><b>${money(orcTot, false)}</b><p class="hint">Gastaste <span class="din-v">${eur(des, false)}</span>${orcTot ? ` (${Math.round(des / orcTot * 100)}%)` : ''}. Escreve quanto queres gastar em cada categoria por mês: serve para todos os meses.</p></div><div class="din-pbar big${des > orcTot && orcTot ? ' over' : ''}"><i style="--p:${orcTot ? Math.min(100, des / orcTot * 100) : 0}%"></i></div></section>
      <div class="din-orc">${DESPESAS.map(([id, nome, ic, cor]) => { const lim = Number(D.orc[id]) || 0; const g = gasto[id] || 0; const pct = lim ? g / lim * 100 : 0; const md = media3(id); return `<div class="card din-orc-row ${lim && g > lim ? 'over' : ''}" style="--c:${cor}"><span class="din-ic" style="--c:${cor}">${icon(ic)}</span><div class="din-orc-m"><div class="din-orc-h"><b>${esc(nome)}</b><span><span class="din-v">${eur(g, false)}</span>${lim ? ` de <span class="din-v">${eur(lim, false)}</span>` : ''}</span></div><div class="din-pbar"><i style="--p:${Math.min(100, pct)}%"></i></div><small>${lim ? (g > lim ? `Passaste <span class="din-v">${eur(g - lim, false)}</span>` : `Ainda tens <span class="din-v">${eur(lim - g, false)}</span>`) : 'Sem limite'}${md ? ` · média dos últimos 3 meses: <span class="din-v">${eur(md, false)}</span>` : ''}</small></div><label class="din-orc-in"><span class="sr-only">Limite para ${esc(nome)}</span><input inputmode="decimal" data-orc="${id}" value="${lim || ''}" placeholder="limite €"></label></div>`; }).join('')}</div>`;
  }

  function paintContas() {
    const ym = todayKey().slice(0, 7);
    const ativas = D.fixas.filter((f) => f.active !== false);
    const mensal = ativas.reduce((s, f) => s + (f.every === 'anual' ? f.amount / 12 : f.amount), 0);
    $('#din-body').innerHTML = `
      <div class="din-kpis three">
        <div class="card din-kpi"><span>Contas fixas por mês</span><b>${money(mensal)}</b><em>${ativas.length} ${ativas.length === 1 ? 'conta' : 'contas'} (as anuais contam 1/12)</em></div>
        <div class="card din-kpi"><span>Por ano</span><b>${money(mensal * 12, false)}</b><em>só em contas fixas</em></div>
        <div class="card din-kpi"><span>Pagas em ${MESES[Number(ym.slice(5)) - 1]}</span><b>${ativas.filter((f) => D.pagos[ym + ':' + f.id]).length} de ${ativas.filter((f) => f.every !== 'anual' || Number(f.month) === Number(ym.slice(5))).length}</b><em>toca em «Paga» quando pagares</em></div>
      </div>
      <section class="card"><div class="lx-sec-h"><h2 class="card-title">Renda, luz, internet, subscrições…</h2><button class="btn small" data-fixa-new="1">Nova conta fixa</button></div>
        ${D.fixas.length ? `<ul class="din-fixas">${D.fixas.map((f) => { const doMesAtual = f.every !== 'anual' || Number(f.month) === Number(ym.slice(5)); const paga = D.pagos[ym + ':' + f.id]; return `<li class="${f.active === false ? 'off' : ''}"><span class="din-ic" style="--c:${catOf(f.cat)[3]}">${icon(catOf(f.cat)[2])}</span><button class="din-mt" data-fixa="${f.id}"><b>${esc(f.name)}</b><small>${f.every === 'anual' ? 'Anual, em ' + MESES[(Number(f.month) || 1) - 1] : 'Todos os meses'}, dia ${f.day || 1}${f.active === false ? ' · cancelada' : ''}</small></button><span class="din-amt"><span class="din-v">${eur(f.amount)}</span></span>${f.active === false || !doMesAtual ? '' : paga ? '<span class="din-paid">✓ Paga</span>' : `<button class="btn small" data-pay="${f.id}">Paga</button>`}</li>`; }).join('')}</ul>` : '<p class="hint">Junta aqui o que pagas todos os meses ou todos os anos (renda, luz, água, internet, telemóvel, Netflix, seguro…). Ficas a saber quanto te custam por ano, e cada mês marcas o que já pagaste.</p>'}
      </section>`;
  }

  function paintPoupancas() {
    $('#din-body').innerHTML = `
      <div class="lx-clubs-head"><p class="hint">As poupanças são os objetivos da área Dinheiro do Início: aparecem lá e enchem a roda «Equilíbrio de vida».</p><button class="btn" data-goal-new="1">Nova poupança</button></div>
      ${goals.length ? `<div class="din-goals">${goals.map((g) => { const pct = g.target ? Math.min(100, Math.round((g.current || 0) / g.target * 100)) : 0; const R = 46, C = 2 * Math.PI * R; return `<article class="card din-goal${g.foto ? ' com-foto' : ''}">${g.foto ? `<div class="din-goal-foto" style="background-image:url('${esc(g.foto)}')"><b class="din-v">${eur(g.current || 0, false)}</b><small>já juntaste · ${pct}%</small><i style="--p:${pct}%"></i></div>` : ''}<svg viewBox="0 0 110 110" aria-hidden="true"><circle cx="55" cy="55" r="${R}" class="ring-bg"/><circle cx="55" cy="55" r="${R}" class="din-goal-fg" stroke-dasharray="${(pct / 100 * C).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 55 55)"/><text x="55" y="61" text-anchor="middle">${pct}%</text></svg><div><b>${esc(g.title)}</b><p><span class="din-v">${eur(g.current || 0, false)}</span> de <span class="din-v">${eur(g.target || 0, false)}</span></p>${g.target && pct < 100 ? `<small>Faltam <span class="din-v">${eur(g.target - (g.current || 0), false)}</span>${g.by ? ` · até ${esc(g.by.split('-').reverse().join('/'))}: <span class="din-v">${eur(Math.max(0, g.target - (g.current || 0)) / Math.max(1, (new Date(g.by) - new Date()) / (30.4 * 864e5)), false)}</span> por mês` : ''}</small>` : pct >= 100 ? '<small>Conseguiste!</small>' : ''}<div class="din-goal-act"><button class="btn small" data-dep="${g.id}">Pôr dinheiro</button><button class="btn ghost small" data-goal-edit="${g.id}">Editar</button></div></div></article>`; }).join('')}</div>` : '<section class="card lv-empty"><h2>Para que estás a juntar?</h2><p>Uma viagem, um fundo de emergência, um carro… Cria a poupança e vai pondo dinheiro. Vês quanto falta e quanto precisas por mês.</p><button class="btn" data-goal-new="1">Criar a primeira poupança</button></section>'}`;
  }

  function paintAno() {
    const y = st.ym.slice(0, 4);
    const rec = [], des = [];
    for (let m = 1; m <= 12; m++) { const xs = doMes(y + '-' + pad(m)); rec.push(soma(xs, 'receita')); des.push(soma(xs, 'despesa')); }
    const R = rec.reduce((a, b) => a + b, 0), De = des.reduce((a, b) => a + b, 0);
    const max = Math.max(1, ...rec, ...des);
    const cats = porCat(D.movs.filter((m) => m.date.startsWith(y)));
    const mesesCom = des.filter((v) => v).length || 1;
    $('#din-body').innerHTML = `
      <div class="din-month"><button class="btn ghost small" data-yy="-1" aria-label="Ano anterior">‹</button><h2>${y}</h2><button class="btn ghost small" data-yy="1" aria-label="Ano seguinte">›</button></div>
      <div class="din-kpis">
        <div class="card din-kpi"><span>Entrou</span><b class="pos">${money(R, false)}</b></div>
        <div class="card din-kpi"><span>Saiu</span><b>${money(De, false)}</b><em>média <span class="din-v">${eur(De / mesesCom, false)}</span> por mês</em></div>
        <div class="card din-kpi din-saldo ${R - De < 0 ? 'neg' : ''}"><span>Sobrou</span><b>${money(R - De, false)}</b></div>
        <div class="card din-kpi"><span>Taxa de poupança</span><b>${R ? Math.round((R - De) / R * 100) : 0}%</b><em>do que entrou</em></div>
      </div>
      <div class="din-grid">
        <section class="card din-c-curve"><h2 class="card-title">Entrou e saiu, mês a mês</h2><div class="din-yb">${MES3.map((l, i) => `<div title="${l}: entrou ${eur(rec[i], false)}, saiu ${eur(des[i], false)}"><span><i class="r" style="--v:${(rec[i] / max * 100).toFixed(1)}%"></i><i class="d" style="--v:${(des[i] / max * 100).toFixed(1)}%"></i></span><em>${l}</em></div>`).join('')}</div><div class="din-curve-lg"><span><i class="r"></i>entrou</span><span><i class="d"></i>saiu</span></div></section>
        <section class="card"><h2 class="card-title">Onde gastaste mais</h2>${donut(cats)}</section>
      </div>`;
  }

  function paint() {
    main.querySelectorAll('[data-tab]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === st.tab)));
    ({ mes: paintMes, orcamento: paintOrcamento, contas: paintContas, poupancas: paintPoupancas, ano: paintAno }[st.tab] || paintMes)();
    if (st.tab === 'mes' || !st.tab) paintQ();
  }

  // ---------- janelas ----------
  // ---------- registo rápido por ícones + anel do que ainda podes gastar ----------
  function anelInfo() {
    const ym = todayKey().slice(0, 7); const xs = doMes(ym); const rec = soma(xs, 'receita'), des = soma(xs, 'despesa');
    const base = Math.max(rec, D.rendimento); return { base, des, livre: base - des };
  }
  function paintQ() {
    const host = $('#din-q'); if (!host) return;
    const A = anelInfo(); const R = 64, C = 2 * Math.PI * R;
    const frac = A.base ? Math.max(0, Math.min(1, A.livre / A.base)) : 0;
    const cor = !A.base ? 'var(--line)' : frac > 0.4 ? '#22b573' : frac > 0.15 ? '#ffb020' : '#ff375f';
    const ini = Q.anel ?? frac;
    const cats = Q.kind === 'receita' ? RECEITAS : DESPESAS.filter((c) => c[0] !== 'poupanca');
    const c = Q.cat ? catOf(Q.cat) : null; const at = c ? ATALHOS[c[0]] || [] : [];
    const valTxt = Q.val ? Q.val.replace('.', ',') : '0';
    const teclas = ['1', '2', '3', '4', '5', '6', '7', '8', '9', ',', '0', '⌫'];
    host.innerHTML = `
      <div class="din-q-anel">${A.base ? `<svg viewBox="0 0 150 150" aria-hidden="true"><circle cx="75" cy="75" r="${R}" class="bg"/><circle cx="75" cy="75" r="${R}" class="fg" style="stroke:${cor}" stroke-dasharray="${(ini * C).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 75 75)"/></svg>
        <div class="din-q-meio"><small>${A.livre >= 0 ? 'Ainda podes gastar' : 'Passaste'}</small><b class="din-v">${eur(Math.abs(A.livre), false)}</b><small>de <span class="din-v">${eur(A.base, false)}</span> este mês</small>${A.livre > 0 ? (() => { const d = new Date(); const resta = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate() - d.getDate() + 1; return `<em class="din-q-dia">≈ <span class="din-v">${eur(A.livre / resta, false)}</span> por dia</em>`; })() : ''}</div>`
        : `<form class="din-q-rend" id="din-q-rend"><b>Quanto ganhas por mês?</b><small>Para saberes, a cada despesa, quanto ainda podes gastar.</small><span class="din-big sm"><input name="r" inputmode="decimal" placeholder="0" aria-label="Rendimento mensal"><span>€</span></span><button class="btn small">Começar</button></form>`}</div>
      <div class="din-q-main">
        <div class="din-q-top"><span class="eyebrow">Registo rápido</span><div class="seg seg-mini" role="radiogroup"><button type="button" role="radio" data-qkind="despesa" aria-checked="${Q.kind === 'despesa'}">Despesa</button><button type="button" role="radio" data-qkind="receita" aria-checked="${Q.kind === 'receita'}">Receita</button></div>${A.base && D.rendimento ? `<button class="linkish din-q-ed" data-qrend="1">Rendimento: <span class="din-v">${eur(D.rendimento, false)}</span></button>` : ''}</div>
        <div class="din-q-ics" role="radiogroup" aria-label="Categoria">${cats.map(([id, n, ic, cor2]) => `<button type="button" role="radio" aria-checked="${Q.cat === id}" class="din-q-ic${Q.cat === id ? ' on' : ''}" data-qcat="${id}" style="--c:${cor2}"><span>${icon(ic)}</span><small>${esc(n.split(' ')[0])}</small></button>`).join('')}</div>
        ${c ? `<div class="din-q-pad" style="--c:${c[3]}">
          <div class="din-q-val"><span class="din-ic" style="--c:${c[3]}">${icon(c[2])}</span><div><small>${esc(c[1])}${Q.desc ? ' · ' + esc(Q.desc) : ''}</small><b class="din-v">${valTxt} €</b></div><button type="button" class="icon-btn" data-qfechar="1" aria-label="Fechar">${icon('fechar')}</button></div>
          ${at.length ? `<div class="din-q-at">${at.map(([n, cc]) => `<button type="button" class="${Q.desc === n ? 'on' : ''}" data-qat="${esc(n)}"><i style="background:${cc}">${esc(n[0])}</i>${esc(n)}</button>`).join('')}</div>` : ''}
          <div class="din-q-keys">${teclas.map((k) => `<button type="button" data-qk="${k}" ${k === '⌫' ? 'aria-label="Apagar"' : ''}>${k}</button>`).join('')}</div>
          <div class="din-q-op"><div class="seg seg-mini">${[["hoje", "Hoje"], ["ontem", "Ontem"]].map(([k, l]) => `<button type="button" role="radio" data-qdia="${k}" aria-checked="${Q.dia === k}">${l}</button>`).join('')}</div>${Q.kind === 'despesa' ? `<label class="ig-inline"><input type="checkbox" data-qrep ${Q.rep ? 'checked' : ''}> Todos os meses</label>` : ''}<span class="spacer"></span><button type="button" class="btn" data-qsave="1" ${Number(Q.val) > 0 ? '' : 'disabled'}>Guardar</button></div>
        </div>` : `<p class="hint din-q-dica">Toca no ícone da despesa e escreve o valor. ${Q.kind === 'despesa' ? 'Em Supermercado, Subscrições ou Transportes há atalhos (Continente, Netflix, Uber…).' : ''}</p>`}
      </div>`;
    Q.anel = null;
    if (A.base && ini !== frac) requestAnimationFrame(() => requestAnimationFrame(() => { const fg = host.querySelector('.din-q-anel .fg'); if (fg) fg.setAttribute('stroke-dasharray', `${(frac * C).toFixed(1)} ${C.toFixed(1)}`); }));
  }
  function teclaQ(k) {
    if (!Q.cat) return;
    if (k === '⌫' || k === 'Backspace') Q.val = Q.val.slice(0, -1);
    else if (k === ',' || k === '.') { if (!Q.val.includes('.')) Q.val = (Q.val || '0') + '.'; }
    else if (/^\d$/.test(k)) { const [, dec] = Q.val.split('.'); if (dec !== undefined && dec.length >= 2) return; if (Q.val.replace('.', '').length >= 7) return; Q.val = Q.val === '0' ? k : Q.val + k; }
    paintQ();
  }
  async function guardaQ() {
    const v = Math.round(Number(Q.val) * 100) / 100; if (!(v > 0) || !Q.cat) return;
    const A = anelInfo(); Q.anel = A.base ? Math.max(0, Math.min(1, A.livre / A.base)) : null;
    const d = new Date(); if (Q.dia === 'ontem') d.setDate(d.getDate() - 1);
    const c = catOf(Q.cat); const desc = Q.desc || '';
    if (Q.rep && Q.kind === 'despesa') { const fx = { id: uid(), name: desc || c[1], amount: v, cat: Q.cat, every: 'mensal', day: d.getDate(), month: d.getMonth() + 1, active: true }; await db.set('dinheiro', 'fixa:' + fx.id, fx); const m = await addMov({ kind: 'despesa', amount: v, desc: fx.name, cat: Q.cat, date: keyOf(d), fixa: fx.id }); await db.set('dinheiro', 'pago:' + keyOf(d).slice(0, 7) + ':' + fx.id, m.id); }
    else await addMov({ kind: Q.kind, amount: v, desc, cat: Q.cat, date: keyOf(d) });
    try { (await import('./toque.js')).vibra('feito'); } catch { /* sem vibração */ }
    toast(`${Q.kind === 'receita' ? 'Receita' : 'Despesa'} registada: ${eur(v)}${Q.rep ? ' · fica nas contas fixas' : ''}`);
    Object.assign(Q, { cat: null, val: '', desc: '', dia: 'hoje', rep: false });
    await load();
  }

  function shell(title, body) {
    const d = document.createElement('dialog'); d.className = 'ig-dialog card lx-dialog din-dlg'; d.setAttribute('aria-label', title);
    d.innerHTML = `<form method="dialog" class="lx-cf" autocomplete="off"><h2>${esc(title)}</h2>${body}</form>`;
    document.body.appendChild(d); d.addEventListener('close', () => setTimeout(() => d.remove(), 300)); d.showModal(); return d;
  }
  const catSelect = (kind, v) => `<label>Categoria<select name="cat">${(kind === 'receita' ? RECEITAS : DESPESAS).map(([id, n, ic]) => `<option value="${id}"${id === v ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select></label>`;
  const parseVal = (s) => Number(String(s).replace(/\s|€/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.'));

  function openMov(m) {
    const x = m || { kind: 'despesa', date: todayKey(), cat: 'outros', amount: '', desc: '' };
    const d = shell(m ? 'Editar movimento' : 'Novo movimento', `
      <div class="seg small din-kind" role="radiogroup"><button type="button" data-k="despesa" aria-pressed="${x.kind === 'despesa'}">− Despesa</button><button type="button" data-k="receita" aria-pressed="${x.kind === 'receita'}">+ Receita</button></div>
      <div class="din-big"><input name="amount" inputmode="decimal" required placeholder="0,00" value="${x.amount ? String(x.amount).replace('.', ',') : ''}" aria-label="Valor em euros"><span>€</span></div>
      <label>Descrição<input name="desc" maxlength="120" value="${esc(x.desc)}" placeholder="Ex.: supermercado, gasolina, salário"></label>
      <div class="row2"><div data-cat>${catSelect(x.kind, x.cat)}</div><label>Dia<input type="date" name="date" required value="${x.date}"></label></div>
      <div class="ig-dlg-actions">${m ? '<button type="button" class="btn danger" data-a="del">Apagar</button>' : ''}<span class="spacer"></span><button type="button" class="btn ghost" data-a="cancel">Cancelar</button><button type="submit" class="btn">Guardar</button></div>`);
    const f = d.querySelector('form'); let kind = x.kind; let catTouched = !!m;
    f.desc.addEventListener('input', () => { if (!catTouched) f.cat.value = adivinhaCategoria(f.desc.value, kind); });
    d.addEventListener('change', (e) => { if (e.target.name === 'cat') catTouched = true; });
    d.addEventListener('click', async (e) => {
      const k = e.target.closest('[data-k]'); if (k) { kind = k.dataset.k; d.querySelectorAll('[data-k]').forEach((b) => b.setAttribute('aria-pressed', String(b === k))); d.querySelector('[data-cat]').innerHTML = catSelect(kind, adivinhaCategoria(f.desc.value, kind)); return; }
      const a = e.target.closest('[data-a]')?.dataset.a;
      if (a === 'cancel') d.close();
      if (a === 'del' && confirm('Apagar este movimento?')) { await comAnular('Movimento apagado', async () => { await db.del('dinheiro', 'mov:' + m.id); if (m.fixa) await db.del('dinheiro', 'pago:' + m.date.slice(0, 7) + ':' + m.fixa); }, { depois: ping }); ping(); d.close(); load(); }
    });
    f.addEventListener('submit', async (e) => {
      e.preventDefault(); const v = parseVal(f.amount.value); if (!(v > 0)) { f.amount.setCustomValidity('Escreve um valor, ex.: 12,50'); f.amount.reportValidity(); f.amount.setCustomValidity(''); return; }
      const nx = { ...(m || {}), kind, amount: v, desc: f.desc.value.trim(), cat: f.cat.value, date: f.date.value };
      if (m && m.banco && m.cat !== nx.cat) { nx.catCerta = true; nx.catCertaEm = new Date().toISOString(); } // a próxima importação aprende com esta correção
      if (m) { nx.amount = Math.round(v * 100) / 100; await db.set('dinheiro', 'mov:' + m.id, nx); ping(); } else await addMov(nx);
      d.close(); st.ym = nx.date.slice(0, 7); toast('Guardado.'); load();
    });
    if (!m) f.amount.focus();
  }

  function openFixa(fx) {
    const x = fx || { name: '', amount: '', cat: 'casa', day: 1, every: 'mensal', month: new Date().getMonth() + 1, active: true };
    const d = shell(fx ? 'Editar conta fixa' : 'Nova conta fixa', `
      <label>Nome<input name="name" required maxlength="80" value="${esc(x.name)}" placeholder="Ex.: Renda, Luz, Netflix"></label>
      <div class="row2"><label>Valor (€)<input name="amount" inputmode="decimal" required value="${x.amount ? String(x.amount).replace('.', ',') : ''}"></label>${catSelect('despesa', x.cat)}</div>
      <div class="row2"><label>Repete<select name="every"><option value="mensal"${x.every !== 'anual' ? ' selected' : ''}>Todos os meses</option><option value="anual"${x.every === 'anual' ? ' selected' : ''}>Uma vez por ano</option></select></label><label>Dia do mês<input name="day" type="number" min="1" max="31" value="${x.day || 1}"></label></div>
      <label data-mon ${x.every === 'anual' ? '' : 'hidden'}>Mês<select name="month">${MESES.map((n, i) => `<option value="${i + 1}"${Number(x.month) === i + 1 ? ' selected' : ''}>${n}</option>`).join('')}</select></label>
      ${fx ? `<label class="ig-inline"><input type="checkbox" name="active" ${x.active !== false ? 'checked' : ''}> Ativa (desliga se cancelaste)</label>` : ''}
      <div class="ig-dlg-actions">${fx ? '<button type="button" class="btn danger" data-a="del">Apagar</button>' : ''}<span class="spacer"></span><button type="button" class="btn ghost" data-a="cancel">Cancelar</button><button type="submit" class="btn">Guardar</button></div>`);
    const f = d.querySelector('form');
    f.name.addEventListener('input', () => { if (!fx) f.cat.value = adivinhaCategoria(f.name.value); });
    f.every.addEventListener('change', () => { d.querySelector('[data-mon]').hidden = f.every.value !== 'anual'; });
    d.addEventListener('click', async (e) => { const a = e.target.closest('[data-a]')?.dataset.a; if (a === 'cancel') d.close(); if (a === 'del' && confirm('Apagar esta conta fixa? Os pagamentos já registados ficam.')) { await comAnular('Conta fixa apagada', () => db.del('dinheiro', 'fixa:' + fx.id), { depois: ping }); ping(); d.close(); load(); } });
    f.addEventListener('submit', async (e) => {
      e.preventDefault(); const v = parseVal(f.amount.value); if (!(v > 0)) return;
      const nx = { ...x, id: x.id || uid(), name: f.name.value.trim(), amount: Math.round(v * 100) / 100, cat: f.cat.value, every: f.every.value, day: Math.max(1, Math.min(31, Number(f.day.value) || 1)), month: Number(f.month.value), active: fx ? f.active.checked : true };
      await db.set('dinheiro', 'fixa:' + nx.id, nx); ping(); d.close(); load();
    });
  }

  function openGoal(g, deposit) {
    if (deposit) {
      const d = shell('Pôr dinheiro em «' + g.title + '»', `<div class="din-big"><input name="v" inputmode="decimal" required placeholder="0,00" aria-label="Valor"><span>€</span></div><label class="ig-inline"><input type="checkbox" name="mov" checked> Registar também como despesa «Poupança» no mês</label><div class="ig-dlg-actions"><button type="button" class="btn ghost" data-a="tirar">Tirar este valor</button><span class="spacer"></span><button type="button" class="btn ghost" data-a="cancel">Cancelar</button><button type="submit" class="btn">Pôr</button></div>`);
      const f = d.querySelector('form'); f.v.focus();
      const go = async (sign) => { const v = parseVal(f.v.value); if (!(v > 0)) return; g.current = Math.max(0, Math.round(((g.current || 0) + sign * v) * 100) / 100); await db.set('settings', 'objetivo:' + g.id, g); if (f.mov.checked && sign > 0) await addMov({ kind: 'despesa', amount: v, cat: 'poupanca', desc: 'Poupança: ' + g.title, poupanca: g.id }); d.close(); toast(g.target && g.current >= g.target ? 'Poupança cumprida!' : 'Feito.'); load(); };
      d.addEventListener('click', (e) => { const a = e.target.closest('[data-a]')?.dataset.a; if (a === 'cancel') d.close(); if (a === 'tirar') go(-1); });
      f.addEventListener('submit', (e) => { e.preventDefault(); go(1); });
      return;
    }
    const x = g || { title: '', current: 0, target: '', by: '' };
    const d = shell(g ? 'Editar poupança' : 'Nova poupança', `
      <label>Para quê?<input name="title" required maxlength="80" value="${esc(x.title)}" placeholder="Ex.: Viagem ao Japão, fundo de emergência"></label>
      <div class="row2"><label>Quero juntar (€)<input name="target" inputmode="decimal" required value="${x.target ? String(x.target).replace('.', ',') : ''}"></label><label>Já tenho (€)<input name="current" inputmode="decimal" value="${x.current ? String(x.current).replace('.', ',') : ''}"></label></div>
      <label>Até quando (opcional)<input name="by" type="date" value="${esc(x.by || '')}"></label>
      <label class="din-goal-pick">${x.foto ? `<img src="${esc(x.foto)}" alt="">` : '<span>Juntar uma foto que te motive (opcional)</span>'}<input type="file" name="foto" accept="image/*" hidden></label>
      <div class="ig-dlg-actions">${g ? '<button type="button" class="btn danger" data-a="del">Apagar</button>' : ''}<span class="spacer"></span><button type="button" class="btn ghost" data-a="cancel">Cancelar</button><button type="submit" class="btn">Guardar</button></div>`);
    const f = d.querySelector('form'); let foto = x.foto || '';
    const fi = f.foto; fi.addEventListener('change', async () => { const file = fi.files[0]; if (!file) return; foto = await reduzFoto(file); d.querySelector('.din-goal-pick').innerHTML = `<img src="${esc(foto)}" alt="">`; d.querySelector('.din-goal-pick').appendChild(fi); });
    d.addEventListener('click', async (e) => { const a = e.target.closest('[data-a]')?.dataset.a; if (a === 'cancel') d.close(); if (a === 'del' && confirm('Apagar esta poupança?')) { await comAnular('Poupança apagada', () => db.del('settings', 'objetivo:' + g.id)); d.close(); load(); } });
    f.addEventListener('submit', async (e) => {
      e.preventDefault(); const t = parseVal(f.target.value); if (!(t > 0)) return;
      const nx = { ...x, id: x.id || uid(), created: x.created || new Date().toISOString(), title: f.title.value.trim(), area: 'dinheiro', unit: '€', foto, target: t, current: parseVal(f.current.value) || 0, by: f.by.value || '' };
      await db.set('settings', 'objetivo:' + nx.id, nx); d.close(); load();
    });
  }

  async function pagar(id) {
    const f = D.fixas.find((x) => x.id === id); if (!f) return;
    const ym = st.tab === 'mes' ? st.ym : todayKey().slice(0, 7);
    const date = ym === todayKey().slice(0, 7) ? todayKey() : ym + '-' + pad(Math.min(f.day || 1, daysIn(ym)));
    const m = await addMov({ kind: 'despesa', amount: f.amount, cat: f.cat, desc: f.name, date, fixa: f.id });
    await db.set('dinheiro', 'pago:' + ym + ':' + f.id, m.id); toast(`«${f.name}» marcada como paga.`); load();
  }

  function exportXlsx() {
    const xs = doMes(st.ym).slice().sort((a, b) => a.date.localeCompare(b.date));
    const rows = [['Data', 'Tipo', 'Descrição', 'Categoria', 'Valor (€)'], ...xs.map((m) => [m.date.split('-').reverse().join('/'), m.kind === 'receita' ? 'Receita' : 'Despesa', m.desc || '', catOf(m.cat)[1], m.kind === 'receita' ? m.amount : -m.amount])];
    rows.push([], ['', '', '', 'Entrou', soma(xs, 'receita')], ['', '', '', 'Saiu', -soma(xs, 'despesa')], ['', '', '', 'Sobra', soma(xs, 'receita') - soma(xs, 'despesa')]);
    const blob = makeXlsx('Dinheiro ' + st.ym, rows.map((r) => r.length ? r : ['']), [12, 10, 36, 22, 12]);
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'dinheiro-' + st.ym + '.xlsx'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  const onClick = async (e) => {
    const b = e.target.closest('button'); if (!b || !main.contains(b)) return;
    if (b.closest('#din-q')) {
      const d = b.dataset;
      if (d.qkind) { Q.kind = d.qkind; Q.cat = null; Q.val = ''; Q.desc = ''; paintQ(); return; }
      if (d.qcat) { if (Q.cat === d.qcat) { Q.cat = null; } else { Q.cat = d.qcat; Q.desc = ''; } paintQ(); return; }
      if (d.qk) { teclaQ(d.qk); return; }
      if (d.qat) { Q.desc = Q.desc === d.qat ? '' : d.qat; if (Q.cat === 'subscricoes' && Q.desc) Q.rep = true; paintQ(); return; }
      if (d.qdia) { Q.dia = d.qdia; paintQ(); return; }
      if (d.qfechar) { Q.cat = null; Q.val = ''; paintQ(); return; }
      if (d.qsave) { b.disabled = true; guardaQ(); return; }
      if (d.qrend) { const v = prompt('Quanto ganhas por mês (€)?', String(D.rendimento || '')); if (v === null) return; const n = parseVal(v); await db.set('dinheiro', 'rendimento', { valor: n > 0 ? n : 0 }); load(); return; }
    }
    if (b.dataset.tab) { st.tab = b.dataset.tab; sessionStorage.setItem('fp-din-tab', st.tab); paint(); return; }
    if (b.id === 'din-add') { openMov(null); return; }
    if (b.id === 'din-eye') { st.hide = !st.hide; localStorage.setItem('fp-din-hide', st.hide ? '1' : '0'); main.querySelector('.din').classList.toggle('din-hide', st.hide); b.setAttribute('aria-pressed', String(st.hide)); b.innerHTML = icon(st.hide ? 'olhoFechado' : 'olho') + '<span class="sr-only">Esconder os valores</span>'; return; }
    if (b.id === 'din-xlsx') { exportXlsx(); return; }
    if (b.id === 'din-extrato') { (await import('./din-extrato.js')).openExtrato({ onDone: (ym) => { if (!disposed) { st.ym = ym; load(); } } }); return; }
    if (b.dataset.ym) { st.ym = b.dataset.ym === '0' ? todayKey().slice(0, 7) : shiftYm(st.ym, Number(b.dataset.ym)); paint(); return; }
    if (b.dataset.yy) { st.ym = shiftYm(st.ym, 12 * Number(b.dataset.yy)); paint(); return; }
    if (b.dataset.filtro) { st.filtro = b.dataset.filtro; paint(); return; }
    if (b.dataset.mov) { openMov(D.movs.find((m) => m.id === b.dataset.mov)); return; }
    if (b.dataset.pay) { pagar(b.dataset.pay); return; }
    if (b.dataset.fixaNew) { openFixa(null); return; }
    if (b.dataset.fixa) { openFixa(D.fixas.find((x) => x.id === b.dataset.fixa)); return; }
    if (b.dataset.goalNew) { openGoal(null); return; }
    if (b.dataset.goalEdit) { openGoal(goals.find((g) => g.id === b.dataset.goalEdit)); return; }
    if (b.dataset.dep) { openGoal(goals.find((g) => g.id === b.dataset.dep), true); }
  };
  const onSubmit = async (e) => {
    if (e.target.id === 'din-q-rend') { e.preventDefault(); const n = parseVal(e.target.r.value); if (!(n > 0)) return; await db.set('dinheiro', 'rendimento', { valor: Math.round(n * 100) / 100 }); toast('Pronto. Agora toca no ícone de cada despesa.'); load(); return; }
    if (e.target.id !== 'din-quick') return;
    e.preventDefault(); const f = e.target; const v = parseVal(f.amount.value);
    if (!(v > 0)) { f.amount.setCustomValidity('Escreve um valor, ex.: 12,50'); f.amount.reportValidity(); f.amount.setCustomValidity(''); return; }
    const kind = f.kind.value; const desc = f.desc.value.trim();
    const isNow = st.ym === todayKey().slice(0, 7);
    await addMov({ kind, amount: v, desc, cat: adivinhaCategoria(desc, kind), date: isNow ? todayKey() : st.ym + '-01' });
    toast((kind === 'receita' ? 'Receita' : 'Despesa') + ' registada: ' + eur(v)); await load(); main.querySelector('#din-quick [name=desc]')?.focus();
  };
  const onChange = async (e) => {
    if (e.target.matches('[data-qrep]')) { Q.rep = e.target.checked; return; }
    const c = e.target.dataset.orc; if (!c) return;
    const v = parseVal(e.target.value); const orc = { ...D.orc }; if (v > 0) orc[c] = Math.round(v * 100) / 100; else delete orc[c];
    await db.set('dinheiro', 'orcamento', orc); ping(); D.orc = orc; const y = main.scrollTop; paint(); main.scrollTop = y;
  };
  const onKey = (e) => {
    if (!Q.cat || st.tab !== 'mes' || e.ctrlKey || e.metaKey || e.altKey) return; const t = e.target; if (t && (t.isContentEditable || /INPUT|TEXTAREA|SELECT/.test(t.tagName)) && !t.matches('[data-qrep]')) return;
    if (/^[\d.,]$/.test(e.key) || e.key === 'Backspace') { e.preventDefault(); teclaQ(e.key); }
    else if (e.key === 'Enter') { e.preventDefault(); guardaQ(); } else if (e.key === 'Escape') { Q.cat = null; Q.val = ''; paintQ(); }
  };
  document.addEventListener('keydown', onKey);
  main.addEventListener('click', onClick); main.addEventListener('submit', onSubmit); main.addEventListener('change', onChange);
  load();
  return () => { disposed = true; document.removeEventListener('keydown', onKey); main.removeEventListener('click', onClick); main.removeEventListener('submit', onSubmit); main.removeEventListener('change', onChange); };
}
