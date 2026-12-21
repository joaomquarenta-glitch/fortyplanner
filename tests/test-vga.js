const { chromium } = require('/opt/node-tools/node_modules/playwright');
const add = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
let id = 1; const N = (name, lat, lon, tags) => ({ type: 'node', id: id++, lat, lon, tags: { name, ...tags } });
const LOCAIS = [
  N('Cristo Rei do Garajau', 32.6390, -16.8460, { historic: 'monument', wikidata: 'Q1', tourism: 'attraction' }),
  N('Praia do Garajau', 32.6410, -16.8500, { natural: 'beach', wikidata: 'Q2' }),
  N('Praia dos Reis Magos', 32.6440, -16.8170, { natural: 'beach' }),
  N('Mercado dos Lavradores', 32.6490, -16.9030, { amenity: 'marketplace', wikidata: 'Q3', wikipedia: 'pt:x' }),
  N('Sé do Funchal', 32.6480, -16.9080, { amenity: 'place_of_worship', historic: 'cathedral', wikidata: 'Q4', wikipedia: 'pt:x', heritage: '2' }),
  N('Monte Palace Madeira', 32.6760, -16.9020, { leisure: 'garden', wikidata: 'Q5', wikipedia: 'pt:x', tourism: 'attraction', fee: 'yes' }),
  N('Cabo Girão', 32.6560, -17.0050, { tourism: 'viewpoint', wikidata: 'Q6', wikipedia: 'pt:x' }),
  N('Pico do Arieiro', 32.7350, -16.9290, { natural: 'peak', wikidata: 'Q7', wikipedia: 'pt:x' }),
  N('Ponta de São Lourenço', 32.7440, -16.7040, { natural: 'cape', wikidata: 'Q8', wikipedia: 'pt:x' }),
  N('Casas de Santana', 32.8050, -16.8830, { tourism: 'attraction', wikidata: 'Q9' }),
  N('Museu CR7', 32.6460, -16.9140, { tourism: 'museum', wikidata: 'Q10', website: 'x' }),
  N('Jardim Botânico da Madeira', 32.6620, -16.8960, { leisure: 'garden', wikidata: 'Q11', wikipedia: 'pt:x' }),
  N('Fortaleza de São Tiago', 32.6460, -16.8990, { historic: 'fort', wikidata: 'Q12' }),
  N('Miradouro do Pináculo', 32.6550, -16.8750, { tourism: 'viewpoint' }),
  N('Praia Formosa', 32.6390, -16.9530, { natural: 'beach', wikidata: 'Q13' }),
  N('Piscinas Naturais do Porto Moniz', 32.8680, -17.1690, { natural: 'beach', wikidata: 'Q14', wikipedia: 'pt:x' }),
  N('Câmara de Lobos', 32.6480, -16.9770, { tourism: 'attraction', wikidata: 'Q15', wikipedia: 'pt:x' }),
  N('Igreja Matriz do Caniço', 32.6510, -16.8380, { amenity: 'place_of_worship', wikidata: 'Q16' }),
  N('Miradouro da Portela', 32.7460, -16.8260, { tourism: 'viewpoint', wikidata: 'Q17' }),
  N('Museu da Baleia', 32.7380, -16.7130, { tourism: 'museum', wikidata: 'Q18', fee: 'yes' })
];
const COMIDA = [
  N('Restaurante Atlântico', 32.6400, -16.8480, { amenity: 'restaurant', cuisine: 'regional', website: 'x' }),
  N('Pastelaria Caniço', 32.6505, -16.8390, { shop: 'pastry' }),
  N('Casa da Poncha', 32.6485, -16.9050, { amenity: 'restaurant', cuisine: 'portuguese' }),
  N('Café do Museu', 32.6478, -16.9075, { amenity: 'cafe' }),
  N('Vale Verde', 32.7300, -16.9200, { amenity: 'restaurant', cuisine: 'regional' }),
  N('Snack Prainha', 32.7430, -16.7100, { amenity: 'restaurant', cuisine: 'seafood' }),
  N('O Calhau', 32.8670, -17.1680, { amenity: 'restaurant', cuisine: 'fish' }),
  N('Restaurante Santana', 32.8040, -16.8820, { amenity: 'restaurant', cuisine: 'regional' }),
  N('Bar Girão', 32.6570, -17.0040, { amenity: 'cafe' }),
  N('Taberna Lobos', 32.6485, -16.9760, { amenity: 'restaurant', cuisine: 'fish' }),
  N('Monte Café', 32.6755, -16.9025, { amenity: 'cafe' }),
  N('Formosa Grill', 32.6395, -16.9520, { amenity: 'restaurant' })
];
const PHOTON = (q) => q.toLowerCase().includes('cani') ? [{ geometry: { coordinates: [-16.8396, 32.6518] }, properties: { name: 'Caniço', state: 'Madeira', country: 'Portugal', osm_key: 'place', osm_value: 'town' } }, { geometry: { coordinates: [-16.83, 32.64] }, properties: { name: 'Caniço de Baixo', city: 'Santa Cruz', state: 'Madeira', country: 'Portugal', osm_key: 'place', osm_value: 'village' } }]
  : q.toLowerCase().includes('porto moniz') ? [{ geometry: { coordinates: [-17.169, 32.868] }, properties: { name: 'Piscinas Naturais do Porto Moniz', city: 'Porto Moniz', state: 'Madeira', country: 'Portugal', osm_key: 'natural', osm_value: 'beach' } }] : [];
(async () => { const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
for (const mob of [false, true]) { const tag = mob ? 'mob' : 'pc';
const ctx = await b.newContext(mob ? { viewport: { width: 412, height: 900 }, hasTouch: true, isMobile: true } : { viewport: { width: 1440, height: 900 } });
await ctx.route(/supabase|googleapis|deezer|musicbrainz|wikivoyage/, (r) => r.fulfill({ status: 404, body: '' }));
const H = { 'access-control-allow-origin': '*' };
let nOv = 0;
await ctx.route(/overpass-api\.de/, (r) => { nOv++; const body = decodeURIComponent(r.request().postData() || ''); r.fulfill({ contentType: 'application/json', headers: H, body: JSON.stringify({ elements: /restaurant/.test(body) ? COMIDA : LOCAIS }) }); });
await ctx.route(/photon\.komoot\.io/, (r) => { const q = new URL(r.request().url()).searchParams.get('q'); r.fulfill({ contentType: 'application/json', headers: H, body: JSON.stringify({ features: PHOTON(q) }) }); });
await ctx.route(/open-meteo\.com/, (r) => { const u = new URL(r.request().url()); if (u.hostname.startsWith('geocoding') || u.hostname.startsWith('air')) return r.fulfill({ status: 404, body: '' }); const a = u.searchParams.get('start_date') || add(10), bb = u.searchParams.get('end_date') || add(13); const time = []; for (let d = new Date(a); d <= new Date(bb); d.setDate(d.getDate() + 1)) time.push(d.toISOString().slice(0, 10)); r.fulfill({ contentType: 'application/json', headers: H, body: JSON.stringify({ daily: { time, weather_code: time.map((_, i) => i === 1 ? 63 : 1), temperature_2m_max: time.map(() => 22), temperature_2m_min: time.map(() => 16), precipitation_probability_max: time.map((_, i) => i === 1 ? 80 : 5), sunset: time.map((t) => t + 'T18:12') } }) }); });
const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(m.text()); }); p.on('dialog', (d) => d.accept());
await p.goto('http://localhost:8765/#/viagens'); await p.waitForTimeout(800);
await p.evaluate(async ([i, f]) => { const { db } = await import('./js/db.js'); await db.set('viagens', 'v:t1', { id: 't1', destino: 'Madeira', pais: 'Portugal', inicio: i, fim: f, estado: 'marcada', cor: '#0a84ff', roteiro: [], reservas: [], mala: [], despesas: [], orcamento: 600 }); }, [add(10), add(13)]);
await p.reload(); await p.waitForTimeout(900);
await p.click('[data-abrir="t1"]'); await p.waitForTimeout(500);
await p.click('[data-assist]'); await p.waitForTimeout(300);
await p.fill('#vg-as-f [name=baseQ]', 'Caniço'); await p.click('[data-procbase]'); await p.waitForTimeout(400);
console.log(tag, 'bases', await p.locator('[data-base]').count()); await p.click('[data-base="0"]'); await p.waitForTimeout(200);
console.log(tag, 'base ok', (await p.textContent('.vg-as-ok')).trim(), 'orc', await p.inputValue('#vg-as-f [name=orcamento]'));
await p.click('[data-prio="praia"]'); await p.click('[data-prio="por-do-sol"]');
await p.fill('#vg-as-f [name=localQ]', 'Porto Moniz'); await p.press('#vg-as-f [name=localQ]', 'Enter'); await p.waitForTimeout(400);
await p.click('[data-juntalocal="0"]'); await p.waitForTimeout(200); console.log(tag, 'quero', await p.locator('.vg-as-quero .chip').allTextContents());
await p.click('.vg-as-go button'); await p.waitForTimeout(1500);
console.log(tag, 'erro', await p.locator('.vg-as-erro').count() ? await p.textContent('.vg-as-erro') : '-', 'overpass', nOv);
console.log(tag, 'sum', (await p.textContent('.vg-as-sum h2')).trim(), '|', (await p.textContent('.vg-as-sum .vg-pr-tot')).replace(/\s+/g, ' '));
const dias = p.locator('.vg-as-dia'); const nd = await dias.count();
for (let i = 0; i < nd; i++) { const d = dias.nth(i); console.log(tag, (await d.locator('h3').textContent()), '·', (await d.locator('.vg-as-dh small').first().textContent()), '\n   ', (await d.locator('li').evaluateAll((ls) => ls.map((l) => (l.querySelector('time')?.textContent || '') + ' ' + (l.querySelector('b')?.textContent || l.textContent.trim().slice(0, 30))))).join(' | ')); }
console.log(tag, 'dicas', await p.locator('.vg-as-dicas li').allTextContents());
console.log(tag, 'naoCoube', await p.locator('.vg-as-mais').first().count() ? (await p.locator('.vg-as-mais h3').allTextContents()) : '-', 'extra', await p.locator('[data-juntaextra]').count());
await p.screenshot({ path: `/tmp/vga-${tag}.jpg`, type: 'jpeg', quality: 60, fullPage: true });
const antes = await p.locator('.vg-as-v').count(); await p.click('.vg-as-v [data-tiravis] >> nth=0'); await p.waitForTimeout(500); console.log(tag, 'tirar', antes, '->', await p.locator('.vg-as-v').count());
if (await p.locator('[data-juntaextra]').count()) { await p.click('[data-juntaextra] >> nth=0'); await p.waitForTimeout(500); console.log(tag, 'juntar extra ->', await p.locator('.vg-as-v').count()); }
await p.click('[data-transp="pe"]'); await p.click('.vg-as-go button'); await p.waitForTimeout(1200);
console.log(tag, 'a pé', (await p.textContent('.vg-as-sum h2')).trim(), 'overpass', nOv);
await p.click('[data-transp="carro"]'); await p.click('.vg-as-go button'); await p.waitForTimeout(1200);
await p.click('[data-guardaassist]'); await p.waitForTimeout(700);
console.log(tag, 'guardado roteiro', await p.evaluate(async () => { const { db } = await import('./js/db.js'); const v = await db.get('viagens', 'v:t1'); return v.roteiro.length + ' itens, assist base ' + v.assist?.base?.nome; }));
console.log(tag, 'hero', await p.locator('.fs-hero .title').count(), 'overflow', await p.evaluate(() => document.documentElement.scrollWidth));
await p.click('[data-assist]'); await p.waitForTimeout(300); console.log(tag, 'reabre base', (await p.textContent('.vg-as-ok')).trim(), 'prios', await p.locator('[data-prio][aria-pressed=true]').count());
await p.evaluate(async () => { const { db } = await import('./js/db.js'); for (const [k] of await db.all('viagens')) await db.del('viagens', k); sessionStorage.clear(); localStorage.clear(); });
console.log(tag, 'ERRORS', errs.length ? errs : 'none'); await ctx.close(); }
await b.close(); })();
