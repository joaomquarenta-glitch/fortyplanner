// Angel: «um restaurante italiano no Chiado», «onde posso beber um copo», «onde almoçar perto de mim». Sem lugar dito, é Lisboa.
// Nomes, cozinha, rua e horário vêm do OpenStreetMap (grátis, sem chave). Não há avaliações: a resposta traz a ligação ao Google Maps, que as tem.
// A posição do aparelho só se pede com «perto de mim» e segue arredondada para cerca de 100 metros.
// Os sítios de que a pessoa gostou (vg-gosto.js) aparecem primeiro; os que não quer nunca aparecem.
import { db } from './db.js';
import { semAc } from './vg-filmes.js';

const OVERPASS = 'https://overpass-api.de/api/interpreter';
export const ZONA = { lisboa: [38.7139, -9.1440, 1800, 'em Lisboa'], baixa: [38.7110, -9.1370, 600, 'na Baixa'], chiado: [38.7107, -9.1420, 450, 'no Chiado'], 'bairro alto': [38.7130, -9.1455, 400, 'no Bairro Alto'], 'principe real': [38.7166, -9.1489, 500, 'no Príncipe Real'], 'cais do sodre': [38.7066, -9.1440, 500, 'no Cais do Sodré'], alfama: [38.7120, -9.1300, 500, 'em Alfama'], mouraria: [38.7155, -9.1355, 400, 'na Mouraria'], graca: [38.7170, -9.1300, 500, 'na Graça'], intendente: [38.7220, -9.1350, 500, 'no Intendente'], 'avenida da liberdade': [38.7200, -9.1460, 600, 'na Avenida da Liberdade'], santos: [38.7075, -9.1555, 500, 'em Santos'], lapa: [38.7090, -9.1620, 500, 'na Lapa'], estrela: [38.7135, -9.1600, 500, 'na Estrela'], 'campo de ourique': [38.7180, -9.1660, 600, 'em Campo de Ourique'], alcantara: [38.7040, -9.1770, 800, 'em Alcântara'], belem: [38.6975, -9.2040, 1000, 'em Belém'], saldanha: [38.7350, -9.1450, 600, 'no Saldanha'], 'avenidas novas': [38.7400, -9.1470, 900, 'nas Avenidas Novas'], alvalade: [38.7530, -9.1440, 900, 'em Alvalade'], areeiro: [38.7425, -9.1335, 700, 'no Areeiro'], marvila: [38.7400, -9.1050, 1100, 'em Marvila'], 'parque das nacoes': [38.7680, -9.0960, 1200, 'no Parque das Nações'], expo: [38.7680, -9.0960, 1200, 'no Parque das Nações'], telheiras: [38.7600, -9.1660, 700, 'em Telheiras'], amadora: [38.7590, -9.2300, 1500, 'na Amadora'], cascais: [38.6970, -9.4210, 1000, 'em Cascais'], sintra: [38.7980, -9.3880, 1200, 'em Sintra'], almada: [38.6830, -9.1580, 1500, 'em Almada'], cacilhas: [38.6870, -9.1480, 600, 'em Cacilhas'], oeiras: [38.6930, -9.3110, 1300, 'em Oeiras'] };
const COZ = [[/italian[oa]|pizza|pizzaria|massas?\b/, 'italian|pizza|pasta', 'italiana'], [/japones[a]?|sushi/, 'japanese|sushi|ramen', 'japonesa'], [/indian[oa]|caril/, 'indian', 'indiana'], [/chines[a]?/, 'chinese', 'chinesa'], [/tailandes[a]?/, 'thai', 'tailandesa'], [/mexican[oa]|tacos/, 'mexican|taco', 'mexicana'], [/nepales[a]?/, 'nepal', 'nepalesa'], [/brasileir[oa]|rodizio|picanha/, 'brazilian', 'brasileira'], [/african[oa]|cabo verdian[oa]|angolan[oa]/, 'african|cape_verd|angolan', 'africana'], [/grego|grega/, 'greek', 'grega'], [/vegetarian[oa]|vegan[oa]?/, 'vegetarian|vegan', 'vegetariana'], [/peixe|marisco|marisqueira/, 'seafood|fish', 'de peixe e marisco'], [/hamburguer(es|ia)?|burger/, 'burger', 'de hambúrgueres'], [/carne|churrasc|grelhad|bife/, 'steak|grill|barbecue|meat|churras', 'de carne e grelhados'], [/portugues[a]?|tradicional|tipic[oa]|tasca/, 'portuguese|regional|traditional', 'portuguesa']];
const NOME_COZ = { italian: 'italiana', pizza: 'pizza', japanese: 'japonesa', sushi: 'sushi', indian: 'indiana', chinese: 'chinesa', thai: 'tailandesa', mexican: 'mexicana', nepalese: 'nepalesa', brazilian: 'brasileira', african: 'africana', greek: 'grega', vegetarian: 'vegetariana', vegan: 'vegana', seafood: 'marisco', fish: 'peixe', burger: 'hambúrgueres', steak_house: 'carne', grill: 'grelhados', portuguese: 'portuguesa', regional: 'regional', french: 'francesa', spanish: 'espanhola', tapas: 'tapas', mediterranean: 'mediterrânica', asian: 'asiática', international: 'internacional', korean: 'coreana', vietnamese: 'vietnamita', lebanese: 'libanesa', turkish: 'turca', peruvian: 'peruana', argentinian: 'argentina', georgian: 'georgiana', chicken: 'frango', barbecue: 'grelhados', ramen: 'ramen' };
const CMD = /^(marca|agenda|lembra|nova|novo|cria|adiciona|acrescenta|nota|anota|poe|mete|regista|gastei|paguei|comprei|recebi|abre|tarefa|tenho de|terminei|reserva|bebi|comi|fui|jantei|almocei|procura|pesquisa)\b/;
let ultimo = null; // a última lista, para «outro»
let vistos = [];   // os sítios que a Angel já disse, para «gostei do primeiro»; os últimos ficam no fim
export const ditos = () => vistos;
export const agora = () => (ultimo?.tres ? vistos.slice(-ultimo.tres.length) : []); // só os da última resposta

// 'sair:<nome simples>' {nome, rua, tipo, zona, coz, cozq, h, la, lo, gosto: 1 | -1, em}, em 'settings'
export const chave = (s) => semAc(s).replace(/[^a-z0-9]+/g, ' ').trim();
const nu = (s) => { const c = chave(s), r = c.replace(/^(?:[oa] )?(?:restaurante|bar|tasca|cervejaria|marisqueira|pizzaria|hamburgueria|pub|cafe) (?:[oa] |d[oae] )?/, ''); return r.length > 3 ? r : c; };
export const mesmo = (a, b) => nu(a) === nu(b);
export const gostos = async () => (await db.all('settings')).filter(([k]) => String(k).startsWith('sair:')).map(([k, v]) => ({ ...v, k })).filter((x) => x.nome);
const metros = (a, b, c, d) => Math.hypot((a - c) * 111320, (b - d) * 111320 * Math.cos(a * Math.PI / 180));
// Serve para este pedido? O que não se sabe (cozinha, morada) só entra quando o pedido também não o pede.
const serve = (x, p, b) => (x.tipo || 'comer') === p.tipo && (!p.coz || new RegExp(p.coz[1], 'i').test(x.cozq || ''))
  && (x.la ? metros(x.la, x.lo, b[0], b[1]) <= b[2] * 1.5 : p.zona ? x.zona === p.zona || p.zona === 'lisboa' && !FORA_LX.includes(x.zona) : !p.perto && !p.sitio && !FORA_LX.includes(x.zona));
const FORA_LX = ['amadora', 'cascais', 'sintra', 'almada', 'cacilhas', 'oeiras'];

/** { tipo: 'comer'|'copo', coz, zona, perto, sitio } ou null se a pessoa não estiver a pedir um sítio. */
export function lerSair(o) {
  const n = semAc(o).replace(/[^a-z0-9]+/g, ' ').trim(); if (!n || CMD.test(n)) return null;
  if (ultimo && Date.now() - ultimo.t < 15 * 60e3 && /^(e )?(outros?|outras?|mais|mais (um|uns|sitios|sugestoes|opcoes)|outr[oa]s? (sitios?|opcoes|opcao|sugestoes|sugestao|restaurantes?|bar|bares))$/.test(n)) return { mais: true };
  const copo = /\b(bar|bares|beber um copo|beber (uns )?copos|um copo|tomar um copo|beber uma cerveja|cocktails?|copos)\b/.test(n), come = /\b(restaurantes?|jantar|almocar|comer|marisqueira|pizzaria|hamburgueria|tasca|tascas)\b/.test(n);
  if (!copo && !come) return null;
  // Tem de ser um pedido, e não uma conversa sobre um jantar que já houve ou uma receita.
  if (!/\b(onde|sugere|sugeres|sugestao|sugestoes|recomenda|recomendas|aconselha|aconselhas|quero|queria|gostava|apetece me|sabes|conheces|encontra|diz me|indica|ha algum|que restaurantes?|que bar|qual|algum|bom|boa|perto)\b/.test(n) && !/^(um |uns )?(restaurantes?|bar|bares|marisqueira|pizzaria|tasca|hamburgueria)\b/.test(n)) return null;
  if (/\b(receita|calorias|o que (e que )?(posso|devo|vou) (comer|jantar|almocar)|o que (e )?(o |para o )?(jantar|almoco)|quantos copos|agua|posso comer|comer (menos|melhor|mais|saudavel|bem))\b/.test(n) && !/\bonde\b/.test(n) || /\b(onde|quando|a que horas) (e que )?(e|foi|vai ser|tenho) (o |um )?(jantar|almoco)\b|\b(jantar|almoco) (de|do dia) (hoje|amanha|ontem)\b/.test(n)) return null;
  const z = Object.keys(ZONA).filter((k) => (' ' + n + ' ').includes(' ' + k + ' ')).sort((a, b) => (a === 'lisboa') - (b === 'lisboa') || b.length - a.length)[0] || '';
  const perto = /\b(perto de mim|aqui perto|aqui ao pe|ao pe de mim|por aqui|perto daqui|perto)\b/.test(n) && !z;
  const c = COZ.find(([re]) => re.test(n));
  let sitio = ''; if (!z && !perto) { const m = String(o).replace(/[?!.,;]+/g, ' ').trim().match(/\s(?:em|no|na|nos|nas)\s+((?:[A-ZÁÉÍÓÚÂÊÔÃÕÇ][\p{L}'-]+)(?:\s+(?:d[aeo]s?\s+)?[A-ZÁÉÍÓÚÂÊÔÃÕÇ0-9][\p{L}\d'-]*)*)/u); if (m) sitio = m[1]; }
  return { tipo: copo && !/\brestaurantes?\b/.test(n) ? 'copo' : 'comer', coz: copo && !come ? null : c || null, zona: z, perto, sitio };
}

// Horários do OpenStreetMap: lê só os casos simples; tudo o resto é «não sei» (null), nunca um palpite.
const D7 = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
export function aberto(h, agora = new Date()) {
  if (!h) return null; if (h.trim() === '24/7') return true;
  const hoje = agora.getDay(), min = agora.getHours() * 60 + agora.getMinutes(); let r = false;
  for (const bloco of h.split(';').map((x) => x.trim()).filter(Boolean)) {
    const m = bloco.match(/^((?:(?:Mo|Tu|We|Th|Fr|Sa|Su|PH)(?:-(?:Mo|Tu|We|Th|Fr|Sa|Su))?,?\s*)+)?\s*(off|closed|(?:\d\d:\d\d-\d\d:\d\d(?:,\s*)?)+)$/); if (!m) return null;
    const dias = new Set(); if (!m[1]) for (let i = 0; i < 7; i++) dias.add(i);
    else for (const p of m[1].split(',').map((x) => x.trim()).filter((x) => x && x !== 'PH')) { const [a, b] = p.split('-').map((x) => D7.indexOf(x)); for (let i = a; ; i = (i + 1) % 7) { dias.add(i); if (b === undefined || i === b) break; } }
    if (m[1] && !dias.size) continue;
    const horas = [...m[2].matchAll(/(\d\d):(\d\d)-(\d\d):(\d\d)/g)].map((x) => [+x[1] * 60 + +x[2], +x[3] * 60 + +x[4]]).map(([a, b]) => [a, b <= a ? b + 1440 : b]);
    if (dias.has(hoje)) r = horas.some(([a, b]) => min >= a && min < b) || (r === 'ontem' ? 'ontem' : false);
    if (dias.has((hoje + 6) % 7) && horas.some(([, b]) => min + 1440 < b)) r = r || 'ontem';
  }
  return !!r;
}
const onde = () => new Promise((ok) => { if (!navigator.geolocation) return ok(null); navigator.geolocation.getCurrentPosition((p) => ok([Math.round(p.coords.latitude * 1e3) / 1e3, Math.round(p.coords.longitude * 1e3) / 1e3, 900, 'perto de ti']), () => ok(null), { timeout: 9000, maximumAge: 5 * 60e3 }); });
async function base(p) {
  if (p.zona) return ZONA[p.zona];
  if (p.perto) return onde();
  if (p.sitio) { try { const d = await (await fetch(`https://photon.komoot.io/api/?limit=1&lat=38.72&lon=-9.14&q=${encodeURIComponent(p.sitio)}`, { signal: AbortSignal.timeout(6000) })).json(), g = d.features?.[0]; if (g && semAc(g.properties.name) === semAc(p.sitio)) return [g.geometry.coordinates[1], g.geometry.coordinates[0], 1200, 'na zona de ' + g.properties.name]; } catch (e) { /* segue com Lisboa */ } }
  return ZONA.lisboa;
}
/** Um sítio do OpenStreetMap, só com o que se usa. */
export const ficha = (t) => ({ nome: t.name, rua: t['addr:street'] || '', coz: String(t.cuisine || '').split(';').map((x) => NOME_COZ[x.trim()]).filter(Boolean).slice(0, 2), cozq: t.cuisine || '', h: t.opening_hours || '', la: t.la, lo: t.lo });
export async function perguntaMapa(q, espera = 20000) {
  const r = await fetch(OVERPASS, { method: 'POST', body: 'data=' + encodeURIComponent(q), headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, signal: AbortSignal.timeout(espera) });
  if (!r.ok) throw new Error('rede');
  return ((await r.json()).elements || []).map((e) => ({ ...(e.tags || {}), la: e.lat ?? e.center?.lat, lo: e.lon ?? e.center?.lon }));
}
async function procura(p, b) {
  const a = `(around:${b[2]},${b[0]},${b[1]})`, f = p.tipo === 'copo' ? '["amenity"~"^(bar|pub|biergarten)$"]' : `["amenity"="restaurant"]${p.coz ? `["cuisine"~"${p.coz[1]}",i]` : ''}`;
  const q = `[out:json][timeout:20];nwr${f}["name"]${a};out center 400;`, k = 'fp-sair2:' + q;
  try { const c = JSON.parse(sessionStorage.getItem(k) || 'null'); if (c && Date.now() - c.t < 36e5) return c.d; } catch (e) { /* sem cache */ }
  const vis = new Set(), d = (await perguntaMapa(q)).filter((t) => t.name && !t.brand && !t['disused:amenity'] && !vis.has(semAc(t.name)) && vis.add(semAc(t.name)))
    .map((t) => ({ ...ficha(t), s: (t.website || t['contact:website'] ? 2 : 0) + (t.opening_hours ? 1 : 0) + (t.phone || t['contact:phone'] ? 1 : 0) + (t['addr:street'] ? 1 : 0) + (t.wikidata ? 2 : 0) }));
  try { sessionStorage.setItem(k, JSON.stringify({ t: Date.now(), d })); } catch (e) { /* cheio */ }
  return d;
}
export const maps = (q) => 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(q);
const junta = (l) => (l.length < 2 ? l.join('') : l.slice(0, -1).join('; ') + '; ou ' + l[l.length - 1]);

/** Resposta da Angel, ou null se a pessoa não estiver a pedir um sítio. */
export async function falaSair(o) {
  let p = lerSair(o); if (!p) return null;
  let l, b;
  if (p.mais) { ({ p, b, l } = ultimo); if (!l.length) return { text: 'Já te disse todos os que encontrei. Experimenta outra zona.', go: null, links: ultimo.links }; } else {
    b = await base(p); if (!b) return { text: 'Para procurar perto de ti preciso da localização do telemóvel. Diz antes uma zona, como «no Chiado».', go: null };
    const cidade = b[3] === 'perto de ti' ? '' : p.zona && p.zona !== 'lisboa' && !FORA_LX.includes(p.zona) ? b[3].replace(/^(em|no|na|nas|nos) /, '') + ', Lisboa' : b[3].replace(/^(em|no|na|nas|nos|na zona de) /, '').replace(/^zona de /, '');
    const ver = [{ t: 'Ver avaliações no Google Maps', u: maps(`${p.tipo === 'copo' ? 'bares' : 'restaurantes' + (p.coz ? ' cozinha ' + p.coz[2] : '')}${cidade ? ' ' + cidade : ' perto de mim'}`) }];
    const g = await gostos(), bons = g.filter((x) => x.gosto > 0 && aberto(x.h) !== false && serve(x, p, b)).map((x) => ({ ...x, o: Math.random() })).sort((x, y) => x.o - y.o);
    try { l = await procura(p, b); } catch (e) { if (!bons.length) return { text: 'Não consegui ir buscar a lista agora, mas podes ver no Google Maps, já na pesquisa certa.', go: null, links: ver }; l = []; }
    // Fechados agora ficam de fora; os de horário desconhecido entram. Baralha entre os mais completos, para não dizer sempre os mesmos.
    l = l.filter((x) => aberto(x.h) !== false && !g.some((y) => mesmo(x.nome, y.nome) && (y.gosto < 0 || bons.includes(y)))).map((x) => ({ ...x, o: x.s + (aberto(x.h) ? 1.5 : 0) + Math.random() * 3 })).sort((x, y) => y.o - x.o);
    // Primeiro até dois dos que a pessoa já gostou, depois os novos.
    l = [...bons.slice(0, 2), ...l.slice(0, 1), ...bons.slice(2), ...l.slice(1)];
    ultimo = { t: 0, p, b, l, cidade, links: ver };
    if (!l.length) return { text: `Não encontrei ${p.tipo === 'copo' ? 'bares' : 'restaurantes'}${p.coz ? ' de cozinha ' + p.coz[2].replace(/^de /, '') : ''} ${b[3]} na minha lista. Vê no Google Maps.`, go: null, links: ver };
  }
  const tres = l.slice(0, 3), abertos = tres.filter((x) => aberto(x.h)).length; ultimo.l = l.slice(3); ultimo.t = Date.now();
  const diz = (x) => x.nome + (p.tipo === 'comer' && !p.coz && x.coz?.length ? `, cozinha ${x.coz.join(' e ')}` : '') + (x.rua ? `, ${/^(rua|avenida|travessa|calçada|largo|praça|beco|escadinhas|estrada)/i.test(x.rua) ? (/^(rua|avenida|travessa|calçada|praça|estrada)/i.test(x.rua) ? 'na ' : /^escad/i.test(x.rua) ? 'nas ' : 'no ') : 'em '}${x.rua}` : '');
  const T = b[3][0].toUpperCase() + b[3].slice(1), meus = tres.filter((x) => x.gosto > 0), novos = tres.filter((x) => !(x.gosto > 0));
  vistos = [...vistos.filter((x) => !tres.some((y) => mesmo(x.nome, y.nome))), ...tres.map((x) => ({ ...x, tipo: p.tipo, zona: x.zona || p.zona }))].slice(-30); ultimo.tres = tres;
  const frase = meus.length ? `${T}, dos que gostaste: ${junta(meus.map(diz))}.${novos.length ? ` Para experimentar: ${junta(novos.map(diz))}.` : ''}` : `${T}, ${tres.length > 1 ? 'tens' : 'encontrei'} ${junta(tres.map(diz))}.`;
  return { text: `${frase} ${abertos === tres.length ? 'Pelo horário, ' + (tres.length > 1 ? 'devem estar abertos' : 'deve estar aberto') + ' agora. ' : ''}${novos.length ? 'Não tenho avaliações, por isso confirma no mapa.' : ''}`.trim(), go: null, links: await botoes() };
}
/** Os últimos três sítios ditos, cada um com o mapa, «gostei» e «não quero». */
export async function botoes() {
  if (!ultimo?.tres) return []; const g = await gostos(), de = (x) => g.find((y) => mesmo(x.nome, y.nome))?.gosto || 0;
  return [...ultimo.tres.map((x) => ({ t: x.nome, u: maps([x.nome, x.rua, ultimo.cidade].filter(Boolean).join(', ')), b: [{ i: 'gosto', q: `${de(x) > 0 ? 'esquece' : 'gostei do'} «${x.nome}»`, l: `Gostei: ${x.nome}`, on: de(x) > 0 }, { i: 'x', q: `${de(x) < 0 ? 'esquece' : 'não quero o'} «${x.nome}»`, l: `Não sugerir: ${x.nome}`, on: de(x) < 0 }] })), ...ultimo.links, { t: '© OpenStreetMap', u: 'https://www.openstreetmap.org/copyright', fonte: true }];
}
