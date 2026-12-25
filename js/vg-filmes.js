// Angel: «quem são os atores do Titanic», «quem realizou O Padrinho», «de que ano é o filme…», «quanto dura…», «de que trata…».
// As respostas vêm de fichas verdadeiras, grátis e sem chave, e não da IA, que às vezes inventa nomes:
// Wikipédia e Wikidata (encontram o título em português ou no original) e Cinemeta (elenco pela ordem do cartaz). Só sai daqui o título.
const META = 'https://v3-cinemeta.strem.io', WD = 'https://www.wikidata.org/w/api.php';
export const semAc = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const ROM = { ii: '2', iii: '3', iv: '4', vi: '6', vii: '7', viii: '8', dois: '2', tres: '3', quatro: '4' };
/** Título para comparar: sem acentos, pontuação nem artigo no início, e com «II» igual a «2». */
export const chaveTit = (s) => semAc(s).replace(/&/g, ' e ').replace(/[^\p{L}\p{N}]+/gu, ' ').trim().replace(/^(o|a|os|as|the|um|uma)\s+(?=\S)/, '').split(' ').map((w, i) => (i && ROM[w]) || w).join(' ');
const junta = (l) => (l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' e ' + l[l.length - 1]);
let ultimo = null; // { t, f } o último filme de que se falou, para «e quem realizou?»
const recente = () => (ultimo && Date.now() - ultimo.t < 10 * 60e3 ? ultimo.f : null);

const OBRA = '(?:filme|serie|telenovela|novela|minisserie|documentario)';
const PRE = '^(?:e |entao )?(?:(?:diz-me|diz me|sabes(?: me)? dizer|sabes(?:-me)?|quero saber|queria saber|gostava de saber|podes dizer-me) )?(?:e )?';
const DE = '(?:do|da|dos|das|de|no|na|nos|nas|em|que entram? n[oa]|que entram? em|que participam? n[oa])';
const REGRAS = [
  ['elenco', new RegExp(PRE + '(?:(?:quem|quais) (?:sao|foram|eram|e|foi|era) )?(?:os |as |o |a )?(?:principais |principal )?(?:atores|actores|ator|actor|atriz|actriz|atrizes|actrizes|elenco|protagonistas?)(?: e (?:as )?atrizes)?(?: principais| principal)?(?: ' + DE + ' (.+))?$'), 1],
  ['elenco', new RegExp(PRE + '(?:quem|que ator(?:es)?|que atriz(?:es)?) (?:e que )?(?:entra|entram|participa|participam|aparece|atua|atuam|faz parte|entrou) (?:do |da |no |na |em |neste |nesta )(' + OBRA + '(?: .+)?)$'), 1],
  ['realizador', new RegExp(PRE + 'quem (?:e que )?(?:realizou|dirigiu)(?: (.+))?$'), 1],
  ['realizador', new RegExp(PRE + '(?:quem (?:e|foi) )?(?:o |a )?realizador(?:a)?(?: ' + DE + ' (.+))?$'), 1],
  ['ano', new RegExp(PRE + '(?:(?:de|em) que ano (?:e que )?(?:e|foi|saiu|estreou|foi feit[oa])|quando (?:e que )?(?:saiu|estreou|foi feit[oa]))(?: (?:o |a |este |esta )?(' + OBRA + '(?: .+)?))?$'), 0],
  ['duracao', new RegExp(PRE + '(?:quanto (?:tempo )?(?:e que )?(?:dura|demora)|(?:qual (?:e )?)?a duracao(?: d[oa])?)(?: (?:o |a |este |esta )?(' + OBRA + '(?: .+)?))?$'), 0],
  ['nota', new RegExp(PRE + '(?:que nota tem|qual (?:e )?a nota(?: d[oa])?)(?: (?:o |a |este |esta )?(' + OBRA + '(?: .+)?))?$'), 0],
  ['historia', new RegExp(PRE + '(?:de que (?:e que )?(?:trata|fala)|sobre o que e|qual (?:e )?a historia(?: d[oa])?)(?: (?:o |a |este |esta )?(' + OBRA + '(?: .+)?))?$'), 0]
];

/** Percebe a pergunta: { q, titulo, tipo, ano } ou null se não for sobre um filme ou uma série. Sem título, vale o último. */
export function lerFilme(frase) {
  const o = String(frase).replace(/[«»"“”?!.,;:]+(?=\s|$)|[«»"“”]/g, ' ').replace(/\s+/g, ' ').trim(), n = semAc(o);
  if (n.length !== o.length) return null;
  for (const [q, re] of REGRAS) {
    const m = n.match(re); if (!m) continue;
    let t = m[1] ? o.slice(o.length - m[1].length) : '', tipo = '', ano = 0;
    // «deste filme», «do filme» ou nada: é o último de que se falou.
    t = t.replace(/^(?:(?:o|a|os|as|um|uma|do|da|deste|desta|este|esta|desse|dessa)\s+)?(filme|s[ée]rie|telenovela|novela|miniss[ée]rie|document[áa]rio)(?=\s|$)\s*/i, (x, w) => { tipo = /^(filme|doc)/i.test(w) ? 'movie' : 'series'; return ''; }).replace(/^(?:chamad[oa]|que se chama)\s+/i, '');
    if (tipo) t = t.replace(/^(?:do|da|de)\s+(?=\S)/i, '');
    t = t.replace(/\s+(?:de|do ano(?: de)?)\s+((?:19|20)\d\d)$/i, (x, a) => { ano = +a; return ''; }).replace(/\s+(?:por favor|se faz favor)$/i, '').trim();
    if (/^(?:ele|ela|isso|isto|esse|essa)$/i.test(t)) t = '';
    if (!t && !tipo && q !== 'elenco' && q !== 'realizador' && !recente()) return null;
    return { q, titulo: t, tipo, ano };
  }
  return null;
}

async function pede(u, vez = 0) {
  const r = await fetch(u, { signal: AbortSignal.timeout(8000), headers: { Accept: 'application/json' } });
  // Muitos pedidos ao mesmo tempo: espera o que o serviço pede (até 5 segundos) e tenta de novo, no máximo três vezes.
  const s = +r.headers.get('retry-after') || 1; if (r.status === 429 && vez < 3 && s <= 5) { await new Promise((ok) => setTimeout(ok, s * 1000 + 200)); return pede(u, vez + 1); }
  if (!r.ok) throw new Error('rede');
  return r.json();
}
export const wd = (p) => pede(WD + '?' + new URLSearchParams({ format: 'json', origin: '*', ...p }));
export const val = (e, p) => (e.claims?.[p] || []).filter((c) => c.rank !== 'deprecated').map((c) => c.mainsnak?.datavalue?.value).filter((v) => v != null);
const FORA = new Set(['Q21191270', 'Q7889', 'Q3464665', 'Q5']); // episódio, jogo, temporada, pessoa

const nomesDaObra = (e) => [...(e.prt || []), ...Object.values(e.labels || {}).map((x) => x.value), ...Object.values(e.aliases || {}).flat().map((x) => x.value), ...val(e, 'P1476').map((x) => x.text)];
/** Pontos de uma ficha do Wikidata para o que se pediu; 0 é «não é isto». */
export function pontos(e, p) {
  const id = val(e, 'P345').find((x) => /^tt\d+$/.test(x)), que = val(e, 'P31').map((x) => x.id);
  if (!id || que.some((x) => FORA.has(x))) return 0;
  const k = chaveTit(p.titulo); if (!k) return 0;
  const nomes = nomesDaObra(e).map(chaveTit);
  let s = nomes.includes(k) ? 100 : nomes.some((x) => x.startsWith(k + ' ')) ? 50 : nomes.some((x) => k.length > 4 && (' ' + x + ' ').includes(' ' + k + ' ')) ? 30 : 0;
  if (!s) return 0;
  if ((e.prt || []).some((x) => chaveTit(x) === k)) s += 40;
  s += 5 * Math.log2(1 + Object.keys(e.sitelinks || {}).length);
  const serie = eSerie(e), anos = val(e, 'P577').concat(val(e, 'P580')).map((x) => +String(x.time).slice(1, 5));
  if (p.tipo && (p.tipo === 'series') !== serie) return 0;
  if (p.ano) { if (!anos.some((a) => Math.abs(a - p.ano) <= 1)) return 0; s += anos.includes(p.ano) ? 20 : 10; }
  return s;
}
const eSerie = (e) => !!(e.claims?.P2437 || e.claims?.P1113 || val(e, 'P31').some((x) => ['Q5398426', 'Q1259759', 'Q526877', 'Q581714', 'Q63952888', 'Q15416'].includes(x.id)));

/** Título com que o filme estreou em Portugal, no início do artigo: «(bra: Duro de Matar; prt: Assalto ao Arranha-Céus)». */
export const titulosPT = (t) => [...String(t || '').matchAll(/(?:[a-z]{2,3}\s*\/\s*)*\b(?:prt|pt|portugal|em portugal)(?:\s*\/\s*[a-z]{2,3})*\s*:\s*([^;)\n]+)/gi)].flatMap((m) => m[1].split(/\s+ou\s+|\s*\/\s*/)).map((x) => x.replace(/["“”«»]/g, '').trim()).filter(Boolean);
async function naWikipedia(p) {
  const d = await pede('https://pt.wikipedia.org/w/api.php?' + new URLSearchParams({ format: 'json', origin: '*', action: 'query', generator: 'search', gsrlimit: 6, gsrsearch: `"${p.titulo.replace(/"/g, '')}" ${p.tipo === 'series' ? 'série' : 'filme'}`, prop: 'pageprops|extracts', ppprop: 'wikibase_item', exintro: 1, explaintext: 1, exsentences: 2, exlimit: 6 }));
  return new Map(Object.values(d.query?.pages || {}).map((x) => [x.pageprops?.wikibase_item, titulosPT(x.extract)]).filter(([q, t]) => q && t.length));
}
async function noWikidata(p) {
  const s = (lang) => wd({ action: 'wbsearchentities', search: p.titulo, language: lang, uselang: 'pt', limit: 10, type: 'item' }).then((d) => (d.search || []).map((x) => x.id));
  // A segunda procura só vê filmes e séries: «Titanic» sozinho traz também o navio.
  const so = wd({ action: 'query', list: 'search', srlimit: 10, srsearch: p.titulo + ' haswbstatement:P31=Q11424|P31=Q5398426|P31=Q1259759|P31=Q202866|P31=Q526877' }).then((d) => (d.query?.search || []).map((x) => x.title));
  // Muitos títulos portugueses («Parasitas», «Assalto ao Arranha-Céus») só estão na Wikipédia em português.
  const [w, ...r] = await Promise.allSettled([naWikipedia(p), s('pt'), so]), prt = w.value || new Map();
  if (r.every((x) => x.status === 'rejected')) throw new Error('rede');
  const ids = [...new Set([...prt.keys(), ...r.flatMap((x) => x.value || [])])].filter((x) => /^Q\d+$/.test(x)).slice(0, 20);
  if (!ids.length) return null;
  const d = await wd({ action: 'wbgetentities', ids: ids.join('|'), props: 'claims|labels|aliases|sitelinks', languages: 'pt|pt-br|en' });
  return Object.values(d.entities || {}).map((e) => Object.assign(e, { prt: prt.get(e.id) })).map((e) => ({ e, s: pontos(e, p) })).filter((x) => x.s > 0).sort((a, b) => b.s - a.s)[0]?.e || null;
}
export async function nomesDe(ids) {
  if (!ids.length) return [];
  const d = await wd({ action: 'wbgetentities', ids: ids.join('|'), props: 'labels', languages: 'pt|en|mul' });
  return ids.map((i) => { const l = d.entities?.[i]?.labels || {}; return (l.pt || l.en || l.mul)?.value; }).filter(Boolean);
}
const doCinemeta = async (tipo, id) => { const m = (await pede(`${META}/meta/${tipo}/${id}.json`)).meta; return m && m.name ? m : null; };

/** A ficha do filme ou da série, ou null se não existir. Dá erro se não houver ligação. */
export async function fichaDe(p) {
  let e = null, falhou = 0;
  try { e = await noWikidata(p); } catch (x) { falhou++; }
  let m = null, tipo = p.tipo || 'movie', id = '';
  if (e) {
    id = val(e, 'P345').find((x) => /^tt\d+$/.test(x)); tipo = eSerie(e) ? 'series' : 'movie';
    for (const t of [tipo, tipo === 'movie' ? 'series' : 'movie']) if (!m) m = await doCinemeta(t, id).catch(() => null);
  } else {
    // Título que o Wikidata não conhece: só vale se o nome for mesmo igual.
    const k = chaveTit(p.titulo), l = await Promise.allSettled((p.tipo ? [p.tipo] : ['movie', 'series']).map((t) => pede(`${META}/catalog/${t}/top/search=${encodeURIComponent(p.titulo)}.json`).then((d) => (d.metas || []).map((x) => ({ ...x, tipo: t })))));
    if (l.every((x) => x.status === 'rejected')) { if (falhou) throw new Error('rede'); return null; }
    const x = l.flatMap((y) => y.value || []).find((y) => chaveTit(y.name) === k && (!p.ano || parseInt(y.releaseInfo, 10) === p.ano));
    if (!x) { if (falhou) throw new Error('rede'); return null; }
    tipo = x.tipo; m = await doCinemeta(tipo, x.id || x.imdb_id);
    if (!m) return null;
  }
  // Diz-se o título que a pessoa usou («O Padrinho»), quando a ficha o conhece.
  const nome = (e && nomesDaObra(e).find((x) => chaveTit(x) === chaveTit(p.titulo))) || e?.labels?.pt?.value || m?.name || e?.labels?.en?.value || p.titulo;
  const anoE = e ? Math.min(...val(e, 'P577').concat(val(e, 'P580')).map((x) => +String(x.time).slice(1, 5)).filter(Boolean)) : NaN;
  const f = { nome, orig: m?.name || '', tipo, ano: parseInt(m?.releaseInfo || m?.year, 10) || (isFinite(anoE) ? anoE : 0), elenco: (m?.cast || []).filter(Boolean), real: (m?.director || []).filter(Boolean), min: minutos(m?.runtime), nota: parseFloat(m?.imdbRating) || 0, desc: m?.description || '' };
  // O Cinemeta dá os principais (às vezes só três); o Wikidata completa, sem repetir.
  if (e && f.elenco.length < 5) { const ja = new Set(f.elenco.map(semAc)); f.elenco.push(...(await nomesDe(val(e, 'P161').slice(0, 8).map((x) => x.id)).catch(() => [])).filter((x) => !ja.has(semAc(x)))); f.elenco = f.elenco.slice(0, 5); }
  if (e && !f.real.length) f.real = await nomesDe(val(e, 'P57').slice(0, 3).map((x) => x.id)).catch(() => []);
  if (e && !f.min) f.min = Math.round(+val(e, 'P2047')[0]?.amount) || 0;
  return f;
}
/** «2h14min», «1h», «136 min» em minutos. */
export const minutos = (t) => { const s = String(t || ''), h = s.match(/(\d+)\s*h/i), m = s.match(/(\d+)\s*m/i); return (h ? +h[1] * 60 : 0) + (m ? +m[1] : 0) || parseInt(s, 10) || 0; };

async function frase(q, f) {
  const serie = f.tipo === 'series', o = `${serie ? 'a série' : 'o filme'} «${f.nome}»${f.ano ? ', de ' + f.ano : ''}`, O = o[0].toUpperCase() + o.slice(1), v = f.ano ? ',' : '';
  if (q === 'elenco') { const l = f.elenco.slice(0, 5); return l.length ? `N${o}${v} ${l.length > 1 ? 'entram' : 'entra'} ${junta(l)}.${f.real.length && !serie ? ` ${f.real.length > 1 ? 'Os realizadores são' : 'A realização é de'} ${junta(f.real.slice(0, 2))}.` : ''}` : `Encontrei ${o}, mas a ficha não diz quem são os atores.`; }
  if (q === 'realizador') return f.real.length ? `${O}${v} tem realização de ${junta(f.real.slice(0, 3))}.` : `Encontrei ${o}, mas a ficha não diz quem realizou.`;
  if (q === 'ano') return f.ano ? `${serie ? 'A série' : 'O filme'} «${f.nome}» é de ${f.ano}.` : `Encontrei ${o}, mas a ficha não diz o ano.`;
  if (q === 'duracao') { const h = Math.floor(f.min / 60), m = f.min % 60, t = [h && (h === 1 ? '1 hora' : h + ' horas'), m && (m === 1 ? '1 minuto' : m + ' minutos')].filter(Boolean).join(' e '); return t ? (serie ? `Cada episódio d${o}${v} dura cerca de ${t}.` : `${O}${v} dura ${t}.`) : `Encontrei ${o}, mas a ficha não diz quanto dura.`; }
  if (q === 'nota') return f.nota ? `${O}${v} tem ${String(f.nota).replace('.', ',')} em 10 no IMDb.` : `Encontrei ${o}, mas ainda sem nota.`;
  const curto = (f.desc.match(/^.{20,320}?[.!?](?=\s|$)/s) || [f.desc.slice(0, 320)])[0], pt = curto && await (await import('./sv-pessoa.js')).traduz(curto).catch(() => null);
  return pt ? `${O}. ${pt}` : `Encontrei ${o}, mas não consegui o resumo em português.`;
}

/** Resposta da Angel, ou null se a frase não for sobre um filme. */
export async function falaFilme(o) {
  const p = lerFilme(o); if (!p) return null;
  let f = p.titulo ? null : recente();
  if (!p.titulo && !f) return { text: 'De que filme ou série? Diz, por exemplo: «quem são os atores do Titanic».', go: null };
  try { f = f || await fichaDe(p); } catch (e) { return { text: 'Não consegui chegar à informação dos filmes. Tenta daqui a pouco.', go: null }; }
  if (!f) return p.tipo || p.q === 'elenco' ? { text: `Não encontrei «${p.titulo}». Diz o título completo, em português ou no original.`, go: null } : null;
  ultimo = { t: Date.now(), f };
  return { text: await frase(p.q, f), go: null };
}
