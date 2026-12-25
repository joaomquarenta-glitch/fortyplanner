// Gold 80 à mesa: a semana proposta, trocar, o que não se come, passar para as Refeições da Casa e para as Compras. Dados inventados.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] }), errs = []; let mal = 0; const ok = (n, c, x) => { console.log((c ? 'OK   ' : 'FALHA ') + n, c ? '' : JSON.stringify(x)); if (!c) mal++; };
  const ctx = await b.newContext({ viewport: { width: 412, height: 915 }, hasTouch: true, locale: 'pt-PT', timezoneId: 'Europe/Lisbon' });
  await ctx.route(/^https:/, (r) => r.abort()); await ctx.addInitScript(() => { // sempre quarta-feira, 4 de novembro de 2026
    const D = Date, dif = new D(2026, 10, 4, 10).getTime() - D.now(); window.Date = class extends D { constructor(...a) { if (a.length) super(...a); else super(D.now() + dif); } static now() { return D.now() + dif; } }; });
  const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message)); p.on('dialog', (d) => d.accept());
  const reg = (k) => p.evaluate(async (x) => (await import('./js/db.js')).db.get('settings', x), k), foto = async (n) => { if (process.env.FOTOS) { await p.waitForTimeout(500); await p.screenshot({ path: `${process.env.FOTOS}/mesa-${n}.png`, fullPage: n !== 'compras' }); } };
  await p.goto('http://localhost:8765/#/gold'); await p.waitForSelector('.keypad');

  const r = await p.evaluate(async () => {
    const g = await import('./js/gold-pratos.js'), c = await import('./js/casa-receitas.js'), W = Array.from({ length: 20 }, (_, i) => '2027-W' + String(i + 1).padStart(2, '0')), mal = [];
    for (const x of g.PRATOS) { if (x.n.length > 80) mal.push(x.n); for (const t of x.ing) if (!c.ingrediente(t)) mal.push(x.id + ':' + t); }
    if (new Set(g.PRATOS.map((x) => x.id)).size !== g.PRATOS.length) mal.push('ids');
    for (const e of g.EXCLUI) for (const t of e.ing) if (!c.ingrediente(t)) mal.push(e.id + ':' + t);
    for (const w of W) { const P = g.semanaDe(w, null, {}), ids = Object.values(P).flatMap((d) => [d.almoco, d.jantar]), n = {}; ids.forEach((i) => { const t = g.prato(i).tipo; n[t] = (n[t] || 0) + 1; });
      if (new Set(ids).size !== 14) mal.push(w + ' repete'); if (n.vermelha > 1 || n.peixe < 3 || !(n.leguminosas >= 2) || n.ovos > 3) mal.push([w, n]); if (Object.values(P).some((d) => g.prato(d.almoco).tipo === g.prato(d.jantar).tipo)) mal.push(w + ' igual no dia'); if (JSON.stringify(P) !== JSON.stringify(g.semanaDe(w, null, {}))) mal.push('muda'); }
    const nao = ['carne', 'peixe', 'marisco', 'ovos', 'leite'], V = Object.values(g.semanaDe('2027-W01', null, { nao })).flatMap((d) => [d.almoco, d.jantar]);
    if (V.some((i) => !i || g.prato(i).tipo !== 'leguminosas')) mal.push(V);
    const fora = Object.values(g.semanaDe('2027-W01', null, { fora: ['dourada', 'lentilhas'] })).flatMap((d) => [d.almoco, d.jantar]); if (fora.includes('dourada') || fora.includes('lentilhas')) mal.push('fora');
    const e = await import('./js/gold-equipa.js'); for (let d = 0; d < 7; d++) if (/iogurte|queijo/i.test(g.semProibidos(e.LANCHES, d, ['leite'])) || !/^Fruta fresca/.test(g.semProibidos(e.LANCHES, d, ['leite', 'secos']))) mal.push('lanche');
    return { mal, dif: new Set(W.map((w) => JSON.stringify(g.semanaDe(w, null, {})))).size }; });
  ok('ementas equilibradas, sem repetir e sem o que não se come', !r.mal.length && r.dif === 20, r);

  await p.evaluate(async () => { const { db } = await import('./js/db.js'); await db.set('settings', 'casa-plano:2026-W45', { 0: { jantar: 'Pizza' }, 3: { jantar: 'Arroz da avó', treino: 'Natação' } }); });
  const pin = async () => { for (const k of '123456') await p.click(`[data-k="${k}"]`); await p.waitForTimeout(400); }; await pin(); await pin(); await p.waitForSelector('#gd-form');
  for (const [k, v] of Object.entries({ kg: '98,4', altura: '176', meta: '78' })) await p.fill(`#gd-form [name=${k}]`, v); await p.click('#gd-form [type=submit]'); await p.waitForSelector('.gd-heroi'); await p.click('[data-tab=plano]'); await p.waitForSelector('.gd-mesa');
  const nomes = () => p.$$eval('.gd-ml b', (x) => x.map((e) => e.innerText)); let n = await nomes();
  ok('só de hoje até domingo, e o que a pessoa escreveu fica', n.length === 10 && n[3] === 'Arroz da avó' && await p.locator('.gd-ml [data-troca="3|jantar"]').count() === 0, n); await foto('semana');
  const larg = await p.evaluate(() => ({ sai: document.documentElement.scrollWidth - innerWidth, peq: [...document.querySelectorAll('.gd-mesa button')].filter((x) => x.offsetHeight < 40).length })); ok('cabe no telemóvel, com botões grandes', larg.sai <= 0 && !larg.peq, larg);
  const vistos = new Set([n[0]]); for (let i = 0; i < 4; i++) { await p.click('[data-troca="2|almoco"]'); await p.waitForTimeout(120); vistos.add((await nomes())[0]); } const depois = await nomes(); ok('cada troca dá outro prato e não mexe nos outros', vistos.size === 5 && depois.slice(1).join() === n.slice(1).join(), [...vistos]);
  const tirado = depois[1]; await p.click('.gd-ml:has([data-troca="2|jantar"]) [data-nunca]'); await p.waitForTimeout(150); ok('«Não gosto» tira o prato', !(await nomes()).includes(tirado)); await p.click('.an-barra button'); await p.waitForTimeout(500); ok('e dá para anular', (await nomes())[1] === tirado, await nomes());
  await p.click('.gd-nc summary'); await p.click('[data-nao=peixe]'); await p.click('[data-nao=marisco]'); await p.waitForTimeout(150); n = await nomes(); ok('sem peixe nem marisco', !/dourada|robalo|bacalhau|pescada|salm|sardinha|cavala|atum|peixe|lulas|camar|polvo/i.test(n.join()) && /peixe, marisco/.test(await p.innerText('.gd-nc summary')), n); await foto('sem-peixe');

  await p.click('[data-g=mesa]'); await p.waitForSelector('[data-g=compras]'); let C = await reg('casa-plano:2026-W45');
  ok('passa para a Casa sem tocar no que lá estava', C[0].jantar === 'Pizza' && !C[0].almoco && !C[1] && C[3].jantar === 'Arroz da avó' && C[3].treino === 'Natação' && C[2].almoco === n[0] && C[6].jantar === n[9], C);
  await p.click('.an-barra button'); await p.waitForTimeout(600); C = await reg('casa-plano:2026-W45'); ok('anular repõe a Casa', !C[2] && C[3].jantar === 'Arroz da avó' && await p.locator('[data-g=mesa]:enabled').count() === 1, C);
  await p.click('[data-g=mesa]'); await p.waitForSelector('[data-g=compras]'); await p.click('[data-troca="2|almoco"]'); await p.waitForSelector('[data-g=mesa]:enabled'); const novo = (await nomes())[0]; await p.click('[data-g=mesa]'); await p.waitForSelector('[data-g=compras]'); C = await reg('casa-plano:2026-W45'); ok('trocar depois também muda na Casa', C[2].almoco === novo && novo !== n[0], C[2]);
  await p.click('[data-g=compras]'); await p.waitForSelector('.cs-ing[open]'); const dl = await p.innerText('.cs-ing'); ok('os ingredientes vêm certos e só o prato da pessoa é novo', /De quarta a domingo/.test(dl) && (dl.match(/Ainda não conheço/g) || []).length <= 1 && /Arroz/.test(dl), dl); await foto('compras');
  const m = await p.evaluate(() => { const d = document.querySelector('.cs-ing'); return d.scrollWidth - d.clientWidth; }); await p.click('.cs-ing [type=submit]'); await p.waitForTimeout(450); const L = await reg('casa-compras'), H = await reg('casa-habituais'); ok('vão para as Compras', m <= 0 && L.length > 8 && L.every((x) => x.id && x.cat) && Object.keys(H).length === L.length, [m, L]);
  await p.click('[data-sem="1"]'); await p.waitForTimeout(150); ok('a próxima semana vem inteira', (await nomes()).length === 14 && await p.locator('[data-g=mesa]:enabled').count() === 1);
  await p.goto('http://localhost:8765/#/casa'); await p.waitForSelector('.cs-rot'); await p.click('[data-tab=semana]'); ok('aparece nas Refeições da Casa', await p.inputValue('[data-plano="2|almoco"]') === novo);
  ok('sem erros', !errs.length, errs); await b.close(); process.exit(mal ? 1 : 0);
})().catch((e) => { console.log('FALHA', e); process.exit(1); });
