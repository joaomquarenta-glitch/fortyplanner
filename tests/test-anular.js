// «Anular» depois de apagar: repõe tudo, nunca escreve por cima do que mudou, e funciona pelo ecrã em várias secções.
const { chromium } = require('playwright'); let falhas = 0;
const ok = (nome, x, v) => { console.log(x ? '✓' : '✗ ERRO', nome, x || v === undefined ? '' : JSON.stringify(v)); if (!x) falhas++; };
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const ctx = await b.newContext({ viewport: { width: 412, height: 860 } }); await ctx.route(/^https:/, (r) => r.fulfill({ contentType: 'application/json', body: '[]' }));
  const p = await ctx.newPage(); p.on('pageerror', (e) => ok('sem erros na página', false, e.message)); p.on('dialog', (d) => d.accept());
  await p.goto('http://localhost:8765/'); await p.waitForSelector('.in-hero');
  const poe = (s, k, v) => p.evaluate(async ([s, k, v]) => (await import('./js/db.js')).db.set(s, k, v), [s, k, v]);
  const reg = (s, k) => p.evaluate(async ([s, k]) => (await (await import('./js/db.js')).db.get(s, k)) ?? null, [s, k]);
  const apaga = (s, k) => p.evaluate(async ([s, k]) => { const { db } = await import('./js/db.js'), { comAnular } = await import('./js/anular.js'); await comAnular('Apagado', () => db.del(s, k)); }, [s, k]);
  const vai = async (h, sel) => { await p.evaluate(() => { document.querySelector('.an-barra')?.remove(); location.hash = '#/inicio'; }); await p.waitForTimeout(250); await p.evaluate((h) => { location.hash = h; }, h); await p.waitForSelector(sel); await p.waitForTimeout(400); };
  const surge = (sel) => p.waitForSelector(sel, { timeout: 6000, state: 'attached' }).then(() => true, () => false);
  const anula = async () => { await p.click('.an-barra button'); await p.waitForFunction(() => /Reposto|mudado/.test(document.querySelector('.an-barra')?.textContent)); await p.waitForTimeout(300); };

  // ---------- o que está por trás ----------
  await poe('viagens', 'x1', { id: 'x1', n: 1 }); await apaga('viagens', 'x1'); ok('apagar apaga', !await reg('viagens', 'x1')); await anula(); ok('anular repõe igual', (await reg('viagens', 'x1'))?.n === 1);
  await apaga('viagens', 'x1'); await poe('viagens', 'x1', { id: 'x1', n: 2 }); await anula(); ok('se mudou entretanto, não escreve por cima', (await reg('viagens', 'x1')).n === 2 && /mudado entretanto/.test(await p.textContent('.an-barra')));
  await p.evaluate(() => { const d = document.createElement('dialog'); d.id = 'jan'; d.innerHTML = '<button>x</button>'; document.body.append(d); d.showModal(); }); await apaga('viagens', 'x1');
  ok('com uma janela aberta, a barra está dentro dela', !!await p.$('#jan .an-barra button')); await p.evaluate(() => document.querySelector('#jan').close()); await p.waitForTimeout(150); ok('e passa para a página quando a janela fecha', !await p.$('#jan .an-barra') && !!await p.$('body > .an-barra')); await anula(); ok('e continua a anular', !!await reg('viagens', 'x1'));
  await poe('viagens', 'x2', { id: 'x2' }); await apaga('viagens', 'x1'); await apaga('viagens', 'x2'); ok('duas seguidas: só uma barra, a da última', await p.locator('.an-barra').count() === 1); await anula(); ok('que repõe a última', !await reg('viagens', 'x1') && !!await reg('viagens', 'x2'));

  // ---------- pelo ecrã ----------
  await poe('trabalho', 't1', { id: 't1', title: 'Regar o limoeiro', status: 'todo', priority: 'media', assigned: '2026-12-01', created: '2026-12-01T10:00:00Z', notes: 'com calma' });
  await vai('#/trabalho', '#main'); const naLista = () => p.evaluate(() => document.querySelector('#main').textContent.includes('Regar o limoeiro'));
  await p.evaluate(() => { const x = document.querySelector('[data-edit="t1"]'); x.click(); }); await p.click('#wk-del'); await p.waitForSelector('.an-barra button'); ok('Trabalho: a tarefa sai', !await reg('trabalho', 't1') && !await naLista());
  await p.waitForTimeout(500); const r = await p.evaluate(() => { const q = (s) => document.querySelector(s)?.getBoundingClientRect(), a = q('.an-barra'); return { a: a.toJSON(), fora: [...document.querySelectorAll('nav, .angel-fab')].map((e) => e.getBoundingClientRect()).filter((x) => x.width && x.height).every((x) => a.bottom <= x.top + 1 || a.top >= x.bottom - 1 || a.right <= x.left + 1 || a.left >= x.right - 1) }; });
  ok('a barra cabe no ecrã e não tapa o menu', r.a.left >= 0 && r.a.right <= 412 && r.fora, r); await anula(); ok('Trabalho: volta à lista, igual', await surge('[data-edit=t1]') && (await reg('trabalho', 't1')).notes === 'com calma');
  await poe('settings', 'casa-compras', [{ id: 'c1', t: 'Azeite', ok: false, cat: 'Outros' }, { id: 'c2', t: 'Arroz', ok: false, cat: 'Outros' }]);
  await vai('#/casa', '[data-tab=compras]'); await p.click('[data-tab=compras]'); await p.click('[data-compdel=c1]'); await p.waitForSelector('.an-barra button'); ok('Casa: sai da lista de compras', (await reg('settings', 'casa-compras')).length === 1); await anula();
  ok('Casa: volta ao mesmo sítio', (await reg('settings', 'casa-compras')).map((x) => x.id).join() === 'c1,c2' && await surge('[data-compdel=c1]'));
  // o que se anula não fica para trás: passado o tempo, a barra sai sozinha
  await poe('viagens', 'x3', { id: 'x3' }); await p.mouse.move(5, 5); await apaga('viagens', 'x3'); ok('ao fim de 10 segundos a barra sai', await p.waitForSelector('.an-barra', { state: 'detached', timeout: 12500 }).then(() => true, () => false)); ok('e fica apagado', !await reg('viagens', 'x3'));
  await b.close(); console.log(falhas ? falhas + ' ERROS' : 'tudo certo'); process.exit(falhas ? 1 : 0);
})().catch((e) => { console.log('ERRO', e.stack); process.exit(1); });
