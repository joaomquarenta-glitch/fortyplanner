// Revisão da semana e do mês: contas sobre o que já está na app. Tudo local, sem IA.
// O Diário e a Saúde têm código próprio: esta revisão nunca os lê.
// Notas do utilizador (settings): 'revisao-sem:AAAA-MM-DD' (segunda-feira) e 'revisao:AAAA-MM' (o mesmo do Início)
//   {certo, travou, repetir, mudar, nota 1-10}
import { totalPassos } from './passos.js';
import { db } from './db.js';
import { regras } from './metas.js';

const pad = (n) => String(n).padStart(2, '0');
export const keyOf = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
export const fromKey = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
export const addDays = (k, n) => { const d = fromKey(k); d.setDate(d.getDate() + n); return keyOf(d); };
const entre = (a, b) => Math.round((fromKey(b) - fromKey(a)) / 864e5);
export const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
export const DIAS = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
const HUMOR = ['mau', 'fraco', 'normal', 'bom', 'ótimo'];
export const humorTxt = (v) => HUMOR[Math.max(0, Math.min(4, Math.round(v)))];
export const pl = (n, um, muitos) => `${n.toLocaleString('pt-PT')} ${n === 1 ? um : muitos}`;
export const hm = (min) => { min = Math.round(min); const h = Math.floor(min / 60), m = min % 60; return h ? `${h} h${m ? ' ' + pad(m) : ''}` : `${m} min`; };
const dec = (v) => (Math.round(v * 10) / 10).toLocaleString('pt-PT');
const eur0 = (v) => Number(v).toLocaleString('pt-PT', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
const media = (a) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : null);
const soma = (a, f) => a.reduce((s, x) => s + f(x), 0);

// ---------- períodos ----------
const segunda = (k) => addDays(k, -((fromKey(k).getDay() + 6) % 7));
export function periodo(tipo, k) {
  if (tipo === 'mes') { const d = fromKey(k); const ini = keyOf(new Date(d.getFullYear(), d.getMonth(), 1)); return { tipo, ini, fim: keyOf(new Date(d.getFullYear(), d.getMonth() + 1, 0)), chave: 'revisao:' + ini.slice(0, 7) }; }
  const ini = segunda(k); return { tipo, ini, fim: addDays(ini, 6), chave: 'revisao-sem:' + ini };
}
export const vizinho = (p, n) => periodo(p.tipo, p.tipo === 'mes' ? keyOf(new Date(fromKey(p.ini).getFullYear(), fromKey(p.ini).getMonth() + n, 1)) : addDays(p.ini, 7 * n));
// À segunda-feira ainda se revê a semana que acabou; nos primeiros 7 dias, o mês que acabou.
export function sugerido(tipo, hoje) {
  const p = periodo(tipo, hoje);
  return (tipo === 'mes' ? Number(hoje.slice(8)) <= 7 : fromKey(hoje).getDay() === 1) ? vizinho(p, -1) : p;
}
function semanaIso(k) { const d = fromKey(addDays(segunda(k), 3)); const j4 = segunda(keyOf(new Date(d.getFullYear(), 0, 4))); return Math.round(entre(j4, segunda(k)) / 7) + 1; }
export function titulo(p) {
  const a = fromKey(p.ini), b = fromKey(p.fim);
  if (p.tipo === 'mes') return { kicker: String(a.getFullYear()), nome: MESES[a.getMonth()][0].toUpperCase() + MESES[a.getMonth()].slice(1) };
  const mesmo = a.getMonth() === b.getMonth();
  return { kicker: `Semana ${semanaIso(p.ini)} · ${b.getFullYear()}`, nome: `${a.getDate()}${mesmo ? '' : ' de ' + MESES[a.getMonth()]} a ${b.getDate()} de ${MESES[b.getMonth()]}` };
}

// ---------- leitura ----------
export async function carrega() {
  const all = (s) => db.all(s).catch(() => []);
  const [settings, trabalho, dinheiro, livros, cinema, instagram] = await Promise.all(['settings', 'trabalho', 'dinheiro', 'livros', 'cinema', 'instagram'].map(all));
  const hoje = keyOf(new Date());
  const S = new Map(settings);
  const val = (l, f) => l.filter(([k, v]) => v && f(String(k))).map(([, v]) => v);
  return {
    hoje, S, itensDia: regras(() => S, () => hoje).itensDia,
    tarefas: val(trabalho, (k) => !k.includes(':')).filter((t) => t.title),
    movs: val(dinheiro, (k) => k.startsWith('mov:')).filter((m) => m.date),
    orc: Object.fromEntries(Object.entries((dinheiro.find(([k]) => k === 'orcamento') || [])[1] || {}).filter(([, v]) => Number(v) > 0)),
    livros: val(livros, (k) => !k.includes(':')),
    filmes: val(cinema, (k) => k.startsWith('sv:')).filter((x) => !x.oculto && x.name && x.estado !== 'quero'),
    posts: val(instagram, (k) => !k.includes(':')).filter((x) => x.date),
    contas: val(instagram, (k) => k.startsWith('conta:')).filter((c) => c.date && c.followers != null).sort((a, b) => a.date.localeCompare(b.date))
  };
}

// ---------- contas de um intervalo ----------
function habitosDe(D, ks) {
  const itens = new Map(); const dias = {}; let ok = 0, n = 0;
  ks.forEach((k) => {
    // Hoje ainda não acabou: só conta o que já está feito.
    const l = D.itensDia(k).filter((x) => x.ok || k < D.hoje);
    if (l.length) dias[k] = l.filter((x) => x.ok).length / l.length;
    l.forEach((x) => { const i = itens.get(x.id) || { nome: x.nome, ok: 0, n: 0 }; i.n++; n++; if (x.ok) { i.ok++; ok++; } itens.set(x.id, i); });
  });
  return { pct: n ? Math.round(ok / n * 100) : null, dias, itens: [...itens.values()].sort((a, b) => b.ok / b.n - a.ok / a.n || b.n - a.n) };
}
const diasVisto = (x) => [...new Set([...(x.dias || []), ...(x.lastWatched ? [keyOf(new Date(x.lastWatched))] : [])])];

export function conta(D, ini, ate) {
  const dentro = (k) => !!k && k >= ini && k <= ate;
  const ks = []; for (let k = ini; k <= ate; k = addDays(k, 1)) ks.push(k);
  const metas = { agua: 8, sono: 8, mov: 30, ...(D.S.get('corpo-metas') || {}) };
  const corpo = ks.map((k) => ({ k, ...(D.S.get('corpo:' + k) || {}) }));
  const check = ks.map((k) => ({ k, ...(D.S.get('checkin:' + k) || {}) }));
  const comHumor = check.filter((c) => c.humor != null), comEnergia = check.filter((c) => c.energia != null);
  const sonos = corpo.filter((c) => Number(c.sono) > 0);
  const feitas = D.tarefas.filter((t) => t.status === 'done' && dentro(t.doneDate)).sort((a, b) => b.doneDate.localeCompare(a.doneDate));
  const movs = D.movs.filter((m) => dentro(m.date));
  const cats = {}; movs.filter((m) => m.kind === 'despesa').forEach((m) => { cats[m.cat] = (cats[m.cat] || 0) + Number(m.amount || 0); });
  let paginas = 0;
  D.livros.forEach((b) => { let antes = 0; [...(b.log || [])].sort((x, y) => x.date.localeCompare(y.date)).forEach((l) => { if (dentro(l.date)) paginas += Math.max(0, l.page - antes); antes = Math.max(antes, l.page); }); });
  const focos = ks.map((k) => D.S.get('foco:' + k)).filter((f) => f && f.min);
  const seg0 = D.contas.filter((c) => c.date < ini).pop() || D.contas.find((c) => dentro(c.date)), seg1 = D.contas.filter((c) => dentro(c.date)).pop();
  return {
    ini, ate, ks, metas, corpo, check,
    feitas,
    atrasadas: D.tarefas.filter((t) => t.due && t.due < D.hoje && dentro(t.due) && (t.status === 'done' ? t.doneDate && t.doneDate > t.due : true)),
    abertas: D.tarefas.filter((t) => t.status !== 'done' && dentro(t.plan || t.due || t.assigned)),
    movs, cats: Object.entries(cats).sort((a, b) => b[1] - a[1]),
    gasto: soma(movs.filter((m) => m.kind === 'despesa'), (m) => Number(m.amount || 0)),
    recebido: soma(movs.filter((m) => m.kind === 'receita'), (m) => Number(m.amount || 0)),
    habitos: habitosDe(D, ks),
    humor: media(comHumor.map((c) => Number(c.humor))), humorN: comHumor.length,
    energia: media(comEnergia.map((c) => Number(c.energia))),
    gratos: check.filter((c) => String(c.grato || '').trim()).map((c) => ({ k: c.k, t: String(c.grato).trim() })),
    sono: media(sonos.map((c) => Number(c.sono))), sonoN: sonos.length,
    agua: media(corpo.filter((c) => c.agua > 0).map((c) => Number(c.agua))),
    mov: soma(corpo, (c) => Number(c.mov) || 0),
    passos: media(ks.map((k) => totalPassos(D.S, k)).filter((n) => n > 0)),
    foco: soma(focos, (f) => Number(f.min) || 0), focoN: soma(focos, (f) => Number(f.n) || 0),
    lidos: D.livros.filter((b) => b.status === 'lido' && dentro(b.end)), aLer: D.livros.filter((b) => b.status === 'a-ler'), paginas,
    filmes: D.filmes.filter((x) => diasVisto(x).some(dentro)),
    posts: D.posts.filter((x) => x.status === 'Publicado' && dentro(x.date)),
    seguidores: seg1 ? seg1.followers : null, seguidoresDif: seg0 && seg1 && seg0 !== seg1 ? seg1.followers - seg0.followers : null
  };
}

// ---------- o que correu bem e o que mudar (regras simples) ----------
function leituras(D, p, A, B, aDecorrer) {
  const bem = [], mudar = []; const mes = p.tipo === 'mes';
  const antes = mes ? 'mês anterior' : 'semana anterior', doAntes = mes ? 'no mês anterior' : 'na semana anterior', ao = mes ? 'ao mês anterior' : 'à semana anterior';
  const add = (l, sec, t, dinheiro) => l.push({ sec, t, dinheiro });

  const f = A.feitas.length, fb = B.feitas.length;
  if (f) add(bem, 'trabalho', f > fb && fb ? `Fechaste ${pl(f, 'tarefa', 'tarefas')}, mais ${f - fb} do que ${doAntes}.` : `Fechaste ${pl(f, 'tarefa', 'tarefas')}.`);
  if (A.atrasadas.length) add(mudar, 'trabalho', A.atrasadas.length === 1 ? `O prazo de «${A.atrasadas[0].title}» passou.` : `Passaram ${A.atrasadas.length} prazos. O primeiro foi «${[...A.atrasadas].sort((a, b) => a.due.localeCompare(b.due))[0].title}».`);
  else if (!aDecorrer && A.abertas.length > f && A.abertas.length > 2) add(mudar, 'trabalho', `Ficaram ${A.abertas.length} tarefas por fechar. Planeia menos ou divide-as em passos.`);

  if (A.gasto && B.gasto) {
    const d = A.gasto - B.gasto;
    if (d <= -5) add(bem, 'dinheiro', `Gastaste menos ${eur0(-d)} do que ${doAntes}.`, true);
    const bc = Object.fromEntries(B.cats); const sobe = A.cats.map(([c, v]) => [c, v - (bc[c] || 0)]).sort((a, b) => b[1] - a[1])[0];
    if (d >= 20 && d / B.gasto >= 0.15 && sobe) add(mudar, 'dinheiro', { cat: sobe[0], txt: (nome) => `Gastaste mais ${eur0(d)} do que ${doAntes}, sobretudo em ${nome}.` }, true);
  }
  if (mes) {
    const g = Object.fromEntries(A.cats); const fora = Object.entries(D.orc).filter(([c, v]) => (g[c] || 0) > Number(v)).sort((a, b) => (g[b[0]] - b[1]) - (g[a[0]] - a[1]));
    if (fora.length) add(mudar, 'dinheiro', { cat: fora[0][0], txt: (nome) => `Passaste ${eur0(g[fora[0][0]] - fora[0][1])} do orçamento em ${nome}${fora.length > 1 ? ` (e mais ${pl(fora.length - 1, 'categoria', 'categorias')})` : ''}.` }, true);
    else if (Object.keys(D.orc).length && A.gasto && !aDecorrer) add(bem, 'dinheiro', 'Ficaste dentro do orçamento em todas as categorias.');
  }

  const min = mes ? 8 : 3; const it = A.habitos.itens.filter((x) => x.n >= min); const top = it[0], pior = it[it.length - 1];
  if (top && top.ok / top.n >= 0.8) add(bem, 'inicio', top.ok === top.n ? `${top.nome}: não falhaste um único dia (${top.n} em ${top.n}).` : `${top.nome}: cumpriste ${top.ok} em ${top.n} dias.`);
  if (pior && pior.ok / pior.n < 0.5) add(mudar, 'inicio', `${pior.nome}: só ${pior.ok} em ${pior.n} dias. Baixa a meta ou junta-o a algo que já fazes.`);

  if (A.sonoN >= 3) {
    if (A.sono >= A.metas.sono - 0.25) add(bem, 'inicio', `Dormiste ${dec(A.sono)} h por noite, dentro da tua meta.`);
    else if (A.sono < A.metas.sono - 0.5) add(mudar, 'inicio', `Dormiste ${dec(A.sono)} h por noite. A tua meta é ${dec(A.metas.sono)} h.`);
  }
  if (A.humorN >= 3) {
    if (B.humorN >= 3 && A.humor - B.humor >= 0.4) add(bem, 'inicio', `O teu humor subiu em relação ${ao}.`);
    else if (A.humor >= 3) add(bem, 'inicio', `O teu humor foi quase sempre ${humorTxt(A.humor)}.`);
    else if (B.humorN >= 3 && B.humor - A.humor >= 0.4) add(mudar, 'inicio', `O teu humor desceu em relação ${ao}. O que mudou?`);
    // Sono e humor andam juntos? Só se diz com pelo menos 2 dias de cada lado.
    const sono = Object.fromEntries(A.corpo.map((c) => [c.k, Number(c.sono) || 0])); const h = A.check.filter((c) => c.humor != null && sono[c.k]);
    const curto = h.filter((c) => sono[c.k] < 7).map((c) => Number(c.humor)), longo = h.filter((c) => sono[c.k] >= 7).map((c) => Number(c.humor));
    if (curto.length >= 2 && longo.length >= 2 && media(longo) - media(curto) >= 0.7) add(mudar, 'inicio', 'Nos dias em que dormiste menos de 7 h, o teu humor foi mais baixo.');
  }
  if (A.lidos.length) add(bem, 'livros', A.lidos.length === 1 ? `Acabaste «${A.lidos[0].title}».` : `Acabaste ${A.lidos.length} livros.`);
  else if (A.paginas >= 50) add(bem, 'livros', `Leste ${A.paginas} páginas.`);
  if (A.foco >= 60 && A.foco > B.foco) add(bem, 'trabalho', `Fizeste ${hm(A.foco)} de foco${B.foco ? `, mais ${hm(A.foco - B.foco)} do que ${doAntes}` : ''}.`);
  if (A.seguidoresDif > 0) add(bem, 'instagram', `Ganhaste ${pl(A.seguidoresDif, 'seguidor', 'seguidores')} no Instagram.`);
  if (!A.posts.length && B.posts.length && !aDecorrer) add(mudar, 'instagram', `Não publicaste no Instagram. ${mes ? 'No mês anterior' : 'Na semana anterior'} foram ${pl(B.posts.length, 'publicação', 'publicações')}.`);
  return { bem: bem.slice(0, 5), mudar: mudar.slice(0, 4), antes };
}

export function calcula(D, p) {
  const aDecorrer = p.fim >= D.hoje; const ate = aDecorrer ? D.hoje : p.fim;
  const A = conta(D, p.ini, ate); const q = vizinho(p, -1);
  // A meio do período compara-se só com os mesmos dias do anterior, para ser justo.
  const fimQ = aDecorrer ? addDays(q.ini, entre(p.ini, ate)) : q.fim;
  const B = conta(D, q.ini, fimQ < q.fim ? fimQ : q.fim);
  return { p, A, B, aDecorrer, ...leituras(D, p, A, B, aDecorrer), resumo: frase(A) };
}
function frase(A) {
  const x = [];
  if (A.feitas.length) x.push(pl(A.feitas.length, 'tarefa fechada', 'tarefas fechadas'));
  if (A.lidos.length) x.push(pl(A.lidos.length, 'livro lido', 'livros lidos'));
  if (A.filmes.length) { const s = A.filmes.filter((f) => f.type === 'series').length, f = A.filmes.length - s; if (f) x.push(pl(f, 'filme', 'filmes')); if (s) x.push(pl(s, 'série', 'séries')); }
  if (A.humorN) x.push('humor ' + humorTxt(A.humor));
  if (!x.length && A.habitos.pct != null) x.push(`${A.habitos.pct}% dos hábitos cumpridos`);
  if (!x.length && A.movs.length) x.push(pl(A.movs.length, 'movimento registado', 'movimentos registados'));
  if (!x.length && A.posts.length) x.push(pl(A.posts.length, 'publicação', 'publicações'));
  if (!x.length) return '';
  const t = x.length > 1 ? x.slice(0, -1).join(', ') + ' e ' + x[x.length - 1] : x[0];
  return t[0].toUpperCase() + t.slice(1) + '.';
}

// Resposta da Angel a «como correu a semana?». Não diz valores de dinheiro em voz alta.
export async function falaRevisao(tipo, anterior) {
  const D = await carrega(); const p = anterior ? vizinho(periodo(tipo, D.hoje), -1) : periodo(tipo, D.hoje); const R = calcula(D, p);
  const quando = tipo === 'mes' ? (anterior ? 'No mês passado' : 'Este mês') : (anterior ? 'Na semana passada' : 'Esta semana');
  if (!R.resumo) return `${quando} ainda não há registos para rever.`;
  const diz = (l) => l.filter((x) => typeof x.t === 'string' && !x.dinheiro).slice(0, 2).map((x) => x.t).join(' ');
  const b = diz(R.bem), m = diz(R.mudar);
  return `${quando}: ${R.resumo[0].toLowerCase() + R.resumo.slice(1)}${b ? ' ' + b : ''}${m ? ' A melhorar: ' + m : ''}`;
}
