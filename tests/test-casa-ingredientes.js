// Refeições: os ingredientes do dia vão para as Compras, sem repetir, e a app aprende os pratos que não conhece.
const { chromium } = require('/opt/node-tools/node_modules/playwright');
let mau = 0; const ok = (t, v, x = '') => { console.log((v ? '✓ ' : '✗ FALHOU ') + t + (v ? '' : ' ' + JSON.stringify(x))); if (!v) mau = 1; };
(async () => {
  const b = await chromium.launch();
  const corre = async (tag, w, h, tema) => {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: process.env.FOTOS ? 2 : 1, hasTouch: w < 861, locale: 'pt-PT', timezoneId: 'Europe/Lisbon' });
    await ctx.route(/^https:/, (r) => r.abort()); await ctx.addInitScript((t) => localStorage.setItem('fp-theme', t), tema);
    const p = await ctx.newPage(), errs = []; p.on('pageerror', (e) => errs.push(e.message));
    const reg = (k) => p.evaluate(async (x) => (await import('./js/db.js')).db.get('settings', x), k);
    const chips = (q = '') => p.$$eval('.cs-ing .cs-hab-l button' + q, (x) => x.map((e) => e.querySelector('span').firstChild.textContent));
    const espera = () => p.waitForTimeout(450);
    await p.goto('http://localhost:8765/#/casa'); await p.waitForSelector('.cs-rot');
    const sabe = await p.evaluate(async () => { const { ingredientesDe: f } = await import('./js/casa-receitas.js'), n = (x) => f(x).map((i) => i.t).join(); return [n('Arroz de pato'), n('SALMÃO com brócolos'), n('Restos'), n('Pão com queijo'), n('Bifes de peru com arroz'), n('Frango assado com arroz')]; });
    ok(`${tag}: conhece os pratos e não inventa`, sabe[0] === 'Pato,Arroz,Chouriço,Cebola,Laranja' && sabe[1].split(',').sort().join() === 'Brócolos,Salmão' && sabe[2] === '' && sabe[3].split(',').sort().join() === 'Pão,Queijo' && sabe[4] === 'Bifes de peru,Arroz' && sabe[5] === 'Frango,Batatas,Alho,Limão,Arroz', sabe);
    await p.click('[data-tab=compras]'); await p.fill('#cs-comp-add [name=t]', 'ovos'); await p.press('#cs-comp-add [name=t]', 'Enter'); await p.waitForTimeout(200);
    await p.click('[data-tab=semana]'); ok(`${tag}: sem refeições não há botão`, await p.locator('.cs-ingr:visible').count() === 0);
    await p.fill('[data-plano="1|treino"]', 'Corrida'); ok(`${tag}: o treino não conta`, await p.locator('.cs-ingr:visible').count() === 0);
    await p.fill('[data-plano="1|almoco"]', 'Omelete'); await p.fill('[data-plano="1|jantar"]', 'Bacalhau à Brás');
    if (process.env.FOTOS) { await p.fill('[data-plano="3|jantar"]', 'Arroz de pato'); await p.fill('[data-plano="4|almoco"]', 'Sopa'); await espera(); await p.locator('.cs-dia').nth(1).scrollIntoViewIfNeeded(); await p.screenshot({ path: `${process.env.FOTOS}/ing-semana-${tag}.png` }); }
    await p.click('[data-ingr="1"]'); await p.waitForSelector('.cs-ing[open]');
    const v = await chips(); ok(`${tag}: junta almoço e jantar sem repetir`, v.join() === 'Ovos,Queijo,Fiambre,Bacalhau,Batata palha,Cebola,Alho,Azeitonas,Salsa', v);
    ok(`${tag}: o que já está na lista não se repete`, (await chips(':disabled')).join() === 'Ovos' && (await p.innerText('.cs-ing [type=submit]')) === 'Juntar 8 às Compras', await p.innerText('.cs-ing [type=submit]'));
    const m = await p.evaluate(() => { const R = (e) => e.getBoundingClientRect(), d = document.querySelector('.cs-ing'), c = [...d.querySelectorAll('.cs-hab-l button')]; return { min: Math.min(...c.map((e) => R(e).height)), larg: new Set(c.map((e) => Math.round(R(e).width))).size, corta: c.filter((e) => e.scrollWidth > e.clientWidth || R(e.querySelector('span')).height > (e.innerText.includes(' ') || e.disabled ? 46 : 24)).length + (R(d.querySelector('[type=submit]')).height > 48), sai: d.scrollWidth - d.clientWidth, pag: document.documentElement.scrollWidth - innerWidth, dentro: R(d).left >= 0 && R(d).right <= innerWidth }; });
    ok(`${tag}: botões iguais, sem cortar nem sair do ecrã`, m.min >= 48 && m.larg === 1 && !m.corta && m.sai <= 0 && m.pag <= 0 && m.dentro, m);
    if (process.env.FOTOS) await p.waitForTimeout(500), await p.screenshot({ path: `${process.env.FOTOS}/ing-janela-${tag}.png` });
    await p.click('[data-ing=cebola]'); await p.click('[data-ing=alho]'); await p.fill('[data-novo="1"]', 'pimenta'); await p.click('.cs-ing [type=submit]'); await espera();
    let L = await reg('casa-compras'); ok(`${tag}: vai tudo para a secção certa, com o que se escreveu`, L.map((x) => x.t).join() === 'ovos,Queijo,Fiambre,Bacalhau,Batata palha,Azeitonas,Salsa,Pimenta' && L.find((x) => x.t === 'Bacalhau').cat === 'Talho e peixe' && L.every((x) => !x.ok), L);
    await p.click('.an-barra button'); await espera(); L = await reg('casa-compras'); ok(`${tag}: Anular repõe a lista`, L.map((x) => x.t).join() === 'ovos', L);
    await p.waitForSelector('[data-ingr="1"]:visible'); await p.click('[data-ingr="1"]'); await p.waitForSelector('.cs-ing[open]');
    ok(`${tag}: lembra-se do que se tirou e do que se juntou`, (await chips('[aria-pressed=false]')).join() === 'Cebola,Alho' && (await chips()).includes('Pimenta'), await chips('[aria-pressed=false]'));
    await p.click('.cs-ing [data-fechar]'); await espera(); ok(`${tag}: cancelar não muda nada`, (await reg('casa-compras')).length === 1);
    await p.fill('[data-plano="2|jantar"]', 'Prato da avó'); await p.click('[data-ingr="2"]'); await p.waitForSelector('.cs-ing[open]');
    ok(`${tag}: um prato desconhecido pede os ingredientes`, (await chips()).length === 0 && await p.isDisabled('.cs-ing [type=submit]') && (await p.innerText('.cs-ing')).includes('Ainda não conheço'));
    await p.fill('.cs-ing [data-novo]', 'grao, borrego'); await p.press('.cs-ing [data-novo]', 'Enter'); ok(`${tag}: aceita vários de uma vez`, (await chips()).join() === 'Grão,Borrego', await chips());
    await p.click('.cs-ing [type=submit]'); await espera(); await p.fill('[data-plano="5|almoco"]', 'prato da avo'); await p.click('[data-ingr="5"]'); await p.waitForSelector('.cs-ing[open]');
    ok(`${tag}: da próxima vez já sabe`, (await chips(':disabled')).join() === 'Grão,Borrego', await chips()); await p.click('.cs-ing [data-fechar]'); await espera();
    await p.click('[data-tab=compras]'); ok(`${tag}: a lista das Compras mostra tudo`, (await p.innerText('.cs-comp-l')).includes('3 artigos por comprar'), await p.innerText('.cs-comp-l'));
    ok(`${tag}: o plano ficou guardado`, Object.values(await p.evaluate(async () => Object.fromEntries((await (await import('./js/db.js')).db.all('settings')).filter(([k]) => String(k).startsWith('casa-plano:')))))[0]?.[1]?.jantar === 'Bacalhau à Brás');
    ok(`${tag}: sem erros`, !errs.length, errs); await ctx.close();
  };
  await Promise.all([corre('tel', 412, 915, 'vidro-claro'), corre('pc', 1440, 900, 'vidro-claro'), corre('pequeno', 360, 740, 'nexus'), corre('tablet', 1000, 760, 'nuvens-escuro')]);
  await b.close(); process.exit(mau);
})().catch((e) => { console.log('ERRO', e); process.exit(1); });
