const { chromium } = require('/opt/node-tools/node_modules/playwright');
const T = [
 ['tt0903747','series','Breaking Bad',2008,['Crime','Drama','Thriller'],9.5,['Bryan Cranston','Aaron Paul'],[],5,62],
 ['tt2442560','series','Peaky Blinders',2013,['Crime','Drama'],8.8,['Cillian Murphy','Helen McCrory'],[],6,36],
 ['tt5290382','series','Mindhunter',2017,['Crime','Drama','Mystery'],8.6,['Jonathan Groff','Holt McCallany'],[],2,19],
 ['tt0816692','movie','Interstellar',2014,['Adventure','Drama','Sci-Fi'],8.7,['Matthew McConaughey','Anne Hathaway'],['Christopher Nolan']],
 ['tt1375666','movie','Inception',2010,['Action','Adventure','Sci-Fi'],8.8,['Leonardo DiCaprio','Joseph Gordon-Levitt'],['Christopher Nolan']],
 ['tt0114369','movie','Se7en',1995,['Crime','Drama','Mystery'],8.6,['Morgan Freeman','Brad Pitt'],['David Fincher']],
 ['tt0443706','movie','Zodiac',2007,['Crime','Drama','Mystery'],7.7,['Jake Gyllenhaal','Robert Downey Jr.'],['David Fincher']],
 ['tt0102926','movie','The Silence of the Lambs',1991,['Crime','Drama','Thriller'],8.6,['Jodie Foster','Anthony Hopkins'],['Jonathan Demme']],
 ['tt15398776','movie','Oppenheimer',2023,['Biography','Drama','History'],8.3,['Cillian Murphy','Emily Blunt'],['Christopher Nolan']],
 ['tt1877830','movie','The Batman',2022,['Action','Crime','Drama'],7.8,['Robert Pattinson','Zoë Kravitz'],['Matt Reeves']],
 ['tt6751668','movie','Parasite',2019,['Drama','Thriller'],8.5,['Song Kang-ho','Lee Sun-kyun'],['Bong Joon Ho']],
 ['tt11280740','series','Severance',2022,['Drama','Mystery','Sci-Fi'],8.7,['Adam Scott','Britt Lower'],[],2,19],
 ['tt0482571','movie','The Prestige',2006,['Drama','Mystery','Sci-Fi'],8.5,['Christian Bale','Hugh Jackman'],['Christopher Nolan']],
 ['tt9362722','movie','Spider-Man: Across the Spider-Verse',2023,['Animation','Action','Adventure'],8.5,['Shameik Moore'],['Joaquim Dos Santos']],
];
const now = Date.now(), day = 864e5;
const lib = T.map((t, i) => {
  const [id, type, name] = t; const movie = type === 'movie';
  let st = { lastWatched: new Date(now - i * 9 * day).toISOString(), timeWatched: 0, timeOffset: 0, overallTimeWatched: 0, timesWatched: 0, flaggedWatched: 0, duration: 0, video_id: null, season: 0, episode: 0 };
  if (i === 0) st = { ...st, overallTimeWatched: 30 * 3.6e6, timeOffset: 1200000, duration: 2900000, season: 4, episode: 6, video_id: id + ':4:6' };
  if (i === 1) st = { ...st, overallTimeWatched: 12 * 3.6e6, timeOffset: 600000, duration: 3500000, season: 2, episode: 3 };
  if (i === 2) st = { ...st, overallTimeWatched: 8 * 3.6e6, season: 1, episode: 10, timesWatched: 0 };
  if (i === 3) st = { ...st, overallTimeWatched: 1.2 * 3.6e6, timeOffset: 4300000, duration: 10140000 };
  if (i >= 4 && i <= 10) st = { ...st, overallTimeWatched: 2.3 * 3.6e6, timesWatched: i === 5 ? 3 : 1, flaggedWatched: 1 };
  if (i === 11) st = { ...st, lastWatched: null };
  if (i >= 12) st = { ...st, lastWatched: null };
  return { _id: id, type, name, poster: `https://images.metahub.space/poster/medium/${id}/img`, removed: false, temp: false, _ctime: new Date(now - (20 - i) * day).toISOString(), _mtime: new Date().toISOString(), state: st };
});
(async () => {
  const w = +(process.argv[2] || 1440), asp = process.argv[3] || '{"estilo":"vidro","modo":"escuro"}', out = process.argv[4] || '/tmp/sv', tab = process.argv[5] || 'painel';
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const ctx = await b.newContext({ viewport: { width: w, height: w < 600 ? 860 : 900 }, deviceScaleFactor: 1 });
  const calls = [];
  await ctx.route(/images\.metahub\.space/, (r) => {
    const u = r.request().url(); const id = (u.match(/tt\d+/) || ['x'])[0]; const i = T.findIndex((t) => t[0] === id); const h = (i * 47) % 360;
    if (id === 'tt0114369' && /background/.test(u)) return r.fulfill({ status: 404, body: '' }); // Se7en sem fundo: entra outro filme
    const bg = /background/.test(u); const logo = /logo/.test(u);
    if (logo) return r.fulfill({ status: 404, body: '' });
    const W = bg ? 1280 : 300, H = bg ? 720 : 450;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="hsl(${h},70%,45%)"/><stop offset="1" stop-color="hsl(${(h + 60) % 360},70%,18%)"/></linearGradient></defs><rect width="100%" height="100%" fill="url(#g)"/><circle cx="${W * .7}" cy="${H * .35}" r="${H * .25}" fill="hsla(${(h + 180) % 360},80%,70%,.35)"/><text x="20" y="${H - 30}" font-family="Arial" font-weight="bold" font-size="${bg ? 60 : 28}" fill="#fff">${(T[i] || [, , 'X'])[2].replace(/&/g, '')}</text></svg>`;
    r.fulfill({ contentType: 'image/svg+xml', body: svg });
  });
  await ctx.route(/api\.strem\.io/, async (r) => {
    const body = JSON.parse(r.request().postData() || '{}'); calls.push(body.type);
    const H = { 'access-control-allow-origin': '*' };
    if (body.type === 'Login') return r.fulfill({ headers: H, contentType: 'application/json', body: JSON.stringify(body.password === 'certa' ? { result: { authKey: 'AK123', user: { email: body.email } } } : { error: { message: 'Wrong password', code: 3 } }) });
    if (body.type === 'DatastoreGet') return r.fulfill({ headers: H, contentType: 'application/json', body: JSON.stringify({ result: body.authKey === 'AK123' ? lib : [] }) });
    return r.fulfill({ headers: H, contentType: 'application/json', body: '{"result":{"success":true}}' });
  });
  await ctx.route(/v3-cinemeta\.strem\.io/, (r) => {
    const u = r.request().url();
    // Na biblioteca só o Oppenheimer é de História (e já está em Biografia): este vem do catálogo.
    if (/catalog\/movie.*genre=History/.test(u)) return r.fulfill({ contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify({ metas: [{ id: 'tt0110912', type: 'movie', name: 'Pulp Fiction', genres: ['Crime', 'Drama'], poster: 'https://images.metahub.space/poster/medium/tt0110912/img' }, { id: 'tt0108052', type: 'movie', name: "Schindler's List", genres: ['Biography', 'Drama', 'History'], background: 'https://images.metahub.space/background/medium/tt0108052/img' }] }) });
    if (/genre=/.test(u)) { const tp = /catalog\/series/.test(u) ? 'series' : 'movie'; const extra = tp==='series' ? [['tt13186306','MobLand',['Crime','Drama','Thriller'],8.3,'2025',['Tom Hardy','Pierce Brosnan']],['tt1856010','House of Cards',['Drama'],8.6,'2013',['Kevin Spacey']],['tt0306414','The Wire',['Crime','Drama','Thriller'],9.3,'2002',['Dominic West']],['tt5071412','Ozark',['Crime','Drama','Thriller'],8.5,'2017',['Jason Bateman']],['tt8772296','Euphoria',['Drama'],8.3,'2019',['Zendaya']]] : [['tt0110912','Pulp Fiction',['Crime','Drama'],8.9,'1994',['John Travolta']],['tt1229238','Mission: Impossible',['Action'],7.4,'2011',['Tom Cruise']],['tt1392190','Mad Max: Fury Road',['Action','Adventure','Sci-Fi'],8.1,'2015',['Tom Hardy']]]; return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ metas: extra.map(([id,name,genres,r2,y,cast])=>({id,type:tp,name,genres,imdbRating:String(r2),releaseInfo:y,cast,poster:`https://images.metahub.space/poster/medium/${id}/img`})) }) }); }
    if (/catalog/.test(u) && /search=tom/.test(u)) return r.fulfill({ contentType: 'application/json', body: '{"metas":[]}' });
    if (/catalog/.test(u) && /search=mob/.test(u)) return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ metas: /series/.test(u) ? [{ id: 'tt13186306', type: 'series', name: 'MobLand', releaseInfo: '2025', genres:['Crime','Drama'], poster: 'https://images.metahub.space/poster/medium/tt13186306/img' }] : [] }) });
    if (/catalog/.test(u)) { const tp = /catalog\/series/.test(u) ? 'series' : 'movie'; return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ metas: tp === 'movie' ? [{ id: 'tt0110912', type: 'movie', name: 'Pulp Fiction', releaseInfo: '1994', poster: 'https://images.metahub.space/poster/medium/tt0110912/img' }] : [] }) }); }
    const id = (u.match(/tt\d+/) || [''])[0]; const t = T.find((x) => x[0] === id);
    if (!t) return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ meta: { id, name: 'Pulp Fiction', genres: ['Crime', 'Drama'], releaseInfo: '1994', imdbRating: '8.9', runtime: '154 min', description: 'The lives of two mob hitmen intertwine.' } }) });
    const videos = []; if (t[1] === 'series') for (let s = 1; s <= t[8]; s++) for (let e = 1; e <= Math.round(t[9] / t[8]); e++) videos.push({ id: `${id}:${s}:${e}`, season: s, episode: e });
    r.fulfill({ contentType: 'application/json', body: JSON.stringify({ meta: { id, type: t[1], name: t[2], releaseInfo: t[1] === 'series' ? `${t[3]}–` : String(t[3]), genres: t[4], imdbRating: String(t[5]), cast: t[6], director: t[7], runtime: t[1] === 'movie' ? '148 min' : '50 min', country: 'United States', description: `${t[2]} is a story about obsession, ambition and the price of getting what you want, told across unforgettable moments.`, background: `https://images.metahub.space/background/medium/${id}/img`, logo: `https://images.metahub.space/logo/medium/${id}/img`, poster: `https://images.metahub.space/poster/medium/${id}/img`, videos } }) });
  });
  await ctx.route(/wikidata\.org\/w\/api.*wbgetentities/, (r) => { const u = decodeURIComponent(r.request().url()); const ids = (u.match(/ids=([^&]+)/)||['',''])[1].split('|'); const ent = {}; for (const id of ids) { ent[id] = id==='Q208026' ? { id, labels:{pt:{value:'Tom Hardy'}}, descriptions:{pt:{value:'ator inglês'}}, sitelinks:{enwiki:{title:'Tom Hardy'}}, claims:{ P569:[{mainsnak:{datavalue:{value:{time:'+1977-09-15T00:00:00Z',precision:11}}}}], P19:[{mainsnak:{datavalue:{value:{id:'Q84'}}}}], P27:[{mainsnak:{datavalue:{value:{id:'Q145'}}}}], P106:[{mainsnak:{datavalue:{value:{id:'Q33999'}}}},{mainsnak:{datavalue:{value:{id:'Q3282637'}}}}], P26:[{mainsnak:{datavalue:{value:{id:'Q9'}}}}], P2048:[{mainsnak:{datavalue:{value:{amount:'+1.75',unit:'http://www.wikidata.org/entity/Q11573'}}}}], P166:[{mainsnak:{datavalue:{value:{id:'Q100'}}},qualifiers:{P585:[{datavalue:{value:{time:'+2011-00-00T00:00:00Z',precision:9}}}]}},{mainsnak:{datavalue:{value:{id:'Q101'}}}}], P1411:[{mainsnak:{datavalue:{value:{id:'Q102'}}}}], P345:[{mainsnak:{datavalue:{value:'nm0362766'}}}], P2003:[{mainsnak:{datavalue:{value:'tomhardy'}}}] } } : { id, labels:{pt:{value:{Q84:'Londres',Q145:'Reino Unido',Q33999:'ator',Q3282637:'produtor de cinema',Q9:'Charlotte Riley',Q100:'BAFTA Rising Star Award',Q101:'Prémio do Cinema Europeu',Q102:'Óscar de melhor ator secundário'}[id]||id}} }; } r.fulfill({ contentType:'application/json', body: JSON.stringify({ entities: ent }) }); });
  await ctx.route(/wikipedia\.org\/w\/api/, (r) => r.fulfill({ contentType:'application/json', body: JSON.stringify({ query:{ pages:{ '1':{ extract:'Edward Thomas Hardy is an English actor. He has received numerous accolades.\nHe began his career in Band of Brothers (2001) and became known for Inception, The Dark Knight Rises and Mad Max: Fury Road.\nOn television he starred in Peaky Blinders, Taboo and MobLand.' } } } }) }));
  await ctx.route(/musicbrainz\.org/, (r) => { const u = r.request().url(); if (/release-group\?/.test(u)) return r.fulfill({ contentType:'application/json', body: JSON.stringify({ 'release-groups':[{ id:'rg1', score:100, title:'Peaky Blinders (Original Soundtrack)', 'first-release-date':'2019', 'artist-credit':[{name:'Various Artists'}] }] }) }); r.fulfill({ contentType:'application/json', body: JSON.stringify({ releases:[{ media:[{ tracks:[['Red Right Hand','Nick Cave & The Bad Seeds',372000],['Tommy','Anna Calvi',198000],['Breathless','Nick Cave & The Bad Seeds',196000],['I Put a Spell on You','PJ Harvey',211000]].map(([title,a,length])=>({title,length,'artist-credit':[{name:a}]})) }] }] }) }); });
  await ctx.route(/translate\.googleapis\.com/, async (r) => { const q = new URLSearchParams(r.request().postData() || '').get('q') || ''; r.fulfill({ contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify([[['PT: ' + q, q]]]) }); });
  await ctx.route(/coverartarchive/, (r) => r.fulfill({ status: 404, body: '' }));
  await ctx.route(/wikidata\.org\/w\/api.*wbsearchentities/, (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ search: [{ id: 'Q208026', label: 'Tom Hardy', description: 'English actor (born 1977)' }, { id: 'Q1', label: 'Tom Hardy', description: 'rugby player' }] }) }));
  await ctx.route(/query\.wikidata\.org/, (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ results: { bindings: [['tt13186306','MobLand','Q5398426','2025'],['tt2442560','Peaky Blinders','Q5398426','2013'],['tt3079034','Taboo','Q5398426','2017'],['tt1392190','Mad Max: Fury Road','Q11424','2015'],['tt1375666','Inception','Q11424','2010'],['tt1877830','The Batman','Q11424','2022']].map(([i,l,t,d])=>({ imdb:{value:i}, label:{value:l}, tipo:{value:'http://www.wikidata.org/entity/'+t}, data:{value:d+'-01-01T00:00:00Z'}, item:{value:'http://www.wikidata.org/entity/Q'+i.slice(2)}, funcao:{value:'ator'}, papel: i==='tt13186306'?{value:'Harry Da Souza'}:undefined })) } }) }));
  await ctx.route(/wikipedia\.org\/api/, (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ type: 'standard', description: 'American actor', extract: 'is an actor', thumbnail: { source: 'https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/X.jpg/220px-X.jpg' } }) }));
  await ctx.route(/upload\.wikimedia\.org/, (r) => r.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200"><rect width="200" height="200" fill="#6a8"/><circle cx="100" cy="80" r="40" fill="#fdd"/><rect x="50" y="130" width="100" height="70" rx="40" fill="#334"/></svg>' }));
  await ctx.addInitScript((a) => { localStorage.setItem('fp-aspeto', a); }, asp);
  await ctx.addInitScript((t) => sessionStorage.setItem('fp-sv-tab', t), tab);
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/open-meteo|403|Failed to load resource/.test(m.text())) errs.push(m.text()); });
  await p.goto('http://localhost:8765/#/filmes'); await p.waitForTimeout(1500);
  if (process.argv[6] !== 'skipvazio') await p.screenshot({ path: out + '-vazio.png' });
  // ligar: palavra-passe errada, depois certa
  await p.click('.sv-hero [data-ligar]'); await p.fill('dialog.sv-dlg input[name=email]', 'eu@exemplo.pt'); await p.fill('dialog.sv-dlg input[name=pass]', 'errada'); await p.click('dialog.sv-dlg button[type=submit]'); await p.waitForTimeout(400);
  const erro = await p.textContent('#sv-erro'); const passVazia = await p.inputValue('dialog.sv-dlg input[name=pass]');
  await p.fill('dialog.sv-dlg input[name=pass]', 'certa'); await p.click('dialog.sv-dlg button[type=submit]'); await p.waitForTimeout(3500);
  const ls = await p.evaluate(() => localStorage.getItem('fp-stremio'));
  const n = await p.evaluate(async () => { const { db } = await import('/js/db.js'); return (await db.all('cinema')).filter(([k]) => k.startsWith('sv:')).length; });
  await p.evaluate(() => window.scrollTo(0, 0));
  await p.screenshot({ path: out + '-painel.png', fullPage: true });
  // «Por género»: cada imagem é de um filme desse género e nenhum se repete.
  const gens = await p.$$eval('.sv-gen', (e) => e.map((b) => ({ g: b.dataset.gen, id: b.dataset.filme || '', nome: b.querySelector('i').textContent, img: !!b.querySelector('img')?.naturalWidth })));
  console.log(JSON.stringify(gens));
  for (const x of gens) {
    const t = T.find((y) => y[0] === x.id);
    if (!x.img || !x.nome) throw new Error('género sem imagem: ' + x.g);
    if (x.g === 'History' && x.id !== 'tt0108052') throw new Error('o catálogo devia dar um filme de História');
    if (t && (t[1] !== 'movie' || !t[4].includes(x.g))) throw new Error(`${x.nome} não é um filme de ${x.g}`);
  }
  if (gens.some((x) => x.id === 'tt0114369')) throw new Error('ficou um filme com a imagem partida');
  if (new Set(gens.map((x) => x.id)).size !== gens.length) throw new Error('filme repetido em «Por género»');
  await (await p.$('.sv-gens')).screenshot({ path: out + '-generos.png' });
  for (const t of ['series', 'analises']) { await p.click(`.sv-abas [data-tab=${t}]`); await p.waitForTimeout(500); await p.screenshot({ path: `${out}-${t}.png`, fullPage: true }); }
  await p.click('.sv-abas [data-tab=filmes]'); await p.waitForTimeout(300);
  await p.click('.sv-post'); await p.waitForTimeout(600); await p.screenshot({ path: out + '-det.png' });
  await p.click('dialog.sv-dlg .sv-stars [data-n="5"]'); await p.fill('dialog.sv-dlg textarea[name=notas]', 'Obra-prima'); await p.click('dialog.sv-dlg button[type=submit]'); await p.waitForTimeout(400);
  const nota = await p.evaluate(async () => { const { db } = await import('/js/db.js'); return (await db.all('cinema')).filter(([, v]) => v.nota === 5).map(([, v]) => v.name + ':' + v.notas); });
  await p.click('#sv-add'); await p.fill('dialog.sv-dlg input[name=q]', 'pulp'); await p.waitForTimeout(800); await p.click('dialog.sv-dlg [data-e=quero]'); await p.waitForTimeout(600);
  const pulp = await p.evaluate(async () => { const { db } = await import('/js/db.js'); const v = await db.get('cinema', 'sv:tt0110912'); return v && [v.estado, v.fonte, v.genres]; });
  await p.keyboard.press('Escape').catch(()=>{});
  await p.click('.sv-abas [data-tab=sugere]'); await p.waitForTimeout(2500);
  await p.screenshot({ path: out + '-sug0.png', fullPage: true });
  await p.fill('#svs-q', 'mob'); await p.waitForTimeout(900); await p.click('[data-svs-t="0"]'); await p.waitForTimeout(200);
  await p.fill('#svs-q', 'tom'); await p.waitForTimeout(900); await p.screenshot({ path: out + '-sugdd.png' });
  await p.click('[data-svs-p="0"]'); await p.waitForTimeout(200);
  await p.click('[data-svs-ir]'); await p.waitForTimeout(2500);
  const sugs = await p.$$eval('#svs-res .svs-card b', (e) => e.map((x) => x.textContent));
  const porque = await p.$$eval('#svs-res .svs-porque', (e) => e.map((x) => x.textContent).slice(0,4));
  await p.screenshot({ path: out + '-sug.png', fullPage: true });
  await p.click('#svs-res [data-svs-quero]'); await p.waitForTimeout(800);
  await p.click('.sv-abas [data-tab=analises]'); await p.waitForTimeout(1500); await p.screenshot({ path: out + '-an2.png', fullPage: true });
  const fotos = await p.$$eval('.sv-foto.com-foto', (e) => e.length);
  console.log(JSON.stringify({ sugs, porque, fotos }));
  await p.click('.sv-tbtn[data-abrepessoa]'); await p.waitForTimeout(2500);
  await p.screenshot({ path: out + '-pessoa.png' });
  await p.click('.svp-foto.com'); await p.waitForTimeout(500); await p.screenshot({ path: out + '-zoom.png' });
  const zoom = await p.evaluate(() => { const z = document.querySelector('.svp-zoom img'); const r = z && z.getBoundingClientRect(); return r ? [Math.round(r.width), Math.round(r.height)] : null; });
  await p.click('.svp-zoom'); await p.waitForTimeout(400);
  console.log(JSON.stringify({ zoom, ainda: await p.$$eval('.svp-zoom', (e) => e.length), dlg: await p.$$eval('dialog.svp-pessoa[open]', (e) => e.length) }));
  await p.evaluate(() => { const d = document.querySelector('.svp-pessoa'); d.style.maxHeight = 'none'; });
  const ph = await p.evaluate(() => document.querySelector('.svp-pessoa').scrollHeight);
  await p.setViewportSize({ width: w, height: Math.min(ph + 40, 4000) }); await p.waitForTimeout(300);
  await p.screenshot({ path: out + '-pessoa-full.png' });
  await p.setViewportSize({ width: w, height: w < 600 ? 860 : 900 });
  const nObras = await p.$$eval('.svp-obra', (e) => e.length);
  const pes = await p.evaluate(() => ({ links: [...document.querySelectorAll('.svp-pessoa .svp-links a')].map((a) => a.textContent), bio: document.querySelector('#svp-bio')?.textContent.slice(0, 60), eyebrow: document.querySelector('.svp-hin .sv-eyebrow')?.textContent, tops: [...document.querySelectorAll('.svp-obra .sv-pimg')].slice(0, 3).map((e) => Math.round(e.getBoundingClientRect().top)) }));
  console.log(JSON.stringify(pes));
  await p.click('.svp-obra[data-obra="tt2442560"]'); await p.waitForTimeout(3000);
  await p.evaluate(() => { const d = document.querySelector('.svp-obra-dlg'); d.style.maxHeight = 'none'; });
  const oh = await p.evaluate(() => document.querySelector('.svp-obra-dlg').scrollHeight);
  await p.setViewportSize({ width: w, height: Math.min(oh + 40, 4000) }); await p.waitForTimeout(300);
  await p.screenshot({ path: out + '-obra.png' });
  const faixas = await p.$$eval('.svp-faixas li', (e) => e.length);
  console.log(JSON.stringify(await p.evaluate(() => ({ obts: [...document.querySelectorAll('.svp-obts > *')].map((a) => a.textContent), sin: document.querySelector('#svp-sin')?.textContent.slice(0, 40) }))));
  console.log(JSON.stringify({ nObras, faixas }));
  const ov = await p.evaluate(() => document.documentElement.scrollWidth);
  console.log(JSON.stringify({ erro, passVazia, ls, n, nota, pulp, calls, overflow: ov, errs }, null, 1));
  await b.close();
})();
