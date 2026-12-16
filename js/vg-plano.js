// Planear uma viagem por orçamento, só com fontes gratuitas:
// - custos médios por destino (tabela abaixo: estimativas de 2026, em euros, para comparar e planear; os preços reais variam)
// - Wikivoyage (en): onde ficar, o que visitar e onde comer, por escalão de preço (Budget / Mid-range / Splurge)
// - Tradutor do Chrome (se existir) para pôr as descrições em português
// O plano cabe no orçamento com 10% de folga para imprevistos.

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const eur = (n) => (Number(n) || 0).toLocaleString('pt-PT', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
const MES3 = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const SEM = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const dkey = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const fromKey = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };

// [nome pt, país, nome no Wikivoyage, dormida/noite quarto duplo [económico, médio, conforto], comida/pessoa/dia [e,m,c], transporte local/pessoa/dia, visitas/pessoa/dia, viagem ida e volta desde Lisboa/pessoa]
export const DESTINOS = [
  ['Porto', 'Portugal', 'Porto', [60, 100, 180], [22, 38, 70], 5, 12, 40],
  ['Lagos', 'Portugal', 'Lagos (Portugal)', [60, 110, 200], [25, 40, 75], 6, 10, 40],
  ['Funchal', 'Portugal', 'Funchal', [60, 100, 190], [25, 40, 75], 6, 10, 120],
  ['Ponta Delgada', 'Portugal', 'Ponta Delgada', [55, 90, 170], [22, 38, 70], 8, 10, 120],
  ['Madrid', 'Espanha', 'Madrid', [70, 120, 220], [30, 50, 90], 6, 15, 90],
  ['Barcelona', 'Espanha', 'Barcelona', [80, 140, 260], [35, 55, 100], 8, 25, 100],
  ['Sevilha', 'Espanha', 'Seville', [60, 100, 180], [25, 45, 80], 4, 15, 60],
  ['Palma de Maiorca', 'Espanha', 'Palma de Mallorca', [80, 140, 260], [30, 50, 90], 6, 15, 130],
  ['Tenerife', 'Espanha', 'Santa Cruz de Tenerife', [70, 120, 220], [25, 45, 80], 7, 10, 150],
  ['Paris', 'França', 'Paris', [100, 170, 320], [40, 65, 120], 9, 25, 130],
  ['Nice', 'França', 'Nice', [90, 150, 280], [35, 60, 110], 6, 15, 160],
  ['Londres', 'Reino Unido', 'London', [110, 190, 350], [40, 70, 130], 12, 25, 140],
  ['Edimburgo', 'Reino Unido', 'Edinburgh', [100, 170, 300], [40, 60, 110], 6, 20, 160],
  ['Dublin', 'Irlanda', 'Dublin', [110, 180, 320], [40, 65, 120], 8, 20, 150],
  ['Roma', 'Itália', 'Rome', [80, 140, 260], [35, 55, 100], 7, 25, 150],
  ['Florença', 'Itália', 'Florence', [80, 140, 260], [35, 55, 100], 4, 25, 160],
  ['Veneza', 'Itália', 'Venice', [100, 170, 320], [40, 65, 120], 10, 20, 160],
  ['Milão', 'Itália', 'Milan', [90, 150, 280], [35, 60, 110], 7, 15, 120],
  ['Nápoles', 'Itália', 'Naples', [60, 100, 190], [25, 45, 80], 5, 15, 150],
  ['Amesterdão', 'Países Baixos', 'Amsterdam', [110, 180, 330], [40, 65, 120], 9, 25, 140],
  ['Bruxelas', 'Bélgica', 'Brussels', [80, 130, 230], [35, 55, 100], 7, 15, 130],
  ['Berlim', 'Alemanha', 'Berlin', [70, 120, 220], [30, 50, 90], 9, 15, 140],
  ['Munique', 'Alemanha', 'Munich', [90, 150, 270], [35, 55, 100], 9, 15, 160],
  ['Viena', 'Áustria', 'Vienna', [80, 130, 240], [35, 55, 100], 8, 20, 170],
  ['Praga', 'Chéquia', 'Prague', [55, 95, 180], [25, 40, 70], 5, 15, 160],
  ['Budapeste', 'Hungria', 'Budapest', [50, 85, 160], [22, 38, 65], 5, 15, 170],
  ['Cracóvia', 'Polónia', 'Kraków', [45, 75, 140], [20, 32, 55], 4, 10, 170],
  ['Copenhaga', 'Dinamarca', 'Copenhagen', [110, 180, 320], [45, 75, 130], 10, 20, 180],
  ['Estocolmo', 'Suécia', 'Stockholm', [100, 160, 290], [40, 70, 120], 10, 20, 200],
  ['Zurique', 'Suíça', 'Zürich', [140, 220, 400], [50, 85, 150], 10, 20, 180],
  ['Atenas', 'Grécia', 'Athens', [55, 95, 180], [25, 40, 75], 5, 20, 200],
  ['La Valeta', 'Malta', 'Valletta', [70, 120, 220], [28, 45, 80], 4, 15, 160],
  ['Dubrovnik', 'Croácia', 'Dubrovnik', [80, 140, 260], [30, 50, 90], 5, 20, 220],
  ['Istambul', 'Turquia', 'Istanbul', [45, 80, 160], [18, 32, 60], 4, 20, 220],
  ['Marraquexe', 'Marrocos', 'Marrakech', [40, 75, 160], [15, 28, 55], 5, 10, 120],
  ['Reiquiavique', 'Islândia', 'Reykjavík', [140, 220, 380], [50, 85, 150], 10, 30, 300],
  ['Sal', 'Cabo Verde', 'Sal (Cape Verde)', [50, 90, 180], [20, 35, 65], 5, 10, 350],
  ['Dubai', 'Emirados Árabes Unidos', 'Dubai', [80, 150, 300], [30, 55, 110], 8, 30, 550],
  ['Nova Iorque', 'Estados Unidos', 'New York City', [150, 250, 450], [45, 75, 140], 10, 35, 550],
  ['Rio de Janeiro', 'Brasil', 'Rio de Janeiro', [50, 90, 180], [20, 35, 65], 5, 15, 750],
  ['Banguecoque', 'Tailândia', 'Bangkok', [30, 60, 130], [12, 22, 45], 4, 10, 750],
  ['Tóquio', 'Japão', 'Tokyo', [70, 130, 260], [25, 45, 90], 8, 20, 1000]
];
const ESC = ['Económico', 'Médio', 'Conforto'];
const WV_ESC = [/budget|cheap/i, /mid-?range|moderate/i, /splurge|upscale|luxury/i];
const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
export const destinoDe = (nome) => DESTINOS.find((d) => norm(d[0]) === norm(nome) || norm(d[2]) === norm(nome));

// ---------- cálculo ----------
export function calcula(d, { orcamento, dias, pessoas, comViagem }) {
  const noites = Math.max(1, dias - 1); const quartos = Math.ceil(pessoas / 2);
  const custo = (eh, ec) => {
    const p = { viagem: comViagem ? d[7] * pessoas : 0, dormida: noites * quartos * d[3][eh], comida: dias * pessoas * d[4][ec], transporte: dias * pessoas * d[5], visitas: dias * pessoas * d[6] };
    p.total = p.viagem + p.dormida + p.comida + p.transporte + p.visitas; return p;
  };
  const opcoes = [];
  for (let eh = 0; eh < 3; eh++) for (let ec = 0; ec < 3; ec++) if (Math.abs(eh - ec) <= 1) opcoes.push({ eh, ec, ...custo(eh, ec) });
  opcoes.sort((a, b) => b.total - a.total);
  const limite = orcamento * 0.9;
  const cabe = opcoes.find((o) => o.total <= limite);
  const minimo = opcoes[opcoes.length - 1];
  return { noites, quartos, cabe, minimo, folga: cabe ? orcamento - cabe.total : 0, falta: cabe ? 0 : Math.ceil(minimo.total / 0.9 - orcamento) };
}
// Destinos que cabem no orçamento (mais confortáveis primeiro).
export function sugestoes(f) {
  return DESTINOS.map((d) => ({ d, r: calcula(d, f) })).filter((x) => x.r.cabe).sort((a, b) => (b.r.cabe.eh + b.r.cabe.ec) - (a.r.cabe.eh + a.r.cabe.ec) || a.r.cabe.total - b.r.cabe.total);
}

// ---------- Wikivoyage ----------
const WV = 'https://en.wikivoyage.org/w/api.php?format=json&origin=*&';
function cacheGet(k, ttl) { try { const c = JSON.parse(localStorage.getItem(k) || 'null'); if (c && Date.now() - c.t < ttl) return c.d; } catch { /* nada */ } return undefined; }
function cacheSet(k, d) { try { localStorage.setItem(k, JSON.stringify({ t: Date.now(), d })); } catch { /* cheio */ } }
async function wikitext(titulo) {
  const r = await fetch(WV + 'action=parse&prop=wikitext&redirects=1&page=' + encodeURIComponent(titulo));
  if (!r.ok) throw new Error('rede'); const j = await r.json(); if (j.error) return null;
  return { titulo: j.parse.title, texto: j.parse.wikitext['*'] || '' };
}
async function procuraTitulo(q) {
  const r = await fetch(WV + 'action=query&list=search&srlimit=1&srsearch=' + encodeURIComponent(q)); if (!r.ok) return null;
  return (await r.json()).query?.search?.[0]?.title || null;
}
// Lê as fichas {{see|...}}, {{eat|...}}, etc., com a secção e o escalão de preço onde aparecem.
export function lerFichas(texto) {
  const out = []; let sec = '', sub = ''; let i = 0;
  const linhas = /^(={2,4})\s*([^=]+?)\s*\1\s*$/gm; const cabec = []; let m;
  while ((m = linhas.exec(texto))) cabec.push({ pos: m.index, nivel: m[1].length, t: m[2].trim() });
  let h = 0;
  const re = /\{\{\s*(see|do|eat|drink|sleep|buy|listing)\s*\|/gi;
  while ((m = re.exec(texto))) {
    while (h < cabec.length && cabec[h].pos < m.index) { if (cabec[h].nivel === 2) { sec = cabec[h].t; sub = ''; } else sub = cabec[h].t; h++; }
    // encontra o fecho, contando chavetas e parênteses rectos
    let dep = 0, j = m.index; for (; j < texto.length - 1; j++) { const c2 = texto.slice(j, j + 2); if (c2 === '{{' || c2 === '[[') { dep++; j++; } else if (c2 === '}}' || c2 === ']]') { dep--; j++; if (dep === 0) break; } }
    const corpo = texto.slice(m.index + 2, j - 1); i = j;
    const partes = []; let d2 = 0, ini = 0;
    for (let k = 0; k < corpo.length; k++) { const c2 = corpo.slice(k, k + 2); if (c2 === '{{' || c2 === '[[') { d2++; k++; } else if (c2 === '}}' || c2 === ']]') { d2--; k++; } else if (corpo[k] === '|' && d2 === 0) { partes.push(corpo.slice(ini, k)); ini = k + 1; } }
    partes.push(corpo.slice(ini));
    const tipo0 = partes.shift().trim().toLowerCase(); const p = {};
    for (const x of partes) { const e = x.indexOf('='); if (e > 0) p[x.slice(0, e).trim().toLowerCase()] = x.slice(e + 1).trim(); }
    const tipo = tipo0 === 'listing' ? (p.type || '').toLowerCase() || secTipo(sec) : tipo0;
    if (!p.name) continue;
    out.push({ tipo, sec, sub, nome: limpaWiki(p.name), preco: limpaWiki(p.price || ''), morada: limpaWiki(p.address || ''), lat: Number(p.lat) || null, lon: Number(p.long || p.lon) || null, horas: limpaWiki(p.hours || ''), url: /^https?:\/\//.test(p.url || '') ? p.url : '', texto: limpaWiki(p.content || p.description || '').slice(0, 260) });
  }
  void i; return out;
}
const secTipo = (s) => (/see/i.test(s) ? 'see' : /^do/i.test(s) ? 'do' : /eat/i.test(s) ? 'eat' : /drink/i.test(s) ? 'drink' : /sleep/i.test(s) ? 'sleep' : '');
const limpaWiki = (s) => String(s).replace(/\{\{[^{}]*\}\}/g, '').replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1').replace(/\[https?:\/\/\S+\s([^\]]+)\]/g, '$1').replace(/'{2,}/g, '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
const escalao = (f) => { const t = f.sub || ''; for (let k = 0; k < 3; k++) if (WV_ESC[k].test(t)) return k; return -1; };

export async function guiaDe(destino) {
  const d = destinoDe(destino); const titulo0 = d ? d[2] : destino;
  const k = 'fp-wv:' + titulo0; const c = cacheGet(k, 14 * 864e5); if (c !== undefined) return c;
  let pg = await wikitext(titulo0); if (!pg) { const t = await procuraTitulo(titulo0); if (t) pg = await wikitext(t); }
  if (!pg) { cacheSet(k, null); return null; }
  let fichas = lerFichas(pg.texto);
  // Cidades grandes: as fichas estão nos bairros (ex.: Rome/Old Rome).
  if (fichas.filter((f) => f.tipo === 'see' || f.tipo === 'do').length < 6) {
    const re = new RegExp('\\[\\[(' + pg.titulo.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\/[^\\]|]+)', 'g'); const bairros = [...new Set([...pg.texto.matchAll(re)].map((x) => x[1]))].slice(0, 5);
    for (const b of bairros) { try { const sp = await wikitext(b); if (sp) fichas = fichas.concat(lerFichas(sp.texto).map((f) => ({ ...f, bairro: b.split('/').pop() }))); } catch { /* segue */ } }
  }
  const out = { titulo: pg.titulo, url: 'https://en.wikivoyage.org/wiki/' + encodeURIComponent(pg.titulo.replace(/ /g, '_')), fichas };
  cacheSet(k, out); return out;
}

// Tradução para português (Tradutor do Chrome), quando existe. Sem ele, as descrições não aparecem.
let tradutor = null;
export async function traduz(textos) {
  try {
    if (!('Translator' in self)) return null;
    if (!tradutor) { const a = await self.Translator.availability({ sourceLanguage: 'en', targetLanguage: 'pt' }); if (a === 'unavailable') return null; tradutor = await self.Translator.create({ sourceLanguage: 'en', targetLanguage: 'pt' }); }
    const out = []; for (const t of textos) out.push(t ? await tradutor.translate(t) : ''); return out;
  } catch { return null; }
}

// ---------- plano dia a dia ----------
const dist = (a, b) => Math.hypot((a.lat - b.lat), (a.lon - b.lon) * Math.cos(a.lat * Math.PI / 180));
export function montaPlano(guia, r, dias) {
  const fs = guia?.fichas || [];
  const nivel = (f, alvo) => { const e = escalao(f); return e === -1 ? 9 : Math.abs(e - alvo); };
  const visitas = fs.filter((f) => f.tipo === 'see' || f.tipo === 'do');
  const gratis = (f) => /free|gr[aá]tis|no charge/i.test(f.preco);
  // prioriza visitas com coordenadas e com descrição
  visitas.sort((a, b) => (b.lat ? 1 : 0) - (a.lat ? 1 : 0) || (b.texto.length > 40 ? 1 : 0) - (a.texto.length > 40 ? 1 : 0));
  const escolha = visitas.slice(0, dias * 3);
  // fica só com o escalão certo (e o vizinho) quando há sugestões suficientes
  const filtra = (l, alvo, min) => { const bons = l.filter((f) => nivel(f, alvo) === 0); if (bons.length >= min) return bons; const perto1 = l.filter((f) => nivel(f, alvo) <= 1); if (perto1.length >= min) return perto1.sort((a, b) => nivel(a, alvo) - nivel(b, alvo)); return l.slice().sort((a, b) => nivel(a, alvo) - nivel(b, alvo)); };
  const comer = filtra(fs.filter((f) => f.tipo === 'eat'), r.ec, Math.min(dias * 2, 4));
  const dormir = filtra(fs.filter((f) => f.tipo === 'sleep'), r.eh, 2);
  // agrupa as visitas por zona: uma zona por dia
  const com = escolha.filter((f) => f.lat); const sem = escolha.filter((f) => !f.lat);
  const grupos = Array.from({ length: dias }, () => []);
  if (com.length) {
    const sementes = [com[0]]; while (sementes.length < Math.min(dias, com.length)) { let melhor = null, md = -1; for (const f of com) { const dd = Math.min(...sementes.map((s) => dist(s, f))); if (dd > md) { md = dd; melhor = f; } } sementes.push(melhor); }
    for (const f of com) { let gi = 0, md = Infinity; sementes.forEach((s, i) => { const dd = dist(s, f); if (dd < md && grupos[i].length < 3) { md = dd; gi = i; } }); if (grupos[gi].length < 3) grupos[gi].push(f); else sem.push(f); }
  }
  for (const f of sem) { const g = grupos.reduce((a, b, i) => (b.length < grupos[a].length ? i : a), 0); if (grupos[g].length < 3) grupos[g].push(f); }
  const usados = new Set();
  const perto = (centro, lista) => { const l = lista.filter((f) => !usados.has(f.nome)); if (!l.length) return null; const c = centro && l.some((f) => f.lat) ? l.filter((f) => f.lat).sort((a, b) => dist(a, centro) - dist(b, centro))[0] : l[0]; usados.add(c.nome); return c; };
  const plano = grupos.map((g, i) => {
    const ctr = g.filter((f) => f.lat).length ? { lat: g.filter((f) => f.lat).reduce((a, f) => a + f.lat, 0) / g.filter((f) => f.lat).length, lon: g.filter((f) => f.lat).reduce((a, f) => a + f.lon, 0) / g.filter((f) => f.lat).length } : null;
    const itens = []; const horas = ['10:00', '15:00', '17:30'];
    g.forEach((f, k) => itens.push({ hora: horas[k], tipo: 'visita', f }));
    const almoco = perto(ctr, comer); if (almoco) itens.push({ hora: '13:00', tipo: 'comida', f: almoco });
    const jantar = perto(ctr, comer); if (jantar) itens.push({ hora: '20:30', tipo: 'comida', f: jantar });
    if (i === 0) itens.push({ hora: '', tipo: 'dormida', f: { nome: 'Check-in no alojamento' } });
    itens.sort((a, b) => String(a.hora || '00').localeCompare(String(b.hora || '00')));
    return { dia: i + 1, itens };
  });
  return { plano, dormir: dormir.slice(0, 6), comer: comer.slice(0, 9), visitas: visitas.slice(0, 12), gratis: visitas.filter(gratis).length };
}

// ---------- ligações úteis (sem dados pessoais) ----------
export const linkVoos = (dest, ida, volta) => 'https://www.google.com/travel/flights?hl=pt-PT&q=' + encodeURIComponent(`voos Lisboa para ${dest}${ida ? ' ' + ida : ''}${volta ? ' a ' + volta : ''}`);
export const linkAlojamento = (dest, ida, volta, pessoas) => `https://www.booking.com/searchresults.pt-pt.html?ss=${encodeURIComponent(dest)}&group_adults=${pessoas}&no_rooms=${Math.ceil(pessoas / 2)}${ida ? `&checkin=${ida}&checkout=${volta}` : ''}`;
export const linkMapa = (f, dest) => 'https://www.google.com/maps/search/' + encodeURIComponent(f.lat ? `${f.lat},${f.lon}` : `${f.nome}, ${f.morada || ''} ${dest}`);
export const diaTxt = (k) => { const D = fromKey(k); return `${SEM[D.getDay()]} ${D.getDate()} ${MES3[D.getMonth()]}`; };
export { esc, eur, ESC, dkey, fromKey };
