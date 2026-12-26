// Angel: vários pedidos na mesma frase e a lista de Compras por voz. Tudo percebido no aparelho, nada sai daqui.
//   «marca dentista na terça às 15h, lembra-me na véspera e põe leite nas compras»
// Com mais de um pedido, primeiro mostra o que percebeu e só faz depois de um «sim». O Diário e a Saúde ficam de fora de propósito.
import { mostraAnular } from './anular.js';
import { ingrediente, simples, somaHabituais } from './casa-receitas.js';
import { db } from './db.js';
import { lerMudar } from './vg-mudar.js';

const uid = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2));
const cap1 = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const lista = (xs) => (xs.length < 2 ? xs[0] || '' : xs.slice(0, -1).join(', ') + ' e ' + xs[xs.length - 1]);
const VALE = 5 * 60e3;
let espera = null; // {em, passos, fora}: à espera do «sim»
let feito = null;  // {em, desfaz}: para «anula»

// ---------- Compras ----------
const OUTROS = { Frescos: 'maçãs|peras|morangos|uvas|laranjas|bananas|kiwis|melão|melancia|ananás|pêssegos|cerejas|clementinas|tangerinas|iogurte|requeijão|saladas|sopa', Mercearia: 'café|água|azeite|óleo|sal|vinagre|chá|bolachas|cereais|sumo|sumos|vinho|mel|compota|chocolate|chocolates|esparguete|massa|atum|pimenta|fermento|amêndoas|granola|refrigerantes|gelo|gelado|gelados', Limpeza: 'detergente|detergentes|lixívia|esponjas|sacos do lixo|amaciador|limpa-vidros|guardanapos|rolo de cozinha|papel de cozinha|papel de alumínio|película aderente|pastilhas da máquina|velas|pilhas|lâmpadas', Higiene: 'papel higiénico|champô|sabonete|sabonetes|gel de banho|desodorizante|pasta de dentes|escova de dentes|lâminas|algodão|cotonetes|lenços|lenços de papel|creme|fraldas|toalhitas' };
const MAIS = new Map(Object.entries(OUTROS).flatMap(([cat, l]) => l.split('|').map((t) => [simples(t), { t: cap1(t), cat }])));
const conhece = (t) => { const k = simples(t); for (const x of [k, k + 's', k.replace(/s$/, ''), k.replace(/oes$/, 'ao'), k.replace(/ao$/, 'oes'), k.replace(/is$/, 'l')]) { const r = ingrediente(x) || MAIS.get(x); if (r) return r; } return null; };

// «leite ovos» dito sem vírgula são dois artigos, se os dois forem conhecidos; «massa folhada» é um só.
function parte(t) {
  if (conhece(t)) return [t]; const w = t.split(' '); if (w.length < 2) return [t];
  const r = []; for (let i = 0; i < w.length;) { let j = w.length; while (j > i && !conhece(w.slice(i, j).join(' '))) j--; if (j === i) return [t]; r.push(w.slice(i, j).join(' ')); i = j; }
  return r;
}
function artigos(txt) {
  const vis = new Set();
  return txt.replace(/[.!?]+$/, '').split(/\s*[,;]\s*(?:e\s+)?|\s+e\s+|\s+mais\s+/i).map((x) => x.trim().replace(/^(?:e|também|mais)\s+/i, '').replace(/^(?:[oa]s?|uns|umas)\s+/i, '').replace(/^(?:um|uma)\s+(?!\S+\s+de\s)/i, '')).filter(Boolean).flatMap(parte)
    .map((x) => { const c = conhece(x), f = c || conhece(x.replace(/^.*?\s+de\s+/i, '')); return { t: (c ? c.t : cap1(x)).slice(0, 60), cat: f?.cat || 'Outros' }; }).filter((x) => !vis.has(simples(x.t)) && vis.add(simples(x.t)));
}
const LISTA = String.raw`(?:(?:minha\s+)?lista(?:\s+(?:d[aeo]s?\s+)?(?:compras|supermercado))?|compras|supermercado)`;
const JUNTA = String.raw`(?:p[õo]e|p[ôo]r|mete(?:r)?|junta(?:r)?|adiciona(?:r)?|acrescenta(?:r)?|anota(?:r)?|aponta(?:r)?|escreve(?:r)?|coloca(?:r)?|regista(?:r)?)`;
const FIM = String.raw`(?=$|[\s,.;!?])`;
/** Os artigos de «põe leite e ovos nas compras», ou null se não for um pedido para as Compras. */
export function lerCompras(o, L) {
  if (/\b(agenda|calend[aá]rio|tarefa|di[aá]rio)\b/i.test(o) || L.tiraData(o).date || L.tiraIntervalo(o).start) return null;
  let m = o.match(new RegExp(`^${JUNTA}\\s+(?:n[ao]s?|às?|a)\\s+${LISTA}${FIM}[\\s:,]*(.+)$`, 'i')), t = m && m[1];
  if (!t) { m = o.match(new RegExp(`^${JUNTA}\\s+(.+?)\\s+(?:n[ao]s?|às?|a|para\\s+as?)\\s+${LISTA}${FIM}(.*)$`, 'i')); if (m) t = m[1] + ' ' + m[2]; }
  if (t) { if (/^(?:ir|fazer|ida)\b/i.test(t.trim())) return null; const xs = artigos(t); return xs.length ? xs : null; }
  // «compra leite», «falta pão», «acabou o café»: só quando tudo o que se diz é mesmo coisa de supermercado.
  m = o.match(/^(?:compra(?:r)?|faltam?|falta-me|faltam-me|acabou(?:-se)?|acabaram(?:-se)?)\s+(.+)$/i); if (!m) return null;
  const xs = m[1].replace(/[.!?]+$/, '').split(/\s*,\s*|\s+e\s+/).flatMap((x) => parte(x.trim().replace(/^(?:[oa]s?)\s+/i, '')));
  return xs.length && xs.every((x) => conhece(x) || conhece(x.replace(/^.*?\s+de\s+/i, ''))) ? artigos(m[1]) : null;
}
async function juntaCompras(xs) {
  const l = [...((await db.get('settings', 'casa-compras')) || [])], novos = [];
  for (const x of xs) { const i = l.findIndex((y) => simples(y.t) === simples(x.t)); if (i >= 0 && !l[i].ok) continue; novos.push(x); if (i >= 0) l[i] = { ...l[i], ok: false }; else l.push({ id: uid(), t: x.t, ok: false, cat: x.cat }); }
  if (novos.length) { await db.set('settings', 'casa-compras', l); await db.set('settings', 'casa-habituais', somaHabituais((await db.get('settings', 'casa-habituais')) || {}, novos)); sinal(['settings']); }
  return novos;
}
async function falaCompras(o, L) {
  const n = L.norm(o);
  if (/^(?:(?:o que|que) (?:e que )?(?:falta|tenho de|ha para|preciso de) comprar|(?:o que (?:esta|tenho|ha) na |le(?:-me)? a |diz(?:-me)? a |qual e a |mostra(?:-me)? a )?(?:minha )?lista d[aeo]s? compras)$/.test(n)) {
    const xs = ((await db.get('settings', 'casa-compras')) || []).filter((x) => !x.ok); return { text: xs.length ? `Falta comprar ${lista(xs.slice(0, 12).map((x) => x.t))}${xs.length > 12 ? `, e mais ${xs.length - 12}` : ''}.` : 'A lista de compras está vazia.', go: null };
  }
  let m = o.match(new RegExp(`^(?:tira(?:r)?|apaga(?:r)?|remove(?:r)?)\\s+(.+?)\\s+d[ao]s?\\s+${LISTA}[.!]*$`, 'i'));
  if (m) {
    const alvo = new Set(artigos(m[1]).map((x) => simples(x.t))), l = (await db.get('settings', 'casa-compras')) || [], fora = l.filter((x) => alvo.has(simples(x.t)));
    if (!fora.length) return { text: 'Isso não está na lista de compras.', go: null };
    await comVolta(`Tirado da lista`, async () => { await db.set('settings', 'casa-compras', l.filter((x) => !fora.includes(x))); sinal(['settings']); }); return { text: `Tirei ${lista(fora.map((x) => x.t))} das Compras.`, go: null };
  }
  const xs = lerCompras(o, L); if (!xs) return null;
  const novos = await comVolta(xs.length === 1 ? '1 artigo junto às Compras' : `${xs.length} artigos juntos às Compras`, () => juntaCompras(xs));
  const ja = xs.filter((x) => !novos.includes(x));
  return { text: [novos.length ? `Juntei ${lista(novos.map((x) => x.t))} às Compras.` : '', ja.length ? `${lista(ja.map((x) => x.t))} já ${ja.length > 1 ? 'estavam' : 'estava'} na lista.` : ''].filter(Boolean).join(' '), go: null };
}

// ---------- guardar com volta atrás ----------
const sinal = (stores) => window.dispatchEvent(new CustomEvent('fp-sync', { detail: { stores } }));
export async function comVolta(msg, fn) {
  const { notas, r } = await db.comNotas(fn); if (!notas.length) return r;
  const este = feito = { em: Date.now(), desfaz: async () => {
    if (feito === este) feito = null; let falta = 0; for (const x of [...notas].reverse()) if (!await db.repoe(x)) falta++;
    sinal([...new Set(notas.map((x) => x.store))]); window.dispatchEvent(new CustomEvent('fp-eventos'));
    return falta ? 'Desfiz o que pude. O que mudou entretanto ficou como está.' : 'Está anulado. Voltou tudo ao que era.';
  } };
  mostraAnular(msg, este.desfaz); return r;
}

// ---------- vários pedidos ----------
const IMP = String.raw`muda|apaga|cancela|desmarca|remarca|adia|antecipa|lembra[-\s]me|avisa[-\s]me|marca(?:-me)?|agenda|p[õo]e|mete|adiciona|acrescenta|junta|cria|anota|aponta|regista|coloca|compra|nova\s+tarefa|tarefa|tenho\s+de|gastei|paguei|recebi`;
const INF = String.raw`lembrar-me|marcar|agendar|p[ôo]r|meter|adicionar|acrescentar|juntar|criar|anotar|apontar|registar|colocar|comprar`;
// Outros pedidos que a Angel conhece, mas que não se fazem em conjunto.
const FORA = String.raw`diz[-\s]me|abre|mostra(?:-me)?|bebi|pesei|dormi|caminhei|come[çc]a|liga|desliga|procura|pesquisa|terminei|acabei|conta[-\s]me|escreve|sugere|recomenda|qual|quais|quem|quando|quantos?|quantas?|que\s+(?:tempo|horas)`;
const SEP = String.raw`(?:\s*[,;.]\s*(?:e\s+)?|\s+e\s+)(?:(?:depois|também|ainda)\s+)?`;
const SOLTO = String.raw`lembra[-\s]me|avisa[-\s]me|marca|p[õo]e|adiciona|acrescenta|nova\s+tarefa|gastei`;
const NOME = /(?:^|\s)(?:de|que|para|a|o|as|os|uma|um|não|nao|me|se|da|do|na|no|minha|e|cria|criar)$/i;
const ANTES = /^(?:lembra|avisa)[-\s]me\s+(?:disso\s+|também\s+)*(?=(?:(?:\d+|uma?|dois|duas|tr[eê]s|quatro|cinco|seis|dez|quinze|vinte|trinta|quarenta e cinco|meia)\s+(?:minutos?|min|horas?|dias?|semanas?)\s+antes|n[ao]\s+(?:v[ée]spera|dia\s+(?:antes|anterior))|de\s+v[ée]spera)(?:$|[\s,.;!?]))/i;

/** Corta a frase onde começa outro pedido. */
export function corta(o) {
  const inf = new RegExp(`^(?:${INF})\\s`, 'i').test(o), ini = `(?:${IMP}|${FORA}${inf ? '|' + INF : ''})`, cortes = [];
  for (const m of o.matchAll(new RegExp(`${SEP}(?=${ini}\\s)`, 'gi'))) if (m.index > 0) cortes.push([m.index, m.index + m[0].length]);
  for (const m of o.matchAll(new RegExp(`\\s+(?=(?:${SOLTO})\\s)`, 'gi'))) if (!NOME.test(o.slice(0, m.index).replace(/[,;.]+$/, '')) && !cortes.some(([a, b]) => m.index >= a && m.index < b)) cortes.push([m.index, m.index + m[0].length]);
  cortes.sort((a, b) => a[0] - b[0]); const r = []; let i = 0;
  for (const [a, b] of [...cortes, [o.length, o.length]]) { r.push({ t: o.slice(i, a), antes: r.length ? o.slice(r.at(-1).fim, i) : '', fim: a }); i = b; }
  return r;
}
// «dentista na terça às 15h e cabeleireiro na quinta às 10» com um só verbo: dois compromissos, se os dois tiverem dia (ou o primeiro dia e hora, e o segundo hora).
function reparte(t, L) {
  const r = []; let resto = t;
  for (const m of t.matchAll(/\s*,\s*(?:e\s+)?|\s+e\s+/gi)) {
    const a = resto.slice(0, resto.length - (t.length - m.index)), b = t.slice(m.index + m[0].length); if (!a) continue;
    const da = L.tiraData(a), ha = L.tiraIntervalo(da.rest), prox = b.split(/\s*,\s*|\s+e\s+(?!(?:meia|um quarto|\d|vinte|trinta|quarenta|quinze|dez|cinco)\b)/i)[0], dp = L.tiraData(prox), hp = L.tiraIntervalo(dp.rest);
    // «das 10 às 11 e das 15 às 16»: o mesmo compromisso a outra hora
    if (da.date && ha.start && hp.start && !hp.rest.trim() && /^(?:das|às)\s/i.test(b) && !/\b(entre|desde)\b/i.test(a)) { r.push(a); resto = 'outra ' + b; continue; }
    const nome = hp.rest.replace(/^(?:[oa]s?|uma?)\s+/i, '').trim(); if (!da.date || !(dp.date || ha.start && hp.start) || nome.length < 3 || /^(?:com|para|em|no|na|ao|às?|até|meia|\d)\b/i.test(nome) || /\b(das?|entre|desde)\s*$/i.test(ha.rest)) continue;
    r.push(a); resto = b;
  }
  return [...r, resto];
}
async function lePasso(t, L, data, primeiro) {
  if (/\b(di[aá]rio)\b/i.test(t) || /\bcomo feit[ao]\b/i.test(t)) return { fora: t };
  const c = lerCompras(t, L); if (c) return { resumo: `Compras: ${lista(c.map((x) => x.t))}`, faz: () => juntaCompras(c) };
  const mu = await lerMudar(t, L); if (mu) return mu.passos?.length === 1 ? mu.passos[0] : { fora: t };
  let m = L.eTarefa(t); if (m) return L.lerTarefa(m[1]);
  m = t.match(/^(gastei|paguei|recebi)\s+(.+)$/i); if (m) return (await L.lerMovimento(m[1], m[2])) || { fora: t };
  m = L.eLembrete(t) || t.match(/^avisa[-\s]me\s+(?:de\s|que\s|para\s)?(.*)$/i); if (m) return L.tiraIntervalo(m[1]).start ? L.lerEvento(m[1], data) : L.lerPostit(m[1], data);
  if (L.eAgenda(t)) return L.lerEvento(t, data);
  if (new RegExp(`^(?:${FORA})\\s`, 'i').test(t)) return { fora: t };
  if (primeiro && L.tiraIntervalo(t).start) return L.lerEvento(t.replace(/^tenho\s+/i, ''), data);
  return null;
}
/** { passos: [{resumo, faz}], fora: [frases] } ou null quando a frase tem um só pedido. */
export async function lerVarios(o, L) {
  const pedacos = []; // junta os cortes que afinal não começam nenhum pedido
  for (const p of corta(o)) { const ant = pedacos.at(-1); if (ant && !ANTES.test(p.t) && !await lePasso(p.t, L, null, false)) ant.t += p.antes + p.t; else pedacos.push({ t: p.t }); }
  const frases = [];
  for (const { t } of pedacos) {
    const ant = frases.at(-1), a = t.match(ANTES), quando = a && t.slice(a[0].length).trim();
    if (a && ant?.agenda && !ant.antes) {
      const h = L.tiraIntervalo(quando); // «na véspera às 20h»: o aviso passa a ser um lembrete próprio, a essa hora
      if (h.start) frases.push({ aviso: ant, dias: /^\S+\s+semana/i.test(quando) ? 7 : +(quando.match(/^(\d+)\s+dias/i)?.[1]) || (/^dois\s+dias/i.test(quando) ? 2 : 1), hora: h.start, antes: true }); else { ant.t += ', lembra-me ' + quando; ant.antes = true; } continue;
    }
    const verbo = t.match(/^(?:marca(?:r|-me)?|agenda(?:r)?|lembra[-\s]me(?:\s+de)?|nova\s+tarefa)\s+/i)?.[0] || '', compras = lerCompras(t, L), agenda = !compras && !L.eTarefa(t) && (L.eAgenda(t) || L.eLembrete(t) || !!L.tiraIntervalo(t).start);
    if (compras) { frases.push({ t }); continue; }
    // «gastei 12 euros no almoço e 5 no café»
    if (/^(gastei|paguei|recebi)\s/i.test(t)) { t.split(/(?<=\s(?:n[oa]s?|em|d[eoa]s?|com|para)\s.+)(?:\s*,\s*|\s+e\s+)(?=\d+(?:[.,]\d+)?\s*(?:€|euros?)?\s+(?:n[oa]s?|em|d[eoa]s?|com|para)\s)/i).forEach((x, i) => frases.push({ t: i ? t.split(' ')[0] + ' ' + x : x })); continue; }
    reparte(t, L).forEach((x, i) => frases.push({ t: i ? verbo + x.replace(/^de\s+/i, '') : x, agenda: !!agenda }));
  }
  const passos = [], fora = []; let data = null;
  for (const [i, f] of frases.entries()) {
    if (f.aviso) { const e = f.aviso.lido?.ev; if (!e) continue; const d = L.addDays(f.aviso.lido.date, -f.dias), p = L.lerEvento('marca aviso', d); passos.push(p); Object.assign(p.ev, { title: `Lembrar: ${e.title}`, start: f.hora, allDay: false, remind: 0 }); p.resumo = `Lembrete de ${e.title}, ${L.nice(d)} às ${f.hora}`; continue; }
    const p = await lePasso(f.t, L, data, i === 0); f.lido = p;
    if (!p || p.fora || p.erro) { fora.push(f.t); continue; }
    if (p.ev && /^outr[oa]$/i.test(p.ev.title)) { const x = frases.slice(0, i).reverse().find((y) => y.lido?.ev)?.lido.ev.title; if (x) { p.resumo = p.resumo.replace(p.ev.title, x); p.ev.title = x; } }
    if (p.date && f.agenda) data = p.date; passos.push(p);
  }
  return passos.length && passos.length + fora.length > 1 ? { passos, fora } : null;
}

function mostra(ini = '') {
  const { passos, fora } = espera, k = passos.length, nota = fora.length ? ` ${lista(fora.map((x) => `«${x.trim()}»`))} fica de fora: pede-me isso à parte.` : '';
  const pt = (s) => s.replace(/[.]*$/, '.');
  return { text: `${ini}${k === 1 ? 'Percebi isto' : `Percebi ${k} coisas`}. ${passos.map((p, i) => (k > 1 ? `${i + 1}: ` : '') + pt(p.resumo)).join(' ')}${nota} Faço?`, curto: `${ini}${k === 1 ? 'Faço isto?' : `São ${k} coisas. Faço tudo?`}${nota}`, espera: true, go: null,
    links: [...passos.map((p, i) => ({ passo: pt(p.resumo), b: k > 1 ? [{ i: 'x', q: `tira a ${i + 1}`, l: `Tirar: ${p.resumo}` }] : [] })), { t: 'Não', q: 'não' }, { t: k === 1 ? 'Sim, faz' : 'Sim, faz tudo', q: 'sim', forte: true }] };
}
const ORD = [/\b(1|um|uma|primeir[oa])\b/, /\b(2|dois|duas|segund[oa])\b/, /\b(3|tres|terceir[oa])\b/, /\b(4|quatro|quart[oa])\b/, /\b(5|cinco|quint[oa])\b/, /\b(6|seis|sext[oa])\b/];

const NAO = /^(nao|cancela|esquece|deixa|para|nada|nenhum|nenhuma)( (faz|facas|quero|isso|estar|la|nada|tudo|obrigad[oa]|angel))*$/;
// «a primeira», «2», «só quinta», «a do Rui»: qual das opções mostradas.
function qual(n, ts) {
  const r = ts.map((t) => simples(t)), igual = r.indexOf(simples(n)); if (igual >= 0) return igual;
  const s = r.findIndex((t) => t.endsWith('os seguintes')); if (s >= 0) { if (/\b(todos|todas|tudo|sempre|seguintes|diante|serie)\b/.test(n)) return s; if (/^(so|apenas)\b|\b(esse|este|desta|essa) (dia|vez)\b/.test(n)) return 1 - s; }
  const w = n.replace(/^(?:e |quero )?(?:[oa]s? )?/, ''), so = w.split(' ').length <= 2;
  if (so) { const i = ORD.findIndex((x) => x.test(w)); if (i >= 0 && !/\b(segunda|quarta|quinta|sexta) feira\b/.test(w)) return i < ts.length ? i : -1; }
  const ps = w.split(' ').filter((x) => x.length > 2 || /^\d+$/.test(x)), c = r.map((t, i) => [ps.length && ps.every((x) => t.split(/[^a-z0-9]+/).some((y) => y === x || x.length > 3 && y.startsWith(x))), i]).filter((x) => x[0]); return c.length === 1 ? c[0][1] : -1;
}
/** O que vg-mudar.js percebeu: passos para confirmar, uma pergunta com opções, ou só uma resposta. */
async function pergunta(r, ja) {
  if (!r) return null;
  if (r.passos) {
    if (ja && r.passos.length === 1) { await comVolta('Feito', () => r.passos[0].faz()); return { text: `Está feito: ${r.passos[0].feito || r.passos[0].resumo} Se te enganaste, diz «anula».`, curto: 'Está feito. Se te enganaste, diz «anula».', go: null }; }
    espera = { em: Date.now(), passos: r.passos, fora: [] }; return mostra(r.nota ? r.nota + ' ' : '');
  }
  if (r.escolha) { espera = { em: Date.now(), escolha: r.escolha }; return { text: `${r.text} ${r.escolha.map((x, i) => `${i + 1}: ${x.t}.`).join(' ')}`, curto: r.text, espera: true, go: null, links: [...r.escolha.map((x, i) => ({ t: x.t, q: 'a ' + (i + 1), forte: x.forte })), { t: r.nao || 'Nenhum', q: 'não' }] }; }
  return { go: null, ...r };
}

/** Resposta da Angel, ou null se a frase tiver um só pedido (e não for para as Compras). */
export async function falaVarios(o, L) {
  const n = L.norm(o), p = espera && Date.now() - espera.em < VALE ? espera : null; espera = null;
  if (p && p.escolha && NAO.test(n)) return { text: 'Está bem, não fiz nada.', go: null };
  if (p && p.passos) {
    if (/^(sim|faz|fazer|ser|avanca|avancar|ok|okay|pode ser|certo|confirmo|claro|esta (bem|certo)|forca|bora|isso|exato|perfeito|vai|podes)( (sim|faz|isso|tudo|angel|podes|fazer|avancar|avanca|por favor|mesmo|certo))*$/.test(n)) {
      const mal = []; await comVolta(p.passos.length === 1 ? 'Feito' : `${p.passos.length} coisas feitas`, async () => { for (const x of p.passos) try { await x.faz(); } catch (e) { mal.push(x.resumo); } });
      return { text: mal.length ? `Não consegui guardar: ${lista(mal)}. ${mal.length < p.passos.length ? 'O resto ficou feito.' : ''}` : `${p.passos.length === 1 ? 'Está feito.' : `Fiz as ${p.passos.length} coisas.`} Se te enganaste, diz «anula».`, go: null };
    }
    if (NAO.test(n)) return { text: 'Está bem, não fiz nada.', go: null };
    const t = n.match(/^(?:tira|sem|menos|exceto|nao facas|retira|apaga)\s+(.+)$/);
    if (t) {
      let i = ORD.findIndex((r) => r.test(t[1])); if (/\bultim[oa]\b/.test(t[1])) i = p.passos.length - 1;
      if (i < 0) { const w = t[1].replace(/^(?:[oa]s?) /, ''); const q = p.passos.map((x, j) => [L.norm(x.resumo).includes(w), j]).filter((x) => x[0]); if (q.length === 1) i = q[0][1]; }
      espera = { ...p, em: Date.now() }; if (i < 0 || i >= p.passos.length) return { ...mostra(), text: 'Não percebi qual tirar. Diz o número, ou toca na cruz.' };
      espera.passos = p.passos.filter((_, j) => j !== i); if (!espera.passos.length) { espera = null; return { text: 'Está bem, não fiz nada.', go: null }; } return mostra('Tirei. ');
    }
  }
  if (p && p.escolha) {
    const i = qual(n, p.escolha.map((x) => x.t)); if (i >= 0) return pergunta(await p.escolha[i].segue(), true);
  }
  if (feito && Date.now() - feito.em < 6e5 && /^(anula|desfaz|enganei-me|engano)( (isso|isto|tudo|o ultimo|as compras))?$/.test(n)) { const { ultimoCorpo } = await import('./vg-corpo.js'); if (ultimoCorpo() < feito.em) return { text: await feito.desfaz(), go: null }; }
  if (new RegExp(`^${JUNTA}\\s.*\\bdi[aá]rio\\b`, 'i').test(o) && corta(o).length < 2) return { text: 'O Diário é só teu, e nele só escreves tu. Abre-o e escreve lá.', go: null };
  // «amanhã às 8, lembra-me de…»: o dia e a hora ditos antes do pedido passam para o fim.
  const c = corta(o), d0 = c.length > 1 && L.tiraOpcoes(c[0].t), r0 = d0 && L.tiraIntervalo(L.tiraData(d0.rest).rest).rest;
  if (d0 && !r0.replace(/[\s,.]|\be\b/g, '')) { o = c[1].t + ' ' + c[0].t + c.slice(2).map((x) => x.antes + x.t).join(''); if (corta(o).length < 2) { const x = await lePasso(o, L, null, true); if (x?.faz) return x.faz(); } }
  // Não acaba em pergunta e tem mais de um verbo de pedido: vale a pena ler tudo.
  if (corta(o).length > 1 || /\s(e|,)\s|,\s/.test(o) && (L.eAgenda(o) || L.eLembrete(o) || L.eTarefa(o) || /^(gastei|paguei|recebi)\s/i.test(o))) { const v = await lerVarios(o, L); if (v) { espera = { em: Date.now(), ...v }; return mostra(); } }
  return (await falaCompras(o, L)) || pergunta(await lerMudar(o, L));
}
