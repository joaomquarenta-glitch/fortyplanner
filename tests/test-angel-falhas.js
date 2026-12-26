// Angel: as frases que não percebeu ficam numa lista só deste aparelho, e a pessoa escolhe as que copia. Dados inventados.
const { chromium } = require('playwright');
(async () => {
  let mal = 0; const ok = (n, c, x) => { console.log((c ? 'OK   ' : 'FALHA ') + n, c ? '' : JSON.stringify(x)); if (!c) mal++; };
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] }), errs = [], fora = [];
  const ctx = await b.newContext({ viewport: { width: 412, height: 915 }, locale: 'pt-PT', timezoneId: 'Europe/Lisbon', permissions: ['clipboard-read', 'clipboard-write'] });
  await ctx.route(/^https:/, (r) => { fora.push(r.request().url() + ' ' + (r.request().postData() || '')); return r.abort(); });
  const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message)); await p.clock.install({ time: new Date('2026-12-26T14:00:00Z') });
  const diz = (f) => p.evaluate(async (x) => { const r = await (await import('./js/voz.js')).responder(x); return { ...r, painel: !!r.painel }; }, f), sabe = async (f, re) => { const r = await diz(f); ok(f, re.test(r.text), r.text); return r; };
  const foto = (n) => (process.env.FOTOS ? p.screenshot({ path: `${process.env.FOTOS}/${n}.png` }) : null);
  await p.goto('http://localhost:8765/#/inicio'); await p.waitForSelector('.voz-btn');
  const lista = () => p.evaluate(async () => (await import('./js/vg-falhas.js')).falhas());

  await sabe('o que não percebeste', /lista está vazia/); await sabe('não era isso', /./);
  ok('sem nada antes, não junta nada', !(await lista()).some((x) => /era isso/.test(x.t) && x.r), await lista()); await p.evaluate(async () => { const f = await import('./js/vg-falhas.js'); await f.tiraFalhas((await f.falhas()).map((x) => x.id)); });
  await sabe('rebola a bugiganga azul', /Ainda não sei responder.*ficou na lista do que não percebi/s); await sabe('Rebola a bugiganga azul!', /Ainda não sei/);
  let l = await lista(); ok('a mesma frase conta duas vezes, sem se repetir', l.length === 1 && l[0].n === 2, l);
  await sabe('que horas são', /São/); await sabe('não foi isso que eu perguntei', /Desculpa.*Guardei a frase.*outras palavras/); l = await lista(); ok('«não foi isso» junta a frase anterior e a resposta', l.length === 2 && /que horas/.test(l[0].t) && /São/.test(l[0].r), l);
  await sabe('marca dentista amanhã às 15h', /Marquei/); await sabe('percebeste mal', /«apaga isso»/); l = await lista(); ok('e diz como se desfaz', l.length === 3, l); await sabe('apaga isso', /dentista/i);
  await sabe('o que tenho hoje', /./); ok('o que ela percebe não entra na lista', (await lista()).length === 3);
  await sabe('zumba o código 4821 da garagem', /./); ok('códigos não ficam escritos', !(await lista()).some((x) => /4821/.test(x.t)), await lista());
  const cr = await sabe('já não quero viver', /1411/); ok('um pedido de ajuda tem resposta logo, e não fica escrito', cr.links.some((x) => x.h === 'tel:1411') && !(await lista()).some((x) => /viver/.test(x.t))); await sabe('não era isso', /./); ok('nem depois', !(await lista()).some((x) => /viver/.test(x.t)));
  await p.evaluate(async () => { const f = await import('./js/vg-falhas.js'); await f.tiraFalhas((await f.falhas()).filter((x) => !/bugiganga|horas|dentista/.test(x.t)).map((x) => x.id)); });

  const cru = await p.evaluate(async () => { const { caixa } = await import('./js/cofre-caixa.js'), { backup } = await import('./js/db.js'); return [JSON.stringify(await caixa.le('kv', 'falhas')), JSON.stringify(await backup())]; });
  ok('fica cifrada no aparelho', !/bugiganga|dentista/.test(cru[0]) && /seg/.test(cru[0])); ok('não vai para as cópias', !/bugiganga/.test(cru[1]));

  // No ecrã: pela Angel e pelas definições
  await p.click('.voz-btn'); await p.waitForSelector('.voz[open]'); await p.click('.voz [data-t=cfg]'); await p.waitForTimeout(200); await foto('falhas-cfg'); await p.click('#voz-falhas'); await p.waitForSelector('.vf[open]');
  ok('a lista tem as três, sem nenhuma escolhida', await p.$$eval('.vf [data-id]', (x) => x.length === 3 && x.every((e) => !e.checked)) && await p.isDisabled('.vf [data-v=copia]'));
  await p.check('.vf li:has-text("bugiganga") input'); await p.check('.vf li:has-text("horas") input'); await foto('falhas'); await p.click('.vf [data-v=copia]'); await p.waitForFunction(() => /Copiadas/.test(document.querySelector('.vf-diz').textContent));
  const c = await p.evaluate(() => navigator.clipboard.readText()); ok('copia só as escolhidas', /bugiganga/.test(c) && /que horas/i.test(c) && !/dentista/.test(c), c); ok('fica dito que já foram copiadas', await p.$$eval('.vf li', (x) => x.filter((e) => /Copiada a/.test(e.textContent)).length) === 2);
  const m = await p.$$eval('.vf button, .vf label', (x) => x.map((e) => { const q = e.getBoundingClientRect(); return [q.left >= 0 && q.right <= innerWidth, q.height >= 44]; })); ok('cabe no telemóvel e toca-se bem', m.every((x) => x[0] && x[1]), m);
  await p.click('.vf li:has-text("dentista") [data-tira]'); await p.waitForFunction(() => document.querySelectorAll('.vf li').length === 2); ok('a cruz apaga só essa', (await lista()).length === 2);
  await p.click('.vf [data-v=fecha]'); ok('fecha', !await p.$('.vf')); await p.evaluate(() => dispatchEvent(new CustomEvent('fp-angel', { detail: 'o que não percebeste?' }))); await p.clock.runFor(8000).catch(() => {}); await p.waitForSelector('.vf[open]', { timeout: 15000 }).then(() => ok('pedida por voz, abre-se', true), () => ok('pedida por voz, abre-se', false));
  ok('nada saiu do aparelho sem ser pela pessoa', !fora.some((u) => /viver|4821/i.test(decodeURIComponent(u))), fora); ok('sem erros', !errs.length, errs);
  await b.close(); process.exit(mal ? 1 : 0);
})();
