// Fichas grandes de pessoas (atores, atrizes, realizadores) e de obras (filmes e séries), grátis e sem chave:
// Wikidata (datos, prémios, filmografia com ID do IMDb), Wikipedia (foto e biografia), Cinemeta (cartazes, notas,
// elenco, trailer), MusicBrainz (banda sonora). Tradução para português com o tradutor do Chrome, quando existe.
const META = 'https://v3-cinemeta.strem.io';
const WD = 'https://www.wikidata.org/w/api.php';
const SPARQL = 'https://query.wikidata.org/sparql';
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const url = (u) => (typeof u === 'string' && /^https:\/\/[^\s"'()<>\\]+$/.test(u) ? u : '');
const posterDe = (id) => (/^tt\d+$/.test(id) ? `https://images.metahub.space/poster/medium/${id}/img` : '');
const MES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const num1 = (n) => Number(n || 0).toLocaleString('pt-PT', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const anoN = (y) => parseInt(String(y || ''), 10) || 0;
const GEN = { Action: 'Ação', Adventure: 'Aventura', Animation: 'Animação', Biography: 'Biografia', Comedy: 'Comédia', Crime: 'Crime', Documentary: 'Documentário', Drama: 'Drama', Family: 'Família', Fantasy: 'Fantasia', History: 'História', Horror: 'Terror', Music: 'Música', Musical: 'Musical', Mystery: 'Mistério', Romance: 'Romance', 'Sci-Fi': 'Ficção científica', Sport: 'Desporto', Thriller: 'Thriller', War: 'Guerra', Western: 'Western' };
const gen = (g) => GEN[g] || g;
const PAIS = { 'United States': 'Estados Unidos', USA: 'Estados Unidos', 'United Kingdom': 'Reino Unido', UK: 'Reino Unido', France: 'França', Germany: 'Alemanha', Spain: 'Espanha', Italy: 'Itália', Portugal: 'Portugal', Canada: 'Canadá', Australia: 'Austrália', Japan: 'Japão', 'South Korea': 'Coreia do Sul', Korea: 'Coreia do Sul', Brazil: 'Brasil', Mexico: 'México', Ireland: 'Irlanda', Sweden: 'Suécia', Denmark: 'Dinamarca', Norway: 'Noruega', Belgium: 'Bélgica', Netherlands: 'Países Baixos', India: 'Índia', China: 'China', Argentina: 'Argentina', 'New Zealand': 'Nova Zelândia' };
const pais = (t) => String(t || '').split(/,\s*/).map((x) => PAIS[x] || x).join(', ');

// ---------- pequenas ajudas ----------
async function getJSON(u, horas = 24, opts) {
  const k = 'fp-svp:' + u;
  try { const c = JSON.parse(sessionStorage.getItem(k) || 'null'); if (c && Date.now() - c.t < horas * 3600e3) return c.d; } catch (e) { /* sem cache */ }
  const r = await fetch(u, opts || { headers: { Accept: 'application/json' } });
  if (!r.ok) throw new Error('rede');
  const d = await r.json();
  try { const s = JSON.stringify({ t: Date.now(), d }); if (s.length < 400000) sessionStorage.setItem(k, s); } catch (e) { /* cheio */ }
  return d;
}
let tradutor = null;
export async function traduz(t) {
  if (!t || !('Translator' in self)) return null;
  try {
    if (!tradutor) { const a = await self.Translator.availability({ sourceLanguage: 'en', targetLanguage: 'pt' }); if (a === 'unavailable') return null; tradutor = await self.Translator.create({ sourceLanguage: 'en', targetLanguage: 'pt' }); }
    return await tradutor.translate(t);
  } catch (e) { return null; }
}
// Nota, géneros e ano de uma obra (Cinemeta), guardados em pequeno durante 30 dias.
async function notaDe(type, id) {
  const k = 'fp-cm:' + id;
  try { const c = JSON.parse(localStorage.getItem(k) || 'null'); if (c && Date.now() - c.t < 30 * 864e5) return c; } catch (e) { /* sem cache */ }
  const r = await fetch(`${META}/meta/${type}/${id}.json`); if (!r.ok) throw new Error('rede');
  const m = (await r.json()).meta || {};
  const c = { t: Date.now(), r: parseFloat(m.imdbRating) || 0, g: (m.genres || m.genre || []).slice(0, 3), p: url(m.poster) };
  try { localStorage.setItem(k, JSON.stringify(c)); } catch (e) { /* cheio */ }
  return c;
}

// Foto principal da Wikipedia (miniatura), já usada nas listas.
const PROF = /actor|actress|director|film|television|comedian|producer|screenwriter|filmmaker|model|singer|rapper|musician/i;
export async function fotoDe(nome) {
  const k = 'fp-wp-foto2:' + nome;
  try { const c = JSON.parse(localStorage.getItem(k) || 'null'); if (c && Date.now() - c.t < 30 * 864e5) return c.u; } catch (e) { /* sem cache */ }
  let u = '';
  for (const t of [nome, nome + ' (actor)', nome + ' (actress)', nome + ' (director)']) {
    try {
      const r = await fetch('https://en.wikipedia.org/api/rest_v1/page/summary/' + encodeURIComponent(t.replace(/ /g, '_')));
      if (!r.ok) continue;
      const d = await r.json();
      if (d.type === 'disambiguation' || !PROF.test((d.description || '') + ' ' + (d.extract || '').slice(0, 200))) continue;
      u = url(d.thumbnail?.source || ''); if (u) u = u.replace(/\/\d+px-/, '/330px-'); break;
    } catch (e) { return ''; }
  }
  try { localStorage.setItem(k, JSON.stringify({ t: Date.now(), u })); } catch (e) { /* cheio */ }
  return u;
}
export function fotosPessoas(root) {
  root.querySelectorAll('[data-pessoa]:not(.tem)').forEach((el) => {
    el.classList.add('tem');
    fotoDe(el.dataset.pessoa).then((u) => { if (!u || !el.isConnected) return; const im = new Image(); im.alt = ''; im.referrerPolicy = 'no-referrer'; im.onload = () => { el.classList.add('com-foto'); el.prepend(im); }; im.onerror = () => { if (im.src !== u.replace('/330px-', '/250px-')) im.src = u.replace('/330px-', '/250px-'); }; im.src = u; });
  });
}

// ---------- Wikidata ----------
async function achaPessoa(nome) {
  const d = await getJSON(`${WD}?action=wbsearchentities&search=${encodeURIComponent(nome)}&language=en&type=item&limit=10&format=json&origin=*`, 72);
  const p = (d.search || []).find((x) => /actor|actress|director|filmmaker|comedian|screenwriter|producer|presenter|singer/i.test(x.description || ''));
  return p ? p.id : null;
}
const claims = (e, p) => (e?.claims?.[p] || []).filter((c) => c.mainsnak?.datavalue);
const val = (c) => c.mainsnak.datavalue.value;
const dataWD = (t) => { const m = /^\+?(-?\d+)-(\d\d)-(\d\d)/.exec(t?.time || ''); if (!m) return null; return { y: +m[1], m: +m[2], d: +m[3], prec: t.precision }; };
const fmtData = (x) => (!x ? '' : x.prec >= 11 && x.m && x.d ? `${x.d} de ${MES[x.m - 1]} de ${x.y}` : String(x.y));
async function entidades(ids, props = 'labels|descriptions|claims|sitelinks') {
  const out = {};
  for (let i = 0; i < ids.length; i += 50) {
    const d = await getJSON(`${WD}?action=wbgetentities&ids=${ids.slice(i, i + 50).join('|')}&props=${props}&languages=pt|en&format=json&origin=*`, 72);
    Object.assign(out, d.entities || {});
  }
  return out;
}
const rotulo = (e) => e?.labels?.pt?.value || e?.labels?.en?.value || '';

async function dadosPessoa(qid) {
  const e = (await entidades([qid]))[qid]; if (!e) return null;
  const ref = new Set();
  ['P19', 'P20', 'P27', 'P106', 'P166', 'P26', 'P1411', 'P69', 'P40'].forEach((p) => claims(e, p).forEach((c) => { const v = val(c); if (v && v.id) ref.add(v.id); }));
  claims(e, 'P166').forEach((c) => (c.qualifiers?.P1686 || []).forEach((q) => q.datavalue?.value?.id && ref.add(q.datavalue.value.id)));
  const L = ref.size ? await entidades([...ref].slice(0, 150), 'labels') : {};
  const nome = (p) => claims(e, p).map((c) => rotulo(L[val(c).id])).filter(Boolean);
  const alt = claims(e, 'P2048')[0]; let altura = '';
  if (alt) { const v = val(alt); const a = parseFloat(v.amount); altura = /Q174728/.test(v.unit) ? (a / 100) : a; altura = altura > 0.5 && altura < 2.6 ? altura.toLocaleString('pt-PT', { minimumFractionDigits: 2 }) + ' m' : ''; }
  const premios = claims(e, 'P166').map((c) => {
    const t = dataWD(c.qualifiers?.P585?.[0]?.datavalue?.value); const obra = c.qualifiers?.P1686?.[0]?.datavalue?.value?.id;
    return { nome: rotulo(L[val(c).id]), ano: t?.y || 0, obra: obra ? rotulo(L[obra]) : '' };
  }).filter((x) => x.nome).sort((a, b) => b.ano - a.ano);
  const str = (p) => { const c = claims(e, p)[0]; return c ? String(val(c)) : ''; };
  return {
    qid, nome: rotulo(e), desc: e.descriptions?.pt?.value || e.descriptions?.en?.value || '',
    nasc: dataWD(claims(e, 'P569')[0] && val(claims(e, 'P569')[0])), morte: dataWD(claims(e, 'P570')[0] && val(claims(e, 'P570')[0])),
    local: nome('P19')[0] || '', localMorte: nome('P20')[0] || '', pais: nome('P27'), oficios: nome('P106').slice(0, 5), conjuges: nome('P26'), estudos: nome('P69').slice(0, 3),
    filhos: claims(e, 'P40').length, nomeacoes: claims(e, 'P1411').length, premios, altura,
    imdb: str('P345'), insta: str('P2003'), x: str('P2002'), site: url(str('P856')),
    wiki: e.sitelinks?.enwiki?.title || '', wikiPt: e.sitelinks?.ptwiki?.title || ''
  };
}
const FILME = ['Q11424', 'Q506240', 'Q24869', 'Q202866', 'Q93204'], SERIE = ['Q5398426', 'Q1259759', 'Q526877', 'Q15416', 'Q117467246'];
async function filmografia(qid) {
  const q = `SELECT ?item ?imdb ?label ?tipo ?funcao (MIN(?d) AS ?data) (SAMPLE(?pap) AS ?papel) WHERE {
    VALUES ?tipo { ${[...FILME, ...SERIE].map((t) => 'wd:' + t).join(' ')} }
    { ?item p:P161 ?st. ?st ps:P161 wd:${qid}. BIND("ator" AS ?funcao) OPTIONAL { ?st pq:P4633 ?pap } }
    UNION { ?item wdt:P57 wd:${qid}. BIND("realizacao" AS ?funcao) }
    UNION { ?item wdt:P58 wd:${qid}. BIND("argumento" AS ?funcao) }
    UNION { ?item wdt:P162 wd:${qid}. BIND("producao" AS ?funcao) }
    ?item wdt:P31 ?tipo. OPTIONAL { ?item wdt:P345 ?imdb } OPTIONAL { ?item wdt:P577 ?d }
    ?item rdfs:label ?label FILTER(lang(?label) = "en")
  } GROUP BY ?item ?imdb ?label ?tipo ?funcao`;
  const d = await getJSON(`${SPARQL}?format=json&query=${encodeURIComponent(q)}`, 72);
  const m = new Map();
  for (const b of d.results?.bindings || []) {
    const id = b.imdb?.value || b.item.value.split('/').pop(); const t = b.tipo.value.split('/').pop();
    const x = m.get(id) || { id, tt: /^tt\d+$/.test(id), name: b.label.value, type: SERIE.includes(t) ? 'series' : 'movie', year: (b.data?.value || '').slice(0, 4), funcoes: [], papel: '' };
    if (!x.funcoes.includes(b.funcao.value)) x.funcoes.push(b.funcao.value);
    if (b.papel?.value) x.papel = b.papel.value;
    if (b.data?.value && (!x.year || b.data.value.slice(0, 4) < x.year)) x.year = b.data.value.slice(0, 4);
    m.set(id, x);
  }
  return [...m.values()].sort((a, b) => anoN(b.year) - anoN(a.year));
}
// Plano B sem SPARQL: pesquisa do Wikidata por obras com esta pessoa no elenco/realização, e depois os dados de cada uma.
async function filmografiaB(qid) {
  const funcs = [['P161', 'ator'], ['P57', 'realizacao'], ['P58', 'argumento']];
  const porId = new Map();
  for (const [prop, f] of funcs) {
    try {
      const d = await getJSON(`${WD}?action=query&list=search&srsearch=${encodeURIComponent('haswbstatement:' + prop + '=' + qid)}&srlimit=200&srnamespace=0&format=json&origin=*`, 72);
      (d.query?.search || []).forEach((r) => { const x = porId.get(r.title) || []; x.push(f); porId.set(r.title, x); });
    } catch (e) { /* segue */ }
  }
  const ids = [...porId.keys()].filter((x) => /^Q\d+$/.test(x)); if (!ids.length) return [];
  const E = await entidades(ids, 'labels|claims');
  const out = [];
  for (const id of ids) {
    const e = E[id]; if (!e) continue;
    const tipos = claims(e, 'P31').map((c) => val(c).id);
    const serie = tipos.some((t) => SERIE.includes(t)); const filme = tipos.some((t) => FILME.includes(t));
    if (!serie && !filme) continue;
    const imdb = claims(e, 'P345')[0] ? String(val(claims(e, 'P345')[0])) : '';
    const datas = claims(e, 'P577').map((c) => dataWD(val(c))).filter(Boolean).map((x) => x.y).sort();
    let papel = '';
    claims(e, 'P161').forEach((c) => { if (val(c).id === qid) papel = c.qualifiers?.P4633?.[0]?.datavalue?.value || papel; });
    const tid = /^tt\d+$/.test(imdb) ? imdb : id;
    out.push({ id: tid, tt: tid !== id, name: e.labels?.en?.value || rotulo(e), type: serie ? 'series' : 'movie', year: datas[0] ? String(datas[0]) : '', funcoes: porId.get(id), papel });
  }
  return out.sort((a, b) => anoN(b.year) - anoN(a.year));
}
export async function filmografiaSegura(qid) {
  let a = [];
  try { a = await Promise.race([filmografia(qid), new Promise((_, rej) => setTimeout(() => rej(new Error('tempo')), 15000))]); } catch (e) { a = []; }
  if (a.length) return a;
  return filmografiaB(qid).catch(() => []);
}

async function bio(titulo) {
  if (!titulo) return '';
  const d = await getJSON(`https://en.wikipedia.org/w/api.php?action=query&prop=extracts&exintro=1&explaintext=1&redirects=1&titles=${encodeURIComponent(titulo)}&format=json&origin=*`, 72);
  const p = Object.values(d.query?.pages || {})[0];
  return (p?.extract || '').trim();
}
async function fotoGrande(titulo) {
  if (!titulo) return '';
  const d = await getJSON('https://en.wikipedia.org/api/rest_v1/page/summary/' + encodeURIComponent(titulo.replace(/ /g, '_')), 72);
  const s = url(d.thumbnail?.source || '');
  return s ? s.replace(/\/\d+px-/, '/960px-') : url(d.originalimage?.source || '');
}

// ---------- janelas ----------
function janela(cls, html) {
  const d = document.createElement('dialog'); d.className = 'svp-dlg ' + cls; d.setAttribute('aria-modal', 'true');
  d.innerHTML = `<button class="svp-fecha" data-fecha aria-label="Fechar"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>${html}`;
  document.body.appendChild(d); d.addEventListener('close', () => setTimeout(() => d.remove(), 300));
  d.addEventListener('click', (e) => { if (e.target === d || e.target.closest('[data-fecha]')) d.close(); });
  d.showModal(); return d;
}
const FUN = { ator: 'Ator', realizacao: 'Realização', argumento: 'Argumento', producao: 'Produção' };
const idade = (n, m) => { if (!n || n.prec < 9) return ''; const fim = m ? new Date(m.y, (m.m || 1) - 1, m.d || 1) : new Date(); let a = fim.getFullYear() - n.y; if (n.m && (fim.getMonth() + 1 < n.m || (fim.getMonth() + 1 === n.m && fim.getDate() < (n.d || 1)))) a--; return a > 0 && a < 120 ? a : ''; };

// ctx: {lista() -> itens da biblioteca, estadoDe, quero(obra), abrirLocal(id)}
export async function abrePessoa(nome, ctx, qid0) {
  const d = janela('svp-pessoa', `<div class="svp-hero"><div class="svp-hbg"></div><div class="svp-foto"><span>${esc(nome.slice(0, 1))}</span></div><div class="svp-hin"><p class="sv-eyebrow">A carregar…</p><h2>${esc(nome)}</h2></div></div><div class="svp-corpo"><div class="svs-load"><span></span><span></span><span></span></div></div>`);
  const $ = (s) => d.querySelector(s);
  let qid = qid0;
  try { if (!qid) qid = await achaPessoa(nome); } catch (e) { /* sem rede */ }
  if (!qid) { $('.svp-corpo').innerHTML = '<p class="hint svs-c">Não encontrei informação sobre esta pessoa (ou não há internet).</p>'; return; }
  let P = null, obras = [];
  try { [P, obras] = await Promise.all([dadosPessoa(qid), filmografiaSegura(qid)]); } catch (e) { /* sem rede */ }
  if (!d.open) return;
  if (!P) { $('.svp-corpo').innerHTML = '<p class="hint svs-c">Não consegui carregar a ficha agora.</p>'; return; }
  const minhas = new Map(ctx.lista().map((x) => [x.id, x]));
  const ida = idade(P.nasc, P.morte);
  const factos = [
    P.nasc ? ['Nascimento', fmtData(P.nasc) + (P.local ? ` · ${P.local}` : '') + (ida && !P.morte ? ` (${ida} anos)` : '')] : null,
    P.morte ? ['Morte', fmtData(P.morte) + (P.localMorte ? ` · ${P.localMorte}` : '') + (ida ? ` (${ida} anos)` : '')] : null,
    P.pais.length ? ['Nacionalidade', P.pais.join(', ')] : null,
    P.altura ? ['Altura', P.altura] : null,
    P.conjuges.length ? ['Cônjuge', P.conjuges.join(', ')] : null,
    P.filhos ? ['Filhos', String(P.filhos)] : null,
    P.estudos.length ? ['Estudou em', P.estudos.join(', ')] : null
  ].filter(Boolean);
  const nF = obras.filter((o) => o.type === 'movie').length, nS = obras.filter((o) => o.type === 'series').length;
  const anos = obras.map((o) => anoN(o.year)).filter(Boolean);
  const naBib = obras.filter((o) => minhas.has(o.id)).length;
  const links = [P.imdb ? ['IMDb', `https://www.imdb.com/name/${encodeURIComponent(P.imdb)}/`] : null, P.wiki ? ['Wikipedia', `https://pt.wikipedia.org/wiki/${encodeURIComponent((P.wikiPt || P.wiki).replace(/ /g, '_'))}`] : null, P.insta ? ['Instagram', `https://www.instagram.com/${encodeURIComponent(P.insta)}/`] : null, P.site ? ['Site oficial', P.site] : null].filter(Boolean);
  $('.svp-hin').innerHTML = `<p class="sv-eyebrow">${esc(P.oficios.slice(0, 3).join(' · ') || P.desc)}</p><h2>${esc(P.nome || nome)}</h2>
    <div class="svp-nums">${[[nF, 'filmes'], [nS, 'séries'], [P.premios.length, 'prémios'], [P.nomeacoes, 'nomeações']].filter(([n]) => n).map(([n, l]) => `<div><b>${n}</b><span>${l}</span></div>`).join('')}${anos.length ? `<div><b>${Math.min(...anos)}–${Math.max(...anos) >= new Date().getFullYear() ? 'hoje' : Math.max(...anos)}</b><span>carreira</span></div>` : ''}</div>
    ${links.length ? `<div class="svp-links">${links.map(([l, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener">${l}</a>`).join('')}</div>` : ''}`;
  $('.svp-corpo').innerHTML = `
    <div class="svp-duas">
      <section><h3>Biografia</h3><div class="svp-bio" id="svp-bio"><p class="hint">A carregar…</p></div></section>
      <aside class="svp-factos">${factos.map(([k, v]) => `<div><span>${k}</span><b>${esc(v)}</b></div>`).join('') || '<p class="hint">Sem dados.</p>'}${naBib ? `<div class="svp-bib"><b>${naBib}</b> ${naBib === 1 ? 'título está' : 'títulos estão'} na tua biblioteca</div>` : ''}</aside>
    </div>
    ${P.premios.length ? `<section><h3>Prémios</h3><div class="svp-premios">${P.premios.slice(0, 18).map((p) => `<div class="svp-premio"><span class="svp-trof" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M8 4h8v5a4 4 0 0 1-8 0z M8 6H5a3 3 0 0 0 3 4 M16 6h3a3 3 0 0 1-3 4 M12 13v4 M8.5 20h7 M10 17h4"/></svg></span><div><b>${esc(p.nome)}</b><small>${esc([p.ano || '', p.obra].filter(Boolean).join(' · '))}</small></div></div>`).join('')}</div>${P.premios.length > 18 ? `<p class="hint">E mais ${P.premios.length - 18}.</p>` : ''}</section>` : ''}
    <section><div class="svp-fhead"><h3>Filmografia <small>${obras.length}</small></h3>
      <div class="sv-chips" role="group" aria-label="Mostrar">${[['tudo', 'Tudo'], ['movie', 'Filmes'], ['series', 'Séries'], ['realizacao', 'Realização']].filter(([k]) => k !== 'realizacao' || obras.some((o) => o.funcoes.includes('realizacao'))).map(([k, l], i) => `<button class="sv-chip${i ? '' : ' on'}" data-pf="${k}">${l}</button>`).join('')}</div>
      <select class="svp-ord" aria-label="Ordenar"><option value="ano">Mais recentes</option><option value="nota">Melhor nota</option><option value="antigo">Mais antigos</option></select></div>
      <div class="svp-grelha" id="svp-obras"></div></section>
    <p class="sv-rodape">Dados da Wikidata e da Wikipedia; cartazes e notas do IMDb via Cinemeta.</p>`;
  // foto grande e biografia
  fotoGrande(P.wiki).then((u) => { if (!u || !d.open) return; const im = new Image(); im.alt = P.nome; im.referrerPolicy = 'no-referrer'; im.onload = () => { const f = $('.svp-foto'); f.innerHTML = ''; f.appendChild(im); f.classList.add('com'); $('.svp-hbg').style.backgroundImage = `url("${u}")`; }; im.src = u; }).catch(() => {});
  bio(P.wiki).then(async (t) => {
    const box = $('#svp-bio'); if (!box) return;
    if (!t) { box.innerHTML = `<p>${esc(P.desc || 'Sem biografia disponível.')}</p>`; return; }
    const par = t.split(/\n+/).filter(Boolean).slice(0, 5);
    box.innerHTML = par.map((p) => `<p>${esc(p)}</p>`).join('');
    const pt = await traduz(par.join('\n\n'));
    if (pt && box.isConnected) box.innerHTML = pt.split(/\n+/).filter(Boolean).map((p) => `<p>${esc(p)}</p>`).join('') + '<p class="hint">Traduzido automaticamente da Wikipedia em inglês.</p>';
  }).catch(() => { const box = $('#svp-bio'); if (box) box.innerHTML = `<p>${esc(P.desc || '')}</p>`; });
  // filmografia
  const notas = new Map();
  let filtro = 'tudo', ord = 'ano';
  const pinta = () => {
    let xs = obras.filter((o) => filtro === 'tudo' || o.type === filtro || o.funcoes.includes(filtro));
    if (ord === 'nota') xs = [...xs].sort((a, b) => (notas.get(b.id)?.r || 0) - (notas.get(a.id)?.r || 0));
    if (ord === 'antigo') xs = [...xs].sort((a, b) => anoN(a.year) - anoN(b.year));
    $('#svp-obras').innerHTML = xs.length ? xs.map((o) => {
      const n = notas.get(o.id); const meu = minhas.get(o.id); const e = meu ? ctx.estadoDe(meu) : '';
      return `<button class="svp-obra" ${o.tt ? `data-obra="${esc(o.id)}" data-type="${o.type}"` : 'disabled'} aria-label="${esc(o.name)}">
        <span class="sv-pimg">${o.tt ? `<img src="${esc((n && n.p) || posterDe(o.id))}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">` : ''}<span class="sv-pnome">${esc(o.name)}</span>${n && n.r ? `<span class="sv-imdb">★ ${num1(n.r)}</span>` : ''}${e ? `<span class="sv-est e-${e}">${e === 'visto' ? 'Visto' : e === 'aver' ? 'A ver' : e === 'quero' ? 'Quero ver' : 'Desisti'}</span>` : `<span class="sv-est e-quero">${o.type === 'series' ? 'Série' : 'Filme'}</span>`}</span>
        <span class="sv-ptxt"><b>${esc(o.name)}</b><small>${esc([o.year, o.funcoes.map((f) => FUN[f]).join(', ')].filter(Boolean).join(' · '))}</small>${o.papel ? `<small class="svp-papel">como ${esc(o.papel)}</small>` : ''}</span></button>`;
    }).join('') : `<p class="hint">${obras.length ? 'Nada nesta vista.' : 'Não consegui obter a filmografia agora. Fecha e abre outra vez daqui a pouco.'}</p>`;
  };
  pinta();
  d.addEventListener('click', (e) => {
    const f = e.target.closest('[data-pf]'); if (f) { filtro = f.dataset.pf; d.querySelectorAll('[data-pf]').forEach((b) => b.classList.toggle('on', b === f)); pinta(); return; }
    const o = e.target.closest('[data-obra]'); if (o) abreObra(o.dataset.type, o.dataset.obra, ctx);
  });
  d.querySelector('.svp-ord').addEventListener('change', (e) => { ord = e.target.value; pinta(); });
  // notas aos poucos (as mais recentes primeiro)
  const fila = obras.filter((o) => o.tt).slice(0, 70);
  let feitos = 0; let t;
  const trab = async () => { while (fila.length && d.open) { const o = fila.shift(); try { notas.set(o.id, await notaDe(o.type, o.id)); } catch (e) { /* sem nota */ } if (++feitos % 6 === 0) { clearTimeout(t); t = setTimeout(pinta, 60); } } };
  Promise.all([trab(), trab(), trab(), trab()]).then(() => d.open && pinta());
}

// Banda sonora: MusicBrainz (álbum de banda sonora com o mesmo nome) e, à falta, só ligações de pesquisa.
async function bandaSonora(nome, ano) {
  const q = `releasegroup:"${nome.replace(/"/g, '')}" AND secondarytype:soundtrack`;
  const d = await getJSON(`https://musicbrainz.org/ws/2/release-group?query=${encodeURIComponent(q)}&limit=5&fmt=json`, 168);
  const rgs = (d['release-groups'] || []).filter((g) => (g.score || 0) >= 80);
  if (!rgs.length) return null;
  const rg = rgs.sort((a, b) => Math.abs(anoN(a['first-release-date']) - ano) - Math.abs(anoN(b['first-release-date']) - ano))[0];
  await new Promise((r) => setTimeout(r, 1100));
  const rel = await getJSON(`https://musicbrainz.org/ws/2/release?release-group=${rg.id}&inc=recordings+artist-credits&limit=1&fmt=json`, 168);
  const r = (rel.releases || [])[0]; if (!r) return null;
  const faixas = (r.media || []).flatMap((m) => m.tracks || []).slice(0, 40).map((t) => ({ titulo: t.title, artista: (t['artist-credit'] || r['artist-credit'] || []).map((a) => a.name + (a.joinphrase || '')).join(''), ms: t.length || 0 }));
  return { album: rg.title, artista: (rg['artist-credit'] || []).map((a) => a.name).join(', '), capa: `https://coverartarchive.org/release-group/${rg.id}/front-250`, faixas };
}
const dur = (ms) => (ms ? `${Math.floor(ms / 60000)}:${String(Math.round((ms % 60000) / 1000)).padStart(2, '0')}` : '');

export async function abreObra(type, id, ctx) {
  const d = janela('svp-obra-dlg', `<div class="svp-ohero"><div class="svp-hbg"></div><div class="svp-ocab"><span class="svp-opost"></span><div><p class="sv-eyebrow">A carregar…</p><h2></h2></div></div></div><div class="svp-corpo"><div class="svs-load"><span></span><span></span><span></span></div></div>`);
  const $ = (s) => d.querySelector(s);
  let m = null;
  try { m = (await getJSON(`${META}/meta/${type}/${encodeURIComponent(id)}.json`, 72)).meta; } catch (e) { /* sem rede */ }
  if (!d.open) return;
  if (!m) { $('.svp-corpo').innerHTML = '<p class="hint svs-c">Não consegui carregar a ficha agora.</p>'; return; }
  const meu = ctx.lista().find((x) => x.id === id);
  const bg = url(m.background) || url(m.poster) || '';
  if (bg) $('.svp-hbg').style.backgroundImage = `url("${bg}")`;
  $('.svp-opost').innerHTML = url(m.poster) || posterDe(id) ? `<img src="${esc(url(m.poster) || posterDe(id))}" alt="" referrerpolicy="no-referrer">` : '';
  const gens = m.genres || m.genre || [];
  const temps = new Set((m.videos || []).map((v) => v.season).filter((s) => s > 0)).size;
  const eps = (m.videos || []).filter((v) => v.season > 0).length;
  const yt = (m.trailers || []).find((t) => t.type === 'Trailer' || !t.type)?.source || (m.trailerStreams || [])[0]?.ytId || '';
  $('.svp-ocab > div').innerHTML = `<p class="sv-eyebrow">${type === 'series' ? 'Série' : 'Filme'}${m.country ? ' · ' + esc(pais(m.country)) : ''}</p>
    ${url(m.logo) ? `<h2 class="svp-ologo"><img src="${esc(url(m.logo))}" alt="${esc(m.name)}" referrerpolicy="no-referrer" onerror="this.parentNode.textContent=this.alt"></h2>` : `<h2>${esc(m.name)}</h2>`}
    <p class="sv-hmeta">${m.imdbRating ? `<span class="sv-hstar">IMDb ${num1(m.imdbRating)}</span>` : ''}${[m.releaseInfo || m.year, m.runtime, temps ? `${temps} ${temps === 1 ? 'temporada' : 'temporadas'} · ${eps} episódios` : ''].filter(Boolean).map((x) => `<span>${esc(x)}</span>`).join('')}</p>
    <div class="sv-dgens">${gens.map((g) => `<span>${esc(gen(g))}</span>`).join('')}</div>
    <div class="svp-obts"><a class="btn" href="stremio:///detail/${type}/${encodeURIComponent(id)}">Abrir no Stremio</a>${meu ? `<button class="btn ghost" data-local="1">A minha ficha</button>` : '<button class="btn ghost" data-quero="1">Quero ver</button>'}${/^tt\d+$/.test(id) ? `<a class="btn ghost" href="https://www.imdb.com/title/${id}/" target="_blank" rel="noopener">IMDb</a>` : ''}</div>`;
  const elenco = (m.cast || []).slice(0, 12);
  const real = m.director || [];
  const escrita = m.writer || [];
  $('.svp-corpo').innerHTML = `
    ${m.description ? `<section><h3>Sinopse</h3><p class="svp-sin" id="svp-sin">${esc(m.description)}</p></section>` : ''}
    ${yt && /^[\w-]{6,20}$/.test(yt) ? `<section><h3>Trailer</h3><div class="svp-trailer"><iframe src="https://www.youtube-nocookie.com/embed/${esc(yt)}?rel=0" title="Trailer de ${esc(m.name)}" loading="lazy" allow="encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div></section>` : ''}
    ${elenco.length || real.length ? `<section><h3>Quem entra</h3><div class="svp-elenco">${[...real.map((n) => [n, 'Realização']), ...escrita.slice(0, 2).map((n) => [n, 'Argumento']), ...elenco.map((n) => [n, ''])].map(([n, f]) => `<button class="svp-pes" data-abrepessoa="${esc(n)}"><span class="sv-foto" data-pessoa="${esc(n)}" aria-hidden="true">${esc(n.slice(0, 1))}</span><b>${esc(n)}</b>${f ? `<small>${f}</small>` : ''}</button>`).join('')}</div></section>` : ''}
    ${m.awards ? `<section><h3>Prémios</h3><p>${esc(m.awards)}</p></section>` : ''}
    <section><h3>Músicas</h3><div id="svp-musica"><div class="svs-load"><span></span><span></span><span></span></div></div></section>
    <p class="sv-rodape">Ficha do Cinemeta (IMDb); músicas do MusicBrainz.</p>`;
  fotosPessoas(d);
  traduz(m.description).then((t) => { const el = t && d.querySelector('#svp-sin'); if (el) el.textContent = t; });
  d.addEventListener('click', async (e) => {
    const p = e.target.closest('[data-abrepessoa]'); if (p) { abrePessoa(p.dataset.abrepessoa, ctx); return; }
    if (e.target.closest('[data-quero]')) { await ctx.quero({ id, type, name: m.name, poster: url(m.poster), year: m.releaseInfo || '' }); e.target.closest('[data-quero]').textContent = 'Juntei'; e.target.closest('[data-quero]').disabled = true; return; }
    if (e.target.closest('[data-local]')) { d.close(); ctx.abrirLocal(id); }
  });
  const pesquisa = (t) => encodeURIComponent(t);
  bandaSonora(m.name, anoN(m.releaseInfo || m.year)).then((bs) => {
    const box = d.querySelector('#svp-musica'); if (!box) return;
    const extra = `<div class="svp-mlinks"><a class="btn ghost small" href="https://open.spotify.com/search/${pesquisa(m.name + ' soundtrack')}" target="_blank" rel="noopener">Procurar no Spotify</a><a class="btn ghost small" href="https://www.youtube.com/results?search_query=${pesquisa(m.name + ' soundtrack')}" target="_blank" rel="noopener">Procurar no YouTube</a><a class="btn ghost small" href="https://www.tunefind.com/search/site?q=${pesquisa(m.name)}" target="_blank" rel="noopener">Músicas por episódio (Tunefind)</a></div>`;
    if (!bs) { box.innerHTML = `<p class="hint">Não encontrei um álbum de banda sonora com este nome.</p>${extra}`; return; }
    box.innerHTML = `<div class="svp-album"><img src="${esc(bs.capa)}" alt="" referrerpolicy="no-referrer" onerror="this.remove()"><div><b>${esc(bs.album)}</b><small>${esc(bs.artista)} · ${bs.faixas.length} faixas</small></div></div>
      <ol class="svp-faixas">${bs.faixas.map((f, i) => `<li><span>${i + 1}</span><div><b>${esc(f.titulo)}</b><small>${esc(f.artista)}</small></div><em>${dur(f.ms)}</em><a href="https://open.spotify.com/search/${pesquisa(f.titulo + ' ' + f.artista)}" target="_blank" rel="noopener" aria-label="Ouvir ${esc(f.titulo)} no Spotify"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg></a></li>`).join('')}</ol>${extra}`;
  }).catch(() => { const box = d.querySelector('#svp-musica'); if (box) box.innerHTML = '<p class="hint">Não consegui ir buscar as músicas agora.</p>'; });
}
