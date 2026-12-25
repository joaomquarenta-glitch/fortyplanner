// Angel: «qual é a capital da Austrália», «quantos habitantes tem o Japão», «que moeda se usa na Suíça», «quem é o presidente de França».
// Capital, línguas, moeda, área e vizinhos estão aqui e respondem sem internet (base: github.com/mledoze/countries, ODbL).
// População e governantes mudam: vêm do Wikidata na hora, com o ano. Só sai daqui o código do país.
import { wd, val, nomesDe, semAc } from './vg-filmes.js';

// código|capital|continente|línguas|moedas|área em km²|vizinhos
const TAB = 'AD|Andorra-a-Velha|EU|cat|EUR|468|FR+ES;AE|Abu Dhabi|AS|ara|AED|83600|OM+SA;AF|Cabul|AS|prs+pus+tuk|AFN|652230|IR+PK+TM+UZ+TJ+CN;AG|Saint John’s|CA|eng|XCD|442|;AL|Tirana|EU|sqi|ALL|28748|ME+GR+MK+XK;AM|Erevan|AS|hye|AMD|29743|AZ+GE+IR+TR;AO|Luanda|AF|por|AOA|1246700|CG+CD+ZM+NA;AR|Buenos Aires|SA|grn+spa|ARS|2780400|BO+BR+CL+PY+UY;AT|Viena|EU|deu|EUR|83871|CZ+DE+HU+IT+LI+SK+SI+CH;AU|Camberra|OC|eng|AUD|7692024|;AZ|Bacu|AS|aze+rus|AZN|86600|AM+GE+IR+RU+TR;BA|Sarajevo|EU|bos+hrv+srp|BAM|51209|HR+ME+RS;BB|Bridgetown|CA|eng|BBD|430|;BD|Daca|AS|ben|BDT|147570|MM+IN;BE|Bruxelas|EU|nld+fra+deu|EUR|30528|FR+DE+LU+NL;BF|Ouagadougou|AF|fra|XOF|272967|BJ+CI+GH+ML+NE+TG;BG|Sófia|EU|bul|EUR|110879|GR+MK+RO+RS+TR;BH|Manama|AS|ara|BHD|765|;BI|Gitega|AF|fra+run|BIF|27834|CD+RW+TZ;BJ|Porto-Novo|AF|fra|XOF|112622|BF+NE+NG+TG;BN|Bandar Seri Begawan|AS|msa|BND+SGD|5765|MY;BO|Sucre, mas o governo está em La Paz|SA|spa|BOB|1098581|AR+BR+CL+PY+PE;BR|Brasília|SA|por|BRL|8515767|AR+BO+CO+GF+GY+PY+PE+SR+UY+VE;BS|Nassau|CA|eng|BSD+USD|13943|;BT|Timphu|AS|dzo|BTN+INR|38394|CN+IN;BW|Gaborone|AF|eng+tsn|BWP|582000|NA+ZA+ZM+ZW;BY|Minsk|EU|bel+rus|BYN|207600|LV+LT+PL+RU+UA;BZ|Belmopan|CA|eng+spa|BZD|22966|GT+MX;CA|Otava|NA|eng+fra|CAD|9984670|US;CD|Kinshasa|AF|fra|CDF|2344858|AO+BI+CF+CG+RW+SS+TZ+UG+ZM;CF|Bangui|AF|fra+sag|XAF|622984|CM+TD+CD+CG+SS+SD;CG|Brazzaville|AF|fra+kon+lin|XAF|342000|AO+CM+CF+CD+GA;CH|Berna|EU|deu+fra+ita+roh|CHF|41284|AT+FR+IT+LI+DE;CI|Yamoussoukro|AF|fra|XOF|322463|BF+GH+GN+LR+ML;CL|Santiago|SA|spa|CLP|756102|AR+BO+PE;CM|Iaundé|AF|eng+fra|XAF|475442|CF+TD+CG+GQ+GA+NG;CN|Pequim|AS|zho|CNY|9706961|AF+BT+MM+HK+IN+KZ+NP+KP+KG+LA+MO+MN+PK+RU+TJ+VN;CO|Bogotá|SA|spa|COP|1141748|BR+EC+PA+PE+VE;CR|San José|CA|spa|CRC|51100|NI+PA;CU|Havana|CA|spa|CUP|109884|;CV|Praia|AF|por|CVE|4033|;CY|Nicósia|EU|ell+tur|EUR|9251|;CZ|Praga|EU|ces+slk|CZK|78865|AT+DE+PL+SK;DE|Berlim|EU|deu|EUR|357114|AT+BE+CZ+DK+FR+LU+NL+PL+CH;DJ|Jibuti|AF|ara+fra|DJF|23200|ER+ET+SO;DK|Copenhaga|EU|dan|DKK|43094|DE;DM|Roseau|CA|eng|XCD|751|;DO|São Domingos|CA|spa|DOP|48671|HT;DZ|Argel|AF|ara+ber|DZD|2381741|TN+LY+NE+EH+MR+ML+MA;EC|Quito|SA|spa|USD|276841|CO+PE;EE|Talin|EU|est|EUR|45227|LV+RU;EG|Cairo|AF|ara|EGP|1002450|IL+LY+PS+SD;ER|Asmara|AF|ara+eng+tir|ERN|117600|DJ+ET+SD;ES|Madrid|EU|spa|EUR|505992|AD+FR+GI+PT+MA;ET|Adis Abeba|AF|amh|ETB|1104300|DJ+ER+KE+SO+SS+SD;FI|Helsínquia|EU|fin+swe|EUR|338424|NO+SE+RU;FJ|Suva|OC|eng+fij|FJD|18272|;FM|Palikir|OC|eng|USD|702|;FR|Paris|EU|fra|EUR|551695|AD+BE+DE+IT+LU+MC+ES+CH;GA|Libreville|AF|fra|XAF|267668|CM+CG+GQ;GB|Londres|EU|eng|GBP|242900|IE;GD|St. George’s|CA|eng|XCD|344|;GE|Tiblíssi|AS|kat|GEL|69700|AM+AZ+RU+TR;GH|Acra|AF|eng|GHS|238533|BF+CI+TG;GM|Banjul|AF|eng|GMD|10689|SN;GN|Conacri|AF|fra|GNF|245857|CI+GW+LR+ML+SN+SL;GQ|Ciudad de la Paz|AF|fra+por+spa|XAF|28051|CM+GA;GR|Atenas|EU|ell|EUR|131990|AL+BG+TR+MK;GT|Cidade da Guatemala|CA|spa|GTQ|108889|BZ+SV+HN+MX;GW|Bissau|AF|por|XOF|36125|GN+SN;GY|Georgetown|SA|eng|GYD|214969|BR+SR+VE;HN|Tegucigalpa|CA|spa|HNL|112492|GT+SV+NI;HR|Zagrebe|EU|hrv|EUR|56594|BA+HU+ME+RS+SI;HT|Port-au-Prince|CA|fra+hat|HTG|27750|DO;HU|Budapeste|EU|hun|HUF|93028|AT+HR+RO+RS+SK+SI+UA;ID|Jacarta|AS|ind|IDR|1904569|TL+MY+PG;IE|Dublin|EU|eng+gle|EUR|70273|GB;IL|Jerusalém, embora muitos países tenham a embaixada em Telavive|AS|heb|ILS|20770|EG+JO+LB+PS+SY;IN|Nova Deli|AS|eng+hin+tam|INR|3287590|BD+BT+MM+CN+NP+PK;IQ|Bagdade|AS|ara+cku|IQD|438317|IR+JO+KW+SA+SY+TR;IR|Teerão|AS|fas|IRR|1648195|AF+AM+AZ+IQ+PK+TR+TM;IS|Reiquiavique|EU|isl|ISK|103000|;IT|Roma|EU|ita|EUR|301336|AT+FR+SM+SI+CH+VA;JM|Kingston|CA|eng|JMD|10991|;JO|Amã|AS|ara|JOD|89342|IQ+IL+PS+SA+SY;JP|Tóquio|AS|jpn|JPY|377930|;KE|Nairobi|AF|eng+swa|KES|580367|ET+SO+SS+TZ+UG;KG|Bishkek|AS|kir+rus|KGS|199951|CN+KZ+TJ+UZ;KH|Phnom Penh|AS|khm|KHR+USD|181035|LA+TH+VN;KI|Taraua do Sul|OC|eng+gil|AUD|811|;KM|Moroni|AF|ara+fra+com|KMF|1862|;KN|Basseterre|CA|eng|XCD|261|;KP|Pyongyang|AS|kor|KPW|120538|CN+KR+RU;KR|Seul|AS|kor|KRW|100210|KP;KW|Cidade do Kuwait|AS|ara|KWD|17818|IQ+SA;KZ|Astana|AS|kaz+rus|KZT|2724900|CN+KG+RU+TM+UZ;LA|Vienciana|AS|lao|LAK|236800|MM+KH+CN+TH+VN;LB|Beirute|AS|ara+fra|LBP|10452|IL+SY;LC|Castries|CA|eng|XCD|616|;LI|Vaduz|EU|deu|CHF|160|AT+CH;LK|Sri Jayawardenepura Kotte, ao lado de Colombo|AS|sin+tam|LKR|65610|;LR|Monrovia|AF|eng|LRD|111369|GN+CI+SL;LS|Maseru|AF|eng+sot|LSL+ZAR|30355|ZA;LT|Vílnius|EU|lit|EUR|65300|BY+LV+PL+RU;LU|Luxemburgo|EU|deu+fra+ltz|EUR|2586|BE+FR+DE;LV|Riga|EU|lav|EUR|64559|BY+EE+LT+RU;LY|Trípoli|AF|ara|LYD|1759540|DZ+TD+EG+NE+SD+TN;MA|Rabat|AF|ara+ber|MAD|446550|DZ+EH+ES;MC|Mónaco|EU|fra|EUR|2|FR;MD|Quichinau|EU|ron|MDL|33846|RO+UA;ME|Podgorica|EU|mon-te|EUR|13812|AL+BA+HR+XK+RS;MG|Antananarivo|AF|fra+mlg|MGA|587041|;MH|Majuro|OC|eng+mah|USD|181|;MK|Escópia|EU|mkd|MKD|25713|AL+BG+GR+XK+RS;ML|Bamako|AF|fra|XOF|1240192|DZ+BF+GN+CI+MR+NE+SN;MM|Nepiedó|AS|mya|MMK|676578|BD+CN+IN+LA+TH;MN|Ulan Bator|AS|mon|MNT|1564110|CN+RU;MR|Nuaquexote|AF|ara|MRU|1030700|DZ+ML+SN+EH;MT|Valeta|EU|eng+mlt|EUR|316|;MU|Port Louis|AF|eng+fra+mfe|MUR|2040|;MV|Malé|AS|div|MVR|300|;MW|Lilongwe|AF|eng+nya|MWK|118484|MZ+TZ+ZM;MX|Cidade do México|NA|spa|MXN|1964375|BZ+GT+US;MY|Kuala Lumpur|AS|eng+msa|MYR|330803|BN+ID+TH;MZ|Maputo|AF|por|MZN|801590|MW+ZA+SZ+TZ+ZM+ZW;NA|Windhoek|AF|eng|NAD+ZAR|825615|AO+BW+ZA+ZM;NE|Niamei|AF|fra|XOF|1267000|DZ+BJ+BF+TD+LY+ML+NG;NG|Abuja|AF|eng|NGN|923768|BJ+CM+TD+NE;NI|Managua|CA|spa|NIO|130373|CR+HN;NL|Amesterdão|EU|nld|EUR|41850|BE+DE;NO|Oslo|EU|nor|NOK|323802|FI+SE+RU;NP|Catmandu|AS|nep|NPR|147181|CN+IN;NR|Yaren|OC|eng+nau|AUD|21|;NZ|Wellington|OC|eng+mri|NZD|270467|;OM|Mascate|AS|ara|OMR|309500|SA+AE+YE;PA|Cidade do Panamá|CA|spa|PAB+USD|75417|CO+CR;PE|Lima|SA|aym+que+spa|PEN|1285216|BO+BR+CL+CO+EC;PG|Port Moresby|OC|eng+tpi|PGK|462840|ID;PH|Manila|AS|eng+fil|PHP|342353|;PK|Islamabad|AS|eng+urd|PKR|881912|AF+CN+IN+IR;PL|Varsóvia|EU|pol|PLN|312679|BY+CZ+DE+LT+RU+SK+UA;PS|Ramallah, onde está o governo|AS|ara|EGP|6220|IL+EG+JO;PT|Lisboa|EU|por|EUR|92090|ES;PW|Ngerulmud|OC|eng+pau|USD|459|;PY|Assunção|SA|grn+spa|PYG|406752|AR+BO+BR;QA|Doha|AS|ara|QAR|11586|SA;RO|Bucareste|EU|ron|RON|238391|BG+HU+MD+RS+UA;RS|Belgrado|EU|srp|RSD|88361|BA+BG+HR+HU+XK+MK+ME+RO;RU|Moscovo|EU|rus|RUB|17098242|AZ+BY+CN+EE+FI+GE+KZ+KP+LV+LT+MN+NO+PL+UA;RW|Quigali|AF|eng+fra+kin|RWF|26338|BI+CD+TZ+UG;SA|Riade|AS|ara|SAR|2149690|IQ+JO+KW+OM+QA+AE+YE;SB|Honiara|OC|eng|SBD|28896|;SC|Victoria|AF|crs+eng+fra|SCR|452|;SD|Cartum|AF|ara+eng|SDG|1886068|CF+TD+EG+ER+ET+LY+SS;SE|Estocolmo|EU|swe|SEK|450295|FI+NO;SG|Singapura|AS|eng+msa+tam+zho|SGD|710|;SI|Liubliana|EU|slv|EUR|20273|AT+HR+IT+HU;SK|Bratislava|EU|slk|EUR|49037|AT+CZ+HU+PL+UA;SL|Freetown|AF|eng|SLE|71740|GN+LR;SM|São Marinho|EU|ita|EUR|61|IT;SN|Dakar|AF|fra|XOF|196722|GM+GN+GW+ML+MR;SO|Mogadíscio|AF|ara+som|SOS|637657|DJ+ET+KE;SR|Paramaribo|SA|nld|SRD|163820|BR+GF+GY;SS|Juba|AF|eng|SSP|619745|CF+CD+ET+KE+SD+UG;ST|São Tomé|AF|por|STN|964|;SV|São Salvador|CA|spa|USD|21041|GT+HN;SY|Damasco|AS|ara|SYP|185180|IQ+IL+JO+LB+TR;SZ|Mbabane|AF|eng+ssw|SZL+ZAR|17364|MZ+ZA;TD|Jamena|AF|ara+fra|XAF|1284000|CM+CF+LY+NE+NG+SD;TG|Lomé|AF|fra|XOF|56785|BJ+BF+GH;TH|Banguecoque|AS|tha|THB|513120|MM+KH+LA+MY;TJ|Duchambé|AS|rus+tgk|TJS|143100|AF+CN+KG+UZ;TL|Díli|AS|por+tet|USD|14874|ID;TM|Asgabate|AS|rus+tuk|TMT|488100|AF+IR+KZ+UZ;TN|Tunes|AF|ara|TND|163610|DZ+LY;TO|Nuku’alofa|OC|eng+ton|TOP|747|;TR|Ancara|AS|tur|TRY|783562|AM+AZ+BG+GE+GR+IR+IQ+SY;TT|Port of Spain|CA|eng|TTD|5130|;TV|Funafuti|OC|eng+tvl|AUD|26|;TW|Taipé|AS|zho|TWD|36193|;TZ|Dodoma|AF|eng+swa|TZS|945087|BI+CD+KE+MW+MZ+RW+UG+ZM;UA|Kiev|EU|ukr|UAH|603500|BY+HU+MD+PL+RO+RU+SK;UG|Campala|AF|eng+swa|UGX|241550|CD+KE+RW+SS+TZ;US|Washington|NA|eng|USD|9372610|CA+MX;UY|Montevideu|SA|spa|UYU|181034|AR+BR;UZ|Tasquente|AS|rus+uzb|UZS|447400|AF+KZ+KG+TJ+TM;VA|Cidade do Vaticano|EU|ita+lat|EUR|0|IT;VC|Kingstown|CA|eng|XCD|389|;VE|Caracas|SA|spa|VES|916445|BR+CO+GY;VN|Hanói|AS|vie|VND|331212|KH+CN+LA;VU|Port Vila|OC|bis+eng+fra|VUV|12189|;WS|Apia|OC|eng+smo|WST|2842|;XK|Pristina|EU|sqi+srp|EUR|10908|AL+MK+ME+RS;YE|Saná|AS|ara|YER|527968|OM+SA;ZA|Pretória, que partilha essa função com a Cidade do Cabo e Bloemfontein|AF|zul+xho+afr+eng|ZAR|1221037|BW+LS+MZ+NA+SZ+ZW;ZM|Lusaca|AF|eng|ZMW|752612|AO+BW+CD+MW+MZ+NA+TZ+ZW;ZW|Harare|AF|eng+sna+nde||390757|BW+MZ+ZA+ZM'.split(';').map((l) => l.split('|'));
const PAIS = new Map(TAB.map(([c, capital, cont, l, m, area, viz]) => [c, { c, capital, cont, linguas: l.split('+').filter(Boolean), moedas: m.split('+').filter(Boolean), area: +area, viz: viz.split('+').filter(Boolean) }]));
const CONT = { EU: 'na Europa', AF: 'em África', AS: 'na Ásia', OC: 'na Oceânia', NA: 'na América do Norte', CA: 'na América Central e Caraíbas', SA: 'na América do Sul' };
const NOME = { CI: 'Costa do Marfim', CD: 'República Democrática do Congo', CG: 'República do Congo', MM: 'Birmânia', PS: 'Palestina', CZ: 'República Checa', NL: 'Países Baixos', VA: 'Vaticano', LK: 'Sri Lanka', SZ: 'Essuatíni', KW: 'Kuwait' };
const LING = { nor: 'norueguês', 'mon-te': 'montenegrino', ber: 'berbere', cku: 'curdo', com: 'comoriano', crs: 'crioulo seichelense' };
const OUTROS = { eua: 'US', 'estados unidos da america': 'US', america: 'US', 'gra bretanha': 'GB', holanda: 'NL', chequia: 'CZ', mianmar: 'MM', congo: 'CD', emirados: 'AE', 'russia federacao': 'RU', bangladesh: 'BD', bahamas: 'BS', bahrein: 'BH', qatar: 'QA', kuwait: 'KW', liechtenstein: 'LI', cazaquistao: 'KZ', uzbequistao: 'UZ', zimbabwe: 'ZW', botswana: 'BW', malawi: 'MW', mauricias: 'MU', timor: 'TL', 'timor leste': 'TL', suazilandia: 'SZ', 'el salvador': 'SV', 'burkina faso': 'BF', 'sao tome': 'ST', 'coreia': 'KR', quirguizistao: 'KG', 'fiji': 'FJ', 'ilhas fiji': 'FJ', seychelles: 'SC', singapura: 'SG', vaticano: 'VA' };
let mapa = null, reg = null, din = null, lin = null;
const limpo = (s) => semAc(s).replace(/[^a-z0-9]+/g, ' ').trim();
function prepara() {
  if (mapa) return;
  reg = new Intl.DisplayNames('pt-PT', { type: 'region' }); din = new Intl.DisplayNames('pt-PT', { type: 'currency' }); lin = new Intl.DisplayNames('pt-PT', { type: 'language' });
  mapa = new Map(Object.entries(OUTROS));
  PAIS.forEach((p) => { mapa.set(limpo(reg.of(p.c)), p.c); mapa.set(limpo(nomeDe(p.c)), p.c); });
}
export const nomeDe = (c) => { if (!reg) prepara(); return NOME[c] || reg.of(c); };

/** O país de que se fala na frase, com a preposição que a pessoa usou: { c, com: 'da Austrália' }. */
export function achaPais(frase) {
  prepara(); if (/irlanda do norte/i.test(frase)) return null;
  const pal = String(frase).replace(/[«»"“”?!.,;:]/g, ' ').split(/[\s-]+/).filter(Boolean), n = pal.map(limpo);
  for (let t = Math.min(5, n.length); t > 0; t--) for (let i = n.length - t; i >= 0; i--) {
    const c = mapa.get(n.slice(i, i + t).join(' '));
    if (c) { const a = /^(d|n)?[oa]s?$|^d?e$|^em$/.test(n[i - 1] || '') ? n[i - 1] : ''; return { c, art: a.replace(/^[dn]/, '').replace(/^em?$/, '') }; }
  }
  return null;
}
const ASS = [
  ['capital', /\bcapita(l|is)\b/], ['gente', /\b(habitantes|populacao|quantas pessoas)\b/], ['moeda', /\b(moeda|que dinheiro)\b/], ['lingua', /\b(linguas?|idiomas?|que se fala|falam)\b/],
  ['area', /\b(area|superficie|quilometros quadrados|que tamanho|qual (e )?o tamanho)\b/], ['viz', /\b(fronteiras?|vizinhos)\b/],
  ['pres', /\bquem (e|foi|esta).*\bpresidente\b|\bpresidente d/], ['pm', /\bprimeir[oa][- ]ministr[oa]\b/], ['onde', /\b(onde (e que )?(fica|e|esta)|em que continente|que continente)\b/], ['tudo', /^(fala-me|fala me|conta-me|diz-me coisas|o que (e que )?sabes|informac\w+) (d|sobre)/]
];
const CMD = /^(marca|agenda|lembra|nova|novo|cria|adiciona|acrescenta|nota|anota|poe|mete|regista|gastei|paguei|comprei|recebi|abre|tarefa|tenho de|terminei|procura|pesquisa)\b/;
let ultimo = null;

const junta = (l) => (l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' e ' + l[l.length - 1]);
const conta = (x) => (x >= 1e6 ? (x >= 1e9 ? Math.round(x / 1e6).toLocaleString('pt-PT') : (x / 1e6).toLocaleString('pt-PT', { maximumFractionDigits: x < 2e7 ? 1 : 0 })) + (Math.round(x / 1e5) === 10 ? ' milhão' : ' milhões') + ' de' : x >= 1e4 ? Math.round(x / 1e3) + ' mil' : x.toLocaleString('pt-PT'));
const prop = async (q, p) => (await wd({ action: 'wbgetclaims', entity: q, property: p })).claims || {};
async function doWikidata(c) {
  // O mesmo código pode estar em mais do que uma ficha (Países Baixos e Reino dos Países Baixos): vale o nome igual, ou a mais traduzida.
  const ids = ((await wd({ action: 'query', list: 'search', srlimit: 5, srsearch: 'haswbstatement:P297=' + c })).query?.search || []).map((x) => x.title).filter((x) => /^Q\d+$/.test(x));
  if (!ids.length) return null;
  const e = Object.values((await wd({ action: 'wbgetentities', ids: ids.join('|'), props: 'labels|sitelinks', languages: 'pt' })).entities || {});
  const s = (x) => Object.keys(x.sitelinks || {}).length + (limpo(x.labels?.pt?.value) === limpo(nomeDe(c)) ? 1000 : 0);
  return e.sort((a, b) => s(b) - s(a))[0]?.id || null;
}
const anoDe = (cl) => +String(cl.qualifiers?.P585?.[0]?.datavalue?.value?.time || '').slice(1, 5) || 0;
async function populacao(c) {
  const q = await doWikidata(c); if (!q) return null;
  const l = ((await prop(q, 'P1082')).P1082 || []).filter((x) => x.rank !== 'deprecated' && x.mainsnak?.datavalue).sort((a, b) => (b.rank === 'preferred') - (a.rank === 'preferred') || anoDe(b) - anoDe(a))[0];
  return l ? { n: +l.mainsnak.datavalue.value.amount, ano: anoDe(l) } : null;
}
async function cargo(c, p) {
  const q = await doWikidata(c); if (!q) return '';
  const l = ((await prop(q, p))[p] || []).filter((x) => x.rank !== 'deprecated' && !x.qualifiers?.P582 && x.mainsnak?.datavalue);
  const m = l.filter((x) => x.rank === 'preferred'), v = (m.length ? m : l).map((x) => x.mainsnak.datavalue.value.id);
  return v.length ? junta((await nomesDe(v.slice(-2)))) : '';
}

/** Resposta da Angel, ou null se a frase não for sobre um país. */
export async function falaPais(o) {
  const n = semAc(o); if (CMD.test(n)) return null;
  const a = ASS.find(([, re]) => re.test(n)); if (!a) return null;
  let p = achaPais(o);
  // «E a população?»: é o último país de que se falou, só quando a frase não traz outro nome.
  if (!p && ultimo && Date.now() - ultimo.t < 10 * 60e3 && /^e\b/.test(n) && n.split(/\s+/).length <= 5) p = ultimo.p;
  if (!p) {
    // Inglaterra, Escócia, País de Gales e Irlanda do Norte não têm código próprio.
    const g = a[0] === 'capital' && [['inglaterra', 'da Inglaterra é Londres'], ['escocia', 'da Escócia é Edimburgo'], ['pais de gales', 'do País de Gales é Cardife'], ['irlanda do norte', 'da Irlanda do Norte é Belfast']].find(([k]) => n.includes(k));
    return g ? { text: `A capital ${g[1]}.`, go: null } : null;
  }
  ultimo = { t: Date.now(), p };
  const x = PAIS.get(p.c), nome = nomeDe(p.c), de = (p.art ? 'd' + p.art : 'de') + ' ' + nome, em = (p.art ? 'n' + p.art : 'em') + ' ' + nome, EM = em[0].toUpperCase() + em.slice(1), suj = (p.art ? p.art + ' ' : '') + nome, SUJ = suj[0].toUpperCase() + suj.slice(1), t = p.art.endsWith('s') ? 'têm' : 'tem';
  const lg = x.linguas.slice(0, 4).map((l) => LING[l] || lin.of(l)), md = x.moedas.map((m) => din.of(m));
  const R = {
    capital: () => `A capital ${de} é ${x.capital}.`,
    lingua: () => `${EM} fala-se ${lg.length > 1 ? 'sobretudo ' : ''}${junta(lg)}.`,
    moeda: () => (md.length ? `A moeda ${de} é o ${md.join(', e também o ')}.`.replace(/\bo (coroa|libra|rupia|lira|naira|rublo|dobra|lempira|dalasi|hryvnia|kina|nakfa|ouguiya|pula|córdoba|gourde)/g, (m, w) => (/^(coroa|libra|rupia|lira|naira|dobra|lempira|hryvnia|kina|nakfa|ouguiya|pula|gourde)$/.test(w) ? 'a ' : 'o ') + w) : null),
    area: () => `${SUJ} ${t} cerca de ${x.area.toLocaleString('pt-PT')} quilómetros quadrados.${x.c === 'PT' ? '' : ` ${x.area >= 92090 ? 'É ' + (x.area / 92090).toLocaleString('pt-PT', { maximumFractionDigits: x.area < 9e5 ? 1 : 0 }) + ' vezes o tamanho de Portugal.' : 'É mais pequeno do que Portugal.'}`}`,
    viz: () => (x.viz.length ? `${SUJ} faz${p.art.endsWith('s') ? 'em' : ''} fronteira com ${junta(x.viz.map(nomeDe))}.` : `${SUJ} não ${t} fronteiras terrestres.`),
    onde: () => `${SUJ} fica${p.art.endsWith('s') ? 'm' : ''} ${CONT[x.cont]}.${x.viz.length ? ` Faz fronteira com ${junta(x.viz.slice(0, 5).map(nomeDe))}${x.viz.length > 5 ? ', entre outros' : ''}.` : ''}`,
    tudo: () => `${SUJ} fica${p.art.endsWith('s') ? 'm' : ''} ${CONT[x.cont]}. A capital é ${x.capital}. Fala-se ${junta(lg.slice(0, 3))}${md[0] ? ` e usa-se ${/^(coroa|libra|rupia|lira)/.test(md[0]) ? 'a' : 'o'} ${md[0]}` : ''}.`
  };
  if (R[a[0]]) { const text = R[a[0]](); return text ? { text, go: null } : null; }
  try {
    if (a[0] === 'gente') { const g = await populacao(p.c); return g ? { text: `${SUJ} ${t} cerca de ${conta(g.n)} habitantes${g.ano ? `, segundo os dados de ${g.ano}` : ''}.`, go: null } : null; }
    const quem = await cargo(p.c, a[0] === 'pres' ? 'P35' : 'P6'); if (!quem) return null;
    // O chefe de Estado de Espanha é um rei: diz-se o cargo certo, sem inventar.
    return { text: a[0] === 'pres' ? `O chefe de Estado ${de} é ${quem}, segundo o Wikidata.` : `Quem chefia o governo ${de} é ${quem}, segundo o Wikidata.`, go: null };
  } catch (e) { return { text: 'Não consegui ir buscar essa informação agora. Tenta daqui a pouco.', go: null }; }
}
