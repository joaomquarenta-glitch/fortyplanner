// Importar o extrato do banco (CSV ou Excel): encontra as colunas sozinho, classifica cada movimento,
// salta o que já está registado e aprende com as correções. O ficheiro nunca sai do aparelho.
// Cada movimento importado fica em mov:ext-… com {banco: texto original, catCerta: true se a categoria foi corrigida}.
import { db } from './db.js';
import { icon } from './icones.js';
import { DESPESAS, RECEITAS, adivinhaCategoria, eur } from './dinheiro.js';
import { lerTabela, lerNumero, lerData, semAcentos } from './tabela.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const MES3 = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const diaTxt = (k) => `${Number(k.slice(8))} ${MES3[Number(k.slice(5, 7)) - 1]}`;
const dias = (a, b) => Math.abs(new Date(a) - new Date(b)) / 864e5;

// ---------- colunas ----------
const E_DATA = /^(data|date|dt)\b|\bdate$/, E_DESC = /descri|descritivo|movimento|detalhe|benefici|comerciante|merchant|payee|details|conceito|historico|narrative|^nome$|^name$/;
const E_DEB = /^debito|^debit|^saida|money out/, E_CRE = /^credito|^credit|^entrada|money in/, E_VAL = /montante|valor|importancia|importe|amount|quantia/, E_SALDO = /saldo|balance/;
function colunas(rows) {
  for (let i = 0; i < Math.min(rows.length, 60); i++) {
    const h = rows[i].map((c) => (typeof c === 'number' ? '' : semAcentos(c)));
    const acha = (re, menos) => h.findIndex((x) => x && re.test(x) && !(menos && menos.test(x)));
    const data = acha(E_DATA); if (data < 0) continue;
    const cab = new RegExp(E_DATA.source + '|' + E_SALDO.source);
    const deb = acha(E_DEB, /credit/), cre = acha(E_CRE, /debit/), val = acha(E_VAL, cab); const ambos = deb >= 0 && cre >= 0;
    if (!ambos && val < 0) continue;
    let desc = acha(/descri|descritivo|description/, cab); if (desc < 0) desc = acha(E_DESC, cab);
    if (desc < 0) continue;
    return { ini: i + 1, data, desc, deb: ambos ? deb : -1, cre: ambos ? cre : -1, val: ambos ? -1 : val, estado: acha(/^(state|estado|status)$/), moeda: acha(/^(moeda|currency)$/), sinal: acha(/^(d\/c|c\/d|deb.*cred|natureza|sinal|debito.credito)$/), taxa: acha(/^(fee|comissao)$/) };
  }
  // Sem cabeçalho: deduz pelas próprias células.
  const n = Math.max(0, ...rows.map((r) => r.length)); const conta = (f) => Array.from({ length: n }, (_, c) => rows.filter((r) => f(r[c])).length);
  const D = conta((v) => lerData(v)); const data = D.indexOf(Math.max(...D)); if (n < 3 || !(D[data] >= Math.max(1, rows.length / 2))) return null;
  const V = conta((v) => v !== '' && !lerData(v) && lerNumero(v) !== null && (typeof v === 'number' || /[.,]\d{2}\D*$/.test(v))); const val = V.indexOf(Math.max(...V));
  const L = Array.from({ length: n }, (_, c) => (c === data || c === val ? -1 : rows.reduce((s, r) => s + (typeof r[c] === 'string' && !lerData(r[c]) && lerNumero(r[c]) === null ? r[c].length : 0), 0))); const desc = L.indexOf(Math.max(...L));
  return V[val] > 0 && L[desc] > 0 ? { ini: 0, data, desc, val, deb: -1, cre: -1, estado: -1, moeda: -1, sinal: -1, taxa: -1 } : null;
}

// ---------- texto do banco → nome legível e categoria ----------
export function limpaBanco(s) {
  let t = String(s || '').replace(/\s+/g, ' ').trim(); const orig = t;
  t = t.replace(/^(compras?|pagamentos?|pag|pagto|pgt|deb(ito)?|cobran[cç]a|cob)[. ]+/i, '')
    .replace(/^((c\.? ?deb\.?|cart[aã]o|d[eé]bito|deb\.?|directo|direto|dir\.?|de servi[cç]os?|servi[cç]os?|serv\.?|contactless|com|a|de|em)[ .:-]+)+/i, '')
    .replace(/^c\.? ?deb\.? */i, '').replace(/\b(\d{2}[-/]\d{2}([-/]\d{2,4})?|\d{2}:\d{2})\b/g, ' ').replace(/\*+\d*|\b[x*]{2,}\d+\b/gi, ' ').replace(/\b\d{4,}\b/g, ' ').replace(/^\d+\s+/, '')
    .replace(/\b(contactless|portugal|prt|pt)\b\.?$/i, '').replace(/\s+/g, ' ').replace(/^[\s\-–.:/]+|[\s\-–.:/]+$/g, '');
  if (t.length < 3) t = orig;
  if (t === t.toUpperCase()) t = t.toLowerCase().replace(/(^|[\s\-/.(&])(\p{L})/gu, (_, a, b) => a + b.toUpperCase()).replace(/\b(Da|De|Do|Das|Dos|E|Em|Com|Para)\b/g, (x, _y, i) => (i ? x.toLowerCase() : x)).replace(/\b(Edp|Meo|Nos|Cp|Mb|Imi|Irs|Iuc|Iva|Atm|Ctt|Ikea)\b/g, (x) => x.toUpperCase()).replace(/\bMB Way\b/, 'MB WAY');
  return t.slice(0, 120);
}
const REGRAS = [
  ['super', /continente|modelo cont|pingo doce|\blidl\b|\baldi\b|mercadona|minipreco|intermarche|auchan|\bspar\b|el corte ingles super|supermerc|mercearia|\btalho\b|frutaria|peixaria|celeiro|\bmeu super\b|amanhecer|supercor|padaria portuguesa super|froiz|\bcoviran\b/],
  ['transportes', /\bgalp\b|\brepsol\b|\bbp\b|prio\b|\bcepsa\b|moeve|\bshell\b|petrol|gasolin|combustiv|via verde|brisa|portag|\bmetro(politano)?\b|carris|viva viagem|navegante|\bcp\b|comboios|fertagus|\bstcp\b|flixbus|rede expressos|uber(?! ?\*? ?eats)|\bbolt(?!.?food)\b|free ?now|\btaxi|\bemel\b|parque|parking|estacion|\bempark\b|telpark|oficina|norauto|midas|pneu|gira\b|lime\b|miio/],
  ['restaurantes', /uber ?\*? ?eats|glovo|bolt.?food|just eat|mcdonald|burger|\bkfc\b|telepizza|pizza|domino|sushi|restaur|\brest\b|cervejar|marisqueira|churrasq|taberna|tasca|cafe|caffe|coffee|starbucks|pastel|padaria|gelat|\bbar\b|snack|h3\b|vitaminas|nandos|kebab|bistro|brunch|cantina|refeitor/],
  ['subscricoes', /netflix|spotify|disney ?(\+|plus)|\bhbo\b|\bmax\.com|prime video|amazon prime|youtube|apple\.com|itunes|icloud|google (one|storage|play)|google\*|openai|chatgpt|anthropic|claude|adobe|canva|microsoft|dropbox|patreon|audible|kindle unl|skyshowtime|twitch|notion|metricool|stremio|linkedin/],
  ['casa', /\bedp\b|endesa|iberdrola|goldenergy|galp (energia|gas|power)|\bepal\b|\bsimas\b|aguas (de|do|da)|smas\b|\bmeo\b|\bnos (comunica|sgps)|\bnos\b.*(fatura|comunic)|vodafone|\bnowo\b|\bdigi\b|\bwoo\b|\buzo\b|condomin|\brenda\b|credito habit|prestacao casa|emprestimo hab|leroy|\baki\b|bricomarche|maxmat|\bikea\b|conforama|jom\b/],
  ['saude', /farmac|wells|\bcuf\b|luz saude|hospital|clinica|lusiadas|trofa saude|dentist|dental|otica|optica|multiopticas|laborat|germano|synlab|medis|multicare|advancecare|fisioter|ginasio|fitness|solinca|holmes|psicol|\bsns\b|centro de saude/],
  ['lazer', /cinema|\buci\b|ticketline|\bfever\b|\bblueticket\b|see tickets|teatro|museu|concert|festival|steam|playstation|nintendo|xbox|bertrand|\bwook\b|livrar|\bsporting\b|benfica|bilhete|bowling|zoo\b|oceanario|santa casa|jogos/],
  ['compras', /\bzara\b|\bh ?& ?m\b|\bhm\b|primark|\bmango\b|pull ?& ?bear|bershka|stradivarius|springfield|decathlon|sport zone|\bfnac\b|worten|radio popular|media ?markt|amazon|amzn|aliexpress|\btemu\b|\bshein\b|\bvinted\b|\bebay\b|el corte ingles|\bnormal\b|tiger|sephora|perfum|\bdouglas\b|\bkiko\b|\bflying\b|parfois|\bctt\b|paypal/],
  ['viagens', /booking|airbnb|\bhotel\b|hostel|ryanair|easyjet|\btap\b|air portugal|vueling|wizz|iberia|lufthansa|edreams|\brentalcars|europcar|\bhertz\b|\bsixt\b|\bana aeroport/],
  ['educacao', /universid|propina|escola|colegio|udemy|coursera|curso|formacao/],
  ['impostos', /autoridade trib|\bat\b.*imposto|\birs\b|\bimi\b|\biuc\b|\biva\b|imposto|financas|seg(uranca)?\.? social|\bigfss\b|comiss|manutencao de conta|manut\.? conta|\btaxa\b|juros|imp\.? ?selo|anuidade|\bcoima|multa/],
  ['poupanca', /poupanca|certificados? (de )?aforro|\baforro|deposito a prazo|constituicao dp|\bppr\b|trade republic|degiro|\bxtb\b/]
];
const REGRAS_R = [['salario', /vencimento|salario|ordenado|remunera|subsidio (de )?(ferias|natal)|salary|payroll/], ['reembolso', /reembolso|devolu|estorno|refund|\birs\b|anulacao/], ['extra', /recibo|fatura|honorar|freelance|parceria/]];
// O nome do comerciante sem números nem localidades: serve para reconhecer o mesmo sítio da próxima vez.
export const comerciante = (s) => semAcentos(limpaBanco(s)).replace(/[^a-z ]/g, ' ').split(' ').filter((w) => w.length > 1).slice(0, 2).join(' ');
export function classifica(banco, kind, aprendidas = new Map()) {
  const k = kind + '|' + comerciante(banco); if (aprendidas.has(k)) return aprendidas.get(k);
  const t = semAcentos(banco);
  if (/\b(trf|transf\w*|mb ?way|levantamento|lev\.? )/.test(t) && !/poupanca|vencimento|ordenado|salario|renda|condomin/.test(t)) return kind === 'receita' ? 'outros-r' : 'outros';
  const r = (kind === 'receita' ? REGRAS_R : REGRAS).find((x) => x[1].test(t)); if (r) return r[0];
  return adivinhaCategoria(limpaBanco(banco), kind);
}

// ---------- leitura ----------
const hash = (s) => { let a = 0x811c9dc5, b = 0x1000193; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 0x01000193); b = Math.imul(b ^ c, 0x5bd1e995); } return (a >>> 0).toString(36) + (b >>> 0).toString(36); };
export function lerExtrato(rows) {
  const c = colunas(rows); if (!c) return { erro: 'Não encontrei as colunas da data, da descrição e do valor. Confirma que é o extrato de movimentos do banco.' };
  const linhas = []; const vistos = {}; let moeda = 0, pendentes = 0;
  // Extratos de cartão sem sinais: tudo positivo numa só coluna quer dizer que são despesas.
  const corpo = rows.slice(c.ini).filter((r) => lerData(r[c.data]));
  const semSinal = c.val >= 0 && c.sinal < 0 && corpo.length > 1 && corpo.every((r) => !(lerNumero(r[c.val]) < 0)) && !corpo.some((r) => REGRAS_R.some((x) => x[1].test(semAcentos(r[c.desc]))));
  for (const r of rows.slice(c.ini)) {
    const date = lerData(r[c.data]); const banco = String(r[c.desc] ?? '').replace(/\s+/g, ' ').trim(); if (!date || !banco) continue;
    let v;
    if (c.val >= 0) { v = lerNumero(r[c.val]); if (v !== null && c.sinal >= 0 && /^d/i.test(String(r[c.sinal]))) v = -Math.abs(v); if (v !== null && semSinal) v = -v; }
    else { const d = lerNumero(r[c.deb]), k = lerNumero(r[c.cre]); v = d ? -Math.abs(d) : k ? Math.abs(k) : null; }
    if (v !== null && c.taxa >= 0) v -= Math.abs(lerNumero(r[c.taxa]) || 0);
    if (!v || !Number.isFinite(v)) continue;
    if (c.moeda >= 0 && r[c.moeda] && !/eur|€/i.test(r[c.moeda])) { moeda++; continue; }
    if (c.estado >= 0 && /pend|revert|declin|fail|cancel|recus|anulad/i.test(String(r[c.estado]))) { pendentes++; continue; }
    const amount = Math.round(Math.abs(v) * 100) / 100; if (!amount) continue;
    const kind = v < 0 ? 'despesa' : 'receita';
    // Duas compras iguais no mesmo dia são duas: o número da repetição entra na identificação.
    const ref = [date, kind, amount, semAcentos(banco)].join('|'); vistos[ref] = (vistos[ref] || 0) + 1;
    linhas.push({ id: 'ext-' + hash(ref + '|' + vistos[ref]), date, banco, desc: limpaBanco(banco), kind, amount });
  }
  if (!linhas.length) return { erro: 'Não encontrei movimentos neste ficheiro.' };
  return { linhas: linhas.sort((a, b) => b.date.localeCompare(a.date)), moeda, pendentes };
}
export function prepara(linhas, tudo) {
  const movs = tudo.filter(([k]) => k.startsWith('mov:')).map(([, v]) => v); const fixas = tudo.filter(([k, v]) => k.startsWith('fixa:') && v && v.active !== false).map(([, v]) => v);
  const pagos = new Set(tudo.filter(([k]) => k.startsWith('pago:')).map(([k]) => k.slice(5)));
  const ids = new Set(movs.map((m) => m.id)); const aprendidas = new Map();
  movs.filter((m) => m.banco && m.catCerta).sort((a, b) => String(a.catCertaEm || '').localeCompare(String(b.catCertaEm || ''))).forEach((m) => aprendidas.set(m.kind + '|' + comerciante(m.banco), m.cat));
  // O que foi escrito à mão (ou pago nas contas fixas) só casa com uma linha do extrato, a mais próxima no tempo.
  const mao = movs.filter((m) => !m.banco && !m.poupanca); const usados = new Set(); const casado = new Map();
  linhas.filter((l) => !ids.has(l.id)).flatMap((l) => mao.filter((m) => m.kind === l.kind && Math.abs(m.amount - l.amount) < 0.005 && dias(m.date, l.date) <= (m.fixa ? 10 : 3)).map((m) => [dias(m.date, l.date), l, m])).sort((a, b) => a[0] - b[0]).forEach(([, l, m]) => { if (!casado.has(l.id) && !usados.has(m.id)) { casado.set(l.id, m); usados.add(m.id); } });
  return linhas.map((l) => {
    const estado = ids.has(l.id) ? 'importado' : casado.has(l.id) ? 'registado' : 'novo';
    const x = { ...l, estado, cat: classifica(l.banco, l.kind, aprendidas), mao: casado.get(l.id)?.desc || '' };
    if (estado === 'novo' && l.kind === 'despesa') {
      const ym = l.date.slice(0, 7); const t = semAcentos(l.banco);
      const f = fixas.find((f) => { const k = ym + ':' + f.id; if (pagos.has(k) || (f.every === 'anual' && Number(f.month) !== Number(ym.slice(5)))) return false; const nome = semAcentos(f.name).split(/[^a-z0-9]+/).filter((w) => w.length > 2 && !/^(dos|das|com|para|conta|casa|mensal)$/.test(w)); const perto = Math.abs(Number(l.date.slice(8)) - (f.day || 1)) <= 5; return (nome.some((w) => new RegExp('\\b' + w + '\\b').test(t)) && Math.abs(f.amount - l.amount) <= f.amount * 0.5) || (perto && Math.abs(f.amount - l.amount) < 0.005); });
      if (f) { pagos.add(ym + ':' + f.id); x.fixa = f.id; x.fixaNome = f.name; x.cat = f.cat; }
    }
    return x;
  });
}

// ---------- janela ----------
export function openExtrato({ onDone } = {}) {
  const d = document.createElement('dialog'); d.className = 'ig-dialog card lx-dialog dx-dlg'; d.setAttribute('aria-label', 'Importar extrato do banco');
  document.body.appendChild(d); d.addEventListener('close', () => setTimeout(() => d.remove(), 300));
  let L = [];
  const catsOf = (k) => (k === 'receita' ? RECEITAS : DESPESAS);
  const inicio = (erro) => {
    d.innerHTML = `<form class="lx-cf" onsubmit="return false"><h2>Importar extrato do banco</h2>
      <p class="hint">No site do banco, abre os movimentos da conta e descarrega em CSV ou Excel. As despesas ficam logo classificadas e vês tudo antes de guardar.</p>
      <label class="dx-drop"><span class="dx-ic">${icon('recibo')}</span><b>Escolher o ficheiro</b><small>CSV ou Excel (.xlsx)</small><input type="file" class="sr-only" accept=".csv,.tsv,.txt,.xlsx,.xls,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"></label>
      ${erro ? `<p class="dx-erro" role="alert">${esc(erro)}</p>` : ''}
      <p class="hint dx-priv">${icon('cadeado')} O ficheiro é lido aqui no aparelho e não é enviado para lado nenhum.</p>
      <div class="ig-dlg-actions"><span class="spacer"></span><button type="button" class="btn ghost" data-a="fechar">Cancelar</button></div></form>`;
  };
  async function abre(file) {
    if (!file) return;
    try {
      const r = lerExtrato(await lerTabela(file)); if (r.erro) return inicio(r.erro);
      L = prepara(r.linhas, await db.all('dinheiro')).map((x) => ({ ...x, on: x.estado === 'novo' })); lista(r);
    } catch (e) { inicio(e.message && /[ãçéí. ]/.test(e.message) ? e.message : 'Não consegui ler este ficheiro.'); }
  }
  const linha = (x) => { const c = catsOf(x.kind).find((k) => k[0] === x.cat) || catsOf(x.kind).at(-1); return `<li class="dx-l${x.on ? '' : ' off'}" data-id="${x.id}"><input type="checkbox" data-on ${x.on ? 'checked' : ''} aria-label="Guardar ${esc(x.desc)}"><span class="din-ic sm" style="--c:${c[3]}">${icon(c[2])}</span><span class="din-mt"><b title="${esc(x.banco)}">${esc(x.desc)}</b><small>${diaTxt(x.date)}${x.fixaNome ? ` · paga a conta fixa «${esc(x.fixaNome)}»` : ''}${x.estado === 'registado' ? ` · já tens «${esc(x.mao || 'um movimento igual')}»` : x.estado === 'importado' ? ' · já importado' : ''}</small></span><span class="din-amt ${x.kind}">${x.kind === 'receita' ? '+' : '−'}<span class="din-v">${eur(x.amount)}</span></span><select data-cat aria-label="Categoria de ${esc(x.desc)}">${catsOf(x.kind).map(([id, n]) => `<option value="${id}"${id === x.cat ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select></li>`; };
  const conta = () => { const on = L.filter((x) => x.on); const s = (k) => on.filter((x) => x.kind === k).reduce((t, x) => t + x.amount, 0); const b = d.querySelector('[data-a=guardar]'); if (b) { b.textContent = on.length ? `Guardar ${on.length} ${on.length === 1 ? 'movimento' : 'movimentos'}` : 'Nada para guardar'; b.disabled = !on.length; } const t = d.querySelector('.dx-tot'); if (t) t.innerHTML = `Saiu <b class="din-v">${eur(s('despesa'))}</b> · Entrou <b class="din-v">${eur(s('receita'))}</b>`; };
  function lista(r) {
    const novos = L.filter((x) => x.estado === 'novo'), velhos = L.filter((x) => x.estado !== 'novo');
    const duvida = novos.filter((x) => /^outros/.test(x.cat)), certos = novos.filter((x) => !/^outros/.test(x.cat));
    const datas = L.map((x) => x.date).sort(); const avisos = [r.moeda ? `${r.moeda} noutra moeda ficaram de fora` : '', r.pendentes ? `${r.pendentes} pendentes ou anulados ficaram de fora` : ''].filter(Boolean).join('; ');
    const grupo = (t, xs, extra = '') => (xs.length ? `<section class="dx-g"><h3>${t} <span class="lv-count">${xs.length}</span></h3>${extra}<ul>${xs.map(linha).join('')}</ul></section>` : '');
    d.innerHTML = `<form class="lx-cf" onsubmit="return false"><h2>${novos.length ? `${novos.length} ${novos.length === 1 ? 'movimento novo' : 'movimentos novos'}` : 'Já está tudo registado'}</h2>
      <p class="hint">De ${diaTxt(datas[0])} a ${diaTxt(datas.at(-1))}. <span class="dx-tot"></span>${avisos ? `<br>${esc(avisos)}.` : ''}</p>
      <div class="dx-list">${grupo('Escolhe a categoria', duvida, '<p class="hint">Não reconheci estes. Se escolheres agora, da próxima vez já sei.</p>')}${grupo('Classificados', certos)}${velhos.length ? `<details class="dx-g"><summary>Já registados <span class="lv-count">${velhos.length}</span></summary><ul>${velhos.map(linha).join('')}</ul></details>` : ''}</div>
      <div class="ig-dlg-actions"><button type="button" class="btn ghost" data-a="outro">Outro ficheiro</button><span class="spacer"></span><button type="button" class="btn" data-a="guardar"></button></div></form>`;
    conta();
  }
  async function guarda() {
    const on = L.filter((x) => x.on); const agora = new Date().toISOString(); const pagos = [];
    for (const x of on) {
      const m = { id: x.id, created: agora, date: x.date, kind: x.kind, amount: x.amount, cat: x.cat, desc: x.desc, banco: x.banco };
      if (x.certa) { m.catCerta = true; m.catCertaEm = agora; } if (x.fixa) { m.fixa = x.fixa; pagos.push(x); }
      await db.set('dinheiro', 'mov:' + m.id, m);
    }
    for (const x of pagos) await db.set('dinheiro', 'pago:' + x.date.slice(0, 7) + ':' + x.fixa, x.id);
    const ym = on.map((x) => x.date).sort().at(-1).slice(0, 7); onDone?.(ym);
    d.innerHTML = `<form class="lx-cf" onsubmit="return false"><h2>${on.length} ${on.length === 1 ? 'movimento guardado' : 'movimentos guardados'}</h2><p class="hint">Já estão no mês e no orçamento. Se voltares a importar o mesmo período, nada fica repetido.</p><div class="ig-dlg-actions"><button type="button" class="btn ghost" data-a="anular">Anular a importação</button><span class="spacer"></span><button type="button" class="btn" data-a="fechar">Fechar</button></div></form>`;
    d.anula = async () => { for (const x of on) await db.del('dinheiro', 'mov:' + x.id); for (const x of pagos) await db.del('dinheiro', 'pago:' + x.date.slice(0, 7) + ':' + x.fixa); onDone?.(ym); d.close(); };
  }
  d.addEventListener('change', (e) => {
    if (e.target.type === 'file') { abre(e.target.files[0]); return; }
    const li = e.target.closest('[data-id]'); const x = li && L.find((y) => y.id === li.dataset.id); if (!x) return;
    if (e.target.matches('[data-on]')) { x.on = e.target.checked; li.classList.toggle('off', !x.on); conta(); return; }
    // A mesma loja repetida muda toda de uma vez.
    const quem = comerciante(x.banco); const cat = e.target.value;
    L.filter((y) => y === x || (quem && !y.certa && y.kind === x.kind && comerciante(y.banco) === quem)).forEach((y) => { y.cat = cat; y.certa = true; const el = d.querySelector(`[data-id="${y.id}"]`); if (el) { const c = catsOf(y.kind).find((k) => k[0] === cat); el.querySelector('select').value = cat; const ic = el.querySelector('.din-ic'); ic.style.setProperty('--c', c[3]); ic.innerHTML = icon(c[2]); } });
  });
  d.addEventListener('click', (e) => { const b = e.target.closest('[data-a]'); if (!b) return; const a = b.dataset.a; if (a === 'fechar') d.close(); if (a === 'outro') inicio(); if (a === 'guardar') { b.disabled = true; guarda(); } if (a === 'anular') { b.disabled = true; d.anula(); } });
  d.addEventListener('dragover', (e) => { e.preventDefault(); d.querySelector('.dx-drop')?.classList.add('sobre'); });
  d.addEventListener('dragleave', () => d.querySelector('.dx-drop')?.classList.remove('sobre'));
  d.addEventListener('drop', (e) => { e.preventDefault(); if (d.querySelector('.dx-drop')) abre(e.dataTransfer.files[0]); });
  inicio(); d.showModal();
}
