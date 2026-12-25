const { chromium } = require('/opt/node-tools/node_modules/playwright');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const errs = [];
  for (const [w, h, name] of [[1440, 1000, 'pc'], [412, 900, 'mob']]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: name === 'pc' ? 1 : 2 });
    await ctx.route(/open-meteo|googleapis|gstatic|supabase/, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }));
    await ctx.addInitScript(() => { if (!localStorage.getItem('fp-aspeto')) localStorage.setItem('fp-aspeto', JSON.stringify({ estilo: 'brasa', modo: 'escuro', paleta: null, letra: 'estilo', cantos: 'estilo' })); });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errs.push(name + ': ' + e.message)); p.on('dialog', (d) => d.accept());
    await p.goto('http://localhost:8765/'); await p.waitForSelector('.dia-agua, .cx-agua');
    console.log(name, 'theme', await p.evaluate(() => document.documentElement.dataset.theme));
    for (let i = 0; i < 3; i++) await p.click('[data-corpo=agua][data-d="1"]');
    await p.waitForFunction(() => /^0,75 L/.test(document.querySelector('.cx-agua .cx-p').textContent)); // só escreve depois de os três copos estarem desenhados
    const bebe = async (v) => { await p.fill('[data-qt=agua] input', v); await p.press('[data-qt=agua] input', 'Enter'); await p.waitForTimeout(250); return (await p.textContent('.dia-agua')).replace(/\s+/g, ' '); };
    const dizer = (n, c) => { console.log(name, c ? 'ok' : 'FALHOU', n); if (!c) errs.push(name + ': ' + n); };
    dizer('330 ml somam-se aos três copos', /1,08 L de 2 L/.test(await bebe('330'))); dizer('meio litro também', /1,58 L de 2 L/.test(await bebe('500')));
    dizer('não passa dos 7,5 L', /1,58 L de 2 L/.test(await bebe('9000')));
    await p.click('[data-a=agua-undo]'); await p.waitForTimeout(250); dizer('desfazer tira o meio litro', /1,08 L de 2 L/.test((await p.textContent('.dia-agua')).replace(/\s+/g, ' ')));
    for (let i = 0; i < 15; i++) await p.click('[data-corpo=sono][data-d="0.5"]');
    const mov = () => p.evaluate(async () => { const { db } = await import('./js/db.js'), d = new Date(), z = (n) => String(n).padStart(2, '0'); return (await db.get('settings', `corpo:${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`))?.mov || 0; });
    const junta = async (h, m) => { await p.fill('[data-mov] [name=h]', h); await p.fill('[data-mov] [name=m]', m); await p.press('[data-mov] [name=m]', 'Enter'); await p.waitForTimeout(250); };
    const certo = (n, c) => { console.log(name, c ? 'ok' : 'FALHOU', n); if (!c) errs.push(name + ': ' + n); };
    await junta('', ''); certo('campo vazio não junta nada', await mov() === 0);
    await junta('5', ''); certo('cinco horas de uma vez', await mov() === 300 && /5 h/.test(await p.textContent('.dia-mov')));
    await p.click('[data-a=mov-undo]'); await p.waitForTimeout(250); certo('desfazer tira as cinco horas', await mov() === 0);
    await junta('1', '5a'); certo('horas e minutos, só com algarismos', await mov() === 65 && /1 h 05 min/.test(await p.textContent('.dia-mov')));
    await junta('23', '0'); certo('um dia não passa das 24 horas', await mov() === 65); await p.click('[data-a=mov-undo]'); await p.waitForTimeout(250);
    await junta('', '20'); await p.fill('[data-mov] [name=h]', '2'); await p.click('[data-corpo=agua][data-d="1"]'); certo('o que se escreveu não se perde', await p.inputValue('[data-mov] [name=h]') === '2' && await mov() === 20);
    const passos = async (v) => { await p.fill('[data-qt=passos] input', v); await p.press('[data-qt=passos] input', 'Enter'); await p.waitForTimeout(250); return (await p.textContent('.dia-mov')).replace(/\s+/g, ' '); };
    certo('passos: mostra o total do dia', /3 200 de 8 000/.test(await passos('3200')));
    certo('passos: o número novo substitui o anterior', /8 432 de 8 000/.test(await passos('8.432')) && /8 432 passos, meta cumprida/.test(await p.textContent('.dia-mov')));
    await p.click('[data-a=passos-undo]'); await p.waitForTimeout(250); certo('passos: desfazer volta ao anterior', /3 200 de 8 000/.test((await p.textContent('.dia-mov')).replace(/\s+/g, ' ')));
    certo('passos: um número impossível não entra', /3 200 de 8 000/.test(await passos('999999')));
    await p.fill('[data-qt=passos] input', ''); await p.click('[data-a=passos-meta]'); certo('passos: a meta muda no mesmo campo', /3 200 de 10 000/.test(await passos('10000')) && await mov() === 20);
    { // tocar enquanto os dados ainda estão a ser lidos não perde o copo
      const copos = () => p.evaluate(() => document.querySelector('.cx-agua .cx-n').textContent), antes = await copos();
      await p.evaluate(async () => { document.activeElement.blur(); const { db } = await import('./js/db.js'), all = db.all; db.all = async (...a) => { const r = await all.apply(db, a); await new Promise((f) => setTimeout(f, 500)); return r; }; window.dispatchEvent(new Event('fp-sync')); await new Promise((f) => setTimeout(f, 100)); document.querySelector('[data-corpo=agua][data-d="1"]').click(); await new Promise((f) => setTimeout(f, 50)); window.depois = document.querySelector('.cx-agua .cx-n').textContent; await new Promise((f) => setTimeout(f, 1800)); db.all = all; });
      certo('um copo dado durante a leitura não se perde ' + antes + ' / ' + await copos(), await copos() !== antes && await copos() === await p.evaluate(() => window.depois)); }
    await p.click('[data-roda=eu]'); await p.waitForSelector('.in-roda-eu');
    await p.$eval('[data-rodaeu=dinheiro]', (el) => { el.value = 2; el.dispatchEvent(new Event('input', { bubbles: true })); });
    await p.waitForTimeout(700);
    console.log(name, 'vals', await p.$$eval('.cx-agua .cx-p, .cx-sono .cx-p, .cx-mov .cx-p', (n) => n.map((x) => x.textContent)), await p.textContent('.in-roda-low'));
    console.log(name, 'overflow', await p.evaluate(() => document.documentElement.scrollWidth));
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.screenshot({ path: `/tmp/dia-${name}.jpg`, type: 'jpeg', quality: 82, fullPage: true });
    await ctx.close();
  }
  console.log('ERRORS', errs.length ? errs : 'none');
  await b.close(); if (errs.length) process.exit(1);
})();
