// Assistente de viagem: a partir de onde fico (ex.: Caniço), dos dias, do orçamento, dos locais que quero mesmo ver
// e das minhas prioridades, monta os dias com horas, deslocações, almoço, lanche e jantar, custos e dicas.
// Tudo gratuito e sem chave:
// - OpenStreetMap / Overpass (locais de interesse, praias, miradouros, restaurantes, pastelarias)
// - Photon (procurar um local pelo nome)
// - Open-Meteo (previsão do tempo e pôr do sol, quando a viagem está a menos de 16 dias)
import { icon } from './icones.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const eur = (n) => (Number(n) || 0).toLocaleString('pt-PT', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
const MES3 = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const SEM = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const dkey = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const fromKey = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const hm = (min) => String(Math.floor(min / 60) % 24).padStart(2, '0') + ':' + String(Math.round(min % 60)).padStart(2, '0');
const toMin = (h) => { const [a, b] = String(h).split(':').map(Number); return a * 60 + (b || 0); };
const km = (a, b) => { const R = 6371, dLa = (b.lat - a.lat) * Math.PI / 180, dLo = (b.lon - a.lon) * Math.PI / 180; const x = Math.sin(dLa / 2) ** 2 + Math.cos(a.lat * Math.PI / 180) * Math.cos(b.lat * Math.PI / 180) * Math.sin(dLo / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(x)); };

export const PRIORIDADES = [
  ['maximo', 'Ver o máximo de locais', 'Dias mais longos, mais visitas e menos tempo em cada uma.'],
  ['praia', 'Mais tempo de praia', 'Uma tarde de praia nos dias com melhor tempo.'],
  ['calmo', 'Ritmo calmo', 'Começa mais tarde, menos visitas e pausas.'],
  ['poupar', 'Gastar pouco', 'Primeiro os locais grátis e refeições económicas.'],
  ['natureza', 'Natureza e trilhos', 'Miradouros, picos, cascatas, levadas e parques naturais.'],
  ['cultura', 'Cultura e monumentos', 'Museus, igrejas, fortes e centros históricos.'],
  ['comer', 'Gastronomia', 'Mais tempo às refeições e mercados locais.'],
  ['por-do-sol', 'Pôr do sol', 'Acaba o dia num miradouro à hora do pôr do sol.'],
  ['menos-carro', 'Menos tempo na estrada', 'Junta as visitas por zonas, perto de onde ficas.'],
  ['criancas', 'Com crianças', 'Parques, praias, jardins e animais; pausas mais longas.']
];
export const TRANSPORTES = [['carro', 'Carro alugado'], ['publico', 'Transportes e táxi'], ['pe', 'A pé']];
const VEL = { carro: 38, publico: 20, pe: 4.5 };      // km/h efetivos (inclui curvas e trânsito)
const EXTRA = { carro: 8, publico: 12, pe: 0 };        // minutos para estacionar / esperar
const RAIO = { carro: 45, publico: 20, pe: 3.5 };      // km à volta da base

// Categorias: duração (min), custo de entrada estimado (€/pessoa), interior?
const CAT = {
  praia: { n: 'Praia', dur: 150, custo: 0 }, miradouro: { n: 'Miradouro', dur: 30, custo: 0 }, natureza: { n: 'Natureza', dur: 120, custo: 0 },
  trilho: { n: 'Trilho / levada', dur: 180, custo: 0 }, jardim: { n: 'Jardim / parque', dur: 75, custo: 5 }, museu: { n: 'Museu', dur: 90, custo: 8, dentro: true },
  monumento: { n: 'Monumento', dur: 45, custo: 3 }, igreja: { n: 'Igreja', dur: 30, custo: 0, dentro: true }, atracao: { n: 'Atração', dur: 75, custo: 10 },
  animais: { n: 'Animais', dur: 120, custo: 18, dentro: true }, mercado: { n: 'Mercado', dur: 60, custo: 0, dentro: true }, centro: { n: 'Centro histórico', dur: 90, custo: 0 }
};
const PESO = {
  maximo: { miradouro: 1, monumento: 1, igreja: 1, atracao: 1 }, praia: { praia: 4 }, calmo: { jardim: 1, praia: 1, miradouro: 1 },
  poupar: {}, natureza: { natureza: 3, trilho: 3, miradouro: 2, jardim: 1 }, cultura: { museu: 3, monumento: 3, igreja: 2, centro: 3 },
  comer: { mercado: 3 }, 'por-do-sol': { miradouro: 2 }, 'menos-carro': {}, criancas: { animais: 3, jardim: 2, praia: 2, atracao: 1 }
};
const FORA = ['praia', 'miradouro', 'natureza', 'trilho', 'jardim']; // só com luz do dia
const REFEICAO = [[12, 4, 15], [20, 6, 28], [35, 10, 50]]; // almoço, lanche, jantar por pessoa: económico, médio, conforto

function categoria(t) {
  if (t.natural === 'beach' || t.leisure === 'beach_resort') return 'praia';
  if (t.tourism === 'viewpoint') return 'miradouro';
  if (t.tourism === 'museum' || t.tourism === 'gallery') return 'museu';
  if (/zoo|aquarium/.test(t.tourism || '')) return 'animais';
  if (t.tourism === 'theme_park' || t.leisure === 'water_park') return 'atracao';
  if (t.amenity === 'marketplace') return 'mercado';
  if (t.amenity === 'place_of_worship' || /church|chapel|cathedral/.test(t.historic || '') || t.building === 'church') return 'igreja';
  if (t.historic) return 'monumento';
  if (t.leisure === 'garden' || t.leisure === 'park') return 'jardim';
  if (t.leisure === 'nature_reserve' || t.boundary === 'protected_area' || /peak|waterfall|cave_entrance|cliff|bay|cape/.test(t.natural || '')) return 'natureza';
  if (t.route === 'hiking' || t.waterway === 'canal' || /levada/i.test(t.name || '')) return 'trilho';
  if (t.place === 'town' || t.place === 'village') return 'centro';
  return 'atracao';
}

// ---------- serviços gratuitos ----------
const OVERPASS = 'https://overpass-api.de/api/interpreter';
function cacheGet(k, ttl) { try { const c = JSON.parse(localStorage.getItem(k) || 'null'); if (c && Date.now() - c.t < ttl) return c.d; } catch { /* nada */ } return undefined; }
function cacheSet(k, d) { try { localStorage.setItem(k, JSON.stringify({ t: Date.now(), d })); } catch { /* cheio */ } }
async function overpass(q, k, ttl = 7 * 864e5) {
  const c = cacheGet(k, ttl); if (c !== undefined) return c;
  const r = await fetch(OVERPASS, { method: 'POST', body: 'data=' + encodeURIComponent(q), headers: { 'Content-Type': 'application/x-www-form-urlencoded' } });
  if (r.status === 429 || r.status === 504) throw new Error('ocupado'); if (!r.ok) throw new Error('rede');
  const d = await r.json(); cacheSet(k, d); return d;
}
export async function procurarLocal(q, perto) {
  const u = `https://photon.komoot.io/api/?limit=6&q=${encodeURIComponent(q)}${perto ? `&lat=${perto.lat}&lon=${perto.lon}` : ''}`;
  const r = await fetch(u); if (!r.ok) throw new Error('rede'); const d = await r.json();
  return (d.features || []).map((f) => ({ nome: f.properties.name || q, sub: [f.properties.city || f.properties.town || f.properties.village, f.properties.state, f.properties.country].filter(Boolean).filter((x, i, a) => a.indexOf(x) === i).join(', '), lat: f.geometry.coordinates[1], lon: f.geometry.coordinates[0], t: { [f.properties.osm_key]: f.properties.osm_value, name: f.properties.name } }));
}
const P4 = (n) => Math.round(n * 1e4) / 1e4;
export async function locaisPerto(base, raioKm) {
  const R = Math.round(raioKm * 1000), A = `(around:${R},${P4(base.lat)},${P4(base.lon)})`;
  const q = `[out:json][timeout:30];(
    nwr["tourism"~"^(attraction|museum|viewpoint|gallery|zoo|aquarium|theme_park)$"]["name"]${A};
    nwr["historic"~"^(monument|castle|fort|church|chapel|ruins|archaeological_site|manor|tower|city_gate)$"]["name"]${A};
    nwr["natural"="beach"]["name"]${A};
    nwr["leisure"~"^(garden|park|nature_reserve|water_park|beach_resort)$"]["name"]["wikidata"]${A};
    nwr["natural"~"^(peak|waterfall|cave_entrance|cape)$"]["name"]["wikidata"]${A};
    nwr["amenity"="marketplace"]["name"]${A};
    nwr["amenity"="place_of_worship"]["name"]["wikidata"]${A};
  );out center tags 400;`;
  const d = await overpass(q, `fp-ov:${P4(base.lat)},${P4(base.lon)},${R}`);
  const vistos = new Set();
  return (d.elements || []).map((e) => {
    const t = e.tags || {}; const lat = e.lat ?? e.center?.lat, lon = e.lon ?? e.center?.lon; if (!lat || !t.name) return null;
    const cat = categoria(t);
    const nota = (t.wikidata ? 3 : 0) + (t.wikipedia ? 2 : 0) + (t.tourism === 'attraction' ? 1 : 0) + (t.heritage ? 1 : 0) + (t.website ? 0.5 : 0) + (t['name:en'] ? 0.5 : 0);
    const gratis = t.fee === 'no' || ['praia', 'miradouro', 'igreja', 'centro', 'natureza', 'trilho', 'mercado'].includes(cat);
    return { id: e.type + e.id, nome: t['name:pt'] || t.name, lat, lon, cat, nota, gratis, horario: t.opening_hours || '', site: t.website || '' };
  }).filter((x) => x && !vistos.has(x.nome.toLowerCase()) && vistos.add(x.nome.toLowerCase()));
}
// Restaurantes e pastelarias perto de vários pontos (um só pedido).
export async function comerPerto(pontos) {
  if (!pontos.length) return [];
  const A = pontos.map((p) => `nwr["amenity"~"^(restaurant|cafe)$"]["name"](around:1500,${P4(p.lat)},${P4(p.lon)});nwr["shop"~"^(pastry|bakery)$"]["name"](around:1500,${P4(p.lat)},${P4(p.lon)});`).join('');
  const d = await overpass(`[out:json][timeout:30];(${A});out center tags 600;`, 'fp-ovc:' + pontos.map((p) => P4(p.lat) + ',' + P4(p.lon)).join(';'));
  return (d.elements || []).map((e) => { const t = e.tags || {}; const lat = e.lat ?? e.center?.lat, lon = e.lon ?? e.center?.lon; if (!lat) return null;
    return { nome: t.name, lat, lon, tipo: t.amenity === 'restaurant' ? 'restaurante' : 'cafe', cozinha: t.cuisine || '', local: /regional|portuguese|madeiran|traditional|seafood|fish/.test(t.cuisine || ''), horario: t.opening_hours || '', nota: (t.website ? 1 : 0) + (t.cuisine ? 1 : 0) + (t.opening_hours ? 0.5 : 0) + (t.wikidata ? 2 : 0) };
  }).filter(Boolean);
}
export async function tempoEm(base, ini, fim) {
  try {
    const lim = new Date(); lim.setDate(lim.getDate() + 15); const hoje = dkey(new Date());
    if (!ini || ini > dkey(lim) || fim < hoje) return null;
    const a = ini < hoje ? hoje : ini, b = fim > dkey(lim) ? dkey(lim) : fim;
    const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${base.lat}&longitude=${base.lon}&daily=weather_code,temperature_2m_max,precipitation_probability_max,sunset&timezone=auto&start_date=${a}&end_date=${b}`);
    if (!r.ok) return null; const d = await r.json(); const out = {};
    (d.daily?.time || []).forEach((t, i) => { out[t] = { code: d.daily.weather_code[i], max: d.daily.temperature_2m_max[i], chuva: d.daily.precipitation_probability_max?.[i] ?? 0, sol: (d.daily.sunset?.[i] || '').slice(11, 16) }; });
    return out;
  } catch { return null; }
}
// Pôr do sol aproximado (sem internet), em hora local de Portugal.
const porDoSolAprox = (k) => { const m = k ? fromKey(k).getMonth() : 6; return ['17:50', '18:25', '19:50', '20:20', '20:50', '21:10', '21:10', '20:45', '20:00', '19:15', '17:35', '17:20'][m]; };

// ---------- o plano ----------
export function planear({ base, dias, datas, pessoas, orcamento, transporte, prios, quero, locais, comida, tempo }) {
  const P = new Set(prios);
  const ritmo = P.has('calmo') || P.has('criancas') ? 'calmo' : P.has('maximo') ? 'maximo' : 'normal';
  const ini = { calmo: 10 * 60, normal: 9 * 60 + 30, maximo: 8 * 60 + 30 }[ritmo];
  const fimVisitas = { calmo: 18 * 60 + 30, normal: 19 * 60 + 15, maximo: 20 * 60 }[ritmo];
  const alvoDia = { calmo: 3, normal: 5, maximo: 7 }[ritmo];
  const fatorDur = { calmo: 1.2, normal: 1, maximo: 0.75 }[ritmo];
  const raio = RAIO[transporte] * (P.has('menos-carro') ? 0.55 : 1);
  const viagem = (a, b) => { const d = km(a, b) * (transporte === 'pe' ? 1.2 : 1.35); return { km: d, min: Math.max(5, Math.round(d / VEL[transporte] * 60 + (d > 0.8 ? EXTRA[transporte] : 0))) }; };
  // orçamento por refeição
  const gastoDiaLivre = orcamento > 0 ? orcamento / dias / pessoas : 60;
  let tier = gastoDiaLivre < 45 ? 0 : gastoDiaLivre < 90 ? 1 : 2; if (P.has('poupar')) tier = Math.max(0, tier - 1); if (P.has('comer') && !P.has('poupar')) tier = Math.min(2, tier + 1);
  // pontuação das sugestões
  const pont = (l) => { let s = l.nota; for (const p of P) s += (PESO[p]?.[l.cat] || 0); if (P.has('poupar') && l.gratis) s += 2; if (P.has('poupar') && !l.gratis) s -= 1.5; const d = km(base, l); s -= d / raio * 2.5; if (P.has('menos-carro')) s -= d / raio * 3; return s; };
  const queroIds = new Set(quero.map((q) => q.id));
  const repetido = (l) => quero.some((q) => km(q, l) < 0.4 || (q.nome || '').toLowerCase() === (l.nome || '').toLowerCase());
  const sugest = locais.filter((l) => !queroIds.has(l.id) && !repetido(l) && km(base, l) <= raio).map((l) => ({ ...l, s: pont(l) })).sort((a, b) => b.s - a.s);
  // praias: uma por dia de praia, as melhores
  const nPraia = P.has('praia') ? Math.max(1, Math.round(dias * 0.7)) : 0;
  const praias = sugest.filter((l) => l.cat === 'praia').slice(0, nPraia);
  const outros = sugest.filter((l) => l.cat !== 'praia' || P.has('praia') === false).filter((l) => !praias.includes(l));
  const total = Math.max(quero.length, alvoDia * dias);
  const escolhidos = [...quero.map((q) => ({ ...q, quero: true })), ...praias.map((p) => ({ ...p, praiaDia: true })), ...outros].slice(0, Math.max(total + 4, quero.length + praias.length));
  // agrupa por zona: um grupo por dia
  const grupos = Array.from({ length: dias }, () => ({ itens: [], min: 0 }));
  const custoTempo = (l) => (l.praiaDia ? (ritmo === 'calmo' ? 210 : 180) : CAT[l.cat]?.dur || 60) * (l.praiaDia ? 1 : fatorDur);
  const capDia = fimVisitas - ini - 90 - 45; // menos almoço e lanche
  const sementes = []; const fonte = escolhidos.filter((l) => l.quero).concat(escolhidos.filter((l) => !l.quero));
  if (fonte.length) { sementes.push(fonte.slice().sort((a, b) => km(base, b) - km(base, a))[0]); while (sementes.length < Math.min(dias, fonte.length)) { let m = null, md = -1; for (const f of fonte) { if (sementes.includes(f)) continue; const d = Math.min(...sementes.map((s) => km(s, f))); if (d > md) { md = d; m = f; } } if (!m) break; sementes.push(m); } }
  const naoCoube = [];
  const coloca = (l, obrigatorio) => {
    const ord = sementes.map((s, i) => ({ i, d: km(s, l) })).sort((a, b) => a.d - b.d);
    for (const { i } of ord) { const g = grupos[i]; const t = custoTempo(l) + 25; if (g.min + t <= capDia || (obrigatorio && g.min + t <= capDia + 90)) { if (l.praiaDia && g.itens.some((x) => x.praiaDia)) continue; g.itens.push(l); g.min += t; return true; } }
    return false;
  };
  for (const l of escolhidos.filter((x) => x.quero)) if (!coloca(l, true)) naoCoube.push(l);
  for (const l of escolhidos.filter((x) => x.praiaDia)) coloca(l, false);
  for (const l of escolhidos.filter((x) => !x.quero && !x.praiaDia)) { if (grupos.every((g) => g.itens.length >= alvoDia || g.min > capDia - 40)) break; coloca(l, false); }
  // datas: praia nos dias de mais sol, interiores nos dias de chuva
  let ordemDias = datas.map((d, i) => ({ d, i }));
  if (tempo) {
    const sol = (d) => { const t = tempo[d]; return t ? (t.code <= 3 ? 2 : t.code < 50 ? 1 : 0) + (t.max || 20) / 30 - (t.chuva || 0) / 50 : 1; };
    const gPraia = grupos.map((g, i) => ({ i, p: g.itens.reduce((a, x) => a + (x.praiaDia ? 4 : x.cat === 'praia' ? 2 : ['miradouro', 'trilho', 'natureza'].includes(x.cat) ? 1 : CAT[x.cat]?.dentro ? -1 : 0), 0) }));
    const diasSol = datas.slice().sort((a, b) => sol(b) - sol(a)); gPraia.sort((a, b) => b.p - a.p);
    ordemDias = gPraia.map((g, k) => ({ d: diasSol[k], i: g.i })).sort((a, b) => String(a.d).localeCompare(String(b.d)));
  }
  // comida perto
  const usados = new Set();
  const pickComer = (pos, tipo) => {
    let l = comida.filter((c) => !usados.has(c.nome) && (tipo === 'cafe' ? c.tipo === 'cafe' : c.tipo === 'restaurante'));
    if (!l.length) return null;
    l = l.map((c) => ({ c, s: -km(pos, c) * 2 + c.nota * 0.4 + (P.has('comer') && c.local ? 1.5 : 0) })).sort((a, b) => b.s - a.s);
    const c = l[0].c; if (km(pos, c) > 4) return null; usados.add(c.nome); return c;
  };
  const refeicaoCusto = REFEICAO[tier];
  // horário de cada dia
  const plano = ordemDias.map(({ d, i }, n) => {
    const g = grupos[i]; let pos = base; let t = ini; const linhas = []; let kmDia = 0, entradas = 0;
    // ordem: vizinho mais próximo a partir da base; praia depois do almoço
    const resto = g.itens.filter((x) => !x.praiaDia); const praia = g.itens.find((x) => x.praiaDia);
    const ord = []; let p = base; while (resto.length) { resto.sort((a, b) => km(p, a) - km(p, b)); const x = resto.shift(); ord.push(x); p = x; }
    const solHora = toMin((tempo?.[d]?.sol) || porDoSolAprox(d));
    let miradouroFinal = null;
    if (P.has('por-do-sol')) { const k = ord.findIndex((x) => x.cat === 'miradouro'); if (k >= 0) miradouroFinal = ord.splice(k, 1)[0]; }
    let almocou = false, lanchou = false;
    const vai = (dest, rotulo) => { const v = viagem(pos, dest); if (v.km > 0.3) { linhas.push({ tipo: 'transporte', hora: hm(t), min: v.min, km: v.km, txt: rotulo }); t += v.min; kmDia += v.km; } pos = dest; };
    const almoco = () => { const c = pickComer(pos, 'restaurante'); const dur = P.has('comer') ? 100 : ritmo === 'maximo' ? 60 : 75; if (c) vai(c, c.nome); linhas.push({ tipo: 'comida', ref: 'Almoço', hora: hm(t), dur, nome: c ? c.nome : 'Almoço perto daqui', c, custo: refeicaoCusto[0] }); t += dur; almocou = true; };
    const lanche = () => { const c = pickComer(pos, 'cafe'); if (c) vai(c, c.nome); linhas.push({ tipo: 'comida', ref: 'Lanche', hora: hm(t), dur: 30, nome: c ? c.nome : 'Lanche (pastelaria perto)', c, custo: refeicaoCusto[1] }); t += 30; lanchou = true; };
    const visita = (x) => { vai(x, x.nome); let dur = Math.round(x.praiaDia ? custoTempo(x) : (CAT[x.cat]?.dur || 60) * fatorDur); if (x.praiaDia && !almocou) dur = Math.max(120, Math.min(dur, 13 * 60 + 30 - t)); if (x.praiaDia && almocou) dur = Math.max(90, Math.min(dur, solHora - t)); if (x.praiaDia) dur = Math.round(dur / 15) * 15; linhas.push({ tipo: 'visita', hora: hm(t), dur, l: x, custo: x.gratis ? 0 : CAT[x.cat]?.custo || 0 }); entradas += (x.gratis ? 0 : CAT[x.cat]?.custo || 0); t += dur; if (ritmo === 'calmo') t += 15; };
    const fila = praia ? (() => { const meio = Math.max(1, Math.ceil(ord.length / 2)); return [...ord.slice(0, meio), 'almoco', praia, ...ord.slice(meio)]; })() : [...ord];
    for (let k = 0; k < fila.length; k++) {
      const x = fila[k];
      if (x === 'almoco') {
        if (almocou) continue;
        // manhã curta: traz para a manhã visitas da tarde que caibam antes do almoço
        while (t < 11 * 60 + 45) { const j = fila.findIndex((y, jj) => jj > k + 1 && y && y !== 'almoco' && !y.praiaDia && t + viagem(pos, y).min + (CAT[y.cat]?.dur || 60) * fatorDur <= 13 * 60 + 15); if (j < 0) break; const [y] = fila.splice(j, 1); visita(y); }
        // ainda cedo: praia de manhã e almoço depois
        if (t < 11 * 60 + 15 && fila[k + 1]?.praiaDia) { fila.splice(k, 2, fila[k + 1], 'almoco'); k--; continue; }
        if (t < 12 * 60) { linhas.push({ tipo: 'livre', hora: hm(t), dur: 12 * 60 + 15 - t }); t = 12 * 60 + 15; }
        almoco(); continue;
      }
      if (!almocou && t >= 12 * 60 + 30) almoco();
      if (almocou && !lanchou && t >= 16 * 60 + 15) lanche();
      const prev = viagem(pos, x).min + (x.praiaDia ? custoTempo(x) : (CAT[x.cat]?.dur || 60) * fatorDur);
      const fora = FORA.includes(x.cat) && t + prev > solHora + 20;
      if ((t + prev > fimVisitas + (x.quero ? 60 : 0) || fora) && !x.praiaDia) { naoCoube.push(x); continue; }
      visita(x);
    }
    if (!almocou) almoco();
    if (!lanchou && t < 18 * 60) lanche();
    if (miradouroFinal && t + viagem(pos, miradouroFinal).min > solHora + 10) { naoCoube.push(miradouroFinal); miradouroFinal = null; }
    if (miradouroFinal) { const chegar = solHora - 30; if (t < chegar) { linhas.push({ tipo: 'livre', hora: hm(t), dur: chegar - t - viagem(pos, miradouroFinal).min }); t = chegar - viagem(pos, miradouroFinal).min; } vai(miradouroFinal, miradouroFinal.nome); linhas.push({ tipo: 'visita', hora: hm(t), dur: 45, l: miradouroFinal, sol: hm(solHora), custo: 0 }); t += 45; }
    // jantar: perto da base no ritmo calmo ou com crianças, senão perto de onde acaba o dia
    const jantarPerto = ritmo === 'calmo' || P.has('menos-carro') || km(pos, base) > 15 ? base : pos;
    if (jantarPerto === base) vai(base, 'De volta a ' + base.nome);
    const horaJantar = ritmo === 'maximo' ? 20 * 60 + 30 : 20 * 60;
    if (horaJantar - t > 40) linhas.push({ tipo: 'livre', hora: hm(t), dur: horaJantar - t - 15 });
    t = Math.max(t, horaJantar);
    const cj = pickComer(pos, 'restaurante'); if (cj) vai(cj, cj.nome);
    linhas.push({ tipo: 'comida', ref: 'Jantar', hora: hm(Math.max(t, 19 * 60 + 30)), dur: P.has('comer') ? 110 : 90, nome: cj ? cj.nome : jantarPerto === base ? 'Jantar perto de ' + base.nome : 'Jantar perto daqui', c: cj, custo: refeicaoCusto[2] });
    if (pos !== base) { const v = viagem(pos, base); kmDia += v.km; linhas.push({ tipo: 'transporte', hora: '', min: v.min, km: v.km, txt: 'Regresso a ' + base.nome, fim: true }); }
    const transp = transporte === 'carro' ? 0.12 * kmDia : transporte === 'publico' ? 6 * pessoas + Math.max(0, kmDia - 15) * 0.4 : 0;
    const comer = (refeicaoCusto[0] + refeicaoCusto[1] + refeicaoCusto[2]) * pessoas;
    return { d, n: n + 1, linhas, km: Math.round(kmDia), custo: { comida: comer, entradas: entradas * pessoas, transporte: Math.round(transp) }, tempo: tempo?.[d] || null };
  });
  const aluguer = transporte === 'carro' ? 35 * dias : 0;
  const totais = plano.reduce((a, p) => ({ comida: a.comida + p.custo.comida, entradas: a.entradas + p.custo.entradas, transporte: a.transporte + p.custo.transporte }), { comida: 0, entradas: 0, transporte: aluguer });
  totais.total = totais.comida + totais.entradas + totais.transporte;
  const visitados = new Set(plano.flatMap((p) => p.linhas.filter((l) => l.tipo === 'visita').map((l) => l.l.id)));
  const extra = sugest.filter((l) => !visitados.has(l.id)).slice(0, 12);
  return { plano, totais, aluguer, tier, ritmo, naoCoube: naoCoube.filter((l, i, a) => a.indexOf(l) === i && !visitados.has(l.id)), extra, dicas: dicas({ P, transporte, plano, totais, orcamento, sugest, tier, tempo }) };
}

function dicas({ P, transporte, plano, totais, orcamento, sugest, tier, tempo }) {
  const d = [];
  const gratis = plano.flatMap((p) => p.linhas).filter((l) => l.tipo === 'visita' && l.custo === 0).length;
  if (gratis) d.push(`${gratis} das visitas são gratuitas (praias, miradouros, igrejas, centros).`);
  if (orcamento > 0) { if (totais.total > orcamento) d.push(`O plano custa ${eur(totais.total)}: passa ${eur(totais.total - orcamento)} do orçamento. Ativa «Gastar pouco» ou tira visitas pagas.`); else d.push(`O plano custa cerca de ${eur(totais.total)}. Sobram ${eur(orcamento - totais.total)} para extras e imprevistos.`); }
  if (transporte === 'carro') d.push('Reserva o carro com antecedência e compara preços: no verão esgota e fica mais caro. Seguro sem franquia evita surpresas.');
  if (transporte === 'publico') d.push('Pergunta por passes de vários dias nos transportes: costumam sair mais baratos do que bilhetes avulso.');
  if (tier === 0) d.push('Para poupar nas refeições, procura o «prato do dia» ao almoço: é a forma mais barata de comer bem.');
  if (plano.some((p) => p.linhas.some((l) => l.l && (l.l.cat === 'trilho' || l.l.cat === 'natureza')))) d.push('Nos trilhos e na serra leva casaco, água e calçado fechado: o tempo muda depressa e há sítios sem rede.');
  if (plano.some((p) => p.linhas.some((l) => l.l && l.l.cat === 'museu'))) d.push('Vê os dias de entrada gratuita dos museus (muitas vezes ao domingo de manhã) e compra bilhetes online para não ficares na fila.');
  if (P.has('praia')) d.push('A praia ficou nos dias com melhor previsão' + (tempo ? '.' : ' (a previsão só aparece 16 dias antes; volta a planear perto da data).'));
  if (P.has('por-do-sol')) d.push('Chega ao miradouro do pôr do sol uns 30 minutos antes: os melhores lugares enchem.');
  const longe = plano.filter((p) => p.km > 120).length; if (longe) d.push(`${longe === 1 ? 'Há um dia' : `Há ${longe} dias`} com muitos quilómetros. Se quiseres menos estrada, ativa «Menos tempo na estrada».`);
  if (!sugest.length) d.push('Não encontrei locais de interesse à volta desta base. Junta tu os locais que queres ver.');
  return d;
}

export const linkPercurso = (base, linhas) => {
  const pts = linhas.filter((l) => (l.tipo === 'visita' && l.l) || (l.tipo === 'comida' && l.c)).map((l) => l.l || l.c).slice(0, 9);
  if (!pts.length) return '';
  return 'https://www.google.com/maps/dir/' + [base, ...pts, base].map((p) => `${P4(p.lat)},${P4(p.lon)}`).join('/');
};
export const linkLocal = (p) => `https://www.google.com/maps/search/?api=1&query=${P4(p.lat)},${P4(p.lon)}`;
const COZ = { regional: 'regional', portuguese: 'portuguesa', seafood: 'marisco', fish: 'peixe', pizza: 'pizza', italian: 'italiana', burger: 'hambúrgueres', steak_house: 'carne', grill: 'grelhados', barbecue: 'grelhados', chinese: 'chinesa', japanese: 'japonesa', sushi: 'sushi', indian: 'indiana', vegetarian: 'vegetariana', vegan: 'vegana', international: 'internacional', mediterranean: 'mediterrânica', coffee_shop: 'café', cake: 'bolos', pastry: 'pastelaria', sandwich: 'sandes', ice_cream: 'gelados', french: 'francesa', spanish: 'espanhola', brazilian: 'brasileira', mexican: 'mexicana', kebab: 'kebab', chicken: 'frango', local: 'local', traditional: 'tradicional', tapas: 'petiscos', madeiran: 'madeirense', asian: 'asiática', thai: 'tailandesa' };
export const nomeCozinha = (c) => { const k = String(c || '').split(';')[0].trim().toLowerCase(); return k ? 'cozinha ' + (COZ[k] || k.replace(/_/g, ' ')) : ''; };
export const nomeCat = (c) => CAT[c]?.n || 'Local';
export { esc, eur, MES3, SEM, fromKey, dkey, icon };
